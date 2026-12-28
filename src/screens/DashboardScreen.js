import { useEffect, useRef, useState } from 'react';
import {
  Image,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';

import AIUsageDetailsModal from '../components/AIUsageDetailsModal';
import DashboardGreeting from '../components/DashboardGreeting';
import DashboardVehicleProfileModal from '../components/DashboardVehicleProfileModal';
import NeedHelpSignInModal from '../components/NeedHelpSignInModal';
import RevMascot from '../components/RevMascot';
import SkeletonLoader, { useScreenSkeleton } from '../components/SkeletonLoader';
import VehicleHealthSpeedometer from '../components/VehicleHealthSpeedometer';

import { useAIUsage } from '../context/AIUsageContext';
import { useAuth } from '../context/AuthContext';
import { useSidebar } from '../context/SidebarContext';
import { useVehicle } from '../context/VehicleContext';
import useMaintenanceRecommendations from '../hooks/useMaintenanceRecommendations';
import useNeedHelpSignInModal from '../hooks/useNeedHelpSignInModal';
import useRecentActivities from '../hooks/useRecentActivities';
import useVehicleHealth from '../hooks/useVehicleHealth';

import {
  BRAND,
  STUDIO_CYAN,
  STUDIO_INK_DARK,
  STUDIO_LIME,
  STUDIO_PAPER,
} from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import {
  getDisplayValue,
  getVehicleDisplayDetails,
  getVehicleDisplayName,
} from '../utils/vehicleDisplay';

const getVehicleIconName = (vehicleType, vehicleProfile = null) => {
  let text = `${getDisplayValue(vehicleType, '')}`.toLowerCase().trim();

  if (!text || text === 'unknown' || text === 'other') {
    const v = vehicleProfile || (typeof vehicleType === 'object' ? vehicleType : null);
    if (v) {
      const brand = `${v.custom_brand || v.vehicle_brand || v.vehicleBrand || v.brand || ''}`.toLowerCase();
      const model = `${v.custom_model || v.vehicle_model || v.vehicleModel || v.model || ''}`.toLowerCase();
      const name = `${v.name || ''}`.toLowerCase();
      const combined = `${brand} ${model} ${name}`.trim();

      if (
        /moto|scooter|mio|aerox|nmax|click|beat|wave|raider|sniper|vespa|ducati|kawasaki|harley|ktm|ninja|cbr|r15|r3|pcx|adv|barako|smash|tmax/.test(
          combined,
        )
      ) {
        return 'motorcycle';
      }
      if (/bicycle|bike|cycle|bmx|shimano|trek|giant/.test(combined)) {
        return 'directions-bike';
      }
      if (combined.includes('bus')) return 'directions-bus';
      if (/truck|van|pickup|hilux|ranger|navara|d-max|strada|hiace|urvan|l300/.test(combined)) {
        return 'local-shipping';
      }
    }
  }

  if (/moto|motor|scooter|two-wheeler|moped/.test(text)) return 'motorcycle';
  if (/bicycle|bike|cycle/.test(text)) return 'directions-bike';
  if (text.includes('bus')) return 'directions-bus';
  if (/truck|van|pickup/.test(text)) return 'local-shipping';
  return 'directions-car';
};

const QUICK_ACCESS_ITEMS = [
  { key: 'maintenance', title: 'Maintenance', description: 'Routine care' },
  { key: 'smartTips', title: 'Smart tips', description: 'Tailored advice' },
  { key: 'repairShops', title: 'Repair shops', description: 'Nearby mechanics' },
  { key: 'managePlan', title: 'Manage plan', description: 'Plan & subscription' },
];

const DashboardScreen = ({ navigation, route }) => {
  const { theme } = useTheme();
  const isDark = theme.name === 'dark';
  const { openSidebar } = useSidebar();
  const { user, isAuthenticated, loginGoogle, refreshUser } = useAuth();
  const {
    activeVehicle,
    pendingVehicle,
    vehicles,
    loading: vehicleLoading,
    refreshActiveVehicle,
  } = useVehicle();
  const { healthPercentage } = useVehicleHealth();
  const {
    usage,
    isDetailsModalVisible,
    openDetailsModal,
    closeDetailsModal,
    refreshUsage,
  } = useAIUsage();
  const {
    dueSoonCount,
    overdueCount,
    recordsSynced,
    completedCount,
    allRecommendations,
    isRecommendationCompleted,
  } = useMaintenanceRecommendations();
  const showSkeleton = useScreenSkeleton(Boolean(vehicleLoading), 'Dashboard');

  const [requestedFeature, setRequestedFeature] = useState('');
  const [requestedRoute, setRequestedRoute] = useState(null);
  const [vehicleModalOpen, setVehicleModalOpen] = useState(false);

  const helpSignInModal = useNeedHelpSignInModal();
  const { refreshActivities } = useRecentActivities(3);

  const focusRef = useRef({
    refreshActivities,
    refreshUsage,
    refreshUser,
    refreshActiveVehicle,
    isAuthenticated,
    activeVehicle,
  });

  useEffect(() => {
    focusRef.current = {
      refreshActivities,
      refreshUsage,
      refreshUser,
      refreshActiveVehicle,
      isAuthenticated,
      activeVehicle,
    };
  });

  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      const {
        refreshActivities: doActivities,
        refreshUsage: doUsage,
        refreshUser: doUser,
        refreshActiveVehicle: doVehicle,
        isAuthenticated: isAuth,
        activeVehicle: curVehicle,
      } = focusRef.current;

      if (typeof doActivities === 'function') doActivities();
      if (typeof doUsage === 'function') doUsage();
      if (isAuth && typeof doUser === 'function') doUser().catch(() => {});
      if (isAuth && !curVehicle && typeof doVehicle === 'function') {
        doVehicle().catch?.(() => {});
      }
    });
    return unsubscribe;
  }, [navigation]);

  const vehicleProfile = activeVehicle || pendingVehicle;
  const vehicleName = getVehicleDisplayName(vehicleProfile, 'Your Vehicle');
  const vehicleBrand = getDisplayValue(
    vehicleProfile?.custom_brand ||
      vehicleProfile?.vehicle_brand ||
      vehicleProfile?.vehicleBrand ||
      vehicleProfile?.brand,
    '',
  );
  const vehicleModel = getDisplayValue(
    vehicleProfile?.custom_model ||
      vehicleProfile?.vehicle_model ||
      vehicleProfile?.vehicleModel ||
      vehicleProfile?.model,
    '',
  );
  const vehicleBrandAndModel =
    [vehicleBrand, vehicleModel].filter(Boolean).join(' ').trim() ||
    vehicleName ||
    'Your Vehicle';
  const vehicleDetails = getVehicleDisplayDetails(vehicleProfile, '');
  const rawVehicleType =
    vehicleProfile?.vehicle_type ??
    vehicleProfile?.vehicleType ??
    vehicleProfile?.vehicle_type_name ??
    vehicleProfile?.type ??
    vehicleProfile?.category;
  const vehicleType = getDisplayValue(rawVehicleType, 'Vehicle');
  const vehicleIconName = getVehicleIconName(rawVehicleType, vehicleProfile);
  const vehiclePhotoUri =
    vehicleProfile?.photo_url ||
    vehicleProfile?.image_url ||
    vehicleProfile?.photo ||
    vehicleProfile?.image ||
    vehicleProfile?.custom_photo ||
    vehicleProfile?.avatar ||
    vehicleProfile?.thumbnail ||
    null;

  const isCriticalHealth =
    typeof healthPercentage === 'number' && Number.isFinite(healthPercentage)
      ? healthPercentage < 45
      : false;

  const totalDue = Math.max(0, (Number(dueSoonCount) || 0) + (Number(overdueCount) || 0));
  const totalTips = Array.isArray(allRecommendations) ? allRecommendations.length : 0;
  const doneTips = Array.isArray(allRecommendations)
    ? allRecommendations.filter(item =>
        typeof isRecommendationCompleted === 'function'
          ? isRecommendationCompleted(item)
          : false,
      ).length
    : 0;
  const defaultConsultationLimit = !isAuthenticated
    ? 5
    : user?.subscription_plan === 'premium'
    ? 100
    : 20;
  const remainingConsultations =
    typeof usage?.remaining === 'number' ? usage.remaining : defaultConsultationLimit;
  const upNextTasks = Array.isArray(allRecommendations)
    ? allRecommendations
        .filter(item =>
          typeof isRecommendationCompleted === 'function'
            ? !isRecommendationCompleted(item)
            : true,
        )
        .slice(0, 3)
    : [];

  // ── Auth Prompt ──
  const openAuthPrompt = (feature, route) => {
    setRequestedFeature(feature);
    setRequestedRoute(route);
    helpSignInModal.openNeedHelpSignInModal();
  };

  // The tab bar and sidebar send guests here with `authPrompt` for account-only screens.
  const authPromptParam = route?.params?.authPrompt;
  useEffect(() => {
    if (!authPromptParam || isAuthenticated) return;
    openAuthPrompt(authPromptParam.feature, authPromptParam.route || null);
    navigation.setParams?.({ authPrompt: undefined });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authPromptParam, isAuthenticated]);

  const closeAuthPrompt = () => {
    helpSignInModal.closeNeedHelpSignInModal();
    setRequestedFeature('');
    setRequestedRoute(null);
  };

  const handleNeedHelpGoogleSignIn = async () => {
    const route = requestedRoute;
    closeAuthPrompt();
    try {
      await loginGoogle();
      if (route?.name) {
        navigation.navigate(route.name, route.params);
      }
    } catch (error) {
      if (!error?.message?.toLowerCase().includes('cancelled')) {
        console.error('Google sign-in failed:', error);
      }
    }
  };

  const handleNeedHelpSignInPress = () => {
    const route = requestedRoute;
    closeAuthPrompt();
    navigation.navigate('Login', { redirectTo: route });
  };

  const handleNeedHelpSignUpPress = () => {
    const route = requestedRoute;
    closeAuthPrompt();
    navigation.navigate('Register', { redirectTo: route });
  };

  const handleProtectedFeature = (feature, routeName = null, routeParams = null) => {
    if (isAuthenticated) {
      if (routeName) navigation.navigate(routeName, routeParams);
      return;
    }
    openAuthPrompt(
      feature,
      routeName ? { name: routeName, params: routeParams } : null,
    );
  };

  const accent = theme.accent || BRAND;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]} edges={['top']}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={theme.background}
      />

      <View style={styles.page}>
        {showSkeleton ? (
          <SkeletonLoader variant="dashboard" />
        ) : (
          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="always"
            contentContainerStyle={styles.scrollContent}
          >
            <View style={styles.content}>
              {/* 1. Borderless Personal Greeting Header with Revy Mascot */}
              <View style={styles.header}>
                <DashboardGreeting
                  pose={isCriticalHealth ? 'alert' : 'wave'}
                  onAvatarPress={() => navigation.navigate('Profile')}
                />

                <View style={styles.headerActions}>
                  <TouchableOpacity
                    style={styles.ghostHeaderBtn}
                    activeOpacity={0.75}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    onPress={() => openSidebar()}
                    accessibilityLabel="Open Sidebar Menu"
                  >
                    <Icon name="menu" size={22} color={theme.text} />
                  </TouchableOpacity>
                </View>
              </View>

              {/* 2. Open Active Vehicle Hairline Row (No Card Box) */}
              <TouchableOpacity
                style={[
                  styles.activeVehicleRow,
                  {
                    borderTopColor: theme.border,
                    borderBottomColor: theme.border,
                  },
                ]}
                activeOpacity={0.78}
                onPress={() => setVehicleModalOpen(true)}
              >
                <View style={styles.activeVehicleLeft}>
                  <View
                    style={[
                      styles.vehicleThumb,
                      { backgroundColor: theme.surface },
                    ]}
                  >
                    {vehiclePhotoUri ? (
                      <Image
                        source={{ uri: vehiclePhotoUri }}
                        style={styles.vehicleThumbImg}
                        resizeMode="cover"
                      />
                    ) : (
                      <Icon
                        name={vehicleIconName}
                        size={26}
                        color={accent}
                      />
                    )}
                  </View>

                  <View style={styles.vehicleTextCol}>
                    <Text style={[styles.eyebrowText, { color: theme.muted }]}>
                      ACTIVE VEHICLE
                    </Text>
                    <Text
                      style={[styles.vehicleTitle, { color: theme.text }]}
                      numberOfLines={1}
                    >
                      {vehicleBrandAndModel}
                    </Text>
                    {vehicleDetails ? (
                      <Text
                        style={[styles.vehicleMeta, { color: theme.textSecondary }]}
                        numberOfLines={1}
                      >
                        {vehicleDetails.replace('•', '·')}
                      </Text>
                    ) : null}
                  </View>
                </View>

                <View style={styles.garageSwitchWrap}>
                  <Text style={[styles.garageSwitchText, { color: theme.textSecondary }]}>
                    Garage
                  </Text>
                  <Icon name="unfold-more" size={16} color={theme.textSecondary} />
                </View>
              </TouchableOpacity>

              {/* 3. Open-Canvas Radial Odometer Health Dial */}
              <View style={styles.dialSection}>
                <VehicleHealthSpeedometer
                  variant="open"
                  onPress={() =>
                    handleProtectedFeature('Vehicle Health', 'VehicleHealth')
                  }
                />
              </View>

              {/* 4. High-Contrast Borderless Signal Orange Diagnosis CTA */}
              <TouchableOpacity
                style={[styles.diagCta, { backgroundColor: accent }]}
                activeOpacity={0.86}
                // Guests may try Revy; Revy itself asks them to sign up once their free tries are used.
                onPress={() => navigation.navigate('AskVehiCare')}
              >
                <View style={styles.diagCtaLeft}>
                  <RevMascot
                    pose="scan"
                    size={42}
                  />
                  <View style={styles.diagCtaTextCol}>
                    <Text style={styles.diagCtaTitle}>Start a diagnosis</Text>
                    <Text style={styles.diagCtaSub} numberOfLines={1}>
                      Ask Revy about sounds or symptoms
                    </Text>
                  </View>
                </View>

                <View style={styles.diagCtaArrow}>
                  <Icon name="call-made" size={17} color="#FFFFFF" />
                </View>
              </TouchableOpacity>

              {/* 5. Borderless 2x2 Syncro Quick Access Grid */}
              <View style={styles.sectionBlock}>
                <View style={styles.sectionHeaderRow}>
                  <Text style={[styles.sectionTitle, { color: theme.text }]}>
                    Quick Access
                  </Text>
                  <TouchableOpacity
                    activeOpacity={0.72}
                    onPress={() =>
                      handleProtectedFeature('Keep It Maintained', 'Maintenance')
                    }
                  >
                    <Text style={[styles.sectionLink, { color: theme.textSecondary }]}>
                      See all
                    </Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.quickGrid}>
                  {/* Primary Tile — Maintenance (Paper in Dark, Pure White with Warm Accent in Light) */}
                  <TouchableOpacity
                    style={[
                      styles.quickTile,
                      {
                        backgroundColor: isDark ? STUDIO_PAPER : '#FFFFFF',
                      },
                    ]}
                    activeOpacity={0.84}
                    onPress={() =>
                      handleProtectedFeature('Keep It Maintained', 'Maintenance')
                    }
                  >
                    <View
                      style={[
                        styles.tileIconCircle,
                        {
                          backgroundColor: isDark
                            ? 'rgba(16, 16, 20, 0.08)'
                            : 'rgba(255, 93, 46, 0.12)',
                        },
                      ]}
                    >
                      <Icon
                        name="build"
                        size={17}
                        color={isDark ? STUDIO_INK_DARK : BRAND}
                      />
                    </View>
                    <View>
                      <Text
                        style={[
                          styles.tileLabel,
                          {
                            color: isDark
                              ? 'rgba(16, 16, 20, 0.62)'
                              : theme.textSecondary,
                          },
                        ]}
                      >
                        Maintenance
                      </Text>
                      <Text
                        style={[
                          styles.tileValue,
                          { color: STUDIO_INK_DARK },
                        ]}
                      >
                        {totalDue > 0 ? `${totalDue} Due` : recordsSynced === false ? '--' : 'All clear'}
                      </Text>
                    </View>
                  </TouchableOpacity>

                  {/* Surface Tile — Smart Tips */}
                  <TouchableOpacity
                    style={[styles.quickTile, { backgroundColor: theme.surface }]}
                    activeOpacity={0.84}
                    onPress={() =>
                      handleProtectedFeature(
                        'Smart Recommendations',
                        'SmartRecommendations',
                      )
                    }
                  >
                    <View
                      style={[
                        styles.tileIconCircle,
                        { backgroundColor: 'rgba(200, 245, 80, 0.15)' },
                      ]}
                    >
                      <Icon
                        name="auto-awesome"
                        size={17}
                        color={isDark ? STUDIO_LIME : '#4D7C0F'}
                      />
                    </View>
                    <View>
                      <Text style={[styles.tileLabel, { color: theme.textSecondary }]}>
                        Smart Tips
                      </Text>
                      <Text style={[styles.tileValue, { color: theme.text }]}>
                        {totalTips > 0 ? `${doneTips} / ${totalTips}` : 'Next steps'}
                      </Text>
                    </View>
                  </TouchableOpacity>

                  {/* Surface Tile — Find a Pro */}
                  <TouchableOpacity
                    style={[styles.quickTile, { backgroundColor: theme.surface }]}
                    activeOpacity={0.84}
                    onPress={() => navigation.navigate('RepairShops')}
                  >
                    <View
                      style={[
                        styles.tileIconCircle,
                        { backgroundColor: 'rgba(103, 213, 232, 0.15)' },
                      ]}
                    >
                      <Icon
                        name="place"
                        size={17}
                        color={isDark ? STUDIO_CYAN : '#0284C7'}
                      />
                    </View>
                    <View>
                      <Text style={[styles.tileLabel, { color: theme.textSecondary }]}>
                        Find a Pro
                      </Text>
                      <Text style={[styles.tileValue, { color: theme.text }]}>
                        Nearby
                      </Text>
                    </View>
                  </TouchableOpacity>

                  {/* Lime Tile — Consultations Quota */}
                  <TouchableOpacity
                    style={[styles.quickTile, { backgroundColor: STUDIO_LIME }]}
                    activeOpacity={0.84}
                    onPress={openDetailsModal}
                  >
                    <View
                      style={[
                        styles.tileIconCircle,
                        { backgroundColor: 'rgba(16, 16, 20, 0.10)' },
                      ]}
                    >
                      <Icon name="workspace-premium" size={18} color={STUDIO_INK_DARK} />
                    </View>
                    <View>
                      <Text style={[styles.tileLabel, { color: 'rgba(16, 16, 20, 0.65)' }]}>
                        Consultations
                      </Text>
                      <Text style={[styles.tileValue, { color: STUDIO_INK_DARK }]}>
                        {remainingConsultations} Left
                      </Text>
                    </View>
                  </TouchableOpacity>
                </View>
              </View>

              {/* 6. Up Next — Priority Care Checklist (Replaces Redundant Garage Overview) */}
              <View style={styles.sectionBlock}>
                <View style={styles.sectionHeaderRow}>
                  <Text style={[styles.sectionTitle, { color: theme.text }]}>
                    Up Next
                  </Text>
                  <TouchableOpacity
                    activeOpacity={0.72}
                    onPress={() =>
                      handleProtectedFeature('Keep It Maintained', 'Maintenance')
                    }
                  >
                    <Text style={[styles.sectionLink, { color: theme.textSecondary }]}>
                      All tasks
                    </Text>
                  </TouchableOpacity>
                </View>

                {upNextTasks.length > 0 ? (
                  <View
                    style={[
                      styles.upNextList,
                      {
                        borderTopColor: theme.border,
                        borderBottomColor: theme.border,
                      },
                    ]}
                  >
                    {upNextTasks.map((task, idx) => {
                      const isUrgent =
                        task?.isSafetyCritical ||
                        String(task?.urgency || '').toLowerCase() === 'urgent' ||
                        String(task?.priority || '').toLowerCase() === 'high' ||
                        task?.source === 'diagnostic';
                      const dotColor = isUrgent
                        ? BRAND
                        : isDark
                        ? STUDIO_LIME
                        : '#16A34A';
                      const taskTitle = task?.what_to_do || task?.title || 'Vehicle check';
                      const taskTiming =
                        task?.timing ||
                        task?.when_due ||
                        (isUrgent ? 'Priority inspection' : 'Routine check');

                      return (
                        <TouchableOpacity
                          key={String(task?.id || idx)}
                          activeOpacity={0.76}
                          onPress={() =>
                            handleProtectedFeature(
                              'Maintenance Guide',
                              'MaintenanceGuide',
                              { item: task },
                            )
                          }
                          style={[
                            styles.upNextRow,
                            idx < upNextTasks.length - 1 && {
                              borderBottomWidth: StyleSheet.hairlineWidth,
                              borderBottomColor: theme.border,
                            },
                          ]}
                        >
                          <View style={[styles.upNextDot, { backgroundColor: dotColor }]} />
                          <View style={styles.upNextTextCol}>
                            <Text
                              style={[styles.upNextTitle, { color: theme.text }]}
                              numberOfLines={1}
                            >
                              {taskTitle}
                            </Text>
                            <Text
                              style={[styles.upNextSub, { color: theme.textSecondary }]}
                              numberOfLines={1}
                            >
                              {taskTiming}
                            </Text>
                          </View>
                          <Icon name="chevron-right" size={18} color={theme.muted} />
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                ) : (
                  <TouchableOpacity
                    activeOpacity={0.78}
                    onPress={() =>
                      handleProtectedFeature('Keep It Maintained', 'Maintenance')
                    }
                    style={[
                      styles.upNextClearRow,
                      {
                        borderTopColor: theme.border,
                        borderBottomColor: theme.border,
                      },
                    ]}
                  >
                    <View style={styles.upNextClearLeft}>
                      <Icon
                        name="check-circle-outline"
                        size={20}
                        color={isDark ? STUDIO_LIME : '#16A34A'}
                      />
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.upNextTitle, { color: theme.text }]}>
                          All routine checks up to date
                        </Text>
                        <Text style={[styles.upNextSub, { color: theme.textSecondary }]}>
                          Tap to view maintenance schedule or log a service
                        </Text>
                      </View>
                    </View>
                    <Icon name="chevron-right" size={18} color={theme.muted} />
                  </TouchableOpacity>
                )}
              </View>

              {/* 7. Open Hairline Recent Activity Link */}
              <TouchableOpacity
                style={[
                  styles.activityRow,
                  {
                    borderTopColor: theme.border,
                    borderBottomColor: theme.border,
                  },
                ]}
                activeOpacity={0.76}
                onPress={() => navigation.navigate('Activity')}
              >
                <View style={styles.activityLeft}>
                  <Icon name="history" size={19} color={theme.textSecondary} />
                  <View>
                    <Text style={[styles.activityTitle, { color: theme.text }]}>
                      Recent activity
                    </Text>
                    <Text style={[styles.activitySub, { color: theme.textSecondary }]}>
                      Diagnoses, chats & maintenance logs
                    </Text>
                  </View>
                </View>
                <Icon name="chevron-right" size={20} color={theme.muted} />
              </TouchableOpacity>
            </View>
          </ScrollView>
        )}
      </View>

      <NeedHelpSignInModal
        visible={helpSignInModal.visible}
        onClose={closeAuthPrompt}
        onGoogleSignIn={handleNeedHelpGoogleSignIn}
        onSignInPress={handleNeedHelpSignInPress}
        onSignUpPress={handleNeedHelpSignUpPress}
        vehicleName={vehicleName}
        vehicleMeta={vehicleDetails}
        vehicleType={vehicleType}
      />

      <DashboardVehicleProfileModal
        visible={vehicleModalOpen}
        onClose={() => setVehicleModalOpen(false)}
        vehicleProfile={vehicleProfile}
        onManageVehicles={() => {
          setVehicleModalOpen(false);
          navigation.navigate('Vehicles');
        }}
      />

      <AIUsageDetailsModal
        visible={isDetailsModalVisible}
        onClose={closeDetailsModal}
        usage={usage}
        onUpgrade={() => {
          closeDetailsModal();
          navigation.navigate('ManagePlan');
        }}
        onCreateAccount={() => {
          closeDetailsModal();
          navigation.navigate('Register');
        }}
        onSignIn={() => {
          closeDetailsModal();
          navigation.navigate('Login');
        }}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  page: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 112,
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  ghostHeaderBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeVehicleRow: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 16,
  },
  activeVehicleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    flex: 1,
    minWidth: 0,
  },
  vehicleThumb: {
    width: 52,
    height: 52,
    borderRadius: 16,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  vehicleThumbImg: {
    width: '100%',
    height: '100%',
  },
  vehicleThumbAsset: {
    width: 38,
    height: 38,
  },
  vehicleTextCol: {
    flex: 1,
    minWidth: 0,
  },
  eyebrowText: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 10,
    letterSpacing: 1,
  },
  vehicleTitle: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 15,
    letterSpacing: -0.2,
    marginTop: 2,
  },
  vehicleMeta: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 11.5,
    marginTop: 2,
  },
  garageSwitchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    flexShrink: 0,
  },
  garageSwitchText: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 11.5,
  },
  dialSection: {
    marginBottom: 14,
  },
  diagCta: {
    borderRadius: 24,
    paddingVertical: 13,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 26,
  },
  diagCtaLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    minWidth: 0,
  },
  diagCtaTextCol: {
    flex: 1,
    minWidth: 0,
  },
  diagCtaTitle: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 14.5,
    color: STUDIO_INK_DARK,
    letterSpacing: -0.2,
  },
  diagCtaSub: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 11.5,
    color: 'rgba(16, 16, 20, 0.72)',
    marginTop: 2,
  },
  diagCtaArrow: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: STUDIO_INK_DARK,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  sectionBlock: {
    marginBottom: 24,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionTitle: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 13.5,
    letterSpacing: -0.1,
  },
  sectionLink: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 12,
  },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 12,
  },
  quickTile: {
    width: '48.2%',
    minHeight: 116,
    borderRadius: 24,
    padding: 16,
    justifyContent: 'space-between',
  },
  tileIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileLabel: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 11.5,
  },
  tileValue: {
    fontFamily: 'Inter_24pt-Bold',
    fontSize: 18,
    letterSpacing: -0.4,
    fontVariant: ['tabular-nums'],
    marginTop: 2,
  },
  upNextList: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  upNextRow: {
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  upNextDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    flexShrink: 0,
  },
  upNextTextCol: {
    flex: 1,
    minWidth: 0,
  },
  upNextTitle: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 14,
  },
  upNextSub: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 11.5,
    marginTop: 2,
  },
  upNextClearRow: {
    paddingVertical: 15,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  upNextClearLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    minWidth: 0,
  },
  activityRow: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  activityLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  activityTitle: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 13.5,
  },
  activitySub: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 11.5,
    marginTop: 1,
  },
});

export default DashboardScreen;
