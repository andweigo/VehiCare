import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import CharacterAvatarPicker from '../components/CharacterAvatarPicker';
import CustomToast from '../components/CustomToast';
import DeleteAccountModal from '../components/DeleteAccountModal';
import SkeletonLoader, { useScreenSkeleton } from '../components/SkeletonLoader';
import SplitScreenHeader from '../components/SplitScreenHeader';
import { useAuth } from '../context/AuthContext';
import { BRAND, STUDIO_INK_DARK } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import {
  getDefaultCharacterSource,
  PROFILE_PHOTO_PICKER_OPTIONS,
  resolveProfileImageSource,
  resolveProfilePhoto,
  toPersistablePhoto,
} from '../utils/profilePhoto';
import { getErrorMessage } from '../utils/networkError';

const PersonalInformationScreen = ({ navigation }) => {
  const { theme } = useTheme();
  const isDark = theme?.name === 'dark';
  const { user, isAuthenticated, updateProfile } = useAuth();
  const canDeleteAccount = Boolean(isAuthenticated && user && user.role !== 'admin');

  const initialName = user?.displayName || user?.name || '';
  const initialEmail = user?.email || '';
  const initialPhone = user?.phoneNumber || '';
  const initialSubscription = user?.subscription_plan || 'free';
  const createdAt = user?.created_at || user?.createdAt;

  const [fullName, setFullName] = useState(initialName);
  const [phoneNumber, setPhoneNumber] = useState(initialPhone);
  const savedPhoto = resolveProfilePhoto(user) || '';
  const [photoURL, setPhotoURL] = useState(savedPhoto);
  const [photoLoadFailed, setPhotoLoadFailed] = useState(false);
  const [showAvatarPicker, setShowAvatarPicker] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [toastVisible, setToastVisible] = useState(false);

  useEffect(() => {
    setPhotoLoadFailed(false);
  }, [photoURL]);

  const avatarSource = photoLoadFailed
    ? getDefaultCharacterSource(user)
    : resolveProfileImageSource(photoURL || user, { fallbackToCharacter: true });

  const accountTypeLabel = useMemo(
    () => (initialSubscription === 'premium' ? 'Premium' : 'Free'),
    [initialSubscription],
  );

  const memberSinceLabel = useMemo(() => {
    if (!createdAt) return 'Not available';
    try {
      const date = new Date(createdAt);
      return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
      });
    } catch {
      return 'Not available';
    }
  }, [createdAt]);

  const hasChanges = useMemo(
    () =>
      fullName.trim() !== initialName.trim() ||
      phoneNumber.trim() !== initialPhone.trim() ||
      (photoURL || '').trim() !== savedPhoto.trim(),
    [fullName, phoneNumber, photoURL, initialName, initialPhone, savedPhoto],
  );

  const profileInitial = useMemo(() => {
    const name = fullName.trim() || initialName.trim();
    return name.charAt(0).toUpperCase() || 'U';
  }, [fullName, initialName]);

  const showToast = (message) => {
    setToastMessage(message);
    setToastVisible(true);
  };

  const handlePickPhoto = async () => {
    try {
      const result = await launchImageLibrary(PROFILE_PHOTO_PICKER_OPTIONS);
      if (result.didCancel) return;
      const photo = toPersistablePhoto(result.assets?.[0]);
      if (photo) {
        setPhotoURL(photo);
      } else if (result.assets?.length) {
        showToast('Unable to use that photo. Please choose a different image.');
      }
    } catch (error) {
      console.error('Photo picker error:', error);
      showToast('Unable to update photo. Please try again later.');
    }
  };

  const handleSave = async () => {
    const trimmedName = fullName.trim();
    if (!trimmedName) {
      showToast('Name is required before saving.');
      return;
    }

    const trimmedPhone = phoneNumber.trim();
    if (trimmedPhone) {
      const cleaned = trimmedPhone.replace(/[\s\-()]/g, '');
      const phPhoneRegex = /^(09|\+639|639)\d{9}$/;
      if (!phPhoneRegex.test(cleaned)) {
        showToast(
          'Enter a valid Philippine mobile number (e.g., 09171234567 or +639171234567).',
        );
        return;
      }
    }

    if (!hasChanges) {
      showToast('No changes to save.');
      return;
    }

    setSaving(true);
    try {
      if (typeof updateProfile === 'function') {
        await updateProfile({
          displayName: trimmedName,
          photoURL: photoURL || null,
          phoneNumber: trimmedPhone || null,
        });
      }
      showToast('Your personal information has been updated.');
    } catch (error) {
      console.error('Save profile failed:', error);
      const apiErrors = error?.response?.data?.errors;
      const apiMsg =
        apiErrors?.avatar?.[0] ||
        apiErrors?.phone_number?.[0] ||
        apiErrors?.name?.[0] ||
        getErrorMessage(error, 'Unable to save your information right now. Please try again.');
      showToast(apiMsg);
    } finally {
      setSaving(false);
    }
  };

  const showSkeleton = useScreenSkeleton(false, 'PersonalInformation');

  if (showSkeleton) {
    return (
      <SafeAreaView
        edges={['top']}
        style={[styles.container, { backgroundColor: theme.background }]}
      >
        <SkeletonLoader variant="personalInfo" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.container, { backgroundColor: theme.background }]}
    >
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={theme.background}
      />

      <CustomToast
        visible={toastVisible}
        type="info"
        message={toastMessage}
        duration={2800}
        onHide={() => setToastVisible(false)}
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <SplitScreenHeader
          onBack={() => navigation.goBack()}
          topLabel="Personal"
          bottomLabel="information"
        />

        {/* Open Avatar & Identity Strip */}
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => setShowAvatarPicker(prev => !prev)}
          style={[
            styles.identityRow,
            {
              borderTopColor: theme.border,
              borderBottomColor: theme.border,
            },
          ]}
        >
          <View
            style={[
              styles.avatarWrap,
              { backgroundColor: isDark ? '#1D1D24' : '#F1F2F6' },
            ]}
          >
            <Image
              source={avatarSource}
              onError={() => setPhotoLoadFailed(true)}
              style={styles.avatar}
              resizeMode="cover"
            />
          </View>

          <View style={styles.identityText}>
            <Text style={[styles.identityName, { color: theme.text }]} numberOfLines={1}>
              {fullName || 'Your Name'}
            </Text>
            <Text
              style={[styles.identitySub, { color: theme.textSecondary }]}
              numberOfLines={1}
            >
              {initialEmail || 'No email'} · {accountTypeLabel}
            </Text>
          </View>

          <Text style={[styles.changePhotoText, { color: BRAND }]}>
            {showAvatarPicker ? 'Done' : 'Change avatar'}
          </Text>
        </TouchableOpacity>

        {showAvatarPicker ? (
          <View style={{ marginBottom: 18 }}>
            <CharacterAvatarPicker
              selectedUri={photoURL}
              onSelect={avatarId => setPhotoURL(avatarId)}
              onPickGallery={handlePickPhoto}
              compact
            />
            <Text style={[styles.photoNote, { color: theme.textSecondary }]}>
              Character avatars sync to all your devices. A gallery photo is saved on this phone only.
            </Text>
          </View>
        ) : null}

        {/* Editable Fields */}
        <View style={styles.formSection}>
          <Text style={[styles.fieldLabel, { color: theme.muted }]}>
            FULL NAME
          </Text>
          <View style={[styles.inputRow, { backgroundColor: theme.surface }]}>
            <Icon name="person-outline" size={18} color={theme.textSecondary} />
            <TextInput
              value={fullName}
              onChangeText={setFullName}
              placeholder="Your full name"
              placeholderTextColor={theme.placeholder}
              style={[styles.input, { color: theme.text }]}
              returnKeyType="done"
            />
          </View>

          <Text style={[styles.fieldLabel, { color: theme.muted }]}>
            EMAIL ADDRESS · READ ONLY
          </Text>
          <View
            style={[
              styles.inputRow,
              { backgroundColor: theme.surface, opacity: 0.7 },
            ]}
          >
            <Icon name="mail-outline" size={18} color={theme.textSecondary} />
            <Text
              style={[styles.readOnlyText, { color: theme.text }]}
              numberOfLines={1}
            >
              {initialEmail || 'Not available'}
            </Text>
            <Icon name="lock-outline" size={16} color={theme.muted} />
          </View>

          <Text style={[styles.fieldLabel, { color: theme.muted }]}>
            PHONE NUMBER
          </Text>
          <View style={[styles.inputRow, { backgroundColor: theme.surface }]}>
            <Icon name="phone" size={18} color={theme.textSecondary} />
            <TextInput
              value={phoneNumber}
              onChangeText={setPhoneNumber}
              placeholder="0917 123 4567"
              placeholderTextColor={theme.placeholder}
              keyboardType="phone-pad"
              style={[styles.input, { color: theme.text }]}
              returnKeyType="done"
            />
          </View>
        </View>

        {/* Open Hairline Account Meta */}
        <View
          style={[
            styles.metaStrip,
            {
              borderTopColor: theme.border,
              borderBottomColor: theme.border,
            },
          ]}
        >
          <View style={[styles.metaRow, { borderBottomColor: theme.border }]}>
            <Text style={[styles.metaLabel, { color: theme.textSecondary }]}>
              Plan
            </Text>
            <Text style={[styles.metaValue, { color: theme.text }]}>
              {accountTypeLabel}
            </Text>
          </View>
          <View style={styles.metaRow}>
            <Text style={[styles.metaLabel, { color: theme.textSecondary }]}>
              Member since
            </Text>
            <Text style={[styles.metaValue, { color: theme.text }]}>
              {memberSinceLabel}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          activeOpacity={0.86}
          disabled={saving || !hasChanges}
          onPress={handleSave}
          style={[
            styles.saveBtn,
            {
              backgroundColor: hasChanges ? BRAND : theme.subtleFill,
            },
          ]}
        >
          {saving ? (
            <ActivityIndicator color={STUDIO_INK_DARK} />
          ) : (
            <Text
              style={[
                styles.saveBtnText,
                { color: hasChanges ? STUDIO_INK_DARK : theme.muted },
              ]}
            >
              Save changes
            </Text>
          )}
        </TouchableOpacity>

        {canDeleteAccount && (
          <View style={styles.dangerSection}>
            <Text style={[styles.fieldLabel, { color: theme.muted }]}>
              DATA PRIVACY
            </Text>
            <TouchableOpacity
              activeOpacity={0.76}
              onPress={() => setDeleteModalVisible(true)}
              style={[
                styles.deleteRow,
                {
                  borderTopColor: theme.border,
                  borderBottomColor: theme.border,
                },
              ]}
              testID="personal-info-delete-account-button"
            >
              <View style={styles.deleteTextCol}>
                <Text style={styles.deleteTitle}>Delete account</Text>
                <Text style={[styles.deleteSub, { color: theme.textSecondary }]}>
                  Permanently remove your account, vehicles, and history
                </Text>
              </View>
              <Icon name="chevron-right" size={18} color="#EF4444" />
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      <DeleteAccountModal
        visible={deleteModalVisible}
        onClose={() => setDeleteModalVisible(false)}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 60,
  },
  identityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    marginBottom: 22,
    gap: 13,
  },
  avatarWrap: {
    width: 54,
    height: 54,
    borderRadius: 27,
    overflow: 'hidden',
  },
  avatar: {
    width: '100%',
    height: '100%',
  },
  avatarFallback: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontFamily: 'Inter_24pt-Bold',
    fontSize: 22,
  },
  identityText: {
    flex: 1,
    minWidth: 0,
  },
  identityName: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 16,
  },
  identitySub: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12.5,
    marginTop: 2,
  },
  photoNote: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12,
    marginTop: 8,
  },
  changePhotoText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 13,
  },
  formSection: {
    marginBottom: 24,
  },
  fieldLabel: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 10,
    letterSpacing: 1,
    marginBottom: 8,
    marginTop: 14,
  },
  inputRow: {
    height: 52,
    borderRadius: 16,
    paddingHorizontal: 15,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  input: {
    flex: 1,
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 14.5,
    paddingVertical: 0,
  },
  readOnlyText: {
    flex: 1,
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 14.5,
  },
  metaStrip: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    marginBottom: 26,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'transparent',
  },
  metaLabel: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 14,
  },
  metaValue: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 14,
  },
  saveBtn: {
    height: 54,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 15,
  },
  dangerSection: {
    marginTop: 28,
  },
  deleteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
    paddingVertical: 15,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  deleteTextCol: {
    flex: 1,
    minWidth: 0,
  },
  deleteTitle: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 14,
    color: '#EF4444',
  },
  deleteSub: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12,
    marginTop: 2,
  },
});

export default PersonalInformationScreen;
