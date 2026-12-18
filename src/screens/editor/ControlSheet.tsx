import { ReactNode, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Chip, ChipGroup } from '../../components/Chip';
import { Sheet } from '../../components/Sheet';
import { GamepadButton } from '../../hid/gamepad';
import { BINDABLE_KEYS, Key, keyLabel } from '../../hid/keyboard';
import { MouseButton } from '../../hid/mouse';
import {
  AtomicBinding,
  ButtonBinding,
  ButtonControl,
  ButtonMode,
  ButtonShape,
  Control,
  DirectionalOutput,
} from '../../layouts/types';
import { bindingLabel, gamepadButtonLabel } from '../../themes/glyphs';
import { useTheme } from '../../themes/ThemeProvider';

const GAMEPAD_BUTTONS: GamepadButton[] = [
  'south',
  'east',
  'west',
  'north',
  'l1',
  'r1',
  'l2',
  'r2',
  'select',
  'start',
  'home',
  'l3',
  'r3',
  'dpadUp',
  'dpadDown',
  'dpadLeft',
  'dpadRight',
  'c',
  'z',
];

const MOUSE_BUTTONS: { value: MouseButton; label: string }[] = [
  { value: 'left', label: 'Left click' },
  { value: 'right', label: 'Right click' },
  { value: 'middle', label: 'Middle click' },
];

const BINDING_TYPES: { value: ButtonBinding['type']; label: string }[] = [
  { value: 'gamepad', label: 'Gamepad' },
  { value: 'key', label: 'Keyboard' },
  { value: 'mouse', label: 'Mouse' },
  { value: 'combo', label: 'Combo' },
];

const ATOMIC_TYPES: { value: AtomicBinding['type']; label: string }[] = [
  { value: 'key', label: 'Key' },
  { value: 'gamepad', label: 'Gamepad' },
  { value: 'mouse', label: 'Mouse' },
];

const BUTTON_MODES: { value: ButtonMode; label: string }[] = [
  { value: 'momentary', label: 'Normal' },
  { value: 'toggle', label: 'Toggle' },
  { value: 'turbo', label: 'Turbo' },
];

const MAX_COMBO_STEPS = 6;

const QUICK_COMBOS: { label: string; bindings: AtomicBinding[] }[] = [
  {
    label: 'Alt+Tab',
    bindings: [
      { type: 'key', usage: Key.AltLeft },
      { type: 'key', usage: Key.Tab },
    ],
  },
  {
    label: 'Win+G',
    bindings: [
      { type: 'key', usage: Key.MetaLeft },
      { type: 'key', usage: Key.G },
    ],
  },
  {
    label: 'Ctrl+C',
    bindings: [
      { type: 'key', usage: Key.ControlLeft },
      { type: 'key', usage: Key.C },
    ],
  },
  {
    label: 'Ctrl+V',
    bindings: [
      { type: 'key', usage: Key.ControlLeft },
      { type: 'key', usage: Key.V },
    ],
  },
  {
    label: 'LB+RB',
    bindings: [
      { type: 'gamepad', button: 'l1' },
      { type: 'gamepad', button: 'r1' },
    ],
  },
  {
    label: 'L2+R2',
    bindings: [
      { type: 'gamepad', button: 'l2' },
      { type: 'gamepad', button: 'r2' },
    ],
  },
  {
    label: 'Home+X',
    bindings: [
      { type: 'gamepad', button: 'home' },
      { type: 'gamepad', button: 'west' },
    ],
  },
];

const SHAPES: { value: ButtonShape; label: string }[] = [
  { value: 'circle', label: 'Circle' },
  { value: 'pill', label: 'Pill' },
  { value: 'square', label: 'Square' },
];

const OUTPUTS: { value: DirectionalOutput; label: string }[] = [
  { value: 'leftStick', label: 'Left stick' },
  { value: 'rightStick', label: 'Right stick' },
  { value: 'hat', label: 'D-pad' },
  { value: 'wasd', label: 'WASD keys' },
  { value: 'arrows', label: 'Arrow keys' },
];

const SIDES: { value: 'left' | 'right'; label: string }[] = [
  { value: 'left', label: 'Left trigger' },
  { value: 'right', label: 'Right trigger' },
];

const TITLES: Record<Control['kind'], string> = {
  button: 'Button',
  stick: 'Stick',
  dpad: 'D-pad',
  trigger: 'Analog trigger',
  touchpad: 'Trackpad',
};

/** The binding a button gets when its type is switched. */
const DEFAULT_BINDINGS: Record<ButtonBinding['type'], ButtonBinding> = {
  gamepad: { type: 'gamepad', button: 'south' },
  key: { type: 'key', usage: BINDABLE_KEYS[0] },
  mouse: { type: 'mouse', button: 'left' },
  combo: {
    type: 'combo',
    bindings: [
      { type: 'key', usage: Key.AltLeft },
      { type: 'key', usage: Key.Tab },
    ],
  },
};

interface Props {
  control: Control;
  onChange(control: Control): void;
  onClose(): void;
}

/** Edits what a control does: its binding, output, shape and label. */
export function ControlSheet({ control, onChange, onClose }: Props) {
  const { colors } = useTheme().theme;

  return (
    <Sheet
      title={TITLES[control.kind]}
      onClose={onClose}
      widthPercent={80}
      alignTop={control.kind === 'button'}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {control.kind === 'button' && (
          <ButtonFields control={control} onChange={onChange} />
        )}
        {(control.kind === 'stick' || control.kind === 'dpad') && (
          <Field label="Controls">
            <ChipGroup
              options={OUTPUTS}
              value={control.output}
              onChange={output => onChange({ ...control, output })}
            />
          </Field>
        )}
        {control.kind === 'trigger' && (
          <Field label="Acts as">
            <ChipGroup
              options={SIDES}
              value={control.side}
              onChange={side => onChange({ ...control, side })}
            />
          </Field>
        )}
        {control.kind === 'touchpad' && (
          <Text style={[styles.note, { color: colors.textMuted }]}>
            Drag with one finger to move the pointer and tap to click. Use two
            fingers to scroll, or tap with two fingers to right-click.
          </Text>
        )}
      </ScrollView>
    </Sheet>
  );
}

function ButtonFields({
  control,
  onChange,
}: {
  control: ButtonControl;
  onChange(control: Control): void;
}) {
  const { theme } = useTheme();
  const { colors } = theme;
  const { binding } = control;
  const [label, setLabel] = useState(control.label ?? '');
  const [comboAddType, setComboAddType] = useState<AtomicBinding['type']>('key');

  const bind = (next: ButtonBinding) => onChange({ ...control, binding: next });
  const changeLabel = (text: string) => {
    setLabel(text);
    onChange({ ...control, label: text.trim() || undefined });
  };
  const addComboStep = (step: AtomicBinding) => {
    if (binding.type !== 'combo' || binding.bindings.length >= MAX_COMBO_STEPS) {
      return;
    }
    bind({ type: 'combo', bindings: [...binding.bindings, step] });
  };
  const removeComboStep = (index: number) => {
    if (binding.type !== 'combo' || binding.bindings.length <= 1) {
      return;
    }
    bind({
      type: 'combo',
      bindings: binding.bindings.filter((_, idx) => idx !== index),
    });
  };

  return (
    <>
      <Field label="Custom label">
        <TextInput
          value={label}
          onChangeText={changeLabel}
          placeholder="Leave empty to use the default"
          placeholderTextColor={colors.textMuted}
          maxLength={12}
          disableFullscreenUI
          style={[
            styles.input,
            { color: colors.text, borderColor: colors.border },
          ]}
        />
      </Field>

      <Field label="Shape">
        <ChipGroup
          options={SHAPES}
          value={control.shape}
          onChange={shape =>
            onChange({
              ...control,
              shape,
              // A circle that becomes a pill should actually look like one.
              aspect:
                shape === 'pill' && control.aspect <= 1 ? 2 : control.aspect,
            })
          }
        />
      </Field>

      <Field label="Behaviour">
        <ChipGroup
          options={BUTTON_MODES}
          value={control.mode ?? 'momentary'}
          onChange={mode => onChange({ ...control, mode })}
        />
      </Field>

      <Field label="Sends">
        <ChipGroup
          options={BINDING_TYPES}
          value={binding.type}
          onChange={type => bind(DEFAULT_BINDINGS[type])}
        />
      </Field>

      {binding.type === 'gamepad' && (
        <ChipGroup
          options={GAMEPAD_BUTTONS.map(button => ({
            value: button,
            label: gamepadButtonLabel(button, theme.glyphs),
          }))}
          value={binding.button}
          onChange={button => bind({ type: 'gamepad', button })}
        />
      )}
      {binding.type === 'key' && (
        <ChipGroup
          options={BINDABLE_KEYS.map(usage => ({
            value: usage,
            label: keyLabel(usage),
          }))}
          value={binding.usage}
          onChange={usage => bind({ type: 'key', usage })}
        />
      )}
      {binding.type === 'mouse' && (
        <ChipGroup
          options={MOUSE_BUTTONS}
          value={binding.button}
          onChange={button => bind({ type: 'mouse', button })}
        />
      )}
      {binding.type === 'combo' && (
        <>
          <Field label="Quick combos">
            <View style={styles.chipRow}>
              {QUICK_COMBOS.map(preset => (
                <Chip
                  key={preset.label}
                  label={preset.label}
                  selected={false}
                  onPress={() =>
                    bind({ type: 'combo', bindings: preset.bindings })
                  }
                />
              ))}
            </View>
          </Field>

          <Field
            label={`Steps (${binding.bindings.length}/${MAX_COMBO_STEPS}) — tap to remove`}
          >
            <View style={styles.chipRow}>
              {binding.bindings.map((step, index) => (
                <Chip
                  key={`${step.type}-${index}`}
                  label={`${bindingLabel(step, theme.glyphs)} ×`}
                  selected
                  onPress={() => removeComboStep(index)}
                />
              ))}
            </View>
          </Field>

          {binding.bindings.length < MAX_COMBO_STEPS && (
            <Field label="Add input to combo">
              <ChipGroup
                options={ATOMIC_TYPES}
                value={comboAddType}
                onChange={type =>
                  setComboAddType(type as AtomicBinding['type'])
                }
              />
              {comboAddType === 'key' && (
                <View style={styles.chipRow}>
                  {BINDABLE_KEYS.map(usage => (
                    <Chip
                      key={usage}
                      label={keyLabel(usage)}
                      selected={false}
                      onPress={() => addComboStep({ type: 'key', usage })}
                    />
                  ))}
                </View>
              )}
              {comboAddType === 'gamepad' && (
                <View style={styles.chipRow}>
                  {GAMEPAD_BUTTONS.map(button => (
                    <Chip
                      key={button}
                      label={gamepadButtonLabel(button, theme.glyphs)}
                      selected={false}
                      onPress={() => addComboStep({ type: 'gamepad', button })}
                    />
                  ))}
                </View>
              )}
              {comboAddType === 'mouse' && (
                <View style={styles.chipRow}>
                  {MOUSE_BUTTONS.map(option => (
                    <Chip
                      key={option.value}
                      label={option.label}
                      selected={false}
                      onPress={() =>
                        addComboStep({ type: 'mouse', button: option.value })
                      }
                    />
                  ))}
                </View>
              )}
            </Field>
          )}
        </>
      )}
    </>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  const { colors } = useTheme().theme;
  return (
    <View style={styles.field}>
      <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>
        {label}
      </Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: 10,
  },
  field: {
    gap: 6,
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  note: {
    fontSize: 13,
    lineHeight: 19,
  },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 14,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
});
