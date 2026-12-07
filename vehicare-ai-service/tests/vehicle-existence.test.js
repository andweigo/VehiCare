import assert from 'assert';
import {
  detectObviousInvalidInput,
  validateVehicleExistence,
} from '../src/services/vehicle-existence.service.js';
import {
  __setMockCallGemini,
  __resetMockCallGemini,
} from '../src/services/gemini.service.js';

const run = async () => {
  console.log('================================================================');
  console.log('VehiCare AI Service - Custom Vehicle Existence Validator Suite');
  console.log('================================================================');

  // 1. Gibberish / placeholder filter
  assert.ok(detectObviousInvalidInput('asdfghj', 'Civic'), 'Should reject keyboard-mash brand');
  assert.ok(detectObviousInvalidInput('Honda', 'Batmobile'), 'Should reject fictional placeholder model');
  assert.ok(detectObviousInvalidInput('12345', 'ModelX'), 'Should reject numeric-only brand');
  assert.strictEqual(detectObviousInvalidInput('BMW', 'M3'), null, 'Should allow real short acronym BMW');
  assert.strictEqual(detectObviousInvalidInput('KTM', 'Duke 390'), null, 'Should allow real short acronym KTM');
  assert.strictEqual(detectObviousInvalidInput('CFMoto', '450SR'), null, 'Should allow CFMoto 450SR');
  assert.strictEqual(detectObviousInvalidInput('Ford', 'Territory'), null, 'Should allow Ford Territory (top-row QWERTY letters)');
  assert.strictEqual(detectObviousInvalidInput('Isuzu', 'Trooper'), null, 'Should allow Isuzu Trooper (top-row QWERTY letters)');
  assert.strictEqual(detectObviousInvalidInput('Hyundai', 'Porter'), null, 'Should allow Hyundai Porter (top-row QWERTY letters)');
  console.log('[PASS] Deterministic gibberish filter rejects fake inputs and allows real vehicles');

  try {
    // 2. Non-existent model must NEVER blame the year
    __setMockCallGemini(async () => ({
      text: JSON.stringify({
        is_valid: false,
        vehicle_exists: false,
        brand_exists: true,
        model_exists: false,
        type_matches: true,
        year_valid: false, // Even if raw LLM sets year_valid:false, normalizer must not blame year
        issue_type: 'invalid_year',
        status: 'invalid',
        confidence: 0.96,
        production_year_start: 2010,
        production_year_end: 2024,
        suggested_years: [2010, 2024],
        suggested_correction: 'Did you mean Honda Civic?',
        reason: 'Honda does not manufacture a model called "HyperFalcon".',
      }),
      modelUsed: 'mock-gemini',
      fallbackUsed: false,
      durationMs: 12,
    }));

    const fakeResult = await validateVehicleExistence({
      vehicleType: 'Car',
      brand: 'Honda',
      model: 'HyperFalcon',
      year: 2023,
    });
    assert.strictEqual(fakeResult.is_valid, false);
    assert.strictEqual(fakeResult.vehicle_exists, false);
    assert.strictEqual(fakeResult.status, 'invalid');
    assert.strictEqual(fakeResult.issue_type, 'nonexistent_model');
    assert.strictEqual(fakeResult.year_valid, true, 'Must not blame year when model does not exist');
    assert.deepStrictEqual(fakeResult.suggested_years, [], 'Must clear suggested years when vehicle does not exist');
    console.log('[PASS] Non-existent model rejected with vehicle_exists=false and never blames year');

    // 3. Type mismatch
    __setMockCallGemini(async () => ({
      text: JSON.stringify({
        is_valid: false,
        vehicle_exists: true,
        brand_exists: true,
        model_exists: true,
        type_matches: false,
        year_valid: true,
        issue_type: 'type_mismatch',
        status: 'invalid',
        confidence: 0.98,
        reason: 'The Toyota Vios is a Car, not a Motorcycle.',
      }),
      modelUsed: 'mock-gemini',
      fallbackUsed: false,
      durationMs: 10,
    }));

    const typeMismatch = await validateVehicleExistence({
      vehicleType: 'Motorcycle',
      brand: 'Toyota',
      model: 'Vios',
      year: 2022,
    });
    assert.strictEqual(typeMismatch.is_valid, false);
    assert.strictEqual(typeMismatch.type_matches, false);
    assert.strictEqual(typeMismatch.issue_type, 'type_mismatch');
    console.log('[PASS] Vehicle type mismatch detected accurately');

    // 4. Real model with wrong production year
    __setMockCallGemini(async () => ({
      text: JSON.stringify({
        is_valid: false,
        vehicle_exists: true,
        brand_exists: true,
        model_exists: true,
        type_matches: true,
        year_valid: false,
        issue_type: 'invalid_year',
        status: 'invalid',
        confidence: 0.95,
        production_year_start: 2019,
        production_year_end: 2026,
        suggested_years: [2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026],
        reason: 'The Toyota Raize entered production in 2019, so 1995 is not a valid model year.',
      }),
      modelUsed: 'mock-gemini',
      fallbackUsed: false,
      durationMs: 11,
    }));

    const badYear = await validateVehicleExistence({
      vehicleType: 'Car',
      brand: 'Toyota',
      model: 'Raize',
      year: 1995,
    });
    assert.strictEqual(badYear.is_valid, false);
    assert.strictEqual(badYear.vehicle_exists, true);
    assert.strictEqual(badYear.year_valid, false);
    assert.strictEqual(badYear.issue_type, 'invalid_year');
    assert.strictEqual(badYear.production_year_start, 2019);
    console.log('[PASS] Real model with impossible year triggers invalid_year with production bounds');
  } finally {
    __resetMockCallGemini();
  }

  console.log('================================================================');
  console.log('Vehicle Existence Validator Suite: all checks passed');
  console.log('================================================================');
};

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
