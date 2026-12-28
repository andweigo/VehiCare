/**
 * Robustly extract vehicle type string from any vehicle profile object shape.
 */
export const resolveVehicleTypeString = vehicleProfile => {
  if (!vehicleProfile) return '';

  const candidates = [
    vehicleProfile.vehicle_type,
    vehicleProfile.vehicleType,
    vehicleProfile.vehicle_type_name,
    vehicleProfile.vehicle_type_label,
    vehicleProfile.type,
    vehicleProfile.category,
    vehicleProfile.type_name,
    vehicleProfile.vehicle_category,
    vehicleProfile.model,
  ];

  for (let cand of candidates) {
    if (!cand) continue;
    if (typeof cand === 'string' && cand.trim()) return cand.trim();
    if (typeof cand === 'object') {
      const objVal = cand.name || cand.label || cand.type || cand.title || cand.value || cand.code || cand.category;
      if (typeof objVal === 'string' && objVal.trim()) return objVal.trim();
    }
  }

  return '';
};

/**
 * Resolve icon name based on vehicle type string.
 */
export const getVehicleIconName = vehicleTypeValue => {
  const readTypeLabel = value => {
    if (typeof value === 'string' || typeof value === 'number') {
      return String(value).trim();
    }

    if (value && typeof value === 'object') {
      for (const key of ['name', 'label', 'type', 'title', 'value', 'code', 'category']) {
        const label = readTypeLabel(value[key]);
        if (label) return label;
      }
    }

    return '';
  };

  const typeFields = typeof vehicleTypeValue === 'object' && vehicleTypeValue !== null
    ? [
      vehicleTypeValue.vehicle_type,
      vehicleTypeValue.vehicleType,
      vehicleTypeValue.vehicle_type_name,
      vehicleTypeValue.vehicle_type_label,
      vehicleTypeValue.type,
      vehicleTypeValue.category,
      vehicleTypeValue.type_name,
      vehicleTypeValue.vehicle_category,
    ]
    : [vehicleTypeValue];
  const typeText = typeFields.map(readTypeLabel).find(Boolean) || '';

  const text = `${typeText || ''}`.toLowerCase().trim();

  if (
    text.includes('moto') ||
    text.includes('motor') ||
    text.includes('scooter')
  ) {
    return 'two-wheeler';
  }

  if (
    text.includes('bicycle') ||
    text.includes('bike') ||
    text.includes('cycle')
  ) {
    return 'directions-bike';
  }

  if (text.includes('bus')) {
    return 'directions-bus';
  }

  if (
    text.includes('truck') ||
    text.includes('van') ||
    text.includes('pickup')
  ) {
    return 'local-shipping';
  }

  return 'directions-car';
};

/**
 * Get baseline preventive maintenance recommendations based on vehicle type.
 */
const getBaseVehicleRecommendations = vehicleProfile => {
  const normalizedType = resolveVehicleTypeString(vehicleProfile).toLowerCase();
  const isMotorcycle = normalizedType.includes('moto') || normalizedType.includes('motor') || normalizedType.includes('scooter');
  const isBicycle = !isMotorcycle && (normalizedType.includes('bicycle') || normalizedType.includes('bike') || normalizedType.includes('cycle'));

  // BICYCLE / BIKE
  if (isBicycle) {
    return [
      {
        id: 'check-tire-pressure',
        title: 'Check tire pressure',
        description:
          'Keep your bicycle tires inflated for smoother rides and better handling.',
        category: 'Tires',
        icon: 'speed',
        priority: 'Recommended',
        scoreImpact: 3,
        source: 'preventive',
      },
      {
        id: 'inspect-bike-brakes',
        title: 'Inspect brake pads',
        description:
          'Check brake pad wear and braking response before riding.',
        category: 'Safety',
        icon: 'warning',
        priority: 'Important',
        scoreImpact: 4,
        source: 'preventive',
      },
      {
        id: 'clean-bike-chain',
        title: 'Clean and lubricate chain',
        description:
          'A clean, lubricated chain improves shifting and prevents drivetrain wear.',
        category: 'Maintenance',
        icon: 'construction',
        priority: 'Recommended',
        scoreImpact: 3,
        source: 'preventive',
      },
      {
        id: 'check-wheel-condition',
        title: 'Check wheel condition',
        description:
          'Inspect rims and spokes for damage or loose components.',
        category: 'Wheels',
        icon: 'circle',
        priority: 'Recommended',
        scoreImpact: 2,
        source: 'preventive',
      },
    ];
  }

  const shared = [
    {
      id: 'check-tire-pressure',
      title: 'Check tire pressure',
      description:
        'Make sure your tires are inflated to the pressure recommended for your vehicle.',
      category: 'Tires',
      icon: 'speed',
      priority: 'Recommended',
      scoreImpact: 3,
      source: 'preventive',
    },
    {
      id: 'check-engine-oil',
      title: 'Check engine oil',
      description:
        'Review oil level and quality so your engine stays properly lubricated.',
      category: 'Maintenance',
      icon: 'oil-barrel',
      priority: 'Recommended',
      scoreImpact: 4,
      source: 'preventive',
    },
    {
      id: 'inspect-brakes',
      title: 'Inspect brakes',
      description:
        'Inspect pads, rotors, and brake feel to keep your vehicle safe on the road.',
      category: 'Safety',
      icon: 'warning',
      priority: 'Important',
      scoreImpact: 5,
      source: 'preventive',
    },
    {
      id: 'check-lights',
      title: 'Check lights',
      description:
        'Verify headlights, taillights, and signals are working properly.',
      category: 'Visibility',
      icon: 'lightbulb',
      priority: 'Recommended',
      scoreImpact: 2,
      source: 'preventive',
    },
  ];

  // MOTORCYCLE / SCOOTER
  if (normalizedType.includes('moto') || normalizedType.includes('motor') || normalizedType.includes('scooter')) {
    return [
      ...shared,
      {
        id: 'inspect-drive-chain',
        title: 'Inspect drive chain',
        description:
          'Check chain tension and lubrication for smooth motorcycle performance.',
        category: 'Maintenance',
        icon: 'link',
        priority: 'Recommended',
        scoreImpact: 4,
        source: 'preventive',
      },
    ];
  }

  // CAR / TRUCK / DEFAULT
  return [
    ...shared,
    {
      id: 'check-battery',
      title: 'Check battery condition',
      description:
        'Verify battery charge and terminals so your vehicle starts reliably.',
      category: 'Electrical',
      icon: 'battery-charging-full',
      priority: 'Recommended',
      scoreImpact: 3,
      source: 'preventive',
    },
  ];
};

// These lists are our own general checklist, not a maker's schedule: always say so.
const GENERAL_GUIDE_NOTE = "From a general maintenance guide for this type of vehicle. Your owner's manual has the exact schedule.";

// How often each routine check comes back after it is marked done (days).
const ROUTINE_INTERVALS = {
  'check-tire-pressure': { days: 14, label: 'Every 2 weeks' },
  'check-engine-oil': { days: 30, label: 'Monthly' },
  'inspect-brakes': { days: 90, label: 'Every 3 months' },
  'check-lights': { days: 30, label: 'Monthly' },
  'inspect-drive-chain': { days: 14, label: 'Every 2 weeks' },
  'inspect-cvt-belt': { days: 180, label: 'Every 6 months' },
  'check-coolant': { days: 30, label: 'Monthly' },
  'check-battery': { days: 90, label: 'Every 3 months' },
  'inspect-bike-brakes': { days: 30, label: 'Monthly' },
  'clean-bike-chain': { days: 30, label: 'Monthly' },
  'check-wheel-condition': { days: 60, label: 'Every 2 months' },
};

// Common Philippine-market scooters (CVT belt drive, no chain) and liquid-cooled motorcycles.
const SCOOTER_MODELS = ['click', 'beat', 'pcx', 'adv', 'airblade', 'air blade', 'nmax', 'aerox', 'mio', 'fazzio', 'gravis', 'xmax', 'burgman', 'skydrive', 'address', 'avenis', 'dio', 'scoopy', 'genio', 'vario', 'zoomer', 'tmax', 'fino', 'giorno', 'lead'];
const LIQUID_COOLED_MODELS = ['sniper', 'nmax', 'aerox', 'pcx', 'adv', 'click', 'xmax', 'raider', 'tmax', 'r15', 'mt-15', 'cbr', 'ninja', 'duke', 'rs150', 'winner'];

const modelTextOf = (vehicleProfile = {}) => [
  vehicleProfile.model, vehicleProfile.model_name, vehicleProfile.custom_model,
  vehicleProfile.vehicleModel?.name, vehicleProfile.vehicle_model?.name, vehicleProfile.name,
]
  .filter(v => typeof v === 'string')
  .join(' ')
  .toLowerCase();

const matchesModel = (modelText, list) =>
  list.some(name => new RegExp(`(^|[^a-z0-9])${name.replace(/[-\s]/g, '[-\\s]?')}([^a-z]|$)`).test(modelText));

/**
 * Routine checklist for a vehicle: fits the drivetrain (chain vs CVT belt), adds coolant for liquid-cooled
 * models, and gives every item a repeat interval so it comes back when it is due again.
 */
export const getVehicleRecommendations = vehicleProfile => {
  const base = getBaseVehicleRecommendations(vehicleProfile);
  const normalizedType = resolveVehicleTypeString(vehicleProfile).toLowerCase();
  const modelText = modelTextOf(vehicleProfile || {});
  const isScooter = normalizedType.includes('scooter') || matchesModel(modelText, SCOOTER_MODELS);
  const hasChainItem = base.some(item => item.id === 'inspect-drive-chain');

  let items = base;
  if (hasChainItem && isScooter) {
    items = items.map(item => (item.id === 'inspect-drive-chain'
      ? {
        ...item,
        id: 'inspect-cvt-belt',
        title: 'Inspect CVT belt',
        description: 'Scooters use a CVT belt instead of a chain. Have the belt and rollers checked for wear and cracks.',
        icon: 'settings',
      }
      : item));
  }
  if (hasChainItem && matchesModel(modelText, LIQUID_COOLED_MODELS)) {
    items = [...items, {
      id: 'check-coolant',
      title: 'Check coolant level',
      description: 'Your engine is liquid-cooled. Keep the reservoir between MIN and MAX with the engine cold.',
      category: 'Maintenance',
      icon: 'water-drop',
      priority: 'Recommended',
      scoreImpact: 3,
      source: 'preventive',
    }];
  }

  return items.map(item => {
    const interval = ROUTINE_INTERVALS[item.id];
    return interval ? { ...item, intervalDays: interval.days, intervalLabel: interval.label } : item;
  });
};

/** Whole days from today to a date (negative = past, 0 = today), or null without a valid date. */
export const daysUntil = (raw, now = new Date()) => {
  const due = raw ? new Date(raw) : null;
  if (!due || Number.isNaN(due.getTime())) return null;
  return Math.round((due.setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / 86400000);
};

/**
 * Short due label from real dates only (never guessed from priority).
 */
export const describeDue = (rec = {}, now = new Date()) => {
  const raw = rec.nextDueAt || rec.dueDate || rec.due_date || null;
  const days = daysUntil(raw, now);
  if (days !== null) {
    if (days < 0) return 'Overdue';
    if (days === 0) return 'Due today';
    if (days === 1) return 'Due tomorrow';
    if (days <= 14) return `Due in ${days} days`;
    return `Due ${new Date(raw).toLocaleDateString([], { month: 'short', day: 'numeric' })}`;
  }
  if (rec.intervalLabel) return rec.intervalLabel;
  if (rec.isDiagnostic || rec.source === 'diagnostic') return 'From diagnosis';
  return 'Routine check';
};

// Whole words only: "coil" is not oil, "trim" is not a rim, a "key pad" is not a brake pad.
const PART = {
  brake: /\bbrak(?:e|es|ing)\b|\brotors?\b|\bcalipers?\b|\bpads\b(?! of)|\bpad wear\b/,
  tire: /\bt[iy]res?\b|\bwheels?\b|\brims?\b|\bspokes?\b|\btread\b|\bsidewall\b|\b(?:wheel|tire) alignment\b|\bair pressure\b/,
  electrical: /\bbatter(?:y|ies)\b|\bvoltage\b|\balternator\b|\bfuses?\b|\belectrical\b|\bstarter\b|\bstarting\b|\bdifficult to start\b|\bclick(?:s|ing)\b|\bignition\b/,
  cooling: /\bcoolant\b|\bradiator\b|\boverheat\w*|\bthermostat\b/,
  chain: /\bchains?\b|\bsprockets?\b|\bcvt\b|\bdrive belt\b/,
  engine: /\boils?\b|\bengine\b|\bfilters?\b|\blubricat\w*|\bspark plugs?\b|\bthrottle\b|\b(?:timing|serpentine|drive) belt\b/,
  lights: /\b(?:head|tail|brake )?lights?\b|\blamps?\b|\bsignals?\b|\bbulbs?\b/,
};

/**
 * Normalize raw diagnostic record into a consistent structure.
 */
export const normalizeDiagnosticRecord = record => {
  if (!record || typeof record !== 'object') return null;

  const id =
    record.id ||
    record.diagnosis_id ||
    record.diagnosisId ||
    record._id ||
    `diag-${Date.now()}`;

  const vehicleId =
    record.vehicle_id ??
    record.vehicleId ??
    record.vehicle?.id ??
    record.vehicle?.vehicle_id ??
    null;

  const rawProblem =
    record.problem ||
    record.diagnosis_title ||
    record.title ||
    record.summary ||
    record.issue ||
    (Array.isArray(record.symptoms) && record.symptoms[0]) ||
    'Vehicle Issue';

  let problem = typeof rawProblem === 'string' ? rawProblem : String(rawProblem);
  problem = problem
    .replace(/^troubleshooting\s+step-by-step\s+actions\s+for\s+/i, '')
    .replace(/^diagnosis\s+for\s+/i, '')
    .replace(/^diagnostic\s+result\s+for\s+/i, '')
    .replace(/^step\s*\d+[\s\:\.\-]*/i, '')
    .replace(/\s+on\s+your\s+\d{4}\s+.*$/i, '')
    .trim();

  if (problem) {
    problem = problem.charAt(0).toUpperCase() + problem.slice(1);
  }

  const rawSeverity =
    record.severity ||
    record.urgency ||
    record.priority ||
    'low';

  const severity = typeof rawSeverity === 'string' ? rawSeverity.toLowerCase() : 'low';

  const recommendedActions = Array.isArray(record.recommended_actions)
    ? record.recommended_actions
    : Array.isArray(record.recommendedActions)
    ? record.recommendedActions
    : Array.isArray(record.recommendations)
    ? record.recommendations
    : Array.isArray(record.actions)
    ? record.actions
    : [];

  const possibleCauses = Array.isArray(record.possible_causes)
    ? record.possible_causes
    : Array.isArray(record.possibleCauses)
    ? record.possibleCauses
    : Array.isArray(record.causes)
    ? record.causes
    : [];

  const troubleshootingSteps = Array.isArray(record.troubleshooting_steps)
    ? record.troubleshooting_steps
    : Array.isArray(record.troubleshootingSteps)
    ? record.troubleshootingSteps
    : Array.isArray(record.steps)
    ? record.steps
    : [];

  const createdAt = record.createdAt || record.created_at || record.timestamp || record.date || null;

  return {
    id: String(id),
    vehicleId: vehicleId !== null ? String(vehicleId) : null,
    problem,
    severity,
    recommendedActions,
    possibleCauses,
    troubleshootingSteps,
    createdAt,
    raw: record,
  };
};

/**
 * Determine category and MaterialIcon name for an action string.
 */
export const getCategoryAndIconFromAction = (actionText, problemText = '') => {
  const combined = `${actionText} ${problemText}`.toLowerCase();

  if (PART.electrical.test(combined)) return { category: 'Electrical', icon: 'battery-alert' };
  if (PART.cooling.test(combined)) return { category: 'Cooling', icon: 'thermostat' };
  if (PART.brake.test(combined)) return { category: 'Safety', icon: 'warning' };
  if (PART.chain.test(combined)) return { category: 'Maintenance', icon: 'link' };
  if (PART.engine.test(combined)) return { category: 'Engine', icon: 'oil-barrel' };
  if (PART.tire.test(combined)) return { category: 'Tires', icon: 'speed' };
  if (PART.lights.test(combined)) return { category: 'Visibility', icon: 'lightbulb' };

  return { category: 'Diagnostic', icon: 'build' };
};

/**
 * Map diagnostic severity string to priority metadata.
 */
export const mapSeverityToPriority = severityStr => {
  const sev = `${severityStr || ''}`.toLowerCase();

  if (
    sev.includes('critical') ||
    sev.includes('emergency') ||
    sev.includes('immediate') ||
    sev.includes('high') ||
    sev.includes('urgent')
  ) {
    return { priority: 'Urgent', scoreImpact: 8, sortOrder: 1 };
  }
  if (sev.includes('medium') || sev.includes('moderate')) {
    return { priority: 'Important', scoreImpact: 5, sortOrder: 2 };
  }
  return { priority: 'Recommended', scoreImpact: 3, sortOrder: 3 };
};

// Parts a repair can settle. "Brake" alone is too wide: new pads do not settle a brake fluid check.
const REPAIR_PARTS = [
  /\bbatter(?:y|ies)\b/, /\bpads?\b/, /\brotors?\b/, /\bcalipers?\b/, /\bstarter\b/, /\brelay\b/, /\balternator\b/, /\bchains?\b/,
  /\bt[iy]res?\b/, /\boil\b/, /\bcables?\b/, /\bspark plugs?\b/, /\bderailleur\b/, /\bspokes?\b/,
];
const OPPOSITE_SIDES = [[/\bfront\b/, /\b(?:rear|back)\b/], [/\bleft\b/, /\bright\b/]];

const isOtherSide = (a, b) => OPPOSITE_SIDES.some(([x, y]) =>
  (x.test(a) && !y.test(a) && y.test(b) && !x.test(b)) || (y.test(a) && !x.test(a) && x.test(b) && !y.test(b)));

/**
 * Check if a maintenance task has been confirmed repaired by user or mechanic.
 */
export const isRepairConfirmedForTask = (task, confirmedRepairs = []) => {
  if (!task || !Array.isArray(confirmedRepairs) || confirmedRepairs.length === 0) {
    return null;
  }

  const taskDiagId = String(task.diagnosisId || '');
  const taskText = String(task.title || '').toLowerCase();
  const reportedAt = Date.parse(task.createdAt || '');

  return confirmedRepairs.find(repair => {
    if (String(repair.status || 'completed').toLowerCase() !== 'completed') return false;

    // Direct diagnosis foreign key match
    const repDiagId = String(repair.diagnostic_id || repair.diagnosticId || '');
    if (repDiagId && taskDiagId && repDiagId === taskDiagId) return true;

    // An older repair cannot have fixed a problem reported after it.
    if (Date.parse(repair.performed_at || repair.created_at || '') < reportedAt) return false;

    const repText = `${repair.title || ''} ${repair.solution || ''}`.toLowerCase();
    if (isOtherSide(taskText, repText) || (/\bleak/.test(taskText) && !/\bleak/.test(repText))) return false;
    return REPAIR_PARTS.some(part => part.test(taskText) && part.test(repText));
  }) || null;
};

/**
 * Determine if a task is strictly safety-critical (brakes, tires, steering, fluid leaks, stall hazards).
 * Prevents non-safety items like air filters or cosmetic chains from being over-prioritized into 'Do This Now'.
 */
const SAFETY_RE = new RegExp([
  PART.brake.source,
  '\\bt[iy]res?\\b', '\\btread\\b', '\\bblowout\\b', '\\bpuncture\\w*', '\\bsidewall\\b', '\\bwheels?\\b',
  '\\bstopping\\b', '\\bsteering\\b', '\\bhandlebars?\\b', '\\bsuspension\\b', '\\bwobbl\\w*', '\\bball joint',
  '\\bforks?\\b.{0,20}\\b(?:leak|bent|crack|damage|loose)', '\\b(?:leak|bent|crack|damaged|loose)\\w*\\b.{0,20}\\bforks?\\b',
  '\\boverheat\\w*', '\\bcoolant boil', '\\b(?:fuel|gas) leak', '\\bfire risk\\b',
  '\\bstall(?:s|ing) while', '\\bengine cut off while',
].join('|'));

export const isTaskSafetyCritical = (task = {}) => {
  const category = task.category?.id || (typeof task.category === 'string' ? task.category : '');
  const text = `${task.title || ''} ${task.problem || ''} ${task.relatedProblem || ''} ${task.description || ''} ${task.why_it_matters || ''} ${category}`;
  return SAFETY_RE.test(text.replace(/_/g, ' ').toLowerCase());
};

/**
 * Filter out vehicle-incompatible recommendations (e.g. no engine oil on bicycles).
 */
export const isTaskCompatibleWithVehicle = (text, vehicleProfile) => {
  const vType = resolveVehicleTypeString(vehicleProfile).toLowerCase();
  const isMotorcycle = vType.includes('moto') || vType.includes('motor') || vType.includes('scooter');
  const isBicycle = !isMotorcycle && (vType.includes('bike') || vType.includes('bicycle') || vType.includes('cycle'));
  if (!isBicycle) return true;

  const t = String(text || '').toLowerCase();
  const incompatible = [
    'engine oil', 'motor oil', 'spark plug', 'transmission', 'radiator',
    'coolant', 'carburetor', 'fuel injection', 'alternator', 'exhaust',
    'starter motor', 'oil filter', 'starter relay', 'battery voltage',
  ];
  return !incompatible.some(kw => t.includes(kw));
};

/**
 * Extract action-oriented maintenance and inspection tasks from diagnoses.
 * Represents uncertain AI diagnoses as INSPECTIONS, never unverified confirmed repairs.
 * Deduplicates equivalent unresolved tasks and filters out confirmed repairs.
 */
export const extractMaintenanceTasks = (diagnostics, confirmedRepairs = [], vehicleProfile = {}) => {
  if (!Array.isArray(diagnostics) || diagnostics.length === 0) {
    return [];
  }

  const tasks = [];
  const seenKeys = new Set();

  diagnostics.forEach(diag => {
    const norm = normalizeDiagnosticRecord(diag);
    if (!norm) return;

    // Check if diagnostic has structured maintenance_tasks from AI service
    const rawAiTasks = Array.isArray(diag.maintenance_tasks)
      ? diag.maintenance_tasks
      : (Array.isArray(diag.raw?.maintenance_tasks) ? diag.raw.maintenance_tasks : []);

    let taskItems = [];

    if (rawAiTasks.length > 0) {
      taskItems = rawAiTasks.map((t, idx) => {
        const title = typeof t === 'string' ? t : (t.title || `Inspect ${norm.problem}`);
        const serviceType = typeof t === 'object' && t.service_type ? t.service_type : 'General Inspection';
        const description = typeof t === 'object' && t.description ? t.description : `Recommended inspection for ${norm.problem}`;
        const urgency = typeof t === 'object' && t.urgency ? t.urgency : (norm.severity === 'high' || norm.severity === 'critical' ? 'Urgent' : 'Routine');
        const whatToDo = typeof t === 'object' && t.what_to_do ? t.what_to_do : title;
        const whyItMatters = typeof t === 'object' && t.why_it_matters ? t.why_it_matters : description;
        const whenDue = typeof t === 'object' && t.when_due ? t.when_due : 'Condition-based inspection / check';
        const skillLevel = typeof t === 'object' && t.skill_level ? t.skill_level : 'Beginner-friendly';
        const completionCheck = typeof t === 'object' && t.completion_check ? t.completion_check : 'Inspect and confirm component functions normally.';
        return {
          title: title.trim(),
          serviceType,
          description,
          urgency,
          what_to_do: whatToDo,
          why_it_matters: whyItMatters,
          when_due: whenDue,
          skill_level: skillLevel,
          completion_check: completionCheck,
          isInspection: true,
          index: idx,
        };
      });
    } else {
      // Legacy fallback
      const { priority } = mapSeverityToPriority(norm.severity);
      let actionTitle = `Inspect ${norm.problem}`;
      if (norm.possibleCauses && norm.possibleCauses.length > 0) {
        const first = norm.possibleCauses[0];
        const causeName = typeof first === 'string' ? first : (first.cause || first.name || '');
        if (causeName) actionTitle = `Inspect ${causeName.toLowerCase()}`;
      } else if (norm.recommendedActions && norm.recommendedActions.length > 0) {
        const first = norm.recommendedActions[0];
        const actName = typeof first === 'string' ? first : (first.action || first.title || '');
        if (actName) actionTitle = actName;
      }
      // "No apparent faults", a wrong photo or an unclear recording leaves nothing to inspect.
      if (/\bno (?:apparent |visible |obvious )?(?:fault|issue|problem|defect|damage)|\bnormal operat|\b(?:incorrect|wrong|unrelated) (?:image|photo|video|vehicle)|\binconclusive\b|\bsilence\b|\binspection required\b/i.test(actionTitle)) return;
      taskItems = [{
        title: actionTitle,
        serviceType: 'General Inspection',
        description: `Inspect and verify suspected causes for ${norm.problem}.`,
        urgency: priority,
        what_to_do: actionTitle,
        why_it_matters: `Inspect and verify suspected causes for ${norm.problem}.`,
        when_due: 'Condition-based inspection / check',
        skill_level: 'Beginner-friendly',
        completion_check: 'Inspect and confirm component functions without abnormal noises or warnings.',
        isInspection: true,
        index: 0,
      }];
    }

    taskItems.forEach(item => {
      let cleanTitle = item.title.replace(/^(step\s*\d+[\s\:\.\-]*|\d+[\s\:\.\-]+)/i, '').trim();
      if (cleanTitle) {
        cleanTitle = cleanTitle.charAt(0).toUpperCase() + cleanTitle.slice(1);
      } else {
        cleanTitle = item.title;
      }

      if (!isTaskCompatibleWithVehicle(`${cleanTitle} ${item.description}`, vehicleProfile)) {
        return;
      }

      const dedupKey = normalizeKey(cleanTitle);
      if (seenKeys.has(dedupKey)) {
        return;
      }
      seenKeys.add(dedupKey);

      const { category, icon } = getCategoryAndIconFromAction(cleanTitle, norm.problem);
      const { scoreImpact, sortOrder } = mapSeverityToPriority(item.urgency || norm.severity);
      const isSafety = isTaskSafetyCritical({ title: cleanTitle, category, problem: norm.problem });

      const taskObj = {
        id: `maint-task-${norm.id}-${item.index}`,
        type: 'maintenance_task',
        title: cleanTitle,
        serviceType: item.serviceType || 'General Inspection',
        description: item.description,
        what_to_do: item.what_to_do || cleanTitle,
        why_it_matters: item.why_it_matters || item.description || 'Helps ensure optimal vehicle reliability and prevent severe component damage.',
        why_suggested: norm.problem ? `Your previous diagnosis mentioned "${norm.problem}".` : 'Identified during recent vehicle diagnostics.',
        when_due: item.when_due || (isSafety ? 'Check before next trip' : 'Condition-based inspection / check'),
        timing: item.when_due || (isSafety ? 'Check before your next ride' : 'Confirm condition using owner manual and visual check'),
        skill_level: item.skill_level || 'Beginner-friendly',
        completion_check: item.completion_check || 'Inspect and confirm component functions normally.',
        category,
        icon,
        priority: item.urgency || (isSafety ? 'Urgent' : 'Routine'),
        urgency: item.urgency || (isSafety ? 'Urgent' : 'Routine'),
        isInspection: true,
        isSafetyCritical: isSafety,
        scoreImpact,
        sortOrder: isSafety ? 1 : sortOrder,
        source: 'diagnostic',
        source_label: 'Diagnostic Follow-up',
        sources: ['diagnostic'],
        diagnosisId: norm.id,
        relatedProblem: norm.problem,
        createdAt: norm.createdAt,
        diagnosticRecord: norm,
      };

      const confirmedRepair = isRepairConfirmedForTask(taskObj, confirmedRepairs);
      if (confirmedRepair) {
        taskObj.isResolved = true;
        taskObj.resolvedBy = confirmedRepair.title || 'Completed Repair';
        taskObj.resolvedAt = confirmedRepair.performed_at || confirmedRepair.created_at;
      } else {
        taskObj.isResolved = false;
      }

      tasks.push(taskObj);
    });
  });

  return tasks;
};

/**
 * Extract educational preventive guidance (Smart Recommendations).
 * Explains practical habits, checks, and precautions to reduce recurrence risks.
 */
export const extractSmartRecommendations = (diagnostics, confirmedRepairs = [], vehicleProfile = {}) => {
  const recommendations = [];
  const seenKeys = new Set();
  const vType = resolveVehicleTypeString(vehicleProfile).toLowerCase();
  const isMotorcycle = vType.includes('moto') || vType.includes('motor') || vType.includes('scooter');
  const isBicycle = !isMotorcycle && (vType.includes('bike') || vType.includes('bicycle') || vType.includes('cycle'));

  // 1. Diagnostic-Driven Smart Recommendations (educational & preventive)
  (diagnostics || []).forEach(diag => {
    const norm = normalizeDiagnosticRecord(diag);
    if (!norm) return;

    const rawAiRecs = Array.isArray(diag.smart_recommendations)
      ? diag.smart_recommendations
      : (Array.isArray(diag.raw?.smart_recommendations) ? diag.raw.smart_recommendations : []);

    let recItems = [];

    if (rawAiRecs.length > 0) {
      recItems = rawAiRecs.map((r, idx) => {
        if (typeof r === 'string') {
          return {
            title: r,
            category_section: 'helpful_tips',
            problem: norm.problem,
            preventive_action: r,
            what_to_do: r,
            why_it_matters: 'Helps prevent recurring component stress and premature wear.',
            when_due: 'Ongoing preventive care / regular check',
            skill_level: 'Beginner-friendly',
            completion_check: 'Perform regular visual check and confirm normal operation.',
            reason: 'Helps prevent recurring component stress and premature wear.',
            warning_signs: 'Watch for unusual sounds, handling changes, or indicator lights.',
            safety_precaution: 'Consult a professional if abnormal behavior returns.',
            index: idx,
          };
        }
        return {
          title: r.title || `Prevent ${norm.problem}`,
          category_section: r.category_section || (norm.severity === 'high' || norm.severity === 'critical' ? 'do_this_now' : 'helpful_tips'),
          problem: r.problem || norm.problem,
          preventive_action: r.preventive_action || r.action || r.title,
          what_to_do: r.what_to_do || r.preventive_action || r.title,
          why_it_matters: r.why_it_matters || r.reason || 'Protects components from recurring failure.',
          when_due: r.when_due || 'Ongoing preventive care / periodic check',
          skill_level: r.skill_level || 'Beginner-friendly',
          completion_check: r.completion_check || 'Inspect and confirm component functions properly.',
          reason: r.reason || 'Protects components from recurring failure.',
          warning_signs: r.warning_signs || 'Monitor for early warning signs.',
          safety_precaution: r.safety_precaution || 'Seek technician inspection if needed.',
          index: idx,
        };
      });
    } else {
      const pLower = norm.problem.toLowerCase();
      let habitTitle = `Preventive Habits for ${norm.problem}`;
      let preventiveAction = `Perform periodic visual checks on related components.`;
      let reason = `Early detection prevents minor wear from escalating into severe damage.`;
      let warningSigns = `Pay attention to unusual noises, vibration, or performance changes.`;
      let safetyPrecaution = `If symptoms recur, obtain a professional inspection.`;

      if (pLower.includes('start') || pLower.includes('click') || pLower.includes('battery')) {
        if (isMotorcycle) {
          habitTitle = 'Prevent Battery Drain & Terminal Corrosion';
          preventiveAction = 'Use a trickle charger during extended parking and inspect terminal tightness.';
          reason = 'Motorcycle batteries have small ampere-hour capacity and lose charge quickly during idle periods.';
          warningSigns = 'Dim headlights on key turn, sluggish starter click, or flickering dash.';
          safetyPrecaution = 'Do not jump-start motorcycle with running automotive jumper cables (too high current).';
        } else if (!isBicycle) {
          habitTitle = 'Battery Maintenance & Cranking Health';
          preventiveAction = 'Keep battery terminals clean and verify resting voltage stays above 12.6V.';
          reason = 'Ensures alternator and starter solenoid receive adequate cranking amperage.';
          warningSigns = 'Slow engine crank on cold mornings or clicking sound from relay.';
          safetyPrecaution = 'Wear eye protection and avoid sparks near lead-acid batteries.';
        }
      } else if (pLower.includes('brake') || pLower.includes('squeak') || pLower.includes('grind')) {
        habitTitle = isBicycle ? 'Bicycle Brake Pad Alignment & Cable Tension' : 'Brake System Wear Monitoring';
        preventiveAction = isBicycle
          ? 'Check rim brake pad alignment with the wheel rim and verify cable tension.'
          : 'Inspect pad friction material thickness and avoid sudden high-speed braking when possible.';
        reason = 'Prevents metal-to-metal contact that damages rotors/rims and increases stopping distance.';
        warningSigns = 'High-pitched squealing, grinding, or soft/spongy lever or pedal feel.';
        safetyPrecaution = 'If braking distance increases noticeably, inspect or replace pads before riding.';
      }

      recItems = [{
        title: habitTitle,
        category_section: norm.severity === 'high' || norm.severity === 'critical' ? 'do_this_now' : 'helpful_tips',
        problem: norm.problem,
        preventive_action: preventiveAction,
        what_to_do: preventiveAction,
        why_it_matters: reason,
        when_due: 'Ongoing preventive care / periodic check',
        skill_level: 'Beginner-friendly',
        completion_check: 'Perform visual check and confirm normal operation.',
        reason,
        warning_signs: warningSigns,
        safety_precaution: safetyPrecaution,
        index: 0,
      }];
    }

    recItems.forEach(r => {
      if (!isTaskCompatibleWithVehicle(`${r.title} ${r.preventive_action} ${r.reason}`, vehicleProfile)) {
        return;
      }

      const key = normalizeKey(r.title);
      if (seenKeys.has(key)) return;
      seenKeys.add(key);

      const { category, icon } = getCategoryAndIconFromAction(r.title, r.problem);
      const isSafety = isTaskSafetyCritical({ title: r.title, category, problem: r.problem });

      recommendations.push({
        id: `smart-rec-${norm.id}-${r.index}`,
        type: 'smart_recommendation',
        title: r.title,
        problem: r.problem,
        description: r.preventive_action,
        preventive_action: r.preventive_action,
        category_section: r.category_section || (isSafety ? 'do_this_now' : (norm.severity === 'high' || norm.severity === 'critical' ? 'coming_up_soon' : 'helpful_tips')),
        what_to_do: r.what_to_do || r.preventive_action || r.title,
        why_it_matters: r.why_it_matters || r.reason || 'Helps reduce risk of recurring issues and secondary wear.',
        why_suggested: norm.problem ? `Your previous diagnosis mentioned "${norm.problem}".` : 'Suggested based on recent vehicle diagnostic findings.',
        when_due: r.when_due || (isSafety ? 'Check before your next ride' : 'Ongoing preventive care / periodic check'),
        timing: r.when_due || (isSafety ? 'Check before your next ride' : 'Confirm using owner manual and actual component condition'),
        skill_level: r.skill_level || 'Beginner-friendly',
        completion_check: r.completion_check || 'Perform visual check and confirm normal operation.',
        reason: r.reason,
        warning_signs: r.warning_signs,
        safety_precaution: r.safety_precaution,
        category,
        icon,
        priority: isSafety ? 'Urgent' : (norm.severity === 'high' || norm.severity === 'critical' ? 'Important' : 'Recommended'),
        urgency: isSafety ? 'urgent' : 'recommended',
        isSafetyCritical: isSafety,
        scoreImpact: 5,
        sortOrder: isSafety ? 1 : 2,
        source: 'diagnostic',
        source_label: 'Diagnostic Follow-up',
        sources: ['diagnostic'],
        diagnosisId: norm.id,
        relatedProblem: r.problem,
        diagnosticRecord: {
          ...diag,
          problem: norm.problem,
          severity: norm.severity,
          possible_causes: (norm.possibleCauses && norm.possibleCauses.length > 0) ? norm.possibleCauses : (diag.possible_causes || diag.causes || []),
          symptoms: (norm.symptoms && norm.symptoms.length > 0) ? norm.symptoms : (diag.symptoms || []),
          troubleshooting_steps: (norm.troubleshootingSteps && norm.troubleshootingSteps.length > 0) ? norm.troubleshootingSteps : (diag.troubleshooting_steps || diag.steps || []),
          summary: norm.summary || diag.summary || diag.description || '',
        },
        createdAt: norm.createdAt,
      });
    });
  });

  // 2. Merge baseline preventive maintenance routines
  const baseline = getVehicleRecommendations(vehicleProfile);
  baseline.forEach(item => {
    if (!isTaskCompatibleWithVehicle(`${item.title} ${item.description}`, vehicleProfile)) {
      return;
    }

    const key = normalizeKey(item.title);
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      const isSafety = isTaskSafetyCritical(item);
      recommendations.push({
        ...item,
        type: 'preventive',
        source: 'scheduled',
        source_label: 'Scheduled Maintenance',
        sources: ['scheduled'],
        // A routine check is not urgent by itself; it moves to "Do This Now" once a real date has passed.
        category_section: isSafety || item.priority === 'Important' ? 'coming_up_soon' : 'helpful_tips',
        preventive_action: item.description,
        what_to_do: item.title,
        why_it_matters: item.description || 'Regular service ensures vehicle safety and prevents premature component failure.',
        why_suggested: GENERAL_GUIDE_NOTE,
        when_due: 'Check records / owner manual schedule',
        timing: 'Last service date unknown — check your records or vehicle manual',
        skill_level: 'Beginner-friendly',
        completion_check: 'Confirm component is verified and in good condition.',
        reason: 'Regular routine check for optimal vehicle safety and longevity.',
        warning_signs: 'Inspect regularly before warning symptoms develop.',
        safety_precaution: 'Follow standard vehicle maintenance safety protocols.',
        isSafetyCritical: isSafety,
        sortOrder: isSafety ? 2 : (item.priority === 'Important' ? 4 : 5),
      });
    }
  });

  recommendations.sort((a, b) => (a.sortOrder || 3) - (b.sortOrder || 3));
  return recommendations;
};

/**
 * Categorize and prioritize recommendations into the 3 user-facing sections:
 * 1. Do This Now: High relevance — critical safety checks, overdue items, active unresolved diagnostic issues
 * 2. Coming Up Soon: Scheduled maintenance approaching due date/mileage based on records/schedule
 * 3. Helpful Tips: Simple preventive care and useful habits relevant to vehicle type, usage, and beginner level
 *
 * Automatically deduplicates and excludes tasks already completed (unless due again).
 */
export const groupRecommendationsByTriSections = (
  recommendations = [],
  completedIds = new Set(),
  vehicleProfile = {},
) => {
  const doThisNow = [];
  const comingUpSoon = [];
  const helpfulTips = [];
  const seenKeys = new Set();

  const isCompleted = item => {
    if (!item) return false;
    const idStr = String(item.id || '');
    const titleKey = normalizeKey(item.title);
    return (
      completedIds.has(idStr) ||
      (titleKey && completedIds.has(titleKey)) ||
      (item.recommendationId && completedIds.has(String(item.recommendationId)))
    );
  };

  (recommendations || []).forEach(item => {
    if (!item) return;
    const key = normalizeKey(item.title || item.name || item.id);
    if (!key || seenKeys.has(key)) return;
    seenKeys.add(key);

    // Exclude tasks already completed unless due again
    if (isCompleted(item)) {
      return;
    }

    const priority = String(item.priority || item.urgency || '').toUpperCase();
    const source = item.source || item.type;
    const categorySec = item.category_section || item.categorySection;
    const isSafety = isTaskSafetyCritical(item);
    const isUrgent = priority === 'IMMEDIATE' || priority === 'URGENT' || priority === 'CRITICAL';

    // 1. Do This Now:
    // SAFETY-CRITICAL items that are urgent/diagnostic, or confirmed overdue tasks
    if (
      item.isOverdue ||
      (isSafety && (isUrgent || source === 'diagnostic')) ||
      (categorySec === 'do_this_now' && (isSafety || isUrgent))
    ) {
      doThisNow.push({
        ...item,
        section: 'do_this_now',
        sectionLabel: 'Do This Now',
        sectionSubtitle: 'Safety-critical checks & urgent issues',
      });
    }
    // 2. Coming Up Soon:
    // Non-safety diagnostic follow-ups, scheduled maintenance, or approaching interval checks
    else if (
      categorySec === 'coming_up_soon' ||
      priority === 'IMPORTANT' ||
      source === 'diagnostic' || // Non-safety diagnostic follow-ups (e.g. air filter, spark plug)
      source === 'scheduled' ||
      source === 'maintenance_task' ||
      item.isDueSoon ||
      item.serviceType ||
      (item.category && ['engine_oil', 'brakes', 'chain_drive', 'fluids', 'tires_wheels'].includes(item.category.id || item.category))
    ) {
      comingUpSoon.push({
        ...item,
        section: 'coming_up_soon',
        sectionLabel: 'Coming Up Soon',
        sectionSubtitle: 'Scheduled maintenance & diagnostic follow-ups',
      });
    }
    // 3. Helpful Tips:
    // Simple preventive care, habits, and beginner advice
    else {
      helpfulTips.push({
        ...item,
        section: 'helpful_tips',
        sectionLabel: 'Helpful Tips',
        sectionSubtitle: 'Useful habits and everyday care',
      });
    }
  });

  return {
    doThisNow,
    comingUpSoon,
    helpfulTips,
    totalCount: doThisNow.length + comingUpSoon.length + helpfulTips.length,
  };
};

/**
 * Backwards-compatible alias for existing components.
 */
export const extractDiagnosticRecommendations = (diagnostics, confirmedRepairs = [], vehicleProfile = {}) => {
  return extractMaintenanceTasks(diagnostics, confirmedRepairs, vehicleProfile);
};

/**
 * Normalize title strings for deduplication.
 */
export const normalizeKey = str => {
  return `${str || ''}`
    .toLowerCase()
    .replace(/^(check|inspect|verify|clean|monitor|have)\s+/, '')
    .replace(/\s+(condition|system|wear)$/, '')
    .replace(/[^a-z0-9]/g, '')
    .trim();
};

/**
 * Merge diagnostic maintenance items with preventive maintenance routines.
 * Preserves dual sources (e.g., both routine schedule & diagnostic follow-up)
 * and distinguishes confirmed timing from unknown history.
 */
export const mergeRecommendations = (diagnosticRecs, baselineRecs, vehicleProfile = {}) => {
  const mergedMap = new Map();

  (diagnosticRecs || []).forEach(item => {
    if (!isTaskCompatibleWithVehicle(item.title, vehicleProfile)) return;
    const key = normalizeKey(item.title);
    if (!mergedMap.has(key)) {
      mergedMap.set(key, {
        ...item,
        source: 'diagnostic',
        source_label: 'Diagnostic Follow-up',
        sources: ['diagnostic'],
      });
    }
  });

  (baselineRecs || []).forEach(item => {
    if (!isTaskCompatibleWithVehicle(item.title, vehicleProfile)) return;
    const key = normalizeKey(item.title);
    if (mergedMap.has(key)) {
      // DUAL SOURCE MATCH: Preserve both diagnostic trigger and scheduled service
      const existing = mergedMap.get(key);
      mergedMap.set(key, {
        ...item,
        ...existing,
        isDualSource: true,
        sources: ['diagnostic', 'scheduled'],
        source: 'diagnostic',
        source_label: 'Diagnostic Follow-up',
        why_suggested: `Your previous diagnosis mentioned "${existing.relatedProblem || existing.problem || 'recent issue'}". Also recommended by routine service schedule.`,
        timing: existing.timing || existing.when_due || item.timing || 'Confirm using owner manual and current component condition',
      });
    } else {
      const sortOrder = item.priority === 'Important' ? 4 : 5;
      mergedMap.set(key, {
        ...item,
        type: 'preventive',
        source: 'scheduled',
        source_label: 'Scheduled Maintenance',
        sources: ['scheduled'],
        why_suggested: item.why_suggested || GENERAL_GUIDE_NOTE,
        timing: item.timing || 'Last service date unknown — check your records',
        sortOrder,
      });
    }
  });

  const mergedList = Array.from(mergedMap.values());

  mergedList.sort((a, b) => {
    const orderA = a.sortOrder !== undefined ? a.sortOrder : 3;
    const orderB = b.sortOrder !== undefined ? b.sortOrder : 3;
    return orderA - orderB;
  });

  return mergedList;
};

/**
 * Return health indicator color based on health percentage (higher health = better color).
 */
export const getHealthBarColor = (healthPercentage, theme) => {
  const score = Number(healthPercentage);
  if (!Number.isFinite(score)) {
    return theme?.success || '#32D583';
  }
  if (score >= 90) {
    return '#10B981';
  }
  if (score >= 80) {
    return '#32D583';
  }
  if (score >= 70) {
    return '#84CC16';
  }
  if (score >= 60) {
    return '#F5B942';
  }
  if (score >= 40) {
    return '#FF7337';
  }
  return '#EF4444';
};

/**
 * Master category configuration mapping
 */
export const CATEGORY_CONFIG = {
  engine_oil: {
    id: 'engine_oil',
    name: 'Engine & Oil',
    icon: 'build',
  },
  brakes: {
    id: 'brakes',
    name: 'Brakes',
    icon: 'do-not-step',
  },
  battery_electrical: {
    id: 'battery_electrical',
    name: 'Battery & Electrical',
    icon: 'battery-full',
  },
  tires_wheels: {
    id: 'tires_wheels',
    name: 'Tires & Wheels',
    icon: 'tire-repair',
  },
  chain_drive: {
    id: 'chain_drive',
    name: 'Chain & Drive',
    icon: 'settings',
  },
  fluids: {
    id: 'fluids',
    name: 'Fluids',
    icon: 'opacity',
  },
  cooling_system: {
    id: 'cooling_system',
    name: 'Cooling System',
    icon: 'ac-unit',
  },
  lights: {
    id: 'lights',
    name: 'Lights & Electrical',
    icon: 'lightbulb-outline',
  },
  gears_drivetrain: {
    id: 'gears_drivetrain',
    name: 'Gears & Drivetrain',
    icon: 'settings',
  },
  bearings: {
    id: 'bearings',
    name: 'Bearings & Hubs',
    icon: 'radio-button-checked',
  },
  suspension: {
    id: 'suspension',
    name: 'Suspension & Steering',
    icon: 'tune',
  },
  exhaust: {
    id: 'exhaust',
    name: 'Exhaust & Emissions',
    icon: 'cloud',
  },
  fuel_system: {
    id: 'fuel_system',
    name: 'Fuel System',
    icon: 'local-gas-station',
  },
  transmission: {
    id: 'transmission',
    name: 'Transmission & Clutch',
    icon: 'settings-applications',
  },
  general: {
    id: 'general',
    name: 'General Maintenance',
    icon: 'directions-car',
  },
};

/**
 * Map item to a vehicle-specific category object dynamically based on diagnostic data and vehicle profile.
 */
export const getCategoryFromDiagnosticItem = (item, vehicleProfile) => {
  if (!item) return { id: 'general', name: 'General', icon: 'directions-car' };

  const normalizedType = resolveVehicleTypeString(vehicleProfile).toLowerCase();
  const rawCategory = `${item.category || ''}`.toLowerCase().trim();
  const text = `${item.title || ''} ${item.category || ''} ${item.description || ''} ${item.relatedProblem || ''}`.toLowerCase();

  const isMotorcycle = normalizedType.includes('moto') || normalizedType.includes('motor') || normalizedType.includes('scooter');
  const isBicycle = !isMotorcycle && (normalizedType.includes('bike') || normalizedType.includes('bicycle') || normalizedType.includes('cycle'));

  // ELECTRICAL / BATTERY (Invalid for bicycles)
  if (!isBicycle && (rawCategory.includes('battery') || rawCategory.includes('electrical') || PART.electrical.test(text))) {
    return { id: 'electrical', name: 'Electrical', icon: 'battery-alert' };
  }

  // BRAKES
  if (rawCategory.includes('brake') || PART.brake.test(text) || /\bgrinding\b|\bstopping\b/.test(text)) {
    return { id: 'brakes', name: 'Brakes', icon: 'do-not-step' };
  }

  // TIRES & WHEELS
  if (rawCategory.includes('tire') || rawCategory.includes('wheel') || PART.tire.test(text)) {
    return { id: 'tires_wheels', name: 'Tires & Wheels', icon: 'tire-repair' };
  }

  // CHAIN & DRIVE (Motorcycle or Bicycle)
  if (rawCategory.includes('chain') || ((isMotorcycle || isBicycle || !/\bbelt\b/.test(text)) && PART.chain.test(text))) {
    return { id: 'chain_drive', name: 'Chain & Drive', icon: 'settings' };
  }

  // ENGINE & OIL (Invalid for bicycles)
  if (!isBicycle && (rawCategory.includes('engine') || /\boil\b/.test(rawCategory) || PART.engine.test(text))) {
    return { id: 'engine_oil', name: 'Engine & Oil', icon: 'build' };
  }

  // COOLING SYSTEM (Invalid for bicycles)
  if (!isBicycle && (rawCategory.includes('cooling') || PART.cooling.test(text))) {
    return { id: 'cooling', name: 'Cooling System', icon: 'ac-unit' };
  }

  // FLUIDS (Invalid for bicycles)
  if (!isBicycle && (rawCategory.includes('fluid') || text.includes('transmission fluid') || text.includes('steering fluid') || text.includes('fluid'))) {
    return { id: 'fluids', name: 'Fluids', icon: 'opacity' };
  }

  // SUSPENSION
  if (rawCategory.includes('suspension') || /\bshocks?\b|\bstruts?\b|\bforks?\b/.test(text) || text.includes('suspension') || text.includes('steering')) {
    return { id: 'suspension', name: 'Suspension', icon: 'tune' };
  }

  // EXHAUST (Invalid for bicycles)
  if (!isBicycle && (rawCategory.includes('exhaust') || text.includes('muffler') || text.includes('exhaust') || text.includes('catalytic') || text.includes('emission'))) {
    return { id: 'exhaust', name: 'Exhaust', icon: 'cloud' };
  }

  // GEARS & DRIVETRAIN
  if (rawCategory.includes('gear') || /\bgears?\b/.test(text) || text.includes('derailleur') || text.includes('drivetrain') || text.includes('shifter')) {
    return { id: 'gears_drivetrain', name: 'Gears & Drivetrain', icon: 'settings' };
  }

  // BEARINGS & HUBS
  if (rawCategory.includes('bearing') || text.includes('bearing') || /\bhubs?\b/.test(text)) {
    return { id: 'bearings', name: 'Bearings & Hubs', icon: 'radio-button-checked' };
  }

  // LIGHTS & ELECTRICAL (Invalid for bicycles)
  if (!isBicycle && (rawCategory.includes('light') || PART.lights.test(text))) {
    return { id: 'lights', name: 'Lights & Electrical', icon: 'lightbulb-outline' };
  }

  // Dynamic fallback for custom category strings returned by AI
  if (rawCategory && rawCategory !== 'diagnostic' && rawCategory !== 'maintenance' && rawCategory !== 'safety' && rawCategory !== 'visibility') {
    const slug = rawCategory.replace(/[^a-z0-9]/g, '_');
    const name = item.category.charAt(0).toUpperCase() + item.category.slice(1);
    return { id: slug, name, icon: 'build' };
  }

  return { id: 'general', name: 'General', icon: isBicycle ? 'directions-bike' : isMotorcycle ? 'motorcycle' : 'directions-car' };
};

/**
 * Map item to a category ID dynamically.
 */
export const mapItemToCategoryId = (item, vehicleProfile) => {
  const catObj = getCategoryFromDiagnosticItem(item, vehicleProfile);
  return catObj.id;
};

/**
 * Get dynamic category list based on vehicle profile AND AI recommendations.
 */
export const getVehicleMaintenanceCategories = (vehicleProfile, recommendations = []) => {
  const normalizedType = resolveVehicleTypeString(vehicleProfile).toLowerCase();

  let baseCategoryIds = [];

  const isMotorcycle = normalizedType.includes('moto') || normalizedType.includes('motor') || normalizedType.includes('scooter');
  const isBicycle = !isMotorcycle && (normalizedType.includes('bike') || normalizedType.includes('bicycle') || normalizedType.includes('cycle'));

  // BICYCLE / BIKE
  if (isBicycle) {
    baseCategoryIds = [
      'brakes',
      'tires_wheels',
      'chain_drive',
      'gears_drivetrain',
      'bearings',
      'general',
    ];
  } else if (isMotorcycle) {
    // MOTORCYCLE / SCOOTER
    baseCategoryIds = [
      'engine_oil',
      'brakes',
      'electrical',
      'tires_wheels',
      'chain_drive',
      'fluids',
      'lights',
      'general',
    ];
  } else {
    // CAR / TRUCK / DEFAULT
    baseCategoryIds = [
      'engine_oil',
      'brakes',
      'electrical',
      'tires_wheels',
      'fluids',
      'cooling',
      'lights',
      'general',
    ];
  }

  const categorySet = new Set(baseCategoryIds);

  // Dynamically inject any additional AI-discovered categories present in recommendations!
  (recommendations || []).forEach(item => {
    const catId = mapItemToCategoryId(item, vehicleProfile);
    if (catId && catId !== 'general') {
      categorySet.add(catId);
    }
  });

  return Array.from(categorySet).map(id => {
    const aliasId =
      id === 'electrical'
        ? 'battery_electrical'
        : id === 'cooling'
        ? 'cooling_system'
        : id;
    if (CATEGORY_CONFIG[aliasId]) {
      return { ...CATEGORY_CONFIG[aliasId], id };
    }
    return {
      id,
      name: id.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()),
      icon: 'build',
    };
  });
};

/**
 * Guarantee a structured step-by-step guide object for any recommendation item.
 */
export const ensureRecommendationGuide = (item, vehicleProfile) => {
  if (!item) return null;

  if (item.guide && Array.isArray(item.guide.steps) && item.guide.steps.length > 0) {
    return item.guide;
  }

  const rec = item.diagnosticRecord || item.raw || item || {};
  const rawDiagSteps = rec.troubleshooting_steps || rec.troubleshootingSteps || item.troubleshooting_steps || item.steps;
  if (Array.isArray(rawDiagSteps) && rawDiagSteps.length > 0) {
    return {
      difficulty: item.skill_level || 'Moderate',
      estimatedTime: '15-25 minutes',
      whyItMatters:
        item.why_it_matters ||
        item.description ||
        item.reason ||
        'Resolving this diagnostic finding early prevents component wear and secondary mechanical damage.',
      tools: ['Protective gloves', 'Flashlight', 'Standard hand tools'],
      safetyNotes: [
        'Turn off vehicle ignition and allow engine components to cool before inspection.',
        'Wear eye protection and protective gloves.',
      ],
      steps: rawDiagSteps.map((s, idx) => ({
        number: idx + 1,
        title: typeof s === 'string' ? `Step ${idx + 1}` : (s.title || `Step ${idx + 1}`),
        instructions: typeof s === 'string' ? s : (s.instructions || s.step || s.text || ''),
        check: typeof s === 'object' && s.check ? s.check : 'Inspect and confirm the component state before continuing.',
      })),
      completionCheck: {
        title: 'Diagnostic Verification',
        instructions: item.completion_check || 'Test vehicle and verify if the reported symptoms or diagnostic alert have subsided.',
      },
      outcomes: {
        success: 'Diagnostic issue has been verified and resolved.',
        failure: item.warning_signs || 'Issue persists; professional technician diagnosis is recommended.',
      },
    };
  }

  const titleText = `${item.title || ''}`.toLowerCase();
  const problemText = `${item.relatedProblem || ''}`.toLowerCase();
  const vehicleType = resolveVehicleTypeString(vehicleProfile).toLowerCase();

  const isBicycle = vehicleType.includes('bike') || vehicleType.includes('bicycle');
  const isMotorcycle = vehicleType.includes('moto') || vehicleType.includes('motor') || vehicleType.includes('scooter');

  // BATTERY / ELECTRICAL GUIDE
  if (titleText.includes('battery') || problemText.includes('starting') || problemText.includes('click')) {
    return {
      difficulty: 'Easy',
      estimatedTime: '10-15 minutes',
      whyItMatters:
        'Loose, corroded, or weak battery connections restrict electrical current flow and can cause clicking sounds, slow starting, or complete electrical failure.',
      tools: ['Protective gloves', 'Clean cloth', 'Wire brush or terminal cleaner', '10mm wrench or socket set'],
      safetyNotes: [
        'Turn the ignition switch completely OFF before touching electrical components.',
        'Keep metal wrenches away from contacting both battery terminals simultaneously.',
        'Wear protective gloves and eye protection if corrosion is present.',
      ],
      steps: [
        {
          number: 1,
          title: 'Turn Off Ignition & Ensure Safety',
          instructions: isMotorcycle
            ? 'Park the motorcycle on its center stand on flat ground and turn the ignition switch completely OFF.'
            : 'Park the vehicle on flat ground, engage the parking brake, and turn the ignition switch completely OFF.',
          check: 'The instrument panel, headlights, and all electrical accessories must be completely off.',
        },
        {
          number: 2,
          title: `Locate ${isMotorcycle ? 'Motorcycle' : 'Vehicle'} Battery`,
          instructions: isMotorcycle
            ? 'Find the battery compartment, usually located under the seat or behind the side fairing panel.'
            : 'Open the hood and locate the vehicle battery in the engine compartment.',
          check: 'You should see the battery casing with red positive (+) and black negative (-) terminal covers.',
        },
        {
          number: 3,
          title: 'Inspect Terminal Connections for Corrosion',
          instructions: 'Remove terminal covers and check for white/blue powder buildup, corrosion, or loose clamp bolts.',
          warning: 'Do not touch heavy battery acid corrosion with bare hands.',
          check: 'Verify if terminal clamps wiggle easily by hand.',
        },
        {
          number: 4,
          title: 'Clean & Tighten Terminal Clamps',
          instructions: 'Use a wire brush to scrub off corrosion. Use a 10mm wrench to securely tighten the terminal bolts.',
          check: 'Both terminal clamps should be firmly fixed to the battery posts without any movement.',
        },
        {
          number: 5,
          title: 'Reinstall Covers & Test Electrical System',
          instructions: 'Replace protective rubber covers onto terminals. Turn key to ON and attempt to start the vehicle.',
          check: 'The vehicle engine should crank smoothly without clicking sounds.',
        },
      ],
      completionCheck: {
        title: 'Test Vehicle Start',
        instructions: 'Turn ignition ON and verify that all electrical components operate normally.',
      },
      outcomes: {
        success: 'Vehicle started smoothly and electrical issue is resolved.',
        failure: 'Issue persists; battery testing or starter relay replacement may be required.',
      },
    };
  }

  // BRAKES GUIDE
  if (titleText.includes('brake') || problemText.includes('braking') || problemText.includes('grinding')) {
    return {
      difficulty: 'Medium',
      estimatedTime: '15-20 minutes',
      whyItMatters:
        'Worn brake pads or loose calipers reduce braking efficiency, increase stopping distance, and can cause permanent rotor damage.',
      tools: ['Flashlight', 'Measuring gauge / ruler', 'Protective gloves', 'Clean rag'],
      safetyNotes: [
        'Ensure the vehicle is fully parked and stable before inspecting brakes.',
        'Never touch brake components immediately after riding/driving as they get extremely hot.',
      ],
      steps: [
        {
          number: 1,
          title: 'Park Vehicle on Stable Ground',
          instructions: 'Park on a level surface, turn off the engine, and allow brake components to cool down.',
          check: 'Rotors and calipers must be cool to the touch.',
        },
        {
          number: 2,
          title: 'Visually Inspect Brake Pad Friction Material',
          instructions: 'Shine a flashlight through the caliper assembly to observe the remaining brake pad thickness.',
          check: 'Friction material should be greater than 3mm thickness. Less than 2mm requires immediate pad replacement.',
        },
        {
          number: 3,
          title: 'Inspect Rotor Surface for Grooves',
          instructions: 'Look closely at the metallic brake rotor surface for deep scores, rust, or uneven wear ridges.',
          warning: 'Deep scoring indicates metal-to-metal contact requiring rotor resurfacing or replacement.',
          check: 'Rotor surface should appear relatively smooth.',
        },
        {
          number: 4,
          title: 'Test Brake Lever / Pedal Firmness',
          instructions: isBicycle || isMotorcycle
            ? 'Squeeze the handlebar brake levers firmly and observe lever travel and resistance.'
            : 'Depress the brake pedal firmly and verify pedal feel.',
          check: 'Brake feel should be firm and responsive, not spongy or soft.',
        },
      ],
      completionCheck: {
        title: 'Perform Low-Speed Brake Test',
        instructions: 'Test brakes at very low speed in a safe parking area.',
      },
      outcomes: {
        success: 'Brakes respond firmly with no noise.',
        failure: 'Brakes feel soft or produce grinding noise; professional service recommended.',
      },
    };
  }

  // TIRES GUIDE
  if (PART.tire.test(titleText) || PART.tire.test(problemText)) {
    return {
      difficulty: 'Easy',
      estimatedTime: '5-10 minutes',
      whyItMatters:
        'Correct tire pressure ensures optimal traction, extends tread life, improves fuel efficiency, and prevents sudden tire blowouts.',
      tools: ['Tire pressure gauge', 'Air pump / inflator'],
      safetyNotes: [
        'Check tire pressure when tires are cold for accurate readings.',
        'Do not inflate beyond maximum PSI stamped on tire sidewall.',
      ],
      steps: [
        {
          number: 1,
          title: 'Locate Recommended PSI Rating',
          // The sidewall number is the tire's limit; only bicycle tires print the range to ride at.
          instructions: isBicycle
            ? 'Read the PSI range printed on the tire sidewall and stay inside that range.'
            : isMotorcycle
            ? "Find the recommended PSI in the owner's manual or on the sticker near the chain guard, swingarm, or under the seat. Do not use the number on the tire sidewall: that is the maximum."
            : 'Check the tire information placard on the driver-side door jamb for front/rear cold tire pressures.',
          check: 'Note the exact PSI number (e.g. 33 PSI).',
        },
        {
          number: 2,
          title: 'Unscrew Valve Cap & Attach Pressure Gauge',
          instructions: 'Remove the dust cap on the wheel valve stem and press the pressure gauge firmly onto the valve.',
          check: 'Read the gauge measurement and compare with the recommended PSI.',
        },
        {
          number: 3,
          title: 'Adjust Inflation as Necessary',
          instructions: 'Add compressed air using an inflator if pressure is low, or press the valve core briefly to release air if over-inflated.',
          check: 'Re-measure until reading matches target PSI.',
        },
        {
          number: 4,
          title: 'Re-install Valve Caps & Inspect Tread Surface',
          instructions: 'Screw dust caps back tightly. Inspect tread pattern for embedded nails, cracks, or excessive wear.',
          check: 'Ensure valve caps are secure on all tires.',
        },
      ],
      completionCheck: {
        title: 'Verify All Tires',
        instructions: 'Confirm all tires match recommended pressure specifications.',
      },
      outcomes: {
        success: 'Tire pressures are set to specification.',
        failure: 'Tire continues to lose pressure; puncture repair required.',
      },
    };
  }

  // CHAIN & DRIVE GUIDE (Motorcycle or Bicycle)
  if (titleText.includes('chain') || problemText.includes('chain')) {
    return {
      difficulty: 'Easy',
      estimatedTime: '10-15 minutes',
      whyItMatters:
        'A clean, properly lubricated chain ensures smooth power transfer, reduces shifting effort, and prevents chain snap or derailment.',
      tools: ['Chain lubricant spray', 'Degreaser / rag', 'Nylon chain brush'],
      safetyNotes: [
        'Keep fingers completely clear of moving sprockets and gears.',
        'Never clean chain with the engine running or in gear.',
      ],
      steps: [
        {
          number: 1,
          title: 'Position Vehicle for Inspection',
          instructions: 'Place motorcycle or bicycle on its center stand or kickstand on level ground with engine switched off.',
          check: 'Rear wheel should rotate freely by hand.',
        },
        {
          number: 2,
          title: 'Clean Dirt and Old Grease from Chain',
          instructions: 'Apply chain cleaner or degreaser and scrub chain links with a nylon brush. Wipe dry with a clean cloth.',
          check: 'Remove grit, road dirt, and caked grease.',
        },
        {
          number: 3,
          title: 'Inspect Chain Slack & Sprocket Teeth',
          instructions: 'Push chain midway between sprockets to measure vertical slack. Inspect sprocket teeth for hooking or wear.',
          check: 'Chain slack should be within 25-35mm.',
        },
        {
          number: 4,
          title: 'Apply Fresh Chain Lubricant',
          instructions: 'Slowly rotate the rear wheel by hand while spraying lubricant evenly along the inside row of chain rollers.',
          check: 'All chain links should have a light, uniform coat of lubricant.',
        },
      ],
      completionCheck: {
        title: 'Test Drivetrain Operation',
        instructions: 'Rotate rear wheel manually to verify smooth, quiet movement.',
      },
      outcomes: {
        success: 'Chain operates smoothly without noise.',
        failure: 'Chain remains noisy or loose; tension adjustment required.',
      },
    };
  }

  // GENERAL DEFAULT GUIDE
  const partName = `${item.title || 'component'}`.replace(/^(?:check|inspect|verify|clean|replace|monitor)\s+(?:the\s+)?/i, '').toLowerCase();
  return {
    difficulty: 'Easy',
    estimatedTime: '10-15 minutes',
    whyItMatters: `Regular checks of the ${partName} help prevent unexpected failures and keep you safe.`,
    tools: ['Flashlight', 'Protective gloves', 'Basic tool set'],
    safetyNotes: [
      'Ensure vehicle engine is turned OFF before performing inspections.',
      'Allow hot engine or brake components to cool down.',
    ],
    steps: [
      {
        number: 1,
        title: 'Prepare Vehicle and Workspace',
        instructions: `Park your ${vehicleType || 'vehicle'} on flat, stable ground. Ensure ignition is switched OFF.`,
        check: 'Vehicle should be secure and motionless.',
      },
      {
        number: 2,
        title: item.title || 'Inspect the component',
        instructions: `Look at the ${partName} for signs of wear, looseness, fluid leaks, or damage.`,
        check: 'Verify all mountings and connections are intact.',
      },
      {
        number: 3,
        title: 'Perform Cleaning or Required Adjustment',
        instructions: `Follow recommended maintenance procedures to clean, adjust, or service the ${partName}.`,
        check: 'Ensure all fasteners are properly tightened.',
      },
      {
        number: 4,
        title: 'Final Operation Verification',
        instructions: 'Turn vehicle ON and perform a brief functional check to confirm proper operation.',
        check: 'Component should function without abnormal noise or warning indicators.',
      },
    ],
    completionCheck: {
      title: 'Functional Check',
      instructions: 'Verify component operates as expected.',
    },
    outcomes: {
      success: 'Inspection completed successfully.',
      failure: 'Further service or repair may be required.',
    },
  };
};
