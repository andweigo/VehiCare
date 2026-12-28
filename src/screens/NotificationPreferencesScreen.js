import React, { useCallback, useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import CustomToast from '../components/CustomToast';
import SkeletonLoader, { useScreenSkeleton } from '../components/SkeletonLoader';
import SplitScreenHeader from '../components/SplitScreenHeader';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import {
  DEFAULT_PREFERENCES,
  getNotificationPreferences,
  updateNotificationPreferences,
} from '../services/notificationService';
import { requestNotificationPermission } from '../services/permissionService';
import { BRAND, STUDIO_LIME } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import { syncMaintenanceReminders } from '../services/reminderService';

const TIME_OPTIONS = Array.from({ length: 24 }, (_, i) => {
  const hour = i.toString().padStart(2, '0');
  const value = `${hour}:00`;
  const period = i >= 12 ? 'PM' : 'AM';
  const displayHour = i % 12 === 0 ? 12 : i % 12;
  const label = `${displayHour.toString().padStart(2, '0')}:00 ${period}`;
  return { value, label };
});

const formatTimeLabel = (timeStr) => {
  if (!timeStr) return '--:--';
  const matched = TIME_OPTIONS.find((opt) => opt.value === timeStr);
  if (matched) return matched.label;
  const parts = String(timeStr).split(':');
  const h = parseInt(parts[0], 10) || 0;
  const m = parts[1] || '00';
  const period = h >= 12 ? 'PM' : 'AM';
  const displayHour = h % 12 === 0 ? 12 : h % 12;
  return `${displayHour.toString().padStart(2, '0')}:${m} ${period}`;
};

let sessionCachedPrefs = null;
let sessionCachedPrefsUserId = null;

export const resetNotificationPreferencesCache = () => {
  sessionCachedPrefs = null;
  sessionCachedPrefsUserId = null;
};

const NotificationPreferencesScreen = ({ navigation }) => {
  const { theme } = useTheme();
  const isDark = theme?.name === 'dark';
  const { t } = useLanguage();
  const { user } = useAuth();
  const currentUserId = user?.id ?? user?.uid ?? 'guest';
  const hasValidSessionCache =
    sessionCachedPrefs !== null && sessionCachedPrefsUserId === currentUserId;
  const [loading, setLoading] = useState(() => !hasValidSessionCache);
  const showSkeleton = useScreenSkeleton(loading, 'NotificationPreferences');
  const [saving, setSaving] = useState(false);
  const [prefs, setPrefs] = useState(() =>
    hasValidSessionCache ? sessionCachedPrefs : DEFAULT_PREFERENCES,
  );
  const [toast, setToast] = useState({ visible: false, type: 'info', title: '', message: '' });
  const [timePickerTarget, setTimePickerTarget] = useState(null);

  const loadPreferences = useCallback(async () => {
    try {
      if (sessionCachedPrefsUserId !== currentUserId) {
        sessionCachedPrefs = null;
        sessionCachedPrefsUserId = currentUserId;
      }
      if (!sessionCachedPrefs) setLoading(true);
      const data = await getNotificationPreferences();
      const merged = { ...DEFAULT_PREFERENCES, ...data };
      sessionCachedPrefs = merged;
      sessionCachedPrefsUserId = currentUserId;
      setPrefs(merged);
    } catch (e) {
      console.warn('Error loading notification preferences:', e);
    } finally {
      setLoading(false);
    }
  }, [currentUserId]);

  useEffect(() => {
    loadPreferences();
  }, [loadPreferences]);

  const showToast = (type, title, message) => {
    setToast({ visible: true, type, title, message });
    setTimeout(() => {
      setToast((prev) => ({ ...prev, visible: false }));
    }, 2800);
  };

  const handleToggle = async (key, forcedValue = null) => {
    const newValue = forcedValue !== null ? forcedValue : !prefs[key];
    if (key === 'push_notifications' && newValue === true) {
      const permResult = await requestNotificationPermission({
        showSettingsDialog: true,
      });
      if (!permResult.isGranted) return;
    }

    const previousPrefs = prefs;
    const updated = { ...prefs, [key]: newValue };
    setPrefs(updated);

    try {
      setSaving(true);
      const saved = await updateNotificationPreferences({ [key]: newValue });
      const finalPrefs = { ...updated, ...(saved || {}) };
      sessionCachedPrefs = finalPrefs;
      sessionCachedPrefsUserId = currentUserId;
      setPrefs(finalPrefs);
      syncMaintenanceReminders();
      showToast('success', 'Saved', 'Notification settings updated.');
    } catch (e) {
      setPrefs(previousPrefs);
      showToast('error', 'Update Failed', 'Could not update preferences.');
    } finally {
      setSaving(false);
    }
  };

  const handleTimeSelect = async (timeVal) => {
    if (!timePickerTarget) return;
    const key =
      timePickerTarget === 'start' ? 'quiet_hours_start' : 'quiet_hours_end';
    setTimePickerTarget(null);
    const previousPrefs = prefs;
    const updated = { ...prefs, [key]: timeVal };
    setPrefs(updated);
    try {
      setSaving(true);
      const saved = await updateNotificationPreferences({ [key]: timeVal });
      const finalPrefs = { ...updated, ...(saved || {}) };
      sessionCachedPrefs = finalPrefs;
      sessionCachedPrefsUserId = currentUserId;
      setPrefs(finalPrefs);
      showToast('success', 'Quiet Hours Updated', `Set to ${formatTimeLabel(timeVal)}.`);
    } catch (e) {
      setPrefs(previousPrefs);
      showToast('error', 'Update Failed', 'Could not update quiet hours.');
    } finally {
      setSaving(false);
    }
  };

  const renderToggleRow = ({
    title,
    subtitle,
    value,
    onToggle,
    locked = false,
    note = null,
  }) => (
    <View style={[styles.toggleRow, { borderBottomColor: theme.border }]}>
      <View style={styles.rowTextCol}>
        <View style={styles.rowTitleWrap}>
          <Text style={[styles.rowTitle, { color: theme.text }]}>{title}</Text>
          {note ? (
            <Text
              style={[
                styles.alwaysOnNote,
                { color: isDark ? STUDIO_LIME : '#16A34A' },
              ]}
            >
              {note}
            </Text>
          ) : null}
        </View>
        {subtitle ? (
          <Text style={[styles.rowSub, { color: theme.textSecondary }]}>
            {subtitle}
          </Text>
        ) : null}
      </View>

      <Switch
        value={value}
        onValueChange={locked ? () => {} : onToggle}
        disabled={locked || saving}
        trackColor={{ false: theme.subtleFillStrong || theme.border, true: BRAND }}
        thumbColor="#FFFFFF"
      />
    </View>
  );

  if (showSkeleton) {
    return (
      <SafeAreaView
        edges={['top']}
        style={[styles.container, { backgroundColor: theme.background }]}
      >
        <SkeletonLoader variant="notificationPreferences" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.container, { backgroundColor: theme.background }]}
    >
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={theme.background}
      />

      <CustomToast
        visible={toast.visible}
        type={toast.type}
        title={toast.title}
        message={toast.message}
        onHide={() => setToast((prev) => ({ ...prev, visible: false }))}
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <SplitScreenHeader
          onBack={() => navigation.goBack()}
          topLabel="Notification"
          bottomLabel="preferences"
        />

        <Text style={[styles.sectionEyebrow, { color: theme.muted }]}>
          {t('generalSec', 'GENERAL')}
        </Text>
        {renderToggleRow({
          title: t('pushNotif', 'Pop-up alerts'),
          subtitle: t('pushNotifSub', 'Show a banner for new alerts while VehiCare is open'),
          value: prefs.push_notifications,
          onToggle: () => handleToggle('push_notifications'),
        })}
        {renderToggleRow({
          title: t('inAppNotif', 'In-app alerts'),
          subtitle: t('inAppNotifSub', 'Show activity in the Alerts feed'),
          value: prefs.in_app_notifications,
          onToggle: () => handleToggle('in_app_notifications'),
        })}

        <Text style={[styles.sectionEyebrow, { color: theme.muted }]}>
          {t('aiDiagSec', 'REVY DIAGNOSTICS')}
        </Text>
        {renderToggleRow({
          title: t('diagResults', 'Diagnostic results'),
          subtitle: t('diagResultsSub', 'When Revy finishes an assessment'),
          value: prefs.diagnostic_results,
          onToggle: () => handleToggle('diagnostic_results'),
        })}
        {renderToggleRow({
          title: t('highSeverity', 'High-severity alerts'),
          subtitle: t('highSeveritySub', 'Warnings for urgent wear or faults'),
          value: prefs.high_severity_alerts,
          onToggle: () => handleToggle('high_severity_alerts'),
        })}
        {renderToggleRow({
          title: t('criticalIssues', 'Critical safety alerts'),
          subtitle: t('criticalIssuesSub', 'Immediate mechanical safety notices'),
          value: true,
          onToggle: () => {},
          locked: true,
          note: 'Always on',
        })}

        <Text style={[styles.sectionEyebrow, { color: theme.muted }]}>
          {t('maintSec', 'MAINTENANCE & GARAGE')}
        </Text>
        {renderToggleRow({
          title: t('maintReminders', 'Maintenance reminders'),
          subtitle: t('maintRemindersSub', 'Upcoming service tasks'),
          value: prefs.maintenance_reminders,
          onToggle: () => handleToggle('maintenance_reminders'),
        })}
        {renderToggleRow({
          title: t('overdueMaint', 'Overdue alerts'),
          subtitle: t('overdueMaintSub', 'When a scheduled service passes due'),
          value: prefs.overdue_maintenance,
          onToggle: () => handleToggle('overdue_maintenance'),
        })}
        {renderToggleRow({
          title: t('vehicleUpdates', 'Vehicle & shop updates'),
          subtitle: t('vehicleUpdatesSub', 'Profile changes and nearby shop tips'),
          value: prefs.vehicle_updates,
          onToggle: () => handleToggle('vehicle_updates'),
        })}

        <Text style={[styles.sectionEyebrow, { color: theme.muted }]}>
          {t('quietHoursSec', 'QUIET HOURS')}
        </Text>
        {renderToggleRow({
          title: t('quietHours', 'Enable quiet hours'),
          subtitle: t('quietHoursSub', 'Silence non-critical alerts overnight'),
          value: prefs.quiet_hours_enabled,
          onToggle: () => handleToggle('quiet_hours_enabled'),
        })}

        {prefs.quiet_hours_enabled && (
          <View style={styles.quietRow}>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => setTimePickerTarget('start')}
              style={[styles.timeTile, { backgroundColor: theme.surface }]}
            >
              <Text style={[styles.timeLabel, { color: theme.muted }]}>FROM</Text>
              <Text style={[styles.timeValue, { color: theme.text }]}>
                {formatTimeLabel(prefs.quiet_hours_start)}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => setTimePickerTarget('end')}
              style={[styles.timeTile, { backgroundColor: theme.surface }]}
            >
              <Text style={[styles.timeLabel, { color: theme.muted }]}>TO</Text>
              <Text style={[styles.timeValue, { color: theme.text }]}>
                {formatTimeLabel(prefs.quiet_hours_end)}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        <Text style={[styles.caption, { color: theme.muted }]}>
          {t('quietHoursSafetyNote')}
        </Text>
      </ScrollView>

      {/* Time Picker Bottom Sheet */}
      <Modal
        visible={Boolean(timePickerTarget)}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setTimePickerTarget(null)}
      >
        <View style={styles.sheetOverlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setTimePickerTarget(null)}
          />
          <View
            style={[
              styles.sheet,
              {
                backgroundColor: isDark ? '#141419' : '#FFFFFF',
                borderTopColor: theme.border,
              },
            ]}
          >
            <View
              style={[
                styles.dragHandle,
                {
                  backgroundColor: isDark
                    ? 'rgba(255,255,255,0.16)'
                    : 'rgba(16,16,20,0.14)',
                },
              ]}
            />
            <View style={styles.sheetHeader}>
              <View>
                <Text style={[styles.sheetEyebrow, { color: theme.muted }]}>
                  QUIET HOURS
                </Text>
                <Text style={[styles.sheetTitle, { color: theme.text }]}>
                  {timePickerTarget === 'start' ? 'Start time' : 'End time'}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setTimePickerTarget(null)}
                style={[styles.closeBtn, { backgroundColor: theme.subtleFill }]}
              >
                <Icon name="close" size={18} color={theme.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 300 }} showsVerticalScrollIndicator={false}>
              {TIME_OPTIONS.map((item) => {
                const isSelected =
                  (timePickerTarget === 'start'
                    ? prefs.quiet_hours_start
                    : prefs.quiet_hours_end) === item.value;
                return (
                  <TouchableOpacity
                    key={item.value}
                    activeOpacity={0.75}
                    onPress={() => handleTimeSelect(item.value)}
                    style={[styles.timeOptionRow, { borderBottomColor: theme.border }]}
                  >
                    <Text
                      style={[
                        styles.timeOptionText,
                        { color: isSelected ? BRAND : theme.text },
                      ]}
                    >
                      {item.label}
                    </Text>
                    {isSelected && <Icon name="check" size={19} color={BRAND} />}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 60,
  },
  sectionEyebrow: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 10,
    letterSpacing: 1.2,
    marginTop: 24,
    marginBottom: 4,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 15,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 14,
  },
  rowTextCol: {
    flex: 1,
  },
  rowTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rowTitle: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 15,
  },
  alwaysOnNote: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 11.5,
  },
  rowSub: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12.5,
    marginTop: 2,
    lineHeight: 17,
  },
  quietRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  timeTile: {
    flex: 1,
    borderRadius: 16,
    paddingVertical: 13,
    paddingHorizontal: 14,
  },
  timeLabel: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 10,
    letterSpacing: 0.9,
    marginBottom: 3,
  },
  timeValue: {
    fontFamily: 'Inter_24pt-SemiBold',
    fontSize: 16,
  },
  caption: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12,
    lineHeight: 18,
    marginTop: 16,
  },
  sheetOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 22,
    paddingTop: 12,
    paddingBottom: 28,
  },
  dragHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 16,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sheetEyebrow: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 10,
    letterSpacing: 1.1,
    marginBottom: 2,
  },
  sheetTitle: {
    fontFamily: 'Inter_24pt-Bold',
    fontSize: 21,
    letterSpacing: -0.4,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timeOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  timeOptionText: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 15,
  },
});

export default NotificationPreferencesScreen;
