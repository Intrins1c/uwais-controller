import {
  GAMEPAD_BUTTON_BITS,
  GamepadButton,
  GamepadState,
  hatFromDirections,
} from '../hid/gamepad';
import { Control } from '../layouts/types';
import { TRIGGER_BUTTON_THRESHOLD, applyDeadzone } from './resolveState';
import { ActivityMap, ControlActivity, IDLE_ACTIVITY } from './types';

export interface PhysicalGamepadInput {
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
}

export const NEUTRAL_PHYSICAL_GAMEPAD: PhysicalGamepadInput = {
  buttons: 0,
  dpadUp: false,
  dpadDown: false,
  dpadLeft: false,
  dpadRight: false,
  lx: 0,
  ly: 0,
  rx: 0,
  ry: 0,
  lt: 0,
  rt: 0,
};

export interface PhysicalGamepadOptions {
  deadzone: number;
  swapAbXy?: boolean;
}

const SOUTH_MASK = 1 << GAMEPAD_BUTTON_BITS.south;
const EAST_MASK = 1 << GAMEPAD_BUTTON_BITS.east;
const WEST_MASK = 1 << GAMEPAD_BUTTON_BITS.west;
const NORTH_MASK = 1 << GAMEPAD_BUTTON_BITS.north;
const FACE_MASK = SOUTH_MASK | EAST_MASK | WEST_MASK | NORTH_MASK;

const L2_MASK = 1 << GAMEPAD_BUTTON_BITS.l2;
const R2_MASK = 1 << GAMEPAD_BUTTON_BITS.r2;

/** Swaps A/B (south/east) and X/Y (west/north) for handhelds kept in Nintendo mode. */
export function swapAbXyBits(buttons: number): number {
  let result = buttons & ~FACE_MASK;
  if ((buttons & SOUTH_MASK) !== 0) {
    result |= EAST_MASK;
  }
  if ((buttons & EAST_MASK) !== 0) {
    result |= SOUTH_MASK;
  }
  if ((buttons & WEST_MASK) !== 0) {
    result |= NORTH_MASK;
  }
  if ((buttons & NORTH_MASK) !== 0) {
    result |= WEST_MASK;
  }
  return result;
}

interface NormalizedPhysical {
  buttons: number;
  lt: number;
  rt: number;
  lx: number;
  ly: number;
  rx: number;
  ry: number;
  dpadX: number;
  dpadY: number;
}

function normalizePhysical(
  input: PhysicalGamepadInput,
  options: PhysicalGamepadOptions,
): NormalizedPhysical {
  let buttons = options.swapAbXy ? swapAbXyBits(input.buttons) : input.buttons;
  const rawLt = clamp01(input.lt);
  const rawRt = clamp01(input.rt);
  const lt = rawLt > 0 ? rawLt : (buttons & L2_MASK) !== 0 ? 1 : 0;
  const rt = rawRt > 0 ? rawRt : (buttons & R2_MASK) !== 0 ? 1 : 0;

  if (lt > TRIGGER_BUTTON_THRESHOLD) {
    buttons |= L2_MASK;
  }
  if (rt > TRIGGER_BUTTON_THRESHOLD) {
    buttons |= R2_MASK;
  }

  const [lx, ly] = applyDeadzone(input.lx, input.ly, options.deadzone);
  const [rx, ry] = applyDeadzone(input.rx, input.ry, options.deadzone);
  const dpadX = (input.dpadRight ? 1 : 0) - (input.dpadLeft ? 1 : 0);
  const dpadY = (input.dpadDown ? 1 : 0) - (input.dpadUp ? 1 : 0);

  return { buttons, lt, rt, lx, ly, rx, ry, dpadX, dpadY };
}

function isGamepadButtonPressed(
  button: GamepadButton,
  buttons: number,
  input: PhysicalGamepadInput,
): boolean {
  switch (button) {
    case 'dpadUp':
      return input.dpadUp;
    case 'dpadDown':
      return input.dpadDown;
    case 'dpadLeft':
      return input.dpadLeft;
    case 'dpadRight':
      return input.dpadRight;
    default:
      return (buttons & (1 << GAMEPAD_BUTTON_BITS[button])) !== 0;
  }
}

/** Maps active physical inputs onto matching on-screen controls so they light up. */
export function physicalActivitiesForControls(
  controls: Control[],
  input: PhysicalGamepadInput,
  options: PhysicalGamepadOptions,
): Map<string, ControlActivity> {
  const result = new Map<string, ControlActivity>();
  const norm = normalizePhysical(input, options);

  for (const control of controls) {
    switch (control.kind) {
      case 'button': {
        if (
          control.binding.type === 'gamepad' &&
          isGamepadButtonPressed(control.binding.button, norm.buttons, input)
        ) {
          result.set(control.id, { ...IDLE_ACTIVITY, pressed: true });
        }
        break;
      }
      case 'stick': {
        if (control.output === 'leftStick' && (norm.lx !== 0 || norm.ly !== 0)) {
          result.set(control.id, {
            pressed: true,
            x: norm.lx,
            y: norm.ly,
            value: 0,
          });
        } else if (
          control.output === 'rightStick' &&
          (norm.rx !== 0 || norm.ry !== 0)
        ) {
          result.set(control.id, {
            pressed: true,
            x: norm.rx,
            y: norm.ry,
            value: 0,
          });
        } else if (
          control.output === 'hat' &&
          (norm.dpadX !== 0 || norm.dpadY !== 0)
        ) {
          result.set(control.id, {
            pressed: true,
            x: norm.dpadX,
            y: norm.dpadY,
            value: 0,
          });
        }
        break;
      }
      case 'dpad': {
        if (
          control.output === 'hat' &&
          (norm.dpadX !== 0 || norm.dpadY !== 0)
        ) {
          result.set(control.id, {
            pressed: true,
            x: norm.dpadX,
            y: norm.dpadY,
            value: 0,
          });
        }
        break;
      }
      case 'trigger': {
        const value = control.side === 'left' ? norm.lt : norm.rt;
        if (value > 0) {
          result.set(control.id, { pressed: true, x: 0, y: 0, value });
        }
        break;
      }
      case 'touchpad':
        break;
    }
  }

  return result;
}

/** Combines touch and physical activities so both inputs work simultaneously. */
export function mergeControlActivities(
  touch: ActivityMap,
  physical: ActivityMap,
): Map<string, ControlActivity> {
  const merged = new Map<string, ControlActivity>();

  for (const [id, activity] of touch) {
    if (activity.pressed) {
      merged.set(id, activity);
    }
  }

  for (const [id, phys] of physical) {
    if (!phys.pressed) {
      continue;
    }
    const existing = merged.get(id);
    if (!existing) {
      merged.set(id, phys);
      continue;
    }
    const usePhysicalVector =
      Math.hypot(phys.x, phys.y) > Math.hypot(existing.x, existing.y);
    merged.set(id, {
      pressed: existing.pressed || phys.pressed,
      x: usePhysicalVector ? phys.x : existing.x,
      y: usePhysicalVector ? phys.y : existing.y,
      value: Math.max(existing.value, phys.value),
    });
  }

  return merged;
}

/** Merges physical gamepad state into resolved state, including unmapped controls. */
export function mergePhysicalGamepadState(
  gamepad: GamepadState,
  input: PhysicalGamepadInput,
  options: PhysicalGamepadOptions,
): GamepadState {
  const norm = normalizePhysical(input, options);

  const [lx, ly] =
    Math.hypot(norm.lx, norm.ly) > Math.hypot(gamepad.lx, gamepad.ly)
      ? [norm.lx, norm.ly]
      : [gamepad.lx, gamepad.ly];
  const [rx, ry] =
    Math.hypot(norm.rx, norm.ry) > Math.hypot(gamepad.rx, gamepad.ry)
      ? [norm.rx, norm.ry]
      : [gamepad.rx, gamepad.ry];

  const hatUp =
    gamepad.hat === 7 || gamepad.hat === 0 || gamepad.hat === 1 || input.dpadUp;
  const hatRight =
    gamepad.hat === 1 ||
    gamepad.hat === 2 ||
    gamepad.hat === 3 ||
    input.dpadRight;
  const hatDown =
    gamepad.hat === 3 ||
    gamepad.hat === 4 ||
    gamepad.hat === 5 ||
    input.dpadDown;
  const hatLeft =
    gamepad.hat === 5 ||
    gamepad.hat === 6 ||
    gamepad.hat === 7 ||
    input.dpadLeft;

  return {
    buttons: gamepad.buttons | norm.buttons,
    hat: hatFromDirections(hatUp, hatDown, hatLeft, hatRight),
    lx,
    ly,
    rx,
    ry,
    lt: Math.max(gamepad.lt, norm.lt),
    rt: Math.max(gamepad.rt, norm.rt),
  };
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}
