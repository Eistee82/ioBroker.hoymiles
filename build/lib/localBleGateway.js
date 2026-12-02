import { EventEmitter } from "node:events";
import { BleGatewayClient, } from "./ble-gateway-client.js";
import { HOYMILES_NAME_PREFIXES, HOYMILES_SERVICE_HINT } from "./bleDiscovery.js";
import { BLE_SERVICE_UUID } from "./constants.js";
import { EsphomeGateway } from "./esphomeGateway.js";
import { NATIVE_DELAY } from "./tcpConnection.js";
import { errorMessage } from "./utils.js";
export const DEFAULT_BLE_GATEWAY_INSTANCE = "ble-gateway.0";
const SUB_NAMES = "hoymiles-names";
const SUB_SERVICE = "hoymiles-service";
const SUB_DEVICES = "hoymiles-devices";
const ADVERTISEMENT_INTERVAL_MS = 2000;
const DISCOVER_TIMEOUT_MS = 15000;
const CONNECT_TIMEOUT_MS = 15000;
const RETRYABLE_CONNECT_ERROR = /Unknown Connection Identifier|Disconnected \d+|Connection Failed to be Established/i;
const CONNECT_RETRY_DELAY_MS = 500;
const MAX_WRITE_WITHOUT_RESPONSE = 256 - 3;
export class LocalBleGateway extends EventEmitter {
    host;
    client;
    gattConnectTries = 1;
    log;
    waiter;
    ready;
    stopped;
    links;
    notifyListeners;
    goneListeners;
    connectQueue;
    oversizeWarned;
    constructor(options) {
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
    get connected() {
        return this.ready && !this.stopped && this.client.isGatewayAlive();
    }
    start(macs) {
        if (this.stopped) {
            return;
        }
        const onPacket = (packet) => this.onPacket(packet);
        const subscriptions = [
            this.client.subscribe(SUB_NAMES, { namePrefixes: HOYMILES_NAME_PREFIXES.map(p => p.toLowerCase()) }, onPacket, ADVERTISEMENT_INTERVAL_MS),
            this.client.subscribe(SUB_SERVICE, { serviceUuids: [BLE_SERVICE_UUID, HOYMILES_SERVICE_HINT] }, onPacket, ADVERTISEMENT_INTERVAL_MS),
        ];
        const addresses = [...new Set(macs.map(toGatewayAddress).filter((a) => !!a))];
        if (addresses.length) {
            subscriptions.push(this.client.subscribe(SUB_DEVICES, { macs: addresses }, onPacket, ADVERTISEMENT_INTERVAL_MS));
        }
        Promise.all(subscriptions).catch(err => this.log.warn(`[${this.host}] subscribe failed: ${errorMessage(err)}`));
    }
    stop() {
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
    onNotifyData(mac, handle, cb) {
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
    onDeviceDisconnect(mac, cb) {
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
    connectDevice(mac) {
        const run = () => this.openLink(mac);
        const result = this.connectQueue.then(run, run);
        this.connectQueue = result.catch(() => undefined);
        return result;
    }
    disconnectDevice(mac) {
        return this.closeLink(mac);
    }
    listGatt(mac) {
        const link = this.links.get(mac);
        if (!link) {
            return Promise.reject(this.notConnected(mac));
        }
        const services = new Map();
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
    async enableNotify(mac, handle) {
        const { link, ch } = this.characteristic(mac, handle);
        await link.conn.subscribe(ch.uuid, data => this.dispatchNotify(mac, handle, data), ch.serviceUuid);
    }
    async writeChar(mac, handle, value, withResponse = false) {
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
    onGatewayReady(ready) {
        if (this.stopped || ready === this.ready) {
            return;
        }
        this.ready = ready;
        this.emit(ready ? "connected" : "disconnected");
    }
    onPacket(packet) {
        if (this.stopped) {
            return;
        }
        const address = EsphomeGateway.macToNumber(packet.address || "");
        if (!Number.isFinite(address)) {
            return;
        }
        const adv = {
            address,
            rssi: packet.rssi,
            name: packet.localName ?? "",
            serviceUuidsList: packet.serviceUuids ?? [],
            addressType: packet.addressType === "random" ? 1 : packet.addressType === "public" ? 0 : undefined,
        };
        this.emit("advertisement", adv);
    }
    async openLink(mac) {
        if (this.stopped) {
            throw new Error(`${this.host} backend stopped`);
        }
        await this.closeLink(mac);
        const address = macString(mac).toLowerCase();
        const conn = await this.gattConnect(address);
        if (this.stopped) {
            await conn.disconnect();
            throw new Error(`${this.host} backend stopped`);
        }
        const link = { conn, handles: new Map() };
        conn.characteristics.forEach((ch, i) => link.handles.set(i + 1, ch));
        conn.onDisconnect(reason => this.onLinkLost(mac, link, reason));
        this.links.set(mac, link);
        this.log.debug(`[${this.host}] ${address} connected (${conn.characteristics.length} characteristics)`);
    }
    async gattConnect(address) {
        const opts = { discoverTimeoutMs: DISCOVER_TIMEOUT_MS, connectTimeoutMs: CONNECT_TIMEOUT_MS };
        try {
            return await this.client.gattConnect(address, opts);
        }
        catch (err) {
            if (this.stopped || !RETRYABLE_CONNECT_ERROR.test(errorMessage(err))) {
                throw err;
            }
            this.log.debug(`[${this.host}] connect to ${address} failed (${errorMessage(err)}), retrying`);
        }
        await this.waiter.delay(CONNECT_RETRY_DELAY_MS);
        return this.client.gattConnect(address, opts);
    }
    async closeLink(mac) {
        const link = this.links.get(mac);
        if (!link) {
            return;
        }
        this.links.delete(mac);
        await link.conn.disconnect();
    }
    onLinkLost(mac, link, reason) {
        if (this.links.get(mac) !== link) {
            return;
        }
        this.links.delete(mac);
        this.log.debug(`[${this.host}] ${macString(mac)} disconnected: ${reason}`);
        for (const cb of [...(this.goneListeners.get(mac) ?? [])]) {
            try {
                cb();
            }
            catch (err) {
                this.log.debug(`[${this.host}] link-loss listener failed: ${errorMessage(err)}`);
            }
        }
    }
    dispatchNotify(mac, handle, data) {
        for (const cb of [...(this.notifyListeners.get(`${mac}/${handle}`) ?? [])]) {
            cb(data);
        }
    }
    characteristic(mac, handle) {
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
    notConnected(mac) {
        return new Error(`${macString(mac)} is not connected through ${this.host}`);
    }
}
function macString(mac) {
    return EsphomeGateway.macToString(mac);
}
function toGatewayAddress(mac) {
    const hex = (mac || "").replace(/[^0-9a-fA-F]/g, "");
    return hex.length === 12 ? (hex.toLowerCase().match(/.{2}/g) ?? []).join(":") : "";
}
export default LocalBleGateway;
//# sourceMappingURL=localBleGateway.js.map