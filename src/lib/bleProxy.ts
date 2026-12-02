import type { EventEmitter } from "node:events";

/**
 * A BLE advertisement as a gateway reports it — the fields {@link BleGatewayManager} uses. An ESPHome
 * `BluetoothLEAdvertisementResponse` has this shape; the ble-gateway backend maps its packets onto it.
 */
export interface BleAdvertisement {
	/** Numeric BLE address (48 bit). */
	address: number;
	/** Signal strength in dBm. */
	rssi: number;
	/** Advertised local name. */
	name?: string;
	/** Advertised service UUIDs. */
	serviceUuidsList?: string[];
	/** BLE address type (0 = public, 1 = random). */
	addressType?: number;
}

/** One GATT service of a connected device, as {@link BleProxy.listGatt} returns it. */
export interface BleGattService {
	/** Service UUID. */
	uuid?: string;
	/** The service's characteristics, each with the handle the other calls take. */
	characteristicsList: Array<{ uuid: string; handle: number }>;
}

/**
 * A Bluetooth proxy that tunnels the GATT traffic of BLE inverters — an ESPHome Bluetooth Proxy on the
 * network ({@link EsphomeGateway}) or the host's own controller, shared by the ioBroker `ble-gateway`
 * adapter ({@link LocalBleGateway}). This is all {@link BleConnection} and {@link BleGatewayManager}
 * use, so the inverter protocol runs unchanged over either.
 *
 * Emits: `connected`, `disconnected`, `error` (Error), `advertisement` ({@link BleAdvertisement}).
 */
export interface BleProxy extends EventEmitter {
	/** Label for logs: the proxy's host, or the ble-gateway instance. */
	readonly host: string;
	/** True while the proxy can connect devices. */
	readonly connected: boolean;
	/**
	 * GATT connect attempts per connection round (default 6 in {@link BleConnection}, which the ESPHome
	 * proxy needs because its first connect against an occupied slot fails).
	 */
	readonly gattConnectTries?: number;
	/** Close the proxy permanently and drop all listeners. */
	stop(): void;
	/**
	 * Receive the notifications of one characteristic. Returns an unsubscribe function.
	 *
	 * @param mac - numeric BLE address
	 * @param handle - characteristic handle from {@link listGatt}
	 * @param cb - called with each notified value
	 */
	onNotifyData(mac: number, handle: number, cb: (data: Buffer) => void): () => void;
	/**
	 * Learn that a device dropped its GATT link while the proxy stays up. Returns an unsubscribe function.
	 *
	 * @param mac - numeric BLE address
	 * @param cb - called when the device is gone
	 */
	onDeviceDisconnect(mac: number, cb: () => void): () => void;
	/**
	 * Open a GATT connection to a device.
	 *
	 * @param mac - numeric BLE address
	 * @param addressType - BLE address type from the advertisement (0 = public, 1 = random)
	 */
	connectDevice(mac: number, addressType?: number): Promise<void>;
	/**
	 * Close the GATT connection to a device (best-effort).
	 *
	 * @param mac - numeric BLE address
	 */
	disconnectDevice(mac: number): Promise<void>;
	/**
	 * List the services and characteristics of a connected device.
	 *
	 * @param mac - numeric BLE address
	 */
	listGatt(mac: number): Promise<{ servicesList: BleGattService[] }>;
	/**
	 * Enable notifications on a characteristic.
	 *
	 * @param mac - numeric BLE address
	 * @param handle - characteristic handle
	 */
	enableNotify(mac: number, handle: number): Promise<void>;
	/**
	 * Write bytes to a characteristic.
	 *
	 * @param mac - numeric BLE address
	 * @param handle - characteristic handle
	 * @param value - bytes to write
	 * @param withResponse - request a write-response ack (default false = write without response)
	 */
	writeChar(mac: number, handle: number, value: Buffer, withResponse?: boolean): Promise<void>;
	/**
	 * Write a descriptor by handle. Optional: a proxy without descriptor access must set the CCCD
	 * itself in {@link enableNotify}.
	 *
	 * @param mac - numeric BLE address
	 * @param handle - descriptor handle
	 * @param value - bytes to write
	 */
	writeDescriptor?(mac: number, handle: number, value: Buffer): Promise<void>;
}
