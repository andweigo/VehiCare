import AsyncStorage from '@react-native-async-storage/async-storage';
import { vehicleApi } from '../api/vehicleApi';
import { getActivityIcon } from '../utils/activityUtils';
import { getRecentActivitiesStorageKey } from './storageService';

const MAX_STORAGE_LIMIT = 50;

/**
 * Low-value/ephemeral interaction types that should NOT pollute the recent activity summary.
 */
const IGNORED_TYPES = new Set([
  'chat_question',
  'chat_started',
  'navigation',
  'screen_view',
  'data_refresh',
]);

const MAINTENANCE_WORDS = { completed: 'Done', cancelled: 'Cancelled', in_progress: 'In progress', pending: 'Added' };

// One line of the server's history (diagnoses, Revy chats, maintenance, repairs, referrals) as an activity.
const fromHistory = item => {
  const isMaintenance = item.type === 'maintenance';
  const changedLater = isMaintenance && item.status === 'cancelled';
  return {
    id: String(item.id),
    type: item.type,
    title: isMaintenance ? `${MAINTENANCE_WORDS[item.status] || 'Maintenance'}: ${item.title}` : item.title,
    description: item.summary || '',
    createdAt: (changedLater ? item.updated_at : item.performed_at) || item.created_at,
    vehicleId: item.vehicle_id ? String(item.vehicle_id) : null,
    vehicleName: item.vehicleName || null,
    metadata: { sessionId: item.session_id, diagnosisId: item.diagnostic_id, maintenanceId: isMaintenance ? item.raw_id : undefined },
  };
};

/**
 * Service to manage cross-app user activity timeline
 */
export const activityService = {
  /**
   * Get all persisted activities from AsyncStorage for given userId
   */
  async getAllActivities(userId = null) {
    try {
      const storageKey = getRecentActivitiesStorageKey(userId);
      const json = await AsyncStorage.getItem(storageKey);
      if (json) {
        const parsed = JSON.parse(json);
        if (Array.isArray(parsed)) {
          // Filter out noisy/ephemeral types from legacy or current data
          return parsed.filter(item => item && !IGNORED_TYPES.has(item.type));
        }
      }
      return [];
    } catch (err) {
      console.warn('Failed to load recent activities:', err);
      return [];
    }
  },

  /**
   * The account's activity from the server plus garage changes, which only this phone records.
   * Falls back to what this phone recorded when signed out or offline.
   */
  async getTimeline(userId = null) {
    const local = await this.getAllActivities(userId);
    if (!userId) return local;
    const history = await vehicleApi.getHistory({ per_page: 50 });
    // getHistory answers without a page number when the request failed.
    if (!history?.meta?.current_page || !Array.isArray(history.data)) return local;
    return [...history.data.map(fromHistory), ...local.filter(item => item.type.startsWith('vehicle_'))]
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  },

  /**
   * Get recent activities up to requested limit (default 5)
   */
  async getRecentActivities(limit = 5, userId = null) {
    const list = await this.getAllActivities(userId);
    return list.slice(0, limit);
  },

  /**
   * Add a new activity entry to persistent timeline
   */
  async addActivity({
    type,
    title,
    description = '',
    icon = null,
    vehicleId = null,
    vehicleName = null,
    userId = null,
    metadata = {},
  }) {
    if (!type || !title || IGNORED_TYPES.has(type)) {
      return null;
    }

    try {
      const existing = await this.getAllActivities(userId);

      const newEntry = {
        id: `act_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
        type,
        title: title.trim(),
        description: description ? description.trim() : '',
        icon: icon || getActivityIcon(type),
        createdAt: new Date().toISOString(),
        vehicleId: vehicleId ? String(vehicleId) : null,
        vehicleName: vehicleName || null,
        userId: userId || null,
        metadata: metadata || {},
      };

      // Prevent duplicate activity entries within a 5-second window
      if (existing.length > 0) {
        const top = existing[0];
        if (
          top.type === newEntry.type &&
          top.title === newEntry.title &&
          top.vehicleId === newEntry.vehicleId
        ) {
          const topTime = new Date(top.createdAt).getTime();
          const newTime = new Date(newEntry.createdAt).getTime();
          if (newTime - topTime < 5000) {
            return top; // Skip duplicate burst entry
          }
        }
      }

      const updatedList = [newEntry, ...existing].slice(0, MAX_STORAGE_LIMIT);
      const storageKey = getRecentActivitiesStorageKey(userId);
      await AsyncStorage.setItem(storageKey, JSON.stringify(updatedList));
      return newEntry;
    } catch (err) {
      console.warn('Failed to save activity entry:', err);
      return null;
    }
  },

  /**
   * Clear all activity records for specified userId
   */
  async clearActivities(userId = null) {
    try {
      const storageKey = getRecentActivitiesStorageKey(userId);
      await AsyncStorage.removeItem(storageKey);
      return true;
    } catch (err) {
      console.warn('Failed to clear activities:', err);
      return false;
    }
  },
};

export default activityService;

