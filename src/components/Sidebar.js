import React, { useEffect, useState } from 'react';
import {
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useAuth } from '../context/AuthContext';
import { useVehicle } from '../context/VehicleContext';
import useConfirmSignOutModal from '../hooks/useConfirmSignOutModal';
import useNeedHelpSignInModal from '../hooks/useNeedHelpSignInModal';
import { BRAND } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import {
  getDefaultCharacterSource,
  resolveProfileImageSource,
  resolveProfilePhoto,
} from '../utils/profilePhoto';
import { getDisplayValue } from '../utils/vehicleDisplay';
import ConfirmSignOutModal from './ConfirmSignOutModal';
import NeedHelpSignInModal from './NeedHelpSignInModal';
import { version as appVersion } from '../../package.json';

const VEHICARE_LOGO = require('../assets/logo.png');

const NavigationItem = ({
  icon,
  label,
  screen,
  activeScreen,
  navigation,
  onClose,
  theme,
}) => {
  const active =
    activeScreen === screen ||
    (screen === 'Vehicles' && activeScreen === 'MyVehicles') ||
    (screen === 'Diagnostics' && activeScreen === 'AskVehiCare');
  const isDark = theme?.name === 'dark';

  return (
    <TouchableOpacity
      activeOpacity={0.76}
      style={[
        styles.navItem,
        active && {
          backgroundColor: isDark
            ? 'rgba(255, 255, 255, 0.06)'
            : 'rgba(16, 16, 20, 0.06)',
        },
      ]}
      onPress={() => {
        onClose?.();

        if (navigation) {
          let root = navigation;
          while (
            root &&
            root.getParent &&
            root.getParent() &&
            root.getParent() !== root
          ) {
            const p = root.getParent();
            if (!p) break;
            root = p;
          }

          if (root && root.navigate) {
            root.navigate(screen);
          } else {
            navigation.navigate(screen);
          }
        }
      }}
    >
      <View style={styles.navLeft}>
        <Icon
          name={icon}
          size={18}
          color={active ? theme.accent || BRAND : theme.textSecondary}
        />
        <Text
          style={[
            styles.navLabel,
            active && styles.navLabelActive,
            { color: active ? theme.text : theme.textSecondary },
          ]}
          numberOfLines={1}
        >
          {label}
        </Text>
      </View>

      {active ? (
        <View style={[styles.activeBar, { backgroundColor: theme.accent || BRAND }]} />
      ) : null}
    </TouchableOpacity>
  );
};

const Sidebar = ({
  navigation,
  activeScreen = 'Dashboard',
  onClose,
  topInset = 0,
}) => {
  const { user, logout, loginGoogle } = useAuth();
  const { theme } = useTheme();
  const isDark = theme?.name === 'dark';

  const signOutModal = useConfirmSignOutModal();
  const authPrompt = useNeedHelpSignInModal();
  const { activeVehicle, pendingVehicle } = useVehicle();

  const profileName =
    user?.displayName ||
    user?.name ||
    user?.full_name ||
    user?.email?.split('@')[0] ||
    'Guest Rider';
  const isPremium = (user?.subscription_plan || user?.plan) === 'premium';
  const vehicleLimit = user?.vehicle_limit ?? (isPremium ? 5 : 1);
  const planSummary = user
    ? `${isPremium ? 'Premium' : 'Free'} · ${vehicleLimit} ${
        vehicleLimit === 1 ? 'vehicle' : 'vehicles'
      }`
    : 'Sign in to sync garage';
  const profilePhoto = resolveProfilePhoto(user);
  const [avatarLoadFailed, setAvatarLoadFailed] = useState(false);

  useEffect(() => {
    setAvatarLoadFailed(false);
  }, [profilePhoto]);

  const avatarSource = avatarLoadFailed
    ? getDefaultCharacterSource(user)
    : resolveProfileImageSource(user, { fallbackToCharacter: true });

  const handleConfirmSignOut = async () => {
    signOutModal.closeConfirmSignOutModal();
    onClose?.();

    try {
      await logout();
    } catch (error) {
      console.error('Logout failed:', error);
    }
  };

  const handleUserRowPress = () => {
    if (!user) {
      authPrompt.openNeedHelpSignInModal();
      return;
    }
    onClose?.();
    if (navigation?.isReady?.()) {
      navigation.navigate('Profile');
    } else if (typeof navigation?.navigate === 'function') {
      navigation.navigate('Profile');
    }
  };

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor:
            theme.drawerBackground || (isDark ? '#101014' : '#FFFFFF'),
        },
      ]}
    >
      {/* Brand Header with Official VehiCare Logo */}
      <View
        style={[
          styles.header,
          { borderBottomColor: theme.border },
          topInset > 0 && { paddingTop: topInset + 14 },
        ]}
      >
        <View style={styles.brandRow}>
          <View style={styles.brandLogoWrap}>
            <Image
              source={VEHICARE_LOGO}
              style={styles.brandLogoImg}
              resizeMode="contain"
              accessibilityLabel="VehiCare logo"
            />
          </View>
          <View style={styles.brandTextCol}>
            <Text style={[styles.brandName, { color: theme.text }]} numberOfLines={1}>
              VehiCare
            </Text>
            <Text style={[styles.brandSub, { color: theme.muted }]} numberOfLines={1}>
              Smart Vehicle Care
            </Text>
          </View>
        </View>

        {onClose ? (
          <TouchableOpacity
            style={styles.closeBtn}
            activeOpacity={0.72}
            onPress={onClose}
            accessibilityLabel="Close menu"
          >
            <Icon name="close" size={19} color={theme.textSecondary} />
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Open Borderless User Profile Summary Row */}
      <TouchableOpacity
        activeOpacity={0.76}
        onPress={handleUserRowPress}
        style={[styles.userRow, { borderBottomColor: theme.border }]}
        accessibilityRole="button"
        accessibilityLabel={`Open profile for ${profileName}`}
      >
        <View style={styles.userLeft}>
          <View
            style={[
              styles.avatarFrame,
              { backgroundColor: isDark ? '#1D1D24' : '#F1F2F6' },
            ]}
          >
            <Image
              source={avatarSource}
              style={styles.avatarImg}
              resizeMode="cover"
              onError={() => setAvatarLoadFailed(true)}
            />
          </View>
          <View style={styles.userTextWrap}>
            <Text style={[styles.userName, { color: theme.text }]} numberOfLines={1}>
              {profileName}
            </Text>
            <Text
              style={[styles.userMeta, { color: theme.textSecondary }]}
              numberOfLines={1}
            >
              {user?.email ? `${user.email}` : planSummary}
            </Text>
            {user ? (
              <Text
                style={[styles.userPlanMeta, { color: theme.accent || BRAND }]}
                numberOfLines={1}
              >
                {planSummary}
              </Text>
            ) : null}
          </View>
        </View>
        <Icon name="chevron-right" size={18} color={theme.muted} />
      </TouchableOpacity>

      {/* Grouped Navigation (Alerts kept solely in bottom dock to eliminate duplicates) */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.sectionLabel, { color: theme.muted }]}>MAIN</Text>
        <NavigationItem
          icon="home"
          label="Home"
          screen="Dashboard"
          activeScreen={activeScreen}
          navigation={navigation}
          onClose={onClose}
          theme={theme}
        />
        <NavigationItem
          icon="directions-car"
          label="My Garage"
          screen="Vehicles"
          activeScreen={activeScreen}
          navigation={navigation}
          onClose={onClose}
          theme={theme}
        />

        <Text style={[styles.sectionLabel, { color: theme.muted }]}>ASSISTANCE</Text>
        <NavigationItem
          icon="auto-awesome"
          label="Ask Revy"
          screen="AskVehiCare"
          activeScreen={activeScreen}
          navigation={navigation}
          onClose={onClose}
          theme={theme}
        />
        <NavigationItem
          icon="build"
          label="Maintenance"
          screen="Maintenance"
          activeScreen={activeScreen}
          navigation={navigation}
          onClose={onClose}
          theme={theme}
        />
        <NavigationItem
          icon="tips-and-updates"
          label="Smart Tips"
          screen="SmartRecommendations"
          activeScreen={activeScreen}
          navigation={navigation}
          onClose={onClose}
          theme={theme}
        />
        <NavigationItem
          icon="place"
          label="Repair Shops"
          screen="RepairShops"
          activeScreen={activeScreen}
          navigation={navigation}
          onClose={onClose}
          theme={theme}
        />
        <NavigationItem
          icon="history"
          label="History"
          screen="History"
          activeScreen={activeScreen}
          navigation={navigation}
          onClose={onClose}
          theme={theme}
        />

        <Text style={[styles.sectionLabel, { color: theme.muted }]}>ACCOUNT</Text>
        <NavigationItem
          icon="person-outline"
          label="Profile"
          screen="Profile"
          activeScreen={activeScreen}
          navigation={navigation}
          onClose={onClose}
          theme={theme}
        />
        <NavigationItem
          icon="settings"
          label="Settings"
          screen="Settings"
          activeScreen={activeScreen}
          navigation={navigation}
          onClose={onClose}
          theme={theme}
        />
        <NavigationItem
          icon="help-outline"
          label="Help & Support"
          screen="HelpSupport"
          activeScreen={activeScreen}
          navigation={navigation}
          onClose={onClose}
          theme={theme}
        />
      </ScrollView>

      {/* Open Footer Action */}
      <View style={[styles.footer, { borderTopColor: theme.border }]}>
        <TouchableOpacity
          style={styles.signOutBtn}
          activeOpacity={0.74}
          onPress={() => {
            if (!user) {
              onClose?.();
              navigation?.navigate?.('Login');
              return;
            }
            signOutModal.openConfirmSignOutModal();
          }}
        >
          <View style={styles.signOutLeft}>
            <Icon
              name={user ? 'logout' : 'login'}
              size={17}
              color={theme.textSecondary}
            />
            <Text style={[styles.signOutText, { color: theme.textSecondary }]}>
              {user ? 'Sign Out' : 'Sign In'}
            </Text>
          </View>
          <Text style={[styles.versionText, { color: theme.muted }]}>v{appVersion}</Text>
        </TouchableOpacity>
      </View>

      <NeedHelpSignInModal
        visible={authPrompt.visible}
        onClose={authPrompt.closeNeedHelpSignInModal}
        onGoogleSignIn={async () => {
          authPrompt.closeNeedHelpSignInModal();
          onClose?.();
          if (typeof loginGoogle === 'function') {
            try {
              const res = await loginGoogle();
              if (res?.requiresOtp) {
                navigation?.navigate?.('OtpVerification', {
                  email: res.email,
                  purpose: 'registration',
                });
              }
              return;
            } catch (_) {
              // Fall back to Login screen if Google Sign-In fails/cancels
            }
          }
          navigation?.navigate?.('Login');
        }}
        onSignInPress={() => {
          authPrompt.closeNeedHelpSignInModal();
          onClose?.();
          navigation?.navigate?.('Login');
        }}
        onSignUpPress={() => {
          authPrompt.closeNeedHelpSignInModal();
          onClose?.();
          navigation?.navigate?.('Register');
        }}
        vehicleName={profileName}
        vehicleMeta={planSummary}
        vehicleType={getDisplayValue(
          activeVehicle?.vehicle_type || pendingVehicle?.vehicle_type,
          '',
        )}
      />

      <ConfirmSignOutModal
        visible={signOutModal.visible}
        onCancel={signOutModal.closeConfirmSignOutModal}
        onConfirm={handleConfirmSignOut}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: 296,
  },
  header: {
    paddingHorizontal: 18,
    paddingTop: 20,
    paddingBottom: 15,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    minWidth: 0,
    gap: 10,
    paddingRight: 8,
  },
  brandLogoWrap: {
    width: 40,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  brandLogoImg: {
    width: 40,
    height: 36,
  },
  brandTextCol: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
  },
  brandName: {
    fontFamily: 'Inter_24pt-Bold',
    fontSize: 16.5,
    lineHeight: 20,
    letterSpacing: -0.35,
  },
  brandSub: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 10.5,
    lineHeight: 14,
    marginTop: 1,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userRow: {
    marginHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  userLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    flex: 1,
    minWidth: 0,
  },
  avatarFrame: {
    width: 42,
    height: 42,
    borderRadius: 21,
    overflow: 'hidden',
    flexShrink: 0,
  },
  avatarImg: {
    width: 42,
    height: 42,
    borderRadius: 21,
  },
  userTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  userName: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 14,
  },
  userMeta: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 11,
    marginTop: 1,
  },
  userPlanMeta: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 10.5,
    marginTop: 2,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 10,
    paddingBottom: 20,
  },
  sectionLabel: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 10,
    letterSpacing: 1.1,
    marginTop: 20,
    marginBottom: 6,
    paddingHorizontal: 12,
  },
  navItem: {
    height: 44,
    borderRadius: 16,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  navLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  navLabel: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 13.5,
  },
  navLabelActive: {
    fontFamily: 'Inter_18pt-SemiBold',
  },
  activeBar: {
    width: 3.5,
    height: 16,
    borderRadius: 2,
  },
  footer: {
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  signOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  signOutLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  signOutText: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 13,
  },
  versionText: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 11,
  },
});

export default React.memo(Sidebar);
