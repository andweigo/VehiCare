import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { BRAND, STUDIO_CYAN } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import RevMascot from './RevMascot';

const THINKING_MESSAGES = [
  'Revy is analyzing vehicle symptoms...',
  'Checking likely mechanical causes...',
  'Reviewing maintenance context...',
  'Preparing clear next steps...',
];

const AiThinkingBubble = () => {
  const { theme } = useTheme();
  const dot1Anim = useRef(new Animated.Value(0)).current;
  const dot2Anim = useRef(new Animated.Value(0)).current;
  const dot3Anim = useRef(new Animated.Value(0)).current;
  const [messageIndex, setMessageIndex] = React.useState(0);

  useEffect(() => {
    const createDotAnimation = (anim, delay) =>
      Animated.sequence([
        Animated.delay(delay),
        Animated.loop(
          Animated.sequence([
            Animated.timing(anim, {
              toValue: 1,
              duration: 340,
              easing: Easing.out(Easing.ease),
              useNativeDriver: true,
            }),
            Animated.timing(anim, {
              toValue: 0,
              duration: 340,
              easing: Easing.in(Easing.ease),
              useNativeDriver: true,
            }),
            Animated.delay(460),
          ]),
        ),
      ]);

    const anim1 = createDotAnimation(dot1Anim, 0);
    const anim2 = createDotAnimation(dot2Anim, 160);
    const anim3 = createDotAnimation(dot3Anim, 320);

    anim1.start();
    anim2.start();
    anim3.start();

    const interval = setInterval(() => {
      setMessageIndex(prev => (prev + 1) % THINKING_MESSAGES.length);
    }, 2400);

    return () => {
      anim1.stop();
      anim2.stop();
      anim3.stop();
      clearInterval(interval);
    };
  }, [dot1Anim, dot2Anim, dot3Anim]);

  const getDotStyle = anim => ({
    opacity: anim.interpolate({
      inputRange: [0, 1],
      outputRange: [0.3, 1],
    }),
    transform: [
      {
        translateY: anim.interpolate({
          inputRange: [0, 1],
          outputRange: [0, -4],
        }),
      },
    ],
  });

  return (
    <View style={styles.assistantContainer}>
      <View style={styles.avatarWrap}>
        <RevMascot
          pose="scan"
          size={30}
        />
      </View>

      <View style={styles.assistantBody}>
        <View style={styles.dotsRow}>
          <Animated.View style={[styles.dot, { backgroundColor: STUDIO_CYAN }, getDotStyle(dot1Anim)]} />
          <Animated.View style={[styles.dot, { backgroundColor: theme.accent || BRAND }, getDotStyle(dot2Anim)]} />
          <Animated.View style={[styles.dot, { backgroundColor: STUDIO_CYAN }, getDotStyle(dot3Anim)]} />
        </View>
        <Text style={[styles.thinkingSubtext, { color: theme.textSecondary }]}>
          {THINKING_MESSAGES[messageIndex]}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  assistantContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 18,
    paddingRight: 24,
  },
  avatarWrap: {
    marginRight: 11,
    marginTop: 2,
  },
  assistantBody: {
    flex: 1,
    paddingTop: 6,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 16,
  },
  dot: {
    width: 6.5,
    height: 6.5,
    borderRadius: 3.25,
  },
  thinkingSubtext: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 11.5,
    marginTop: 5,
  },
});

export default AiThinkingBubble;
