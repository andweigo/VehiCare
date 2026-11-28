import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { BRAND } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';

/**
 * Open-canvas editorial header matching the VehiCare Dark Minimalist Studio system:
 * - Minimal ghost top bar (back / menu / custom right slot)
 * - Optional eyebrow + two-weight split editorial title (light muted top word + bold primary word)
 * Supports both (topLabel / bottomLabel) and (titleTop / titleBottom) prop aliases.
 */
const SplitScreenHeader = ({
  onBack,
  onMenu,
  rightContent,
  eyebrow,
  topLabel,
  bottomLabel,
  titleTop,
  titleBottom,
  subtitle,
  compact = false,
  style,
}) => {
  const { theme } = useTheme();
  const resolvedTop = topLabel ?? titleTop;
  const resolvedBottom = bottomLabel ?? titleBottom;

  return (
    <View style={[styles.container, compact && styles.containerCompact, style]}>
      <View style={styles.topBar}>
        <View style={styles.leftSlot}>
          {onBack ? (
            <TouchableOpacity
              onPress={onBack}
              activeOpacity={0.72}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              style={styles.ghostIconBtn}
              accessibilityRole="button"
              accessibilityLabel="Go back"
            >
              <Icon name="chevron-left" size={26} color={theme.text} />
            </TouchableOpacity>
          ) : (
            <View style={styles.placeholderSlot} />
          )}
        </View>

        <View style={styles.rightSlot}>
          {rightContent}
          {onMenu ? (
            <TouchableOpacity
              onPress={onMenu}
              activeOpacity={0.72}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              style={[styles.ghostIconBtn, styles.menuBtnOffset]}
              accessibilityRole="button"
              accessibilityLabel="Open menu"
            >
              <Icon name="menu" size={22} color={theme.text} />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {(eyebrow || resolvedTop || resolvedBottom) ? (
        <View style={styles.titleBlock}>
          {eyebrow ? (
            <Text style={styles.eyebrow}>{eyebrow}</Text>
          ) : null}
          {resolvedTop ? (
            <Text style={[styles.titleLight, { color: theme.textSecondary }]}>
              {resolvedTop}
            </Text>
          ) : null}
          {resolvedBottom ? (
            <Text style={[styles.titleBold, { color: theme.text }]}>
              {resolvedBottom}
            </Text>
          ) : null}
          {subtitle ? (
            <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
              {subtitle}
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingTop: 6,
    paddingBottom: 14,
  },
  containerCompact: {
    paddingBottom: 6,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 40,
  },
  leftSlot: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  rightSlot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  ghostIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: -8,
  },
  menuBtnOffset: {
    marginLeft: 0,
    marginRight: -6,
  },
  placeholderSlot: {
    width: 38,
    height: 38,
  },
  titleBlock: {
    marginTop: 12,
  },
  eyebrow: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 10,
    letterSpacing: 1.6,
    color: BRAND,
    marginBottom: 4,
  },
  titleLight: {
    fontFamily: 'Inter_24pt-Light',
    fontSize: 27,
    lineHeight: 30,
    letterSpacing: -0.8,
  },
  titleBold: {
    fontFamily: 'Inter_24pt-Bold',
    fontSize: 27,
    lineHeight: 31,
    letterSpacing: -0.9,
  },
  subtitle: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 13,
    lineHeight: 19,
    marginTop: 6,
  },
});

export default React.memo(SplitScreenHeader);
