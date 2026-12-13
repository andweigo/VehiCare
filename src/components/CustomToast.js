import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  PanResponder,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { BRAND, STUDIO_CYAN, STUDIO_LIME } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';

const ICON_MAP = {
  success: 'checkmark-circle',
  error: 'alert-circle',
  warning: 'warning',
  info: 'information-circle',
  notification: 'notifications',
};

const CustomToast = ({
  visible: propVisible,
  type: propType,
  title: propTitle,
  message: propMessage,
  toast,
  duration,
  onHide,
  onPress,
}) => {
  const { theme } = useTheme();
  const isDark = theme?.name === 'dark';

  const isVisible =
    propVisible !== undefined
      ? Boolean(propVisible)
      : Boolean(toast && (toast.visible !== undefined ? toast.visible : true));
  const type = propType || toast?.type || 'info';
  const title = propTitle || toast?.title || '';
  const message = propMessage || toast?.message || '';
  const toastDuration = duration || toast?.duration;
  const handlePress = onPress || toast?.onPress;

  const [mounted, setMounted] = useState(isVisible);

  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(-24)).current;
  const translateX = useRef(new Animated.Value(0)).current;
  const onHideRef = useRef(onHide);
  onHideRef.current = onHide;

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) =>
          Math.abs(g.dx) > 8 || g.dy < -6,
        onPanResponderMove: (_, g) => {
          translateX.setValue(g.dx);
          if (g.dy < 0) translateY.setValue(g.dy);
        },
        onPanResponderRelease: (_, g) => {
          const swipedUp = g.dy < -18 || g.vy < -0.35;
          const swipedHorizontally =
            Math.abs(g.dx) > 55 || Math.abs(g.vx) > 0.45;

          if (swipedUp || swipedHorizontally) {
            Animated.parallel([
              Animated.timing(opacity, {
                toValue: 0,
                duration: 150,
                useNativeDriver: true,
              }),
              Animated.timing(translateY, {
                toValue: swipedUp ? -80 : 0,
                duration: 150,
                useNativeDriver: true,
              }),
              Animated.timing(translateX, {
                toValue: swipedHorizontally ? (g.dx > 0 ? 360 : -360) : 0,
                duration: 150,
                useNativeDriver: true,
              }),
            ]).start(() => {
              setMounted(false);
              onHideRef.current?.();
            });
          } else {
            Animated.parallel([
              Animated.spring(translateX, { toValue: 0, useNativeDriver: true }),
              Animated.spring(translateY, { toValue: 0, useNativeDriver: true }),
            ]).start();
          }
        },
      }),
    [opacity, translateX, translateY],
  );

  useEffect(() => {
    if (isVisible && toastDuration && typeof onHide === 'function') {
      const timer = setTimeout(() => onHide(), toastDuration);
      return () => clearTimeout(timer);
    }
  }, [isVisible, toastDuration, onHide]);

  useEffect(() => {
    if (isVisible) {
      setMounted(true);
      opacity.setValue(0);
      translateY.setValue(-24);
      translateX.setValue(0);

      Animated.parallel([
        Animated.timing(opacity, {
          toValue: 1,
          duration: 180,
          useNativeDriver: true,
        }),
        Animated.spring(translateY, {
          toValue: 0,
          friction: 9,
          tension: 85,
          useNativeDriver: true,
        }),
      ]).start();
    } else if (mounted) {
      Animated.parallel([
        Animated.timing(opacity, {
          toValue: 0,
          duration: 150,
          useNativeDriver: true,
        }),
        Animated.timing(translateY, {
          toValue: -18,
          duration: 150,
          useNativeDriver: true,
        }),
      ]).start(() => setMounted(false));
    }
  }, [isVisible, mounted, opacity, translateY, translateX]);

  if (!mounted) return null;

  const iconName = ICON_MAP[type] || ICON_MAP.info;
  const accentColor =
    type === 'success'
      ? isDark
        ? STUDIO_LIME
        : '#16A34A'
      : type === 'error'
      ? '#EF4444'
      : type === 'warning'
      ? '#F5B942'
      : type === 'info'
      ? isDark
        ? STUDIO_CYAN
        : '#0284C7'
      : BRAND;

  return (
    <SafeAreaView edges={['top']} style={styles.safeArea} pointerEvents="box-none">
      <View style={styles.wrapper} pointerEvents="box-none">
        <Animated.View
          {...panResponder.panHandlers}
          accessibilityRole="alert"
          accessibilityLiveRegion={type === 'error' ? 'assertive' : 'polite'}
          style={[
            styles.toast,
            {
              opacity,
              backgroundColor: isDark ? '#1A1A22' : '#FFFFFF',
              borderColor: theme.border,
              transform: [{ translateX }, { translateY }],
            },
          ]}
        >
          <TouchableOpacity
            style={styles.toastMainTouchable}
            activeOpacity={handlePress ? 0.8 : 1}
            disabled={!handlePress}
            onPress={() => {
              handlePress?.();
              onHide?.();
            }}
          >
            <Ionicons
              name={iconName}
              size={20}
              color={accentColor}
              style={styles.icon}
            />
            <View style={styles.textContainer}>
              {title ? (
                <Text style={[styles.title, { color: theme.text }]} numberOfLines={1}>
                  {title}
                </Text>
              ) : null}
              <Text
                style={[
                  styles.message,
                  { color: theme.textSecondary, marginTop: title ? 1 : 0 },
                ]}
                numberOfLines={type === 'error' ? 4 : 2}
              >
                {message}
              </Text>
            </View>
          </TouchableOpacity>

          {onHide ? (
            <TouchableOpacity
              style={styles.closeButton}
              onPress={onHide}
              activeOpacity={0.7}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="close" size={16} color={theme.muted} />
            </TouchableOpacity>
          ) : null}
        </Animated.View>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 9999,
    elevation: 40,
  },
  wrapper: {
    alignItems: 'center',
    paddingTop: 10,
    paddingHorizontal: 16,
  },
  toast: {
    width: '100%',
    maxWidth: 400,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 13,
    paddingHorizontal: 15,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000000',
    shadowOpacity: 0.28,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 14,
  },
  toastMainTouchable: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  icon: {
    marginRight: 11,
  },
  textContainer: {
    flex: 1,
  },
  title: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 13.5,
  },
  message: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12.5,
    lineHeight: 17,
  },
  closeButton: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 6,
  },
});

export default CustomToast;
