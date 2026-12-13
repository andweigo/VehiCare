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
import { useLanguage } from '../context/LanguageContext';
import useSafeBottomPadding from '../hooks/useSafeBottomInset';
import { BRAND, STUDIO_INK_DARK, STUDIO_LIME } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import RevMascot from './RevMascot';
import { planLimit } from '../context/AIUsageContext';

const formatResetDate = (isoString) => {
  if (!isoString) return null;
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return null;
    return d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch (_) {
    return null;
  }
};

const AIUsageDetailsModal = ({
  visible,
  onClose,
  usage = {},
  onUpgrade,
  onCreateAccount,
  onSignIn,
}) => {
  const { theme, themeName } = useTheme();
  const isDark = themeName === 'dark';
  const safeBottomPadding = useSafeBottomPadding(16, 12);
  const { t } = useLanguage();

  const plan = usage?.plan || 'free';
  const isGuest = plan === 'guest';
  const isFree = plan === 'free';
  const isPremium = plan === 'premium';

  const limit =
    typeof usage?.limit === 'number'
      ? usage.limit
      : isPremium
      ? 100
      : isGuest
      ? 5
      : 20;
  const used = typeof usage?.used === 'number' ? usage.used : 0;
  const remaining =
    typeof usage?.remaining === 'number'
      ? usage.remaining
      : Math.max(0, limit - used);
  const exhausted = Boolean(usage?.exhausted || remaining <= 0 || used >= limit);
  const percentage =
    limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;

  const formattedDate = formatResetDate(usage?.reset_at);
  const planLabel = isPremium ? 'PREMIUM' : isGuest ? 'GUEST' : 'FREE PLAN';
  const resetText = isGuest
    ? 'One-time guest allowance'
    : formattedDate
    ? `Resets ${formattedDate}`
    : 'Resets on the 1st of next month';

  const statusNote = (() => {
    if (exhausted) {
      if (isGuest) {
        return `Create a free account to unlock ${planLimit(usage, 'free')} monthly Revy consultations.`;
      }
      if (isPremium) {
        return `Monthly allowance reached. Resets ${formattedDate || 'on the 1st of next month'}.`;
      }
      return `Monthly allowance reached. Upgrade for 100/mo or wait until ${formattedDate || 'next month'}.`;
    }
    if (percentage >= 80) {
      return isPremium
        ? 'Approaching your monthly Premium allowance.'
        : `Running low — upgrade to Premium for ${planLimit(usage, 'premium')} monthly consultations.`;
    }
    return resetText;
  })();

  const accent = theme.accent || BRAND;
  const barColor = exhausted
    ? '#EF4444'
    : percentage >= 80
    ? accent
    : isDark
    ? STUDIO_LIME
    : '#16A34A';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
      testID="ai-usage-details-modal"
    >
      <View style={styles.overlay}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          testID="modal-backdrop-touchable"
        />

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
                { backgroundColor: isDark ? 'rgba(255,255,255,0.16)' : 'rgba(16,16,20,0.14)' },
              ]}
            />

            {/* Header — single eyebrow + title, no badge clutter */}
            <View style={styles.headerRow}>
              <View style={styles.headerLeft}>
                <RevMascot pose={exhausted ? 'alert' : 'clear'} size={42} animated={false} />
                <View style={styles.headerTextCol}>
                  <Text style={[styles.eyebrow, { color: theme.muted }]}>
                    REVY · {planLabel}
                  </Text>
                  <Text style={[styles.title, { color: theme.text }]}>
                    Consultations
                  </Text>
                </View>
              </View>

              <Pressable
                onPress={onClose}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                style={[styles.closeBtn, { backgroundColor: theme.subtleFill }]}
                testID="modal-close-button"
                accessibilityLabel="Close dialog"
              >
                <Icon name="close" size={18} color={theme.textSecondary} />
              </Pressable>
            </View>

            {/* Hero remaining figure */}
            <View style={styles.heroRow}>
              <View style={styles.heroValueWrap}>
                <Text
                  style={[
                    styles.heroNumber,
                    { color: exhausted ? '#EF4444' : theme.text },
                  ]}
                >
                  {remaining}
                </Text>
                <Text style={[styles.heroSuffix, { color: theme.textSecondary }]}>
                  left of {limit}
                </Text>
              </View>
              <Text style={[styles.heroPercent, { color: theme.muted }]}>
                {percentage}% used
              </Text>
            </View>

            {/* Slim studio progress bar */}
            <View
              style={[styles.progressTrack, { backgroundColor: theme.subtleFill }]}
              testID="modal-progress-bar-container"
            >
              <View
                testID="modal-progress-fill"
                style={[
                  styles.progressFill,
                  {
                    width: `${Math.min(100, Math.max(used > 0 ? 4 : 0, percentage))}%`,
                    backgroundColor: barColor,
                  },
                ]}
              />
            </View>

            {/* Open hairline 3-column metrics strip (no boxed cards) */}
            <View
              style={[
                styles.statsStrip,
                {
                  borderTopColor: theme.border,
                  borderBottomColor: theme.border,
                },
              ]}
            >
              <View style={styles.statCell}>
                <Text style={[styles.statLabel, { color: theme.muted }]}>USED</Text>
                <Text style={[styles.statValue, { color: theme.text }]}>{used}</Text>
              </View>
              <View style={[styles.statDivider, { backgroundColor: theme.border }]} />
              <View style={styles.statCell}>
                <Text style={[styles.statLabel, { color: theme.muted }]}>REMAINING</Text>
                <Text
                  style={[
                    styles.statValue,
                    { color: exhausted ? '#EF4444' : isDark ? STUDIO_LIME : '#16A34A' },
                  ]}
                >
                  {remaining}
                </Text>
              </View>
              <View style={[styles.statDivider, { backgroundColor: theme.border }]} />
              <View style={styles.statCell}>
                <Text style={[styles.statLabel, { color: theme.muted }]}>LIMIT</Text>
                <Text style={[styles.statValue, { color: theme.text }]}>{limit}</Text>
              </View>
            </View>

            {/* Single quiet status / reset line */}
            <Text style={[styles.statusNote, { color: theme.textSecondary }]}>
              {statusNote}
            </Text>

            {/* Actions */}
            <View style={styles.actionsWrap}>
              {isGuest ? (
                <>
                  <TouchableOpacity
                    style={[styles.primaryBtn, { backgroundColor: accent }]}
                    activeOpacity={0.86}
                    onPress={() => {
                      onClose?.();
                      onCreateAccount?.();
                    }}
                    testID="create-account-button"
                  >
                    <Text style={styles.primaryBtnText}>
                      {t('createFreeAccount', 'Create Free Account (20/mo)')}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.ghostBtn, { backgroundColor: theme.subtleFill }]}
                    activeOpacity={0.82}
                    onPress={() => {
                      onClose?.();
                      onSignIn?.();
                    }}
                  >
                    <Text style={[styles.ghostBtnText, { color: theme.text }]}>
                      {t('signIn', 'Sign In')}
                    </Text>
                  </TouchableOpacity>
                </>
              ) : isFree ? (
                <>
                  <TouchableOpacity
                    style={[styles.primaryBtn, { backgroundColor: accent }]}
                    activeOpacity={0.86}
                    onPress={() => {
                      onClose?.();
                      onUpgrade?.();
                    }}
                    testID="upgrade-premium-button"
                  >
                    <Text style={styles.primaryBtnText}>
                      {t('upgradeToPremium', 'Upgrade to Premium · 100/mo')}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.textDismissBtn}
                    activeOpacity={0.75}
                    onPress={onClose}
                  >
                    <Text style={[styles.textDismissLabel, { color: theme.textSecondary }]}>
                      {t('close', 'Done')}
                    </Text>
                  </TouchableOpacity>
                </>
              ) : (
                <TouchableOpacity
                  style={[styles.primaryBtn, { backgroundColor: accent }]}
                  activeOpacity={0.86}
                  onPress={onClose}
                >
                  <Text style={styles.primaryBtnText}>{t('close', 'Done')}</Text>
                </TouchableOpacity>
              )}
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
    paddingBottom: 30,
  },
  dragHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 18,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 22,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  headerTextCol: {
    flex: 1,
  },
  eyebrow: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 10,
    letterSpacing: 1.1,
    marginBottom: 2,
  },
  title: {
    fontFamily: 'Inter_24pt-Bold',
    fontSize: 22,
    letterSpacing: -0.5,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  heroValueWrap: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
  },
  heroNumber: {
    fontFamily: 'Inter_24pt-Bold',
    fontSize: 42,
    letterSpacing: -1.6,
    lineHeight: 46,
  },
  heroSuffix: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 15,
  },
  heroPercent: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 12.5,
  },
  progressTrack: {
    height: 6,
    borderRadius: 999,
    overflow: 'hidden',
    width: '100%',
    marginBottom: 22,
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
  },
  statsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: 14,
    marginBottom: 16,
  },
  statCell: {
    flex: 1,
    alignItems: 'center',
  },
  statDivider: {
    width: StyleSheet.hairlineWidth,
    height: 28,
  },
  statLabel: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 10,
    letterSpacing: 0.9,
    marginBottom: 4,
  },
  statValue: {
    fontFamily: 'Inter_24pt-SemiBold',
    fontSize: 18,
    letterSpacing: -0.3,
  },
  statusNote: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 22,
  },
  actionsWrap: {
    gap: 10,
  },
  primaryBtn: {
    height: 52,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  primaryBtnText: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 14.5,
    color: STUDIO_INK_DARK,
    letterSpacing: -0.2,
  },
  ghostBtn: {
    height: 48,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  ghostBtnText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 14,
  },
  textDismissBtn: {
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textDismissLabel: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 13.5,
  },
});

export default AIUsageDetailsModal;
