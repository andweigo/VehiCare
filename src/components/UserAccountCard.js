import { useNavigation } from '@react-navigation/native';
import { useEffect, useState } from 'react';
import {
    Image,
    Modal,
    Pressable,
    StyleSheet,
    Switch,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useTheme } from '../theme/ThemeContext';
import { useSidebar } from '../context/SidebarContext';
import {
  getDefaultCharacterSource,
  resolveProfileImageSource,
} from '../utils/profilePhoto';

const UserAccountCard = ({
  username = 'VehiCare User',
  email = '',
  handle = '@vehicare',
  plan = 'FREE',
  avatar,
  verified = true,
  darkMode = true,
  navigation: navigationProp,
  onToggleDarkMode,
  onAddAccount,
  onLogout,
}) => {
  let hookNavigation = null;
  try {
    hookNavigation = useNavigation();
  } catch (e) {
    // Graceful fallback if rendered outside NavigationContext
  }
  const navigation = navigationProp || hookNavigation;
  const { theme, themeName } = useTheme();

  let sidebarContext = null;
  try {
    sidebarContext = useSidebar();
  } catch (e) {
    // Graceful fallback if rendered outside SidebarProvider
  }
  const closeSidebar = sidebarContext?.closeSidebar;

  const [visible, setVisible] = useState(false);
  const [avatarLoadFailed, setAvatarLoadFailed] = useState(false);
  const isDark = themeName === 'dark';

  useEffect(() => {
    setAvatarLoadFailed(false);
  }, [avatar]);

  const closeModal = () => {
    setVisible(false);
  };

  const navigateTo = (screenName, params) => {
    closeModal();
    closeSidebar?.();

    const nav = navigationProp || navigation;
    if (!nav) {
      console.warn(`[UserAccountCard] Cannot navigate to ${screenName}: navigation is unavailable`);
      return;
    }

    // Traverse to root navigator if available so top-level stack routes can always be reached
    let root = nav;
    while (root && typeof root.getParent === 'function' && root.getParent() && root.getParent() !== root) {
      const p = root.getParent();
      if (!p) break;
      root = p;
    }

    try {
      if (root && typeof root.navigate === 'function') {
        root.navigate(screenName, params);
      } else if (typeof nav.navigate === 'function') {
        nav.navigate(screenName, params);
      }
    } catch (err) {
      console.warn(`[UserAccountCard] Navigation to ${screenName} failed:`, err);
    }
  };

  const openProfile = () => {
    navigateTo('Profile');
  };

  const openSettings = () => {
    navigateTo('Settings');
  };

  const openPremium = () => {
    navigateTo('ManagePlan');
  };

  const openVehicles = () => {
    navigateTo('Vehicles');
  };

  const openHelp = () => {
    navigateTo('HelpSupport');
  };

  const openAddAccount = () => {
    closeModal();
    closeSidebar?.();

    if (onAddAccount) {
      onAddAccount();
    } else {
      navigateTo('Register');
    }
  };

  const handleLogout = () => {
    closeModal();

    if (onLogout) {
      onLogout();
    }
  };

  const handleToggleDarkMode = value => {
    if (onToggleDarkMode) {
      onToggleDarkMode(value);
    }
  };

  const renderAvatar = (uri, name, size, textSize) => {
    const resolvedSrc = avatarLoadFailed
      ? getDefaultCharacterSource({ name, email })
      : resolveProfileImageSource(uri || { name, email }, { fallbackToCharacter: true });

    return (
      <View
        style={[
          styles.avatarBase,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: theme.accentSoft,
          },
        ]}
      >
        <Image
          source={resolvedSrc}
          onError={() => setAvatarLoadFailed(true)}
          style={{
            width: size,
            height: size,
            borderRadius: size / 2,
          }}
          resizeMode="cover"
        />
      </View>
    );
  };

  return (
    <>
      {/* =========================================================
          CLOSED USER ACCOUNT CARD
          ========================================================= */}
      <TouchableOpacity
        activeOpacity={0.75}
        style={[styles.card, { backgroundColor: theme.surfaceAlt }]}
        onPress={() => setVisible(true)}
      >
        {renderAvatar(avatar, username, 40, 16)}

        <View style={styles.userInfo}>
          <Text
            style={[styles.username, { color: theme.text }]}
            numberOfLines={1}
          >
            {username}
          </Text>

          <Text
            style={[styles.email, { color: theme.textSecondary }]}
            numberOfLines={1}
          >
            {email}
          </Text>
        </View>

<View style={[styles.planBadge, { backgroundColor: theme.accentSoft, borderColor: theme.accentSoft }]}> 
          <Text style={[styles.planText, { color: theme.accent }]}>
            {plan}
          </Text>
        </View>

        <Ionicons
          name="chevron-forward"
          size={18}
          color={theme.textSecondary}
        />
      </TouchableOpacity>

      {/* =========================================================
          ACCOUNT MENU MODAL
          ========================================================= */}
      <Modal
        visible={visible}
        transparent
        animationType="fade"
        onRequestClose={closeModal}
      >
        <Pressable
          style={[styles.overlay, { backgroundColor: theme.overlay }]}
          onPress={closeModal}
        >
          <Pressable
            style={[styles.panel, { backgroundColor: isDark ? '#141419' : '#FFFFFF' }]}
            onPress={e => e.stopPropagation()}
          >
            <View
              style={[
                styles.grabber,
                { backgroundColor: isDark ? 'rgba(255,255,255,0.16)' : 'rgba(16,16,20,0.14)' },
              ]}
            />
            {/* =====================================================
                HEADER
                ===================================================== */}
            <View style={styles.headerRow}>
              {renderAvatar(avatar, username, 40, 16)}

              <View style={styles.headerInfo}>
                <View style={styles.headerNameRow}>
                  <Text
                    style={[styles.headerUsername, { color: theme.text }]}
                    numberOfLines={1}
                  >
                    {username}
                  </Text>

                  {verified && (
                    <View style={styles.verifiedBadge}>
                      <Ionicons
                        name="checkmark"
                        size={11}
                        color={theme.surface}
                      />
                    </View>
                  )}
                </View>

                <Text
                  style={[styles.headerHandle, { color: theme.textSecondary }]}
                  numberOfLines={1}
                >
                  {email}
                </Text>
              </View>

              {/* LOGOUT */}
              <TouchableOpacity
                style={[styles.iconButton, { backgroundColor: theme.accentSoft }]}
                onPress={handleLogout}
                activeOpacity={0.7}
              >
                <Ionicons
                  name="log-out-outline"
                  size={18}
                  color={theme.accent}
                />
              </TouchableOpacity>
            </View>

            {/* =====================================================
                PROFILE
                ===================================================== */}
            <TouchableOpacity
              style={styles.sectionHeader}
              onPress={openProfile}
              activeOpacity={0.7}
            >
              <View style={styles.sectionLeft}>
                <View style={[styles.iconContainer, { backgroundColor: theme.accentSoft }]}> 
                  <Ionicons
                    name="person-outline"
                    size={18}
                    color={theme.accent}
                  />
                </View>

                <View>
                  <Text style={[styles.sectionTitle, { color: theme.text }]}>
                    Profile
                  </Text>

                  <Text style={[styles.sectionSubtitle, { color: theme.textSecondary }]}>
                    View and edit your profile
                  </Text>
                </View>
              </View>

              <Ionicons
                name="chevron-forward"
                size={18}
                color="#FF5D2E"
              />
            </TouchableOpacity>

            {/* =====================================================
                SETTINGS
                ===================================================== */}
            <TouchableOpacity
              style={styles.sectionHeader}
              onPress={openSettings}
              activeOpacity={0.7}
            >
              <View style={styles.sectionLeft}>
                <View style={[styles.iconContainer, { backgroundColor: theme.accentSoft }]}> 
                  <Ionicons
                    name="settings-outline"
                    size={18}
                    color={theme.accent}
                  />
                </View>

                <View>
                  <Text style={[styles.sectionTitle, { color: theme.text }]}>
                    Settings
                  </Text>

                  <Text style={[styles.sectionSubtitle, { color: theme.textSecondary }]}>
                    Manage your VehiCare preferences
                  </Text>
                </View>
              </View>

              <Ionicons
                name="chevron-forward"
                size={18}
                color="#FF5D2E"
              />
            </TouchableOpacity>

            {/* =====================================================
                PREMIUM
                ===================================================== */}
            <TouchableOpacity
              style={styles.sectionHeader}
              onPress={openPremium}
              activeOpacity={0.7}
            >
              <View style={styles.sectionLeft}>
                <View style={[styles.iconContainer, { backgroundColor: theme.accentSoft }]}> 
                  <Ionicons
                    name={plan.toUpperCase() === 'PREMIUM' ? 'star' : 'star-outline'}
                    size={18}
                    color={theme.accent}
                  />
                </View>

                <View>
                  <Text style={[styles.sectionTitle, { color: theme.text }]}>
                    {plan.toUpperCase() === 'PREMIUM' ? 'Manage Subscription' : 'VehiCare Premium'}
                  </Text>

                  <Text style={[styles.sectionSubtitle, { color: theme.textSecondary }]}>
                    {plan.toUpperCase() === 'PREMIUM' ? 'View your Premium plan details' : 'Unlock more vehicle care features'}
                  </Text>
                </View>
              </View>

              <Ionicons
                name="chevron-forward"
                size={18}
                color="#FF5D2E"
              />
            </TouchableOpacity>

            <View style={[styles.divider, { backgroundColor: theme.border }]} />

            {/* =====================================================
                DARK MODE
                ===================================================== */}
            <View style={styles.utilityRow}>
              <View style={[styles.iconContainer, { backgroundColor: theme.accentSoft }]}> 
                <Ionicons
                  name="contrast-outline"
                  size={18}
                  color={theme.accent}
                />
              </View>

              <View style={styles.utilityTextContainer}>
                <Text style={[styles.utilityLabel, { color: theme.text }]}> 
                  Dark Mode
                </Text>

                <Text style={[styles.utilitySubtitle, { color: theme.textSecondary }]}> 
                  Use the dark VehiCare appearance
                </Text>
              </View>

              <Switch
                value={isDark}
                onValueChange={handleToggleDarkMode}
                trackColor={{
                  false: isDark ? '#3A3A44' : '#D1D5DB',
                  true: '#FF5D2E',
                }}
                thumbColor="#FFFFFF"
                ios_backgroundColor={isDark ? '#3A3A44' : '#D1D5DB'}
              />
            </View>

            {/* =====================================================
                MY VEHICLES
                ===================================================== */}
            <TouchableOpacity
              style={styles.utilityRow}
              onPress={openVehicles}
              activeOpacity={0.7}
            >
              <View style={[styles.iconContainer, { backgroundColor: theme.accentSoft }]}> 
                <Ionicons
                  name="car-outline"
                  size={18}
                  color={theme.accent}
                />
              </View>

              <View style={styles.utilityTextContainer}>
                <Text style={[styles.utilityLabel, { color: theme.text }]}>
                  My Vehicles
                </Text>

                <Text style={[styles.utilitySubtitle, { color: theme.textSecondary }]}>
                  Manage your vehicle profiles
                </Text>
              </View>

              <Ionicons
                name="chevron-forward"
                size={18}
                color="#666"
              />
            </TouchableOpacity>

            {/* =====================================================
                HELP & SUPPORT
                ===================================================== */}
            <TouchableOpacity
              style={styles.utilityRow}
              onPress={openHelp}
              activeOpacity={0.7}
            >
              <View style={[styles.iconContainer, { backgroundColor: theme.accentSoft }]}> 
                <Ionicons
                  name="help-circle-outline"
                  size={18}
                  color={theme.accent}
                />
              </View>

              <View style={styles.utilityTextContainer}>
                <Text style={[styles.utilityLabel, { color: theme.text }]}>
                  Help & Support
                </Text>

                <Text style={[styles.utilitySubtitle, { color: theme.textSecondary }]}>
                  Get help with VehiCare
                </Text>
              </View>

              <Ionicons
                name="chevron-forward"
                size={18}
                color="#666"
              />
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  /* =============================================================
     CLOSED USER CARD
     ============================================================= */

  card: {
    width: '100%',
    height: 64,
    marginTop: 18,
    marginBottom: 8,
    paddingHorizontal: 23,
    flexDirection: 'row',
    alignItems: 'center',
  },

  avatarBase: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },

  avatarText: {
    fontFamily: 'Inter_18pt-SemiBold',
  },

  userInfo: {
    flex: 1,

    marginLeft: 10,
    marginRight: 8,
  },

  username: {
    flexShrink: 1,

    fontSize: 12,
    fontFamily: 'Inter_18pt-SemiBold',
  },

  email: {
    marginTop: 3,

    fontSize: 9,
    fontFamily: 'Inter_18pt-Regular',
  },

  planBadge: {
    marginRight: 8,

    paddingHorizontal: 7,
    paddingVertical: 3,

    borderRadius: 999,
  },

  planText: {
    color: '#FF5D2E',

    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 7.5,

    letterSpacing: 0.5,
  },

  /* =============================================================
     MODAL
     ============================================================= */

  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
  },

  grabber: {
    width: 38,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 14,
  },

  panel: {
    width: '100%',

    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 34,

    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
  },

  /* =============================================================
     MODAL HEADER
     ============================================================= */

  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',

    marginBottom: 18,
  },

  headerInfo: {
    flex: 1,

    marginLeft: 14,
    marginRight: 8,
  },

  headerNameRow: {
    flexDirection: 'row',
    alignItems: 'center',

    gap: 6,
  },

  headerUsername: {
    flexShrink: 1,

    fontSize: 18,
    fontWeight: '700',
  },

  verifiedBadge: {
    width: 16,
    height: 16,

    borderRadius: 8,

    alignItems: 'center',
    justifyContent: 'center',

    backgroundColor: '#FF5D2E',
  },

  headerHandle: {
    marginTop: 4,

    fontSize: 13,
  },

  iconButton: {
    width: 40,
    height: 40,

    borderRadius: 12,

    marginLeft: 8,

    alignItems: 'center',
    justifyContent: 'center',

    backgroundColor: 'rgba(255, 93, 46, 0.08)',
  },

  /* =============================================================
     MODAL SECTIONS
     ============================================================= */

  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',

    paddingVertical: 10,
  },

  sectionLeft: {
    flexDirection: 'row',
    alignItems: 'center',

    flex: 1,
  },

  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
  },

  sectionSubtitle: {
    marginTop: 2,

    fontSize: 11,
  },

  divider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 14,
  },

  /* =============================================================
     UTILITY ROWS
     ============================================================= */

  utilityRow: {
    minHeight: 52,

    flexDirection: 'row',
    alignItems: 'center',

    paddingVertical: 6,
  },

  iconContainer: {
    width: 36,
    height: 36,

    borderRadius: 10,

    marginRight: 12,

    alignItems: 'center',
    justifyContent: 'center',

    backgroundColor: 'rgba(255, 93, 46, 0.08)',
  },

  utilityTextContainer: {
    flex: 1,
  },

  utilityLabel: {
    fontSize: 15,
    fontWeight: '500',
  },

  utilitySubtitle: {
    marginTop: 2,

    fontSize: 11,
  },
});

export default UserAccountCard;