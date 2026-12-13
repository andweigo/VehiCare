import React, { useEffect, useMemo, useRef } from 'react';
import {
  Animated,
  Dimensions,
  Modal,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import Icon from 'react-native-vector-icons/MaterialIcons';

import useSafeBottomPadding from '../hooks/useSafeBottomInset';
import { BRAND, STUDIO_INK_DARK, STUDIO_PAPER } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import { getDisplayValue } from '../utils/vehicleDisplay';
import RevMascot from './RevMascot';
import { planLimit, useAIUsage } from '../context/AIUsageContext';

const WINDOW_HEIGHT = Dimensions.get('window').height;
const CLOSE_THRESHOLD = 140;

const getVehicleIconName = (vehicleType) => {
  const text = `${vehicleType || ''}`.toLowerCase();
  if (text.includes('moto') || text.includes('scooter')) return 'motorcycle';
  if (text.includes('bicycle') || text.includes('bike') || text.includes('cycle')) {
    return 'directions-bike';
  }
  if (text.includes('bus')) return 'directions-bus';
  if (text.includes('truck') || text.includes('van') || text.includes('pickup')) {
    return 'local-shipping';
  }
  return 'directions-car';
};

const NeedHelpSignInModal = ({
  visible,
  onClose,
  onGoogleSignIn,
  onSignInPress,
  onSignUpPress,
  vehicleName,
  vehicleMeta,
  vehicleType,
}) => {
  const { usage: liveUsage } = useAIUsage();
  const { theme } = useTheme();
  const isDark = theme?.name === 'dark';
  const safeBottomPadding = useSafeBottomPadding(16, 12);
  const panY = useRef(new Animated.Value(WINDOW_HEIGHT)).current;

  const vehicleProfile = {
    name: getDisplayValue(vehicleName, 'Your Vehicle'),
    meta: getDisplayValue(vehicleMeta, 'Saved when you sign in'),
    type: getDisplayValue(vehicleType, ''),
  };

  const vehicleIcon = useMemo(
    () => getVehicleIconName(vehicleProfile.type || vehicleProfile.meta),
    [vehicleProfile.type, vehicleProfile.meta],
  );

  const openSheet = () => {
    Animated.spring(panY, {
      toValue: 0,
      damping: 22,
      stiffness: 180,
      mass: 0.8,
      useNativeDriver: true,
    }).start();
  };

  const closeSheet = (callback) => {
    Animated.timing(panY, {
      toValue: WINDOW_HEIGHT,
      duration: 210,
      useNativeDriver: true,
    }).start(() => {
      if (typeof callback === 'function') callback();
    });
  };

  useEffect(() => {
    if (visible) openSheet();
  }, [visible]);

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, g) =>
        Math.abs(g.dy) > 6 && Math.abs(g.dx) < 12,
      onPanResponderMove: (_, g) => {
        if (g.dy > 0) panY.setValue(g.dy);
      },
      onPanResponderRelease: (_, g) => {
        if (g.dy > CLOSE_THRESHOLD || g.vy > 0.5) {
          closeSheet(onCloseRef.current);
        } else {
          openSheet();
        }
      },
      onPanResponderTerminate: () => openSheet(),
      onPanResponderTerminationRequest: () => true,
    }),
  ).current;

  const sheetBg = isDark ? '#141419' : '#FFFFFF';
  const paperBg = isDark ? STUDIO_PAPER : '#101014';
  const paperInk = isDark ? STUDIO_INK_DARK : '#FFFFFF';

  return (
    <Modal
      visible={visible}
      animationType="none"
      transparent
      statusBarTranslucent
      presentationStyle="overFullScreen"
      onRequestClose={() => closeSheet(onClose)}
    >
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => closeSheet(onClose)} />

        <Animated.View
          {...panResponder.panHandlers}
          style={[
            styles.sheet,
            {
              backgroundColor: sheetBg,
              borderTopColor: theme.border,
              paddingBottom: safeBottomPadding,
              transform: [{ translateY: panY }],
            },
          ]}
        >
          <SafeAreaView style={styles.content}>
            <View
              style={[
                styles.handleBar,
                {
                  backgroundColor: isDark
                    ? 'rgba(255,255,255,0.16)'
                    : 'rgba(16,16,20,0.14)',
                },
              ]}
            />

            <RevMascot pose="wave" size={76} style={styles.mascot} />

            <Text style={[styles.eyebrow, { color: theme.muted }]}>
              UNLOCK FULL ACCESS
            </Text>
            <Text style={[styles.title, { color: theme.text }]}>
              Sign in to continue
            </Text>
            <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
              Save your vehicle profile, track maintenance, and unlock {planLimit(liveUsage, 'free')} monthly Revy consultations.
            </Text>

            {/* Open hairline vehicle row */}
            <View
              style={[
                styles.vehicleRow,
                {
                  borderTopColor: theme.border,
                  borderBottomColor: theme.border,
                },
              ]}
            >
              <View style={[styles.vehicleIconWrap, { backgroundColor: theme.surface }]}>
                <Icon name={vehicleIcon} size={22} color={BRAND} />
              </View>
              <View style={styles.vehicleInfo}>
                <Text
                  numberOfLines={1}
                  style={[styles.vehicleName, { color: theme.text }]}
                >
                  {vehicleProfile.name}
                </Text>
                <Text
                  numberOfLines={1}
                  style={[styles.vehicleMeta, { color: theme.textSecondary }]}
                >
                  {vehicleProfile.meta}
                </Text>
              </View>
            </View>

            <TouchableOpacity
              style={[styles.primaryBtn, { backgroundColor: BRAND }]}
              activeOpacity={0.86}
              onPress={onGoogleSignIn}
            >
              <MaterialCommunityIcons
                name="google"
                size={18}
                color={STUDIO_INK_DARK}
              />
              <Text style={styles.primaryBtnText}>Continue with Google</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.secondaryBtn, { backgroundColor: paperBg }]}
              activeOpacity={0.86}
              onPress={onSignUpPress}
            >
              <Text style={[styles.secondaryBtnText, { color: paperInk }]}>
                Create free account
              </Text>
            </TouchableOpacity>

            <View style={styles.accountRow}>
              <Text style={[styles.accountText, { color: theme.textSecondary }]}>
                Already have an account?
              </Text>
              <TouchableOpacity onPress={onSignInPress} activeOpacity={0.7}>
                <Text style={[styles.link, { color: BRAND }]}>Sign in</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              onPress={() => closeSheet(onClose)}
              style={styles.laterBtn}
              activeOpacity={0.7}
            >
              <Text style={[styles.laterText, { color: theme.muted }]}>
                Not now
              </Text>
            </TouchableOpacity>
          </SafeAreaView>
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
  },
  sheet: {
    width: '100%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  content: {
    paddingHorizontal: 22,
    paddingTop: 12,
    paddingBottom: 22,
    alignItems: 'center',
  },
  handleBar: {
    width: 38,
    height: 4,
    borderRadius: 2,
    marginBottom: 16,
  },
  mascot: {
    marginBottom: 10,
  },
  eyebrow: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 10,
    letterSpacing: 1.2,
    marginBottom: 5,
  },
  title: {
    fontFamily: 'Inter_24pt-Bold',
    fontSize: 22,
    letterSpacing: -0.5,
    textAlign: 'center',
    marginBottom: 6,
  },
  subtitle: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
    maxWidth: 310,
    marginBottom: 18,
  },
  vehicleRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    marginBottom: 18,
    gap: 12,
  },
  vehicleIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  vehicleInfo: {
    flex: 1,
    minWidth: 0,
  },
  vehicleName: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 14.5,
  },
  vehicleMeta: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12,
    marginTop: 2,
  },
  primaryBtn: {
    width: '100%',
    height: 52,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 10,
  },
  primaryBtnText: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 14.5,
    color: STUDIO_INK_DARK,
  },
  secondaryBtn: {
    width: '100%',
    height: 50,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  secondaryBtnText: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 14.5,
  },
  accountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginBottom: 8,
  },
  accountText: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 13,
  },
  link: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 13,
  },
  laterBtn: {
    paddingVertical: 6,
    paddingHorizontal: 14,
  },
  laterText: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 13,
  },
});

export default NeedHelpSignInModal;
