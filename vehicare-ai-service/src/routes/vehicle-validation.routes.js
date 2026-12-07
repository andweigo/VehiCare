import { Router } from 'express';
import { z } from 'zod';
import { internalAuthMiddleware } from '../middleware/auth.middleware.js';
import { diagnosisRateLimiter } from '../middleware/rate-limit.middleware.js';
import { validateVehicleExistence } from '../services/vehicle-existence.service.js';
import logger from '../utils/logger.js';

const router = Router();

const vehicleValidationSchema = z.object({
  vehicle_type: z.string().trim().max(100).optional().default('Car'),
  brand: z.string().trim().min(1).max(150),
  model: z.string().trim().min(1).max(150),
  year: z.union([z.number(), z.string()]).nullable().optional(),
  model_number: z.string().trim().max(150).nullable().optional(),
  request_id: z.string().trim().max(100).optional(),
});

router.post('/validate-vehicle', internalAuthMiddleware, diagnosisRateLimiter, async (req, res) => {
  const requestId = req.headers['x-request-id'] || req.body?.request_id || `vehval_${Date.now()}`;

  const parsed = vehicleValidationSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return res.status(422).json({
      success: false,
      status: 'invalid',
      validation: {
        is_valid: false,
        vehicle_exists: false,
        brand_exists: false,
        model_exists: false,
        type_matches: true,
        year_valid: true,
        issue_type: 'invalid_vehicle',
        status: 'invalid',
        confidence: 1.0,
        reason: 'Vehicle type, brand, and model are required for validation.',
      },
    });
  }

  try {
    const validation = await validateVehicleExistence({
      vehicleType: parsed.data.vehicle_type,
      brand: parsed.data.brand,
      model: parsed.data.model,
      year: parsed.data.year ?? null,
      modelNumber: parsed.data.model_number ?? null,
      requestId,
    });

    return res.status(200).json({
      success: true,
      validation,
    });
  } catch (error) {
    logger.warn('AI_VEHICLE_VALIDATION_ERROR', requestId, {
      message: error?.message || String(error),
      code: error?.code || 'UNKNOWN',
    });

    return res.status(503).json({
      success: false,
      status: 'validation_unavailable',
      message: 'Vehicle AI verification is temporarily unavailable.',
    });
  }
});

export default router;
