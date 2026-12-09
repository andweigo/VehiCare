import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { PanResponder } from 'react-native';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn().mockResolvedValue(null),
  setItem: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('react-native-vector-icons/MaterialIcons', () => 'Icon');
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: 'SafeAreaView',
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('../src/theme/ThemeContext', () => ({
  useTheme: () => ({
    themeName: 'dark',
    theme: {
      background: '#0D0D10',
      surface: '#141419',
      border: '#292929',
      text: '#FFFFFF',
      textSecondary: '#94A3B8',
      muted: '#64748B',
      subtleFill: '#1E1E24',
    },
  }),
}));

jest.mock('../src/services/repairShopApi', () => {
  const actual = jest.requireActual('../src/services/repairShopApi');
  return {
    ...actual,
    fetchNearbyRepairShops: jest.fn().mockResolvedValue([
      { id: 1, name: 'Car Shop', vehicle_category: 'car', latitude: 13.0655, longitude: 121.4098, distance_km: 0.17 },
      { id: 2, name: 'Moto Shop', vehicle_category: 'motorcycle', latitude: 13.061, longitude: 121.405, distance_km: 0.55 },
    ]),
  };
});

jest.mock('../src/services/locationService', () => ({
  __esModule: true,
  default: {
    checkPermissionState: jest.fn().mockResolvedValue({ state: 'NOT_REQUESTED', isGranted: false, isPrecise: false }),
    requestPermissions: jest.fn().mockResolvedValue({ state: 'DENIED', isGranted: false, isPrecise: false }),
    getFreshHighAccuracyLocation: jest.fn().mockRejectedValue(new Error('PERMISSION_DENIED')),
    reverseGeocode: jest.fn().mockResolvedValue('Socorro, Oriental Mindoro'),
    openSettings: jest.fn(),
  },
  getAccuracyStatus: jest.fn().mockReturnValue({
    label: 'Good',
    shortLabel: 'Good',
    status: 'good',
    color: '#38BDF8',
    isGood: true,
  }),
}));

jest.mock('../src/services/permissionService', () => ({
  showPermissionModal: jest.fn(),
}));

import RepairShopMap from '../src/components/RepairShopMap';
import useRepairShops, { LOCATION_PRESETS } from '../src/hooks/useRepairShops';
import { fetchNearbyRepairShops } from '../src/services/repairShopApi';

describe('RepairShopMap pan/scroll/tap gesture behavior', () => {
  let capturedConfig;
  let createSpy;

  beforeEach(() => {
    jest.useFakeTimers();
    capturedConfig = null;
    createSpy = jest.spyOn(PanResponder, 'create').mockImplementation((config) => {
      capturedConfig = config;
      return { panHandlers: {} };
    });
  });

  afterEach(() => {
    createSpy.mockRestore();
    jest.useRealTimers();
  });

  it('does not move the pin when panning or when gesture is terminated, and notifies scroll lock', () => {
    const onSetLocationPin = jest.fn();
    const onMapGestureChange = jest.fn();

    let tree;
    act(() => {
      tree = renderer.create(
        <RepairShopMap
          shops={[]}
          userLocation={{ latitude: 13.0642, longitude: 121.4089, name: 'Socorro' }}
          onSetLocationPin={onSetLocationPin}
          onMapGestureChange={onMapGestureChange}
        />,
      );
    });

    expect(capturedConfig).toBeTruthy();
    expect(capturedConfig.onPanResponderTerminationRequest()).toBe(false);

    // Simulate panning across the map
    act(() => {
      capturedConfig.onPanResponderGrant({ nativeEvent: { touches: [{ pageX: 100, pageY: 100 }] } });
      capturedConfig.onPanResponderMove(
        { nativeEvent: { touches: [{ pageX: 150, pageY: 180 }] } },
        { dx: 50, dy: 80 },
      );
      capturedConfig.onPanResponderRelease(
        { nativeEvent: { locationX: 150, locationY: 180, pageX: 150, pageY: 180 } },
        { dx: 50, dy: 80 },
      );
      jest.advanceTimersByTime(400);
    });

    expect(onMapGestureChange).toHaveBeenNthCalledWith(1, true);
    expect(onMapGestureChange).toHaveBeenNthCalledWith(2, false);
    expect(onSetLocationPin).not.toHaveBeenCalled();

    // Simulate a scroll-interrupted gesture (terminate)
    act(() => {
      capturedConfig.onPanResponderGrant({ nativeEvent: { touches: [{ pageX: 100, pageY: 100 }] } });
      capturedConfig.onPanResponderTerminate();
      jest.advanceTimersByTime(400);
    });

    expect(onSetLocationPin).not.toHaveBeenCalled();

    act(() => {
      tree.unmount();
    });
  });

  it('places the pin only on an explicit single tap, and suppresses pin placement on double-tap zoom', () => {
    const onSetLocationPin = jest.fn();

    let tree;
    act(() => {
      tree = renderer.create(
        <RepairShopMap
          shops={[]}
          userLocation={{ latitude: 13.0642, longitude: 121.4089, name: 'Socorro' }}
          onSetLocationPin={onSetLocationPin}
        />,
      );
    });

    // Double-tap should zoom without moving the pin
    act(() => {
      capturedConfig.onPanResponderGrant({ nativeEvent: { touches: [{ pageX: 170, pageY: 125 }] } });
      capturedConfig.onPanResponderRelease(
        { nativeEvent: { locationX: 170, locationY: 125 } },
        { dx: 0, dy: 0 },
      );
      jest.advanceTimersByTime(100);
      capturedConfig.onPanResponderGrant({ nativeEvent: { touches: [{ pageX: 170, pageY: 125 }] } });
      capturedConfig.onPanResponderRelease(
        { nativeEvent: { locationX: 170, locationY: 125 } },
        { dx: 0, dy: 0 },
      );
      jest.advanceTimersByTime(400);
    });

    expect(onSetLocationPin).not.toHaveBeenCalled();

    // Explicit single tap after double-tap window places the pin once
    act(() => {
      jest.advanceTimersByTime(500);
      capturedConfig.onPanResponderGrant({ nativeEvent: { touches: [{ pageX: 170, pageY: 125 }] } });
      capturedConfig.onPanResponderRelease(
        { nativeEvent: { locationX: 170, locationY: 125 } },
        { dx: 1, dy: 1 },
      );
      jest.advanceTimersByTime(300);
    });

    expect(onSetLocationPin).toHaveBeenCalledTimes(1);
    const coords = onSetLocationPin.mock.calls[0][0];
    expect(Number.isFinite(coords.latitude)).toBe(true);
    expect(Number.isFinite(coords.longitude)).toBe(true);

    act(() => {
      tree.unmount();
    });
  });
});

describe('useRepairShops preset id preservation and client-side filtering', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('preserves mindoro_oriental preset id for 80km search and avoids refetching on category change or name update', async () => {
    let hookResult;
    const Harness = () => {
      hookResult = useRepairShops('car');
      return null;
    };

    let tree;
    await act(async () => {
      tree = renderer.create(<Harness />);
    });

    expect(fetchNearbyRepairShops).toHaveBeenCalledTimes(1);
    expect(fetchNearbyRepairShops).toHaveBeenLastCalledWith(
      expect.objectContaining({ radius: 5000 }),
    );

    // Switching category filter should filter locally without hitting the API again
    await act(async () => {
      hookResult.setCategoryFilter('motorcycle');
    });
    expect(fetchNearbyRepairShops).toHaveBeenCalledTimes(1);
    expect(hookResult.shops).toHaveLength(1);
    expect(hookResult.shops[0].name).toBe('Moto Shop');

    // Selecting Oriental Mindoro (Province) preserves its id and requests 80000m radius
    const provincePreset = LOCATION_PRESETS.find((p) => p.id === 'mindoro_oriental');
    expect(provincePreset).toBeTruthy();

    await act(async () => {
      hookResult.setManualLocation(provincePreset);
    });

    expect(hookResult.selectedLocation.id).toBe('mindoro_oriental');
    expect(hookResult.searchRadiusKm).toBe(80);
    expect(fetchNearbyRepairShops).toHaveBeenCalledTimes(2);
    expect(fetchNearbyRepairShops).toHaveBeenLastCalledWith(
      expect.objectContaining({
        latitude: provincePreset.latitude,
        longitude: provincePreset.longitude,
        radius: 80000,
      }),
    );

    // Updating display name after reverse geocoding should NOT trigger another network fetch
    await act(async () => {
      hookResult.updateSelectedLocationName(
        provincePreset.latitude,
        provincePreset.longitude,
        'Updated Name',
      );
    });
    expect(hookResult.selectedLocation.name).toBe('Updated Name');
    expect(fetchNearbyRepairShops).toHaveBeenCalledTimes(2);

    act(() => {
      tree.unmount();
    });
  });
});
