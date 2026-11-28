import {
    ActivityIndicator,
    Pressable,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import { useTheme } from '../theme/ThemeContext';

import VehicleValidationBadge from './VehicleValidationBadge';

const VehicleDetailsSteps = ({ vehicleDetails, handlers }) => {
  const { theme } = useTheme();
  const {
    step,
    vehicleTypes,
    loadingVehicleTypes,
    vehicleTypesError,
    vehicleTypeId,
    brandId,
    brandSearch,
    modelSearch,
    modelId,
    yearSearch,
    yearId,
    modelNumber,
    filteredBrands,
    filteredModels,
    filteredYears,
    loadingBrands,
    loadingModels,
    loadingYears,
    brandsError,
    modelsError,
    yearsError,
    activeDropdown,
    isCustomVehicle,
    saveError,
    validationResult,
    loadingValidation,
    vehicleType,
    isFreePlanAtLimit,
  } = vehicleDetails;

  const {
    handleVehicleTypeSelect,
    handleBrandChange,
    handleBrandSelect,
    handleModelChange,
    handleModelSelect,
    handleYearChange,
    handleYearSelect,
    openDropdown,
    toggleDropdown,
    setModelNumber,
    openCustomVehicleModal,
    onUpgradePress,
  } = handlers;

  const isBicycleType = String(vehicleType || '').toLowerCase().includes('bicycle');

  return (
    <>
      <View style={styles.header}>
        <Text style={[styles.step, { color: theme.accent }]}>STEP {step} OF 2</Text>

        <Text style={[styles.title, { color: theme.text }]}>
          {step === 1
            ? 'What type of vehicle do you have?'
            : 'Tell us about your vehicle'}
        </Text>

        <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
          {step === 1
            ? 'Select your vehicle type to personalize your VehiCare experience.'
            : 'Enter your vehicle details so VehiCare can provide more accurate assistance.'}
        </Text>
      </View>

      {step === 1 && (
        <View style={styles.options}>
          {loadingVehicleTypes ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={theme.accent} />

              <Text style={[styles.loadingText, { color: theme.textSecondary }]}> 
                Loading vehicle types...
              </Text>
            </View>
          ) : vehicleTypesError ? (
            <View style={[styles.errorContainer, { backgroundColor: theme.surface, borderColor: theme.border }]}>
              <Text style={[styles.errorText, { color: theme.statusBadgeText }]}>{vehicleTypesError}</Text>
            </View>
          ) : vehicleTypes.length === 0 ? (
            <View style={[styles.errorContainer, { backgroundColor: theme.surface, borderColor: theme.border }]}>
              <Text style={[styles.errorText, { color: theme.textSecondary }]}>No vehicle types available.</Text>
            </View>
          ) : (
            vehicleTypes.map(item => {
              const name = item.name?.toLowerCase();

              let description =
                'Sedan, SUV, Hatchback, Coupe, MPV';

              if (name === 'motorcycle') {
                description =
                  'Scooter, Standard, Sport Bike, Cruiser, Underbone';
              }

              if (name === 'bicycle') {
                description =
                  'Mountain Bike, Road Bike, BMX, Hybrid, Folding Bike';
              }

              return (
                <VehicleTypeCard
                  key={item.id}
                  title={item.name}
                  description={description}
                  iconName={name}
                  selected={vehicleTypeId === item.id}
                  onPress={() => handleVehicleTypeSelect(item)}
                />
              );
            })
          )}
        </View>
      )}

      {step === 2 && (
        <View style={styles.form}>
          <Text style={[styles.label, { color: theme.textSecondary }]}>Vehicle Brand</Text>

          <View style={styles.dropdownContainer}>
            <View style={styles.inputWrapper}>
              <TextInput
                style={[styles.input, { backgroundColor: theme.surfaceAlt, color: theme.text, borderColor: theme.border }]}
                placeholder={
                  loadingBrands
                    ? 'Loading brands...'
                    : 'Search or select brand'
                }
                placeholderTextColor={theme.placeholder}
                value={brandSearch}
                editable={!loadingBrands}
                onFocus={() => openDropdown('brand')}
                onChangeText={handleBrandChange}
              />

              <TouchableOpacity
                style={styles.dropdownArrow}
                onPress={() => toggleDropdown('brand')}
                disabled={loadingBrands}>
                {loadingBrands ? (
                  <ActivityIndicator size="small" color="#888888" />
                ) : (
                  <MaterialCommunityIcons
                    name={
                      activeDropdown === 'brand'
                        ? 'chevron-up'
                        : 'chevron-down'
                    }
                    size={24}
                    color={theme.accent}
                  />
                )}
              </TouchableOpacity>
            </View>

            {activeDropdown === 'brand' && (
              <View style={[styles.dropdown, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                {loadingBrands ? (
                  <DropdownLoading text="Loading brands..." />
                ) : brandsError ? (
                  <Text style={[styles.noResults, { color: theme.textSecondary }]}>{brandsError}</Text>
                ) : filteredBrands.length > 0 ? (
                  filteredBrands.map(item => (
                    <TouchableOpacity
                      key={item.id}
                      style={[styles.dropdownItem, { borderBottomColor: theme.border, backgroundColor: theme.surface }]}
                      onPress={() => handleBrandSelect(item)}>
                      <Text style={[styles.dropdownText, { color: theme.text }]}>{item.name}</Text>
                    </TouchableOpacity>
                  ))
                ) : (
                  <View style={[styles.customSuggestionBox, { backgroundColor: theme.surface }]}>
                    <Text style={[styles.noResults, { color: theme.textSecondary }]}>
                      No matching brand
                    </Text>
                    {isFreePlanAtLimit ? (
                      <TouchableOpacity
                        style={[styles.customSuggestionAction, { borderTopColor: theme.border }]}
                        onPress={onUpgradePress}
                      >
                        <Text style={[styles.customSuggestionText, { color: theme.accent }]}>
                          Adding an additional custom vehicle requires Premium. Upgrade Plan →
                        </Text>
                      </TouchableOpacity>
                    ) : (
                      <TouchableOpacity
                        style={[styles.customSuggestionAction, { borderTopColor: theme.border }]}
                        onPress={() =>
                          openCustomVehicleModal?.({
                            brand: brandSearch,
                            model: modelSearch,
                            year: yearSearch,
                          })
                        }
                      >
                        <Text style={[styles.customSuggestionText, { color: theme.accent }]}>
                          {brandSearch?.trim()
                            ? `Add "${brandSearch.trim()}" as a custom vehicle`
                            : 'Add as a custom vehicle'}
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                )}
              </View>
            )}
          </View>

          <Text style={[styles.label, { color: theme.textSecondary }]}>Vehicle Model</Text>

          <View style={styles.dropdownContainer}>
            <View style={styles.inputWrapper}>
              <TextInput
                style={[
                  styles.input,
                  !brandId && !isCustomVehicle && styles.inputDisabled,
                  { backgroundColor: theme.surfaceAlt, color: theme.text },
                ]}
                placeholder={
                  !brandId && !isCustomVehicle
                    ? 'Select a brand first'
                    : loadingModels
                    ? 'Loading models...'
                    : 'Search, select, or enter model'
                }
                placeholderTextColor={theme.placeholder}
                value={modelSearch}
                editable={
                  (Boolean(brandId) || isCustomVehicle) &&
                  !loadingModels
                }
                onChangeText={handleModelChange}
              />

              {brandId && (
                <TouchableOpacity
                  style={styles.dropdownArrow}
                  onPress={() => toggleDropdown('model')}
                  disabled={loadingModels}>
                  {loadingModels ? (
                    <ActivityIndicator size="small" color="#888888" />
                  ) : (
                    <MaterialCommunityIcons
                      name={
                        activeDropdown === 'model'
                          ? 'chevron-up'
                          : 'chevron-down'
                      }
                      size={24}
                      color={theme.accent}
                    />
                  )}
                </TouchableOpacity>
              )}
            </View>

            {activeDropdown === 'model' && brandId && (
              <View style={[styles.dropdown, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                {loadingModels ? (
                  <DropdownLoading text="Loading models..." />
                ) : modelsError ? (
                  <Text style={[styles.noResults, { color: theme.textSecondary }]}>{modelsError}</Text>
                ) : filteredModels.length > 0 ? (
                  filteredModels.map(item => (
                    <TouchableOpacity
                      key={item.id}
                      style={[styles.dropdownItem, { borderBottomColor: theme.border, backgroundColor: theme.surface }]}
                      onPress={() => handleModelSelect(item)}>
                      <Text style={[styles.dropdownText, { color: theme.text }]}>{item.name}</Text>
                    </TouchableOpacity>
                  ))
                ) : (
                  <View style={[styles.customSuggestionBox, { backgroundColor: theme.surface }]}>
                    <Text style={[styles.noResults, { color: theme.textSecondary }]}>
                      No matching model
                    </Text>
                    {isFreePlanAtLimit ? (
                      <TouchableOpacity
                        style={[styles.customSuggestionAction, { borderTopColor: theme.border }]}
                        onPress={onUpgradePress}
                      >
                        <Text style={[styles.customSuggestionText, { color: theme.accent }]}>
                          Adding an additional custom vehicle requires Premium. Upgrade Plan →
                        </Text>
                      </TouchableOpacity>
                    ) : (
                      <TouchableOpacity
                        style={[styles.customSuggestionAction, { borderTopColor: theme.border }]}
                        onPress={() =>
                          openCustomVehicleModal?.({
                            brand: brandSearch,
                            model: modelSearch,
                            year: yearSearch,
                          })
                        }
                      >
                        <Text style={[styles.customSuggestionText, { color: theme.accent }]}>
                          {modelSearch?.trim()
                            ? `Add "${modelSearch.trim()}" as a custom vehicle`
                            : 'Add as a custom vehicle'}
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                )}
              </View>
            )}
          </View>

          <Text style={[styles.label, { color: theme.textSecondary }]}>Vehicle Year</Text>

          <View style={styles.dropdownContainer}>
            <View style={styles.inputWrapper}>
              <TextInput
                style={[
                  styles.input,
                  !modelId && !isCustomVehicle && styles.inputDisabled,
                  { backgroundColor: theme.surfaceAlt, color: theme.text },
                ]}
                placeholder={
                  !modelId && !isCustomVehicle
                    ? 'Select a model first'
                    : loadingYears
                    ? 'Loading years...'
                    : 'Enter or select year'
                }
                placeholderTextColor={theme.placeholder}
                keyboardType="numeric"
                value={yearSearch}
                editable={
                  (Boolean(modelId) || isCustomVehicle) &&
                  !loadingYears
                }
                onChangeText={handleYearChange}
                maxLength={4}
              />

              {modelId && (
                <TouchableOpacity
                  style={styles.dropdownArrow}
                  onPress={() => toggleDropdown('year')}
                  disabled={loadingYears}>
                  {loadingYears ? (
                    <ActivityIndicator size="small" color="#888888" />
                  ) : (
                    <MaterialCommunityIcons
                      name={
                        activeDropdown === 'year'
                          ? 'chevron-up'
                          : 'chevron-down'
                      }
                      size={24}
                      color={theme.accent}
                    />
                  )}
                </TouchableOpacity>
              )}
            </View>

            {activeDropdown === 'year' && modelId && (
              <View style={[styles.dropdown, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                {loadingYears ? (
                  <DropdownLoading text="Loading years..." />
                ) : yearsError ? (
                  <Text style={[styles.noResults, { color: theme.textSecondary }]}>{yearsError}</Text>
                ) : filteredYears.length > 0 ? (
                  filteredYears.slice(0, 10).map(item => (
                    <TouchableOpacity
                      key={item.id}
                      style={[styles.dropdownItem, { borderBottomColor: theme.border, backgroundColor: theme.surface }]}
                      onPress={() => handleYearSelect(item)}>
                      <Text style={[styles.dropdownText, { color: theme.text }]}>{item.year}</Text>
                    </TouchableOpacity>
                  ))
                ) : (
                  <Text style={[styles.noResults, { color: theme.textSecondary }]}>
                    No matching year
                  </Text>
                )}
              </View>
            )}
          </View>

          <Text style={[styles.label, { color: theme.textSecondary }]}>
            Vehicle Identification Number (VIN)
            <Text style={[styles.optional, { color: theme.placeholder }]}>
              {'  '}{isBicycleType ? '(Not required for bicycles)' : '(Optional)'}
            </Text>
          </Text>

          <TextInput
            style={[styles.input, { backgroundColor: theme.surfaceAlt, color: theme.text, borderColor: theme.border }]}
            placeholder={
              isBicycleType
                ? 'Not required for bicycles (optional frame serial)'
                : 'Enter 17-character VIN (Optional)'
            }
            placeholderTextColor={theme.placeholder}
            value={modelNumber}
            onChangeText={setModelNumber}
            autoCapitalize="characters"
            maxLength={isBicycleType ? 32 : 17}
          />

          <VehicleValidationBadge
            validationResult={validationResult}
            loadingValidation={loadingValidation}
          />

          <Pressable
            style={[styles.otherButton, { backgroundColor: theme.surface, borderColor: theme.accent }]}
            onPress={() =>
              openCustomVehicleModal?.({
                brand: brandSearch,
                model: modelSearch,
                year: yearSearch,
              })
            }
            android_ripple={{ color: theme.border }}>
            <Text style={[styles.otherButtonText, { color: theme.text }]}> 
              My vehicle is not listed
            </Text>
          </Pressable>

          {isCustomVehicle && (
            <Text style={[styles.helperText, { color: theme.textSecondary }]}>
              You can now type your brand, model, and year directly above.
            </Text>
          )}

          <Text style={[styles.helperText, { color: theme.textSecondary }]}>
            {isBicycleType
              ? 'Bicycles do not require a 17-character VIN. You may leave this blank.'
              : 'You can find your 17-character Vehicle Identification Number (VIN) on your registration documents or chassis plate (excludes I, O, and Q).'}
          </Text>

          {saveError && (!validationResult || (validationResult.is_valid && validationResult.year_valid !== false)) ? (
            <View style={[styles.saveErrorContainer, { backgroundColor: theme.accentSoft, borderColor: theme.accent }]}>
              <Text style={[styles.saveErrorText, { color: theme.accent }]}>{saveError}</Text>
            </View>
          ) : null}
        </View>
      )}
    </>
  );
};

const VehicleTypeCard = ({ title, description, iconName, selected, onPress }) => {
  const getIconName = name => {
    switch (name) {
      case 'car':
        return 'car';
      case 'motorcycle':
        return 'motorbike';
      case 'bicycle':
        return 'bike';
      default:
        return 'car';
    }
  };

  const { theme } = useTheme();
  const iconColor = selected ? '#FFFFFF' : theme.text;

  return (
    <TouchableOpacity
      style={[
        styles.vehicleCard,
        { backgroundColor: theme.surface, borderColor: theme.border },
        selected && { borderColor: theme.accent, backgroundColor: theme.accentSoft },
      ]}
      onPress={onPress}
      activeOpacity={0.8}>
      <View
        style={[
          styles.iconContainer,
          { backgroundColor: theme.surfaceAlt },
          selected && { backgroundColor: theme.accent },
        ]}>
        <MaterialCommunityIcons
          name={getIconName(iconName)}
          size={36}
          color={iconColor}
        />
      </View>

      <View style={styles.vehicleText}>
        <Text style={[styles.vehicleName, { color: theme.text }]}>{title}</Text>
        <Text style={[styles.vehicleDescription, { color: theme.textSecondary }]}>{description}</Text>
      </View>
    </TouchableOpacity>
  );
};

const DropdownLoading = ({ text }) => {
  const { theme } = useTheme();

  return (
    <View style={styles.dropdownLoading}>
      <ActivityIndicator size="small" color={theme.accent} />
      <Text style={[styles.dropdownLoadingText, { color: theme.textSecondary }]}>{text}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  header: {
    paddingTop: 28,
  },
  step: {
    fontFamily: 'Inter_18pt-SemiBold',
    color: '#FF5D2E',
    fontSize: 11,
    letterSpacing: 1.3,
    marginBottom: 10,
  },
  title: {
    fontFamily: 'Inter_24pt-Bold',
    color: '#F5F5F7',
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -0.9,
  },
  subtitle: {
    fontFamily: 'Inter_18pt-Regular',
    color: '#8E8E98',
    fontSize: 14,
    lineHeight: 21,
    marginTop: 10,
  },
  options: {
    marginTop: 26,
    gap: 12,
  },
  vehicleCard: {
    minHeight: 96,
    borderWidth: 1.5,
    borderColor: 'transparent',
    borderRadius: 20,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
  },
  vehicleCardSelected: {
    borderColor: '#FF5D2E',
  },
  iconContainer: {
    width: 56,
    height: 56,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  iconContainerSelected: {
    backgroundColor: '#FF5D2E',
  },
  vehicleText: {
    flex: 1,
  },
  vehicleName: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 17,
    letterSpacing: -0.3,
  },
  vehicleDescription: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12.5,
    marginTop: 3,
  },
  form: {
    marginTop: 24,
  },
  label: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 10.5,
    letterSpacing: 0.9,
    textTransform: 'uppercase',
    marginBottom: 8,
    marginTop: 18,
  },
  optional: {
    fontFamily: 'Inter_18pt-Regular',
  },
  dropdownContainer: {
    position: 'relative',
    zIndex: 10,
  },
  inputWrapper: {
    position: 'relative',
  },
  input: {
    height: 54,
    borderWidth: 0,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingRight: 48,
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 14.5,
  },
  inputDisabled: {
    opacity: 0.45,
  },
  dropdownArrow: {
    position: 'absolute',
    right: 0,
    top: 0,
    width: 48,
    height: 54,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dropdown: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 16,
    marginTop: 6,
    overflow: 'hidden',
  },
  dropdownItem: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  dropdownText: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 14.5,
  },
  noResults: {
    fontFamily: 'Inter-Regular',
    padding: 16,
    fontSize: 14,
  },
  dropdownLoading: {
    minHeight: 55,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    gap: 10,
  },
  dropdownLoadingText: {
    fontFamily: 'Inter-Regular',
    fontSize: 13,
  },
  loadingContainer: {
    minHeight: 150,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    fontFamily: 'Inter-Regular',
    fontSize: 13,
    marginTop: 12,
  },
  errorContainer: {
    borderRadius: 14,
    padding: 20,
    alignItems: 'center',
  },
  errorText: {
    fontFamily: 'Inter-Regular',
    fontSize: 13,
    textAlign: 'center',
  },
  helperText: {
    fontFamily: 'Inter-Regular',
    fontSize: 11,
    lineHeight: 17,
    marginTop: 8,
  },
  otherButton: {
    marginTop: 16,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#FF5D2E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  otherButtonText: {
    fontFamily: 'Inter-Medium',
    color: '#FF5D2E',
    fontSize: 15,
  },

  saveErrorContainer: {
    borderRadius: 12,
    padding: 14,
    marginTop: 16,
  },

  saveErrorText: {
    fontFamily: 'Inter-Regular',
    color: '#FF5D2E',
    fontSize: 13,
    textAlign: 'center',
  },
  customSuggestionBox: {
    borderRadius: 12,
    overflow: 'hidden',
  },
  customSuggestionAction: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderTopWidth: 1,
    alignItems: 'center',
  },
  customSuggestionText: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 13,
    textAlign: 'center',
  },
});

export default VehicleDetailsSteps;
