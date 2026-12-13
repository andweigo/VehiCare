import React, { useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import CustomToast from '../components/CustomToast';
import RevMascot from '../components/RevMascot';
import SplitScreenHeader from '../components/SplitScreenHeader';
import { useAuth } from '../context/AuthContext';
import useToast from '../hooks/useToast';
import { BRAND, STUDIO_INK_DARK } from '../theme/colors';
import { AUTH_INPUT_LIMITS } from '../utils/passwordValidation';
import { useTheme } from '../theme/ThemeContext';

const LoginScreen = ({ navigation, route }) => {
  const { theme } = useTheme();
  const isDark = theme?.name === 'dark';
  const { toast, showToast, hideToast } = useToast();
  const { redirectTo } = route.params || {};

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const { login, loginGoogle, setPendingAuthRedirect } = useAuth();
  const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  const getLoginErrorPayload = (err) => {
    const status = err?.response?.status;
    const apiMessage = String(
      err?.response?.data?.message || err?.message || '',
    ).toLowerCase();
    const code = String(err?.code || '').toLowerCase();

    if (err?.response?.data?.code === 'account_suspended') {
      return {
        type: 'error',
        title: 'Account Suspended',
        message: 'Your account has been suspended. Please contact VehiCare support for help.',
      };
    }

    if (
      status === 503 ||
      apiMessage.includes('unavailable') ||
      apiMessage.includes('service unavailable')
    ) {
      return {
        type: 'error',
        title: 'Service Unavailable',
        message: 'Authentication service is unavailable. Please restart the app.',
      };
    }

    if (code.includes('auth/user-not-found') || apiMessage.includes('user-not-found')) {
      return {
        type: 'warning',
        title: 'Account Not Found',
        message: 'No account found with this email. Please register or check the email.',
      };
    }

    if (code.includes('auth/wrong-password') || apiMessage.includes('wrong-password')) {
      return {
        type: 'warning',
        title: 'Incorrect Password',
        message: 'The password is incorrect. Please try again.',
      };
    }

    if (code.includes('auth/invalid-email') || apiMessage.includes('invalid email')) {
      return {
        type: 'warning',
        title: 'Invalid Email',
        message: 'Please enter a valid email address.',
      };
    }

    if (code.includes('auth/too-many-requests') || apiMessage.includes('too many requests')) {
      return {
        type: 'error',
        title: 'Too Many Attempts',
        message: 'Too many sign-in attempts. Please wait and try again later.',
      };
    }

    return {
      type: 'error',
      title: 'Sign In Failed',
      message: 'Please check your email and password and try again.',
    };
  };

  const getGoogleSignInPayload = (err, accountExistsMessage) => {
    const rawCode = String(err?.code || '').toLowerCase();
    const rawMessage = String(
      err?.message || err?.response?.data?.message || '',
    ).toLowerCase();
    const rawErrors = String(
      err?.response?.data?.errors?.id_token?.[0] ||
        err?.response?.data?.errors?.email?.[0] ||
        '',
    ).toLowerCase();
    const combined = `${rawCode} ${rawMessage} ${rawErrors}`;

    const accountNotFound = [
      'no vehicare account is linked',
      'please create an account first',
      'no account found',
    ].some((keyword) => combined.includes(keyword));

    if (accountNotFound) {
      return {
        type: 'error',
        title: 'Account not found',
        message:
          'No VehiCare account is linked to this Google account. Please create an account first.',
      };
    }

    const accountConflict = [
      'auth/account-exists-with-different-credential',
      'auth/email-already-in-use',
      'auth/credential-already-in-use',
      'already registered',
      'already exists',
      'account already exists',
      'different credential',
      'credential already in use',
    ].some((keyword) => combined.includes(keyword));

    if (accountConflict) {
      return {
        type: 'error',
        title: 'Account already exists',
        message: accountExistsMessage,
      };
    }

    if (
      combined.includes('play services') ||
      combined.includes('play-service') ||
      combined.includes('play services not available')
    ) {
      return {
        type: 'error',
        title: 'Google Play Services',
        message: 'Google Play Services is not available on this device.',
      };
    }

    if (combined.includes('network')) {
      return {
        type: 'error',
        title: 'Network Error',
        message: 'Please check your internet connection and try again.',
      };
    }

    return {
      type: 'error',
      title: 'Google Sign-In Failed',
      message:
        'We could not sign you in with this Google account. Please try again.',
    };
  };

  const handleLogin = async () => {
    if (loading || googleLoading) return;

    if (!email.trim() || !password) {
      showToast({
        type: 'warning',
        title: 'Missing Information',
        message: 'Please enter both email and password.',
      });
      return;
    }

    if (email.trim().length > AUTH_INPUT_LIMITS.EMAIL_MAX) {
      showToast({
        type: 'warning',
        title: 'Email Too Long',
        message: `Email address cannot exceed ${AUTH_INPUT_LIMITS.EMAIL_MAX} characters.`,
      });
      return;
    }

    if (password.length > AUTH_INPUT_LIMITS.PASSWORD_MAX) {
      showToast({
        type: 'warning',
        title: 'Password Too Long',
        message: `Password cannot exceed ${AUTH_INPUT_LIMITS.PASSWORD_MAX} characters.`,
      });
      return;
    }

    if (typeof login !== 'function') {
      showToast({
        type: 'error',
        title: 'Service Unavailable',
        message: 'Authentication service is unavailable. Please restart the app.',
      });
      return;
    }

    setLoading(true);
    if (redirectTo?.name && redirectTo.name !== 'VehicleDetails') {
      setPendingAuthRedirect?.(redirectTo);
    }
    try {
      const result = await login(email.trim(), password);

      if (result?.requiresOtp) {
        showToast({
          type: 'info',
          title: 'Verify Your Email',
          message: 'Enter the verification code sent to your email.',
          duration: 2500,
        });
        navigation.replace('OtpVerification', {
          email: result.email,
          purpose: 'registration',
          cooldown_seconds: result.cooldownSeconds,
          expires_in_seconds: result.expiresInSeconds,
          redirectTo,
        });
        return;
      }

      showToast({
        type: 'success',
        title: 'Signed In',
        message: 'Welcome back!',
        duration: 1400,
      });

      await delay(1400);

      if (navigation.isFocused && navigation.isFocused()) {
        if (redirectTo?.name && redirectTo.name !== 'VehicleDetails') {
          navigation.replace(redirectTo.name, redirectTo.params);
        } else {
          navigation.replace('Dashboard');
        }
      }
    } catch (err) {
      showToast(getLoginErrorPayload(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (loading || googleLoading) return;

    if (typeof loginGoogle !== 'function') {
      showToast({
        type: 'error',
        title: 'Google Sign-In Unavailable',
        message: 'Google Sign-In is not available. Please restart the app.',
      });
      return;
    }

    setGoogleLoading(true);
    if (redirectTo?.name && redirectTo.name !== 'VehicleDetails') {
      setPendingAuthRedirect?.(redirectTo);
    }
    try {
      const result = await loginGoogle();

      showToast({
        type: 'success',
        title: 'Signed In',
        message: 'Welcome back!',
        duration: 1400,
      });
      await delay(1400);

      if (navigation.isFocused && navigation.isFocused()) {
        if (result?.requiresOtp) {
          navigation.replace('OtpVerification', {
            email: result?.email,
            purpose: 'registration',
            redirectTo,
          });
          return;
        }
        if (redirectTo?.name && redirectTo.name !== 'VehicleDetails') {
          navigation.replace(redirectTo.name, redirectTo.params);
        } else {
          navigation.replace('Dashboard');
        }
      }
    } catch (err) {
      const rawMessage = String(err?.message || '').toLowerCase();
      const isCancelled =
        rawMessage.includes('cancel') || rawMessage.includes('cancelled');
      if (!isCancelled) {
        showToast(
          getGoogleSignInPayload(
            err,
            'This Google account is already registered. Please use the correct sign-in method.',
          ),
        );
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  const isLoading = loading || googleLoading;

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: theme.background }]}
      edges={['top', 'bottom']}
    >
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={theme.background}
      />

      <CustomToast
        visible={toast.visible}
        type={toast.type}
        title={toast.title}
        message={toast.message}
        onHide={hideToast}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <SplitScreenHeader
          onBack={() =>
            navigation.canGoBack()
              ? navigation.goBack()
              : navigation.navigate('Welcome')
          }
          topLabel="Welcome"
          bottomLabel="back"
          rightContent={<RevMascot pose="wave" size={44} animated={false} />}
        />

        <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
          Sign in to sync your garage, maintenance logs, and Revy consultations.
        </Text>

        <View style={styles.inputGroup}>
          <Text style={[styles.inputLabel, { color: theme.muted }]}>EMAIL</Text>
          <View style={[styles.inputWrapper, { backgroundColor: theme.surface }]}>
            <Ionicons
              name="mail-outline"
              size={18}
              color={theme.textSecondary}
              style={styles.inputIcon}
            />
            <TextInput
              style={[styles.input, { color: theme.text }]}
              value={email}
              onChangeText={setEmail}
              placeholder="name@example.com"
              placeholderTextColor={theme.placeholder}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              maxLength={AUTH_INPUT_LIMITS.EMAIL_MAX}
              editable={!isLoading}
            />
          </View>
        </View>

        <View style={styles.inputGroup}>
          <Text style={[styles.inputLabel, { color: theme.muted }]}>
            PASSWORD
          </Text>
          <View style={[styles.inputWrapper, { backgroundColor: theme.surface }]}>
            <Ionicons
              name="lock-closed-outline"
              size={18}
              color={theme.textSecondary}
              style={styles.inputIcon}
            />
            <TextInput
              style={[styles.input, styles.passwordInput, { color: theme.text }]}
              value={password}
              onChangeText={setPassword}
              placeholder="Enter your password"
              placeholderTextColor={theme.placeholder}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={AUTH_INPUT_LIMITS.PASSWORD_MAX}
              editable={!isLoading}
            />
            <TouchableOpacity
              style={styles.eyeButton}
              onPress={() => setShowPassword((prev) => !prev)}
              activeOpacity={0.7}
              disabled={isLoading}
            >
              <Ionicons
                name={showPassword ? 'eye-outline' : 'eye-off-outline'}
                size={19}
                color={theme.textSecondary}
              />
            </TouchableOpacity>
          </View>
        </View>

        <TouchableOpacity
          onPress={() => navigation.navigate('ForgotPassword')}
          activeOpacity={0.7}
          style={styles.forgotButton}
        >
          <Text style={[styles.forgot, { color: BRAND }]}>
            Forgot password?
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.primaryBtn,
            { backgroundColor: BRAND },
            isLoading && styles.buttonDisabled,
          ]}
          activeOpacity={0.86}
          onPress={handleLogin}
          disabled={isLoading}
        >
          {loading ? (
            <ActivityIndicator color={STUDIO_INK_DARK} />
          ) : (
            <Text style={styles.primaryBtnText}>Sign In</Text>
          )}
        </TouchableOpacity>

        <View style={styles.dividerRow}>
          <View style={[styles.divider, { backgroundColor: theme.border }]} />
          <Text style={[styles.dividerText, { color: theme.muted }]}>OR</Text>
          <View style={[styles.divider, { backgroundColor: theme.border }]} />
        </View>

        <TouchableOpacity
          style={[
            styles.googleButton,
            { backgroundColor: theme.surface },
            isLoading && styles.buttonDisabled,
          ]}
          activeOpacity={0.84}
          onPress={handleGoogleSignIn}
          disabled={isLoading}
        >
          {googleLoading ? (
            <ActivityIndicator color={theme.text} />
          ) : (
            <View style={styles.googleButtonContent}>
              <Ionicons name="logo-google" color={theme.text} size={18} />
              <Text style={[styles.googleButtonText, { color: theme.text }]}>
                Continue with Google
              </Text>
            </View>
          )}
        </TouchableOpacity>

        <View style={styles.footerContainer}>
          <Text style={[styles.footer, { color: theme.textSecondary }]}>
            New to VehiCare?{' '}
          </Text>
          <TouchableOpacity
            onPress={() => navigation.replace('Register', { redirectTo })}
            activeOpacity={0.7}
          >
            <Text style={[styles.orangeLink, { color: BRAND }]}>
              Create account
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: {
    flexGrow: 1,
    paddingHorizontal: 22,
    paddingBottom: 30,
  },
  subtitle: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 14,
    lineHeight: 21,
    marginBottom: 28,
  },
  inputGroup: {
    marginBottom: 16,
  },
  inputLabel: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 10,
    letterSpacing: 1,
    marginBottom: 8,
  },
  inputWrapper: {
    height: 54,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 16,
  },
  inputIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    height: '100%',
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 14.5,
    paddingVertical: 0,
  },
  passwordInput: {
    paddingRight: 8,
  },
  eyeButton: {
    width: 48,
    height: 54,
    alignItems: 'center',
    justifyContent: 'center',
  },
  forgotButton: {
    alignSelf: 'flex-end',
    marginTop: -2,
    marginBottom: 22,
    paddingVertical: 4,
  },
  forgot: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 13,
  },
  primaryBtn: {
    height: 54,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonDisabled: {
    opacity: 0.55,
  },
  primaryBtnText: {
    color: STUDIO_INK_DARK,
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 15,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 22,
  },
  divider: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
  },
  dividerText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 10.5,
    letterSpacing: 1.2,
    marginHorizontal: 14,
  },
  googleButton: {
    height: 52,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  googleButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  googleButtonText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 14.5,
  },
  footerContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 28,
  },
  footer: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 13.5,
  },
  orangeLink: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 13.5,
  },
});

export default LoginScreen;
