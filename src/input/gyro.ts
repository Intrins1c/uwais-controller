import { GAMEPAD_BUTTON_BITS, GamepadState } from '../hid/gamepad';
import { TRIGGER_BUTTON_THRESHOLD } from './resolveState';

export type GyroMode = 'off' | 'rightStick' | 'mouse';
export type GyroActivation = 'always' | 'l2' | 'r2';

export interface GyroSample {
  /** Screen-aligned pitch angular velocity (rad/s, nose up positive). */
  pitch: number;
  /** Screen-aligned yaw angular velocity (rad/s, turn left positive). */
  yaw: number;
  /** Screen-aligned roll angular velocity (rad/s). */
  roll: number;
  /** Delta time since previous sample in seconds. */
  dt: number;
}

export interface GyroOptions {
  mode: GyroMode;
  activation: GyroActivation;
  sensitivity: number;
  invertY: boolean;
}

const GYRO_DEADZONE_RAD_S = 0.04;
const STICK_GAIN = 0.45;
const MOUSE_GAIN = 380;
const ROLL_BLEND = 0.45;

function applyGyroDeadzone(value: number): number {
  if (Math.abs(value) <= GYRO_DEADZONE_RAD_S) {
    return 0;
  }
  return value - Math.sign(value) * GYRO_DEADZONE_RAD_S;
}

export function isGyroActive(
  activation: GyroActivation,
  gamepad: GamepadState,
): boolean {
  switch (activation) {
    case 'always':
      return true;
    case 'l2':
      return (
        gamepad.lt > TRIGGER_BUTTON_THRESHOLD ||
        (gamepad.buttons & (1 << GAMEPAD_BUTTON_BITS.l2)) !== 0
      );
    case 'r2':
      return (
        gamepad.rt > TRIGGER_BUTTON_THRESHOLD ||
        (gamepad.buttons & (1 << GAMEPAD_BUTTON_BITS.r2)) !== 0
      );
  }
}

/** Maps a gyroscope velocity sample into a clamped right-stick deflection. */
export function gyroToStick(
  sample: GyroSample,
  options: GyroOptions,
): [number, number] {
  const turn =
    applyGyroDeadzone(sample.yaw) + applyGyroDeadzone(sample.roll) * ROLL_BLEND;
  const pitch = applyGyroDeadzone(sample.pitch) * (options.invertY ? -1 : 1);

  let x = -turn * options.sensitivity * STICK_GAIN;
  let y = -pitch * options.sensitivity * STICK_GAIN;

  const magnitude = Math.hypot(x, y);
  if (magnitude > 1) {
    x /= magnitude;
    y /= magnitude;
  }
  return [x === 0 ? 0 : x, y === 0 ? 0 : y];
}

/** Maps a gyroscope velocity sample into relative mouse pixels for the frame. */
export function gyroToMouseDelta(
  sample: GyroSample,
  options: GyroOptions,
): [number, number] {
  const turn =
    applyGyroDeadzone(sample.yaw) + applyGyroDeadzone(sample.roll) * ROLL_BLEND;
  const pitch = applyGyroDeadzone(sample.pitch) * (options.invertY ? -1 : 1);

  const scale = sample.dt * options.sensitivity * MOUSE_GAIN;
  const dx = -turn * scale;
  const dy = -pitch * scale;
  return [dx === 0 ? 0 : dx, dy === 0 ? 0 : dy];
}
