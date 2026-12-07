import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';

const EMPTY_STEPS = [];

const formatDs = ds =>
  ds < 600
    ? `${(ds / 10).toFixed(1)}s`
    : `${Math.floor(ds / 600)}m ${((ds % 600) / 10).toFixed(1)}s`;

/**
 * ThoughtLine — React Native port of React Bits <ThoughtLine />.
 *
 * Shows a breathing sparkle glyph + label + live tabular elapsed timer,
 * plus an optional collapsible trace of reasoning steps with a pulsing
 * active indicator and ticks for completed steps.
 */
export default function ThoughtLine({
  label = 'Thinking…',
  doneLabel = '',
  renderLabel,
  glyph = 'sparkle',
  steps = EMPTY_STEPS,
  collapsible = true,
  collapseOnSettle = true,
  color = '#F5F5F7',
  glyphColor = '',
  fontSize = 14,
  breathPeriod = 1.6,
  breathDepth = 0.45,
  shimmer = true,
  settleDuration = 350,
  working = true,
  settleAfter = 0,
  elapsed,
  showTimer = true,
  onSettle,
  style,
  testID,
}) {
  const [autoSettled, setAutoSettled] = useState(false);
  const [open, setOpen] = useState(true);
  const [ds, setDs] = useState(() =>
    elapsed != null ? Math.round(elapsed * 10) : 0,
  );

  const isWorking = working && !autoSettled;
  const doneText = doneLabel || (showTimer ? 'Thought for' : 'Done thinking');
  const hasTrace = Array.isArray(steps) && steps.length > 0;
  const canToggle = hasTrace && collapsible;
  const trough = Math.max(0.15, 1 - breathDepth);

  const glyphOpacity = useRef(new Animated.Value(1)).current;
  const labelOpacity = useRef(new Animated.Value(1)).current;
  const pulseOpacity = useRef(new Animated.Value(0.45)).current;
  const chevronAnim = useRef(new Animated.Value(open ? 1 : 0)).current;
  const dsRef = useRef(ds);
  const onSettleRef = useRef(onSettle);
  onSettleRef.current = onSettle;

  useEffect(() => {
    if (working) {
      setAutoSettled(false);
    }
  }, [working]);

  useEffect(() => {
    if (isWorking) {
      setOpen(true);
    } else if (collapseOnSettle) {
      setOpen(false);
    }
  }, [isWorking, collapseOnSettle]);

  useEffect(() => {
    Animated.timing(chevronAnim, {
      toValue: open ? 1 : 0,
      duration: 200,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [open, chevronAnim]);

  // Breathing animation for glyph, label, and active step dot
  useEffect(() => {
    const halfDuration = Math.max(250, Math.round((breathPeriod * 1000) / 2));
    const animations = [];

    if (isWorking && breathDepth > 0) {
      const glyphLoop = Animated.loop(
        Animated.sequence([
          Animated.timing(glyphOpacity, {
            toValue: trough,
            duration: halfDuration,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(glyphOpacity, {
            toValue: 1,
            duration: halfDuration,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ]),
      );
      animations.push(glyphLoop);
      glyphLoop.start();

      const labelLoop = Animated.loop(
        Animated.sequence([
          Animated.delay(140),
          Animated.timing(labelOpacity, {
            toValue: shimmer ? Math.max(0.5, trough + 0.1) : trough,
            duration: halfDuration,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(labelOpacity, {
            toValue: 1,
            duration: halfDuration,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ]),
      );
      animations.push(labelLoop);
      labelLoop.start();

      const dotLoop = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseOpacity, {
            toValue: 1,
            duration: halfDuration,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(pulseOpacity, {
            toValue: 0.35,
            duration: halfDuration,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ]),
      );
      animations.push(dotLoop);
      dotLoop.start();
    } else {
      Animated.parallel([
        Animated.timing(glyphOpacity, {
          toValue: isWorking ? 1 : 0.55,
          duration: settleDuration,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(labelOpacity, {
          toValue: isWorking ? 1 : 0.78,
          duration: settleDuration,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start();
    }

    return () => {
      animations.forEach(a => a.stop());
    };
  }, [
    breathDepth,
    breathPeriod,
    glyphOpacity,
    isWorking,
    labelOpacity,
    pulseOpacity,
    settleDuration,
    shimmer,
    trough,
  ]);

  // Live decisecond timer
  useEffect(() => {
    if (elapsed != null) {
      const nextDs = Math.round(elapsed * 10);
      dsRef.current = nextDs;
      setDs(nextDs);
      return undefined;
    }

    if (!isWorking) return undefined;

    const startedAt = Date.now();
    dsRef.current = 0;
    setDs(0);

    const id = setInterval(() => {
      const nextDs = Math.floor((Date.now() - startedAt) / 100);
      dsRef.current = nextDs;
      setDs(nextDs);
      if (settleAfter > 0 && nextDs >= Math.round(settleAfter * 10)) {
        setAutoSettled(true);
      }
    }, 100);

    return () => clearInterval(id);
  }, [elapsed, isWorking, settleAfter]);

  useEffect(() => {
    if (!isWorking) {
      onSettleRef.current?.(dsRef.current / 10);
    }
  }, [isWorking]);

  const chevronRotate = chevronAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '180deg'],
  });

  const resolvedGlyphColor = glyphColor || color;
  const activeText = isWorking ? label : doneText;
  const stepFontSize = Math.max(11.5, Math.round(fontSize * 0.85 * 10) / 10);

  const headContent = (
    <View style={styles.headRow}>
      {glyph !== 'none' ? (
        <Animated.View style={[styles.glyphWrap, { opacity: glyphOpacity }]}>
          {glyph === 'sparkle' ? (
            <Icon
              name="auto-awesome"
              size={Math.round(fontSize * 1.05)}
              color={resolvedGlyphColor}
            />
          ) : glyph === 'dot' ? (
            <View
              style={[
                styles.dotGlyph,
                {
                  width: Math.round(fontSize * 0.45),
                  height: Math.round(fontSize * 0.45),
                  borderRadius: Math.round(fontSize * 0.25),
                  backgroundColor: resolvedGlyphColor,
                },
              ]}
            />
          ) : (
            glyph
          )}
        </Animated.View>
      ) : null}

      <Animated.Text
        style={[
          styles.headLabel,
          {
            color,
            fontSize,
            opacity: labelOpacity,
          },
        ]}
        numberOfLines={1}
      >
        {renderLabel ? renderLabel(activeText, isWorking) : activeText}
      </Animated.Text>

      {showTimer ? (
        <Text
          style={[
            styles.timerText,
            {
              color,
              fontSize: Math.max(11, fontSize - 1),
              opacity: isWorking ? 0.55 : 0.75,
            },
          ]}
        >
          {formatDs(ds)}
        </Text>
      ) : null}

      {canToggle ? (
        <Animated.View
          style={[styles.chevronWrap, { transform: [{ rotate: chevronRotate }] }]}
        >
          <Icon name="keyboard-arrow-down" size={fontSize + 2} color={color} />
        </Animated.View>
      ) : null}
    </View>
  );

  return (
    <View testID={testID} style={[styles.root, style]}>
      {canToggle ? (
        <Pressable
          onPress={() => setOpen(v => !v)}
          hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
        >
          {headContent}
        </Pressable>
      ) : (
        headContent
      )}

      {hasTrace && open ? (
        <View style={styles.stepsWrap}>
          {steps.map((stepText, idx) => {
            const done = !isWorking || idx < steps.length - 1;
            return (
              <View key={`${idx}-${stepText}`} style={styles.stepRow}>
                <View style={styles.stepMark}>
                  {done ? (
                    <Icon
                      name="check"
                      size={stepFontSize}
                      color={resolvedGlyphColor}
                      style={{ opacity: 0.7 }}
                    />
                  ) : (
                    <Animated.View
                      style={[
                        styles.stepPulseDot,
                        {
                          backgroundColor: resolvedGlyphColor,
                          opacity: pulseOpacity,
                        },
                      ]}
                    />
                  )}
                </View>
                <Text
                  style={[
                    styles.stepText,
                    {
                      color,
                      fontSize: stepFontSize,
                      opacity: done ? 0.55 : 0.9,
                    },
                  ]}
                  numberOfLines={2}
                >
                  {stepText}
                </Text>
              </View>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    alignItems: 'flex-start',
  },
  headRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  glyphWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotGlyph: {},
  headLabel: {
    fontFamily: 'Inter_18pt-Medium',
    letterSpacing: -0.1,
  },
  timerText: {
    fontFamily: 'Inter_18pt-Medium',
    fontVariant: ['tabular-nums'],
  },
  chevronWrap: {
    opacity: 0.55,
  },
  stepsWrap: {
    paddingTop: 8,
    paddingLeft: 18,
    gap: 5,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  stepMark: {
    width: 14,
    height: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepPulseDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  stepText: {
    fontFamily: 'Inter_18pt-Regular',
    flexShrink: 1,
  },
});
