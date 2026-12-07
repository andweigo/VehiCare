import rateLimit from 'express-rate-limit';
import config from '../config/env.js';
import logger from '../utils/logger.js';

export const globalBurstLimiter = rateLimit({
  windowMs: 60000,
  max: 180,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    const userId = req.body?.user_context?.id || req.headers['x-user-id'];
    if (userId) return `user_${String(userId).trim()}`;
    const guestUuid = req.body?.user_context?.guest_uuid || req.headers['x-guest-uuid'];
    if (guestUuid) return `guest_${String(guestUuid).trim()}`;
    return req.ip || 'anonymous';
  },
  handler: (req, res) => {
    logger.warn('AI_GLOBAL_RATE_LIMITED', req.headers['x-request-id'] || null, {
      ip: req.ip,
      path: req.path,
    });
    res.status(429).json({
      success: false,
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many requests. Please slow down and try again shortly.',
      },
    });
  },
});

export const diagnosisRateLimiter = rateLimit({
  windowMs: config.rateLimit.windowMs || 60000,
  max: config.rateLimit.maxRequests || 20,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    // Prefer authenticated user ID, then guest UUID, then IP
    const userId = req.body?.user_context?.id;
    if (userId) return `user_${userId}`;
    const guestUuid = req.body?.user_context?.guest_uuid || req.headers['x-guest-uuid'];
    if (guestUuid) return `guest_${String(guestUuid).trim()}`;
    return req.ip || 'anonymous';
  },
  handler: (req, res) => {
    const requestId = req.headers['x-request-id'] || req.body?.request_id || null;
    logger.warn('AI_RATE_LIMITED', requestId, {
      ip: req.ip,
      userId: req.body?.user_context?.id || null,
      windowMs: config.rateLimit.windowMs,
      maxRequests: config.rateLimit.maxRequests,
    });

    res.status(429).json({
      success: false,
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many requests to the AI infrastructure. Please try again shortly.',
      },
    });
  },
});

export const chatRateLimiter = diagnosisRateLimiter;
