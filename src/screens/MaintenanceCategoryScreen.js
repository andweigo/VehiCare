import React, { useMemo, useState } from 'react';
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

import FuseButton from '../components/FuseButton';
import RevMascot from '../components/RevMascot';
import SkeletonLoader, { useScreenSkeleton } from '../components/SkeletonLoader';
import SplitScreenHeader from '../components/SplitScreenHeader';
import useMaintenanceRecommendations from '../hooks/useMaintenanceRecommendations';
import {
  BRAND,
  STUDIO_INK_DARK,
  STUDIO_LIME,
  STUDIO_PAPER,
} from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import { mapItemToCategoryId } from '../utils/maintenanceUtils';
import {
  getVehicleDisplayDetails,
  getVehicleDisplayName,
} from '../utils/vehicleDisplay';

const MaintenanceCategoryScreen = ({ route, navigation }) => {
  const { theme } = useTheme();
  const isDark = theme?.name === 'dark';
  const { categoryId, categoryName, categoryIcon } = route.params || {};

  const {
    vehicleProfile,
    allRecommendations,
    groupedCategories,
    loading,
    markAsDone,
    undo,
  } = useMaintenanceRecommendations();
  const showSkeleton = useScreenSkeleton(
    loading,
    `MaintenanceCategory:${categoryId || 'default'}`,
  );

  const activeCategory = useMemo(() => {
    if (Array.isArray(groupedCategories)) {
      const match = groupedCategories.find((c) => c.id === categoryId);
      if (match) return match;
    }

    return {
      id: categoryId || 'general',
      name: categoryName || 'Category Details',
      icon: categoryIcon || 'build',
      itemCount: 0,
      todoItems: [],
      historyItems: [],
      diagnosticItems: [],
      statusBadge: 'Up to date',
      statusColor: STUDIO_LIME,
    };
  }, [groupedCategories, categoryId, categoryName, categoryIcon]);

  const categoryTodoItems = useMemo(() => {
    if (Array.isArray(activeCategory?.todoItems)) {
      return activeCategory.todoItems;
    }
    return allRecommendations.filter(
      (item) => mapItemToCategoryId(item) === categoryId,
    );
  }, [activeCategory, allRecommendations, categoryId]);

  const LAZY_STEP = 10;
  const [visibleTodoCount, setVisibleTodoCount] = useState(LAZY_STEP);
  const paginatedTodoItems = useMemo(
    () => categoryTodoItems.slice(0, visibleTodoCount),
    [categoryTodoItems, visibleTodoCount],
  );
  const hasMoreTodos = categoryTodoItems.length > visibleTodoCount;

  const categoryHistoryItems = useMemo(
    () =>
      Array.isArray(activeCategory?.historyItems)
        ? activeCategory.historyItems
        : [],
    [activeCategory],
  );
  const COMPLETED_PAGE_SIZE = 5;
  const [visibleCompletedCount, setVisibleCompletedCount] = useState(COMPLETED_PAGE_SIZE);
  const paginatedCompletedItems = useMemo(
    () => categoryHistoryItems.slice(0, visibleCompletedCount),
    [categoryHistoryItems, visibleCompletedCount],
  );
  const hasMoreCompleted = categoryHistoryItems.length > visibleCompletedCount;

  const diagnosticItems = useMemo(
    () => categoryTodoItems.filter((item) => item.source === 'diagnostic'),
    [categoryTodoItems],
  );
  const hasDiagnosticItems = diagnosticItems.length > 0;
  const primaryDiagnostic = diagnosticItems.find((item) => item.relatedProblem);

  const urgentCount = useMemo(
    () => categoryTodoItems.filter((item) => item.priority === 'Urgent').length,
    [categoryTodoItems],
  );
  const importantCount = useMemo(
    () =>
      categoryTodoItems.filter((item) => item.priority === 'Important').length,
    [categoryTodoItems],
  );

  const getPriorityMeta = (priority) => {
    if (priority === 'Urgent') {
      return { label: 'URGENT', color: '#EF4444' };
    }
    if (priority === 'Important') {
      return { label: 'IMPORTANT', color: BRAND };
    }
    return { label: 'ROUTINE', color: theme.muted };
  };

  if (showSkeleton) {
    return (
      <SafeAreaView
        style={[styles.container, { backgroundColor: theme.background }]}
        edges={['top']}
      >
        <StatusBar
          barStyle={isDark ? 'light-content' : 'dark-content'}
          backgroundColor={theme.background}
        />
        <SkeletonLoader variant="maintenanceCategory" />
      </SafeAreaView>
    );
  }

  const limeColor = isDark ? STUDIO_LIME : '#16A34A';
  const paperBg = isDark ? STUDIO_PAPER : '#101014';
  const paperInk = isDark ? STUDIO_INK_DARK : '#FFFFFF';
  const vehicleName = getVehicleDisplayName(vehicleProfile, 'Your Vehicle');
  const vehicleSub = getVehicleDisplayDetails(vehicleProfile, '');

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: theme.background }]}
      edges={['top']}
    >
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={theme.background}
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <SplitScreenHeader
          onBack={() => navigation.goBack()}
          topLabel={vehicleName}
          bottomLabel={activeCategory.name}
        />

        {/* Quiet subtitle */}
        <Text style={[styles.introSub, { color: theme.textSecondary }]}>
          {hasDiagnosticItems
            ? 'Prioritized actions linked to your recent Revy diagnosis.'
            : vehicleSub
            ? `Recommended upkeep for ${vehicleSub}.`
            : 'Recommended upkeep tailored for your active vehicle.'}
        </Text>

        {/* Open Hairline 3-Metric Strip */}
        <View
          style={[
            styles.statsStrip,
            {
              borderTopColor: theme.border,
              borderBottomColor: theme.border,
            },
          ]}
        >
          <View style={styles.statCell}>
            <Text style={[styles.statLabel, { color: theme.muted }]}>
              PENDING
            </Text>
            <Text style={[styles.statValue, { color: theme.text }]}>
              {categoryTodoItems.length}
            </Text>
          </View>
          <View style={[styles.statDivider, { backgroundColor: theme.border }]} />
          <View style={styles.statCell}>
            <Text style={[styles.statLabel, { color: theme.muted }]}>
              URGENT
            </Text>
            <Text
              style={[
                styles.statValue,
                { color: urgentCount > 0 ? '#EF4444' : theme.text },
              ]}
            >
              {urgentCount}
            </Text>
          </View>
          <View style={[styles.statDivider, { backgroundColor: theme.border }]} />
          <View style={styles.statCell}>
            <Text style={[styles.statLabel, { color: theme.muted }]}>
              IMPORTANT
            </Text>
            <Text
              style={[
                styles.statValue,
                { color: importantCount > 0 ? BRAND : theme.text },
              ]}
            >
              {importantCount}
            </Text>
          </View>
        </View>

        {/* Subtle Revy Diagnostic Context Strip (if linked) */}
        {hasDiagnosticItems && (
          <TouchableOpacity
            style={[
              styles.insightStrip,
              {
                backgroundColor: theme.surface,
              },
            ]}
            activeOpacity={0.8}
            onPress={() => navigation.navigate('History')}
          >
            <View style={{ flex: 1 }}>
              <Text style={[styles.insightEyebrow, { color: BRAND }]}>
                FROM REVY DIAGNOSIS
              </Text>
              <Text
                style={[styles.insightText, { color: theme.text }]}
                numberOfLines={2}
              >
                {primaryDiagnostic?.relatedProblem
                  ? `"${primaryDiagnostic.relatedProblem}"`
                  : 'Generated from your recent vehicle symptom history.'}
              </Text>
            </View>
            <Icon name="chevron-right" size={18} color={theme.muted} />
          </TouchableOpacity>
        )}

        {/* Recommended Actions Section */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>
            Action items
          </Text>
          <Text style={[styles.sectionCount, { color: theme.muted }]}>
            {categoryTodoItems.length} open
          </Text>
        </View>

        {categoryTodoItems.length === 0 ? (
          <View style={styles.emptyWrap}>
            <RevMascot pose="clear" size={68} />
            <Text style={[styles.emptyTitle, { color: theme.text }]}>
              All caught up
            </Text>
            <Text style={[styles.emptySub, { color: theme.textSecondary }]}>
              No pending maintenance items for {activeCategory.name}. Revy will flag new tasks automatically when needed.
            </Text>
          </View>
        ) : (
          paginatedTodoItems.map((item) => {
            const prio = getPriorityMeta(item.priority);
            const isDiagnostic = item.source === 'diagnostic';
            const eyebrowParts = [
              item.source_label
                ? item.source_label.toUpperCase()
                : isDiagnostic
                ? 'REVY DIAGNOSTIC'
                : 'ROUTINE',
              prio.label,
              item.isResolved ? 'RESOLVED' : null,
            ].filter(Boolean);

            return (
              <View
                key={item.id}
                style={[
                  styles.taskRow,
                  { borderBottomColor: theme.border },
                ]}
              >
                <View style={styles.taskTopLine}>
                  <Text
                    style={[
                      styles.taskEyebrow,
                      { color: isDiagnostic ? BRAND : prio.color },
                    ]}
                    numberOfLines={1}
                  >
                    {eyebrowParts.join(' · ')}
                  </Text>
                </View>

                <Text style={[styles.taskTitle, { color: theme.text }]}>
                  {item.title}
                </Text>

                {isDiagnostic && item.relatedProblem ? (
                  <Text
                    style={[styles.taskRelated, { color: theme.textSecondary }]}
                    numberOfLines={1}
                  >
                    Symptom: {item.relatedProblem}
                  </Text>
                ) : null}

                {item.description ? (
                  <Text
                    style={[styles.taskDesc, { color: theme.textSecondary }]}
                  >
                    {item.description}
                  </Text>
                ) : null}

                <View style={styles.taskActions}>
                  <TouchableOpacity
                    style={[
                      styles.guidePill,
                      { backgroundColor: theme.surface },
                    ]}
                    activeOpacity={0.8}
                    onPress={() =>
                      navigation.navigate('MaintenanceGuide', { item })
                    }
                  >
                    <Text style={[styles.guidePillText, { color: theme.text }]}>
                      Step-by-step guide
                    </Text>
                    <Icon name="arrow-forward" size={14} color={theme.text} />
                  </TouchableOpacity>

                  <FuseButton
                    key={String(item.id || item.title)}
                    label="Mark done"
                    undoLabel="Undo"
                    doneLabel="Done"
                    showIcon={false}
                    size="sm"
                    radius={18}
                    undoWindow={3500}
                    fuse="outline"
                    fuseThickness={1.8}
                    color={paperInk}
                    background={paperBg}
                    fuseColor={isDark ? STUDIO_LIME : '#16A34A'}
                    commitOn="fuseEnd"
                    settle="stay"
                    onCommit={() => markAsDone(item)}
                  />
                </View>
              </View>
            );
          })
        )}

        {/* Lazy Loading Footer */}
        {categoryTodoItems.length > LAZY_STEP && (
          <View style={styles.paginationWrap}>
            <Text style={[styles.paginationInfo, { color: theme.muted }]}>
              Showing {Math.min(visibleTodoCount, categoryTodoItems.length)} of{' '}
              {categoryTodoItems.length}
            </Text>
            {hasMoreTodos ? (
              <TouchableOpacity
                style={[styles.pageBtn, { backgroundColor: theme.surface, paddingHorizontal: 14, width: 'auto' }]}
                activeOpacity={0.8}
                onPress={() =>
                  setVisibleTodoCount((c) => Math.min(categoryTodoItems.length, c + LAZY_STEP))
                }
              >
                <Text style={[styles.pageNumText, { color: theme.text }]}>
                  Load more ({categoryTodoItems.length - visibleTodoCount} left)
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
        )}

        {/* Completed History */}
        {categoryHistoryItems.length > 0 && (
          <View style={styles.completedSection}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: theme.text }]}>
                Completed
              </Text>
              <Text style={[styles.sectionCount, { color: theme.muted }]}>
                {categoryHistoryItems.length}
              </Text>
            </View>

            {paginatedCompletedItems.map((item) => (
              <View
                key={item.id}
                style={[
                  styles.completedRow,
                  { borderBottomColor: theme.border },
                ]}
              >
                <Icon
                  name="check-circle"
                  size={18}
                  color={limeColor}
                  style={{ marginTop: 1 }}
                />
                <View style={styles.completedTextCol}>
                  <Text
                    style={[styles.completedTitle, { color: theme.text }]}
                    numberOfLines={2}
                  >
                    {item.title}
                  </Text>
                  <Text
                    style={[styles.completedSub, { color: theme.textSecondary }]}
                    numberOfLines={1}
                  >
                    {item.relatedProblem
                      ? `From: ${item.relatedProblem}`
                      : 'Completed maintenance'}
                  </Text>
                </View>

                <TouchableOpacity
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  activeOpacity={0.72}
                  onPress={() => undo(item)}
                >
                  <Text style={[styles.undoText, { color: BRAND }]}>Undo</Text>
                </TouchableOpacity>
              </View>
            ))}

            {categoryHistoryItems.length > COMPLETED_PAGE_SIZE && (
              <View style={styles.paginationWrap}>
                <Text style={[styles.paginationInfo, { color: theme.muted }]}>
                  Showing {paginatedCompletedItems.length} of {categoryHistoryItems.length}
                </Text>
                <TouchableOpacity
                  style={[styles.pageBtn, { backgroundColor: theme.surface, paddingHorizontal: 14, width: 'auto' }]}
                  activeOpacity={0.8}
                  onPress={() =>
                    setVisibleCompletedCount(c =>
                      hasMoreCompleted
                        ? Math.min(categoryHistoryItems.length, c + COMPLETED_PAGE_SIZE)
                        : COMPLETED_PAGE_SIZE,
                    )
                  }
                >
                  <Text style={[styles.pageNumText, { color: hasMoreCompleted ? theme.text : theme.textSecondary }]}>
                    {hasMoreCompleted
                      ? `Load more (${categoryHistoryItems.length - paginatedCompletedItems.length} left)`
                      : 'Show less'}
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 60,
  },
  introSub: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 13.5,
    lineHeight: 20,
    marginBottom: 18,
  },
  statsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: 14,
    marginBottom: 20,
  },
  statCell: {
    flex: 1,
    alignItems: 'center',
  },
  statDivider: {
    width: StyleSheet.hairlineWidth,
    height: 26,
  },
  statLabel: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 10,
    letterSpacing: 0.9,
    marginBottom: 4,
  },
  statValue: {
    fontFamily: 'Inter_24pt-SemiBold',
    fontSize: 19,
    letterSpacing: -0.4,
  },
  insightStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
    marginBottom: 22,
  },
  insightEyebrow: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 10,
    letterSpacing: 1,
    marginBottom: 3,
  },
  insightText: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 13.5,
    lineHeight: 19,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  sectionTitle: {
    fontFamily: 'Inter_24pt-SemiBold',
    fontSize: 18,
    letterSpacing: -0.35,
  },
  sectionCount: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 12.5,
  },
  emptyWrap: {
    alignItems: 'center',
    paddingVertical: 38,
    paddingHorizontal: 14,
  },
  emptyTitle: {
    fontFamily: 'Inter_24pt-SemiBold',
    fontSize: 19,
    marginTop: 14,
    marginBottom: 6,
  },
  emptySub: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
  },
  taskRow: {
    paddingVertical: 18,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  taskTopLine: {
    marginBottom: 5,
  },
  taskEyebrow: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 10,
    letterSpacing: 1,
  },
  taskTitle: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 16,
    lineHeight: 22,
    letterSpacing: -0.25,
    marginBottom: 5,
  },
  taskRelated: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 12.5,
    marginBottom: 5,
  },
  taskDesc: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 13.5,
    lineHeight: 20,
    marginBottom: 14,
  },
  taskActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  guidePill: {
    flex: 1,
    height: 40,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
  },
  guidePillText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 13,
  },
  donePill: {
    height: 40,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 16,
  },
  donePillText: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 13,
  },
  paginationWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 18,
  },
  paginationInfo: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 12,
  },
  paginationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  pageBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pageNumText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 13,
  },
  completedSection: {
    marginTop: 28,
  },
  completedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  completedTextCol: {
    flex: 1,
    minWidth: 0,
  },
  completedTitle: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 14.5,
    lineHeight: 20,
  },
  completedSub: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12,
    marginTop: 2,
  },
  undoText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 13,
  },
});

export default MaintenanceCategoryScreen;
