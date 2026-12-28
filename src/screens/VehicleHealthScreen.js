import { useFocusEffect } from '@react-navigation/native';
import React, { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  DeviceEventEmitter,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';

import RevMascot from '../components/RevMascot';
import SkeletonLoader, { useScreenSkeleton } from '../components/SkeletonLoader';
import SplitScreenHeader from '../components/SplitScreenHeader';
import VehicleHealthSpeedometer from '../components/VehicleHealthSpeedometer';
import { useVehicle } from '../context/VehicleContext';
import useVehicleHealth from '../hooks/useVehicleHealth';
import vehicleApi from '../api/vehicleApi';
import {
  BRAND,
  STUDIO_CYAN,
  STUDIO_INK_DARK,
  STUDIO_LIME,
  STUDIO_PAPER,
} from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import {
  getVehicleDisplayDetails,
  getVehicleDisplayName,
} from '../utils/vehicleDisplay';

const getVehicleIconName = vehicleTypeValue => {
  let typeValue = vehicleTypeValue;

  if (typeValue && typeof typeValue === 'object') {
    const objectCandidates = [
      typeValue.name,
      typeValue.type,
      typeValue.label,
      typeValue.title,
      typeValue.value,
      typeValue.code,
      typeValue.id,
    ];

    typeValue = objectCandidates.find(
      candidate => candidate !== undefined && candidate !== null && candidate !== '',
    );
  }

  const text = `${typeValue || ''}`.toLowerCase().trim();

  if (text.includes('moto') || text.includes('motor') || text.includes('scooter')) {
    return 'motorcycle';
  }
  if (text.includes('bicycle') || text.includes('bike') || text.includes('cycle')) {
    return 'directions-bike';
  }
  if (text.includes('bus')) {
    return 'directions-bus';
  }
  if (text.includes('truck') || text.includes('van') || text.includes('pickup')) {
    return 'local-shipping';
  }
  return 'directions-car';
};

const VehicleHealthScreen = ({ navigation }) => {
  const { theme } = useTheme();
  const isDark = theme?.name === 'dark';
  const { activeVehicle, pendingVehicle } = useVehicle();
  const [refreshing, setRefreshing] = useState(false);

  const surfaceBg = isDark ? '#16161B' : '#F3F4F6';
  const activePillBg = isDark ? STUDIO_PAPER : STUDIO_INK_DARK;
  const activePillText = isDark ? STUDIO_INK_DARK : '#FFFFFF';

  const {
    healthPercentage,
    healthFactors,
    healthData,
    completedRecommendations,
    loading,
    refreshVehicleHealth,
  } = useVehicleHealth();

  const handleIssueWentAway = useCallback(factor => {
    Alert.alert(
      'Did this problem go away?',
      `"${factor.label}" will stop affecting your health score. If it comes back, ask Revy again.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Yes, it went away',
          onPress: async () => {
            try {
              await vehicleApi.resolveDiagnostic(factor.diagnostic_id);
              DeviceEventEmitter.emit('vehicleHealthChanged');
            } catch (error) {
              Alert.alert('Could not update', 'Check your connection and try again.');
            }
          },
        },
      ],
    );
  }, []);

  useFocusEffect(
    useCallback(() => {
      refreshVehicleHealth?.();
    }, [refreshVehicleHealth]),
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refreshVehicleHealth?.();
    } finally {
      setRefreshing(false);
    }
  }, [refreshVehicleHealth]);

  const vehicleProfile = activeVehicle || pendingVehicle;
  const vehicleName = getVehicleDisplayName(vehicleProfile, 'Your Vehicle');
  const vehicleDetails = getVehicleDisplayDetails(vehicleProfile, 'Vehicle information');
  const vehicleIconName = getVehicleIconName(
    vehicleProfile?.vehicle_type ||
      vehicleProfile?.vehicleType ||
      vehicleProfile?.type ||
      vehicleProfile,
  );

  const factors = healthData?.factors || {};

  const LAZY_STEP = 10;
  const [visibleCompletedCount, setVisibleCompletedCount] = useState(LAZY_STEP);

  const reversedCompleted = useMemo(
    () =>
      Array.isArray(completedRecommendations)
        ? completedRecommendations.slice().reverse()
        : [],
    [completedRecommendations],
  );

  const paginatedCompleted = useMemo(
    () => reversedCompleted.slice(0, visibleCompletedCount),
    [reversedCompleted, visibleCompletedCount],
  );
  const hasMoreCompleted = reversedCompleted.length > visibleCompletedCount;

  const showSkeleton = useScreenSkeleton(loading && !refreshing, 'VehicleHealth');

  if (showSkeleton) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
        <SkeletonLoader variant="vehicleHealth" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.container, { backgroundColor: theme.background }]}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={BRAND}
          />
        }
      >
        <SplitScreenHeader
          onBack={() => navigation.goBack()}
          topLabel="Vehicle"
          bottomLabel="health"
          rightContent={
            <RevMascot pose={healthPercentage === null ? 'scan' : healthPercentage < 45 ? 'alert' : 'clear'} size={36} />
          }
        />

        {/* OPEN STUDIO DIAL */}
        <VehicleHealthSpeedometer
          variant="open"
          showHeader={false}
          showDetailsLink={false}
          isInteractive={false}
          containerStyle={styles.dialContainer}
        />

        {/* ACTIVE VEHICLE STRIP — open hairline */}
        <View
          style={[
            styles.vehicleStrip,
            { borderTopColor: theme.border, borderBottomColor: theme.border },
          ]}
        >
          <View style={[styles.vehicleIconSlot, { backgroundColor: surfaceBg }]}>
            <Icon name={vehicleIconName} size={22} color={BRAND} />
          </View>

          <View style={styles.vehicleInfo}>
            <View style={styles.activeInlineRow}>
              <View style={[styles.activeDot, { backgroundColor: STUDIO_LIME }]} />
              <Text style={[styles.activeEyebrow, { color: theme.textSecondary }]}>
                ACTIVE VEHICLE
              </Text>
            </View>
            <Text
              style={[styles.vehicleName, { color: theme.text }]}
              numberOfLines={1}
            >
              {vehicleName}
            </Text>
            <Text
              style={[styles.vehicleDetails, { color: theme.textSecondary }]}
              numberOfLines={1}
            >
              {vehicleDetails}
            </Text>
          </View>

          <TouchableOpacity
            style={[styles.switchPill, { backgroundColor: surfaceBg }]}
            onPress={() => navigation.navigate('Vehicles')}
            activeOpacity={0.8}
          >
            <Icon name="swap-horiz" size={16} color={BRAND} />
            <Text style={[styles.switchPillText, { color: theme.text }]}>Switch</Text>
          </TouchableOpacity>
        </View>

        {/* HEALTH FACTORS */}
        <View style={styles.section}>
          <Text style={[styles.sectionEyebrow, { color: BRAND }]}>BREAKDOWN</Text>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>
            Health Factors
          </Text>

          <View style={[styles.factorList, { borderTopColor: theme.border }]}>
            <HealthFactor
              icon="build"
              title="Maintenance Logs"
              value={factors.maintenance !== undefined ? factors.maintenance : null}
              unit="services"
              accentColor={STUDIO_LIME}
              theme={theme}
              surfaceBg={surfaceBg}
              onPress={() => navigation.navigate('Maintenance')}
            />
            <HealthFactor
              icon="medical-services"
              title="Diagnostic History"
              value={factors.diagnostics !== undefined ? factors.diagnostics : null}
              unit="scans"
              accentColor={BRAND}
              theme={theme}
              surfaceBg={surfaceBg}
              onPress={() => navigation.navigate('History', { filter: 'diagnosis' })}
            />
            <HealthFactor
              icon="auto-awesome"
              title="Smart Recommendations"
              value={
                factors.recommendations !== undefined ? factors.recommendations : null
              }
              unit="actions"
              accentColor={STUDIO_CYAN}
              theme={theme}
              surfaceBg={surfaceBg}
              onPress={() => navigation.navigate('SmartRecommendations')}
            />
          </View>
        </View>

        {/* WHY THIS SCORE: the exact reasons from the server formula */}
        {Array.isArray(healthFactors) && healthFactors.length > 0 ? (
          <View style={styles.section}>
            <Text style={[styles.sectionEyebrow, { color: BRAND }]}>WHY THIS SCORE</Text>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>What is lowering it</Text>
            <View style={[styles.factorList, { borderTopColor: theme.border }]}>
              {healthFactors.map((factor, index) => (
                <View
                  key={`${factor.label}-${index}`}
                  style={[styles.factorRow, { borderBottomColor: theme.border }]}
                >
                  <View style={styles.factorContent}>
                    <Text style={[styles.factorTitle, { color: theme.text }]} numberOfLines={2}>
                      {factor.label}
                    </Text>
                    <Text style={[styles.factorMeta, { color: theme.textSecondary }]}>
                      {factor.detail}
                    </Text>
                    {factor.diagnostic_id ? (
                      <TouchableOpacity
                        accessibilityRole="button"
                        accessibilityLabel={`Mark ${factor.label} as gone`}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        onPress={() => handleIssueWentAway(factor)}
                      >
                        <Text style={[styles.factorAction, { color: BRAND }]}>It went away</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                  <Text style={[styles.factorPoints, { color: theme.text }]}>{factor.points}</Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}

        {/* IMPROVE HEALTH CTA */}
        <TouchableOpacity
          style={styles.ctaPill}
          activeOpacity={0.88}
          onPress={() => navigation.navigate('SmartRecommendations')}
        >
          <Icon name="auto-awesome" size={18} color={STUDIO_INK_DARK} />
          <Text style={styles.ctaPillText}>View Smart Recommendations</Text>
          <Icon name="arrow-forward" size={17} color={STUDIO_INK_DARK} />
        </TouchableOpacity>

        {/* COMPLETED ACTIONS */}
        <View style={styles.section}>
          <View style={styles.completedHeader}>
            <View>
              <Text style={[styles.sectionEyebrow, { color: theme.textSecondary }]}>
                MILESTONES
              </Text>
              <Text style={[styles.sectionTitle, { color: theme.text, marginBottom: 0 }]}>
                Completed Actions
              </Text>
            </View>
            <Text style={[styles.countText, { color: BRAND }]}>
              {completedRecommendations.length}
            </Text>
          </View>

          {loading && completedRecommendations.length === 0 ? (
            <SkeletonLoader variant="vehicleHealthRecords" />
          ) : completedRecommendations.length === 0 ? (
            <View style={[styles.emptyBlock, { borderTopColor: theme.border }]}>
              <Text style={[styles.emptyTitle, { color: theme.text }]}>
                No completed actions yet
              </Text>
              <Text style={[styles.emptyDescription, { color: theme.textSecondary }]}>
                Finish recommended maintenance tasks to boost your vehicle health score.
              </Text>
            </View>
          ) : (
            <>
              <View style={[styles.completedList, { borderTopColor: theme.border }]}>
                {paginatedCompleted.map(item => (
                  <View
                    key={item.id}
                    style={[styles.completedRow, { borderBottomColor: theme.border }]}
                  >
                    <Icon
                      name="check-circle"
                      size={18}
                      color={isDark ? STUDIO_LIME : '#16A34A'}
                      style={styles.completedCheck}
                    />
                    <View style={styles.completedContent}>
                      <Text
                        style={[styles.completedTitle, { color: theme.text }]}
                        numberOfLines={2}
                      >
                        {item.title}
                      </Text>
                      <Text
                        style={[
                          styles.completedImpact,
                          { color: isDark ? STUDIO_LIME : '#16A34A' },
                        ]}
                      >
                        +{item.scoreImpact || 0} health impact
                      </Text>
                    </View>
                  </View>
                ))}
              </View>

              {reversedCompleted.length > LAZY_STEP ? (
                <View style={styles.paginationContainer}>
                  <Text style={[styles.paginationSummary, { color: theme.textSecondary }]}>
                    Showing {Math.min(visibleCompletedCount, reversedCompleted.length)} of{' '}
                    {reversedCompleted.length}
                  </Text>
                  {hasMoreCompleted ? (
                    <TouchableOpacity
                      style={[
                        styles.pageNavButton,
                        { backgroundColor: surfaceBg, alignSelf: 'center', paddingHorizontal: 18 },
                      ]}
                      activeOpacity={0.8}
                      onPress={() =>
                        setVisibleCompletedCount(c =>
                          Math.min(reversedCompleted.length, c + LAZY_STEP),
                        )
                      }
                    >
                      <Text style={[styles.pageNavButtonText, { color: theme.text }]}>
                        Load more ({reversedCompleted.length - visibleCompletedCount} left)
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              ) : null}
            </>
          )}
        </View>

        {healthData?.lastUpdated ? (
          <View style={styles.lastUpdatedBox}>
            <Icon name="history" size={13} color={theme.textSecondary} />
            <Text style={[styles.lastUpdated, { color: theme.textSecondary }]}>
              Updated{' '}
              {new Date(healthData.lastUpdated).toLocaleString([], {
                month: 'short',
                day: 'numeric',
                hour: 'numeric',
                minute: '2-digit',
              })}
            </Text>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
};

const HealthFactor = ({
  icon,
  title,
  value,
  unit = 'completed',
  accentColor,
  theme,
  surfaceBg,
  onPress,
}) => (
  <TouchableOpacity
    style={[styles.factorRow, { borderBottomColor: theme.border }]}
    activeOpacity={0.75}
    onPress={onPress}
    disabled={!onPress}
  >
    <View style={[styles.factorIcon, { backgroundColor: surfaceBg }]}>
      <Icon name={icon} size={18} color={accentColor} />
    </View>

    <View style={styles.factorContent}>
      <Text style={[styles.factorTitle, { color: theme.text }]}>{title}</Text>
      <Text style={[styles.factorMeta, { color: theme.textSecondary }]}>
        {value !== null && value !== undefined ? `${value} ${unit}` : 'Tap to inspect'}
      </Text>
    </View>

    <Icon name="chevron-right" size={18} color={theme.textSecondary} />
  </TouchableOpacity>
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 48,
  },
  dialContainer: {
    marginBottom: 18,
  },
  vehicleStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    marginBottom: 28,
    gap: 12,
  },
  vehicleIconSlot: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  vehicleInfo: {
    flex: 1,
  },
  activeInlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  activeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  activeEyebrow: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 9,
    letterSpacing: 1.4,
  },
  vehicleName: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 16,
  },
  vehicleDetails: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12,
    marginTop: 1,
  },
  switchPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    gap: 4,
  },
  switchPillText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 12,
  },
  section: {
    marginBottom: 26,
  },
  sectionEyebrow: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 10,
    letterSpacing: 1.5,
    marginBottom: 4,
  },
  sectionTitle: {
    fontFamily: 'Inter_24pt-SemiBold',
    fontSize: 19,
    letterSpacing: -0.3,
    marginBottom: 14,
  },
  factorList: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  factorPoints: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 15,
  },
  factorAction: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 12.5,
    marginTop: 6,
  },
  factorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  factorIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  factorContent: {
    flex: 1,
  },
  factorTitle: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 15,
  },
  factorMeta: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12,
    marginTop: 2,
  },
  ctaPill: {
    height: 54,
    borderRadius: 999,
    backgroundColor: BRAND,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 30,
  },
  ctaPillText: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 15,
    color: STUDIO_INK_DARK,
  },
  completedHeader: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  countText: {
    fontFamily: 'Inter_24pt-Bold',
    fontSize: 22,
  },
  emptyBlock: {
    paddingVertical: 22,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  emptyTitle: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 15,
    marginBottom: 4,
  },
  emptyDescription: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 13,
    lineHeight: 19,
  },
  completedList: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  completedRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  completedCheck: {
    marginRight: 12,
    marginTop: 1,
  },
  completedContent: {
    flex: 1,
  },
  completedTitle: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 2,
  },
  completedImpact: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 12,
  },
  paginationContainer: {
    marginTop: 16,
  },
  paginationSummary: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12,
    marginBottom: 10,
  },
  paginationControls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pageNavButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    gap: 2,
  },
  pageNavButtonText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 12,
  },
  pagePillsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pagePill: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pagePillText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 12,
  },
  lastUpdatedBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 4,
  },
  lastUpdated: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12,
  },
});

export default VehicleHealthScreen;
