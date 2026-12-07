import React, { useContext } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { BRAND, STUDIO_INK_DARK, STUDIO_LIME } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';

const DEFAULT_INSETS = { top: 0, right: 0, bottom: 0, left: 0 };

const getTypeMeta = (type, customColor, isDark) => {
  switch (type) {
    case 'success':
      return { label: 'DONE', color: isDark ? STUDIO_LIME : '#16A34A' };
    case 'error':
      return { label: 'ERROR', color: '#EF4444' };
    case 'warning':
      return { label: 'WARNING', color: '#F5B942' };
    case 'premium':
      return { label: 'PREMIUM', color: BRAND };
    case 'info':
    default:
      return { label: 'NOTICE', color: customColor || BRAND };
  }
};

const CustomModal = ({
  visible = false,
  title = '',
  message = '',
  type = 'info',
  badgeLabel,
  iconColor,
  date,
  primaryLabel = 'OK',
  secondaryLabel = null,
  onConfirm,
  onCancel,
  destructive = false,
  primaryDisabled = false,
  loading = false,
  children,
}) => {
  const { theme } = useTheme();
  const isDark = theme?.name === 'dark';
  const insets = useContext(SafeAreaInsetsContext) || DEFAULT_INSETS;
  const typeMeta = getTypeMeta(type, iconColor, isDark);

  const handleConfirm = () => {
    if (loading || primaryDisabled) return;
    if (typeof onConfirm === 'function') {
      onConfirm();
    } else if (typeof onCancel === 'function') {
      onCancel();
    }
  };

  const handleCancel = () => {
    if (loading) return;
    if (typeof onCancel === 'function') {
      onCancel();
    }
  };

  const resolvedTitle = title || 'Notice';
  const resolvedEyebrow = badgeLabel || typeMeta.label;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      statusBarTranslucent
      onRequestClose={handleCancel}
    >
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={handleCancel} />
        <KeyboardAvoidingView
          behavior="padding"
          style={styles.sheetWrap}
        >
          <View
            style={[
              styles.sheet,
              {
                backgroundColor: isDark ? '#141419' : '#FFFFFF',
                borderTopColor: theme.border,
                paddingBottom: Math.max(insets?.bottom || 0, 16) + 12,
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
              <View style={styles.headerTextCol}>
                <Text style={[styles.eyebrow, { color: typeMeta.color }]}>
                  {resolvedEyebrow}
                </Text>
                <Text
                  style={[styles.title, { color: theme.text }]}
                  numberOfLines={2}
                >
                  {resolvedTitle}
                </Text>
                {date ? (
                  <Text style={[styles.dateText, { color: theme.muted }]}>
                    {date}
                  </Text>
                ) : null}
              </View>

              <Pressable
                onPress={handleCancel}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                style={[styles.closeBtn, { backgroundColor: theme.subtleFill }]}
                accessibilityLabel="Close dialog"
              >
                <Icon name="close" size={18} color={theme.textSecondary} />
              </Pressable>
            </View>

            {children ? (
              <View style={styles.childrenWrap}>{children}</View>
            ) : Boolean(message) ? (
              <ScrollView
                style={styles.bodyScroll}
                contentContainerStyle={styles.bodyScrollContent}
                showsVerticalScrollIndicator={false}
              >
                <Text style={[styles.bodyText, { color: theme.textSecondary }]}>
                  {message}
                </Text>
              </ScrollView>
            ) : null}

            <View style={styles.actionsRow}>
              {Boolean(secondaryLabel) && (
                <TouchableOpacity
                  activeOpacity={0.8}
                  disabled={loading}
                  style={[
                    styles.actionBtn,
                    {
                      backgroundColor: theme.subtleFill,
                      opacity: loading ? 0.5 : 1,
                    },
                  ]}
                  onPress={handleCancel}
                >
                  <Text
                    style={[styles.secondaryBtnText, { color: theme.text }]}
                  >
                    {secondaryLabel}
                  </Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                activeOpacity={0.86}
                disabled={loading || primaryDisabled}
                style={[
                  styles.actionBtn,
                  {
                    backgroundColor: destructive ? '#EF4444' : BRAND,
                    opacity: loading || primaryDisabled ? 0.48 : 1,
                  },
                ]}
                onPress={handleConfirm}
              >
                {loading ? (
                  <ActivityIndicator
                    size="small"
                    color={destructive ? '#FFFFFF' : STUDIO_INK_DARK}
                  />
                ) : (
                  <Text
                    style={[
                      styles.primaryBtnText,
                      { color: destructive ? '#FFFFFF' : STUDIO_INK_DARK },
                    ]}
                  >
                    {primaryLabel}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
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
  sheetWrap: {
    width: '100%',
    maxHeight: '88%',
  },
  sheet: {
    width: '100%',
    maxHeight: '100%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 22,
    paddingTop: 12,
    paddingBottom: 28,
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
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 12,
    gap: 12,
    flexShrink: 0,
  },
  headerTextCol: {
    flex: 1,
  },
  eyebrow: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 10,
    letterSpacing: 1.1,
    marginBottom: 4,
  },
  title: {
    fontFamily: 'Inter_24pt-Bold',
    fontSize: 21,
    lineHeight: 26,
    letterSpacing: -0.4,
  },
  dateText: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 12,
    marginTop: 4,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  childrenWrap: {
    width: '100%',
    marginTop: 4,
    flexShrink: 1,
  },
  bodyScroll: {
    flexShrink: 1,
    maxHeight: 280,
  },
  bodyScrollContent: {
    paddingBottom: 8,
  },
  bodyText: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 14,
    lineHeight: 21,
  },
  actionsRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 18,
    flexShrink: 0,
  },
  actionBtn: {
    flex: 1,
    height: 50,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  secondaryBtnText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 14,
  },
  primaryBtnText: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 14.5,
  },
});

export default CustomModal;
