import React from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import useSafeBottomPadding from '../hooks/useSafeBottomInset';
import { BRAND, STUDIO_INK_DARK } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import RevMascot from './RevMascot';

const AuthenticationPrompt = ({
  visible,
  onClose,
  onEmailPress,
  onSignInPress,
  requestedFeature,
}) => {
  const { theme } = useTheme();
  const isDark = theme?.name === 'dark';
  const safeBottomPadding = useSafeBottomPadding(16, 12);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

        <View
          style={[
            styles.sheet,
            {
              backgroundColor: isDark ? '#141419' : '#FFFFFF',
              borderTopColor: theme.border,
              paddingBottom: safeBottomPadding,
            },
          ]}
        >
          <View
            style={[
              styles.dragHandle,
              {
                backgroundColor: isDark
                  ? 'rgba(255,255,255,0.16)'
                  : 'rgba(16,16,20,0.14)',
              },
            ]}
          />

          <RevMascot pose="wave" size={72} style={styles.mascot} />

          <Text style={[styles.eyebrow, { color: theme.muted }]}>
            ACCOUNT REQUIRED
          </Text>

          <Text style={[styles.title, { color: theme.text }]}>
            Sign in to continue
          </Text>

          <Text style={[styles.description, { color: theme.textSecondary }]}>
            {requestedFeature
              ? `Create a free account to use ${requestedFeature} and keep your vehicle saved.`
              : 'Create a free VehiCare account to save your vehicle and unlock personalized Revy assistance.'}
          </Text>

          <TouchableOpacity
            style={[styles.primaryBtn, { backgroundColor: BRAND }]}
            activeOpacity={0.86}
            onPress={onEmailPress}
          >
            <Text style={styles.primaryBtnText}>Continue with Email</Text>
          </TouchableOpacity>

          <View style={styles.footer}>
            <Text style={[styles.footerText, { color: theme.textSecondary }]}>
              Already have an account?
            </Text>
            <TouchableOpacity onPress={onSignInPress} activeOpacity={0.7}>
              <Text style={[styles.signInText, { color: BRAND }]}> Sign in</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={styles.closeButton}
            activeOpacity={0.75}
            onPress={onClose}
          >
            <Text style={[styles.closeText, { color: theme.muted }]}>
              Not now
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 28,
    alignItems: 'center',
  },
  dragHandle: {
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
    marginBottom: 8,
    textAlign: 'center',
  },
  description: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 13.5,
    lineHeight: 20,
    marginBottom: 22,
    textAlign: 'center',
    maxWidth: 310,
  },
  primaryBtn: {
    width: '100%',
    height: 52,
    borderRadius: 999,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  primaryBtnText: {
    fontFamily: 'Inter_18pt-Bold',
    color: STUDIO_INK_DARK,
    fontSize: 14.5,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  footerText: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 13,
  },
  signInText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 13,
  },
  closeButton: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  closeText: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 13,
  },
});

export default AuthenticationPrompt;
