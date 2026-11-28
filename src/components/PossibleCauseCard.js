import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BRAND, STUDIO_LIME } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';

const PossibleCauseCard = React.memo(({ cause, index }) => {
  const { theme } = useTheme();
  const isDark = theme?.name === 'dark';

  if (!cause) return null;

  const causeTitle =
    typeof cause === 'string'
      ? cause
      : cause?.cause || cause?.name || `Possible cause ${index + 1}`;
  const likelihood = String(cause?.likelihood || 'LOW').toUpperCase();

  let score = Number(cause?.likelihood_score || cause?.score);
  if (!Number.isFinite(score)) {
    const fallbackScores = {
      HIGH: 85,
      MEDIUM: 60,
      MODERATE: 60,
      LOW: 35,
    };
    score = fallbackScores[likelihood] || 25;
  }
  score = Math.max(0, Math.min(100, Math.round(score)));

  const color =
    likelihood === 'HIGH'
      ? BRAND
      : likelihood === 'MEDIUM' || likelihood === 'MODERATE'
      ? '#F5B942'
      : isDark
      ? STUDIO_LIME
      : '#16A34A';

  const reason = typeof cause === 'object' ? cause?.reason : '';

  return (
    <View
      style={[
        styles.row,
        { borderBottomColor: theme.border },
      ]}
    >
      <View style={styles.headerRow}>
        <Text style={[styles.rankText, { color: theme.muted }]}>
          {String(index + 1).padStart(2, '0')}
        </Text>

        <View style={styles.titleCol}>
          <Text style={[styles.title, { color: theme.text }]}>{causeTitle}</Text>
        </View>

        <Text style={[styles.scoreText, { color }]}>{score}%</Text>
      </View>

      <View style={[styles.track, { backgroundColor: theme.subtleFill }]}>
        <View
          style={[styles.fill, { width: `${score}%`, backgroundColor: color }]}
        />
      </View>

      {Boolean(reason) && (
        <Text style={[styles.reason, { color: theme.textSecondary }]}>
          {reason}
        </Text>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  row: {
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  rankText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 12,
    marginTop: 2,
    width: 20,
  },
  titleCol: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 14.5,
    lineHeight: 20,
    letterSpacing: -0.2,
  },
  scoreText: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 13,
    marginTop: 1,
  },
  track: {
    height: 4,
    borderRadius: 999,
    overflow: 'hidden',
    marginTop: 10,
    marginLeft: 30,
  },
  fill: {
    height: '100%',
    borderRadius: 999,
  },
  reason: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12.5,
    lineHeight: 18,
    marginTop: 8,
    marginLeft: 30,
  },
});

export default PossibleCauseCard;
