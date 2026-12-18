import { ControllerMode, ReportSink } from '../bluetooth/types';
import { MOUSE_BUTTON_BITS, MouseButton } from '../hid/mouse';
import { Control } from '../layouts/types';
import { Size } from './geometry';
import {
  GyroActivation,
  GyroMode,
  GyroSample,
  gyroToMouseDelta,
  gyroToStick,
  isGyroActive,
} from './gyro';
import {
  NEUTRAL_PHYSICAL_GAMEPAD,
  PhysicalGamepadInput,
  mergeControlActivities,
  mergePhysicalGamepadState,
  physicalActivitiesForControls,
} from './physicalGamepad';
import { ReportDispatcher } from './ReportDispatcher';
import { resolveState } from './resolveState';
import { TouchRouter } from './TouchRouter';
import {
  ActivityMap,
  ControlActivity,
  ControllerState,
  IDLE_ACTIVITY,
} from './types';

/** How long a tap on a touchpad holds the mouse button down. */
const CLICK_DURATION_MS = 40;
/** Half-period of turbo button pulsing (~11 presses/sec). */
const TURBO_INTERVAL_MS = 45;

export interface SessionOptions {
  deadzone: number;
  mouseSensitivity: number;
  controllerMode?: ControllerMode;
  swapPhysicalAbXy?: boolean;
  gyroMode?: GyroMode;
  gyroActivation?: GyroActivation;
  gyroSensitivity?: number;
  gyroInvertY?: boolean;
}

export interface SessionListeners {
  /** A control changed and should be redrawn. */
  onActivity(controlId: string, activity: ControlActivity): void;
  /** A control was newly pressed or changed direction; cue for haptics. */
  onFeedback?(): void;
  /** The state sent to the host changed; used by the input monitor. */
  onState?(state: ControllerState): void;
}

/**
 * One play session on one layout: routes touches to controls, resolves the
 * combined state and keeps the host in sync through the report sink.
 */
export class ControllerSession {
  private readonly router: TouchRouter;
  private readonly dispatcher: ReportDispatcher;
  /** Mouse buttons held by touchpad taps rather than by on-screen buttons. */
  private clickMask = 0;
  private clickTimers = new Set<ReturnType<typeof setTimeout>>();
  /** Sub-pixel pointer movement carried over to the next report. */
  private remainderX = 0;
  private remainderY = 0;
  /** Batches the many activity changes of one touch event into one resolve. */
  private dirty = false;
  private physicalInput: PhysicalGamepadInput = NEUTRAL_PHYSICAL_GAMEPAD;
  private readonly displayedActivities = new Map<string, ControlActivity>();
  private readonly toggledButtons = new Set<string>();
  private readonly heldTurboButtons = new Set<string>();
  private turboPhase = true;
  private turboTimer: ReturnType<typeof setInterval> | null = null;
  private lastGyroSample: GyroSample | null = null;
  private lastGamepadState = resolveState([], new Map(), { deadzone: 0 }).gamepad;

  constructor(
    private readonly controls: Control[],
    screen: Size,
    sink: ReportSink,
    private readonly options: SessionOptions,
    private readonly listeners: SessionListeners,
  ) {
    this.dispatcher = new ReportDispatcher(
      sink,
      options.controllerMode ?? 'classic',
    );
    this.router = new TouchRouter(
      controls,
      screen,
      { mouseSensitivity: options.mouseSensitivity },
      {
        onMouseMove: (dx, dy) => this.moveMouse(dx, dy),
        onScroll: steps =>
          this.dispatcher.moveMouse({ dx: 0, dy: 0, wheel: steps }),
        onClick: button => this.click(button),
      },
      (control, activity, previous) =>
        this.handleActivity(control, activity, previous),
    );
    this.dispatcher.reset();
  }

  touchStart(id: number, x: number, y: number, time: number): void {
    this.router.touchStart(id, x, y, time);
    this.flush();
  }

  touchMove(id: number, x: number, y: number): void {
    this.router.touchMove(id, x, y);
    this.flush();
  }

  touchEnd(id: number, time: number): void {
    this.router.touchEnd(id, time);
    this.flush();
  }

  setPhysicalInput(input: PhysicalGamepadInput): void {
    this.physicalInput = input;
    this.dirty = true;
    this.flush();
  }

  setGyroSample(sample: GyroSample): void {
    const mode = this.options.gyroMode ?? 'off';
    if (mode === 'off') {
      return;
    }
    const gyroOptions = {
      mode,
      activation: this.options.gyroActivation ?? 'l2',
      sensitivity: this.options.gyroSensitivity ?? 1,
      invertY: this.options.gyroInvertY ?? false,
    };
    this.lastGyroSample = sample;
    if (!isGyroActive(gyroOptions.activation, this.lastGamepadState)) {
      return;
    }
    if (mode === 'mouse') {
      const [dx, dy] = gyroToMouseDelta(sample, gyroOptions);
      if (dx !== 0 || dy !== 0) {
        this.moveMouse(dx, dy);
      }
      return;
    }
    this.dirty = true;
    this.flush();
  }

  cancel(): void {
    this.stopTurboTimer();
    this.heldTurboButtons.clear();
    if (
      this.physicalInput !== NEUTRAL_PHYSICAL_GAMEPAD ||
      this.displayedActivities.size > 0 ||
      this.toggledButtons.size > 0 ||
      this.lastGyroSample !== null
    ) {
      this.dirty = true;
    }
    this.toggledButtons.clear();
    this.lastGyroSample = null;
    this.physicalInput = NEUTRAL_PHYSICAL_GAMEPAD;
    this.router.cancelAll();
    this.flush();
  }

  /** Releases everything on the host and stops pending timers. */
  dispose(): void {
    this.clickTimers.forEach(clearTimeout);
    this.clickTimers.clear();
    this.stopTurboTimer();
    this.heldTurboButtons.clear();
    this.toggledButtons.clear();
    this.lastGyroSample = null;
    this.clickMask = 0;
    this.physicalInput = NEUTRAL_PHYSICAL_GAMEPAD;
    this.router.cancelAll();
    this.dirty = false;
    this.syncDisplayedActivities(new Map());
    this.dispatcher.reset();
  }

  private handleActivity(
    control: Control,
    activity: ControlActivity,
    previous: ControlActivity,
  ): void {
    this.dirty = true;

    if (control.kind === 'button') {
      if (control.mode === 'toggle' && activity.pressed && !previous.pressed) {
        if (this.toggledButtons.has(control.id)) {
          this.toggledButtons.delete(control.id);
        } else {
          this.toggledButtons.add(control.id);
        }
      } else if (control.mode === 'turbo') {
        if (activity.pressed) {
          this.heldTurboButtons.add(control.id);
          this.ensureTurboTimer();
        } else {
          this.heldTurboButtons.delete(control.id);
          if (this.heldTurboButtons.size === 0) {
            this.stopTurboTimer();
          }
        }
      }
    }

    // D-pads click on every new direction, like the real thing.
    const newDirection =
      control.kind === 'dpad' &&
      (activity.x !== 0 || activity.y !== 0) &&
      (activity.x !== previous.x || activity.y !== previous.y);
    if (activity.pressed && (!previous.pressed || newDirection)) {
      this.listeners.onFeedback?.();
    }
  }

  private ensureTurboTimer(): void {
    if (this.turboTimer !== null) {
      return;
    }
    this.turboPhase = true;
    this.turboTimer = setInterval(() => {
      this.turboPhase = !this.turboPhase;
      this.dirty = true;
      this.flush();
    }, TURBO_INTERVAL_MS);
  }

  private stopTurboTimer(): void {
    if (this.turboTimer !== null) {
      clearInterval(this.turboTimer);
      this.turboTimer = null;
    }
    this.turboPhase = true;
  }

  private buildEffectiveActivities(): {
    visual: Map<string, ControlActivity>;
    logical: Map<string, ControlActivity>;
  } {
    const visual = new Map<string, ControlActivity>(this.router.activities);
    const logical = new Map<string, ControlActivity>(this.router.activities);

    for (const id of this.toggledButtons) {
      const latched: ControlActivity = { ...IDLE_ACTIVITY, pressed: true };
      visual.set(id, latched);
      logical.set(id, latched);
    }

    if (!this.turboPhase) {
      for (const id of this.heldTurboButtons) {
        logical.delete(id);
      }
    }

    return { visual, logical };
  }

  private flush(): void {
    if (!this.dirty) {
      return;
    }
    this.dirty = false;

    const { visual, logical } = this.buildEffectiveActivities();

    const physicalOptions = {
      deadzone: this.options.deadzone,
      swapAbXy: this.options.swapPhysicalAbXy,
    };
    const physicalActivities = physicalActivitiesForControls(
      this.controls,
      this.physicalInput,
      physicalOptions,
    );
    const mergedActivities = mergeControlActivities(visual, physicalActivities);
    this.syncDisplayedActivities(mergedActivities);

    const state = resolveState(this.controls, logical, {
      deadzone: this.options.deadzone,
      swapAbXy: this.options.swapPhysicalAbXy,
    });
    state.gamepad = mergePhysicalGamepadState(
      state.gamepad,
      this.physicalInput,
      physicalOptions,
    );
    this.lastGamepadState = state.gamepad;

    if (this.options.gyroMode === 'rightStick' && this.lastGyroSample) {
      const gyroOptions = {
        mode: this.options.gyroMode,
        activation: this.options.gyroActivation ?? 'l2',
        sensitivity: this.options.gyroSensitivity ?? 1,
        invertY: this.options.gyroInvertY ?? false,
      };
      if (isGyroActive(gyroOptions.activation, state.gamepad)) {
        const [gx, gy] = gyroToStick(this.lastGyroSample, gyroOptions);
        if (Math.hypot(gx, gy) > Math.hypot(state.gamepad.rx, state.gamepad.ry)) {
          state.gamepad = { ...state.gamepad, rx: gx, ry: gy };
        }
      }
    }

    state.mouse.buttons |= this.clickMask;
    this.dispatcher.update(state);
    this.listeners.onState?.(state);
  }

  private syncDisplayedActivities(nextMap: ActivityMap): void {
    for (const control of this.controls) {
      const id = control.id;
      const previous = this.displayedActivities.get(id) ?? IDLE_ACTIVITY;
      const next = nextMap.get(id) ?? IDLE_ACTIVITY;
      if (!activitiesEqual(previous, next)) {
        if (activitiesEqual(next, IDLE_ACTIVITY)) {
          this.displayedActivities.delete(id);
        } else {
          this.displayedActivities.set(id, next);
        }
        this.listeners.onActivity(id, next);
      }
    }
  }

  private moveMouse(dx: number, dy: number): void {
    const totalX = dx + this.remainderX;
    const totalY = dy + this.remainderY;
    const wholeX = Math.trunc(totalX);
    const wholeY = Math.trunc(totalY);
    this.remainderX = totalX - wholeX;
    this.remainderY = totalY - wholeY;

    if (wholeX !== 0 || wholeY !== 0) {
      this.dispatcher.moveMouse({ dx: wholeX, dy: wholeY, wheel: 0 });
    }
  }

  private click(button: MouseButton): void {
    const bit = 1 << MOUSE_BUTTON_BITS[button];
    this.clickMask |= bit;
    this.dirty = true;
    this.flush();
    this.listeners.onFeedback?.();

    const timer = setTimeout(() => {
      this.clickTimers.delete(timer);
      this.clickMask &= ~bit;
      this.dirty = true;
      this.flush();
    }, CLICK_DURATION_MS);
    this.clickTimers.add(timer);
  }
}

function activitiesEqual(a: ControlActivity, b: ControlActivity): boolean {
  return (
    a.pressed === b.pressed &&
    a.x === b.x &&
    a.y === b.y &&
    a.value === b.value
  );
}
