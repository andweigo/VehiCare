import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AppState,
  DeviceEventEmitter,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useAuth } from '../context/AuthContext';
import { useSidebar } from '../context/SidebarContext';
import useRealtimeUpdates from '../hooks/useRealtimeUpdates';
import { consumePendingPushNotification } from '../services/deviceBadgeService';
import notificationService, {
  NEW_IN_APP_NOTIFICATION_EVENT,
  NOTIFICATION_READ_STATE_CHANGED,
} from '../services/notificationService';
import { requestNotificationPermission } from '../services/permissionService';
import { BRAND, STUDIO_INK_DARK } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import CustomToast from './CustomToast';

// ─── Tab definitions (Ask Revy highlighted as center primary function) ───────

const TABS = [
  { key: 'Home',          icon: 'home',               label: 'Home' },
  { key: 'Maintenance',   icon: 'build',              label: 'Care' },
  { key: 'Diagnose',      icon: 'auto-awesome',       label: 'Revy', isPrimary: true },
  { key: 'Notifications', icon: 'notifications-none', label: 'Alerts' },
  { key: 'Profile',       icon: 'person-outline',     label: 'Profile' },
];

// Screens where the floating pill dock is visible
const TAB_VISIBLE_ROUTES = new Set([
  'Dashboard',
  'Vehicles',
  'MyVehicles',
  'Maintenance',
  'SmartRecommendations',
  'Notifications',
  'Profile',
]);

// Map route name → active tab key
const ROUTE_TO_TAB = {
  Dashboard:                'Home',
  Vehicles:                 'Home',
  MyVehicles:               'Home',
  Diagnostics:              'Diagnose',
  AskVehiCare:              'Diagnose',
  Maintenance:              'Maintenance',
  MaintenanceCategory:      'Maintenance',
  MaintenanceGuide:         'Maintenance',
  MaintenanceHistory:       'Maintenance',
  SmartRecommendations:     'Maintenance',
  History:                  'Maintenance',
  RepairShops:              'Maintenance',
  VehicleHealth:            'Maintenance',
  Notifications:            'Notifications',
  NotificationPreferences:  'Notifications',
  Profile:                  'Profile',
  PersonalInformation:      'Profile',
  ManagePlan:               'Profile',
  Settings:                 'Profile',
  Activity:                 'Profile',
};

const GlobalBottomTabBar = ({ navigationRef }) => {
  const { theme } = useTheme();
  const isDark = theme?.name === 'dark';
  const { user } = useAuth();
  const { activeScreen, isOpen: sidebarOpen } = useSidebar();
  const insets = useSafeAreaInsets();
  const [unread, setUnread] = useState(0);
  const [inAppToast, setInAppToast] = useState(null);
  const mountedRef = useRef(false);
  const currentUserIdRef = useRef(user?.id);
  const inFlightRef = useRef(null);
  const loadUnreadRef = useRef(null);
  const handlePushOpenRef = useRef(null);
  currentUserIdRef.current = user?.id;

  const activeTab = ROUTE_TO_TAB[activeScreen] || null;
  const isVisible = TAB_VISIBLE_ROUTES.has(activeScreen);

  // ── Notifications badge ──
  const loadUnread = useCallback(async () => {
    const userId = user?.id;
    if (!userId) {
      if (mountedRef.current) {
        setUnread(0);
        setInAppToast(null);
      }
      return;
    }

    if (inFlightRef.current) {
      if (inFlightRef.current.userId === userId) {
        await inFlightRef.current.promise;
        return;
      }

      await inFlightRef.current.promise;
      if (mountedRef.current) loadUnreadRef.current?.();
      return;
    }

    const request = notificationService.getUnreadCount();
    const entry = { userId, promise: request };
    inFlightRef.current = entry;

    try {
      const count = await request;
      if (mountedRef.current && currentUserIdRef.current === userId && count !== null) {
        setUnread(count);
        if (count > 0 && !notificationService.getLatestUnreadNotification?.()) {
          notificationService.fetchNotifications().catch(() => {});
        }
      }
    } finally {
      if (inFlightRef.current === entry) {
        inFlightRef.current = null;
      }
      if (mountedRef.current && currentUserIdRef.current !== userId) {
        loadUnreadRef.current?.();
      }
    }
  }, [user?.id]);
  loadUnreadRef.current = loadUnread;

  useEffect(() => {
    mountedRef.current = true;
    requestNotificationPermission({ showSettingsDialog: false }).catch(() => {});
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    loadUnread();
    const timer = setInterval(loadUnread, 15000);

    const handlePushOpen = async payload => {
      setInAppToast(null);
      const fallback = notificationService.getLatestUnreadNotification?.() || null;
      const resolved =
        payload && (payload.id || payload.title || payload.message)
          ? payload
          : fallback;
      if (!resolved) return;

      const notifId = resolved.id
        ? String(resolved.id)
        : fallback?.id
        ? String(fallback.id)
        : null;
      if (notifId) {
        notificationService.markAsRead(notifId).catch(() => {});
      }

      const tryNavigate = (attempt = 0) => {
        if (navigationRef?.isReady?.()) {
          navigationRef.navigate('Notifications', {
            openNotificationId: notifId,
            openNotification: {
              ...fallback,
              ...resolved,
              id: notifId || resolved.id,
              isRead: true,
            },
            _pushClickTs: Date.now(),
          });
        } else if (attempt < 10) {
          setTimeout(() => tryNavigate(attempt + 1), 150);
        }
      };
      tryNavigate();
    };
    handlePushOpenRef.current = handlePushOpen;

    const checkPendingPush = async () => {
      const pending = await consumePendingPushNotification();
      if (pending) {
        handlePushOpen(pending);
      }
    };
    checkPendingPush();

    const appStateSubscription = AppState.addEventListener('change', state => {
      if (state === 'active') {
        loadUnread();
        checkPendingPush();
      }
    });
    const readStateSubscription = DeviceEventEmitter.addListener(
      NOTIFICATION_READ_STATE_CHANGED,
      loadUnread,
    );
    const pushClickSubscription = DeviceEventEmitter.addListener(
      'vehicarePushNotificationClicked',
      handlePushOpen,
    );
    const inAppNotifSubscription = DeviceEventEmitter.addListener(
      NEW_IN_APP_NOTIFICATION_EVENT,
      notification => {
        if (
          mountedRef.current &&
          notification &&
          (notification.title || notification.message)
        ) {
          setInAppToast({
            ...notification,
            visible: true,
            type: 'notification',
            duration: 5000,
          });
        }
      },
    );

    return () => {
      clearInterval(timer);
      appStateSubscription.remove();
      readStateSubscription.remove();
      pushClickSubscription.remove();
      inAppNotifSubscription.remove();
    };
  }, [loadUnread, navigationRef]);

  useRealtimeUpdates(user?.id, {
    'Illuminate\\Notifications\\Events\\BroadcastNotificationCreated': broadcastData => {
      if (
        broadcastData &&
        (broadcastData.title || broadcastData.message) &&
        mountedRef.current
      ) {
        setInAppToast({
          id: broadcastData.id || broadcastData.announcement_id || null,
          title: broadcastData.title || 'New Notification',
          message: broadcastData.message || '',
          type: 'notification',
          notificationType: broadcastData.type || 'announcement',
          visible: true,
          duration: 5000,
        });
      }
      loadUnread();
    },
    'payment.updated': loadUnread,
  });

  // ── Tab press ──
  const handleTabPress = tabKey => {
    if (!navigationRef?.isReady?.()) return;

    if (tabKey === 'Home')          return navigationRef.navigate('Dashboard');
    if (tabKey === 'Diagnose')      return navigationRef.navigate('Diagnostics');
    if (tabKey === 'Maintenance')   return navigationRef.navigate('Maintenance');
    if (tabKey === 'Notifications') return navigationRef.navigate('Notifications');
    if (tabKey === 'Profile')       return navigationRef.navigate('Profile');
  };

  const { width: viewportWidth } = useWindowDimensions();
  const isCompactWidth = viewportWidth < 360;
  const activeIconColor = theme.accent || BRAND;
  const dockBg = isDark ? 'rgba(23, 23, 29, 0.96)' : 'rgba(255, 255, 255, 0.97)';
  const activeTabBg = isDark ? 'rgba(255, 255, 255, 0.11)' : 'rgba(16, 16, 20, 0.075)';
  const inactiveIconColor = isDark ? '#8E8E98' : '#6B6B76';
  const bottomOffset = Math.max(14, (insets?.bottom || 0) + 8);
  const horizontalInset = isCompactWidth ? 10 : 16;

  return (
    <>
      <CustomToast
        visible={Boolean(inAppToast?.visible)}
        type="notification"
        title={inAppToast?.title || 'Notification'}
        message={inAppToast?.message || ''}
        duration={5000}
        onHide={() => setInAppToast(null)}
        onPress={() => {
          if (inAppToast) {
            handlePushOpenRef.current?.(inAppToast);
          }
        }}
      />
      {!isVisible || sidebarOpen ? null : (
        <View
          style={[
            styles.wrapper,
            {
              bottom: bottomOffset,
              left: horizontalInset,
              right: horizontalInset,
            },
          ]}
          pointerEvents="box-none"
        >
          <View
            style={[
              styles.dock,
              {
                backgroundColor: dockBg,
                paddingHorizontal: isCompactWidth ? 6 : 8,
                shadowColor: isDark ? '#000000' : '#101014',
                shadowOpacity: isDark ? 0.52 : 0.14,
              },
            ]}
          >
            {TABS.map(tab => {
              const isActive = activeTab === tab.key;

              // Center primary action — Ask Revy is ALWAYS highlighted
              if (tab.isPrimary) {
                return (
                  <TouchableOpacity
                    key={tab.key}
                    style={[
                      styles.primaryRevyBtn,
                      {
                        backgroundColor: activeIconColor,
                        shadowColor: activeIconColor,
                        paddingHorizontal: isCompactWidth ? 13 : 17,
                        marginHorizontal: isCompactWidth ? 3 : 5,
                      },
                    ]}
                    activeOpacity={0.86}
                    onPress={() => handleTabPress(tab.key)}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: isActive }}
                    accessibilityLabel="Ask Revy"
                  >
                    <Icon name={tab.icon} size={isCompactWidth ? 18 : 20} color={STUDIO_INK_DARK} />
                    <Text
                      style={[
                        styles.primaryRevyLabel,
                        isCompactWidth && { fontSize: 12 },
                      ]}
                      numberOfLines={1}
                    >
                      {tab.label}
                    </Text>
                  </TouchableOpacity>
                );
              }

              return (
                <TouchableOpacity
                  key={tab.key}
                  style={styles.tabSlot}
                  activeOpacity={0.76}
                  onPress={() => handleTabPress(tab.key)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: isActive }}
                  accessibilityLabel={tab.label}
                >
                  <View
                    style={[
                      styles.tabBtn,
                      isActive && { backgroundColor: activeTabBg },
                    ]}
                  >
                    <View style={styles.iconStack}>
                      <Icon
                        name={tab.icon}
                        size={isCompactWidth ? 20 : 22}
                        color={isActive ? activeIconColor : inactiveIconColor}
                      />
                      <View
                        style={[
                          styles.activeIndicatorBar,
                          {
                            backgroundColor: isActive ? activeIconColor : 'transparent',
                            opacity: isActive ? 1 : 0,
                          },
                        ]}
                      />
                    </View>
                    {tab.key === 'Notifications' && unread > 0 ? (
                      <View style={[styles.unreadDot, { backgroundColor: activeIconColor }]} />
                    ) : null}
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      )}
    </>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 25,
    alignItems: 'center',
  },
  dock: {
    width: '100%',
    maxWidth: 420,
    height: 62,
    borderRadius: 999,
    paddingHorizontal: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 10 },
    elevation: 14,
  },
  primaryRevyBtn: {
    height: 46,
    paddingHorizontal: 17,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    gap: 6,
    shadowOpacity: 0.42,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  primaryRevyLabel: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 13,
    color: STUDIO_INK_DARK,
    letterSpacing: -0.2,
  },
  tabSlot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    height: '100%',
  },
  tabBtn: {
    width: 48,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  iconStack: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingTop: 2,
  },
  activeIndicatorBar: {
    width: 14,
    height: 3,
    borderRadius: 999,
  },
  unreadDot: {
    position: 'absolute',
    top: 8,
    right: 10,
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
});

export default React.memo(GlobalBottomTabBar);
