import React from 'react';
import {
  KeyboardAvoidingView,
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

const ConfirmActionModal = ({
  visible,
  title,
  message,
  primaryLabel = 'Confirm',
  secondaryLabel = 'Cancel',
  onConfirm,
  onCancel,
  destructive = false,
  badgeLabel,
}) => {
  const { theme } = useTheme();
  const isDark = theme?.name === 'dark';
  const safeBottomPadding = useSafeBottomPadding(16, 12);

  const resolvedEyebrow = badgeLabel || (destructive ? 'WARNING' : 'CONFIRM');
  const accentColor = destructive ? '#EF4444' : BRAND;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      statusBarTranslucent
      onRequestClose={onCancel}
    >
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onCancel} />
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.sheetWrap}
        >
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
              <View style={{ flex: 1 }}>
                <Text style={[styles.eyebrow, { color: accentColor }]}>
                  {resolvedEyebrow}
                </Text>
                {Boolean(title) && (
                  <Text
                    style={[styles.title, { color: theme.text }]}
                    numberOfLines={2}
                  >
                    {title}
                  </Text>
                )}
              </View>

              <Pressable
                onPress={onCancel}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                style={[styles.closeBtn, { backgroundColor: theme.subtleFill }]}
                accessibilityLabel="Close dialog"
              >
                <Icon name="close" size={18} color={theme.textSecondary} />
              </Pressable>
            </View>

            {Boolean(message) && (
              <Text style={[styles.message, { color: theme.textSecondary }]}>
                {message}
              </Text>
            )}

            <View style={styles.actionsRow}>
              <TouchableOpacity
                activeOpacity={0.8}
                style={[
                  styles.actionBtn,
                  { backgroundColor: theme.subtleFill },
                ]}
                onPress={onCancel}
              >
                <Text style={[styles.cancelText, { color: theme.text }]}>
                  {secondaryLabel}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.86}
                style={[styles.actionBtn, { backgroundColor: accentColor }]}
                onPress={onConfirm}
              >
                <Text
                  style={[
                    styles.confirmText,
                    { color: destructive ? '#FFFFFF' : STUDIO_INK_DARK },
                  ]}
                >
                  {primaryLabel}
                </Text>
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
  },
  sheet: {
    width: '100%',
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
    marginBottom: 10,
    gap: 12,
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
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  message: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 14,
    lineHeight: 21,
    marginBottom: 22,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  actionBtn: {
    flex: 1,
    height: 50,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  cancelText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 14,
  },
  confirmText: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 14.5,
  },
});

export default ConfirmActionModal;
