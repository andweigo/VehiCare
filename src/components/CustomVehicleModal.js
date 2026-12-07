import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import useSafeBottomPadding from '../hooks/useSafeBottomInset';
import { BRAND, STUDIO_INK_DARK } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';

const resolveFeedbackHeading = feedback => {
  if (!feedback) return 'Unable to verify vehicle';
  const issueType = String(feedback.issue_type || '').toLowerCase();
  if (issueType === 'type_mismatch' || feedback.type_matches === false) {
    return 'Vehicle Type Mismatch';
  }
  if (issueType === 'brand_model_mismatch') {
    return 'Brand & Model Mismatch';
  }
  if (
    feedback.vehicle_exists === false ||
    issueType === 'nonexistent_brand' ||
    issueType === 'nonexistent_model' ||
    issueType === 'gibberish'
  ) {
    return 'Vehicle Not Recognized';
  }
  if (issueType === 'invalid_year' || feedback.year_valid === false) {
    return 'Production Year Mismatch';
  }
  return 'Vehicle Verification Failed';
};

const CustomVehicleModal = ({
  visible,
  vehicleType,
  brand,
  model,
  year,
  error,
  validating = false,
  validationFeedback = null,
  onBrandChange,
  onModelChange,
  onYearChange,
  onSave,
  onCancel,
}) => {
  const { theme } = useTheme();
  const isDark = theme?.name === 'dark';
  const safeBottomPadding = useSafeBottomPadding(16, 12);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    const showEvent =
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent =
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, e => {
      setKeyboardHeight(e.endCoordinates?.height || 0);
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const showProductionYears =
    validationFeedback &&
    validationFeedback.vehicle_exists !== false &&
    validationFeedback.type_matches !== false &&
    (validationFeedback.issue_type === 'invalid_year' ||
      validationFeedback.year_valid === false);

  const minYear =
    showProductionYears &&
    Array.isArray(validationFeedback?.suggested_years) &&
    validationFeedback.suggested_years.length > 0
      ? Math.min(...validationFeedback.suggested_years)
      : showProductionYears
      ? validationFeedback?.production_year_start
      : null;

  const maxYear =
    showProductionYears &&
    Array.isArray(validationFeedback?.suggested_years) &&
    validationFeedback.suggested_years.length > 0
      ? Math.max(...validationFeedback.suggested_years)
      : showProductionYears
      ? validationFeedback?.production_year_end
      : null;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="overFullScreen"
      statusBarTranslucent
      transparent
      onRequestClose={onCancel}
    >
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onCancel} />

        <View style={[styles.sheetWrapper, { bottom: keyboardHeight }]}>
          <SafeAreaView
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
            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.headerRow}>
                <View style={styles.headerTitleCol}>
                  <View style={styles.eyebrowRow}>
                    <Text style={[styles.eyebrow, { color: theme.muted }]}>
                      CUSTOM PROFILE{vehicleType ? ` • ${String(vehicleType).toUpperCase()}` : ''}
                    </Text>
                  </View>
                  <Text style={[styles.title, { color: theme.text }]}>
                    Add custom vehicle
                  </Text>
                  <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
                    Revy AI checks that this brand, model, and year really exist.
                  </Text>
                </View>
                <Pressable
                  style={[styles.closeBtn, { backgroundColor: theme.subtleFill }]}
                  onPress={onCancel}
                  disabled={validating}
                >
                  <Icon name="close" size={18} color={theme.textSecondary} />
                </Pressable>
              </View>

              <View style={styles.field}>
                <Text style={[styles.label, { color: theme.muted }]}>BRAND</Text>
                <TextInput
                  value={brand}
                  onChangeText={onBrandChange}
                  editable={!validating}
                  style={[
                    styles.input,
                    { backgroundColor: theme.surface, color: theme.text },
                  ]}
                  placeholder="e.g. Toyota, Yamaha, CFMoto"
                  placeholderTextColor={theme.placeholder}
                  returnKeyType="next"
                />
              </View>

              <View style={styles.field}>
                <Text style={[styles.label, { color: theme.muted }]}>MODEL</Text>
                <TextInput
                  value={model}
                  onChangeText={onModelChange}
                  editable={!validating}
                  style={[
                    styles.input,
                    { backgroundColor: theme.surface, color: theme.text },
                  ]}
                  placeholder="e.g. Vios, NMAX 155, Click 125i"
                  placeholderTextColor={theme.placeholder}
                  returnKeyType="next"
                />
              </View>

              <View style={styles.field}>
                <Text style={[styles.label, { color: theme.muted }]}>YEAR</Text>
                <TextInput
                  value={year}
                  onChangeText={onYearChange}
                  editable={!validating}
                  style={[
                    styles.input,
                    { backgroundColor: theme.surface, color: theme.text },
                  ]}
                  placeholder="e.g. 2023"
                  placeholderTextColor={theme.placeholder}
                  keyboardType="numeric"
                  maxLength={4}
                  returnKeyType="done"
                />
              </View>

              {validationFeedback ? (
                <View style={styles.feedbackCard}>
                  <View style={styles.feedbackHeader}>
                    <Icon name="error-outline" size={17} color="#EF4444" />
                    <Text style={styles.feedbackTitle}>
                      {resolveFeedbackHeading(validationFeedback)}
                    </Text>
                  </View>
                  <Text style={[styles.feedbackReason, { color: theme.text }]}>
                    {error || validationFeedback.reason}
                  </Text>
                  {validationFeedback.suggested_correction ? (
                    <Text style={[styles.suggestionLine, { color: BRAND }]}>
                      {validationFeedback.suggested_correction}
                    </Text>
                  ) : null}
                  {minYear && maxYear ? (
                    <Text style={[styles.yearRangeLine, { color: theme.textSecondary }]}>
                      Known Production Years: {minYear} – {maxYear}
                    </Text>
                  ) : null}
                </View>
              ) : error ? (
                <Text style={styles.errorText}>{error}</Text>
              ) : null}

              <View style={styles.actions}>
                <TouchableOpacity
                  style={[
                    styles.button,
                    { backgroundColor: theme.subtleFill },
                    validating && styles.buttonDisabled,
                  ]}
                  onPress={onCancel}
                  activeOpacity={0.8}
                  disabled={validating}
                >
                  <Text style={[styles.cancelText, { color: theme.text }]}>
                    Cancel
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.button,
                    { backgroundColor: BRAND },
                    validating && styles.buttonDisabled,
                  ]}
                  onPress={onSave}
                  activeOpacity={0.86}
                  disabled={validating}
                >
                  {validating ? (
                    <View style={styles.verifyingRow}>
                      <ActivityIndicator size="small" color={STUDIO_INK_DARK} />
                      <Text style={styles.saveText}>Verifying...</Text>
                    </View>
                  ) : (
                    <Text style={styles.saveText}>Verify & Save</Text>
                  )}
                </TouchableOpacity>
              </View>
            </ScrollView>
          </SafeAreaView>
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
  sheetWrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    maxHeight: '85%',
  },
  sheet: {
    width: '100%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 22,
    paddingTop: 12,
    paddingBottom: 26,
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
    marginBottom: 16,
    gap: 12,
  },
  headerTitleCol: {
    flex: 1,
  },
  eyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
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
  subtitle: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12.5,
    marginTop: 4,
    lineHeight: 17,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  field: {
    marginBottom: 15,
  },
  label: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 10,
    letterSpacing: 1,
    marginBottom: 7,
  },
  input: {
    width: '100%',
    height: 50,
    borderRadius: 16,
    paddingHorizontal: 15,
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 14.5,
  },
  errorText: {
    color: '#EF4444',
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 13,
    marginBottom: 12,
  },
  feedbackCard: {
    backgroundColor: 'rgba(239, 68, 68, 0.09)',
    borderColor: 'rgba(239, 68, 68, 0.34)',
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    marginBottom: 12,
  },
  feedbackHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  feedbackTitle: {
    color: '#EF4444',
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 13,
  },
  feedbackReason: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12.5,
    lineHeight: 18,
  },
  suggestionLine: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 12,
    marginTop: 6,
  },
  yearRangeLine: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 11.5,
    marginTop: 6,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
  },
  button: {
    flex: 1,
    height: 50,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  verifyingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  saveText: {
    color: STUDIO_INK_DARK,
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 14.5,
  },
  cancelText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 14,
  },
});

export default CustomVehicleModal;
