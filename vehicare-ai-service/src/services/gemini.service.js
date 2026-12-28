import fs from 'fs';
import os from 'os';
import path from 'path';
import config from '../config/env.js';
import { getGeminiClient } from '../config/gemini.js';
import logger from '../utils/logger.js';

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const modelCooldowns = new Map();
const MAX_RETRIES = Math.max(0, Math.min(3, config.gemini.maxRetries || 0));

const makeError = (code, message, statusCode, retryable = false, cause = null) => {
  const error = new Error(message, cause ? { cause } : undefined);
  error.code = code;
  error.statusCode = statusCode;
  error.retryable = retryable;
  return error;
};

export const sanitizeErrorMessage = (msg) => {
  if (!msg) return 'Unknown error';
  let cleaned = String(msg)
    .replace(/AIza[0-9A-Za-z_-]{25,45}/g, '[REDACTED_API_KEY]')
    .replace(/Bearer\s+[A-Za-z0-9._~+/-]+=*/gi, 'Bearer [REDACTED_TOKEN]')
    .replace(/key=[^&\s]+/gi, 'key=[REDACTED]');

  if (cleaned.startsWith('{') && cleaned.endsWith('}')) {
    try {
      const parsed = JSON.parse(cleaned);
      if (parsed?.error?.message) {
        cleaned = parsed.error.message;
      }
    } catch {}
  }

  const lower = cleaned.toLowerCase();
  if (lower.includes('api key not valid') || lower.includes('api_key_invalid')) {
    return 'Invalid Gemini API key configuration.';
  }
  if (lower.includes('quota exceeded') || lower.includes('resource_exhausted')) {
    return 'Gemini API quota exceeded for this model.';
  }
  if (lower.includes('high demand') || lower.includes('spikes in demand')) {
    return 'Gemini model is currently experiencing high demand.';
  }
  if (lower.includes('timed out') || lower.includes('deadline_exceeded')) {
    return 'Gemini request timed out.';
  }

  return cleaned.length > 200 ? `${cleaned.slice(0, 197)}...` : cleaned;
};

export const extractGeminiErrorInfo = (error) => {
  let status = Number(error?.status || error?.statusCode || 0);
  let code = error?.code || null;
  let rawMessage = typeof error?.message === 'string' ? error.message : String(error || '');
  let retryDelayMs = null;
  let details = null;

  if (rawMessage.startsWith('{') && rawMessage.endsWith('}')) {
    try {
      const parsed = JSON.parse(rawMessage);
      if (parsed?.error) {
        status = Number(parsed.error.code || status || 0);
        code = parsed.error.status || code;
        if (parsed.error.message) rawMessage = parsed.error.message;
        details = parsed.error.details || null;
      }
    } catch {}
  }

  if (Array.isArray(details)) {
    const retryInfo = details.find(
      (d) => d?.['@type']?.includes('RetryInfo') || d?.retryDelay !== undefined
    );
    if (retryInfo?.retryDelay) {
      if (typeof retryInfo.retryDelay === 'string') {
        const match = retryInfo.retryDelay.match(/^([\d.]+)\s*s$/i);
        if (match) {
          retryDelayMs = Math.round(parseFloat(match[1]) * 1000);
        }
      } else if (typeof retryInfo.retryDelay === 'number') {
        retryDelayMs = Math.round(retryInfo.retryDelay * 1000);
      } else if (typeof retryInfo.retryDelay === 'object' && retryInfo.retryDelay.seconds) {
        retryDelayMs = (Number(retryInfo.retryDelay.seconds) || 0) * 1000;
      }
    }
  }

  const retryHeader = error?.response?.headers?.get?.('retry-after') || error?.headers?.['retry-after'];
  if (retryHeader && retryDelayMs === null) {
    const parsedHeader = Number(retryHeader);
    if (!isNaN(parsedHeader)) {
      retryDelayMs = parsedHeader * 1000;
    }
  }

  const lowerMsg = rawMessage.toLowerCase();
  const lowerCode = String(code || '').toLowerCase();

  const isRateLimit = status === 429 || lowerCode.includes('resource_exhausted') || lowerMsg.includes('resource_exhausted') || lowerMsg.includes('quota exceeded') || lowerMsg.includes('rate limit');
  const isOverloaded = status === 503 || lowerCode.includes('unavailable') || lowerMsg.includes('high demand') || lowerMsg.includes('temporarily unavailable') || lowerMsg.includes('overloaded');
  const isTimeout = status === 504 || status === 408 || lowerCode.includes('deadline_exceeded') || lowerCode.includes('gemini_timeout') || lowerCode.includes('etimedout') || lowerMsg.includes('timed out');
  const isModelNotFound = status === 404 || lowerCode.includes('not_found') || lowerMsg.includes('not found') || lowerMsg.includes('no longer available');
  const isKeyError = lowerMsg.includes('api key not valid') || lowerMsg.includes('api_key_invalid') || lowerCode.includes('api_key_invalid');
  const isAuthOrClient = !isModelNotFound && (status === 401 || status === 403 || isKeyError || lowerCode.includes('permission_denied') || lowerCode.includes('unauthenticated'));
  const isInvalidArgument = !isAuthOrClient && !isModelNotFound && (status === 400 || lowerCode.includes('invalid_argument'));

  const isTransient = isRateLimit || isOverloaded || isTimeout || status === 500 || status === 502 || ['econnreset', 'eai_again', 'enotfound'].includes(lowerCode);

  return {
    status: status || (isRateLimit ? 429 : isOverloaded ? 503 : isTimeout ? 504 : 500),
    code: code || (isRateLimit ? 'RESOURCE_EXHAUSTED' : isOverloaded ? 'UNAVAILABLE' : isTimeout ? 'DEADLINE_EXCEEDED' : 'UNKNOWN'),
    message: sanitizeErrorMessage(rawMessage),
    retryDelayMs,
    isRateLimit,
    isOverloaded,
    isTimeout,
    isModelNotFound,
    isAuthOrClient,
    isInvalidArgument,
    isTransient,
  };
};

const getStatusCode = (error) => {
  return extractGeminiErrorInfo(error).status;
};

const isTransientError = (error) => {
  return extractGeminiErrorInfo(error).isTransient;
};

const isModelUnavailableError = (error) => {
  return extractGeminiErrorInfo(error).isModelNotFound;
};

export const isModelInCooldown = (modelName) => {
  const expiry = modelCooldowns.get(modelName);
  if (!expiry) return false;
  if (Date.now() > expiry) {
    modelCooldowns.delete(modelName);
    return false;
  }
  return true;
};

export const getModelCooldownExpiry = (modelName) => {
  const expiry = modelCooldowns.get(modelName);
  if (!expiry) return 0;
  if (Date.now() > expiry) {
    modelCooldowns.delete(modelName);
    return 0;
  }
  return expiry;
};

export const triggerModelCooldown = (modelName, requestId, reason = 'TRANSIENT', customDurationMs = null) => {
  let durationMs;
  if (reason === 'QUOTA_EXHAUSTED') {
    // Respect provider retry delay up to 24h; default to 10 minutes if provider didn't specify delay
    const defaultQuotaCooldown = Math.max(config.cooldownMs || 15000, 600000);
    durationMs = typeof customDurationMs === 'number'
      ? Math.min(customDurationMs, 86400000)
      : defaultQuotaCooldown;
  } else {
    // For transient timeouts/overload, cap cooldown at 5 minutes
    durationMs = typeof customDurationMs === 'number'
      ? Math.min(customDurationMs, 300000)
      : (config.cooldownMs || 15000);
  }
  modelCooldowns.set(modelName, Date.now() + durationMs);
  logger.warn('AI_MODEL_COOLDOWN', requestId, { model: modelName, reason, cooldownMs: durationMs });
};

export const clearModelCooldown = (modelName) => modelCooldowns.delete(modelName);

export const clearAllModelCooldowns = () => modelCooldowns.clear();

const inferMediaType = (inputType, mimeType) => {
  const expectedType = inputType === 'voice' || inputType === 'audio'
    ? 'audio'
    : ['image', 'video'].includes(inputType)
      ? inputType
      : null;
  const mimeTypeKind = mimeType.startsWith('image/')
    ? 'image'
    : mimeType.startsWith('audio/')
      ? 'audio'
      : mimeType.startsWith('video/')
        ? 'video'
        : null;

  if (expectedType && mimeTypeKind && expectedType !== mimeTypeKind) {
    throw makeError('UNSUPPORTED_MEDIA_TYPE', `The uploaded media does not match the declared ${inputType} input type.`, 415);
  }
  return expectedType || mimeTypeKind || inputType;
};

const hasValidMediaSignature = (mediaType, mimeType, bytes) => {
  if (!bytes || bytes.length < 4) return false;
  const ascii = (start, end) => bytes.toString('ascii', start, end);
  const isFtyp = bytes.length >= 8 && ascii(4, 8) === 'ftyp';

  if (mimeType === 'image/jpeg') return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (mimeType === 'image/png') return bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  if (mimeType === 'image/webp') return bytes.length >= 12 && ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP';
  if (mimeType === 'image/heic' || mimeType === 'image/heif') {
    return isFtyp && ['heic', 'heif', 'heix', 'hevc', 'hevx', 'mif1', 'msf1'].includes(ascii(8, 12));
  }
  if (mediaType === 'video') return isFtyp;

  const isAac = bytes.length >= 2 && bytes[0] === 0xff && (bytes[1] & 0xf6) === 0xf0;
  const isMp3 = (bytes.length >= 3 && ascii(0, 3) === 'ID3') || (bytes.length >= 2 && bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0);
  const isWav = bytes.length >= 12 && ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WAVE';
  const isOgg = bytes.length >= 4 && ascii(0, 4) === 'OggS';
  const isWebm = bytes.length >= 4 && bytes.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]));
  const isAmr = bytes.length >= 6 && ascii(0, 6) === '#!AMR\n';

  if (mediaType === 'audio') {
    return isFtyp || isAac || isMp3 || isWav || isOgg || isWebm || isAmr;
  }
  return false;
};

export const isValidBase64 = (str) => {
  if (typeof str !== 'string' || str.length === 0 || str.length % 4 !== 0) {
    return false;
  }
  return /^[A-Za-z0-9+/]+={0,2}$/.test(str);
};

export const validateAndDecodeMedia = (mediaBase64, inputType, mediaMime) => {
  const declaredMimeType = String(mediaMime || '').trim().toLowerCase();
  const mimeAliases = {
    'audio/m4a': 'audio/mp4',
    'audio/mp3': 'audio/mpeg',
    'audio/x-m4a': 'audio/mp4',
    'image/jpg': 'image/jpeg',
  };
  const mimeType = mimeAliases[declaredMimeType] || declaredMimeType;
  const mediaType = inferMediaType(inputType, mimeType);
  const supportedMimes = {
    image: ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'],
    audio: ['audio/aac', 'audio/amr', 'audio/3gpp', 'audio/mp4', 'audio/mpeg', 'audio/ogg', 'audio/wav', 'audio/webm', 'audio/x-aac', 'audio/x-wav'],
    video: ['video/3gpp', 'video/mp4', 'video/quicktime', 'video/x-m4v'],
  };

  if (!supportedMimes[mediaType] || !supportedMimes[mediaType].includes(mimeType)) {
    throw makeError('UNSUPPORTED_MEDIA_TYPE', `The ${mediaType || 'uploaded'} media format is not supported.`, 415);
  }

  const cleanBase64 = String(mediaBase64)
    .replace(/^data:[^;]+;base64,/i, '')
    .trim();

  if (!cleanBase64 || !isValidBase64(cleanBase64)) {
    throw makeError('INVALID_MEDIA', 'The uploaded media is empty or unreadable.', 400);
  }

  let bytes;
  try {
    bytes = Buffer.from(cleanBase64, 'base64');
  } catch (error) {
    if (error instanceof RangeError) {
      throw makeError('MEDIA_TOO_LARGE', 'The uploaded media exceeds the supported memory limit.', 413, false, error);
    }
    throw makeError('INVALID_MEDIA', 'The uploaded media could not be decoded.', 400, false, error);
  }
  if (!bytes.length || !hasValidMediaSignature(mediaType, mimeType, bytes)) {
    throw makeError('INVALID_MEDIA', 'The uploaded media content is unreadable or does not match its declared format.', 400);
  }

  return {
    mediaType,
    mimeType,
    cleanBase64,
    bytes,
  };
};

const withTimeout = async (operation, timeoutMs, code, message, externalSignal = null) => {
  const controller = new AbortController();
  let timedOut = false;
  let settled = false;
  let timeoutId;

  let abortListener = null;
  let abortPromise = null;
  if (externalSignal) {
    if (externalSignal.aborted) {
      throw makeError('CLIENT_CANCELLED', 'Client cancelled the request.', 499, false);
    }
    abortPromise = new Promise((_, reject) => {
      abortListener = () => {
        if (settled) return;
        settled = true;
        controller.abort();
        reject(makeError('CLIENT_CANCELLED', 'Client cancelled the request.', 499, false));
      };
      externalSignal.addEventListener('abort', abortListener, { once: true });
    });
  }

  const timeoutPromise = new Promise((_, reject) => {
    timeoutId = setTimeout(() => {
      if (settled) return;
      settled = true;
      timedOut = true;
      controller.abort();
      reject(makeError(code, message, 504, true));
    }, timeoutMs);
  });

  const guardedOperation = Promise.resolve()
    .then(() => operation(controller.signal))
    .then((result) => {
      if (settled || timedOut) {
        throw makeError(code, message, 504, true);
      }
      settled = true;
      return result;
    });

  const racers = abortPromise
    ? [guardedOperation, timeoutPromise, abortPromise]
    : [guardedOperation, timeoutPromise];

  try {
    return await Promise.race(racers);
  } catch (error) {
    if (externalSignal?.aborted) {
      throw makeError('CLIENT_CANCELLED', 'Client cancelled the request.', 499, false);
    }
    if (timedOut) {
      throw makeError(code, message, 504, true, error);
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
    if (abortListener && externalSignal) {
      externalSignal.removeEventListener('abort', abortListener);
    }
  }
};

export const resolveTotalBudgetMs = (inputType = 'text', hasMedia = false) => {
  const normalizedType = String(inputType || 'text').toLowerCase();
  const totalTimeouts = config.gemini.totalTimeouts || {};
  if (hasMedia || ['image', 'voice', 'audio', 'video'].includes(normalizedType)) {
    if (normalizedType === 'video') return totalTimeouts.video || 75000;
    if (normalizedType === 'voice' || normalizedType === 'audio') return totalTimeouts.audio || 60000;
    if (normalizedType === 'image') return totalTimeouts.image || 42000;
  }
  return totalTimeouts.text || config.gemini.totalTimeoutMs || 28000;
};

const classifyFailureCategory = (errInfo, normalizedError) => {
  if (errInfo?.isTimeout || normalizedError?.code === 'GEMINI_TIMEOUT') return 'timeout';
  if (errInfo?.isRateLimit || normalizedError?.code === 'GEMINI_RATE_LIMIT') return 'quota';
  if (errInfo?.isOverloaded || normalizedError?.code === 'GEMINI_OVERLOADED') return 'overload';
  if (errInfo?.isAuthOrClient || normalizedError?.code === 'GEMINI_AUTH_ERROR') return 'auth';
  if (errInfo?.isInvalidArgument || normalizedError?.code === 'GEMINI_INVALID_ARGUMENT') return 'invalid_argument';
  if (errInfo?.isModelNotFound || normalizedError?.code === 'GEMINI_MODEL_UNAVAILABLE') return 'model_not_found';
  if (errInfo?.isTransient) return 'transient';
  return 'unknown';
};

const uploadMedia = async ({ ai, bytes, mimeType, mediaType, requestId, requestDeadline, clientSignal = null }) => {
  const uploadStartedAt = Date.now();
  const remainingForMediaMs = requestDeadline
    ? Math.max(5000, requestDeadline - Date.now() - 8000)
    : config.gemini.mediaProcessingTimeoutMs;
  const uploadTimeoutMs = Math.min(config.gemini.mediaProcessingTimeoutMs, remainingForMediaMs);
  const ext = mimeType.includes('/') ? mimeType.split('/')[1].replace(/[^a-zA-Z0-9]/g, '') : 'tmp';
  const safeRequestId = String(requestId || Date.now()).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  const tempFilePath = path.join(os.tmpdir(), `vehicare_${safeRequestId}_${Math.random().toString(36).slice(2, 8)}.${ext}`);

  let uploadedFile;
  try {
    await fs.promises.writeFile(tempFilePath, bytes);
    uploadedFile = await withTimeout(
      (abortSignal) => ai.files.upload({
        file: tempFilePath,
        config: {
          mimeType,
          displayName: `vehicare-${mediaType}-${requestId}`,
          abortSignal,
        },
      }),
      uploadTimeoutMs,
      'MEDIA_UPLOAD_TIMEOUT',
      'Gemini did not accept the uploaded media before the upload timed out.',
      clientSignal,
    );
  } catch (error) {
    logger.warn('AI_MEDIA_UPLOAD_FAILED', requestId, {
      mediaType,
      mimeType,
      error: error?.message || String(error),
    });
    if (error.code) throw error;
    throw makeError('MEDIA_UPLOAD_FAILED', 'Gemini could not accept the uploaded media.', 502, isTransientError(error), error);
  } finally {
    fs.promises.unlink(tempFilePath).catch(() => {});
  }

  logger.info('AI_MEDIA_UPLOADED', requestId, {
    mediaType,
    state: uploadedFile?.state || 'unknown',
    fileName: uploadedFile?.name || null,
    fileUri: uploadedFile?.uri || null,
    uploadDurationMs: Date.now() - uploadStartedAt,
  });

  if (!uploadedFile?.name) {
    throw makeError('MEDIA_UPLOAD_FAILED', 'Gemini did not return an uploaded media file.', 502, false);
  }

  try {
    const remainingProcessMs = requestDeadline
      ? Math.max(3000, requestDeadline - Date.now() - 6000)
      : config.gemini.mediaProcessingTimeoutMs;
    const processDeadline = Date.now() + Math.min(config.gemini.mediaProcessingTimeoutMs, remainingProcessMs);
    let pollCount = 0;

    while (uploadedFile.state === 'PROCESSING' || uploadedFile.state === 'PENDING') {
      if (Date.now() >= processDeadline) {
        throw makeError('MEDIA_PROCESSING_TIMEOUT', 'Gemini could not process the uploaded media within the allowed time.', 504, true);
      }

      const waitMs = Math.min(
        config.gemini.mediaPollIntervalMs * (2 ** pollCount),
        10000,
        processDeadline - Date.now(),
      );
      await delay(Math.max(0, waitMs));
      pollCount++;

      try {
        uploadedFile = await withTimeout(
          (abortSignal) => ai.files.get({
            name: uploadedFile.name,
            config: {
              abortSignal,
            },
          }),
          Math.max(1000, processDeadline - Date.now()),
          'MEDIA_PROCESSING_TIMEOUT',
          'Gemini could not process the uploaded media within the allowed time.',
          clientSignal,
        );
      } catch (error) {
        if (error.code === 'MEDIA_PROCESSING_TIMEOUT') throw error;
        throw makeError(
          'MEDIA_PROCESSING_FAILED',
          'Gemini could not confirm that the uploaded media is ready.',
          502,
          isTransientError(error),
          error,
        );
      }

      logger.info('AI_MEDIA_PROCESSING_STATE', requestId, {
        mediaType,
        state: uploadedFile?.state || 'unknown',
        pollCount,
        processingDurationMs: Date.now() - uploadStartedAt,
      });
    }

    if (uploadedFile.state !== 'ACTIVE' && uploadedFile.state !== 'READY') {
      throw makeError('MEDIA_PROCESSING_FAILED', `Gemini media processing failed (state: ${uploadedFile.state || 'unknown'}).`, 502, false);
    }

    if (!uploadedFile.uri) {
      throw makeError('MEDIA_PROCESSING_FAILED', 'Gemini processed the media but did not return a usable file reference.', 502, false);
    }

    logger.info('AI_MEDIA_READY', requestId, {
      mediaType,
      state: uploadedFile.state,
      processingDurationMs: Date.now() - uploadStartedAt,
    });

    return uploadedFile;
  } catch (error) {
    await cleanupUploadedFile(ai, uploadedFile, requestId);
    throw error;
  }
};

const getGenerationTimeout = (mediaType) => (
  config.gemini.timeouts[mediaType] || config.gemini.timeouts.text
);

const cleanupUploadedFile = async (ai, uploadedFile, requestId) => {
  if (!uploadedFile?.name) return;
  try {
    await ai.files.delete({ name: uploadedFile.name });
    logger.info('AI_MEDIA_CLEANUP_COMPLETED', requestId, { fileName: uploadedFile.name });
  } catch (error) {
    logger.warn('AI_MEDIA_CLEANUP_FAILED', requestId, {
      fileName: uploadedFile.name,
      error: error?.message || String(error),
    });
  }
};

export const normalizeGeminiError = (error) => {
  if (error?.statusCode && error?.code && !error.message?.startsWith('{')) return error;

  const info = extractGeminiErrorInfo(error);

  if (info.isAuthOrClient) {
    return makeError(
      'GEMINI_AUTH_ERROR',
      'AI service authentication failed. Please verify configuration.',
      401,
      false,
      error
    );
  }

  if (info.isInvalidArgument) {
    return makeError(
      'GEMINI_INVALID_ARGUMENT',
      'Invalid request parameters. Please verify your input and try again.',
      400,
      false,
      error
    );
  }

  if (info.isModelNotFound) {
    return makeError('GEMINI_MODEL_UNAVAILABLE', 'The requested AI diagnostic model is currently unavailable.', 503, false, error);
  }

  if (info.isRateLimit) {
    return makeError('GEMINI_RATE_LIMIT', 'AI diagnostic service is currently at capacity. Please try again shortly.', 429, true, error);
  }

  if (info.isOverloaded) {
    return makeError('GEMINI_OVERLOADED', 'Our diagnostic service is experiencing high demand. Please try again in a few moments.', 503, true, error);
  }

  if (info.isTimeout) {
    return makeError('GEMINI_TIMEOUT', 'Diagnostic analysis took longer than expected. Please try again.', 504, true, error);
  }

  if (info.isTransient) {
    return makeError('GEMINI_UNAVAILABLE', 'Diagnostic service is temporarily unavailable. Please try again shortly.', 503, true, error);
  }

  return makeError('GEMINI_REQUEST_FAILED', 'Could not complete the diagnostic assessment at this time. Please try again.', 502, false, error);
};

let mockGeminiHandler = null;

export const __setMockCallGemini = (handler) => {
  mockGeminiHandler = handler;
};

export const __resetMockCallGemini = () => {
  mockGeminiHandler = null;
};

export const callGemini = async (params, client = null) => {
  if (typeof mockGeminiHandler === 'function') {
    return await mockGeminiHandler(params, client);
  }

  const {
    prompt,
    mediaBase64,
    mediaMime,
    requestId,
    requestType = 'diagnostic',
    inputType = 'text',
    analysisDepth = 'balanced',
    startTime = Date.now(),
    totalBudgetMs: explicitBudgetMs,
    clientSignal = null,
  } = params || {};
  const totalBudgetMs = explicitBudgetMs || resolveTotalBudgetMs(inputType, Boolean(mediaBase64));
  const ai = client || getGeminiClient();
  const isConversation = requestType === 'conversation' || requestType === 'general';
  const primaryModel = (isConversation && process.env.GEMINI_CONVERSATION_MODEL)
    ? config.gemini.conversationModel
    : config.gemini.model;
  const fallbackModel = (primaryModel === config.gemini.fallbackModel)
    ? config.gemini.model
    : config.gemini.fallbackModel;

  const requestDeadline = startTime + totalBudgetMs;
  const baseMaxTokens = isConversation
    ? (config.gemini.maxOutputTokens?.conversation || 2048)
    : (config.gemini.maxOutputTokens?.diagnostic || 2048);
  const normalizedDepth = String(analysisDepth || 'balanced').toLowerCase();
  const depthMultiplier = normalizedDepth === 'quick' ? 0.65 : normalizedDepth === 'deep' ? 1.5 : 1;
  // Floor of 1024: output budget only costs tokens, not requests, and short caps cut replies mid-sentence.
  const maxOutputTokens = Math.min(4096, Math.max(1024, Math.round(baseMaxTokens * depthMultiplier)));

  const media = mediaBase64
    ? validateAndDecodeMedia(
      mediaBase64,
      inputType,
      mediaMime || (inputType === 'video' ? 'video/mp4' : ['voice', 'audio'].includes(inputType) ? 'audio/mp4' : 'image/jpeg'),
    )
    : null;
  const parts = [{ text: prompt }];
  let uploadedFile = null;

  const isInlineCandidate = Boolean(
    media && media.mediaType === 'image' && media.cleanBase64
  );

  logger.info('AI_GEMINI_MEDIA_REQUEST', requestId, {
    requestType,
    inputType,
    hasMedia: Boolean(media),
    mimeType: media?.mimeType || null,
    mediaSizeBytes: media?.bytes?.length || 0,
    uploadMethod: isInlineCandidate ? 'inline_data' : media ? 'gemini_files_api' : 'none',
    totalBudgetMs,
    promptLength: prompt ? prompt.length : 0,
  });

  try {
    if (isInlineCandidate && media?.cleanBase64) {
      parts.push({
        inlineData: {
          mimeType: media.mimeType,
          data: media.cleanBase64,
        },
      });
    } else if (media) {
      uploadedFile = await uploadMedia({
        ai,
        bytes: media.bytes,
        mimeType: media.mimeType,
        mediaType: media.mediaType,
        requestId,
        requestDeadline,
        clientSignal,
      });
      parts.push({
        fileData: {
          mimeType: uploadedFile.mimeType || media.mimeType,
          fileUri: uploadedFile.uri,
        },
      });
    }

    const candidateModels = [];
    for (const modelName of [primaryModel, fallbackModel]) {
      if (modelName && !candidateModels.includes(modelName) && !isModelInCooldown(modelName)) {
        candidateModels.push(modelName);
      } else if (modelName && isModelInCooldown(modelName)) {
        logger.info('AI_SKIPPING_COOLDOWN_MODEL', requestId, {
          model: modelName,
          remainingBudgetMs: requestDeadline - Date.now(),
        });
      }
    }

    if (candidateModels.length === 0) {
      // Both models are in cooldown. Check if one expires imminently within our request budget.
      const now = Date.now();
      const remainingOverallMs = requestDeadline - now;
      let earliestModel = null;
      let minWaitMs = Infinity;

      for (const m of [primaryModel, fallbackModel]) {
        if (!m) continue;
        const expiry = getModelCooldownExpiry(m);
        const wait = expiry - now;
        if (wait > 0 && wait < minWaitMs) {
          minWaitMs = wait;
          earliestModel = m;
        }
      }

      // If cooldown expires very soon (<= 1500ms) AND we still have ample budget (>= 6000ms after waiting)
      if (earliestModel && minWaitMs <= 1500 && (remainingOverallMs - minWaitMs) >= 6000) {
        logger.info('AI_WAITING_FOR_COOLDOWN_EXPIRY', requestId, {
          model: earliestModel,
          waitMs: minWaitMs,
          remainingBudgetMs: remainingOverallMs,
        });
        await delay(minWaitMs + 50);
        if (!isModelInCooldown(earliestModel)) {
          candidateModels.push(earliestModel);
        }
      }
    }

    if (candidateModels.length === 0) {
      logger.warn('AI_ALL_MODELS_IN_COOLDOWN', requestId, {
        primaryModel,
        fallbackModel,
        remainingBudgetMs: requestDeadline - Date.now(),
      });
      const unavailableError = makeError(
        'GEMINI_OVERLOADED',
        'All diagnostic AI models are temporarily in cooldown due to high demand. Please try again shortly.',
        503,
        true
      );
      unavailableError.userMessage = 'Our diagnostic service is experiencing high demand. Please try again in a few moments.';
      throw unavailableError;
    }

    let lastError = null;
    let lastFailureCategory = null;
    const MIN_VIABLE_ATTEMPT_MS = 2000;

    for (let modelIndex = 0; modelIndex < candidateModels.length; modelIndex++) {
      const modelName = candidateModels[modelIndex];
      const fallbackUsed = modelName !== primaryModel;
      const hasNextModel = modelIndex < candidateModels.length - 1;

      const remainingOverallMs = requestDeadline - Date.now();
      if (remainingOverallMs < MIN_VIABLE_ATTEMPT_MS) {
        logger.warn('AI_REQUEST_DEADLINE_APPROACHING', requestId, {
          remainingMs: remainingOverallMs,
          model: modelName,
          fallbackUsed,
        });
        break;
      }

      const mediaType = media?.mediaType;
      const fallbackMediaTimeoutKey = mediaType
        ? `fallback${mediaType.charAt(0).toUpperCase()}${mediaType.slice(1)}`
        : null;
      const defaultTimeout = fallbackUsed
        ? (
            (fallbackMediaTimeoutKey && config.gemini.timeouts[fallbackMediaTimeoutKey])
            || (mediaType && config.gemini.timeouts[mediaType])
            || config.gemini.timeouts.fallbackText
            || 10500
          )
        : (
            config.gemini.timeouts[mediaType || 'text']
            || config.gemini.timeouts.text
            || 13500
          );

      // When a fallback model is available, require at least enough time to attempt both
      // models safely (6000ms minimum), otherwise skip straight to the faster fallback model.
      if (hasNextModel && remainingOverallMs < 6000) {
        logger.warn('AI_MODEL_SKIPPED_INSUFFICIENT_BUDGET', requestId, {
          model: modelName,
          remainingBudgetMs: remainingOverallMs,
          requiredBudgetForBothMs: 6000,
          action: 'skipping_to_fallback',
        });
        continue;
      }

      // Reserve proportional budget for the fallback model so primary never starves fallback.
      const fallbackReserveMs = hasNextModel
        ? Math.min(
            config.gemini.timeouts.fallbackText || 10500,
            Math.max(4000, Math.floor(remainingOverallMs * 0.4)),
          )
        : 200;

      const isLongMediaRequest =
        media?.mediaType === 'audio' || media?.mediaType === 'video';

      let maxAttempts;
      if (isLongMediaRequest) {
        maxAttempts = 1;
      } else if (fallbackUsed) {
        // The last model gets a second try while time is left: Google's "high demand" errors often clear in seconds.
        maxAttempts = Math.min(2, MAX_RETRIES + 1);
      } else {
        maxAttempts = MAX_RETRIES + 1;
      }

      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        const remainingBeforeAttemptMs = requestDeadline - Date.now();
        if (remainingBeforeAttemptMs < MIN_VIABLE_ATTEMPT_MS) {
          logger.warn('AI_REQUEST_DEADLINE_APPROACHING', requestId, {
            remainingMs: remainingBeforeAttemptMs,
            model: modelName,
            attempt,
          });
          break;
        }

        const availableForThisAttemptMs = hasNextModel
          ? Math.max(MIN_VIABLE_ATTEMPT_MS, remainingBeforeAttemptMs - fallbackReserveMs)
          : Math.max(MIN_VIABLE_ATTEMPT_MS, remainingBeforeAttemptMs - 150);

        const timeoutMs = Math.max(
          MIN_VIABLE_ATTEMPT_MS,
          Math.min(defaultTimeout, availableForThisAttemptMs),
        );

        const generationStartedAt = Date.now();

        logger.info('AI_GEMINI_REQUEST_STARTED', requestId, {
          model: modelName,
          isPrimary: !fallbackUsed,
          attempt,
          maxAttempts,
          promptLength: prompt.length,
          requestType,
          inputType,
          hasMedia: Boolean(media),
          mediaMime: media?.mimeType || null,
          mediaSizeBytes: media?.bytes?.length || 0,
          generationTimeoutMs: timeoutMs,
          remainingBudgetMs: remainingBeforeAttemptMs,
          fallbackReserveMs: hasNextModel ? fallbackReserveMs : 0,
          fallbackUsed,
        });

        try {
          const response = await withTimeout(
            (abortSignal) => ai.models.generateContent({
              model: modelName,
              contents: [{ role: 'user', parts }],
              config: {
                responseMimeType: 'application/json',
                maxOutputTokens,
                // Flash "thinks" at medium by default and ran out of our 13 s on simple questions; Lite already thinks minimally.
                ...(!/^gemini-2|lite/.test(modelName) && modelName.startsWith('gemini-') ? { thinkingConfig: { thinkingLevel: 'LOW' } } : {}),
                abortSignal,
                httpOptions: { timeout: timeoutMs },
              },
            }),
            timeoutMs,
            'GEMINI_TIMEOUT',
            `Vehicle ${media?.mediaType || 'diagnostic'} analysis took longer than expected. Please try again.`,
            clientSignal,
          );
          const textOutput = response?.text;

          if (!textOutput || !textOutput.trim()) {
            throw makeError('INVALID_AI_RESPONSE', 'Could not generate a response for this vehicle issue. Please try again.', 502, false);
          }

          const generationDurationMs = Date.now() - generationStartedAt;
          const totalElapsedMs = Date.now() - startTime;
          clearModelCooldown(modelName);
          logger.info('AI_GEMINI_REQUEST_COMPLETED', requestId, {
            model: modelName,
            isPrimary: !fallbackUsed,
            attempt,
            generationDurationMs,
            totalElapsedMs,
            remainingBudgetMs: requestDeadline - Date.now(),
            outputLength: textOutput.length,
            fallbackUsed,
            // Token counts from Gemini, to see what each kind of request really costs on the quota.
            promptTokens: response?.usageMetadata?.promptTokenCount ?? null,
            outputTokens: response?.usageMetadata?.candidatesTokenCount ?? null,
            thinkingTokens: response?.usageMetadata?.thoughtsTokenCount ?? null,
            totalTokens: response?.usageMetadata?.totalTokenCount ?? null,
          });

          return {
            text: textOutput,
            // Hit the output cap: the JSON was cut off and later "repaired", so the reply may be incomplete.
            truncated: response?.candidates?.[0]?.finishReason === 'MAX_TOKENS',
            modelUsed: modelName,
            fallbackUsed,
            durationMs: generationDurationMs,
            totalElapsedMs,
          };
        } catch (error) {
          const errInfo = extractGeminiErrorInfo(error);
          const normalizedError = normalizeGeminiError(error);
          const failureCategory = classifyFailureCategory(errInfo, normalizedError);
          lastError = normalizedError;
          lastFailureCategory = failureCategory;
          const generationDurationMs = Date.now() - generationStartedAt;
          const remainingAfterFailureMs = requestDeadline - Date.now();

          logger.warn('AI_GEMINI_REQUEST_FAILED', requestId, {
            model: modelName,
            isPrimary: !fallbackUsed,
            attempt,
            maxAttempts,
            generationDurationMs,
            remainingBudgetMs: remainingAfterFailureMs,
            totalElapsedMs: Date.now() - startTime,
            inputType,
            hasMedia: Boolean(media),
            failureCategory,
            errorCode: normalizedError.code,
            upstreamStatus: errInfo.status,
            geminiCode: errInfo.code,
            retryDelayMs: errInfo.retryDelayMs,
            errorMessage: errInfo.message,
          });

          // Never retry or fall back on invalid API keys, invalid arguments, or client cancellation
          if (errInfo.isAuthOrClient || errInfo.isInvalidArgument || normalizedError.code === 'CLIENT_CANCELLED' || clientSignal?.aborted) {
            throw normalizedError;
          }

          if (errInfo.isModelNotFound) {
            triggerModelCooldown(modelName, requestId, 'MODEL_NOT_FOUND', 300000);
            break;
          }

          // Never retry the same model after a generation timeout — immediately advance to fallback
          if (errInfo.isTimeout || normalizedError.code === 'GEMINI_TIMEOUT') {
            triggerModelCooldown(modelName, requestId, 'MODEL_TIMEOUT');
            logger.info('AI_GEMINI_RETRY_SKIPPED_ON_TIMEOUT', requestId, {
              model: modelName,
              attempt,
              generationDurationMs,
              remainingBudgetMs: remainingAfterFailureMs,
              willFallback: hasNextModel,
            });
            break;
          }

          // Respect long retry delays (> 4s) or quota exhaustion without short retry delay when fallback is available
          if (errInfo.isRateLimit && (
            (errInfo.retryDelayMs && errInfo.retryDelayMs > 4000) ||
            (!errInfo.retryDelayMs && hasNextModel)
          )) {
            triggerModelCooldown(modelName, requestId, 'QUOTA_EXHAUSTED', errInfo.retryDelayMs || config.cooldownMs);
            break;
          }

          // When primary model is overloaded (503) and a fallback model is available, move directly to fallback
          // unless plenty of budget remains for both a primary retry and the fallback.
          if (errInfo.isOverloaded && hasNextModel && remainingAfterFailureMs < (defaultTimeout + fallbackReserveMs + 4000)) {
            triggerModelCooldown(modelName, requestId, 'MODEL_OVERLOADED');
            break;
          }

          const canRetry = (attempt < maxAttempts) &&
            !errInfo.isTimeout &&
            (errInfo.isTransient || error?.retryable === true);

          if (canRetry) {
            let backoffMs;
            if (errInfo.retryDelayMs && errInfo.retryDelayMs <= 4000) {
              backoffMs = errInfo.retryDelayMs + Math.floor(Math.random() * 150);
            } else {
              const exp = Math.min(600 * (2 ** (attempt - 1)), 2000);
              const jitter = Math.floor(Math.random() * 250);
              backoffMs = exp + jitter;
            }

            const minRequiredAfterBackoffMs = hasNextModel
              ? (fallbackReserveMs + MIN_VIABLE_ATTEMPT_MS)
              : MIN_VIABLE_ATTEMPT_MS;

            if (Date.now() + backoffMs + minRequiredAfterBackoffMs < requestDeadline) {
              logger.info('AI_GEMINI_RETRY_BACKOFF', requestId, {
                model: modelName,
                attempt,
                nextAttempt: attempt + 1,
                backoffMs,
                remainingBudgetMs: requestDeadline - Date.now(),
                failureCategory,
                errorCode: normalizedError.code,
              });
              await delay(backoffMs);
              continue;
            } else {
              logger.info('AI_GEMINI_RETRY_SKIPPED_TIME_BUDGET', requestId, {
                model: modelName,
                attempt,
                backoffMs,
                remainingBudgetMs: requestDeadline - Date.now(),
                minRequiredAfterBackoffMs,
              });
            }
          }

          if (errInfo.isRateLimit) {
            triggerModelCooldown(modelName, requestId, 'QUOTA_EXHAUSTED', errInfo.retryDelayMs);
          } else if (errInfo.isTransient) {
            triggerModelCooldown(modelName, requestId, 'TRANSIENT_FAILURE');
          }
          break;
        }
      }

      if (modelIndex < candidateModels.length - 1) {
        logger.info('AI_MODEL_FALLBACK', requestId, {
          failedModel: modelName,
          selectedFallbackModel: candidateModels[modelIndex + 1],
          nextModel: candidateModels[modelIndex + 1],
          fallbackReason: lastError?.code || 'PRIMARY_FAILED',
          failureCategory: lastFailureCategory,
          remainingBudgetMs: requestDeadline - Date.now(),
          errorCode: lastError?.code,
          errorMessage: lastError?.message,
        });
      }
    }

    const isOperationalAllFailed = ['quota', 'timeout', 'overload', 'transient'].includes(lastFailureCategory);
    if (isOperationalAllFailed) {
      logger.warn('AI_GEMINI_ALL_MODELS_FAILED', requestId, {
        attemptedModels: candidateModels,
        inputType,
        hasMedia: Boolean(media),
        failureCategory: lastFailureCategory,
        totalElapsedMs: Date.now() - startTime,
        remainingBudgetMs: requestDeadline - Date.now(),
        errorCode: lastError?.code || 'GEMINI_UNAVAILABLE',
      });
    } else {
      logger.error('AI_GEMINI_ALL_MODELS_FAILED', requestId, {
        attemptedModels: candidateModels,
        inputType,
        hasMedia: Boolean(media),
        failureCategory: lastFailureCategory,
        totalElapsedMs: Date.now() - startTime,
        remainingBudgetMs: requestDeadline - Date.now(),
        errorCode: lastError?.code || 'GEMINI_UNAVAILABLE',
      });
    }
    throw lastError || makeError('GEMINI_UNAVAILABLE', 'Diagnostic service could not complete the request. Please try again.', 503, true);
  } catch (error) {
    if (error?.code && error?.statusCode) throw error;
    throw makeError('GEMINI_REQUEST_FAILED', 'Diagnostic service could not complete the request. Please try again.', 502, false, error);
  } finally {
    await cleanupUploadedFile(ai, uploadedFile, requestId);
  }
};
