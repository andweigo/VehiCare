import { NativeModules } from 'react-native';
import { vehicleApi } from '../api/vehicleApi';
import { getNotificationPreferences } from './notificationService';

const REMINDER_HOUR = 9;

// The phone itself rings at 9 AM on the due date, so this works even when the server is asleep or offline.
export const buildReminders = (records, now = Date.now()) =>
  (Array.isArray(records) ? records : [])
    .filter(record => ['pending', 'in_progress'].includes(record?.status) && record.due_date)
    .map(record => {
      const [year, month, day] = String(record.due_date).slice(0, 10).split('-').map(Number);
      return {
        id: Number(record.id),
        title: 'Maintenance due today',
        message: `${record.title} is due today. Open VehiCare to mark it done or move it.`,
        at: new Date(year, month - 1, day, REMINDER_HOUR).getTime(),
      };
    })
    .filter(reminder => reminder.id > 0 && reminder.at > now);

/** Replaces every reminder on this phone with the account's current tasks. Never throws. */
export const syncMaintenanceReminders = async () => {
  const module = NativeModules?.VehiCareReminders;
  if (!module) return;
  try {
    const preferences = await getNotificationPreferences();
    const enabled = preferences?.push_notifications !== false && preferences?.maintenance_reminders !== false;
    const records = enabled ? await vehicleApi.getMaintenanceRecords({}, { throwOnError: true }) : [];
    await module.replaceAll(buildReminders(records));
  } catch (error) {
    // Keep the reminders already on the phone when the list cannot be loaded.
    console.warn('[reminderService] Could not update reminders:', error?.message);
  }
};

export const clearMaintenanceReminders = async () => {
  try {
    await NativeModules?.VehiCareReminders?.replaceAll([]);
  } catch (error) {
    console.warn('[reminderService] Could not clear reminders:', error?.message);
  }
};
