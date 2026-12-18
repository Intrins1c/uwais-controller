import {
  HostProfile,
  profilesEqual,
  removeHostProfile,
  resolveProfileLayoutId,
  upsertHostProfile,
} from '../hostProfiles';

const ODIN: HostProfile = {
  hostAddress: 'AA:BB:CC:DD:EE:01',
  hostName: 'Odin 3',
  controllerMode: 'classic',
  swapPhysicalAbXy: true,
  faceButtonLayout: 'nintendo',
  layoutId: 'retro',
};

const PC: HostProfile = {
  hostAddress: 'AA:BB:CC:DD:EE:02',
  hostName: 'Gaming PC',
  controllerMode: 'xbox_ble',
  swapPhysicalAbXy: false,
  faceButtonLayout: 'xbox',
  layoutId: 'offset',
};

describe('hostProfiles helpers', () => {
  it('upserts and removes profiles by Bluetooth address', () => {
    let map = upsertHostProfile({}, ODIN);
    map = upsertHostProfile(map, PC);
    expect(Object.keys(map)).toHaveLength(2);
    expect(map[ODIN.hostAddress]).toEqual(ODIN);

    const updated = { ...ODIN, layoutId: 'offset' };
    map = upsertHostProfile(map, updated);
    expect(map[ODIN.hostAddress].layoutId).toBe('offset');

    map = removeHostProfile(map, ODIN.hostAddress);
    expect(map[ODIN.hostAddress]).toBeUndefined();
    expect(map[PC.hostAddress]).toEqual(PC);
  });

  it('returns the same reference when removing a missing profile', () => {
    const map = { [PC.hostAddress]: PC };
    expect(removeHostProfile(map, 'MISSING')).toBe(map);
  });

  it('falls back when a profile references a deleted layout', () => {
    expect(resolveProfileLayoutId(ODIN, ['offset', 'retro'], 'offset')).toBe(
      'retro',
    );
    expect(resolveProfileLayoutId(ODIN, ['offset'], 'offset')).toBe('offset');
  });

  it('compares profiles accurately', () => {
    expect(profilesEqual(undefined, ODIN)).toBe(false);
    expect(profilesEqual(ODIN, { ...ODIN })).toBe(true);
    expect(profilesEqual(ODIN, { ...ODIN, swapPhysicalAbXy: false })).toBe(
      false,
    );
  });
});
