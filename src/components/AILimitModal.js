import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLanguage } from '../context/LanguageContext';
import useSafeBottomPadding from '../hooks/useSafeBottomInset';
import { BRAND, STUDIO_INK_DARK } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import RevMascot from './RevMascot';
import { planLimit } from '../context/AIUsageContext';

const WINDOW_HEIGHT = 700;

const AILimitModal = ({
  visible,
  onClose,
  plan = 'guest',
  usage = null,
  onSignIn,
  onCreateAccount,
  onUpgrade,
}) => {
  const { theme } = useTheme();
  const isDark = theme?.name === 'dark';
  const safeBottomPadding = useSafeBottomPadding(16, 12);
  const { t } = useLanguage();
  const slideY = useRef(new Animated.Value(WINDOW_HEIGHT)).current;

  useEffect(() => {
    if (visible) {
      Animated.timing(slideY, {
        toValue: 0,
        duration: 240,
        useNativeDriver: true,
      }).start();
    }
  }, [visible, slideY]);

  const hide = (callback) => {
    Animated.timing(slideY, {
      toValue: WINDOW_HEIGHT,
      duration: 180,
      useNativeDriver: true,
    }).start(() => {
      callback?.();
    });
  };

  const isGuest = plan === 'guest';
  const isFree = plan === 'free';
  const accent = theme.accent || BRAND;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => hide(onClose)}
    >
      <View style={styles.backdrop}>
        <TouchableOpacity
          style={styles.backdropTouchable}
          activeOpacity={1}
          onPress={() => hide(onClose)}
        />

        <Animated.View
          style={[
            styles.sheet,
            {
              backgroundColor: isDark ? '#141419' : '#FFFFFF',
              borderTopColor: theme.border,
              paddingBottom: safeBottomPadding,
              transform: [{ translateY: slideY }],
            },
          ]}
        >
          <SafeAreaView style={styles.content}>
            <View
              style={[
                styles.topMarker,
                { backgroundColor: isDark ? 'rgba(255,255,255,0.16)' : 'rgba(16,16,20,0.14)' },
              ]}
            />

            <RevMascot pose="alert" size={76} style={styles.mascot} />

            <Text style={[styles.eyebrow, { color: theme.muted }]}>
              REVY ALLOWANCE
            </Text>

            <Text style={[styles.title, { color: theme.text }]}>
              {isGuest
                ? 'Guest consultations used'
                : isFree
                ? 'Monthly quota reached'
                : 'Premium quota reached'}
            </Text>

            <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
              {isGuest
                ? `Create a free account to unlock ${planLimit(usage, 'free')} monthly Revy consultations and save your diagnostic history.`
                : isFree
                ? `Upgrade to Premium for ${planLimit(usage, 'premium')} monthly Revy consultations, deep repair guides, and extended video analysis.`
                : `Your ${usage?.limit || planLimit(usage, 'premium')} Premium consultations for this month have been used. Your allowance resets on the 1st of next month.`}
            </Text>

            {isGuest && (
              <>
                <TouchableOpacity
                  style={[styles.primaryButton, { backgroundColor: accent }]}
                  activeOpacity={0.86}
                  onPress={() => hide(onCreateAccount)}
                >
                  <Text style={styles.primaryButtonText}>
                    {t('createFreeAccount', 'Create Free Account')}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.secondaryButton, { backgroundColor: theme.subtleFill }]}
                  activeOpacity={0.82}
                  onPress={() => hide(onSignIn)}
                >
                  <Text style={[styles.secondaryButtonText, { color: theme.text }]}>
                    {t('signIn', 'Sign In')}
                  </Text>
                </TouchableOpacity>
              </>
            )}

            {isFree && (
              <TouchableOpacity
                style={[styles.primaryButton, { backgroundColor: accent }]}
                activeOpacity={0.86}
                onPress={() => hide(onUpgrade)}
              >
                <Text style={styles.primaryButtonText}>
                  {t('upgradeToPremium', 'Upgrade to Premium')}
                </Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={styles.maybeLaterButton}
              activeOpacity={0.78}
              onPress={() => hide(onClose)}
            >
              <Text style={[styles.maybeLaterText, { color: theme.textSecondary }]}>
                {t('close', 'Not now')}
              </Text>
            </TouchableOpacity>
          </SafeAreaView>
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'flex-end',
  },
  backdropTouchable: {
    ...StyleSheet.absoluteFill,
  },
  sheet: {
    width: '100%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingBottom: 24,
    overflow: 'hidden',
  },
  content: {
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 12,
  },
  topMarker: {
    width: 38,
    height: 4,
    borderRadius: 2,
    marginBottom: 18,
  },
  mascot: {
    marginBottom: 10,
  },
  eyebrow: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 10,
    letterSpacing: 1.2,
    marginBottom: 6,
  },
  title: {
    fontFamily: 'Inter_24pt-Bold',
    fontSize: 22,
    letterSpacing: -0.5,
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: 24,
    paddingHorizontal: 6,
  },
  primaryButton: {
    width: '100%',
    height: 52,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  primaryButtonText: {
    fontFamily: 'Inter_18pt-Bold',
    color: STUDIO_INK_DARK,
    fontSize: 14.5,
    letterSpacing: -0.2,
  },
  secondaryButton: {
    width: '100%',
    height: 48,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  secondaryButtonText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 14,
  },
  maybeLaterButton: {
    paddingVertical: 10,
  },
  maybeLaterText: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 13.5,
  },
});

export default AILimitModal;
