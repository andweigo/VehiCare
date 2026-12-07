import auth from '@react-native-firebase/auth';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';

import { setGooglePassword } from '../api/authApi';
import { useAuth } from '../context/AuthContext';
import useSafeBottomPadding from '../hooks/useSafeBottomInset';
import useToast from '../hooks/useToast';
import { changePassword as changeBackendPassword } from '../api/authApi';
import {
  reauthenticateWithEmail,
  updatePassword as updateFirebasePassword,
} from '../services/firebaseAuthService';
import {
  BRAND,
  STUDIO_INK_DARK,
  STUDIO_LIME,
} from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import {
  doPasswordsMatch,
  getPasswordRequirements,
  getPasswordScore,
  getPasswordStrengthLabel,
  isPasswordStrong,
} from '../utils/passwordValidation';
import CustomToast from './CustomToast';
import RevMascot from './RevMascot';

const PasswordSecurityCard = ({ visible, onClose, navigation }) => {
  const { theme } = useTheme();
  const isDark = theme?.name === 'dark';
  const safeBottomPadding = useSafeBottomPadding(16, 12);
  const { user, token } = useAuth();

  const sheetBg = isDark ? '#141419' : '#FFFFFF';
  const inputBg = isDark ? '#1E1E25' : '#F3F4F6';

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [saving, setSaving] = useState(false);
  const [authMode, setAuthMode] = useState('guest');
  const [userEmail, setUserEmail] = useState('');
  const { toast, showToast, hideToast } = useToast();

  const isPasswordProvider = authMode === 'password' || authMode === 'google';

  const passwordRequirements = getPasswordRequirements(newPassword);
  const passwordScore = getPasswordScore(newPassword);
  const passwordStrength = getPasswordStrengthLabel(newPassword);
  const passwordStrong = isPasswordStrong(newPassword);
  const passwordsMatch = doPasswordsMatch(newPassword, confirmPassword);

  useEffect(() => {
    if (!visible) return;

    const currentUser = auth().currentUser;
    const hasToken = Boolean(token);
    const isGuestUser =
      !hasToken || Boolean(user?.isGuest) || (!currentUser && !user?.email);

    if (isGuestUser) {
      setAuthMode('guest');
      setUserEmail('');
      return;
    }

    const providers = currentUser?.providerData || [];
    const isGoogle =
      providers.some(p => p.providerId === 'google.com') ||
      user?.auth_provider === 'google' ||
      user?.provider === 'google';

    setAuthMode(isGoogle ? 'google' : 'password');
    setUserEmail(currentUser?.email || user?.email || '');
  }, [visible, token, user]);

  const authProviderLabel =
    authMode === 'guest'
      ? 'Guest Session'
      : authMode === 'google'
      ? 'Google Sign-In'
      : 'Email & Password';

  const resetFields = () => {
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setShowCurrentPassword(false);
    setShowNewPassword(false);
    setShowConfirmPassword(false);
    setSaving(false);
  };

  const closeModal = () => {
    if (saving) return;
    resetFields();
    onClose?.();
  };

  const handleCreateAccount = () => {
    closeModal();
    if (navigation?.navigate) {
      navigation.navigate('Register');
    }
  };

  const handleUpdatePassword = async () => {
    if (!isPasswordProvider) return;

    if (
      (authMode === 'password' && !currentPassword.trim()) ||
      !newPassword.trim() ||
      !confirmPassword.trim()
    ) {
      showToast({
        type: 'warning',
        title: 'Missing fields',
        message: 'Please complete all password fields.',
      });
      return;
    }

    if (!passwordStrong) {
      showToast({
        type: 'warning',
        title: 'Weak password',
        message: 'Your new password does not meet all password requirements.',
      });
      return;
    }

    if (!passwordsMatch) {
      showToast({
        type: 'warning',
        title: 'Passwords do not match',
        message: 'Please make sure your new password and confirmation match.',
      });
      return;
    }

    if (currentPassword === newPassword) {
      showToast({
        type: 'warning',
        title: 'Password unchanged',
        message: 'Your new password must be different from your current password.',
      });
      return;
    }

    setSaving(true);

    try {
      if (authMode === 'google') {
        await setGooglePassword(newPassword);
      } else {
        await changeBackendPassword(currentPassword, newPassword);
        try {
          await reauthenticateWithEmail(currentPassword);
          await updateFirebasePassword(newPassword);
        } catch (fbErr) {
          // Backend password is authoritative for Laravel login; log non-fatal Firebase sync error
          console.warn('[PasswordSecurityCard] Firebase password sync warning:', fbErr?.message);
        }
      }

      showToast({
        type: 'success',
        title: 'Password updated',
        message: 'Your password has been changed successfully.',
        duration: 1800,
      });
      setTimeout(closeModal, 1800);
    } catch (error) {
      const code = String(error?.code || '').toLowerCase();
      let errorMessage = 'Unable to update password. Please try again.';

      if (code.includes('wrong-password') || code.includes('invalid-credential')) {
        errorMessage = 'Your current password is incorrect. Please try again.';
      } else if (code.includes('requires-recent-login')) {
        errorMessage =
          'Security timeout. Please sign out and sign in again before updating your password.';
      } else if (code.includes('network')) {
        errorMessage = 'A network error occurred. Please check your internet connection.';
      }

      const serverMessage = error?.response?.data?.message;
      showToast({
        type: 'error',
        title: 'Update failed',
        message: serverMessage || errorMessage,
      });
    } finally {
      setSaving(false);
    }
  };

  const getStrengthColor = () => {
    if (!newPassword) return theme.textSecondary;
    if (passwordScore <= 2) return '#EF4444';
    if (passwordScore === 3) return '#F59E0B';
    return isDark ? STUDIO_LIME : '#16A34A';
  };

  if (!visible) return null;

  const isSubmitDisabled =
    saving ||
    (authMode === 'password' && !currentPassword) ||
    !passwordStrong ||
    !passwordsMatch;

  return (
    <>
      <Modal
        visible={visible}
        animationType="slide"
        transparent
        statusBarTranslucent
        onRequestClose={closeModal}
      >
        <View
          style={[
            styles.overlay,
            { backgroundColor: theme.modalOverlay || 'rgba(0,0,0,0.72)' },
          ]}
        >
          <Pressable style={styles.backdrop} onPress={closeModal} />

          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={styles.keyboardWrap}
          >
            <View
              style={[
                styles.sheet,
                {
                  backgroundColor: sheetBg,
                  borderTopColor: theme.border,
                  paddingBottom: safeBottomPadding,
                },
              ]}
            >
              <View
                style={[
                  styles.grabber,
                  {
                    backgroundColor: isDark
                      ? 'rgba(255,255,255,0.18)'
                      : 'rgba(16,16,20,0.14)',
                  },
                ]}
              />

              {/* Header */}
              <View style={[styles.headerRow, { borderBottomColor: theme.border }]}>
                <View style={{ flex: 1, marginRight: 10 }}>
                  <Text style={[styles.eyebrow, { color: BRAND }]}>SECURITY & AUTH</Text>
                  <Text style={[styles.title, { color: theme.text }]}>
                    Password & Security
                  </Text>
                  <Text style={[styles.headerSubtitle, { color: theme.textSecondary }]}>
                    Manage your credentials and account protection.
                  </Text>
                </View>

                <TouchableOpacity
                  onPress={closeModal}
                  hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                  activeOpacity={0.75}
                  disabled={saving}
                  style={[styles.closeCircleBtn, { backgroundColor: inputBg }]}
                  accessibilityLabel="Close security dialog"
                >
                  <Icon name="close" size={18} color={theme.textSecondary} />
                </TouchableOpacity>
              </View>

              <ScrollView
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.scrollContent}
              >
                {/* Session Line */}
                <View style={[styles.sessionRow, { borderBottomColor: theme.border }]}>
                  <View
                    style={[
                      styles.authDot,
                      {
                        backgroundColor:
                          authMode === 'guest' ? '#F59E0B' : STUDIO_LIME,
                      },
                    ]}
                  />
                  <Text style={[styles.sessionText, { color: theme.text }]}>
                    {authProviderLabel}
                  </Text>
                  {authMode === 'password' && userEmail ? (
                    <Text
                      style={[styles.sessionEmail, { color: theme.textSecondary }]}
                      numberOfLines={1}
                    >
                      · {userEmail}
                    </Text>
                  ) : null}
                </View>

                {authMode === 'guest' ? (
                  <View style={styles.guestWrap}>
                    <RevMascot pose="wave" size={88} />
                    <Text style={[styles.guestTitle, { color: theme.text }]}>
                      Guest Session Active
                    </Text>
                    <Text style={[styles.guestDesc, { color: theme.textSecondary }]}>
                      Create an account to set a password, protect your vehicle data, and
                      sync your garage across devices.
                    </Text>
                  </View>
                ) : (
                  <View style={styles.formContainer}>
                    {authMode === 'password' ? (
                      <View style={styles.field}>
                        <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
                          CURRENT PASSWORD
                        </Text>
                        <View style={[styles.inputRow, { backgroundColor: inputBg }]}>
                          <TextInput
                            value={currentPassword}
                            onChangeText={setCurrentPassword}
                            placeholder="Enter current password"
                            placeholderTextColor={theme.textSecondary}
                            secureTextEntry={!showCurrentPassword}
                            autoCapitalize="none"
                            autoCorrect={false}
                            style={[styles.input, { color: theme.text }]}
                          />
                          <TouchableOpacity
                            activeOpacity={0.7}
                            onPress={() => setShowCurrentPassword(prev => !prev)}
                            style={styles.eyeBtn}
                          >
                            <Icon
                              name={showCurrentPassword ? 'visibility' : 'visibility-off'}
                              size={18}
                              color={theme.textSecondary}
                            />
                          </TouchableOpacity>
                        </View>
                      </View>
                    ) : null}

                    <View style={styles.field}>
                      <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
                        NEW PASSWORD
                      </Text>
                      <View style={[styles.inputRow, { backgroundColor: inputBg }]}>
                        <TextInput
                          value={newPassword}
                          onChangeText={setNewPassword}
                          placeholder="Create a strong new password"
                          placeholderTextColor={theme.textSecondary}
                          secureTextEntry={!showNewPassword}
                          autoCapitalize="none"
                          autoCorrect={false}
                          style={[styles.input, { color: theme.text }]}
                        />
                        <TouchableOpacity
                          activeOpacity={0.7}
                          onPress={() => setShowNewPassword(prev => !prev)}
                          style={styles.eyeBtn}
                        >
                          <Icon
                            name={showNewPassword ? 'visibility' : 'visibility-off'}
                            size={18}
                            color={theme.textSecondary}
                          />
                        </TouchableOpacity>
                      </View>

                      {newPassword.length > 0 ? (
                        <View style={styles.strengthBlock}>
                          <View style={styles.strengthHeader}>
                            <Text
                              style={[
                                styles.strengthLabel,
                                { color: theme.textSecondary },
                              ]}
                            >
                              Strength
                            </Text>
                            <Text
                              style={[styles.strengthValue, { color: getStrengthColor() }]}
                            >
                              {passwordStrength}
                            </Text>
                          </View>

                          <View
                            style={[
                              styles.strengthTrack,
                              {
                                backgroundColor: isDark
                                  ? 'rgba(255,255,255,0.08)'
                                  : 'rgba(16,16,20,0.08)',
                              },
                            ]}
                          >
                            <View
                              style={[
                                styles.strengthBar,
                                {
                                  width: `${Math.min((passwordScore / 5) * 100, 100)}%`,
                                  backgroundColor: getStrengthColor(),
                                },
                              ]}
                            />
                          </View>

                          <View style={styles.reqGrid}>
                            {['8+ chars', 'Uppercase', 'Lowercase', 'Number', 'Symbol'].map(
                              (label, idx) => {
                                const valid = Boolean(passwordRequirements[idx]?.valid);
                                return (
                                  <View key={label} style={styles.reqItem}>
                                    <Icon
                                      name={valid ? 'check' : 'remove'}
                                      size={12}
                                      color={
                                        valid
                                          ? isDark
                                            ? STUDIO_LIME
                                            : '#16A34A'
                                          : theme.textSecondary
                                      }
                                    />
                                    <Text
                                      style={[
                                        styles.reqText,
                                        {
                                          color: valid
                                            ? isDark
                                              ? STUDIO_LIME
                                              : '#16A34A'
                                            : theme.textSecondary,
                                        },
                                      ]}
                                    >
                                      {label}
                                    </Text>
                                  </View>
                                );
                              },
                            )}
                          </View>
                        </View>
                      ) : null}
                    </View>

                    <View style={styles.field}>
                      <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
                        CONFIRM NEW PASSWORD
                      </Text>
                      <View style={[styles.inputRow, { backgroundColor: inputBg }]}>
                        <TextInput
                          value={confirmPassword}
                          onChangeText={setConfirmPassword}
                          placeholder="Re-enter new password"
                          placeholderTextColor={theme.textSecondary}
                          secureTextEntry={!showConfirmPassword}
                          autoCapitalize="none"
                          autoCorrect={false}
                          style={[styles.input, { color: theme.text }]}
                        />
                        <TouchableOpacity
                          activeOpacity={0.7}
                          onPress={() => setShowConfirmPassword(prev => !prev)}
                          style={styles.eyeBtn}
                        >
                          <Icon
                            name={showConfirmPassword ? 'visibility' : 'visibility-off'}
                            size={18}
                            color={theme.textSecondary}
                          />
                        </TouchableOpacity>
                      </View>

                      {confirmPassword.length > 0 ? (
                        <Text
                          style={[
                            styles.matchText,
                            {
                              color: passwordsMatch
                                ? isDark
                                  ? STUDIO_LIME
                                  : '#16A34A'
                                : '#EF4444',
                            },
                          ]}
                        >
                          {passwordsMatch
                            ? 'Passwords match'
                            : 'Passwords do not match'}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                )}

                {/* Actions */}
                <View style={styles.actionsRow}>
                  {authMode === 'guest' ? (
                    <>
                      <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={handleCreateAccount}
                        style={styles.primaryPill}
                      >
                        <Text style={styles.primaryPillText}>Create Account</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={closeModal}
                        style={[styles.secondaryPill, { backgroundColor: inputBg }]}
                      >
                        <Text style={[styles.secondaryPillText, { color: theme.text }]}>
                          Close
                        </Text>
                      </TouchableOpacity>
                    </>
                  ) : (
                    <>
                      <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={handleUpdatePassword}
                        disabled={isSubmitDisabled}
                        style={[
                          styles.primaryPill,
                          { opacity: isSubmitDisabled ? 0.45 : 1 },
                        ]}
                      >
                        {saving ? (
                          <ActivityIndicator color={STUDIO_INK_DARK} size="small" />
                        ) : (
                          <Text style={styles.primaryPillText}>Update Password</Text>
                        )}
                      </TouchableOpacity>

                      <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={closeModal}
                        disabled={saving}
                        style={[styles.secondaryPill, { backgroundColor: inputBg }]}
                      >
                        <Text style={[styles.secondaryPillText, { color: theme.text }]}>
                          Cancel
                        </Text>
                      </TouchableOpacity>
                    </>
                  )}
                </View>
              </ScrollView>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>
      <CustomToast toast={toast} onHide={hideToast} />
    </>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  keyboardWrap: {
    width: '100%',
  },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: StyleSheet.hairlineWidth,
    maxHeight: '88%',
    paddingTop: 10,
    paddingHorizontal: 20,
    paddingBottom: Platform.OS === 'ios' ? 30 : 18,
  },
  grabber: {
    width: 38,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  eyebrow: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 10,
    letterSpacing: 1.5,
    marginBottom: 2,
  },
  title: {
    fontFamily: 'Inter_24pt-Bold',
    fontSize: 20,
    letterSpacing: -0.3,
  },
  headerSubtitle: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12,
    marginTop: 2,
  },
  closeCircleBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingTop: 14,
    paddingBottom: 12,
  },
  sessionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 14,
    marginBottom: 18,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  authDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  sessionText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 12,
  },
  sessionEmail: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12,
    flex: 1,
  },
  guestWrap: {
    alignItems: 'center',
    paddingVertical: 14,
    marginBottom: 12,
  },
  guestTitle: {
    fontFamily: 'Inter_24pt-Bold',
    fontSize: 18,
    marginTop: 10,
    marginBottom: 6,
  },
  guestDesc: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'center',
    paddingHorizontal: 8,
  },
  formContainer: {
    marginBottom: 6,
  },
  field: {
    marginBottom: 16,
  },
  fieldLabel: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 10,
    letterSpacing: 1.3,
    marginBottom: 7,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 50,
    borderRadius: 14,
    paddingHorizontal: 14,
  },
  input: {
    flex: 1,
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 14,
  },
  eyeBtn: {
    paddingLeft: 10,
  },
  strengthBlock: {
    marginTop: 10,
  },
  strengthHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  strengthLabel: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 11,
  },
  strengthValue: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 11,
  },
  strengthTrack: {
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
    marginBottom: 8,
  },
  strengthBar: {
    height: '100%',
    borderRadius: 2,
  },
  reqGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  reqItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  reqText: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 11,
  },
  matchText: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 12,
    marginTop: 6,
  },
  actionsRow: {
    gap: 10,
    marginTop: 8,
  },
  primaryPill: {
    height: 52,
    borderRadius: 999,
    backgroundColor: BRAND,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryPillText: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 15,
    color: STUDIO_INK_DARK,
  },
  secondaryPill: {
    height: 48,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryPillText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 14,
  },
});

export default PasswordSecurityCard;
