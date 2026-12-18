import { ScrollView, StyleSheet, Text, View } from 'react-native';
import packageJson from '../../../package.json';
import { AppButton } from '../../components/AppButton';
import { Card } from '../../components/Card';
import { Screen } from '../../components/Screen';
import {
  DropdownOption,
  DropdownRow,
  SettingRow,
  StepperRow,
  ToggleRow,
} from '../../components/SettingRow';
import { GyroActivation, GyroMode } from '../../input/gyro';
import { ScreenProps } from '../../navigation/types';
import { removeHostProfile } from '../../settings/hostProfiles';
import { useSettings } from '../../settings/SettingsProvider';
import { FaceButtonLayout } from '../../themes/glyphs';
import { useTheme } from '../../themes/ThemeProvider';

type InputButtonLayout = 'xbox' | 'nintendo';

const INPUT_LAYOUT_OPTIONS: DropdownOption<InputButtonLayout>[] = [
  {
    value: 'xbox',
    label: 'Xbox layout',
    description: 'A bottom · B right · X left · Y top',
  },
  {
    value: 'nintendo',
    label: 'Nintendo layout',
    description: 'B bottom · A right · Y left · X top',
  },
];

const SCREEN_LAYOUT_OPTIONS: DropdownOption<FaceButtonLayout>[] = [
  {
    value: 'theme',
    label: 'Match theme',
    description: "Follows your active theme's button labels",
  },
  {
    value: 'xbox',
    label: 'Xbox layout',
    description: 'A bottom · B right · X left · Y top',
  },
  {
    value: 'nintendo',
    label: 'Nintendo layout',
    description: 'B bottom · A right · Y left · X top',
  },
];

const GYRO_MODE_OPTIONS: DropdownOption<GyroMode>[] = [
  { value: 'off', label: 'Off', description: 'Gyroscope disabled (0% battery)' },
  {
    value: 'rightStick',
    label: 'Right stick',
    description: 'Aiming or camera control in games',
  },
  {
    value: 'mouse',
    label: 'Mouse',
    description: 'Air-mouse cursor control (Classic mode)',
  },
];

const GYRO_ACTIVATION_OPTIONS: DropdownOption<GyroActivation>[] = [
  { value: 'l2', label: 'Holding L2 / LT', description: 'Engages while aiming' },
  { value: 'r2', label: 'Holding R2 / RT', description: 'Engages while firing' },
  { value: 'always', label: 'Always on', description: 'Continuously active' },
];

const PAIRING_STEPS = [
  'Tap "Pair new device" on the home screen to make this phone visible.',
  'On the computer, add a Bluetooth device and choose this phone.',
  'Accept the pairing request on both sides. The computer now sees your controller.',
  'Next time, just tap the computer under "Paired devices".',
];

const TROUBLESHOOTING = [
  'In Xbox (BLE) mode, Windows natively recognizes an Xbox Wireless Controller via XInput, giving full analog support and Player 1-4 multiplayer in all PC games without third-party software.',
  'Classic mode provides a combo Gamepad + Keyboard + Mouse, best for custom desktop keybinds, media control, or non-XInput setups.',
  'Paired before switching modes? Unpair/remove the phone in your computer Bluetooth settings and pair again so the OS binds the new profile.',
  'Game consoles only accept their own controllers and will not connect.',
];

export function SettingsScreen({ navigation }: ScreenProps<'Settings'>) {
  const { settings, updateSettings } = useSettings();
  const { colors, glyphs } = useTheme().theme;
  const themeLayoutHint =
    glyphs === 'nintendo'
      ? 'Nintendo: B bottom · A right'
      : glyphs === 'playstation'
      ? 'PlayStation: ✕ bottom · ○ right'
      : 'Xbox: A bottom · B right';
  const screenLayoutDescription =
    settings.faceButtonLayout === 'xbox'
      ? 'Showing Xbox buttons (A bottom · B right)'
      : settings.faceButtonLayout === 'nintendo'
      ? 'Showing Nintendo buttons (B bottom · A right)'
      : `Matches theme (currently ${themeLayoutHint})`;

  return (
    <Screen title="Settings" onBack={navigation.goBack}>
      <View style={styles.columns}>
        <ScrollView
          style={styles.column}
          contentContainerStyle={styles.content}
        >
          <Card title="Emulation Mode">
            <SettingRow
              label="Device Type"
              description={
                settings.controllerMode === 'xbox_ble'
                  ? 'Xbox Series X|S (BLE) · Native XInput on Windows with zero mapping'
                  : 'Classic HID · Gamepad + Keyboard + Mouse combo'
              }
            >
              <View style={styles.modeButtons}>
                <AppButton
                  label="Classic"
                  variant={
                    settings.controllerMode === 'classic'
                      ? 'primary'
                      : 'secondary'
                  }
                  onPress={() => updateSettings({ controllerMode: 'classic' })}
                />
                <AppButton
                  label="Xbox (BLE)"
                  variant={
                    settings.controllerMode === 'xbox_ble'
                      ? 'primary'
                      : 'secondary'
                  }
                  onPress={() => updateSettings({ controllerMode: 'xbox_ble' })}
                />
              </View>
            </SettingRow>
          </Card>

          <Card title="Feel">
            <ToggleRow
              label="Haptic feedback"
              description="Vibrate briefly on every press"
              value={settings.haptics}
              onChange={haptics => updateSettings({ haptics })}
            />
            <ToggleRow
              label="Host rumble"
              description="Vibrate when an Xbox (BLE) game sends force feedback"
              value={settings.rumbleEnabled}
              onChange={rumbleEnabled => updateSettings({ rumbleEnabled })}
            />
            <DropdownRow
              label="Button inputs"
              description={
                settings.swapPhysicalAbXy
                  ? 'Sending Nintendo layout (B bottom · A right)'
                  : 'Sending Xbox layout (A bottom · B right)'
              }
              value={settings.swapPhysicalAbXy ? 'nintendo' : 'xbox'}
              options={INPUT_LAYOUT_OPTIONS}
              onChange={layout =>
                updateSettings({ swapPhysicalAbXy: layout === 'nintendo' })
              }
            />
            <DropdownRow
              label="On-screen layout"
              description={screenLayoutDescription}
              value={settings.faceButtonLayout}
              options={SCREEN_LAYOUT_OPTIONS}
              onChange={faceButtonLayout =>
                updateSettings({ faceButtonLayout })
              }
            />
            <StepperRow
              label="Stick deadzone"
              description="Ignore tiny movements around the centre"
              value={settings.stickDeadzone}
              min={0}
              max={0.3}
              step={0.02}
              format={value => `${Math.round(value * 100)}%`}
              onChange={stickDeadzone => updateSettings({ stickDeadzone })}
            />
            <StepperRow
              label="Pointer speed"
              description="How far the mouse moves on a trackpad"
              value={settings.mouseSensitivity}
              min={0.4}
              max={3}
              step={0.2}
              format={value => `${value.toFixed(1)}×`}
              onChange={mouseSensitivity =>
                updateSettings({ mouseSensitivity })
              }
            />
          </Card>

          <Card title="Connection">
            <ToggleRow
              label="Reconnect automatically"
              description="Connect to the last device when the app opens"
              value={settings.autoReconnect}
              onChange={autoReconnect => updateSettings({ autoReconnect })}
            />
            <ToggleRow
              label="Demo mode"
              description="Simulate a connection without using Bluetooth"
              value={settings.demoMode}
              onChange={demoMode => updateSettings({ demoMode })}
            />
            <ToggleRow
              label="Input monitor"
              description="Show what is being sent while you play"
              value={settings.showInputMonitor}
              onChange={showInputMonitor =>
                updateSettings({ showInputMonitor })
              }
            />
          </Card>

          <Card title="Gyro aiming">
            <DropdownRow
              label="Gyro mode"
              value={settings.gyroMode}
              options={GYRO_MODE_OPTIONS}
              onChange={gyroMode => updateSettings({ gyroMode })}
            />
            <DropdownRow
              label="Activate when"
              value={settings.gyroActivation}
              options={GYRO_ACTIVATION_OPTIONS}
              onChange={gyroActivation => updateSettings({ gyroActivation })}
            />
            <StepperRow
              label="Gyro sensitivity"
              description="How strongly motion moves the stick or pointer"
              value={settings.gyroSensitivity}
              min={0.2}
              max={3}
              step={0.2}
              format={value => `${value.toFixed(1)}×`}
              onChange={gyroSensitivity => updateSettings({ gyroSensitivity })}
            />
            <ToggleRow
              label="Invert gyro Y"
              description="Flip up/down pitch direction"
              value={settings.gyroInvertY}
              onChange={gyroInvertY => updateSettings({ gyroInvertY })}
            />
          </Card>

          <Card title="Device profiles">
            <ToggleRow
              label="Auto-switch per host"
              description="Remember mode, layout and button mapping per device"
              value={settings.hostProfilesEnabled}
              onChange={hostProfilesEnabled =>
                updateSettings({ hostProfilesEnabled })
              }
            />
            {Object.values(settings.hostProfiles).length === 0 ? (
              <Text style={[styles.emptyNote, { color: colors.textMuted }]}>
                Connect to a device once and its preferred mode, button layout
                and preset will be saved here automatically.
              </Text>
            ) : (
              Object.values(settings.hostProfiles).map(profile => (
                <SettingRow
                  key={profile.hostAddress}
                  label={profile.hostName || profile.hostAddress}
                  description={`${
                    profile.controllerMode === 'xbox_ble'
                      ? 'Xbox (BLE)'
                      : 'Classic'
                  } · ${
                    profile.swapPhysicalAbXy ? 'Nintendo' : 'Xbox'
                  } inputs`}
                >
                  <AppButton
                    label="Forget"
                    variant="secondary"
                    onPress={() =>
                      updateSettings({
                        hostProfiles: removeHostProfile(
                          settings.hostProfiles,
                          profile.hostAddress,
                        ),
                      })
                    }
                  />
                </SettingRow>
              ))
            )}
          </Card>
        </ScrollView>

        <ScrollView
          style={styles.column}
          contentContainerStyle={styles.content}
        >
          <Card title="Pairing with a computer">
            <NumberedList items={PAIRING_STEPS} />
          </Card>
          <Card title="Good to know">
            <NumberedList items={TROUBLESHOOTING} bullet />
          </Card>
          <Card title="About">
            <SettingRow label="Uwais Controller" description="App version">
              <Text style={[styles.version, { color: colors.textMuted }]}>
                v{packageJson.version}
              </Text>
            </SettingRow>
          </Card>
        </ScrollView>
      </View>
    </Screen>
  );
}

function NumberedList({
  items,
  bullet = false,
}: {
  items: string[];
  bullet?: boolean;
}) {
  const { colors } = useTheme().theme;
  return (
    <>
      {items.map((item, index) => (
        <View key={item} style={styles.item}>
          <Text style={[styles.marker, { color: colors.accent }]}>
            {bullet ? '•' : index + 1}
          </Text>
          <Text style={[styles.itemText, { color: colors.text }]}>{item}</Text>
        </View>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  columns: {
    flex: 1,
    flexDirection: 'row',
    gap: 14,
  },
  column: {
    flex: 1,
  },
  content: {
    gap: 10,
    paddingBottom: 12,
  },
  item: {
    flexDirection: 'row',
    gap: 8,
  },
  marker: {
    width: 14,
    fontSize: 13,
    fontWeight: '700',
  },
  itemText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
  },
  modeButtons: {
    flexDirection: 'row',
    gap: 6,
  },
  version: {
    fontSize: 13,
    fontWeight: '600',
  },
  emptyNote: {
    fontSize: 12,
    lineHeight: 17,
  },
});
