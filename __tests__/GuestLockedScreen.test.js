import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { GuestLockedScreen } from '../src/navigation/AppNavigator';

const makeNav = routes => ({
  getState: () => ({ routes: routes.map(name => ({ name })) }),
  navigate: jest.fn(),
  replace: jest.fn(),
});

describe('GuestLockedScreen', () => {
  it('returns to the Dashboard in the stack with a sign-in prompt for the locked feature', () => {
    const navigation = makeNav(['Dashboard', 'Maintenance']);
    act(() => {
      renderer.create(<GuestLockedScreen navigation={navigation} route={{ name: 'Maintenance', params: { tab: 'due' } }} />);
    });
    expect(navigation.navigate).toHaveBeenCalledWith('Dashboard', {
      authPrompt: { feature: 'Keep It Maintained', route: { name: 'Maintenance', params: { tab: 'due' } } },
    });
    expect(navigation.replace).not.toHaveBeenCalled();
  });

  it('replaces itself with the Dashboard when none is in the stack', () => {
    const navigation = makeNav(['VehicleHealth']);
    act(() => {
      renderer.create(<GuestLockedScreen navigation={navigation} route={{ name: 'VehicleHealth' }} />);
    });
    expect(navigation.replace).toHaveBeenCalledWith('Dashboard', {
      authPrompt: { feature: 'Vehicle Health', route: { name: 'VehicleHealth', params: null } },
    });
  });
});
