export type ModuleId =
  | 'dashboard'
  | 'identity'
  | 'career'
  | 'academics'
  | 'skills'
  | 'resume'
  | 'interview'
  | 'growth'
  | 'admissions';

export interface StudentProfile {
  uid: string;
  fullName: string;
  email: string;
  institution: string;
  degree: string;
  graduationYear: number;
  targetRole: string;
  bio: string;
  workStyle: string;
  locationPreference: string;
  interests: string[];
  technicalSkills: string[];
  softSkills: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type EvidenceCategory = 'project' | 'certificate' | 'achievement';

export interface EvidenceItem {
  id: string;
  ownerId: string;
  title: string;
  category: EvidenceCategory;
  issuerOrStack: string;
  dateLabel: string;
  description: string;
  proofUrl: string;
  linkedSkills: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AcademicRecord {
  id: string;
  ownerId: string;
  subject: string;
  term: string;
  score: number;
  maxScore: number;
  credits: number;
  category: string;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CareerPath {
  id: string;
  ownerId: string;
  roleTitle: string;
  matchScore: number;
  whyRecommended: string;
  requiredSkills: string[];
  missingSkills: string[];
  tools: string[];
  qualifications: string;
  roadmapSummary: string;
  readinessSteps: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CareerDnaDimension {
  dimension: string;
  score: number;
  insight: string;
}

export type SkillCategory = 'programming' | 'communication' | 'problem_solving' | 'aptitude';

export interface SkillAssessment {
  id: string;
  ownerId: string;
  category: SkillCategory;
  topic: string;
  score: number;
  totalQuestions: number;
  correctAnswers: number;
  strengths: string[];
  gaps: string[];
  improvementPlan: string;
  createdAt?: unknown;
}

export type MissionCadence = 'daily' | 'weekly' | 'monthly' | 'milestone';
export type MissionStatus = 'pending' | 'completed';

export interface GrowthMission {
  id: string;
  ownerId: string;
  title: string;
  cadence: MissionCadence;
  moduleSource: string;
  status: MissionStatus;
  dueDate: string;
  xpValue: number;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ResumeRecord {
  id: string;
  ownerId: string;
  title: string;
  targetJobRole: string;
  rawTextSummary: string;
  extractedSkills: string[];
  missingSections: string[];
  atsScore: number;
  suggestionsSummary: string;
  jdMatchScore: number;
  jdComparisonNotes: string;
  templateName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type InterviewType = 'technical' | 'hr';

export interface InterviewRecord {
  id: string;
  ownerId: string;
  roleTitle: string;
  interviewType: InterviewType;
  question: string;
  answerSummary: string;
  clarityScore: number;
  relevanceScore: number;
  completenessScore: number;
  overallScore: number;
  strengths: string[];
  improvements: string[];
  feedback: string;
  createdAt?: unknown;
}

export interface AdmissionPlan {
  id: string;
  ownerId: string;
  programName: string;
  institution: string;
  countryOrRegion: string;
  eligibilitySummary: string;
  importantDates: string;
  requiredDocuments: string[];
  completedDocs: string[];
  verificationNote: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface GrowthScorecardData {
  overallScore: number;
  academicsScore: number;
  skillsScore: number;
  resumeScore: number;
  interviewScore: number;
  breakdownFormula: {
    label: string;
    weight: string;
    value: number;
    basis: string;
  }[];
}
