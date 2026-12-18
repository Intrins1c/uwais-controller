import { useEffect, useRef } from 'react';
import { useHid } from '../bluetooth/HidProvider';
import { useLayouts } from '../layouts/LayoutsProvider';
import {
  HostProfile,
  profilesEqual,
  resolveProfileLayoutId,
  upsertHostProfile,
} from './hostProfiles';
import { useSettings } from './SettingsProvider';

/**
 * Applies saved per-host preferences when a Bluetooth device connects and
 * keeps that host's profile updated whenever layout/mode settings change.
 */
export function HostProfileSync() {
  const { status } = useHid();
  const { settings, updateSettings } = useSettings();
  const { layouts, activeLayout, setActiveLayout } = useLayouts();
  const appliedHostRef = useRef<string | null>(null);

  const connectedHost =
    status.connection === 'connected' ? status.host : null;

  useEffect(() => {
    if (!connectedHost) {
      appliedHostRef.current = null;
      return;
    }

    if (appliedHostRef.current !== connectedHost.address) {
      appliedHostRef.current = connectedHost.address;
      if (!settings.hostProfilesEnabled) {
        return;
      }

      const existing = settings.hostProfiles[connectedHost.address];
      if (existing) {
        if (
          settings.swapPhysicalAbXy !== existing.swapPhysicalAbXy ||
          settings.faceButtonLayout !== existing.faceButtonLayout
        ) {
          updateSettings({
            swapPhysicalAbXy: existing.swapPhysicalAbXy,
            faceButtonLayout: existing.faceButtonLayout,
          });
        }
        const targetLayoutId = resolveProfileLayoutId(
          existing,
          layouts.map(layout => layout.id),
          activeLayout.id,
        );
        if (targetLayoutId !== activeLayout.id) {
          setActiveLayout(targetLayoutId);
        }
        return;
      }

      const initial: HostProfile = {
        hostAddress: connectedHost.address,
        hostName: connectedHost.name,
        controllerMode: settings.controllerMode,
        swapPhysicalAbXy: settings.swapPhysicalAbXy,
        faceButtonLayout: settings.faceButtonLayout,
        layoutId: activeLayout.id,
      };
      updateSettings({
        hostProfiles: upsertHostProfile(settings.hostProfiles, initial),
      });
      return;
    }

    if (!settings.hostProfilesEnabled) {
      return;
    }

    const next: HostProfile = {
      hostAddress: connectedHost.address,
      hostName: connectedHost.name,
      controllerMode: settings.controllerMode,
      swapPhysicalAbXy: settings.swapPhysicalAbXy,
      faceButtonLayout: settings.faceButtonLayout,
      layoutId: activeLayout.id,
    };
    const existing = settings.hostProfiles[connectedHost.address];
    if (!profilesEqual(existing, next)) {
      updateSettings({
        hostProfiles: upsertHostProfile(settings.hostProfiles, next),
      });
    }
  }, [
    connectedHost,
    settings.hostProfilesEnabled,
    settings.hostProfiles,
    settings.controllerMode,
    settings.swapPhysicalAbXy,
    settings.faceButtonLayout,
    layouts,
    activeLayout.id,
    setActiveLayout,
    updateSettings,
  ]);

  return null;
}
