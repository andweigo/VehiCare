import auth from '@react-native-firebase/auth';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../theme/ThemeContext';
import CustomModal from './CustomModal';
import { getErrorMessage } from '../utils/networkError';

const ERASED_ITEMS = [
  'Your profile details, email, and sign-in credentials',
  'All saved vehicles, maintenance schedules, and repair records',
  'Revy AI chat history, diagnostics, and uploaded diagnostic images',
  'Notification preferences, alerts, and active subscription access',
];

const DeleteAccountModal = ({ visible, onClose, onDeleted }) => {
  const { theme } = useTheme();
  const isDark = theme?.name === 'dark';
  const { user, deleteAccount } = useAuth();

  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [confirmationText, setConfirmationText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const isGoogleAccount = useMemo(() => {
    if (!visible) {
      return String(user?.auth_provider || '').toLowerCase() === 'google';
    }
    if (String(user?.auth_provider || '').toLowerCase() === 'google') {
      return true;
    }
    try {
      const currentUser = auth().currentUser;
      const providers = Array.isArray(currentUser?.providerData)
        ? currentUser.providerData
        : [];
      const hasGoogle = providers.some(p => p?.providerId === 'google.com');
      const hasPassword = providers.some(p => p?.providerId === 'password');
      return hasGoogle && !hasPassword;
    } catch {
      return false;
    }
  }, [user, visible]);

  useEffect(() => {
    if (!visible) {
      setPassword('');
      setShowPassword(false);
      setConfirmationText('');
      setErrorMessage('');
      setDeleting(false);
    }
  }, [visible]);

  const isConfirmed = confirmationText.trim().toUpperCase() === 'DELETE';
  const hasRequiredPassword = isGoogleAccount || password.trim().length > 0;
  const canSubmit = isConfirmed && hasRequiredPassword && !deleting;

  const handleClose = () => {
    if (deleting) return;
    onClose?.();
  };

  const handleConfirmDelete = async () => {
    if (!isConfirmed) {
      setErrorMessage('Please type DELETE to confirm permanent account deletion.');
      return;
    }

    if (!isGoogleAccount && !password.trim()) {
      setErrorMessage('Please enter your current password to verify your identity.');
      return;
    }

    setErrorMessage('');
    setDeleting(true);

    try {
      await deleteAccount({
        password: isGoogleAccount ? null : password,
        confirmation: confirmationText.trim(),
      });

      setDeleting(false);
      onClose?.();
      onDeleted?.();
    } catch (error) {
      const apiErrors = error?.response?.data?.errors;
      const resolvedMessage =
        apiErrors?.password?.[0] ||
        apiErrors?.confirmation?.[0] ||
        getErrorMessage(error, 'Unable to delete your account right now. Please try again.');

      setErrorMessage(resolvedMessage);
      setDeleting(false);
    }
  };

  const inputBg = isDark ? '#1E1E25' : '#F3F4F6';
  const dangerSurface = isDark
    ? 'rgba(239, 68, 68, 0.12)'
    : 'rgba(239, 68, 68, 0.08)';
  const dangerBorder = isDark
    ? 'rgba(239, 68, 68, 0.30)'
    : 'rgba(239, 68, 68, 0.24)';

  return (
    <CustomModal
      visible={visible}
      type="error"
      badgeLabel="DATA PRIVACY"
      title="Delete your account?"
      destructive
      primaryLabel="Delete account"
      secondaryLabel="Cancel"
      primaryDisabled={!canSubmit}
      loading={deleting}
      onConfirm={handleConfirmDelete}
      onCancel={handleClose}
    >
      <ScrollView
        style={styles.scrollArea}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={[styles.introText, { color: theme.textSecondary }]}>
          This action is permanent and cannot be undone. In accordance with your
          right to erasure, the following data will be permanently deleted:
        </Text>

        <View
          style={[
            styles.warningBox,
            { backgroundColor: dangerSurface, borderColor: dangerBorder },
          ]}
        >
          {ERASED_ITEMS.map(item => (
            <View key={item} style={styles.bulletRow}>
              <Icon
                name="remove-circle-outline"
                size={15}
                color="#EF4444"
                style={styles.bulletIcon}
              />
              <Text style={[styles.bulletText, { color: theme.text }]}>
                {item}
              </Text>
            </View>
          ))}
        </View>

        {isGoogleAccount ? (
          <View
            style={[
              styles.providerNotice,
              {
                backgroundColor: theme.subtleFill,
                borderColor: theme.border,
              },
            ]}
          >
            <Icon name="verified-user" size={16} color={theme.textSecondary} />
            <Text style={[styles.providerNoticeText, { color: theme.textSecondary }]}>
              Signed in with Google{user?.email ? ` (${user.email})` : ''}. Type
              DELETE below to confirm permanent removal.
            </Text>
          </View>
        ) : (
          <View style={styles.fieldBlock}>
            <Text style={[styles.fieldLabel, { color: theme.muted }]}>
              CURRENT PASSWORD
            </Text>
            <View style={[styles.inputRow, { backgroundColor: inputBg }]}>
              <Icon name="lock-outline" size={18} color={theme.textSecondary} />
              <TextInput
                value={password}
                onChangeText={val => {
                  setPassword(val);
                  if (errorMessage) setErrorMessage('');
                }}
                placeholder="Enter your password"
                placeholderTextColor={theme.placeholder}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                editable={!deleting}
                style={[styles.input, { color: theme.text }]}
                testID="delete-account-password-input"
              />
              <TouchableOpacity
                onPress={() => setShowPassword(prev => !prev)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                accessibilityLabel={
                  showPassword ? 'Hide password' : 'Show password'
                }
              >
                <Icon
                  name={showPassword ? 'visibility-off' : 'visibility'}
                  size={18}
                  color={theme.textSecondary}
                />
              </TouchableOpacity>
            </View>
          </View>
        )}

        <View style={styles.fieldBlock}>
          <Text style={[styles.fieldLabel, { color: theme.muted }]}>
            TYPE "DELETE" TO CONFIRM
          </Text>
          <View style={[styles.inputRow, { backgroundColor: inputBg }]}>
            <Icon name="delete-forever" size={18} color="#EF4444" />
            <TextInput
              value={confirmationText}
              onChangeText={val => {
                setConfirmationText(val);
                if (errorMessage) setErrorMessage('');
              }}
              placeholder="DELETE"
              placeholderTextColor={theme.placeholder}
              autoCapitalize="characters"
              autoCorrect={false}
              editable={!deleting}
              style={[styles.input, { color: theme.text }]}
              testID="delete-account-confirmation-input"
            />
          </View>
        </View>

        {Boolean(errorMessage) && (
          <View
            style={[
              styles.errorBanner,
              { backgroundColor: dangerSurface, borderColor: dangerBorder },
            ]}
          >
            <Icon name="error-outline" size={16} color="#EF4444" />
            <Text style={styles.errorText}>{errorMessage}</Text>
          </View>
        )}
      </ScrollView>
    </CustomModal>
  );
};

const styles = StyleSheet.create({
  scrollArea: {
    flexShrink: 1,
    maxHeight: 340,
  },
  scrollContent: {
    paddingBottom: 8,
  },
  introText: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 13.5,
    lineHeight: 20,
    marginBottom: 14,
  },
  warningBox: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 13,
    gap: 9,
    marginBottom: 16,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  bulletIcon: {
    marginTop: 2,
  },
  bulletText: {
    flex: 1,
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12.5,
    lineHeight: 18,
  },
  providerNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 14,
  },
  providerNoticeText: {
    flex: 1,
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12.5,
    lineHeight: 18,
  },
  fieldBlock: {
    marginBottom: 12,
  },
  fieldLabel: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 10,
    letterSpacing: 1,
    marginBottom: 7,
  },
  inputRow: {
    height: 48,
    borderRadius: 14,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  input: {
    flex: 1,
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 14,
    paddingVertical: 0,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 4,
  },
  errorText: {
    flex: 1,
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 12.5,
    lineHeight: 18,
    color: '#EF4444',
  },
});

export default DeleteAccountModal;
