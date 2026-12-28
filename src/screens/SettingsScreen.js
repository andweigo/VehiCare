import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useEffect, useState } from 'react';
import {
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import DeleteAccountModal from '../components/DeleteAccountModal';
import RevMascot from '../components/RevMascot';
import SkeletonLoader, { useScreenSkeleton } from '../components/SkeletonLoader';
import SplitScreenHeader from '../components/SplitScreenHeader';
import { useAuth } from '../context/AuthContext';
import { useSidebar } from '../context/SidebarContext';
import {
  DEFAULT_APP_PREFS,
  loadAppPreferences,
  setAppPreference,
} from '../services/appPreferencesService';
import {
  getNotificationPreferences,
  updateNotificationPreferences,
} from '../services/notificationService';
import { BRAND, STUDIO_INK_DARK, STUDIO_LIME } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import { version as appVersion } from '../../package.json';

const DEFAULT_PREFS = DEFAULT_APP_PREFS;

const SettingsScreen = ({ navigation }) => {
  const { theme, themeName } = useTheme();
  const isDark = themeName === 'dark';
  const { openSidebar } = useSidebar();
  const { user, isAuthenticated } = useAuth();
  const [prefs, setPrefs] = useState(DEFAULT_PREFS);
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);

  const canDeleteAccount = Boolean(isAuthenticated && user && user.role !== 'admin');

  useEffect(() => {
    let mounted = true;
    Promise.all([
      loadAppPreferences(),
      isAuthenticated ? getNotificationPreferences().catch(() => null) : Promise.resolve(null),
    ])
      .then(([localPrefs, notifPrefs]) => {
        if (!mounted) return;
        setPrefs(prev => ({
          ...prev,
          ...(localPrefs || {}),
          ...(notifPrefs && typeof notifPrefs.push_notifications === 'boolean'
            ? { diagAlerts: notifPrefs.push_notifications }
            : {}),
        }));
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [isAuthenticated]);

  const updatePref = async (key, value) => {
    const previous = prefs;
    setPrefs(prev => ({ ...prev, [key]: value }));

    try {
      await setAppPreference(key, value);
      if (key === 'diagAlerts' && isAuthenticated) {
        await updateNotificationPreferences({ push_notifications: Boolean(value) });
      }
      if (key === 'offlineCache' && !value) {
        try {
          const allKeys = await AsyncStorage.getAllKeys();
          const cacheKeys = allKeys.filter(
            k => k.startsWith('@vehicare_completed_maintenance_') || k === '@vehicare_vehicles',
          );
          if (cacheKeys.length > 0) {
            await AsyncStorage.multiRemove(cacheKeys);
          }
        } catch (_) {}
      }
    } catch (_) {
      setPrefs(previous);
    }
  };

  const navigateToHelpSupport = () => {
    let root = navigation;
    while (root && root.getParent && root.getParent() && root.getParent() !== root) {
      const parent = root.getParent();
      if (!parent) break;
      root = parent;
    }

    if (root?.navigate) {
      root.navigate('HelpSupport');
    } else {
      navigation.navigate('HelpSupport');
    }
  };

  const showSkeleton = useScreenSkeleton(false, 'Settings');

  if (showSkeleton) {
    return (
      <SafeAreaView edges={['top']} style={[styles.container, { backgroundColor: theme.background }]}>
        <StatusBar
          barStyle={isDark ? 'light-content' : 'dark-content'}
          backgroundColor={theme.background}
        />
        <SkeletonLoader variant="settings" />
      </SafeAreaView>
    );
  }

  const toggleItems = [
    {
      key: 'diagAlerts',
      title: 'Diagnostic push alerts',
      desc: 'Immediate notice for high-severity findings',
    },
    {
      key: 'autoLog',
      title: 'Auto-log completed checks',
      desc: 'Archive inspected tasks to vehicle history',
    },
    {
      key: 'offlineCache',
      title: 'Offline vehicle cache',
      desc: 'Keep specs and guides available without signal',
    },
  ];

  const linkItems = [
    { title: 'Notification preferences', onPress: () => navigation.navigate('NotificationPreferences') },
    { title: 'Help & support', onPress: navigateToHelpSupport },
    { title: 'Send feedback', onPress: () => navigation.navigate('SendFeedback') },
    { title: 'Report a problem', onPress: () => navigation.navigate('ReportProblem') },
    { title: 'About VehiCare', rightText: `v${appVersion}`, onPress: () => navigation.navigate('About') },
    { title: 'Terms & conditions', onPress: () => navigation.navigate('Terms') },
    { title: 'Privacy policy', onPress: () => navigation.navigate('Privacy') },
  ];

  return (
    <SafeAreaView edges={['top']} style={[styles.container, { backgroundColor: theme.background }]}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={theme.background}
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <SplitScreenHeader
          onBack={() => navigation.goBack()}
          onMenu={openSidebar}
          topLabel="App"
          bottomLabel="settings"
        />

        {/* Open Hairline Toggle Switches */}
        <View
          style={[
            styles.hairlineSection,
            { borderTopColor: theme.border, borderBottomColor: theme.border },
          ]}
        >
          {toggleItems.map((item, idx) => {
            const on = Boolean(prefs[item.key]);
            const isLast = idx === toggleItems.length - 1;
            return (
              <View
                key={item.key}
                style={[
                  styles.switchRow,
                  !isLast && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.border },
                ]}
              >
                <View style={styles.switchTextCol}>
                  <Text style={[styles.rowTitle, { color: theme.text }]}>{item.title}</Text>
                  <Text style={[styles.rowSub, { color: theme.textSecondary }]}>{item.desc}</Text>
                </View>

                <TouchableOpacity
                  activeOpacity={0.82}
                  onPress={() => updatePref(item.key, !on)}
                  accessibilityRole="switch"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={item.title}
                  style={[
                    styles.toggleTrack,
                    {
                      backgroundColor: on
                        ? (isDark ? STUDIO_LIME : '#16A34A')
                        : (isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(16, 16, 20, 0.14)'),
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.toggleThumb,
                      {
                        backgroundColor: on ? STUDIO_INK_DARK : '#8E8E98',
                        transform: [{ translateX: on ? 20 : 0 }],
                      },
                    ]}
                  />
                </TouchableOpacity>
              </View>
            );
          })}
        </View>

        {/* Open Hairline Support & Legal Links */}
        <View
          style={[
            styles.hairlineSection,
            { borderTopColor: theme.border, borderBottomColor: theme.border },
          ]}
        >
          {linkItems.map((row, idx) => {
            const isLast = idx === linkItems.length - 1;
            return (
              <TouchableOpacity
                key={row.title}
                activeOpacity={0.74}
                onPress={row.onPress}
                style={[
                  styles.linkRow,
                  !isLast && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.border },
                ]}
              >
                <Text style={[styles.rowTitle, { color: theme.text }]}>{row.title}</Text>
                {row.rightText ? (
                  <Text style={[styles.rightMeta, { color: theme.muted }]}>{row.rightText}</Text>
                ) : (
                  <Icon name="chevron-right" size={18} color={theme.muted} />
                )}
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Data Privacy — Permanent Account Deletion */}
        {canDeleteAccount && (
          <View
            style={[
              styles.hairlineSection,
              { borderTopColor: theme.border, borderBottomColor: theme.border },
            ]}
          >
            <TouchableOpacity
              activeOpacity={0.74}
              onPress={() => setDeleteModalVisible(true)}
              style={styles.deleteRow}
              testID="settings-delete-account-button"
            >
              <View style={styles.switchTextCol}>
                <Text style={[styles.rowTitle, styles.deleteTitle]}>
                  Delete account
                </Text>
                <Text style={[styles.rowSub, { color: theme.textSecondary }]}>
                  Permanently erase your account and all personal data
                </Text>
              </View>
              <Icon name="chevron-right" size={18} color="#EF4444" />
            </TouchableOpacity>
          </View>
        )}

        {/* Minimal Revy Brand Footer */}
        <View style={styles.brandFooter}>
          <RevMascot pose="wave" size={46} />
          <Text style={[styles.brandName, { color: theme.text }]}>VehiCare</Text>
          <Text style={[styles.brandTag, { color: theme.muted }]}>
            Intelligent Vehicle Care · v{appVersion}
          </Text>
        </View>
      </ScrollView>

      <DeleteAccountModal
        visible={deleteModalVisible}
        onClose={() => setDeleteModalVisible(false)}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 60,
  },
  hairlineSection: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    marginTop: 6,
    marginBottom: 24,
  },
  switchRow: {
    paddingVertical: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
  },
  switchTextCol: {
    flex: 1,
    minWidth: 0,
  },
  rowTitle: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 14,
  },
  rowSub: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 11.5,
    marginTop: 2,
  },
  toggleTrack: {
    width: 44,
    height: 24,
    borderRadius: 999,
    padding: 2,
    justifyContent: 'center',
    flexShrink: 0,
  },
  toggleThumb: {
    width: 20,
    height: 20,
    borderRadius: 10,
  },
  linkRow: {
    paddingVertical: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  deleteRow: {
    paddingVertical: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
  },
  deleteTitle: {
    color: '#EF4444',
  },
  rightMeta: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  brandFooter: {
    alignItems: 'center',
    marginTop: 10,
    gap: 4,
  },
  brandName: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 15,
    marginTop: 4,
  },
  brandTag: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 11.5,
  },
});

export default SettingsScreen;
