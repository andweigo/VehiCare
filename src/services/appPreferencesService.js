import AsyncStorage from '@react-native-async-storage/async-storage';

export const APP_PREFS_STORAGE_KEY = '@vehicare_app_preferences_v1';

export const DEFAULT_APP_PREFS = {
  diagAlerts: true,
  autoLog: true,
  offlineCache: true,
};

let cachedAppPrefs = { ...DEFAULT_APP_PREFS };
let loaded = false;

export const getCachedAppPreferences = () => ({ ...cachedAppPrefs });

export const loadAppPreferences = async () => {
  try {
    const raw = await AsyncStorage.getItem(APP_PREFS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        cachedAppPrefs = { ...DEFAULT_APP_PREFS, ...parsed };
      }
    }
  } catch (_) {}
  loaded = true;
  return { ...cachedAppPrefs };
};

export const setAppPreference = async (key, value) => {
  if (!loaded) {
    await loadAppPreferences();
  }
  cachedAppPrefs = { ...cachedAppPrefs, [key]: Boolean(value) };
  try {
    await AsyncStorage.setItem(APP_PREFS_STORAGE_KEY, JSON.stringify(cachedAppPrefs));
  } catch (_) {}
  return { ...cachedAppPrefs };
};

export const isAutoLogEnabled = () => cachedAppPrefs.autoLog !== false;
export const isOfflineCacheEnabled = () => cachedAppPrefs.offlineCache !== false;
export const isDiagnosticAlertsEnabled = () => cachedAppPrefs.diagAlerts !== false;

export default {
  APP_PREFS_STORAGE_KEY,
  DEFAULT_APP_PREFS,
  getCachedAppPreferences,
  loadAppPreferences,
  setAppPreference,
  isAutoLogEnabled,
  isOfflineCacheEnabled,
  isDiagnosticAlertsEnabled,
};
