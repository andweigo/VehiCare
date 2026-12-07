import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  DeviceEventEmitter,
  Image,
  Modal,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import vehicleApi from '../api/vehicleApi';
import CustomToast from '../components/CustomToast';
import FuseButton from '../components/FuseButton';
import MaintenanceRecordModal from '../components/MaintenanceRecordModal';
import RevMascot from '../components/RevMascot';
import SkeletonLoader, { useScreenSkeleton } from '../components/SkeletonLoader';
import SplitScreenHeader from '../components/SplitScreenHeader';

import { useSidebar } from '../context/SidebarContext';
import { useVehicle } from '../context/VehicleContext';
import useMaintenanceRecommendations from '../hooks/useMaintenanceRecommendations';
import useToast from '../hooks/useToast';
import { getVehiclePhotoMap } from '../services/storageService';
import { BRAND, STUDIO_INK_DARK, STUDIO_LIME } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import {
  getVehicleIconName,
  getVehicleMaintenanceCategories,
  getVehicleRecommendations,
} from '../utils/maintenanceUtils';
import {
  getVehicleDisplayDetails,
  getVehicleDisplayName,
} from '../utils/vehicleDisplay';

const ORANGE = BRAND;

/**
 * Category-specific icon fill mapping for Light & Dark mode polish
 */
const getCategoryIconStyle = (categoryName = '', isDiagnostic = false, isDark = false) => {
  const norm = String(categoryName).toLowerCase();

  if (isDiagnostic || norm.includes('diag') || norm.includes('brake') || norm.includes('engine')) {
    return {
      icon: norm.includes('brake') ? 'directions-car' : (norm.includes('engine') ? 'settings' : 'medical-services'),
      color: isDark ? '#FF5D2E' : '#C2410C',
      bg: isDark ? 'rgba(255, 93, 46, 0.15)' : '#FEE4DA',
    };
  }

  if (norm.includes('battery') || norm.includes('electr')) {
    return {
      icon: 'bolt',
      color: isDark ? '#F59E0B' : '#B45309',
      bg: isDark ? 'rgba(245, 158, 11, 0.15)' : '#FEF3C7',
    };
  }

  if (norm.includes('oil') || norm.includes('fluid')) {
    return {
      icon: 'local-gas-station',
      color: isDark ? '#38BDF8' : '#0284C7',
      bg: isDark ? 'rgba(56, 189, 248, 0.15)' : '#E0F2FE',
    };
  }

  if (norm.includes('tire') || norm.includes('wheel')) {
    return {
      icon: 'tire-repair',
      color: isDark ? '#A855F7' : '#6D28D9',
      bg: isDark ? 'rgba(168, 85, 247, 0.15)' : '#F3E8FF',
    };
  }

  return {
    icon: 'build',
    color: isDark ? '#32D583' : '#15803D',
    bg: isDark ? 'rgba(50, 213, 131, 0.15)' : '#DCFCE7',
  };
};

const MaintenanceScreen = ({ navigation, route }) => {
  const { theme, themeName } = useTheme();
  const isDark = themeName === 'dark';
  const { openSidebar } = useSidebar();
  const { toast, showToast, hideToast } = useToast();

  const { activeVehicle, pendingVehicle, setActiveVehicleById } = useVehicle();

  const {
    vehicleProfile: hookVehicleProfile,
    groupedCategories,
    allRecommendations,
    preventiveItems,
    diagnosticItems,
    historyItems,
    maintenanceRecords,
    activeVehicleId,
    healthPercentage,
    healthStatus,
    dueSoonCount,
    overdueCount,
    completedCount,
    loading,
    markAsDone,
    undo,
    isRecommendationCompleted,
  } = useMaintenanceRecommendations();

  const currentVehicle = activeVehicle || hookVehicleProfile || pendingVehicle || null;

  // Persistent photo lookup + optimistic checkbox toggle feedback for Action Queue
  const [photoMap, setPhotoMap] = useState({});
  const [optimisticDoneMap, setOptimisticDoneMap] = useState({});

  useEffect(() => {
    let isMounted = true;
    getVehiclePhotoMap().then(map => {
      if (isMounted && map) {
        setPhotoMap(map);
      }
    });
    return () => {
      isMounted = false;
    };
  }, [activeVehicleId, currentVehicle?.id]);

  const resolveVehiclePhoto = vehicle => {
    if (!vehicle || typeof vehicle !== 'object') return null;
    const vehicleId = String(vehicle.id ?? vehicle.vehicle_id ?? '');
    if (vehicleId && photoMap[vehicleId]) {
      return photoMap[vehicleId];
    }
    const candidates = [
      vehicle.photo_url,
      vehicle.image_url,
      vehicle.photo,
      vehicle.image,
      vehicle.custom_photo,
      vehicle.avatar,
      vehicle.thumbnail,
    ];
    return candidates.find(c => typeof c === 'string' && c.trim().length > 0) || null;
  };

  const activeVehiclePhoto = resolveVehiclePhoto(currentVehicle);

  // Safeguards & record counts
  const safeDiagnosticItems = useMemo(
    () => (Array.isArray(diagnosticItems) ? diagnosticItems : []),
    [diagnosticItems],
  );
  const safePreventiveItems = useMemo(
    () => (Array.isArray(preventiveItems) ? preventiveItems : []),
    [preventiveItems],
  );
  const safeAllRecommendations = useMemo(
    () => (Array.isArray(allRecommendations) ? allRecommendations : []),
    [allRecommendations],
  );
  const safeHistoryItems = useMemo(
    () => (Array.isArray(historyItems) ? historyItems : []),
    [historyItems],
  );
  const safeMaintenanceRecords = useMemo(
    () => (Array.isArray(maintenanceRecords) ? maintenanceRecords : []),
    [maintenanceRecords],
  );
  const completedRecommendations = useMemo(
    () =>
      safeAllRecommendations.filter(item =>
        typeof isRecommendationCompleted === 'function'
          ? isRecommendationCompleted(item)
          : Boolean(item?.isCompleted),
      ),
    [safeAllRecommendations, isRecommendationCompleted],
  );
  const COMPLETED_PAGE_SIZE = 5;
  const [visibleCompletedCount, setVisibleCompletedCount] = useState(COMPLETED_PAGE_SIZE);
  const paginatedCompleted = useMemo(
    () => completedRecommendations.slice(0, visibleCompletedCount),
    [completedRecommendations, visibleCompletedCount],
  );
  const hasMoreCompleted = completedRecommendations.length > visibleCompletedCount;

  useEffect(() => {
    setVisibleCompletedCount(COMPLETED_PAGE_SIZE);
  }, [activeVehicleId]);

  // Guaranteed categories fallback based on vehicle type
  const fallbackCategories = useMemo(() => {
    return getVehicleMaintenanceCategories(currentVehicle);
  }, [currentVehicle]);

  const safeCategories = useMemo(() => {
    if (Array.isArray(groupedCategories) && groupedCategories.length > 0) {
      return groupedCategories;
    }
    return fallbackCategories;
  }, [groupedCategories, fallbackCategories]);

  const [showAllCategories, setShowAllCategories] = useState(false);
  const displayedCategories = showAllCategories ? safeCategories : safeCategories.slice(0, 6);

  // Guaranteed recommendations fallback based on vehicle profile
  const fallbackRecommendations = useMemo(() => {
    return getVehicleRecommendations(currentVehicle);
  }, [currentVehicle]);

  const topRecommendations = useMemo(() => {
    const isUncompleted = item =>
      typeof isRecommendationCompleted === 'function'
        ? !isRecommendationCompleted(item)
        : !item?.isCompleted;

    if (safeAllRecommendations.length > 0) {
      const pending = safeAllRecommendations.filter(isUncompleted);
      return (pending.length > 0 ? pending : safeAllRecommendations).slice(0, 3);
    }
    const combined = [...safeDiagnosticItems, ...safePreventiveItems];
    if (combined.length > 0) {
      const pending = combined.filter(isUncompleted);
      return (pending.length > 0 ? pending : combined).slice(0, 3);
    }
    if (Array.isArray(fallbackRecommendations) && fallbackRecommendations.length > 0) {
      const pending = fallbackRecommendations.filter(isUncompleted);
      return (pending.length > 0 ? pending : fallbackRecommendations).slice(0, 3);
    }
    return [
      {
        id: 'rec-engine-oil',
        title: 'Engine Oil and Filter Replacement',
        category: 'Engine & Oil',
        description: 'Replace engine oil and oil filter to keep internal engine components clean and protected.',
        priority: 'Urgent',
        urgency: 'urgent',
      },
      {
        id: 'rec-tire-pressure',
        title: 'Tire Pressure & Tread Inspection',
        category: 'Tires & Wheels',
        description: 'Check tire PSI and tread depth for optimal road grip and fuel efficiency.',
        priority: 'Recommended',
        urgency: 'recommended',
      },
      {
        id: 'rec-brake-pads',
        title: 'Brake Pad & Fluid Check',
        category: 'Brakes',
        description: 'Inspect brake pads and reservoir fluid level to maintain stopping performance.',
        priority: 'Recommended',
        urgency: 'recommended',
      },
    ];
  }, [safeAllRecommendations, safeDiagnosticItems, safePreventiveItems, fallbackRecommendations, isRecommendationCompleted]);

  const now = Date.now();
  const soonLimit = now + (30 * 24 * 60 * 60 * 1000);
  const scheduledRecords = safeMaintenanceRecords.filter(record =>
    ['pending', 'in_progress'].includes(record.status),
  );
  const overdueRecords = scheduledRecords.filter(
    record => record.due_date && new Date(record.due_date).getTime() < now,
  );
  const dueSoonRecords = scheduledRecords.filter(record => {
    if (!record.due_date) return false;
    const due = new Date(record.due_date).getTime();
    return due >= now && due <= soonLimit;
  });
  const completedRecords = safeMaintenanceRecords.filter(
    record => record.status === 'completed',
  );

  const dueSoonNum = dueSoonRecords.length > 0
    ? dueSoonRecords.length
    : (dueSoonCount > 0 ? dueSoonCount : safeDiagnosticItems.length);

  const overdueNum = overdueRecords.length > 0
    ? overdueRecords.length
    : (overdueCount > 0 ? overdueCount : 0);

  const maxCompletedCount = Math.max(
    completedRecords.length,
    Number.isInteger(completedCount) ? completedCount : 0,
    safeHistoryItems.length,
  );
  const completedNum = maxCompletedCount;

  // Health display values
  const displayHealth = typeof healthPercentage === 'number' ? healthPercentage : 100;

  const displayStatusLabel = (
    healthStatus?.label && healthStatus.label !== 'No maintenance activity yet'
      ? healthStatus.label
      : (displayHealth >= 80 ? 'Looking good' : 'Needs attention')
  );

  const careItemsCount = safeDiagnosticItems.length > 0 ? safeDiagnosticItems.length : dueSoonNum;
  const careText = careItemsCount > 0
    ? `${careItemsCount} item${careItemsCount === 1 ? '' : 's'} need care after recent diagnostics.`
    : 'All items up to date after recent diagnostics.';

  // Vehicle title & details
  const vehicleName = getVehicleDisplayName(currentVehicle, 'Your Vehicle');
  const vehicleDetails = getVehicleDisplayDetails(currentVehicle, 'Vehicle profile').replace('•', '·');

  // Single highest-priority maintenance action ("What needs attention?")
  const topAttentionItem = useMemo(() => {
    // 1. Highest priority: unresolved safety-critical diagnostic tasks
    const urgentDiag = safeDiagnosticItems.find(item => {
      const isDone = typeof isRecommendationCompleted === 'function' ? isRecommendationCompleted(item) : item.isCompleted;
      return !isDone && (item.priority === 'Urgent' || item.isSafetyCritical);
    });
    if (urgentDiag) return urgentDiag;

    // 2. Second priority: any pending diagnostic follow-up
    const anyDiag = safeDiagnosticItems.find(item => {
      const isDone = typeof isRecommendationCompleted === 'function' ? isRecommendationCompleted(item) : item.isCompleted;
      return !isDone;
    });
    if (anyDiag) return anyDiag;

    // 3. Third priority: pending overdue or urgent scheduled item
    const pendingRec = topRecommendations.find(item => {
      const isDone = typeof isRecommendationCompleted === 'function' ? isRecommendationCompleted(item) : item.isCompleted;
      return !isDone;
    });
    if (pendingRec) return pendingRec;

    return null;
  }, [safeDiagnosticItems, topRecommendations, isRecommendationCompleted]);

  // Contextual AI prompt based directly on what needs attention
  const contextualAiPrompt = useMemo(() => {
    if (topAttentionItem) {
      const componentName = topAttentionItem.title || 'this component';
      return {
        promptText: `Need help checking ${componentName}?`,
        buttonText: 'Ask AI',
        fullPrompt: `How do I inspect and service ${componentName} on my ${vehicleName}? Provide step-by-step guidance.`,
      };
    }
    return {
      promptText: `Have questions about maintaining your ${vehicleName}?`,
      buttonText: 'Ask AI',
      fullPrompt: `What routine preventive maintenance should I perform next on my ${vehicleName}?`,
    };
  }, [topAttentionItem, vehicleName]);

  const [beginnerGuideModalVisible, setBeginnerGuideModalVisible] = useState(false);

  // Modal state
  const [recordModal, setRecordModal] = useState({ visible: false, record: null, status: 'pending' });
  const openRecordForm = (status = 'pending', record = null) => setRecordModal({ visible: true, record, status });
  const closeRecordForm = () => setRecordModal({ visible: false, record: null, status: 'pending' });
  const notifyRecordsChanged = () => DeviceEventEmitter.emit('vehicleHealthChanged');

  const handledFocusRecordRef = useRef(null);

  useEffect(() => {
    const focusRecordId = route?.params?.focusRecordId ?? route?.params?.maintenanceId ?? null;
    const passedRecord = route?.params?.createdRecord ?? null;
    const targetVehicleId = route?.params?.vehicleId ?? passedRecord?.vehicle_id ?? null;

    if (!focusRecordId && !passedRecord) {
      return;
    }

    const focusKey = `${focusRecordId || 'rec'}:${targetVehicleId || ''}`;
    if (handledFocusRecordRef.current === focusKey) {
      return;
    }

    if (
      targetVehicleId &&
      currentVehicle?.id &&
      String(targetVehicleId) !== String(currentVehicle.id) &&
      typeof setActiveVehicleById === 'function'
    ) {
      setActiveVehicleById(targetVehicleId);
    }

    DeviceEventEmitter.emit('vehicleHealthChanged');

    if (loading) {
      return;
    }

    const matchedRecord =
      safeMaintenanceRecords.find(r => String(r?.id) === String(focusRecordId)) ||
      passedRecord;

    if (matchedRecord) {
      handledFocusRecordRef.current = focusKey;
      openRecordForm(matchedRecord.status || 'pending', matchedRecord);
      navigation?.setParams?.({
        focusRecordId: undefined,
        maintenanceId: undefined,
        createdRecord: undefined,
      });
    }
  }, [
    route?.params?.focusRecordId,
    route?.params?.maintenanceId,
    route?.params?.createdRecord,
    route?.params?.vehicleId,
    loading,
    safeMaintenanceRecords,
    currentVehicle?.id,
    setActiveVehicleById,
    navigation,
  ]);

  // Scroll and layout tracking
  const scrollViewRef = useRef(null);
  const [categoriesLayoutY, setCategoriesLayoutY] = useState(0);
  const [recsLayoutY, setRecsLayoutY] = useState(0);

  const scrollToCategories = () => {
    setShowAllCategories(true);
    if (scrollViewRef.current) {
      scrollViewRef.current.scrollTo({
        y: categoriesLayoutY > 0 ? categoriesLayoutY - 20 : 680,
        animated: true,
      });
    }
  };

  const scrollToRecommendations = () => {
    if (scrollViewRef.current) {
      scrollViewRef.current.scrollTo({
        y: recsLayoutY > 0 ? recsLayoutY - 20 : 1050,
        animated: true,
      });
    }
  };

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const showSkeleton = useScreenSkeleton(loading, 'Maintenance');

  useEffect(() => {
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 250,
      useNativeDriver: true,
    }).start();
  }, [fadeAnim]);

  if (showSkeleton) {
    return (
      <SafeAreaView
        style={[styles.container, { backgroundColor: isDark ? '#0D0D10' : theme.background }]}
        edges={['top']}
      >
        <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={isDark ? '#0D0D10' : theme.background} />
        <SkeletonLoader variant="maintenance" />
      </SafeAreaView>
    );
  }

  if (!currentVehicle) {
    return (
      <SafeAreaView
        style={[styles.container, { backgroundColor: theme.background }]}
        edges={['top']}
      >
        <StatusBar
          barStyle={isDark ? 'light-content' : 'dark-content'}
          backgroundColor={theme.background}
        />
        <View style={{ paddingHorizontal: 20 }}>
          <SplitScreenHeader
            onBack={() => navigation.goBack()}
            topLabel="Vehicle"
            bottomLabel="maintenance"
          />
        </View>

        <View style={styles.emptyContainer}>
          <RevMascot pose="wrench" size={88} animated={false} />
          <Text style={[styles.emptyTitle, { color: theme.text }]}>
            No vehicle selected
          </Text>
          <Text style={[styles.emptySubtitle, { color: theme.textSecondary }]}>
            Add a vehicle to view personalized maintenance recommendations and health tracking.
          </Text>
          <TouchableOpacity
            style={[styles.emptyButton, { backgroundColor: ORANGE, borderRadius: 999 }]}
            onPress={() => navigation.navigate('Vehicles')}
            activeOpacity={0.85}
          >
            <Text style={[styles.emptyButtonText, { color: STUDIO_INK_DARK }]}>
              Add Vehicle
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: theme.background }]}
      edges={['top']}
    >
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={theme.background}
      />

      <Animated.View style={{ flex: 1, opacity: fadeAnim }}>
        <ScrollView
          ref={scrollViewRef}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.studioScrollContent}
        >
          {/* 1. OPEN SPLIT HEADER WITH VEHICLE CHIP */}
          <SplitScreenHeader
            onBack={() => navigation.goBack()}
            topLabel="Vehicle"
            bottomLabel="maintenance"
            rightContent={
              <TouchableOpacity
                style={[styles.studioVehicleChip, { backgroundColor: theme.subtleFill }]}
                activeOpacity={0.78}
                onPress={() => navigation.navigate('Vehicles')}
              >
                <View
                  style={[
                    styles.studioDot,
                    { backgroundColor: displayHealth < 45 ? ORANGE : isDark ? STUDIO_LIME : '#16A34A' },
                  ]}
                />
                <Text
                  style={[styles.studioVehicleChipText, { color: theme.text }]}
                  numberOfLines={1}
                >
                  {vehicleName}
                </Text>
              </TouchableOpacity>
            }
          />

          {/* 2. OPEN 3-METRIC HAIRLINE STRIP (NO BOX CARDS) */}
          <View
            style={[
              styles.studioStatsStrip,
              {
                borderTopColor: theme.border,
                borderBottomColor: theme.border,
              },
            ]}
          >
            <TouchableOpacity
              style={styles.studioStatCell}
              activeOpacity={0.75}
              onPress={scrollToRecommendations}
            >
              <Text style={[styles.studioStatNum, { color: theme.text }]}>{dueSoonNum}</Text>
              <Text style={[styles.studioStatLabel, { color: theme.textSecondary }]}>Due soon</Text>
            </TouchableOpacity>

            <View style={[styles.studioStatDivider, { backgroundColor: theme.border }]} />

            <TouchableOpacity
              style={styles.studioStatCell}
              activeOpacity={0.75}
              onPress={scrollToRecommendations}
            >
              <Text style={[styles.studioStatNum, { color: ORANGE }]}>
                {overdueNum || (safeDiagnosticItems.length > 0 ? safeDiagnosticItems.length : 0)}
              </Text>
              <Text style={[styles.studioStatLabel, { color: theme.textSecondary }]}>Urgent</Text>
            </TouchableOpacity>

            <View style={[styles.studioStatDivider, { backgroundColor: theme.border }]} />

            <TouchableOpacity
              style={styles.studioStatCell}
              activeOpacity={0.75}
              onPress={() =>
                navigation.navigate('MaintenanceHistory', {
                  initialFilter: 'maintenance',
                  filter: 'maintenance',
                })
              }
            >
              <Text style={[styles.studioStatNum, { color: isDark ? STUDIO_LIME : '#16A34A' }]}>
                {completedNum}
              </Text>
              <Text style={[styles.studioStatLabel, { color: theme.textSecondary }]}>Completed</Text>
            </TouchableOpacity>
          </View>

          {/* 3. PRIORITY FOLLOW-UP */}
          {topAttentionItem ? (
            <View style={styles.studioFollowUp}>
              <View style={styles.studioFollowUpTop}>
                <Text style={[styles.studioFollowUpEyebrow, { color: ORANGE }]}>
                  {topAttentionItem.priority === 'Urgent' || topAttentionItem.isSafetyCritical
                    ? 'Diagnostic follow-up'
                    : 'Recommended next'}
                </Text>
                <Text style={[styles.studioFollowUpCat, { color: theme.muted }]} numberOfLines={1}>
                  {typeof topAttentionItem.category === 'string'
                    ? topAttentionItem.category
                    : topAttentionItem.category?.name || 'Inspection'}
                </Text>
              </View>

              <Text style={[styles.studioFollowUpTitle, { color: theme.text }]} numberOfLines={2}>
                {topAttentionItem.what_to_do || topAttentionItem.title}
              </Text>

              <Text style={[styles.studioFollowUpDesc, { color: theme.textSecondary }]} numberOfLines={3}>
                {topAttentionItem.why_suggested ||
                  topAttentionItem.why_it_matters ||
                  topAttentionItem.description}
              </Text>

              <View style={styles.studioFollowUpActions}>
                <TouchableOpacity
                  style={[styles.studioAskRevBtn, { backgroundColor: ORANGE }]}
                  activeOpacity={0.84}
                  onPress={() =>
                    navigation.navigate('AskVehiCare', {
                      initialPrompt: contextualAiPrompt.fullPrompt,
                    })
                  }
                >
                  <Text style={styles.studioAskRevText}>Ask Revy</Text>
                </TouchableOpacity>

                <FuseButton
                  key={String(topAttentionItem.id || topAttentionItem.title)}
                  label="Mark done"
                  undoLabel="Undo"
                  doneLabel="Done"
                  showIcon={false}
                  size="sm"
                  radius={18}
                  undoWindow={3500}
                  fuse="outline"
                  fuseThickness={1.8}
                  color={theme.text}
                  background={theme.subtleFill}
                  fuseColor={isDark ? STUDIO_LIME : '#16A34A'}
                  commitOn="fuseEnd"
                  settle="stay"
                  onCommit={() => markAsDone(topAttentionItem)}
                />

                <TouchableOpacity
                  style={styles.studioGuideTextBtn}
                  activeOpacity={0.75}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  onPress={() => navigation.navigate('MaintenanceGuide', { item: topAttentionItem })}
                >
                  <Text style={[styles.studioGuideLink, { color: ORANGE }]}>
                    Guide →
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <View style={[styles.studioAllClearRow, { borderBottomColor: theme.border }]}>
              <RevMascot pose="clear" size={40}/>
              <View style={{ flex: 1 }}>
                <Text style={[styles.studioFollowUpTitle, { color: theme.text }]}>All caught up</Text>
                <Text style={[styles.studioFollowUpDesc, { color: theme.textSecondary }]}>
                  No urgent maintenance items or overdue checks pending.
                </Text>
              </View>
            </View>
          )}

          {/* 4. CATEGORIES (2-COLUMN OPEN HAIRLINE GRID) */}
          <View
            style={styles.studioSection}
            onLayout={e => setCategoriesLayoutY(e.nativeEvent.layout.y)}
          >
            <View style={styles.studioSectionHead}>
              <Text style={[styles.studioSectionTitle, { color: theme.text }]}>Categories</Text>
              {safeCategories.length > 6 ? (
                <TouchableOpacity
                  activeOpacity={0.72}
                  onPress={() => setShowAllCategories(prev => !prev)}
                >
                  <Text style={[styles.studioSectionAction, { color: theme.textSecondary }]}>
                    {showAllCategories ? 'Show less' : `View all (${safeCategories.length})`}
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>

            <View style={[styles.studioCatGrid, { borderTopColor: theme.border }]}>
              {displayedCategories.map(cat => {
                const flaggedCount = cat.isDiagnostic
                  ? cat.diagnosticCount || cat.todoCount || 1
                  : 0;
                const hasIssue = flaggedCount > 0;
                return (
                  <TouchableOpacity
                    key={cat.id}
                    style={[styles.studioCatItem, { borderBottomColor: theme.border }]}
                    activeOpacity={0.75}
                    onPress={() =>
                      navigation.navigate('MaintenanceCategory', {
                        categoryId: cat.id,
                        categoryName: cat.name,
                        categoryIcon: cat.icon,
                        vehicleId: currentVehicle?.id || currentVehicle?.vehicle_id,
                      })
                    }
                  >
                    <View style={styles.studioCatTextWrap}>
                      <View style={styles.studioCatTitleRow}>
                        <View
                          style={[
                            styles.studioDot,
                            { backgroundColor: hasIssue ? ORANGE : isDark ? STUDIO_LIME : '#16A34A' },
                          ]}
                        />
                        <Text
                          style={[styles.studioCatTitle, { color: theme.text }]}
                          numberOfLines={1}
                        >
                          {cat.name}
                        </Text>
                      </View>
                      <Text
                        style={[styles.studioCatSub, { color: theme.textSecondary }]}
                        numberOfLines={1}
                      >
                        {hasIssue
                          ? `${flaggedCount} flagged`
                          : cat.todoCount > 0
                            ? `${cat.todoCount} due`
                            : 'Up to date'}
                      </Text>
                    </View>
                    <Icon name="chevron-right" size={16} color={theme.muted} />
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* 5. ACTION QUEUE (OPEN HAIRLINE LIST WITH LIME CHECK TOGGLES) */}
          <View
            style={styles.studioSection}
            onLayout={e => setRecsLayoutY(e.nativeEvent.layout.y)}
          >
            <View style={styles.studioSectionHead}>
              <View style={styles.studioSectionHeadTextCol}>
                <Text style={[styles.studioSectionTitle, { color: theme.text }]}>Action queue</Text>
                <Text style={{ fontFamily: 'Inter_18pt-Regular', fontSize: 11.5, color: theme.textSecondary, marginTop: 2 }}>
                  Tap a task for its guide, or check the box to mark done
                </Text>
              </View>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="All tips"
                hitSlop={{ top: 14, bottom: 14, left: 14, right: 14 }}
                style={styles.studioSectionActionBtn}
                activeOpacity={0.72}
                onPress={() => navigation.navigate('SmartRecommendations')}
              >
                <Text style={[styles.studioSectionAction, { color: ORANGE, fontFamily: 'Inter_18pt-SemiBold' }]}>
                  All tips →
                </Text>
              </TouchableOpacity>
            </View>

            <View
              style={[
                styles.studioQueueList,
                { borderTopColor: theme.border, borderBottomColor: theme.border },
              ]}
            >
              {topRecommendations.map((rec, index) => {
                const recKey = String(rec.id || `rec-${index}`);
                const hookDone =
                  typeof isRecommendationCompleted === 'function'
                    ? isRecommendationCompleted(rec)
                    : Boolean(rec.isCompleted);
                const isDone =
                  optimisticDoneMap[recKey] !== undefined
                    ? optimisticDoneMap[recKey]
                    : hookDone;
                const isLast = index === topRecommendations.length - 1;
                const catName =
                  typeof rec.category === 'string'
                    ? rec.category
                    : rec.category?.name || 'Routine';
                const dueLabel =
                  rec.urgency === 'urgent' || rec.isDiagnostic || rec.priority === 'Urgent'
                    ? 'Overdue'
                    : rec.interval || 'Due soon';

                const handleToggleQueueItem = async () => {
                  const nextDone = !isDone;
                  setOptimisticDoneMap(prev => ({ ...prev, [recKey]: nextDone }));
                  try {
                    if (nextDone) {
                      if (typeof markAsDone === 'function') {
                        await markAsDone(rec);
                      }
                      showToast({
                        type: 'success',
                        title: 'Marked as Done',
                        message: `"${rec.title || rec.task || 'Maintenance task'}" completed.`,
                      });
                    } else if (typeof undo === 'function') {
                      await undo(rec);
                      showToast({
                        type: 'info',
                        title: 'Moved to Pending',
                        message: `"${rec.title || rec.task || 'Maintenance task'}" was restored.`,
                      });
                    }
                  } finally {
                    setOptimisticDoneMap(prev => {
                      const copy = { ...prev };
                      delete copy[recKey];
                      return copy;
                    });
                  }
                };

                return (
                  <View
                    key={recKey}
                    style={[
                      styles.studioQueueRow,
                      !isLast && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.border },
                    ]}
                  >
                    <TouchableOpacity
                      style={styles.studioQueueTextCol}
                      activeOpacity={0.76}
                      onPress={() => navigation.navigate('MaintenanceGuide', { item: rec })}
                    >
                      <Text
                        style={[
                          styles.studioQueueTitle,
                          { color: isDone ? theme.muted : theme.text },
                          isDone && styles.studioLineThrough,
                        ]}
                        numberOfLines={2}
                      >
                        {rec.title || rec.task || 'Routine Maintenance'}
                      </Text>
                      <Text style={[styles.studioQueueSub, { color: theme.textSecondary }]} numberOfLines={1}>
                        {catName} · {dueLabel}
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: isDone }}
                      accessibilityLabel={`Mark ${rec.title || 'task'} as ${isDone ? 'incomplete' : 'done'}`}
                      style={[
                        styles.studioCheckCircle,
                        {
                          width: 26,
                          height: 26,
                          borderRadius: 8,
                          borderWidth: isDone ? 0 : 1.5,
                          borderColor: isDark ? 'rgba(255,255,255,0.28)' : 'rgba(16,16,20,0.28)',
                          backgroundColor: isDone
                            ? isDark
                              ? STUDIO_LIME
                              : '#16A34A'
                            : 'transparent',
                        },
                      ]}
                      activeOpacity={0.7}
                      onPress={handleToggleQueueItem}
                    >
                      {isDone ? (
                        <Icon name="check" size={16} color={STUDIO_INK_DARK} />
                      ) : null}
                    </TouchableOpacity>
                  </View>
                );
              })}
            </View>
          </View>

          {completedRecommendations.length > 0 ? (
            <View style={styles.studioSection}>
              <View style={styles.studioSectionHead}>
                <Text style={[styles.studioSectionTitle, { color: theme.text }]}>
                  Completed recommendations
                </Text>
                <Text style={[styles.studioSectionAction, { color: theme.textSecondary }]}>
                  {completedRecommendations.length}
                </Text>
              </View>
              <View
                style={[
                  styles.studioQueueList,
                  { borderTopColor: theme.border, borderBottomColor: theme.border },
                ]}
              >
                {paginatedCompleted.map((item, index) => (
                  <View
                    key={String(item.id || item.title || index)}
                    style={[
                      styles.studioQueueRow,
                      index < paginatedCompleted.length - 1 && {
                        borderBottomWidth: StyleSheet.hairlineWidth,
                        borderBottomColor: theme.border,
                      },
                    ]}
                  >
                    <View style={styles.studioQueueTextCol}>
                      <Text style={[styles.studioQueueTitle, { color: theme.text }]} numberOfLines={2}>
                        {item.what_to_do || item.title || 'Maintenance recommendation'}
                      </Text>
                      <Text style={[styles.studioQueueSub, { color: theme.textSecondary }]} numberOfLines={1}>
                        Marked as done
                      </Text>
                    </View>
                    <TouchableOpacity
                      accessibilityRole="button"
                      accessibilityLabel={`Undo ${item.what_to_do || item.title || 'completed recommendation'}`}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      activeOpacity={0.75}
                      onPress={() => undo(item)}
                    >
                      <Text style={[styles.studioSectionAction, { color: ORANGE, fontFamily: 'Inter_18pt-SemiBold' }]}>
                        Undo
                      </Text>
                    </TouchableOpacity>
                  </View>
                ))}
              </View>

              {completedRecommendations.length > COMPLETED_PAGE_SIZE ? (
                <View style={styles.completedPaginationFooter}>
                  <Text style={[styles.completedPaginationSummary, { color: theme.textSecondary }]}>
                    Showing {paginatedCompleted.length} of {completedRecommendations.length}
                  </Text>
                  <TouchableOpacity
                    activeOpacity={0.78}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    onPress={() =>
                      setVisibleCompletedCount(prev =>
                        hasMoreCompleted
                          ? Math.min(completedRecommendations.length, prev + COMPLETED_PAGE_SIZE)
                          : COMPLETED_PAGE_SIZE,
                      )
                    }
                    style={[styles.completedPageBtn, { backgroundColor: theme.subtleFill }]}
                  >
                    <Text
                      style={[
                        styles.completedPageBtnText,
                        { color: hasMoreCompleted ? theme.text : theme.textSecondary },
                      ]}
                    >
                      {hasMoreCompleted
                        ? `Load more (${completedRecommendations.length - paginatedCompleted.length} left)`
                        : 'Show less'}
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : null}
            </View>
          ) : null}

          {/* 6. OPEN HAIRLINE FOOTER LINKS */}
          <View
            style={[
              styles.studioFooterList,
              { borderTopColor: theme.border, borderBottomColor: theme.border },
            ]}
          >
            <TouchableOpacity
              style={[styles.studioFooterRow, { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.border }]}
              activeOpacity={0.75}
              onPress={() =>
                navigation.navigate('MaintenanceHistory', {
                  initialFilter: 'maintenance',
                  filter: 'maintenance',
                })
              }
            >
              <Text style={[styles.studioFooterTitle, { color: theme.text }]}>
                Maintenance logs ({completedNum})
              </Text>
              <Icon name="chevron-right" size={18} color={theme.muted} />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.studioFooterRow}
              activeOpacity={0.75}
              onPress={() => setBeginnerGuideModalVisible(true)}
            >
              <Text style={[styles.studioFooterTitle, { color: theme.text }]}>
                Quick beginner tips
              </Text>
              <Icon name="chevron-right" size={18} color={theme.muted} />
            </TouchableOpacity>
          </View>
        </ScrollView>
      </Animated.View>

      {/* RECORD MODAL */}
      <MaintenanceRecordModal
        visible={recordModal.visible}
        vehicleId={activeVehicleId || currentVehicle?.id || currentVehicle?.vehicle_id}
        record={recordModal.record}
        initialStatus={recordModal.status}
        onClose={closeRecordForm}
        onSaved={notifyRecordsChanged}
      />

      {/* BEGINNER GUIDE MODAL */}
      <Modal
        visible={beginnerGuideModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setBeginnerGuideModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.guideModalBox,
              {
                backgroundColor: isDark ? '#16161A' : theme.surface,
                borderColor: isDark ? '#29292E' : theme.border,
              },
            ]}
          >
            <View style={styles.guideModalHeader}>
              <View style={styles.guideModalHeaderLeft}>
                <Icon name="school" size={22} color={ORANGE} />
                <Text style={[styles.guideModalTitle, { color: isDark ? '#FFFFFF' : theme.text }]}>
                  Maintenance Essentials
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setBeginnerGuideModalVisible(false)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Icon name="close" size={22} color={isDark ? '#8E8E93' : theme.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={[styles.guideModalIntro, { color: isDark ? '#C2B5AF' : theme.textSecondary }]}>
              Three simple rules to keep your vehicle reliable and safe:
            </Text>

            <View style={styles.guideStepRow}>
              <View style={[styles.guideStepNum, { backgroundColor: isDark ? '#202025' : '#F3F4F6' }]}>
                <Text style={[styles.guideStepNumText, { color: ORANGE }]}>1</Text>
              </View>
              <View style={styles.guideStepBody}>
                <Text style={[styles.guideStepTitle, { color: isDark ? '#FFFFFF' : theme.text }]}>
                  Prioritize safety & urgent items
                </Text>
                <Text style={[styles.guideStepDesc, { color: isDark ? '#8E8E93' : theme.textSecondary }]}>
                  Brakes, tire condition, and fluid leaks come first. Inspect them before every long trip.
                </Text>
              </View>
            </View>

            <View style={styles.guideStepRow}>
              <View style={[styles.guideStepNum, { backgroundColor: isDark ? '#202025' : '#F3F4F6' }]}>
                <Text style={[styles.guideStepNumText, { color: ORANGE }]}>2</Text>
              </View>
              <View style={styles.guideStepBody}>
                <Text style={[styles.guideStepTitle, { color: isDark ? '#FFFFFF' : theme.text }]}>
                  Keep up with routine intervals
                </Text>
                <Text style={[styles.guideStepDesc, { color: isDark ? '#8E8E93' : theme.textSecondary }]}>
                  Regular oil changes, chain lubrication, and air filter checks prevent costly repairs.
                </Text>
              </View>
            </View>

            <View style={styles.guideStepRow}>
              <View style={[styles.guideStepNum, { backgroundColor: isDark ? '#202025' : '#F3F4F6' }]}>
                <Text style={[styles.guideStepNumText, { color: ORANGE }]}>3</Text>
              </View>
              <View style={styles.guideStepBody}>
                <Text style={[styles.guideStepTitle, { color: isDark ? '#FFFFFF' : theme.text }]}>
                  Follow step-by-step guides
                </Text>
                <Text style={[styles.guideStepDesc, { color: isDark ? '#8E8E93' : theme.textSecondary }]}>
                  Tap any recommendation to open DIY checklists or find nearby repair shops.
                </Text>
              </View>
            </View>

            <TouchableOpacity
              style={[styles.guideModalCloseBtn, { backgroundColor: ORANGE }]}
              activeOpacity={0.85}
              onPress={() => setBeginnerGuideModalVisible(false)}
            >
              <Text style={styles.guideModalCloseBtnText}>Got it</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
      <CustomToast
        visible={toast.visible}
        type={toast.type}
        title={toast.title}
        message={toast.message}
        onHide={hideToast}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    fontFamily: 'Inter-Medium',
    fontSize: 14,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 110,
  },

  /* HEADER */
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 12,
    paddingBottom: 20,
  },
  headerLeftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  backButton: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
    borderWidth: 1,
  },
  menuButton: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  eyebrow: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 10,
    letterSpacing: 1.5,
    color: '#8E8E93',
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  title: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 26,
    letterSpacing: -0.3,
  },

  /* EMPTY STATE */
  emptyContainer: {
    padding: 30,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 40,
  },
  emptyIconBox: {
    width: 64,
    height: 64,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 18,
    marginBottom: 6,
  },
  emptySubtitle: {
    fontFamily: 'Inter-Regular',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 20,
  },
  emptyButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
  },
  emptyButtonText: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 14,
    color: '#FFFFFF',
  },

  /* COMPACT VEHICLE CARD */
  compactVehicleCard: {
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 10,
    marginBottom: 16,
  },
  compactVehicleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 12,
  },
  compactVehicleIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginRight: 12,
  },
  compactVehiclePhoto: {
    width: '100%',
    height: '100%',
  },
  compactVehicleInfo: {
    flex: 1,
    minWidth: 0,
  },
  compactVehicleTitle: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 16,
  },
  compactVehicleSubtitle: {
    fontFamily: 'Inter-Regular',
    fontSize: 12,
    marginTop: 2,
  },
  compactSwitchPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 93, 46, 0.12)',
  },
  compactSwitchText: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 11,
    color: ORANGE,
  },
  compactHealthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    paddingTop: 10,
  },
  compactHealthLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  compactHealthDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  compactHealthLabel: {
    fontFamily: 'Inter-Medium',
    fontSize: 12,
  },

  /* "WHAT NEEDS ATTENTION?" HERO CARD */
  attentionHeroCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    marginBottom: 16,
  },
  attentionHeroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  attentionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  attentionPillText: {
    fontFamily: 'Inter-Bold',
    fontSize: 10,
    letterSpacing: 0.6,
  },
  attentionSourceLabel: {
    fontFamily: 'Inter-Medium',
    fontSize: 11,
  },
  attentionHeroTitle: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 17,
    lineHeight: 22,
    marginBottom: 6,
  },
  attentionHeroReason: {
    fontFamily: 'Inter-Regular',
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 14,
  },
  attentionHeroActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  attentionGuideBtn: {
    flex: 1,
    backgroundColor: ORANGE,
    borderRadius: 12,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  attentionGuideBtnText: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 13,
    color: '#FFFFFF',
  },
  attentionDoneBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  attentionDoneBtnText: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 13,
  },

  /* ALL CAUGHT UP CARD */
  allClearCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 16,
  },
  allClearIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: 'rgba(50, 213, 131, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  allClearContent: {
    flex: 1,
  },
  allClearTitle: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 16,
    marginBottom: 2,
  },
  allClearSubtitle: {
    fontFamily: 'Inter-Regular',
    fontSize: 12,
    lineHeight: 17,
  },

  /* CONTEXTUAL AI PROMPT BAR */
  contextualAiBar: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
    gap: 10,
  },
  contextualAiLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  contextualAiText: {
    flex: 1,
    fontFamily: 'Inter-Medium',
    fontSize: 12,
  },
  contextualAiBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: ORANGE,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  contextualAiBtnText: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 11,
    color: '#FFFFFF',
  },

  /* STATS ROW (3 CARDS) */
  statsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  statCard: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statNumber: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 22,
  },
  statLabel: {
    fontFamily: 'Inter-Regular',
    fontSize: 11,
    marginTop: 3,
  },

  /* FOOTER LINKS */
  footerLinksWrap: {
    marginTop: 4,
    gap: 12,
  },
  compactLogsTile: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
  },
  compactLogsIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  compactLogsTextWrap: {
    flex: 1,
  },
  compactLogsTitle: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 14,
  },
  compactLogsSubtitle: {
    fontFamily: 'Inter-Regular',
    fontSize: 11,
    marginTop: 2,
  },
  beginnerHelpPill: {
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  beginnerHelpText: {
    fontFamily: 'Inter-Regular',
    fontSize: 12,
  },

  /* GUIDE MODAL */
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  guideModalBox: {
    width: '100%',
    maxWidth: 400,
    borderRadius: 20,
    borderWidth: 1,
    padding: 20,
  },
  guideModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  guideModalHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  guideModalTitle: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 18,
  },
  guideModalIntro: {
    fontFamily: 'Inter-Regular',
    fontSize: 13,
    marginBottom: 16,
    lineHeight: 18,
  },
  guideStepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 14,
  },
  guideStepNum: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  guideStepNumText: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 12,
  },
  guideStepBody: {
    flex: 1,
  },
  guideStepTitle: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 14,
    marginBottom: 2,
  },
  guideStepDesc: {
    fontFamily: 'Inter-Regular',
    fontSize: 12,
    lineHeight: 17,
  },
  guideModalCloseBtn: {
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
  },
  guideModalCloseBtnText: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 14,
    color: '#FFFFFF',
  },

  /* SECTIONS WRAP */
  sectionWrap: {
    marginBottom: 24,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  sectionHeading: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 18,
  },
  sectionActionText: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 12,
    color: ORANGE,
  },

  /* CATEGORIES GRID */
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  categoryCard: {
    width: '48%',
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
  },
  categoryCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  categoryIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryCardTitle: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 14,
    marginBottom: 2,
  },
  categoryItemCount: {
    fontFamily: 'Inter-Regular',
    fontSize: 11,
    marginBottom: 10,
  },
  categoryCardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  categoryStatusBadge: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  categoryStatusBadgeText: {
    fontFamily: 'Inter-Bold',
    fontSize: 8,
    letterSpacing: 0.5,
  },

  /* RECOMMENDATIONS */
  recCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    marginBottom: 12,
  },
  recTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  recBadge: {
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  recBadgeText: {
    fontFamily: 'Inter-Bold',
    fontSize: 9,
    letterSpacing: 0.5,
  },
  recDoneBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#3D3D45',
    alignItems: 'center',
    justifyContent: 'center',
  },
  recTitle: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 15,
    marginBottom: 4,
  },
  recDesc: {
    fontFamily: 'Inter-Regular',
    fontSize: 12,
    lineHeight: 17,
    marginBottom: 12,
  },
  recActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  recGuideBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  recGuideBtnText: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 12,
  },
  recAiBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  recAiBtnText: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 12,
    color: ORANGE,
  },
  // ── Dark Minimalist Studio Styles ──
  studioScrollContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 136,
  },
  studioVehicleChip: {
    height: 32,
    maxWidth: 165,
    paddingHorizontal: 12,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  studioDot: {
    width: 6.5,
    height: 6.5,
    borderRadius: 3.25,
    flexShrink: 0,
  },
  studioVehicleChipText: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 11.5,
    flexShrink: 1,
  },
  studioStatsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: 14,
    marginTop: 4,
    marginBottom: 22,
  },
  studioStatCell: {
    flex: 1,
    alignItems: 'center',
  },
  studioStatDivider: {
    width: StyleSheet.hairlineWidth,
    height: 30,
  },
  studioStatNum: {
    fontFamily: 'Inter_24pt-Bold',
    fontSize: 22,
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.5,
  },
  studioStatLabel: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 11,
    marginTop: 2,
  },
  studioFollowUp: {
    marginBottom: 26,
  },
  studioFollowUpTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  studioFollowUpEyebrow: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 11.5,
  },
  studioFollowUpCat: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 11,
  },
  studioFollowUpTitle: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 15.5,
    lineHeight: 21,
    letterSpacing: -0.2,
  },
  studioFollowUpDesc: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12.5,
    lineHeight: 18,
    marginTop: 5,
  },
  studioFollowUpActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 14,
  },
  studioAskRevBtn: {
    height: 36,
    paddingHorizontal: 16,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  studioAskRevText: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 12,
    color: STUDIO_INK_DARK,
  },
  studioMarkDoneBtn: {
    height: 36,
    paddingHorizontal: 15,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  studioMarkDoneText: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 12,
  },
  studioGuideTextBtn: {
    marginLeft: 'auto',
    paddingVertical: 6,
  },
  studioGuideLink: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 12,
  },
  studioAllClearRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingBottom: 18,
    marginBottom: 22,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  studioSection: {
    marginBottom: 26,
  },
  studioSectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  studioSectionHeadTextCol: {
    flex: 1,
    minWidth: 0,
    paddingRight: 12,
  },
  studioSectionActionBtn: {
    flexShrink: 0,
    paddingVertical: 6,
    paddingLeft: 8,
  },
  studioSectionTitle: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 13.5,
  },
  studioSectionAction: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 12,
  },
  completedPaginationFooter: {
    marginTop: 14,
    alignItems: 'center',
    gap: 10,
  },
  completedPaginationSummary: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 11.5,
  },
  completedPageBtn: {
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 999,
  },
  completedPageBtnText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 12,
  },
  studioCatGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  studioCatItem: {
    width: '47.5%',
    paddingVertical: 13,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  studioCatTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  studioCatTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  studioCatTitle: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 13,
    flexShrink: 1,
  },
  studioCatSub: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 11,
    paddingLeft: 13.5,
    marginTop: 2,
  },
  studioQueueList: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  studioQueueRow: {
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  studioQueueTextCol: {
    flex: 1,
    minWidth: 0,
  },
  studioQueueTitle: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 13.5,
    lineHeight: 19,
  },
  studioLineThrough: {
    textDecorationLine: 'line-through',
  },
  studioQueueSub: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 11.5,
    marginTop: 3,
  },
  studioCheckCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
    flexShrink: 0,
  },
  studioFooterList: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  studioFooterRow: {
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  studioFooterTitle: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 13.5,
  },
});

export default MaintenanceScreen;
