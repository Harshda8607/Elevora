import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import {
  clampNumber,
  createSafeId,
  FIELD_LIMITS,
  sanitizeString,
  sanitizeStringArray,
} from './validation';
import type {
  AcademicRecord,
  AdmissionPlan,
  CareerPath,
  EvidenceItem,
  GrowthMission,
  InterviewRecord,
  ResumeRecord,
  SkillAssessment,
  StudentProfile,
} from '../types/elevora';

function getTimestampMillis(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'object' && ts !== null && 'toMillis' in ts && typeof (ts as { toMillis: () => number }).toMillis === 'function') {
    return (ts as { toMillis: () => number }).toMillis();
  }
  if (typeof ts === 'object' && ts !== null && 'seconds' in ts) {
    return Number((ts as { seconds: number }).seconds) * 1000;
  }
  return 0;
}

function sortByCreatedDesc<T extends { createdAt?: unknown }>(items: T[]): T[] {
  return [...items].sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
}

export async function apiFetch<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in first.');
  }
  const token = await user.getIdToken();
  const headers = new Headers(options.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(endpoint, { ...options, headers });
  const data = (await res.json().catch(() => ({}))) as {
    error?: string | { message?: string };
  } & T;
  if (!res.ok) {
    let errMsg = `Request failed with status ${res.status}`;
    if (typeof data.error === 'string' && data.error.trim()) {
      errMsg = data.error;
    } else if (data.error && typeof data.error === 'object' && typeof data.error.message === 'string') {
      errMsg = data.error.message;
    }
    throw new Error(errMsg);
  }
  return data;
}

// 1. Student Profile
export async function ensureStudentProfile(uid: string, displayName: string | null, email: string | null): Promise<StudentProfile> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);

  let existingSnap;
  try {
    existingSnap = await getDoc(ref);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }

  if (existingSnap.exists()) {
    return existingSnap.data() as StudentProfile;
  }

  const cleanName = sanitizeString(displayName || email?.split('@')[0] || 'Student', FIELD_LIMITS.fullNameMax) || 'Student';
  const sanitizedEmail = sanitizeString(email || '', FIELD_LIMITS.emailMax);
  const cleanEmail = sanitizedEmail.length >= 3 ? sanitizedEmail : 'student@example.com';

  const payload = {
    uid,
    fullName: cleanName,
    email: cleanEmail,
    institution: '',
    degree: '',
    graduationYear: 2027,
    targetRole: '',
    bio: '',
    workStyle: 'Hybrid',
    locationPreference: '',
    interests: [],
    technicalSkills: [],
    softSkills: [],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(ref, payload);
    const createdSnap = await getDoc(ref);
    return createdSnap.data() as StudentProfile;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateStudentProfile(
  uid: string,
  updates: Partial<Omit<StudentProfile, 'uid' | 'email' | 'createdAt' | 'updatedAt'>>,
  current: StudentProfile,
): Promise<StudentProfile> {
  const path = `users/${uid}`;
  try {
    const cleanPayload = {
      fullName: sanitizeString(updates.fullName ?? current.fullName, FIELD_LIMITS.fullNameMax) || current.fullName,
      institution: sanitizeString(updates.institution ?? current.institution, FIELD_LIMITS.institutionMax),
      degree: sanitizeString(updates.degree ?? current.degree, FIELD_LIMITS.degreeMax),
      graduationYear: Math.round(clampNumber(Number(updates.graduationYear ?? current.graduationYear), 2015, 2040)),
      targetRole: sanitizeString(updates.targetRole ?? current.targetRole, FIELD_LIMITS.targetRoleMax),
      bio: sanitizeString(updates.bio ?? current.bio, FIELD_LIMITS.bioMax),
      workStyle: sanitizeString(updates.workStyle ?? current.workStyle, FIELD_LIMITS.workStyleMax),
      locationPreference: sanitizeString(updates.locationPreference ?? current.locationPreference, FIELD_LIMITS.locationMax),
      interests: sanitizeStringArray(updates.interests ?? current.interests, FIELD_LIMITS.interestsMaxItems, FIELD_LIMITS.skillItemMaxLen),
      technicalSkills: sanitizeStringArray(updates.technicalSkills ?? current.technicalSkills, FIELD_LIMITS.techSkillsMaxItems, FIELD_LIMITS.skillItemMaxLen),
      softSkills: sanitizeStringArray(updates.softSkills ?? current.softSkills, FIELD_LIMITS.softSkillsMaxItems, FIELD_LIMITS.skillItemMaxLen),
      updatedAt: serverTimestamp(),
    };

    await updateDoc(doc(db, 'users', uid), cleanPayload);
    const fresh = await getDoc(doc(db, 'users', uid));
    return fresh.data() as StudentProfile;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// Generic scoped subcollection reader
async function listOwnedSubcollection<T extends { createdAt?: unknown }>(
  uid: string,
  subcollection: string,
  maxDocs = 50,
): Promise<T[]> {
  const path = `users/${uid}/${subcollection}`;
  try {
    const q = query(collection(db, 'users', uid, subcollection), where('ownerId', '==', uid), limit(maxDocs));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<T, 'id'>) }) as unknown as T);
    return sortByCreatedDesc(items);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function loadAllStudentData(uid: string) {
  const [evidence, academics, careerPaths, assessments, missions, resumes, interviews, admissions] =
    await Promise.all([
      listOwnedSubcollection<EvidenceItem>(uid, 'evidence'),
      listOwnedSubcollection<AcademicRecord>(uid, 'academicRecords'),
      listOwnedSubcollection<CareerPath>(uid, 'careerPaths'),
      listOwnedSubcollection<SkillAssessment>(uid, 'skillAssessments'),
      listOwnedSubcollection<GrowthMission>(uid, 'missions'),
      listOwnedSubcollection<ResumeRecord>(uid, 'resumes'),
      listOwnedSubcollection<InterviewRecord>(uid, 'interviews'),
      listOwnedSubcollection<AdmissionPlan>(uid, 'admissions'),
    ]);

  return {
    evidence,
    academics,
    careerPaths,
    assessments,
    missions,
    resumes,
    interviews,
    admissions,
  };
}

// 2. Evidence Portfolio
export async function createEvidenceItem(
  uid: string,
  input: Omit<EvidenceItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
): Promise<EvidenceItem> {
  const id = createSafeId('ev');
  const path = `users/${uid}/evidence/${id}`;
  try {
    const payload = {
      ownerId: uid,
      title: sanitizeString(input.title, FIELD_LIMITS.evidenceTitleMax) || 'Untitled Item',
      category: input.category,
      issuerOrStack: sanitizeString(input.issuerOrStack, FIELD_LIMITS.evidenceIssuerMax),
      dateLabel: sanitizeString(input.dateLabel, FIELD_LIMITS.evidenceDateMax),
      description: sanitizeString(input.description, FIELD_LIMITS.evidenceDescMax),
      proofUrl: sanitizeString(input.proofUrl, FIELD_LIMITS.evidenceUrlMax),
      linkedSkills: sanitizeStringArray(input.linkedSkills, FIELD_LIMITS.evidenceSkillsMaxItems, 60),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'users', uid, 'evidence', id), payload);
    const snap = await getDoc(doc(db, 'users', uid, 'evidence', id));
    return { id, ...(snap.data() as Omit<EvidenceItem, 'id'>) };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteEvidenceItem(uid: string, id: string): Promise<void> {
  const path = `users/${uid}/evidence/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'evidence', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// 3. Academic Records
export async function createAcademicRecord(
  uid: string,
  input: Omit<AcademicRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
): Promise<AcademicRecord> {
  const id = createSafeId('acad');
  const path = `users/${uid}/academicRecords/${id}`;
  try {
    const maxScore = clampNumber(Number(input.maxScore) || 100, 1, 1000);
    const score = clampNumber(Number(input.score) || 0, 0, maxScore);
    const payload = {
      ownerId: uid,
      subject: sanitizeString(input.subject, FIELD_LIMITS.subjectMax) || 'Course',
      term: sanitizeString(input.term, FIELD_LIMITS.termMax) || 'Term 1',
      score,
      maxScore,
      credits: clampNumber(Number(input.credits) || 3, 0.5, 20),
      category: sanitizeString(input.category, FIELD_LIMITS.categoryMax),
      notes: sanitizeString(input.notes, FIELD_LIMITS.academicNotesMax),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'users', uid, 'academicRecords', id), payload);
    const snap = await getDoc(doc(db, 'users', uid, 'academicRecords', id));
    return { id, ...(snap.data() as Omit<AcademicRecord, 'id'>) };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteAcademicRecord(uid: string, id: string): Promise<void> {
  const path = `users/${uid}/academicRecords/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'academicRecords', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// 4. Career Paths
export async function saveCareerPath(
  uid: string,
  input: Omit<CareerPath, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
): Promise<CareerPath> {
  const id = createSafeId('path');
  const path = `users/${uid}/careerPaths/${id}`;
  try {
    const payload = {
      ownerId: uid,
      roleTitle: sanitizeString(input.roleTitle, FIELD_LIMITS.targetRoleMax) || 'Target Role',
      matchScore: clampNumber(Number(input.matchScore) || 0, 0, 100),
      whyRecommended: sanitizeString(input.whyRecommended, FIELD_LIMITS.careerWhyMax),
      requiredSkills: sanitizeStringArray(input.requiredSkills, 20, FIELD_LIMITS.skillItemMaxLen),
      missingSkills: sanitizeStringArray(input.missingSkills, 20, FIELD_LIMITS.skillItemMaxLen),
      tools: sanitizeStringArray(input.tools, 15, FIELD_LIMITS.skillItemMaxLen),
      qualifications: sanitizeString(input.qualifications, FIELD_LIMITS.careerQualMax),
      roadmapSummary: sanitizeString(input.roadmapSummary, FIELD_LIMITS.careerRoadmapMax),
      readinessSteps: sanitizeStringArray(input.readinessSteps, FIELD_LIMITS.careerStepsMaxItems, FIELD_LIMITS.careerStepMaxLen),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'users', uid, 'careerPaths', id), payload);
    const snap = await getDoc(doc(db, 'users', uid, 'careerPaths', id));
    return { id, ...(snap.data() as Omit<CareerPath, 'id'>) };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteCareerPath(uid: string, id: string): Promise<void> {
  const path = `users/${uid}/careerPaths/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'careerPaths', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// 5. Skill Assessments
export async function saveSkillAssessment(
  uid: string,
  input: Omit<SkillAssessment, 'id' | 'ownerId' | 'createdAt'>,
): Promise<SkillAssessment> {
  const id = createSafeId('skill');
  const path = `users/${uid}/skillAssessments/${id}`;
  try {
    const totalQuestions = Math.round(clampNumber(Number(input.totalQuestions) || 5, 1, 30));
    const correctAnswers = Math.round(clampNumber(Number(input.correctAnswers) || 0, 0, totalQuestions));
    const payload = {
      ownerId: uid,
      category: input.category,
      topic: sanitizeString(input.topic, FIELD_LIMITS.assessmentTopicMax) || 'General Assessment',
      score: clampNumber(Number(input.score) || 0, 0, 100),
      totalQuestions,
      correctAnswers,
      strengths: sanitizeStringArray(input.strengths, FIELD_LIMITS.assessmentListMaxItems, 120),
      gaps: sanitizeStringArray(input.gaps, FIELD_LIMITS.assessmentListMaxItems, 120),
      improvementPlan: sanitizeString(input.improvementPlan, FIELD_LIMITS.assessmentPlanMax),
      createdAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'users', uid, 'skillAssessments', id), payload);
    const snap = await getDoc(doc(db, 'users', uid, 'skillAssessments', id));
    return { id, ...(snap.data() as Omit<SkillAssessment, 'id'>) };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

// 6. Growth Missions
export async function createGrowthMission(
  uid: string,
  input: Omit<GrowthMission, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
): Promise<GrowthMission> {
  const id = createSafeId('mis');
  const path = `users/${uid}/missions/${id}`;
  try {
    const payload = {
      ownerId: uid,
      title: sanitizeString(input.title, FIELD_LIMITS.missionTitleMax) || 'Growth Mission',
      cadence: input.cadence,
      moduleSource: sanitizeString(input.moduleSource, FIELD_LIMITS.missionSourceMax),
      status: input.status,
      dueDate: sanitizeString(input.dueDate, FIELD_LIMITS.missionDueDateMax),
      xpValue: Math.round(clampNumber(Number(input.xpValue) || 25, 5, 500)),
      notes: sanitizeString(input.notes, FIELD_LIMITS.missionNotesMax),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'users', uid, 'missions', id), payload);
    const snap = await getDoc(doc(db, 'users', uid, 'missions', id));
    return { id, ...(snap.data() as Omit<GrowthMission, 'id'>) };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function toggleMissionStatus(uid: string, mission: GrowthMission): Promise<GrowthMission> {
  const path = `users/${uid}/missions/${mission.id}`;
  const nextStatus = mission.status === 'completed' ? 'pending' : 'completed';
  try {
    await updateDoc(doc(db, 'users', uid, 'missions', mission.id), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
    const snap = await getDoc(doc(db, 'users', uid, 'missions', mission.id));
    return { id: mission.id, ...(snap.data() as Omit<GrowthMission, 'id'>) };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteGrowthMission(uid: string, id: string): Promise<void> {
  const path = `users/${uid}/missions/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'missions', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// 7. Resume Records
export async function saveResumeRecord(
  uid: string,
  input: Omit<ResumeRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
): Promise<ResumeRecord> {
  const id = createSafeId('res');
  const path = `users/${uid}/resumes/${id}`;
  try {
    const payload = {
      ownerId: uid,
      title: sanitizeString(input.title, FIELD_LIMITS.resumeTitleMax) || 'Resume Analysis',
      targetJobRole: sanitizeString(input.targetJobRole, FIELD_LIMITS.targetRoleMax),
      rawTextSummary: sanitizeString(input.rawTextSummary, FIELD_LIMITS.resumeSummaryMax),
      extractedSkills: sanitizeStringArray(input.extractedSkills, 30, FIELD_LIMITS.skillItemMaxLen),
      missingSections: sanitizeStringArray(input.missingSections, 15, 100),
      atsScore: clampNumber(Number(input.atsScore) || 0, 0, 100),
      suggestionsSummary: sanitizeString(input.suggestionsSummary, FIELD_LIMITS.resumeSuggestionsMax),
      jdMatchScore: clampNumber(Number(input.jdMatchScore) || 0, 0, 100),
      jdComparisonNotes: sanitizeString(input.jdComparisonNotes, FIELD_LIMITS.resumeJdNotesMax),
      templateName: sanitizeString(input.templateName, FIELD_LIMITS.resumeTemplateMax),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'users', uid, 'resumes', id), payload);
    const snap = await getDoc(doc(db, 'users', uid, 'resumes', id));
    return { id, ...(snap.data() as Omit<ResumeRecord, 'id'>) };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteResumeRecord(uid: string, id: string): Promise<void> {
  const path = `users/${uid}/resumes/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'resumes', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// 8. Interview Records
export async function saveInterviewRecord(
  uid: string,
  input: Omit<InterviewRecord, 'id' | 'ownerId' | 'createdAt'>,
): Promise<InterviewRecord> {
  const id = createSafeId('int');
  const path = `users/${uid}/interviews/${id}`;
  try {
    const payload = {
      ownerId: uid,
      roleTitle: sanitizeString(input.roleTitle, FIELD_LIMITS.targetRoleMax) || 'Interview Role',
      interviewType: input.interviewType,
      question: sanitizeString(input.question, FIELD_LIMITS.interviewQuestionMax) || 'Interview Question',
      answerSummary: sanitizeString(input.answerSummary, FIELD_LIMITS.interviewAnswerMax) || 'Response submitted.',
      clarityScore: clampNumber(Number(input.clarityScore) || 0, 0, 100),
      relevanceScore: clampNumber(Number(input.relevanceScore) || 0, 0, 100),
      completenessScore: clampNumber(Number(input.completenessScore) || 0, 0, 100),
      overallScore: clampNumber(Number(input.overallScore) || 0, 0, 100),
      strengths: sanitizeStringArray(input.strengths, 8, 160),
      improvements: sanitizeStringArray(input.improvements, 8, 160),
      feedback: sanitizeString(input.feedback, FIELD_LIMITS.interviewFeedbackMax),
      createdAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'users', uid, 'interviews', id), payload);
    const snap = await getDoc(doc(db, 'users', uid, 'interviews', id));
    return { id, ...(snap.data() as Omit<InterviewRecord, 'id'>) };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteInterviewRecord(uid: string, id: string): Promise<void> {
  const path = `users/${uid}/interviews/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'interviews', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// 9. Admission Plans
export async function saveAdmissionPlan(
  uid: string,
  input: Omit<AdmissionPlan, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
): Promise<AdmissionPlan> {
  const id = createSafeId('adm');
  const path = `users/${uid}/admissions/${id}`;
  try {
    const payload = {
      ownerId: uid,
      programName: sanitizeString(input.programName, FIELD_LIMITS.admissionProgramMax) || 'Degree Program',
      institution: sanitizeString(input.institution, FIELD_LIMITS.admissionInstMax) || 'University',
      countryOrRegion: sanitizeString(input.countryOrRegion, FIELD_LIMITS.admissionCountryMax),
      eligibilitySummary: sanitizeString(input.eligibilitySummary, FIELD_LIMITS.admissionEligibilityMax),
      importantDates: sanitizeString(input.importantDates, FIELD_LIMITS.admissionDatesMax),
      requiredDocuments: sanitizeStringArray(input.requiredDocuments, FIELD_LIMITS.admissionDocsMaxItems, 160),
      completedDocs: sanitizeStringArray(input.completedDocs, FIELD_LIMITS.admissionDocsMaxItems, 160),
      verificationNote: sanitizeString(input.verificationNote, FIELD_LIMITS.admissionVerificationMax),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'users', uid, 'admissions', id), payload);
    const snap = await getDoc(doc(db, 'users', uid, 'admissions', id));
    return { id, ...(snap.data() as Omit<AdmissionPlan, 'id'>) };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function toggleAdmissionDoc(
  uid: string,
  plan: AdmissionPlan,
  docLabel: string,
): Promise<AdmissionPlan> {
  const path = `users/${uid}/admissions/${plan.id}`;
  const exists = plan.completedDocs.includes(docLabel);
  const nextCompleted = exists
    ? plan.completedDocs.filter((d) => d !== docLabel)
    : sanitizeStringArray([...plan.completedDocs, docLabel], FIELD_LIMITS.admissionDocsMaxItems, 160);
  try {
    await updateDoc(doc(db, 'users', uid, 'admissions', plan.id), {
      completedDocs: nextCompleted,
      updatedAt: serverTimestamp(),
    });
    const snap = await getDoc(doc(db, 'users', uid, 'admissions', plan.id));
    return { id: plan.id, ...(snap.data() as Omit<AdmissionPlan, 'id'>) };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteAdmissionPlan(uid: string, id: string): Promise<void> {
  const path = `users/${uid}/admissions/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'admissions', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
