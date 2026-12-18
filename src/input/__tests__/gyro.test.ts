import { GAMEPAD_BUTTON_BITS, NEUTRAL_GAMEPAD } from '../../hid/gamepad';
import {
  GyroOptions,
  gyroToMouseDelta,
  gyroToStick,
  isGyroActive,
} from '../gyro';

const BASE_OPTS: GyroOptions = {
  mode: 'rightStick',
  activation: 'l2',
  sensitivity: 1,
  invertY: false,
};

describe('isGyroActive', () => {
  it('activates based on always, l2, or r2', () => {
    expect(isGyroActive('always', NEUTRAL_GAMEPAD)).toBe(true);
    expect(isGyroActive('l2', NEUTRAL_GAMEPAD)).toBe(false);
    expect(
      isGyroActive('l2', { ...NEUTRAL_GAMEPAD, lt: 0.5 }),
    ).toBe(true);
    expect(
      isGyroActive('l2', {
        ...NEUTRAL_GAMEPAD,
        buttons: 1 << GAMEPAD_BUTTON_BITS.l2,
      }),
    ).toBe(true);
    expect(isGyroActive('r2', { ...NEUTRAL_GAMEPAD, rt: 0.8 })).toBe(true);
    expect(isGyroActive('r2', { ...NEUTRAL_GAMEPAD, lt: 0.8 })).toBe(false);
  });
});

describe('gyroToStick & gyroToMouseDelta', () => {
  it('ignores tiny jitter within the deadzone', () => {
    const sample = { pitch: 0.02, yaw: -0.03, roll: 0.01, dt: 0.016 };
    expect(gyroToStick(sample, BASE_OPTS)).toEqual([0, 0]);
    const [dx, dy] = gyroToMouseDelta(sample, { ...BASE_OPTS, mode: 'mouse' });
    expect(dx).toBeCloseTo(0);
    expect(dy).toBeCloseTo(0);
  });

  it('maps yaw/pitch direction and respects invertY', () => {
    const sample = { pitch: 1, yaw: 1, roll: 0, dt: 0.01 };
    const [sx, sy] = gyroToStick(sample, BASE_OPTS);
    expect(sx).toBeLessThan(0); // turning left -> negative X
    expect(sy).toBeLessThan(0); // pitching up -> negative Y (up)

    const [, invertedY] = gyroToStick(sample, { ...BASE_OPTS, invertY: true });
    expect(invertedY).toBeCloseTo(-sy);
  });

  it('clamps extreme stick deflection to the unit circle', () => {
    const [x, y] = gyroToStick(
      { pitch: 10, yaw: 10, roll: 5, dt: 0.016 },
      { ...BASE_OPTS, sensitivity: 3 },
    );
    expect(Math.hypot(x, y)).toBeCloseTo(1);
  });

  it('scales mouse deltas by dt and sensitivity', () => {
    const sample = { pitch: 0, yaw: -1.04, roll: 0, dt: 0.02 };
    const [dx1] = gyroToMouseDelta(sample, { ...BASE_OPTS, mode: 'mouse' });
    const [dx2] = gyroToMouseDelta(sample, {
      ...BASE_OPTS,
      mode: 'mouse',
      sensitivity: 2,
    });
    expect(dx1).toBeGreaterThan(0); // turning right -> positive dx
    expect(dx2).toBeCloseTo(dx1 * 2);
  });
});
