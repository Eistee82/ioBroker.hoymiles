import { EventEmitter } from "node:events";
import {
	BleGatewayClient,
	type BleGattCharacteristic,
	type BleGattConnection,
	type BleGatewayPacket,
} from "./ble-gateway-client.js";
import type { BleAdvertisement, BleGattService, BleProxy } from "./bleProxy.js";
import { HOYMILES_NAME_PREFIXES, HOYMILES_SERVICE_HINT } from "./bleDiscovery.js";
import { BLE_SERVICE_UUID } from "./constants.js";
import { EsphomeGateway, type GatewayLogger } from "./esphomeGateway.js";
import { NATIVE_DELAY, type DelayProvider } from "./tcpConnection.js";
import { errorMessage } from "./utils.js";

/** The ble-gateway instance used when none is configured. */
export const DEFAULT_BLE_GATEWAY_INSTANCE = "ble-gateway.0";

/** What the ble-gateway client needs from the adapter (log, sendTo, the foreign-state calls). */
export type BleGatewayAdapter = ConstructorParameters<typeof BleGatewayClient>[0];

/** Subscription ids at the gateway (one filter each: the gateway ANDs criteria within a filter). */
const SUB_NAMES = "hoymiles-names";
const SUB_SERVICE = "hoymiles-service";
const SUB_DEVICES = "hoymiles-devices";

/**
 * The gateway forwards at most one advertisement per device and subscription in this interval. Every
 * packet is an ioBroker message; best-gateway selection (3 s debounce, 30 s RSSI window) and the
 * discovered list need far fewer than a device sends.
 */
const ADVERTISEMENT_INTERVAL_MS = 2000;

/** How long the inverter may take to show up in the gateway's scan, and the link to come up. */
const DISCOVER_TIMEOUT_MS = 15000;
const CONNECT_TIMEOUT_MS = 15000;

/**
 * Connect errors where the controller lost the link while setting it up (HCI 0x02 "Unknown Connection
 * Identifier", 0x3E "Connection Failed to be Established"). Common with cheap USB dongles and devices
 * at the edge of the range; a second attempt usually succeeds. Anything else (device not seen, owned
 * by another adapter) is left to the reconnect backoff of {@link BleConnection}.
 */
const RETRYABLE_CONNECT_ERROR = /Unknown Connection Identifier|Disconnected \d+|Connection Failed to be Established/i;
const CONNECT_RETRY_DELAY_MS = 500;

/**
 * Largest value one write without response can carry through the gateway.
 *
 * GAP: the gateway's noble asks for an ATT MTU of 256 right after connecting and does not split a
 * write without response, and the gateway does not report the negotiated MTU (ESPHome does, in
 * `BluetoothDeviceConnectionResponse.mtu`). So 256 - 3 is the most a frame can ever be — the real
 * limit is lower when the inverter offers a smaller MTU, and that cannot be seen from here. The
 * inverter frames are written whole, like over ESPHome (handshake ~40 B, polls ~60 B, SetConfig
 * ~160 B), so they fit unless the inverter refuses the MTU exchange.
 */
const MAX_WRITE_WITHOUT_RESPONSE = 256 - 3;

/** An open GATT connection held by the gateway, with the handles {@link BleConnection} works with. */
interface DeviceLink {
	conn: BleGattConnection;
	/** Handles are ours: the gateway addresses characteristics by UUID, BleConnection by handle. */
	handles: Map<number, BleGattCharacteristic>;
}

/** Options for {@link LocalBleGateway}. */
export interface LocalBleGatewayOptions {
	/** The adapter instance (for sendTo, the gateway's `alive` state and the log). */
	adapter: BleGatewayAdapter;
	/** ble-gateway instance, default {@link DEFAULT_BLE_GATEWAY_INSTANCE}. */
	instance?: string;
	/** Waits between connect attempts; the adapter, so they end on unload. */
	waiter?: DelayProvider;
}

/**
 * The Bluetooth controller of the ioBroker host, used through the `ble-gateway` adapter. That
 * adapter owns the controller and shares it with other Bluetooth adapters over the message bus:
 * it forwards advertisements that match our subscriptions and holds GATT connections on our behalf.
 *
 * This class is a {@link BleProxy} like {@link EsphomeGateway}, so {@link BleGatewayManager} and
 * {@link BleConnection} drive it unchanged. The differences are bridged here:
 *
 * - Characteristics: the gateway addresses them by UUID, BleConnection by handle. Each connection
 *   numbers its characteristics, and those numbers serve as handles.
 * - CCCD: the gateway has no descriptor access, but its subscribe makes noble write the CCCD
 *   (notify, or indicate when the characteristic only indicates). So {@link enableNotify} enables
 *   the notifications completely and this class has no `writeDescriptor`.
 * - MTU: not reported by the gateway — see {@link MAX_WRITE_WITHOUT_RESPONSE}.
 * - Pairing/bonding: none, and none is needed: the inverter pairs in the application protocol (PIN).
 * - Connection parameters: chosen by the gateway (noble defaults); nothing to set here, like ESPHome.
 *
 * `connected` is true while the gateway runs and has accepted our advertisement subscription.
 *
 * Emits: `connected`, `disconnected`, `advertisement` ({@link BleAdvertisement}).
 */
export class LocalBleGateway extends EventEmitter implements BleProxy {
	/** The ble-gateway instance (shown where an ESPHome proxy shows its host). */
	readonly host: string;
	/** The message client; the adapter forwards `message`, `stateChange` and `unload` to it. */
	readonly client: BleGatewayClient;
	/**
	 * One GATT connect per round: connectDevice() already retries the errors worth retrying, and a
	 * device that is not advertising (at night) costs the whole discover timeout per attempt.
	 */
	readonly gattConnectTries = 1;

	private readonly log: GatewayLogger;
	private readonly waiter: DelayProvider;
	private ready: boolean;
	private stopped: boolean;
	/** Open links by numeric MAC. */
	private readonly links: Map<number, DeviceLink>;
	/** Notification listeners by "mac/handle". */
	private readonly notifyListeners: Map<string, Set<(data: Buffer) => void>>;
	/** Link-loss listeners by numeric MAC. */
	private readonly goneListeners: Map<number, Set<() => void>>;
	/** Connects run one after the other (see connectDevice). */
	private connectQueue: Promise<unknown>;
	/** MACs whose oversized write was already warned about. */
	private readonly oversizeWarned: Set<number>;

	/** @param options - backend configuration */
	constructor(options: LocalBleGatewayOptions) {
		super();
		this.host = (options.instance || "").trim() || DEFAULT_BLE_GATEWAY_INSTANCE;
		this.log = options.adapter.log;
		this.waiter = options.waiter ?? NATIVE_DELAY;
		this.ready = false;
		this.stopped = false;
		this.links = new Map();
		this.notifyListeners = new Map();
		this.goneListeners = new Map();
		this.connectQueue = Promise.resolve();
		this.oversizeWarned = new Set();
		this.client = new BleGatewayClient(options.adapter, this.host, ready => this.onGatewayReady(ready));
	}

	/** True while the gateway runs and has accepted our advertisement subscription. */
	get connected(): boolean {
		return this.ready && !this.stopped && this.client.isGatewayAlive();
	}

	/**
	 * Subscribe to the advertisements of Hoymiles inverters ({@link isHoymilesAdvertisement}: name
	 * prefix OR service UUID — two filters, because the gateway ANDs the criteria of one filter) and
	 * of the configured devices, whatever they advertise. Unlike an ESPHome proxy the gateway does not
	 * hand over every device nearby, so `info.bleDiscovered` lists only these.
	 *
	 * @param macs - MACs of the configured inverters ("AA:BB:CC:DD:EE:FF", any separators)
	 */
	start(macs: string[]): void {
		if (this.stopped) {
			return;
		}
		const onPacket = (packet: BleGatewayPacket): void => this.onPacket(packet);
		const subscriptions: Array<Promise<void>> = [
			// ble-gateway 0.1.3 lower-cases the name, but not the prefixes it compares it with — so they
			// go out in lower case, which matches case-insensitively with this and later versions.
			this.client.subscribe(
				SUB_NAMES,
				{ namePrefixes: HOYMILES_NAME_PREFIXES.map(p => p.toLowerCase()) },
				onPacket,
				ADVERTISEMENT_INTERVAL_MS,
			),
			// The full Hoymiles UUID, and its 16-bit part in case an inverter advertises only that.
			this.client.subscribe(
				SUB_SERVICE,
				{ serviceUuids: [BLE_SERVICE_UUID, HOYMILES_SERVICE_HINT] },
				onPacket,
				ADVERTISEMENT_INTERVAL_MS,
			),
		];
		const addresses = [...new Set(macs.map(toGatewayAddress).filter((a): a is string => !!a))];
		if (addresses.length) {
			subscriptions.push(
				this.client.subscribe(SUB_DEVICES, { macs: addresses }, onPacket, ADVERTISEMENT_INTERVAL_MS),
			);
		}
		Promise.all(subscriptions).catch(err => this.log.warn(`[${this.host}] subscribe failed: ${errorMessage(err)}`));
	}

	/** Close all links, drop the subscriptions and all listeners. Idempotent. */
	stop(): void {
		if (this.stopped) {
			return;
		}
		this.stopped = true;
		this.ready = false;
		for (const mac of [...this.links.keys()]) {
			void this.closeLink(mac);
		}
		this.notifyListeners.clear();
		this.goneListeners.clear();
		this.client.unsubscribe().catch(err => this.log.debug(`[${this.host}] unsubscribe: ${errorMessage(err)}`));
		this.removeAllListeners();
	}

	/**
	 * Receive the notifications of one characteristic. Returns an unsubscribe function.
	 *
	 * @param mac - numeric BLE address
	 * @param handle - characteristic handle from {@link listGatt}
	 * @param cb - called with each notified value
	 */
	onNotifyData(mac: number, handle: number, cb: (data: Buffer) => void): () => void {
		const key = `${mac}/${handle}`;
		let set = this.notifyListeners.get(key);
		if (!set) {
			set = new Set();
			this.notifyListeners.set(key, set);
		}
		set.add(cb);
		return () => {
			const current = this.notifyListeners.get(key);
			current?.delete(cb);
			if (current && current.size === 0) {
				this.notifyListeners.delete(key);
			}
		};
	}

	/**
	 * Learn that a device dropped its link (out of range, powered down, gateway stopped). Our own
	 * disconnects are not reported. Returns an unsubscribe function.
	 *
	 * BleConnection unsubscribes only when it is done with the device for good (adapter stops, PIN
	 * rejected). The gateway would keep the link open until then, which blocks the inverter for the
	 * S-Miles app — so the link is closed once the last listener for the device is gone.
	 *
	 * @param mac - numeric BLE address
	 * @param cb - called when the device is gone
	 */
	onDeviceDisconnect(mac: number, cb: () => void): () => void {
		let set = this.goneListeners.get(mac);
		if (!set) {
			set = new Set();
			this.goneListeners.set(mac, set);
		}
		set.add(cb);
		return () => {
			const current = this.goneListeners.get(mac);
			if (!current?.delete(cb)) {
				return;
			}
			if (current.size === 0) {
				this.goneListeners.delete(mac);
				void this.closeLink(mac);
			}
		};
	}

	/**
	 * Connect a device through the gateway. Connects run one at a time: the gateway serialises them
	 * anyway, and a request queued behind another inverter's connect would run out of time while it
	 * waits. A connect that failed while the link was being set up is tried once more.
	 *
	 * The address type is not needed: the gateway knows the device from its own scan.
	 *
	 * @param mac - numeric BLE address
	 */
	connectDevice(mac: number): Promise<void> {
		const run = (): Promise<void> => this.openLink(mac);
		const result = this.connectQueue.then(run, run);
		this.connectQueue = result.catch(() => undefined);
		return result;
	}

	/**
	 * Close the link to a device (best-effort, never rejects).
	 *
	 * @param mac - numeric BLE address
	 */
	disconnectDevice(mac: number): Promise<void> {
		return this.closeLink(mac);
	}

	/**
	 * The services and characteristics the gateway discovered, with our handles.
	 *
	 * @param mac - numeric BLE address
	 */
	listGatt(mac: number): Promise<{ servicesList: BleGattService[] }> {
		const link = this.links.get(mac);
		if (!link) {
			return Promise.reject(this.notConnected(mac));
		}
		const services = new Map<string, BleGattService>();
		for (const [handle, ch] of link.handles) {
			let svc = services.get(ch.serviceUuid);
			if (!svc) {
				svc = { uuid: ch.serviceUuid, characteristicsList: [] };
				services.set(ch.serviceUuid, svc);
			}
			svc.characteristicsList.push({ uuid: ch.uuid, handle });
		}
		return Promise.resolve({ servicesList: [...services.values()] });
	}

	/**
	 * Enable notifications. The gateway's subscribe also writes the CCCD (noble looks up the 0x2902
	 * descriptor of the characteristic and sets notify — or indicate if the characteristic only
	 * indicates; indications are confirmed by noble and arrive here like notifications).
	 *
	 * @param mac - numeric BLE address
	 * @param handle - characteristic handle
	 */
	async enableNotify(mac: number, handle: number): Promise<void> {
		const { link, ch } = this.characteristic(mac, handle);
		await link.conn.subscribe(ch.uuid, data => this.dispatchNotify(mac, handle, data), ch.serviceUuid);
	}

	/**
	 * Write bytes to a characteristic. A write without response (what BleConnection uses, like over
	 * ESPHome) goes out as one ATT Write Command; see {@link MAX_WRITE_WITHOUT_RESPONSE} for its limit.
	 * A write with response that does not fit is split by noble into a prepared (long) write.
	 *
	 * @param mac - numeric BLE address
	 * @param handle - characteristic handle
	 * @param value - bytes to write
	 * @param withResponse - request a write-response ack (default false = write without response)
	 */
	async writeChar(mac: number, handle: number, value: Buffer, withResponse = false): Promise<void> {
		const { link, ch } = this.characteristic(mac, handle);
		if (!withResponse && value.length > MAX_WRITE_WITHOUT_RESPONSE) {
			const msg = `${value.length}-byte write to ${macString(mac)} is longer than one write through ${this.host} can carry (${MAX_WRITE_WITHOUT_RESPONSE} bytes)`;
			if (!this.oversizeWarned.has(mac)) {
				this.oversizeWarned.add(mac);
				this.log.warn(`[${this.host}] ${msg} — not sent`);
			}
			throw new Error(msg);
		}
		await link.conn.write(ch.uuid, value, !withResponse, ch.serviceUuid);
	}

	// --- internals -----------------------------------------------------------

	private onGatewayReady(ready: boolean): void {
		if (this.stopped || ready === this.ready) {
			return;
		}
		this.ready = ready;
		this.emit(ready ? "connected" : "disconnected");
	}

	private onPacket(packet: BleGatewayPacket): void {
		if (this.stopped) {
			return;
		}
		const address = EsphomeGateway.macToNumber(packet.address || "");
		if (!Number.isFinite(address)) {
			return;
		}
		const adv: BleAdvertisement = {
			address,
			rssi: packet.rssi,
			name: packet.localName ?? "",
			serviceUuidsList: packet.serviceUuids ?? [],
			addressType: packet.addressType === "random" ? 1 : packet.addressType === "public" ? 0 : undefined,
		};
		this.emit("advertisement", adv);
	}

	private async openLink(mac: number): Promise<void> {
		if (this.stopped) {
			throw new Error(`${this.host} backend stopped`);
		}
		await this.closeLink(mac); // a stale link of ours would make the gateway refuse
		const address = macString(mac).toLowerCase();
		const conn = await this.gattConnect(address);
		if (this.stopped) {
			await conn.disconnect();
			throw new Error(`${this.host} backend stopped`);
		}
		const link: DeviceLink = { conn, handles: new Map() };
		conn.characteristics.forEach((ch, i) => link.handles.set(i + 1, ch));
		conn.onDisconnect(reason => this.onLinkLost(mac, link, reason));
		this.links.set(mac, link);
		this.log.debug(`[${this.host}] ${address} connected (${conn.characteristics.length} characteristics)`);
	}

	private async gattConnect(address: string): Promise<BleGattConnection> {
		const opts = { discoverTimeoutMs: DISCOVER_TIMEOUT_MS, connectTimeoutMs: CONNECT_TIMEOUT_MS };
		try {
			return await this.client.gattConnect(address, opts);
		} catch (err) {
			if (this.stopped || !RETRYABLE_CONNECT_ERROR.test(errorMessage(err))) {
				throw err;
			}
			this.log.debug(`[${this.host}] connect to ${address} failed (${errorMessage(err)}), retrying`);
		}
		await this.waiter.delay(CONNECT_RETRY_DELAY_MS);
		return this.client.gattConnect(address, opts);
	}

	private async closeLink(mac: number): Promise<void> {
		const link = this.links.get(mac);
		if (!link) {
			return;
		}
		this.links.delete(mac);
		await link.conn.disconnect(); // never rejects; a link already gone is fine
	}

	private onLinkLost(mac: number, link: DeviceLink, reason: string): void {
		if (this.links.get(mac) !== link) {
			return;
		}
		this.links.delete(mac);
		this.log.debug(`[${this.host}] ${macString(mac)} disconnected: ${reason}`);
		for (const cb of [...(this.goneListeners.get(mac) ?? [])]) {
			try {
				cb();
			} catch (err) {
				this.log.debug(`[${this.host}] link-loss listener failed: ${errorMessage(err)}`);
			}
		}
	}

	private dispatchNotify(mac: number, handle: number, data: Buffer): void {
		for (const cb of [...(this.notifyListeners.get(`${mac}/${handle}`) ?? [])]) {
			cb(data);
		}
	}

	private characteristic(mac: number, handle: number): { link: DeviceLink; ch: BleGattCharacteristic } {
		const link = this.links.get(mac);
		if (!link) {
			throw this.notConnected(mac);
		}
		const ch = link.handles.get(handle);
		if (!ch) {
			throw new Error(`No characteristic with handle ${handle} on ${macString(mac)}`);
		}
		return { link, ch };
	}

	private notConnected(mac: number): Error {
		return new Error(`${macString(mac)} is not connected through ${this.host}`);
	}
}

/**
 * "AA:BB:CC:DD:EE:FF" for a numeric MAC.
 *
 * @param mac - numeric BLE address
 */
function macString(mac: number): string {
	return EsphomeGateway.macToString(mac);
}

/**
 * A configured MAC in the gateway's form ("aa:bb:cc:dd:ee:ff"), or "" if it is not a MAC.
 *
 * @param mac - MAC with any separators
 */
function toGatewayAddress(mac: string): string {
	const hex = (mac || "").replace(/[^0-9a-fA-F]/g, "");
	return hex.length === 12 ? (hex.toLowerCase().match(/.{2}/g) ?? []).join(":") : "";
}

export default LocalBleGateway;
