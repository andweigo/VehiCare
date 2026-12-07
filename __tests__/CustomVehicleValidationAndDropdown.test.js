import React from 'react';
import renderer, { act } from 'react-test-renderer';
import VehicleDetailsSteps from '../src/components/VehicleDetailsSteps';
import VehicleValidationBadge from '../src/components/VehicleValidationBadge';
import useCustomVehicleModal from '../src/hooks/useCustomVehicleModal';

jest.mock('../src/theme/ThemeContext', () => ({
  useTheme: () => ({
    theme: {
      name: 'dark',
      background: '#0A0A0D',
      surface: '#141419',
      surfaceAlt: '#1C1C22',
      text: '#FFFFFF',
      textSecondary: '#9CA3AF',
      muted: '#71717A',
      border: '#27272A',
      accent: '#FF5D2E',
      accentSoft: 'rgba(255, 93, 46, 0.14)',
      placeholder: '#6B7280',
      subtleFill: '#1C1C22',
      statusBadgeText: '#EF4444',
    },
  }),
}));

const collectText = node => {
  if (!node) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(collectText).join(' ');
  return collectText(node.children || []);
};

describe('Custom Vehicle AI Validation & Instant Dropdown Custom CTA', () => {
  it('immediately shows Add Custom Vehicle CTA on Brand, Model, and Year input when not listed', () => {
    const baseHandlers = {
      handleVehicleTypeSelect: jest.fn(),
      handleBrandChange: jest.fn(),
      handleBrandSelect: jest.fn(),
      handleModelChange: jest.fn(),
      handleModelSelect: jest.fn(),
      handleYearChange: jest.fn(),
      handleYearSelect: jest.fn(),
      openDropdown: jest.fn(),
      toggleDropdown: jest.fn(),
      setModelNumber: jest.fn(),
      openCustomVehicleModal: jest.fn(),
      onUpgradePress: jest.fn(),
    };

    const baseDetails = {
      step: 2,
      vehicleType: 'Motorcycle',
      vehicleTypeId: 2,
      brandId: null,
      modelId: null,
      yearId: null,
      brandSearch: 'CFMoto',
      modelSearch: '',
      yearSearch: '',
      modelNumber: '',
      vehicleTypes: [],
      filteredBrands: [{ id: 1, name: 'Honda' }, { id: 2, name: 'Yamaha' }],
      filteredModels: [],
      filteredYears: [],
      loadingVehicleTypes: false,
      loadingBrands: false,
      loadingModels: false,
      loadingYears: false,
      activeDropdown: 'brand',
      isCustomVehicle: false,
      validationResult: null,
      loadingValidation: false,
      isFreePlanAtLimit: false,
    };

    // 1. Unlisted Brand search -> CTA appears immediately
    let tree;
    act(() => {
      tree = renderer.create(
        <VehicleDetailsSteps vehicleDetails={baseDetails} handlers={baseHandlers} />,
      );
    });
    expect(collectText(tree.toJSON())).toContain('Add "CFMoto" as a custom vehicle');

    // 2. Unlisted Model search (with partial matches still present) -> CTA appears immediately at top
    act(() => {
      tree.update(
        <VehicleDetailsSteps
          vehicleDetails={{
            ...baseDetails,
            brandId: 1,
            brandSearch: 'Honda',
            modelSearch: 'Click 160 Special',
            filteredModels: [{ id: 10, name: 'Click 160' }],
            activeDropdown: 'model',
          }}
          handlers={baseHandlers}
        />,
      );
    });
    expect(collectText(tree.toJSON())).toContain('Add "Honda Click 160 Special" as a custom vehicle');

    // 3. Unlisted Year search -> CTA appears immediately
    act(() => {
      tree.update(
        <VehicleDetailsSteps
          vehicleDetails={{
            ...baseDetails,
            brandId: 1,
            brandSearch: 'Honda',
            modelId: 10,
            modelSearch: 'Click 160',
            yearSearch: '2026',
            filteredYears: [{ id: 99, year: 2023 }],
            activeDropdown: 'year',
          }}
          handlers={baseHandlers}
        />,
      );
    });
    expect(collectText(tree.toJSON())).toContain('Add "2026 Honda Click 160" as a custom vehicle');
  });

  it('validates custom vehicle via AI inside modal and keeps modal open when vehicle does not exist', async () => {
    const onValidate = jest
      .fn()
      .mockResolvedValueOnce({
        is_valid: false,
        vehicle_exists: false,
        brand_exists: true,
        model_exists: false,
        type_matches: true,
        year_valid: true,
        issue_type: 'nonexistent_model',
        status: 'invalid',
        reason: 'Honda does not manufacture a model called "HyperFalcon".',
      })
      .mockResolvedValueOnce({
        is_valid: true,
        vehicle_exists: true,
        brand_exists: true,
        model_exists: true,
        type_matches: true,
        year_valid: true,
        issue_type: 'none',
        status: 'verified',
        reason: 'CFMoto 450SR is a verified motorcycle.',
      });
    const onSave = jest.fn();

    let hook;
    function Harness() {
      hook = useCustomVehicleModal({
        vehicleType: 'Motorcycle',
        brand: '',
        model: '',
        year: '',
        onValidate,
        onSave,
      });
      return null;
    }

    act(() => {
      renderer.create(<Harness />);
    });

    act(() => {
      hook.openCustomVehicleModal({ brand: 'Honda', model: 'HyperFalcon', year: '2023' });
    });
    expect(hook.visible).toBe(true);

    // Non-existent vehicle -> stays open and surfaces AI error
    await act(async () => {
      await hook.handleSaveCustomVehicleProfile();
    });
    expect(onValidate).toHaveBeenCalledTimes(1);
    expect(onSave).not.toHaveBeenCalled();
    expect(hook.visible).toBe(true);
    expect(hook.error).toContain('HyperFalcon');
    expect(hook.validationFeedback?.issue_type).toBe('nonexistent_model');

    // Valid vehicle -> closes modal and calls onSave with pre-validated result
    act(() => {
      hook.setCustomBrand('CFMoto');
      hook.setCustomModel('450SR');
      hook.setCustomYear('2024');
    });
    await act(async () => {
      await hook.handleSaveCustomVehicleProfile();
    });
    expect(onSave).toHaveBeenCalledWith(
      'CFMoto',
      '450SR',
      '2024',
      expect.objectContaining({ status: 'verified', vehicle_exists: true }),
    );
    expect(hook.visible).toBe(false);
  });

  it('renders Vehicle Not Recognized instead of Year Mismatch when vehicle does not exist', () => {
    let tree;
    act(() => {
      tree = renderer.create(
        <VehicleValidationBadge
          loadingValidation={false}
          validationResult={{
            is_valid: false,
            vehicle_exists: false,
            issue_type: 'nonexistent_model',
            status: 'invalid',
            year_valid: true,
            reason: 'Honda does not manufacture a model called "HyperFalcon".',
            suggested_correction: 'Did you mean Honda Civic?',
          }}
        />,
      );
    });

    const rendered = collectText(tree.toJSON());
    expect(rendered).toContain('Vehicle Not Recognized');
    expect(rendered).toContain('Did you mean Honda Civic?');
    expect(rendered).not.toContain('Vehicle / Year Mismatch');
    expect(rendered).not.toContain('Known Production Years');
  });
});
