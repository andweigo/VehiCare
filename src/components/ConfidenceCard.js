import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BRAND, STUDIO_LIME } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';

const ConfidenceCard = React.memo(({ confidence }) => {
  const { theme } = useTheme();
  const isDark = theme?.name === 'dark';

  if (!confidence) return null;

  const score =
    typeof confidence === 'object' && confidence.score !== undefined
      ? Math.max(0, Math.min(100, Number(confidence.score) || 0))
      : typeof confidence === 'string'
      ? confidence.toUpperCase() === 'HIGH'
        ? 85
        : confidence.toUpperCase() === 'MEDIUM'
        ? 65
        : 40
      : 75;

  const rawLevel =
    typeof confidence === 'object'
      ? confidence.level || 'MEDIUM'
      : String(confidence);
  const levelStr = String(rawLevel).toUpperCase();

  const level =
    levelStr === 'VERY_HIGH'
      ? 'Very High'
      : levelStr === 'HIGH'
      ? 'High'
      : levelStr === 'MEDIUM' || levelStr === 'MODERATE'
      ? 'Moderate'
      : levelStr === 'LOW'
      ? 'Low'
      : 'Limited';

  const reason =
    typeof confidence === 'object' && confidence.reason
      ? confidence.reason
      : 'Based on the symptoms and vehicle details shared with Revy.';

  const barColor =
    score >= 75 ? (isDark ? STUDIO_LIME : '#16A34A') : theme.accent || BRAND;

  return (
    <View style={[styles.block, { backgroundColor: theme.surface }]}>
      <View style={styles.headerRow}>
        <View style={styles.leftCol}>
          <Text style={[styles.eyebrow, { color: theme.muted }]}>
            REVY CONFIDENCE
          </Text>
          <Text style={[styles.title, { color: theme.text }]}>
            {level} certainty
          </Text>
        </View>
        <Text style={[styles.score, { color: barColor }]}>{score}%</Text>
      </View>

      <View style={[styles.track, { backgroundColor: theme.subtleFill }]}>
        <View
          style={[styles.fill, { width: `${score}%`, backgroundColor: barColor }]}
        />
      </View>

      <Text style={[styles.reason, { color: theme.textSecondary }]}>
        {reason}
      </Text>
    </View>
  );
});

const styles = StyleSheet.create({
  block: {
    borderRadius: 18,
    padding: 16,
    marginBottom: 20,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 12,
  },
  leftCol: {
    flex: 1,
  },
  eyebrow: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 10,
    letterSpacing: 1.1,
    marginBottom: 3,
  },
  title: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 16,
    letterSpacing: -0.25,
  },
  score: {
    fontFamily: 'Inter_24pt-Bold',
    fontSize: 24,
    letterSpacing: -0.8,
  },
  track: {
    height: 5,
    borderRadius: 999,
    overflow: 'hidden',
    marginTop: 12,
  },
  fill: {
    height: '100%',
    borderRadius: 999,
  },
  reason: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12.5,
    lineHeight: 18,
    marginTop: 10,
  },
});

export default ConfidenceCard;
