import React, { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { useTheme } from '../theme/ThemeContext';

/**
 * Shared animated pulse hook for smooth native-driver skeleton shimmer.
 */
export const useSkeletonPulse = () => {
  const pulseAnim = useRef(new Animated.Value(0.42)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 0.88,
          duration: 780,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0.42,
          duration: 780,
          useNativeDriver: true,
        }),
      ]),
    );
    animation.start();
    return () => animation.stop();
  }, [pulseAnim]);

  return pulseAnim;
};

/**
 * Session registry so skeletons only show on initial fetch per app session.
 */
const hydratedScreensInSession = new Set();

export const hasScreenHydrated = (screenKey = 'default') =>
  hydratedScreensInSession.has(String(screenKey || 'default'));

export const markScreenHydrated = (screenKey = 'default') => {
  hydratedScreensInSession.add(String(screenKey || 'default'));
};

export const resetHydratedScreensInSession = () => {
  hydratedScreensInSession.clear();
};

export const useScreenSkeleton = (
  externalLoading = false,
  screenKey = 'default',
  durationMs = 0,
) => {
  const isTestEnv =
    typeof process !== 'undefined' &&
    process?.env?.JEST_WORKER_ID !== undefined;

  const key = String(screenKey || 'default');
  const alreadyHydrated = !isTestEnv && hydratedScreensInSession.has(key);

  const [hydrating, setHydrating] = useState(
    () => !isTestEnv && !alreadyHydrated && Boolean(externalLoading) && durationMs > 0,
  );

  useEffect(() => {
    if (isTestEnv || !hydrating) {
      return undefined;
    }

    if (hydratedScreensInSession.has(key)) {
      setHydrating(false);
      return undefined;
    }

    const timer = setTimeout(() => {
      setHydrating(false);
    }, durationMs);

    return () => clearTimeout(timer);
  }, [key, durationMs, isTestEnv, hydrating]);

  useEffect(() => {
    if (!isTestEnv && !externalLoading && !hydrating) {
      hydratedScreensInSession.add(key);
    }
  }, [externalLoading, hydrating, key, isTestEnv]);

  if (alreadyHydrated) {
    return false;
  }

  return Boolean(externalLoading || hydrating);
};

/**
 * Internal pure animated block that never allocates its own Animated.loop
 * when a shared pulseAnim is supplied (eliminates 30-50 redundant loops per screen).
 */
const PulseBlock = React.memo(({ width, height, borderRadius, style, opacity, fill }) => (
  <Animated.View
    style={[
      {
        width,
        height,
        borderRadius,
        backgroundColor: fill,
        opacity,
      },
      style,
    ]}
  />
));

const StandalonePulseBox = ({ width, height, borderRadius, style, fill }) => {
  const pulse = useSkeletonPulse();
  return (
    <PulseBlock
      width={width}
      height={height}
      borderRadius={borderRadius}
      style={style}
      opacity={pulse}
      fill={fill}
    />
  );
};

export const SkeletonBox = React.memo(({
  width = '100%',
  height = 16,
  borderRadius = 8,
  style,
  pulseAnim: externalPulse,
}) => {
  const { themeName } = useTheme();
  const isDark = themeName === 'dark';
  const fill = isDark ? '#1D1D24' : '#E5E7EB';

  if (externalPulse) {
    return (
      <PulseBlock
        width={width}
        height={height}
        borderRadius={borderRadius}
        style={style}
        opacity={externalPulse}
        fill={fill}
      />
    );
  }

  return (
    <StandalonePulseBox
      width={width}
      height={height}
      borderRadius={borderRadius}
      style={style}
      fill={fill}
    />
  );
});

export const SkeletonCircle = React.memo(({ size = 40, style, pulseAnim }) => (
  <SkeletonBox
    width={size}
    height={size}
    borderRadius={size / 2}
    style={style}
    pulseAnim={pulseAnim}
  />
));

export const SkeletonLine = React.memo(({
  width = '80%',
  height = 12,
  borderRadius = 6,
  style,
  pulseAnim,
}) => (
  <SkeletonBox
    width={width}
    height={height}
    borderRadius={borderRadius}
    style={style}
    pulseAnim={pulseAnim}
  />
));

/**
 * Borderless flat tonal surface block matching the Dark Minimalist Studio aesthetic.
 */
export const SkeletonCard = React.memo(({ children, style }) => {
  const { themeName } = useTheme();
  const isDark = themeName === 'dark';

  return (
    <View
      style={[
        styles.tonalSurface,
        { backgroundColor: isDark ? '#141419' : '#F3F4F6' },
        style,
      ]}
    >
      {children}
    </View>
  );
});

/**
 * Shared SplitScreenHeader skeleton (ghost back/menu top bar + two-line split title).
 */
const SplitHeaderSkeleton = React.memo(({ pulse, showRight = false, rightWidth = 34 }) => (
  <View style={styles.splitHeaderWrap}>
    <View style={styles.rowBetween}>
      <SkeletonCircle size={34} pulseAnim={pulse} />
      {showRight ? (
        <SkeletonBox
          width={rightWidth}
          height={34}
          borderRadius={17}
          pulseAnim={pulse}
        />
      ) : (
        <View style={styles.headerPlaceholder} />
      )}
    </View>
    <View style={styles.splitTitleWrap}>
      <SkeletonLine width="34%" height={22} borderRadius={8} style={styles.mb8} pulseAnim={pulse} />
      <SkeletonLine width="56%" height={24} borderRadius={8} pulseAnim={pulse} />
    </View>
  </View>
));

/**
 * Hairline list row matching open-canvas studio lists (no heavy bordered boxes).
 */
const HairlineRowSkeleton = React.memo(({ pulse, borderColor, showIcon = true, showTrailing = false, lines = 2 }) => (
  <View style={[styles.hairlineRow, { borderBottomColor: borderColor }]}>
    {showIcon ? <SkeletonBox width={38} height={38} borderRadius={12} pulseAnim={pulse} /> : null}
    <View style={[styles.flex1, showIcon && styles.ml12]}>
      <SkeletonLine width="64%" height={14} style={styles.mb8} pulseAnim={pulse} />
      {lines >= 2 ? <SkeletonLine width="86%" height={11} pulseAnim={pulse} /> : null}
      {lines >= 3 ? <SkeletonLine width="44%" height={10} style={styles.mt6} pulseAnim={pulse} /> : null}
    </View>
    {showTrailing ? <SkeletonBox width={46} height={24} borderRadius={12} pulseAnim={pulse} /> : null}
  </View>
));

/**
 * Screen-customizable SkeletonLoader mirroring every updated open-canvas VehiCare screen.
 */
const SkeletonLoader = ({ variant = 'cards', count = 3, style }) => {
  const { theme } = useTheme();
  const pulse = useSkeletonPulse();
  const hairline = theme?.border || 'rgba(255,255,255,0.075)';

  // 0. DASHBOARD — Greeting, hairline vehicle bar, open 196px radial dial, Signal Orange pill CTA, 2x2 tonal tiles, garage hero
  if (variant === 'dashboard') {
    return (
      <View testID="skeleton-dashboard" style={[styles.screenWrap, style]}>
        {/* Greeting + Action Icons */}
        <View style={[styles.rowBetween, styles.mb20]}>
          <View style={[styles.rowCenter, styles.flex1]}>
            <SkeletonCircle size={40} pulseAnim={pulse} />
            <View style={[styles.ml12, styles.flex1]}>
              <SkeletonLine width="36%" height={11} style={styles.mb6} pulseAnim={pulse} />
              <SkeletonLine width="58%" height={18} pulseAnim={pulse} />
            </View>
          </View>
          <View style={styles.rowGap8}>
            <SkeletonCircle size={36} pulseAnim={pulse} />
            <SkeletonCircle size={36} pulseAnim={pulse} />
          </View>
        </View>

        {/* Active Vehicle Hairline Strip */}
        <View style={[styles.hairlineStrip, { borderTopColor: hairline, borderBottomColor: hairline }]}>
          <SkeletonBox width={42} height={42} borderRadius={12} pulseAnim={pulse} />
          <View style={[styles.ml12, styles.flex1]}>
            <SkeletonLine width="30%" height={9} style={styles.mb6} pulseAnim={pulse} />
            <SkeletonLine width="64%" height={15} pulseAnim={pulse} />
          </View>
          <SkeletonBox width={66} height={28} borderRadius={14} pulseAnim={pulse} />
        </View>

        {/* Open Radial Speedometer Dial */}
        <View style={styles.dialSkeletonWrap}>
          <SkeletonCircle size={184} pulseAnim={pulse} />
          <SkeletonLine width={148} height={11} style={styles.mt14} pulseAnim={pulse} />
        </View>

        {/* Primary Signal Orange Pill CTA */}
        <SkeletonBox width="100%" height={54} borderRadius={999} style={styles.mb22} pulseAnim={pulse} />

        {/* 2x2 Tonal Action Tiles */}
        <View style={[styles.grid2x2, styles.mb18]}>
          {[0, 1, 2, 3].map(i => (
            <SkeletonCard key={i} style={styles.gridTile}>
              <SkeletonBox width={34} height={34} borderRadius={11} pulseAnim={pulse} />
              <SkeletonLine width="74%" height={14} style={styles.mt14} pulseAnim={pulse} />
              <SkeletonLine width="52%" height={10} style={styles.mt6} pulseAnim={pulse} />
            </SkeletonCard>
          ))}
        </View>

        {/* Garage Hero Banner */}
        <SkeletonBox width="100%" height={112} borderRadius={22} pulseAnim={pulse} />
      </View>
    );
  }

  // 1. MAINTENANCE — Split header, open hairline 3-stat strip, attention block, 2x2 tonal category grid
  if (variant === 'maintenance') {
    return (
      <View testID="skeleton-maintenance" style={[styles.screenWrap, style]}>
        <SplitHeaderSkeleton pulse={pulse} showRight />

        {/* Open Hairline 3-Stat Strip */}
        <View style={[styles.statStrip, { borderTopColor: hairline, borderBottomColor: hairline }]}>
          {[0, 1, 2].map(i => (
            <View key={i} style={styles.statStripCol}>
              <SkeletonLine width={32} height={22} style={styles.mb6} pulseAnim={pulse} />
              <SkeletonLine width={56} height={10} pulseAnim={pulse} />
            </View>
          ))}
        </View>

        {/* Needs Attention Tonal Block */}
        <SkeletonCard style={styles.mb22}>
          <SkeletonLine width="34%" height={10} style={styles.mb10} pulseAnim={pulse} />
          <SkeletonLine width="78%" height={17} style={styles.mb8} pulseAnim={pulse} />
          <SkeletonLine width="92%" height={12} style={styles.mb16} pulseAnim={pulse} />
          <View style={styles.rowGap10}>
            <SkeletonBox width="58%" height={42} borderRadius={999} pulseAnim={pulse} />
            <SkeletonBox width="38%" height={42} borderRadius={999} pulseAnim={pulse} />
          </View>
        </SkeletonCard>

        {/* 2x2 Categories */}
        <SkeletonLine width={120} height={11} style={styles.mb12} pulseAnim={pulse} />
        <View style={styles.grid2x2}>
          {[0, 1, 2, 3].map(i => (
            <SkeletonCard key={i} style={styles.gridTile}>
              <View style={styles.rowBetween}>
                <SkeletonCircle size={34} pulseAnim={pulse} />
                <SkeletonLine width={34} height={12} pulseAnim={pulse} />
              </View>
              <SkeletonLine width="76%" height={14} style={styles.mt14} pulseAnim={pulse} />
              <SkeletonLine width="48%" height={10} style={styles.mt6} pulseAnim={pulse} />
            </SkeletonCard>
          ))}
        </View>
      </View>
    );
  }

  // 2. SMART TIPS / RECOMMENDATIONS — Split header, slim progress bar, horizontal pills, open hairline rows
  if (variant === 'smartTips' || variant === 'smartRecommendations') {
    return (
      <View testID="skeleton-smart-tips" style={[styles.screenWrap, style]}>
        <SplitHeaderSkeleton pulse={pulse} showRight />

        {/* Slim Inspection Progress */}
        <View style={styles.mb18}>
          <View style={[styles.rowBetween, styles.mb8]}>
            <SkeletonLine width={124} height={13} pulseAnim={pulse} />
            <SkeletonLine width={52} height={12} pulseAnim={pulse} />
          </View>
          <SkeletonBox width="100%" height={5} borderRadius={3} pulseAnim={pulse} />
        </View>

        {/* Pill Tabs */}
        <View style={[styles.rowGap8, styles.mb18]}>
          <SkeletonBox width={58} height={34} borderRadius={999} pulseAnim={pulse} />
          <SkeletonBox width={88} height={34} borderRadius={999} pulseAnim={pulse} />
          <SkeletonBox width={108} height={34} borderRadius={999} pulseAnim={pulse} />
          <SkeletonBox width={84} height={34} borderRadius={999} pulseAnim={pulse} />
        </View>

        {/* Open Hairline Recommendation List */}
        <View style={[styles.hairlineList, { borderTopColor: hairline }]}>
          {[0, 1, 2, 3].map(i => (
            <View key={i} style={[styles.hairlineBlockRow, { borderBottomColor: hairline }]}>
              <View style={[styles.rowBetween, styles.mb8]}>
                <SkeletonLine width={74} height={10} pulseAnim={pulse} />
                <SkeletonLine width={52} height={10} pulseAnim={pulse} />
              </View>
              <SkeletonLine width="76%" height={16} style={styles.mb8} pulseAnim={pulse} />
              <SkeletonLine width="94%" height={12} style={styles.mb14} pulseAnim={pulse} />
              <View style={styles.rowBetween}>
                <SkeletonLine width={112} height={13} pulseAnim={pulse} />
                <SkeletonBox width={110} height={32} borderRadius={999} pulseAnim={pulse} />
              </View>
            </View>
          ))}
        </View>
      </View>
    );
  }

  // 3. MY VEHICLES — Split header + Add pill, 180px hero banner, 4-col spec strip, hairline vehicle rows
  if (variant === 'vehicles') {
    return (
      <View testID="skeleton-vehicles" style={[styles.screenWrap, style]}>
        <SplitHeaderSkeleton pulse={pulse} showRight rightWidth={82} />

        {/* Full-bleed Hero Banner */}
        <SkeletonBox width="100%" height={176} borderRadius={22} style={styles.mb16} pulseAnim={pulse} />

        {/* Active Title + 4-Col Hairline Spec Strip */}
        <SkeletonLine width="64%" height={20} style={styles.mb14} pulseAnim={pulse} />
        <View style={[styles.statStrip, { borderTopColor: hairline, borderBottomColor: hairline }]}>
          {[0, 1, 2, 3].map(i => (
            <View key={i} style={styles.statStripCol}>
              <SkeletonLine width={34} height={9} style={styles.mb6} pulseAnim={pulse} />
              <SkeletonLine width={46} height={13} pulseAnim={pulse} />
            </View>
          ))}
        </View>

        {/* Saved Garage Rows */}
        <SkeletonLine width={110} height={10} style={styles.mb10} pulseAnim={pulse} />
        <View style={[styles.hairlineList, { borderTopColor: hairline }]}>
          {[0, 1, 2].map(i => (
            <HairlineRowSkeleton key={i} pulse={pulse} borderColor={hairline} showTrailing />
          ))}
        </View>
      </View>
    );
  }

  // 4. HISTORY — Split header, pill search, sort row, horizontal filter pills, open hairline timeline
  if (variant === 'history') {
    return (
      <View testID="skeleton-history" style={[styles.screenWrap, style]}>
        <SplitHeaderSkeleton pulse={pulse} showRight />

        <SkeletonBox width="100%" height={46} borderRadius={999} style={styles.mb12} pulseAnim={pulse} />
        <View style={[styles.rowBetween, styles.mb12]}>
          <SkeletonBox width={112} height={30} borderRadius={999} pulseAnim={pulse} />
          <SkeletonLine width={64} height={12} pulseAnim={pulse} />
        </View>
        <View style={[styles.rowGap8, styles.mb18]}>
          <SkeletonBox width={54} height={34} borderRadius={999} pulseAnim={pulse} />
          <SkeletonBox width={92} height={34} borderRadius={999} pulseAnim={pulse} />
          <SkeletonBox width={96} height={34} borderRadius={999} pulseAnim={pulse} />
          <SkeletonBox width={88} height={34} borderRadius={999} pulseAnim={pulse} />
        </View>

        <SkeletonLine width={72} height={10} style={styles.mb10} pulseAnim={pulse} />
        <View style={[styles.hairlineList, { borderTopColor: hairline }]}>
          {[0, 1, 2, 3].map(i => (
            <HairlineRowSkeleton key={i} pulse={pulse} borderColor={hairline} lines={3} />
          ))}
        </View>
      </View>
    );
  }

  // 5. REPAIR SHOPS — Split header, segmented pill switch, hairline location bar, map surface, filter pills, hairline shop rows
  if (variant === 'repairShops') {
    return (
      <View testID="skeleton-repair-shops" style={[styles.screenWrap, style]}>
        <SplitHeaderSkeleton pulse={pulse} showRight />

        {/* Inline Segmented Switch */}
        <SkeletonBox width="100%" height={44} borderRadius={999} style={styles.mb14} pulseAnim={pulse} />

        {/* Hairline Location Strip */}
        <View style={[styles.hairlineStrip, { borderTopColor: hairline, borderBottomColor: hairline }]}>
          <SkeletonCircle size={28} pulseAnim={pulse} />
          <View style={[styles.ml12, styles.flex1]}>
            <SkeletonLine width="36%" height={9} style={styles.mb6} pulseAnim={pulse} />
            <SkeletonLine width="72%" height={14} pulseAnim={pulse} />
          </View>
          <SkeletonBox width={64} height={28} borderRadius={999} pulseAnim={pulse} />
        </View>

        {/* Map Surface */}
        <SkeletonBox width="100%" height={164} borderRadius={20} style={styles.mb14} pulseAnim={pulse} />

        {/* Filter Pills */}
        <View style={[styles.rowGap8, styles.mb18]}>
          <SkeletonBox width={92} height={34} borderRadius={999} pulseAnim={pulse} />
          <SkeletonBox width={82} height={34} borderRadius={999} pulseAnim={pulse} />
          <SkeletonBox width={96} height={34} borderRadius={999} pulseAnim={pulse} />
        </View>

        {/* Hairline Shop List */}
        <View style={[styles.hairlineList, { borderTopColor: hairline }]}>
          {[0, 1].map(i => (
            <HairlineRowSkeleton key={i} pulse={pulse} borderColor={hairline} lines={3} />
          ))}
        </View>
      </View>
    );
  }

  // 5b. REPAIR SHOPS INLINE LIST
  if (variant === 'repairShopsList') {
    return (
      <View testID="skeleton-repair-shops-list" style={[styles.hairlineList, { borderTopColor: hairline }, style]}>
        {[0, 1, 2].map(i => (
          <HairlineRowSkeleton key={i} pulse={pulse} borderColor={hairline} lines={3} />
        ))}
      </View>
    );
  }

  // 6. VEHICLE HEALTH — Split header, open 184px dial, hairline vehicle strip, hairline factor rows, pill CTA
  if (variant === 'vehicleHealth') {
    return (
      <View testID="skeleton-vehicle-health" style={[styles.screenWrap, style]}>
        <SplitHeaderSkeleton pulse={pulse} showRight />

        <View style={styles.dialSkeletonWrap}>
          <SkeletonCircle size={184} pulseAnim={pulse} />
          <SkeletonLine width={140} height={11} style={styles.mt14} pulseAnim={pulse} />
        </View>

        <View style={[styles.hairlineStrip, { borderTopColor: hairline, borderBottomColor: hairline }]}>
          <SkeletonBox width={44} height={44} borderRadius={14} pulseAnim={pulse} />
          <View style={[styles.ml12, styles.flex1]}>
            <SkeletonLine width="34%" height={9} style={styles.mb6} pulseAnim={pulse} />
            <SkeletonLine width="66%" height={15} pulseAnim={pulse} />
          </View>
          <SkeletonBox width={70} height={32} borderRadius={999} pulseAnim={pulse} />
        </View>

        <SkeletonLine width={96} height={10} style={styles.mb10} pulseAnim={pulse} />
        <View style={[styles.hairlineList, styles.mb22, { borderTopColor: hairline }]}>
          {[0, 1, 2].map(i => (
            <HairlineRowSkeleton key={i} pulse={pulse} borderColor={hairline} />
          ))}
        </View>

        <SkeletonBox width="100%" height={54} borderRadius={999} pulseAnim={pulse} />
      </View>
    );
  }

  // 6b. VEHICLE HEALTH INLINE RECORDS
  if (variant === 'vehicleHealthRecords') {
    return (
      <View testID="skeleton-vehicle-health-records" style={[styles.hairlineList, { borderTopColor: hairline }, style]}>
        {[0, 1, 2].map(i => (
          <HairlineRowSkeleton key={i} pulse={pulse} borderColor={hairline} showIcon={false} />
        ))}
      </View>
    );
  }

  // 7. NOTIFICATIONS — Split header, horizontal filter pills, open hairline rows
  if (variant === 'notifications') {
    return (
      <View testID="skeleton-notifications" style={[styles.screenWrap, style]}>
        <SplitHeaderSkeleton pulse={pulse} showRight />
        <View style={[styles.rowGap8, styles.mb18]}>
          <SkeletonBox width={64} height={34} borderRadius={999} pulseAnim={pulse} />
          <SkeletonBox width={82} height={34} borderRadius={999} pulseAnim={pulse} />
          <SkeletonBox width={96} height={34} borderRadius={999} pulseAnim={pulse} />
        </View>
        <View style={[styles.hairlineList, { borderTopColor: hairline }]}>
          {[0, 1, 2, 3, 4].map(i => (
            <HairlineRowSkeleton key={i} pulse={pulse} borderColor={hairline} lines={3} />
          ))}
        </View>
      </View>
    );
  }

  // 8. NOTIFICATION PREFERENCES — Split header, hairline toggle rows
  if (variant === 'notificationPreferences') {
    return (
      <View testID="skeleton-notification-preferences" style={[styles.screenWrap, style]}>
        <SplitHeaderSkeleton pulse={pulse} />

        {[0, 1].map(sectionIdx => (
          <View key={sectionIdx} style={styles.mb22}>
            <SkeletonLine width={116} height={10} style={styles.mb10} pulseAnim={pulse} />
            <View style={[styles.hairlineList, { borderTopColor: hairline }]}>
              {[0, 1, 2].map(rowIdx => (
                <HairlineRowSkeleton
                  key={rowIdx}
                  pulse={pulse}
                  borderColor={hairline}
                  showIcon={false}
                  showTrailing
                />
              ))}
            </View>
          </View>
        ))}
      </View>
    );
  }

  // 9. MANAGE PLAN — Split header, tonal hero block + slim progress bar, hairline features, billing rows
  if (variant === 'managePlan') {
    return (
      <View testID="skeleton-manage-plan" style={[styles.screenWrap, style]}>
        <SplitHeaderSkeleton pulse={pulse} showRight />

        <SkeletonCard style={styles.mb22}>
          <SkeletonLine width="38%" height={10} style={styles.mb8} pulseAnim={pulse} />
          <SkeletonLine width="58%" height={22} style={styles.mb10} pulseAnim={pulse} />
          <SkeletonLine width="88%" height={12} style={styles.mb16} pulseAnim={pulse} />
          <SkeletonBox width="100%" height={5} borderRadius={3} pulseAnim={pulse} />
        </SkeletonCard>

        <SkeletonLine width={96} height={10} style={styles.mb10} pulseAnim={pulse} />
        <View style={[styles.hairlineList, styles.mb22, { borderTopColor: hairline }]}>
          {[0, 1, 2, 3].map(i => (
            <HairlineRowSkeleton key={i} pulse={pulse} borderColor={hairline} showIcon={false} />
          ))}
        </View>

        <SkeletonBox width="100%" height={84} borderRadius={20} style={styles.mb12} pulseAnim={pulse} />
        <SkeletonBox width="100%" height={84} borderRadius={20} pulseAnim={pulse} />
      </View>
    );
  }

  // 10. ACTIVITY TIMELINE — Split header + open hairline rows
  if (variant === 'activity') {
    return (
      <View testID="skeleton-activity" style={[styles.screenWrap, style]}>
        <SplitHeaderSkeleton pulse={pulse} showRight rightWidth={54} />

        <SkeletonLine width={68} height={10} style={styles.mb10} pulseAnim={pulse} />
        <View style={[styles.hairlineList, { borderTopColor: hairline }]}>
          {[0, 1, 2, 3, 4].map(i => (
            <HairlineRowSkeleton key={i} pulse={pulse} borderColor={hairline} lines={3} />
          ))}
        </View>
      </View>
    );
  }

  // 11. MAINTENANCE CATEGORY — Split header, open 3-stat strip, hairline task rows
  if (variant === 'maintenanceCategory') {
    return (
      <View testID="skeleton-maintenance-category" style={[styles.screenWrap, style]}>
        <SplitHeaderSkeleton pulse={pulse} />

        <View style={[styles.statStrip, { borderTopColor: hairline, borderBottomColor: hairline }]}>
          {[0, 1, 2].map(i => (
            <View key={i} style={styles.statStripCol}>
              <SkeletonLine width={28} height={20} style={styles.mb6} pulseAnim={pulse} />
              <SkeletonLine width={52} height={10} pulseAnim={pulse} />
            </View>
          ))}
        </View>

        <View style={[styles.hairlineList, { borderTopColor: hairline }]}>
          {[0, 1, 2].map(i => (
            <View key={i} style={[styles.hairlineBlockRow, { borderBottomColor: hairline }]}>
              <SkeletonLine width="74%" height={16} style={styles.mb8} pulseAnim={pulse} />
              <SkeletonLine width="92%" height={12} style={styles.mb14} pulseAnim={pulse} />
              <View style={styles.rowBetween}>
                <SkeletonLine width={118} height={13} pulseAnim={pulse} />
                <SkeletonBox width={98} height={32} borderRadius={999} pulseAnim={pulse} />
              </View>
            </View>
          ))}
        </View>
      </View>
    );
  }

  // 12. MAINTENANCE GUIDE — Split header, slim progress track, active step block, full-width pill CTA
  if (variant === 'maintenanceGuide') {
    return (
      <View testID="skeleton-maintenance-guide" style={[styles.screenWrap, style]}>
        <SplitHeaderSkeleton pulse={pulse} />

        <View style={styles.mb20}>
          <View style={[styles.rowBetween, styles.mb8]}>
            <SkeletonLine width="38%" height={12} pulseAnim={pulse} />
            <SkeletonLine width="20%" height={12} pulseAnim={pulse} />
          </View>
          <SkeletonBox width="100%" height={5} borderRadius={3} pulseAnim={pulse} />
        </View>

        <SkeletonCard style={styles.mb18}>
          <SkeletonLine width="28%" height={10} style={styles.mb10} pulseAnim={pulse} />
          <SkeletonLine width="80%" height={18} style={styles.mb12} pulseAnim={pulse} />
          <SkeletonLine width="96%" height={12} style={styles.mb6} pulseAnim={pulse} />
          <SkeletonLine width="88%" height={12} style={styles.mb6} pulseAnim={pulse} />
          <SkeletonLine width="70%" height={12} style={styles.mb18} pulseAnim={pulse} />
          <SkeletonBox width="100%" height={50} borderRadius={999} pulseAnim={pulse} />
        </SkeletonCard>

        <SkeletonBox width="100%" height={56} borderRadius={18} pulseAnim={pulse} />
      </View>
    );
  }

  // 13. PROFILE — Split header, avatar + identity block, 3-col hairline stats, hairline rows
  if (variant === 'profile') {
    return (
      <View testID="skeleton-profile" style={[styles.screenWrap, style]}>
        <SplitHeaderSkeleton pulse={pulse} showRight />

        <View style={[styles.rowCenter, styles.mb20]}>
          <SkeletonCircle size={64} pulseAnim={pulse} />
          <View style={[styles.ml12, styles.flex1]}>
            <SkeletonLine width="58%" height={18} style={styles.mb8} pulseAnim={pulse} />
            <SkeletonLine width="76%" height={12} pulseAnim={pulse} />
          </View>
        </View>

        <View style={[styles.statStrip, { borderTopColor: hairline, borderBottomColor: hairline }]}>
          {[0, 1, 2].map(i => (
            <View key={i} style={styles.statStripCol}>
              <SkeletonLine width={32} height={18} style={styles.mb6} pulseAnim={pulse} />
              <SkeletonLine width={52} height={10} pulseAnim={pulse} />
            </View>
          ))}
        </View>

        <View style={[styles.hairlineList, { borderTopColor: hairline }]}>
          {[0, 1, 2, 3, 4].map(i => (
            <HairlineRowSkeleton key={i} pulse={pulse} borderColor={hairline} />
          ))}
        </View>
      </View>
    );
  }

  // 14. PERSONAL INFO / FORM — Split header, avatar, borderless filled inputs, full-width pill CTA
  if (variant === 'personalInfo' || variant === 'form') {
    return (
      <View testID="skeleton-personal-info" style={[styles.screenWrap, style]}>
        <SplitHeaderSkeleton pulse={pulse} />

        <View style={[styles.rowCenter, styles.mb24]}>
          <SkeletonCircle size={66} pulseAnim={pulse} />
          <View style={[styles.ml12, styles.flex1]}>
            <SkeletonLine width="54%" height={16} style={styles.mb8} pulseAnim={pulse} />
            <SkeletonLine width="74%" height={12} pulseAnim={pulse} />
          </View>
        </View>

        {[0, 1, 2].map(i => (
          <View key={i} style={styles.mb18}>
            <SkeletonLine width="32%" height={10} style={styles.mb8} pulseAnim={pulse} />
            <SkeletonBox width="100%" height={52} borderRadius={16} pulseAnim={pulse} />
          </View>
        ))}

        <SkeletonBox width="100%" height={54} borderRadius={999} style={styles.mt6} pulseAnim={pulse} />
      </View>
    );
  }

  // 15. VEHICLE CORRECTION — Split header, protected notice strip, hairline selectable fields
  if (variant === 'vehicleCorrection') {
    return (
      <View testID="skeleton-vehicle-correction" style={[styles.screenWrap, style]}>
        <SplitHeaderSkeleton pulse={pulse} />

        <SkeletonBox width="100%" height={68} borderRadius={14} style={styles.mb22} pulseAnim={pulse} />

        <SkeletonLine width={140} height={10} style={styles.mb12} pulseAnim={pulse} />
        <View style={[styles.hairlineList, { borderTopColor: hairline }]}>
          {[0, 1, 2, 3].map(i => (
            <HairlineRowSkeleton key={i} pulse={pulse} borderColor={hairline} showTrailing />
          ))}
        </View>
      </View>
    );
  }

  // 16. SETTINGS / HELP SUPPORT — Split header, optional pill search + 2x2 grid, hairline settings lists
  if (variant === 'settings' || variant === 'helpSupport') {
    return (
      <View testID={`skeleton-${variant}`} style={[styles.screenWrap, style]}>
        <SplitHeaderSkeleton pulse={pulse} />

        {variant === 'helpSupport' ? (
          <>
            <SkeletonBox width="100%" height={46} borderRadius={999} style={styles.mb16} pulseAnim={pulse} />
            <View style={[styles.grid2x2, styles.mb20]}>
              {[0, 1, 2, 3].map(i => (
                <SkeletonCard key={i} style={styles.gridTile}>
                  <SkeletonBox width={34} height={34} borderRadius={10} pulseAnim={pulse} />
                  <SkeletonLine width="74%" height={14} style={styles.mt12} pulseAnim={pulse} />
                  <SkeletonLine width="88%" height={10} style={styles.mt6} pulseAnim={pulse} />
                </SkeletonCard>
              ))}
            </View>
          </>
        ) : null}

        {[0, 1].map(sectionIdx => (
          <View key={sectionIdx} style={styles.mb22}>
            <SkeletonLine width={98} height={10} style={styles.mb10} pulseAnim={pulse} />
            <View style={[styles.hairlineList, { borderTopColor: hairline }]}>
              {[0, 1, 2].map(rowIdx => (
                <HairlineRowSkeleton key={rowIdx} pulse={pulse} borderColor={hairline} />
              ))}
            </View>
          </View>
        ))}
      </View>
    );
  }

  // 17. DEFAULT GENERIC
  return (
    <View testID="skeleton-cards" style={[styles.screenWrap, style]}>
      <View style={[styles.hairlineList, { borderTopColor: hairline }]}>
        {Array.from({ length: count }).map((_, i) => (
          <HairlineRowSkeleton key={i} pulse={pulse} borderColor={hairline} lines={2} />
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  screenWrap: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  tonalSurface: {
    borderRadius: 20,
    padding: 18,
  },
  splitHeaderWrap: {
    marginBottom: 20,
  },
  splitTitleWrap: {
    marginTop: 14,
  },
  headerPlaceholder: {
    width: 34,
    height: 34,
  },
  hairlineList: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  hairlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 15,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  hairlineBlockRow: {
    paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  hairlineStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    marginBottom: 20,
  },
  statStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    marginBottom: 22,
  },
  statStripCol: {
    flex: 1,
    alignItems: 'center',
  },
  dialSkeletonWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    marginBottom: 16,
  },
  rowCenter: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rowGap8: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rowGap10: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  grid2x2: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 12,
  },
  gridTile: {
    width: '48%',
    padding: 16,
  },
  flex1: {
    flex: 1,
  },
  ml12: {
    marginLeft: 12,
  },
  mt6: {
    marginTop: 6,
  },
  mt12: {
    marginTop: 12,
  },
  mt14: {
    marginTop: 14,
  },
  mb6: {
    marginBottom: 6,
  },
  mb8: {
    marginBottom: 8,
  },
  mb10: {
    marginBottom: 10,
  },
  mb12: {
    marginBottom: 12,
  },
  mb14: {
    marginBottom: 14,
  },
  mb16: {
    marginBottom: 16,
  },
  mb18: {
    marginBottom: 18,
  },
  mb20: {
    marginBottom: 20,
  },
  mb22: {
    marginBottom: 22,
  },
  mb24: {
    marginBottom: 24,
  },
});

export default React.memo(SkeletonLoader);
