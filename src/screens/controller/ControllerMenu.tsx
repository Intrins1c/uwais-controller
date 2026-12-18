import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useHid } from '../../bluetooth/HidProvider';
import { AppButton } from '../../components/AppButton';
import { Chip } from '../../components/Chip';
import {
  DropdownOption,
  DropdownRow,
  StepperRow,
  ToggleRow,
} from '../../components/SettingRow';
import { Sheet } from '../../components/Sheet';
import { GyroMode } from '../../input/gyro';
import { useLayouts } from '../../layouts/LayoutsProvider';
import { useSettings } from '../../settings/SettingsProvider';
import { FaceButtonLayout } from '../../themes/glyphs';
import { useTheme } from '../../themes/ThemeProvider';

type InputButtonLayout = 'xbox' | 'nintendo';

const INPUT_LAYOUT_OPTIONS: DropdownOption<InputButtonLayout>[] = [
  { value: 'xbox', label: 'Xbox layout', description: 'A bottom · B right' },
  {
    value: 'nintendo',
    label: 'Nintendo layout',
    description: 'B bottom · A right',
  },
];

const SCREEN_LAYOUT_OPTIONS: DropdownOption<FaceButtonLayout>[] = [
  { value: 'theme', label: 'Match theme' },
  { value: 'xbox', label: 'Xbox layout', description: 'A bottom · B right' },
  {
    value: 'nintendo',
    label: 'Nintendo layout',
    description: 'B bottom · A right',
  },
];

const GYRO_MODE_OPTIONS: DropdownOption<GyroMode>[] = [
  { value: 'off', label: 'Off' },
  { value: 'rightStick', label: 'Right stick' },
  { value: 'mouse', label: 'Mouse' },
];

interface Props {
  onResume(): void;
  onDim(): void;
  onEdit(): void;
  onExit(): void;
}

/** Pause menu: switch layout, tweak quick settings, dim screen, edit or leave. */
export function ControllerMenu({ onResume, onDim, onEdit, onExit }: Props) {
  const { theme, setOverrides } = useTheme();
  const { colors } = theme;
  const { settings, updateSettings } = useSettings();
  const { layouts, activeLayout, setActiveLayout } = useLayouts();
  const { status, isDemo } = useHid();

  const connection =
    status.connection === 'connected'
      ? `Connected to ${status.host?.name ?? 'host'}`
      : 'Not connected — inputs are not being sent';

  return (
    <Sheet title={activeLayout.name} onClose={onResume} widthPercent={84}>
      <Text style={[styles.status, { color: colors.textMuted }]}>
        {isDemo ? `Demo mode · ${connection}` : connection}
      </Text>
      <ScrollView contentContainerStyle={styles.body}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.layouts}
        >
          {layouts.map(layout => (
            <Chip
              key={layout.id}
              label={layout.name}
              selected={layout.id === activeLayout.id}
              onPress={() => setActiveLayout(layout.id)}
            />
          ))}
        </ScrollView>

        <View style={[styles.section, { borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>
            Quick settings
          </Text>
          <DropdownRow
            label="Button inputs"
            value={settings.swapPhysicalAbXy ? 'nintendo' : 'xbox'}
            options={INPUT_LAYOUT_OPTIONS}
            onChange={layout =>
              updateSettings({ swapPhysicalAbXy: layout === 'nintendo' })
            }
          />
          <DropdownRow
            label="On-screen layout"
            value={settings.faceButtonLayout}
            options={SCREEN_LAYOUT_OPTIONS}
            onChange={faceButtonLayout => updateSettings({ faceButtonLayout })}
          />
          <DropdownRow
            label="Gyro aiming"
            value={settings.gyroMode}
            options={GYRO_MODE_OPTIONS}
            onChange={gyroMode => updateSettings({ gyroMode })}
          />
          <ToggleRow
            label="Haptic feedback"
            value={settings.haptics}
            onChange={haptics => updateSettings({ haptics })}
          />
          <ToggleRow
            label="Host rumble"
            value={settings.rumbleEnabled}
            onChange={rumbleEnabled => updateSettings({ rumbleEnabled })}
          />
          <ToggleRow
            label="Input monitor"
            value={settings.showInputMonitor}
            onChange={showInputMonitor => updateSettings({ showInputMonitor })}
          />
          <StepperRow
            label="Control opacity"
            value={theme.controlOpacity}
            min={0.3}
            max={1}
            step={0.1}
            format={value => `${Math.round(value * 100)}%`}
            onChange={controlOpacity => setOverrides({ controlOpacity })}
          />
        </View>
      </ScrollView>

      <View style={styles.actions}>
        <AppButton label="Exit" variant="danger" onPress={onExit} />
        <AppButton label="Dim screen" onPress={onDim} />
        <View style={styles.spacer} />
        <AppButton label="Edit layout" onPress={onEdit} />
        <AppButton label="Resume" variant="primary" onPress={onResume} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  status: {
    fontSize: 12,
  },
  body: {
    gap: 10,
  },
  layouts: {
    gap: 6,
    paddingVertical: 2,
  },
  section: {
    borderTopWidth: 1,
    paddingTop: 8,
    gap: 6,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  spacer: {
    flex: 1,
  },
});
