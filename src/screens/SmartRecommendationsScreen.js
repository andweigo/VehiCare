import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  DeviceEventEmitter,
  FlatList,
  Image,
  Modal,
  ScrollView,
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
import RevMascot from '../components/RevMascot';
import SkeletonLoader, { useScreenSkeleton } from '../components/SkeletonLoader';
import SplitScreenHeader from '../components/SplitScreenHeader';
import { useAuth } from '../context/AuthContext';
import { useVehicle } from '../context/VehicleContext';
import useMaintenanceRecommendations from '../hooks/useMaintenanceRecommendations';
import { getHistoryStorageKey, loadActiveChatSessions } from '../services/storageService';
import { BRAND, STUDIO_INK_DARK, STUDIO_LIME, STUDIO_PAPER } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import {
  getVehicleDisplayDetails,
  getVehicleDisplayName,
} from '../utils/vehicleDisplay';
import {
  extractSmartRecommendations,
  getHealthBarColor,
  getVehicleIconName,
  getVehicleRecommendations,
  groupRecommendationsByTriSections,
  isTaskSafetyCritical,
  mergeRecommendations,
  normalizeDiagnosticRecord,
} from '../utils/maintenanceUtils';

/*
|--------------------------------------------------------------------------
| SMART RECOMMENDATIONS SCREEN
|--------------------------------------------------------------------------
*/

const useSafeMaintenanceRecommendations = () => {
  try {
    return useMaintenanceRecommendations() || {};
  } catch {
    return {};
  }
};

const SmartRecommendationsScreen = ({ navigation }) => {
  const { theme } = useTheme();
  const { user, isAuthenticated } = useAuth();
  const { activeVehicle, pendingVehicle } = useVehicle();
  const vehicleProfile = activeVehicle || pendingVehicle;

  const activeVehicleId = useMemo(() => {
    const rawId = vehicleProfile?.id ?? vehicleProfile?.vehicle_id ?? null;
    return rawId !== null ? String(rawId) : null;
  }, [vehicleProfile]);

  const {
    vehicleProfile: hookVehicleProfile,
    allRecommendations,
    smartRecommendations: hookSmartRecommendations,
    healthPercentage: hookHealthPercentage,
    healthStatus: hookHealthStatus,
    loading: hookLoading,
    isRecommendationCompleted: isRecCompletedHook,
    markAsDone: markAsDoneHook,
    undo: undoHook,
    diagnostics: hookDiagnostics,
    repairRecords: hookRepairRecords,
    completedRecommendationIds: hookCompletedIds,
  } = useSafeMaintenanceRecommendations();

  const healthPercentage = typeof hookHealthPercentage === 'number' ? hookHealthPercentage : 100;
  const healthStatus = hookHealthStatus || 'Looking good';
  const loading = hookLoading;
  const showSkeleton = useScreenSkeleton(loading, 'SmartRecommendations');

  const diagnostics = useMemo(() => hookDiagnostics || [], [hookDiagnostics]);
  const repairRecords = useMemo(() => hookRepairRecords || [], [hookRepairRecords]);

  const [itemOpacity] = useState(new Animated.Value(0));
  const [localCompletedIds, setLocalCompletedIds] = useState([]);
  const [selectedDiagnosisModal, setSelectedDiagnosisModal] = useState(null);
  const [armedIds, setArmedIds] = useState(() => new Set());
  const [inspectToast, setInspectToast] = useState({
    visible: false,
    type: 'success',
    title: '',
    message: '',
  });

  useEffect(() => {
    setLocalCompletedIds([]);
    setExpandedCardIds(new Set());
    setSelectedDiagnosisModal(null);
    setVisibleRecCount(10);
    setVisibleCompletedCount(COMPLETED_PAGE_SIZE);
  }, [activeVehicleId]);

  const handleOpenDiagnosisModal = useCallback(item => {
    if (!item) return;

    const diagId = String(item.diagnosisId || '');
    const matched = diagnostics.find(d => {
      const dId = String(d.id || d.diagnosis_id || d._id || '');
      return dId && dId === diagId;
    });

    const record = matched || item.diagnosticRecord || item.raw || {};
    const norm = normalizeDiagnosticRecord(record) || {};

    const problem =
      norm.problem ||
      record.problem ||
      record.diagnosis_title ||
      record.title ||
      item.relatedProblem ||
      item.title ||
      'Diagnostic Issue';

    const rawSeverity = norm.severity || record.severity || record.urgency || item.priority || 'medium';
    const severity = String(rawSeverity).toLowerCase();

    const summary =
      record.summary ||
      record.description ||
      record.explanation ||
      record.ai_analysis ||
      item.description ||
      '';

    const rawActions =
      norm.recommendedActions ||
      record.recommended_actions ||
      record.recommendedActions ||
      record.actions ||
      [];
    const actions = Array.isArray(rawActions) && rawActions.length > 0
      ? rawActions.map(a => (typeof a === 'string' ? a : a?.action || a?.text || a?.title || String(a)))
      : [item.title];

    const rawCauses =
      norm.possibleCauses ||
      record.possible_causes ||
      record.possibleCauses ||
      record.causes ||
      [];
    const causes = Array.isArray(rawCauses) && rawCauses.length > 0
      ? rawCauses.map(c => (typeof c === 'string' ? c : c?.cause || c?.name || c?.title || String(c)))
      : [];

    const rawSteps =
      norm.troubleshootingSteps ||
      record.troubleshooting_steps ||
      record.troubleshootingSteps ||
      record.steps ||
      [];
    const steps = Array.isArray(rawSteps) && rawSteps.length > 0
      ? rawSteps.map(s => (typeof s === 'string' ? s : s?.step || s?.text || String(s)))
      : [];

    const rawSymptoms = record.symptoms || [];
    const symptoms = Array.isArray(rawSymptoms)
      ? rawSymptoms.map(s => (typeof s === 'string' ? s : s?.symptom || s?.text || String(s)))
      : typeof rawSymptoms === 'string' && rawSymptoms
      ? [rawSymptoms]
      : [];

    const createdAt = norm.createdAt || record.createdAt || record.created_at || item.createdAt || null;

    setSelectedDiagnosisModal({
      item,
      problem,
      severity,
      summary,
      actions,
      causes,
      steps,
      symptoms,
      createdAt,
    });
  }, [diagnostics]);

  /*
  |--------------------------------------------------------------------------
  | SMART PREVENTIVE RECOMMENDATION COMPUTE
  |--------------------------------------------------------------------------
  */

  const recommendations = useMemo(() => {
    if (Array.isArray(allRecommendations) && allRecommendations.length > 0) {
      return allRecommendations;
    }
    return Array.isArray(hookSmartRecommendations) ? hookSmartRecommendations : [];
  }, [allRecommendations, hookSmartRecommendations]);

  const [activeTab, setActiveTab] = useState('all'); // 'all' | 'do_this_now' | 'coming_up_soon' | 'helpful_tips'
  const [expandedCardIds, setExpandedCardIds] = useState(new Set());
  const toggleExpandCard = useCallback(id => {
    setExpandedCardIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  const REC_LAZY_STEP = 10;
  const [visibleRecCount, setVisibleRecCount] = useState(REC_LAZY_STEP);
  const COMPLETED_PAGE_SIZE = 5;
  const [visibleCompletedCount, setVisibleCompletedCount] = useState(COMPLETED_PAGE_SIZE);
  const mainScrollViewRef = useRef(null);

  /*
  |--------------------------------------------------------------------------
  | COMPLETION STATE PERSISTENCE
  |--------------------------------------------------------------------------
  */

  const completedRecommendationIds = useMemo(() => {
    const ids = new Set();
    if (hookCompletedIds instanceof Set) {
      hookCompletedIds.forEach(id => ids.add(id));
    }
    localCompletedIds.forEach(id => ids.add(id));
    return ids;
  }, [hookCompletedIds, localCompletedIds]);

  const triSections = useMemo(
    () => groupRecommendationsByTriSections(recommendations, completedRecommendationIds, vehicleProfile),
    [recommendations, completedRecommendationIds, vehicleProfile],
  );

  const displayedItems = useMemo(() => {
    if (activeTab === 'do_this_now') return triSections.doThisNow;
    if (activeTab === 'coming_up_soon') return triSections.comingUpSoon;
    if (activeTab === 'helpful_tips') return triSections.helpfulTips;
    return recommendations;
  }, [activeTab, triSections, recommendations]);

  const allOrderedItems = useMemo(() => {
    const combined = [
      ...triSections.doThisNow,
      ...triSections.comingUpSoon,
      ...triSections.helpfulTips,
    ];
    return combined.length > 0 ? combined : recommendations;
  }, [triSections, recommendations]);

  const currentTabItems = useMemo(() => {
    if (activeTab === 'do_this_now') return triSections.doThisNow;
    if (activeTab === 'coming_up_soon') return triSections.comingUpSoon;
    if (activeTab === 'helpful_tips') return triSections.helpfulTips;
    return allOrderedItems;
  }, [activeTab, triSections, allOrderedItems]);

  const paginatedRecItems = useMemo(
    () => currentTabItems.slice(0, visibleRecCount),
    [currentTabItems, visibleRecCount],
  );
  const hasMoreRecs = currentTabItems.length > visibleRecCount;

  const handleLoadMoreRecs = useCallback(() => {
    setVisibleRecCount(prev => Math.min(currentTabItems.length, prev + REC_LAZY_STEP));
  }, [currentTabItems.length]);

  const handleTabChange = useCallback(tabKey => {
    setActiveTab(tabKey);
    setVisibleRecCount(REC_LAZY_STEP);
  }, []);

  const isRecommendationCompleted = useCallback(
    itemOrId => {
      if (typeof isRecCompletedHook === 'function') {
        return isRecCompletedHook(itemOrId);
      }
      const id = typeof itemOrId === 'object' ? itemOrId?.id : itemOrId;
      return completedRecommendationIds.has(String(id));
    },
    [isRecCompletedHook, completedRecommendationIds],
  );

  const completeRecommendation = useCallback(
    async item => {
      if (!item) return false;
      let completed = true;
      if (typeof markAsDoneHook === 'function') {
        completed = await markAsDoneHook(item);
      } else {
        const id = item?.id || item;
        setLocalCompletedIds(prev => (prev.includes(id) ? prev : [...prev, id]));
      }
      if (!completed) return false;
      setInspectToast({
        visible: true,
        type: 'success',
        title: 'Marked as Inspected',
        message: `"${item.what_to_do || item.title || 'Recommendation'}" has been marked as inspected.`,
      });
      return true;
    },
    [markAsDoneHook],
  );

  const undoRecommendation = useCallback(
    itemOrId => {
      if (!itemOrId) return;
      if (typeof undoHook === 'function') {
        undoHook(itemOrId);
      } else {
        const id = typeof itemOrId === 'object' ? itemOrId?.id : itemOrId;
        setLocalCompletedIds(prev => prev.filter(itemId => itemId !== id));
      }
      const label =
        typeof itemOrId === 'object'
          ? itemOrId?.what_to_do || itemOrId?.title
          : null;
      setInspectToast({
        visible: true,
        type: 'info',
        title: 'Inspection Undone',
        message: label
          ? `"${label}" was moved back to pending.`
          : 'Recommendation moved back to pending.',
      });
    },
    [undoHook],
  );

  useEffect(() => {
    Animated.timing(itemOpacity, {
      toValue: 1,
      duration: 380,
      useNativeDriver: true,
    }).start();
  }, [itemOpacity]);

  const completedCount = recommendations.filter(recommendation =>
    isRecommendationCompleted(recommendation),
  ).length;

  const progressPercentage = recommendations.length
    ? Math.round((completedCount / recommendations.length) * 100)
    : 0;

  const completedRecommendations = useMemo(
    () => recommendations.filter(recommendation => isRecommendationCompleted(recommendation)),
    [recommendations, isRecommendationCompleted],
  );
  const paginatedCompleted = useMemo(
    () => completedRecommendations.slice(0, visibleCompletedCount),
    [completedRecommendations, visibleCompletedCount],
  );
  const hasMoreCompleted = completedRecommendations.length > visibleCompletedCount;

  const progressWidth = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(progressWidth, {
      toValue: progressPercentage,
      duration: 500,
      useNativeDriver: false,
    }).start();
  }, [progressPercentage, progressWidth]);

  const healthTheme = useMemo(() => {
    if (healthPercentage >= 90) {
      return {
        color: '#10B981',
        bgColor: 'rgba(16, 185, 129, 0.14)',
        borderColor: 'rgba(16, 185, 129, 0.35)',
        glowColor: 'rgba(16, 185, 129, 0.20)',
        label: 'OPTIMAL',
        conditionText: 'Optimal vehicle condition',
      };
    }
    if (healthPercentage >= 80) {
      return {
        color: '#32D583',
        bgColor: 'rgba(50, 213, 131, 0.14)',
        borderColor: 'rgba(50, 213, 131, 0.35)',
        glowColor: 'rgba(50, 213, 131, 0.20)',
        label: 'OPTIMAL',
        conditionText: 'Optimal vehicle condition',
      };
    }
    if (healthPercentage >= 70) {
      return {
        color: '#84CC16',
        bgColor: 'rgba(132, 204, 22, 0.14)',
        borderColor: 'rgba(132, 204, 22, 0.35)',
        glowColor: 'rgba(132, 204, 22, 0.20)',
        label: 'GOOD',
        conditionText: 'Good vehicle condition',
      };
    }
    if (healthPercentage >= 60) {
      return {
        color: '#F5B942',
        bgColor: 'rgba(245, 185, 66, 0.14)',
        borderColor: 'rgba(245, 185, 66, 0.35)',
        glowColor: 'rgba(245, 185, 66, 0.20)',
        label: 'GOOD',
        conditionText: 'Routine maintenance approaching',
      };
    }
    if (healthPercentage >= 40) {
      return {
        color: '#FF7337',
        bgColor: 'rgba(255, 115, 55, 0.14)',
        borderColor: 'rgba(255, 115, 55, 0.35)',
        glowColor: 'rgba(255, 115, 55, 0.20)',
        label: 'ATTENTION',
        conditionText: 'Inspection recommended',
      };
    }
    return {
      color: '#EF4444',
      bgColor: 'rgba(239, 68, 68, 0.14)',
      borderColor: 'rgba(239, 68, 68, 0.35)',
      glowColor: 'rgba(239, 68, 68, 0.20)',
      label: 'CRITICAL',
      conditionText: 'Immediate attention required',
    };
  }, [healthPercentage]);

  const healthBarColor = healthTheme.color;

  const isDark = theme?.name === 'dark' || Boolean(theme?.dark);
  const activeVehiclePhoto =
    vehicleProfile?.photo_uri ||
    vehicleProfile?.photoUri ||
    vehicleProfile?.photo ||
    null;

  const displayHealth = typeof healthPercentage === 'number' ? healthPercentage : 44;

  const displayStatusLabel = (
    healthStatus?.label && healthStatus.label !== 'No maintenance activity yet'
      ? healthStatus.label
      : (typeof healthStatus === 'string' && healthStatus !== 'No maintenance activity yet'
          ? healthStatus
          : (displayHealth >= 80 ? 'Looking good' : 'Needs attention'))
  );

  const vehicleName = getVehicleDisplayName(vehicleProfile, 'Your Vehicle');
  const vehicleDetails = getVehicleDisplayDetails(vehicleProfile, 'Vehicle information').replace('•', '·');
  const vehicleIconName = getVehicleIconName(vehicleProfile);

  const renderRecommendation = ({ item, isLast }) => {
    const completed = isRecommendationCompleted(item.id || item);
    const categoryName = typeof item.category === 'string'
      ? item.category
      : (item.category?.name || 'Routine');

    const isSafety = item.isSafetyCritical || isTaskSafetyCritical(item);
    const isUrgent = isSafety || item.source === 'diagnostic' || item.urgency === 'urgent';
    const dotColor = isUrgent ? BRAND : (isDark ? STUDIO_LIME : '#16A34A');

    const whySuggested = item.why_suggested || item.why_it_matters || item.reason || item.description || (
      item.source === 'diagnostic'
        ? (item.relatedProblem ? `Your previous diagnosis mentioned "${item.relatedProblem}".` : 'Identified during recent vehicle diagnostics.')
        : 'Preventive inspection tailored for your vehicle.'
    );

    const dueShort = isSafety
      ? 'Overdue'
      : item.timing || item.when_due || (item.source === 'diagnostic' ? 'Soon' : 'Routine');

    return (
      <View
        key={item.id}
        style={[
          styles.studioRecRow,
          !isLast && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.border },
        ]}
      >
        <View style={styles.studioRecMetaRow}>
          <View style={styles.studioRecCatWrap}>
            <View style={[styles.studioRecDot, { backgroundColor: dotColor }]} />
            <Text style={[styles.studioRecCatText, { color: isUrgent ? BRAND : theme.textSecondary }]}>
              {categoryName}
            </Text>
          </View>
          <Text style={[styles.studioRecDue, { color: theme.muted }]} numberOfLines={1}>
            {dueShort}
          </Text>
        </View>

        <Text
          style={[
            styles.studioRecTitle,
            { color: completed ? theme.muted : theme.text },
            completed && styles.studioRecDoneTitle,
          ]}
        >
          {item.what_to_do || item.title}
        </Text>

        <Text style={[styles.studioRecBody, { color: theme.textSecondary }]} numberOfLines={3}>
          {whySuggested}
        </Text>

        <View style={styles.studioRecActions}>
          <TouchableOpacity
            activeOpacity={0.76}
            onPress={() => navigation.navigate('MaintenanceGuide', { item })}
          >
            <Text style={[styles.studioGuideActionText, { color: BRAND }]}>
              Inspection guide →
            </Text>
          </TouchableOpacity>

          {completed && !armedIds.has(String(item.id)) ? (
            <TouchableOpacity
              style={[
                styles.studioInspectPill,
                {
                  backgroundColor: isDark ? STUDIO_LIME : '#16A34A',
                },
              ]}
              activeOpacity={0.8}
              onPress={() => undoRecommendation(item)}
            >
              <Text
                includeFontPadding={false}
                style={[
                  styles.studioInspectPillText,
                  { color: STUDIO_INK_DARK },
                ]}
              >
                Inspected ✓
              </Text>
            </TouchableOpacity>
          ) : (
            <FuseButton
              label="Mark inspected"
              undoLabel="Undo"
              doneLabel="Inspected"
              showIcon={false}
              size="sm"
              radius={18}
              undoWindow={3500}
              fuse="bottom"
              fuseThickness={1.8}
              color={theme.text}
              background={theme.subtleFill}
              fuseColor={isDark ? STUDIO_LIME : '#16A34A'}
              commitOn="fuseEnd"
              settle="stay"
              onPhaseChange={nextPhase => {
                const key = String(item.id);
                setArmedIds(prev => {
                  const next = new Set(prev);
                  if (nextPhase === 'armed') next.add(key);
                  else next.delete(key);
                  return next;
                });
              }}
              onCommit={() => completeRecommendation(item)}
            />
          )}
        </View>
      </View>
    );
  };

  if (showSkeleton) {
    return (
      <SafeAreaView
        style={[
          styles.container,
          {
            backgroundColor: theme.background,
          },
        ]}
      >
        <SkeletonLoader variant="smartTips" />
      </SafeAreaView>
    );
  }

  if (!vehicleProfile) {
    return (
      <SafeAreaView
        style={[
          styles.container,
          {
            backgroundColor: theme.background,
          },
        ]}
      >
        <View style={styles.emptyContainer}>
          <Text
            style={[
              styles.emptyTitle,
              {
                color: theme.text,
              },
            ]}
          >
            No vehicle selected
          </Text>
          <Text
            style={[
              styles.emptySubtitle,
              {
                color: theme.textSecondary,
              },
            ]}
          >
            Add a vehicle to receive personalized maintenance recommendations.
          </Text>
          <TouchableOpacity
            style={[
              styles.emptyButton,
              {
                backgroundColor: theme.accent,
              },
            ]}
            onPress={() => navigation.navigate('Vehicles')}
            accessibilityRole="button"
          >
            <Text style={styles.emptyButtonText}>Add Vehicle</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const allCompleted = completedCount === recommendations.length;

  return (
    <SafeAreaView
      style={[
        styles.container,
        {
          backgroundColor: theme.background,
        },
      ]}
      edges={['top']}
    >
      <ScrollView
        ref={mainScrollViewRef}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.studioScrollContent}
      >
        {/* 1. OPEN SPLIT HEADER WITH REV WRENCH MASCOT */}
        <SplitScreenHeader
          onBack={() => navigation.goBack()}
          topLabel="Smart"
          bottomLabel="recommendations"
          rightContent={
            <RevMascot
              pose="wrench"
              size={34}
            />
          }
        />

        {/* 2. OPEN-CANVAS INSPECTION PROGRESS BAR */}
        <View style={styles.studioProgressBlock}>
          <View style={styles.studioProgressHead}>
            <Text style={[styles.studioProgressLabel, { color: theme.text }]}>
              Inspection progress
            </Text>
            <Text style={[styles.studioProgressCount, { color: theme.textSecondary }]}>
              {completedCount} of {recommendations.length}
            </Text>
          </View>

          <View
            style={[
              styles.studioProgressTrack,
              { backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(16,16,20,0.08)' },
            ]}
          >
            <Animated.View
              style={[
                styles.studioProgressFill,
                {
                  backgroundColor: BRAND,
                  width: progressWidth.interpolate({
                    inputRange: [0, 100],
                    outputRange: ['0%', '100%'],
                  }),
                },
              ]}
            />
          </View>
        </View>

        {/* 3. BORDERLESS FILTER PILLS */}
        {recommendations.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.studioFiltersRow}
          >
            {[
              { id: 'all', label: 'All' },
              { id: 'do_this_now', label: 'Do Now' },
              { id: 'coming_up_soon', label: 'Coming Soon' },
              { id: 'helpful_tips', label: 'Helpful Tips' },
            ].map(tab => {
              const isAct = activeTab === tab.id;
              return (
                <TouchableOpacity
                  key={tab.id}
                  style={[
                    styles.studioFilterPill,
                    {
                      backgroundColor: isAct
                        ? (isDark ? STUDIO_PAPER : BRAND)
                        : theme.subtleFill,
                    },
                  ]}
                  onPress={() => handleTabChange(tab.id)}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[
                      styles.studioFilterText,
                      {
                        color: isAct
                          ? (isDark ? STUDIO_INK_DARK : '#FFFFFF')
                          : theme.textSecondary,
                      },
                    ]}
                  >
                    {tab.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        ) : null}

        {/* 4. OPEN HAIRLINE EDITORIAL RECOMMENDATION LIST */}
        <View style={styles.studioRecSection}>
          {currentTabItems.length === 0 ? (
            <View style={styles.studioEmptyBox}>
              <RevMascot pose="clear" size={44} />
              <Text style={[styles.studioEmptyText, { color: theme.textSecondary }]}>
                No pending items in this category. Everything is up to date.
              </Text>
            </View>
          ) : (
            <View
              style={[
                styles.studioRecList,
                { borderTopColor: theme.border, borderBottomColor: theme.border },
              ]}
            >
              {paginatedRecItems.map((item, idx) =>
                renderRecommendation({
                  item,
                  isLast: idx === paginatedRecItems.length - 1,
                }),
              )}
            </View>
          )}

          {/* LAZY LOAD FOOTER */}
          {currentTabItems.length > REC_LAZY_STEP && (
            <View style={[styles.paginationContainer, { borderTopColor: theme.border }]}>
              <Text style={[styles.paginationSummary, { color: theme.textSecondary }]}>
                Showing {Math.min(visibleRecCount, currentTabItems.length)} of {currentTabItems.length} recommendations
              </Text>
              {hasMoreRecs ? (
                <TouchableOpacity
                  style={[
                    styles.pageNavButton,
                    { backgroundColor: theme.subtleFill, alignSelf: 'center', paddingHorizontal: 18 },
                  ]}
                  activeOpacity={0.8}
                  onPress={handleLoadMoreRecs}
                >
                  <Text style={[styles.pageNavButtonText, { color: theme.text }]}>
                    Load more ({currentTabItems.length - visibleRecCount} left)
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
          )}
        </View>

        {completedRecommendations.length > 0 ? (
          <View style={styles.studioRecSection}>
            <View style={styles.studioSectionHead}>
              <Text style={[styles.studioProgressLabel, { color: theme.text }]}>
                Completed recommendations
              </Text>
              <Text style={[styles.studioProgressCount, { color: theme.textSecondary }]}>
                {completedRecommendations.length}
              </Text>
            </View>
            <View
              style={[
                styles.studioRecList,
                { borderTopColor: theme.border, borderBottomColor: theme.border },
              ]}
            >
              {paginatedCompleted.map((item, index) => (
                <View
                  key={String(item.id || item.title || index)}
                  style={[
                    styles.studioRecRow,
                    index < paginatedCompleted.length - 1 && {
                      borderBottomWidth: StyleSheet.hairlineWidth,
                      borderBottomColor: theme.border,
                    },
                  ]}
                >
                  <Text style={[styles.studioRecTitle, { color: theme.text }]}>
                    {item.what_to_do || item.title || 'Maintenance recommendation'}
                  </Text>
                  <View style={styles.studioRecActions}>
                    <Text style={[styles.studioRecDue, { color: theme.textSecondary }]}>
                      Marked as inspected
                    </Text>
                    <TouchableOpacity
                      accessibilityRole="button"
                      accessibilityLabel={`Undo ${item.what_to_do || item.title || 'completed recommendation'}`}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      activeOpacity={0.76}
                      onPress={() => undoRecommendation(item)}
                    >
                      <Text style={[styles.studioGuideActionText, { color: BRAND }]}>Undo</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </View>

            {completedRecommendations.length > COMPLETED_PAGE_SIZE ? (
              <View style={styles.completedPaginationFooter}>
                <Text style={[styles.paginationSummary, { color: theme.textSecondary }]}>
                  Showing {paginatedCompleted.length} of {completedRecommendations.length}
                </Text>
                <TouchableOpacity
                  style={[
                    styles.pageNavButton,
                    { backgroundColor: theme.subtleFill, paddingHorizontal: 18 },
                  ]}
                  activeOpacity={0.8}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  onPress={() =>
                    setVisibleCompletedCount(prev =>
                      hasMoreCompleted
                        ? Math.min(completedRecommendations.length, prev + COMPLETED_PAGE_SIZE)
                        : COMPLETED_PAGE_SIZE,
                    )
                  }
                >
                  <Text
                    style={[
                      styles.pageNavButtonText,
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

        {/* FOOTER NOTE */}
        <View style={styles.footerNoteRow}>
          <Icon name="auto-awesome" size={14} color={BRAND} />
          <Text style={[styles.footerNoteText, { color: theme.textSecondary }]}>
            Tailored to your vehicle, recent diagnostics and completed maintenance.
          </Text>
        </View>
      </ScrollView>

      {/* FULL DIAGNOSIS DETAILS MODAL */}
      <Modal
        visible={Boolean(selectedDiagnosisModal)}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedDiagnosisModal(null)}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity
            style={styles.modalBackdrop}
            activeOpacity={1}
            onPress={() => setSelectedDiagnosisModal(null)}
          />
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: isDark ? '#141419' : '#FFFFFF',
                borderColor: theme.border,
              },
            ]}
          >
            {/* Header */}
            <View style={[styles.modalHeader, { borderBottomColor: theme.border }]}>
              <View style={styles.modalHeaderLeft}>
                <Text style={[styles.modalTitle, { color: theme.text }]}>Diagnosis Report</Text>
                <Text style={[styles.modalSubtitle, { color: theme.textSecondary }]}>
                  {vehicleName}
                </Text>
              </View>
              <TouchableOpacity
                style={[styles.modalCloseBtn, { backgroundColor: isDark ? '#1E1E25' : '#F3F4F6' }]}
                onPress={() => setSelectedDiagnosisModal(null)}
                accessibilityLabel="Close diagnosis report"
              >
                <Icon name="close" size={18} color={theme.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.modalScrollContent}
            >
              {selectedDiagnosisModal && (
                <>
                  {/* Severity Badge & Problem Title */}
                  <View style={styles.modalProblemSection}>
                    <View
                      style={[
                        styles.severityBadge,
                        {
                          backgroundColor:
                            selectedDiagnosisModal.severity.includes('crit') ||
                            selectedDiagnosisModal.severity.includes('high') ||
                            selectedDiagnosisModal.severity.includes('urg')
                              ? 'rgba(255, 90, 95, 0.16)'
                              : 'rgba(255, 93, 46, 0.16)',
                          borderColor:
                            selectedDiagnosisModal.severity.includes('crit') ||
                            selectedDiagnosisModal.severity.includes('high') ||
                            selectedDiagnosisModal.severity.includes('urg')
                              ? '#FF5A5F'
                              : theme.accent,
                        },
                      ]}
                    >
                      <Icon
                        name={
                          selectedDiagnosisModal.severity.includes('crit') ||
                          selectedDiagnosisModal.severity.includes('high') ||
                          selectedDiagnosisModal.severity.includes('urg')
                            ? 'warning'
                            : 'error-outline'
                        }
                        size={14}
                        color={
                          selectedDiagnosisModal.severity.includes('crit') ||
                          selectedDiagnosisModal.severity.includes('high') ||
                          selectedDiagnosisModal.severity.includes('urg')
                            ? '#FF5A5F'
                            : theme.accent
                        }
                      />
                      <Text
                        style={[
                          styles.severityBadgeText,
                          {
                            color:
                              selectedDiagnosisModal.severity.includes('crit') ||
                              selectedDiagnosisModal.severity.includes('high') ||
                              selectedDiagnosisModal.severity.includes('urg')
                                ? '#FF5A5F'
                                : theme.accent,
                          },
                        ]}
                      >
                        {selectedDiagnosisModal.severity.toUpperCase()} PRIORITY
                      </Text>
                    </View>

                    <Text style={[styles.modalProblemTitle, { color: theme.text }]}>
                      {selectedDiagnosisModal.problem}
                    </Text>

                    {selectedDiagnosisModal.createdAt && (
                      <Text style={[styles.modalDateText, { color: theme.textSecondary }]}>
                        Diagnosed on {new Date(selectedDiagnosisModal.createdAt).toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </Text>
                    )}
                  </View>

                  {/* Summary / Analysis */}
                  {Boolean(selectedDiagnosisModal.summary) && (
                    <View style={[styles.modalSectionCard, { backgroundColor: isDark ? '#1B1B21' : '#F4F5F7' }]}>
                      <View style={styles.modalSectionHeaderRow}>
                        <Icon name="description" size={16} color={theme.accent} />
                        <Text style={[styles.modalSectionHeading, { color: theme.text }]}>Summary & Analysis</Text>
                      </View>
                      <Text style={[styles.modalBodyText, { color: theme.textSecondary }]}>
                        {selectedDiagnosisModal.summary}
                      </Text>
                    </View>
                  )}

                  {/* Symptoms */}
                  {selectedDiagnosisModal.symptoms.length > 0 && (
                    <View style={[styles.modalSectionCard, { backgroundColor: isDark ? '#1B1B21' : '#F4F5F7' }]}>
                      <View style={styles.modalSectionHeaderRow}>
                        <Icon name="hearing" size={16} color="#F59E0B" />
                        <Text style={[styles.modalSectionHeading, { color: theme.text }]}>Symptoms Observed</Text>
                      </View>
                      {selectedDiagnosisModal.symptoms.map((symptom, idx) => (
                        <View key={idx} style={styles.bulletItemRow}>
                          <View style={[styles.bulletDot, { backgroundColor: '#F59E0B' }]} />
                          <Text style={[styles.bulletText, { color: theme.text }]}>{symptom}</Text>
                        </View>
                      ))}
                    </View>
                  )}

                  {/* Possible Causes */}
                  {selectedDiagnosisModal.causes.length > 0 && (
                    <View style={[styles.modalSectionCard, { backgroundColor: isDark ? '#1B1B21' : '#F4F5F7' }]}>
                      <View style={styles.modalSectionHeaderRow}>
                        <Icon name="search" size={16} color="#38BDF8" />
                        <Text style={[styles.modalSectionHeading, { color: theme.text }]}>Possible Causes</Text>
                      </View>
                      {selectedDiagnosisModal.causes.map((cause, idx) => (
                        <View key={idx} style={styles.bulletItemRow}>
                          <View style={[styles.bulletDot, { backgroundColor: '#38BDF8' }]} />
                          <Text style={[styles.bulletText, { color: theme.text }]}>{cause}</Text>
                        </View>
                      ))}
                    </View>
                  )}

                  {/* Recommended Actions */}
                  {selectedDiagnosisModal.actions.length > 0 && (
                    <View style={[styles.modalSectionCard, { backgroundColor: isDark ? '#1B1B21' : '#F4F5F7' }]}>
                      <View style={styles.modalSectionHeaderRow}>
                        <Icon name="check-circle-outline" size={16} color="#32D583" />
                        <Text style={[styles.modalSectionHeading, { color: theme.text }]}>Recommended Actions</Text>
                      </View>
                      {selectedDiagnosisModal.actions.map((act, idx) => (
                        <View key={idx} style={styles.stepItemRow}>
                          <View style={[styles.stepNumberBadge, { backgroundColor: 'rgba(50, 213, 131, 0.16)' }]}>
                            <Text style={[styles.stepNumberText, { color: '#32D583' }]}>{idx + 1}</Text>
                          </View>
                          <Text style={[styles.stepText, { color: theme.text }]}>{act}</Text>
                        </View>
                      ))}
                    </View>
                  )}

                  {/* Troubleshooting Steps */}
                  {selectedDiagnosisModal.steps.length > 0 && (
                    <View style={[styles.modalSectionCard, { backgroundColor: isDark ? '#1B1B21' : '#F4F5F7' }]}>
                      <View style={styles.modalSectionHeaderRow}>
                        <Icon name="build" size={16} color={theme.accent} />
                        <Text style={[styles.modalSectionHeading, { color: theme.text }]}>Troubleshooting Steps</Text>
                      </View>
                      {selectedDiagnosisModal.steps.map((step, idx) => (
                        <View key={idx} style={styles.stepItemRow}>
                          <View style={[styles.stepNumberBadge, { backgroundColor: theme.accentSoft }]}>
                            <Text style={[styles.stepNumberText, { color: theme.accent }]}>{idx + 1}</Text>
                          </View>
                          <Text style={[styles.stepText, { color: theme.text }]}>{step}</Text>
                        </View>
                      ))}
                    </View>
                  )}

                  {/* Action buttons */}
                  <View style={styles.modalActionsContainer}>
                    <TouchableOpacity
                      style={[styles.modalActionGuide, { backgroundColor: BRAND, borderRadius: 999 }]}
                      activeOpacity={0.85}
                      onPress={() => {
                        const targetItem = selectedDiagnosisModal.item;
                        setSelectedDiagnosisModal(null);
                        navigation.navigate('MaintenanceGuide', { item: targetItem });
                      }}
                    >
                      <Icon name="menu-book" size={18} color={STUDIO_INK_DARK} />
                      <Text style={[styles.modalActionGuideText, { color: STUDIO_INK_DARK }]}>Open Step-by-Step DIY Guide</Text>
                      <Icon name="arrow-forward" size={16} color={STUDIO_INK_DARK} />
                    </TouchableOpacity>

                    <View style={styles.modalActionsRow}>
                      <TouchableOpacity
                        style={[styles.modalActionPrimary, { backgroundColor: isDark ? '#1E1E25' : '#F3F4F6', borderRadius: 999 }]}
                        activeOpacity={0.85}
                        onPress={() => {
                          const problemText = selectedDiagnosisModal.problem;
                          setSelectedDiagnosisModal(null);
                          navigation.navigate('AskVehiCare', {
                            initialPrompt: `I need advice regarding: ${problemText}`,
                          });
                        }}
                      >
                        <Icon name="auto-awesome" size={16} color={BRAND} />
                        <Text style={[styles.modalActionPrimaryText, { color: theme.text }]}>Ask Revy</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[styles.modalActionSecondary, { backgroundColor: isDark ? '#1E1E25' : '#F3F4F6', borderWidth: 0, borderRadius: 999 }]}
                        activeOpacity={0.8}
                        onPress={() => {
                          setSelectedDiagnosisModal(null);
                          navigation.navigate('RepairShops');
                        }}
                      >
                        <Icon name="place" size={16} color={theme.text} />
                        <Text style={[styles.modalActionSecondaryText, { color: theme.text }]}>Repair Shops</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
      <CustomToast
        visible={inspectToast.visible}
        type={inspectToast.type}
        title={inspectToast.title}
        message={inspectToast.message}
        onHide={() => setInspectToast(prev => ({ ...prev, visible: false }))}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: 18,
    paddingBottom: 28,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 14,
    marginTop: 12,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  emptyTitle: {
    fontFamily: 'Inter_24pt-Bold',
    fontSize: 20,
    marginBottom: 10,
  },
  emptySubtitle: {
    fontFamily: 'Inter-Regular',
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
    marginBottom: 20,
  },
  emptyButton: {
    borderRadius: 20,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  emptyButtonText: {
    fontFamily: 'Inter-SemiBold',
    color: '#FFF',
    fontSize: 13,
  },
  screenHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconBtn: {
    width: 42,
    height: 42,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyebrow: {
    fontFamily: 'Inter-Bold',
    fontSize: 10,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  screenTitle: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 22,
    letterSpacing: -0.4,
  },

  /* COMPACT VEHICLE CARD (Identical to MaintenanceScreen) */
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
    color: '#FF5D2E',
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

  /* FOOTER NOTE */
  footerNoteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 14,
    marginBottom: 36,
    paddingHorizontal: 20,
  },
  footerNoteText: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 11,
    textAlign: 'center',
    flex: 1,
  },

  /* PAGINATION */
  paginationContainer: {
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
  },
  paginationSummary: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 11.5,
  },
  paginationControls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  pageNavButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    gap: 4,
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
    minWidth: 32,
    height: 32,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  pagePillText: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 12,
  },

  /* MODAL STYLES */
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
  },
  modalBackdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  modalCard: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: '88%',
    paddingBottom: 24,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  modalHeaderLeft: {
    flex: 1,
  },
  modalTitle: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 18,
  },
  modalSubtitle: {
    fontFamily: 'Inter-Regular',
    fontSize: 12,
    marginTop: 2,
  },
  modalCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalScrollContent: {
    padding: 20,
    gap: 14,
  },
  modalProblemSection: {
    marginBottom: 4,
  },
  severityBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    marginBottom: 8,
  },
  severityBadgeText: {
    fontFamily: 'Inter-Bold',
    fontSize: 10,
    letterSpacing: 0.5,
  },
  modalProblemTitle: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 18,
    lineHeight: 24,
  },
  modalDateText: {
    fontFamily: 'Inter-Regular',
    fontSize: 11,
    marginTop: 4,
  },
  modalSectionCard: {
    borderRadius: 18,
    padding: 15,
  },
  modalSectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  modalSectionHeading: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 13.5,
  },
  modalBodyText: {
    fontFamily: 'Inter-Regular',
    fontSize: 12.5,
    lineHeight: 18,
  },
  bulletItemRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginTop: 6,
  },
  bulletDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 6,
  },
  bulletText: {
    fontFamily: 'Inter-Regular',
    fontSize: 12,
    lineHeight: 18,
    flex: 1,
  },
  stepItemRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginTop: 8,
  },
  stepNumberBadge: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  stepNumberText: {
    fontFamily: 'Inter-Bold',
    fontSize: 10.5,
  },
  stepText: {
    fontFamily: 'Inter-Regular',
    fontSize: 12,
    lineHeight: 18,
    flex: 1,
  },
  viewGuideButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 10,
    marginBottom: 4,
  },
  viewGuideButtonLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  viewGuideButtonText: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 12.5,
  },
  modalActionsContainer: {
    marginTop: 10,
    gap: 8,
  },
  modalActionGuide: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 12,
  },
  modalActionGuideText: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 13.5,
    color: '#FFFFFF',
  },
  modalActionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  modalActionPrimary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 12,
  },
  modalActionPrimaryText: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 13,
    color: '#FFFFFF',
  },
  modalActionSecondary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 12,
    borderWidth: 1,
  },
  modalActionSecondaryText: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 13,
  },
  tabFilterRow: {
    flexDirection: 'row',
    gap: 8,
    marginVertical: 14,
    flexWrap: 'wrap',
  },
  tabFilterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
  },
  tabFilterText: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 12,
  },
  tabFilterCount: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 10,
  },
  triSectionHeader: {
    flexDirection: 'column',
    gap: 4,
    marginBottom: 12,
    marginTop: 8,
  },
  triSectionBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
  },
  triSectionBadgeText: {
    fontFamily: 'Inter-Bold',
    fontSize: 11,
    letterSpacing: 0.5,
  },
  triSectionSubtitle: {
    fontFamily: 'Inter-Regular',
    fontSize: 12,
    marginTop: 2,
    marginLeft: 2,
  },
  // ── Dark Minimalist Studio Styles ──
  studioScrollContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 136,
  },
  studioSectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  completedPaginationFooter: {
    marginTop: 14,
    alignItems: 'center',
    gap: 10,
  },
  studioProgressBlock: {
    marginTop: 6,
    marginBottom: 20,
  },
  studioProgressHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  studioProgressLabel: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 12.5,
  },
  studioProgressCount: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  studioProgressTrack: {
    height: 6,
    borderRadius: 999,
    overflow: 'hidden',
  },
  studioProgressFill: {
    height: '100%',
    borderRadius: 999,
  },
  studioFiltersRow: {
    flexDirection: 'row',
    gap: 8,
    paddingBottom: 18,
  },
  studioFilterPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  studioFilterText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 12,
  },
  studioRecSection: {
    marginBottom: 14,
  },
  studioRecList: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  studioRecRow: {
    paddingVertical: 16,
  },
  studioRecMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
    gap: 10,
  },
  studioRecCatWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  studioRecDot: {
    width: 6.5,
    height: 6.5,
    borderRadius: 3.25,
  },
  studioRecCatText: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 11.5,
  },
  studioRecDue: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 11,
    flexShrink: 1,
    textAlign: 'right',
  },
  studioRecTitle: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 15,
    lineHeight: 21,
    letterSpacing: -0.2,
  },
  studioRecDoneTitle: {
    textDecorationLine: 'line-through',
  },
  studioRecBody: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12.5,
    lineHeight: 18.5,
    marginTop: 6,
  },
  studioRecActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  studioGuideActionText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 12.5,
  },
  studioInspectPill: {
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: 999,
  },
  studioInspectPillText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 11.5,
  },
  studioEmptyBox: {
    alignItems: 'center',
    paddingVertical: 32,
    gap: 12,
  },
  studioEmptyText: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 13,
    textAlign: 'center',
  },
});

export default SmartRecommendationsScreen;
