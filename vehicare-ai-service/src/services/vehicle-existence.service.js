import { callGemini } from './gemini.service.js';
import logger from '../utils/logger.js';

const PLACEHOLDER_TERMS = new Set([
  'test', 'testing', 'fake', 'asdf', 'asdfg', 'asdfgh', 'qwerty', 'qwert',
  'zxcv', 'zxcvb', 'none', 'null', 'undefined', 'n/a', 'na', 'unknown',
  'sample', 'example', 'dummy', 'foobar', 'foo', 'bar', 'blah', 'random',
  'anything', 'something', 'nothing', 'idk', 'hehe', 'haha', 'lol', 'lmao',
  'batman', 'batmobile', 'spaceship', 'unicorn', 'dragon', 'gundam',
]);

const KEYBOARD_MASH_PATTERNS = [
  /^(.)\1{2,}$/i, // "aaa", "1111", "xxxx"
  /^[qwertyuiop]{6,}$/i,
  /^[asdfghjkl]{5,}$/i,
  /^[zxcvbnm]{5,}$/i,
];

const KNOWN_SHORT_BRANDS = new Set([
  'mg', 'vw', 'gm', 'ktm', 'bmw', 'kia', 'byd', 'gac', 'gmc', 'sym',
  'tvs', 'jac', 'jmc', 'faw', 'ram', 'man', 'daf', 'maz', 'uaz', 'gaz',
  'bmc', 'bmx', 'gt', 'bh', 'kt',
]);

/**
 * Fast deterministic check to reject obvious gibberish or placeholder vehicle entries
 * before even calling the AI model.
 */
export const detectObviousInvalidInput = (brand = '', model = '') => {
  const cleanBrand = String(brand || '').trim();
  const cleanModel = String(model || '').trim();
  const lowerBrand = cleanBrand.toLowerCase();
  const lowerModel = cleanModel.toLowerCase();

  if (cleanBrand.length < 2) {
    return {
      issue_type: 'nonexistent_brand',
      reason: `"${cleanBrand || brand}" is not a recognized vehicle brand. Please enter a real manufacturer name.`,
    };
  }

  if (cleanModel.length < 1) {
    return {
      issue_type: 'nonexistent_model',
      reason: 'Please enter a real vehicle model name.',
    };
  }

  // Brand cannot be purely numeric or symbols
  if (/^[\d\W_]+$/.test(cleanBrand)) {
    return {
      issue_type: 'gibberish',
      reason: `"${cleanBrand}" is not a valid vehicle brand. Please enter a real manufacturer name.`,
    };
  }

  // Model cannot be purely symbols
  if (/^[\W_]+$/.test(cleanModel)) {
    return {
      issue_type: 'gibberish',
      reason: `"${cleanModel}" is not a valid vehicle model name.`,
    };
  }

  // Placeholder / joke inputs
  if (PLACEHOLDER_TERMS.has(lowerBrand) || PLACEHOLDER_TERMS.has(lowerModel)) {
    return {
      issue_type: 'gibberish',
      reason: `"${cleanBrand} ${cleanModel}" does not appear to be a real vehicle. Please enter an actual manufacturer and model.`,
    };
  }

  // Repeated characters / keyboard mash
  const compactBrand = lowerBrand.replace(/[\s-]+/g, '');
  const compactModel = lowerModel.replace(/[\s-]+/g, '');
  for (const rx of KEYBOARD_MASH_PATTERNS) {
    if (!KNOWN_SHORT_BRANDS.has(compactBrand) && rx.test(compactBrand)) {
      return {
        issue_type: 'gibberish',
        reason: `"${cleanBrand}" does not appear to be a real vehicle brand. Please check the spelling.`,
      };
    }
    if (compactModel.length >= 4 && rx.test(compactModel)) {
      return {
        issue_type: 'gibberish',
        reason: `"${cleanModel}" does not appear to be a real vehicle model. Please check the spelling.`,
      };
    }
  }

  // Long consonant-only mash in brand (excluding known acronyms)
  if (
    compactBrand.length >= 6 &&
    /^[bcdfghjklmnpqrstvwxz]+$/i.test(compactBrand) &&
    !KNOWN_SHORT_BRANDS.has(compactBrand)
  ) {
    return {
      issue_type: 'gibberish',
      reason: `"${cleanBrand}" does not appear to be a real vehicle manufacturer. Please check the spelling.`,
    };
  }

  return null;
};

export const buildVehicleExistencePrompt = ({
  vehicleType,
  brand,
  model,
  year = null,
  modelNumber = null,
}) => {
  const currentYear = new Date().getFullYear();
  const yearLine = year !== null && year !== undefined && String(year).trim() !== ''
    ? `Requested Year: ${year}`
    : 'Requested Year: Not specified';
  const vinLine = modelNumber ? `Model Number / VIN: ${modelNumber}` : '';

  return `You are Revy's strict automotive, motorcycle, and bicycle registry fact-checker.

Verify whether the following vehicle ACTUALLY EXISTS in the real world (including global, Asian, and Southeast Asian / Philippine market models such as Toyota Vios/Wigo/Innova/Fortuner, Mitsubishi Mirage/Montero/Xpander, Honda Click/Beat/PCX/ADV/Wave/XRM/TMX, Yamaha Mio/NMAX/Aerox/Sniper, Suzuki Raider/Smash/Burgman, Kawasaki Barako/Rouser, Rusi, Motorstar, Racal, Skygo, CFMoto, SYM, Kymco, Geely, Chery, BYD, MG, Foton, Trinx, Sunpeed, Mountainpeak, Giant, Trek, Specialized, etc.).

INPUT TO VERIFY:
Vehicle Type: ${vehicleType}
Brand: ${brand}
Model: ${model}
${yearLine}
${vinLine}
Current Calendar Year: ${currentYear}

STRICT VALIDATION RULES:
1. FIRST check if the input is gibberish, fictional, a joke, or a made-up name. If so:
   - is_valid = false, vehicle_exists = false, status = "invalid", issue_type = "gibberish"
2. SECOND check if the BRAND exists as a real manufacturer for vehicles. If not:
   - is_valid = false, vehicle_exists = false, brand_exists = false, model_exists = false, status = "invalid", issue_type = "nonexistent_brand"
3. THIRD check if the MODEL actually exists under THAT SPECIFIC BRAND:
   - If the model belongs to a DIFFERENT brand (e.g., "Toyota Civic" or "Honda Vios" or "Yamaha Click"):
     - is_valid = false, vehicle_exists = false, brand_exists = true, model_exists = false, status = "invalid", issue_type = "brand_model_mismatch", suggested_correction = "Did you mean <Correct Brand> <Model>?"
   - If the model does NOT exist at all (e.g., "Honda Batmobile", "Toyota Cyber9000", "Yamaha SuperFake"):
     - is_valid = false, vehicle_exists = false, brand_exists = true, model_exists = false, status = "invalid", issue_type = "nonexistent_model"
4. FOURTH check if the VEHICLE TYPE matches the real vehicle (e.g., "Toyota Vios" is a Car, NOT a Motorcycle or Bicycle; "Honda Click 125" is a Motorcycle, NOT a Car; "Giant Talon" is a Bicycle, NOT a Car or Motorcycle):
   - If the type clearly contradicts the real vehicle:
     - is_valid = false, vehicle_exists = true, brand_exists = true, model_exists = true, type_matches = false, status = "invalid", issue_type = "type_mismatch"
5. FIFTH — ONLY IF vehicle_exists = true AND type_matches = true AND Requested Year is provided — check whether Requested Year is within the model's real-world production years (allow +1 year for next-model-year releases):
   - If the requested year is impossible for this model (e.g., 1995 Tesla Model 3, 2005 Toyota Raize, 1980 Yamaha NMAX):
     - is_valid = false, vehicle_exists = true, brand_exists = true, model_exists = true, type_matches = true, year_valid = false, status = "invalid", issue_type = "invalid_year"
     - Provide production_year_start, production_year_end, and suggested_years.
6. CRITICAL RULE: NEVER blame the year or return production years when vehicle_exists is false! If the vehicle does not exist, set production_year_start = null, production_year_end = null, suggested_years = [], and clearly state in "reason" that the brand or model does not exist.
7. Accept real minor spelling/trim variations (e.g. "NMAX 155", "Click 125i", "Vios 1.3 XE", "Civic RS", "Mio i 125") as verified / likely_valid.
8. Only use status "uncertain" for obscure/boutique regional models where you genuinely cannot confirm existence; NEVER mark obvious fake or mismatched vehicles as valid or uncertain.

Return ONLY valid raw JSON with this exact structure (no markdown fences, no commentary):
{
  "is_valid": true,
  "vehicle_exists": true,
  "brand_exists": true,
  "model_exists": true,
  "type_matches": true,
  "year_valid": true,
  "issue_type": "none",
  "status": "verified",
  "confidence": 0.95,
  "production_year_start": 2015,
  "production_year_end": ${currentYear},
  "suggested_years": [2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026],
  "suggested_correction": null,
  "reason": "The Toyota Vios is a verified production car model."
}`;
};

const extractJsonObject = (rawText) => {
  if (!rawText || typeof rawText !== 'string') return null;
  let clean = rawText.trim();
  clean = clean.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  if (!clean.startsWith('{') || !clean.endsWith('}')) {
    const start = clean.indexOf('{');
    const end = clean.lastIndexOf('}');
    if (start !== -1 && end > start) {
      clean = clean.slice(start, end + 1);
    }
  }
  try {
    const parsed = JSON.parse(clean);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
};

export const normalizeVehicleValidationResponse = (raw, { vehicleType, brand, model, year }) => {
  const numericYear = year !== null && year !== undefined && /^\d{4}$/.test(String(year).trim())
    ? Number(String(year).trim())
    : null;

  const allowedStatuses = new Set(['verified', 'likely_valid', 'invalid', 'uncertain']);
  let status = String(raw?.status || 'uncertain').trim().toLowerCase();
  if (!allowedStatuses.has(status)) {
    status = raw?.is_valid === false ? 'invalid' : 'uncertain';
  }

  const brandExists = raw?.brand_exists !== undefined ? Boolean(raw.brand_exists) : status !== 'invalid';
  const modelExists = raw?.model_exists !== undefined ? Boolean(raw.model_exists) : status !== 'invalid';
  const vehicleExists = raw?.vehicle_exists !== undefined
    ? Boolean(raw.vehicle_exists)
    : (brandExists && modelExists && status !== 'invalid');
  const typeMatches = raw?.type_matches !== undefined ? Boolean(raw.type_matches) : true;

  let issueType = String(raw?.issue_type || 'none').trim().toLowerCase();

  let suggestedYears = Array.isArray(raw?.suggested_years)
    ? raw.suggested_years
        .map((y) => Number(y))
        .filter((y) => Number.isInteger(y) && y >= 1900 && y <= new Date().getFullYear() + 2)
    : [];

  let prodStart = Number.isInteger(Number(raw?.production_year_start)) && Number(raw?.production_year_start) >= 1900
    ? Number(raw.production_year_start)
    : (suggestedYears.length ? Math.min(...suggestedYears) : null);
  let prodEnd = Number.isInteger(Number(raw?.production_year_end)) && Number(raw?.production_year_end) >= 1900
    ? Number(raw.production_year_end)
    : (suggestedYears.length ? Math.max(...suggestedYears) : null);

  let yearValid = raw?.year_valid !== undefined ? Boolean(raw.year_valid) : true;

  // Never blame the year when the vehicle itself does not exist or type doesn't match
  if (!vehicleExists || !brandExists || !modelExists) {
    status = 'invalid';
    suggestedYears = [];
    prodStart = null;
    prodEnd = null;
    yearValid = true;
    if (issueType === 'none' || issueType === 'invalid_year') {
      issueType = !brandExists ? 'nonexistent_brand' : 'nonexistent_model';
    }
  } else if (!typeMatches) {
    status = 'invalid';
    issueType = 'type_mismatch';
  } else if (numericYear !== null) {
    if (suggestedYears.length > 0 && !suggestedYears.includes(numericYear)) {
      if (prodStart && prodEnd && (numericYear < prodStart || numericYear > prodEnd)) {
        yearValid = false;
      } else if (!prodStart || !prodEnd) {
        yearValid = false;
      }
    } else if (prodStart && prodEnd && (numericYear < prodStart || numericYear > prodEnd + 1)) {
      yearValid = false;
    }

    if (!yearValid) {
      status = 'invalid';
      issueType = 'invalid_year';
    }
  }

  const isValid = Boolean(
    raw?.is_valid !== false &&
    vehicleExists &&
    brandExists &&
    modelExists &&
    typeMatches &&
    yearValid &&
    status !== 'invalid'
  );

  if (!isValid && status !== 'uncertain') {
    status = 'invalid';
  }

  let reason = typeof raw?.reason === 'string' && raw.reason.trim() ? raw.reason.trim() : '';
  if (!reason) {
    if (!brandExists) {
      reason = `"${brand}" is not a recognized ${vehicleType.toLowerCase()} manufacturer.`;
    } else if (!modelExists || !vehicleExists) {
      reason = `"${brand} ${model}" was not found as a real production vehicle model.`;
    } else if (!typeMatches) {
      reason = `"${brand} ${model}" does not match the selected vehicle type (${vehicleType}).`;
    } else if (!yearValid) {
      reason = `The model year ${numericYear} does not match the known production years for ${brand} ${model}.`;
    } else {
      reason = 'Vehicle verified.';
    }
  }

  return {
    is_valid: isValid,
    vehicle_exists: vehicleExists,
    brand_exists: brandExists,
    model_exists: modelExists,
    type_matches: typeMatches,
    year_valid: yearValid,
    issue_type: isValid ? 'none' : issueType,
    status,
    confidence: Number.isFinite(Number(raw?.confidence))
      ? Math.max(0, Math.min(1, Number(raw.confidence)))
      : (isValid ? 0.9 : 0.92),
    vehicle_type: vehicleType,
    brand,
    model,
    requested_year: numericYear,
    production_year_start: prodStart,
    production_year_end: prodEnd,
    suggested_years: suggestedYears,
    suggested_correction:
      typeof raw?.suggested_correction === 'string' && raw.suggested_correction.trim()
        ? raw.suggested_correction.trim()
        : null,
    reason,
  };
};

export const validateVehicleExistence = async ({
  vehicleType = 'Car',
  brand = '',
  model = '',
  year = null,
  modelNumber = null,
  requestId = null,
}) => {
  const cleanType = String(vehicleType || 'Car').trim() || 'Car';
  const cleanBrand = String(brand || '').trim();
  const cleanModel = String(model || '').trim();
  const numericYear = year !== null && year !== undefined && /^\d{4}$/.test(String(year).trim())
    ? Number(String(year).trim())
    : null;

  if (!cleanBrand || !cleanModel) {
    return {
      is_valid: false,
      vehicle_exists: false,
      brand_exists: Boolean(cleanBrand),
      model_exists: Boolean(cleanModel),
      type_matches: true,
      year_valid: true,
      issue_type: !cleanBrand ? 'nonexistent_brand' : 'nonexistent_model',
      status: 'invalid',
      confidence: 1.0,
      vehicle_type: cleanType,
      brand: cleanBrand,
      model: cleanModel,
      requested_year: numericYear,
      production_year_start: null,
      production_year_end: null,
      suggested_years: [],
      suggested_correction: null,
      reason: 'Vehicle brand and model are required.',
    };
  }

  const obviousFailure = detectObviousInvalidInput(cleanBrand, cleanModel);
  if (obviousFailure) {
    return {
      is_valid: false,
      vehicle_exists: false,
      brand_exists: obviousFailure.issue_type !== 'nonexistent_brand' && obviousFailure.issue_type !== 'gibberish',
      model_exists: false,
      type_matches: true,
      year_valid: true,
      issue_type: obviousFailure.issue_type,
      status: 'invalid',
      confidence: 0.99,
      vehicle_type: cleanType,
      brand: cleanBrand,
      model: cleanModel,
      requested_year: numericYear,
      production_year_start: null,
      production_year_end: null,
      suggested_years: [],
      suggested_correction: null,
      reason: obviousFailure.reason,
    };
  }

  const prompt = buildVehicleExistencePrompt({
    vehicleType: cleanType,
    brand: cleanBrand,
    model: cleanModel,
    year: numericYear,
    modelNumber,
  });

  const geminiResult = await callGemini({
    prompt,
    requestId: requestId || `vehval_${Date.now()}`,
    requestType: 'conversation',
    inputType: 'text',
    analysisDepth: 'quick',
    totalBudgetMs: 14000,
  });

  const parsed = extractJsonObject(geminiResult?.text);
  if (!parsed) {
    logger.warn('AI_VEHICLE_VALIDATION_PARSE_FAILED', requestId, {
      brand: cleanBrand,
      model: cleanModel,
    });
    return {
      is_valid: true,
      vehicle_exists: true,
      brand_exists: true,
      model_exists: true,
      type_matches: true,
      year_valid: true,
      issue_type: 'none',
      status: 'validation_unavailable',
      confidence: 0.5,
      vehicle_type: cleanType,
      brand: cleanBrand,
      model: cleanModel,
      requested_year: numericYear,
      production_year_start: null,
      production_year_end: null,
      suggested_years: [],
      suggested_correction: null,
      reason: 'Vehicle verification could not parse AI response.',
    };
  }

  return normalizeVehicleValidationResponse(parsed, {
    vehicleType: cleanType,
    brand: cleanBrand,
    model: cleanModel,
    year: numericYear,
  });
};
