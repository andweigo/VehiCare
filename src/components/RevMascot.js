import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Image, StyleSheet } from 'react-native';

const REV_ASSETS = {
  wave: require('../assets/rev/rev_wave.png'),
  scan: require('../assets/rev/rev_scan.png'),
  wrench: require('../assets/rev/rev_wrench.png'),
  alert: require('../assets/rev/rev_alert.png'),
  clear: require('../assets/rev/rev_clear.png'),
  severity_low: require('../assets/rev/rev_severity_low.png'),
  severity_moderate: require('../assets/rev/rev_severity_moderate.png'),
  severity_high: require('../assets/rev/rev_severity_high.png'),
  severity_critical: require('../assets/rev/rev_severity_critical.png'),
};

/**
 * Resolve the matching Revy diagnostic severity pose from a severity string.
 */
export const getSeverityMascotPose = severity => {
  const s = String(severity || '').trim().toUpperCase();
  if (s === 'CRITICAL' || s === 'EXTREME' || s === 'EMERGENCY') return 'severity_critical';
  if (s === 'HIGH' || s === 'URGENT' || s === 'SEVERE') return 'severity_high';
  if (s === 'MODERATE' || s === 'MEDIUM' || s === 'ATTENTION') return 'severity_moderate';
  if (s === 'LOW' || s === 'ROUTINE' || s === 'MINOR') return 'severity_low';
  return 'scan';
};

/**
 * Revy — VehiCare's Pit-Crew Mechanic Fox mascot.
 * Renders directly on transparent canvas (no background card/circle).
 * Supports poses: 'wave' | 'scan' | 'wrench' | 'alert' | 'clear'
 * and diagnostic severity poses: 'severity_low' | 'severity_moderate' | 'severity_high' | 'severity_critical'.
 */
const RevMascot = React.memo(({
  pose = 'wave',
  size = 44,
  animated = true,
  style,
}) => {
  const floatAnim = useRef(new Animated.Value(0)).current;
  const tiltAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!animated) {
      floatAnim.setValue(0);
      tiltAnim.setValue(0);
      return;
    }

    const bobLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, {
          toValue: 1,
          duration: pose === 'alert' ? 1100 : 1550,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(floatAnim, {
          toValue: 0,
          duration: pose === 'alert' ? 1100 : 1550,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );

    const tiltLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(tiltAnim, {
          toValue: 1,
          duration: pose === 'wave' ? 900 : 1800,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(tiltAnim, {
          toValue: -1,
          duration: pose === 'wave' ? 900 : 1800,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(tiltAnim, {
          toValue: 0,
          duration: pose === 'wave' ? 900 : 1800,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );

    bobLoop.start();
    tiltLoop.start();

    return () => {
      bobLoop.stop();
      tiltLoop.stop();
    };
  }, [animated, pose, floatAnim, tiltAnim]);

  const translateY = floatAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, pose === 'alert' ? -2.5 : -3],
  });

  const rotate = tiltAnim.interpolate({
    inputRange: [-1, 0, 1],
    outputRange: pose === 'wave' ? ['-3deg', '0deg', '3deg'] : ['-1.5deg', '0deg', '1.5deg'],
  });

  const scale = floatAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, pose === 'alert' || pose === 'clear' ? 1.035 : 1.015],
  });

  const source = REV_ASSETS[pose] || REV_ASSETS.wave;

  return (
    <Animated.View
      style={[
        {
          width: size,
          height: size,
          transform: animated ? [{ translateY }, { rotate }, { scale }] : undefined,
        },
        style,
      ]}
    >
      <Image
        source={source}
        style={styles.image}
        resizeMode="contain"
        accessibilityIgnoresInvertColors
      />
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  image: {
    width: '100%',
    height: '100%',
  },
});

export default RevMascot;
