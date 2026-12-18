import { Key } from '../../hid/keyboard';
import { createBlankLayout } from '../editing';
import { PRESET_LAYOUTS } from '../presets';
import { exportLayoutJson, parseImportedLayout } from '../serialization';
import { Layout } from '../types';

describe('layout serialization', () => {
  it('round-trips a preset layout cleanly', () => {
    const source = PRESET_LAYOUTS[0];
    const json = exportLayoutJson(source);
    const result = parseImportedLayout(json, PRESET_LAYOUTS);

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.layout.preset).toBe(false);
    expect(result.layout.id).not.toBe(source.id);
    expect(result.layout.name).not.toBe(source.name);
    expect(result.layout.controls).toEqual(source.controls);
  });

  it('round-trips combo buttons with toggle/turbo modes', () => {
    const custom: Layout = {
      ...createBlankLayout('Power'),
      controls: [
        {
          id: 'alt-tab',
          kind: 'button',
          anchor: 'center',
          x: 0,
          y: 0.5,
          size: 0.14,
          shape: 'pill',
          aspect: 2,
          mode: 'toggle',
          label: 'Switch',
          binding: {
            type: 'combo',
            bindings: [
              { type: 'key', usage: Key.AltLeft },
              { type: 'key', usage: Key.Tab },
            ],
          },
        },
      ],
    };

    const result = parseImportedLayout(exportLayoutJson(custom), []);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.layout.name).toBe('Power');
      expect(result.layout.controls).toEqual(custom.controls);
    }
  });

  it('rejects malformed or invalid JSON payloads', () => {
    expect(parseImportedLayout('', []).ok).toBe(false);
    expect(parseImportedLayout('{bad json', []).ok).toBe(false);
    expect(parseImportedLayout('{}', []).ok).toBe(false);
    expect(
      parseImportedLayout(
        JSON.stringify({ name: 'X', controls: [{ kind: 'laser' }] }),
        [],
      ).ok,
    ).toBe(false);
    expect(
      parseImportedLayout(
        JSON.stringify({
          name: 'EmptyCombo',
          controls: [
            {
              id: 'b1',
              kind: 'button',
              anchor: 'center',
              x: 0,
              y: 0.5,
              size: 0.15,
              shape: 'circle',
              aspect: 1,
              binding: { type: 'combo', bindings: [] },
            },
          ],
        }),
        [],
      ).ok,
    ).toBe(false);
  });
});
