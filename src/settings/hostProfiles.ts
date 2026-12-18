import { ControllerMode } from '../bluetooth/types';
import { FaceButtonLayout } from '../themes/glyphs';

/** Per-device preferences remembered for each paired Bluetooth host. */
export interface HostProfile {
  hostAddress: string;
  hostName: string;
  controllerMode: ControllerMode;
  swapPhysicalAbXy: boolean;
  faceButtonLayout: FaceButtonLayout;
  layoutId: string;
}

export function upsertHostProfile(
  profiles: Record<string, HostProfile>,
  profile: HostProfile,
): Record<string, HostProfile> {
  return {
    ...profiles,
    [profile.hostAddress]: profile,
  };
}

export function removeHostProfile(
  profiles: Record<string, HostProfile>,
  hostAddress: string,
): Record<string, HostProfile> {
  if (!(hostAddress in profiles)) {
    return profiles;
  }
  const next = { ...profiles };
  delete next[hostAddress];
  return next;
}

export function resolveProfileLayoutId(
  profile: HostProfile,
  availableLayoutIds: string[],
  fallbackLayoutId: string,
): string {
  return availableLayoutIds.includes(profile.layoutId)
    ? profile.layoutId
    : fallbackLayoutId;
}

export function profilesEqual(
  a: HostProfile | undefined,
  b: HostProfile,
): boolean {
  if (!a) {
    return false;
  }
  return (
    a.hostAddress === b.hostAddress &&
    a.hostName === b.hostName &&
    a.controllerMode === b.controllerMode &&
    a.swapPhysicalAbXy === b.swapPhysicalAbXy &&
    a.faceButtonLayout === b.faceButtonLayout &&
    a.layoutId === b.layoutId
  );
}
