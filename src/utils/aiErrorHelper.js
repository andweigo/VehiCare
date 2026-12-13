/**
 * aiErrorHelper.js
 * Contextual, professional error classification and user-facing messaging
 * for VehiCare AI diagnostic and conversational pipelines.
 */

export const getAiErrorMessage = ({ error, inputType = 'text', plan = 'free', media = null }) => {
  const status = error?.response?.status || error?.status;
  const data = error?.response?.data;
  const reason = data?.reason || data?.error?.code || error?.code;
  const message = data?.message || data?.error?.message;
  const rawBody = typeof data === 'string' ? data : '';

  // Audio is deliberately validated before diagnosis generation. Preserve
  // that specific guidance instead of letting Axios' generic ERR_BAD_REQUEST
  // code turn a 422 validation response into a misleading temporary outage.
  if (reason === 'AUDIO_VALIDATION_REJECTED') {
    const outcome = data?.error?.details?.outcome || data?.details?.outcome;
    const isIrrelevant = outcome === 'irrelevant_audio' || /speech|music|unrelated audio/i.test(String(message || ''));
    return {
      message: isIrrelevant
        ? 'This audio does not contain a clearly identifiable vehicle sound. Record the engine, brakes, belt, wheel, or another mechanical noise without speaking or music.'
        : 'We could not identify a vehicle sound clearly enough. Record again in a quiet place, close to the sound source, and avoid speaking over the recording.',
      code: reason,
      retryable: false,
      category: 'media_validation',
    };
  }

  // 1. Network / Connectivity Failures
  const isNetworkError =
    error?.code === 'ERR_NETWORK' ||
    error?.code === 'ECONNABORTED' ||
    error?.code === 'ETIMEDOUT' ||
    error?.message === 'Network Error' ||
    Boolean(!error?.response && error?.request);

  if (isNetworkError && error?.serverUnreachable) {
    // apiClient confirmed the internet works: the server is slow or waking up.
    return {
      message: 'VehiCare is taking longer than usual to respond (the server may be starting up). Please try again in a moment.',
      code: 'SERVER_UNREACHABLE',
      retryable: true,
      category: 'network',
    };
  }

  if (isNetworkError) {
    return {
      message: "We couldn't connect to VehiCare at this time. Please check your internet connection and try again.",
      code: 'NETWORK_ERROR',
      retryable: true,
      category: 'network',
    };
  }

  // 2. Usage Quota / Entitlement Limits (never misclassify vehicle_not_eligible 403 as quota exhaustion)
  // Only a quota response counts: other 403s (suspended account, ineligible vehicle) carry their own message.
  const isLimitError =
    reason === 'ai_limit_reached' ||
    reason === 'AI_LIMIT_EXCEEDED' ||
    reason === 'QUOTA_EXHAUSTED';

  if (isLimitError) {
    // Admins can change allowances, so prefer the limit the server reports.
    const limit = Number(data?.limit) > 0 ? Number(data.limit) : null;
    let limitMessage;
    if (plan === 'guest') {
      limitMessage = `You have reached your ${limit ?? 5}-consultation guest diagnostic allowance. Please sign in or create an account for more monthly Revy consultations.`;
    } else if (plan === 'free') {
      limitMessage = `You have reached your ${limit ?? 20}-consultation monthly AI diagnostic allowance. Upgrade to VehiCare Premium for more monthly Revy consultations, extended video analysis, and priority diagnostics.`;
    } else {
      limitMessage = `You have reached your ${limit ?? 100} monthly Premium consultation limit for this billing period. Your allowance resets next billing cycle.`;
    }
    return {
      message: limitMessage,
      code: 'LIMIT_REACHED',
      retryable: false,
      category: 'quota',
    };
  }

  // 3. Payload / Media Too Large (413 or webserver post limits)
  const isPayloadTooLarge =
    status === 413 ||
    reason === 'MEDIA_TOO_LARGE' ||
    rawBody.includes('POST data is too large') ||
    rawBody.includes('exceeds the limit');

  if (isPayloadTooLarge) {
    // Quote this user's real plan limits (admin-configurable) when we have them.
    const limitText = (mb, sec) => [mb && `${mb} MB`, sec && `${sec} seconds`].filter(Boolean).join(' and ');
    let sizeMsg;
    if (inputType === 'video') {
      const limit = limitText(media?.max_video_mb, media?.max_video_sec);
      sizeMsg = `The video is larger than your plan allows${limit ? ` (up to ${limit})` : ''}. Please select a shorter video or smaller file, then try again.`;
    } else if (inputType === 'voice' || inputType === 'audio') {
      const limit = limitText(media?.max_audio_mb, media?.max_audio_sec);
      sizeMsg = `The recording is larger than your plan allows${limit ? ` (up to ${limit})` : ''}. Please record a shorter clip and try again.`;
    } else {
      const limit = limitText(media?.max_image_mb);
      sizeMsg = `The photo is larger than your plan allows${limit ? ` (up to ${limit})` : ''}. Please select a smaller photo or lower resolution image.`;
    }
    return {
      message: sizeMsg,
      code: 'MEDIA_TOO_LARGE',
      retryable: false,
      category: 'media_validation',
    };
  }

  // 4. Unsupported Media Type (415)
  const isUnsupportedType = status === 415 || reason === 'UNSUPPORTED_MEDIA_TYPE';
  if (isUnsupportedType) {
    let formatMsg;
    if (inputType === 'video') {
      formatMsg = 'The video format is not supported. Please upload an MP4, MOV, or 3GP video file.';
    } else if (inputType === 'voice' || inputType === 'audio') {
      formatMsg = 'The audio format is not supported. Please record using AAC, MP4, WAV, or MP3 format.';
    } else {
      formatMsg = 'The image format is not supported. Please upload a JPEG, PNG, or WebP photo.';
    }
    return {
      message: formatMsg,
      code: 'UNSUPPORTED_MEDIA_TYPE',
      retryable: false,
      category: 'media_validation',
    };
  }

  if (status === 403 && message) {
    return {
      message,
      code: reason || 'FORBIDDEN',
      retryable: false,
      category: 'general',
    };
  }

  // Our own rate limiter (not the AI queue): tell the user to slow down instead of blaming an outage.
  if (status === 429 && !['QUEUE_TIMEOUT', 'QUEUE_FULL', 'AI_SERVICE_BUSY'].includes(reason)) {
    return {
      message: "You're sending requests too quickly. Please wait a moment, then try again.",
      code: 'RATE_LIMITED',
      retryable: true,
      category: 'temporary',
    };
  }

  // 5. Temporary Provider Outage / High Demand (500, 502, 503, 504, 429, ERR_BAD_RESPONSE)
  const isTemporaryIssue =
    status === 503 ||
    status === 504 ||
    status === 502 ||
    status === 500 ||
    status === 429 ||
    error?.code === 'ERR_BAD_RESPONSE' ||
    reason === 'AI_SERVICE_BUSY' ||
    reason === 'AI_SERVICE_UNAVAILABLE' ||
    reason === 'GEMINI_OVERLOADED' ||
    reason === 'GEMINI_UNAVAILABLE' ||
    reason === 'GEMINI_TIMEOUT' ||
    reason === 'GEMINI_REQUEST_FAILED' ||
    reason === 'QUEUE_TIMEOUT' ||
    reason === 'QUEUE_FULL';

  if (isTemporaryIssue) {
    return {
      message: "VehiCare couldn't complete your request at this time due to a temporary processing issue. Please try again shortly.",
      code: reason || 'TEMPORARY_PROCESSING_ISSUE',
      retryable: true,
      category: 'temporary',
    };
  }

  // 6. Media Processing / Upload Failures (422, 400, or media-specific codes)
  const isMediaProcessingFailure =
    status === 422 ||
    status === 400 ||
    reason === 'INVALID_MEDIA' ||
    reason === 'MEDIA_UPLOAD_FAILED' ||
    reason === 'MEDIA_PROCESSING_FAILED' ||
    reason === 'MEDIA_UPLOAD_TIMEOUT' ||
    reason === 'MEDIA_PROCESSING_TIMEOUT' ||
    rawBody.includes('failed to upload');

  if (isMediaProcessingFailure && ['image', 'video', 'voice', 'audio'].includes(inputType)) {
    if (inputType === 'image') {
      return {
        message: "We couldn't process your image. Please check your connection and ensure the image is clear and in a supported format, then try again. You can also describe the vehicle issue in text.",
        code: reason || 'IMAGE_PROCESSING_FAILED',
        retryable: true,
        category: 'media',
      };
    }
    if (inputType === 'video') {
      return {
        message: "We couldn't analyze your video. Please check the supported file format, size, and duration, then try again. Alternatively, upload a photo or describe the vehicle symptoms.",
        code: reason || 'VIDEO_PROCESSING_FAILED',
        retryable: true,
        category: 'media',
      };
    }
    if (inputType === 'voice' || inputType === 'audio') {
      return {
        message: "We couldn't process your voice recording. Please try recording again in a quiet environment or describe the vehicle issue in text.",
        code: reason || 'VOICE_PROCESSING_FAILED',
        retryable: true,
        category: 'media',
      };
    }
  }

  // 7. General Fallback
  let cleanMessage = typeof message === 'string' ? message.trim() : '';

  if (
    cleanMessage.includes('SQL') ||
    cleanMessage.includes('Internal') ||
    cleanMessage.includes('Exception') ||
    cleanMessage.includes('Stack') ||
    cleanMessage.includes('ERR_') ||
    cleanMessage.includes('Undefined')
  ) {
    cleanMessage = '';
  }

  if (/gemini/i.test(cleanMessage)) {
    cleanMessage = cleanMessage.replace(/gemini/gi, 'VehiCare AI');
  }

  const fallbackMessage = cleanMessage && cleanMessage.length > 10
    ? cleanMessage
    : "VehiCare couldn't complete your request at this time due to a temporary processing issue. Please try again shortly.";

  return {
    message: fallbackMessage,
    code: reason || 'GENERAL_ERROR',
    retryable: status ? status >= 500 : true,
    category: 'general',
  };
};
