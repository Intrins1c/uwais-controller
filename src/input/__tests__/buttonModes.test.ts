import { GAMEPAD_BUTTON_BITS } from '../../hid/gamepad';
import { left, pad, right } from '../../layouts/presets/builders';
import { ButtonControl } from '../../layouts/types';
import { ControllerSession } from '../ControllerSession';
import { controlRect } from '../geometry';
import { ControlActivity, ControllerState } from '../types';

const SCREEN = { width: 1000, height: 500 };

describe('ControllerSession toggle, turbo, and gyro', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('latches and unlatches toggle buttons and clears on cancel', () => {
    const btn: ButtonControl = {
      ...pad('l1', left(0.2, 0.5, 0.2)),
      mode: 'toggle',
    };
    const activities = new Map<string, ControlActivity>();
    let latestState: ControllerState | undefined;

    const session = new ControllerSession(
      [btn],
      SCREEN,
      { sendReport: () => {} },
      { deadzone: 0, mouseSensitivity: 1 },
      {
        onActivity: (id, activity) => activities.set(id, activity),
        onState: state => {
          latestState = state;
        },
      },
    );

    const rect = controlRect(btn, SCREEN);
    // First tap turns latch ON
    session.touchStart(1, rect.cx, rect.cy, 10);
    session.touchEnd(1, 20);
    expect(activities.get(btn.id)?.pressed).toBe(true);
    expect(latestState?.gamepad.buttons).toBe(1 << GAMEPAD_BUTTON_BITS.l1);

    // Second tap turns latch OFF
    session.touchStart(2, rect.cx, rect.cy, 30);
    session.touchEnd(2, 40);
    expect(activities.get(btn.id)?.pressed).toBe(false);
    expect(latestState?.gamepad.buttons).toBe(0);

    // Latch again and cancel clears it
    session.touchStart(3, rect.cx, rect.cy, 50);
    session.touchEnd(3, 60);
    expect(latestState?.gamepad.buttons).toBe(1 << GAMEPAD_BUTTON_BITS.l1);
    session.cancel();
    expect(latestState?.gamepad.buttons).toBe(0);

    session.dispose();
  });

  it('pulses turbo buttons while held and stops on release', () => {
    jest.useFakeTimers();
    const btn: ButtonControl = {
      ...pad('south', right(0.2, 0.5, 0.2)),
      mode: 'turbo',
    };
    let latestState: ControllerState | undefined;

    const session = new ControllerSession(
      [btn],
      SCREEN,
      { sendReport: () => {} },
      { deadzone: 0, mouseSensitivity: 1 },
      {
        onActivity: () => {},
        onState: state => {
          latestState = state;
        },
      },
    );

    const rect = controlRect(btn, SCREEN);
    session.touchStart(1, rect.cx, rect.cy, 0);
    expect(latestState?.gamepad.buttons).toBe(1 << GAMEPAD_BUTTON_BITS.south);

    jest.advanceTimersByTime(45);
    expect(latestState?.gamepad.buttons).toBe(0);

    jest.advanceTimersByTime(45);
    expect(latestState?.gamepad.buttons).toBe(1 << GAMEPAD_BUTTON_BITS.south);

    session.touchEnd(1, 100);
    expect(latestState?.gamepad.buttons).toBe(0);
    jest.advanceTimersByTime(200);
    expect(latestState?.gamepad.buttons).toBe(0);

    session.dispose();
  });

  it('drives right stick from gyro only while activation trigger is held', () => {
    const l2Btn = pad('l2', left(0.2, 0.2, 0.2));
    let latestState: ControllerState | undefined;

    const session = new ControllerSession(
      [l2Btn],
      SCREEN,
      { sendReport: () => {} },
      {
        deadzone: 0,
        mouseSensitivity: 1,
        gyroMode: 'rightStick',
        gyroActivation: 'l2',
        gyroSensitivity: 1,
        gyroInvertY: false,
      },
      {
        onActivity: () => {},
        onState: state => {
          latestState = state;
        },
      },
    );

    // Without L2, gyro does not move the stick
    session.setGyroSample({ pitch: 1, yaw: -1, roll: 0, dt: 0.016 });
    expect(latestState?.gamepad.rx ?? 0).toBe(0);
    expect(latestState?.gamepad.ry ?? 0).toBe(0);

    // Hold L2 -> gyro engages
    const rect = controlRect(l2Btn, SCREEN);
    session.touchStart(1, rect.cx, rect.cy, 10);
    expect(latestState?.gamepad.rx).toBeGreaterThan(0);
    expect(latestState?.gamepad.ry).toBeLessThan(0);

    // Release L2 -> right stick snaps back to neutral
    session.touchEnd(1, 20);
    expect(latestState?.gamepad.rx).toBe(0);
    expect(latestState?.gamepad.ry).toBe(0);

    session.dispose();
  });
});
