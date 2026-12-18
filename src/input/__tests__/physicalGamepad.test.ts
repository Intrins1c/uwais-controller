import { ReportSink } from '../../bluetooth/types';
import { GAMEPAD_BUTTON_BITS, HAT_NEUTRAL, NEUTRAL_GAMEPAD } from '../../hid/gamepad';
import { ReportId } from '../../hid/reports';
import {
  dpad,
  left,
  pad,
  right,
  stick,
  trigger,
} from '../../layouts/presets/builders';
import { ControllerSession } from '../ControllerSession';
import { controlRect } from '../geometry';
import {
  NEUTRAL_PHYSICAL_GAMEPAD,
  mergeControlActivities,
  mergePhysicalGamepadState,
  physicalActivitiesForControls,
  swapAbXyBits,
} from '../physicalGamepad';
import { ControlActivity, ControllerState, IDLE_ACTIVITY } from '../types';

const SCREEN = { width: 1000, height: 500 };

describe('swapAbXyBits', () => {
  it('swaps south/east and west/north while preserving other bits', () => {
    const input =
      (1 << GAMEPAD_BUTTON_BITS.south) |
      (1 << GAMEPAD_BUTTON_BITS.west) |
      (1 << GAMEPAD_BUTTON_BITS.l1) |
      (1 << GAMEPAD_BUTTON_BITS.start);

    expect(swapAbXyBits(input)).toBe(
      (1 << GAMEPAD_BUTTON_BITS.east) |
        (1 << GAMEPAD_BUTTON_BITS.north) |
        (1 << GAMEPAD_BUTTON_BITS.l1) |
        (1 << GAMEPAD_BUTTON_BITS.start),
    );
  });
});

describe('physicalActivitiesForControls', () => {
  it('lights up matching face buttons, sticks, dpad, and triggers', () => {
    const controls = [
      pad('south', right(0.3, 0.5, 0.2)),
      pad('east', right(0.15, 0.5, 0.2)),
      pad('l2', left(0.2, 0.15, 0.15)),
      stick('leftStick', left(0.3, 0.5, 0.3)),
      stick('rightStick', right(0.7, 0.7, 0.3)),
      dpad('hat', left(0.6, 0.7, 0.3)),
      trigger('left', left(0.1, 0.5, 0.4), 0.4),
      trigger('right', right(0.1, 0.5, 0.4), 0.4),
    ];

    const activities = physicalActivitiesForControls(
      controls,
      {
        ...NEUTRAL_PHYSICAL_GAMEPAD,
        buttons: 1 << GAMEPAD_BUTTON_BITS.south,
        dpadUp: true,
        dpadRight: true,
        lx: 0.6,
        ly: 0,
        rx: 0,
        ry: -0.5,
        lt: 0.4,
        rt: 0.05,
      },
      { deadzone: 0.2, swapAbXy: true },
    );

    // south was swapped to east
    expect(activities.get('south')).toBeUndefined();
    expect(activities.get('east')?.pressed).toBe(true);
    // lt > 0.12 also lights digital l2 button
    expect(activities.get('l2')?.pressed).toBe(true);
    expect(activities.get('trigger-left')).toEqual({
      pressed: true,
      x: 0,
      y: 0,
      value: 0.4,
    });
    expect(activities.get('trigger-right')).toEqual({
      pressed: true,
      x: 0,
      y: 0,
      value: 0.05,
    });
    // left stick rescaled from 0.6 with deadzone 0.2 -> (0.6 - 0.2) / 0.8 = 0.5
    expect(activities.get('stick-leftStick')?.x).toBeCloseTo(0.5);
    expect(activities.get('stick-leftStick')?.y).toBeCloseTo(0);
    expect(activities.get('stick-rightStick')?.y).toBeCloseTo(-0.375);
    expect(activities.get('dpad-hat')).toEqual({
      pressed: true,
      x: 1,
      y: -1,
      value: 0,
    });
  });

  it('fills analog trigger activity when digital L2/R2 bit is set without analog axis', () => {
    const controls = [trigger('left', left(0.1, 0.5, 0.4), 0.4)];
    const activities = physicalActivitiesForControls(
      controls,
      {
        ...NEUTRAL_PHYSICAL_GAMEPAD,
        buttons: 1 << GAMEPAD_BUTTON_BITS.l2,
      },
      { deadzone: 0 },
    );

    expect(activities.get('trigger-left')).toEqual({
      pressed: true,
      x: 0,
      y: 0,
      value: 1,
    });
  });
});

describe('mergeControlActivities & mergePhysicalGamepadState', () => {
  it('combines touch and physical activities taking stronger vectors and max trigger', () => {
    const touch = new Map<string, ControlActivity>([
      ['south', { ...IDLE_ACTIVITY, pressed: true }],
      ['stick-leftStick', { pressed: true, x: 0.2, y: 0, value: 0 }],
      ['trigger-left', { pressed: true, x: 0, y: 0, value: 0.3 }],
    ]);
    const physical = new Map<string, ControlActivity>([
      ['east', { ...IDLE_ACTIVITY, pressed: true }],
      ['stick-leftStick', { pressed: true, x: 0, y: -0.8, value: 0 }],
      ['trigger-left', { pressed: true, x: 0, y: 0, value: 0.7 }],
    ]);

    const merged = mergeControlActivities(touch, physical);
    expect(merged.get('south')?.pressed).toBe(true);
    expect(merged.get('east')?.pressed).toBe(true);
    expect(merged.get('stick-leftStick')).toEqual({
      pressed: true,
      x: 0,
      y: -0.8,
      value: 0,
    });
    expect(merged.get('trigger-left')?.value).toBe(0.7);
  });

  it('merges physical gamepad inputs into GamepadState including unmapped buttons', () => {
    const merged = mergePhysicalGamepadState(
      { ...NEUTRAL_GAMEPAD, hat: 0 },
      {
        ...NEUTRAL_PHYSICAL_GAMEPAD,
        buttons: 1 << GAMEPAD_BUTTON_BITS.r3,
        dpadRight: true,
        rt: 0.8,
      },
      { deadzone: 0 },
    );

    expect(merged.buttons).toBe(
      (1 << GAMEPAD_BUTTON_BITS.r3) | (1 << GAMEPAD_BUTTON_BITS.r2),
    );
    expect(merged.hat).toBe(1); // touch N + physical E = NE
    expect(merged.rt).toBe(0.8);
  });
});

describe('ControllerSession physical gamepad integration', () => {
  it('lights up display controls, merges with touch, and sends unmapped physical inputs', () => {
    const controls = [
      pad('south', right(0.3, 0.5, 0.2)),
      pad('east', right(0.15, 0.5, 0.2)),
      stick('leftStick', left(0.3, 0.5, 0.3)),
    ];
    const reports: { reportId: number; data: number[] }[] = [];
    const sink: ReportSink = {
      sendReport: (reportId, data) => reports.push({ reportId, data }),
    };
    const activities = new Map<string, ControlActivity>();
    let latestState: ControllerState | undefined;

    const session = new ControllerSession(
      controls,
      SCREEN,
      sink,
      { deadzone: 0, mouseSensitivity: 1, controllerMode: 'xbox_ble' },
      {
        onActivity: (id, activity) => activities.set(id, activity),
        onState: state => {
          latestState = state;
        },
      },
    );

    reports.length = 0; // ignore initial neutral reset

    // Press physical A (south) and unmapped L3
    session.setPhysicalInput({
      ...NEUTRAL_PHYSICAL_GAMEPAD,
      buttons:
        (1 << GAMEPAD_BUTTON_BITS.south) | (1 << GAMEPAD_BUTTON_BITS.l3),
      lx: 0.75,
    });

    expect(activities.get('south')?.pressed).toBe(true);
    expect(activities.get('stick-leftStick')?.x).toBeCloseTo(0.75);
    expect(latestState?.gamepad.buttons).toBe(
      (1 << GAMEPAD_BUTTON_BITS.south) | (1 << GAMEPAD_BUTTON_BITS.l3),
    );
    expect(reports).toHaveLength(1);
    expect(reports[0].reportId).toBe(ReportId.Gamepad);

    // Touch east while physical south is still held, and also touch/release south
    const eastRect = controlRect(controls[1], SCREEN);
    const southRect = controlRect(controls[0], SCREEN);
    session.touchStart(1, eastRect.cx, eastRect.cy, 10);
    session.touchStart(2, southRect.cx, southRect.cy, 20);
    session.touchEnd(2, 30);

    // south must stay lit because physical south is still held!
    expect(activities.get('south')?.pressed).toBe(true);
    expect(activities.get('east')?.pressed).toBe(true);
    expect(latestState?.gamepad.buttons).toBe(
      (1 << GAMEPAD_BUTTON_BITS.south) |
        (1 << GAMEPAD_BUTTON_BITS.east) |
        (1 << GAMEPAD_BUTTON_BITS.l3),
    );

    // Releasing physical input leaves touch east lit and releases south/stick
    session.setPhysicalInput(NEUTRAL_PHYSICAL_GAMEPAD);
    expect(activities.get('south')?.pressed).toBe(false);
    expect(activities.get('east')?.pressed).toBe(true);
    expect(activities.get('stick-leftStick')?.pressed).toBe(false);

    // Cancel releases everything
    session.setPhysicalInput({
      ...NEUTRAL_PHYSICAL_GAMEPAD,
      buttons: 1 << GAMEPAD_BUTTON_BITS.south,
    });
    session.cancel();
    expect(activities.get('south')?.pressed).toBe(false);
    expect(activities.get('east')?.pressed).toBe(false);
    expect(latestState?.gamepad.buttons).toBe(0);
    expect(latestState?.gamepad.hat).toBe(HAT_NEUTRAL);

    session.dispose();
  });

  it('swaps A/B and X/Y when swapPhysicalAbXy is enabled', () => {
    const controls = [
      pad('south', right(0.3, 0.5, 0.2)),
      pad('east', right(0.15, 0.5, 0.2)),
    ];
    const activities = new Map<string, ControlActivity>();
    let latestState: ControllerState | undefined;

    const session = new ControllerSession(
      controls,
      SCREEN,
      { sendReport: () => {} },
      {
        deadzone: 0,
        mouseSensitivity: 1,
        swapPhysicalAbXy: true,
      },
      {
        onActivity: (id, activity) => activities.set(id, activity),
        onState: state => {
          latestState = state;
        },
      },
    );

    session.setPhysicalInput({
      ...NEUTRAL_PHYSICAL_GAMEPAD,
      buttons: 1 << GAMEPAD_BUTTON_BITS.east,
    });

    expect(activities.get('south')?.pressed).toBe(true);
    expect(activities.get('east')).toBeUndefined();
    expect(latestState?.gamepad.buttons).toBe(1 << GAMEPAD_BUTTON_BITS.south);

    session.dispose();
  });

  it('swaps on-screen touch face buttons and merges with physical swap without double-swapping', () => {
    const controls = [
      pad('south', right(0.3, 0.5, 0.2)),
      pad('east', right(0.15, 0.5, 0.2)),
      pad('west', right(0.45, 0.5, 0.2)),
    ];
    const activities = new Map<string, ControlActivity>();
    let latestState: ControllerState | undefined;

    const session = new ControllerSession(
      controls,
      SCREEN,
      { sendReport: () => {} },
      {
        deadzone: 0,
        mouseSensitivity: 1,
        swapPhysicalAbXy: true,
      },
      {
        onActivity: (id, activity) => activities.set(id, activity),
        onState: state => {
          latestState = state;
        },
      },
    );

    const southRect = controlRect(controls[0], SCREEN);
    const westRect = controlRect(controls[2], SCREEN);
    session.touchStart(1, southRect.cx, southRect.cy, 10);
    session.touchStart(2, westRect.cx, westRect.cy, 20);

    // Visual highlight stays on touched buttons while output bits are swapped
    expect(activities.get('south')?.pressed).toBe(true);
    expect(activities.get('west')?.pressed).toBe(true);
    expect(activities.get('east')).toBeUndefined();
    expect(latestState?.gamepad.buttons).toBe(
      (1 << GAMEPAD_BUTTON_BITS.east) | (1 << GAMEPAD_BUTTON_BITS.north),
    );

    // Simultaneous physical east swaps to south once (no double swap)
    session.setPhysicalInput({
      ...NEUTRAL_PHYSICAL_GAMEPAD,
      buttons: 1 << GAMEPAD_BUTTON_BITS.east,
    });
    expect(latestState?.gamepad.buttons).toBe(
      (1 << GAMEPAD_BUTTON_BITS.south) |
        (1 << GAMEPAD_BUTTON_BITS.east) |
        (1 << GAMEPAD_BUTTON_BITS.north),
    );

    session.dispose();
  });
});
