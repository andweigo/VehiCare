import AsyncStorage from '@react-native-async-storage/async-storage';
import { vehicleApi } from '../src/api/vehicleApi';
import { activityService } from '../src/services/activity.service';

jest.mock('../src/api/vehicleApi', () => ({ __esModule: true, vehicleApi: { getHistory: jest.fn() }, default: {} }));

describe('Recent activity', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    await activityService.addActivity({ type: 'maintenance_completed', title: 'Maintenance Completed', userId: 7 });
    await activityService.addActivity({ type: 'vehicle_added', title: 'Vehicle Added', userId: 7 });
  });

  it('shows what the account did on any phone, newest first, without repeats', async () => {
    vehicleApi.getHistory.mockResolvedValue({
      meta: { current_page: 1 },
      data: [
        { id: 'diagnosis:1', type: 'diagnosis', title: 'Brake squeal', created_at: '2026-12-01T00:00:00Z', diagnostic_id: 1 },
        { id: 'maintenance:2', raw_id: '2', type: 'maintenance', title: 'Test Wash', status: 'cancelled', created_at: '2026-12-02T00:00:00Z', updated_at: '2026-12-20T00:00:00Z' },
        { id: 'maintenance:3', raw_id: '3', type: 'maintenance', title: 'Oil change', status: 'completed', created_at: '2026-12-03T00:00:00Z', performed_at: '2026-12-10T00:00:00Z' },
      ],
    });
    const titles = (await activityService.getTimeline(7)).map(item => item.title);
    expect(titles).toEqual(['Vehicle Added', 'Cancelled: Test Wash', 'Done: Oil change', 'Brake squeal']);
  });

  it('falls back to this phone when the server cannot be reached', async () => {
    vehicleApi.getHistory.mockResolvedValue({ data: [], meta: {} });
    expect(await activityService.getTimeline(7)).toHaveLength(2);
  });
});
