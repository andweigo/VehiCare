import React from 'react';
import {
  Modal,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import {
  BRAND,
  STUDIO_CYAN,
  STUDIO_INK_DARK,
  STUDIO_LIME,
  STUDIO_PAPER,
} from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import ConfidenceCard from './ConfidenceCard';
import PossibleCauseCard from './PossibleCauseCard';
import RevMascot, { getSeverityMascotPose } from './RevMascot';

const parseStep = (step, idx) => {
  if (!step) return { num: idx + 1, title: '', desc: '', caution: null };

  if (typeof step === 'string') {
    const trimmed = step.trim();
    const colonIdx = trimmed.indexOf(':');
    if (colonIdx > 0 && colonIdx < 50) {
      const possibleTitle = trimmed
        .substring(0, colonIdx)
        .replace(/^Step\s*\d+\s*[-:]?\s*/i, '')
        .trim();
      const possibleDesc = trimmed.substring(colonIdx + 1).trim();
      if (possibleDesc) {
        return {
          num: idx + 1,
          title: possibleTitle || `Step ${idx + 1}`,
          desc: possibleDesc,
          caution: null,
        };
      }
    }
    return { num: idx + 1, title: '', desc: trimmed, caution: null };
  }

  if (typeof step === 'object') {
    const title = step.title || step.name || '';
    const desc =
      step.description ||
      step.desc ||
      step.instruction ||
      step.step ||
      step.text ||
      step.action ||
      '';
    const num = step.step_number || step.number || idx + 1;
    const caution = step.caution || step.warning || null;
    return { num, title, desc, caution };
  }

  return { num: idx + 1, title: '', desc: String(step), caution: null };
};

const DiagnosticResultModal = ({
  visible,
  onClose,
  diagnosis,
  vehicleName = 'Your Vehicle',
  onFindNearbyShops,
  onOwnShopSelected,
  onUpgrade,
}) => {
  const { theme } = useTheme();
  const isDark = theme?.name === 'dark';
  const navigation = useNavigation();

  if (!diagnosis) return null;

  const severity = String(diagnosis.severity || 'LOW').toUpperCase();
  const isHighOrCritical = severity === 'HIGH' || severity === 'CRITICAL';
  const showRepairShops =
    isHighOrCritical || diagnosis.professional_help?.recommended === true;

  const planTier = diagnosis.plan_tier || diagnosis.diagnosis?.plan_tier || 'free';
  const isPremiumReport =
    planTier === 'premium' ||
    Boolean(diagnosis.repair_guidance || diagnosis.cost_breakdown);
  const historyInsights =
    diagnosis.history_insights || diagnosis.diagnosis?.history_insights;
  const repairGuidance =
    diagnosis.repair_guidance || diagnosis.diagnosis?.repair_guidance;
  const costBreakdown =
    diagnosis.cost_breakdown || diagnosis.diagnosis?.cost_breakdown;

  const severityColor =
    severity === 'CRITICAL'
      ? '#EF4444'
      : severity === 'HIGH'
      ? BRAND
      : severity === 'MODERATE'
      ? '#F5B942'
      : isDark
      ? STUDIO_LIME
      : '#16A34A';

  const possibleCauses = Array.isArray(diagnosis.possible_causes)
    ? diagnosis.possible_causes
    : Array.isArray(diagnosis.possibleCauses)
    ? diagnosis.possibleCauses
    : [];

  const handleUpgrade = () => {
    onClose();
    if (typeof onUpgrade === 'function') {
      onUpgrade();
    } else if (navigation && typeof navigation.navigate === 'function') {
      navigation.navigate('ManagePlan');
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="overFullScreen"
      statusBarTranslucent
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <TouchableOpacity
          style={styles.backdrop}
          activeOpacity={1}
          onPress={onClose}
        />

        <SafeAreaView
          style={[
            styles.sheet,
            {
              backgroundColor: theme.background,
              borderTopColor: theme.border,
            },
          ]}
        >
          <View style={styles.dragHandleWrap}>
            <View
              style={[
                styles.dragHandle,
                {
                  backgroundColor: isDark
                    ? 'rgba(255,255,255,0.16)'
                    : 'rgba(16,16,20,0.14)',
                },
              ]}
            />
          </View>

          {/* Clean single-row header — no stacked badge clutter */}
          <View
            style={[styles.header, { borderBottomColor: theme.border }]}
          >
            <View style={styles.headerLeft}>
              <View style={styles.headerTextCol}>
                <Text style={[styles.eyebrow, { color: severityColor }]}>
                  {isPremiumReport
                    ? 'PREMIUM VEHICLE CARE ANALYSIS'
                    : 'ESSENTIAL VEHICLE CARE REPORT'}
                </Text>
                <Text
                  style={[styles.vehicleTitle, { color: theme.text }]}
                  numberOfLines={1}
                >
                  {vehicleName}
                </Text>
              </View>
            </View>

            <TouchableOpacity
              style={[styles.closeBtn, { backgroundColor: theme.subtleFill }]}
              onPress={onClose}
              activeOpacity={0.78}
            >
              <Icon name="close" size={18} color={theme.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
          >
            {/* Revy Severity Hero Card */}
            <View
              style={[
                styles.severityHeroCard,
                {
                  backgroundColor: isDark
                    ? 'rgba(255,255,255,0.04)'
                    : '#F7F7FA',
                  borderColor: isDark
                    ? 'rgba(255,255,255,0.08)'
                    : 'rgba(16,16,20,0.08)',
                },
              ]}
            >
              <RevMascot
                pose={getSeverityMascotPose(severity)}
                size={84}
                animated={true}
              />
              <View style={styles.severityHeroTextCol}>
                <View
                  style={[
                    styles.severityPill,
                    { backgroundColor: `${severityColor}22` },
                  ]}
                >
                  <View
                    style={[
                      styles.severityDot,
                      { backgroundColor: severityColor },
                    ]}
                  />
                  <Text
                    style={[styles.severityPillText, { color: severityColor }]}
                  >
                    {severity === 'CRITICAL'
                      ? 'CRITICAL / EXTREME'
                      : severity === 'HIGH'
                      ? 'HIGH / URGENT'
                      : severity === 'MODERATE'
                      ? 'MODERATE / ATTENTION'
                      : 'LOW / ROUTINE'}
                  </Text>
                </View>
                <Text style={[styles.severityHeadline, { color: theme.text }]}>
                  {severity === 'CRITICAL'
                    ? 'Stop safely — urgent safety risk'
                    : severity === 'HIGH'
                    ? 'High-priority inspection advised'
                    : severity === 'MODERATE'
                    ? 'Needs attention soon'
                    : 'Routine check — looking manageable'}
                </Text>
                <Text
                  style={[styles.severitySubcopy, { color: theme.textSecondary }]}
                >
                  {severity === 'CRITICAL'
                    ? 'Continued driving may be unsafe. Pull over safely and arrange a qualified mechanic.'
                    : severity === 'HIGH'
                    ? 'Symptoms point to significant wear or safety risk. Have a mechanic verify promptly.'
                    : severity === 'MODERATE'
                    ? 'Schedule a checkup soon before this turns into a larger repair.'
                    : 'No immediate hazard detected. Monitor and follow Revy’s routine checks below.'}
                </Text>
              </View>
            </View>

            {/* Open Summary */}
            <View style={styles.summaryBlock}>
              <Text style={[styles.summaryText, { color: theme.text }]}>
                {diagnosis.summary}
              </Text>
              {diagnosis.urgency ? (
                <View style={styles.urgencyRow}>
                  <Icon name="schedule" size={14} color={BRAND} />
                  <Text style={[styles.urgencyText, { color: theme.textSecondary }]}>
                    {diagnosis.urgency}
                  </Text>
                </View>
              ) : null}
            </View>

            {/* Longitudinal History Insights */}
            {historyInsights ? (
              <View
                style={[
                  styles.tonalBlock,
                  { backgroundColor: theme.surface },
                ]}
              >
                <Text
                  style={[
                    styles.blockEyebrow,
                    { color: isDark ? STUDIO_CYAN : '#0284C7' },
                  ]}
                >
                  VEHICLE HISTORY INSIGHTS
                </Text>
                <Text style={[styles.bodyText, { color: theme.text }]}>
                  {historyInsights}
                </Text>
              </View>
            ) : null}

            {/* Revy Confidence */}
            <ConfidenceCard confidence={diagnosis.confidence} />

            {/* Reported & Observed Evidence */}
            {((diagnosis.reported && diagnosis.reported.length > 0) ||
              (diagnosis.observed && diagnosis.observed.length > 0)) && (
              <View style={styles.section}>
                {diagnosis.reported && diagnosis.reported.length > 0 && (
                  <View style={styles.evidenceGroup}>
                    <Text style={[styles.sectionEyebrow, { color: theme.muted }]}>
                      REPORTED SYMPTOMS
                    </Text>
                    {diagnosis.reported.map((rep, idx) => (
                      <View
                        key={`rep-${idx}`}
                        style={[
                          styles.hairlineItem,
                          { borderBottomColor: theme.border },
                        ]}
                      >
                        <View style={[styles.dot, { backgroundColor: BRAND }]} />
                        <Text style={[styles.itemText, { color: theme.text }]}>
                          {rep}
                        </Text>
                      </View>
                    ))}
                  </View>
                )}

                {diagnosis.observed && diagnosis.observed.length > 0 && (
                  <View style={styles.evidenceGroup}>
                    <Text style={[styles.sectionEyebrow, { color: theme.muted }]}>
                      OBSERVED IN MEDIA
                    </Text>
                    {diagnosis.observed.map((obs, idx) => (
                      <View
                        key={`obs-${idx}`}
                        style={[
                          styles.hairlineItem,
                          { borderBottomColor: theme.border },
                        ]}
                      >
                        <View
                          style={[
                            styles.dot,
                            { backgroundColor: isDark ? STUDIO_LIME : '#16A34A' },
                          ]}
                        />
                        <Text style={[styles.itemText, { color: theme.text }]}>
                          {obs}
                        </Text>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            )}

            {/* Possible Causes */}
            {possibleCauses.length > 0 && (
              <View style={styles.section}>
                <View style={styles.sectionHeaderRow}>
                  <Text style={[styles.sectionTitle, { color: theme.text }]}>
                    Likely causes
                  </Text>
                  <Text style={[styles.sectionCount, { color: theme.muted }]}>
                    {possibleCauses.length} ranked
                  </Text>
                </View>

                {possibleCauses.map((causeItem, index) => (
                  <PossibleCauseCard
                    key={`cause-${index}`}
                    cause={causeItem}
                    index={index}
                  />
                ))}
              </View>
            )}

            {/* Recommended Actions */}
            {diagnosis.recommended_actions &&
              diagnosis.recommended_actions.length > 0 && (
                <View style={styles.section}>
                  <Text style={[styles.sectionTitle, { color: theme.text }]}>
                    Next steps
                  </Text>
                  {diagnosis.recommended_actions.map((action, index) => (
                    <View
                      key={index}
                      style={[
                        styles.hairlineItem,
                        { borderBottomColor: theme.border },
                      ]}
                    >
                      <Icon
                        name="check-circle-outline"
                        size={17}
                        color={BRAND}
                        style={{ marginTop: 2 }}
                      />
                      <Text style={[styles.itemText, { color: theme.text }]}>
                        {action}
                      </Text>
                    </View>
                  ))}
                </View>
              )}

            {/* Step-by-Step Repair Guidance (Premium) */}
            {repairGuidance && (
              <View style={styles.section}>
                <View style={styles.sectionHeaderRow}>
                  <Text style={[styles.sectionEyebrow, { color: BRAND, marginBottom: 0 }]}>
                    STEP-BY-STEP REPAIR GUIDANCE
                  </Text>
                  <Text
                    style={[
                      styles.metaInline,
                      {
                        color: repairGuidance.diy_friendly
                          ? isDark
                            ? STUDIO_LIME
                            : '#16A34A'
                          : BRAND,
                      },
                    ]}
                  >
                    {repairGuidance.diy_friendly
                      ? 'DIY FRIENDLY'
                      : 'PRO RECOMMENDED'}
                  </Text>
                </View>

                {repairGuidance.summary ? (
                  <Text
                    style={[
                      styles.bodyText,
                      { color: theme.textSecondary, marginTop: 8, marginBottom: 12 },
                    ]}
                  >
                    {repairGuidance.summary}
                  </Text>
                ) : null}

                {(repairGuidance.difficulty ||
                  repairGuidance.estimated_diy_time ||
                  repairGuidance.estimated_time) && (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 }}>
                    {repairGuidance.difficulty ? (
                      <Text style={[styles.metaCaption, { color: theme.text }]}>
                        {String(repairGuidance.difficulty).replace('_', ' ').toUpperCase()}
                      </Text>
                    ) : null}
                    {(repairGuidance.estimated_diy_time || repairGuidance.estimated_time) ? (
                      <Text style={[styles.metaCaption, { color: theme.muted }]}>
                        {repairGuidance.estimated_diy_time || repairGuidance.estimated_time}
                      </Text>
                    ) : null}
                  </View>
                )}

                {Array.isArray(repairGuidance.tools_needed) &&
                  repairGuidance.tools_needed.length > 0 && (
                    <View style={styles.subBlock}>
                      <Text style={[styles.sectionEyebrow, { color: theme.muted }]}>
                        TOOLS NEEDED
                      </Text>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                        {repairGuidance.tools_needed.map((tool, idx) => (
                          <Text key={`tool-${idx}`} style={[styles.bodyText, { color: theme.text }]}>
                            {tool}
                          </Text>
                        ))}
                      </View>
                    </View>
                  )}

                {Array.isArray(repairGuidance.prerequisites) &&
                  repairGuidance.prerequisites.length > 0 && (
                    <View style={styles.subBlock}>
                      <Text style={[styles.sectionEyebrow, { color: theme.muted }]}>
                        PREPARATION
                      </Text>
                      {repairGuidance.prerequisites.map((prereq, idx) => (
                        <View
                          key={`prereq-${idx}`}
                          style={[
                            styles.hairlineItem,
                            { borderBottomColor: theme.border },
                          ]}
                        >
                          <View
                            style={[styles.dot, { backgroundColor: theme.muted }]}
                          />
                          <Text style={[styles.itemText, { color: theme.text }]}>
                            {prereq}
                          </Text>
                        </View>
                      ))}
                    </View>
                  )}

                {Array.isArray(repairGuidance.steps) &&
                  repairGuidance.steps.length > 0 && (
                    <View style={styles.subBlock}>
                      <Text style={[styles.sectionEyebrow, { color: theme.muted }]}>
                        PROCEDURE
                      </Text>
                      {repairGuidance.steps.map((rawStep, idx) => {
                        const { num, title, desc, caution } = parseStep(
                          rawStep,
                          idx,
                        );
                        return (
                          <View
                            key={`step-${idx}`}
                            style={[
                              styles.stepRow,
                              { borderBottomColor: theme.border },
                            ]}
                          >
                            <Text style={[styles.stepNum, { color: BRAND }]}>
                              {String(num).padStart(2, '0')}
                            </Text>
                            <View style={styles.stepBody}>
                              {Boolean(title) && (
                                <Text
                                  style={[styles.stepTitle, { color: theme.text }]}
                                >
                                  {title}
                                </Text>
                              )}
                              {Boolean(desc) && (
                                <Text
                                  style={[
                                    styles.stepDesc,
                                    {
                                      color: title
                                        ? theme.textSecondary
                                        : theme.text,
                                    },
                                  ]}
                                >
                                  {desc}
                                </Text>
                              )}
                              {Boolean(caution) && (
                                <Text style={styles.stepCaution}>
                                  {caution}
                                </Text>
                              )}
                            </View>
                          </View>
                        );
                      })}
                    </View>
                  )}

                {Array.isArray(repairGuidance.safety_stopping_conditions) &&
                  repairGuidance.safety_stopping_conditions.length > 0 && (
                    <View
                      style={[
                        styles.safetyStrip,
                        {
                          backgroundColor: 'rgba(239, 68, 68, 0.10)',
                          borderLeftColor: '#EF4444',
                          marginTop: 12,
                        },
                      ]}
                    >
                      <Text style={[styles.safetyTitle, { color: '#EF4444' }]}>
                        WHEN TO STOP & CALL A MECHANIC
                      </Text>
                      {repairGuidance.safety_stopping_conditions.map(
                        (cond, idx) => (
                          <Text
                            key={`stop-${idx}`}
                            style={[styles.safetyBody, { color: theme.text }]}
                          >
                            • {cond}
                          </Text>
                        ),
                      )}
                    </View>
                  )}
              </View>
            )}

            {/* Cost Estimate */}
            {costBreakdown ? (
              <View
                style={[styles.tonalBlock, { backgroundColor: theme.surface }]}
              >
                <Text style={[styles.blockEyebrow, { color: theme.muted }]}>
                  ITEMIZED REPAIR & PARTS BREAKDOWN
                </Text>
                {diagnosis.estimated_cost && (
                  <Text style={[styles.costHero, { color: theme.text }]}>
                    ₱{diagnosis.estimated_cost.min?.toLocaleString()} – ₱
                    {diagnosis.estimated_cost.max?.toLocaleString()}{' '}
                    {diagnosis.estimated_cost.currency || 'PHP'}
                  </Text>
                )}

                {costBreakdown.parts && (
                  <View style={{ borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.border, paddingTop: 10 }}>
                    <View style={styles.costLine}>
                      <Text style={[styles.costLineLabel, { color: theme.textSecondary }]}>
                        Parts & Materials
                      </Text>
                      <Text style={[styles.costLineVal, { color: theme.text }]}>
                        ₱{costBreakdown.parts.min?.toLocaleString()} – ₱
                        {costBreakdown.parts.max?.toLocaleString()}
                      </Text>
                    </View>
                    {Array.isArray(costBreakdown.parts.items) &&
                      costBreakdown.parts.items.map((part, pIdx) => (
                        <View key={`part-${pIdx}`} style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
                          <Text style={[styles.costNote, { color: theme.textSecondary, marginTop: 0 }]}>
                            {part.name}
                          </Text>
                          <Text style={[styles.costNote, { color: theme.text, marginTop: 0 }]}>
                            {part.cost_range}
                          </Text>
                        </View>
                      ))}
                  </View>
                )}

                {costBreakdown.labor && (
                  <View
                    style={[
                      styles.costLine,
                      { borderTopColor: theme.border },
                    ]}
                  >
                    <View>
                      <Text style={[styles.costLineLabel, { color: theme.textSecondary }]}>
                        Labor Estimate
                      </Text>
                      {costBreakdown.labor.estimated_hours ? (
                        <Text style={[styles.costNote, { color: theme.muted, marginTop: 2 }]}>
                          ~{costBreakdown.labor.estimated_hours} hrs standard labor
                        </Text>
                      ) : null}
                    </View>
                    <Text style={[styles.costLineVal, { color: theme.text }]}>
                      ₱{costBreakdown.labor.min?.toLocaleString()} – ₱
                      {costBreakdown.labor.max?.toLocaleString()}
                    </Text>
                  </View>
                )}

                {(costBreakdown.assumptions ||
                  costBreakdown.price_uncertainty_note ||
                  costBreakdown.uncertainty_note) && (
                  <Text style={[styles.costNote, { color: theme.muted }]}>
                    {costBreakdown.assumptions ||
                      costBreakdown.price_uncertainty_note ||
                      costBreakdown.uncertainty_note}
                  </Text>
                )}
              </View>
            ) : diagnosis.estimated_cost &&
              (diagnosis.estimated_cost.min > 0 ||
                diagnosis.estimated_cost.max > 0) ? (
              <View
                style={[styles.tonalBlock, { backgroundColor: theme.surface }]}
              >
                <Text style={[styles.blockEyebrow, { color: theme.muted }]}>
                  ESTIMATED REPAIR COST
                </Text>
                <Text style={[styles.costHero, { color: theme.text }]}>
                  ₱{Number(diagnosis.estimated_cost.min || 0).toLocaleString()} – ₱
                  {Number(diagnosis.estimated_cost.max || 0).toLocaleString()}{' '}
                  {diagnosis.estimated_cost.currency || 'PHP'}
                </Text>
                <Text style={[styles.costNote, { color: theme.textSecondary }]}>
                  Approximate range; parts and shop labor rates vary.
                </Text>
              </View>
            ) : null}

            {/* Subtle Premium Upgrade Strip */}
            {!isPremiumReport && (
              <TouchableOpacity
                style={[
                  styles.upgradeRow,
                  { backgroundColor: isDark ? STUDIO_PAPER : '#101014' },
                ]}
                onPress={handleUpgrade}
                activeOpacity={0.85}
              >
                <View style={styles.upgradeTextCol}>
                  <Text
                    style={[
                      styles.upgradeTitle,
                      { color: isDark ? STUDIO_INK_DARK : '#FFFFFF' },
                    ]}
                  >
                    Need Deeper Repair Insights?
                  </Text>
                  <Text
                    style={[
                      styles.upgradeSub,
                      {
                        color: isDark
                          ? 'rgba(16,16,20,0.65)'
                          : 'rgba(255,255,255,0.68)',
                      },
                    ]}
                  >
                    Explore Premium
                  </Text>
                </View>
                <Icon
                  name="arrow-forward"
                  size={18}
                  color={isDark ? STUDIO_INK_DARK : '#FFFFFF'}
                />
              </TouchableOpacity>
            )}

            {/* Professional Help Actions */}
            {showRepairShops && (
              <View style={styles.proActions}>
                <TouchableOpacity
                  style={[styles.primaryBtn, { backgroundColor: BRAND }]}
                  onPress={() => {
                    onClose();
                    if (onFindNearbyShops) onFindNearbyShops();
                  }}
                  activeOpacity={0.86}
                >
                  <Icon name="near-me" size={17} color={STUDIO_INK_DARK} />
                  <Text style={styles.primaryBtnText}>
                    Find nearby repair shops
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.secondaryBtn,
                    { backgroundColor: theme.subtleFill },
                  ]}
                  onPress={() => {
                    onClose();
                    if (onOwnShopSelected) onOwnShopSelected();
                  }}
                  activeOpacity={0.82}
                >
                  <Text style={[styles.secondaryBtnText, { color: theme.text }]}>
                    I know a repair shop
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </ScrollView>
        </SafeAreaView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: '92%',
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  dragHandleWrap: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 4,
  },
  dragHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    flex: 1,
    minWidth: 0,
  },
  headerTextCol: {
    flex: 1,
    minWidth: 0,
  },
  eyebrow: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 10,
    letterSpacing: 1.1,
    marginBottom: 2,
  },
  vehicleTitle: {
    fontFamily: 'Inter_24pt-Bold',
    fontSize: 19,
    letterSpacing: -0.4,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 10,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 36,
  },
  severityHeroCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 18,
  },
  severityHeroTextCol: {
    flex: 1,
    gap: 5,
  },
  severityPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  severityDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  severityPillText: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 10,
    letterSpacing: 0.7,
  },
  severityHeadline: {
    fontFamily: 'Inter_24pt-Bold',
    fontSize: 15.5,
    letterSpacing: -0.2,
    lineHeight: 20,
  },
  severitySubcopy: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12.5,
    lineHeight: 18,
  },
  summaryBlock: {
    marginBottom: 20,
  },
  summaryText: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 15,
    lineHeight: 22,
  },
  urgencyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
  },
  urgencyText: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 12.5,
  },
  tonalBlock: {
    borderRadius: 18,
    padding: 16,
    marginBottom: 20,
  },
  blockEyebrow: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 10,
    letterSpacing: 1.1,
    marginBottom: 8,
  },
  bodyText: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 13.5,
    lineHeight: 20,
  },
  section: {
    marginBottom: 24,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  sectionTitle: {
    fontFamily: 'Inter_24pt-SemiBold',
    fontSize: 18,
    letterSpacing: -0.35,
  },
  sectionCount: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 12,
  },
  sectionEyebrow: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 10,
    letterSpacing: 1.1,
    marginBottom: 8,
  },
  evidenceGroup: {
    marginBottom: 14,
  },
  hairlineItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 7,
  },
  itemText: {
    flex: 1,
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 13.5,
    lineHeight: 20,
  },
  metaInline: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 12,
  },
  metaCaption: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 12,
    textTransform: 'capitalize',
  },
  subBlock: {
    marginTop: 14,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  stepNum: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 12,
    marginTop: 2,
    width: 22,
  },
  stepBody: {
    flex: 1,
  },
  stepTitle: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 14,
    marginBottom: 3,
  },
  stepDesc: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 13,
    lineHeight: 19,
  },
  stepCaution: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 12,
    color: '#F5B942',
    marginTop: 6,
  },
  costHero: {
    fontFamily: 'Inter_24pt-Bold',
    fontSize: 22,
    letterSpacing: -0.5,
    marginBottom: 10,
  },
  costLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  costLineLabel: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 13,
  },
  costLineVal: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 13.5,
  },
  costNote: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12,
    lineHeight: 17,
    marginTop: 8,
  },
  upgradeRow: {
    borderRadius: 18,
    paddingHorizontal: 18,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 16,
  },
  upgradeTextCol: {
    flex: 1,
  },
  upgradeTitle: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 14.5,
    letterSpacing: -0.2,
    marginBottom: 2,
  },
  upgradeSub: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12,
  },
  proActions: {
    gap: 10,
    marginTop: 4,
  },
  primaryBtn: {
    height: 52,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 14.5,
    color: STUDIO_INK_DARK,
  },
  secondaryBtn: {
    height: 48,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 14,
  },
});

export default DiagnosticResultModal;
