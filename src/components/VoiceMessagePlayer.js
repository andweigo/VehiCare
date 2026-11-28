import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { STUDIO_INK_DARK } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';

const WAVE_BAR_HEIGHTS = [10, 16, 24, 14, 26, 20, 28, 18, 24, 12, 22, 26, 16, 22, 14, 10];

const VoiceMessagePlayer = React.memo(({
  audioUri,
  isPlaying,
  onTogglePlay,
  isUser = true,
}) => {
  const { theme } = useTheme();
  const isDark = theme?.name === 'dark';

  const animValues = useRef(
    WAVE_BAR_HEIGHTS.map(() => new Animated.Value(0.4))
  ).current;

  useEffect(() => {
    let animations = [];

    if (isPlaying) {
      animations = animValues.map((anim, index) => {
        return Animated.loop(
          Animated.sequence([
            Animated.timing(anim, {
              toValue: 1.0,
              duration: 180 + (index % 7) * 50,
              easing: Easing.inOut(Easing.ease),
              useNativeDriver: true,
            }),
            Animated.timing(anim, {
              toValue: 0.3,
              duration: 180 + (index % 7) * 50,
              easing: Easing.inOut(Easing.ease),
              useNativeDriver: true,
            }),
          ])
        );
      });

      animations.forEach(anim => anim.start());
    } else {
      animValues.forEach(anim => {
        Animated.timing(anim, {
          toValue: 0.4,
          duration: 200,
          useNativeDriver: true,
        }).start();
      });
    }

    return () => {
      animations.forEach(anim => anim.stop());
    };
  }, [isPlaying, animValues]);

  // User bubble is Paper (#F4F4F0) in dark mode (dark ink) and #101014 in light mode (white ink)
  const userOnLightSurface = isUser && isDark;
  const playBtnBg = isUser
    ? userOnLightSurface
      ? 'rgba(16, 16, 20, 0.10)'
      : 'rgba(255, 255, 255, 0.16)'
    : theme.accent + '1E';
  const playBtnIconColor = isUser
    ? userOnLightSurface
      ? STUDIO_INK_DARK
      : '#FFFFFF'
    : theme.accent;
  const barActiveColor = isUser
    ? userOnLightSurface
      ? STUDIO_INK_DARK
      : '#FFFFFF'
    : theme.accent;
  const barInactiveColor = isUser
    ? userOnLightSurface
      ? 'rgba(16, 16, 20, 0.28)'
      : 'rgba(255, 255, 255, 0.36)'
    : theme.subtleFillStrong || theme.border;
  const labelColor = isUser
    ? userOnLightSurface
      ? 'rgba(16, 16, 20, 0.65)'
      : 'rgba(255, 255, 255, 0.78)'
    : theme.textSecondary;

  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={[styles.playButton, { backgroundColor: playBtnBg }]}
        onPress={onTogglePlay}
        activeOpacity={0.85}
      >
        <Ionicons
          name={isPlaying ? 'pause-sharp' : 'play-sharp'}
          size={15}
          color={playBtnIconColor}
          style={{ marginLeft: isPlaying ? 0 : 2 }}
        />
      </TouchableOpacity>

      <View style={styles.rightSection}>
        <View style={styles.waveformContainer}>
          {animValues.map((anim, i) => {
            const defaultHeight = WAVE_BAR_HEIGHTS[i % WAVE_BAR_HEIGHTS.length];
            return (
              <View key={i} style={[styles.barTrack, { height: 26 }]}>
                <Animated.View
                  style={[
                    styles.waveBar,
                    {
                      height: defaultHeight,
                      backgroundColor: isPlaying ? barActiveColor : barInactiveColor,
                      transform: [{ scaleY: anim }],
                    },
                  ]}
                />
              </View>
            );
          })}
        </View>

        <View style={styles.footerRow}>
          <Ionicons
            name="mic-outline"
            size={11}
            color={labelColor}
            style={{ marginRight: 4 }}
          />
          <Text style={[styles.statusText, { color: labelColor }]}>
            {isPlaying ? 'Playing sound clip...' : 'Vehicle sound clip'}
          </Text>
        </View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
    paddingHorizontal: 2,
    minWidth: 210,
    maxWidth: 256,
  },
  playButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  rightSection: {
    flex: 1,
    justifyContent: 'center',
  },
  waveformContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 26,
    marginBottom: 4,
  },
  barTrack: {
    width: 3,
    justifyContent: 'center',
    alignItems: 'center',
  },
  waveBar: {
    width: 3,
    borderRadius: 2,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusText: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 11,
  },
});

export default VoiceMessagePlayer;
