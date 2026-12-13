const mockActiveVehicle = {
  id: 1,
  vehicle_id: 1,
  type: 'Motorcycle',
  brand: 'Yamaha',
  model: 'Mio Aerox',
  year: '2022',
};

const mockRecommendations = [
  {
    id: 'rec-chain-1',
    title: 'Inspect chain tension',
    what_to_do: 'Inspect chain tension',
    category: 'Drive chain',
    source: 'preventive',
    description: 'Check the chain slack and lubrication.',
  },
];

jest.mock('../src/theme/ThemeContext', () => ({
  useTheme: () => ({
    theme: {
      background: '#0D0D0D',
      accent: '#F63B05',
      textSecondary: '#858585',
      surface: '#151515',
      border: '#292929',
      text: '#F5F5F5',
    },
  }),
}));

jest.mock('../src/context/VehicleContext', () => ({
  useVehicle: () => ({
    activeVehicle: mockActiveVehicle,
    selectedVehicle: mockActiveVehicle,
  }),
}));

jest.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({
    isAuthenticated: true,
    user: { id: 1, name: 'Test Rider' },
  }),
}));

jest.mock('../src/hooks/useVehicleHealth', () => () => ({
  healthPercentage: 88,
  healthStatus: 'Good',
  completedRecommendations: [],
  loading: false,
}));

jest.mock('../src/hooks/useMaintenanceRecommendations', () => ({
  __esModule: true,
  default: () => ({
    vehicleProfile: mockActiveVehicle,
    allRecommendations: mockRecommendations,
    smartRecommendations: mockRecommendations,
    healthPercentage: 88,
    healthStatus: 'Good',
    loading: false,
    completedRecommendationIds: new Set(),
    diagnostics: [],
    repairRecords: [],
  }),
}));

jest.mock('../src/api/vehicleApi', () => ({
  getDiagnosticsHistory: jest.fn().mockResolvedValue([]),
  getHistory: jest.fn().mockResolvedValue({ data: [] }),
  getRepairRecords: jest.fn().mockResolvedValue([]),
}));

import React from 'react';
import { StyleSheet, Text } from 'react-native';
import renderer, { act } from 'react-test-renderer';
import FuseButton from '../src/components/FuseButton';
import SmartRecommendationsScreen from '../src/screens/SmartRecommendationsScreen';

describe('SmartRecommendationsScreen', () => {
  let component;

  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    if (component) {
      act(() => {
        component.unmount();
      });
      component = null;
    }
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
  });

  it('renders cleanly with loaded recommendations', () => {
    act(() => {
      component = renderer.create(
        <SmartRecommendationsScreen navigation={{ navigate: jest.fn(), goBack: jest.fn() }} />,
      );
    });

    expect(component).toBeDefined();
    expect(component.toJSON()).toBeTruthy();
  });

  it('keeps recommendations available for the full undo window and shows them below when completed', async () => {
    act(() => {
      component = renderer.create(
        <SmartRecommendationsScreen navigation={{ navigate: jest.fn(), goBack: jest.fn() }} />,
      );
    });

    const markDoneButton = component.root.findByType(FuseButton);
    expect(markDoneButton.props.commitOn).toBe('fuseEnd');
    expect(markDoneButton.props.undoWindow).toBe(3500);
    expect(markDoneButton.props.fuse).toBe('bottom');
    expect(markDoneButton.props.showIcon).toBe(false);
    expect(
      markDoneButton.findAll(node =>
        ['check-circle-outline', 'undo', 'check'].includes(node.props.name),
      ),
    ).toHaveLength(0);
    const markInspectedLabels = markDoneButton.findAllByType(Text).filter(
      node => node.props.children === 'Mark inspected',
    );
    expect(
      markInspectedLabels.some(
        node =>
          node.props.includeFontPadding === false &&
          StyleSheet.flatten(node.props.style).textAlign === 'center' &&
          StyleSheet.flatten(node.props.style).textAlignVertical === 'center',
      ),
    ).toBe(true);

    await act(async () => {
      await markDoneButton.props.onCommit();
    });

    const textContent = component.root.findAllByType(Text).map(node =>
      Array.isArray(node.props.children)
        ? node.props.children.join('')
        : String(node.props.children || ''),
    );
    expect(textContent).toContain('Completed recommendations');
    expect(textContent).toContain('Inspect chain tension');
  });
});
