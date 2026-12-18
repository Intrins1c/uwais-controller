import type { CodegenTypes, TurboModule } from 'react-native';
import { TurboModuleRegistry } from 'react-native';

export type NativeHost = {
  address: string;
  name: string;
  /** 'computer' | 'phone' | 'tv' | 'other' */
  kind: string;
};

export type NativeHidStatus = {
  /** False when the phone's Bluetooth stack has no HID device profile. */
  supported: boolean;
  bluetoothEnabled: boolean;
  /** True once the HID app is registered and hosts can see the controller. */
  registered: boolean;
  /** 'disconnected' | 'connecting' | 'connected' | 'disconnecting' */
  connection: string;
  /** Empty when no host is connected. */
  hostAddress: string;
  hostName: string;
};

export type NativeGamepadInput = {
  /** Bitmask built from GAMEPAD_BUTTON_BITS. */
  buttons: number;
  dpadUp: boolean;
  dpadDown: boolean;
  dpadLeft: boolean;
  dpadRight: boolean;
  lx: number;
  ly: number;
  rx: number;
  ry: number;
  lt: number;
  rt: number;
};

export type NativeGyroInput = {
  /** Screen-aligned pitch angular velocity (rad/s, nose up positive). */
  pitch: number;
  /** Screen-aligned yaw angular velocity (rad/s, turn left positive). */
  yaw: number;
  /** Screen-aligned roll angular velocity (rad/s). */
  roll: number;
  /** Delta time since previous sample in seconds. */
  dt: number;
};

export interface Spec extends TurboModule {
  getStatus(): Promise<NativeHidStatus>;
  start(): Promise<void>;
  stop(): Promise<void>;
  getPairedHosts(): Promise<Array<NativeHost>>;
  connect(address: string): Promise<void>;
  disconnect(): Promise<void>;
  requestEnable(): Promise<boolean>;
  requestDiscoverable(durationSeconds: number): Promise<boolean>;
  sendReport(reportId: number, data: Array<number>): void;
  setMode(mode: string): Promise<void>;
  setRumbleEnabled(enabled: boolean): void;
  setGyroEnabled(enabled: boolean): void;
  setScreenDimmed(dimmed: boolean): void;

  readonly onStatusChanged: CodegenTypes.EventEmitter<NativeHidStatus>;
  readonly onGamepadInput: CodegenTypes.EventEmitter<NativeGamepadInput>;
  readonly onGyroInput: CodegenTypes.EventEmitter<NativeGyroInput>;
}

export default TurboModuleRegistry.get<Spec>('HidDevice');
