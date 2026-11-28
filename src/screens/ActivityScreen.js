import React, { useMemo, useRef, useState } from 'react';
import {
  Platform,
  SectionList,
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
import useRecentActivities from '../hooks/useRecentActivities';
import {
  BRAND,
  STUDIO_INK_DARK,
  STUDIO_PAPER,
} from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import {
  formatActivityTime,
  getActivityCategoryStyle,
  getActivityIcon,
  groupActivitiesByDate,
  handleActivityPress,
} from '../utils/activityUtils';

const ITEMS_PER_PAGE = 15;

const getActivityLabel = type => {
  const norm = String(type || '').toLowerCase();
  if (norm.includes('diag') || norm.includes('symptom')) return 'DIAGNOSIS';
  if (norm.includes('maint') || norm.includes('service') || norm.includes('oil')) return 'MAINTENANCE';
  if (norm.includes('chat') || norm.includes('consult')) return 'REVY CONSULT';
  if (norm.includes('vehicle')) return 'VEHICLE';
  if (norm.includes('reminder') || norm.includes('notif')) return 'REMINDER';
  if (norm.includes('repair') || norm.includes('shop')) return 'REPAIR';
  return 'ACTIVITY';
};

const ActivityScreen = ({ navigation }) => {
  const { theme } = useTheme();
  const isDark = theme?.name === 'dark';
  const { activities, loading } = useRecentActivities(100);
  const showSkeleton = useScreenSkeleton(loading, 'Activity');
  const [currentPage, setCurrentPage] = useState(1);
  const listRef = useRef(null);

  const surfaceBg = isDark ? '#16161B' : '#F3F4F6';
  const activePillBg = isDark ? STUDIO_PAPER : STUDIO_INK_DARK;
  const activePillText = isDark ? STUDIO_INK_DARK : '#FFFFFF';

  const shouldPaginate = activities.length >= ITEMS_PER_PAGE;
  const totalPages = Math.max(1, Math.ceil(activities.length / ITEMS_PER_PAGE));

  const paginatedActivities = useMemo(() => {
    if (!shouldPaginate) return activities;
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return activities.slice(start, start + ITEMS_PER_PAGE);
  }, [activities, currentPage, shouldPaginate]);

  const sections = useMemo(
    () => groupActivitiesByDate(paginatedActivities),
    [paginatedActivities],
  );

  const scrollToTop = () => {
    listRef.current?.scrollToLocation({ sectionIndex: 0, itemIndex: 0, animated: true });
  };

  const renderPaginationFooter = () => {
    if (!shouldPaginate) {
      return <View style={styles.footerSpacer} />;
    }

    const startItem = (currentPage - 1) * ITEMS_PER_PAGE + 1;
    const endItem = Math.min(activities.length, currentPage * ITEMS_PER_PAGE);

    return (
      <View style={[styles.paginationBlock, { borderTopColor: theme.border }]}>
        <View style={styles.paginationInfoRow}>
          <Text style={[styles.paginationInfoText, { color: theme.textSecondary }]}>
            Showing{' '}
            <Text style={[styles.paginationBold, { color: theme.text }]}>
              {startItem}–{endItem}
            </Text>{' '}
            of{' '}
            <Text style={[styles.paginationBold, { color: theme.text }]}>
              {activities.length}
            </Text>
          </Text>
          <Text style={[styles.pageIndicatorText, { color: BRAND }]}>
            Page {currentPage} / {totalPages}
          </Text>
        </View>

        <View style={styles.paginationControlsRow}>
          <TouchableOpacity
            disabled={currentPage === 1}
            onPress={() => {
              if (currentPage > 1) {
                setCurrentPage(p => p - 1);
                scrollToTop();
              }
            }}
            activeOpacity={0.75}
            style={[
              styles.paginationNavButton,
              {
                backgroundColor: surfaceBg,
                opacity: currentPage === 1 ? 0.35 : 1,
              },
            ]}
          >
            <Icon name="chevron-left" size={18} color={theme.text} />
            <Text style={[styles.paginationNavText, { color: theme.text }]}>Prev</Text>
          </TouchableOpacity>

          <View style={styles.pagePillsRow}>
            {Array.from({ length: totalPages }, (_, i) => i + 1)
              .filter(p => p === 1 || p === totalPages || Math.abs(p - currentPage) <= 1)
              .map((p, idx, arr) => {
                const showEllipsis = idx > 0 && p - arr[idx - 1] > 1;
                const isActive = p === currentPage;
                return (
                  <React.Fragment key={p}>
                    {showEllipsis ? (
                      <Text style={[styles.paginationDots, { color: theme.textSecondary }]}>
                        ···
                      </Text>
                    ) : null}
                    <TouchableOpacity
                      onPress={() => {
                        setCurrentPage(p);
                        scrollToTop();
                      }}
                      activeOpacity={0.8}
                      style={[
                        styles.pagePill,
                        {
                          backgroundColor: isActive ? activePillBg : surfaceBg,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.pagePillText,
                          {
                            color: isActive ? activePillText : theme.textSecondary,
                          },
                        ]}
                      >
                        {p}
                      </Text>
                    </TouchableOpacity>
                  </React.Fragment>
                );
              })}
          </View>

          <TouchableOpacity
            disabled={currentPage === totalPages}
            onPress={() => {
              if (currentPage < totalPages) {
                setCurrentPage(p => p + 1);
                scrollToTop();
              }
            }}
            activeOpacity={0.75}
            style={[
              styles.paginationNavButton,
              {
                backgroundColor: surfaceBg,
                opacity: currentPage === totalPages ? 0.35 : 1,
              },
            ]}
          >
            <Text style={[styles.paginationNavText, { color: theme.text }]}>Next</Text>
            <Icon name="chevron-right" size={18} color={theme.text} />
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  if (showSkeleton) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
        <SkeletonLoader variant="activity" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.container, { backgroundColor: theme.background }]}
    >
      <View style={styles.headerWrap}>
        <SplitScreenHeader
          onBack={() => navigation.goBack()}
          topLabel="Recent"
          bottomLabel="activity"
          rightContent={
            activities.length > 0 ? (
              <Text style={[styles.logCountText, { color: theme.textSecondary }]}>
                {activities.length} logs
              </Text>
            ) : null
          }
        />
      </View>

      <SectionList
        ref={listRef}
        sections={sections}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        stickySectionHeadersEnabled={false}
        removeClippedSubviews={Platform.OS === 'android'}
        initialNumToRender={12}
        maxToRenderPerBatch={10}
        windowSize={7}
        renderSectionHeader={({ section: { title } }) => (
          <View style={[styles.sectionHeaderBox, { borderBottomColor: theme.border }]}>
            <Text style={[styles.sectionHeaderText, { color: theme.textSecondary }]}>
              {String(title || '').toUpperCase()}
            </Text>
          </View>
        )}
        renderItem={({ item }) => {
          const categoryStyle = getActivityCategoryStyle(item.type, isDark);
          const categoryLabel = getActivityLabel(item.type);

          return (
            <TouchableOpacity
              style={[styles.activityRow, { borderBottomColor: theme.border }]}
              activeOpacity={0.75}
              onPress={() => handleActivityPress(item, navigation)}
            >
              <View style={[styles.iconSlot, { backgroundColor: surfaceBg }]}>
                <Icon
                  name={categoryStyle.icon || getActivityIcon(item.type)}
                  size={18}
                  color={categoryStyle.color || BRAND}
                />
              </View>

              <View style={styles.rowContent}>
                <View style={styles.metaRow}>
                  <View style={styles.categoryWrap}>
                    <View
                      style={[
                        styles.categoryDot,
                        { backgroundColor: categoryStyle.color || BRAND },
                      ]}
                    />
                    <Text
                      style={[
                        styles.categoryText,
                        { color: categoryStyle.color || BRAND },
                      ]}
                    >
                      {categoryLabel}
                    </Text>
                  </View>

                  <Text style={[styles.cardTime, { color: theme.textSecondary }]}>
                    {formatActivityTime(item.createdAt)}
                  </Text>
                </View>

                <Text
                  style={[styles.cardTitle, { color: theme.text }]}
                  numberOfLines={1}
                >
                  {item.title}
                </Text>

                {Boolean(item.description) ? (
                  <Text
                    style={[styles.cardDesc, { color: theme.textSecondary }]}
                    numberOfLines={2}
                  >
                    {item.description}
                  </Text>
                ) : null}

                {Boolean(item.vehicleName) ? (
                  <Text
                    style={[styles.vehicleMetaText, { color: theme.textSecondary }]}
                    numberOfLines={1}
                  >
                    {item.vehicleName}
                  </Text>
                ) : null}
              </View>

              <Icon name="chevron-right" size={18} color={theme.textSecondary} />
            </TouchableOpacity>
          );
        }}
        ListFooterComponent={renderPaginationFooter}
        ListEmptyComponent={
          !loading ? (
            <View style={styles.emptyWrap}>
              <RevMascot pose="clear" size={96} />
              <Text style={[styles.emptyTitle, { color: theme.text }]}>
                No recent activity
              </Text>
              <Text style={[styles.emptySub, { color: theme.textSecondary }]}>
                Your Revy diagnostics, maintenance logs, and garage updates will appear
                here as you use VehiCare.
              </Text>
            </View>
          ) : null
        }
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  headerWrap: {
    paddingHorizontal: 20,
  },
  logCountText: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 12,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 96,
  },
  sectionHeaderBox: {
    paddingTop: 18,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  sectionHeaderText: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 10,
    letterSpacing: 1.5,
  },
  activityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 15,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  iconSlot: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowContent: {
    flex: 1,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  categoryWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  categoryDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  categoryText: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 10,
    letterSpacing: 1,
  },
  cardTime: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 11,
  },
  cardTitle: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 14,
    lineHeight: 19,
    marginBottom: 2,
  },
  cardDesc: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12,
    lineHeight: 17,
    marginBottom: 3,
  },
  vehicleMetaText: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 11,
  },
  emptyWrap: {
    alignItems: 'center',
    paddingVertical: 54,
    paddingHorizontal: 20,
    gap: 10,
  },
  emptyTitle: {
    fontFamily: 'Inter_24pt-Bold',
    fontSize: 19,
    marginTop: 6,
  },
  emptySub: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'center',
  },
  footerSpacer: {
    height: 24,
  },
  paginationBlock: {
    marginTop: 18,
    paddingTop: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  paginationInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  paginationInfoText: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12,
  },
  paginationBold: {
    fontFamily: 'Inter_18pt-SemiBold',
  },
  pageIndicatorText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 12,
  },
  paginationControlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  paginationNavButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    gap: 2,
  },
  paginationNavText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 12,
  },
  pagePillsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pagePill: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pagePillText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 12,
  },
  paginationDots: {
    fontSize: 11,
    paddingHorizontal: 2,
  },
});

export default ActivityScreen;
