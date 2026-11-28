import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { BRAND } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import RevMascot from './RevMascot';

const OnboardingSlide = React.memo(({
  icon,
  pose,
  eyebrow,
  titleTop,
  titleBottom,
  title,
  description,
  isActive = true,
}) => {
  const { theme } = useTheme();

  const iconScale = useRef(new Animated.Value(0.9)).current;
  const iconOpacity = useRef(new Animated.Value(0)).current;
  const textOpacity = useRef(new Animated.Value(0)).current;
  const textTranslateY = useRef(new Animated.Value(14)).current;

  useEffect(() => {
    if (!isActive) return;

    iconScale.setValue(0.9);
    iconOpacity.setValue(0);
    textOpacity.setValue(0);
    textTranslateY.setValue(14);

    Animated.parallel([
      Animated.spring(iconScale, {
        toValue: 1,
        friction: 7,
        tension: 70,
        useNativeDriver: true,
      }),
      Animated.timing(iconOpacity, {
        toValue: 1,
        duration: 320,
        useNativeDriver: true,
      }),
      Animated.timing(textOpacity, {
        toValue: 1,
        duration: 380,
        delay: 40,
        useNativeDriver: true,
      }),
      Animated.timing(textTranslateY, {
        toValue: 0,
        duration: 380,
        delay: 40,
        useNativeDriver: true,
      }),
    ]).start();
  }, [isActive, iconOpacity, iconScale, textOpacity, textTranslateY]);

  return (
    <View style={[styles.slide, { backgroundColor: theme.background }]}>
      <Animated.View
        style={[
          styles.mascotWrap,
          {
            opacity: iconOpacity,
            transform: [{ scale: iconScale }],
          },
        ]}
      >
        {pose ? (
          <RevMascot pose={pose} size={148} animated={isActive} />
        ) : (
          <MaterialIcons name={icon} size={64} color={BRAND} />
        )}
      </Animated.View>

      <Animated.View
        style={[
          styles.textBlock,
          {
            opacity: textOpacity,
            transform: [{ translateY: textTranslateY }],
          },
        ]}
      >
        {eyebrow ? (
          <Text style={[styles.eyebrow, { color: BRAND }]}>{eyebrow}</Text>
        ) : null}

        {titleTop && titleBottom ? (
          <View style={styles.splitHeading}>
            <Text style={[styles.titleLight, { color: theme.textSecondary }]}>
              {titleTop}
            </Text>
            <Text style={[styles.titleBold, { color: theme.text }]}>
              {titleBottom}
            </Text>
          </View>
        ) : (
          <Text style={[styles.titleBold, { color: theme.text }]}>{title}</Text>
        )}

        <Text style={[styles.description, { color: theme.textSecondary }]}>
          {description}
        </Text>
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  slide: {
    flex: 1,
    width: '100%',
    alignItems: 'flex-start',
    justifyContent: 'center',
    paddingHorizontal: 28,
    paddingBottom: 16,
  },
  mascotWrap: {
    alignSelf: 'center',
    marginBottom: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textBlock: {
    width: '100%',
  },
  eyebrow: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 10.5,
    letterSpacing: 1.4,
    marginBottom: 12,
  },
  splitHeading: {
    marginBottom: 14,
  },
  titleLight: {
    fontFamily: 'Inter_24pt-Light',
    fontSize: 34,
    lineHeight: 40,
    letterSpacing: -1,
  },
  titleBold: {
    fontFamily: 'Inter_24pt-Bold',
    fontSize: 34,
    lineHeight: 40,
    letterSpacing: -1.1,
  },
  description: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 15,
    lineHeight: 23,
    marginTop: 4,
  },
});

export default OnboardingSlide;
