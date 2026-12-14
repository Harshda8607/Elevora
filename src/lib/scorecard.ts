import type {
  AcademicRecord,
  GrowthScorecardData,
  InterviewRecord,
  ResumeRecord,
  SkillAssessment,
  StudentProfile,
} from '../types/elevora';

export function computeGrowthScorecard(params: {
  profile: StudentProfile | null;
  academics: AcademicRecord[];
  assessments: SkillAssessment[];
  resumes: ResumeRecord[];
  interviews: InterviewRecord[];
}): GrowthScorecardData {
  const { profile, academics, assessments, resumes, interviews } = params;

  // 1. Academics Score (weighted percentage average across logged subjects, 0 if none)
  let academicsScore = 0;
  let academicBasis = 'No academic records logged yet';
  if (academics.length > 0) {
    let weightedSum = 0;
    let totalCredits = 0;
    for (const rec of academics) {
      const pct = rec.maxScore > 0 ? (rec.score / rec.maxScore) * 100 : 0;
      const weight = rec.credits > 0 ? rec.credits : 1;
      weightedSum += pct * weight;
      totalCredits += weight;
    }
    academicsScore = Math.round(totalCredits > 0 ? weightedSum / totalCredits : 0);
    academicBasis = `Credit-weighted average across ${academics.length} logged subject${academics.length === 1 ? '' : 's'}`;
  }

  // 2. Skills Score (70% average assessment score + 30% profile skill depth up to 10 skills)
  let skillsScore = 0;
  let skillsBasis = 'Complete a skill assessment or add profile skills';
  const skillCount = (profile?.technicalSkills?.length ?? 0) + (profile?.softSkills?.length ?? 0);
  const profileDepth = Math.min(100, Math.round((skillCount / 10) * 100));
  if (assessments.length > 0) {
    const avgAssess =
      assessments.reduce((sum, a) => sum + a.score, 0) / assessments.length;
    skillsScore = Math.round(avgAssess * 0.75 + profileDepth * 0.25);
    skillsBasis = `75% avg across ${assessments.length} diagnostic quiz${assessments.length === 1 ? '' : 'zes'} + 25% verified skill breadth`;
  } else if (skillCount > 0) {
    skillsScore = Math.round(profileDepth * 0.35);
    skillsBasis = `${skillCount} profile skills logged (take a Skill Studio quiz to unlock full scoring)`;
  }

  // 3. Resume Readiness Score (highest ATS score across saved resumes)
  let resumeScore = 0;
  let resumeBasis = 'Upload or build a resume in Resume Intelligence Lab';
  if (resumes.length > 0) {
    resumeScore = Math.round(Math.max(...resumes.map((r) => r.atsScore)));
    resumeBasis = `Best ATS & structure audit score across ${resumes.length} saved resume${resumes.length === 1 ? '' : 's'}`;
  }

  // 4. Interview Preparation Score (average overall score across last 5 practice sessions + consistency bonus)
  let interviewScore = 0;
  let interviewBasis = 'Complete an interview practice round in Interview Arena';
  if (interviews.length > 0) {
    const recent = interviews.slice(0, 5);
    const avgInterview = recent.reduce((sum, item) => sum + item.overallScore, 0) / recent.length;
    const consistencyBonus = Math.min(10, interviews.length * 2);
    interviewScore = Math.min(100, Math.round(avgInterview * 0.9 + consistencyBonus));
    interviewBasis = `90% avg score over last ${recent.length} round${recent.length === 1 ? '' : 's'} + ${consistencyBonus}pt consistency bonus`;
  }

  // Overall Growth Scorecard: 25% Academics + 30% Skills + 25% Resume + 20% Interview
  const overallScore = Math.round(
    academicsScore * 0.25 +
      skillsScore * 0.3 +
      resumeScore * 0.25 +
      interviewScore * 0.2,
  );

  return {
    overallScore,
    academicsScore,
    skillsScore,
    resumeScore,
    interviewScore,
    breakdownFormula: [
      { label: 'Academic Performance', weight: '25%', value: academicsScore, basis: academicBasis },
      { label: 'Skill Growth & Diagnostics', weight: '30%', value: skillsScore, basis: skillsBasis },
      { label: 'Resume Readiness', weight: '25%', value: resumeScore, basis: resumeBasis },
      { label: 'Interview Readiness', weight: '20%', value: interviewScore, basis: interviewBasis },
    ],
  };
}
