import { NativeModules } from 'react-native';
import { vehicleApi } from '../src/api/vehicleApi';
import { buildReminders, clearMaintenanceReminders, syncMaintenanceReminders } from '../src/services/reminderService';
import * as notifications from '../src/services/notificationService';

const NOW = new Date(2026, 11, 28, 22, 0).getTime();
const task = (id, due_date, status = 'pending') => ({ id, title: `Task ${id}`, due_date, status });

describe('phone maintenance reminders', () => {
  let replaceAll;
  beforeEach(() => {
    replaceAll = jest.fn().mockResolvedValue(1);
    NativeModules.VehiCareReminders = { replaceAll };
    jest.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => {
    delete NativeModules.VehiCareReminders;
    jest.restoreAllMocks();
  });

  it('rings at 9 AM on the due date, only for open tasks in the future', () => {
    const reminders = buildReminders(
      [task(1, '2027-01-05T00:00:00.000000Z'), task(2, '2026-12-01T00:00:00Z'), task(3, null), task(4, '2027-01-06', 'completed')],
      NOW,
    );
    expect(reminders).toHaveLength(1);
    expect(reminders[0]).toMatchObject({ id: 1, at: new Date(2027, 0, 5, 9).getTime() });
  });

  it('keeps existing reminders when the task list cannot be loaded', async () => {
    jest.spyOn(notifications, 'getNotificationPreferences').mockResolvedValue({});
    jest.spyOn(vehicleApi, 'getMaintenanceRecords').mockRejectedValue(new Error('offline'));
    await syncMaintenanceReminders();
    expect(replaceAll).not.toHaveBeenCalled();
  });

  it('removes every reminder when the user turned them off or signs out', async () => {
    jest.spyOn(notifications, 'getNotificationPreferences').mockResolvedValue({ maintenance_reminders: false });
    await syncMaintenanceReminders();
    await clearMaintenanceReminders();
    expect(replaceAll.mock.calls).toEqual([[[]], [[]]]);
  });
});
