import { useState } from 'react';

const useCustomVehicleModal = ({
  vehicleType = '',
  brand,
  model,
  year,
  onValidate,
  onSave,
}) => {
  const [visible, setVisible] = useState(false);
  const [customBrand, setCustomBrandState] = useState('');
  const [customModel, setCustomModelState] = useState('');
  const [customYear, setCustomYearState] = useState('');
  const [error, setError] = useState('');
  const [validating, setValidating] = useState(false);
  const [validationFeedback, setValidationFeedback] = useState(null);

  const setCustomBrand = value => {
    setCustomBrandState(value);
    if (error) setError('');
    if (validationFeedback) setValidationFeedback(null);
  };

  const setCustomModel = value => {
    setCustomModelState(value);
    if (error) setError('');
    if (validationFeedback) setValidationFeedback(null);
  };

  const setCustomYear = value => {
    setCustomYearState(String(value || '').replace(/[^0-9]/g, ''));
    if (error) setError('');
    if (validationFeedback) setValidationFeedback(null);
  };

  const openCustomVehicleModal = (prefill = {}) => {
    const nextBrand = typeof prefill?.brand === 'string' ? prefill.brand : brand;
    const nextModel = typeof prefill?.model === 'string' ? prefill.model : model;
    const nextYear = typeof prefill?.year === 'string' ? prefill.year : year;
    setCustomBrandState(nextBrand || '');
    setCustomModelState(nextModel || '');
    setCustomYearState(String(nextYear || '').replace(/[^0-9]/g, ''));
    setError('');
    setValidationFeedback(null);
    setValidating(false);
    setVisible(true);
  };

  const closeCustomVehicleModal = () => {
    if (validating) return;
    setVisible(false);
    setError('');
    setValidationFeedback(null);
  };

  const handleSaveCustomVehicleProfile = async () => {
    if (validating) return;

    const cleanBrand = customBrand.trim();
    const cleanModel = customModel.trim();
    const cleanYear = customYear.trim();

    if (!cleanBrand || !cleanModel || !cleanYear) {
      setValidationFeedback(null);
      setError('Please enter brand, model, and year.');
      return;
    }

    const numericYear = Number(cleanYear);
    const maxYear = new Date().getFullYear() + 1;
    if (!/^\d{4}$/.test(cleanYear) || numericYear < 1900 || numericYear > maxYear) {
      setValidationFeedback(null);
      setError(`Please enter a valid 4-digit year between 1900 and ${maxYear}.`);
      return;
    }

    let validatedResult = null;
    if (typeof onValidate === 'function') {
      try {
        setValidating(true);
        setError('');
        setValidationFeedback(null);

        validatedResult = await onValidate({
          vehicleType: vehicleType || 'Car',
          brand: cleanBrand,
          model: cleanModel,
          year: cleanYear,
          customBrand: cleanBrand,
          customModel: cleanModel,
          customYear: cleanYear,
        });

        const isRejected = Boolean(
          validatedResult &&
            (validatedResult.status === 'invalid' ||
              validatedResult.status === 'invalid_vin' ||
              validatedResult.is_valid === false ||
              validatedResult.vehicle_exists === false ||
              validatedResult.type_matches === false ||
              validatedResult.year_valid === false),
        );

        if (isRejected) {
          setValidationFeedback(validatedResult);
          setError(
            validatedResult.reason ||
              `"${cleanBrand} ${cleanModel}" could not be verified as a real ${vehicleType || 'vehicle'}.`,
          );
          return;
        }
      } catch (validationErr) {
        console.warn('Custom vehicle AI validation check failed:', validationErr);
      } finally {
        setValidating(false);
      }
    }

    try {
      const result = await onSave(cleanBrand, cleanModel, cleanYear, validatedResult);

      if (result === false) {
        return;
      }

      setVisible(false);
      setValidationFeedback(null);
      setError('');
    } catch (saveError) {
      setError(
        saveError?.message ||
          String(saveError) ||
          'Unable to save vehicle. Please try again.',
      );
    }
  };

  return {
    visible,
    customBrand,
    customModel,
    customYear,
    error,
    validating,
    validationFeedback,
    setCustomBrand,
    setCustomModel,
    setCustomYear,
    openCustomVehicleModal,
    closeCustomVehicleModal,
    handleSaveCustomVehicleProfile,
  };
};

export default useCustomVehicleModal;
