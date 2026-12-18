import { Key } from '../../hid/keyboard';
import { bindingLabel, faceButtonColor } from '../glyphs';

const south = { type: 'gamepad' as const, button: 'south' as const };
const east = { type: 'gamepad' as const, button: 'east' as const };
const west = { type: 'gamepad' as const, button: 'west' as const };
const north = { type: 'gamepad' as const, button: 'north' as const };

describe('bindingLabel with faceButtonLayout', () => {
  it('follows the active theme when faceButtonLayout is theme', () => {
    expect(bindingLabel(south, 'xbox', 'theme')).toBe('A');
    expect(bindingLabel(south, 'nintendo', 'theme')).toBe('B');
    expect(bindingLabel(south, 'playstation', 'theme')).toBe('✕');
  });

  it('forces Xbox face button labels regardless of active theme', () => {
    expect(bindingLabel(south, 'nintendo', 'xbox')).toBe('A');
    expect(bindingLabel(east, 'nintendo', 'xbox')).toBe('B');
    expect(bindingLabel(west, 'playstation', 'xbox')).toBe('X');
    expect(bindingLabel(north, 'playstation', 'xbox')).toBe('Y');
  });

  it('forces Nintendo face button labels regardless of active theme', () => {
    expect(bindingLabel(south, 'xbox', 'nintendo')).toBe('B');
    expect(bindingLabel(east, 'xbox', 'nintendo')).toBe('A');
    expect(bindingLabel(west, 'playstation', 'nintendo')).toBe('Y');
    expect(bindingLabel(north, 'playstation', 'nintendo')).toBe('X');
  });

  it('keeps non-face buttons using theme/standard labels', () => {
    expect(
      bindingLabel({ type: 'gamepad', button: 'l1' }, 'playstation', 'xbox'),
    ).toBe('L1');
    expect(
      bindingLabel(
        { type: 'gamepad', button: 'start' },
        'nintendo',
        'xbox',
      ),
    ).toBe('+');
    expect(
      bindingLabel({ type: 'key', usage: Key.Space }, 'xbox', 'nintendo'),
    ).toBe('Space');
    expect(
      bindingLabel({ type: 'mouse', button: 'left' }, 'xbox', 'nintendo'),
    ).toBe('LMB');
  });
});

describe('faceButtonColor with faceButtonLayout', () => {
  it('follows the active theme when faceButtonLayout is theme', () => {
    expect(faceButtonColor(south, 'xbox', 'theme')).toBe(
      faceButtonColor(south, 'xbox'),
    );
    expect(faceButtonColor(south, 'nintendo', 'theme')).toBe(
      faceButtonColor(south, 'nintendo'),
    );
  });

  it('uses explicit Xbox or Nintendo colours regardless of active theme', () => {
    expect(faceButtonColor(south, 'nintendo', 'xbox')).toBe(
      faceButtonColor(south, 'xbox'),
    );
    expect(faceButtonColor(east, 'playstation', 'xbox')).toBe(
      faceButtonColor(east, 'xbox'),
    );
    expect(faceButtonColor(south, 'xbox', 'nintendo')).toBe(
      faceButtonColor(south, 'nintendo'),
    );
    expect(faceButtonColor(north, 'playstation', 'nintendo')).toBe(
      faceButtonColor(north, 'nintendo'),
    );
  });

  it('returns undefined for non-gamepad bindings', () => {
    expect(
      faceButtonColor({ type: 'key', usage: Key.Space }, 'xbox', 'nintendo'),
    ).toBeUndefined();
  });
});

describe('combo binding labels', () => {
  it('joins combo steps with + and truncates beyond three', () => {
    expect(
      bindingLabel(
        {
          type: 'combo',
          bindings: [
            { type: 'key', usage: Key.AltLeft },
            { type: 'key', usage: Key.Tab },
          ],
        },
        'xbox',
      ),
    ).toBe('Alt+Tab');

    expect(
      bindingLabel(
        {
          type: 'combo',
          bindings: [
            { type: 'gamepad', button: 'l1' },
            { type: 'gamepad', button: 'r1' },
            { type: 'gamepad', button: 'l2' },
            { type: 'gamepad', button: 'r2' },
          ],
        },
        'xbox',
      ),
    ).toBe('LB+RB+LT+…');

    expect(bindingLabel({ type: 'combo', bindings: [] }, 'xbox')).toBe('Combo');
  });
});
