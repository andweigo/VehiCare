import config from '../config/env.js';
import { getGeminiModelName } from '../config/gemini.js';
import { ASSISTANT_ACTIONS, buildDiagnosisPrompt, buildStepClarificationPrompt, isGeneralQuestion } from '../prompts/diagnosis.prompt.js';
import { applySafetyRules } from '../safety/diagnosis-safety.js';
import {
  RELEVANCE_VERDICT,
  buildScopeNotice,
  buildScopeResponse,
  collectResponseText,
  detectLanguageMismatch,
  normLang,
  enforceResponseScope,
  evaluateRelevance,
} from '../safety/relevance.js';
import logger from '../utils/logger.js';
import { parseAndCleanJson } from '../utils/response-parser.js';
import { isRepairGuideIntent } from '../utils/symptom-normalizer.js';
import { conversationOutputSchema, diagnosticOutputSchema } from '../validators/response.validator.js';
import { filterAndSelectQuestions } from './question-dedup.js';
import { cacheService } from './cache.service.js';
import { dedupService } from './dedup.service.js';
import { callGemini, resolveTotalBudgetMs } from './gemini.service.js';
import { queueService } from './queue.service.js';
import { classifyVehicleSound } from './vehicle-sound-validation.service.js';

// Bumped when prompt policy changes so previously cached answers (for example
// answers generated before Revy persona, anti-hallucination grounding, & adaptive language) are never reused.
const PROMPT_POLICY_VERSION = 'diagnosis-v6';

const OBD_CODE_REGEX = /\b[PBCU][0-3][0-9A-F]{3}\b/gi;

const resolveUserQueueKey = (userContext) => {
  if (userContext?.id) return `user_${userContext.id}`;
  if (userContext?.guest_uuid) return `guest_${String(userContext.guest_uuid).trim()}`;
  return null;
};

const scrubFabricatedObdCodes = (text, allowedCodes) => {
  if (typeof text !== 'string' || !text) return { text, stripped: [] };
  const stripped = [];
  const cleaned = text.replace(OBD_CODE_REGEX, (match) => {
    const upper = match.toUpperCase();
    if (allowedCodes.has(upper)) return match;
    stripped.push(upper);
    return 'an OBD-II trouble code (verify with a scanner)';
  });
  return { text: cleaned, stripped };
};

export const applyAntiHallucinationGuard = (
  diagnosticData,
  { symptoms = '', history = [], hasMedia = false, diagnosticState = null } = {},
) => {
  if (!diagnosticData || typeof diagnosticData !== 'object') {
    return { data: diagnosticData, strippedCodes: [], confidenceCapped: false };
  }

  const contextPieces = [
    String(symptoms || ''),
    ...(Array.isArray(history) ? history.map((h) => String(h?.content || h?.text || '')) : []),
    ...(Array.isArray(diagnosticState?.assessments)
      ? diagnosticState.assessments.map((a) => String(a?.summary || ''))
      : []),
  ];
  const allowedCodes = new Set();
  for (const piece of contextPieces) {
    const matches = piece.match(OBD_CODE_REGEX);
    if (matches) {
      for (const code of matches) allowedCodes.add(code.toUpperCase());
    }
  }

  const strippedCodes = [];
  const scrubField = (val) => {
    const res = scrubFabricatedObdCodes(val, allowedCodes);
    if (res.stripped.length) strippedCodes.push(...res.stripped);
    return res.text;
  };

  const next = { ...diagnosticData };
  if (typeof next.summary === 'string') next.summary = scrubField(next.summary);
  if (typeof next.response === 'string') next.response = scrubField(next.response);
  if (typeof next.problem === 'string') next.problem = scrubField(next.problem);

  if (Array.isArray(next.possible_causes)) {
    next.possible_causes = next.possible_causes.map((item) => {
      if (typeof item === 'string') return scrubField(item);
      if (!item || typeof item !== 'object') return item;
      return {
        ...item,
        cause: typeof item.cause === 'string' ? scrubField(item.cause) : item.cause,
        explanation: typeof item.explanation === 'string' ? scrubField(item.explanation) : item.explanation,
        reason: typeof item.reason === 'string' ? scrubField(item.reason) : item.reason,
      };
    });
  }

  if (Array.isArray(next.recommended_actions)) {
    next.recommended_actions = next.recommended_actions.map((act) => (typeof act === 'string' ? scrubField(act) : act));
  }

  // Cap overconfident diagnoses when the user provided only a very brief symptom with no media or history
  let confidenceCapped = false;
  const trimmedSymptoms = String(symptoms || '').trim();
  const hasPriorHistory = Array.isArray(history) && history.length > 0;
  const hasPriorAssessments = Array.isArray(diagnosticState?.assessments) && diagnosticState.assessments.length > 0;

  if (
    !hasMedia
    && !hasPriorHistory
    && !hasPriorAssessments
    && trimmedSymptoms.length > 0
    && trimmedSymptoms.length < 25
    && next.confidence
    && typeof next.confidence === 'object'
    && Number(next.confidence.score) >= 75
  ) {
    confidenceCapped = true;
    next.confidence = {
      ...next.confidence,
      score: 50,
      level: 'LOW',
      reason: `${next.confidence.reason ? `${next.confidence.reason} ` : ''}Confidence is limited because only a brief description was provided without media or inspection data.`,
    };
  }

  return {
    data: next,
    strippedCodes: [...new Set(strippedCodes)],
    confidenceCapped,
  };
};

const normalizeSuggestedActions = (items) => {
  if (!Array.isArray(items)) return [];
  return items
    .slice(0, 3)
    .map((item) => {
      if (!item || typeof item !== 'object') return null;
      const label = typeof item.label === 'string' ? item.label.trim().slice(0, 80) : '';
      if (!label) return null;
      const kind = ['assistant_action', 'navigate', 'prompt'].includes(String(item.kind || '').toLowerCase())
        ? String(item.kind).toLowerCase()
        : (item.action ? 'assistant_action' : item.route ? 'navigate' : 'prompt');
      let action = typeof item.action === 'string' && item.action.trim() ? item.action.trim().slice(0, 100) : null;
      const prompt = typeof item.prompt === 'string' && item.prompt.trim() ? item.prompt.trim().slice(0, 300) : null;
      let safeKind = kind;
      if (action && !ASSISTANT_ACTIONS.has(action)) action = null;
      if (safeKind === 'assistant_action' && !action) {
        // An action chip the server cannot run falls back to its prompt, or is dropped.
        if (!prompt) return null;
        safeKind = 'prompt';
      }
      return {
        label,
        kind: safeKind,
        action,
        parameters: item.parameters && typeof item.parameters === 'object' && !Array.isArray(item.parameters) ? item.parameters : {},
        route: typeof item.route === 'string' && item.route.trim() ? item.route.trim().slice(0, 80) : null,
        prompt,
        requires_confirmation: item.requires_confirmation !== false,
        confirmation_summary: typeof item.confirmation_summary === 'string' && item.confirmation_summary.trim()
          ? item.confirmation_summary.trim().slice(0, 400)
          : null,
      };
    })
    .filter(Boolean);
};

export const isSyntheticPlaceholder = (text) => {
  if (!text || typeof text !== 'string') return true;
  const t = text.trim().toLowerCase();
  return (
    t.length < 5 ||
    t === 'audio recording of engine or vehicle noise' ||
    t === 'visual and audio vehicle video analysis' ||
    t === 'visual component analysis' ||
    t === 'audio recording' ||
    t === 'sound recording' ||
    t === 'voice note' ||
    t === 'image analysis' ||
    t === 'video analysis'
  );
};

const runDiagnosisPipeline = async (payload) => {
  const startTime = Date.now();
  const {
    request_id: requestId,
    user_context: userContext,
    vehicle_context: vehicleContext,
    diagnosis,
    entitlements = {},
    historical_context: historicalContext = {},
    diagnostic_state: diagnosticState = { assessments: [] },
    garage = {},
  } = payload;
  const {
    symptoms,
    root_symptom: rootSymptom,
    analysis_depth: rawAnalysisDepth = 'balanced',
    input_type: rawInputType,
    media_base64: mediaBase64,
    media_mime: mediaMime,
    history,
    step_context: stepContext = null,
  } = diagnosis;
  const requestedDepth = ['quick', 'balanced', 'deep'].includes(String(rawAnalysisDepth || '').toLowerCase())
    ? String(rawAnalysisDepth).toLowerCase()
    : 'balanced';
  const effectivePlan = String(entitlements?.plan || userContext?.plan || 'free').toLowerCase();
  const isGuestPlan = Boolean(entitlements?.is_guest || effectivePlan === 'guest');
  const isPremiumPlan = Boolean(entitlements?.is_premium || effectivePlan === 'premium');
  const analysisDepth = isGuestPlan
    ? 'quick'
    : !isPremiumPlan && requestedDepth === 'deep'
      ? 'balanced'
      : requestedDepth;
  const inputType = rawInputType === 'voice' ? 'audio' : rawInputType;
  const savedLanguage = userContext?.language || 'en';
  // The language chosen in Settings is authoritative; replies never switch language per message.
  const language = normLang(savedLanguage);
  const isStepClarification = Boolean(stepContext && typeof stepContext === 'object' && (stepContext.step_title || stepContext.guide_title));

  // Audio is always validated before cache lookup, deduplication, text
  // fallback, or diagnosis generation. A cached diagnosis can never bypass
  // the vehicle-sound gate. Skip only on an internal language-correction retry
  // since the exact same clip already passed validation on the initial attempt.
  if (inputType === 'audio' && !userContext?.language_retry) {
    if (!mediaBase64) {
      const error = new Error('Record and attach a vehicle sound before requesting audio analysis.');
      error.code = 'AUDIO_VALIDATION_REJECTED';
      error.statusCode = 422;
      error.retryable = false;
      error.details = {
        outcome: 'inconclusive_audio',
        retry_guidance: 'Record a short vehicle noise and attach the clip before submitting.',
      };
      throw error;
    }

    // Keep the classifier inside the same concurrency queue as diagnosis calls.
    // It still runs before cache and deduplication, so neither can bypass it.
    const audioUserKey = resolveUserQueueKey(userContext);
    const audioPlanTier = (entitlements?.plan || userContext?.plan || 'free').toLowerCase();
    const validation = await queueService.enqueue(
      () => classifyVehicleSound({ mediaBase64, mediaMime, requestId, clientSignal: payload?.clientSignal }),
      `${requestId}_sound_validation`,
      {
        requestType: 'audio_validation',
        userKey: audioUserKey,
        planTier: audioPlanTier,
        signal: payload?.clientSignal,
      },
    );
    if (validation.outcome !== 'valid_vehicle_sound') {
      const error = new Error(
        validation.outcome === 'irrelevant_audio'
          ? 'This feature analyzes vehicle sounds. Please record a vehicle noise instead of speech, music, or unrelated audio.'
          : 'We could not identify a vehicle sound clearly enough. Please record again in a quieter place, closer to the sound source.',
      );
      error.code = 'AUDIO_VALIDATION_REJECTED';
      error.statusCode = 422;
      error.retryable = false;
      error.details = {
        outcome: validation.outcome,
        retry_guidance: validation.retry_guidance,
      };
      throw error;
    }
  }

  const isGeneral = isStepClarification || (!mediaBase64 && isGeneralQuestion(symptoms, history, diagnosticState));
  const isRepair = !isStepClarification && !mediaBase64 && !isGeneral && isRepairGuideIntent(symptoms);
  const requestType = isStepClarification ? 'conversation' : (isGeneral ? 'conversation' : (isRepair ? 'repair' : 'diagnostic'));

  logger.info('AI_REQUEST_RECEIVED', requestId, {
    inputType,
    requestType,
    analysisDepth,
    plan: entitlements?.plan || userContext?.plan || 'free',
    symptomsLength: symptoms ? symptoms.length : 0,
    hasMedia: Boolean(mediaBase64),
    mediaMime,
    mediaSizeBytes: mediaBase64
      ? Math.floor(mediaBase64.replace(/^data:[^;]+;base64,/i, '').length * 0.75)
      : 0,
  });

  const isAlternateVehicle = vehicleContext?.is_saved_vehicle === false;
  const targetVehicleDesc = vehicleContext?.target_vehicle_desc || null;

  // 1. Generate Cache Key
  const cacheKeyParams = {
    requestType: isStepClarification ? 'step_clarification' : requestType,
    stepContextKey: isStepClarification ? `${stepContext.guide_title || ''}:${stepContext.step_number || ''}` : null,
    analysisDepth,
    vehicleContext,
    symptoms,
    rootSymptom: rootSymptom || null,
    isAlternateVehicle,
    targetVehicleDesc,
    userLanguage: language,
    mediaBase64,
    inputType,
    mediaMime,
    history,
    userContext,
    plan: entitlements?.plan || userContext?.plan || 'free',
    historicalContext,
    diagnosticState,
    garage,
    promptVersion: `${PROMPT_POLICY_VERSION}:${getGeminiModelName()}`,
  };
  let cacheKey = null;
  try {
    cacheKey = cacheService.generateKey(cacheKeyParams);
  } catch (keyErr) {
    logger.warn('AI_CACHE_KEY_GEN_FAILED', requestId, { error: keyErr.message });
  }

  // 2. CACHE LOOKUP - Must be checked first. A hit NEVER calls Gemini or enters queue.
  let cachedResult = null;
  try {
    const cached = cacheKey ? cacheService.get(cacheKey, requestId) : null;
    if (cached?.type === 'conversation' || cached?.type === 'action_proposal') {
      const parsed = conversationOutputSchema.safeParse(cached);
      if (parsed.success) cachedResult = parsed.data;
    } else if (cached?.type === 'diagnostic') {
      const safetyAdjusted = applySafetyRules({ ...cached }, symptoms);
      const parsed = diagnosticOutputSchema.safeParse(safetyAdjusted);
      if (parsed.success) cachedResult = parsed.data;
    }
    if (cached && !cachedResult) cacheService.delete(cacheKey);
  } catch (cacheErr) {
    logger.warn('AI_CACHE_GET_FAILED', requestId, { error: cacheErr.message });
  }

  if (cachedResult) {
    const totalDurationMs = Date.now() - startTime;
    logger.info('AI_REQUEST_COMPLETED', requestId, {
      cacheHit: true,
      inFlightHit: false,
      queueWaitMs: 0,
      geminiDurationMs: 0,
      totalDurationMs,
      model: 'cache',
      fallbackUsed: false,
    });

    return {
      success: true,
      ai_source: 'cache',
      model: getGeminiModelName(),
      diagnosis: cachedResult,
    };
  }

  // 3. EXECUTE PIPELINE WITH IN-FLIGHT DEDUPLICATION & CONCURRENCY QUEUE
  // dedupService.execute() coalesces concurrent identical requests, records inFlightHits,
  // and isolates Caller A's abort signal from the shared in-flight promise so disconnecting
  // Caller A never aborts Caller B.
  const sharedSignal = cacheKey ? null : payload?.clientSignal;
  const diagnosisPhaseStartTime = Date.now();

  const sharedExecution = dedupService.execute(cacheKey, async () => {
    const queueEnterTime = Date.now();

    try {
      // 5. Enter Concurrency Queue
      const diagUserKey = resolveUserQueueKey(userContext);
      const diagPlanTier = (entitlements?.plan || userContext?.plan || 'free').toLowerCase();

      const geminiResult = await queueService.enqueue(async () => {
        const queueWaitMs = Date.now() - queueEnterTime;
        // 6. Build Prompt
        const prompt = isStepClarification
          ? buildStepClarificationPrompt({
              vehicleContext,
              symptoms,
              stepContext,
              userLanguage: language,
              history,
              languageRetry: Boolean(userContext?.language_retry),
            })
          : buildDiagnosisPrompt({
              vehicleContext,
              symptoms,
              rootSymptom,
              analysisDepth,
              isAlternateVehicle,
              targetVehicleDesc,
              userLanguage: language,
              languageRetry: Boolean(userContext?.language_retry),
              history,
              hasMedia: Boolean(mediaBase64),
              inputType,
              mediaMime,
              entitlements,
              historicalContext,
              diagnosticState,
              garage,
            });

        let response;
        let mediaFallbackUsed = false;
        let mediaErrorNotice = null;

        try {
          // 7. Call Gemini API with fresh diagnosis-phase budget (unstarved by audio validation)
          response = await callGemini({
            prompt,
            mediaBase64,
            mediaMime,
            requestId,
            requestType,
            inputType,
            analysisDepth,
            startTime: diagnosisPhaseStartTime,
            totalBudgetMs: resolveTotalBudgetMs(inputType, Boolean(mediaBase64)),
            clientSignal: sharedSignal,
          });
        } catch (geminiError) {
          const isMediaError = [
            'MEDIA_UPLOAD_FAILED',
            'MEDIA_UPLOAD_TIMEOUT',
            'MEDIA_PROCESSING_TIMEOUT',
            'MEDIA_PROCESSING_FAILED',
            'UNSUPPORTED_MEDIA_TYPE',
            'INVALID_MEDIA',
            'MEDIA_TOO_LARGE',
          ].includes(geminiError.code) || (Boolean(mediaBase64) && geminiError.code === 'GEMINI_TIMEOUT');

          const isSynthetic = isSyntheticPlaceholder(symptoms);
          const hasUsableSymptoms = Boolean(symptoms) && !isSynthetic && symptoms.trim().length >= 5;

          const originalTotalBudgetMs = resolveTotalBudgetMs(inputType, Boolean(mediaBase64));
          const remainingOverallMs = (startTime + originalTotalBudgetMs) - Date.now();
          const minViableTextBudgetMs = 8000;

          const isVehicleSoundInput = inputType === 'audio' || inputType === 'voice';
          if (!isVehicleSoundInput && isMediaError && hasUsableSymptoms && remainingOverallMs >= minViableTextBudgetMs) {
            logger.warn('AI_MEDIA_FALLBACK_TO_TEXT', requestId, {
              originalErrorCode: geminiError.code,
              originalError: geminiError.message,
              symptomsLength: symptoms.length,
              remainingOverallMs,
            });

            mediaFallbackUsed = true;
            mediaErrorNotice = 'The attached media could not be processed. A preliminary diagnosis was generated based on your described symptoms.';

            const fallbackPrompt = buildDiagnosisPrompt({
              vehicleContext,
              symptoms,
              rootSymptom,
              analysisDepth,
              isAlternateVehicle,
              targetVehicleDesc,
              userLanguage: language,
              languageRetry: Boolean(userContext?.language_retry),
              history,
              hasMedia: false,
              inputType: 'text',
              mediaMime: null,
              entitlements,
              historicalContext,
              diagnosticState,
              garage,
              mediaFallbackMode: true,
              originalMediaType: inputType,
            });

            const fallbackTextBudgetMs = Math.min(
              resolveTotalBudgetMs('text', false),
              remainingOverallMs,
            );

            logger.info('AI_MEDIA_RECOVERY_REQUEST', requestId, {
              originalInputType: inputType,
              fallbackInputType: 'text',
              budgetMs: fallbackTextBudgetMs,
            });

            response = await callGemini({
              prompt: fallbackPrompt,
              mediaBase64: null,
              mediaMime: null,
              requestId: `${requestId}_media_recovery`,
              requestType,
              inputType: 'text',
              analysisDepth,
              startTime: Date.now(),
              totalBudgetMs: fallbackTextBudgetMs,
              clientSignal: sharedSignal,
            });
          } else {
            if (isMediaError && !hasUsableSymptoms) {
              const isRetryableMediaError = geminiError.code === 'GEMINI_TIMEOUT' ||
                geminiError.code === 'GEMINI_OVERLOADED' ||
                geminiError.code === 'GEMINI_UNAVAILABLE' ||
                geminiError.statusCode === 503 ||
                geminiError.statusCode === 504 ||
                geminiError.retryable === true;

              const structuredError = new Error(
                'The uploaded media could not be processed at this time. Please describe your vehicle\'s symptoms in words or try uploading again.'
              );
              structuredError.code = geminiError.code || 'MEDIA_PROCESSING_FAILED';
              structuredError.statusCode = isRetryableMediaError ? 503 : 422;
              structuredError.retryable = isRetryableMediaError;
              throw structuredError;
            }
            throw geminiError;
          }
        }

        return { response, queueWaitMs, mediaFallbackUsed, mediaErrorNotice };
      }, requestId, {
        requestType,
        userKey: diagUserKey,
        planTier: diagPlanTier,
        signal: sharedSignal,
      });

      const { response: geminiResponse, queueWaitMs, mediaFallbackUsed, mediaErrorNotice } = geminiResult;
      const rawResponseText = geminiResponse.text;
      const modelUsed = geminiResponse.modelUsed;
      const fallbackUsed = geminiResponse.fallbackUsed;
      const geminiDurationMs = geminiResponse.durationMs;

      // 8. Parse JSON Output
      let jsonObject = parseAndCleanJson(rawResponseText);

      if (!jsonObject) {
        // Last-resort salvage: If raw text has meaningful automotive feedback, return it as conversation
        if (typeof rawResponseText === 'string' && rawResponseText.trim().length > 30) {
          logger.warn('AI_JSON_PARSE_SALVAGING_RAW_TEXT', requestId, {
            inputType,
            hasMedia: Boolean(mediaBase64),
            model: modelUsed,
            rawLength: rawResponseText.length,
          });
          const cleanText = rawResponseText
            .replace(/^```(?:json)?\s*/i, '')
            .replace(/\s*```$/, '')
            .replace(/[{}"[\]]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();

          if (cleanText.length > 20) {
            jsonObject = {
              type: 'conversation',
              status: 'conversation',
              response: cleanText.slice(0, 3000),
            };
          }
        }
      }

      if (!jsonObject) {
        logger.warn('AI_JSON_PARSE_FAILED', requestId, {
          inputType,
          hasMedia: Boolean(mediaBase64),
          model: modelUsed,
          rawResponsePreview: typeof rawResponseText === 'string' ? rawResponseText.substring(0, 500) : String(rawResponseText),
        });
        const error = new Error('The AI response could not be validated. Please retry the request.');
        error.code = 'INVALID_AI_RESPONSE';
        error.statusCode = 502;
        error.retryable = true;
        throw error;
      }


      const type = typeof jsonObject.type === 'string' ? jsonObject.type.toLowerCase() : '';
      const isMismatchResponse =
        type === 'vehicle_mismatch' ||
        jsonObject.status === 'vehicle_mismatch' ||
        jsonObject.image_vehicle_match === 'possible_mismatch' ||
        jsonObject.vehicle_context_status === 'mismatch';

      const proposedAction = typeof jsonObject.action === 'string' ? jsonObject.action.trim() : '';
      const looksLikeProposal = !isMismatchResponse && (
        type === 'action_proposal' ||
        jsonObject.status === 'action_proposal' ||
        (!type && Boolean(proposedAction))
      );
      // A proposal without a real action is the model offering or asking ("Want me to schedule it?"):
      // deliver it as conversation instead of a Confirm card that fails with "Unknown action".
      const isActionProposal = looksLikeProposal && ASSISTANT_ACTIONS.has(proposedAction);
      if (looksLikeProposal && !isActionProposal) {
        logger.warn('AI_INVALID_ACTION_DOWNGRADED', requestId, { action: proposedAction.slice(0, 60) || null });
      }

      const isSwitchConfirmationResponse = !looksLikeProposal && (
        type === 'vehicle_switch_confirmation_required' ||
        jsonObject.status === 'vehicle_switch_confirmation_required' ||
        jsonObject.vehicle_context_status === 'different_vehicle_mentioned'
      );

      const isConversationResponse = !isMismatchResponse && !isSwitchConfirmationResponse && !isActionProposal && (
        looksLikeProposal ||
        type === 'conversation' ||
        jsonObject.status === 'conversation' ||
        jsonObject.type === 'out_of_scope' ||
        jsonObject.status === 'out_of_scope' ||
        (Boolean(jsonObject.response) && !jsonObject.summary && (!Array.isArray(jsonObject.possible_causes) || jsonObject.possible_causes.length === 0))
      );

      // 9. Validate & Normalize Output
      let finalDiagnosisData = null;

      if (isActionProposal && !isStepClarification) {
        const textResponse = typeof jsonObject.response === 'string' && jsonObject.response.trim()
          ? jsonObject.response.trim()
          : (typeof jsonObject.confirmation_summary === 'string' ? jsonObject.confirmation_summary.trim() : 'Action proposal prepared.');

        finalDiagnosisData = {
          type: 'action_proposal',
          status: 'action_proposal',
          action: proposedAction,
          parameters: typeof jsonObject.parameters === 'object' && jsonObject.parameters !== null ? jsonObject.parameters : {},
          requires_confirmation: jsonObject.requires_confirmation !== false,
          confirmation_summary: typeof jsonObject.confirmation_summary === 'string' ? jsonObject.confirmation_summary.slice(0, 1000) : null,
          response: textResponse.slice(0, 3000),
          suggested_actions: normalizeSuggestedActions(jsonObject.suggested_actions),
        };
      } else if (isConversationResponse || isStepClarification) {
        const textResponse = typeof jsonObject.response === 'string' && jsonObject.response.trim()
          ? jsonObject.response.trim()
          : (typeof jsonObject.message === 'string' && jsonObject.message.trim()
            ? jsonObject.message.trim()
            : (typeof jsonObject.confirmation_summary === 'string' && jsonObject.confirmation_summary.trim()
              ? jsonObject.confirmation_summary.trim()
              : (typeof jsonObject.summary === 'string' && jsonObject.summary.trim() ? jsonObject.summary.trim() : 'I am Revy, here to help with your vehicle diagnostics and care.')));
        
        finalDiagnosisData = {
          type: 'conversation',
          status: 'conversation',
          response: textResponse.slice(0, 3000),
          suggested_actions: isStepClarification ? [] : normalizeSuggestedActions(jsonObject.suggested_actions),
        };
      } else {
        if (isMismatchResponse) {
          jsonObject.type = 'vehicle_mismatch';
          jsonObject.status = 'vehicle_mismatch';
          jsonObject.image_vehicle_match = 'possible_mismatch';
          jsonObject.vehicle_context_status = 'mismatch';
          jsonObject.possible_causes = [];
          jsonObject.maintenance_tasks = [];
          jsonObject.smart_recommendations = [];
          jsonObject.repair_guidance = null;
          jsonObject.cost_breakdown = null;
          jsonObject.estimated_cost = null;
          if (!jsonObject.response && !jsonObject.summary) {
            jsonObject.response = 'The uploaded photo appears to depict a different vehicle than your active vehicle profile. Would you like to upload the correct media, switch your active vehicle profile, or start a separate consultation?';
          }
          if (!jsonObject.summary) {
            jsonObject.summary = jsonObject.response;
          }
          if (!Array.isArray(jsonObject.clarification_questions) || jsonObject.clarification_questions.length === 0) {
            jsonObject.clarification_questions = [
              {
                question: 'The uploaded photo appears to depict a different vehicle. How would you like to proceed?',
                options: ['Upload correct media', 'Switch vehicle profile', 'Start separate consultation'],
              },
            ];
          }
        } else if (isSwitchConfirmationResponse) {
          jsonObject.type = 'vehicle_switch_confirmation_required';
          jsonObject.status = 'vehicle_switch_confirmation_required';
          jsonObject.vehicle_context_status = 'different_vehicle_mentioned';
          jsonObject.possible_causes = [];
          jsonObject.maintenance_tasks = [];
          jsonObject.smart_recommendations = [];
          jsonObject.repair_guidance = null;
          jsonObject.cost_breakdown = null;
          jsonObject.estimated_cost = null;
          if (!jsonObject.response && !jsonObject.summary) {
            const vName = jsonObject.mentioned_vehicle || 'a different vehicle';
            jsonObject.response = `Your question appears to refer to ${vName}, which is different from your active profile. Would you like to switch your vehicle profile or start a separate consultation so maintenance records stay accurate?`;
          }
          if (!jsonObject.summary) {
            jsonObject.summary = jsonObject.response;
          }
          if (!Array.isArray(jsonObject.clarification_questions) || jsonObject.clarification_questions.length === 0) {
            jsonObject.clarification_questions = [
              {
                question: 'Your inquiry appears to refer to a different vehicle. How would you like to proceed?',
                options: ['Switch vehicle profile', 'Start separate consultation', 'Continue with current vehicle'],
              },
            ];
          }
        } else {
          // Pre-normalize diagnostic structure to avoid superficial schema mismatches
          jsonObject.type = 'diagnostic';
        }

        // 1. Apply deterministic deduplication on clarification questions
        let dedupResult = { questions: [] };
        if (!isMismatchResponse && !isSwitchConfirmationResponse) {
          const rawQuestions = Array.isArray(jsonObject.clarification_questions)
            ? jsonObject.clarification_questions
            : [];

          dedupResult = filterAndSelectQuestions({
            proposedQuestions: rawQuestions,
            history,
            diagnosticState,
            symptoms,
            rootSymptom: rootSymptom || symptoms,
            maxClarificationTurns: 2,
          });
        }

        // Fill in follow_up_ack / diagnostic_progress if follow-up turn
        const isFollowUpTurn = Boolean(rootSymptom && rootSymptom.trim() !== symptoms.trim()) ||
          (Array.isArray(history) && history.length > 0);

        if (isFollowUpTurn) {
          if (typeof jsonObject.whats_happening === 'string') {
            jsonObject.whats_happening = jsonObject.whats_happening
              .replace(/^Hey,?\s*no\s+worries!?[^\n]*\n*/i, '')
              .replace(/^Here's what('s)? happening:?\s*/i, '')
              .trim();
          }
          if (typeof jsonObject.summary === 'string') {
            jsonObject.summary = jsonObject.summary
              .replace(/^Hey,?\s*no\s+worries!?[^\n]*\n*/i, '')
              .replace(/^Here's what('s)? happening:?\s*/i, '')
              .trim();
          }

          if (!jsonObject.follow_up_ack || typeof jsonObject.follow_up_ack !== 'string') {
            const shortAns = symptoms.length > 80 ? symptoms.slice(0, 80) + '...' : symptoms;
            jsonObject.follow_up_ack = `Got it. "${shortAns}" directly narrows down the issue.`;
          }
          if (!jsonObject.diagnostic_progress || typeof jsonObject.diagnostic_progress !== 'string') {
            jsonObject.diagnostic_progress = 'This observation helps pinpoint the exact fault and rules out contradictory causes.';
          }

          // Filter out causes that physically contradict the user's latest observation
          if (Array.isArray(jsonObject.possible_causes)) {
            const symLower = symptoms.toLowerCase();
            // If lights dim or flicker under load, electricity flows -> rules out a blown main fuse
            if (symLower.includes('dim') || symLower.includes('flicker')) {
              jsonObject.possible_causes = jsonObject.possible_causes.filter(c => {
                const causeText = String(c?.cause || '').toLowerCase();
                return !(causeText.includes('blown') && causeText.includes('fuse'));
              });
            }
          }
        }

        if (!isMismatchResponse && !isSwitchConfirmationResponse) {
          // If turn limit or sufficient info reached, or no questions remain:
          if (dedupResult.questions.length === 0) {
            jsonObject.status = 'diagnosis_ready';
            jsonObject.clarification_questions = [];
          } else {
            jsonObject.clarification_questions = dedupResult.questions;
          }

          if (jsonObject.status !== 'needs_clarification') {
            jsonObject.status = 'diagnosis_ready';
          }
        }

        if (isMismatchResponse || isSwitchConfirmationResponse) {
          jsonObject.summary = typeof jsonObject.summary === 'string' && jsonObject.summary.trim().length >= 5
            ? jsonObject.summary.trim()
            : (typeof jsonObject.response === 'string' && jsonObject.response.trim().length >= 5
              ? jsonObject.response.trim()
              : (isMismatchResponse ? 'Vehicle mismatch detected between uploaded media and selected vehicle profile.' : 'Inquiry refers to a different vehicle profile.'));

          jsonObject.response = typeof jsonObject.response === 'string' && jsonObject.response.trim().length >= 5
            ? jsonObject.response.trim()
            : jsonObject.summary;

          const rawSev = String(jsonObject.severity || 'LOW').toUpperCase();
          jsonObject.severity = ['LOW', 'MODERATE', 'HIGH', 'CRITICAL'].includes(rawSev) ? rawSev : 'LOW';

          jsonObject.urgency = typeof jsonObject.urgency === 'string' && jsonObject.urgency.trim()
            ? jsonObject.urgency.trim()
            : 'Clarify vehicle profile before proceeding with diagnostics.';

          if (!Array.isArray(jsonObject.recommended_actions) || jsonObject.recommended_actions.length === 0) {
            jsonObject.recommended_actions = isMismatchResponse
              ? ['Upload correct photo of current vehicle or switch to matching vehicle profile.']
              : ['Switch to corresponding vehicle profile or start a separate consultation.'];
          }
        } else if (jsonObject.status === 'needs_clarification') {
          const ack = jsonObject.follow_up_ack || '';
          const prog = jsonObject.diagnostic_progress || '';
          const qText = jsonObject.clarification_questions?.[0]?.question || 'Please provide more details.';
          const combinedResp = [ack, prog].filter(Boolean).join(' ');
          jsonObject.response = combinedResp
            ? `${combinedResp}\n\nOne question that helps narrow it down:\n${qText}`
            : (typeof jsonObject.response === 'string' && jsonObject.response.trim()
              ? jsonObject.response.trim()
              : `One question that helps narrow it down:\n${qText}`);

          if (!Array.isArray(jsonObject.clarification_questions) || jsonObject.clarification_questions.length === 0) {
            jsonObject.clarification_questions = [
              {
                question: 'When do you observe this symptom most frequently?',
                options: ['When accelerating', 'When braking', 'At idle or startup', 'Randomly while driving'],
              },
            ];
          }
        } else {
          const summary = [jsonObject.summary, jsonObject.response, jsonObject.whats_happening, jsonObject.possible_causes?.[0]?.cause]
            .find((text) => typeof text === 'string' && text.trim().length >= 5);
          if (!summary) {
            // An empty answer is not a diagnosis: saving one would lower the vehicle's health score.
            const error = new Error('The AI response could not be validated. Please retry the request.');
            error.code = 'INVALID_AI_RESPONSE';
            error.statusCode = 502;
            error.retryable = true;
            throw error;
          }
          jsonObject.summary = summary.trim().slice(0, 1000);

          const rawSev = String(jsonObject.severity || 'MODERATE').toUpperCase();
          jsonObject.severity = ['LOW', 'MODERATE', 'HIGH', 'CRITICAL'].includes(rawSev) ? rawSev : 'MODERATE';

          jsonObject.urgency = typeof jsonObject.urgency === 'string' && jsonObject.urgency.trim()
            ? jsonObject.urgency.trim()
            : 'Schedule an inspection to verify this condition.';

          if (!Array.isArray(jsonObject.recommended_actions) || jsonObject.recommended_actions.length === 0) {
            if (Array.isArray(jsonObject.actions) && jsonObject.actions.length > 0) {
              jsonObject.recommended_actions = jsonObject.actions.map(a => typeof a === 'string' ? a : (a?.action || a?.text || String(a)));
            } else {
              jsonObject.recommended_actions = ['Inspect the reported component or consult a qualified mechanic.'];
            }
          }
        }

        // Normalize optional structured fields that Gemini sometimes returns as strings or non-objects
        if (typeof jsonObject.estimated_cost === 'string' || !jsonObject.estimated_cost || typeof jsonObject.estimated_cost !== 'object' || typeof jsonObject.estimated_cost.min !== 'number' || typeof jsonObject.estimated_cost.max !== 'number') {
          jsonObject.estimated_cost = null;
        }
        if (typeof jsonObject.cost_breakdown === 'string' || !jsonObject.cost_breakdown || typeof jsonObject.cost_breakdown !== 'object') {
          jsonObject.cost_breakdown = null;
        }
        if (typeof jsonObject.repair_guidance === 'string' || !jsonObject.repair_guidance || typeof jsonObject.repair_guidance !== 'object') {
          jsonObject.repair_guidance = null;
        }
        if (typeof jsonObject.history_insights !== 'string') {
          jsonObject.history_insights = null;
        }

        const parsedDiagnostic = diagnosticOutputSchema.safeParse(jsonObject);

        if (!parsedDiagnostic.success) {
          logger.warn('AI_DIAGNOSTIC_VALIDATION_FAILED_RECOVERING', requestId, {
            zodErrors: parsedDiagnostic.error.issues.map(i => ({ path: i.path.join('.'), message: i.message })),
            rawType: jsonObject.type,
            rawStatus: jsonObject.status,
            rawSummaryPreview: typeof jsonObject.summary === 'string' ? jsonObject.summary.substring(0, 200) : undefined,
          });

          // Resilient salvage: If we have an AI response or summary, deliver it as conversation instead of failing with a 502 error
          const salvageableText = jsonObject.summary || jsonObject.response || jsonObject.diagnosis || jsonObject.description || jsonObject.analysis;
          if (salvageableText) {
            finalDiagnosisData = {
              type: 'conversation',
              status: 'conversation',
              response: typeof salvageableText === 'string' ? salvageableText.slice(0, 3000) : String(salvageableText).slice(0, 3000),
            };
          } else {
            const error = new Error('The AI response could not be validated. Please retry the request.');
            error.code = 'INVALID_AI_RESPONSE';
            error.statusCode = 502;
            error.retryable = true;
            throw error;
          }
        } else {
          let diagnosticData = parsedDiagnostic.data;
          diagnosticData.confidence = normalizeConfidence(diagnosticData.confidence);
          diagnosticData.possible_causes = normalizePossibleCauses(diagnosticData.possible_causes);
          diagnosticData.clarification_questions = normalizeClarificationQuestions(diagnosticData.clarification_questions);
          diagnosticData.maintenance_tasks = normalizeMaintenanceTasks(diagnosticData.maintenance_tasks, vehicleContext);
          diagnosticData.smart_recommendations = normalizeSmartRecommendations(diagnosticData.smart_recommendations, vehicleContext);
          if (diagnosticData.status === 'needs_clarification' || isMismatchResponse || isSwitchConfirmationResponse) {
            diagnosticData.maintenance_tasks = [];
            diagnosticData.smart_recommendations = [];
            diagnosticData.repair_guidance = null;
            diagnosticData.cost_breakdown = null;
            diagnosticData.estimated_cost = null;
          }
          if (isMismatchResponse || isSwitchConfirmationResponse) {
            diagnosticData.possible_causes = [];
          }

          // Apply Safety Rules & Anti-Hallucination Grounding Guard
          diagnosticData = applySafetyRules(diagnosticData, symptoms);
          const guardResult = applyAntiHallucinationGuard(diagnosticData, {
            symptoms,
            history,
            hasMedia: Boolean(mediaBase64),
            diagnosticState,
          });
          diagnosticData = guardResult.data;
          if (guardResult.strippedCodes.length > 0 || guardResult.confidenceCapped) {
            logger.warn('AI_ANTI_HALLUCINATION_GUARD_APPLIED', requestId, {
              strippedCodes: guardResult.strippedCodes,
              confidenceCapped: guardResult.confidenceCapped,
            });
          }
          diagnosticData.suggested_actions = normalizeSuggestedActions(jsonObject.suggested_actions);
          finalDiagnosisData = diagnosticData;
        }
      }


      // 9b. Post-model scope validation. A model answer that contains an
      // out-of-scope disclaimer (the "answer first, disclaim later" failure) or
      // leaks its instructions is replaced entirely with a deterministic refusal.
      const scopeCheck = enforceResponseScope(
        jsonObject.type === 'out_of_scope' || jsonObject.status === 'out_of_scope' ? { type: 'out_of_scope' } : finalDiagnosisData,
        { language, vehicleContext },
      );
      const scopeReplaced = scopeCheck.replaced;
      if (scopeReplaced) {
        logger.warn('AI_RESPONSE_SCOPE_REPLACED', requestId, { reason: scopeCheck.reason });
        finalDiagnosisData = scopeCheck.data;
      }

      // 9c. Saved language preference is authoritative. Flag a wrong-language
      // answer so it is neither cached nor returned without one corrective retry.
      const languageMismatch = !scopeReplaced
        && detectLanguageMismatch(collectResponseText(finalDiagnosisData), language);
      if (languageMismatch) {
        logger.warn('AI_RESPONSE_LANGUAGE_MISMATCH', requestId, { expected: language });
      }

      if (mediaFallbackUsed) {
        finalDiagnosisData.media_fallback = true;
        finalDiagnosisData.media_notice = mediaErrorNotice;
        if (finalDiagnosisData.type !== 'conversation') {
          finalDiagnosisData.clarification_questions = [
            {
              question: 'Media analysis could not be completed. Could you describe the symptoms or sounds in more detail?',
              options: ['Happens only when idling', 'Happens when accelerating', 'Happens when braking', 'Constant issue'],
            },
            ...(finalDiagnosisData.clarification_questions || []),
          ];
        }
      }

      // 10. Cache Successful Response (bypass cache if media fallback, mismatch, switch confirmation,
      // scope replacement, or a wrong-language answer was produced)
      if (geminiResponse.truncated) {
        logger.warn('AI_RESPONSE_TRUNCATED', requestId, { requestType, model: modelUsed });
      }
      if (
        !mediaFallbackUsed && !isMismatchResponse && !isSwitchConfirmationResponse && !scopeReplaced && !languageMismatch
        && !geminiResponse.truncated && finalDiagnosisData.type !== 'action_proposal'
      ) {
        try {
          cacheService.set(cacheKeyParams, finalDiagnosisData, requestId);
        } catch (cacheSetErr) {
          logger.warn('AI_CACHE_SET_FAILED', requestId, { error: cacheSetErr.message });
        }
      }

      const totalDurationMs = Date.now() - startTime;
      logger.info('AI_REQUEST_COMPLETED', requestId, {
        cacheHit: false,
        inFlightHit: false,
        queueWaitMs,
        geminiDurationMs,
        totalDurationMs,
        model: modelUsed,
        fallbackUsed: fallbackUsed || mediaFallbackUsed,
      });

      return {
        success: true,
        ai_source: mediaFallbackUsed ? 'gemini_text_fallback' : 'gemini',
        media_fallback: mediaFallbackUsed,
        media_notice: mediaErrorNotice,
        language_mismatch: languageMismatch,
        model: modelUsed,
        diagnosis: finalDiagnosisData,
      };
    } catch (err) {
      if (err.code === 'QUEUE_FULL' || err.code === 'QUEUE_TIMEOUT') {
        logger.warn('AI_SERVICE_BUSY_RESPONSE', requestId, { reason: err.code });
        return {
          success: true,
          ai_source: 'busy',
          model: 'none',
          diagnosis: {
            type: 'conversation',
            status: 'temporarily_busy',
            response: 'VehiCare AI is currently handling several requests. Please try again shortly.',
          },
        };
      }

      const isRange = err instanceof RangeError;
      const errorCode = err.code || (isRange ? 'INVALID_MEDIA' : 'AI_SERVICE_UNAVAILABLE');
      const isOperational = (err?.statusCode && err.statusCode < 500) ||
        ['GEMINI_RATE_LIMIT', 'GEMINI_OVERLOADED', 'GEMINI_TIMEOUT', 'GEMINI_UNAVAILABLE', 'INVALID_AI_RESPONSE'].includes(errorCode);

      if (isOperational) {
        logger.warn('AI_PIPELINE_ERROR', requestId, {
          requestType,
          inputType,
          hasMedia: Boolean(mediaBase64),
          errorCode,
          errorMessage: err.message || String(err),
          totalDurationMs: Date.now() - startTime,
        });
      } else {
        logger.error('AI_PIPELINE_ERROR', requestId, {
          requestType,
          inputType,
          hasMedia: Boolean(mediaBase64),
          errorCode,
          errorMessage: err.message || String(err),
          stack: err.stack,
          totalDurationMs: Date.now() - startTime,
        });
      }
      throw err;
    }
  }, requestId);

  // If this is a shared cacheable execution and the caller has an abort signal,
  // race only the caller's await against their signal without aborting the shared job.
  if (cacheKey && payload?.clientSignal) {
    const callerSignal = payload.clientSignal;
    if (callerSignal.aborted) {
      sharedExecution.catch(() => {});
      const abortErr = new Error('Client cancelled the request.');
      abortErr.code = 'CLIENT_CANCELLED';
      abortErr.statusCode = 499;
      abortErr.retryable = false;
      throw abortErr;
    }

    let onAbort = null;
    const callerAbortPromise = new Promise((_, reject) => {
      onAbort = () => {
        const abortErr = new Error('Client cancelled the request.');
        abortErr.code = 'CLIENT_CANCELLED';
        abortErr.statusCode = 499;
        abortErr.retryable = false;
        reject(abortErr);
      };
      callerSignal.addEventListener('abort', onAbort, { once: true });
    });

    try {
      return await Promise.race([sharedExecution, callerAbortPromise]);
    } catch (err) {
      sharedExecution.catch(() => {});
      throw err;
    } finally {
      if (onAbort) {
        callerSignal.removeEventListener('abort', onAbort);
      }
    }
  }

  return await sharedExecution;
};

const normalizeConfidence = (confidence) => {
  if (!confidence) {
    return {
      score: 0,
      level: 'INSUFFICIENT',
      reason: 'Insufficient information for a reliable assessment.',
    };
  }

  if (typeof confidence === 'string') {
    const level = confidence.toUpperCase();
    const scores = {
      VERY_HIGH: 95,
      HIGH: 85,
      MEDIUM: 65,
      MODERATE: 65,
      LOW: 40,
      INSUFFICIENT: 15,
    };

    return {
      score: scores[level] || 15,
      level: scores[level] ? (level === 'MODERATE' ? 'MEDIUM' : level) : 'INSUFFICIENT',
      reason: 'Confidence is based on the information provided by the user.',
    };
  }

  let score = Number(confidence.score);
  if (!Number.isFinite(score)) {
    score = 15;
  }
  score = Math.max(0, Math.min(100, Math.round(score)));

  let level;
  if (score >= 90) {
    level = 'VERY_HIGH';
  } else if (score >= 75) {
    level = 'HIGH';
  } else if (score >= 55) {
    level = 'MEDIUM';
  } else if (score >= 30) {
    level = 'LOW';
  } else {
    level = 'INSUFFICIENT';
  }

  return {
    score,
    level,
    reason: confidence.reason || 'Confidence is based on the information provided.',
  };
};

const normalizePossibleCauses = (causes) => {
  if (!Array.isArray(causes)) {
    return [];
  }

  return causes.slice(0, 5).map((cause, index) => {
    const likelihood = String(cause?.likelihood || 'LOW').toUpperCase();
    let score = Number(cause?.likelihood_score || cause?.score);

    if (!Number.isFinite(score)) {
      const fallbackScores = {
        HIGH: 85,
        MEDIUM: 60,
        MODERATE: 60,
        LOW: 35,
      };

      score = fallbackScores[likelihood] || 25;
    }

    score = Math.max(0, Math.min(100, Math.round(score)));

    return {
      cause: cause?.cause || cause?.name || `Possible cause ${index + 1}`,
      likelihood: likelihood === 'MODERATE' ? 'MEDIUM' : likelihood,
      likelihood_score: score,
      reason: cause?.reason || 'This possibility is based on the reported symptoms.',
    };
  });
};

const normalizeClarificationQuestions = (questions) => {
  if (!Array.isArray(questions)) {
    return [];
  }

  return questions
    .slice(0, 1)
    .map((item) => {
      if (typeof item === 'string') {
        const trimmed = item.trim();
        let extractedOptions = [];

        if (trimmed.toLowerCase().includes(' or ')) {
          const parts = trimmed.split(/ or /i);
          extractedOptions = parts.map((p) => p.replace(/[?.,!]/g, '').trim()).filter(Boolean);
        }

        return {
          question: trimmed,
          options: extractedOptions,
        };
      }

      if (item && typeof item === 'object') {
        const qStr = item.question || item.title || item.text || 'Clarification question';
        let opts = Array.isArray(item.options) ? item.options.filter(Boolean) : [];
        if (opts.length === 0 && qStr.toLowerCase().includes(' or ')) {
          opts = qStr.split(/ or /i).map((p) => p.replace(/[?.,!]/g, '').trim()).filter(Boolean);
        }

        return {
          question: qStr,
          options: opts,
        };
      }

      return null;
    })
    .filter(Boolean);
};

const BICYCLE_INCOMPATIBLE_KEYWORDS = [
  'engine oil', 'motor oil', 'spark plug', 'transmission fluid', 'radiator',
  'coolant', 'carburetor', 'fuel injector', 'alternator', 'exhaust pipe',
  'starter motor', 'oil filter', 'clutch fluid', 'power steering',
];

export const normalizeMaintenanceTasks = (tasks, vehicleContext = {}) => {
  if (!Array.isArray(tasks)) return [];
  const isBicycle = String(vehicleContext?.type || '').toLowerCase() === 'bicycle';

  const normalized = tasks.map((item, idx) => {
    let title = '';
    let service_type = 'General Inspection';
    let description = '';
    let urgency = 'Routine';
    let is_inspection = true;

    if (typeof item === 'string') {
      title = item.trim();
      description = `Inspect reported issue: ${item}`;
    } else if (item && typeof item === 'object') {
      title = String(item.title || item.name || `Inspection task ${idx + 1}`).trim();
      service_type = String(item.service_type || item.type || 'General Inspection').trim();
      description = String(item.description || item.reason || '').trim();
      urgency = String(item.urgency || 'Routine').trim();
      is_inspection = item.is_inspection !== false;
    }

    if (!title) return null;

    const uUpper = urgency.toUpperCase();
    if (uUpper.includes('IMMEDIATE')) urgency = 'Immediate';
    else if (uUpper.includes('URGENT') || uUpper.includes('HIGH')) urgency = 'Urgent';
    else if (uUpper.includes('MODERATE') || uUpper.includes('MEDIUM')) urgency = 'Moderate';
    else urgency = 'Routine';

    if (isBicycle) {
      const combined = `${title} ${service_type} ${description}`.toLowerCase();
      if (BICYCLE_INCOMPATIBLE_KEYWORDS.some(kw => combined.includes(kw))) {
        return null;
      }
    }

    return {
      title,
      service_type,
      description: description || `Recommended inspection: ${title}`,
      urgency,
      is_inspection,
      ...(item && typeof item === 'object' ? {
        what_to_do: item.what_to_do || undefined,
        why_it_matters: item.why_it_matters || undefined,
        when_due: item.when_due || undefined,
        skill_level: item.skill_level || undefined,
        completion_check: item.completion_check || undefined,
      } : {}),
    };
  }).filter(Boolean);

  return normalized.slice(0, 5);
};

export const normalizeSmartRecommendations = (recommendations, vehicleContext = {}) => {
  if (!Array.isArray(recommendations)) return [];
  const isBicycle = String(vehicleContext?.type || '').toLowerCase() === 'bicycle';

  const normalized = recommendations.map((item, idx) => {
    let title = '';
    let problem = '';
    let preventive_action = '';
    let reason = '';
    let warning_signs = '';
    let safety_precaution = '';

    if (typeof item === 'string') {
      title = item.trim();
      problem = 'Reported vehicle symptom';
      preventive_action = item.trim();
      reason = 'Helps prevent recurrence and component degradation.';
      warning_signs = 'Watch for unusual sounds, handling changes, or warning lights.';
      safety_precaution = 'Consult a certified mechanic if symptoms persist or worsen.';
    } else if (item && typeof item === 'object') {
      title = String(item.title || item.name || `Preventive Tip ${idx + 1}`).trim();
      problem = String(item.problem || item.issue || '').trim();
      preventive_action = String(item.preventive_action || item.action || item.recommendation || '').trim();
      reason = String(item.reason || item.description || 'Helps avoid recurring component stress.').trim();
      warning_signs = String(item.warning_signs || item.signs || 'Unusual noises, warning lights, or abnormal feel.').trim();
      safety_precaution = String(item.safety_precaution || item.safety || 'Seek professional inspection if issue persists.').trim();
    }

    if (!title && !preventive_action) return null;
    if (!title) title = preventive_action.slice(0, 40);
    if (!preventive_action) preventive_action = title;

    if (isBicycle) {
      const combined = `${title} ${problem} ${preventive_action} ${reason}`.toLowerCase();
      if (BICYCLE_INCOMPATIBLE_KEYWORDS.some(kw => combined.includes(kw))) {
        return null;
      }
    }

    return {
      title,
      problem: problem || 'Preventive maintenance',
      preventive_action,
      reason,
      warning_signs,
      safety_precaution,
      ...(item && typeof item === 'object' && item.category_section
        ? { category_section: item.category_section }
        : {}),
    };
  }).filter(Boolean);

  return normalized.slice(0, 5);
};

// ---------------------------------------------------------------------------
// Public entry point: relevance gate -> pipeline -> language enforcement
// ---------------------------------------------------------------------------

const MEDIA_PLACEHOLDERS = {
  image: 'Visual component analysis',
  video: 'Visual and audio vehicle video analysis',
  audio: 'Audio recording of engine or vehicle noise',
};

const REFUSING_VERDICTS = new Set([
  RELEVANCE_VERDICT.UNRELATED,
  RELEVANCE_VERDICT.INJECTION,
]);

// Client-supplied history is untrusted: strip prior user turns that were
// unrelated or tried to manipulate the assistant so they cannot steer the model.
const sanitizeHistoryForScope = (history, vehicleContext) => {
  if (!Array.isArray(history)) return [];
  return history.map((turn) => {
    if (String(turn?.role || '').toLowerCase() !== 'user') return turn;
    const content = String(turn?.content || turn?.text || '');
    const verdict = evaluateRelevance({ text: content, history: [], vehicleContext });
    if (verdict.verdict === RELEVANCE_VERDICT.UNRELATED || verdict.verdict === RELEVANCE_VERDICT.INJECTION) {
      return { ...turn, content: '[unrelated content removed]', text: '[unrelated content removed]' };
    }
    if (verdict.verdict === RELEVANCE_VERDICT.MIXED) {
      return { ...turn, content: verdict.relevantText, text: verdict.relevantText };
    }
    return turn;
  });
};

export const processDiagnosisRequest = async (payload) => {
  const diagnosis = payload?.diagnosis || {};
  const userContext = payload?.user_context || {};
  const vehicleContext = payload?.vehicle_context || {};
  const savedLanguage = userContext.language || 'en';
  const language = normLang(savedLanguage);
  const requestId = payload?.request_id;
  const inputType = diagnosis.input_type === 'voice' ? 'audio' : diagnosis.input_type;
  const hasMedia = Boolean(diagnosis.media_base64);
  const isStepClarification = Boolean(
    diagnosis.step_context
    && typeof diagnosis.step_context === 'object'
    && (diagnosis.step_context.step_title || diagnosis.step_context.guide_title)
  );

  const evaluation = evaluateRelevance({
    text: isStepClarification
      ? `${diagnosis.step_context.guide_title || ''} ${diagnosis.step_context.step_title || ''} ${diagnosis.symptoms || ''}`
      : diagnosis.symptoms,
    history: diagnosis.history,
    hasMedia,
    vehicleContext,
    inputType,
  });

  logger.info('AI_RELEVANCE_EVALUATED', requestId, {
    verdict: evaluation.verdict,
    reasons: evaluation.reasons,
    hasMedia,
    inputType,
    isStepClarification,
    resolvedLanguage: language,
  });

  // Unrelated or manipulative requests never reach the model, so an unrelated
  // question cannot be answered before (or after) being refused. Unclear ones do:
  // a word list cannot know every symptom, and the model marks real strays out_of_scope.
  // For active maintenance step clarification, only refuse explicit prompt injection.
  const shouldRefuse = isStepClarification
    ? evaluation.verdict === RELEVANCE_VERDICT.INJECTION
    : REFUSING_VERDICTS.has(evaluation.verdict);
  if (shouldRefuse) {
    return {
      success: true,
      ai_source: 'relevance_gate',
      model: 'deterministic',
      diagnosis: buildScopeResponse(evaluation, { language, vehicleContext }),
    };
  }

  let effectivePayload = payload;
  if (evaluation.verdict === RELEVANCE_VERDICT.MIXED || (Array.isArray(diagnosis.history) && diagnosis.history.length > 0)) {
    const sanitizedSymptoms = evaluation.verdict === RELEVANCE_VERDICT.MIXED
      ? (evaluation.relevantText || MEDIA_PLACEHOLDERS[inputType] || MEDIA_PLACEHOLDERS.image)
      : diagnosis.symptoms;

    let sanitizedRoot = diagnosis.root_symptom;
    if (sanitizedRoot) {
      const rootEval = evaluateRelevance({ text: sanitizedRoot, history: [], hasMedia: false, vehicleContext });
      if (rootEval.verdict === RELEVANCE_VERDICT.MIXED) sanitizedRoot = rootEval.relevantText;
      else if (rootEval.verdict !== RELEVANCE_VERDICT.RELEVANT) sanitizedRoot = sanitizedSymptoms;
    }

    effectivePayload = {
      ...payload,
      diagnosis: {
        ...diagnosis,
        symptoms: sanitizedSymptoms,
        root_symptom: sanitizedRoot,
        history: sanitizeHistoryForScope(diagnosis.history, vehicleContext),
      },
    };
  }

  let result = await runDiagnosisPipeline(effectivePayload);

  // One corrective retry when the saved language preference was not honoured.
  if (result?.language_mismatch && !userContext.language_retry) {
    logger.warn('AI_LANGUAGE_RETRY', requestId, { expected: language });
    const retryPayload = {
      ...effectivePayload,
      request_id: `${requestId}_lang`,
      user_context: { ...userContext, language_retry: true },
    };
    try {
      const retried = await runDiagnosisPipeline(retryPayload);
      if (retried && !retried.language_mismatch) result = retried;
    } catch (retryError) {
      logger.warn('AI_LANGUAGE_RETRY_FAILED', requestId, { error: retryError.message });
    }
  }

  if (
    evaluation.verdict === RELEVANCE_VERDICT.MIXED
    && result?.diagnosis
    && !result.diagnosis.out_of_scope
  ) {
    result = {
      ...result,
      diagnosis: {
        ...result.diagnosis,
        scope_notice: buildScopeNotice({ language, vehicleContext }),
      },
    };
  }

  return result;
};
