import { useContext, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { BRAND, STUDIO_INK_DARK } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';

const DEFAULT_INSETS = { top: 0, right: 0, bottom: 0, left: 0 };

export const CANCEL_REASON_MIN = 5;
export const CANCEL_REASON_MAX = 500;

/**
 * Collects the reason a user wants to cancel a payment / subscription.
 * The request is sent to an admin who decides whether to refund.
 */
const CancelRequestModal = ({
  visible,
  kind = 'payment', // 'payment' | 'subscription'
  referenceNumber = '',
  submitting = false,
  errorMessage = '',
  onSubmit,
  onClose,
}) => {
  const { theme } = useTheme();
  const isDark = theme?.name === 'dark';
  const insets = useContext(SafeAreaInsetsContext) || DEFAULT_INSETS;
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (visible) setReason('');
  }, [visible]);

  const trimmed = reason.trim();
  const canSubmit = trimmed.length >= CANCEL_REASON_MIN && !submitting;
  const isSubscription = kind === 'subscription';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={() => !submitting && onClose?.()}
    >
      <View style={styles.overlay}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={() => !submitting && onClose?.()}
        />
        <KeyboardAvoidingView
          style={styles.sheetWrap}
          behavior="position"
          contentContainerStyle={styles.sheetPositionContent}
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
                <Text style={styles.eyebrow}>
                  {isSubscription ? 'CANCEL SUBSCRIPTION' : 'CANCEL PAYMENT'}
                </Text>
                <Text style={[styles.title, { color: theme.text }]}>
                  Tell us why you are cancelling
                </Text>
              </View>
              <Pressable
                onPress={() => !submitting && onClose?.()}
                disabled={submitting}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                style={[styles.closeBtn, { backgroundColor: theme.subtleFill }]}
                accessibilityLabel="Close dialog"
              >
                <Icon name="close" size={18} color={theme.textSecondary} />
              </Pressable>
            </View>

            <ScrollView
              style={styles.bodyScroll}
              contentContainerStyle={styles.bodyScrollContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
            >
              <Text style={[styles.body, { color: theme.textSecondary }]}>
                {isSubscription
                  ? 'An admin will review your reason and decide whether to approve a refund. Your Premium plan stays active until the request is approved.'
                  : 'An admin will review your reason and decide whether to approve a refund for this payment.'}
                {referenceNumber ? `\nRef ${referenceNumber}` : ''}
              </Text>

              <TextInput
                value={reason}
                onChangeText={setReason}
                editable={!submitting}
                multiline
                maxLength={CANCEL_REASON_MAX}
                placeholder="Reason for cancellation"
                placeholderTextColor={theme.placeholder}
                accessibilityLabel="Reason for cancellation"
                style={[
                  styles.input,
                  {
                    backgroundColor: isDark ? '#1E1E25' : '#F3F4F6',
                    color: theme.text,
                  },
                ]}
                textAlignVertical="top"
              />

              {errorMessage ? <Text style={styles.error}>{errorMessage}</Text> : null}
            </ScrollView>

            <View style={styles.actionsRow}>
              <TouchableOpacity
                style={[
                  styles.actionBtn,
                  {
                    backgroundColor: theme.subtleFill,
                    opacity: submitting ? 0.5 : 1,
                  },
                ]}
                activeOpacity={0.8}
                disabled={submitting}
                onPress={onClose}
              >
                <Text style={[styles.secondaryBtnText, { color: theme.text }]}>
                  {isSubscription ? 'Keep plan' : 'Keep payment'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.actionBtn,
                  {
                    backgroundColor: BRAND,
                    opacity: canSubmit ? 1 : 0.48,
                  },
                ]}
                activeOpacity={0.86}
                disabled={!canSubmit}
                onPress={() => onSubmit?.(trimmed)}
              >
                {submitting ? (
                  <ActivityIndicator size="small" color={STUDIO_INK_DARK} />
                ) : (
                  <Text style={styles.primaryBtnText}>Send request</Text>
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
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'flex-end',
  },
  sheetWrap: {
    flex: 1,
    width: '100%',
    justifyContent: 'flex-end',
  },
  sheetPositionContent: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    width: '100%',
    maxHeight: '85%',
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
  },
  headerTextCol: {
    flex: 1,
  },
  eyebrow: {
    color: '#EF4444',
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
  body: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 14,
    lineHeight: 21,
    marginBottom: 14,
  },
  bodyScroll: {
    flexShrink: 1,
    maxHeight: 320,
  },
  bodyScrollContent: {
    paddingBottom: 8,
  },
  input: {
    minHeight: 100,
    maxHeight: 140,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingTop: 12,
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 14,
  },
  error: {
    color: '#EF4444',
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 12.5,
    marginTop: 10,
  },
  actionsRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 22,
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

export default CancelRequestModal;
