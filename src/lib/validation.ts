// Validation constants synchronized verbatim with firebase-blueprint.json and firestore.rules

export const ID_PATTERN = /^[a-zA-Z0-9_\-]+$/;

export const FIELD_LIMITS = {
  idMax: 128,
  fullNameMax: 100,
  emailMax: 160,
  institutionMax: 160,
  degreeMax: 120,
  targetRoleMax: 120,
  bioMax: 600,
  workStyleMax: 60,
  locationMax: 80,
  interestsMaxItems: 15,
  techSkillsMaxItems: 30,
  softSkillsMaxItems: 20,
  skillItemMaxLen: 80,

  evidenceTitleMax: 120,
  evidenceIssuerMax: 120,
  evidenceDateMax: 40,
  evidenceDescMax: 600,
  evidenceUrlMax: 300,
  evidenceSkillsMaxItems: 10,

  subjectMax: 100,
  termMax: 40,
  categoryMax: 60,
  academicNotesMax: 300,

  careerWhyMax: 800,
  careerQualMax: 300,
  careerRoadmapMax: 1500,
  careerStepsMaxItems: 15,
  careerStepMaxLen: 200,

  assessmentTopicMax: 100,
  assessmentPlanMax: 1200,
  assessmentListMaxItems: 10,

  missionTitleMax: 140,
  missionSourceMax: 60,
  missionDueDateMax: 40,
  missionNotesMax: 400,

  resumeTitleMax: 120,
  resumeSummaryMax: 4000,
  resumeSuggestionsMax: 2000,
  resumeJdNotesMax: 1500,
  resumeTemplateMax: 60,

  interviewQuestionMax: 600,
  interviewAnswerMax: 2500,
  interviewFeedbackMax: 1200,

  admissionProgramMax: 140,
  admissionInstMax: 140,
  admissionCountryMax: 80,
  admissionEligibilityMax: 1000,
  admissionDatesMax: 500,
  admissionDocsMaxItems: 20,
  admissionVerificationMax: 400,
} as const;

export function sanitizeString(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

export function sanitizeStringArray(values: string[], maxItems: number, maxItemLen: number): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of values) {
    const cleaned = raw.trim().slice(0, maxItemLen);
    if (cleaned && !seen.has(cleaned.toLowerCase())) {
      seen.add(cleaned.toLowerCase());
      out.push(cleaned);
      if (out.length >= maxItems) break;
    }
  }
  return out;
}

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function isValidSafeUrl(url: string): boolean {
  if (!url.trim()) return true;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function createSafeId(prefix = 'rec'): string {
  const random = typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
    : `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  const raw = `${prefix}_${random}`;
  return ID_PATTERN.test(raw) ? raw.slice(0, FIELD_LIMITS.idMax) : `${prefix}_${Date.now()}`;
}
