import { useEffect, useRef, useState } from 'react';

import {
  ActivityIndicator,
  Animated,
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
import TermsAndConditionsModal from '../components/TermsAndConditionsModal';
import { BRAND, STUDIO_INK_DARK } from '../theme/colors';

import { LEGAL_VERSIONS } from '../data/legalDocuments';
import { useAuth } from '../context/AuthContext';
import { useVehicle } from '../context/VehicleContext';

import useToast from '../hooks/useToast';

import { useTheme } from '../theme/ThemeContext';

import {
  AUTH_INPUT_LIMITS,
  doPasswordsMatch,
  getPasswordRequirements,
  getPasswordScore,
  getPasswordStrengthLabel,
  isPasswordStrong,
  validateFullName,
} from '../utils/passwordValidation';

import {
  getGuestVehicle,
} from '../services/storageService';

import {
  getVehicleDisplayDetails,
  getVehicleDisplayName,
} from '../utils/vehicleDisplay';
import { getErrorMessage } from '../utils/networkError';

const RegisterScreen = ({
  navigation,
  route,
}) => {
  const { theme } =
    useTheme();

  const {
    toast,
    showToast,
    hideToast,
  } = useToast();

  const { redirectTo } =
    route.params || {};

  const {
    register,
    registerGoogle,
  } = useAuth();

  const {
    activeVehicle,
    pendingVehicle,
    clearPendingVehicle,
    setActiveVehicle,
  } = useVehicle();

  const [
    name,
    setName,
  ] = useState('');

  const [
    email,
    setEmail,
  ] = useState('');

  const [
    password,
    setPassword,
  ] = useState('');

  const [
    confirmPassword,
    setConfirmPassword,
  ] = useState('');

  const [
    loading,
    setLoading,
  ] = useState(false);

  const [
    googleLoading,
    setGoogleLoading,
  ] = useState(false);

  const [
    showPassword,
    setShowPassword,
  ] = useState(false);

  const [
    showConfirmPassword,
    setShowConfirmPassword,
  ] = useState(false);

  const [
    termsVisible,
    setTermsVisible,
  ] = useState(false);

  const [
    acceptedTerms,
    setAcceptedTerms,
  ] = useState(false);

  const [
    termsError,
    setTermsError,
  ] = useState(false);

  const termsErrorTimeoutRef =
    useRef(null);

  const termsShake =
    useRef(
      new Animated.Value(0),
    ).current;

  const vehicleProfile =
    pendingVehicle ||
    route?.params?.guestVehicleToClaim ||
    activeVehicle;

  const hasSelectedVehicle =
    Boolean(
      vehicleProfile &&
        Object.keys(
          vehicleProfile,
        ).length > 0,
    );

  const vehicleName =
    hasSelectedVehicle
      ? getVehicleDisplayName(
          vehicleProfile,
          'Your Vehicle',
        )
      : 'No vehicle selected yet';

  const vehicleDetails =
    hasSelectedVehicle
      ? getVehicleDisplayDetails(
          vehicleProfile,
          'Pick a vehicle after you create your account',
        )
      : 'Pick a vehicle after you create your account';

  const passwordRequirements =
    getPasswordRequirements(
      password,
    );

  const passwordScore =
    getPasswordScore(
      password,
    );

  const passwordStrength =
    getPasswordStrengthLabel(
      password,
    );

  const passwordMatch =
    doPasswordsMatch(
      password,
      confirmPassword,
    );

  const passwordStrong =
    isPasswordStrong(
      password,
    );

  const isLoading =
    loading ||
    googleLoading;

  useEffect(() => {
    return () => {
      if (
        termsErrorTimeoutRef.current
      ) {
        clearTimeout(
          termsErrorTimeoutRef.current,
        );
      }
    };
  }, []);

  /*
   * =========================
   * ERROR HANDLING
   * =========================
   */

  const getRegisterErrorPayload =
    err => {
      const status =
        err?.response?.status;

      const apiMessage =
        String(
          err?.response?.data
            ?.message ||
            err?.message ||
            '',
        ).toLowerCase();

      const code =
        String(
          err?.code || '',
        ).toLowerCase();

      if (
        status === 503 ||
        apiMessage.includes(
          'unavailable',
        ) ||
        apiMessage.includes(
          'service unavailable',
        )
      ) {
        return {
          type: 'error',

          title:
            'Service Unavailable',

          message:
            'Registration service is unavailable. Please restart the app.',
        };
      }

      if (
        code.includes(
          'auth/email-already-in-use',
        ) ||
        apiMessage.includes(
          'email-already-in-use',
        ) ||
        apiMessage.includes(
          'already in use',
        ) ||
        apiMessage.includes(
          'account already exists',
        )
      ) {
        return {
          type: 'warning',

          title:
            'Account Already Exists',

          message:
            'An account already exists with this email. Please sign in instead.',
        };
      }

      if (
        code.includes(
          'auth/invalid-email',
        ) ||
        apiMessage.includes(
          'invalid email',
        )
      ) {
        return {
          type: 'warning',

          title:
            'Invalid Email',

          message:
            'Please enter a valid email address.',
        };
      }

      if (
        code.includes(
          'auth/weak-password',
        ) ||
        apiMessage.includes(
          'weak-password',
        )
      ) {
        return {
          type: 'warning',

          title:
            'Weak Password',

          message:
            'Please choose a stronger password.',
        };
      }

      const rawApiMessage = getErrorMessage(err, '');

      return {
        type: 'error',
        title: 'Registration Failed',
        message:
          rawApiMessage && String(rawApiMessage).trim().length > 0
            ? rawApiMessage
            : 'We could not create your account. Please try again.',
      };
    };

  const getGoogleSignInPayload =
    (
      err,
      accountExistsMessage,
    ) => {
      const rawCode =
        String(
          err?.code || '',
        ).toLowerCase();

      const rawMessage =
        String(
          err?.message ||
            err?.response?.data
              ?.message ||
            '',
        ).toLowerCase();

      const combined =
        `${rawCode} ${rawMessage}`;

      const accountConflict = [
        'auth/account-exists-with-different-credential',
        'auth/email-already-in-use',
        'auth/credential-already-in-use',
        'already registered',
        'already exists',
        'account already exists',
        'different credential',
        'credential already in use',
      ].some(keyword =>
        combined.includes(
          keyword,
        ),
      );

      if (accountConflict) {
        return {
          type: 'warning',

          title:
            'Account Already Exists',

          message:
            accountExistsMessage,
        };
      }

      if (
        combined.includes(
          'play services',
        ) ||
        combined.includes(
          'play-service',
        )
      ) {
        return {
          type: 'error',

          title:
            'Google Play Services',

          message:
            'Google Play Services is not available on this device.',
        };
      }

      if (
        combined.includes(
          'network',
        )
      ) {
        return {
          type: 'error',

          title:
            'Network Error',

          message:
            'Please check your internet connection and try again.',
        };
      }

      return {
        type: 'error',

        title:
          'Google Sign-In Failed',

        message:
          'We could not complete Google Sign-In. Please try again.',
      };
    };

  /*
   * =========================
   * TERMS SHAKE
   * =========================
   */

  const triggerTermsWarning =
    () => {
      setTermsError(true);

      if (
        termsErrorTimeoutRef.current
      ) {
        clearTimeout(
          termsErrorTimeoutRef.current,
        );
      }

      Animated.sequence([
        Animated.timing(
          termsShake,
          {
            toValue: 8,
            duration: 80,
            useNativeDriver: true,
          },
        ),

        Animated.timing(
          termsShake,
          {
            toValue: -8,
            duration: 80,
            useNativeDriver: true,
          },
        ),

        Animated.timing(
          termsShake,
          {
            toValue: 4,
            duration: 80,
            useNativeDriver: true,
          },
        ),

        Animated.timing(
          termsShake,
          {
            toValue: 0,
            duration: 80,
            useNativeDriver: true,
          },
        ),
      ]).start();

      termsErrorTimeoutRef.current =
        setTimeout(() => {
          setTermsError(false);

          termsErrorTimeoutRef.current =
            null;
        }, 900);
    };

  const delay = ms =>
    new Promise(resolve =>
      setTimeout(
        resolve,
        ms,
      ),
    );

  /*
   * =========================
   * REGISTER
   * =========================
   */

  const handleRegister =
    async () => {
      if (loading || googleLoading) {
        return;
      }

      const shouldShakeTerms =
        !acceptedTerms;

      const nameValidation = validateFullName(name);

      if (
        !name.trim() ||
        !email.trim() ||
        !password ||
        !confirmPassword
      ) {
        if (shouldShakeTerms) {
          triggerTermsWarning();
        }

        showToast({
          type: 'warning',

          title:
            'Missing Information',

          message:
            'Please fill in all fields.',
        });

        return;
      }

      if (!nameValidation.valid) {
        if (shouldShakeTerms) {
          triggerTermsWarning();
        }

        showToast({
          type: 'warning',

          title:
            'Invalid Name',

          message:
            nameValidation.message,
        });

        return;
      }

      const emailRegex =
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

      if (
        !emailRegex.test(
          email.trim(),
        ) ||
        email.trim().length > AUTH_INPUT_LIMITS.EMAIL_MAX
      ) {
        if (shouldShakeTerms) {
          triggerTermsWarning();
        }

        showToast({
          type: 'warning',

          title:
            'Invalid Email',

          message:
            email.trim().length > AUTH_INPUT_LIMITS.EMAIL_MAX
              ? `Email address cannot exceed ${AUTH_INPUT_LIMITS.EMAIL_MAX} characters.`
              : 'Please enter a valid email address.',
        });

        return;
      }

      if (password.length > AUTH_INPUT_LIMITS.PASSWORD_MAX) {
        if (shouldShakeTerms) {
          triggerTermsWarning();
        }

        showToast({
          type: 'warning',
          title: 'Password Too Long',
          message: `Password cannot exceed ${AUTH_INPUT_LIMITS.PASSWORD_MAX} characters.`,
        });

        return;
      }

      if (!passwordStrong) {
        if (shouldShakeTerms) {
          triggerTermsWarning();
        }

        showToast({
          type: 'warning',

          title:
            'Password Too Weak',

          message:
            'Please create a stronger password that meets all password requirements.',
        });

        return;
      }

      if (!passwordMatch) {
        if (shouldShakeTerms) {
          triggerTermsWarning();
        }

        showToast({
          type: 'error',

          title:
            'Passwords Do Not Match',

          message:
            'Please make sure both password fields match.',
        });

        return;
      }

      if (!acceptedTerms) {
        triggerTermsWarning();
        showToast({
          type: 'warning',
          title: 'Agreement Required',
          message:
            'You must agree to the Terms and Conditions and acknowledge the Privacy Policy to create an account.',
        });
        return;
      }

      if (
        typeof register !==
        'function'
      ) {
        showToast({
          type: 'error',

          title:
            'Service Unavailable',

          message:
            'Registration service is unavailable. Please restart the app.',
        });

        return;
      }

      setLoading(true);

      try {
        /*
         * Capture the guest vehicle BEFORE
         * authentication changes the VehicleContext.
         */

        const storedGuestVehicle =
          typeof getGuestVehicle === 'function'
            ? await getGuestVehicle()
            : null;

        const vehicleToSave =
          pendingVehicle ||
          route?.params?.guestVehicleToClaim ||
          storedGuestVehicle ||
          activeVehicle ||
          null;

        const normalizedName =
          nameValidation.normalized || name.trim();

        const legalMeta = {
          accepted_terms: true,
          terms_version: LEGAL_VERSIONS.terms,
          privacy_version: LEGAL_VERSIONS.privacy,
        };

        const result =
          await register(
            normalizedName,
            email.trim(),
            password,
            vehicleToSave,
            legalMeta,
          );

        showToast({
          type: 'success',
          title: 'Account Created',
          message: 'A 6-digit verification code has been sent to your email.',
          duration: 2000,
        });

        await delay(1200);

        navigation.replace('OtpVerification', {
          email: result?.email || email.trim(),
          purpose: 'registration',
          redirectTo,
          guestVehicle: vehicleToSave,
          cooldown_seconds: result?.cooldownSeconds || 60,
          expires_in_seconds: result?.expiresInSeconds || 600,
        });
        return;
      } catch (err) {
        showToast(
          getRegisterErrorPayload(
            err,
          ),
        );
      } finally {
        setLoading(false);
      }
    };

  /*
   * =========================
   * GOOGLE REGISTER
   * =========================
   */

  const handleGoogleSignIn =
    async () => {
      if (loading || googleLoading) {
        return;
      }

      if (!acceptedTerms) {
        triggerTermsWarning();
        showToast({
          type: 'warning',
          title: 'Agreement Required',
          message:
            'You must agree to the Terms and Conditions and acknowledge the Privacy Policy to create an account.',
        });
        return;
      }

      if (
        typeof registerGoogle !==
        'function'
      ) {
        showToast({
          type: 'error',

          title:
            'Google Sign-In Unavailable',

          message:
            'Google Sign-In is not available. Please restart the app.',
        });

        return;
      }

      setGoogleLoading(true);

      try {
        /*
         * Capture the vehicle before auth changes.
         */

        const storedGuestVehicle =
          typeof getGuestVehicle === 'function'
            ? await getGuestVehicle()
            : null;

        const vehicleToSave =
          pendingVehicle ||
          route?.params?.guestVehicleToClaim ||
          storedGuestVehicle ||
          activeVehicle ||
          null;

        const legalMeta = {
          accepted_terms: true,
          terms_version: LEGAL_VERSIONS.terms,
          privacy_version: LEGAL_VERSIONS.privacy,
        };

        const result =
          await registerGoogle(
            vehicleToSave,
            legalMeta,
          );

        if (
          result?.claimedVehicle
        ) {
          setActiveVehicle(
            result.claimedVehicle,
          );
        }

        /*
         * Vehicle is now owned by account.
         */

        await clearPendingVehicle();

        showToast({
          type: 'success',

          title:
            'Account Created',

          message:
            'Your account is ready. Redirecting…',

          duration: 1500,
        });

        await delay(1500);

        if (navigation.isFocused && navigation.isFocused()) {
          const shouldSkipVehicleSetup =
            result?.hasAccountVehicles &&
            redirectTo?.name ===
              'VehicleDetails';

          if (
            shouldSkipVehicleSetup
          ) {
            navigation.replace(
              'Dashboard',
            );
          } else if (
            redirectTo?.name
          ) {
            navigation.replace(
              redirectTo.name,
              redirectTo.params,
            );
          } else {
            navigation.replace(
              'Dashboard',
            );
          }
        }
      } catch (err) {
        const payload =
          getGoogleSignInPayload(
            err,
            'This Google account is already registered. Please sign in instead.',
          );

        showToast(payload);
      } finally {
        setGoogleLoading(false);
      }
    };

  /*
   * =========================
   * UI
   * =========================
   */

  return (
    <SafeAreaView
      style={[
        styles.container,
        {
          backgroundColor:
            theme.background,
        },
      ]}
      edges={[
        'top',
        'bottom',
      ]}
    >
      <StatusBar
        barStyle={
          theme.name === 'dark'
            ? 'light-content'
            : 'dark-content'
        }
        backgroundColor={
          theme.background
        }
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
          topLabel="Create your"
          bottomLabel="account"
          rightContent={<RevMascot pose="wave" size={44} animated={false} />}
        />

        <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
          Save your vehicle profile, maintenance history, and Revy consultations.
        </Text>

        {hasSelectedVehicle && (
          <View
            style={[
              styles.vehicleStrip,
              {
                borderTopColor: theme.border,
                borderBottomColor: theme.border,
              },
            ]}
          >
            <View style={[styles.vehicleBadge, { backgroundColor: theme.surface }]}>
              <Ionicons name="car-outline" size={19} color={BRAND} />
            </View>
            <View style={styles.vehicleContent}>
              <Text style={[styles.vehicleTitle, { color: theme.muted }]}>
                READY TO SAVE
              </Text>
              <Text style={[styles.vehicleName, { color: theme.text }]} numberOfLines={1}>
                {vehicleName}
              </Text>
              <Text style={[styles.vehicleYear, { color: theme.textSecondary }]} numberOfLines={1}>
                {vehicleDetails}
              </Text>
            </View>
          </View>
        )}

        <View
          style={styles.inputGroup}
        >
          <Text
            style={[
              styles.inputLabel,
              {
                color:
                  theme.textSecondary,
              },
            ]}
          >
            Full Name
          </Text>

          <View
            style={[
              styles.inputWrapper,
              {
                backgroundColor:
                  theme.surfaceAlt,

                borderColor:
                  name.length > 0 && !validateFullName(name).valid
                    ? '#FF5A5F'
                    : theme.border,
              },
            ]}
          >
            <Ionicons
              name="person-outline"
              size={19}
              color={
                theme.textSecondary
              }
              style={
                styles.inputIcon
              }
            />

            <TextInput
              style={[
                styles.input,
                {
                  color:
                    theme.text,
                },
              ]}
              value={name}
              onChangeText={
                setName
              }
              placeholder="Enter your full name"
              placeholderTextColor={
                theme.placeholder
              }
              autoCapitalize="words"
              autoCorrect={false}
              maxLength={AUTH_INPUT_LIMITS.NAME_MAX}
              editable={!isLoading}
            />
          </View>

          {name.length > 0 && !validateFullName(name).valid && (
            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 6, gap: 5 }}>
              <Ionicons name="alert-circle-outline" size={14} color="#FF5A5F" />
              <Text style={{ fontFamily: 'Inter-Medium', fontSize: 12, color: '#FF5A5F', flex: 1 }}>
                {validateFullName(name).message}
              </Text>
            </View>
          )}
        </View>

        <View
          style={styles.inputGroup}
        >
          <Text
            style={[
              styles.inputLabel,
              {
                color:
                  theme.textSecondary,
              },
            ]}
          >
            Email
          </Text>

          <View
            style={[
              styles.inputWrapper,
              {
                backgroundColor:
                  theme.surfaceAlt,

                borderColor:
                  theme.border,
              },
            ]}
          >
            <Ionicons
              name="mail-outline"
              size={19}
              color={
                theme.textSecondary
              }
              style={
                styles.inputIcon
              }
            />

            <TextInput
              style={[
                styles.input,
                {
                  color:
                    theme.text,
                },
              ]}
              value={email}
              onChangeText={
                setEmail
              }
              placeholder="Enter your email"
              placeholderTextColor={
                theme.placeholder
              }
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={AUTH_INPUT_LIMITS.EMAIL_MAX}
              editable={!isLoading}
            />
          </View>
        </View>

        <View
          style={
            styles.passwordSection
          }
        >
          <View
            style={styles.inputGroup}
          >
            <Text
              style={[
                styles.inputLabel,
                {
                  color:
                    theme.textSecondary,
                },
              ]}
            >
              Password
            </Text>

            <View
              style={[
                styles.inputWrapper,
                {
                  backgroundColor:
                    theme.surfaceAlt,

                  borderColor:
                    theme.border,
                },
              ]}
            >
              <Ionicons
                name="lock-closed-outline"
                size={19}
                color={
                  theme.textSecondary
                }
                style={
                  styles.inputIcon
                }
              />

              <TextInput
                style={[
                  styles.input,
                  styles.passwordInput,
                  {
                    color:
                      theme.text,
                  },
                ]}
                value={password}
                onChangeText={
                  setPassword
                }
                placeholder="Enter your password"
                placeholderTextColor={
                  theme.placeholder
                }
                secureTextEntry={
                  !showPassword
                }
                autoCapitalize="none"
                autoCorrect={false}
                maxLength={AUTH_INPUT_LIMITS.PASSWORD_MAX}
                editable={!isLoading}
              />

              <TouchableOpacity
                style={
                  styles.eyeButton
                }
                onPress={() =>
                  setShowPassword(
                    previous =>
                      !previous,
                  )
                }
                activeOpacity={0.7}
                disabled={isLoading}
              >
                <Ionicons
                  name={
                    showPassword
                      ? 'eye-outline'
                      : 'eye-off-outline'
                  }
                  size={20}
                  color={
                    theme.textSecondary
                  }
                />
              </TouchableOpacity>
            </View>
          </View>

          {password.length >
            0 && (
            <View
              style={
                styles.passwordStrengthContainer
              }
            >
              <View
                style={
                  styles.passwordStrengthHeader
                }
              >
                <Text
                  style={[
                    styles.passwordStrengthLabel,
                    {
                      color:
                        theme.textSecondary,
                    },
                  ]}
                >
                  Password Strength
                </Text>

                <Text
                  style={[
                    styles.passwordStrengthValue,

                    passwordScore >=
                      4 &&
                      styles.passwordStrengthGood,

                    passwordStrong &&
                      styles.passwordStrong,
                  ]}
                >
                  {passwordStrength}
                </Text>
              </View>

              <View
                style={[
                  styles.strengthBarBackground,
                  {
                    backgroundColor:
                      theme.border,
                  },
                ]}
              >
                <View
                  style={[
                    styles.strengthBar,
                    {
                      width: `${Math.min(
                        (passwordScore /
                          5) *
                          100,
                        100,
                      )}%`,
                    },

                    passwordScore <=
                      2 &&
                      styles.strengthBarWeak,

                    passwordScore ===
                      3 &&
                      styles.strengthBarFair,

                    passwordScore ===
                      4 &&
                      styles.strengthBarGood,

                    passwordScore ===
                      5 &&
                      styles.strengthBarStrong,
                  ]}
                />
              </View>

              <View
                style={
                  styles.requirementsRow
                }
              >
                {passwordRequirements.map(
                  requirement => (
                    <View
                      style={
                        styles.requirement
                      }
                      key={
                        requirement.label
                      }
                    >
                      <View
                        style={[
                          styles.requirementIcon,
                          requirement.valid &&
                            styles.requirementIconValid,
                        ]}
                      >
                        {requirement.valid && (
                          <Ionicons
                            name="checkmark"
                            size={
                              11
                            }
                            color="#FFFFFF"
                          />
                        )}
                      </View>

                      <Text
                        style={[
                          styles.requirementText,
                          {
                            color:
                              requirement.valid
                                ? '#35B86B'
                                : theme.textSecondary,
                          },
                        ]}
                      >
                        {
                          requirement.label
                        }
                      </Text>
                    </View>
                  ),
                )}
              </View>
            </View>
          )}
        </View>

        <View
          style={
            styles.confirmPasswordSection
          }
        >
          <View
            style={styles.inputGroup}
          >
            <Text
              style={[
                styles.inputLabel,
                {
                  color:
                    theme.textSecondary,
                },
              ]}
            >
              Confirm Password
            </Text>

            <View
              style={[
                styles.inputWrapper,
                {
                  backgroundColor:
                    theme.surfaceAlt,

                  borderColor:
                    confirmPassword.length >
                    0
                      ? passwordMatch
                        ? '#35B86B'
                        : '#FF5A5F'
                      : theme.border,
                },
              ]}
            >
              <Ionicons
                name="lock-closed-outline"
                size={19}
                color={
                  theme.textSecondary
                }
                style={
                  styles.inputIcon
                }
              />

              <TextInput
                style={[
                  styles.input,
                  styles.passwordInput,
                  {
                    color:
                      theme.text,
                  },
                ]}
                value={
                  confirmPassword
                }
                onChangeText={
                  setConfirmPassword
                }
                placeholder="Confirm your password"
                placeholderTextColor={
                  theme.placeholder
                }
                secureTextEntry={
                  !showConfirmPassword
                }
                autoCapitalize="none"
                autoCorrect={false}
                maxLength={AUTH_INPUT_LIMITS.PASSWORD_MAX}
                editable={!isLoading}
              />

              <TouchableOpacity
                style={
                  styles.eyeButton
                }
                onPress={() =>
                  setShowConfirmPassword(
                    previous =>
                      !previous,
                  )
                }
                activeOpacity={0.7}
                disabled={isLoading}
              >
                <Ionicons
                  name={
                    showConfirmPassword
                      ? 'eye-outline'
                      : 'eye-off-outline'
                  }
                  size={20}
                  color={
                    theme.textSecondary
                  }
                />
              </TouchableOpacity>
            </View>
          </View>

          {confirmPassword.length >
            0 && (
            <View
              style={
                styles.matchStatus
              }
            >
              <View
                style={[
                  styles.matchIcon,

                  passwordMatch
                    ? styles.matchIconValid
                    : styles.matchIconInvalid,
                ]}
              >
                <Ionicons
                  name={
                    passwordMatch
                      ? 'checkmark'
                      : 'close'
                  }
                  size={11}
                  color="#FFFFFF"
                />
              </View>

              <Text
                style={[
                  styles.matchText,

                  passwordMatch
                    ? styles.matchTextValid
                    : styles.matchTextInvalid,
                ]}
              >
                {passwordMatch
                  ? 'Passwords match'
                  : 'Passwords do not match'}
              </Text>
            </View>
          )}
        </View>

        <Animated.View
          style={{
            transform: [
              {
                translateX:
                  termsShake,
              },
            ],
          }}
        >
          <View style={styles.termsRow}>
            <TouchableOpacity
              style={[
                styles.checkbox,
                acceptedTerms && styles.checkboxActive,
              ]}
              onPress={() => {
                setAcceptedTerms(previous => !previous);
                setTermsError(false);
              }}
              activeOpacity={0.7}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: acceptedTerms }}
              accessibilityLabel="I have read and agree to the Terms and Conditions and acknowledge the Privacy Policy"
            >
              {acceptedTerms && (
                <Ionicons
                  name="checkmark"
                  size={16}
                  color="#FFFFFF"
                />
              )}
            </TouchableOpacity>

            <Text
              style={[
                styles.termsText,
                { color: theme.textSecondary },
                termsError && styles.termsTextError,
              ]}
            >
              I have read and agree to the{' '}
              <Text
                style={[
                  styles.termsLink,
                  { color: theme.accent },
                ]}
                onPress={() => navigation.navigate('Terms')}
                accessibilityRole="link"
                accessibilityLabel="Open Terms and Conditions"
              >
                Terms and Conditions
              </Text>
              {' '}and acknowledge the{' '}
              <Text
                style={[
                  styles.termsLink,
                  { color: theme.accent },
                ]}
                onPress={() => navigation.navigate('Privacy')}
                accessibilityRole="link"
                accessibilityLabel="Open Privacy Policy"
              >
                Privacy Policy
              </Text>
              .
            </Text>
          </View>
        </Animated.View>

        <TouchableOpacity
          style={[
            styles.button,
            {
              backgroundColor:
                theme.accent,
            },

            isLoading &&
              styles.buttonDisabled,
          ]}
          activeOpacity={0.85}
          onPress={
            handleRegister
          }
          disabled={isLoading}
        >
          {loading ? (
            <ActivityIndicator
              color="#FFFFFF"
            />
          ) : (
            <Text
              style={
                styles.buttonText
              }
            >
              Create Account
            </Text>
          )}
        </TouchableOpacity>

        <View
          style={
            styles.dividerContainer
          }
        >
          <View
            style={[
              styles.divider,
              {
                backgroundColor:
                  theme.border,
              },
            ]}
          />

          <Text
            style={[
              styles.dividerText,
              {
                color:
                  theme.textSecondary,
              },
            ]}
          >
            OR
          </Text>

          <View
            style={[
              styles.divider,
              {
                backgroundColor:
                  theme.border,
              },
            ]}
          />
        </View>

        <TouchableOpacity
          style={[
            styles.googleButton,
            {
              backgroundColor:
                theme.surfaceAlt,

              borderColor:
                theme.border,
            },

            isLoading &&
              styles.buttonDisabled,
          ]}
          activeOpacity={0.85}
          onPress={
            handleGoogleSignIn
          }
          disabled={isLoading}
        >
          {googleLoading ? (
            <ActivityIndicator
              color={theme.text}
            />
          ) : (
            <View
              style={
                styles.googleButtonContent
              }
            >
              <Ionicons
                name="logo-google"
                color={theme.text}
                size={19}
              />

              <Text
                style={[
                  styles.googleButtonText,
                  {
                    color:
                      theme.text,
                  },
                ]}
              >
                Continue with Google
              </Text>
            </View>
          )}
        </TouchableOpacity>

        <View
          style={
            styles.footerContainer
          }
        >
          <Text
            style={[
              styles.footer,
              {
                color:
                  theme.textSecondary,
              },
            ]}
          >
            Already have an
            account?{' '}
          </Text>

          <TouchableOpacity
            onPress={() =>
              navigation.replace(
                'Login',
                {
                  redirectTo,
                },
              )
            }
            activeOpacity={0.7}
          >
            <Text
              style={[
                styles.orange,
                {
                  color:
                    theme.accent,
                },
              ]}
            >
              Sign in
            </Text>
          </TouchableOpacity>
        </View>

        <TermsAndConditionsModal
          visible={termsVisible}
          onClose={() =>
            setTermsVisible(
              false,
            )
          }
          onAgree={() => {
            setAcceptedTerms(
              true,
            );

            setTermsVisible(
              false,
            );
          }}
        />
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },

  backButton: {
    width: 44,
    height: 44,
    marginLeft: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },

  logo: {
    alignSelf: 'center',
    marginTop: -38,
    fontFamily:
      'Inter_24pt-Bold',
    fontSize: 18,
    letterSpacing: -0.3,
  },

  content: {
    flexGrow: 1,
    paddingHorizontal: 22,
    paddingBottom: 40,
  },

  header: {
    marginBottom: 24,
  },

  title: {
    fontFamily: 'Inter_24pt-Bold',
    fontSize: 32,
    lineHeight: 38,
    letterSpacing: -0.9,
  },

  subtitle: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 14,
    lineHeight: 21,
    marginBottom: 22,
  },

  vehicleStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 13,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    marginBottom: 22,
  },

  vehicleCard: {
    borderRadius: 16,
    padding: 16,
    marginBottom: 22,
    flexDirection: 'row',
    alignItems: 'center',
  },

  vehicleBadge: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },

  vehicleContent: {
    flex: 1,
  },

  vehicleTitle: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 10,
    letterSpacing: 1,
    marginBottom: 2,
  },

  vehicleName: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 14.5,
  },

  vehicleYear: {
    fontFamily: 'Inter_18pt-Regular',
    marginTop: 2,
    fontSize: 12,
    lineHeight: 17,
  },

  inputGroup: {
    marginBottom: 16,
  },

  inputLabel: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 10.5,
    marginBottom: 8,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },

  inputWrapper: {
    height: 54,
    borderRadius: 16,
    borderWidth: 0,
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
    paddingHorizontal: 2,
    paddingVertical: 0,
    fontFamily:
      'Inter-Regular',
    fontSize: 14,
  },

  passwordInput: {
    paddingRight: 8,
  },

  eyeButton: {
    width: 48,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },

  passwordSection: {
    marginBottom: 0,
  },

  confirmPasswordSection: {
    marginTop: 0,
  },

  passwordStrengthContainer: {
    marginTop: -5,
    marginBottom: 17,
    paddingHorizontal: 4,
  },

  passwordStrengthHeader: {
    flexDirection: 'row',
    justifyContent:
      'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },

  passwordStrengthLabel: {
    fontFamily:
      'Inter-Medium',
    fontSize: 12,
  },

  passwordStrengthValue: {
    color: '#FF5A5F',
    fontFamily:
      'Inter-SemiBold',
    fontSize: 12,
  },

  passwordStrengthGood: {
    color: '#D6A23A',
  },

  passwordStrong: {
    color: '#35B86B',
  },

  strengthBarBackground: {
    height: 5,
    borderRadius: 10,
    overflow: 'hidden',
    marginBottom: 13,
  },

  strengthBar: {
    height: '100%',
    borderRadius: 10,
  },

  strengthBarWeak: {
    backgroundColor: '#FF5A5F',
  },

  strengthBarFair: {
    backgroundColor: '#D6A23A',
  },

  strengthBarGood: {
    backgroundColor: '#D6A23A',
  },

  strengthBarStrong: {
    backgroundColor: '#35B86B',
  },

  requirementsRow: {
    flexDirection: 'row',
    justifyContent:
      'space-between',
    alignItems: 'center',
  },

  requirement: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  requirementIcon: {
    width: 19,
    height: 19,
    borderRadius: 10,
    backgroundColor: '#333333',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 5,
  },

  requirementIconValid: {
    backgroundColor: '#35B86B',
  },

  requirementText: {
    fontFamily:
      'Inter-Regular',
    fontSize: 10.5,
  },

  matchStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: -5,
    marginBottom: 3,
    paddingHorizontal: 4,
  },

  matchIcon: {
    width: 19,
    height: 19,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 6,
  },

  matchIconValid: {
    backgroundColor: '#35B86B',
  },

  matchIconInvalid: {
    backgroundColor: '#FF5A5F',
  },

  matchText: {
    fontFamily:
      'Inter-SemiBold',
    fontSize: 11,
  },

  matchTextValid: {
    color: '#35B86B',
  },

  matchTextInvalid: {
    color: '#FF5A5F',
  },

  termsRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginTop: 16,
    marginBottom: 18,
  },

  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#555555',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
    marginTop: 2,
  },

  checkboxActive: {
    backgroundColor: '#FF5D2E',
    borderColor: '#FF5D2E',
  },

  termsText: {
    flex: 1,
    fontFamily:
      'Inter-Regular',
    fontSize: 13,
    lineHeight: 20,
  },

  termsLink: {
    fontFamily:
      'Inter-SemiBold',
  },

  termsTextError: {
    color: '#FF5A5F',
  },

  button: {
    height: 54,
    borderRadius: 999,
    justifyContent: 'center',
    alignItems: 'center',
  },

  buttonDisabled: {
    opacity: 0.55,
  },

  buttonText: {
    color: STUDIO_INK_DARK,
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 15,
  },

  dividerContainer: {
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
    borderWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },

  googleButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  googleButtonText: {
    fontFamily:
      'Inter-SemiBold',
    fontSize: 14,
    marginLeft: 10,
  },

  footerContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 28,
  },

  footer: {
    fontFamily:
      'Inter-Regular',
    fontSize: 12,
  },

  orange: {
    fontFamily:
      'Inter-SemiBold',
    fontSize: 12,
  },
});

export default RegisterScreen;