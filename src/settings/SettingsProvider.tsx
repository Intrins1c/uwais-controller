import {
  ReactNode,
  createContext,
  useCallback,
  useContext,
  useMemo,
} from 'react';
import { ControllerMode } from '../bluetooth/types';
import { usePersistentState } from '../storage/usePersistentState';
import { FaceButtonLayout } from '../themes/glyphs';

export interface Settings {
  /** Controller emulation mode: Classic HID or Native BLE Xbox Series X|S. */
  controllerMode: ControllerMode;
  /** Vibrate briefly when a control is pressed. */
  haptics: boolean;
  /** Radial stick deadzone, 0..1. */
  stickDeadzone: number;
  /** Touchpad pointer speed multiplier. */
  mouseSensitivity: number;
  /** Use the simulated transport instead of Bluetooth. */
  demoMode: boolean;
  /** Overlay the live controller state while playing. */
  showInputMonitor: boolean;
  /** Reconnect to the last host when the app opens. */
  autoReconnect: boolean;
  /** Swap A/B and X/Y outputs for on-screen and physical gamepad inputs. */
  swapPhysicalAbXy: boolean;
  /** On-screen face button layout: follow theme, Xbox (A bottom), or Nintendo (B bottom). */
  faceButtonLayout: FaceButtonLayout;
  lastHostAddress: string | null;
}

export const DEFAULT_SETTINGS: Settings = {
  controllerMode: 'classic',
  haptics: true,
  stickDeadzone: 0.08,
  mouseSensitivity: 1,
  demoMode: false,
  showInputMonitor: false,
  autoReconnect: true,
  swapPhysicalAbXy: false,
  faceButtonLayout: 'theme',
  lastHostAddress: null,
};

interface SettingsContextValue {
  settings: Settings;
  updateSettings(patch: Partial<Settings>): void;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

const reviveSettings = (stored: unknown): Settings => {
  const raw = (stored ?? {}) as Partial<Settings> & {
    swapLayoutAbXy?: boolean;
  };
  const validLayout =
    raw.faceButtonLayout === 'theme' ||
    raw.faceButtonLayout === 'xbox' ||
    raw.faceButtonLayout === 'nintendo';
  const faceButtonLayout: FaceButtonLayout = validLayout
    ? raw.faceButtonLayout!
    : raw.swapLayoutAbXy
    ? 'nintendo'
    : 'theme';

  return {
    ...DEFAULT_SETTINGS,
    ...raw,
    faceButtonLayout,
  };
};

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings, loaded] = usePersistentState(
    'settings',
    DEFAULT_SETTINGS,
    reviveSettings,
  );

  const updateSettings = useCallback(
    (patch: Partial<Settings>) =>
      setSettings(previous => ({ ...previous, ...patch })),
    [setSettings],
  );

  const value = useMemo(
    () => ({ settings, updateSettings }),
    [settings, updateSettings],
  );

  if (!loaded) {
    return null;
  }
  return (
    <SettingsContext.Provider value={value}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings(): SettingsContextValue {
  const context = useContext(SettingsContext);
  if (!context) {
    throw new Error('useSettings must be used inside SettingsProvider');
  }
  return context;
}
