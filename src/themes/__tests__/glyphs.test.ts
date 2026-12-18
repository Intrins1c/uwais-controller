import { Key } from '../../hid/keyboard';
import {
  bindingLabel,
  faceButtonColor,
  swapAbXyBinding,
} from '../glyphs';

describe('swapAbXyBinding', () => {
  it('swaps south/east and west/north gamepad face buttons', () => {
    expect(swapAbXyBinding({ type: 'gamepad', button: 'south' })).toEqual({
      type: 'gamepad',
      button: 'east',
    });
    expect(swapAbXyBinding({ type: 'gamepad', button: 'east' })).toEqual({
      type: 'gamepad',
      button: 'south',
    });
    expect(swapAbXyBinding({ type: 'gamepad', button: 'west' })).toEqual({
      type: 'gamepad',
      button: 'north',
    });
    expect(swapAbXyBinding({ type: 'gamepad', button: 'north' })).toEqual({
      type: 'gamepad',
      button: 'west',
    });
  });

  it('preserves non-face gamepad, keyboard, and mouse bindings', () => {
    const l1 = { type: 'gamepad' as const, button: 'l1' as const };
    const start = { type: 'gamepad' as const, button: 'start' as const };
    const space = { type: 'key' as const, usage: Key.Space };
    const leftClick = { type: 'mouse' as const, button: 'left' as const };

    expect(swapAbXyBinding(l1)).toBe(l1);
    expect(swapAbXyBinding(start)).toBe(start);
    expect(swapAbXyBinding(space)).toBe(space);
    expect(swapAbXyBinding(leftClick)).toBe(leftClick);
  });
});

describe('bindingLabel with swapAbXy', () => {
  it('flips Xbox A/B and X/Y labels when enabled', () => {
    expect(bindingLabel({ type: 'gamepad', button: 'south' }, 'xbox')).toBe(
      'A',
    );
    expect(
      bindingLabel({ type: 'gamepad', button: 'south' }, 'xbox', true),
    ).toBe('B');
    expect(
      bindingLabel({ type: 'gamepad', button: 'east' }, 'xbox', true),
    ).toBe('A');
    expect(
      bindingLabel({ type: 'gamepad', button: 'west' }, 'xbox', true),
    ).toBe('Y');
    expect(
      bindingLabel({ type: 'gamepad', button: 'north' }, 'xbox', true),
    ).toBe('X');
  });

  it('flips Nintendo B/A and Y/X labels when enabled', () => {
    expect(
      bindingLabel({ type: 'gamepad', button: 'south' }, 'nintendo', true),
    ).toBe('A');
    expect(
      bindingLabel({ type: 'gamepad', button: 'east' }, 'nintendo', true),
    ).toBe('B');
    expect(
      bindingLabel({ type: 'gamepad', button: 'west' }, 'nintendo', true),
    ).toBe('X');
    expect(
      bindingLabel({ type: 'gamepad', button: 'north' }, 'nintendo', true),
    ).toBe('Y');
  });
});

describe('faceButtonColor with swapAbXy', () => {
  it('swaps face button colours when enabled', () => {
    const south = { type: 'gamepad' as const, button: 'south' as const };
    const east = { type: 'gamepad' as const, button: 'east' as const };
    const west = { type: 'gamepad' as const, button: 'west' as const };
    const north = { type: 'gamepad' as const, button: 'north' as const };

    expect(faceButtonColor(south, 'xbox', true)).toBe(
      faceButtonColor(east, 'xbox'),
    );
    expect(faceButtonColor(east, 'xbox', true)).toBe(
      faceButtonColor(south, 'xbox'),
    );
    expect(faceButtonColor(west, 'xbox', true)).toBe(
      faceButtonColor(north, 'xbox'),
    );
    expect(faceButtonColor(north, 'xbox', true)).toBe(
      faceButtonColor(west, 'xbox'),
    );
  });
});
