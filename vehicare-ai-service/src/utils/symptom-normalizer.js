import crypto from 'crypto';

export const normalizeText = (text) => {
  if (!text || typeof text !== 'string') {
    return '';
  }

  let normalized = text.toLowerCase().trim();

  // Strip punctuation and symbols while preserving Unicode letters and digits across English and Filipino
  normalized = normalized.replace(/[^\p{L}\p{N}\s]/gu, ' ');

  // Collapse multiple whitespaces
  normalized = normalized.replace(/\s+/g, ' ').trim();

  return normalized;
};

export const normalizeSymptom = (symptoms) => {
  const norm = normalizeText(symptoms);
  if (!norm) return '';

  const fillers = ['my', 'the', 'a', 'an', 'is', 'are', 'was', 'were', 'it', 'when', 'i'];
  const words = norm.split(' ').filter((w) => w && !fillers.includes(w));

  return words.join('_');
};

export const hashMedia = (mediaBase64) => {
  if (!mediaBase64 || typeof mediaBase64 !== 'string') return null;
  const cleanBase64 = mediaBase64.replace(/^data:[^;]+;base64,/i, '').trim();
  if (!cleanBase64) return null;
  return crypto.createHash('sha256').update(cleanBase64).digest('hex');
};

/**
 * Check if a query is a context-dependent follow-up question (e.g. "what should I do next?").
 * These must not be cached without conversation history to prevent cross-user context pollution.
 */
export const isContextDependentFollowUp = (text) => {
  if (!text || typeof text !== 'string') return false;
  const normalized = normalizeText(text);

  const shortAnswers = [
    'yes', 'no', 'yep', 'nope', 'yeah', 'nah', 'oo', 'hindi',
    'only when accelerating', 'only when cold', 'only when hot',
    'when turning key', 'after driving', 'front right', 'front left',
    'rear right', 'rear left', 'none', 'wala', 'meron', 'hindi ko alam',
    'i don t know', 'dont know', 'not sure',
  ];
  if (shortAnswers.includes(normalized)) return true;

  const followUpPhrases = [
    'what next',
    'what should i do next',
    'what to do next',
    'what now',
    'what should i do now',
    'how about that',
    'what about that',
    'tell me more',
    'and then',
    'why is that',
    'what else',
    'explain more',
    'how do i do that',
    'ano susunod',
    'anong gagawin ko',
    'ano sunod',
  ];

  return followUpPhrases.some((phrase) => normalized === phrase || normalized.startsWith(`${phrase} `));
};

/**
 * Check if the text explicitly states there is no defect, fault, or problem (e.g. user clarifies they just want to change or upgrade a part).
 */
export const isNoDefectClarification = (text) => {
  if (!text || typeof text !== 'string') return false;
  const norm = normalizeText(text);
  if (!norm) return false;

  const noDefectPhrases = [
    'nothing lang',
    'wala lang',
    'walang sira',
    'walang problema',
    'wala naman sira',
    'walang basag',
    'no problem',
    'nothing wrong',
    'nothing is wrong',
    'nothing broken',
    'nothing is broken',
    'not broken',
    'just want to change',
    'i just want to change',
    'gusto ko lang palitan',
    'gusto ko lang magpalit',
    'palitan ko lang',
    'just want to replace',
    'just want to upgrade',
    'gusto ko lang i upgrade',
    'gusto ko lang upgrade',
    'routine change',
    'routine maintenance',
    'routine replacement',
    'preventive maintenance',
  ];

  return noDefectPhrases.some((phrase) => norm.includes(phrase));
};

/**
 * Check if a query represents maintenance, DIY how-to replacement, cleaning, or upgrade guidance.
 */
export const isMaintenanceOrHowToIntent = (text) => {
  if (!text || typeof text !== 'string') return false;
  if (isNoDefectClarification(text)) return true;

  const norm = normalizeText(text);
  if (!norm) return false;

  const maintenancePhrases = [
    'how to change',
    'how do i change',
    'help me change',
    'help me replace',
    'change my',
    'change the',
    'replace my',
    'replace the',
    'how to replace',
    'how do i replace',
    'want to change',
    'want to replace',
    'paano magpalit',
    'paano palitan',
    'palit ng',
    'palitan ang',
    'how to install',
    'how do i install',
    'paano mag install',
    'how to upgrade',
    'paano mag upgrade',
    'how to clean',
    'paano maglinis',
    'how to change oil',
    'how do i change oil',
    'paano mag change oil',
    'change oil guide',
    'oil change steps',
    'how to bleed',
    'paano mag bleed',
    'maintenance guide',
    'diy guide',
    'diy steps',
    'step by step guide',
    'how to maintain',
    'how do i maintain',
  ];

  const matchesMaintenance = maintenancePhrases.some((phrase) => norm.includes(phrase));
  if (!matchesMaintenance) return false;

  const activeDefectWords = [
    'smoke', 'smoking', 'leak', 'leaking', 'knock', 'knocking', 'grind', 'grinding',
    'won t start', 'wont start', 'cannot start', 'overheating', 'overheat',
    'squeal', 'squealing', 'rattle', 'shaking', 'vibrating', 'broken', 'damaged',
    'failed', 'failure', 'stuck', 'sira'
  ];
  const hasActiveDefect = activeDefectWords.some((word) => norm.includes(word));
  if (hasActiveDefect) {
    return false;
  }

  return true;
};

/**
 * Check if a query or diagnosis represents repair guidance (e.g. "how to repair", "how to fix", maintenance guides).
 */
export const isRepairGuideIntent = (text) => {
  if (!text || typeof text !== 'string') return false;
  const lower = text.toLowerCase();
  const repairPatterns = [
    'how to repair',
    'how to fix',
    'repair guide',
    'repair steps',
    'step by step repair',
    'replacement guide',
    'how to replace',
    'paano ayusin',
    'paano palitan',
    'diy repair',
  ];
  return repairPatterns.some((pattern) => lower.includes(pattern)) || isMaintenanceOrHowToIntent(text);
};

const ADD_VEHICLE_REQUEST_RE = /\b(?:add|register|save|create|include|enroll|idagdag|i-?add|ilagay)\b[^.?!\n]{0,50}\b(?:vehicle|car|motorcycle|motorbike|motor|bike|bicycle|scooter|truck|van|suv|sasakyan|kotse|garage)\b/i;
const NEW_VEHICLE_RE = /\b(?:new|another|second|custom)\s+(?:vehicle|car|motorcycle|motorbike|motor|bike|bicycle|scooter|truck|van|suv|sasakyan|kotse)\b/i;
const ADD_VEHICLE_PROMPT_RE = /\b(?:add|register|save)\b[^.?!\n]{0,40}\b(?:vehicle|garage)\b|\bwhich vehicle\b|\bvehicle type\b|\b(?:brand|make)\b[^.?!\n]{0,30}\bmodel\b|\bwhat year\b|\bwhat type of vehicle\b/i;
const SYMPTOM_CUE_RE = /\b(?:noise|sound|smoke|leak|vibrat|shak|stall|won'?t start|overheat|grind|squeak|squeal|whine|hiss|clunk|thud|misfir|wobbl|knock|rattle|warning light|check engine|broken|not working|ayaw|sira|ingay|usok|tagas)\b/i;

/**
 * True when the previous assistant turn was collecting details for a new
 * vehicle, so a short reply such as "motorcycle yamaha sniper 150 2017" is a
 * vehicle-registration answer rather than a symptom or a different-vehicle
 * mismatch.
 */
export const isAddVehicleFlowContinuation = (text, history = []) => {
  if (!text || typeof text !== 'string' || !Array.isArray(history) || history.length === 0) return false;
  if (SYMPTOM_CUE_RE.test(text)) return false;
  const lastAssistant = [...history]
    .reverse()
    .find((turn) => String(turn?.role || '').toLowerCase() !== 'user');
  const lastText = String(lastAssistant?.content || lastAssistant?.text || '');
  if (!lastText || !ADD_VEHICLE_PROMPT_RE.test(lastText)) return false;
  return normalizeText(text).split(' ').length <= 14;
};

/**
 * Check if a query represents a conversational vehicle management, maintenance planning,
 * logging, expense inquiry, priority ranking, or proactive briefing action.
 */
// "Move my oil change to Friday" or "ilipat mo yung brake check sa Lunes" is a calendar request, not a symptom.
const RESCHEDULE_RE = /\b(?:reschedule|postpone|ipagpaliban)\b|\b(?:move|cancel|ilipat|i-?move|i-?cancel|i-?reschedule)\b.{0,40}\b(?:service|maintenance|reminder|schedule|appointment|oil change|check-?up|inspection|tune-?up|task|brake check|replacement)\b/i;

// Something is wrong with the vehicle: these messages belong to the diagnosis, even when phrased as a question.
const TROUBLE_RE = /\b(?:(?:knock|squeak|squeal|grind|rattl|clunk|leak|smok|vibrat|overheat|stall|misfir|wobbl)\w*|smell|shaking|slip|damaged|stuck|fail\w*|defect\w*|problem\w*|issue|symptom|fault|wrong|caus\w*|pull(?:s|ing)?|rough|idling|hard to|flicker\w*|dies|dead|drain\w*|lost|loose|umuusok|namamatay|namatay|nanginginig|tumutunog|lumalagutok|mahina|matigas|mabagal|hirap|umiinit|nag-?iinit|hindi gumagana)\b/i;
export const describesTrouble = (text) => SYMPTOM_CUE_RE.test(text) || TROUBLE_RE.test(text);

// The user's own records, dates, money and app data. Only the assistant prompt can see or change those.
const RECORDS_RE = /\b(?:health score|registration|rehistro|insurance|spend|spent|na?gastos|gastos|(?:service|maintenance|repair) (?:history|record|log)s?|history ng (?:maintenance|service)|next (?:oil change|service|maintenance|tune-?up|check-?up|pms)|repair shops?|talyer|mechanic near|near me|(?:summary|summarize|buod)\b.{0,20}\b(?:vehicle|car|motor|motorcycle|bike|maintenance|sasakyan)|(?:mark|set|tag)\b.{0,40}\b(?:done|completed?|finished)|(?:delete|remove|burahin|tanggalin)\b.{0,40}\b(?:task|reminder|record|schedule|maintenance)|(?:remind|paalala\w*)|(?:since|mula)\b.{0,20}\b(?:last|huling))\b/i;

// "What oil should I use", "ano dapat unahin": a question or request, not a report of something wrong.
const ASKING_RE = /^(?:(?:hey|hi|revy|please|pls|can you|could you|pwede (?:mo )?bang?)[, ]+)*(?:what|which|when (?:is|was|does|do|did|should|will)|how (?:much|many|often|long|far|do|does|should|can)|where|show|find|list|give|log|record|i-?log|ano|anong|alin|kailan|magkano|ilan|ilang|gaano|paano|saan|ipakita)\b/i;
export const isPlainQuestion = (text) => ASKING_RE.test(String(text || '').trim()) && !describesTrouble(text);

export const isVehicleOrMaintenanceActionIntent = (text, history = []) => {
  if (!text || typeof text !== 'string') return false;
  const norm = normalizeText(text);
  if (!norm) return false;

  if (RECORDS_RE.test(text) && !describesTrouble(text)) return true;

  if (ADD_VEHICLE_REQUEST_RE.test(text) || NEW_VEHICLE_RE.test(text) || isAddVehicleFlowContinuation(text, history)) {
    return true;
  }

  if (RESCHEDULE_RE.test(text)) return true;

  const actionPhrases = [
    'add vehicle', 'add my vehicle', 'add a vehicle', 'register vehicle', 'create vehicle',
    'new vehicle', 'save vehicle', 'dagdag sasakyan', 'dagdag motor', 'dagdag bike',
    'switch vehicle', 'switch active vehicle', 'change vehicle', 'change active vehicle',
    'select vehicle', 'switch to my', 'lipat sasakyan', 'lipat sa',
    'my vehicles', 'list vehicles', 'show my vehicles', 'all vehicles', 'all my vehicles',
    'schedule maintenance', 'schedule service', 'set maintenance', 'set reminder', 'remind me to',
    'schedule oil change', 'upcoming maintenance', 'pending maintenance', 'maintenance schedule',
    'generate maintenance plan', 'maintenance plan', 'plan maintenance',
    'complete maintenance', 'complete task', 'mark as done', 'mark as completed', 'tapos na ang',
    'log maintenance', 'log service', 'record repair', 'record maintenance', 'nagpalit ako',
    'nagpagawa ako', 'repair outcome',
    'how much have i spent', 'total expenses', 'maintenance expenses', 'repair expenses',
    'repair costs', 'summarize expenses', 'magkano nagastos',
    'vehicle priority', 'which vehicle needs attention', 'rank vehicles', 'rank my vehicles',
    'priority vehicle', 'ano dapat unahin',
    'daily briefing', 'proactive briefing', 'vehicle briefing', 'what should i do today',
    'status of my vehicle', 'care report', 'vehicle report', 'kumusta sasakyan ko',
  ];

  return actionPhrases.some((phrase) => norm.includes(phrase));
};
