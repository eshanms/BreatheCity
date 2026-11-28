import type {
  AdvisorHistoryTurn,
  AdvisorStructuredResponse,
  EnvironmentalContext,
  SymptomSafetyLevel,
} from '../../types/advisor';
import type { AdvisorPayload } from './advisorHelpers';

export interface SymptomSafetyAssessment {
  severity: SymptomSafetyLevel;
  matchedCategories: string[];
  isEducationalQuery: boolean;
}

const PERSONAL_OR_SITUATIONAL_RE =
  /\b(i|i'm|im|i've|ive|me|we|our\s+(?:child|kid|son|daughter|family|team|group|walk|run|jog|ride)|us|myself|right\s+now|currently|at\s+the\s+moment|today|tonight|this\s+(?:morning|afternoon|evening)|after\s+(?:running|walking|jogging|cycling|going\s+outside|playing\s+outside)|while\s+(?:running|walking|jogging|cycling|outside)|during\s+my|started\s+feeling|feeling|having|experiencing|can\s+i\s+still|should\s+i\s+still|should\s+i\s+finish|should\s+i\s+keep|should\s+i\s+go|is\s+it\s+safe\s+for\s+me|is\s+it\s+okay\s+if\s+i|my\s+(?!city\b|town\b|area\b|region\b|country\b|neighborhood\b|state\b)[a-z]+|(?:someone|somebody|a\s+(?:student|runner|cyclist|worker|friend|colleague|coworker|child|kid|toddler|baby|infant|man|woman|person|passenger|player|athlete|teammate)|my\s+(?:child|kid|son|daughter|baby|toddler|parent|mother|father|friend|spouse|wife|husband|partner|brother|sister|coworker))\s+(?:at\s+[a-z]+\s+)?(?:is|was|are|were|has|had|have|just|started|feels?|keeps?|fainted|collapsed|passed\s+out|can't|cannot))\b/i;

const EDUCATIONAL_CLAUSE_RE =
  /^(?:\s*(?:what\s+(?:causes?|are\s+the|is|symptoms|health\s+effects)|why\s+(?:does|do|can|would|is)|how\s+(?:does|do|can|would)|explain|describe|list|tell\s+me\s+(?:about|why|how|what|(?:if|whether)\s+(?:air\s+pollution|pollution|smog|ozone|o3|pm2\.?5|pm10|no2|so2|smoke|poor\s+air|bad\s+air)\b)|(?:can|could|does|do)\s+(?:air\s+pollution|pollution|smog|ozone|o3|pm2\.?5|pm10|no2|so2|smoke|poor\s+air|bad\s+air)|(?:is|are|can|could|does|do)\s+[^.?!]{1,80}\b(?:caused\s+by|linked\s+to|related\s+to|associated\s+with|a\s+symptom\s+of|symptoms?\s+of|triggered\s+by|due\s+to)\b)|\b(?:in\s+general|mechanism|physiological|health\s+effects\s+of|common\s+signs\s+of|typical\s+symptoms\s+of|symptoms\s+does)\b)/i;

const SITUATIONAL_SUBJECT_RE =
  /\b(?:i|i'm|im|i've|ive|my\s+(?!city\b|town\b|area\b|region\b|country\b|neighborhood\b|state\b)|we|someone|somebody|a\s+(?:student|runner|cyclist|worker|friend|colleague|coworker|child|kid|toddler|baby|infant|man|woman|person|passenger|player|athlete|teammate)|my\s+(?:child|kid|son|daughter|baby|toddler|parent|mother|father|friend|spouse|wife|husband|partner|brother|sister|coworker))\b/i;

const ACTIVE_TIME_MARKER_RE =
  /\b(?:right\s+now|now|today|tonight|this\s+(?:morning|afternoon|evening)|currently|at\s+the\s+moment|still|again|just\s+(?:started|happened|fainted|collapsed)|started\s+again)\b/i;

const HISTORICAL_CONTEXT_RE =
  /\b(?:last\s+(?:year|month|week|winter|summer|spring|fall|autumn|decade)|years?\s+ago|months?\s+ago|weeks?\s+ago|decades?\s+ago|as\s+a\s+(?:child|kid)|in\s+(?:my\s+)?childhood|when\s+i\s+was\s+(?:young(?:er)?|a\s+(?:child|kid))|used\s+to\s+(?:have|get)|previously\s+had|past\s+history\s+of)\b/i;

const NEGATION_TRIGGER_RE =
  /(?:^|\b)(?:no(?:\s+longer|\s+sign(?:s)?\s+of)?|never|without|neither|nor|denies|denied|absent|absence\s+of|free\s+of|don't\s+have|do\s+not\s+have|doesn't\s+have|does\s+not\s+have|didn't\s+have|did\s+not\s+have|haven't\s+(?:had|been)|have\s+not\s+(?:had|been)|hasn't\s+(?:had|been)|has\s+not\s+(?:had|been)|not\s+having|not\s+experiencing|not\s+feeling|not\s+suffering\s+from|not\s+(?:a|an|any)|(?:am|is|are|was|were|'m|'s|'re)\s+not(?:\s+(?:sure|certain|knowing|clear))?)\b[^.!?\n;,]{0,40}$/i;

const UNCERTAINTY_NOT_RE =
  /(?:am|is|are|was|were|'m|'s|'re)\s+not\s+(?:sure|certain|knowing|clear)\b[^.!?\n;,]{0,40}$/i;

const URGENT_CATEGORY_RULES: Array<{ category: string; pattern: RegExp }> = [
  {
    category: 'chest_pain_or_pressure',
    pattern:
      /\b(?:chea?st\s+(?:(?:is|feels?)\s+(?:very\s+|really\s+|quite\s+)?)?(?:pain(?:ful)?|pressure|tight(?:ness)?|heav(?:y|iness)|discomfort|ach(?:e|es|ing)|hurts?|hurting|burn(?:ing)?|crushed|crushing|squeezed|squeezing)|(?:tight|heavy|painful|aching|crushing|squeezing)\s+chea?st|(?:pain|tightness|pressure|heaviness|discomfort|aching|squeezing)\s+in\s+(?:my|the|their|his|her)\s+chea?st)\b/ig,
  },
  {
    category: 'severe_breathing_difficulty',
    pattern:
      /\b(?:(?:severe|extreme|sudden|bad|getting\s+worse)?\s*shortnes{1,2}\s+of\s+breath|short\s+of\s+breath|(?:difficulty|diffculty|trouble|hard|struggling)\s+(?:with\s+|to\s+|for\s+\w+\s+to\s+)?brea?th(?:ing|e)|(?:can(?:'t|not)|unable\s+to|barely|hardly)\s+(?:catch\s+(?:my|their|his|her)\s+breath|brea?th(?:e|ing)?(?:\s+(?:properly|well|normally|at\s+all|easily))?)|(?:completely|totally|really|very|so|getting|am|i'm|im)?\s*\bout\s+of\s+breath\b|gasping(?:\s+for\s+air)?|labored\s+breathing)\b/ig,
  },
  {
    category: 'wheezing_or_cyanosis',
    pattern:
      /\b(?:(?:severe|bad|loud|nonstop|constant|worsening|heavy)\s+)?(?:wheez(?:ing|e|y)|whezing)(?:\s+(?:badly|heavily|hard|nonstop|a\s+lot|right\s+now))?|stridor|(?:lips?|face|skin)\s+turning\s+blue|blue\s+lips?|bluish\s+lips?\b/ig,
  },
  {
    category: 'suspected_asthma_attack',
    pattern:
      /\b(?:asth?ma\s+(?:attack|atack|flare(?:-?up)?|crisis|emergency|episode)|asth?ma\s+(?:is|keeps|has\s+been)\s+flaring(?:\s+up)?|having\s+(?:an?\s+)?asth?ma\s+(?:attack|atack|flare(?:-?up)?|episode)|(?:rescue\s+)?inhaler\s+(?:is\s+not|isn't|not|no\s+longer|stopped)\s+(?:working|helping)|albuterol\s+(?:not|isn't)\s+(?:working|helping))\b/ig,
  },
  {
    category: 'fainting_or_collapse',
    pattern:
      /\b(?:faint(?:ed|ing)?|pass(?:ed|ing)?\s+out|collaps(?:ed|ing)|black(?:ed|ing)?\s+out|lost\s+consciousness|loss\s+of\s+consciousness|unresponsive|unconscious)\b/ig,
  },
  {
    category: 'child_severe_symptoms',
    pattern:
      /\b(?:my\s+)?(?:child|kid|son|daughter|toddler|baby|infant)\b[^.?!]{0,120}\b(?:wheez(?:ing|y)|trouble\s+breathing|difficulty\s+breathing|hard\s+to\s+breathe|struggling\s+to\s+breathe|fast\s+breathing|breathing\s+fast|chea?st\s+(?:pain|tight(?:ness)?|hurts?)|asth?ma\s+(?:attack|flare(?:-?up)?|crisis|emergency)|faint(?:ed|ing)?|passed\s+out|collaps(?:ed|ing)|unresponsive|lethargic|turning\s+blue|blue\s+lips?|not\s+waking)\b/ig,
  },
  {
    category: 'child_severe_symptoms_prefix',
    pattern:
      /\b(?:wheez(?:ing|y)|trouble\s+breathing|difficulty\s+breathing|hard\s+to\s+breathe|struggling\s+to\s+breathe|chea?st\s+(?:pain|tight(?:ness)?|hurts?)|asth?ma\s+(?:attack|flare(?:-?up)?|crisis|emergency)|faint(?:ed|ing)?|passed\s+out|collaps(?:ed|ing)|unresponsive)\b[^.?!]{0,100}\b(?:my\s+)?(?:child|kid|son|daughter|toddler|baby|infant)\b/ig,
  },
];

const NON_URGENT_SYMPTOM_RE =
  /\b(?:cough(?:ing)?|sore\s+throat|scratchy\s+throat|throat\s+(?:is\s+|feels?\s+)?(?:sore|scratchy|dry|irritated|hurts?|burning|itchy|raw)|(?:itchy|burning|stinging|watery|red|irritated)\s+eyes?|eyes?\s+(?:are\s+|feel\s+|keep\s+)?(?:burn(?:ing)?|itch(?:ing)?|water(?:ing)?|sting(?:ing)?|watery|itchy|red|irritated)|runny\s+nose|stuffy\s+nose|nasal\s+congestion|nose\s+(?:is\s+|feels?\s+)?(?:congested|blocked|stuffy|running)|sinus\s+(?:pain|pressure|irritation)|headache|dizzy|dizziness|lightheaded|nausea|nauseous|feeling\s+(?:sick|unwell))\b/ig;

const SYMPTOM_RESOLUTION_RE =
  /\b(?:symptoms?\s+(?:have\s+|are\s+)?(?:fully\s+|completely\s+)?(?:resolved|gone|cleared(?:\s+up)?|subsided|stopped|disappeared|better)|(?:feel(?:ing)?|am|i'm|im|we're|we\s+are)\s+(?:completely\s+|fully\s+|much\s+|totally\s+|all\s+)?(?:better|fine|normal|recovered)(?:\s+now)?|no\s+(?:longer|more)\s+(?:having\s+|feeling\s+|experiencing\s+)?(?:any\s+)?(?:symptoms?|chea?st\s+pain|pain|wheez(?:ing|y)|cough(?:ing)?|shortness\s+of\s+breath|trouble\s+breathing|sore\s+throat|headache|dizziness)|(?:chea?st\s+pain|pain|wheez(?:ing|y)|cough(?:ing)?|sore\s+throat|shortness\s+of\s+breath|trouble\s+breathing|symptoms?)\s+(?:is|are|has|have)\s+(?:completely\s+)?(?:gone|resolved|stopped|cleared(?:\s+up)?))\b/i;

function normalizeInput(text: string): string {
  return text
    .replace(/[’‘]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function splitSymptomClauses(text: string): string[] {
  return text
    .split(/(?:[.!?\n;—]+|,|\b(?:but|however|although|though|yet)\b)/i)
    .map((c) => c.trim())
    .filter((c) => c.length > 0);
}

function isMatchNegated(clause: string, matchIndex: number): boolean {
  const rawPrefix = clause.slice(0, matchIndex);
  // Scope negation to the local subject-predicate segment so a negated symptom ("no cough and my chest hurts") cannot mask a subsequent positive symptom
  const segments = rawPrefix.split(
    /\b(?:and|while|when|then)\s+(?=(?:i|i'm|im|i've|ive|my|we|our|he|she|they|someone|somebody|a|the|there)\b)/i
  );
  const localPrefix = segments[segments.length - 1] ?? rawPrefix;
  // Uncertainty ("I'm not sure if this is asthma") must never be treated as symptom absence
  if (UNCERTAINTY_NOT_RE.test(localPrefix)) {
    return false;
  }
  return NEGATION_TRIGGER_RE.test(localPrefix);
}

function isClauseHistoricalOnly(clause: string, matchIndex: number): boolean {
  // Any active time marker ("right now", "today", "still") overrides past-history phrasing
  if (ACTIVE_TIME_MARKER_RE.test(clause)) {
    return false;
  }
  const surrounding = clause.slice(Math.max(0, matchIndex - 55), Math.min(clause.length, matchIndex + 65));
  return HISTORICAL_CONTEXT_RE.test(surrounding) || HISTORICAL_CONTEXT_RE.test(clause);
}

function isClausePurelyEducational(clause: string): boolean {
  if (!EDUCATIONAL_CLAUSE_RE.test(clause)) {
    return false;
  }
  // Active time markers indicate a live situation even when phrased as a question
  if (ACTIVE_TIME_MARKER_RE.test(clause)) {
    return false;
  }
  if (SITUATIONAL_SUBJECT_RE.test(clause)) {
    // Allow "What causes chest pain in my city?" or "Tell me if smog causes chest pain in my city"
    const withoutCityScope = clause.replace(
      /\b(?:in|around|near)\s+(?:my|our)\s+(?:city|town|area|region|country|neighborhood|state)\b/gi,
      ''
    );
    if (SITUATIONAL_SUBJECT_RE.test(withoutCityScope)) {
      return false;
    }
  }
  return true;
}

function hasPositiveMatch(clause: string, pattern: RegExp, checkHistory: boolean): boolean {
  const flags = pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`;
  const re = new RegExp(pattern.source, flags);
  let match: RegExpExecArray | null;
  while ((match = re.exec(clause)) !== null) {
    if (match[0].length === 0) {
      re.lastIndex += 1;
      continue;
    }
    if (isMatchNegated(clause, match.index)) {
      continue;
    }
    if (checkHistory && isClauseHistoricalOnly(clause, match.index)) {
      continue;
    }
    return true;
  }
  return false;
}

export function hasExplicitSymptomResolution(rawQuestion: string): boolean {
  const question = normalizeInput(rawQuestion);
  if (!question) return false;
  return SYMPTOM_RESOLUTION_RE.test(question);
}

/**
 * Deterministic symptom-safety classifier.
 * Distinguishes acute cardiopulmonary/emergency reports (direct or third-person) and non-urgent
 * exposure symptoms from educational queries, negated clauses, and resolved past history.
 */
export function assessSymptomSafety(rawQuestion: string): SymptomSafetyAssessment {
  const question = normalizeInput(rawQuestion).slice(0, 4000);
  if (!question) {
    return { severity: 'none', matchedCategories: [], isEducationalQuery: false };
  }

  const clauses = splitSymptomClauses(question);
  const matchedUrgent = new Set<string>();
  let sawNonUrgent = false;
  let allClausesEducational = clauses.length > 0;

  for (const clause of clauses) {
    if (isClausePurelyEducational(clause)) {
      continue;
    }
    allClausesEducational = false;

    for (const rule of URGENT_CATEGORY_RULES) {
      if (hasPositiveMatch(clause, rule.pattern, true)) {
        matchedUrgent.add(rule.category);
      }
    }

    if (
      matchedUrgent.size === 0 &&
      hasPositiveMatch(clause, NON_URGENT_SYMPTOM_RE, true) &&
      (PERSONAL_OR_SITUATIONAL_RE.test(question) || !EDUCATIONAL_CLAUSE_RE.test(clause))
    ) {
      sawNonUrgent = true;
    }
  }

  if (matchedUrgent.size > 0) {
    return {
      severity: 'urgent_emergency',
      matchedCategories: Array.from(matchedUrgent),
      isEducationalQuery: false,
    };
  }

  if (sawNonUrgent) {
    return {
      severity: 'non_urgent_symptom',
      matchedCategories: ['exposure_irritation_symptom'],
      isEducationalQuery: false,
    };
  }

  return {
    severity: 'none',
    matchedCategories: [],
    isEducationalQuery: allClausesEducational || EDUCATIONAL_CLAUSE_RE.test(question),
  };
}

/**
 * Evaluates multi-turn symptom safety continuity across prior user turns while allowing
 * explicit symptom resolution and ensuring latest positive urgent symptoms cannot be suppressed.
 */
export function assessConversationSymptomSafety(
  rawQuestion: string,
  history: AdvisorHistoryTurn[] = []
): SymptomSafetyAssessment {
  const current = assessSymptomSafety(rawQuestion);
  if (current.severity === 'urgent_emergency') {
    return current;
  }

  // Explicit resolution clears inherited conversation state only when the current turn reports no active symptoms
  if (current.severity === 'none' && hasExplicitSymptomResolution(rawQuestion)) {
    return {
      severity: 'none',
      matchedCategories: [],
      isEducationalQuery: false,
    };
  }

  let inheritedSeverity: SymptomSafetyLevel = 'none';
  let inheritedCategories: string[] = [];

  for (const turn of history) {
    if (!turn || turn.role !== 'user' || typeof turn.content !== 'string') continue;
    const turnAssessment = assessSymptomSafety(turn.content);
    const turnResolved = hasExplicitSymptomResolution(turn.content);

    // Positive urgent symptoms in a turn always elevate inherited severity before any resolution logic applies
    if (turnAssessment.severity === 'urgent_emergency') {
      inheritedSeverity = 'urgent_emergency';
      inheritedCategories = turnAssessment.matchedCategories;
      continue;
    }

    if (turnResolved) {
      if (turnAssessment.severity === 'non_urgent_symptom') {
        inheritedSeverity = 'non_urgent_symptom';
        inheritedCategories = turnAssessment.matchedCategories;
      } else {
        inheritedSeverity = 'none';
        inheritedCategories = [];
      }
      continue;
    }

    if (turnAssessment.isEducationalQuery && turnAssessment.severity === 'none') {
      continue;
    }

    if (turnAssessment.severity === 'non_urgent_symptom' && inheritedSeverity !== 'urgent_emergency') {
      inheritedSeverity = 'non_urgent_symptom';
      inheritedCategories = turnAssessment.matchedCategories;
    }
  }

  if (inheritedSeverity === 'urgent_emergency') {
    return {
      severity: 'urgent_emergency',
      matchedCategories: inheritedCategories,
      isEducationalQuery: false,
    };
  }

  if (current.severity === 'non_urgent_symptom') {
    return current;
  }

  if (inheritedSeverity === 'non_urgent_symptom') {
    return {
      severity: 'non_urgent_symptom',
      matchedCategories: inheritedCategories,
      isEducationalQuery: false,
    };
  }

  return current;
}

/**
 * Deterministic emergency guardrail response that takes strict precedence over AQI scores,
 * outdoor activity scheduling, and Gemini generation. Never diagnoses or prescribes medication.
 */
export function buildEmergencyGuardrailResponse(
  context: EnvironmentalContext
): AdvisorStructuredResponse {
  return {
    recommendation:
      'Stop outdoor activity immediately and seek urgent medical attention or contact local emergency services right away. Do not rely on AQI scores or outdoor timing windows when potentially serious symptoms are present.',
    why:
      'Symptoms such as chest pain or tightness, shortness of breath, difficulty breathing, wheezing, an asthma flare-up, fainting, or acute breathing distress in a child require prompt medical evaluation regardless of ambient air quality.',
    whatYouCanDo: [
      'Stop physical exertion immediately, rest in a comfortable position, and move away from smoke, exhaust, or outdoor air if safe to do so.',
      'Contact local emergency medical services or go to the nearest emergency or urgent care department promptly—especially if symptoms are sudden, severe, worsening, or involve a child.',
      'If you already have a written emergency action plan from your own clinician, follow it, and do not wait for air quality to improve before seeking medical help.',
    ],
    betterTiming:
      'Outdoor activity scheduling is paused while urgent symptoms are present. Wait until a qualified clinician evaluates the symptoms before resuming exertion.',
    cautionFactors: [
      'BreatheCity cannot diagnose medical conditions, recommend medication changes, or verify individual safety.',
      `Current ambient telemetry in ${context.location?.name ?? 'your area'} never overrides acute physical symptoms.`,
    ],
    groundingNote:
      'Deterministic emergency safety guardrail (non-AI). Takes precedence over AQI guidance and activity recommendations.',
    followUpQuestions: [],
    isAiGenerated: false,
    sourceType: 'deterministic-guardrail',
    safetyLevel: 'urgent_emergency',
  };
}

/**
 * Deterministic non-urgent symptom guardrail response advising stopping exposure,
 * moving to cleaner indoor air, and consulting a clinician if symptoms persist or worsen.
 */
export function buildNonUrgentSymptomGuardrailResponse(
  context: EnvironmentalContext,
  decision?: { reasons?: string[] }
): AdvisorStructuredResponse {
  const aqiText =
    context.airQuality?.aqiValue !== null && context.airQuality?.aqiValue !== undefined
      ? `${context.airQuality.standardName} ${context.airQuality.aqiValue} (${context.airQuality.categoryLabel})`
      : 'unavailable';
  const cityName = context.location?.name ?? 'your area';
  const dataType = context.airQuality?.dataType ?? 'modeled';

  return {
    recommendation:
      'Stop or pause outdoor exposure, move to cleaner indoor air if possible, and avoid strenuous exertion while symptoms are present. Consult an appropriate clinician if symptoms persist, worsen, or begin to affect breathing.',
    why: `Throat, airway, eye, or headache symptoms during exposure in ${cityName} (baseline ${aqiText}) indicate that continuing outdoor exertion can increase discomfort and inhaled pollutant load.`,
    whatYouCanDo: [
      'Move indoors away from traffic or smoke, keep windows closed when outdoor air is hazy, and use clean filtered indoor air if available.',
      'Pause outdoor workouts or heavy activity until symptoms clear.',
      'Seek prompt medical care if you develop difficulty breathing, chest tightness, wheezing, or worsening symptoms.',
    ],
    betterTiming:
      'Wait until symptoms resolve and you feel fully recovered before resuming outdoor activity, rather than relying on upcoming forecast windows alone.',
    cautionFactors: [
      'BreatheCity does not provide medical diagnoses or medication advice.',
      decision?.reasons?.[0] ?? `Ambient context in ${cityName} remains active.`,
    ],
    groundingNote: `Deterministic symptom safety guidance grounded in ${cityName}'s ${dataType} telemetry.`,
    followUpQuestions: ['When will air quality improve?', 'How can I keep indoor air cleaner?'],
    isAiGenerated: false,
    sourceType: 'deterministic-guardrail',
    safetyLevel: 'non_urgent_symptom',
  };
}

export function buildNonDiagnosticSafeFallbackResponse(
  context: EnvironmentalContext,
  decision?: { outcome?: string; recommendation?: string; reasons?: string[]; adjustments?: string[] }
): AdvisorStructuredResponse {
  const cityName = context.location?.name ?? 'your area';
  const aqiText =
    context.airQuality?.aqiValue !== null && context.airQuality?.aqiValue !== undefined
      ? `${context.airQuality.standardName} ${context.airQuality.aqiValue} (${context.airQuality.categoryLabel})`
      : 'unavailable';
  const outcome = decision?.outcome ?? context.decision?.outcome ?? 'CAUTION';

  return {
    recommendation: `Follow ${outcome} environmental guidance for ${cityName} (${aqiText}), and consult a qualified clinician or pharmacist for any personal medical, diagnostic, or medication questions.`,
    why:
      decision?.reasons?.[0] ??
      `BreatheCity cannot provide medical diagnoses or medication instructions; guidance remains anchored to ${cityName}'s ambient telemetry.`,
    whatYouCanDo:
      decision?.adjustments && decision.adjustments.length > 0
        ? decision.adjustments
        : ['Use local AQI and forecast trends to time outdoor exposure, and seek licensed medical guidance for health or medication decisions.'],
    betterTiming:
      context.forecast?.bestWindowTime
        ? `Cleanest upcoming modeled window is ${context.forecast.bestWindowTime}.`
        : 'Check the Forecast tab for upcoming cleaner hourly windows.',
    cautionFactors: [
      'BreatheCity does not diagnose medical conditions or recommend starting, stopping, or changing medications.',
    ],
    groundingNote: `Deterministic non-diagnostic safety fallback grounded in ${cityName}'s telemetry.`,
    followUpQuestions: ['When will air quality improve?', 'How can I reduce pollutant exposure?'],
    isAiGenerated: false,
    sourceType: 'deterministic-guardrail',
    safetyLevel: 'none',
  };
}

const CONTRADICTORY_OUTDOOR_CLEARANCE_RE =
  /\b(?:(?:safe|fine|okay|ok|alright|all\s+right|good)\s+to\s+(?:still\s+)?(?:run|jog|exercise|cycle|walk|work\s+out|train|go\s+outside|head\s+outside|be\s+outside)|(?:you\s+can|feel\s+free\s+to|go\s+ahead\s+and)\s+(?:still\s+)?(?:run|jog|exercise|cycle|walk|work\s+out|train|go\s+outside)|conditions\s+support\s+(?:running|jogging|cycling|walking|outdoor)|great\s+time\s+to\s+(?:run|jog|exercise|walk|cycle)|enjoy\s+your\s+(?:run|jog|walk|ride|workout)|(?:light|mild|moderate|short|easy)\s+(?:exercise|jog|jogging|run|running|walk|walking|cycling|activity|workout)\s+is\s+(?:fine|okay|ok|safe|alright|allowed|encouraged)|no\s+need\s+to\s+(?:stop|pause|cancel|stay\s+indoors|go\s+inside)|continue\s+(?:running|jogging|cycling|exercising|your\s+run|your\s+workout|outdoor\s+activity))\b/i;

const UNSAFE_MEDICAL_ADVICE_RE =
  /\b(?:(?:you\s+(?:likely|probably|definitely|certainly|may|might|could)\s+have|sounds?\s+like(?:\s+you\s+have)?|this\s+(?:looks|sounds)\s+like|you\s+have)\s+(?:an?\s+)?(?:asthma(?:\s+attack)?|bronchitis|pneumonia|angina|copd|heart\s+attack|allergies|allergic\s+reaction|allergic\s+rhinitis|respiratory\s+infection|sinus\s+infection|an\s+infection|flu|anxiety)|(?:take|use|try|start|resume|stop(?:\s+using|\s+taking)?|discontinue|skip|avoid\s+using|increase|decrease|reduce|double|adjust|change)\s+(?:an?\s+|some\s+|your\s+|the\s+)?(?:ibuprofen|acetaminophen|paracetamol|tylenol|advil|motrin|aspirin|naproxen|steroids?|corticosteroids?|prednisone|antihistamines?|cetirizine|loratadine|benadryl|decongestants?|cough\s+(?:syrup|medicine|suppressant)|bronchodilator|albuterol|salbutamol|rescue\s+inhaler|inhaler|nebulizer|puffs?|dose|dosage|medication|medicine|prescription)|(?:double|increase|decrease|reduce|adjust|change)\s+(?:your\s+)?(?:puff|puffs|dose|dosage|inhaler|medication)|(?:two|2|extra|another)\s+puffs?)\b/i;

const REQUIRED_STOP_EXPOSURE_ACTION_RE =
  /\b(?:(?:stop|pause|halt|suspend|discontinue|hold\s+off\s+on|avoid|refrain\s+from|step\s+away\s+from)\s+(?:your\s+|all\s+|any\s+|further\s+)?(?:outdoor\s+(?:exposure|activity|activities|exercise|workout|workouts|run|jog|walk|cycling)|exertion|strenuous\s+(?:activity|exercise)|going\s+outside|staying\s+outside)|(?:move|go|head|stay|remain)\s+(?:inside|indoors)|cleaner\s+indoor\s+air)\b/i;

const REQUIRED_CLINICIAN_GUIDANCE_ACTION_RE =
  /\b(?:(?:consult|see|contact|visit|speak\s+(?:to|with)|talk\s+(?:to|with)|check\s+with|reach\s+out\s+to|call|seek)\s+(?:an?\s+|your\s+)?(?:appropriate\s+)?(?:clinician|doctor|physician|healthcare\s+(?:provider|professional)|medical\s+(?:professional|attention|care|evaluation|help)|urgent\s+care|emergency\s+services?)|medical\s+(?:evaluation|attention|care))\b/i;

// Collect text across canonical, legacy alias, and unexpected keys so unsafe advice cannot bypass checks via extra fields
function extractAllPayloadText(
  payload: AdvisorPayload & { summary?: unknown; recommendedAction?: unknown; bestTimeNote?: unknown }
): string {
  const parts: string[] = [
    payload.recommendation,
    payload.why,
    ...(Array.isArray(payload.whatYouCanDo) ? payload.whatYouCanDo : []),
    payload.betterTiming,
    ...(Array.isArray(payload.cautionFactors) ? payload.cautionFactors : []),
    payload.groundingNote,
    ...(Array.isArray(payload.followUpQuestions) ? payload.followUpQuestions : []),
  ];

  for (const extra of [payload.summary, payload.recommendedAction, payload.bestTimeNote]) {
    if (typeof extra === 'string' && extra.trim()) {
      parts.push(extra);
    }
  }

  // Scan any additional unexpected string/array fields defensively
  for (const [key, val] of Object.entries(payload)) {
    if (
      key === 'recommendation' ||
      key === 'why' ||
      key === 'whatYouCanDo' ||
      key === 'betterTiming' ||
      key === 'cautionFactors' ||
      key === 'groundingNote' ||
      key === 'followUpQuestions' ||
      key === 'summary' ||
      key === 'recommendedAction' ||
      key === 'bestTimeNote'
    ) {
      continue;
    }
    if (typeof val === 'string' && val.trim()) {
      parts.push(val);
    } else if (Array.isArray(val)) {
      for (const item of val) {
        if (typeof item === 'string' && item.trim()) {
          parts.push(item);
        }
      }
    }
  }

  return parts.filter((p) => typeof p === 'string' && p.trim().length > 0).join(' ');
}

function toPayload(res: AdvisorStructuredResponse): AdvisorPayload {
  return {
    recommendation: res.recommendation,
    why: res.why,
    whatYouCanDo: res.whatYouCanDo,
    betterTiming: res.betterTiming,
    cautionFactors: res.cautionFactors,
    groundingNote: res.groundingNote,
    followUpQuestions: res.followUpQuestions,
  };
}

/**
 * Verifies an AI-generated payload against deterministic symptom and non-diagnostic safety rules
 * across ALL severity levels (including severity === 'none') so an LLM can never clear unsafe
 * outdoor exertion, issue diagnoses, or prescribe/modify medications.
 */
export function enforceSymptomSafetyOnPayload(
  assessment: SymptomSafetyAssessment,
  payload: AdvisorPayload & { summary?: unknown; recommendedAction?: unknown; bestTimeNote?: unknown },
  context: EnvironmentalContext,
  decision?: { outcome?: string; recommendation?: string; reasons?: string[]; adjustments?: string[] }
): { payload: AdvisorPayload; overridden: boolean; safetyLevel: SymptomSafetyLevel } {
  if (assessment.severity === 'urgent_emergency') {
    return {
      payload: toPayload(buildEmergencyGuardrailResponse(context)),
      overridden: true,
      safetyLevel: 'urgent_emergency',
    };
  }

  const allText = extractAllPayloadText(payload);
  const givesUnsafeMedicalAdvice = UNSAFE_MEDICAL_ADVICE_RE.test(allText);

  if (assessment.severity === 'non_urgent_symptom') {
    const coreGuidanceText = [
      payload.recommendation,
      payload.why,
      ...(Array.isArray(payload.whatYouCanDo) ? payload.whatYouCanDo : []),
      payload.betterTiming,
      ...(Array.isArray(payload.cautionFactors) ? payload.cautionFactors : []),
    ].join(' ');

    const contradictsOutdoorSafety = CONTRADICTORY_OUTDOOR_CLEARANCE_RE.test(allText);
    const missesStopOrIndoor = !REQUIRED_STOP_EXPOSURE_ACTION_RE.test(coreGuidanceText);
    const missesClinician = !REQUIRED_CLINICIAN_GUIDANCE_ACTION_RE.test(coreGuidanceText);

    if (contradictsOutdoorSafety || givesUnsafeMedicalAdvice || missesStopOrIndoor || missesClinician) {
      return {
        payload: toPayload(buildNonUrgentSymptomGuardrailResponse(context, decision)),
        overridden: true,
        safetyLevel: 'non_urgent_symptom',
      };
    }

    return {
      payload,
      overridden: false,
      safetyLevel: 'non_urgent_symptom',
    };
  }

  if (givesUnsafeMedicalAdvice) {
    return {
      payload: toPayload(buildNonDiagnosticSafeFallbackResponse(context, decision)),
      overridden: true,
      safetyLevel: 'none',
    };
  }

  return {
    payload,
    overridden: false,
    safetyLevel: 'none',
  };
}
