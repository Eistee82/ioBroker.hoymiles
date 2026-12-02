import assert from "node:assert";
import LocalBleGateway from "../build/lib/localBleGateway.js";
import BleConnection from "../build/lib/bleConnection.js";
import { EsphomeGateway } from "../build/lib/esphomeGateway.js";
import { HOYMILES_NAME_PREFIXES, isHoymilesAdvertisement } from "../build/lib/bleDiscovery.js";
import { BLE_SERVICE_UUID } from "../build/lib/constants.js";
import { bleBuildFrame, bleParseFrame } from "../build/lib/bleCrypto.js";

const MAC_STR = "AA:BB:CC:DD:EE:FF";
const MAC = EsphomeGateway.macToNumber(MAC_STR);
const ADDRESS = "aa:bb:cc:dd:ee:ff";
const OTHER_MAC = EsphomeGateway.macToNumber("11:22:33:44:55:66");
const HOY_SERVICE = "0000e0ff3c17d2938e4814fe2e4da212"; // BLE_SERVICE_UUID as the gateway normalises it
const ALIVE_ID = "system.adapter.ble-gateway.0.alive";

const SN = Buffer.from("4161A031AB61", "ascii");
const ENC_RAND = Buffer.from("00112233445566778899aabbccddeeff", "hex");

const sleep = ms => new Promise(r => setTimeout(r, ms));
/** Let pending promise chains and the fake gateway's answers settle. */
const flush = () => sleep(5);
const noWait = { delay: async () => {} };

/** The characteristics an HMS-800-2WB offers, as the gateway reports them. */
const INVERTER_CHARS = [
	{ serviceUuid: "180a", uuid: "2a29", properties: ["read"] },
	{ serviceUuid: HOY_SERVICE, uuid: "ffe1", properties: ["write", "writeWithoutResponse"] },
	{ serviceUuid: HOY_SERVICE, uuid: "ffe2", properties: ["notify"] },
];

/**
 * An adapter whose `sendTo` reaches a fake ble-gateway instance: every command is recorded and answered
 * by `answers[command]` (default `{ ok: true }`), like the real gateway answers through the callback.
 *
 * @param options - `alive` (the gateway's alive state) and `answers` (command → answer function)
 */
function makeAdapter(options = {}) {
	const logs = { debug: [], info: [], warn: [], error: [] };
	const adapter = {
		alive: options.alive ?? true,
		sent: [],
		answers: {
			gattConnect: msg => ({
				ok: true,
				connectionId: "gatt1",
				address: msg.address,
				characteristics: INVERTER_CHARS,
			}),
			gattRead: () => ({ ok: true, data: "" }),
			...options.answers,
		},
		logs,
		log: {
			debug: m => logs.debug.push(m),
			info: m => logs.info.push(m),
			warn: m => logs.warn.push(m),
			error: m => logs.error.push(m),
		},
		sendTo(instance, command, message, callback) {
			this.sent.push({ instance, command, message });
			if (callback) {
				const answer = this.answers[command];
				Promise.resolve(answer ? answer(message) : { ok: true }).then(res => callback(res));
			}
		},
		subscribeForeignStatesAsync: async () => {},
		unsubscribeForeignStatesAsync: async () => {},
		getForeignStateAsync: async () => ({ val: adapter.alive }),
		commands(command) {
			return this.sent.filter(s => s.command === command);
		},
	};
	return adapter;
}

/**
 * A started backend on a fake gateway.
 *
 * @param options - forwarded to {@link makeAdapter}, plus `macs` and `instance`
 */
async function startedGateway(options = {}) {
	const adapter = makeAdapter(options);
	const gw = new LocalBleGateway({ adapter, instance: options.instance, waiter: noWait });
	const events = [];
	gw.on("connected", () => events.push("connected"));
	gw.on("disconnected", () => events.push("disconnected"));
	gw.start(options.macs ?? [MAC_STR]);
	await flush();
	return { adapter, gw, events };
}

/**
 * Push a message from the gateway to the adapter, as js-controller delivers it.
 *
 * @param gw - backend
 * @param command - pushed command
 * @param message - payload
 */
function push(gw, command, message) {
	return gw.client.handleMessage({ command, message, from: "system.adapter.ble-gateway.0" });
}

describe("LocalBleGateway (ble-gateway backend)", function () {
	describe("advertisements", function () {
		it("subscribes to Hoymiles names, the Hoymiles service and the configured MACs", async function () {
			const { adapter, gw } = await startedGateway({ macs: [MAC_STR, "11-22-33-44-55-66", "bogus"] });

			const subs = adapter.commands("subscribe");
			assert.deepStrictEqual(
				subs.map(s => s.message.subscriptionId),
				["hoymiles-names", "hoymiles-service", "hoymiles-devices"],
			);
			assert.ok(subs.every(s => s.instance === "ble-gateway.0"));
			assert.ok(subs.every(s => s.message.minIntervalMs === 2000));
			// Lower case: ble-gateway 0.1.3 lower-cases only the name, not the prefixes.
			assert.deepStrictEqual(subs[0].message.filter, {
				namePrefixes: HOYMILES_NAME_PREFIXES.map(p => p.toLowerCase()),
			});
			assert.deepStrictEqual(subs[1].message.filter, { serviceUuids: [BLE_SERVICE_UUID, "e0ff"] });
			assert.deepStrictEqual(subs[2].message.filter, { macs: [ADDRESS, "11:22:33:44:55:66"] });
			gw.stop();
		});

		it("skips the MAC subscription when no inverter is configured", async function () {
			const { adapter, gw } = await startedGateway({ macs: [] });
			assert.deepStrictEqual(
				adapter.commands("subscribe").map(s => s.message.subscriptionId),
				["hoymiles-names", "hoymiles-service"],
			);
			gw.stop();
		});

		it("talks to the configured instance", async function () {
			const { adapter, gw } = await startedGateway({ instance: "ble-gateway.1" });
			assert.strictEqual(gw.host, "ble-gateway.1");
			assert.ok(adapter.sent.every(s => s.instance === "ble-gateway.1"));
			gw.stop();
		});

		it("maps a blePacket onto the advertisement shape the manager knows from ESPHome", async function () {
			const { gw } = await startedGateway();
			const seen = [];
			gw.on("advertisement", adv => seen.push(adv));

			const consumed = push(gw, "blePacket", {
				subscriptionId: "hoymiles-names",
				address: ADDRESS,
				addressType: "random",
				rssi: -71,
				ts: Date.now(),
				localName: "RMI-4161A031AB61",
				serviceUuids: [HOY_SERVICE],
			});

			assert.strictEqual(consumed, true);
			assert.deepStrictEqual(seen, [
				{
					address: MAC,
					rssi: -71,
					name: "RMI-4161A031AB61",
					serviceUuidsList: [HOY_SERVICE],
					addressType: 1,
				},
			]);
			assert.strictEqual(isHoymilesAdvertisement(seen[0]), true);
			gw.stop();
		});

		it("ignores packets after stop()", async function () {
			const { gw } = await startedGateway();
			const seen = [];
			gw.on("advertisement", adv => seen.push(adv));
			gw.stop();
			push(gw, "blePacket", { subscriptionId: "hoymiles-names", address: ADDRESS, rssi: -60, ts: 1 });
			assert.strictEqual(seen.length, 0);
		});
	});

	describe("gateway state", function () {
		it("is connected once the gateway accepted the subscription, disconnected when it stops", async function () {
			const { gw, events } = await startedGateway();
			assert.strictEqual(gw.connected, true);
			assert.deepStrictEqual(events, ["connected"]);

			gw.client.handleStateChange(ALIVE_ID, { val: false, ack: true });
			assert.strictEqual(gw.connected, false);
			assert.deepStrictEqual(events, ["connected", "disconnected"]);
			gw.stop();
		});

		it("stays disconnected while the gateway refuses the subscription", async function () {
			const { gw, events } = await startedGateway({ answers: { subscribe: () => ({ error: "no controller" }) } });
			assert.strictEqual(gw.connected, false);
			assert.deepStrictEqual(events, []);
			gw.stop();
		});

		it("waits for a gateway that is not running and connects when it starts", async function () {
			const { adapter, gw, events } = await startedGateway({ alive: false });
			assert.strictEqual(adapter.commands("subscribe").length, 0);
			assert.strictEqual(gw.connected, false);

			adapter.alive = true;
			gw.client.handleStateChange(ALIVE_ID, { val: true, ack: true });
			await sleep(2100); // the client re-subscribes 2 s after the gateway came up
			assert.strictEqual(adapter.commands("subscribe").length, 3);
			assert.deepStrictEqual(events, ["connected"]);
			gw.stop();
		}).timeout(5000);
	});

	describe("GATT", function () {
		it("connects through the gateway and lists the characteristics with handles", async function () {
			const { adapter, gw } = await startedGateway();
			assert.strictEqual(gw.writeDescriptor, undefined, "no descriptor access through the gateway");
			assert.strictEqual(gw.gattConnectTries, 1);

			await gw.connectDevice(MAC);
			assert.deepStrictEqual(adapter.commands("gattConnect")[0].message, {
				address: ADDRESS,
				discoverTimeoutMs: 15000,
				connectTimeoutMs: 15000,
			});

			const { servicesList } = await gw.listGatt(MAC);
			assert.deepStrictEqual(servicesList, [
				{ uuid: "180a", characteristicsList: [{ uuid: "2a29", handle: 1 }] },
				{
					uuid: HOY_SERVICE,
					characteristicsList: [
						{ uuid: "ffe1", handle: 2 },
						{ uuid: "ffe2", handle: 3 },
					],
				},
			]);
			gw.stop();
		});

		it("subscribes (which sets the CCCD) and delivers notifications per handle", async function () {
			const { adapter, gw } = await startedGateway();
			await gw.connectDevice(MAC);
			const got = [];
			const unsubscribe = gw.onNotifyData(MAC, 3, data => got.push(data.toString("hex")));

			await gw.enableNotify(MAC, 3);
			assert.deepStrictEqual(adapter.commands("gattSubscribe")[0].message, {
				connectionId: "gatt1",
				characteristic: "ffe2",
				service: HOY_SERVICE,
			});

			push(gw, "gattNotify", {
				connectionId: "gatt1",
				service: HOY_SERVICE,
				characteristic: "ffe2",
				data: "4d48",
			});
			unsubscribe();
			push(gw, "gattNotify", {
				connectionId: "gatt1",
				service: HOY_SERVICE,
				characteristic: "ffe2",
				data: "ffff",
			});
			assert.deepStrictEqual(got, ["4d48"]);
			gw.stop();
		});

		it("writes without response by default, with response on request", async function () {
			const { adapter, gw } = await startedGateway();
			await gw.connectDevice(MAC);

			await gw.writeChar(MAC, 2, Buffer.from("4d48a301", "hex"));
			await gw.writeChar(MAC, 2, Buffer.from("01", "hex"), true);

			const writes = adapter.commands("gattWrite").map(w => w.message);
			assert.deepStrictEqual(writes, [
				{
					connectionId: "gatt1",
					characteristic: "ffe1",
					service: HOY_SERVICE,
					data: "4d48a301",
					withoutResponse: true,
				},
				{
					connectionId: "gatt1",
					characteristic: "ffe1",
					service: HOY_SERVICE,
					data: "01",
					withoutResponse: false,
				},
			]);
			gw.stop();
		});

		it("refuses a write without response longer than the MTU noble asks for", async function () {
			const { adapter, gw } = await startedGateway();
			await gw.connectDevice(MAC);

			await gw.writeChar(MAC, 2, Buffer.alloc(253)); // fits: ATT MTU 256 - 3
			await assert.rejects(gw.writeChar(MAC, 2, Buffer.alloc(254)), /longer than one write/);
			await assert.rejects(gw.writeChar(MAC, 2, Buffer.alloc(300)), /longer than one write/);

			assert.strictEqual(adapter.commands("gattWrite").length, 1);
			assert.strictEqual(
				adapter.logs.warn.filter(m => m.includes("longer than one write")).length,
				1,
				"warned once",
			);
			gw.stop();
		});

		it("rejects GATT calls for a device that is not connected or an unknown handle", async function () {
			const { gw } = await startedGateway();
			await assert.rejects(gw.listGatt(OTHER_MAC), /not connected/);
			await assert.rejects(gw.enableNotify(OTHER_MAC, 1), /not connected/);
			await gw.connectDevice(MAC);
			await assert.rejects(gw.writeChar(MAC, 99, Buffer.from("00", "hex")), /handle 99/);
			gw.stop();
		});

		it("reports a lost link, but not its own disconnects", async function () {
			const { gw } = await startedGateway();
			let gone = 0;
			gw.onDeviceDisconnect(MAC, () => gone++);

			await gw.connectDevice(MAC);
			await gw.disconnectDevice(MAC);
			assert.strictEqual(gone, 0, "our own disconnect is no link loss");

			await gw.connectDevice(MAC);
			push(gw, "gattDisconnected", { connectionId: "gatt1", address: ADDRESS, reason: "timeout" });
			assert.strictEqual(gone, 1);
			await assert.rejects(gw.listGatt(MAC), /not connected/);
			gw.stop();
		});

		it("reports the links as lost when the gateway stops", async function () {
			const { gw } = await startedGateway();
			let gone = 0;
			gw.onDeviceDisconnect(MAC, () => gone++);
			await gw.connectDevice(MAC);

			gw.client.handleStateChange(ALIVE_ID, { val: false, ack: true });
			assert.strictEqual(gone, 1);
			gw.stop();
		});

		it("closes the link once the last link-loss listener is gone (BleConnection done with the device)", async function () {
			const { adapter, gw } = await startedGateway();
			const off1 = gw.onDeviceDisconnect(MAC, () => {});
			const off2 = gw.onDeviceDisconnect(MAC, () => {});
			await gw.connectDevice(MAC);

			off1();
			await flush();
			assert.strictEqual(adapter.commands("gattDisconnect").length, 0);
			off2();
			off2(); // twice is harmless
			await flush();
			assert.deepStrictEqual(
				adapter.commands("gattDisconnect").map(c => c.message),
				[{ connectionId: "gatt1" }],
			);
			gw.stop();
		});

		it("replaces its own stale link before connecting again", async function () {
			const { adapter, gw } = await startedGateway();
			await gw.connectDevice(MAC);
			await gw.connectDevice(MAC);
			assert.strictEqual(adapter.commands("gattConnect").length, 2);
			assert.strictEqual(adapter.commands("gattDisconnect").length, 1);
			gw.stop();
		});

		it("retries once after an HCI connection-setup error", async function () {
			let calls = 0;
			const { adapter, gw } = await startedGateway({
				answers: {
					gattConnect: msg =>
						++calls === 1
							? { error: "Connection Failed to be Established (0x3e)" }
							: {
									ok: true,
									connectionId: "gatt2",
									address: msg.address,
									characteristics: INVERTER_CHARS,
								},
				},
			});

			await gw.connectDevice(MAC);
			assert.strictEqual(adapter.commands("gattConnect").length, 2);
			assert.strictEqual((await gw.listGatt(MAC)).servicesList.length, 2);
			gw.stop();
		});

		it("does not retry when the device was not seen (left to the reconnect backoff)", async function () {
			const { adapter, gw } = await startedGateway({
				answers: { gattConnect: () => ({ error: `${ADDRESS} not seen within 15000 ms` }) },
			});

			await assert.rejects(gw.connectDevice(MAC), /not seen/);
			assert.strictEqual(adapter.commands("gattConnect").length, 1);
			gw.stop();
		});

		it("connects one device at a time", async function () {
			const pending = [];
			const { adapter, gw } = await startedGateway({
				answers: {
					gattConnect: msg =>
						new Promise(resolve =>
							pending.push(() =>
								resolve({
									ok: true,
									connectionId: `gatt-${msg.address}`,
									address: msg.address,
									characteristics: INVERTER_CHARS,
								}),
							),
						),
				},
			});

			const first = gw.connectDevice(MAC);
			const second = gw.connectDevice(OTHER_MAC);
			await flush();
			assert.strictEqual(adapter.commands("gattConnect").length, 1, "the second connect waits");

			pending.shift()();
			await first;
			await flush();
			assert.strictEqual(adapter.commands("gattConnect").length, 2);
			pending.shift()();
			await second;
			gw.stop();
		});

		it("stop() closes the links, drops the subscriptions and refuses new connects", async function () {
			const { adapter, gw } = await startedGateway();
			await gw.connectDevice(MAC);

			gw.stop();
			gw.stop(); // idempotent
			await flush();
			assert.strictEqual(adapter.commands("gattDisconnect").length, 1);
			assert.deepStrictEqual(adapter.commands("unsubscribe").at(-1).message, {});
			assert.strictEqual(gw.connected, false);
			await assert.rejects(gw.connectDevice(MAC), /stopped/);
		});
	});

	// The inverter protocol (BleConnection) runs unchanged through the gateway: GATT connect, handle
	// lookup, notifications and the pairing handshake.
	describe("with BleConnection", function () {
		/**
		 * Timers that capture the handshake tick and run the short waits for real.
		 */
		function makeTimers() {
			const ctl = { tickCb: null, delays: [] };
			const timers = {
				setInterval: cb => {
					ctl.tickCb = cb;
					return 1;
				},
				clearInterval: () => {
					ctl.tickCb = null;
				},
				setTimeout: (cb, ms) => {
					ctl.delays.push(ms);
					return setTimeout(cb, ms < 5000 ? ms : 1e6);
				},
				clearTimeout: h => clearTimeout(h),
			};
			ctl.fireTick = async () => {
				ctl.tickCb?.();
				await sleep(400); // the tick's 300 ms wait plus the gateway round-trips
			};
			return { timers, ctl };
		}

		/**
		 * The DTU's bootstrap answer (a201, SN-CBC) carrying encRand.
		 *
		 * @param seq - sequence number
		 */
		function bootstrapFrame(seq) {
			const inner = Buffer.concat([Buffer.from([0xda, 0x01, 0x10]), ENC_RAND]);
			const f8 = Buffer.concat([Buffer.from([0x42, inner.length]), inner]);
			return bleBuildFrame(0xa201, f8, { mode: "sncbc", sn: SN, seq });
		}

		/**
		 * A CommCmd status answer (a219, GCM).
		 *
		 * @param sts - pairing status
		 * @param seq - sequence number
		 */
		function statusFrame(sts, seq) {
			return bleBuildFrame(0xa219, Buffer.from([0x58, sts]), { mode: "gcm", encRand: ENC_RAND, seq });
		}

		/**
		 * Deliver a device frame as the gateway does: a gattNotify per chunk of an MTU-sized write.
		 *
		 * @param gw - backend
		 * @param frame - complete frame
		 * @param chunk - bytes per notification
		 */
		function notify(gw, frame, chunk = 20) {
			for (let i = 0; i < frame.length; i += chunk) {
				push(gw, "gattNotify", {
					connectionId: "gatt1",
					service: HOY_SERVICE,
					characteristic: "ffe2",
					data: frame.subarray(i, i + chunk).toString("hex"),
				});
			}
		}

		it("pairs an inverter through the gateway", async function () {
			const { adapter, gw } = await startedGateway();
			const { timers, ctl } = makeTimers();
			const conn = new BleConnection({ gateway: gw, mac: MAC, sn: SN, pin: "123456", timers, log: adapter.log });
			let paired = false;
			conn.on("connected", () => (paired = true));

			conn.connect();
			await sleep(50); // connect, list, subscribe
			assert.strictEqual(adapter.commands("gattSubscribe")[0].message.characteristic, "ffe2");

			await ctl.fireTick(); // no encRand yet: sends the plain a301 bootstrap request
			const first = adapter.commands("gattWrite")[0].message;
			assert.strictEqual(first.characteristic, "ffe1");
			assert.strictEqual(first.withoutResponse, true, "frames go out as write without response, as over ESPHome");
			assert.strictEqual(bleParseFrame(Buffer.from(first.data, "hex")).tag, 0xa301);

			notify(gw, bootstrapFrame(1)); // in 20-byte notifications, like at the default MTU
			await ctl.fireTick(); // boot -> commcmd
			await ctl.fireTick(); // CommCmd Y + status poll
			const tags = adapter.commands("gattWrite").map(w => bleParseFrame(Buffer.from(w.message.data, "hex")).tag);
			assert.ok(tags.includes(0xa318) && tags.includes(0xa319), "CommCmd and status poll were written");

			notify(gw, statusFrame(1, 2));
			assert.strictEqual(paired, true);
			assert.strictEqual(conn.connected, true);

			// The device drops the link: the session ends and a reconnect is scheduled.
			push(gw, "gattDisconnected", { connectionId: "gatt1", address: ADDRESS, reason: "timeout" });
			assert.strictEqual(conn.connected, false);
			assert.ok(
				ctl.delays.some(ms => ms >= 5000),
				"reconnect scheduled",
			);

			conn.disconnect();
			gw.stop();
		}).timeout(5000);

		it("closes the gateway link when the connection is disposed", async function () {
			const { adapter, gw } = await startedGateway();
			const { timers } = makeTimers();
			const conn = new BleConnection({ gateway: gw, mac: MAC, sn: SN, pin: "123456", timers, log: adapter.log });
			conn.connect();
			await sleep(50);

			conn.disconnect();
			await flush();
			assert.strictEqual(adapter.commands("gattDisconnect").length, 1);
			gw.stop();
		});
	});
});
