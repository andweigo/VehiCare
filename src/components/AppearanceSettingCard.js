import React, { useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import useSafeBottomPadding from '../hooks/useSafeBottomInset';
import { BRAND, STUDIO_INK_DARK } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';

const THEME_OPTIONS = [
  {
    id: 'dark',
    label: 'Dark mode',
    description: 'Deep studio canvas with high-contrast accents',
    icon: 'dark-mode',
  },
  {
    id: 'light',
    label: 'Light mode',
    description: 'Crisp warm paper canvas for bright daylight',
    icon: 'light-mode',
  },
];

const AppearanceSettingCard = ({
  icon = 'palette',
  title = 'Appearance',
  subtitle = 'Customize the app theme',
}) => {
  const { theme, themeName, setThemeName } = useTheme();
  const isDark = themeName === 'dark';
  const safeBottomPadding = useSafeBottomPadding(16, 12);
  const [visible, setVisible] = useState(false);

  const sheetBg = isDark ? '#141419' : '#FFFFFF';
  const surfaceBg = isDark ? '#1E1E25' : '#F3F4F6';

  const handleSelectTheme = async selectedTheme => {
    if (selectedTheme === themeName) {
      setVisible(false);
      return;
    }

    await setThemeName(selectedTheme);
    setVisible(false);
  };

  return (
    <>
      <TouchableOpacity
        activeOpacity={0.75}
        onPress={() => setVisible(true)}
        style={[styles.settingItem, { borderBottomColor: theme.border }]}
      >
        <View style={[styles.settingIcon, { backgroundColor: surfaceBg }]}>
          <Icon name={icon} size={18} color={BRAND} />
        </View>

        <View style={styles.settingContent}>
          <Text style={[styles.settingTitle, { color: theme.text }]} numberOfLines={1}>
            {title}
          </Text>
          <Text
            style={[styles.settingSubtitle, { color: theme.textSecondary }]}
            numberOfLines={1}
          >
            {subtitle}
          </Text>
        </View>

        <Text style={[styles.valueText, { color: theme.textSecondary }]}>
          {isDark ? 'Dark' : 'Light'}
        </Text>
        <Icon name="chevron-right" size={18} color={theme.muted} />
      </TouchableOpacity>

      {/* DARK MINIMALIST BOTTOM SHEET APPEARANCE MODAL */}
      <Modal
        visible={visible}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setVisible(false)}
      >
        <View
          style={[
            styles.modalOverlay,
            { backgroundColor: theme.modalOverlay || 'rgba(0, 0, 0, 0.72)' },
          ]}
        >
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setVisible(false)} />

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

            <View style={[styles.headerRow, { borderBottomColor: theme.border }]}>
              <View>
                <Text style={[styles.eyebrow, { color: BRAND }]}>APPEARANCE</Text>
                <Text style={[styles.modalTitle, { color: theme.text }]}>
                  Theme preference
                </Text>
              </View>

              <TouchableOpacity
                onPress={() => setVisible(false)}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                activeOpacity={0.75}
                style={[styles.closeCircleBtn, { backgroundColor: surfaceBg }]}
                accessibilityLabel="Close appearance dialog"
              >
                <Icon name="close" size={18} color={theme.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={styles.optionsContainer}>
              {THEME_OPTIONS.map(option => {
                const selected = themeName === option.id;
                return (
                  <TouchableOpacity
                    key={option.id}
                    activeOpacity={0.82}
                    onPress={() => handleSelectTheme(option.id)}
                    style={[
                      styles.themeOption,
                      {
                        backgroundColor: selected
                          ? isDark
                            ? 'rgba(255, 93, 46, 0.14)'
                            : 'rgba(255, 93, 46, 0.10)'
                          : surfaceBg,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.themeOptionIcon,
                        {
                          backgroundColor: selected
                            ? BRAND
                            : isDark
                            ? '#262630'
                            : '#FFFFFF',
                        },
                      ]}
                    >
                      <Icon
                        name={option.icon}
                        size={19}
                        color={selected ? STUDIO_INK_DARK : theme.textSecondary}
                      />
                    </View>

                    <View style={styles.themeOptionText}>
                      <Text style={[styles.themeOptionLabel, { color: theme.text }]}>
                        {option.label}
                      </Text>
                      <Text
                        style={[
                          styles.themeOptionDescription,
                          { color: theme.textSecondary },
                        ]}
                      >
                        {option.description}
                      </Text>
                    </View>

                    {selected ? (
                      <Icon name="check-circle" size={20} color={BRAND} />
                    ) : (
                      <Icon
                        name="radio-button-unchecked"
                        size={20}
                        color={theme.muted}
                      />
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  settingItem: {
    minHeight: 62,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  settingIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingContent: {
    flex: 1,
    minWidth: 0,
  },
  settingTitle: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 14,
  },
  settingSubtitle: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12,
    marginTop: 2,
  },
  valueText: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 12,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    width: '100%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: Platform.OS === 'ios' ? 34 : 22,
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
    marginBottom: 16,
  },
  eyebrow: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 10,
    letterSpacing: 1.5,
    marginBottom: 2,
  },
  modalTitle: {
    fontFamily: 'Inter_24pt-Bold',
    fontSize: 20,
    letterSpacing: -0.3,
  },
  closeCircleBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionsContainer: {
    gap: 10,
  },
  themeOption: {
    width: '100%',
    minHeight: 68,
    borderRadius: 18,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  themeOptionIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  themeOptionText: {
    flex: 1,
    minWidth: 0,
  },
  themeOptionLabel: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 15,
  },
  themeOptionDescription: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12,
    lineHeight: 17,
    marginTop: 2,
  },
});

export default React.memo(AppearanceSettingCard);
