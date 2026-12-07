import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  AppState,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';

const SIZES = {
  sm: { height: 36, font: 12.5, icon: 15, px: 14 },
  md: { height: 42, font: 13.5, icon: 16, px: 18 },
  lg: { height: 50, font: 14.5, icon: 18, px: 22 },
};

/**
 * FuseButton — React Native port of React Bits <FuseButton />.
 *
 * Phases:
 * - idle: shows primary action label + icon
 * - armed: crossfades to Undo face while an outline/edge fuse burns down over `undoWindow` ms
 * - settled: (when settle="stay") displays checkmark + doneLabel
 */
export default function FuseButton({
  label = 'Mark done',
  undoLabel = 'Undo',
  doneLabel = 'Done',
  icon,
  showIcon = true,
  color = '#f5f5f5',
  undoColor = '#FF5D2E',
  background = '#27272a',
  fuseColor = '#f5a524',
  size = 'md',
  radius = 22,
  undoWindow = 4000,
  fuse = 'outline',
  fuseThickness = 2,
  crossfadeMs = 200,
  commitOn = 'press',
  settle = 'reset',
  disabled = false,
  onCommit,
  onUndo,
  onFuseEnd,
  onPhaseChange,
  style,
  testID,
}) {
  const preset = SIZES[size] || SIZES.md;
  const [phase, setPhase] = useState('idle');
  const [layout, setLayout] = useState({ width: 0, height: preset.height });

  const pressScale = useRef(new Animated.Value(1)).current;
  const fuseProgress = useRef(new Animated.Value(1)).current; // 1 = full, 0 = burned out
  const idleOpacity = useRef(new Animated.Value(1)).current;
  const armedOpacity = useRef(new Animated.Value(0)).current;
  const settledOpacity = useRef(new Animated.Value(0)).current;
  const undoIconRotate = useRef(new Animated.Value(0)).current;

  const fuseAnimRef = useRef(null);
  const progressValueRef = useRef(1);
  const phaseRef = useRef('idle');
  const mountedRef = useRef(true);
  const latestRef = useRef({
    onCommit,
    onUndo,
    onFuseEnd,
    onPhaseChange,
    commitOn,
    settle,
    undoWindow,
  });
  latestRef.current = {
    onCommit,
    onUndo,
    onFuseEnd,
    onPhaseChange,
    commitOn,
    settle,
    undoWindow,
  };

  useEffect(() => {
    mountedRef.current = true;
    const listenerId = fuseProgress.addListener(({ value }) => {
      progressValueRef.current = value;
    });
    return () => {
      mountedRef.current = false;
      fuseProgress.removeListener(listenerId);
      fuseAnimRef.current?.stop();
    };
  }, [fuseProgress]);

  const animatePhaseFaces = useCallback(
    nextPhase => {
      const duration = Math.max(0, crossfadeMs);
      Animated.parallel([
        Animated.timing(idleOpacity, {
          toValue: nextPhase === 'idle' ? 1 : 0,
          duration,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(armedOpacity, {
          toValue: nextPhase === 'armed' ? 1 : 0,
          duration,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(settledOpacity, {
          toValue: nextPhase === 'settled' ? 1 : 0,
          duration,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(undoIconRotate, {
          toValue: nextPhase === 'armed' ? 1 : 0,
          duration,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start();
    },
    [armedOpacity, crossfadeMs, idleOpacity, settledOpacity, undoIconRotate],
  );

  const transitionPhase = useCallback(
    nextPhase => {
      phaseRef.current = nextPhase;
      setPhase(nextPhase);
      animatePhaseFaces(nextPhase);
      latestRef.current.onPhaseChange?.(nextPhase);
    },
    [animatePhaseFaces],
  );

  const startFuse = useCallback(
    (fromValue = 1) => {
      fuseAnimRef.current?.stop();
      fuseProgress.setValue(fromValue);
      progressValueRef.current = fromValue;

      const remainingMs = Math.max(50, Math.round(latestRef.current.undoWindow * fromValue));
      const anim = Animated.timing(fuseProgress, {
        toValue: 0,
        duration: remainingMs,
        easing: Easing.linear,
        useNativeDriver: false,
      });
      fuseAnimRef.current = anim;

      anim.start(({ finished }) => {
        if (!finished || !mountedRef.current || phaseRef.current !== 'armed') {
          return;
        }
        const {
          onFuseEnd: handleFuseEnd,
          onCommit: handleCommit,
          commitOn: mode,
          settle: settleMode,
        } = latestRef.current;

        handleFuseEnd?.();
        let commitResult;
        if (mode === 'fuseEnd') {
          commitResult = handleCommit?.('fuseEnd');
        }
        transitionPhase(settleMode === 'stay' ? 'settled' : 'idle');
        if (commitResult && typeof commitResult.then === 'function') {
          Promise.resolve(commitResult).then(
            succeeded => {
              if (
                succeeded === false &&
                mountedRef.current &&
                phaseRef.current === 'settled'
              ) {
                transitionPhase('idle');
              }
            },
            error => {
              console.warn('FuseButton commit failed:', error?.message || error);
              if (mountedRef.current && phaseRef.current === 'settled') {
                transitionPhase('idle');
              }
            },
          );
        } else if (commitResult === false && phaseRef.current === 'settled') {
          transitionPhase('idle');
        }
      });
    },
    [fuseProgress, transitionPhase],
  );

  // Pause fuse while app is backgrounded, resume when active again
  useEffect(() => {
    const sub = AppState.addEventListener?.('change', nextState => {
      if (phaseRef.current !== 'armed') return;
      if (nextState === 'background' || nextState === 'inactive') {
        fuseAnimRef.current?.stop();
      } else if (nextState === 'active' && progressValueRef.current > 0) {
        startFuse(progressValueRef.current);
      }
    });
    return () => {
      sub?.remove?.();
    };
  }, [startFuse]);

  const handlePress = useCallback(() => {
    if (phaseRef.current === 'idle') {
      if (disabled) return;
      if (latestRef.current.commitOn === 'press') {
        latestRef.current.onCommit?.('press');
      }
      transitionPhase('armed');
      startFuse(1);
      return;
    }

    if (phaseRef.current === 'armed') {
      fuseAnimRef.current?.stop();
      fuseProgress.setValue(0);
      progressValueRef.current = 0;
      latestRef.current.onUndo?.();
      transitionPhase('idle');
    }
  }, [disabled, fuseProgress, startFuse, transitionPhase]);

  const handlePressIn = () => {
    const pressable = phaseRef.current === 'armed' || (phaseRef.current === 'idle' && !disabled);
    if (!pressable) return;
    Animated.timing(pressScale, {
      toValue: 0.97,
      duration: 120,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    Animated.timing(pressScale, {
      toValue: 1,
      duration: 150,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  };

  const undoSpin = undoIconRotate.interpolate({
    inputRange: [0, 1],
    outputRange: ['-70deg', '0deg'],
  });

  const resolvedRadius = Math.min(radius, layout.height / 2 || preset.height / 2);
  const w = Math.max(layout.width, 1);
  const h = Math.max(layout.height, preset.height);

  // Outline clockwise rim segments synchronized to fuseProgress (1 -> 0):
  // Burns clockwise starting top-left -> top-right -> bottom-right -> bottom-left -> top-left
  const perimeter = 2 * (w + h);
  const segLeftEnd = h / perimeter;
  const segBottomEnd = (h + w) / perimeter;
  const segRightEnd = (2 * h + w) / perimeter;

  const topWidth = fuseProgress.interpolate({
    inputRange: [0, segRightEnd, 1],
    outputRange: [0, 0, w],
    extrapolate: 'clamp',
  });
  const rightHeight = fuseProgress.interpolate({
    inputRange: [0, segBottomEnd, segRightEnd, 1],
    outputRange: [0, 0, h, h],
    extrapolate: 'clamp',
  });
  const bottomWidth = fuseProgress.interpolate({
    inputRange: [0, segLeftEnd, segBottomEnd, 1],
    outputRange: [0, 0, w, w],
    extrapolate: 'clamp',
  });
  const leftHeight = fuseProgress.interpolate({
    inputRange: [0, segLeftEnd, 1],
    outputRange: [0, h, h],
    extrapolate: 'clamp',
  });

  const lineWidth = fuseProgress.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
    extrapolate: 'clamp',
  });

  const actionIconNode =
    !showIcon ? null : icon !== undefined ? (
      icon
    ) : (
      <Icon name="check-circle-outline" size={preset.icon} color={color} />
    );

  const lineHeight = Math.round(preset.font * 1.25);

  return (
    <Animated.View
      style={[
        styles.root,
        {
          height: preset.height,
          borderRadius: resolvedRadius,
          backgroundColor: background,
          opacity: phase === 'idle' && disabled ? 0.55 : 1,
          transform: [{ scale: pressScale }],
        },
        style,
      ]}
      onLayout={e => {
        const { width, height } = e.nativeEvent.layout;
        if (width > 0 && (width !== layout.width || height !== layout.height)) {
          setLayout({ width, height });
        }
      }}
    >
      <Pressable
        testID={testID}
        onPress={handlePress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        disabled={(phase === 'idle' && disabled) || phase === 'settled'}
        accessibilityRole="button"
        accessibilityState={{ disabled: (phase === 'idle' && disabled) || phase === 'settled' }}
        accessibilityLabel={
          phase === 'armed' ? undoLabel : phase === 'settled' ? doneLabel : label
        }
        style={[styles.pressable, { height: preset.height, paddingHorizontal: preset.px }]}
      >
        {/* Invisible sizer ensures pill width accommodates the longest face */}
        <View style={[styles.sizerWrap, { height: preset.height }]} pointerEvents="none">
          <View style={[styles.sizerRow, { gap: showIcon ? preset.icon + 2 : 0 }]}>
            {showIcon ? <View style={{ width: preset.icon, height: preset.icon }} /> : null}
            <Text style={[styles.labelText, { fontSize: preset.font, lineHeight }]} numberOfLines={1}>
              {label}
            </Text>
          </View>
        </View>

        {/* IDLE FACE */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.face,
            { height: preset.height, paddingHorizontal: preset.px, opacity: idleOpacity },
          ]}
        >
          {showIcon ? (
            <View style={[styles.faceIcon, { left: preset.px }]}>{actionIconNode}</View>
          ) : null}
          <Text
            includeFontPadding={false}
            style={[styles.labelText, styles.faceLabel, { color, fontSize: preset.font, lineHeight }]}
            numberOfLines={1}
          >
            {label}
          </Text>
        </Animated.View>

        {/* ARMED / UNDO FACE */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.face,
            { height: preset.height, paddingHorizontal: preset.px, opacity: armedOpacity },
          ]}
        >
          {showIcon ? (
            <View style={[styles.faceIcon, { left: preset.px }]}>
              <Animated.View style={{ transform: [{ rotate: undoSpin }] }}>
                <Icon name="undo" size={preset.icon} color={fuseColor} />
              </Animated.View>
            </View>
          ) : null}
          <Text
            includeFontPadding={false}
            style={[styles.labelText, styles.faceLabel, { color: undoColor, fontSize: preset.font, lineHeight }]}
            numberOfLines={1}
          >
            {undoLabel}
          </Text>
        </Animated.View>

        {/* SETTLED / DONE FACE */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.face,
            { height: preset.height, paddingHorizontal: preset.px, opacity: settledOpacity },
          ]}
        >
          {showIcon ? (
            <View style={[styles.faceIcon, { left: preset.px }]}>
              <Icon name="check" size={preset.icon} color={fuseColor} />
            </View>
          ) : null}
          <Text
            includeFontPadding={false}
            style={[styles.labelText, styles.faceLabel, { color, fontSize: preset.font, lineHeight }]}
            numberOfLines={1}
          >
            {doneLabel}
          </Text>
        </Animated.View>
      </Pressable>

      {/* FUSE RIM / LINE */}
      {phase === 'armed' && fuse === 'outline' && layout.width > 0 ? (
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { borderRadius: resolvedRadius, overflow: 'hidden' }]}
        >
          {/* Top edge (burns left -> right) */}
          <Animated.View
            style={{
              position: 'absolute',
              top: 0,
              right: 0,
              height: fuseThickness,
              width: topWidth,
              backgroundColor: fuseColor,
            }}
          />
          {/* Right edge (burns top -> bottom) */}
          <Animated.View
            style={{
              position: 'absolute',
              bottom: 0,
              right: 0,
              width: fuseThickness,
              height: rightHeight,
              backgroundColor: fuseColor,
            }}
          />
          {/* Bottom edge (burns right -> left) */}
          <Animated.View
            style={{
              position: 'absolute',
              bottom: 0,
              left: 0,
              height: fuseThickness,
              width: bottomWidth,
              backgroundColor: fuseColor,
            }}
          />
          {/* Left edge (burns bottom -> top) */}
          <Animated.View
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: fuseThickness,
              height: leftHeight,
              backgroundColor: fuseColor,
            }}
          />
        </View>
      ) : null}

      {phase === 'armed' && (fuse === 'bottom' || fuse === 'top' || layout.width === 0) ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.edgeFuse,
            fuse === 'top' ? styles.edgeFuseTop : styles.edgeFuseBottom,
            {
              height: fuseThickness,
              width: lineWidth,
              backgroundColor: fuseColor,
            },
          ]}
        />
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    position: 'relative',
    overflow: 'hidden',
    alignSelf: 'flex-start',
    justifyContent: 'center',
  },
  pressable: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  sizerWrap: {
    opacity: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sizerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  face: {
    ...StyleSheet.absoluteFillObject,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  faceIcon: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    justifyContent: 'center',
  },
  faceLabel: {
    textAlign: 'center',
    textAlignVertical: 'center',
    includeFontPadding: false,
  },
  labelText: {
    fontFamily: 'Inter_18pt-SemiBold',
    letterSpacing: 0.1,
  },
  edgeFuse: {
    position: 'absolute',
    left: 0,
  },
  edgeFuseBottom: {
    bottom: 0,
  },
  edgeFuseTop: {
    top: 0,
  },
});
