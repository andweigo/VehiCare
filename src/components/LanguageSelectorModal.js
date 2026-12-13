import React from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useLanguage } from '../context/LanguageContext';
import useSafeBottomPadding from '../hooks/useSafeBottomInset';
import { BRAND } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';

const LANGUAGES = [
  {
    code: 'en',
    name: 'English (US)',
    description: 'Revy replies in English',
  },
  {
    code: 'fil',
    name: 'Filipino (Tagalog)',
    description: 'Sasagot si Revy sa Tagalog',
  },
  {
    code: 'taglish',
    name: 'Taglish',
    description: 'Revy replies in a Tagalog-English mix',
  },
];

const LanguageSelectorModal = ({ visible, onClose, onSelectSuccess }) => {
  const { theme } = useTheme();
  const isDark = theme?.name === 'dark';
  const safeBottomPadding = useSafeBottomPadding(18, 12);
  const { language, setLanguage } = useLanguage();

  const handleSelect = async (code) => {
    await setLanguage(code);
    if (onSelectSuccess) onSelectSuccess(code);
    onClose();
  };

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

          <View style={styles.headerRow}>
            <View>
              <Text style={[styles.eyebrow, { color: theme.muted }]}>
                PREFERENCE
              </Text>
              <Text style={[styles.title, { color: theme.text }]}>
                Revy's reply language
              </Text>
              <Text style={[styles.eyebrow, { color: theme.muted, marginTop: 4, fontSize: 12, letterSpacing: 0 }]}>
                Menus and buttons stay in English.
              </Text>
            </View>

            <TouchableOpacity
              onPress={onClose}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              activeOpacity={0.75}
              style={[styles.closeBtn, { backgroundColor: theme.subtleFill }]}
              accessibilityLabel="Close language selector"
            >
              <Icon name="close" size={18} color={theme.textSecondary} />
            </TouchableOpacity>
          </View>

          {LANGUAGES.map((item) => {
            const isSelected = language === item.code;
            return (
              <TouchableOpacity
                key={item.code}
                activeOpacity={0.76}
                onPress={() => handleSelect(item.code)}
                style={[styles.langRow, { borderBottomColor: theme.border }]}
              >
                <View style={styles.langTextCol}>
                  <Text
                    style={[
                      styles.langName,
                      { color: isSelected ? BRAND : theme.text },
                    ]}
                  >
                    {item.name}
                  </Text>
                  <Text
                    style={[styles.langDesc, { color: theme.textSecondary }]}
                  >
                    {item.description}
                  </Text>
                </View>

                {isSelected && <Icon name="check" size={20} color={BRAND} />}
              </TouchableOpacity>
            );
          })}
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
    width: '100%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 22,
    paddingTop: 12,
    paddingBottom: 30,
  },
  dragHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 16,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  eyebrow: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 10,
    letterSpacing: 1.1,
    marginBottom: 2,
  },
  title: {
    fontFamily: 'Inter_24pt-Bold',
    fontSize: 21,
    letterSpacing: -0.4,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  langRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 15,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  langTextCol: {
    flex: 1,
  },
  langName: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 15,
  },
  langDesc: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12.5,
    marginTop: 2,
  },
});

export default LanguageSelectorModal;
