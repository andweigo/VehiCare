import React, { useEffect, useMemo, useRef } from 'react';
import {
  Animated,
  Easing,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import useVehicleHealth from '../hooks/useVehicleHealth';
import { BRAND, STUDIO_LIME } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';

// Precision 270° radial instrument arc (-135° to +135°)
const START_ANGLE = -135;
const ARC_ANGLE = 270;
const SCALE_STEPS = [0, 20, 40, 60, 80, 100];
const TOTAL_TICKS = 48;

const DIAL_BOX_SIZE = 248;
const DIAL_CENTER = DIAL_BOX_SIZE / 2;
const OUTER_RING_SIZE = 202;
const INNER_RING_SIZE = 144;
const LABEL_RADIUS = 113;

// Precomputed radial geometry — zero trig math during re-renders
const SCALE_POSITIONS = SCALE_STEPS.map((num, idx) => {
  const deg = START_ANGLE + (ARC_ANGLE / (SCALE_STEPS.length - 1)) * idx;
  const rad = ((deg - 90) * Math.PI) / 180;
  return {
    num,
    left: DIAL_CENTER + LABEL_RADIUS * Math.cos(rad) - 14,
    top: DIAL_CENTER + LABEL_RADIUS * Math.sin(rad) - 8,
  };
});

const TICK_DESCRIPTORS = Array.from({ length: TOTAL_TICKS + 1 }, (_, idx) => {
  const tickAngle = START_ANGLE + (ARC_ANGLE / TOTAL_TICKS) * idx;
  return {
    idx,
    fraction: idx / TOTAL_TICKS,
    isMajor: idx % 8 === 0,
    isMid: idx % 4 === 0 && idx % 8 !== 0,
    transform: [{ rotate: `${tickAngle}deg` }],
  };
});

const VehicleHealthSpeedometer = ({
  onPress,
  showDetailsLink = true,
  isInteractive = true,
  showHeader = true,
  variant = 'open',
  containerStyle,
}) => {
  const { theme } = useTheme();
  const isDark = theme?.name === 'dark';

  const {
    vehicleProfile,
    healthPercentage,
    healthStatus,
    healthData,
    loading,
    initialDiagnosticsLoaded,
  } = useVehicleHealth();

  const activeVehicleId = vehicleProfile?.id ?? vehicleProfile?.vehicle_id ?? null;

  const hasScore =
    typeof healthPercentage === 'number' && Number.isFinite(healthPercentage);
  const isResolvingScore =
    !hasScore && Boolean(loading || (vehicleProfile && !initialDiagnosticsLoaded));

  const score = hasScore
    ? Math.min(100, Math.max(0, Math.round(healthPercentage)))
    : null;

  const urgentCount = healthData?.urgentDiagnosticItems?.length || 0;
  const diagCount = healthData?.diagnosticItems?.length || 0;
  const preventiveCount = healthData?.preventiveItems?.length || 0;

  const animValue = useRef(new Animated.Value(hasScore ? score : 0)).current;
  const lastVehicleIdRef = useRef(activeVehicleId);

  useEffect(() => {
    const vehicleChanged = lastVehicleIdRef.current !== activeVehicleId;
    lastVehicleIdRef.current = activeVehicleId;

    if (!hasScore) {
      if (vehicleChanged) {
        animValue.setValue(0);
      }
      return;
    }

    if (vehicleChanged) {
      animValue.setValue(0);
    }

    Animated.timing(animValue, {
      toValue: score,
      duration: 560,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [score, hasScore, activeVehicleId, animValue]);

  const needleRotation = useMemo(
    () =>
      animValue.interpolate({
        inputRange: [0, 100],
        outputRange: [`${START_ANGLE}deg`, `${START_ANGLE + ARC_ANGLE}deg`],
      }),
    [animValue],
  );

  // Progressive score-driven palette
  const scorePalette = useMemo(() => {
    if (!hasScore) {
      return {
        color: isDark ? 'rgba(255, 255, 255, 0.32)' : 'rgba(16, 16, 20, 0.28)',
        glow: 'transparent',
      };
    }
    if (score < 45) {
      return {
        color: BRAND,
        glow: isDark ? 'rgba(255, 93, 46, 0.16)' : 'rgba(255, 93, 46, 0.12)',
      };
    }
    if (score < 70) {
      return {
        color: isDark ? '#F5B942' : '#D97706',
        glow: isDark ? 'rgba(245, 185, 66, 0.15)' : 'rgba(217, 119, 6, 0.11)',
      };
    }
    return {
      color: isDark ? STUDIO_LIME : '#16A34A',
      glow: isDark ? 'rgba(200, 245, 80, 0.14)' : 'rgba(22, 163, 74, 0.10)',
    };
  }, [score, hasScore, isDark]);

  const statusInfo = useMemo(() => {
    if (!hasScore) {
      return {
        summary: isResolvingScore ? 'Syncing active vehicle health...' : 'Score unavailable. Check your connection.',
      };
    }

    const code = String(healthStatus?.code || '').toUpperCase();
    const rawLabel = String(healthStatus?.label || '').toUpperCase();

    if (
      urgentCount > 0 ||
      code === 'CRITICAL' ||
      rawLabel.includes('CRITICAL') ||
      rawLabel.includes('IMMEDIATE') ||
      score < 45
    ) {
      const count = urgentCount || diagCount;
      return {
        summary:
          count > 0
            ? `${count} critical check${count === 1 ? '' : 's'} pending`
            : 'Immediate inspection recommended',
      };
    }

    if (
      diagCount > 0 ||
      code === 'ATTENTION' ||
      rawLabel.includes('ATTENTION') ||
      score < 70
    ) {
      return {
        summary:
          diagCount > 0
            ? `${diagCount} diagnostic follow-up${diagCount === 1 ? '' : 's'} open`
            : 'Inspection recommended soon',
      };
    }

    if (preventiveCount > 0 && score < 90) {
      return {
        summary: `${preventiveCount} routine check${preventiveCount === 1 ? '' : 's'} coming up`,
      };
    }

    return {
      summary: 'All vehicle systems operating normally',
    };
  }, [score, hasScore, isResolvingScore, urgentCount, diagCount, preventiveCount, healthStatus]);

  const scaleLabelColor = isDark ? 'rgba(255,255,255,0.34)' : 'rgba(16,16,20,0.38)';
  const unlitTickColor = isDark ? 'rgba(255, 255, 255, 0.11)' : 'rgba(16, 16, 20, 0.11)';
  const coreRingColor = isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(16, 16, 20, 0.07)';
  const coreSurface = isDark
    ? variant === 'card'
      ? '#141419'
      : '#121216'
    : '#FFFFFF';
  const scoreFraction = hasScore ? score / 100 : -1;

  const canInteract = Boolean(isInteractive && onPress);
  const Wrapper = canInteract ? TouchableOpacity : View;
  const wrapperProps = canInteract ? { activeOpacity: 0.88, onPress } : {};
  const isCard = variant === 'card';

  return (
    <Wrapper
      style={[
        styles.root,
        isCard && [styles.cardShell, { backgroundColor: theme.surface }],
        containerStyle,
      ]}
      {...wrapperProps}
    >
      {showHeader ? (
        <View style={styles.headerRow}>
          <Text style={[styles.headerTitle, { color: theme.text }]}>Vehicle health</Text>
          {canInteract && showDetailsLink ? (
            <Text style={[styles.headerAction, { color: theme.textSecondary }]}>
              Details →
            </Text>
          ) : null}
        </View>
      ) : null}

      <View style={styles.gaugeWrap}>
        <View style={styles.dialBox}>
          {/* Ambient radial glow */}
          <View
            pointerEvents="none"
            style={[styles.ambientGlow, { backgroundColor: scorePalette.glow }]}
          />

          {/* Precomputed Scale Numbers */}
          {SCALE_POSITIONS.map(pos => (
            <View
              key={`scale-${pos.num}`}
              pointerEvents="none"
              style={[styles.scaleLabelBox, { left: pos.left, top: pos.top }]}
            >
              <Text style={[styles.scaleLabel, { color: scaleLabelColor }]}>
                {pos.num}
              </Text>
            </View>
          ))}

          {/* 49 Precision Radial Ticks */}
          {TICK_DESCRIPTORS.map(tick => {
            const lit = scoreFraction >= tick.fraction;
            return (
              <View
                key={`tick-${tick.idx}`}
                pointerEvents="none"
                style={[styles.tickRay, { transform: tick.transform }]}
              >
                <View
                  style={[
                    styles.tickBar,
                    tick.isMid && styles.tickBarMid,
                    tick.isMajor && styles.tickBarMajor,
                    {
                      backgroundColor: lit ? scorePalette.color : unlitTickColor,
                    },
                  ]}
                />
              </View>
            );
          })}

          {/* Animated Indicator Pointer & Glow Pip */}
          <Animated.View
            pointerEvents="none"
            style={[styles.needleAnchor, { transform: [{ rotate: needleRotation }] }]}
          >
            <View style={styles.needleTipWrap}>
              <View style={[styles.needlePip, { backgroundColor: scorePalette.color }]} />
              <View style={[styles.needleTip, { backgroundColor: scorePalette.color }]} />
            </View>
          </Animated.View>

          {/* Precision Sculpted Center Dial (Clean readout — no inner status badge) */}
          <View
            style={[
              styles.centerCore,
              {
                backgroundColor: coreSurface,
                borderColor: coreRingColor,
                shadowColor: isDark ? '#000000' : '#101014',
                shadowOpacity: isDark ? 0.35 : 0.08,
              },
            ]}
          >
            <Text style={[styles.centerEyebrow, { color: theme.textSecondary }]}>
              HEALTH SCORE
            </Text>
            <View style={styles.scoreRow}>
              <Text style={[styles.scoreValue, { color: theme.text }]}>
                {hasScore ? score : '--'}
              </Text>
              {hasScore ? (
                <Text style={[styles.scorePct, { color: scorePalette.color }]}>%</Text>
              ) : null}
            </View>
          </View>
        </View>
      </View>

      <View style={styles.summaryRow}>
        <Text
          style={[
            styles.summaryText,
            { color: hasScore ? scorePalette.color : theme.textSecondary },
          ]}
          numberOfLines={1}
        >
          {statusInfo.summary}
        </Text>
      </View>
    </Wrapper>
  );
};

const styles = StyleSheet.create({
  root: {
    width: '100%',
    paddingVertical: 4,
    marginBottom: 8,
  },
  cardShell: {
    borderRadius: 24,
    paddingHorizontal: 18,
    paddingVertical: 16,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  headerTitle: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 13.5,
    letterSpacing: -0.1,
  },
  headerAction: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 12,
  },
  gaugeWrap: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  dialBox: {
    width: DIAL_BOX_SIZE,
    height: 214,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  ambientGlow: {
    position: 'absolute',
    width: 174,
    height: 174,
    borderRadius: 87,
    top: 37,
  },
  scaleLabelBox: {
    position: 'absolute',
    width: 28,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scaleLabel: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 9.5,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  tickRay: {
    position: 'absolute',
    width: OUTER_RING_SIZE,
    height: OUTER_RING_SIZE,
    top: (DIAL_BOX_SIZE - OUTER_RING_SIZE) / 2,
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  tickBar: {
    width: 1.8,
    height: 8,
    borderRadius: 1,
    marginTop: 5,
  },
  tickBarMid: {
    width: 2,
    height: 11,
    marginTop: 2,
  },
  tickBarMajor: {
    width: 2.8,
    height: 15,
    borderRadius: 1.4,
    marginTop: 0,
  },
  needleAnchor: {
    position: 'absolute',
    width: OUTER_RING_SIZE,
    height: OUTER_RING_SIZE,
    top: (DIAL_BOX_SIZE - OUTER_RING_SIZE) / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  needleTipWrap: {
    position: 'absolute',
    top: -4,
    alignItems: 'center',
  },
  needlePip: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    marginBottom: 2,
  },
  needleTip: {
    width: 3,
    height: 15,
    borderRadius: 1.5,
  },
  centerCore: {
    position: 'absolute',
    top: (DIAL_BOX_SIZE - INNER_RING_SIZE) / 2,
    width: INNER_RING_SIZE,
    height: INNER_RING_SIZE,
    borderRadius: INNER_RING_SIZE / 2,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 18,
    elevation: 6,
  },
  centerEyebrow: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 8.5,
    letterSpacing: 1.2,
    marginBottom: 2,
  },
  scoreRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
  },
  scoreValue: {
    fontFamily: 'Inter_24pt-Bold',
    fontSize: 44,
    lineHeight: 48,
    letterSpacing: -1.6,
    fontVariant: ['tabular-nums'],
  },
  scorePct: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 16,
    marginLeft: 2,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  summaryText: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 12.5,
  },
});

export default React.memo(VehicleHealthSpeedometer);
