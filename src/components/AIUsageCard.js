import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Feather from 'react-native-vector-icons/Feather';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { useAIUsage } from '../context/AIUsageContext';
import { BRAND, STUDIO_LIME } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import AIUsageDonut from './AIUsageDonut';

const formatShortDate = (isoString) => {
  if (!isoString) return null;
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return null;
    return d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    });
  } catch (_) {
    return null;
  }
};

const AIUsageCard = React.memo(({
  onPress,
  onViewDetails,
  style,
  testID = 'ai-usage-card',
}) => {
  const { theme } = useTheme();
  const isDark = theme?.name === 'dark';
  const { usage, loading, error, refreshUsage, openDetailsModal } = useAIUsage();

  const handlePress = () => {
    if (onPress) {
      onPress();
    } else if (onViewDetails) {
      onViewDetails();
    } else {
      openDetailsModal();
    }
  };

  const plan = usage?.plan || 'free';
  const isGuest = plan === 'guest';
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

  const planLabel = isPremium ? 'PREMIUM' : isGuest ? 'GUEST' : 'FREE';
  const resetShortDate = formatShortDate(usage?.reset_at);
  const summaryText = exhausted
    ? isGuest
      ? '0 left · guest limit reached'
      : `0 left · resets ${resetShortDate || 'next month'}`
    : `${remaining} consultation${remaining === 1 ? '' : 's'} left`;

  const sublineText = isGuest
    ? `${limit} guest consultations total`
    : resetShortDate
    ? `Resets ${resetShortDate}`
    : 'Resets on the 1st of next month';

  const accent = theme?.accent || BRAND;
  const surfaceBg = theme?.surface || '#16161B';

  if (loading && !usage?.limit) {
    return (
      <View
        testID="ai-usage-card-loading"
        style={[styles.card, { backgroundColor: surfaceBg }, style]}
      >
        <View style={styles.loadingRow}>
          <ActivityIndicator size="small" color={accent} />
          <Text style={[styles.loadingText, { color: theme.textSecondary }]}>
            Syncing Revy quota...
          </Text>
        </View>
      </View>
    );
  }

  if (error && !usage?.limit) {
    return (
      <View
        testID="ai-usage-card-error"
        style={[styles.card, { backgroundColor: surfaceBg }, style]}
      >
        <View style={styles.errorRow}>
          <Feather name="alert-circle" size={18} color={accent} />
          <Text style={[styles.errorText, { color: theme.textSecondary }]}>
            Unable to sync quota
          </Text>
          <TouchableOpacity
            style={[styles.retryButton, { backgroundColor: theme.subtleFill }]}
            onPress={() => refreshUsage()}
          >
            <Text style={[styles.retryText, { color: theme.text }]}>Retry</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <TouchableOpacity
      testID={testID}
      style={[styles.card, { backgroundColor: surfaceBg }, style]}
      activeOpacity={0.86}
      onPress={handlePress}
    >
      <View style={styles.bodyRow}>
        <AIUsageDonut
          used={used}
          limit={limit}
          size={66}
          strokeWidth={6}
          isExhausted={exhausted}
          activeColor={exhausted ? '#EF4444' : isDark ? STUDIO_LIME : accent}
          trackColor={theme.subtleFill}
          textColor={theme.text}
          exhaustedColor="#EF4444"
          testID="dashboard-donut-ring"
        />

        <View style={styles.textDetails}>
          <Text style={[styles.eyebrow, { color: theme.muted }]}>
            REVY · {planLabel}
          </Text>
          <Text
            style={[
              styles.summaryTitle,
              { color: exhausted ? '#EF4444' : theme.text },
            ]}
            numberOfLines={1}
          >
            {summaryText}
          </Text>
          <Text
            style={[styles.subline, { color: theme.textSecondary }]}
            numberOfLines={1}
          >
            {sublineText}
          </Text>
        </View>

        <MaterialIcons name="chevron-right" size={20} color={theme.muted} />
      </View>

      <View style={styles.hiddenTestContainer} testID="ai-usage-progress-bar">
        <View
          testID="ai-usage-progress-fill"
          style={[
            styles.progressBarFill,
            {
              width: `${Math.min(100, Math.max(used > 0 ? 3 : 0, Math.round(limit > 0 ? (used / limit) * 100 : 0)))}%`,
              backgroundColor: exhausted ? '#EF4444' : accent,
            },
          ]}
        />
      </View>
    </TouchableOpacity>
  );
});

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    paddingHorizontal: 18,
    paddingVertical: 16,
    marginBottom: 14,
  },
  bodyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 15,
  },
  textDetails: {
    flex: 1,
    minWidth: 0,
  },
  eyebrow: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 10,
    letterSpacing: 1,
    marginBottom: 3,
  },
  summaryTitle: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 15.5,
    letterSpacing: -0.25,
    marginBottom: 2,
  },
  subline: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    gap: 10,
  },
  loadingText: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 13,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
    gap: 10,
  },
  errorText: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 13,
    flex: 1,
  },
  retryButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  retryText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 12,
  },
  progressBarFill: {
    height: '100%',
  },
  hiddenTestContainer: {
    height: 0,
    opacity: 0,
    overflow: 'hidden',
  },
});

export default AIUsageCard;
