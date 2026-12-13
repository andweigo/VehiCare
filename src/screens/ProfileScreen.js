import React, { useEffect, useRef, useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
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
import ConfirmSignOutModal from '../components/ConfirmSignOutModal';
import CustomModal from '../components/CustomModal';
import CustomToast from '../components/CustomToast';
import LanguageSelectorModal from '../components/LanguageSelectorModal';
import PasswordSecurityCard from '../components/PasswordSecurityCard';
import SkeletonLoader, { useScreenSkeleton } from '../components/SkeletonLoader';
import SplitScreenHeader from '../components/SplitScreenHeader';
import { useAIUsage } from '../context/AIUsageContext';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useSidebar } from '../context/SidebarContext';
import { useVehicle } from '../context/VehicleContext';
import useCustomModal from '../hooks/useCustomModal';
import useSafeBottomPadding from '../hooks/useSafeBottomInset';
import useToast from '../hooks/useToast';
import { BRAND, STUDIO_INK_DARK, STUDIO_LIME, STUDIO_PAPER } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import {
  DEFAULT_CHARACTER_AVATAR,
  getDefaultCharacterSource,
  PROFILE_PHOTO_PICKER_OPTIONS,
  resolveProfileImageSource,
  resolveProfilePhoto,
  toPersistablePhoto,
} from '../utils/profilePhoto';
import { getErrorMessage } from '../utils/networkError';

const ORANGE = BRAND;

const ProfileScreen = ({ navigation }) => {
  const { theme, themeName, setThemeName, toggleTheme } = useTheme();
  const isDark = themeName === 'dark';
  const safeBottomPadding = useSafeBottomPadding(16, 12);
  const { modalState, showModal } = useCustomModal();
  const { toast, showToast, hideToast } = useToast();
  const { openSidebar } = useSidebar();
  const { user, logout, updateProfile, refreshUser } = useAuth();
  const { usage } = useAIUsage();
  const { language } = useLanguage();
  const { vehicles } = useVehicle();

  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editName, setEditName] = useState('');
  const [editPhotoURL, setEditPhotoURL] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [passwordModalVisible, setPasswordModalVisible] = useState(false);
  const [languageModalVisible, setLanguageModalVisible] = useState(false);
  const [appearanceModalVisible, setAppearanceModalVisible] = useState(false);
  const [signOutModalVisible, setSignOutModalVisible] = useState(false);

  const languageLabel =
    language === 'fil'
      ? 'Filipino (Tagalog)'
      : language === 'taglish'
      ? 'Taglish'
      : 'English (US)';

  const refreshUserRef = useRef(refreshUser);
  const userRef = useRef(user);

  useEffect(() => {
    refreshUserRef.current = refreshUser;
    userRef.current = user;
  });

  useEffect(() => {
    const unsubscribe = navigation?.addListener?.('focus', () => {
      if (userRef.current && typeof refreshUserRef.current === 'function') {
        refreshUserRef.current().catch(() => {});
      }
    });
    return unsubscribe;
  }, [navigation]);

  const isGuest = !user;
  const plan = user?.subscription_plan || 'free';
  const isPremium = plan === 'premium';
  const vehicleLimit = user?.vehicle_limit ?? (isPremium ? 5 : 1);

  const nonArchivedVehicles = (vehicles || []).filter(v => !v.isArchived);
  const activeVehicleCount = nonArchivedVehicles.length;

  const profilePhoto = resolveProfilePhoto(user);
  const [photoLoadFailed, setPhotoLoadFailed] = useState(false);

  useEffect(() => {
    setPhotoLoadFailed(false);
  }, [profilePhoto]);

  const profileAvatarSource = photoLoadFailed
    ? getDefaultCharacterSource(user)
    : resolveProfileImageSource(user, { fallbackToCharacter: true });

  const editAvatarPreviewSource = resolveProfileImageSource(
    editPhotoURL || user || DEFAULT_CHARACTER_AVATAR,
    { fallbackToCharacter: true },
  );

  const displayName =
    user?.displayName ||
    user?.name ||
    user?.full_name ||
    'Guest Rider';

  const email =
    user?.email ||
    'Sign in to sync your garage';

  const initial =
    displayName
      ?.trim()
      ?.charAt(0)
      ?.toUpperCase() || 'W';

  const handleEdit = () => {
    setEditName(user?.displayName || user?.name || '');
    setEditPhotoURL(resolveProfilePhoto(user) || '');
    setEditModalVisible(true);
  };

  const handlePickPhoto = async () => {
    try {
      const result = await launchImageLibrary(PROFILE_PHOTO_PICKER_OPTIONS);
      if (result.didCancel) return;
      const photo = toPersistablePhoto(result.assets?.[0]);
      if (photo) {
        setEditPhotoURL(photo);
      } else if (result.assets?.length) {
        showModal({
          title: 'Unable to use photo',
          message: 'Please choose a different image.',
          type: 'warning',
          primaryLabel: 'OK',
        });
      }
    } catch (error) {
      console.error('Image picker error:', error);
      showModal({
        title: 'Unable to select photo',
        message: 'Please try again later.',
        type: 'error',
        primaryLabel: 'OK',
      });
    }
  };

  const handleSaveProfile = async () => {
    if (!user) {
      setEditModalVisible(false);
      return;
    }
    const trimmedName = String(editName || '').trim();
    const selectedPhoto = String(editPhotoURL || '').trim();
    if (!trimmedName) {
      showModal({
        title: 'Name Required',
        message: 'Please enter your display name.',
        type: 'warning',
        primaryLabel: 'OK',
      });
      return;
    }
    const changes = {
      displayName: trimmedName,
      photoURL: selectedPhoto || null,
    };
    try {
      setSavingEdit(true);
      await updateProfile(changes);
      setEditModalVisible(false);
      showToast({
        type: 'success',
        title: 'Profile updated',
        message: 'Your profile changes have been saved.',
      });
    } catch (error) {
      console.error('Failed to update profile:', error);
      showModal({
        title: 'Unable to Save',
        message: getErrorMessage(error, 'Something went wrong while updating your profile.'),
        type: 'error',
        primaryLabel: 'OK',
      });
    } finally {
      setSavingEdit(false);
    }
  };

  const handleManagePlan = () => {
    navigation.navigate('ManagePlan');
  };

  const handleSignOutConfirm = async () => {
    setSignOutModalVisible(false);
    try {
      await logout();
    } catch (error) {
      console.error('Sign out failed:', error);
    }
  };

  const toggleAppearance = () => {
    if (typeof toggleTheme === 'function') {
      toggleTheme();
    } else if (typeof setThemeName === 'function') {
      setThemeName(isDark ? 'light' : 'dark');
    }
  };

  const showSkeleton = useScreenSkeleton(false, 'Profile');

  if (showSkeleton) {
    return (
      <SafeAreaView
        edges={['top']}
        style={[
          styles.container,
          { backgroundColor: isDark ? '#0D0D10' : theme.background },
        ]}
      >
        <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={isDark ? '#0D0D10' : theme.background} />
        <SkeletonLoader variant="profile" />
      </SafeAreaView>
    );
  }

  // Guests have no account to manage: Profile is the place to sign in or sign up.
  if (isGuest) {
    return (
      <SafeAreaView edges={['top']} style={[styles.container, { backgroundColor: theme.background }]}>
        <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={theme.background} />
        <View style={styles.guestWrap}>
          <Icon name="account-circle" size={64} color={theme.muted} />
          <Text style={[styles.guestTitle, { color: theme.text }]}>You're using VehiCare as a guest</Text>
          <Text style={[styles.guestBody, { color: theme.textSecondary }]}>
            Sign in or create a free account to save your vehicle to your account, keep your history, track
            maintenance and get a monthly Revy allowance.
          </Text>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => navigation.navigate('Login')}
            style={[styles.guestPrimary, { backgroundColor: ORANGE }]}
            accessibilityRole="button"
          >
            <Text style={styles.guestPrimaryText}>Sign in</Text>
          </TouchableOpacity>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => navigation.navigate('Register')}
            style={[styles.guestSecondary, { borderColor: theme.border }]}
            accessibilityRole="button"
          >
            <Text style={[styles.guestSecondaryText, { color: theme.text }]}>Create free account</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      edges={['top']}
      style={[
        styles.container,
        { backgroundColor: theme.background },
      ]}
    >
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={theme.background} />

      {/* EDIT MODAL — Studio Bottom Sheet */}
      <Modal
        transparent
        animationType="slide"
        statusBarTranslucent
        visible={editModalVisible}
        onRequestClose={() => setEditModalVisible(false)}
      >
        <View style={styles.sheetOverlay}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => setEditModalVisible(false)}
          />
          <KeyboardAvoidingView
            behavior="padding"
            style={styles.sheetKeyboardWrap}
          >
            <View
              style={[
                styles.sheetContainer,
                {
                  backgroundColor: isDark ? '#141419' : '#FFFFFF',
                  paddingBottom: safeBottomPadding,
                },
              ]}
            >
              <View
                style={[
                  styles.sheetGrabber,
                  { backgroundColor: isDark ? 'rgba(255,255,255,0.16)' : 'rgba(16,16,20,0.14)' },
                ]}
              />

              <View style={styles.modalHeaderRow}>
                <Text style={[styles.sheetEyebrow, { color: ORANGE }]}>
                  EDIT PROFILE
                </Text>

                <TouchableOpacity
                  onPress={() => setEditModalVisible(false)}
                  hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                  activeOpacity={0.7}
                  style={[
                    styles.closeCircleBtn,
                    { backgroundColor: isDark ? '#222228' : '#F1F5F9' },
                  ]}
                >
                  <Icon name="close" size={16} color={theme.textSecondary} />
                </TouchableOpacity>
              </View>

              <Text style={[styles.modalTitle, { color: theme.text }]}>Edit Profile</Text>
              <Text style={[styles.modalSubtitle, { color: theme.textSecondary }]}>
                Update your name or pick a VehiCare character avatar.
              </Text>

              <ScrollView
                showsVerticalScrollIndicator={false}
                style={{ maxHeight: 420 }}
                keyboardShouldPersistTaps="handled"
              >
                <View style={styles.editPreviewRow}>
                  <Image
                    source={editAvatarPreviewSource}
                    style={styles.editAvatarPreview}
                    resizeMode="cover"
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.modalLabel, { color: theme.textSecondary }]}>Display Name</Text>
                    <TextInput
                      value={editName}
                      onChangeText={setEditName}
                      placeholder="Your display name"
                      placeholderTextColor={theme.muted}
                      style={[
                        styles.modalInput,
                        {
                          backgroundColor: isDark ? '#1E1E24' : '#F3F4F6',
                          color: theme.text,
                        },
                      ]}
                    />
                  </View>
                </View>

                <View style={styles.modalField}>
                  <Text style={[styles.modalLabel, { color: theme.textSecondary }]}>
                    Choose Your Character
                  </Text>
                  <CharacterAvatarPicker
                    selectedUri={editPhotoURL}
                    onSelect={avatarId => setEditPhotoURL(avatarId)}
                    onPickGallery={handlePickPhoto}
                    compact
                  />
                </View>
              </ScrollView>

              <View style={styles.modalActions}>
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => setEditModalVisible(false)}
                  style={[
                    styles.modalCancelBtn,
                    { backgroundColor: isDark ? '#1E1E24' : '#F3F4F6' },
                  ]}
                >
                  <Text style={[styles.modalCancelBtnText, { color: theme.textSecondary }]}>
                    Cancel
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={handleSaveProfile}
                  style={[styles.modalSaveBtn, { backgroundColor: ORANGE }]}
                  disabled={savingEdit}
                >
                  <Text style={styles.modalSaveBtnText}>{savingEdit ? 'Saving...' : 'Save Changes'}</Text>
                </TouchableOpacity>
              </View>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>

      <PasswordSecurityCard
        visible={passwordModalVisible}
        onClose={() => setPasswordModalVisible(false)}
        navigation={navigation}
      />

      {/* Language Preference Modal */}
      <LanguageSelectorModal
        visible={languageModalVisible}
        onClose={() => setLanguageModalVisible(false)}
      />

      {/* Appearance Theme Selector Modal — Studio Bottom Sheet */}
      <Modal
        visible={appearanceModalVisible}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setAppearanceModalVisible(false)}
      >
        <View style={styles.sheetOverlay}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => setAppearanceModalVisible(false)}
          />
          <View
            style={[
              styles.sheetContainer,
              {
                backgroundColor: isDark ? '#141419' : '#FFFFFF',
                paddingBottom: safeBottomPadding,
              },
            ]}
          >
            <View
              style={[
                styles.sheetGrabber,
                { backgroundColor: isDark ? 'rgba(255,255,255,0.16)' : 'rgba(16,16,20,0.14)' },
              ]}
            />

            <View style={styles.modalHeaderRow}>
              <Text style={[styles.sheetEyebrow, { color: ORANGE }]}>
                APPEARANCE
              </Text>

              <TouchableOpacity
                onPress={() => setAppearanceModalVisible(false)}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                activeOpacity={0.7}
                style={[
                  styles.closeCircleBtn,
                  { backgroundColor: isDark ? '#222228' : '#F1F5F9' },
                ]}
              >
                <Icon name="close" size={16} color={theme.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={[styles.modalTitle, { color: theme.text }]}>
              Theme Preference
            </Text>
            <Text style={[styles.modalSubtitle, { color: theme.textSecondary }]}>
              Choose how VehiCare should look on your device.
            </Text>

            <View style={styles.themeOptionsContainer}>
              {[
                {
                  id: 'dark',
                  label: 'Dark mode',
                  desc: 'High contrast studio dark appearance',
                  icon: 'dark-mode',
                },
                {
                  id: 'light',
                  label: 'Light mode',
                  desc: 'Crisp high-legibility light canvas',
                  icon: 'light-mode',
                },
              ].map(opt => {
                const isSelected = themeName === opt.id;
                return (
                  <TouchableOpacity
                    key={opt.id}
                    activeOpacity={0.8}
                    onPress={async () => {
                      await setThemeName(opt.id);
                      setAppearanceModalVisible(false);
                    }}
                    style={[
                      styles.themeOptionRow,
                      {
                        backgroundColor: isSelected
                          ? 'rgba(255, 93, 46, 0.12)'
                          : (isDark ? '#1E1E24' : '#F3F4F6'),
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.themeOptionIconBox,
                        {
                          backgroundColor: isSelected ? ORANGE : (isDark ? '#282830' : '#E5E7EB'),
                        },
                      ]}
                    >
                      <Icon
                        name={opt.icon}
                        size={18}
                        color={isSelected ? '#FFFFFF' : theme.textSecondary}
                      />
                    </View>

                    <View style={styles.themeOptionTextCol}>
                      <Text
                        style={[
                          styles.themeOptionLabel,
                          {
                            color: theme.text,
                            fontFamily: isSelected ? 'Inter_18pt-Bold' : 'Inter_18pt-SemiBold',
                          },
                        ]}
                      >
                        {opt.label}
                      </Text>
                      <Text
                        style={[
                          styles.themeOptionDesc,
                          { color: theme.textSecondary },
                        ]}
                      >
                        {opt.desc}
                      </Text>
                    </View>

                    <Icon
                      name={isSelected ? 'check-circle' : 'radio-button-unchecked'}
                      size={20}
                      color={isSelected ? ORANGE : theme.muted}
                    />
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </View>
      </Modal>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.studioScrollContent}
      >
        <SplitScreenHeader
          onBack={() => navigation.goBack()}
          onMenu={openSidebar}
          topLabel="Account"
          bottomLabel="profile"
        />

        {/* Open User Identity Row (No Enclosing Card Box) */}
        <View style={styles.studioIdentityRow}>
          <TouchableOpacity
            activeOpacity={0.82}
            onPress={handleEdit}
            style={styles.studioIdentityLeft}
          >
            <View
              style={[
                styles.studioAvatarWrap,
                { backgroundColor: isDark ? '#1D1D24' : '#F1F2F6' },
              ]}
            >
              <Image
                source={profileAvatarSource}
                style={styles.studioAvatarImg}
                resizeMode="cover"
                onError={() => setPhotoLoadFailed(true)}
              />
            </View>

            <View style={styles.studioIdentityText}>
              <Text style={[styles.studioDisplayName, { color: theme.text }]} numberOfLines={1}>
                {displayName}
              </Text>
              <Text style={[styles.studioEmail, { color: theme.textSecondary }]} numberOfLines={1}>
                {email}
              </Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.78}
            onPress={handleEdit}
            style={[styles.studioEditPill, { backgroundColor: theme.subtleFill }]}
          >
            <Text style={[styles.studioEditText, { color: theme.text }]}>Edit</Text>
          </TouchableOpacity>
        </View>

        {/* Flat Borderless Subscription Block */}
        <View style={[styles.studioPlanBlock, { backgroundColor: theme.surface }]}>
          <View style={{ flex: 1, paddingRight: 10 }}>
            <Text style={[styles.studioPlanEyebrow, { color: theme.textSecondary }]}>
              Subscription
            </Text>
            <Text style={[styles.studioPlanName, { color: theme.text }]}>
              {!user ? 'Guest Mode' : isPremium ? 'Premium Plan' : 'Free Plan'}
            </Text>
            <Text
              style={[
                styles.studioPlanQuota,
                { color: isDark ? STUDIO_LIME : '#16A34A' },
              ]}
            >
              {typeof usage?.remaining === 'number' && typeof usage?.limit === 'number'
                ? `${usage.remaining} / ${usage.limit} consultations left`
                : `${activeVehicleCount} of ${vehicleLimit} vehicles`}
            </Text>
          </View>

          <TouchableOpacity
            activeOpacity={0.82}
            onPress={handleManagePlan}
            style={[
              styles.studioManageBtn,
              { backgroundColor: isDark ? STUDIO_PAPER : ORANGE },
            ]}
          >
            <Text
              style={[
                styles.studioManageBtnText,
                { color: isDark ? STUDIO_INK_DARK : '#FFFFFF' },
              ]}
            >
              Manage
            </Text>
          </TouchableOpacity>
        </View>

        {/* Open Hairline Account Menu List */}
        <View
          style={[
            styles.studioMenuList,
            { borderTopColor: theme.border, borderBottomColor: theme.border },
          ]}
        >
          {[
            {
              label: 'Personal information',
              val: displayName,
              onPress: () => navigation.navigate('PersonalInformation'),
            },
            {
              label: 'Password & security',
              val: 'Protected',
              onPress: () => setPasswordModalVisible(true),
            },
            {
              label: 'Appearance',
              val: isDark ? 'Dark' : 'Light',
              onPress: () => setAppearanceModalVisible(true),
            },
            {
              label: 'Revy language',
              val: languageLabel,
              onPress: () => setLanguageModalVisible(true),
            },
            {
              label: 'Notifications',
              val: 'Preferences',
              onPress: () => navigation.navigate('NotificationPreferences'),
            },
            {
              label: 'App settings',
              val: 'Preferences & legal',
              onPress: () => navigation.navigate('Settings'),
            },
            {
              label: 'Help & support',
              val: 'FAQs',
              onPress: () => navigation.navigate('HelpSupport'),
            },
          ].map((row, idx, arr) => (
            <TouchableOpacity
              key={row.label}
              activeOpacity={0.74}
              onPress={row.onPress}
              style={[
                styles.studioMenuRow,
                idx < arr.length - 1 && {
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: theme.border,
                },
              ]}
            >
              <Text style={[styles.studioMenuLabel, { color: theme.text }]}>
                {row.label}
              </Text>
              <View style={styles.studioMenuRight}>
                <Text
                  style={[styles.studioMenuValue, { color: theme.textSecondary }]}
                  numberOfLines={1}
                >
                  {row.val}
                </Text>
                <Icon name="chevron-right" size={18} color={theme.muted} />
              </View>
            </TouchableOpacity>
          ))}
        </View>

        {/* Clean Open Sign Out Action */}
        {!isGuest ? (
          <TouchableOpacity
            activeOpacity={0.76}
            onPress={() => setSignOutModalVisible(true)}
            style={styles.studioSignOutLink}
          >
            <Text style={[styles.studioSignOutText, { color: ORANGE }]}>
              Sign out of VehiCare
            </Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            activeOpacity={0.76}
            onPress={() => navigation.navigate('Login')}
            style={styles.studioSignOutLink}
          >
            <Text style={[styles.studioSignOutText, { color: ORANGE }]}>
              Sign in to sync your garage
            </Text>
          </TouchableOpacity>
        )}

        <ConfirmSignOutModal
          visible={signOutModalVisible}
          onConfirm={handleSignOutConfirm}
          onCancel={() => setSignOutModalVisible(false)}
        />
      </ScrollView>
      <CustomModal {...modalState} />
      <CustomToast
        visible={toast.visible}
        type={toast.type}
        title={toast.title}
        message={toast.message}
        onHide={hideToast}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  guestWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  guestTitle: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 20,
    textAlign: 'center',
    marginTop: 14,
  },
  guestBody: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
    marginTop: 10,
    marginBottom: 28,
  },
  guestPrimary: {
    alignSelf: 'stretch',
    minHeight: 50,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  guestPrimaryText: {
    color: '#FFFFFF',
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 16,
  },
  guestSecondary: {
    alignSelf: 'stretch',
    minHeight: 50,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
  },
  guestSecondaryText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 16,
  },
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 110,
  },

  /* HEADER */
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 12,
    paddingBottom: 20,
  },
  headerLeftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  backButton: {
    width: 42,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  menuButton: {
    width: 42,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: {
    flex: 1,
  },
  eyebrow: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 10,
    letterSpacing: 1.5,
    color: '#8E8E93',
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  headerTitle: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 26,
    letterSpacing: -0.3,
  },

  /* USER HERO CARD */
  userHeroCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 18,
    marginBottom: 14,
  },
  userTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarWrap: {
    width: 50,
    height: 50,
    borderRadius: 25,
    overflow: 'hidden',
    marginRight: 14,
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  avatarPlaceholderBox: {
    width: '100%',
    height: '100%',
    backgroundColor: 'rgba(255, 93, 46, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitialText: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 22,
    color: ORANGE,
  },
  userInfoCol: {
    flex: 1,
    minWidth: 0,
  },
  userNameText: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 17,
  },
  userEmailText: {
    fontFamily: 'Inter-Regular',
    fontSize: 13,
    marginTop: 2,
  },
  editPencilBtn: {
    padding: 4,
  },
  userDivider: {
    height: 1,
    marginVertical: 16,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
  },
  statCol: {
    alignItems: 'center',
    flex: 1,
  },
  statValueText: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 18,
  },
  statLabelText: {
    fontFamily: 'Inter-Regular',
    fontSize: 11,
    marginTop: 3,
  },

  /* PLAN CARD */
  planCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    marginBottom: 20,
  },
  planTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  planTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  planTitleText: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 16,
  },
  activePill: {
    backgroundColor: ORANGE,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  activePillText: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 11,
    color: '#FFFFFF',
  },
  planBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  planVehicleCountText: {
    fontFamily: 'Inter-Regular',
    fontSize: 13,
  },
  managePlanLink: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 13,
    color: ORANGE,
  },

  /* SECTION WRAPS & CARDS */
  sectionWrap: {
    marginBottom: 20,
  },
  sectionHeading: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 11,
    letterSpacing: 1.2,
    color: '#8E8E93',
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  cardGroup: {
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  settingIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  settingTextCol: {
    flex: 1,
    minWidth: 0,
  },
  settingTitle: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 15,
  },
  settingSubtitle: {
    fontFamily: 'Inter-Regular',
    fontSize: 12,
    marginTop: 2,
  },
  rightValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  appearanceValueText: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 13,
    color: ORANGE,
  },
  cardDivider: {
    height: 1,
    marginLeft: 70,
  },

  /* SIGN OUT */
  signOutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(239, 68, 68, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.20)',
    borderRadius: 14,
    paddingVertical: 14,
    gap: 8,
    marginTop: 6,
    marginBottom: 20,
  },
  signOutText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 14,
    color: '#EF4444',
  },

  /* STUDIO BOTTOM SHEET MODALS */
  sheetOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.62)',
    justifyContent: 'flex-end',
  },
  sheetKeyboardWrap: {
    width: '100%',
  },
  sheetContainer: {
    width: '100%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 22,
    paddingTop: 12,
    paddingBottom: Platform.OS === 'ios' ? 36 : 26,
  },
  sheetGrabber: {
    width: 38,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 14,
  },
  sheetEyebrow: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 10.5,
    letterSpacing: 1.4,
  },
  modalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  closeCircleBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: {
    fontFamily: 'Inter_24pt-Bold',
    fontSize: 21,
    letterSpacing: -0.4,
    marginBottom: 4,
  },
  modalSubtitle: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 18,
  },
  modalField: {
    marginBottom: 14,
  },
  editPreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 16,
  },
  editAvatarPreview: {
    width: 60,
    height: 60,
    borderRadius: 30,
  },
  modalLabel: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 12,
    marginBottom: 6,
  },
  modalInput: {
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 14,
  },
  photoPicker: {
    height: 112,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  photoPreview: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  photoPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  photoPlaceholderText: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12.5,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  modalCancelBtn: {
    flex: 1,
    borderRadius: 999,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelBtnText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 13.5,
  },
  modalSaveBtn: {
    flex: 1,
    borderRadius: 999,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSaveBtnText: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 13.5,
    color: '#FFFFFF',
  },

  /* THEME MODAL OPTIONS */
  themeOptionsContainer: {
    gap: 10,
  },
  themeOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 18,
    padding: 15,
  },
  themeOptionIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 13,
  },
  themeOptionTextCol: {
    flex: 1,
  },
  themeOptionLabel: {
    fontSize: 14.5,
    marginBottom: 2,
  },
  themeOptionDesc: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12,
  },
  // ── Dark Minimalist Studio Styles ──
  studioScrollContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 112,
  },
  studioIdentityRow: {
    marginTop: 6,
    marginBottom: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  studioIdentityLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    flex: 1,
    minWidth: 0,
  },
  studioAvatarWrap: {
    width: 52,
    height: 52,
    borderRadius: 26,
    overflow: 'hidden',
    flexShrink: 0,
  },
  studioAvatarImg: {
    width: '100%',
    height: '100%',
  },
  studioAvatarFallback: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  studioAvatarInitial: {
    fontFamily: 'Inter_24pt-Bold',
    fontSize: 19,
  },
  studioIdentityText: {
    flex: 1,
    minWidth: 0,
  },
  studioDisplayName: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 16.5,
    letterSpacing: -0.2,
  },
  studioEmail: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12,
    marginTop: 2,
  },
  studioEditPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    flexShrink: 0,
  },
  studioEditText: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 12,
  },
  studioPlanBlock: {
    borderRadius: 22,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  studioPlanEyebrow: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 11.5,
  },
  studioPlanName: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 16.5,
    marginTop: 2,
  },
  studioPlanQuota: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 11.5,
    marginTop: 4,
    fontVariant: ['tabular-nums'],
  },
  studioManageBtn: {
    paddingHorizontal: 15,
    paddingVertical: 9,
    borderRadius: 999,
    flexShrink: 0,
  },
  studioManageBtnText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 12,
  },
  studioMenuList: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    marginBottom: 20,
  },
  studioMenuRow: {
    paddingVertical: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  studioMenuLabel: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 14,
  },
  studioMenuRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: '50%',
  },
  studioMenuValue: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12.5,
    flexShrink: 1,
  },
  studioSignOutLink: {
    paddingVertical: 10,
  },
  studioSignOutText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 13.5,
  },
});

export default ProfileScreen;
