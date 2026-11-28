import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';

import vehicleApi from '../api/vehicleApi';
import RevMascot from '../components/RevMascot';
import SkeletonLoader, { useScreenSkeleton } from '../components/SkeletonLoader';
import SplitScreenHeader from '../components/SplitScreenHeader';
import { useAIUsage } from '../context/AIUsageContext';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useVehicle } from '../context/VehicleContext';
import useMaintenanceRecommendations from '../hooks/useMaintenanceRecommendations';
import { incrementGuestDiagnosisCount } from '../services/storageService';
import {
  BRAND,
  STUDIO_INK_DARK,
  STUDIO_LIME,
  STUDIO_PAPER,
} from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import {
  ensureRecommendationGuide,
  resolveVehicleTypeString,
} from '../utils/maintenanceUtils';
import { getDisplayValue, getVehicleDisplayName } from '../utils/vehicleDisplay';

const useSafeAuth = () => {
  try {
    return useAuth() || { isAuthenticated: false };
  } catch {
    return { isAuthenticated: false };
  }
};

const useSafeLanguage = () => {
  try {
    return useLanguage() || { language: 'en' };
  } catch {
    return { language: 'en' };
  }
};

const useSafeAIUsage = () => {
  try {
    return useAIUsage() || {};
  } catch {
    return {};
  }
};

const MaintenanceGuideScreen = ({ route, navigation }) => {
  const { theme } = useTheme();
  const isDark = theme?.name === 'dark';
  const { item } = route.params || {};

  const { isAuthenticated } = useSafeAuth();
  const { language } = useSafeLanguage();
  const { activeVehicle, pendingVehicle } = useVehicle();
  const vehicleProfile = activeVehicle || pendingVehicle;
  const { markAsDone, isRecommendationCompleted } =
    useMaintenanceRecommendations();
  const {
    usage,
    recordConsultationOptimistic,
    refreshUsage,
    setQuotaExhausted,
  } = useSafeAIUsage();

  const scrollViewRef = useRef(null);

  const guide = useMemo(
    () => ensureRecommendationGuide(item, vehicleProfile),
    [item, vehicleProfile],
  );

  const steps = guide?.steps || [];
  const totalSteps = steps.length;

  const alreadyCompleted = useMemo(
    () =>
      Boolean(
        item &&
          typeof isRecommendationCompleted === 'function' &&
          isRecommendationCompleted(item),
      ),
    [item, isRecommendationCompleted],
  );

  const [currentStep, setCurrentStep] = useState(0);
  const [completedSteps, setCompletedSteps] = useState(() =>
    alreadyCompleted ? steps.map((_, idx) => idx + 1) : [],
  );
  const [outcomeStatus, setOutcomeStatus] = useState(() =>
    alreadyCompleted ? 'success' : null,
  );
  const [isDoneSaved, setIsDoneSaved] = useState(alreadyCompleted);
  const [isSubmittingDone, setIsSubmittingDone] = useState(false);
  const [showFinalVerification, setShowFinalVerification] =
    useState(alreadyCompleted);

  useEffect(() => {
    if (alreadyCompleted) {
      setIsDoneSaved(true);
      setCompletedSteps(steps.map((_, idx) => idx + 1));
      setOutcomeStatus((prev) => prev || 'success');
      setShowFinalVerification(true);
    }
  }, [alreadyCompleted, steps]);

  const [showPrereqs, setShowPrereqs] = useState(false);
  const [isClarificationOpen, setIsClarificationOpen] = useState(false);
  const [clarificationHistory, setClarificationHistory] = useState({});
  const [activeInputText, setActiveInputText] = useState('');
  const [isAskingAI, setIsAskingAI] = useState(false);
  const [aiError, setAiError] = useState(null);

  const activeStepData = steps[currentStep] || steps[0] || {};
  const isFirstStep = currentStep === 0;
  const isLastStep = currentStep === Math.max(0, totalSteps - 1);
  const isCurrentStepChecked = completedSteps.includes(currentStep + 1);
  const progressPercent =
    totalSteps > 0
      ? Math.round(
          (Math.min(
            totalSteps,
            Math.max(
              completedSteps.length,
              isDoneSaved
                ? totalSteps
                : currentStep + (isCurrentStepChecked ? 1 : 0),
            ),
          ) /
            totalSteps) *
            100,
        )
      : 100;

  const currentStepClarification = clarificationHistory[currentStep] || null;

  const completionCheck = useMemo(
    () =>
      guide?.completionCheck || {
        title: 'Final verification',
        instructions:
          'Perform a final visual and functional check to confirm all components are secure and operating normally.',
      },
    [guide],
  );

  const toggleStepComplete = (stepNum) => {
    setCompletedSteps((prev) =>
      prev.includes(stepNum)
        ? prev.filter((s) => s !== stepNum)
        : [...prev, stepNum],
    );
  };

  const scrollToVerificationSection = () => {
    setTimeout(() => {
      scrollViewRef.current?.scrollToEnd?.({ animated: true });
    }, 120);
  };

  const handleFinalVerificationPress = () => {
    const finalStepNumber = currentStep + 1;
    setCompletedSteps((prev) =>
      prev.includes(finalStepNumber) ? prev : [...prev, finalStepNumber],
    );
    setShowFinalVerification(true);
    scrollToVerificationSection();
  };

  const handleMarkAsDone = async () => {
    if (!item || isSubmittingDone) return;
    setIsSubmittingDone(true);
    try {
      const ok = await markAsDone(item);
      if (ok !== false) {
        setIsDoneSaved(true);
        setCompletedSteps(steps.map((_, idx) => idx + 1));
        setShowFinalVerification(true);
        setOutcomeStatus((prev) => prev || 'success');
      }
    } catch (err) {
      console.warn('Failed to mark guide item as done:', err);
    } finally {
      setIsSubmittingDone(false);
    }
  };

  const handleOutcomeSelect = async (status) => {
    setOutcomeStatus(status);
    if (status === 'success') {
      await handleMarkAsDone();
    }
  };

  const isStepFocusedQuery = (rawText) => {
    const cleaned = String(rawText || '').trim();
    if (!cleaned || cleaned.length < 3) return false;

    if (
      /^(?:(?:he)+h?|(?:ha)+h?|h+e+h+e+|h+a+h+a+|l+o+l+|l+m+a+o+|rofl|hi+|hello+|hey+|yo+|sup|ok+|okay|k+|yes|no|yep|nope|yeah|nah|hmm+|uh+|um+|test|testing|nice|cool|wow|thanks|thank\s*you|ty|salamat|oo|opo|hindi|sige|tama|ge|asdf+|qwerty+|[\W_]+)$/i.test(
        cleaned,
      )
    ) {
      return false;
    }

    const words = cleaned
      .toLowerCase()
      .replace(/[^a-z0-9\s]/gi, ' ')
      .split(/\s+/)
      .filter(Boolean);

    if (words.length === 0) return false;

    const fillerPattern =
      /^(?:(?:he)+h?|(?:ha)+h?|lol|lmao|hi|hello|hey|ok|okay|hmm|uh|um|yah|yeah|test)$/i;
    if (words.every((w) => fillerPattern.test(w))) {
      return false;
    }

    const stepKeywords = new Set([
      'where', 'how', 'what', 'why', 'when', 'which', 'who', 'can', 'should', 'do', 'does', 'is', 'are',
      'mean', 'means', 'meaning', 'explain', 'clarify', 'help', 'understand', 'unsure', 'confused',
      'locate', 'location', 'find', 'look', 'spot', 'position', 'side',
      'tool', 'tools', 'wrench', 'socket', 'screwdriver', 'pliers', 'gauge', 'rag', 'gloves', 'jack',
      'check', 'verify', 'confirm', 'inspect', 'test', 'measure', 'level', 'mark', 'tight', 'tighten', 'loosen', 'loose',
      'safe', 'safety', 'danger', 'warning', 'caution', 'avoid', 'mistake', 'risk', 'hot', 'cool',
      'diy', 'myself', 'mechanic', 'shop', 'professional', 'hard', 'difficult', 'easy',
      'step', 'steps', 'first', 'next', 'previous', 'before', 'after', 'skip', 'part', 'component',
      'bolt', 'nut', 'screw', 'clip', 'fastener', 'cap', 'cover', 'plug', 'drain', 'fill', 'filter',
      'oil', 'fluid', 'coolant', 'water', 'brake', 'pad', 'rotor', 'caliper', 'tire', 'wheel', 'psi', 'pressure', 'tread',
      'battery', 'terminal', 'cable', 'fuse', 'relay', 'wire', 'sensor', 'belt', 'chain', 'sprocket', 'tension', 'lube',
      'hose', 'clamp', 'leak', 'seep', 'crack', 'wear', 'worn', 'dirty', 'clean', 'replace', 'remove', 'install',
      'torque', 'spec', 'manual', 'engine', 'motor', 'ignition', 'start', 'idle', 'noise', 'sound',
      'paano', 'saan', 'ano', 'alin', 'bakit', 'kailangan', 'gamit', 'parte', 'higpit', 'luwag', 'linis', 'palit',
    ]);

    const stepContextWords = new Set(
      [
        activeStepData?.title,
        activeStepData?.instructions,
        activeStepData?.check,
        activeStepData?.warning,
        item?.title,
        ...(guide?.tools || []),
        ...steps.map((s) => `${s?.title || ''} ${s?.instructions || ''}`),
      ]
        .join(' ')
        .toLowerCase()
        .replace(/[^a-z0-9\s]/gi, ' ')
        .split(/\s+/)
        .filter((w) => w.length >= 3),
    );

    const hasRelevantWord = words.some(
      (w) => stepKeywords.has(w) || stepContextWords.has(w),
    );
    const hasQuestionMark = cleaned.includes('?');

    if (words.length === 1) {
      return hasRelevantWord;
    }

    return hasRelevantWord || (hasQuestionMark && words.length >= 2);
  };

  const handleAskClarification = async (customQuery) => {
    const query = (customQuery || activeInputText).trim();
    if (!query || isAskingAI) return;

    const vehicleDisplayName = getVehicleDisplayName(vehicleProfile, 'Vehicle');
    const vehicleType = resolveVehicleTypeString(vehicleProfile);
    const stepTitle = activeStepData.title || `Step ${currentStep + 1}`;
    const taskTitle = item?.title || 'Maintenance Task';

    if (!isStepFocusedQuery(query)) {
      setClarificationHistory((prev) => ({
        ...prev,
        [currentStep]: {
          question: query,
          answer: `This assistant only clarifies Step ${currentStep + 1} ("${stepTitle}") and the steps in this "${taskTitle}" guide. Ask Revy where a component is located, which tool to use, or how to verify this step.`,
          timestamp: new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          }),
        },
      }));
      setActiveInputText('');
      return;
    }

    if (usage?.exhausted) {
      setAiError('You have reached your Revy consultation limit for this period.');
      return;
    }

    setIsAskingAI(true);
    setAiError(null);

    try {
      const givenStepsText = steps
        .map(
          (st, idx) =>
            `Step ${idx + 1}: ${st.title || `Step ${idx + 1}`} — ${st.instructions || ''}`,
        )
        .join('\n');

      const promptText = `[STEP CLARIFICATION MODE — CONVERSATION ONLY]
Vehicle: ${vehicleDisplayName} (${vehicleType})
Maintenance Guide: "${taskTitle}"
Given Steps in this Guide:
${givenStepsText}

USER IS CURRENTLY ON STEP ${currentStep + 1} OF ${totalSteps}:
- Step Title: "${stepTitle}"
- Step Instructions: "${activeStepData.instructions || ''}"
- Verification Checkpoint: "${activeStepData.check || 'N/A'}"
- Caution / Warning: "${activeStepData.warning || 'None specified'}"

User's Question about Step ${currentStep + 1}: "${query}"

STRICT INSTRUCTIONS FOR RESPONSE:
1. Respond with type="conversation" and a direct, plain-text "response" (2 to 4 sentences maximum).
2. Base your clarification ONLY on Step ${currentStep + 1} ("${stepTitle}") and the given steps above.
3. DO NOT output the whole maintenance procedure or list all steps from start to finish. Only explain or clarify Step ${currentStep + 1} in response to the user's question.
4. If the question is unrelated to Step ${currentStep + 1} or the steps given above, politely state that you can only clarify the current step ("${stepTitle}") or the steps in this guide.`;

      let answerText = null;
      let aiConsultationSucceeded = false;

      const priorHistory = Object.entries(clarificationHistory || {}).flatMap(
        ([stepIdx, entry]) => {
          if (!entry?.question || !entry?.answer) return [];
          const userTurn = `[Step ${Number(stepIdx) + 1}] ${entry.question}`;
          return [
            { role: 'user', content: userTurn, sender: 'user', text: userTurn },
            {
              role: 'assistant',
              content: entry.answer,
              sender: 'ai',
              text: entry.answer,
            },
          ];
        },
      );

      const rawId = vehicleProfile?.id ?? vehicleProfile?.vehicle_id;
      const numericVehicleId =
        rawId !== null &&
        rawId !== undefined &&
        Number.isInteger(Number(rawId)) &&
        Number(rawId) > 0
          ? Number(rawId)
          : null;
      const safeBrand = getDisplayValue(
        vehicleProfile?.custom_brand ??
          vehicleProfile?.vehicle_brand ??
          vehicleProfile?.vehicleBrand ??
          vehicleProfile?.brand ??
          vehicleProfile?.make,
        '',
      );
      const safeModel = getDisplayValue(
        vehicleProfile?.custom_model ??
          vehicleProfile?.vehicle_model ??
          vehicleProfile?.vehicleModel ??
          vehicleProfile?.model,
        '',
      );
      const safeYear = getDisplayValue(
        vehicleProfile?.custom_year ??
          vehicleProfile?.vehicle_year ??
          vehicleProfile?.vehicleYear ??
          vehicleProfile?.year,
        '',
      );

      try {
        const payload = {
          ...(numericVehicleId ? { vehicle_id: numericVehicleId } : {}),
          vehicle_name: vehicleDisplayName,
          vehicle_type: vehicleType,
          ...(safeBrand ? { vehicle_brand: String(safeBrand) } : {}),
          ...(safeModel ? { vehicle_model: String(safeModel) } : {}),
          ...(safeYear ? { vehicle_year: String(safeYear) } : {}),
          symptoms: promptText,
          input_type: 'text',
          diagnostic_state: { assessments: [] },
          language: language || 'en',
          history: priorHistory,
        };

        const res = await vehicleApi.submitDiagnostic(payload);

        if (res) {
          aiConsultationSucceeded = true;
          if (typeof res === 'string') {
            answerText = res;
          } else if (res.response) {
            answerText = res.response;
          } else if (res.whats_happening || res.summary) {
            answerText = [res.whats_happening, res.summary]
              .filter(Boolean)
              .join(' ');
          } else if (res.message) {
            answerText = res.message;
          }

          if (
            answerText &&
            /(?:step\s*1\b[\s\S]*step\s*2\b[\s\S]*step\s*3\b|^\s*1\.\s+[\s\S]*^\s*2\.\s+[\s\S]*^\s*3\.\s+)/im.test(
              answerText,
            )
          ) {
            answerText = null;
          }
        }
      } catch (apiErr) {
        if (
          apiErr?.response?.status === 403 &&
          apiErr?.response?.data?.reason === 'ai_limit_reached'
        ) {
          if (typeof setQuotaExhausted === 'function') {
            setQuotaExhausted(apiErr.response.data);
          }
          setAiError(
            apiErr?.response?.data?.message ||
              'You have reached your Revy consultation limit for this period.',
          );
          return;
        }
        console.warn(
          'Live AI clarification API failed or offline:',
          apiErr?.message,
        );
      }

      if (aiConsultationSucceeded) {
        if (!isAuthenticated) {
          await incrementGuestDiagnosisCount().catch(() => {});
        }
        if (typeof recordConsultationOptimistic === 'function') {
          recordConsultationOptimistic();
        }
        if (typeof refreshUsage === 'function') {
          refreshUsage().catch(() => {});
        }
      }

      if (!answerText) {
        const lowerQuery = query.toLowerCase();
        if (
          lowerQuery.includes('locate') ||
          lowerQuery.includes('where') ||
          lowerQuery.includes('location') ||
          lowerQuery.includes('saan')
        ) {
          answerText = `For Step ${currentStep + 1} (${stepTitle}): ${activeStepData.instructions || stepTitle} Look around the ${taskTitle.toLowerCase()} area on your ${vehicleDisplayName} while parked on level ground with the engine off and cool.${activeStepData.check ? ` Verify by checking: ${activeStepData.check}` : ''}`;
        } else if (
          lowerQuery.includes('tool') ||
          lowerQuery.includes('need') ||
          lowerQuery.includes('wrench') ||
          lowerQuery.includes('socket') ||
          lowerQuery.includes('gamit')
        ) {
          const toolsList =
            guide?.tools?.join(', ') || 'basic hand tools and protective gloves';
          answerText = `For Step ${currentStep + 1} (${stepTitle}), use: ${toolsList}. Follow the instruction carefully and keep a light handy for visibility.`;
        } else if (
          lowerQuery.includes('verify') ||
          lowerQuery.includes('check') ||
          lowerQuery.includes('right') ||
          lowerQuery.includes('correct') ||
          lowerQuery.includes('confirm')
        ) {
          answerText = `To verify Step ${currentStep + 1} (${stepTitle}): ${activeStepData.check || `Confirm that "${activeStepData.instructions || stepTitle}" is completed securely with no loose fittings or abnormal play.`}`;
        } else if (
          lowerQuery.includes('mistake') ||
          lowerQuery.includes('avoid') ||
          lowerQuery.includes('warning') ||
          lowerQuery.includes('danger') ||
          lowerQuery.includes('safe')
        ) {
          answerText = `Caution for Step ${currentStep + 1} (${stepTitle}): ${activeStepData.warning || 'Do not force components or overtighten fasteners. Ensure the vehicle is off and stable.'}`;
        } else {
          answerText = `In Step ${currentStep + 1} (${stepTitle}): ${activeStepData.instructions || stepTitle}${activeStepData.check ? ` Verify: ${activeStepData.check}` : ''}${activeStepData.warning ? ` Note: ${activeStepData.warning}` : ''}`;
        }
      }

      const cleanedAnswer = answerText
        .replace(/###?\s*/g, '')
        .replace(/\*\*/g, '')
        .trim();

      setClarificationHistory((prev) => ({
        ...prev,
        [currentStep]: {
          question: query,
          answer: cleanedAnswer,
          timestamp: new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          }),
        },
      }));
      setActiveInputText('');
    } catch (err) {
      console.warn('Failed to retrieve clarification:', err);
      setAiError('Could not retrieve clarification. Please try again.');
    } finally {
      setIsAskingAI(false);
    }
  };

  const handleClearClarification = () => {
    setClarificationHistory((prev) => {
      const next = { ...prev };
      delete next[currentStep];
      return next;
    });
    setAiError(null);
  };

  const diagData = useMemo(() => {
    const rec = item?.diagnosticRecord || item?.raw || item || {};
    const problem =
      item?.relatedProblem ||
      rec.problem ||
      rec.title ||
      (item?.source === 'diagnostic' ? item?.title : null);
    const severity = rec.severity || item?.severity || item?.priority || null;
    const summary =
      rec.summary ||
      rec.explanation ||
      rec.description ||
      item?.why_it_matters ||
      item?.description ||
      null;
    const causes =
      Array.isArray(rec.possible_causes) && rec.possible_causes.length > 0
        ? rec.possible_causes
        : Array.isArray(rec.causes)
        ? rec.causes
        : [];
    const symptoms =
      Array.isArray(rec.symptoms) && rec.symptoms.length > 0
        ? rec.symptoms
        : typeof rec.symptoms === 'string' && rec.symptoms
        ? [rec.symptoms]
        : [];

    const hasData = Boolean(
      item?.source === 'diagnostic' ||
        item?.relatedProblem ||
        causes.length > 0 ||
        symptoms.length > 0,
    );
    return { hasData, problem, severity, summary, causes, symptoms };
  }, [item]);

  if (!item) {
    return (
      <SafeAreaView
        style={[styles.container, { backgroundColor: theme.background }]}
        edges={['top']}
      >
        <View style={{ paddingHorizontal: 20 }}>
          <SplitScreenHeader
            onBack={() => navigation.goBack()}
            topLabel="Inspection"
            bottomLabel="guide"
          />
        </View>
        <View style={styles.emptyGuideState}>
          <RevMascot pose="wrench" size={64} animated={false} />
          <Text style={[styles.emptyGuideText, { color: theme.text }]}>
            No maintenance task selected.
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  const hasTools = Array.isArray(guide.tools) && guide.tools.length > 0;
  const hasSafety =
    Array.isArray(guide.safetyNotes) && guide.safetyNotes.length > 0;
  const showSkeleton = useScreenSkeleton(false, 'MaintenanceGuide');

  if (showSkeleton) {
    return (
      <SafeAreaView
        style={[styles.container, { backgroundColor: theme.background }]}
        edges={['top']}
      >
        <SkeletonLoader variant="maintenanceGuide" />
      </SafeAreaView>
    );
  }

  const limeColor = isDark ? STUDIO_LIME : '#16A34A';
  const paperBg = isDark ? STUDIO_PAPER : '#101014';
  const paperInk = isDark ? STUDIO_INK_DARK : '#FFFFFF';

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: theme.background }]}
      edges={['top']}
    >
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={theme.background}
      />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          ref={scrollViewRef}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <SplitScreenHeader
            onBack={() => navigation.goBack()}
            topLabel={getVehicleDisplayName(vehicleProfile, 'Step guide')}
            bottomLabel={item.title}
            compact
          />

          {/* Quiet metadata strip (Difficulty · Time · Source) */}
          <Text style={[styles.metaLine, { color: theme.muted }]}>
            {[
              guide.difficulty || 'Easy',
              guide.estimatedTime || '10-15 min',
              item.source === 'diagnostic' ? 'Revy Diagnostic' : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </Text>

          {guide.whyItMatters ? (
            <Text style={[styles.whyText, { color: theme.textSecondary }]}>
              {guide.whyItMatters}
            </Text>
          ) : null}

          {/* Collapsible Prerequisites Hairline Row */}
          {(hasTools || hasSafety) && (
            <View
              style={[
                styles.prereqWrap,
                {
                  borderTopColor: theme.border,
                  borderBottomColor: theme.border,
                },
              ]}
            >
              <TouchableOpacity
                style={styles.prereqHeader}
                activeOpacity={0.76}
                onPress={() => setShowPrereqs((prev) => !prev)}
              >
                <Text style={[styles.prereqTitle, { color: theme.text }]}>
                  {[
                    hasTools ? `${guide.tools.length} tools` : null,
                    hasSafety ? `${guide.safetyNotes.length} safety notes` : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
                <Icon
                  name={showPrereqs ? 'expand-less' : 'expand-more'}
                  size={20}
                  color={theme.textSecondary}
                />
              </TouchableOpacity>

              {showPrereqs && (
                <View style={styles.prereqBody}>
                  {hasTools && (
                    <View style={{ marginBottom: hasSafety ? 12 : 0 }}>
                      <Text style={[styles.subEyebrow, { color: theme.muted }]}>
                        TOOLS NEEDED
                      </Text>
                      <Text style={[styles.prereqListText, { color: theme.text }]}>
                        {guide.tools.join(' · ')}
                      </Text>
                    </View>
                  )}
                  {hasSafety && (
                    <View>
                      <Text style={[styles.subEyebrow, { color: '#EF4444' }]}>
                        SAFETY NOTES
                      </Text>
                      {guide.safetyNotes.map((note, idx) => (
                        <Text
                          key={idx}
                          style={[
                            styles.prereqBullet,
                            { color: theme.textSecondary },
                          ]}
                        >
                          • {note}
                        </Text>
                      ))}
                    </View>
                  )}
                </View>
              )}
            </View>
          )}

          {/* Progress Bar */}
          {totalSteps > 0 && (
            <View style={styles.progressWrap}>
              <View style={styles.progressRow}>
                <Text style={[styles.stepCounter, { color: theme.text }]}>
                  Step {currentStep + 1} of {totalSteps}
                </Text>
                <Text style={[styles.progressPct, { color: theme.muted }]}>
                  {progressPercent}%
                </Text>
              </View>
              <View
                style={[styles.progressTrack, { backgroundColor: theme.subtleFill }]}
              >
                <View
                  style={[
                    styles.progressFill,
                    {
                      width: `${progressPercent}%`,
                      backgroundColor: BRAND,
                    },
                  ]}
                />
              </View>
            </View>
          )}

          {/* Active Step Surface (Borderless Flat #16161B) */}
          {totalSteps > 0 ? (
            <View
              style={[styles.stepSurface, { backgroundColor: theme.surface }]}
            >
              <View style={styles.stepTopMeta}>
                <Text style={[styles.stepEyebrow, { color: BRAND }]}>
                  {`STEP ${currentStep + 1} OF ${totalSteps}`}
                </Text>
                {isCurrentStepChecked && (
                  <Text style={[styles.stepDoneTag, { color: limeColor }]}>
                    Done
                  </Text>
                )}
              </View>

              <Text style={[styles.stepTitle, { color: theme.text }]}>
                {activeStepData.title || `Step ${currentStep + 1}`}
              </Text>

              <Text
                style={[styles.stepInstructions, { color: theme.textSecondary }]}
              >
                {activeStepData.instructions}
              </Text>

              {activeStepData.check ? (
                <View
                  style={[
                    styles.calloutStrip,
                    {
                      backgroundColor: isDark
                        ? 'rgba(200, 245, 80, 0.08)'
                        : 'rgba(22, 163, 74, 0.08)',
                      borderLeftColor: limeColor,
                    },
                  ]}
                >
                  <Text style={[styles.calloutLabel, { color: limeColor }]}>
                    HOW TO VERIFY
                  </Text>
                  <Text style={[styles.calloutBody, { color: theme.text }]}>
                    {activeStepData.check}
                  </Text>
                </View>
              ) : null}

              {activeStepData.warning ? (
                <View
                  style={[
                    styles.calloutStrip,
                    {
                      backgroundColor: 'rgba(239, 68, 68, 0.09)',
                      borderLeftColor: '#EF4444',
                    },
                  ]}
                >
                  <Text style={[styles.calloutLabel, { color: '#EF4444' }]}>
                    CAUTION
                  </Text>
                  <Text style={[styles.calloutBody, { color: theme.text }]}>
                    {activeStepData.warning}
                  </Text>
                </View>
              ) : null}

              {/* On-Screen Revy Step Clarification */}
              <View
                style={[
                  styles.clarifyWrap,
                  {
                    borderTopColor: theme.border,
                    borderBottomColor: theme.border,
                  },
                ]}
              >
                <TouchableOpacity
                  testID="step-clarification-toggle"
                  style={styles.clarifyToggle}
                  activeOpacity={0.78}
                  onPress={() => setIsClarificationOpen((prev) => !prev)}
                >
                  <RevMascot pose="scan" size={28} animated={false} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.clarifyTitle, { color: theme.text }]}>
                      Ask Revy about Step {currentStep + 1}
                    </Text>
                    <Text
                      style={[styles.clarifySub, { color: theme.textSecondary }]}
                    >
                      {isClarificationOpen
                        ? 'Ask where a part is, what tool to use, or how to check'
                        : 'Need help with this step?'}
                    </Text>
                  </View>
                  <Icon
                    name={isClarificationOpen ? 'expand-less' : 'expand-more'}
                    size={20}
                    color={theme.textSecondary}
                  />
                </TouchableOpacity>

                {isClarificationOpen && (
                  <View style={styles.clarifyBody}>
                    {currentStepClarification ? (
                      <View
                        style={[
                          styles.clarifyAnswer,
                          { backgroundColor: theme.background },
                        ]}
                      >
                        <Text
                          style={[
                            styles.clarifyQuestion,
                            { color: theme.muted },
                          ]}
                          numberOfLines={2}
                        >
                          "{currentStepClarification.question}"
                        </Text>
                        <Text
                          style={[
                            styles.clarifyAnswerText,
                            { color: theme.text },
                          ]}
                        >
                          {currentStepClarification.answer}
                        </Text>
                        <TouchableOpacity
                          onPress={handleClearClarification}
                          style={styles.clarifyAgainBtn}
                        >
                          <Text
                            style={[styles.clarifyAgainText, { color: BRAND }]}
                          >
                            Ask another question
                          </Text>
                        </TouchableOpacity>
                      </View>
                    ) : (
                      <View
                        style={[
                          styles.clarifyInputRow,
                          { backgroundColor: theme.background },
                        ]}
                      >
                        <TextInput
                          style={[styles.clarifyInput, { color: theme.text }]}
                          placeholder={`Question about Step ${currentStep + 1}...`}
                          placeholderTextColor={theme.placeholder}
                          value={activeInputText}
                          onChangeText={setActiveInputText}
                          editable={!isAskingAI}
                          returnKeyType="send"
                          onSubmitEditing={() => handleAskClarification()}
                        />
                        <TouchableOpacity
                          testID="send-step-clarification-btn"
                          style={[
                            styles.clarifySendBtn,
                            {
                              backgroundColor: activeInputText.trim()
                                ? BRAND
                                : theme.subtleFill,
                            },
                          ]}
                          disabled={!activeInputText.trim() || isAskingAI}
                          onPress={() => handleAskClarification()}
                        >
                          <Icon
                            name="arrow-upward"
                            size={17}
                            color={
                              activeInputText.trim()
                                ? STUDIO_INK_DARK
                                : theme.muted
                            }
                          />
                        </TouchableOpacity>
                      </View>
                    )}

                    {isAskingAI && (
                      <View style={styles.aiLoadingRow}>
                        <ActivityIndicator size="small" color={BRAND} />
                        <Text
                          style={[
                            styles.aiLoadingText,
                            { color: theme.textSecondary },
                          ]}
                        >
                          Revy is checking Step {currentStep + 1}...
                        </Text>
                      </View>
                    )}

                    {aiError && (
                      <Text style={styles.aiErrorText}>{aiError}</Text>
                    )}
                  </View>
                )}
              </View>

              {/* Step Check Toggle */}
              <TouchableOpacity
                style={[
                  styles.checkRow,
                  {
                    backgroundColor: isCurrentStepChecked
                      ? isDark
                        ? 'rgba(200, 245, 80, 0.12)'
                        : 'rgba(22, 163, 74, 0.10)'
                      : theme.background,
                  },
                ]}
                activeOpacity={0.8}
                accessibilityRole="checkbox"
                accessibilityLabel="Toggle step completion"
                accessibilityState={{ checked: isCurrentStepChecked }}
                onPress={() => toggleStepComplete(currentStep + 1)}
              >
                <Icon
                  name={
                    isCurrentStepChecked
                      ? 'check-circle'
                      : 'radio-button-unchecked'
                  }
                  size={21}
                  color={isCurrentStepChecked ? limeColor : theme.muted}
                />
                <Text
                  style={[
                    styles.checkLabel,
                    { color: isCurrentStepChecked ? limeColor : theme.text },
                  ]}
                >
                  {isCurrentStepChecked
                    ? `Step ${currentStep + 1} completed`
                    : `Mark Step ${currentStep + 1} complete`}
                </Text>
              </TouchableOpacity>

              {!isCurrentStepChecked && (
                <Text
                  style={[
                    styles.aiLoadingText,
                    { color: theme.textSecondary, marginBottom: 12, marginTop: -4 },
                  ]}
                >
                  Please check the box above to confirm this step before proceeding.
                </Text>
              )}

              {/* Step Navigation */}
              <View style={styles.controlsRow}>
                <TouchableOpacity
                  style={[
                    styles.controlBtn,
                    {
                      backgroundColor: theme.background,
                      opacity: isFirstStep ? 0.35 : 1,
                    },
                  ]}
                  disabled={isFirstStep}
                  onPress={() =>
                    setCurrentStep((prev) => Math.max(0, prev - 1))
                  }
                >
                  <Icon name="arrow-back" size={17} color={theme.text} />
                  <Text style={[styles.controlText, { color: theme.text }]}>
                    Prev
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  testID={isLastStep ? 'final-verification-btn' : 'next-step-btn'}
                  style={[
                    styles.controlBtn,
                    styles.controlBtnPrimary,
                    {
                      backgroundColor:
                        isCurrentStepChecked || isLastStep
                          ? BRAND
                          : theme.subtleFill,
                      opacity: isCurrentStepChecked || isLastStep ? 1 : 0.45,
                    },
                  ]}
                  disabled={!isCurrentStepChecked && !isLastStep}
                  onPress={() => {
                    if (isLastStep) {
                      handleFinalVerificationPress();
                    } else if (isCurrentStepChecked) {
                      setCurrentStep((prev) =>
                        Math.min(totalSteps - 1, prev + 1),
                      );
                    }
                  }}
                >
                  <Text
                    style={[
                      styles.controlText,
                      {
                        color:
                          isCurrentStepChecked || isLastStep
                            ? STUDIO_INK_DARK
                            : theme.muted,
                      },
                    ]}
                  >
                    {isLastStep ? 'Finish check' : 'Next Step'}
                  </Text>
                  <Icon
                    name={isLastStep ? 'check' : 'arrow-forward'}
                    size={17}
                    color={
                      isCurrentStepChecked || isLastStep
                        ? STUDIO_INK_DARK
                        : theme.muted
                    }
                  />
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <View
              style={[styles.stepSurface, { backgroundColor: theme.surface }]}
            >
              <Text
                style={[styles.stepInstructions, { color: theme.textSecondary }]}
              >
                Step-by-step instructions are not available for this task. Ask Revy for guidance.
              </Text>
            </View>
          )}

          {/* Final Verification & Outcome */}
          {(isLastStep || showFinalVerification) && (
            <View
              style={[styles.verifyBlock, { backgroundColor: theme.surface }]}
            >
              <Text style={[styles.stepEyebrow, { color: BRAND }]}>
                FINAL CHECK
              </Text>
              <Text style={[styles.stepTitle, { color: theme.text }]}>
                {completionCheck.title || 'Final verification'}
              </Text>
              <Text
                style={[styles.stepInstructions, { color: theme.textSecondary }]}
              >
                {completionCheck.instructions}
              </Text>

              <Text style={[styles.outcomeQ, { color: theme.text }]}>
                Is the component operating normally now?
              </Text>

              <View style={styles.outcomeRow}>
                <TouchableOpacity
                  style={[
                    styles.outcomeBtn,
                    {
                      backgroundColor:
                        outcomeStatus === 'success'
                          ? limeColor
                          : theme.background,
                    },
                  ]}
                  onPress={() => handleOutcomeSelect('success')}
                >
                  <Text
                    style={[
                      styles.outcomeBtnText,
                      {
                        color:
                          outcomeStatus === 'success'
                            ? STUDIO_INK_DARK
                            : theme.text,
                      },
                    ]}
                  >
                    Yes, issue resolved
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.outcomeBtn,
                    {
                      backgroundColor:
                        outcomeStatus === 'failure'
                          ? '#EF4444'
                          : theme.background,
                    },
                  ]}
                  onPress={() => handleOutcomeSelect('failure')}
                >
                  <Text
                    style={[
                      styles.outcomeBtnText,
                      {
                        color:
                          outcomeStatus === 'failure' ? '#FFFFFF' : theme.text,
                      },
                    ]}
                  >
                    Still persists
                  </Text>
                </TouchableOpacity>
              </View>

              {outcomeStatus === 'success' && (
                <View style={styles.outcomeResult}>
                  <Text style={[styles.outcomeTitle, { color: limeColor }]}>
                    Maintenance Verified & Completed!
                  </Text>
                  <Text
                    style={[styles.outcomeSub, { color: theme.textSecondary }]}
                  >
                    {guide.outcomes?.success ||
                      'Great work — this inspection has been recorded for your vehicle.'}
                  </Text>
                  <TouchableOpacity
                    style={[styles.fullPillBtn, { backgroundColor: paperBg }]}
                    onPress={() => navigation.goBack()}
                  >
                    <Text style={[styles.fullPillText, { color: paperInk }]}>
                      Back to Maintenance
                    </Text>
                  </TouchableOpacity>
                </View>
              )}

              {outcomeStatus === 'failure' && (
                <View style={styles.outcomeResult}>
                  <Text style={[styles.outcomeTitle, { color: '#EF4444' }]}>
                    Shop inspection recommended
                  </Text>
                  <Text
                    style={[styles.outcomeSub, { color: theme.textSecondary }]}
                  >
                    {guide.outcomes?.failure ||
                      'Since the symptom persists, have a qualified mechanic inspect the component.'}
                  </Text>
                  <TouchableOpacity
                    style={[styles.fullPillBtn, { backgroundColor: BRAND }]}
                    onPress={() => navigation.navigate('RepairShops')}
                  >
                    <Text
                      style={[styles.fullPillText, { color: STUDIO_INK_DARK }]}
                    >
                      Find nearby repair shops
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.textBtn}
                    onPress={handleMarkAsDone}
                  >
                    <Text
                      style={[styles.textBtnLabel, { color: theme.textSecondary }]}
                    >
                      {isDoneSaved
                        ? 'Inspection logged'
                        : 'Log inspection & keep issue open'}
                    </Text>
                  </TouchableOpacity>
                </View>
              )}

              {!outcomeStatus && (
                <TouchableOpacity
                  style={[
                    styles.fullPillBtn,
                    {
                      backgroundColor: isDoneSaved ? limeColor : BRAND,
                      marginTop: 14,
                    },
                  ]}
                  activeOpacity={0.86}
                  onPress={handleMarkAsDone}
                >
                  <Text
                    style={[styles.fullPillText, { color: STUDIO_INK_DARK }]}
                  >
                    {isDoneSaved ? 'Maintenance logged' : 'Mark task as done'}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          {/* Linked Diagnostic Context */}
          {diagData.hasData && (
            <View
              style={[styles.diagFooter, { borderTopColor: theme.border }]}
            >
              <Text style={[styles.subEyebrow, { color: theme.muted }]}>
                DIAGNOSTIC FINDING & CAUSES
              </Text>
              {diagData.problem ? (
                <Text style={[styles.diagProblem, { color: theme.text }]}>
                  {diagData.problem}
                </Text>
              ) : null}
              {diagData.summary ? (
                <Text
                  style={[styles.diagSummary, { color: theme.textSecondary }]}
                >
                  {diagData.summary}
                </Text>
              ) : null}
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 60,
  },
  emptyGuideState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  emptyGuideText: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 15,
  },
  metaLine: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 12.5,
    marginBottom: 8,
  },
  whyText: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 13.5,
    lineHeight: 20,
    marginBottom: 16,
  },
  prereqWrap: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    marginBottom: 20,
  },
  prereqHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 13,
  },
  prereqTitle: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 14,
  },
  prereqBody: {
    paddingBottom: 14,
  },
  subEyebrow: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 10,
    letterSpacing: 1,
    marginBottom: 5,
  },
  prereqListText: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 13.5,
    lineHeight: 20,
  },
  prereqBullet: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 4,
  },
  progressWrap: {
    marginBottom: 18,
  },
  progressRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  stepCounter: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 13.5,
  },
  progressPct: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 12.5,
  },
  progressTrack: {
    height: 5,
    borderRadius: 999,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
  },
  stepSurface: {
    borderRadius: 22,
    padding: 18,
    marginBottom: 20,
  },
  stepTopMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  stepEyebrow: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 10.5,
    letterSpacing: 1.1,
  },
  stepDoneTag: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 12,
  },
  stepTitle: {
    fontFamily: 'Inter_24pt-Bold',
    fontSize: 19,
    letterSpacing: -0.4,
    marginBottom: 8,
  },
  stepInstructions: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 14,
    lineHeight: 21,
    marginBottom: 14,
  },
  calloutStrip: {
    borderLeftWidth: 3,
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 11,
    marginBottom: 12,
  },
  calloutLabel: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 10,
    letterSpacing: 1,
    marginBottom: 4,
  },
  calloutBody: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 13,
    lineHeight: 19,
  },
  clarifyWrap: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    marginVertical: 12,
  },
  clarifyToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
  },
  clarifyTitle: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 13.5,
  },
  clarifySub: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12,
    marginTop: 1,
  },
  clarifyBody: {
    paddingBottom: 14,
  },
  clarifyAnswer: {
    borderRadius: 14,
    padding: 13,
  },
  clarifyQuestion: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 12,
    marginBottom: 6,
  },
  clarifyAnswerText: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 13.5,
    lineHeight: 20,
  },
  clarifyAgainBtn: {
    marginTop: 10,
    alignSelf: 'flex-start',
  },
  clarifyAgainText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 12.5,
  },
  clarifyInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 999,
    paddingLeft: 14,
    paddingRight: 5,
    paddingVertical: 5,
    gap: 8,
  },
  clarifyInput: {
    flex: 1,
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 13.5,
    paddingVertical: 6,
  },
  clarifySendBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  aiLoadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
  },
  aiLoadingText: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12.5,
  },
  aiErrorText: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 12.5,
    color: '#EF4444',
    marginTop: 8,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderRadius: 14,
    marginBottom: 14,
  },
  checkLabel: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 14,
    flex: 1,
  },
  controlsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  controlBtn: {
    flex: 1,
    height: 46,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  controlBtnPrimary: {
    flex: 1.4,
  },
  controlText: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 13.5,
  },
  verifyBlock: {
    borderRadius: 22,
    padding: 18,
    marginBottom: 20,
  },
  outcomeQ: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 14,
    marginBottom: 12,
  },
  outcomeRow: {
    flexDirection: 'row',
    gap: 10,
  },
  outcomeBtn: {
    flex: 1,
    height: 44,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  outcomeBtnText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 13.5,
  },
  outcomeResult: {
    marginTop: 16,
  },
  outcomeTitle: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 15,
    marginBottom: 5,
  },
  outcomeSub: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 14,
  },
  fullPillBtn: {
    height: 48,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  fullPillText: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 14,
  },
  textBtn: {
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  textBtnLabel: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 13,
  },
  diagFooter: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 16,
    marginTop: 4,
  },
  diagProblem: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 14,
    marginBottom: 5,
  },
  diagSummary: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 13,
    lineHeight: 19,
  },
});

export default MaintenanceGuideScreen;
