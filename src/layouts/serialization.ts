import { GAMEPAD_BUTTON_BITS } from '../hid/gamepad';
import { createId } from './editing';
import {
  AtomicBinding,
  ButtonBinding,
  ButtonMode,
  ButtonShape,
  Control,
  DirectionalOutput,
  Layout,
} from './types';

function dedupeName(desired: string, existing: Layout[]): string {
  const taken = new Set(existing.map(layout => layout.name.toLowerCase()));
  if (!taken.has(desired.toLowerCase())) {
    return desired;
  }
  let number = 2;
  while (taken.has(`${desired} ${number}`.toLowerCase())) {
    number += 1;
  }
  return `${desired} ${number}`;
}

const FORMAT_VERSION = 1;

const VALID_ANCHORS = new Set(['left', 'center', 'right']);
const VALID_SHAPES = new Set<ButtonShape>(['circle', 'pill', 'square']);
const VALID_MODES = new Set<ButtonMode>(['momentary', 'toggle', 'turbo']);
const VALID_OUTPUTS = new Set<DirectionalOutput>([
  'leftStick',
  'rightStick',
  'hat',
  'wasd',
  'arrows',
]);
const VALID_GAMEPAD_BUTTONS = new Set<string>([
  ...Object.keys(GAMEPAD_BUTTON_BITS),
  'dpadUp',
  'dpadDown',
  'dpadLeft',
  'dpadRight',
]);
const VALID_MOUSE_BUTTONS = new Set(['left', 'right', 'middle']);

interface ExportEnvelope {
  version: number;
  layout: {
    name: string;
    description: string;
    controls: Control[];
  };
}

export function exportLayoutJson(layout: Layout): string {
  const payload: ExportEnvelope = {
    version: FORMAT_VERSION,
    layout: {
      name: layout.name,
      description: layout.description,
      controls: layout.controls,
    },
  };
  return JSON.stringify(payload, null, 2);
}

export function parseImportedLayout(
  raw: string,
  existingLayouts: Layout[],
): { ok: true; layout: Layout } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: 'Paste a layout JSON string first.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return { ok: false, error: 'Invalid JSON syntax.' };
  }

  if (!isRecord(parsed)) {
    return { ok: false, error: 'Expected a JSON object.' };
  }

  const candidate = isRecord(parsed.layout) ? parsed.layout : parsed;
  if (typeof candidate.name !== 'string' || !candidate.name.trim()) {
    return { ok: false, error: 'Layout is missing a valid name.' };
  }
  if (!Array.isArray(candidate.controls)) {
    return { ok: false, error: 'Layout is missing a controls array.' };
  }

  const controls: Control[] = [];
  for (let i = 0; i < candidate.controls.length; i++) {
    const validated = validateControl(candidate.controls[i], i);
    if (!validated.ok) {
      return validated;
    }
    controls.push(validated.control);
  }

  const description =
    typeof candidate.description === 'string' && candidate.description.trim()
      ? candidate.description.trim()
      : 'Imported layout';

  return {
    ok: true,
    layout: {
      id: createId('custom'),
      name: dedupeName(candidate.name.trim(), existingLayouts),
      description,
      preset: false,
      controls,
    },
  };
}

function validateControl(
  raw: unknown,
  index: number,
): { ok: true; control: Control } | { ok: false; error: string } {
  if (!isRecord(raw)) {
    return { ok: false, error: `Control #${index + 1} must be an object.` };
  }
  if (typeof raw.id !== 'string' || !raw.id.trim()) {
    return { ok: false, error: `Control #${index + 1} is missing an id.` };
  }
  if (typeof raw.anchor !== 'string' || !VALID_ANCHORS.has(raw.anchor)) {
    return { ok: false, error: `Control "${raw.id}" has an invalid anchor.` };
  }
  if (!isFiniteNumber(raw.x) || !isFiniteNumber(raw.y)) {
    return {
      ok: false,
      error: `Control "${raw.id}" has invalid coordinates.`,
    };
  }
  if (!isFiniteNumber(raw.size) || raw.size <= 0) {
    return { ok: false, error: `Control "${raw.id}" has an invalid size.` };
  }

  const base = {
    id: raw.id,
    anchor: raw.anchor as 'left' | 'center' | 'right',
    x: raw.x,
    y: raw.y,
    size: raw.size,
  };

  switch (raw.kind) {
    case 'button': {
      const binding = validateBinding(raw.binding);
      if (!binding) {
        return {
          ok: false,
          error: `Button "${raw.id}" has an invalid binding.`,
        };
      }
      if (
        typeof raw.shape !== 'string' ||
        !VALID_SHAPES.has(raw.shape as ButtonShape)
      ) {
        return { ok: false, error: `Button "${raw.id}" has an invalid shape.` };
      }
      if (!isFiniteNumber(raw.aspect) || raw.aspect <= 0) {
        return {
          ok: false,
          error: `Button "${raw.id}" has an invalid aspect ratio.`,
        };
      }
      if (
        raw.mode !== undefined &&
        (typeof raw.mode !== 'string' || !VALID_MODES.has(raw.mode as ButtonMode))
      ) {
        return { ok: false, error: `Button "${raw.id}" has an invalid mode.` };
      }
      return {
        ok: true,
        control: {
          ...base,
          kind: 'button',
          binding,
          shape: raw.shape as ButtonShape,
          aspect: raw.aspect,
          ...(typeof raw.label === 'string' && raw.label.trim()
            ? { label: raw.label.trim() }
            : {}),
          ...(raw.mode ? { mode: raw.mode as ButtonMode } : {}),
        },
      };
    }
    case 'stick':
    case 'dpad': {
      if (
        typeof raw.output !== 'string' ||
        !VALID_OUTPUTS.has(raw.output as DirectionalOutput)
      ) {
        return {
          ok: false,
          error: `Control "${raw.id}" has an invalid directional output.`,
        };
      }
      return {
        ok: true,
        control: {
          ...base,
          kind: raw.kind,
          output: raw.output as DirectionalOutput,
        },
      };
    }
    case 'trigger': {
      if (raw.side !== 'left' && raw.side !== 'right') {
        return {
          ok: false,
          error: `Trigger "${raw.id}" must be "left" or "right".`,
        };
      }
      if (!isFiniteNumber(raw.aspect) || raw.aspect <= 0) {
        return {
          ok: false,
          error: `Trigger "${raw.id}" has an invalid aspect ratio.`,
        };
      }
      return {
        ok: true,
        control: {
          ...base,
          kind: 'trigger',
          side: raw.side,
          aspect: raw.aspect,
        },
      };
    }
    case 'touchpad': {
      if (!isFiniteNumber(raw.aspect) || raw.aspect <= 0) {
        return {
          ok: false,
          error: `Touchpad "${raw.id}" has an invalid aspect ratio.`,
        };
      }
      return {
        ok: true,
        control: {
          ...base,
          kind: 'touchpad',
          aspect: raw.aspect,
        },
      };
    }
    default:
      return {
        ok: false,
        error: `Control "${raw.id}" has an unknown kind.`,
      };
  }
}

function validateBinding(raw: unknown): ButtonBinding | null {
  if (!isRecord(raw)) {
    return null;
  }
  if (raw.type === 'combo') {
    if (!Array.isArray(raw.bindings) || raw.bindings.length === 0) {
      return null;
    }
    const steps: AtomicBinding[] = [];
    for (const item of raw.bindings) {
      const atomic = validateAtomicBinding(item);
      if (!atomic) {
        return null;
      }
      steps.push(atomic);
    }
    return { type: 'combo', bindings: steps };
  }
  return validateAtomicBinding(raw);
}

function validateAtomicBinding(raw: unknown): AtomicBinding | null {
  if (!isRecord(raw)) {
    return null;
  }
  if (
    raw.type === 'gamepad' &&
    typeof raw.button === 'string' &&
    VALID_GAMEPAD_BUTTONS.has(raw.button)
  ) {
    return {
      type: 'gamepad',
      button: raw.button as AtomicBinding & { type: 'gamepad' } extends {
        button: infer B;
      }
        ? B
        : never,
    };
  }
  if (raw.type === 'key' && isFiniteNumber(raw.usage) && raw.usage > 0) {
    return { type: 'key', usage: raw.usage };
  }
  if (
    raw.type === 'mouse' &&
    typeof raw.button === 'string' &&
    VALID_MOUSE_BUTTONS.has(raw.button)
  ) {
    return {
      type: 'mouse',
      button: raw.button as 'left' | 'right' | 'middle',
    };
  }
  return null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}
