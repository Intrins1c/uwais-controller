import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BackHandler,
  LayoutChangeEvent,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useHid } from '../../bluetooth/HidProvider';
import { useActivityRegistry } from '../../controls/animatedActivity';
import { LayoutCanvas } from '../../controls/LayoutCanvas';
import { Size } from '../../input/geometry';
import { ControllerState } from '../../input/types';
import { useLayouts } from '../../layouts/LayoutsProvider';
import { useEditableLayout } from '../../layouts/useEditableLayout';
import { ScreenProps } from '../../navigation/types';
import { useSettings } from '../../settings/SettingsProvider';
import NativeHidDevice from '../../specs/NativeHidDevice';
import { withAlpha } from '../../themes/color';
import { useTheme } from '../../themes/ThemeProvider';
import { ControllerMenu } from './ControllerMenu';
import { InputMonitor } from './InputMonitor';
import { useControllerSession } from './useControllerSession';

const CONNECTED_COLOR = '#3CCB7F';

export function ControllerScreen({ navigation }: ScreenProps<'Controller'>) {
  const { theme } = useTheme();
  const { activeLayout } = useLayouts();
  const { status } = useHid();
  const { showInputMonitor, faceButtonLayout } = useSettings().settings;
  const toEditable = useEditableLayout();

  const [size, setSize] = useState<Size | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [dimmed, setDimmed] = useState(false);
  const lastDimTap = useRef(0);
  const [monitored, setMonitored] = useState<ControllerState | null>(null);
  const activities = useActivityRegistry();

  useEffect(() => {
    NativeHidDevice?.setScreenDimmed(dimmed);
    return () => {
      NativeHidDevice?.setScreenDimmed(false);
    };
  }, [dimmed]);

  const { surface, measure, touchHandlers, releaseAll } = useControllerSession({
    controls: activeLayout.controls,
    size,
    activities,
    onState: showInputMonitor ? setMonitored : undefined,
  });

  const openMenu = useCallback(() => {
    setDimmed(false);
    releaseAll();
    setMenuOpen(true);
  }, [releaseAll]);

  const startDim = useCallback(() => {
    setMenuOpen(false);
    lastDimTap.current = 0;
    setDimmed(true);
  }, []);

  const handleDimTap = useCallback(() => {
    const now = Date.now();
    if (now - lastDimTap.current < 400) {
      setDimmed(false);
      lastDimTap.current = 0;
      return;
    }
    lastDimTap.current = now;
  }, []);

  // A stray back gesture mid-game should pause, not quit.
  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener(
        'hardwareBackPress',
        () => {
          openMenu();
          return true;
        },
      );
      return () => subscription.remove();
    }, [openMenu]),
  );

  const onLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setSize(previous =>
      previous?.width === width && previous.height === height
        ? previous
        : { width, height },
    );
    measure();
  };

  const editLayout = () => {
    setMenuOpen(false);
    navigation.navigate('LayoutEditor', {
      layoutId: toEditable(activeLayout).id,
    });
  };

  const connected = status.connection === 'connected';
  const { colors } = theme;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View
        ref={surface}
        style={StyleSheet.absoluteFill}
        collapsable={false}
        onLayout={onLayout}
        {...touchHandlers}
      >
        {size && (
          <LayoutCanvas
            controls={activeLayout.controls}
            size={size}
            theme={theme}
            activities={activities}
            faceButtonLayout={faceButtonLayout}
          />
        )}
      </View>

      <Pressable
        onPress={openMenu}
        hitSlop={6}
        style={[
          styles.menuButton,
          {
            backgroundColor: withAlpha(colors.text, 0.08),
            borderColor: withAlpha(colors.text, 0.25),
          },
        ]}
      >
        <View
          style={[
            styles.dot,
            { backgroundColor: connected ? CONNECTED_COLOR : colors.textMuted },
          ]}
        />
        <Text style={[styles.menuLabel, { color: colors.text }]}>PAUSE</Text>
      </Pressable>

      {showInputMonitor && <InputMonitor state={monitored} />}

      {menuOpen && (
        <ControllerMenu
          onResume={() => setMenuOpen(false)}
          onDim={startDim}
          onEdit={editLayout}
          onExit={() => navigation.goBack()}
        />
      )}

      {dimmed && (
        <Pressable style={styles.dimOverlay} onPress={handleDimTap}>
          <Text style={styles.dimTitle}>
            Screen dimmed · Physical controls active
          </Text>
          <Text style={styles.dimHint}>Double-tap anywhere to wake</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  menuButton: {
    position: 'absolute',
    top: 6,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  menuLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
  },
  dimOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#000000',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  dimTitle: {
    color: 'rgba(255, 255, 255, 0.25)',
    fontSize: 13,
    fontWeight: '600',
  },
  dimHint: {
    color: 'rgba(255, 255, 255, 0.16)',
    fontSize: 11,
  },
});
