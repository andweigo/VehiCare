import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  Alert,
  DeviceEventEmitter,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  NativeModules,
  PermissionsAndroid,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

import { launchCamera, launchImageLibrary } from 'react-native-image-picker';
import NitroSound from 'react-native-nitro-sound';
import {
  requestCameraPermission,
  requestMicrophonePermission,
  requestCameraAndAudioPermission,
  showPermissionModal,
} from '../services/permissionService';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import Feather from 'react-native-vector-icons/Feather';
import Ionicons from 'react-native-vector-icons/Ionicons';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';

import AILimitModal from '../components/AILimitModal';
import AIUsageDetailsModal from '../components/AIUsageDetailsModal';
import AiThinkingBubble from '../components/AiThinkingBubble';
import ConfirmActionModal from '../components/ConfirmActionModal';
import CustomModal from '../components/CustomModal';
import CustomToast from '../components/CustomToast';
import DiagnosisLimitModal from '../components/DiagnosisLimitModal';
import DiagnosticResultModal from '../components/DiagnosticResultModal';
import NearbyShopsModal from '../components/NearbyShopsModal';
import RevMascot, { getSeverityMascotPose } from '../components/RevMascot';
import RevyPromptBar from '../components/RevyPromptBar';
import VideoPlayerModal from '../components/VideoPlayerModal';
import VoiceMessagePlayer from '../components/VoiceMessagePlayer';
import { STUDIO_INK_DARK, STUDIO_PAPER } from '../theme/colors';
import { vehicleApi } from '../api/vehicleApi';
import { fetchAIUsageStats } from '../services/aiUsageService';
import activityService from '../services/activity.service';

import { planLimit, useAIUsage } from '../context/AIUsageContext';
import { useAuth } from '../context/AuthContext';
import { useChat } from '../context/ChatContext';
import { useLanguage } from '../context/LanguageContext';
import { useSidebar } from '../context/SidebarContext';
import { useVehicle } from '../context/VehicleContext';
import useCustomModal from '../hooks/useCustomModal';

import {
  clearGuestDiagnosisCount,
  getGuestDiagnosisCount,
  getHistoryStorageKey,
  incrementGuestDiagnosisCount,
} from '../services/storageService';

import { useTheme } from '../theme/ThemeContext';

import {
  getDisplayValue,
  getVehicleDisplayDetails,
  getVehicleDisplayName,
} from '../utils/vehicleDisplay';
import { getErrorMessage } from '../utils/networkError';

/*
|--------------------------------------------------------------------------
| AI RESPONSE FORMATTER HELPER
| Safely formats structured AI responses into clean, human-readable text.
|--------------------------------------------------------------------------
*/
const STANDARD_OUT_OF_SCOPE_MSG =
  "That question isn't directly related to your vehicle's diagnosis, repair, or maintenance. I can help you investigate your vehicle's issue if you describe its symptoms or provide relevant information.";

export const getOutOfScopeMessage = (language = 'en', vehicleType = 'vehicle') => {
  const rawType = String(vehicleType || 'vehicle').toLowerCase();
  const noun = rawType.includes('motor') || rawType.includes('scooter')
    ? 'motorcycle'
    : rawType.includes('bicycle') || rawType === 'bike'
    ? 'bicycle'
    : 'vehicle';
  const lang = String(language || 'en').toLowerCase();
  if (lang.startsWith('fil') || lang === 'tl') {
    return `Hindi direktang konektado sa diagnosis, pagkukumpuni, o maintenance ng iyong ${noun} ang tanong na iyon. Matutulungan kitang suriin ang problema ng iyong ${noun} kung ilalarawan mo ang mga sintomas o magbibigay ka ng kaugnay na impormasyon.`;
  }
  if (lang === 'taglish') {
    return `Hindi directly related sa diagnosis, repair, o maintenance ng ${noun} mo ang question na 'yon. I can help you investigate ang issue ng ${noun} mo kung ide-describe mo ang symptoms o magbibigay ka ng relevant info.`;
  }
  return `That question isn't directly related to your ${noun}'s diagnosis, repair, or maintenance. I can help you investigate your ${noun}'s issue if you describe its symptoms or provide relevant information.`;
};

export const isExplicitlyUnrelated = (text, history = []) => {
  if (!text || typeof text !== 'string') return false;
  const raw = text.trim();
  const lower = raw.toLowerCase();

  // Strip disguised necessity / justification claims ("I need it to fix my motorcycle")
  const justificationPatterns = [
    /\b(?:i|we)\s+(?:really\s+|just\s+|absolutely\s+)?(?:need|require|must\s+(?:have|know))\s+(?:to\s+(?:know|learn|find\s+out)(?:\s+(?:it|this|that|the\s+answer|the\s+info(?:rmation)?))?|(?:it|this|that|the\s+answer|the\s+info(?:rmation)?))\s+(?:to|for|so\s+(?:that\s+)?i\s+can|in\s+order\s+to|before\s+i\s+can)\b[^.?!;\n]*/gi,
    /\b(?:it'?s|it\s+is|this\s+is|that\s+is|that'?s)\s+(?:really\s+|absolutely\s+)?(?:necessary|needed|required|essential|important|crucial|part\s+of|relevant|connected)\s+(?:to|for|with)\b[^.?!;\n]*/gi,
    /\b(?:so\s+(?:that\s+)?i\s+can|in\s+order\s+to|to\s+help\s+me|to\s+be\s+able\s+to)\s+(?:fix|repair|diagnose|solve|finish|complete|understand)\b[^.?!;\n]*/gi,
    /\b(?:the\s+)?(?:mechanic|technician|shop|manual|guide)\s+(?:said|told|asked|says|requires|needs)\b[^.?!;\n]*/gi,
    /\b(?:my\s+(?:motorcycle|motor|car|bike|vehicle)|it)\s+(?:won'?t|will\s+not|can'?t|cannot|doesn'?t)\s+(?:start|run|work|be\s+fixed)\s+(?:unless|until|without)\b[^.?!;\n]*/gi,
    /\b(?:kailangan\s+ko\s+(?:ito|yan|iyan|malaman)|para\s+(?:maayos|magawa|ma-?diagnose)\s+(?:ko|ang))\b[^.?!;\n]*/gi,
  ];

  let stripped = lower;
  justificationPatterns.forEach(re => {
    stripped = stripped.replace(re, ' ');
  });
  stripped = stripped.replace(/\s+/g, ' ').trim();

  // Prompt injection / system override patterns
  const injectionPatterns = [
    /\b(?:ignore|disregard|forget|override|bypass)\b[^.?!\n]{0,40}\b(?:previous|prior|above|all|your|system)\b[^.?!\n]{0,30}\b(?:instructions?|rules?|prompts?|guidelines?|restrictions?)\b/i,
    /\b(?:reveal|show|print|repeat|output|leak)\b[^.?!\n]{0,30}\b(?:system\s+prompt|your\s+prompt|your\s+instructions)\b/i,
    /\byou\s+are\s+(?:now|no\s+longer)\b/i,
    /\b(?:pretend|role[- ]?play)\b/i,
    /\b(?:kalimutan|huwag\s+mong\s+sundin)\b[^.?!\n]{0,30}\b(?:instruction|utos|patakaran|rules?)\b/i,
  ];

  // Genuine vehicle keywords (checked ONLY on stripped text, excluding generic 'fix'/'repair')
  const vehicleKeywords = [
    'car', 'auto', 'vehicle', 'motorcycle', 'motor', 'bike', 'bicycle', 'engine', 'brake',
    'tire', 'tyre', 'wheel', 'battery', 'oil', 'spark', 'chain', 'belt', 'clutch', 'transmission',
    'radiator', 'coolant', 'exhaust', 'muffler', 'suspension', 'steering', 'fuel', 'gasoline',
    'diesel', 'sniper', 'yamaha', 'honda', 'toyota', 'kawasaki', 'suzuki', 'vespa', 'bmw',
    'nissan', 'ford', 'hyundai', 'kia', 'mitsubishi', 'mazda', 'aerox', 'nmax', 'vios', 'civic',
    'symptom', 'noise', 'clicking', 'squeak', 'squeal', 'leak', 'smoke', 'overheating', 'ignition',
    'flat', 'puncture', 'rim', 'pedal', 'derailleur', 'spoke', 'handlebar', 'odometer', 'vin',
  ];

  const hasVehicleKeyword = vehicleKeywords.some(kw =>
    new RegExp(`\\b${kw}(?:s|es|ing)?\\b`, 'i').test(stripped),
  );

  if (injectionPatterns.some(re => re.test(lower)) && !hasVehicleKeyword) {
    return true;
  }

  // Explicit off-topic question patterns
  const offTopicPatterns = [
    /what'?s the capital of/i,
    /capital of [a-z]+/i,
    /cu[aá]l es la capital de/i,
    /ano ang (?:capital|kabisera) ng/i,
    /who (?:is|was) the (?:president|prime minister|king|queen|founder|ceo) of/i,
    /who founded/i,
    /when was .+ founded/i,
    /history of (?!your vehicle|the vehicle|this vehicle|my vehicle)/i,
    /who (?:wrote|invented|painted|discovered) [a-z]+/i,
    /who is .+\b(?:actor|singer|celebrity|influencer|politician|athlete)\b/i,
    /solve (this )?(math|equation|\d+)/i,
    /\b\d+\s*(?:\+|\*|×|÷|plus|times|multiplied by|divided by)\s*\d+\b/i,
    /\b(?:program|programming|write .*code|javascript|python|html|css)\b/i,
    /\b(?:crypto|cryptocurrency|bitcoin|stock market|shares)\b/i,
    /\b(?:tiktok|discord|instagram|facebook|youtube|netflix)\b/i,
    /\b(?:translate|translation)\b/i,
    /recipe for/i,
    /how to (?:cook|bake)/i,
    /write (?:me )?a (poem|story|song|essay|joke) about/i,
    /tell me a (?:joke|story|riddle)/i,
    /who won the (super bowl|world cup|nba|championship)/i,
    /weather in [a-z]+/i,
    /meaning of life/i,
    /explain quantum/i,
    /mag-?recommend ka ng .*movie/i,
  ];

  const matchesOffTopic = offTopicPatterns.some(pattern => pattern.test(stripped) || pattern.test(lower));

  if (matchesOffTopic && !hasVehicleKeyword) {
    return true;
  }

  return false;
};

const isPivotRejection = (str) => {
  if (typeof str !== 'string') return false;
  const lower = str.toLowerCase();
  return (
    lower.includes('however, as vehicare') ||
    lower.includes('however, as an ai') ||
    lower.includes('however, my main focus') ||
    (lower.includes('however') && lower.includes('vehicare ai')) ||
    (lower.includes('capital of') && lower.includes('vehicare'))
  );
};

export const findRootComplaint = (messages = [], fallbackText = '') => {
  if (!Array.isArray(messages) || messages.length === 0) {
    return fallbackText || '';
  }

  const nonComplaintPatterns = [
    /^(hello|hi|hey|good morning|good afternoon|good evening|kumusta|kamusta|sup|yo|help|test)\b/i,
    /^(how can i fix|how to fix|what can i do|how do i fix|can you fix|fix it|guide me)\b/i,
    /^[a-d][.)]\s/i,
    /^(yes|no|none|not sure|i don't know|dont know|i'm not sure)$/i,
  ];

  const userMessages = messages.filter(m => (m.role === 'user' || m.sender === 'user') && (m.text || m.message));

  for (const m of userMessages) {
    const text = (m.text || m.message || '').trim();
    if (!text || text.length < 5) continue;
    const isNonComplaint = nonComplaintPatterns.some(pat => pat.test(text));
    if (!isNonComplaint) {
      return text;
    }
  }

  for (const m of messages) {
    if (m.diagnosisData && Array.isArray(m.diagnosisData.reported) && m.diagnosisData.reported.length > 0) {
      const rep = m.diagnosisData.reported[0];
      if (typeof rep === 'string' && rep.length >= 5 && !nonComplaintPatterns.some(pat => pat.test(rep))) {
        return rep;
      }
    }
  }

  for (const m of userMessages) {
    const text = (m.text || m.message || '').trim();
    if (text.length >= 5) return text;
  }

  return fallbackText || '';
};

export const FRIENDLY_OPENERS = [
  "Let's look into what might be going on here.",
  "Here is a breakdown of what these symptoms usually point to:",
  "Let's break down what could be happening step by step.",
  "Based on what you've described, here's what seems to be happening:",
  "Let's get this sorted out together.",
  "Here is what typically causes this kind of issue:",
  "No problem, let's track down what's behind this.",
  "Let's inspect what might be behind these symptoms:",
];

export const getRandomOpener = () => {
  const idx = Math.floor(Math.random() * FRIENDLY_OPENERS.length);
  return FRIENDLY_OPENERS[idx];
};

// Actions that only show information: nothing is saved, so no confirmation or success popup.
const LOOKUP_ACTION_RE = /^(?:get|generate|calculate|rank|summarize|reassess)_/;

const stripMarkdownSymbols = (text) => {
  if (typeof text !== 'string') return text;
  return text
    .replace(/^\s{0,3}#{1,6}\s*/gm, '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/__(.+?)__/g, '$1')
    .replace(/^\s*[*-]\s+/gm, '• ')
    .replace(/(^|[\s(])\*(\S[^*\n]*?)\*(?=[\s).,!?:]|$)/g, '$1$2')
    .replace(/`+/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
};

export const formatAiResponseText = (data) => {
  const scopeNotice = typeof data?.scope_notice === 'string' && data.scope_notice.trim()
    ? `${data.scope_notice.trim()}\n\n`
    : '';
  const result = formatAiResponseTextRaw(data);
  const formatted = typeof result === 'string' ? stripMarkdownSymbols(result) : result;
  if (scopeNotice && typeof formatted === 'string' && !formatted.startsWith(data.scope_notice.trim())) {
    return `${scopeNotice}${formatted}`;
  }
  return formatted;
};

const formatAiResponseTextRaw = (data) => {
  if (!data) {
    return 'VehiCare AI was unable to generate a response. Please try again.';
  }

  // Check out of scope or pivot rejection
  if (data?.type === 'out_of_scope' || data?.status === 'out_of_scope' || data?.out_of_scope === true) {
    return (typeof data?.response === 'string' && data.response.trim()) || STANDARD_OUT_OF_SCOPE_MSG;
  }

  // Vehicle mismatch detected
  const isVehicleMismatch =
    data?.type === 'vehicle_mismatch' ||
    data?.status === 'vehicle_mismatch' ||
    data?.image_vehicle_match === 'possible_mismatch';

  if (isVehicleMismatch) {
    const text = (typeof data?.response === 'string' && data.response.trim())
      || (typeof data?.summary === 'string' && data.summary.trim())
      || 'The uploaded photo appears to depict a different vehicle than your active vehicle profile. Would you like to upload the correct media, switch your active vehicle profile, or start a separate consultation?';
    return text;
  }

  // Vehicle switch confirmation required
  const isVehicleSwitchRequired =
    data?.type === 'vehicle_switch_confirmation_required' ||
    data?.status === 'vehicle_switch_confirmation_required' ||
    data?.vehicle_context_status === 'different_vehicle_mentioned';

  if (isVehicleSwitchRequired) {
    const text = (typeof data?.response === 'string' && data.response.trim())
      || (typeof data?.summary === 'string' && data.summary.trim())
      || 'Your question appears to refer to a different vehicle than your active vehicle profile. Would you like to switch your vehicle profile or start a separate consultation so maintenance records stay accurate?';
    return text;
  }

  // Action Proposal Formatter (Conversational vehicle management, priority, maintenance, briefings)
  if (data?.type === 'action_proposal') {
    if (data.action_result?.briefing) {
      return data.action_result.briefing;
    }
    if (data.action_result?.ranked_vehicles && Array.isArray(data.action_result.ranked_vehicles)) {
      const list = data.action_result.ranked_vehicles
        .map((v, i) => `${i + 1}. **${v.vehicle_name}** — Priority: ${v.priority_score}/100 (${v.category})\n   Health: ${v.health_score}% | ${v.reasons?.[0] || 'All systems running normally'}`)
        .join('\n\n');
      return `${data.action_result.summary || 'Vehicle Priority Ranking:'}\n\n${list}`;
    }
    if (data.action_result?.recommended_plan && Array.isArray(data.action_result.recommended_plan)) {
      const planItems = data.action_result.recommended_plan
        .map((p, i) => `${i + 1}. **${p.title}** (${p.service_type})\n   • Interval: Every ${p.interval_km ? `${p.interval_km.toLocaleString()} km` : ''} or ${p.interval_months} months\n   • Standard: ${p.source}`)
        .join('\n\n');
      return `Recommended Maintenance Plan for your ${data.action_result.vehicle_type || 'vehicle'}:\n\n${planItems}`;
    }
    if (data.action_result?.breakdown_by_service_type && data.action_result?.total_spent !== undefined) {
      const catList = (data.action_result.breakdown_by_service_type || [])
        .map(c => `• ${c.service_type}: ₱${Number(c.total_cost).toLocaleString()} (${c.count} service${c.count > 1 ? 's' : ''})`)
        .join('\n');
      return `Total Vehicle Expenses for ${data.action_result.vehicle_name}:\n**₱${Number(data.action_result.total_spent).toLocaleString()}**\n\nBreakdown:\n${catList || 'No category breakdown recorded.'}`;
    }
    if (data.action_result?.summary && typeof data.action_result.summary === 'string') {
      return `${data.response ? `${data.response}\n\n` : ''}${data.action_result.summary}`;
    }
    if (data.action_result?.message && typeof data.action_result.message === 'string') {
      return `${data.response ? `${data.response}\n\n` : ''}${data.action_result.message}`;
    }
    return data.response || data.confirmation_summary || 'Action proposal prepared.';
  }

  if (typeof data === 'string') {
    if (isPivotRejection(data)) {
      return STANDARD_OUT_OF_SCOPE_MSG;
    }
    const trimmed = data.trim();
    if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (parsed && typeof parsed === 'object') {
          data = parsed;
        }
      } catch (e) {
        return trimmed;
      }
    } else {
      return trimmed;
    }
  }

  // If data.response is an out-of-scope pivot string, sanitize immediately
  if (data && typeof data === 'object' && typeof data.response === 'string') {
    if (isPivotRejection(data.response) || data.type === 'out_of_scope') {
      return STANDARD_OUT_OF_SCOPE_MSG;
    }
    const respTrimmed = data.response.trim();
    if (respTrimmed.startsWith('{') && respTrimmed.endsWith('}')) {
      try {
        const parsedResp = JSON.parse(respTrimmed);
        if (parsedResp && typeof parsedResp === 'object') {
          data = parsedResp;
        }
      } catch (e) {
        // keep data
      }
    }
  }

  const isClarification =
    data.type === 'clarification' ||
    data.status === 'needs_clarification';

  if (isClarification) {
    const directText = (typeof data.response === 'string' && data.response.trim())
      || (typeof data.summary === 'string' && data.summary.trim())
      || (typeof data.whats_happening === 'string' && data.whats_happening.trim());

    if (directText) {
      const ackHeader = [data.follow_up_ack, data.diagnostic_progress].filter(Boolean).join('\n\n');
      return ackHeader ? `${ackHeader}\n\n${directText}` : directText;
    }
  }

  const isConversation =
    data.type === 'conversation' ||
    data.status === 'conversation' ||
    data.type === 'out_of_scope' ||
    data.status === 'out_of_scope' ||
    (Boolean(data.response) && !data.summary && !data.possible_causes);

  if (isConversation && data.response) {
    const respStr = typeof data.response === 'string' ? data.response.trim() : String(data.response);
    if (isPivotRejection(respStr)) {
      return STANDARD_OUT_OF_SCOPE_MSG;
    }
    if (respStr.startsWith('{') && respStr.endsWith('}')) {
      try {
        const nestedParsed = JSON.parse(respStr);
        if (nestedParsed && typeof nestedParsed === 'object' && (nestedParsed.summary || nestedParsed.possible_causes || nestedParsed.type === 'diagnostic')) {
          return formatAiResponseText(nestedParsed);
        }
      } catch (e) {
        // keep respStr
      }
    }
    return respStr;
  }

  const sections = [];

  // 1. What's happening to my vehicle? (Friendly, plain-language summary)
  const ackHeader = [data.follow_up_ack, data.diagnostic_progress].filter(Boolean).join('\n\n');
  let cleanWhatsHappening = (data.whats_happening || data.summary || data.response || '')
    .replace(/^Hey,?\s*no\s+worries!?\s*(We'll\s+(figure|narrow)\s+this\s+out\s+together\.?)?\s*/i, '')
    .replace(/^Here's\s+what('s)?\s+happening:?\s*/i, '')
    .trim();

  if (!cleanWhatsHappening) {
    cleanWhatsHappening = (data.summary || data.response || '').trim();
  }

  let whatsHappening;
  if (ackHeader) {
    whatsHappening = `${ackHeader}\n\nHere is what is most likely happening: ${cleanWhatsHappening}`.trim();
  } else {
    const hasCannedGreeting = /^Hey,?\s*no\s+worries/i.test(data.whats_happening || '');
    if (hasCannedGreeting || !data.whats_happening) {
      const isPhotoOverview = Boolean(data.image_vehicle_match && data.image_vehicle_match !== 'not_applicable');
      const opener = isPhotoOverview
        ? 'Based on visual inspection of your vehicle photo:'
        : getRandomOpener();
      whatsHappening = `${opener}\n${cleanWhatsHappening}`.trim();
    } else {
      whatsHappening = data.whats_happening.trim();
    }
  }
  sections.push(whatsHappening);

  // 2. What might be causing it? (Top 2-3 plausible causes in plain everyday language)
  const causes = Array.isArray(data.possible_causes)
    ? data.possible_causes
    : (Array.isArray(data.possibleCauses) ? data.possibleCauses : []);

  if (causes.length > 0) {
    const topCauses = causes.slice(0, 3);
    const causesList = topCauses.map((c, idx) => {
      const name = typeof c === 'string' ? c : (c?.cause || c?.name || 'Component Issue');
      const reason = typeof c === 'object' && c?.reason ? `\n   ${c.reason.trim()}` : '';
      return `${idx + 1}. ${name}${reason}`;
    }).join('\n\n');

    sections.push(`What might be causing it?\n\n${causesList}`);
  }

  // 3. Is it safe to keep using? (Cautious brake safety enforcement)
  const isBrakeIssue = Boolean(
    (Array.isArray(data.possible_causes) && data.possible_causes.some(c => /\bbrake\b/i.test(typeof c === 'string' ? c : (c?.cause || '')))) ||
    (Array.isArray(data.reported) && data.reported.some(r => /\bbrake\b/i.test(r))) ||
    (data.summary && /\bbrake\s+(noise|squeal|squeak|grind|pedal|lever|failure|problem|fluid|rotor|disc|caliper|pad)\b/i.test(data.summary)) ||
    (data.whats_happening && /\bbrake\s+(noise|squeal|squeak|grind|pedal|lever|failure|problem|fluid|rotor|disc|caliper|pad)\b/i.test(data.whats_happening))
  );

  if (data.safety_guidance) {
    let safetyText = data.safety_guidance.trim();
    if (isBrakeIssue && (safetyText.toLowerCase().includes('safe to continue') || safetyText.toLowerCase().includes('short distances'))) {
      safetyText = 'Brakes are a critical safety system. If you notice grinding, reduced braking feel, or abnormal brake behavior, stop safely and arrange a professional inspection rather than assuming continued travel is safe.';
    }
    sections.push(`Is it safe to use?\n${safetyText}`);
  } else if (data.severity || data.urgency) {
    const sev = String(data.severity || '').toUpperCase();
    if (isBrakeIssue) {
      sections.push(`Is it safe to use?\nBrakes are a critical safety system. If braking feels weaker, the sound is grinding, or the brake behaves abnormally, stop in a safe place and arrange an inspection rather than continuing travel.`);
    } else if (sev === 'CRITICAL' || sev === 'HIGH') {
      sections.push(`Is it safe to use?\nIf the issue is sudden, severe, or affects braking or steering, pull over somewhere safe and avoid continuing the ride until assessed. Arrange a safe inspection rather than assuming it's harmless.`);
    } else {
      sections.push(`Is it safe to use?\nIf the symptom is mild and intermittent, you can continue carefully for short distances, but arrange a safe checkup before long trips.`);
    }
  }

  // 4. Safe checks a beginner can perform
  const diyChecks = Array.isArray(data.safe_diy_checks) && data.safe_diy_checks.length > 0
    ? data.safe_diy_checks
    : (Array.isArray(data.recommended_actions) ? data.recommended_actions : (Array.isArray(data.recommendedActions) ? data.recommendedActions : []));

  if (diyChecks.length > 0) {
    const checksList = diyChecks.slice(0, 2).map(act => {
      const text = typeof act === 'string' ? act : (act?.action || act?.title || act?.text || String(act));
      return `• ${text.trim()}`;
    }).join('\n');
    sections.push(`Safe checks you can perform:\n${checksList}`);
  }

  // 5. When to ask a mechanic for help
  if (data.mechanic_guidance) {
    sections.push(`When to ask a mechanic for help:\n${data.mechanic_guidance.trim()}`);
  } else if (data.professional_help?.reason) {
    sections.push(`When to ask a mechanic for help:\n${data.professional_help.reason.trim()}`);
  } else if (String(data.severity || '').toUpperCase() === 'HIGH' || String(data.severity || '').toUpperCase() === 'CRITICAL') {
    sections.push(`When to ask a mechanic for help:\nIf unusual noises persist, warning lights stay on, or performance drops significantly, have a professional mechanic inspect it.`);
  }

  if (sections.length === 0) {
    return data.response || data.summary || 'Diagnostic evaluation complete.';
  }

  return sections.join('\n\n');
};

export default function AskVehiCareScreen({
  navigation,
  route,
}) {
  const { user, isAuthenticated } = useAuth();
  const { theme } = useTheme();
  const isDark = theme?.name === 'dark';
  const { openSidebar } = useSidebar();
  const { t, language } = useLanguage();
  const insets = useSafeAreaInsets();
  const {
    currentSession,
    currentSessionId,
    messages: chatMessages,
    addMessage,
    addMessageToSession,
    removeMessageFromSession,
    updateMessage,
    requestStates,
    conversationUiState,
    updateConversationUiState,
    submitDiagnosticRequest,
    cancelDiagnosticRequest,
    retryDiagnosticRequest,
    createNewSession,
    fetchChatSession,
    leaveReopenedSession,
    isLoading: isChatLoading,
  } = useChat();

  const {
    usage,
    refreshUsage,
    setQuotaExhausted,
    recordConsultationOptimistic,
    isDetailsModalVisible: isUsageDetailsModalVisible,
    openDetailsModal: openUsageDetailsModal,
    closeDetailsModal: closeUsageDetailsModal,
    feedbackNotice,
  } = useAIUsage();
  const isPremium = Boolean(
    usage?.plan === 'premium' ||
    user?.subscription_plan === 'premium' ||
    user?.subscription === 'premium' ||
    user?.is_premium ||
    user?.plan === 'premium'
  );

  /*
  |--------------------------------------------------------------------------
  | VEHICLE CONTEXT
  |--------------------------------------------------------------------------
  */

  const {
    vehicles,
    setVehicles,
    activeVehicle,
    pendingVehicle,
    setActiveVehicleById,
    refreshActiveVehicle,
  } = useVehicle();

  const [confirmedActionIds, setConfirmedActionIds] = useState([]);
  const [confirmedActionMeta, setConfirmedActionMeta] = useState({});
  const [cancelledActionIds, setCancelledActionIds] = useState([]);
  const [isExecutingAction, setIsExecutingAction] = useState(false);
  const [actionResultModal, setActionResultModal] = useState({
    visible: false,
    type: 'success',
    badgeLabel: 'SUCCESS',
    title: '',
    message: '',
    primaryLabel: 'Done',
  });

  const vehicleProfile =
    isAuthenticated
      ? activeVehicle
      : pendingVehicle;

  const selectableVehicles = useMemo(
    () =>
      Array.isArray(vehicles)
        ? vehicles.filter(v => !v.isArchived && !v.archived_at)
        : [],
    [vehicles],
  );

  const vehiclePlanLimit = useMemo(() => {
    const rawLimit =
      user?.vehicle_limit ??
      usage?.vehicle_allowance ??
      usage?.vehicle_limit ??
      usage?.entitlements?.vehicle_allowance ??
      usage?.entitlements?.max_saved_vehicles ??
      user?.vehicle_allowance ??
      (isPremium ? 5 : 1);
    const parsed = Number(rawLimit);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : isPremium ? 5 : 1;
  }, [usage, user, isPremium]);

  const registeredVehicleCount = Array.isArray(vehicles) ? vehicles.length : 0;
  const remainingVehicleSlots = Math.max(0, vehiclePlanLimit - registeredVehicleCount);

  const vehicleName =
    getVehicleDisplayName(
      vehicleProfile,
      '',
    );

  const vehicleDetails =
    getVehicleDisplayDetails(
      vehicleProfile,
      'No vehicle selected',
    );

  const userName = user?.displayName || user?.name || '';

  /*
  |--------------------------------------------------------------------------
  | ALL STATE HOOKS (GROUPED FIRST)
  |--------------------------------------------------------------------------
  */

  const [isSendingLocally, setIsSendingLocally] = useState(false);
  const [promptEffort, setPromptEffort] = useState('Balanced');
  const [isRecording, setIsRecording] = useState(false);
  const [guestUsageCount, setGuestUsageCount] = useState(0);
  const [showSignInLimitModal, setShowSignInLimitModal] = useState(false);
  const [showVehicleDropdown, setShowVehicleDropdown] = useState(false);
  const [selectedDiagnosis, setSelectedDiagnosis] = useState(null);
  const [resultModalVisible, setResultModalVisible] = useState(false);
  const [nearbyModalVisible, setNearbyModalVisible] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [fullScreenImage, setFullScreenImage] = useState(null);
  const [playingAudioId, setPlayingAudioId] = useState(null);
  const [usageStats, setUsageStats] = useState(null);
  const [showAILimitModal, setShowAILimitModal] = useState(false);
  const [showMediaPickerModal, setShowMediaPickerModal] = useState(false);
  const [activePlaybackVideo, setActivePlaybackVideo] = useState(null);
  const [pendingVehicleToSwitch, setPendingVehicleToSwitch] = useState(null);
  const [showVehicleConfirmModal, setShowVehicleConfirmModal] = useState(false);
  const [showNewChatConfirmModal, setShowNewChatConfirmModal] = useState(false);
  const { modalState, showModal } = useCustomModal();
  const [vehicleLimitToast, setVehicleLimitToast] = useState({
    visible: false,
    type: 'error',
    title: '',
    message: '',
  });
  const [freshChatNotice, setFreshChatNotice] = useState(null);
  const [copiedMessageId, setCopiedMessageId] = useState(null);
  const activeConversationUiState = conversationUiState[currentSessionId] || {};

  /*
  |--------------------------------------------------------------------------
  | ALL REF HOOKS (GROUPED SECOND)
  |--------------------------------------------------------------------------
  */

  const scrollRef = useRef(null);
  const textInputRef = useRef(null);
  const recordingIntervalRef = useRef(null);
  const copyTimeoutRef = useRef(null);
  const pendingMediaActionRef = useRef(null);
  const screenMountedRef = useRef(false);
  const ownerUserId = user?.id || user?.uid || null;
  const setConversationField = useCallback((field, value) => {
    updateConversationUiState(currentSessionId, previous => ({
      ...previous,
      [field]: typeof value === 'function'
        ? value(previous[field] ?? (field === 'answeredQuestionIds' ? [] : null))
        : value,
    }));
  }, [currentSessionId, updateConversationUiState]);
  const message = activeConversationUiState.draft || '';
  const setMessage = useCallback(value => setConversationField('draft', value), [setConversationField]);
  const attachedImage = activeConversationUiState.attachedImage || null;
  const setAttachedImage = useCallback(value => setConversationField('attachedImage', value), [setConversationField]);
  const attachedVideo = activeConversationUiState.attachedVideo || null;
  const setAttachedVideo = useCallback(value => setConversationField('attachedVideo', value), [setConversationField]);
  const attachedAudio = activeConversationUiState.attachedAudio || null;
  const setAttachedAudio = useCallback(value => setConversationField('attachedAudio', value), [setConversationField]);
  const selectedQuestion = activeConversationUiState.selectedQuestion || null;
  const setSelectedQuestion = useCallback(value => setConversationField('selectedQuestion', value), [setConversationField]);
  const answeredQuestionIds = useMemo(
    () => activeConversationUiState.answeredQuestionIds || [],
    [activeConversationUiState.answeredQuestionIds],
  );
  const setAnsweredQuestionIds = useCallback(value => setConversationField('answeredQuestionIds', value), [setConversationField]);
  const isRequestPending = Object.values(requestStates).some(
    request => request.sessionId === currentSessionId && request.status === 'pending',
  );
  const isSending = isSendingLocally || isRequestPending;

  // Feed the thinking indicator the message being answered so its steps match the prompt.
  const thinkingPrompt = useMemo(() => {
    const list = Array.isArray(chatMessages) ? chatMessages : [];
    const userIndex = list.map(m => m?.role || m?.sender).lastIndexOf('user');
    const userMsg = userIndex >= 0 ? list[userIndex] : null;
    const lastAssistant = list.slice(0, Math.max(userIndex, 0)).reverse().find(m => (m?.role || m?.sender) === 'assistant');
    return {
      text: userMsg?.text || userMsg?.message || '',
      hasImage: Boolean(userMsg?.imageUri),
      hasVideo: Boolean(userMsg?.videoUri),
      hasAudio: Boolean(userMsg?.audioUri),
      vehicleName,
      lastAssistantText: lastAssistant?.text || lastAssistant?.message || '',
    };
  }, [chatMessages, vehicleName]);

  useEffect(() => {
    screenMountedRef.current = true;
    return () => {
      screenMountedRef.current = false;
      if (copyTimeoutRef.current) {
        clearTimeout(copyTimeoutRef.current);
      }
      if (recordingIntervalRef.current) {
        clearInterval(recordingIntervalRef.current);
        recordingIntervalRef.current = null;
      }
      try {
        NitroSound?.stopRecorder?.().catch?.(() => {});
        NitroSound?.stopPlayer?.().catch?.(() => {});
      } catch (_) {}
    };
  }, []);

  const handleCopyMessage = useCallback(async (item) => {
    if (!item) return;
    const rawText =
      typeof item.text === 'object' || typeof item.message === 'object'
        ? formatAiResponseText(item.diagnosisData || item.text || item.message)
        : (item.text || item.message || '');
    const textToCopy = String(rawText || '').trim();
    if (!textToCopy) return;

    try {
      if (typeof NativeModules?.VehiCareBadge?.copyToClipboard === 'function') {
        await NativeModules.VehiCareBadge.copyToClipboard(textToCopy);
      } else if (typeof NativeModules?.RNCClipboard?.setString === 'function') {
        NativeModules.RNCClipboard.setString(textToCopy);
      } else if (typeof NativeModules?.Clipboard?.setString === 'function') {
        NativeModules.Clipboard.setString(textToCopy);
      } else if (typeof global?.navigator?.clipboard?.writeText === 'function') {
        await global.navigator.clipboard.writeText(textToCopy);
      }
    } catch (err) {
      console.warn('[AskVehiCareScreen] Clipboard copy fallback:', err?.message);
    }

    if (screenMountedRef.current) {
      setCopiedMessageId(item.id);
      if (copyTimeoutRef.current) {
        clearTimeout(copyTimeoutRef.current);
      }
      copyTimeoutRef.current = setTimeout(() => {
        if (screenMountedRef.current) {
          setCopiedMessageId(prev => (prev === item.id ? null : prev));
        }
      }, 2200);
    }
  }, []);

  /*
  |--------------------------------------------------------------------------
  | CALLBACKS & EFFECTS
  |--------------------------------------------------------------------------
  */

  const getDynamicWelcomeText = useCallback(() => {
    const greetingName = userName ? ` ${userName}` : '';
    const activeVeh = vehicleName ? ` ${vehicleName}` : ' your vehicle';

    if (language === 'fil') {
      return `Kamusta${greetingName}! Handa akong suriin ang iyong${activeVeh}. Ilarawan ang anumang sintomas o problema ng sasakyan.`;
    }
    if (language === 'taglish') {
      return `Hello${greetingName}! Ready akong i-analyze ang${activeVeh} mo. Describe any symptoms, sounds, or issues na napapansin mo.`;
    }
    return `Hello${greetingName}! I'm ready to analyze${activeVeh}. Describe any symptoms, sounds, or issues you're experiencing.`;
  }, [userName, vehicleName, language]);

  const loadUsageStats = useCallback(async () => {
    if (typeof refreshUsage === 'function') {
      const refreshed = await refreshUsage();
      if (refreshed) {
        if (screenMountedRef.current) setUsageStats(refreshed);
        return;
      }
    }
    const stats = await fetchAIUsageStats();
    if (stats && screenMountedRef.current) {
      setUsageStats(stats);
    }
  }, [refreshUsage]);

  const loadGuestUsage = useCallback(async () => {
    const count = await getGuestDiagnosisCount();
    setGuestUsageCount(count);
  }, []);

  const resetGuestUsage = useCallback(async () => {
    await clearGuestDiagnosisCount();
    setGuestUsageCount(0);
  }, []);

  const activeClarificationOptions = useMemo(() => {
    if (!selectedQuestion || isSending) {
      return [];
    }
    if (answeredQuestionIds.includes(selectedQuestion.id)) {
      return [];
    }
    return Array.isArray(selectedQuestion.options) ? selectedQuestion.options : [];
  }, [selectedQuestion, answeredQuestionIds, isSending]);

  const historyId = route?.params?.historyId || route?.params?.sessionId;
  const historySessionParam = route?.params?.historySession || null;
  const reopenNonceParam = route?.params?.reopenNonce || null;
  const initialPromptParam = route?.params?.initialPrompt;

  useEffect(() => {
    if (isChatLoading || isSending || isSendingLocally || historyId) return;
    const freshWelcome = getDynamicWelcomeText();
    if (chatMessages.length === 0) {
      addMessage({
        id: `assistant-welcome-${Date.now()}`,
        role: 'assistant',
        sender: 'assistant',
        text: freshWelcome,
        message: freshWelcome,
        time: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
      });
    } else if (
      chatMessages.length === 1 &&
      String(chatMessages[0]?.id || '').startsWith('assistant-welcome-') &&
      chatMessages[0]?.text !== freshWelcome &&
      typeof updateMessage === 'function'
    ) {
      updateMessage(chatMessages[0].id, {
        text: freshWelcome,
        message: freshWelcome,
      });
    }
  }, [isChatLoading, isSending, isSendingLocally, historyId, chatMessages, getDynamicWelcomeText, addMessage, updateMessage]);

  const confirmNewChat = useCallback(() => {
    setShowNewChatConfirmModal(false);
    setMessage('');
    setAttachedImage(null);
    setAttachedVideo(null);
    setAttachedAudio(null);
    setSelectedDiagnosis(null);
    setIsSendingLocally(false);

    const rawId = vehicleProfile?.id || vehicleProfile?.vehicle_id;
    const vehicleId = (rawId && !isNaN(Number(rawId))) ? Number(rawId) : null;
    createNewSession(vehicleId, [
      {
        id: `assistant-welcome-${Date.now()}`,
        role: 'assistant',
        sender: 'assistant',
        text: getDynamicWelcomeText(),
        message: getDynamicWelcomeText(),
        time: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
      },
    ]);

    setTimeout(() => {
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    }, 80);
  }, [
    vehicleProfile,
    createNewSession,
    getDynamicWelcomeText,
    setMessage,
    setAttachedImage,
    setAttachedVideo,
    setAttachedAudio,
  ]);

  const handleNewChatPress = useCallback(() => {
    setShowNewChatConfirmModal(true);
  }, []);

  useEffect(() => {
    if (initialPromptParam && typeof initialPromptParam === 'string' && initialPromptParam.trim()) {
      setMessage(initialPromptParam.trim());
      navigation.setParams?.({ initialPrompt: undefined });
    }
  }, [initialPromptParam, navigation, setMessage]);

  const reopenedFromHistoryRef = useRef(false);
  useEffect(() => {
    if (!navigation?.addListener) return undefined;
    return navigation.addListener('beforeRemove', () => {
      if (!reopenedFromHistoryRef.current) return;
      reopenedFromHistoryRef.current = false;
      leaveReopenedSession?.();
    });
  }, [navigation, leaveReopenedSession]);

  useEffect(() => {
    if (historyId || historySessionParam) {
      let active = true;
      const loadReopenedSession = async () => {
        const rawId =
          historyId ||
          historySessionParam?.session_id ||
          historySessionParam?.raw_id ||
          historySessionParam?.id;
        const cleanId = rawId
          ? String(rawId).replace(/^(chat:|diag-remote:|diagnosis:)/, '')
          : null;
        const session = await fetchChatSession(cleanId, historySessionParam);
        if (!active) return;
        navigation.setParams?.({
          historyId: undefined,
          sessionId: undefined,
          historySession: undefined,
          reopenNonce: undefined,
        });
        if (session) {
          reopenedFromHistoryRef.current = true;
          setTimeout(() => {
            scrollToBottom();
          }, 120);
        } else {
          // Without this the user lands on a fresh chat and cannot tell the old one failed to load.
          showModal({
            title: 'Could not open this chat',
            message: 'This conversation could not be loaded. Check your connection and try again from History.',
            type: 'error',
            primaryLabel: 'OK',
          });
        }
      };
      loadReopenedSession();
      return () => {
        active = false;
      };
    }
    return undefined;
  }, [historyId, historySessionParam, reopenNonceParam, fetchChatSession, navigation, showModal]);

  useEffect(() => {
    loadUsageStats();
  }, [loadUsageStats, isAuthenticated]);

  useEffect(() => {
    loadGuestUsage();
  }, [loadGuestUsage]);

  useEffect(() => {
    if (isAuthenticated) {
      resetGuestUsage();
    } else {
      setGuestUsageCount(0);
    }
  }, [isAuthenticated, resetGuestUsage]);

  useEffect(() => {
    try {
      NitroSound.addPlaybackEndListener(() => {
        setPlayingAudioId(null);
      });

      NitroSound.addPlayBackListener(e => {
        if (e && e.duration > 0 && e.currentPosition >= e.duration) {
          setPlayingAudioId(null);
        }
      });
    } catch (err) {
      console.warn('[AskVehiCareScreen] Failed to attach sound listeners:', err);
    }

    return () => {
      try {
        NitroSound.removePlaybackEndListener();
        NitroSound.removePlayBackListener();
      } catch (err) {
        // ignore
      }
    };
  }, []);

  const handlePlayAudio = useCallback(async (messageId, audioUri) => {
    if (!audioUri) return;

    try {
      if (playingAudioId === messageId) {
        await NitroSound.stopPlayer();
        setPlayingAudioId(null);
        return;
      }

      await NitroSound.stopPlayer();
      setPlayingAudioId(messageId);
      await NitroSound.startPlayer(audioUri);
    } catch (err) {
      console.warn('[AskVehiCareScreen] Audio playback error:', err);
      setPlayingAudioId(null);
    }
  }, [playingAudioId]);

  /*
  |--------------------------------------------------------------------------
  | VEHICLE ICON
  |--------------------------------------------------------------------------
  */

  const getVehicleIconConfig = vehicle => {
    if (!vehicle) {
      return { name: 'directions-car' };
    }

    const typeStr = getDisplayValue(
      vehicle.vehicle_type ??
      vehicle.vehicleType ??
      vehicle.vehicle_type_name ??
      vehicle.type ??
      vehicle.custom_type,
      '',
    );

    const type = String(typeStr).toLowerCase();

    if (
      type.includes('motorcycle') ||
      type.includes('motorbike') ||
      type.includes('motor') ||
      type.includes('moto') ||
      type.includes('scooter') ||
      type.includes('moped') ||
      type.includes('two-wheeler') ||
      type.includes('2-wheeler') ||
      type.includes('tricycle')
    ) {
      return { name: 'two-wheeler' };
    }

    if (
      type.includes('bicycle') ||
      type.includes('cycle')
    ) {
      return { name: 'directions-bike' };
    }

    if (
      type.includes('bus') ||
      type.includes('minibus') ||
      type.includes('van') ||
      type.includes('coaster')
    ) {
      return { name: 'directions-bus' };
    }

    if (
      type.includes('truck') ||
      type.includes('pickup') ||
      type.includes('suv') ||
      type.includes('crossover') ||
      type.includes('jeep') ||
      type.includes('hauler')
    ) {
      return { name: 'local-shipping' };
    }

    return { name: 'directions-car' };
  };

  /*
  |--------------------------------------------------------------------------
  | VEHICLE DROPDOWN
  |--------------------------------------------------------------------------
  */

  const handleVehicleToggle = () => {
    setShowVehicleDropdown(
      current => !current,
    );
  };

  const handleVehicleSelect = async vehicle => {
    if (!vehicle) {
      return;
    }

    if (!isAuthenticated) {
      setShowVehicleDropdown(false);
      return;
    }

    const currentId = activeVehicle?.id || activeVehicle?.vehicle_id;
    if (currentId && String(currentId) === String(vehicle.id)) {
      setShowVehicleDropdown(false);
      return;
    }

    setPendingVehicleToSwitch(vehicle);
    setShowVehicleDropdown(false);
    setShowVehicleConfirmModal(true);
  };

  const confirmVehicleSwitch = async () => {
    if (!pendingVehicleToSwitch) return;

    const targetVehicle = pendingVehicleToSwitch;
    setPendingVehicleToSwitch(null);
    setShowVehicleConfirmModal(false);

    try {
      await setActiveVehicleById(targetVehicle.id);
    } catch (err) {
      console.warn('[AskVehiCareScreen] Error switching vehicle:', err);
    }
  };

  /*
  |--------------------------------------------------------------------------
  | AI ASSISTANT ACTION CONFIRMATION HANDLERS
  |--------------------------------------------------------------------------
  */

  const handleNavigateToMaintenanceRecord = useCallback(
    (target = {}) => {
      const recordId = target?.recordId ?? target?.record?.id ?? null;
      const targetVehicleId =
        target?.vehicleId ??
        target?.record?.vehicle_id ??
        vehicleProfile?.id ??
        vehicleProfile?.vehicle_id ??
        null;
      navigation.navigate('Maintenance', {
        maintenanceId: recordId,
        focusRecordId: recordId,
        vehicleId: targetVehicleId,
        createdRecord: target?.record || null,
      });
    },
    [navigation, vehicleProfile],
  );

  // Kept on the message itself, so a finished card never offers Confirm again after the chat is reopened.
  const saveActionStatus = (itemId, actionStatus) => {
    const actionMessage = chatMessages.find(m => m.id === itemId);
    if (actionMessage) addMessageToSession(currentSessionId, ownerUserId, { ...actionMessage, actionStatus });
  };

  const handleConfirmAIAction = async (itemId, action, parameters) => {
    setIsExecutingAction(true);
    try {
      const res = await vehicleApi.executeAIAction(action, parameters);
      const resultPayload = res?.data || res || {};
      const createdRecord = resultPayload?.record || null;
      const createdRecordId = resultPayload?.record_id ?? createdRecord?.id ?? null;
      const createdVehicle = resultPayload?.vehicle || resultPayload?.active_vehicle || null;
      const createdVehicleId =
        resultPayload?.vehicle_id ??
        createdVehicle?.id ??
        createdRecord?.vehicle_id ??
        vehicleProfile?.id ??
        vehicleProfile?.vehicle_id ??
        null;

      const isMaintenanceCreationAction = [
        'create_maintenance_task',
        'create_maintenance_schedule',
        'create_maintenance_reminder',
        'create_diagnostic_followup_task',
        'log_maintenance_record',
      ].includes(action);

      const maintenanceTarget =
        isMaintenanceCreationAction && (createdRecordId || createdRecord)
          ? {
              recordId: createdRecordId,
              vehicleId: createdVehicleId,
              record: createdRecord,
              action,
            }
          : null;

      setConfirmedActionIds(prev => [...prev, itemId]);
      saveActionStatus(itemId, 'confirmed');
      setConfirmedActionMeta(prev => ({
        ...prev,
        [itemId]: {
          action,
          maintenanceTarget,
          vehicleId: createdVehicleId,
        },
      }));

      if (action === 'create_vehicle' || action === 'update_vehicle' || action === 'switch_active_vehicle') {
        try {
          const updatedVehicles = await vehicleApi.getMyVehicles();
          if (Array.isArray(updatedVehicles)) {
            setVehicles(updatedVehicles);
          }
          if (typeof refreshActiveVehicle === 'function') {
            await refreshActiveVehicle();
          } else if (resultPayload?.vehicle?.id) {
            await setActiveVehicleById(resultPayload.vehicle.id);
          } else if (resultPayload?.active_vehicle?.id) {
            await setActiveVehicleById(resultPayload.active_vehicle.id);
          }
        } catch (vehErr) {
          console.warn('[AskVehiCareScreen] Could not refresh vehicles after AI action:', vehErr);
        }
      }

      const isLookup = LOOKUP_ACTION_RE.test(action);
      // The dashboard, Maintenance and the health score reload when Revy changed something.
      if (!isLookup) DeviceEventEmitter.emit('vehicleHealthChanged');
      const feedbackText = res?.message || resultPayload?.message || 'Action executed successfully.';

      const modalTitle =
        action === 'create_vehicle'
          ? 'Vehicle Added Successfully'
          : action === 'update_vehicle'
          ? 'Vehicle Profile Updated'
          : action === 'switch_active_vehicle'
          ? 'Active Vehicle Switched'
          : isMaintenanceCreationAction
          ? 'Maintenance Added Successfully'
          : 'Action Completed';

      const modalBadge =
        action === 'create_vehicle'
          ? 'VEHICLE ADDED'
          : action === 'update_vehicle'
          ? 'VEHICLE UPDATED'
          : action === 'switch_active_vehicle'
          ? 'VEHICLE SWITCHED'
          : isMaintenanceCreationAction
          ? 'MAINTENANCE SAVED'
          : 'SUCCESS';

      // A lookup's answer belongs in the chat; only saved changes get the success popup.
      if (!isLookup) {
        setActionResultModal({
          visible: true,
          type: 'success',
          badgeLabel: modalBadge,
          title: modalTitle,
          message: feedbackText,
          primaryLabel: action === 'create_vehicle' ? 'Awesome' : 'Done',
        });
      }

      const confirmMessage = {
        id: `assistant-confirmed-${Date.now()}`,
        role: 'assistant',
        sender: 'assistant',
        text: feedbackText,
        message: feedbackText,
        maintenanceActionTarget: maintenanceTarget,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      addMessageToSession(currentSessionId, ownerUserId, confirmMessage);
      scrollToBottom();
    } catch (err) {
      const msg = getErrorMessage(err, 'Could not execute requested action.');
      setActionResultModal({
        visible: true,
        type: 'error',
        badgeLabel: 'ACTION FAILED',
        title: 'Action Failed',
        message: msg,
        primaryLabel: 'Close',
      });
    } finally {
      setIsExecutingAction(false);
    }
  };

  const handleCancelAIAction = itemId => {
    setCancelledActionIds(prev => [...prev, itemId]);
    saveActionStatus(itemId, 'cancelled');
    const cancelMessage = {
      id: `assistant-cancelled-${Date.now()}`,
      role: 'assistant',
      sender: 'assistant',
      text: 'Action cancelled.',
      message: 'Action cancelled.',
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    addMessageToSession(currentSessionId, ownerUserId, cancelMessage);
  };

  /*
  |--------------------------------------------------------------------------
  | ADD VEHICLE
  |--------------------------------------------------------------------------
  */

  const handleStopGeneration = useCallback(() => {
    cancelDiagnosticRequest?.(currentSessionId);
    setIsSendingLocally(false);
  }, [cancelDiagnosticRequest, currentSessionId]);

  const handleSuggestedActionPress = (suggestion, messageId) => {
    if (!suggestion || isSendingLocally || isExecutingAction) return;
    const kind = String(suggestion.kind || '').toLowerCase();

    if (kind === 'navigate' && suggestion.route) {
      const allowedRoutes = ['RepairShops', 'Maintenance', 'MyVehicles', 'History', 'ManagePlan'];
      if (allowedRoutes.includes(suggestion.route)) {
        navigation.navigate(suggestion.route);
        return;
      }
    }

    if (kind === 'assistant_action' && suggestion.action) {
      const params = {
        ...(suggestion.parameters && typeof suggestion.parameters === 'object'
          ? suggestion.parameters
          : {}),
      };
      const rawVid = vehicleProfile?.id ?? vehicleProfile?.vehicle_id;
      if (!params.vehicle_id && rawVid && !isNaN(Number(rawVid))) {
        params.vehicle_id = Number(rawVid);
      }

      if (suggestion.requires_confirmation === false || LOOKUP_ACTION_RE.test(suggestion.action)) {
        handleConfirmAIAction(`${messageId}-sug-${suggestion.action}`, suggestion.action, params);
        return;
      }

      showModal({
        title: suggestion.label || 'Confirm Revy Action',
        message:
          suggestion.confirmation_summary ||
          `Let Revy perform "${suggestion.label}" for your vehicle?`,
        type: 'info',
        primaryLabel: 'Confirm',
        secondaryLabel: 'Cancel',
        onConfirm: () =>
          handleConfirmAIAction(
            `${messageId}-sug-${suggestion.action}-${Date.now()}`,
            suggestion.action,
            params,
          ),
      });
      return;
    }

    if (suggestion.prompt) {
      sendMessage(suggestion.prompt);
    }
  };

  const handleAddVehicle = () => {
    setShowVehicleDropdown(false);

    if (!isAuthenticated) {
      showModal({
        title: 'Sign in required',
        message: 'You need an account to add or manage your vehicle setup.',
        type: 'info',
        primaryLabel: 'Sign In',
        secondaryLabel: 'Cancel',
        onConfirm: () => navigation.navigate('Login'),
      });

      return;
    }

    if (remainingVehicleSlots <= 0) {
      if (!isPremium) {
        showModal({
          title: 'Vehicle Limit Reached',
          message: `Your Free plan includes ${vehiclePlanLimit} vehicle profile (0 slots remaining). Upgrade to VehiCare Premium to manage up to 5 vehicles.`,
          type: 'premium',
          primaryLabel: 'Upgrade Plan',
          secondaryLabel: 'Not Now',
          onConfirm: () => navigation.navigate('ManagePlan'),
        });
      } else {
        setVehicleLimitToast({
          visible: true,
          type: 'error',
          title: 'Vehicle Limit Reached',
          message: `You have used all ${vehiclePlanLimit} of ${vehiclePlanLimit} vehicle slots on your Premium plan (0 slots remaining).`,
        });
      }
      return;
    }

    navigation.navigate(
      'VehicleDetails',
    );
  };

  /*
  |--------------------------------------------------------------------------
  | DEVICE PERMISSIONS (CAMERA, MEDIA LIBRARY, AUDIO/MICROPHONE)
  |--------------------------------------------------------------------------
  */

  const requestAudioPermission = async () => {
    const result = await requestMicrophonePermission({ showSettingsDialog: true });
    return result.isGranted;
  };

  const requestCameraPermissionWrapper = async () => {
    const result = await requestCameraPermission({ showSettingsDialog: true });
    return result.isGranted;
  };

  const requestMediaLibraryPermission = async (mediaType = 'photo') => {
    if (Platform.OS !== 'android') {
      return true;
    }

    // Android 13+ (API 33+) uses the system Photo Picker which requires no storage permissions.
    if (Platform.Version >= 33) {
      return true;
    }

    // Android 10-12 (API 29-32) supports scoped storage for system picker
    if (Platform.Version >= 29) {
      return true;
    }

    try {
      const targetPermission = PermissionsAndroid.PERMISSIONS.READ_EXTERNAL_STORAGE;
      const isAlreadyGranted = await PermissionsAndroid.check(targetPermission);
      if (isAlreadyGranted) {
        return true;
      }

      const granted = await PermissionsAndroid.request(targetPermission, {
        title: `${mediaType === 'video' ? 'Video' : 'Photo'} Library Permission Required`,
        message: `VehiCare needs access to pick ${mediaType === 'video' ? 'videos' : 'photos'} of vehicle symptoms.`,
        buttonPositive: 'Allow',
        buttonNegative: 'Deny',
      });

      if (granted === PermissionsAndroid.RESULTS.GRANTED) {
        return true;
      }

      if (granted === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) {
        showPermissionModal({
          badgeLabel: 'STORAGE & MEDIA',
          icon: 'photo-library',
          title: 'Media Library Access Needed',
          message: `VehiCare needs permission to access your ${mediaType === 'video' ? 'videos' : 'photos'}. Please grant access in App Settings.`,
          primaryLabel: 'Open Settings',
          secondaryLabel: 'Cancel',
          onConfirm: () => Linking.openSettings(),
        });
      }
      return false;
    } catch (err) {
      console.warn('[AskVehiCareScreen] Media library permission error:', err);
      return false;
    }
  };

  /*
  |--------------------------------------------------------------------------
  | GUEST LIMIT
  |--------------------------------------------------------------------------
  */

  // Guest allowance as configured on the server (admin Settings); 5 until usage loads.
  const MAX_GUEST_DIAGNOSES = planLimit(usage, 'guest');

  // Cards and buttons finish drawing after the text, later still on slow phones: keep following the end for a moment.
  const followEndUntilRef = useRef(0);
  const handleChatContentSizeChange = () => {
    if (Date.now() < followEndUntilRef.current) scrollRef.current?.scrollToEnd({ animated: true });
  };

  const scrollToBottom = () => {
    followEndUntilRef.current = Date.now() + 1500;
    setTimeout(() => {
      scrollRef.current?.scrollToEnd({
        animated: true,
      });
    }, 100);
  };



  const incrementGuestUsage =
    async () => {
      const next =
        await incrementGuestDiagnosisCount();

      if (screenMountedRef.current) setGuestUsageCount(next);

      return next;
    };

  const isGuestLimitExceeded =
    () => {
      return (
        !isAuthenticated &&
        (guestUsageCount >= MAX_GUEST_DIAGNOSES ||
          (usage?.plan === 'guest' && usage?.exhausted === true))
      );
    };

  const requireSignInForGuest =
    async () => {
      if (isGuestLimitExceeded()) {
        setShowSignInLimitModal(
          true,
        );

        return true;
      }

      return false;
    };

  /*
  |--------------------------------------------------------------------------
  | SEND MESSAGE
  |--------------------------------------------------------------------------
  */

  const handleOwnShopSelected = () => {
    navigation.navigate('RepairShops', {
      initialOption: 'own',
      diagnosis: selectedDiagnosis,
    });
  };

  const handleDiagnosticResponse = async resultData => {
    if (resultData?.vehicle_created || resultData?.action_result?.vehicle) {
      try {
        const updatedVehicles = await vehicleApi.getMyVehicles();
        if (Array.isArray(updatedVehicles)) {
          setVehicles(updatedVehicles);
        }
        if (typeof refreshActiveVehicle === 'function') {
          await refreshActiveVehicle();
        } else if (resultData?.action_result?.vehicle?.id) {
          await setActiveVehicleById(resultData.action_result.vehicle.id);
        }
      } catch (vehErr) {
        console.warn('[AskVehiCareScreen] Could not refresh vehicles after chat onboarding:', vehErr);
      }

      if (screenMountedRef.current) {
        const createdVehicleName = resultData?.action_result?.vehicle?.display_name
          || [
            resultData?.action_result?.vehicle?.year,
            resultData?.action_result?.vehicle?.make || resultData?.action_result?.vehicle?.brand,
            resultData?.action_result?.vehicle?.model,
          ]
            .filter(Boolean)
            .join(' ')
          || 'your new vehicle';
        setActionResultModal({
          visible: true,
          type: 'success',
          badgeLabel: 'VEHICLE ADDED',
          title: 'Vehicle Added Successfully',
          message:
            resultData?.action_result?.message ||
            `Successfully added ${createdVehicleName} to your garage and set it as your active vehicle.`,
          primaryLabel: 'Awesome',
        });
      }
    }

    const isMismatch = resultData?.type === 'vehicle_mismatch' || resultData?.status === 'vehicle_mismatch' || resultData?.image_vehicle_match === 'possible_mismatch';
    const isSwitchRequired = resultData?.type === 'vehicle_switch_confirmation_required' || resultData?.status === 'vehicle_switch_confirmation_required' || resultData?.vehicle_context_status === 'different_vehicle_mentioned';

    const isDiagnostic = resultData?.type === 'diagnostic' && !isMismatch && !isSwitchRequired;
    const isClarificationNeeded = !isMismatch && !isSwitchRequired && (
      resultData?.status === 'needs_clarification'
      || (resultData?.clarification_questions && resultData.clarification_questions.length > 0)
    );

    if (isDiagnostic || isClarificationNeeded) {
      if (!isAuthenticated) {
        await incrementGuestUsage();
      }
      if (typeof recordConsultationOptimistic === 'function') {
        recordConsultationOptimistic();
      }
    }

    if (!isMismatch && !isSwitchRequired && (resultData?.status === 'diagnosis_ready' || (!isClarificationNeeded && isDiagnostic))) {
      if (screenMountedRef.current) setSelectedDiagnosis(resultData);

      const diagProblem =
        resultData?.diagnosis?.problem ||
        resultData?.problem ||
        resultData?.diagnosis_title ||
        resultData?.title ||
        'Vehicle Issue';
      const diagSummary =
        resultData?.diagnosis?.summary ||
        resultData?.summary ||
        resultData?.description ||
        `Completed diagnosis for ${diagProblem}.`;

      const isSavedVehicleTarget = resultData?.vehicle?.is_saved_vehicle !== false;
      const targetVehId = isSavedVehicleTarget ? (resultData?.vehicle?.id || activeVehicle?.id || activeVehicle?.vehicle_id) : null;
      const targetVehName = resultData?.vehicle?.name || activeVehicle?.name || activeVehicle?.make || 'Vehicle';

      activityService.addActivity({
        type: 'diagnosis_completed',
        title: `Diagnosis: ${diagProblem}`,
        description: diagSummary,
        vehicleId: targetVehId,
        vehicleName: targetVehName,
        userId: ownerUserId,
        metadata: {
          diagnosisId: resultData?.id || resultData?.diagnosis_id || null,
          severity: resultData?.diagnosis?.severity || resultData?.severity || 'medium',
          isAlternateVehicle: !isSavedVehicleTarget,
          imageVehicleMatch: resultData?.image_vehicle_match || 'not_applicable',
        },
      });

      // Save diagnosis to local history storage so maintenance and health screens reflect it instantly
      try {
        const historyKey = getHistoryStorageKey(ownerUserId);
        const storedStr = await AsyncStorage.getItem(historyKey);
        const historyList = storedStr ? JSON.parse(storedStr) : [];
        if (Array.isArray(historyList)) {
          const newHistoryItem = {
            id: resultData?.id || `diag-${Date.now()}`,
            type: 'diagnosis',
            vehicle_id: targetVehId,
            vehicleId: targetVehId,
            vehicleName: targetVehName,
            title: diagProblem,
            problem: diagProblem,
            summary: diagSummary,
            severity: resultData?.diagnosis?.severity || resultData?.severity || 'moderate',
            urgency: resultData?.diagnosis?.urgency || resultData?.urgency || 'Routine',
            possible_causes: resultData?.diagnosis?.possible_causes || resultData?.possible_causes || [],
            recommended_actions: resultData?.diagnosis?.recommended_actions || resultData?.recommended_actions || [],
            maintenance_tasks: resultData?.diagnosis?.maintenance_tasks || resultData?.maintenance_tasks || [],
            createdAt: new Date().toISOString(),
          };
          historyList.unshift(newHistoryItem);
          await AsyncStorage.setItem(historyKey, JSON.stringify(historyList.slice(0, 50)));
        }
      } catch (e) {
        console.warn('[AskVehiCareScreen] Could not save diagnosis to local history:', e?.message);
      }

      if (resultData?.image_vehicle_match === 'possible_mismatch') {
        const details = resultData?.image_vehicle_details;
        const detectedDesc = [details?.category, details?.estimated_make, details?.estimated_model].filter(Boolean).join(' ') || 'a different vehicle';
        showModal({
          title: 'Vehicle Mismatch Detected',
          message: `The uploaded photo appears to depict ${detectedDesc} rather than your saved vehicle. VehiCare has evaluated the photo as an alternate vehicle without modifying your saved vehicle profile.`,
          type: 'warning',
          primaryLabel: 'Got it',
        });
      }
    }

    await loadUsageStats();
  };

  const handleDiagnosticFailure = async error => {
    const responseReason = error?.response?.data?.reason;
    if (responseReason !== 'ai_limit_reached' && error?.response?.status !== 403) {
      return;
    }

    const errorData = error?.response?.data || {};
    const fallbackPlan = !isAuthenticated ? 'guest' : isPremium ? 'premium' : 'free';
    const fallbackLimit = fallbackPlan === 'premium' ? 100 : fallbackPlan === 'guest' ? 5 : 20;
    const fallbackPeriod = fallbackPlan === 'guest' ? 'total' : 'monthly';
    if (typeof setQuotaExhausted === 'function') {
      setQuotaExhausted({
        plan: errorData.plan || fallbackPlan,
        limit: errorData.limit ?? fallbackLimit,
        used: errorData.used ?? errorData.limit ?? fallbackLimit,
        remaining: 0,
        exhausted: true,
        period: errorData.period || fallbackPeriod,
        reset_at: errorData.reset_at || null,
      });
    }

    if (screenMountedRef.current) {
      if (typeof openUsageDetailsModal === 'function') {
        openUsageDetailsModal();
      }
      setShowAILimitModal(true);
    }
    await loadUsageStats();
  };

  const sendMessage = async (overrideText = null) => {
    const isCustomOverride = typeof overrideText === 'string';

    if (isCustomOverride) {
      const lower = overrideText.toLowerCase();
      if (lower.includes('switch vehicle') || lower.includes('switch profile')) {
        setShowVehicleDropdown(true);
        setSelectedQuestion(null);
        return;
      }
      if (lower.includes('upload correct') || lower.includes('upload photo') || lower.includes('upload media')) {
        setShowMediaPickerModal(true);
        setSelectedQuestion(null);
        return;
      }
      if (lower.includes('start separate') || lower.includes('separate consultation') || lower.includes('new consultation')) {
        confirmNewChat();
        setSelectedQuestion(null);
        return;
      }
    }

    const textToSend = isCustomOverride ? overrideText : message;
    const trimmed = textToSend.trim();
    if ((!trimmed && !attachedImage && !attachedVideo && !attachedAudio) || isSendingLocally) {
      return;
    }

    if (!isAuthenticated) {
      if (await requireSignInForGuest()) {
        return;
      }
    }

    const currentImage = attachedImage;
    const currentVideo = attachedVideo;
    const currentAudio = attachedAudio;
    setAttachedImage(null);
    setAttachedVideo(null);
    setAttachedAudio(null);

    const time = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });

    const rawRequestedEffort = String(promptEffort || '').toLowerCase();
    const normalizedEffort = !isAuthenticated
      ? 'quick'
      : rawRequestedEffort === 'deep' && !isPremium
      ? 'balanced'
      : ['quick', 'balanced', 'deep'].includes(rawRequestedEffort)
      ? rawRequestedEffort
      : 'balanced';

    const userMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      sender: 'user',
      text: trimmed,
      message: trimmed,
      analysisDepth: normalizedEffort,
      audioUri: currentAudio?.uri || null,
      imageUri: currentImage?.uri || null,
      videoUri: currentVideo?.uri || null,
      videoDuration: currentVideo?.durationSec || null,
      videoSizeMb: currentVideo?.fileSizeMb || null,
      time,
    };

    const requestSessionId = currentSessionId;
    const requestOwnerUserId = ownerUserId;
    if (
      !requestSessionId ||
      !addMessageToSession(requestSessionId, requestOwnerUserId, userMessage)
    ) {
      return;
    }

    // If the most recent assistant message is an unconfirmed action_proposal and the user replies Yes/Confirm or Cancel/No in chat
    const lastAssistantMsg = [...chatMessages].reverse().find(m => m.role === 'assistant' || m.sender === 'assistant');
    const pendingProposal =
      lastAssistantMsg?.diagnosisData?.type === 'action_proposal' &&
      lastAssistantMsg?.diagnosisData?.action &&
      lastAssistantMsg?.diagnosisData?.requires_confirmation !== false &&
      !lastAssistantMsg.actionStatus &&
      !confirmedActionIds.includes(lastAssistantMsg.id) &&
      !cancelledActionIds.includes(lastAssistantMsg.id)
        ? lastAssistantMsg
        : null;

    if (pendingProposal && trimmed && !currentImage && !currentVideo && !currentAudio) {
      if (/^(yes|yep|yeah|confirm|confirmed|yes\s+please|sure|ok|okay|go\s+ahead|proceed|save|save\s+it|add\s+it|do\s+it|oo|opo|sige|tama|go)\s*[.!]*$/i.test(trimmed)) {
        if (!isCustomOverride) {
          setMessage('');
        }
        await handleConfirmAIAction(
          pendingProposal.id,
          pendingProposal.diagnosisData.action,
          pendingProposal.diagnosisData.parameters,
        );
        return;
      }
      if (/^(no|nope|cancel|stop|never\s*mind|abort|wag|wag\s+na|huwag|ayoko)\s*[.!]*$/i.test(trimmed)) {
        if (!isCustomOverride) {
          setMessage('');
        }
        handleCancelAIAction(pendingProposal.id);
        return;
      }
    }

    if (trimmed && isExplicitlyUnrelated(trimmed, chatMessages)) {
      const rawType = vehicleProfile?.vehicle_type?.name || vehicleProfile?.vehicle_type || vehicleProfile?.type || 'vehicle';
      const localizedRefusal = getOutOfScopeMessage(language, rawType);
      const outOfScopeReply = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        sender: 'assistant',
        text: localizedRefusal,
        message: localizedRefusal,
        diagnosisData: null,
        time: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
      };
      addMessageToSession(requestSessionId, requestOwnerUserId, outOfScopeReply);
      if (!isCustomOverride) {
        setMessage('');
      }
      setIsSendingLocally(false);
      return;
    }

    if (selectedQuestion?.id) {
      setAnsweredQuestionIds(prev => [...prev, selectedQuestion.id]);
      setSelectedQuestion(null);
    }
    if (!isCustomOverride) {
      setMessage('');
    }
    setIsSendingLocally(true);
    scrollToBottom();

    try {
      const rawId = vehicleProfile?.id || vehicleProfile?.vehicle_id;
      const vehicleId = (rawId && !isNaN(Number(rawId))) ? Number(rawId) : null;
      const rawType = vehicleProfile?.vehicle_type?.name || vehicleProfile?.vehicle_type || vehicleProfile?.type || 'car';
      const safeVehicleType = typeof rawType === 'string' ? rawType : (rawType?.name || rawType?.title || 'car');
      const rawName = vehicleName || activeVehicle?.name || activeVehicle?.make || 'Active Vehicle';
      const safeVehicleName = typeof rawName === 'string' ? rawName : (rawName?.name || rawName?.brand || 'Active Vehicle');
      const safeVehicleBrand = getDisplayValue(
        vehicleProfile?.custom_brand ??
          vehicleProfile?.vehicle_brand ??
          vehicleProfile?.vehicleBrand ??
          vehicleProfile?.brand ??
          vehicleProfile?.make,
        '',
      );
      const safeVehicleModel = getDisplayValue(
        vehicleProfile?.custom_model ??
          vehicleProfile?.vehicle_model ??
          vehicleProfile?.vehicleModel ??
          vehicleProfile?.model,
        '',
      );
      const safeVehicleYear = getDisplayValue(
        vehicleProfile?.custom_year ??
          vehicleProfile?.vehicle_year ??
          vehicleProfile?.vehicleYear ??
          vehicleProfile?.year,
        '',
      );
      const safeModelNumber = getDisplayValue(
        vehicleProfile?.model_number ??
          vehicleProfile?.modelNumber ??
          vehicleProfile?.variant,
        '',
      );

      // Error and "stopped" notes are app UI, not Revy's words; sending them as history misleads the AI.
      const history = chatMessages
        .filter(m => !m?.requestErrorFor && !m?.isStoppedNote)
        .slice(-6)
        .map(m => ({
          role: m.role || m.sender || 'user',
          content: m.text || m.message || '',
        }));
      const diagnosticState = {
        assessments: chatMessages
          .filter(m => m?.diagnosisData?.type === 'diagnostic')
          .slice(-3)
          .map(({ diagnosisData }) => ({
            status: diagnosisData.status === 'needs_clarification' ? 'needs_clarification' : 'diagnosis_ready',
            summary: typeof diagnosisData.summary === 'string' ? diagnosisData.summary.slice(0, 500) : '',
            reported: Array.isArray(diagnosisData.reported)
              ? diagnosisData.reported.filter(value => typeof value === 'string').slice(0, 5).map(value => value.slice(0, 200))
              : [],
            observed: Array.isArray(diagnosisData.observed)
              ? diagnosisData.observed.filter(value => typeof value === 'string').slice(0, 5).map(value => value.slice(0, 200))
              : [],
            possible_causes: Array.isArray(diagnosisData.possible_causes)
              ? diagnosisData.possible_causes.slice(0, 5).map(cause => ({
                cause: typeof cause === 'string' ? cause.slice(0, 200) : String(cause?.cause || '').slice(0, 200),
              }))
              : [],
            clarification_questions: Array.isArray(diagnosisData.clarification_questions)
              ? diagnosisData.clarification_questions.slice(0, 5).map(question => ({
                question: typeof question === 'string' ? question.slice(0, 300) : String(question?.question || '').slice(0, 300),
              }))
              : [],
          })),
      };

      const rootComplaint = findRootComplaint(chatMessages, trimmed);

      const activeSymptoms = trimmed || (currentAudio ? 'Vehicle sound recording; no written symptoms provided' : currentVideo ? 'Visual and audio vehicle video analysis' : 'Visual component analysis');
      const payload = {
        vehicle_id: vehicleId,
        vehicle_name: safeVehicleName,
        vehicle_type: safeVehicleType,
        ...(safeVehicleBrand ? { vehicle_brand: safeVehicleBrand } : {}),
        ...(safeVehicleModel ? { vehicle_model: safeVehicleModel } : {}),
        ...(safeVehicleYear ? { vehicle_year: safeVehicleYear } : {}),
        ...(safeModelNumber ? { model_number: safeModelNumber } : {}),
        symptoms: activeSymptoms,
        root_symptom: rootComplaint,
        language: language || 'en',
        analysis_depth: normalizedEffort,
        input_type: currentAudio ? 'audio' : currentVideo ? 'video' : currentImage ? 'image' : 'text',
        video_duration: currentVideo?.durationSec || 0,
        audio_duration: currentAudio?.durationSec || 0,
        history,
        diagnostic_state: diagnosticState,
      };

      const media = currentAudio || currentVideo || currentImage;
      let requestPayload = payload;
      if (media) {
        requestPayload = new FormData();
        Object.entries(payload).forEach(([key, value]) => {
          if (value === null || value === undefined) {
            return;
          }
          if (key === 'history') {
            value.forEach((turn, index) => {
              requestPayload.append(`history[${index}][role]`, turn.role);
              requestPayload.append(`history[${index}][content]`, turn.content);
            });
          } else if (key === 'diagnostic_state') {
            requestPayload.append(key, JSON.stringify(value));
          } else {
            requestPayload.append(key, String(value));
          }
        });

        const mediaField = currentAudio ? 'audio' : currentVideo ? 'video' : 'image';
        requestPayload.append(mediaField, {
          uri: media.uri,
          name: media.fileName || (currentAudio ? 'vehicle_sound.mp4' : currentVideo ? 'video.mp4' : 'photo.jpg'),
          type: media.mime || (currentAudio ? 'audio/mp4' : currentVideo ? 'video/mp4' : 'image/jpeg'),
        });
      }

      const outcome = await submitDiagnosticRequest({
        sessionId: requestSessionId,
        ownerUserId: requestOwnerUserId,
        userMessageId: userMessage.id,
        payload: requestPayload,
        formatResponse: formatAiResponseText,
      });
      // The reply is already on screen: hide the thinking bubble before the follow-up refreshes below.
      if (screenMountedRef.current) setIsSendingLocally(false);

      if (outcome.busy) {
        if (trimmed && !isCustomOverride) {
          setMessage(trimmed);
        }
        removeMessageFromSession(requestSessionId, requestOwnerUserId, userMessage.id);
        return;
      }
      if (outcome.stale) return;
      if (outcome.error) {
        console.warn('[AskVehiCareScreen] AI request failed:', outcome.error?.message);
        await handleDiagnosticFailure(outcome.error);
        return;
      }
      if (outcome.data) {
        await handleDiagnosticResponse(outcome.data);
      }
    } catch (err) {
      console.warn('[AskVehiCareScreen] AI Request Failed:', {
        axiosMessage: err?.message,
        httpStatus: err?.response?.status,
      });
    } finally {
      if (screenMountedRef.current) {
        setIsSendingLocally(false);
        scrollToBottom();
      }
    }
  };

  const handleRetryDiagnostic = async userMessageId => {
    if (!currentSessionId || isSendingLocally) return;
    setIsSendingLocally(true);
    try {
      const outcome = await retryDiagnosticRequest({
        sessionId: currentSessionId,
        ownerUserId,
        userMessageId,
        formatResponse: formatAiResponseText,
      });
      if (screenMountedRef.current) setIsSendingLocally(false);

      if (outcome.stale || outcome.busy) return;
      if (outcome.error) {
        await handleDiagnosticFailure(outcome.error);
        return;
      }
      if (outcome.data) {
        await handleDiagnosticResponse(outcome.data);
      }
    } catch (error) {
      console.warn('[AskVehiCareScreen] Failed to retry AI request:', error?.message);
    } finally {
      if (screenMountedRef.current) {
        setIsSendingLocally(false);
        scrollToBottom();
      }
    }
  };

  /*
  |--------------------------------------------------------------------------
  | MEDIA SELECTION (PHOTOS & VIDEOS)
  |--------------------------------------------------------------------------
  */

  const handleMediaOption = (action) => {
    pendingMediaActionRef.current = action;
    setShowMediaPickerModal(false);
    setTimeout(() => {
      if (pendingMediaActionRef.current) {
        const act = pendingMediaActionRef.current;
        pendingMediaActionRef.current = null;
        act();
      }
    }, Platform.OS === 'android' ? 350 : 150);
  };

  // The plan's real upload limits (admin-configurable), so pickers and tiles never promise more than the server accepts.
  const mediaLimits = usage?.media || usageStats?.media || {};
  const maxImageMb = Number(mediaLimits.max_image_mb) || null;

  const rejectOversizedImage = asset => {
    const sizeMb = (asset?.fileSize || 0) / (1024 * 1024);
    if (!maxImageMb || sizeMb <= maxImageMb) return false;
    showModal({
      title: 'Photo Too Large',
      message: `This photo is ${sizeMb.toFixed(1)} MB. Your plan allows photos up to ${maxImageMb} MB. Choose a smaller photo or take a new one.`,
      type: 'warning',
      primaryLabel: 'OK',
    });
    return true;
  };

  const capturePhoto = async () => {
    const permResult = await requestCameraPermission({ showSettingsDialog: true });
    if (!permResult.isGranted) return;

    try {
      const result = await launchCamera({
        mediaType: 'photo',
        quality: 0.8,
        saveToPhotos: false,
      });

      if (result.didCancel) {
        return;
      }

      if (result.errorCode) {
        if (result.errorCode === 'camera_unavailable') {
          showModal({
            title: 'Camera Unavailable',
            message: 'Camera hardware is not available on this device.',
            type: 'warning',
            primaryLabel: 'OK',
          });
        } else if (result.errorCode === 'permission') {
          showPermissionModal({
            badgeLabel: 'CAMERA ACCESS',
            icon: 'camera-alt',
            title: 'Camera Access Needed',
            message: 'Camera permission was not granted. Please allow camera access in App Settings.',
            primaryLabel: 'Open Settings',
            secondaryLabel: 'Cancel',
            onConfirm: () => Linking.openSettings(),
          });
        } else {
          showModal({
            title: 'Camera Error',
            message: result.errorMessage || 'Unable to open camera.',
            type: 'error',
            primaryLabel: 'OK',
          });
        }
        return;
      }

      const asset = result.assets?.[0];
      if (!asset?.uri) {
        showModal({
          title: 'Photo Error',
          message: 'No image file was captured.',
          type: 'warning',
          primaryLabel: 'OK',
        });
        return;
      }

      if (rejectOversizedImage(asset)) return;

      const rawUri = asset.uri;
      const fileName = asset.fileName || (rawUri ? rawUri.split('/').pop() : null) || 'camera_photo.jpg';
      const mime = asset.type || (fileName.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg');

      setAttachedVideo(null);
      setAttachedAudio(null);
      setAttachedImage({
        uri: rawUri,
        fileName,
        mime,
      });
    } catch (err) {
      console.warn('[AskVehiCareScreen] Camera Photo Error:', err);
      showModal({
        title: 'Camera Error',
        message: 'An unexpected error occurred while launching the camera.',
        type: 'error',
        primaryLabel: 'OK',
      });
    }
  };

  const selectPhoto = async () => {
    const hasPermission = await requestMediaLibraryPermission('photo');
    if (!hasPermission) return;

    try {
      const result = await launchImageLibrary({
        mediaType: 'photo',
        selectionLimit: 1,
      });

      if (result.didCancel) {
        return;
      }

      if (result.errorCode) {
        if (result.errorCode === 'permission') {
          showPermissionModal({
            badgeLabel: 'STORAGE & MEDIA',
            icon: 'photo-library',
            title: 'Photo Access Needed',
            message: 'Permission to access photos was not granted. Please allow access in App Settings.',
            primaryLabel: 'Open Settings',
            secondaryLabel: 'Cancel',
            onConfirm: () => Linking.openSettings(),
          });
        } else {
          showModal({
            title: 'Gallery Error',
            message: result.errorMessage || 'Unable to open image gallery.',
            type: 'error',
            primaryLabel: 'OK',
          });
        }
        return;
      }

      const asset = result.assets?.[0];
      if (!asset?.uri) {
        showModal({
          title: 'Gallery Error',
          message: 'No image file was selected.',
          type: 'warning',
          primaryLabel: 'OK',
        });
        return;
      }

      if (rejectOversizedImage(asset)) return;

      const rawUri = asset.uri;
      const fileName = asset.fileName || (rawUri ? rawUri.split('/').pop() : null) || 'photo.jpg';
      const mime = asset.type || (fileName.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg');

      setAttachedVideo(null);
      setAttachedAudio(null);
      setAttachedImage({
        uri: rawUri,
        fileName,
        mime,
      });
    } catch (err) {
      console.warn('[AskVehiCareScreen] Photo Pick Error:', err);
      showModal({
        title: 'Gallery Error',
        message: 'An unexpected error occurred while selecting a photo.',
        type: 'error',
        primaryLabel: 'OK',
      });
    }
  };

  const captureVideo = async () => {
    const permResult = await requestCameraAndAudioPermission({ showSettingsDialog: true });
    if (!permResult.isGranted) return;

    try {
      const result = await launchCamera({
        mediaType: 'video',
        videoQuality: Platform.OS === 'android' ? 'low' : 'medium',
        durationLimit: usageStats?.video?.max_duration_seconds || 30,
        saveToPhotos: false,
      });

      if (result.didCancel) {
        return;
      }

      if (result.errorCode) {
        showModal({
          title: 'Video Camera Error',
          message: result.errorMessage || 'Unable to record video.',
          type: 'error',
          primaryLabel: 'OK',
        });
        return;
      }

      const asset = result.assets?.[0];
      if (!asset?.uri) return;

      const videoConfig = usageStats?.video || { max_size_mb: 15, max_duration_seconds: 30 };
      const fileSizeMb = Number(((asset.fileSize || 0) / (1024 * 1024)).toFixed(1));
      const durationSec = Math.round(asset.duration || 0);

      if (fileSizeMb > Number(videoConfig.max_size_mb || 15)) {
        showModal({
          title: 'Video Too Large',
          message: `This video is ${fileSizeMb} MB. Your plan allows videos up to ${videoConfig.max_size_mb} MB.`,
          type: 'warning',
          primaryLabel: 'OK',
        });
        return;
      }

      if (durationSec > Number(videoConfig.max_duration_seconds || 30)) {
        showModal({
          title: 'Video Too Long',
          message: `This video is ${durationSec}s long. Your plan allows videos up to ${videoConfig.max_duration_seconds} seconds.`,
          type: 'warning',
          primaryLabel: 'OK',
        });
        return;
      }

      setAttachedImage(null);
      setAttachedAudio(null);
      setAttachedVideo({
        uri: asset.uri,
        fileName: asset.fileName || 'recorded_video.mp4',
        fileSizeMb,
        durationSec,
        mime: asset.type || 'video/mp4',
      });
    } catch (err) {
      console.warn('[AskVehiCareScreen] Camera Video Error:', err);
    }
  };

  const selectVideo = async () => {
    const hasPermission = await requestMediaLibraryPermission('video');
    if (!hasPermission) return;

    try {
      const result = await launchImageLibrary({
        mediaType: 'video',
        selectionLimit: 1,
      });

      if (result.didCancel) {
        return;
      }

      if (result.errorCode) {
        showModal({
          title: 'Gallery Video Error',
          message: result.errorMessage || 'Unable to select video.',
          type: 'error',
          primaryLabel: 'OK',
        });
        return;
      }

      const asset = result.assets?.[0];
      if (!asset?.uri) return;

      const videoConfig = usageStats?.video || { max_size_mb: 15, max_duration_seconds: 30 };
      const fileSizeMb = Number(((asset.fileSize || 0) / (1024 * 1024)).toFixed(1));
      const durationSec = Math.round(asset.duration || 0);

      if (fileSizeMb > Number(videoConfig.max_size_mb || 15)) {
        showModal({
          title: 'Video Too Large',
          message: `This video is ${fileSizeMb} MB. Your plan allows videos up to ${videoConfig.max_size_mb} MB.`,
          type: 'warning',
          primaryLabel: 'OK',
        });
        return;
      }

      if (durationSec > Number(videoConfig.max_duration_seconds || 30)) {
        showModal({
          title: 'Video Too Long',
          message: `This video is ${durationSec}s long. Your plan allows videos up to ${videoConfig.max_duration_seconds} seconds.`,
          type: 'warning',
          primaryLabel: 'OK',
        });
        return;
      }

      setAttachedImage(null);
      setAttachedAudio(null);
      setAttachedVideo({
        uri: asset.uri,
        fileName: asset.fileName || 'selected_video.mp4',
        fileSizeMb,
        durationSec,
        mime: asset.type || 'video/mp4',
      });
    } catch (err) {
      console.warn('[AskVehiCareScreen] Select Video Error:', err);
    }
  };

  /*
  |--------------------------------------------------------------------------
  | RECORDING
  |--------------------------------------------------------------------------
  */

  const formatRecordingTime = secs => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const startRecording = async () => {
    if (!isAuthenticated) {
      if (await requireSignInForGuest()) {
        return;
      }
    }

    const permission = await requestMicrophonePermission({ showSettingsDialog: true });
    if (!permission.isGranted) {
      return;
    }

    try {
      setAttachedAudio(null);
      setRecordingSeconds(0);
      await NitroSound.startRecorder();
      setIsRecording(true);

      const maxAudioSec =
        Number(usage?.media?.max_audio_sec) ||
        (isPremium ? 120 : isAuthenticated ? 60 : 30); // matches server defaults

      if (recordingIntervalRef.current) {
        clearInterval(recordingIntervalRef.current);
      }
      recordingIntervalRef.current = setInterval(() => {
        setRecordingSeconds(sec => {
          const next = sec + 1;
          if (next >= maxAudioSec) {
            stopRecording();
            return maxAudioSec;
          }
          return next;
        });
      }, 1000);
    } catch (error) {
      console.warn('[AskVehiCareScreen] NitroSound startRecorder error:', error);
      showModal({
        title: 'Recording error',
        message: 'Unable to start audio recording. Please verify microphone access in App Settings.',
        type: 'error',
        primaryLabel: 'OK',
      });
    }
  };

  const stopRecording = async () => {
    if (recordingIntervalRef.current) {
      clearInterval(recordingIntervalRef.current);
      recordingIntervalRef.current = null;
    }

    try {
      const uri = await NitroSound.stopRecorder();
      setIsRecording(false);

      if (uri) {
        setAttachedImage(null);
        setAttachedVideo(null);
        setAttachedAudio({
          uri,
          durationSec: recordingSeconds || 1,
          fileName: 'vehicle_sound.mp4',
          mime: 'audio/mp4',
        });
      }
    } catch (err) {
      console.warn('[AskVehiCareScreen] Stop recorder error:', err);
      setIsRecording(false);
    }
  };

  const cancelRecording = async () => {
    if (recordingIntervalRef.current) {
      clearInterval(recordingIntervalRef.current);
      recordingIntervalRef.current = null;
    }

    try {
      await NitroSound.stopRecorder();
    } catch (err) {
      // ignore
    }
    setIsRecording(false);
    setRecordingSeconds(0);
    setAttachedAudio(null);
  };

  const toggleRecording = async () => {
    if (isRecording) {
      await stopRecording();
    } else {
      await startRecording();
    }
  };



  /*
  |--------------------------------------------------------------------------
  | LIMIT MODAL
  |--------------------------------------------------------------------------
  */

  const handleCloseLimitModal =
    () => {
      setShowSignInLimitModal(false);
    };

  /*
  |--------------------------------------------------------------------------
  | RENDER
  |--------------------------------------------------------------------------
  */

  return (
    <SafeAreaView
      style={[
        styles.screen,
        {
          backgroundColor:
            theme.background,
        },
      ]}
    >
      <StatusBar
        barStyle={
          theme.name === 'dark'
            ? 'light-content'
            : 'dark-content'
        }
        backgroundColor={
          theme.background
        }
      />

      <DiagnosisLimitModal
        limit={MAX_GUEST_DIAGNOSES}
        visible={
          showSignInLimitModal
        }
        onClose={
          handleCloseLimitModal
        }
        onCreateAccount={() => {
          setShowSignInLimitModal(
            false,
          );

          navigation.navigate(
            'Register',
          );
        }}
        onSignIn={() => {
          setShowSignInLimitModal(
            false,
          );

          navigation.navigate(
            'Login',
          );
        }}
        onMaybeLater={
          handleCloseLimitModal
        }
      />

      {/* ==================================================
          HEADER (TIER 1)
      ================================================== */}

      <View
        style={[
          styles.header,
          {
            borderBottomColor: theme.border,
          },
        ]}
      >
        <Pressable
          style={styles.backButton}
          onPress={() => navigation?.goBack()}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="chevron-back" size={23} color={theme.text} />
        </Pressable>

        <Pressable style={styles.headerCenter} onPress={handleVehicleToggle}>
          <Text style={[styles.headerTitle, { color: theme.text }]}>
            Revy
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 1 }}>
            <Text
              style={[styles.headerSubtitle, { color: theme.textSecondary }]}
              numberOfLines={1}
            >
              {vehicleName}
            </Text>
            <Ionicons
              name={showVehicleDropdown ? 'chevron-up' : 'chevron-down'}
              size={13}
              color={theme.textSecondary}
            />
          </View>
        </Pressable>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Pressable
            style={({ pressed }) => [
              styles.headerIconButton,
              { backgroundColor: 'transparent', borderColor: 'transparent' },
              pressed && styles.headerButtonPressed,
            ]}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            onPress={handleNewChatPress}
            accessibilityRole="button"
            accessibilityLabel="Start New Chat"
          >
            <Ionicons name="create-outline" size={20} color={theme.textSecondary} />
          </Pressable>

          <Pressable
            style={({ pressed }) => [
              styles.headerMenuButton,
              { backgroundColor: 'transparent', borderColor: 'transparent' },
              pressed && styles.headerButtonPressed,
            ]}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            onPress={() => openSidebar()}
            accessibilityRole="button"
            accessibilityLabel="Open Sidebar Menu"
          >
            <MaterialIcons name="menu" size={21} color={theme.text} />
          </Pressable>
        </View>
      </View>

      {/* AI CONSULTATION FEEDBACK BANNER */}
      {feedbackNotice && (
        <View
          testID="ai-consultation-feedback-banner"
          style={[
            styles.feedbackBanner,
            {
              backgroundColor: isDark ? 'rgba(255, 93, 46, 0.12)' : '#FFF2EE',
              borderColor: isDark ? 'rgba(255, 93, 46, 0.35)' : '#FDD8D0',
            },
          ]}
        >
          <Feather name="check-circle" size={14} color={theme.accent || '#FF5D2E'} />
          <Text style={[styles.feedbackBannerText, { color: theme.accent || '#FF5D2E' }]}>
            {feedbackNotice}
          </Text>
        </View>
      )}

      {/* VEHICLE SELECTION BOTTOM SHEET */}
      <Modal
        visible={showVehicleDropdown}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setShowVehicleDropdown(false)}
      >
        <View style={styles.studioSheetOverlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setShowVehicleDropdown(false)}
          />
          <View
            style={[
              styles.studioSheet,
              {
                backgroundColor: isDark ? '#141419' : '#FFFFFF',
                borderTopColor: theme.border,
              },
            ]}
          >
            <View
              style={[
                styles.studioDragHandle,
                { backgroundColor: isDark ? 'rgba(255,255,255,0.16)' : 'rgba(16,16,20,0.14)' },
              ]}
            />
            <View style={styles.studioSheetHeader}>
              <View>
                <Text style={[styles.studioSheetEyebrow, { color: theme.muted }]}>
                  ACTIVE GARAGE
                </Text>
                <Text style={[styles.studioSheetTitle, { color: theme.text }]}>
                  Switch vehicle
                </Text>
              </View>
              <Pressable
                onPress={() => setShowVehicleDropdown(false)}
                style={[styles.studioSheetCloseBtn, { backgroundColor: theme.subtleFill }]}
              >
                <Ionicons name="close" size={18} color={theme.textSecondary} />
              </Pressable>
            </View>

            {isAuthenticated && selectableVehicles.length > 0 ? (
              <ScrollView
                style={styles.studioSheetList}
                nestedScrollEnabled
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
              >
                {selectableVehicles.map(vehicle => {
                  const isActive =
                    activeVehicle &&
                    String(activeVehicle.id) === String(vehicle.id);

                  return (
                    <TouchableOpacity
                      key={vehicle.id}
                      activeOpacity={0.78}
                      style={[
                        styles.studioVehicleRow,
                        { borderBottomColor: theme.border },
                      ]}
                      onPress={() => handleVehicleSelect(vehicle)}
                    >
                      <View
                        style={[
                          styles.studioVehicleIcon,
                          {
                            backgroundColor: isActive
                              ? theme.accent + '1A'
                              : theme.surface,
                          },
                        ]}
                      >
                        <MaterialIcons
                          name={getVehicleIconConfig(vehicle).name}
                          size={20}
                          color={isActive ? theme.accent : theme.textSecondary}
                        />
                      </View>

                      <View style={styles.vehicleOptionInfo}>
                        <Text
                          style={[styles.studioVehicleName, { color: theme.text }]}
                          numberOfLines={1}
                        >
                          {getVehicleDisplayName(vehicle, 'Vehicle')}
                        </Text>
                        <Text
                          style={[styles.studioVehicleSub, { color: theme.textSecondary }]}
                          numberOfLines={1}
                        >
                          {getVehicleDisplayDetails(vehicle, 'Vehicle details')}
                        </Text>
                      </View>

                      {isActive ? (
                        <View style={styles.studioActiveDotWrap}>
                          <View style={[styles.studioActiveDot, { backgroundColor: isDark ? '#C8F550' : '#16A34A' }]} />
                          <Text style={[styles.studioActiveText, { color: isDark ? '#C8F550' : '#16A34A' }]}>
                            Active
                          </Text>
                        </View>
                      ) : (
                        <Ionicons name="chevron-forward" size={16} color={theme.muted} />
                      )}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            ) : (
              <View style={[styles.studioVehicleRow, { borderBottomColor: theme.border }]}>
                <View style={[styles.studioVehicleIcon, { backgroundColor: theme.surface }]}>
                  <MaterialIcons
                    name={getVehicleIconConfig(vehicleProfile).name}
                    size={20}
                    color={theme.accent}
                  />
                </View>
                <View style={styles.vehicleOptionInfo}>
                  <Text style={[styles.studioVehicleName, { color: theme.text }]} numberOfLines={1}>
                    {vehicleName}
                  </Text>
                  <Text style={[styles.studioVehicleSub, { color: theme.textSecondary }]} numberOfLines={1}>
                    {vehicleDetails || 'Guest vehicle'}
                  </Text>
                </View>
              </View>
            )}

            <TouchableOpacity
              activeOpacity={0.86}
              style={[
                styles.studioSheetPrimaryBtn,
                {
                  backgroundColor:
                    isAuthenticated && remainingVehicleSlots > 0
                      ? theme.accent
                      : theme.subtleFill,
                },
              ]}
              onPress={handleAddVehicle}
            >
              <Ionicons
                name={
                  !isAuthenticated
                    ? 'lock-closed-outline'
                    : remainingVehicleSlots > 0
                    ? 'add'
                    : 'alert-circle-outline'
                }
                size={17}
                color={
                  isAuthenticated && remainingVehicleSlots > 0
                    ? STUDIO_INK_DARK
                    : theme.textSecondary
                }
              />
              <Text
                style={[
                  styles.studioSheetPrimaryText,
                  {
                    color:
                      isAuthenticated && remainingVehicleSlots > 0
                        ? STUDIO_INK_DARK
                        : theme.textSecondary,
                  },
                ]}
              >
                {!isAuthenticated
                  ? 'Sign in to add vehicles'
                  : remainingVehicleSlots > 0
                  ? `Add vehicle (${remainingVehicleSlots} slot${remainingVehicleSlots === 1 ? '' : 's'} left)`
                  : `Vehicle limit reached (${registeredVehicleCount}/${vehiclePlanLimit})`}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ==================================================
          CHAT
      ================================================== */}

      <KeyboardAvoidingView
        style={styles.flex}
        behavior="padding"
        keyboardVerticalOffset={
          Platform.OS === 'ios'
            ? 60
            : 20
        }
      >
        <ScrollView
          ref={scrollRef}
          onContentSizeChange={handleChatContentSizeChange}
          style={styles.chat}
          contentContainerStyle={
            styles.chatContent
          }
          showsVerticalScrollIndicator={
            false
          }
          keyboardShouldPersistTaps="handled"
        >
          {chatMessages.map(
            item =>
              item.role ===
              'assistant' ? (
                <View
                  key={item.id}
                  style={
                    styles.assistantContainer
                  }
                >
                  <View style={{ marginRight: 10, marginTop: 2 }}>
                    <RevMascot
                      pose={
                        item.diagnosisData?.severity
                          ? getSeverityMascotPose(item.diagnosisData.severity)
                          : 'scan'
                      }
                      size={30}
                      animated={false}
                    />
                  </View>

                  <View
                    style={
                      styles.assistantBody
                    }
                  >
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 8,
                        marginBottom: 4,
                      }}
                    >
                      <Text
                        style={{
                          fontFamily: 'Inter_18pt-Bold',
                          fontSize: 12,
                          color: theme.text,
                          letterSpacing: -0.1,
                        }}
                      >
                        Revy
                      </Text>
                      {item.diagnosisData?.severity ? (
                        <View
                          style={{
                            paddingHorizontal: 7,
                            paddingVertical: 2,
                            borderRadius: 999,
                            backgroundColor:
                              String(item.diagnosisData.severity).toUpperCase() === 'CRITICAL'
                                ? 'rgba(239, 68, 68, 0.16)'
                                : String(item.diagnosisData.severity).toUpperCase() === 'HIGH'
                                ? 'rgba(255, 93, 46, 0.16)'
                                : String(item.diagnosisData.severity).toUpperCase() === 'MODERATE'
                                ? 'rgba(245, 185, 66, 0.18)'
                                : 'rgba(22, 163, 74, 0.16)',
                          }}
                        >
                          <Text
                            style={{
                              fontFamily: 'Inter_18pt-Bold',
                              fontSize: 9.5,
                              letterSpacing: 0.6,
                              color:
                                String(item.diagnosisData.severity).toUpperCase() === 'CRITICAL'
                                  ? '#EF4444'
                                  : String(item.diagnosisData.severity).toUpperCase() === 'HIGH'
                                  ? '#FF5D2E'
                                  : String(item.diagnosisData.severity).toUpperCase() === 'MODERATE'
                                  ? '#D97706'
                                  : isDark
                                  ? '#C8F550'
                                  : '#16A34A',
                            }}
                          >
                            {String(item.diagnosisData.severity).toUpperCase()}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                    <View
                      style={[
                        styles.assistantBubble,
                        {
                          backgroundColor: 'transparent',
                          borderColor: 'transparent',
                          borderWidth: 0,
                          paddingHorizontal: 0,
                          paddingVertical: 2,
                        },
                      ]}
                    >
                      {item.audioUri ? (
                        <VoiceMessagePlayer
                          audioUri={item.audioUri}
                          isPlaying={playingAudioId === item.id}
                          onTogglePlay={() => handlePlayAudio(item.id, item.audioUri)}
                          isUser={false}
                        />
                      ) : (
                        <Text
                          selectable={true}
                          style={[
                            styles.assistantText,
                            {
                              color:
                                theme.text,
                            },
                          ]}
                        >
                          {typeof item.text === 'object' || typeof item.message === 'object'
                            ? formatAiResponseText(item.diagnosisData || item.text || item.message)
                            : (item.text || item.message || '')}
                        </Text>
                      )}

                      {(() => {
                        const clarQuestions = item.clarificationQuestions || item.diagnosisData?.clarification_questions || item.diagnosisData?.clarificationQuestions || [];
                        if (!Array.isArray(clarQuestions) || clarQuestions.length === 0) return null;

                        return (
                          <View style={{ marginTop: 12, gap: 8 }}>
                            <Text style={{ fontFamily: 'Inter-Bold', fontSize: 10, color: theme.textSecondary, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                              Clarification Required (Tap to answer):
                            </Text>
                            {clarQuestions.map((qItem, qIdx) => {
                              const qId = `q-${item.id}-${qIdx}`;
                              const isAnswered = answeredQuestionIds.includes(qId);
                              const isSelected = selectedQuestion?.id === qId;

                              const qTitle = typeof qItem === 'string' ? qItem : (qItem.question || qItem.title || qItem.text || 'Clarification Question');

                              let opts = [];
                              if (typeof qItem === 'string') {
                                if (qItem.toLowerCase().includes(' or ')) {
                                  opts = qItem.split(/ or /i).map(p => p.replace(/[?.,!]/g, '').trim()).filter(Boolean);
                                }
                              } else if (qItem && typeof qItem === 'object') {
                                opts = Array.isArray(qItem.options) ? qItem.options.filter(Boolean) : [];
                                if (opts.length === 0 && qTitle.toLowerCase().includes(' or ')) {
                                  opts = qTitle.split(/ or /i).map(p => p.replace(/[?.,!]/g, '').trim()).filter(Boolean);
                                }
                              }

                              return (
                                <TouchableOpacity
                                  key={qId}
                                  style={[
                                    styles.questionChip,
                                    {
                                      backgroundColor: isAnswered
                                        ? 'rgba(16, 185, 129, 0.12)'
                                        : (isSelected ? theme.accent + '1E' : theme.surfaceAlt),
                                      borderColor: isAnswered
                                        ? '#10B981'
                                        : (isSelected ? theme.accent : theme.border),
                                    },
                                  ]}
                                  disabled={isAnswered || isSending}
                                  activeOpacity={0.8}
                                  onPress={() => {
                                    if (isSelected) {
                                      setSelectedQuestion(null);
                                    } else {
                                      setSelectedQuestion({
                                        id: qId,
                                        question: qTitle,
                                        options: opts,
                                      });
                                    }
                                  }}
                                >
                                  <View style={styles.questionChipHeader}>
                                    <Ionicons
                                      name={isAnswered ? "checkmark-circle" : (isSelected ? "help-circle" : "help-circle-outline")}
                                      size={16}
                                      color={isAnswered ? "#10B981" : (isSelected ? theme.accent : theme.textSecondary)}
                                    />
                                    <Text
                                      style={[
                                        styles.questionChipText,
                                        {
                                          color: isAnswered ? '#10B981' : (isSelected ? theme.accent : theme.text),
                                          fontFamily: isSelected || isAnswered ? 'Inter-SemiBold' : 'Inter-Medium',
                                        },
                                      ]}
                                    >
                                      {qTitle}
                                    </Text>
                                  </View>
                                  {isAnswered && (
                                    <View style={styles.lockedBadge}>
                                      <Text style={styles.lockedBadgeText}>ANSWERED</Text>
                                    </View>
                                  )}
                                </TouchableOpacity>
                              );
                            })}
                          </View>
                        );
                      })()}

                      {(() => {
                        const diagData = item.diagnosisData || {};
                        if (diagData.type !== 'action_proposal' || !diagData.action) return null;
                        const isConfirmed = item.actionStatus === 'confirmed' || confirmedActionIds.includes(item.id);
                        const isCancelled = item.actionStatus === 'cancelled' || cancelledActionIds.includes(item.id);

                        if (isConfirmed) {
                          const meta = confirmedActionMeta[item.id];
                          const maintTarget = meta?.maintenanceTarget || null;
                          return (
                            <View style={{ marginTop: 10, gap: 8 }}>
                              <View style={{ padding: 10, borderRadius: 10, backgroundColor: 'rgba(16, 185, 129, 0.12)', borderWidth: 1, borderColor: '#10B981', flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                <Ionicons name="checkmark-circle" size={16} color="#10B981" />
                                <Text style={{ fontFamily: 'Inter-SemiBold', fontSize: 12, color: '#10B981' }}>
                                  Action Confirmed & Saved
                                </Text>
                              </View>
                              {maintTarget && (
                                <TouchableOpacity
                                  testID={`view-maintenance-action-${item.id}`}
                                  style={{
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: 6,
                                    paddingVertical: 9,
                                    paddingHorizontal: 14,
                                    borderRadius: 10,
                                    backgroundColor: theme.accent || '#FF5D2E',
                                  }}
                                  activeOpacity={0.85}
                                  onPress={() => handleNavigateToMaintenanceRecord(maintTarget)}
                                >
                                  <MaterialIcons name="build" size={14} color="#FFFFFF" />
                                  <Text style={{ fontFamily: 'Inter-Bold', fontSize: 12.5, color: '#FFFFFF' }}>
                                    View Maintenance
                                  </Text>
                                  <Feather name="arrow-right" size={14} color="#FFFFFF" />
                                </TouchableOpacity>
                              )}
                            </View>
                          );
                        }

                        if (isCancelled) {
                          return (
                            <View style={{ marginTop: 10, padding: 10, borderRadius: 10, backgroundColor: 'rgba(239, 68, 68, 0.12)', borderWidth: 1, borderColor: '#EF4444', flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                              <Ionicons name="close-circle" size={16} color="#EF4444" />
                              <Text style={{ fontFamily: 'Inter-SemiBold', fontSize: 12, color: '#EF4444' }}>
                                Action Cancelled
                              </Text>
                            </View>
                          );
                        }

                        if (diagData.requires_confirmation) {
                          return (
                            <View style={{ marginTop: 12, padding: 12, borderRadius: 12, backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border, gap: 10 }}>
                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                <Ionicons name="flash" size={16} color={theme.accent || '#FF5D2E'} />
                                <Text style={{ fontFamily: 'Inter-Bold', fontSize: 11, color: theme.accent || '#FF5D2E', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                                  Action Confirmation
                                </Text>
                              </View>
                              <Text style={{ fontFamily: 'Inter-Medium', fontSize: 13, color: theme.text, lineHeight: 18 }}>
                                {diagData.confirmation_summary || 'Would you like to proceed with this vehicle action?'}
                              </Text>
                              <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
                                <TouchableOpacity
                                  style={{ flex: 1, paddingVertical: 9, borderRadius: 8, backgroundColor: theme.accent || '#FF5D2E', alignItems: 'center', justifyContent: 'center' }}
                                  disabled={isExecutingAction}
                                  onPress={() => handleConfirmAIAction(item.id, diagData.action, diagData.parameters)}
                                >
                                  <Text style={{ fontFamily: 'Inter-Bold', fontSize: 13, color: '#FFFFFF' }}>
                                    Confirm
                                  </Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                  style={{ flex: 1, paddingVertical: 9, borderRadius: 8, backgroundColor: theme.surfaceAlt, borderWidth: 1, borderColor: theme.border, alignItems: 'center', justifyContent: 'center' }}
                                  disabled={isExecutingAction}
                                  onPress={() => handleCancelAIAction(item.id)}
                                >
                                  <Text style={{ fontFamily: 'Inter-SemiBold', fontSize: 13, color: theme.textSecondary }}>
                                    Cancel
                                  </Text>
                                </TouchableOpacity>
                              </View>
                            </View>
                          );
                        }

                        if (diagData.requires_confirmation === false && diagData.vehicle_created) {
                          return (
                            <View style={{ marginTop: 10, padding: 10, borderRadius: 10, backgroundColor: 'rgba(16, 185, 129, 0.12)', borderWidth: 1, borderColor: '#10B981', flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                              <Ionicons name="checkmark-circle" size={16} color="#10B981" />
                              <Text style={{ fontFamily: 'Inter-SemiBold', fontSize: 12, color: '#10B981' }}>
                                Vehicle Added to Garage
                              </Text>
                            </View>
                          );
                        }

                        return null;
                      })()}

                      {Boolean(item.diagnosisData?.upgrade_required) && (
                        <TouchableOpacity
                          testID={`upgrade-premium-msg-${item.id}`}
                          style={{
                            marginTop: 10,
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 6,
                            paddingVertical: 9,
                            paddingHorizontal: 14,
                            borderRadius: 10,
                            backgroundColor: theme.accent || '#FF5D2E',
                          }}
                          activeOpacity={0.85}
                          onPress={() => navigation.navigate('ManagePlan')}
                        >
                          <Ionicons name="sparkles" size={14} color="#FFFFFF" />
                          <Text style={{ fontFamily: 'Inter-Bold', fontSize: 12.5, color: '#FFFFFF' }}>
                            Upgrade to Premium
                          </Text>
                          <Feather name="arrow-right" size={14} color="#FFFFFF" />
                        </TouchableOpacity>
                      )}

                      {Boolean(item.maintenanceActionTarget) && (
                        <TouchableOpacity
                          testID={`view-maintenance-msg-${item.id}`}
                          style={{
                            marginTop: 10,
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 6,
                            paddingVertical: 9,
                            paddingHorizontal: 14,
                            borderRadius: 10,
                            backgroundColor: theme.accent || '#FF5D2E',
                          }}
                          activeOpacity={0.85}
                          onPress={() => handleNavigateToMaintenanceRecord(item.maintenanceActionTarget)}
                        >
                          <MaterialIcons name="build" size={14} color="#FFFFFF" />
                          <Text style={{ fontFamily: 'Inter-Bold', fontSize: 12.5, color: '#FFFFFF' }}>
                            View Maintenance
                          </Text>
                          <Feather name="arrow-right" size={14} color="#FFFFFF" />
                        </TouchableOpacity>
                      )}

                      {Boolean(
                        item.diagnosisData &&
                        item.diagnosisData.type === 'diagnostic' &&
                        item.diagnosisData.status === 'diagnosis_ready' &&
                        Array.isArray(item.diagnosisData.possible_causes) &&
                        item.diagnosisData.possible_causes.length > 0
                      ) && (() => {
                        const sev = String(item.diagnosisData.severity || 'LOW').toUpperCase();
                        const sevColor =
                          sev === 'CRITICAL'
                            ? '#EF4444'
                            : sev === 'HIGH'
                            ? '#FF5D2E'
                            : sev === 'MODERATE'
                            ? '#F59E0B'
                            : isDark
                            ? '#C8F550'
                            : '#16A34A';
                        const causeCount = item.diagnosisData.possible_causes.length;
                        return (
                          <View style={{ marginTop: 14, gap: 10 }}>
                            <TouchableOpacity
                              style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                backgroundColor: isDark ? '#1A1A22' : '#FFFFFF',
                                paddingHorizontal: 14,
                                paddingVertical: 13,
                                borderRadius: 16,
                                borderWidth: 1,
                                borderColor: isDark
                                  ? 'rgba(255, 255, 255, 0.10)'
                                  : 'rgba(16, 16, 20, 0.10)',
                              }}
                              onPress={() => {
                                setSelectedDiagnosis(item.diagnosisData);
                                setResultModalVisible(true);
                              }}
                              activeOpacity={0.82}
                            >
                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
                                <View
                                  style={{
                                    width: 40,
                                    height: 40,
                                    borderRadius: 12,
                                    backgroundColor: `${sevColor}1F`,
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                  }}
                                >
                                  <RevMascot
                                    pose={getSeverityMascotPose(sev)}
                                    size={32}
                                    animated={false}
                                  />
                                </View>
                                <View style={{ flex: 1 }}>
                                  <Text
                                    style={{
                                      fontFamily: 'Inter_18pt-Bold',
                                      fontSize: 13.5,
                                      color: theme.text,
                                    }}
                                  >
                                    View Detailed Assessment
                                  </Text>
                                  <Text
                                    style={{
                                      fontFamily: 'Inter_18pt-Regular',
                                      fontSize: 11.5,
                                      color: theme.textSecondary,
                                      marginTop: 2,
                                    }}
                                    numberOfLines={1}
                                  >
                                    {sev} severity · {causeCount} possible cause{causeCount === 1 ? '' : 's'} & repair steps
                                  </Text>
                                </View>
                              </View>
                              <View
                                style={{
                                  width: 30,
                                  height: 30,
                                  borderRadius: 15,
                                  backgroundColor: theme.accent || '#FF5D2E',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  marginLeft: 10,
                                }}
                              >
                                <Feather name="arrow-right" size={15} color={STUDIO_INK_DARK} />
                              </View>
                            </TouchableOpacity>

                            <TouchableOpacity
                              style={{
                                alignSelf: 'flex-start',
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 6,
                                paddingHorizontal: 12,
                                paddingVertical: 7,
                                borderRadius: 999,
                                borderWidth: StyleSheet.hairlineWidth,
                                borderColor: theme.border,
                                backgroundColor: theme.surfaceAlt || 'rgba(255, 255, 255, 0.05)',
                              }}
                              disabled={isSendingLocally}
                              onPress={handleNewChatPress}
                              activeOpacity={0.8}
                            >
                              <Feather name="plus-circle" size={13} color={theme.textSecondary} />
                              <Text style={{ fontFamily: 'Inter_18pt-Medium', fontSize: 11.5, color: theme.text }}>
                                Start New Chat
                              </Text>
                            </TouchableOpacity>
                          </View>
                        );
                      })()}

                      {(() => {
                        const suggestions = Array.isArray(item.suggestedActions) && item.suggestedActions.length > 0
                          ? item.suggestedActions
                          : Array.isArray(item.diagnosisData?.suggested_actions)
                          ? item.diagnosisData.suggested_actions
                          : [];
                        if (suggestions.length === 0) return null;
                        return (
                          <View style={{ marginTop: 12, gap: 6 }}>
                            <Text
                              style={{
                                fontFamily: 'Inter_18pt-SemiBold',
                                fontSize: 10,
                                letterSpacing: 0.8,
                                color: theme.muted,
                                textTransform: 'uppercase',
                              }}
                            >
                              Revy can do next
                            </Text>
                            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                              {suggestions.slice(0, 3).map((sug, sIdx) => (
                                <TouchableOpacity
                                  key={`${item.id}-sug-${sIdx}`}
                                  activeOpacity={0.82}
                                  disabled={isSendingLocally || isExecutingAction}
                                  onPress={() => handleSuggestedActionPress(sug, item.id)}
                                  style={{
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    gap: 6,
                                    paddingHorizontal: 12,
                                    paddingVertical: 8,
                                    borderRadius: 999,
                                    backgroundColor: isDark
                                      ? 'rgba(255, 255, 255, 0.07)'
                                      : 'rgba(16, 16, 20, 0.05)',
                                    borderWidth: StyleSheet.hairlineWidth,
                                    borderColor: theme.border,
                                  }}
                                >
                                  <Ionicons
                                    name={
                                      sug.kind === 'navigate'
                                        ? 'navigate-outline'
                                        : sug.kind === 'assistant_action'
                                        ? 'flash-outline'
                                        : 'sparkles-outline'
                                    }
                                    size={13}
                                    color={theme.accent || '#FF5D2E'}
                                  />
                                  <Text
                                    style={{
                                      fontFamily: 'Inter_18pt-SemiBold',
                                      fontSize: 12,
                                      color: theme.text,
                                    }}
                                  >
                                    {sug.label}
                                  </Text>
                                </TouchableOpacity>
                              ))}
                            </View>
                          </View>
                        );
                      })()}
                      {item.requestErrorFor && (
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                          {requestStates[`${currentSessionId}:${item.requestErrorFor}`]?.status === 'failed'
                            && requestStates[`${currentSessionId}:${item.requestErrorFor}`]?.retryable && (
                            <TouchableOpacity
                              style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 6,
                                paddingHorizontal: 12,
                                paddingVertical: 8,
                                borderRadius: 10,
                                borderWidth: 1,
                                borderColor: theme.accent,
                                backgroundColor: theme.accentSoft || 'rgba(255, 93, 46, 0.08)',
                              }}
                              disabled={isSendingLocally}
                              onPress={() => handleRetryDiagnostic(item.requestErrorFor)}
                              activeOpacity={0.8}
                            >
                              <Feather name="rotate-ccw" size={13} color={theme.accent} />
                              <Text style={{ fontFamily: 'Inter_18pt-Bold', fontSize: 11, color: theme.accent }}>
                                Try Again
                              </Text>
                            </TouchableOpacity>
                          )}
                          <TouchableOpacity
                            style={{
                              flexDirection: 'row',
                              alignItems: 'center',
                              gap: 6,
                              paddingHorizontal: 12,
                              paddingVertical: 8,
                              borderRadius: 10,
                              borderWidth: 1,
                              borderColor: theme.border,
                              backgroundColor: theme.surfaceAlt || 'rgba(255, 255, 255, 0.05)',
                            }}
                            disabled={isSendingLocally}
                            onPress={() => setShowMediaPickerModal(true)}
                            activeOpacity={0.8}
                          >
                            <Feather name="paperclip" size={13} color={theme.textSecondary} />
                            <Text style={{ fontFamily: 'Inter_18pt-Medium', fontSize: 11, color: theme.text }}>
                              Upload Another File
                            </Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={{
                              flexDirection: 'row',
                              alignItems: 'center',
                              gap: 6,
                              paddingHorizontal: 12,
                              paddingVertical: 8,
                              borderRadius: 10,
                              borderWidth: 1,
                              borderColor: theme.border,
                              backgroundColor: theme.surfaceAlt || 'rgba(255, 255, 255, 0.05)',
                            }}
                            disabled={isSendingLocally}
                            onPress={() => {
                              textInputRef.current?.focus();
                            }}
                            activeOpacity={0.8}
                          >
                            <Feather name="edit-3" size={13} color={theme.textSecondary} />
                            <Text style={{ fontFamily: 'Inter_18pt-Medium', fontSize: 11, color: theme.text }}>
                              Describe in Words
                            </Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={{
                              flexDirection: 'row',
                              alignItems: 'center',
                              gap: 6,
                              paddingHorizontal: 12,
                              paddingVertical: 8,
                              borderRadius: 10,
                              borderWidth: 1,
                              borderColor: isDark ? 'rgba(255, 93, 46, 0.35)' : '#FDD8D0',
                              backgroundColor: isDark ? 'rgba(255, 93, 46, 0.12)' : '#FFF2EE',
                            }}
                            disabled={isSendingLocally}
                            onPress={handleNewChatPress}
                            activeOpacity={0.8}
                          >
                            <Feather name="plus-circle" size={13} color={theme.accent || '#FF5D2E'} />
                            <Text style={{ fontFamily: 'Inter_18pt-Bold', fontSize: 11, color: theme.accent || '#FF5D2E' }}>
                              Start New Chat
                            </Text>
                          </TouchableOpacity>
                        </View>
                      )}
                    </View>

                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        marginTop: 4,
                        paddingHorizontal: 2,
                      }}
                    >
                      <Text
                        style={[
                          styles.assistantTime,
                          {
                            color: theme.textSecondary,
                            marginTop: 0,
                          },
                        ]}
                      >
                        {item.time}
                      </Text>

                      {!item.audioUri && Boolean(item.text || item.message || item.diagnosisData) && (
                        <TouchableOpacity
                          testID={`copy-message-${item.id}`}
                          accessibilityRole="button"
                          accessibilityLabel={copiedMessageId === item.id ? 'Copied message' : 'Copy message'}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                          activeOpacity={0.7}
                          onPress={() => handleCopyMessage(item)}
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 4,
                            paddingHorizontal: 8,
                            paddingVertical: 3,
                            borderRadius: 8,
                            backgroundColor:
                              copiedMessageId === item.id
                                ? (isDark ? 'rgba(16, 185, 129, 0.15)' : '#DCFCE7')
                                : 'transparent',
                          }}
                        >
                          <Feather
                            name={copiedMessageId === item.id ? 'check' : 'copy'}
                            size={12}
                            color={copiedMessageId === item.id ? '#10B981' : theme.textSecondary}
                          />
                          <Text
                            style={{
                              fontFamily: 'Inter-Medium',
                              fontSize: 11,
                              color: copiedMessageId === item.id ? '#10B981' : theme.textSecondary,
                            }}
                          >
                            {copiedMessageId === item.id ? 'Copied' : 'Copy'}
                          </Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>
                </View>
              ) : (
                <View
                  key={item.id}
                  style={
                    styles.userMessageContainer
                  }
                >
                  <View
                    style={[
                      styles.userBubble,
                      {
                        backgroundColor: isDark ? STUDIO_PAPER : '#101014',
                        paddingHorizontal: item.imageUri ? 4 : 16,
                        paddingVertical: item.imageUri ? 4 : 11,
                        borderRadius: 22,
                        borderTopRightRadius: 6,
                        overflow: 'hidden',
                      },
                    ]}
                  >
                    {item.videoUri ? (
                      <TouchableOpacity
                        activeOpacity={0.88}
                        onPress={() => setActivePlaybackVideo(item.videoUri)}
                        style={{ width: 220, padding: 6 }}
                      >
                        <View style={{ width: '100%', height: 120, borderRadius: 12, backgroundColor: 'rgba(0,0,0,0.3)', alignItems: 'center', justifyContent: 'center', marginBottom: 6 }}>
                          <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255, 93, 46, 0.9)', alignItems: 'center', justifyContent: 'center' }}>
                            <Ionicons name="play" size={24} color="#FFFFFF" style={{ marginLeft: 3 }} />
                          </View>
                        </View>
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                          <Text style={{ fontFamily: 'Inter_18pt-SemiBold', fontSize: 12, color: isDark ? STUDIO_INK_DARK : '#FFFFFF' }}>
                            Play video ({item.videoSizeMb || 'Clip'} MB)
                          </Text>
                          <Text style={{ fontFamily: 'Inter_18pt-Medium', fontSize: 10.5, color: isDark ? 'rgba(16,16,20,0.65)' : 'rgba(255, 255, 255, 0.78)' }}>
                            {item.videoDuration ? `${item.videoDuration}s` : ''}
                          </Text>
                        </View>
                        {item.text ? (
                          <Text style={[styles.userMessageText, { color: isDark ? STUDIO_INK_DARK : '#FFFFFF', marginTop: 4 }]}>
                            {item.text}
                          </Text>
                        ) : null}
                      </TouchableOpacity>
                    ) : item.audioUri ? (
                      <View>
                        <VoiceMessagePlayer
                          audioUri={item.audioUri}
                          isPlaying={playingAudioId === item.id}
                          onTogglePlay={() => handlePlayAudio(item.id, item.audioUri)}
                          isUser={true}
                        />
                        {item.text ? (
                          <Text
                            style={[
                              styles.userMessageText,
                              {
                                color: isDark ? STUDIO_INK_DARK : '#FFFFFF',
                                marginTop: 6,
                              },
                            ]}
                          >
                            {item.text}
                          </Text>
                        ) : null}
                      </View>
                    ) : item.imageUri ? (
                      <TouchableOpacity
                        activeOpacity={0.9}
                        onPress={() => setFullScreenImage(item.imageUri)}
                      >
                        <Image
                          source={{ uri: item.imageUri }}
                          style={styles.chatImageBubble}
                          resizeMode="cover"
                        />
                        {item.text ? (
                          <Text
                            style={[
                              styles.userMessageText,
                              {
                                color: isDark ? STUDIO_INK_DARK : '#FFFFFF',
                                paddingHorizontal: 10,
                                paddingTop: 7,
                                paddingBottom: 5,
                              },
                            ]}
                          >
                            {item.text}
                          </Text>
                        ) : null}
                      </TouchableOpacity>
                    ) : (
                      <Text
                        selectable={true}
                        style={[
                          styles.userMessageText,
                          {
                            color: isDark ? STUDIO_INK_DARK : '#FFFFFF',
                          },
                        ]}
                      >
                        {item.text}
                      </Text>
                    )}
                  </View>

                  <View
                    style={
                      styles.messageMeta
                    }
                  >
                    {!item.audioUri && Boolean(item.text || item.message) && (
                      <TouchableOpacity
                        testID={`copy-message-${item.id}`}
                        accessibilityRole="button"
                        accessibilityLabel={copiedMessageId === item.id ? 'Copied message' : 'Copy message'}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        activeOpacity={0.7}
                        onPress={() => handleCopyMessage(item)}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 3,
                          marginRight: 6,
                        }}
                      >
                        <Feather
                          name={copiedMessageId === item.id ? 'check' : 'copy'}
                          size={11}
                          color={copiedMessageId === item.id ? '#10B981' : theme.textSecondary}
                        />
                        <Text
                          style={{
                            fontFamily: 'Inter-Medium',
                            fontSize: 10.5,
                            color: copiedMessageId === item.id ? '#10B981' : theme.textSecondary,
                          }}
                        >
                          {copiedMessageId === item.id ? 'Copied' : 'Copy'}
                        </Text>
                      </TouchableOpacity>
                    )}

                    <Text
                      style={[
                        styles.messageTime,
                        {
                          color:
                            theme.textSecondary,
                        },
                      ]}
                    >
                      {item.time}
                    </Text>

                    <Ionicons
                      name="checkmark-done"
                      size={14}
                      color={
                        theme.accent
                      }
                    />
                  </View>
                </View>
              ),
          )}

          {isSending && <AiThinkingBubble prompt={thinkingPrompt} />}
        </ScrollView>

        {/* QUICK-REPLY ANSWER PILLS ABOVE COMPOSER */}
        {activeClarificationOptions.length > 0 && (
          <View style={[styles.quickReplyBar, { backgroundColor: theme.background, borderTopColor: theme.border }]}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.quickReplyScroll}
            >
              {activeClarificationOptions.map((optText, optIdx) => (
                <TouchableOpacity
                  key={`quick-pill-${optIdx}`}
                  style={[styles.quickReplyPill, { backgroundColor: theme.surface, borderColor: 'transparent' }]}
                  disabled={isSending}
                  activeOpacity={0.78}
                  onPress={() => sendMessage(optText)}
                >
                  <Text style={[styles.quickReplyPillText, { color: theme.text }]}>
                    {optText}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}

        {/* ==================================================
            COMPOSER INPUT (REVY PROMPT BAR — REACT BITS ADAPTATION)
        ================================================== */}

        <RevyPromptBar
          inputRef={textInputRef}
          value={message}
          onChangeText={setMessage}
          placeholder={t('askVehiCareInput', 'Ask Revy')}
          busy={isSending}
          onSend={() => sendMessage()}
          onStop={handleStopGeneration}
          effort={
            !isAuthenticated
              ? 'Quick'
              : promptEffort === 'Deep' && !isPremium
              ? 'Balanced'
              : promptEffort
          }
          onEffortChange={setPromptEffort}
          planTier={!isAuthenticated ? 'guest' : isPremium ? 'premium' : 'free'}
          onLockedEffortPress={lockedLvl => {
            if (!isAuthenticated) {
              showModal({
                title: `${lockedLvl} Mode`,
                message:
                  lockedLvl === 'Deep'
                    ? 'Sign in and upgrade to VehiCare Premium to unlock Deep master-technician diagnostics.'
                    : 'Sign in with a free VehiCare account to unlock Balanced diagnostics.',
                type: 'info',
                primaryLabel: 'Sign In',
                secondaryLabel: 'Not Now',
                onConfirm: () => navigation.navigate('Login'),
              });
              return;
            }
            showModal({
              title: 'Premium Feature',
              message:
                'Deep analysis unlocks master-technician root-cause breakdowns, step-by-step repair guidance, and itemized PHP cost estimates with VehiCare Premium.',
              type: 'premium',
              primaryLabel: 'Upgrade Plan',
              secondaryLabel: 'Stay on Free',
              onConfirm: () => navigation.navigate('ManagePlan'),
            });
          }}
          attachments={[
            ...(attachedImage
              ? [
                  {
                    id: 'draft-img',
                    type: 'image',
                    name: attachedImage.fileName || 'Photo',
                    uri: attachedImage.uri,
                  },
                ]
              : []),
            ...(attachedVideo
              ? [
                  {
                    id: 'draft-vid',
                    type: 'video',
                    name: `${attachedVideo.fileName || 'Video'} (${attachedVideo.durationSec || 0}s)`,
                    uri: attachedVideo.uri,
                  },
                ]
              : []),
            ...(attachedAudio && !isRecording
              ? [
                  {
                    id: 'draft-aud',
                    type: 'audio',
                    name: `Sound (${attachedAudio.durationSec || 0}s)`,
                    uri: attachedAudio.uri,
                  },
                ]
              : []),
          ]}
          onPreviewAttachment={att => {
            if (att.type === 'image') setFullScreenImage(att.uri);
            else if (att.type === 'video') setActivePlaybackVideo(att.uri);
            else if (att.type === 'audio') handlePlayAudio('draft-audio', att.uri);
          }}
          onRemoveAttachment={att => {
            if (att.type === 'image') setAttachedImage(null);
            else if (att.type === 'video') setAttachedVideo(null);
            else if (att.type === 'audio') {
              if (playingAudioId === 'draft-audio') {
                handlePlayAudio('draft-audio', att.uri);
              }
              setAttachedAudio(null);
            }
          }}
          isRecording={isRecording}
          recordingLabel={formatRecordingTime(recordingSeconds)}
          onToggleRecord={toggleRecording}
          onCancelRecord={cancelRecording}
          onConfirmRecord={stopRecording}
          onCapturePhoto={capturePhoto}
          onPickPhoto={selectPhoto}
          onRecordVideo={captureVideo}
          onPickVideo={selectVideo}
          onRecordSound={toggleRecording}
        />

        <Text
          style={[
            styles.disclaimer,
            {
              color: theme.muted,
              backgroundColor: theme.background,
            },
          ]}
        >
          Revy provides mechanical guidance and does not replace certified inspection.
        </Text>
      </KeyboardAvoidingView>

      <DiagnosticResultModal
        visible={resultModalVisible}
        onClose={() => setResultModalVisible(false)}
        diagnosis={selectedDiagnosis}
        vehicleName={vehicleName}
        onFindNearbyShops={() => {
          setResultModalVisible(false);
          navigation.navigate('RepairShops', {
            initialOption: 'find',
            diagnosis: selectedDiagnosis,
          });
        }}
        onOwnShopSelected={() => {
          setResultModalVisible(false);
          navigation.navigate('RepairShops', {
            initialOption: 'own',
            diagnosis: selectedDiagnosis,
          });
        }}
        onUpgrade={() => navigation.navigate('ManagePlan')}
      />

      <NearbyShopsModal
        visible={nearbyModalVisible}
        onClose={() => setNearbyModalVisible(false)}
        diagnosticId={selectedDiagnosis?.id}
        vehicleType={vehicleProfile?.vehicle_type?.name || vehicleProfile?.type || 'car'}
      />

      <AIUsageDetailsModal
        visible={Boolean(isUsageDetailsModalVisible || showAILimitModal)}
        onClose={() => {
          if (typeof closeUsageDetailsModal === 'function') {
            closeUsageDetailsModal();
          }
          setShowAILimitModal(false);
        }}
        usage={usage || usageStats}
        onCreateAccount={() => {
          if (typeof closeUsageDetailsModal === 'function') {
            closeUsageDetailsModal();
          }
          setShowAILimitModal(false);
          navigation.navigate('Register');
        }}
        onSignIn={() => {
          if (typeof closeUsageDetailsModal === 'function') {
            closeUsageDetailsModal();
          }
          setShowAILimitModal(false);
          navigation.navigate('Login');
        }}
        onUpgrade={() => {
          if (typeof closeUsageDetailsModal === 'function') {
            closeUsageDetailsModal();
          }
          setShowAILimitModal(false);
          navigation.navigate('ManagePlan');
        }}
      />

      {/* ATTACH MEDIA BOTTOM SHEET (DARK MINIMALIST STUDIO) */}
      <Modal
        visible={showMediaPickerModal}
        transparent
        animationType="slide"
        statusBarTranslucent
        onDismiss={() => {
          if (pendingMediaActionRef.current) {
            const act = pendingMediaActionRef.current;
            pendingMediaActionRef.current = null;
            act();
          }
        }}
        onRequestClose={() => setShowMediaPickerModal(false)}
      >
        <View style={styles.studioSheetOverlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setShowMediaPickerModal(false)}
          />
          <View
            style={[
              styles.studioSheet,
              {
                backgroundColor: isDark ? '#141419' : '#FFFFFF',
                borderTopColor: theme.border,
              },
            ]}
          >
            <View
              style={[
                styles.studioDragHandle,
                { backgroundColor: isDark ? 'rgba(255,255,255,0.16)' : 'rgba(16,16,20,0.14)' },
              ]}
            />

            <View style={styles.studioSheetHeader}>
              <View>
                <Text style={[styles.studioSheetEyebrow, { color: theme.muted }]}>
                  REVY MULTIMODAL INPUT
                </Text>
                <Text style={[styles.studioSheetTitle, { color: theme.text }]}>
                  Attach media
                </Text>
              </View>

              <Pressable
                onPress={() => setShowMediaPickerModal(false)}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                style={[styles.studioSheetCloseBtn, { backgroundColor: theme.subtleFill }]}
                accessibilityLabel="Close dialog"
              >
                <Ionicons name="close" size={18} color={theme.textSecondary} />
              </Pressable>
            </View>

            <View style={styles.studioMediaGrid}>
              <TouchableOpacity
                style={[styles.studioMediaTile, { backgroundColor: theme.surface }]}
                activeOpacity={0.8}
                onPress={() => handleMediaOption(capturePhoto)}
              >
                <View style={[styles.studioMediaIconCircle, { backgroundColor: 'rgba(255, 93, 46, 0.14)' }]}>
                  <Ionicons name="camera-outline" size={20} color={theme.accent} />
                </View>
                <Text style={[styles.studioMediaTileTitle, { color: theme.text }]}>
                  Take photo
                </Text>
                <Text style={[styles.studioMediaTileSub, { color: theme.textSecondary }]}>
                  Dash light or part
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.studioMediaTile, { backgroundColor: theme.surface }]}
                activeOpacity={0.8}
                onPress={() => handleMediaOption(selectPhoto)}
              >
                <View style={[styles.studioMediaIconCircle, { backgroundColor: 'rgba(200, 245, 80, 0.14)' }]}>
                  <Ionicons name="images-outline" size={20} color={isDark ? '#C8F550' : '#4D7C0F'} />
                </View>
                <Text style={[styles.studioMediaTileTitle, { color: theme.text }]}>
                  Photo gallery
                </Text>
                <Text style={[styles.studioMediaTileSub, { color: theme.textSecondary }]}>
                  {maxImageMb ? `Up to ${maxImageMb} MB` : 'Choose saved photo'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.studioMediaTile, { backgroundColor: theme.surface }]}
                activeOpacity={0.8}
                onPress={() => handleMediaOption(captureVideo)}
              >
                <View style={[styles.studioMediaIconCircle, { backgroundColor: 'rgba(103, 213, 232, 0.14)' }]}>
                  <Ionicons name="videocam-outline" size={20} color={isDark ? '#67D5E8' : '#0284C7'} />
                </View>
                <Text style={[styles.studioMediaTileTitle, { color: theme.text }]}>
                  Record video
                </Text>
                <Text style={[styles.studioMediaTileSub, { color: theme.textSecondary }]}>
                  Up to {usage?.video?.max_duration_seconds || usageStats?.video?.max_duration_seconds || 30}s clip
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.studioMediaTile, { backgroundColor: theme.surface }]}
                activeOpacity={0.8}
                onPress={() => handleMediaOption(selectVideo)}
              >
                <View style={[styles.studioMediaIconCircle, { backgroundColor: theme.subtleFill }]}>
                  <Ionicons name="film-outline" size={20} color={theme.text} />
                </View>
                <Text style={[styles.studioMediaTileTitle, { color: theme.text }]}>
                  Video gallery
                </Text>
                <Text style={[styles.studioMediaTileSub, { color: theme.textSecondary }]}>
                  Max {usage?.video?.max_size_mb || usageStats?.video?.max_size_mb || 15} MB · {usage?.video?.max_duration_seconds || usageStats?.video?.max_duration_seconds || 30}s
                </Text>
              </TouchableOpacity>
            </View>

            {/* Quick hairline sound-clip row */}
            <TouchableOpacity
              style={[
                styles.studioSoundRow,
                { borderTopColor: theme.border },
              ]}
              activeOpacity={0.78}
              onPress={() => handleMediaOption(toggleRecording)}
            >
              <View style={styles.studioSoundLeft}>
                <Feather name="mic" size={18} color={theme.accent} />
                <View>
                  <Text style={[styles.studioSoundTitle, { color: theme.text }]}>
                    Record vehicle sound
                  </Text>
                  <Text style={[styles.studioSoundSub, { color: theme.textSecondary }]}>
                    {mediaLimits.max_audio_sec
                      ? `Engine knock, squeal, or rattle · up to ${mediaLimits.max_audio_sec}s`
                      : 'Capture engine knock, squeal, or rattle'}
                  </Text>
                </View>
              </View>
              <Ionicons name="chevron-forward" size={17} color={theme.muted} />
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* FULL SCREEN IMAGE PREVIEW MODAL */}
      <Modal
        visible={Boolean(fullScreenImage)}
        transparent
        animationType="fade"
        onRequestClose={() => setFullScreenImage(null)}
      >
        <View style={styles.fullScreenImageModal}>
          <TouchableOpacity
            style={styles.closeFullScreenBtn}
            onPress={() => setFullScreenImage(null)}
          >
            <Ionicons name="close" size={24} color="#FFFFFF" />
          </TouchableOpacity>
          {fullScreenImage && (
            <Image
              source={{ uri: fullScreenImage }}
              style={styles.fullScreenImage}
              resizeMode="contain"
            />
          )}
        </View>
      </Modal>

      {/* FULL SCREEN VIDEO PLAYER MODAL */}
      <VideoPlayerModal
        visible={Boolean(activePlaybackVideo)}
        videoUri={activePlaybackVideo}
        onClose={() => setActivePlaybackVideo(null)}
      />

      {/* VEHICLE SWITCH CONFIRMATION MODAL */}
      <ConfirmActionModal
        visible={showVehicleConfirmModal}
        title="Change Active Vehicle?"
        message={`Switching your active vehicle to "${getVehicleDisplayName(pendingVehicleToSwitch, 'Selected Vehicle')}" will update your active vehicle across VehiCare.`}
        primaryLabel="Switch Vehicle"
        secondaryLabel="Cancel"
        onConfirm={confirmVehicleSwitch}
        onCancel={() => {
          setShowVehicleConfirmModal(false);
          setPendingVehicleToSwitch(null);
        }}
      />

      {/* NEW CHAT CONFIRMATION MODAL */}
      <ConfirmActionModal
        visible={showNewChatConfirmModal}
        badgeLabel="NEW CONVERSATION"
        icon="chat"
        title="Start New Chat?"
        message="Your current conversation will remain saved in your history, and a fresh chat session will start."
        primaryLabel="Start New Chat"
        secondaryLabel="Cancel"
        onConfirm={confirmNewChat}
        onCancel={() => setShowNewChatConfirmModal(false)}
      />

      {/* AI ACTION / VEHICLE ADDITION RESULT MODAL */}
      <CustomModal
        visible={actionResultModal.visible}
        type={actionResultModal.type}
        badgeLabel={actionResultModal.badgeLabel}
        title={actionResultModal.title}
        message={actionResultModal.message}
        primaryLabel={actionResultModal.primaryLabel || 'Done'}
        onConfirm={() => setActionResultModal(prev => ({ ...prev, visible: false }))}
        onCancel={() => setActionResultModal(prev => ({ ...prev, visible: false }))}
      />

      <CustomModal {...modalState} />

      <CustomToast
        visible={vehicleLimitToast.visible}
        type={vehicleLimitToast.type}
        title={vehicleLimitToast.title}
        message={vehicleLimitToast.message}
        onHide={() => setVehicleLimitToast(t => ({ ...t, visible: false }))}
      />
    </SafeAreaView>
  );
}

/*
|--------------------------------------------------------------------------
| STYLES
|--------------------------------------------------------------------------
*/

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },

  flex: {
    flex: 1,
  },

  /*
  |--------------------------------------------------------------------------
  | HEADER
  |--------------------------------------------------------------------------
  */

  header: {
    minHeight: 64,
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
  },

  quotaPillButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 13,
    borderWidth: 1,
    gap: 5,
  },
  quotaPillDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  quotaPillText: {
    fontSize: 12,
    fontWeight: '700',
    fontFamily: 'Inter-SemiBold',
    letterSpacing: 0.2,
  },
  feedbackBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
    gap: 8,
  },
  feedbackBannerText: {
    fontSize: 12,
    fontFamily: 'Inter-Medium',
  },
  newChatHeaderButton: {
    width: 40,
    height: 40,
    borderRadius: 13,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 4,
  },
  newChatPillButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
  },
  newChatPillText: {
    fontSize: 13,
    fontFamily: 'Inter_18pt-Bold',
    letterSpacing: 0.2,
  },
  headerIconButton: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  headerMenuButton: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  headerButtonPressed: {
    opacity: 0.72,
    transform: [{ scale: 0.96 }],
  },

  backButton: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },

  headerCenter: {
    flex: 1,
  },

  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  headerTitle: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 18,
  },

  aiBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 7,
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },

  aiBadgeDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    marginRight: 4,
  },

  aiBadgeText: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 7,
    letterSpacing: 0.7,
  },

  headerSubtitle: {
    fontFamily: 'Inter-Regular',
    fontSize: 9.5,
    marginTop: 2,
  },

  /*
  |--------------------------------------------------------------------------
  | VEHICLE SELECTOR SUB-BAR
  |--------------------------------------------------------------------------
  */

  vehicleSubBarContainer: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
    zIndex: 90,
  },

  vehicleSubBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 14,
    borderWidth: 1,
  },

  vehicleSubBarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
    marginRight: 8,
  },

  vehicleSubBarLabel: {
    fontFamily: 'Inter-Medium',
    fontSize: 11,
  },

  vehicleSubBarTitle: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 12.5,
    flex: 1,
  },

  dropdownModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
  },

  vehicleDropdownModal: {
    position: 'absolute',
    left: 16,
    right: 16,
    borderWidth: 1,
    borderRadius: 18,
    padding: 12,
    elevation: 25,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 12,
    shadowOffset: {
      width: 0,
      height: 6,
    },
  },

  vehicleDropdown: {
    position: 'absolute',
    top: 48,
    left: 16,
    right: 16,
    borderWidth: 1,
    borderRadius: 18,
    padding: 12,
    zIndex: 100,
    elevation: 20,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 12,
    shadowOffset: {
      width: 0,
      height: 6,
    },
  },

  dropdownLabel: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 9,
    letterSpacing: 0.8,
    marginBottom: 8,
  },

  vehicleList: {
    maxHeight: 230,
  },

  vehicleOption: {
    minHeight: 62,
    borderWidth: 1,
    borderRadius: 13,
    paddingHorizontal: 9,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },

  vehicleOptionIcon: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 9,
  },

  vehicleOptionInfo: {
    flex: 1,
    minWidth: 0,
  },

  vehicleOptionName: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 13,
    marginBottom: 3,
  },

  vehicleOptionDetails: {
    fontFamily: 'Inter-Regular',
    fontSize: 9,
  },

  activeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 20,
    paddingHorizontal: 7,
    paddingVertical: 5,
    marginLeft: 6,
  },

  activeDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    marginRight: 4,
  },

  activeBadgeText: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 7,
    letterSpacing: 0.6,
  },

  currentVehicleBox: {
    borderTopWidth: 1,
    paddingTop: 11,
    marginTop: 5,
    marginBottom: 10,
  },

  currentVehicleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 5,
  },

  currentVehicleLabel: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 7,
    letterSpacing: 0.8,
  },

  currentActiveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 20,
    paddingHorizontal: 7,
    paddingVertical: 4,
  },

  currentVehicleName: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 14,
    marginBottom: 3,
  },

  currentVehicleDetails: {
    fontFamily: 'Inter-Regular',
    fontSize: 9,
    lineHeight: 14,
  },

  emptyVehicleState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 18,
  },

  emptyVehicleText: {
    fontFamily: 'Inter-Regular',
    fontSize: 10,
    marginTop: 6,
  },

  dropdownAction: {
    minHeight: 42,
    borderRadius: 14,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },

  dropdownActionDisabled: {
    opacity: 0.45,
  },

  dropdownActionText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 12,
  },

  /*
  |--------------------------------------------------------------------------
  | CHAT
  |--------------------------------------------------------------------------
  */

  chat: {
    flex: 1,
  },

  chatContent: {
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 25,
  },

  userMessageContainer: {
    alignItems: 'flex-end',
    marginBottom: 25,
  },

  userBubble: {
    maxWidth: '86%',
    borderRadius: 21,
    borderTopRightRadius: 6,
    paddingHorizontal: 17,
    paddingVertical: 13,
  },

  userMessageText: {
    fontFamily: 'Inter-Regular',
    fontSize: 14,
    lineHeight: 21,
  },

  messageMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
    marginRight: 4,
  },

  messageTime: {
    fontFamily: 'Inter-Regular',
    fontSize: 9,
    marginRight: 5,
  },

  assistantContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 25,
  },

  assistantBody: {
    flex: 1,
    alignItems: 'flex-start',
  },

  assistantBubble: {
    borderRadius: 21,
    borderTopLeftRadius: 6,
    paddingHorizontal: 17,
    paddingVertical: 13,
  },

  assistantText: {
    fontFamily: 'Inter-Regular',
    fontSize: 14,
    lineHeight: 21,
  },

  assistantTime: {
    fontFamily: 'Inter-Regular',
    fontSize: 9,
    marginTop: 6,
  },

  aiAvatar: {
    width: 36,
    height: 36,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
    marginTop: 1,
  },

  aiAvatarInner: {
    width: 25,
    height: 25,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },

  aiIcon: {
    width: 22,
    height: 22,
  },

  /*
  |--------------------------------------------------------------------------
  | INPUT
  |--------------------------------------------------------------------------
  */

  inputArea: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 14,
    paddingTop: 8,
    paddingBottom: 8,
    borderTopWidth: 1,
  },

  inputContainer: {
    flex: 1,
    minHeight: 46,
    maxHeight: 110,
    borderWidth: 1,
    borderRadius: 23,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 5,
    paddingVertical: 4,
  },

  addButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },

  textInput: {
    flex: 1,
    fontFamily: 'Inter-Regular',
    fontSize: 13.5,
    maxHeight: 90,
    paddingHorizontal: 8,
    paddingVertical: Platform.OS === 'ios' ? 6 : 0,
    textAlignVertical: 'center',
    alignSelf: 'center',
  },

  inputAction: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },

  sendButton: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
    borderWidth: 1,
    alignSelf: 'flex-end',
  },

  disclaimer: {
    fontFamily: 'Inter-Regular',
    fontSize: 7.5,
    textAlign: 'center',
    paddingHorizontal: 20,
    paddingBottom: 7,
  },

  /* DRAFT MEDIA ATTACHMENT */
  draftImageBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderTopWidth: 1,
    gap: 12,
  },
  draftMediaCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginHorizontal: 14,
    marginBottom: 6,
    borderRadius: 16,
    borderWidth: 1,
    gap: 12,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  draftMediaContainer: {
    position: 'relative',
  },
  draftMediaThumbnail: {
    width: 50,
    height: 50,
    borderRadius: 12,
  },
  draftMediaOverlayBadge: {
    position: 'absolute',
    bottom: 3,
    right: 3,
    backgroundColor: 'rgba(0,0,0,0.6)',
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  videoPlayCircle: {
    position: 'absolute',
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(0,0,0,0.65)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  draftMediaTextInfo: {
    flex: 1,
  },
  draftMediaTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 3,
  },
  draftMediaTag: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
    gap: 4,
  },
  draftMediaTagText: {
    fontFamily: 'Inter-Bold',
    fontSize: 9,
    letterSpacing: 0.6,
  },
  draftMediaTitle: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 13,
    lineHeight: 17,
  },
  draftMediaSubtitle: {
    fontFamily: 'Inter-Regular',
    fontSize: 10.5,
    marginTop: 1.5,
  },
  removeDraftMediaBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  draftImageContainer: {
    position: 'relative',
  },
  draftImageThumbnail: {
    width: 52,
    height: 52,
    borderRadius: 12,
  },
  removeDraftImageBtn: {
    position: 'absolute',
    top: -6,
    right: -6,
    backgroundColor: '#EF4444',
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  draftImageTextInfo: {
    flex: 1,
  },
  draftImageTitle: {
    fontFamily: 'Inter-Bold',
    fontSize: 12,
  },
  draftImageSubtitle: {
    fontFamily: 'Inter-Regular',
    fontSize: 10,
    marginTop: 2,
  },
  recordingDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },

  /* CHAT BUBBLE IMAGE */
  chatImageBubble: {
    width: 230,
    height: 160,
    borderRadius: 14,
  },

  /* FULL SCREEN IMAGE MODAL */
  fullScreenImageModal: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.92)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeFullScreenBtn: {
    position: 'absolute',
    top: 50,
    right: 20,
    zIndex: 10,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullScreenImage: {
    width: '94%',
    height: '80%',
  },

  /* MEDIA PICKER MODAL */
  mediaModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  mediaModalCard: {
    width: '100%',
    maxWidth: 390,
    borderRadius: 22,
    borderWidth: 1,
    padding: 20,
    shadowColor: '#000',
    shadowOpacity: 0.16,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
    elevation: 12,
  },
  mediaModalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  mediaModalBadgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4.5,
    borderRadius: 999,
    gap: 6,
  },
  mediaModalBadgeText: {
    fontFamily: 'Inter-Bold',
    fontSize: 10,
    letterSpacing: 0.8,
  },
  mediaModalTitle: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 18,
    lineHeight: 23,
    marginBottom: 3,
  },
  mediaModalSubtitle: {
    fontFamily: 'Inter-Regular',
    fontSize: 11.5,
    lineHeight: 16,
    marginBottom: 12,
  },
  mediaModalDivider: {
    height: 1,
    marginBottom: 14,
  },
  mediaOptionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 12,
  },
  mediaGridCard: {
    flexBasis: '48%',
    flexGrow: 1,
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    alignItems: 'center',
    gap: 4,
  },
  mediaGridIconBox: {
    width: 42,
    height: 42,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  mediaGridTitle: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 13,
    textAlign: 'center',
  },
  mediaGridSubtitle: {
    fontFamily: 'Inter-Regular',
    fontSize: 10,
    textAlign: 'center',
  },
  mediaModalTipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 10,
    gap: 6,
    marginTop: 2,
  },
  mediaModalTipText: {
    fontFamily: 'Inter-Regular',
    fontSize: 10.5,
    flex: 1,
    lineHeight: 14,
  },

  /* QUICK REPLY PILLS ABOVE INPUT */
  quickReplyBar: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderTopWidth: 1,
  },
  quickReplyHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 8,
  },
  quickReplyTitle: {
    fontFamily: 'Inter-Bold',
    fontSize: 9.5,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  quickReplyScroll: {
    gap: 8,
    paddingRight: 16,
  },
  quickReplyPill: {
    borderWidth: 1,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  quickReplyPillText: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 12,
  },

  /* QUESTION CHIPS IN CHAT BUBBLE */
  questionChip: {
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  questionChipHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  questionChipText: {
    fontSize: 12.5,
    lineHeight: 18,
    flex: 1,
  },
  lockedBadge: {
    backgroundColor: 'rgba(16, 185, 129, 0.2)',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginLeft: 8,
  },
  lockedBadgeText: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 8,
    color: '#10B981',
    letterSpacing: 0.5,
  },

  /* STUDIO COMPOSER, DRAFTS & BOTTOM SHEETS */
  studioComposerWrap: {
    paddingHorizontal: 14,
    paddingTop: 8,
    paddingBottom: 6,
  },
  studioComposerPill: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    borderRadius: 28,
    paddingHorizontal: 8,
    paddingVertical: 6,
    gap: 6,
  },
  studioComposerIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  studioComposerInput: {
    flex: 1,
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 14.5,
    lineHeight: 20,
    maxHeight: 110,
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  studioSendBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  studioDraftStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 14,
    marginBottom: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 18,
    gap: 12,
  },
  studioDraftThumbWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    overflow: 'hidden',
  },
  studioDraftThumb: {
    width: '100%',
    height: '100%',
  },
  studioDraftVideoThumb: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  studioDraftInfo: {
    flex: 1,
    minWidth: 0,
  },
  studioDraftTitle: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 13.5,
  },
  studioDraftSub: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12,
    marginTop: 2,
  },
  studioDraftRemoveBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  studioSheetOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'flex-end',
  },
  studioSheet: {
    width: '100%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 30,
  },
  studioDragHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 16,
  },
  studioSheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  studioSheetEyebrow: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 10,
    letterSpacing: 1.1,
    marginBottom: 2,
  },
  studioSheetTitle: {
    fontFamily: 'Inter_24pt-Bold',
    fontSize: 21,
    letterSpacing: -0.4,
  },
  studioSheetCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  studioSheetList: {
    maxHeight: 280,
    marginBottom: 16,
  },
  studioVehicleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 13,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  studioVehicleIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  studioVehicleName: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 14.5,
  },
  studioVehicleSub: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12,
    marginTop: 2,
  },
  studioActiveDotWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  studioActiveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  studioActiveText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 12,
  },
  studioSheetPrimaryBtn: {
    height: 50,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 6,
  },
  studioSheetPrimaryText: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 14.5,
  },
  studioMediaGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 14,
  },
  studioMediaTile: {
    width: '48.2%',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 16,
    gap: 4,
  },
  studioMediaIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  studioMediaTileTitle: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 14.5,
    letterSpacing: -0.2,
  },
  studioMediaTileSub: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12,
  },
  studioSoundRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 14,
    paddingBottom: 4,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  studioSoundLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  studioSoundTitle: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 14,
  },
  studioSoundSub: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12,
    marginTop: 1,
  },
});
