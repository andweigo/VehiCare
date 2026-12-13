import React from 'react';
import { Text } from 'react-native';
import renderer, { act } from 'react-test-renderer';
import DashboardScreen from '../src/screens/DashboardScreen';

jest.mock('../src/theme/ThemeContext', () => ({
  useTheme: () => ({
    theme: {
      name: 'dark',
      background: '#0D0D0D',
      surface: '#151515',
      border: '#292929',
      text: '#FFFFFF',
      textSecondary: '#8E8E93',
      muted: '#8E8E93',
    },
  }),
}));

jest.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 1, subscription_plan: 'premium' },
    isAuthenticated: true,
    loginGoogle: jest.fn(),
    refreshUser: jest.fn(),
  }),
}));

jest.mock('../src/context/SidebarContext', () => ({
  useSidebar: () => ({ openSidebar: jest.fn() }),
}));

jest.mock('../src/context/VehicleContext', () => ({
  useVehicle: () => ({
    activeVehicle: null,
    pendingVehicle: null,
    vehicles: [],
    loading: false,
    refreshActiveVehicle: jest.fn(),
  }),
}));

jest.mock('../src/context/AIUsageContext', () => ({
  useAIUsage: () => ({
    usage: { remaining: undefined },
    isDetailsModalVisible: false,
    openDetailsModal: jest.fn(),
    closeDetailsModal: jest.fn(),
    refreshUsage: jest.fn(),
  }),
}));

jest.mock('../src/hooks/useVehicleHealth', () => ({
  __esModule: true,
  default: () => ({ healthPercentage: 100 }),
}));

jest.mock('../src/hooks/useMaintenanceRecommendations', () => ({
  __esModule: true,
  default: () => ({
    dueSoonCount: 0,
    overdueCount: 0,
    completedCount: 0,
    allRecommendations: [],
    isRecommendationCompleted: jest.fn(() => false),
  }),
}));

jest.mock('../src/hooks/useNeedHelpSignInModal', () => ({
  __esModule: true,
  default: () => ({
    visible: false,
    openNeedHelpSignInModal: jest.fn(),
    closeNeedHelpSignInModal: jest.fn(),
  }),
}));

jest.mock('../src/hooks/useRecentActivities', () => ({
  __esModule: true,
  default: () => ({ refreshActivities: jest.fn() }),
}));

jest.mock('../src/components/SkeletonLoader', () => ({
  __esModule: true,
  default: () => null,
  useScreenSkeleton: () => false,
}));

jest.mock('../src/components/AIUsageDetailsModal', () => () => null);
jest.mock('../src/components/DashboardGreeting', () => () => null);
jest.mock('../src/components/DashboardVehicleProfileModal', () => () => null);
jest.mock('../src/components/NeedHelpSignInModal', () => () => null);
jest.mock('../src/components/RevMascot', () => () => null);
jest.mock('../src/components/VehicleHealthSpeedometer', () => () => null);

describe('Dashboard startup', () => {
  it('renders the authenticated dashboard using the current user plan', () => {
    let tree;
    act(() => {
      tree = renderer.create(
        <DashboardScreen
          navigation={{
            addListener: jest.fn(() => jest.fn()),
            navigate: jest.fn(),
          }}
        />,
      );
    });

    const labels = tree.root.findAllByType(Text).map(node =>
      Array.isArray(node.props.children)
        ? node.props.children.join('')
        : String(node.props.children || ''),
    );
    expect(labels).toContain('100 Left');
  });
});
