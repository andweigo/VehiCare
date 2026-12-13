import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';

import vehicleApi from '../api/vehicleApi';
import CustomModal from '../components/CustomModal';
import CustomToast from '../components/CustomToast';
import SkeletonLoader, { useScreenSkeleton } from '../components/SkeletonLoader';
import SplitScreenHeader from '../components/SplitScreenHeader';
import { useAuth } from '../context/AuthContext';
import useCustomModal from '../hooks/useCustomModal';
import {
  BRAND,
  STUDIO_INK_DARK,
  STUDIO_PAPER,
} from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import { getDisplayValue } from '../utils/vehicleDisplay';
import { getErrorMessage } from '../utils/networkError';

const FIELDS = [
  {
    key: 'vehicle_brand_id',
    label: 'Brand',
    icon: 'business',
  },
  {
    key: 'vehicle_model_id',
    label: 'Model',
    icon: 'directions-car',
  },
  {
    key: 'vehicle_year_id',
    label: 'Year',
    icon: 'event',
  },
  {
    key: 'model_number',
    label: 'Vehicle Identification Number (VIN)',
    icon: 'tag',
  },
];

const ISSUE_OPTIONS = [
  {
    key: 'entered_by_mistake',
    label: 'I entered it incorrectly',
  },
  {
    key: 'selected_wrong_option',
    label: 'I selected the wrong option',
  },
  {
    key: 'missing_details',
    label: 'Some information was missing',
  },
  {
    key: 'other',
    label: 'Other',
  },
];

const VehicleCorrectionRequestScreen = ({ navigation, route }) => {
  const { theme } = useTheme();
  const isDark = theme?.name === 'dark';
  const { modalState, showModal } = useCustomModal();
  const vehicle = route?.params?.vehicle;

  const [selectedFields, setSelectedFields] = useState([]);
  const [requestedValues, setRequestedValues] = useState({});
  const [selectedReasonOption, setSelectedReasonOption] = useState('');
  const [otherReasonDetail, setOtherReasonDetail] = useState('');

  const [loading, setLoading] = useState(true);
  const [fetchingActiveRequest, setFetchingActiveRequest] = useState(true);
  const [activeRequest, setActiveRequest] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [, setIssueMessage] = useState(null);
  const [toastVisible, setToastVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

  const { isAuthenticated } = useAuth();

  const inputBg = isDark ? '#18181F' : '#F3F4F6';
  const subtleBorder = isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(16, 16, 20, 0.16)';
  const vehicleTitle = getDisplayValue(
    vehicle?.name ||
      [
        getDisplayValue(vehicle?.custom_brand ?? vehicle?.vehicle_brand ?? vehicle?.vehicleBrand, ''),
        getDisplayValue(vehicle?.custom_model ?? vehicle?.vehicle_model ?? vehicle?.vehicleModel, ''),
      ]
        .filter(Boolean)
        .join(' '),
    'Selected vehicle',
  );

  const currentValues = useMemo(() => {
    if (!vehicle) {
      return {};
    }

    return {
      vehicle_brand_id: getDisplayValue(
        vehicle?.vehicle_brand ?? vehicle?.vehicleBrand ?? vehicle?.custom_brand,
        'Not available',
      ),
      vehicle_model_id: getDisplayValue(
        vehicle?.vehicle_model ?? vehicle?.vehicleModel ?? vehicle?.custom_model,
        'Not available',
      ),
      vehicle_year_id: getDisplayValue(
        vehicle?.vehicle_year ?? vehicle?.vehicleYear ?? vehicle?.custom_year,
        'Not available',
      ),
      model_number: getDisplayValue(vehicle?.model_number, 'Not available'),
    };
  }, [vehicle]);

  useEffect(() => {
    if (!vehicle) {
      navigation.goBack();
      return;
    }

    if (vehicle.isArchived) {
      showModal({
        title: 'Archived Vehicle',
        message: 'Restore this vehicle before submitting a correction request.',
        type: 'warning',
        primaryLabel: 'OK',
        onConfirm: () => navigation.goBack(),
        onCancel: () => navigation.goBack(),
      });
      return;
    }

    const initialRequestedValues = {};

    FIELDS.forEach(field => {
      initialRequestedValues[field.key] =
        currentValues[field.key] === 'Not available'
          ? ''
          : currentValues[field.key] ?? '';
    });

    setRequestedValues(initialRequestedValues);
    setLoading(false);
  }, [navigation, vehicle, currentValues]);

  useEffect(() => {
    const loadActiveRequest = async () => {
      if (!vehicle) {
        setFetchingActiveRequest(false);
        return;
      }

      try {
        const request = await vehicleApi.getVehicleCorrectionRequestForVehicle(vehicle.id);
        setActiveRequest(request && request.id ? request : null);
      } catch (error) {
        if (!error?.response?.status || error.response.status !== 404) {
          console.error('Error checking active correction request:', error);
        }
      } finally {
        setFetchingActiveRequest(false);
      }
    };

    loadActiveRequest();
  }, [vehicle]);

  const handleSelectField = key => {
    if (submitting) {
      return;
    }

    setIssueMessage(null);

    setSelectedFields(prev => {
      if (prev.includes(key)) {
        return prev.filter(item => item !== key);
      }

      return [...prev, key];
    });
  };

  const handleFieldValueChange = (key, value) => {
    setIssueMessage(null);

    setRequestedValues(prev => ({
      ...prev,
      [key]: value,
    }));
  };

  const handleReasonOptionSelect = key => {
    if (submitting) {
      return;
    }

    setIssueMessage(null);
    setSelectedReasonOption(key);

    if (key !== 'other') {
      setOtherReasonDetail('');
    }
  };

  const validateRequest = () => {
    if (!selectedFields.length) {
      return 'Please select at least one vehicle detail that needs correction.';
    }

    for (const field of selectedFields) {
      const requestedValue = String(requestedValues[field] ?? '').trim();

      if (!requestedValue) {
        return `Please enter the correct ${
          field === 'vehicle_brand_id'
            ? 'brand'
            : field === 'vehicle_model_id'
            ? 'model'
            : field === 'vehicle_year_id'
            ? 'year'
            : 'Vehicle Identification Number (VIN)'
        }.`;
      }

      if (field === 'model_number') {
        const typeStr = String(
          vehicle?.vehicle_type?.name ||
            vehicle?.vehicleType?.name ||
            vehicle?.vehicle_type ||
            '',
        ).toLowerCase();
        const isBicycle = typeStr.includes('bicycle') || typeStr === 'bike';
        if (!isBicycle && !/^[A-HJ-NPR-Z0-9]{17}$/i.test(requestedValue)) {
          return 'Vehicle Identification Number (VIN) must be 17 alphanumeric characters (excluding I, O, and Q).';
        }
      }

      const currentValue = String(currentValues[field] ?? '').trim();

      if (
        currentValue !== 'Not available' &&
        requestedValue.toLowerCase() === currentValue.toLowerCase()
      ) {
        return `The corrected ${
          field === 'vehicle_brand_id'
            ? 'brand'
            : field === 'vehicle_model_id'
            ? 'model'
            : field === 'vehicle_year_id'
            ? 'year'
            : 'Vehicle Identification Number (VIN)'
        } must be different from the current value.`;
      }
    }

    if (!selectedReasonOption) {
      return 'Please select why this information needs correction.';
    }

    if (selectedReasonOption === 'other' && !otherReasonDetail.trim()) {
      return 'Please describe the issue when selecting Other.';
    }

    return null;
  };

  const showToast = msg => {
    setToastMessage(msg);
    setToastVisible(true);
    setTimeout(() => {
      setToastVisible(false);
    }, 3500);
  };

  const handleSubmit = async () => {
    if (!isAuthenticated) {
      showToast('Please log in to submit a vehicle correction request.');
      return;
    }

    if (fetchingActiveRequest) {
      showToast('Checking for an existing request. Please wait.');
      return;
    }

    if (activeRequest) {
      showToast('You already have an active correction request for this vehicle.');
      return;
    }

    const validationError = validateRequest();

    if (validationError) {
      showToast(validationError);
      return;
    }

    setSubmitting(true);

    const requestedFields = [];
    const currentValuesPayload = {};
    const requestedValuesPayload = {};

    selectedFields.forEach(key => {
      requestedFields.push(key);
      currentValuesPayload[key] = currentValues[key] ?? null;
      requestedValuesPayload[key] = requestedValues[key]?.trim() ?? null;
    });

    const reasonText =
      selectedReasonOption === 'other'
        ? otherReasonDetail.trim()
        : ISSUE_OPTIONS.find(option => option.key === selectedReasonOption)?.label || '';

    try {
      await vehicleApi.submitVehicleCorrectionRequest({
        vehicle_id: vehicle.id,
        requested_fields: requestedFields,
        current_values: currentValuesPayload,
        requested_values: requestedValuesPayload,
        reason: reasonText,
      });

      showToast('Correction request submitted successfully.');

      setTimeout(() => {
        navigation.goBack();
      }, 2200);
    } catch (error) {
      if (error?.response?.status !== 422) {
        console.error('Vehicle correction request error:', error);
      }

      const message =
        getErrorMessage(error, 'Unable to submit your correction request. Please try again.');

      showToast(message);
    } finally {
      setSubmitting(false);
    }
  };

  const showSkeleton = useScreenSkeleton(
    loading || fetchingActiveRequest,
    'VehicleCorrectionRequest',
  );

  if (showSkeleton) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]}>
        <SkeletonLoader variant="vehicleCorrection" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: theme.background }]}
      edges={['top', 'bottom']}
    >
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={theme.background}
      />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
        >
          <SplitScreenHeader
            topLabel="Request"
            bottomLabel="correction"
            onBack={() => !submitting && navigation.goBack()}
          />

          <Text style={[styles.intro, { color: theme.textSecondary }]}>
            Core details for {vehicleTitle} are locked to preserve your maintenance history.
            Select any fields that need an update and an administrator will review them.
          </Text>

          {/* Subtle Open Hairline Status Meta (No Card Box / No Accent Stripe) */}
          <View
            style={[
              styles.metaStrip,
              { borderTopColor: theme.border, borderBottomColor: theme.border },
            ]}
          >
            <View style={styles.metaItem}>
              <Icon name="lock-outline" size={15} color={theme.textSecondary} />
              <Text style={[styles.metaText, { color: theme.textSecondary }]}>
                Protected profile
              </Text>
            </View>
            <Text style={[styles.metaDivider, { color: theme.muted }]}>·</Text>
            <Text style={[styles.metaText, { color: theme.textSecondary }]}>
              Admin verified
            </Text>
          </View>

          {/* Fields to Update */}
          <View style={styles.section}>
            <View style={styles.sectionHeaderRow}>
              <Text style={[styles.sectionHeading, { color: theme.text }]}>
                Fields to update
              </Text>
              <Text style={[styles.sectionMeta, { color: selectedFields.length > 0 ? BRAND : theme.muted }]}>
                {selectedFields.length > 0
                  ? `${selectedFields.length} selected`
                  : 'Select at least one'}
              </Text>
            </View>

            <View style={[styles.fieldList, { borderTopColor: theme.border }]}>
              {FIELDS.map(field => {
                const selected = selectedFields.includes(field.key);
                const currentValue = getDisplayValue(
                  currentValues[field.key],
                  'Not available',
                );
                const isYearField = field.key === 'vehicle_year_id';
                const isVinField = field.key === 'model_number';

                return (
                  <View
                    key={field.key}
                    style={[styles.fieldRowWrap, { borderBottomColor: theme.border }]}
                  >
                    <TouchableOpacity
                      style={styles.fieldTopRow}
                      onPress={() => handleSelectField(field.key)}
                      activeOpacity={0.75}
                      disabled={submitting}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: selected }}
                    >
                      <View style={styles.fieldValueContainer}>
                        <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
                          {field.label}
                        </Text>
                        <Text
                          style={[styles.fieldValue, { color: theme.text }]}
                          numberOfLines={1}
                        >
                          {currentValue}
                        </Text>
                      </View>

                      <View
                        style={[
                          styles.checkbox,
                          {
                            borderColor: selected ? BRAND : subtleBorder,
                            backgroundColor: selected ? BRAND : 'transparent',
                          },
                        ]}
                      >
                        {selected ? (
                          <Icon name="check" size={15} color={STUDIO_INK_DARK} />
                        ) : null}
                      </View>
                    </TouchableOpacity>

                    {selected ? (
                      <View style={styles.correctValueContainer}>
                        <Text
                          style={[
                            styles.correctValueLabel,
                            { color: theme.textSecondary },
                          ]}
                        >
                          New {field.label.toLowerCase()}
                        </Text>

                        <TextInput
                          style={[
                            styles.requestedValueInput,
                            { backgroundColor: inputBg, color: theme.text },
                          ]}
                          placeholder={`Enter correct ${field.label.toLowerCase()}`}
                          placeholderTextColor={theme.muted}
                          value={String(requestedValues[field.key] ?? '')}
                          onChangeText={value =>
                            handleFieldValueChange(field.key, value)
                          }
                          editable={!submitting}
                          autoCapitalize={isVinField ? 'characters' : 'words'}
                          keyboardType={isYearField ? 'number-pad' : 'default'}
                          maxLength={isYearField ? 4 : isVinField ? 17 : 80}
                        />
                      </View>
                    ) : null}
                  </View>
                );
              })}
            </View>
          </View>

          {/* Reason for Change */}
          <View style={styles.section}>
            <View style={styles.sectionHeaderRow}>
              <Text style={[styles.sectionHeading, { color: theme.text }]}>
                Reason for change
              </Text>
            </View>
            <Text style={[styles.sectionHint, { color: theme.textSecondary }]}>
              Let the reviewer know why this detail needs to be corrected.
            </Text>

            <View style={[styles.reasonList, { borderTopColor: theme.border }]}>
              {ISSUE_OPTIONS.map(option => {
                const selected = selectedReasonOption === option.key;
                return (
                  <TouchableOpacity
                    key={option.key}
                    style={[
                      styles.reasonRow,
                      { borderBottomColor: theme.border },
                    ]}
                    onPress={() => handleReasonOptionSelect(option.key)}
                    activeOpacity={0.76}
                    disabled={submitting}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                  >
                    <Text
                      style={[
                        styles.reasonLabel,
                        {
                          color: selected ? theme.text : theme.textSecondary,
                          fontFamily: selected
                            ? 'Inter_18pt-SemiBold'
                            : 'Inter_18pt-Regular',
                        },
                      ]}
                    >
                      {option.label}
                    </Text>

                    <View
                      style={[
                        styles.radioOuter,
                        { borderColor: selected ? BRAND : subtleBorder },
                      ]}
                    >
                      {selected ? <View style={styles.radioInner} /> : null}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>

            {selectedReasonOption === 'other' ? (
              <TextInput
                multiline
                placeholder="Briefly describe what needs to be updated..."
                placeholderTextColor={theme.muted}
                style={[styles.textArea, { backgroundColor: inputBg, color: theme.text }]}
                value={otherReasonDetail}
                onChangeText={setOtherReasonDetail}
                editable={!submitting}
                textAlignVertical="top"
              />
            ) : null}
          </View>

          {/* Submit */}
          <View style={styles.submitWrap}>
            <TouchableOpacity
              style={[styles.submitPill, submitting && styles.buttonDisabled]}
              onPress={handleSubmit}
              disabled={submitting}
              activeOpacity={0.85}
            >
              {submitting ? (
                <>
                  <ActivityIndicator color={STUDIO_INK_DARK} size="small" />
                  <Text style={styles.submitPillText}>Sending Request...</Text>
                </>
              ) : (
                <>
                  <Text style={styles.submitPillText}>Submit Correction Request</Text>
                  <Icon name="arrow-forward" size={18} color={STUDIO_INK_DARK} />
                </>
              )}
            </TouchableOpacity>

            <Text style={[styles.footerText, { color: theme.muted }]}>
              Your vehicle profile stays unchanged until your request is approved.
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <CustomToast
        visible={toastVisible}
        message={toastMessage}
        onHide={() => setToastVisible(false)}
      />
      <CustomModal {...modalState} />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  container: {
    paddingHorizontal: 22,
    paddingTop: 8,
    paddingBottom: 52,
  },
  intro: {
    fontSize: 13.5,
    lineHeight: 20.5,
    fontFamily: 'Inter_18pt-Regular',
    marginTop: 2,
    marginBottom: 20,
  },
  metaStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    marginBottom: 30,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaText: {
    fontSize: 12,
    fontFamily: 'Inter_18pt-Medium',
  },
  metaDivider: {
    fontSize: 12,
  },
  section: {
    marginBottom: 32,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: 6,
    gap: 12,
  },
  sectionHeading: {
    fontSize: 16.5,
    letterSpacing: -0.2,
    fontFamily: 'Inter_18pt-SemiBold',
  },
  sectionMeta: {
    fontSize: 12,
    fontFamily: 'Inter_18pt-Medium',
  },
  sectionHint: {
    fontSize: 13,
    lineHeight: 19,
    fontFamily: 'Inter_18pt-Regular',
    marginBottom: 14,
  },
  fieldList: {
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: 8,
  },
  fieldRowWrap: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: 16,
  },
  fieldTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
  },
  fieldValueContainer: {
    flex: 1,
    minWidth: 0,
  },
  fieldLabel: {
    fontSize: 11.5,
    fontFamily: 'Inter_18pt-Medium',
    marginBottom: 3,
  },
  fieldValue: {
    fontSize: 15.5,
    fontFamily: 'Inter_18pt-SemiBold',
    letterSpacing: -0.15,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 8,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  correctValueContainer: {
    marginTop: 14,
  },
  correctValueLabel: {
    fontSize: 11.5,
    fontFamily: 'Inter_18pt-Medium',
    marginBottom: 7,
  },
  requestedValueInput: {
    height: 50,
    borderRadius: 16,
    paddingHorizontal: 16,
    fontSize: 14.5,
    fontFamily: 'Inter_18pt-Regular',
  },
  reasonList: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  reasonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 14,
  },
  reasonLabel: {
    flex: 1,
    fontSize: 14.5,
  },
  radioOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: BRAND,
  },
  textArea: {
    minHeight: 108,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 14.5,
    lineHeight: 21,
    fontFamily: 'Inter_18pt-Regular',
    marginTop: 16,
  },
  submitWrap: {
    marginTop: 4,
    gap: 14,
  },
  submitPill: {
    height: 54,
    borderRadius: 999,
    backgroundColor: BRAND,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  buttonDisabled: {
    opacity: 0.65,
  },
  submitPillText: {
    color: STUDIO_INK_DARK,
    fontSize: 15,
    fontFamily: 'Inter_18pt-Bold',
  },
  footerText: {
    fontSize: 12,
    lineHeight: 18,
    fontFamily: 'Inter_18pt-Regular',
    textAlign: 'center',
    paddingHorizontal: 10,
  },
});

export default VehicleCorrectionRequestScreen;
