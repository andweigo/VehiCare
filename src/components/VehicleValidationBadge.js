import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useTheme } from '../theme/ThemeContext';

const ORANGE = '#FF5D2E';

const VehicleValidationBadge = ({ validationResult, loadingValidation }) => {
  const { theme } = useTheme();

  if (loadingValidation) {
    return (
      <View style={[styles.card, styles.loadingCard, { borderColor: 'rgba(255, 93, 46, 0.3)' }]}>
        <ActivityIndicator size="small" color={ORANGE} />
        <Text style={[styles.loadingTitle, { color: theme.text }]}>
          Verifying vehicle profile...
        </Text>
      </View>
    );
  }

  if (!validationResult) {
    return null;
  }

  const {
    status,
    is_valid,
    vehicle_exists,
    type_matches,
    year_valid,
    issue_type,
    reason,
    production_year_start,
    production_year_end,
    suggested_years,
    suggested_correction,
  } = validationResult;

  if (status === 'validation_unavailable') {
    return (
      <View style={[styles.card, styles.mutedCard, { borderColor: theme.border }]}>
        <Icon name="info-outline" size={18} color={theme.textSecondary} />
        <Text style={[styles.mutedText, { color: theme.textSecondary }]}>
          Vehicle verification is temporarily unavailable.
        </Text>
      </View>
    );
  }

  // CLEAN VERIFIED DISPLAY: "Vehicle Verified" with check icon on the right side
  if (
    status === 'verified' ||
    (is_valid &&
      vehicle_exists !== false &&
      type_matches !== false &&
      year_valid !== false &&
      status === 'likely_valid')
  ) {
    return (
      <View style={[styles.card, styles.verifiedCard]}>
        <Text style={styles.verifiedTitle}>Vehicle Verified</Text>
        <Icon name="check-circle" size={20} color="#10B981" />
      </View>
    );
  }

  // INVALID (Non-existent vehicle, brand/model mismatch, type mismatch, invalid VIN, or invalid production year)
  if (
    status === 'invalid' ||
    status === 'invalid_vin' ||
    is_valid === false ||
    vehicle_exists === false ||
    type_matches === false ||
    year_valid === false
  ) {
    const normalizedIssue = String(issue_type || '').toLowerCase();
    const isNonExistentVehicle =
      vehicle_exists === false ||
      normalizedIssue === 'nonexistent_brand' ||
      normalizedIssue === 'nonexistent_model' ||
      normalizedIssue === 'brand_model_mismatch' ||
      normalizedIssue === 'gibberish';
    const isTypeMismatch = type_matches === false || normalizedIssue === 'type_mismatch';
    const isVinError = status === 'invalid_vin' || normalizedIssue === 'invalid_vin';
    const isYearMismatch = !isNonExistentVehicle && !isTypeMismatch && !isVinError && (year_valid === false || normalizedIssue === 'invalid_year');

    const title = isVinError
      ? 'Invalid VIN Format'
      : isTypeMismatch
      ? 'Vehicle Type Mismatch'
      : normalizedIssue === 'brand_model_mismatch'
      ? 'Brand & Model Mismatch'
      : isNonExistentVehicle
      ? 'Vehicle Not Recognized'
      : isYearMismatch
      ? 'Production Year Mismatch'
      : 'Vehicle Verification Failed';

    const fallbackReason = isNonExistentVehicle
      ? 'This brand and model combination was not found as a real production vehicle. Please double-check the spelling.'
      : isTypeMismatch
      ? 'This model does not match the selected vehicle type.'
      : 'The selected year does not match the known production years of this model.';

    const minYear =
      isYearMismatch && Array.isArray(suggested_years) && suggested_years.length > 0
        ? Math.min(...suggested_years)
        : isYearMismatch
        ? production_year_start
        : null;
    const maxYear =
      isYearMismatch && Array.isArray(suggested_years) && suggested_years.length > 0
        ? Math.max(...suggested_years)
        : isYearMismatch
        ? production_year_end
        : null;

    return (
      <View style={[styles.card, styles.warningCard]}>
        <View style={styles.warningContent}>
          <Text style={styles.warningTitle}>{title}</Text>
          <Text style={[styles.warningReason, { color: theme.text }]}>
            {reason || fallbackReason}
          </Text>

          {suggested_correction ? (
            <View style={styles.suggestedRangeBox}>
              <Icon name="lightbulb-outline" size={14} color={ORANGE} />
              <Text style={[styles.suggestedRangeHighlight, { flex: 1 }]}>
                {suggested_correction}
              </Text>
            </View>
          ) : null}

          {minYear && maxYear ? (
            <View style={styles.suggestedRangeBox}>
              <Icon name="history" size={14} color={ORANGE} />
              <Text style={[styles.suggestedRangeText, { color: theme.textSecondary }]}>
                Known Production Years: <Text style={styles.suggestedRangeHighlight}>{minYear} – {maxYear}</Text>
              </Text>
            </View>
          ) : null}
        </View>
      </View>
    );
  }

  // UNCERTAIN
  if (status === 'uncertain') {
    return (
      <View style={[styles.card, styles.uncertainCard]}>
        <Icon name="help-outline" size={18} color="#F59E0B" />
        <View style={styles.content}>
          <Text style={styles.uncertainTitle}>Uncertain Model Combination</Text>
          <Text style={styles.uncertainReason}>
            {reason || 'We could not confidently verify this vehicle model. Please double-check your entry.'}
          </Text>
        </View>
      </View>
    );
  }

  return null;
};

const styles = StyleSheet.create({
  card: {
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    marginVertical: 12,
  },
  content: {
    flex: 1,
  },
  loadingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 93, 46, 0.06)',
    gap: 12,
  },
  loadingTitle: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 13,
  },
  mutedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    gap: 10,
  },
  mutedText: {
    fontFamily: 'Inter-Regular',
    fontSize: 12,
  },

  // Verified Card (Simple & Clean with check icon on right)
  verifiedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    borderColor: 'rgba(16, 185, 129, 0.35)',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 14,
  },
  verifiedTitle: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 14,
    color: '#10B981',
    letterSpacing: 0.3,
  },

  // Warning Card
  warningCard: {
    backgroundColor: 'rgba(255, 93, 46, 0.08)',
    borderColor: 'rgba(255, 93, 46, 0.3)',
  },
  warningContent: {
    flex: 1,
  },
  warningTitle: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 14,
    color: ORANGE,
    marginBottom: 4,
  },
  warningReason: {
    fontFamily: 'Inter-Regular',
    fontSize: 12,
    color: '#FFFFFF',
    lineHeight: 18,
  },
  suggestedRangeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 93, 46, 0.15)',
  },
  suggestedRangeText: {
    fontFamily: 'Inter-Medium',
    fontSize: 11,
    color: '#A1A1AA',
  },
  suggestedRangeHighlight: {
    fontFamily: 'Inter_18pt-Bold',
    color: ORANGE,
  },

  // Uncertain Card
  uncertainCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: 'rgba(245, 158, 11, 0.08)',
    borderColor: 'rgba(245, 158, 11, 0.3)',
    gap: 10,
  },
  uncertainTitle: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 13,
    color: '#F59E0B',
  },
  uncertainReason: {
    fontFamily: 'Inter-Regular',
    fontSize: 11,
    color: '#A1A1AA',
    marginTop: 2,
    lineHeight: 16,
  },
});

export default VehicleValidationBadge;
