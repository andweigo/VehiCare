// One test per app bug found in the December 2026 defense audit.
import AsyncStorage from '@react-native-async-storage/async-storage';
import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { useMaintenanceRecommendations } from '../src/hooks/useMaintenanceRecommendations';
import { VehicleHealthProvider } from '../src/context/VehicleHealthContext';
import vehicleApi from '../src/api/vehicleApi';
import {
  describeDue,
  ensureRecommendationGuide,
  extractMaintenanceTasks,
  extractSmartRecommendations,
  getCategoryFromDiagnosticItem,
  groupRecommendationsByTriSections,
  isRepairConfirmedForTask,
  isTaskSafetyCritical,
  normalizeKey,
} from '../src/utils/maintenanceUtils';

jest.mock('../src/context/AuthContext', () => ({ useAuth: () => ({ user: { id: 42 }, isAuthenticated: true }) }));
const mockVehicle = { id: 77, type: 'Motorcycle', brand: 'Yamaha', model: 'Sniper 150' };
jest.mock('../src/context/VehicleContext', () => ({
  useVehicle: () => ({ activeVehicle: mockVehicle, pendingVehicle: null, loading: false }),
}));
jest.mock('../src/api/vehicleApi', () => ({
  getDiagnosticsHistory: jest.fn(),
  getMaintenanceRecords: jest.fn(),
  getRepairRecords: jest.fn(),
  getVehicleHealth: jest.fn(),
}));

const DAY = 86400000;
const ago = days => new Date(Date.now() - days * DAY).toISOString();
const moto = { type: 'Motorcycle', brand: 'Yamaha', model: 'Sniper 150' };

const loadHook = async ({ diagnostics = [], records = [] } = {}) => {
  vehicleApi.getDiagnosticsHistory.mockResolvedValue(diagnostics);
  vehicleApi.getMaintenanceRecords.mockResolvedValue(records.map((r, i) => ({ id: i + 1, vehicle_id: 77, ...r })));
  vehicleApi.getRepairRecords.mockResolvedValue([]);
  vehicleApi.getVehicleHealth.mockResolvedValue(null);
  let value;
  let tree;
  const Probe = () => {
    value = useMaintenanceRecommendations();
    return null;
  };
  await act(async () => {
    tree = renderer.create(<VehicleHealthProvider><Probe /></VehicleHealthProvider>);
    await new Promise(resolve => setTimeout(resolve, 50));
  });
  act(() => tree.unmount());
  return value;
};

const brakeReport = {
  id: 90,
  vehicle_id: 77,
  summary: 'Brakes grinding',
  severity: 'high',
  created_at: ago(1),
  maintenance_tasks: [{ title: 'Inspect brake condition', urgency: 'Urgent' }],
  smart_recommendations: [{ title: 'Keep brakes clean', category_section: 'do_this_now', problem: 'Brakes grinding' }],
};

describe('December 2026 defense audit', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await AsyncStorage.clear();
  });

  it('never lets an old finished task hide a new problem', async () => {
    const oldDone = { title: 'Check brake condition', status: 'completed', performed_at: ago(200) };
    const open = await loadHook({ diagnostics: [brakeReport], records: [oldDone] });
    expect(open.todoItems.map(t => t.title)).toContain('Inspect brake condition');
    expect(open.overdueCount).toBe(1);

    const doneAfter = { title: 'Check brake condition', status: 'completed', performed_at: new Date().toISOString() };
    const closed = await loadHook({ diagnostics: [brakeReport], records: [doneAfter] });
    expect(closed.todoItems.map(t => t.title)).not.toContain('Inspect brake condition');
  });

  it('drops the tips of a problem marked fixed', async () => {
    const { smartRecommendations } = await loadHook({ diagnostics: [{ ...brakeReport, resolved_at: ago(0) }] });
    expect(smartRecommendations.map(r => r.title)).not.toContain('Keep brakes clean');
  });

  it('counts only real dates as due soon or overdue', async () => {
    const fresh = await loadHook();
    expect([fresh.dueSoonCount, fresh.overdueCount]).toEqual([0, 0]);

    const planned = await loadHook({
      records: [
        { title: 'Oil change', status: 'pending', due_date: ago(0) },
        { title: 'Wash', status: 'pending', due_date: ago(-20) },
        { title: 'Far away', status: 'pending', due_date: ago(-90) },
        { title: 'Late', status: 'pending', due_date: ago(3) },
        { title: 'No date', status: 'pending' },
      ],
    });
    expect([planned.dueSoonCount, planned.overdueCount]).toEqual([2, 1]);
  });

  it('does not report "all clear" when the records could not be loaded', async () => {
    vehicleApi.getMaintenanceRecords.mockRejectedValueOnce(new Error('server asleep'));
    const failed = await loadHook();
    expect(failed.recordsSynced).toBe(false);
    expect((await loadHook()).recordsSynced).toBe(true);
  });

  it('does not call a new vehicle overdue, and never claims the manufacturer said so', () => {
    const recs = extractSmartRecommendations([], [], moto);
    expect(groupRecommendationsByTriSections(recs).doThisNow).toEqual([]);
    recs.forEach(rec => {
      expect(describeDue(rec)).not.toBe('Overdue');
      expect(rec.why_suggested).toMatch(/general maintenance guide/i);
      expect(rec.why_suggested).not.toMatch(/manufacturer/i);
    });
    // Once it was really done before and the time is up, it is overdue.
    const late = groupRecommendationsByTriSections([{ ...recs[0], nextDueAt: ago(2), isOverdue: true }]);
    expect(late.doThisNow).toHaveLength(1);
  });

  it('never tells riders to use the sidewall maximum as the target pressure', () => {
    const step = type => ensureRecommendationGuide({ title: 'Check tire pressure' }, { type }).steps?.[0]?.instructions
      || ensureRecommendationGuide({ title: 'Check tire pressure' }, { type }).guide.steps[0].instructions;
    expect(step('Motorcycle')).toMatch(/owner's manual/);
    expect(step('Motorcycle')).toMatch(/Do not use the number on the tire sidewall/);
    expect(step('Car')).toMatch(/door jamb/);
  });

  it('only lets a matching, later repair settle a task', () => {
    const settles = (task, repair, extra = {}) =>
      Boolean(isRepairConfirmedForTask({ title: task, createdAt: ago(5) }, [{ title: repair, performed_at: ago(1), ...extra }]));
    expect(settles('Inspect front brake pads', 'Front brake pads replaced')).toBe(true);
    expect(settles('Inspect ignition coil', 'Oil change')).toBe(false);
    expect(settles('Inspect rear caliper', 'Front brake pads replaced')).toBe(false);
    expect(settles('Inspect rear brake pads', 'Front brake pads replaced')).toBe(false);
    expect(settles('Check brake fluid level', 'Brake pads replaced')).toBe(false);
    expect(settles('Find the oil leak', 'Oil change')).toBe(false);
    expect(settles('Inspect brake pads', 'Brake pads replaced', { performed_at: ago(30) })).toBe(false);
  });

  it('keeps different brake checks apart', () => {
    const keys = ['Inspect brake pads', 'Check brake condition', 'Check brake fluid level'].map(normalizeKey);
    expect(new Set(keys).size).toBe(3);
  });

  it('makes no task when nothing is wrong or the photo was wrong', () => {
    const tasks = cause => extractMaintenanceTasks([{ id: 1, problem: 'Checkup', possible_causes: [{ cause }] }], [], moto);
    expect(tasks('Normal operating condition with no apparent faults')).toEqual([]);
    expect(tasks('Incorrect image uploaded')).toEqual([]);
    expect(tasks('Inconclusive audio recording or silence')).toEqual([]);
    expect(tasks('Component inspection required')).toEqual([]);
    expect(tasks('Worn brake pads')).toHaveLength(1);
  });

  it('says when a repeating check was last done', async () => {
    const { smartRecommendations } = await loadHook({ records: [{ title: 'Check lights', status: 'completed', performed_at: ago(60) }] });
    const lights = smartRecommendations.find(r => r.title === 'Check lights');
    expect(lights.isOverdue).toBe(true);
    expect(lights.why_suggested).toMatch(/^Last done .* monthly by a general maintenance guide/);
  });

  it('raises safety alarms only for safety parts', () => {
    const danger = title => isTaskSafetyCritical({ title });
    ['Inspect brake pads', 'Check tire tread', 'Check steering play', 'Repair fork leak', 'Fuel leak near tank', 'Engine overheating'].forEach(t =>
      expect([t, danger(t)]).toEqual([t, true]));
    ['Inspect ignition key pad', 'Clean launchpad', 'Check fork oil', 'Inspect helmet padding', 'Clean footpad', 'Replace air filter'].forEach(t =>
      expect([t, danger(t)]).toEqual([t, false]));
  });

  it('puts tasks in the right group', () => {
    const group = title => getCategoryFromDiagnosticItem({ title }, moto).id;
    expect(group('Spoiler repaint')).toBe('general');
    expect(group('Trim replacement')).toBe('general');
    expect(group('Drive belt inspection')).toBe('chain_drive');
    expect(group('Replace spark plug')).toBe('engine_oil');
    expect(group('Check engine oil')).toBe('engine_oil');
    expect(group('Check tire pressure')).toBe('tires_wheels');
    expect(group('Inspect brake pads')).toBe('brakes');
    expect(getCategoryFromDiagnosticItem({ title: 'Drive belt inspection' }, { type: 'Car' }).id).toBe('engine_oil');
  });
});
