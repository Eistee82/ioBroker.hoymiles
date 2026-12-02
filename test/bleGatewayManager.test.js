import assert from "node:assert";
import { EventEmitter } from "node:events";
import BleGatewayManager from "../build/lib/bleGatewayManager.js";
import { EsphomeGateway } from "../build/lib/esphomeGateway.js";

const MAC_STR = "AA:BB:CC:DD:EE:FF";
const MAC = EsphomeGateway.macToNumber(MAC_STR);
const SN = "4161A031AB61";

const sleep = ms => new Promise(r => setTimeout(r, ms));

/** A stand-in for LocalBleGateway: records start/stop, connects nothing. */
class FakeLocalGateway extends EventEmitter {
	constructor() {
		super();
		this.host = "ble-gateway.0";
		this.connected = false;
		this.gattConnectTries = 1;
		this.startedWith = null;
		this.stopped = false;
	}
	start(macs) {
		this.startedWith = macs;
	}
	stop() {
		this.stopped = true;
		this.removeAllListeners();
	}
	onNotifyData() {
		return () => {};
	}
	onDeviceDisconnect() {
		return () => {};
	}
	async connectDevice() {}
	async disconnectDevice() {}
	async listGatt() {
		return { servicesList: [] };
	}
	async enableNotify() {}
	async writeChar() {}
}

/** Adapter mock: the manager's timers fire at once, states and log lines are recorded. */
function makeAdapter() {
	const logs = { debug: [], info: [], warn: [], error: [] };
	const states = new Map();
	return {
		logs,
		states,
		log: {
			debug: m => logs.debug.push(m),
			info: m => logs.info.push(m),
			warn: m => logs.warn.push(m),
			error: m => logs.error.push(m),
		},
		setTimeout: cb => setTimeout(cb, 0),
		clearTimeout: h => clearTimeout(h),
		setInterval: () => undefined,
		clearInterval: () => {},
		setStateAsync: async (id, val) => {
			states.set(id, val);
		},
		extendObjectAsync: async () => {},
		subscribeStates: () => {},
		unsubscribeStates: () => {},
		devices: new Map(),
		matchLocalDeviceToCloud: () => {},
		onRelayDataSent: () => {},
		onLocalConnected: () => {},
		onLocalDisconnected: () => {},
		onSendTimeUpdated: () => {},
		updateConnectionState: async () => {},
	};
}

/**
 * A manager with only the ble-gateway backend (no ESPHome mDNS discovery).
 *
 * @param adapter - adapter mock
 * @param localGateway - backend stand-in
 */
function makeManager(adapter, localGateway) {
	return new BleGatewayManager({
		adapter,
		protobuf: null,
		devices: [{ sn: SN, mac: MAC_STR, pin: "123456" }],
		dataInterval: 5,
		slowPollFactor: 6,
		enableEsphome: false,
		localGateway,
	});
}

describe("BleGatewayManager with the ble-gateway backend", function () {
	it("starts the backend with the configured MACs and runs no ESPHome discovery", async function () {
		const adapter = makeAdapter();
		const local = new FakeLocalGateway();
		const manager = makeManager(adapter, local);

		manager.start();
		await sleep(20);

		assert.deepStrictEqual(local.startedWith, [MAC_STR]);
		assert.ok(!adapter.logs.info.some(m => m.includes("no ESPHome gateway")), "no ESPHome discovery");
		assert.ok(!adapter.logs.debug.some(m => m.includes("mDNS")), "no mDNS scan");
		manager.stop();
		assert.strictEqual(local.stopped, true);
	});

	it("connects a configured inverter seen by the ble-gateway through it", async function () {
		const adapter = makeAdapter();
		const local = new FakeLocalGateway();
		const manager = makeManager(adapter, local);
		manager.start();

		local.emit("advertisement", { address: MAC, rssi: -60, name: `RMI-${SN}`, serviceUuidsList: [] });
		await sleep(20); // connect debounce (immediate here)

		assert.ok(
			adapter.logs.info.some(
				m => m === `Connecting BLE inverter ${SN} (${MAC_STR}) via gateway ble-gateway.0 (rssi -60)`,
			),
			adapter.logs.info.join("\n"),
		);
		manager.stop();
	});

	it("lists the ble-gateway and the inverters it sees in info.bleDiscovered", async function () {
		const adapter = makeAdapter();
		const local = new FakeLocalGateway();
		const manager = makeManager(adapter, local);
		manager.start();

		local.emit("advertisement", { address: MAC, rssi: -60, name: `RMI-${SN}`, serviceUuidsList: [] });
		await sleep(20);

		const discovered = JSON.parse(adapter.states.get("info.bleDiscovered"));
		assert.deepStrictEqual(discovered.gateways, [{ host: "ble-gateway.0", port: 0, name: "ble-gateway" }]);
		assert.strictEqual(discovered.devices[0].sn, SN);
		assert.strictEqual(discovered.devices[0].hoymiles, true);
		assert.strictEqual(discovered.devices[0].gatewayHost, "ble-gateway.0");
		manager.stop();
	});

	it("counts the ble-gateway for info.bleConnected", async function () {
		const adapter = makeAdapter();
		const local = new FakeLocalGateway();
		const manager = makeManager(adapter, local);
		manager.start();

		assert.strictEqual(manager.anyGatewayConnected(), false);
		local.connected = true;
		local.emit("connected");
		assert.strictEqual(manager.anyGatewayConnected(), true);
		assert.ok(adapter.logs.info.includes("Bluetooth gateway ble-gateway.0 connected"));
		manager.stop();
	});
});
