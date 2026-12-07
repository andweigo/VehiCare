import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  PanResponder,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';

const PAD = 4;
const MIN_PENDING_MS = 300;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const getContrastColor = hex => {
  if (typeof hex !== 'string') return '#111111';
  const raw = hex.replace('#', '');
  const full =
    raw.length === 3
      ? [...raw].map(ch => ch + ch).join('')
      : raw.slice(0, 6);
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return '#ffffff';
  const yiq =
    (((n >> 16) & 255) * 299 +
      ((n >> 8) & 255) * 587 +
      (n & 255) * 114) /
    1000;
  return yiq >= 128 ? '#111111' : '#ffffff';
};

/**
 * SlideCommit — React Native port of React Bits <SlideCommit />.
 *
 * Drag the pill capsule across the track to commit an action:
 * - Wipes the centered instruction label as you drag
 * - Springs home with bounce if released early
 * - Shows pending spinner if `onConfirm()` returns a Promise
 * - Unfurls into a full-width success pill with landing dip on resolve
 * - Shakes and shows danger error label on reject
 */
export default function SlideCommit({
  label = 'Slide to pay',
  doneLabel = 'Paid',
  errorLabel = 'Payment failed',
  onConfirm,
  onDone,
  onError,
  trackColor = '#262626',
  handleColor = '#f5f5f5',
  successColor = '#22c55e',
  dangerColor = '#e5484d',
  width = '100%',
  height = 56,
  radius = 28,
  speed = 50,
  returnBounce = 0.38,
  landingDip = 0.026,
  holdMs = 1500,
  disabled = false,
  icon,
  style,
  testID,
}) {
  const [phase, setPhase] = useState('idle');
  const [measuredWidth, setMeasuredWidth] = useState(
    typeof width === 'number' ? width : 280,
  );

  const gripSize = height - PAD * 2;
  const innerWidth = Math.max(gripSize + 1, measuredWidth - PAD * 2);
  const travel = Math.max(1, innerWidth - gripSize);
  const clampedRadius = clamp(radius, 0, height / 2);
  const gripRadius = Math.max(0, clampedRadius - PAD);

  const x = useRef(new Animated.Value(0)).current;
  const shakeX = useRef(new Animated.Value(0)).current;
  const trackPulse = useRef(new Animated.Value(1)).current;
  const doneOpacity = useRef(new Animated.Value(0)).current;

  const phaseRef = useRef('idle');
  const disabledRef = useRef(disabled);
  const travelRef = useRef(travel);
  const runIdRef = useRef(0);
  const holdTimerRef = useRef(null);
  const homeTimerRef = useRef(null);
  const latestRef = useRef({
    onConfirm,
    onDone,
    onError,
    holdMs,
    landingDip,
    speed,
    returnBounce,
  });

  disabledRef.current = disabled;
  travelRef.current = travel;
  latestRef.current = {
    onConfirm,
    onDone,
    onError,
    holdMs,
    landingDip,
    speed,
    returnBounce,
  };

  useEffect(() => {
    return () => {
      runIdRef.current += 1;
      if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
      if (homeTimerRef.current) clearTimeout(homeTimerRef.current);
      x.stopAnimation();
      shakeX.stopAnimation();
      trackPulse.stopAnimation();
    };
  }, [shakeX, trackPulse, x]);

  const setPhaseSync = useCallback(next => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  const springHome = useCallback(
    (velocity = 0) => {
      const { speed: spd, returnBounce: bounce } = latestRef.current;
      const tension = 120 + (clamp(spd, 0, 100) / 100) * 180;
      const friction = Math.max(8, 22 * (1 - clamp(bounce, 0, 0.5)));
      Animated.spring(x, {
        toValue: 0,
        tension,
        friction,
        velocity: Math.min(0, velocity),
        useNativeDriver: false,
      }).start();
    },
    [x],
  );

  const resetToIdle = useCallback(() => {
    setPhaseSync('idle');
    Animated.timing(doneOpacity, {
      toValue: 0,
      duration: 180,
      useNativeDriver: true,
    }).start();
    springHome(0);
  }, [doneOpacity, setPhaseSync, springHome]);

  const handleResolve = useCallback(() => {
    setPhaseSync('done');
    Animated.timing(doneOpacity, {
      toValue: 1,
      duration: 200,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();

    const { landingDip: dip, holdMs: hold, onDone: doneCb } = latestRef.current;
    if (dip > 0) {
      Animated.sequence([
        Animated.timing(trackPulse, {
          toValue: 1 - dip,
          duration: 180,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(trackPulse, {
          toValue: 1,
          duration: 240,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start();
    }

    doneCb?.();

    if (hold > 0) {
      if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
      holdTimerRef.current = setTimeout(() => {
        resetToIdle();
      }, hold);
    }
  }, [doneOpacity, resetToIdle, setPhaseSync, trackPulse]);

  const handleReject = useCallback(
    reason => {
      setPhaseSync('error');
      latestRef.current.onError?.(reason);

      Animated.sequence([
        Animated.timing(shakeX, { toValue: -6, duration: 55, useNativeDriver: true }),
        Animated.timing(shakeX, { toValue: 6, duration: 60, useNativeDriver: true }),
        Animated.timing(shakeX, { toValue: -4, duration: 55, useNativeDriver: true }),
        Animated.timing(shakeX, { toValue: 4, duration: 55, useNativeDriver: true }),
        Animated.timing(shakeX, { toValue: 0, duration: 50, useNativeDriver: true }),
      ]).start();

      if (homeTimerRef.current) clearTimeout(homeTimerRef.current);
      homeTimerRef.current = setTimeout(() => {
        springHome(0);
      }, 260);

      if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
      holdTimerRef.current = setTimeout(() => {
        setPhaseSync('idle');
      }, Math.max(latestRef.current.holdMs || 1500, 1500));
    },
    [setPhaseSync, shakeX, springHome],
  );

  const triggerCommit = useCallback(() => {
    if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
    const id = ++runIdRef.current;
    x.setValue(travelRef.current);

    let result;
    try {
      result = latestRef.current.onConfirm?.();
    } catch (err) {
      handleReject(err);
      return;
    }

    const isPromise = result && typeof result.then === 'function';
    if (!isPromise) {
      handleResolve();
      return;
    }

    setPhaseSync('pending');
    const startedAt = Date.now();
    const runAfterMinPending = fn => {
      const wait = Math.max(0, MIN_PENDING_MS - (Date.now() - startedAt));
      setTimeout(() => {
        if (id === runIdRef.current) {
          fn();
        }
      }, wait);
    };

    result.then(
      () => runAfterMinPending(handleResolve),
      err => runAfterMinPending(() => handleReject(err)),
    );
  }, [handleReject, handleResolve, setPhaseSync, x]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () =>
          !disabledRef.current &&
          phaseRef.current !== 'pending' &&
          phaseRef.current !== 'done',
        onMoveShouldSetPanResponder: (_, gesture) =>
          !disabledRef.current &&
          phaseRef.current !== 'pending' &&
          phaseRef.current !== 'done' &&
          Math.abs(gesture.dx) > 4,
        onPanResponderGrant: () => {
          x.stopAnimation();
          if (phaseRef.current === 'error') {
            setPhaseSync('idle');
          }
        },
        onPanResponderMove: (_, gesture) => {
          const next = clamp(gesture.dx, 0, travelRef.current);
          x.setValue(next);
        },
        onPanResponderRelease: (_, gesture) => {
          const finalX = clamp(gesture.dx, 0, travelRef.current);
          if (finalX >= travelRef.current * 0.88) {
            triggerCommit();
          } else {
            springHome(gesture.vx);
          }
        },
        onPanResponderTerminate: (_, gesture) => {
          springHome(gesture.vx);
        },
      }),
    [setPhaseSync, springHome, triggerCommit, x],
  );

  const capsuleWidth = x.interpolate({
    inputRange: [0, travel],
    outputRange: [gripSize, innerWidth],
    extrapolate: 'clamp',
  });

  const labelOpacity = x.interpolate({
    inputRange: [0, travel * 0.55],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });

  const arrowOpacity = x.interpolate({
    inputRange: [0, travel * 0.55, travel * 0.95],
    outputRange: [1, 1, 0],
    extrapolate: 'clamp',
  });

  const capsuleBg =
    phase === 'done'
      ? successColor
      : phase === 'error'
      ? dangerColor
      : handleColor;
  const onCapsuleColor = getContrastColor(capsuleBg);
  const onTrackColor = getContrastColor(trackColor);
  const fontSize = clamp(Math.round(height * 0.25), 13, 16);
  const iconSize = Math.round(gripSize * 0.44);

  return (
    <Animated.View
      testID={testID}
      style={[
        styles.root,
        {
          width,
          height,
          opacity: disabled ? 0.5 : 1,
          transform: [{ translateX: shakeX }, { scale: trackPulse }],
        },
        style,
      ]}
      onLayout={e => {
        const w = e.nativeEvent.layout.width;
        if (w > 0 && Math.abs(w - measuredWidth) > 1) {
          setMeasuredWidth(w);
        }
      }}
    >
      <View
        style={[
          styles.track,
          {
            borderRadius: clampedRadius,
            backgroundColor: trackColor,
          },
        ]}
        {...panResponder.panHandlers}
      >
        {/* Instruction / Error Label */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.labelOverlay,
            { opacity: phase === 'error' ? 1 : labelOpacity },
          ]}
        >
          <Text
            style={[
              styles.labelText,
              {
                fontSize,
                color:
                  phase === 'error'
                    ? dangerColor
                    : onTrackColor === '#111111'
                    ? 'rgba(17,17,17,0.55)'
                    : 'rgba(245,245,245,0.6)',
              },
            ]}
            numberOfLines={1}
          >
            {phase === 'error' ? errorLabel : label}
          </Text>
        </Animated.View>

        {/* Expanding Capsule / Handle */}
        <Animated.View
          style={[
            styles.capsule,
            {
              width: phase === 'done' ? innerWidth : capsuleWidth,
              height: gripSize,
              borderRadius: gripRadius,
              backgroundColor: capsuleBg,
            },
          ]}
        >
          {phase === 'pending' ? (
            <ActivityIndicator size="small" color={onCapsuleColor} />
          ) : phase === 'done' ? (
            <Animated.View style={[styles.doneRow, { opacity: doneOpacity }]}>
              <Icon
                name="check"
                size={Math.round(gripSize * 0.42)}
                color={onCapsuleColor}
              />
              <Text
                style={[styles.doneText, { color: onCapsuleColor, fontSize }]}
                numberOfLines={1}
              >
                {doneLabel}
              </Text>
            </Animated.View>
          ) : (
            <Animated.View
              style={[
                styles.handleIconWrap,
                { width: gripSize, opacity: arrowOpacity },
              ]}
            >
              {icon || (
                <Icon
                  name="arrow-forward"
                  size={iconSize}
                  color={onCapsuleColor}
                />
              )}
            </Animated.View>
          )}
        </Animated.View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    justifyContent: 'center',
  },
  track: {
    flex: 1,
    justifyContent: 'center',
    padding: PAD,
    overflow: 'hidden',
  },
  labelOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 56,
  },
  labelText: {
    fontFamily: 'Inter_18pt-SemiBold',
    letterSpacing: -0.1,
  },
  capsule: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  handleIconWrap: {
    alignSelf: 'flex-end',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
  },
  doneText: {
    fontFamily: 'Inter_18pt-Bold',
    letterSpacing: -0.1,
  },
});
