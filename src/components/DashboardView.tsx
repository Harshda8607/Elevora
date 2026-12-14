import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Award,
  CheckCircle2,
  Circle,
  Compass,
  FileText,
  GraduationCap,
  HelpCircle,
  Layers,
  Mic,
  Target,
  TrendingUp,
  UserCheck,
} from 'lucide-react';
import type {
  AcademicRecord,
  AdmissionPlan,
  CareerPath,
  EvidenceItem,
  GrowthMission,
  GrowthScorecardData,
  InterviewRecord,
  ModuleId,
  ResumeRecord,
  SkillAssessment,
  StudentProfile,
} from '../types/elevora';
import { AcademicBarChart, ScoreRing, SkillGapRadarChart } from './Charts';

interface DashboardViewProps {
  profile: StudentProfile;
  scorecard: GrowthScorecardData;
  evidence: EvidenceItem[];
  academics: AcademicRecord[];
  careerPaths: CareerPath[];
  assessments: SkillAssessment[];
  missions: GrowthMission[];
  resumes: ResumeRecord[];
  interviews: InterviewRecord[];
  admissions: AdmissionPlan[];
  onNavigate: (mod: ModuleId) => void;
  onToggleMission: (mission: GrowthMission) => Promise<void>;
}

const MODULE_CARDS: {
  id: ModuleId;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'identity', title: 'Identity Hub', subtitle: 'Profile & Evidence Portfolio', icon: UserCheck },
  { id: 'career', title: 'AI Career Map', subtitle: 'Roadmaps & Path Simulator', icon: Compass },
  { id: 'academics', title: 'Academic Intelligence', subtitle: 'Marks & Projections', icon: TrendingUp },
  { id: 'skills', title: 'Skill Studio', subtitle: 'Diagnostics & Missions', icon: Layers },
  { id: 'resume', title: 'Resume Lab', subtitle: 'PDF/DOCX Audit & Builder', icon: FileText },
  { id: 'interview', title: 'Interview Arena', subtitle: 'Text & Voice Practice', icon: Mic },
  { id: 'growth', title: 'Growth Journey', subtitle: 'Goals & Timeline', icon: Target },
  { id: 'admissions', title: 'Admission Assistant', subtitle: 'Eligibility & Checklists', icon: GraduationCap },
];

export const DashboardView: React.FC<DashboardViewProps> = ({
  profile,
  scorecard,
  evidence,
  academics,
  careerPaths,
  assessments,
  missions,
  resumes,
  interviews,
  admissions,
  onNavigate,
  onToggleMission,
}) => {
  const [showFormula, setShowFormula] = useState(false);

  const academicChartItems = useMemo(
    () =>
      academics.map((a) => ({
        label: a.subject,
        percentage: a.maxScore > 0 ? (a.score / a.maxScore) * 100 : 0,
        term: a.term,
      })),
    [academics],
  );

  const radarData = useMemo(() => {
    const topCareer = careerPaths[0];
    const studentSkillsLower = new Set(
      [...profile.technicalSkills, ...profile.softSkills].map((s) => s.toLowerCase()),
    );

    if (topCareer && topCareer.requiredSkills.length >= 3) {
      return topCareer.requiredSkills.slice(0, 6).map((skill) => {
        const hasSkill = studentSkillsLower.has(skill.toLowerCase());
        const assessmentBoost = assessments.length > 0 ? Math.min(25, Math.round(scorecard.skillsScore * 0.25)) : 0;
        return {
          label: skill,
          current: hasSkill ? Math.min(95, 70 + assessmentBoost) : 25,
          target: 85,
        };
      });
    }

    return [
      { label: 'Academics', current: scorecard.academicsScore || 15, target: 85 },
      { label: 'Technical Depth', current: Math.min(95, profile.technicalSkills.length * 14) || 15, target: 85 },
      { label: 'Communication', current: scorecard.interviewScore || 20, target: 80 },
      { label: 'Problem Solving', current: scorecard.skillsScore || 20, target: 85 },
      { label: 'Resume Readiness', current: scorecard.resumeScore || 15, target: 85 },
      { label: 'Portfolio Proof', current: Math.min(95, evidence.length * 22) || 15, target: 80 },
    ];
  }, [careerPaths, profile.technicalSkills, profile.softSkills, assessments.length, scorecard, evidence.length]);

  const weeklyGoals = useMemo(
    () => missions.filter((m) => m.cadence === 'weekly' || m.cadence === 'daily').slice(0, 5),
    [missions],
  );

  const pendingActivities = useMemo(
    () => missions.filter((m) => m.status === 'pending').slice(0, 4),
    [missions],
  );

  const latestResume = resumes[0] ?? null;
  const latestInterviewAvg =
    interviews.length > 0
      ? Math.round(interviews.reduce((s, r) => s + r.overallScore, 0) / interviews.length)
      : 0;

  return (
    <div className="space-y-8">
      {/* Welcome & Student Summary */}
      <section className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F8FAFC]">
            Welcome back, {profile.fullName}
          </h1>
          <p className="text-sm text-[#94A3B8]">
            {profile.degree || 'Degree not set yet'}
            {profile.institution ? ` · ${profile.institution}` : ''}
            {profile.targetRole ? ` · Targeting ${profile.targetRole}` : ' · Set your target role in Identity Hub'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('career')}
            className="px-4 py-2 rounded-lg bg-[#4169E1] hover:bg-[#3557C7] text-xs font-semibold text-[#F8FAFC] transition-colors whitespace-nowrap cursor-pointer"
          >
            Run AI Career Discovery
          </button>
          <button
            type="button"
            onClick={() => onNavigate('skills')}
            className="px-4 py-2 rounded-lg border border-white/[0.12] hover:border-white/25 text-xs font-medium text-[#F8FAFC] transition-colors whitespace-nowrap cursor-pointer"
          >
            Take Skill Quiz
          </button>
        </div>
      </section>

      {/* Growth Scorecard */}
      <section className="surface-card rounded-2xl p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/[0.06] pb-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#F8FAFC]">
              Growth Scorecard
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              Composite career readiness calculated directly from your persisted records
            </p>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right">
              <div className="text-xs text-[#94A3B8]">Overall Readiness</div>
              <div className="font-mono-tabular text-2xl font-bold text-[#22D3EE]">
                {scorecard.overallScore}%
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowFormula((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/[0.1] hover:border-white/25 text-xs text-[#94A3B8] hover:text-[#F8FAFC] transition-colors cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>{showFormula ? 'Hide Formula' : 'How It Is Calculated'}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 py-2">
          <ScoreRing score={scorecard.academicsScore} label="Academics (25%)" accent="#4169E1" />
          <ScoreRing score={scorecard.skillsScore} label="Skills (30%)" accent="#22D3EE" />
          <ScoreRing score={scorecard.resumeScore} label="Resume (25%)" accent="#8B5CF6" />
          <ScoreRing score={scorecard.interviewScore} label="Interview (20%)" accent="#4169E1" />
        </div>

        {showFormula && (
          <div className="pt-4 border-t border-white/[0.06] grid grid-cols-1 md:grid-cols-2 gap-4">
            {scorecard.breakdownFormula.map((item) => (
              <div
                key={item.label}
                className="p-4 rounded-xl bg-[#0B1020]/70 border border-white/[0.06] flex items-start justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="text-sm font-medium text-[#F8FAFC]">
                    {item.label} <span className="text-xs text-[#22D3EE]">({item.weight})</span>
                  </div>
                  <div className="text-xs text-[#94A3B8]">{item.basis}</div>
                </div>
                <div className="font-mono-tabular text-sm font-semibold text-[#F8FAFC]">
                  {item.value}%
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Primary Visualizations: Academic Performance + Skill Gap Radar */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 surface-card rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-semibold text-[#F8FAFC]">
                Academic Performance
              </h2>
              <p className="text-xs text-[#94A3B8]">
                Subject-wise score percentages across logged terms
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('academics')}
              className="text-xs text-[#22D3EE] hover:underline cursor-pointer"
            >
              Open Academic Lab
            </button>
          </div>
          <AcademicBarChart items={academicChartItems} />
        </div>

        <div className="lg:col-span-5 surface-card rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-semibold text-[#F8FAFC]">
                Skill Gap Radar
              </h2>
              <p className="text-xs text-[#94A3B8]">
                {careerPaths[0]
                  ? `Benchmarked against ${careerPaths[0].roleTitle}`
                  : 'Profile capability distribution'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('career')}
              className="text-xs text-[#22D3EE] hover:underline cursor-pointer"
            >
              Compare Roles
            </button>
          </div>
          <SkillGapRadarChart data={radarData} size={280} />
        </div>
      </section>

      {/* Weekly Goals, Recommended Careers, Resume & Interview Progress */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Weekly Goals */}
        <div className="lg:col-span-5 surface-card rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-[#F8FAFC]">
              Current Weekly & Daily Goals
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('growth')}
              className="text-xs text-[#22D3EE] hover:underline cursor-pointer"
            >
              Manage All
            </button>
          </div>
          {weeklyGoals.length === 0 ? (
            <div className="py-8 text-center space-y-3">
              <p className="text-sm text-[#94A3B8]">No learning missions created yet.</p>
              <button
                type="button"
                onClick={() => onNavigate('growth')}
                className="px-3.5 py-2 rounded-lg bg-[#4169E1] text-xs font-medium text-[#F8FAFC] cursor-pointer"
              >
                Create First Mission
              </button>
            </div>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {weeklyGoals.map((mission) => (
                <button
                  key={mission.id}
                  type="button"
                  onClick={() => onToggleMission(mission)}
                  className="w-full py-3 flex items-start gap-3 text-left hover:bg-white/[0.02] rounded-lg px-2 transition-colors cursor-pointer"
                >
                  {mission.status === 'completed' ? (
                    <CheckCircle2 className="w-4 h-4 text-[#22D3EE] mt-0.5 shrink-0" />
                  ) : (
                    <Circle className="w-4 h-4 text-[#94A3B8] mt-0.5 shrink-0" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div
                      className={`text-sm ${
                        mission.status === 'completed'
                          ? 'line-through text-[#94A3B8]'
                          : 'text-[#F8FAFC]'
                      }`}
                    >
                      {mission.title}
                    </div>
                    <div className="text-xs text-[#94A3B8] mt-0.5">
                      {mission.cadence} · {mission.xpValue} XP
                      {mission.dueDate ? ` · Due ${mission.dueDate}` : ''}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Recommended Career Paths */}
        <div className="lg:col-span-4 surface-card rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-[#F8FAFC]">
              Saved Career Paths
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('career')}
              className="text-xs text-[#22D3EE] hover:underline cursor-pointer"
            >
              Explore Map
            </button>
          </div>
          {careerPaths.length === 0 ? (
            <div className="py-8 text-center space-y-3">
              <p className="text-sm text-[#94A3B8]">
                Generate personalized career recommendations from your profile.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('career')}
                className="px-3.5 py-2 rounded-lg bg-[#4169E1] text-xs font-medium text-[#F8FAFC] cursor-pointer"
              >
                Discover Careers
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {careerPaths.slice(0, 3).map((path) => (
                <div
                  key={path.id}
                  className="p-3.5 rounded-xl bg-[#0B1020]/70 border border-white/[0.06] space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#F8FAFC] truncate">
                      {path.roleTitle}
                    </span>
                    <span className="font-mono-tabular text-xs text-[#22D3EE]">
                      {Math.round(path.matchScore)}% Match
                    </span>
                  </div>
                  <p className="text-xs text-[#94A3B8] line-clamp-2">{path.whyRecommended}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Resume Readiness & Interview Progress */}
        <div className="lg:col-span-3 space-y-6">
          <div className="surface-card rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs text-[#94A3B8]">Resume Readiness</span>
              <button
                type="button"
                onClick={() => onNavigate('resume')}
                className="text-xs text-[#22D3EE] hover:underline cursor-pointer"
              >
                Open Lab
              </button>
            </div>
            <div className="font-mono-tabular text-2xl font-bold text-[#F8FAFC]">
              {latestResume ? `${Math.round(latestResume.atsScore)}%` : 'Not audited'}
            </div>
            <p className="text-xs text-[#94A3B8]">
              {latestResume
                ? `${latestResume.title} · ${latestResume.missingSections.length} missing section(s)`
                : 'Upload PDF/DOCX or build a template resume'}
            </p>
          </div>

          <div className="surface-card rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs text-[#94A3B8]">Interview Progress</span>
              <button
                type="button"
                onClick={() => onNavigate('interview')}
                className="text-xs text-[#22D3EE] hover:underline cursor-pointer"
              >
                Practice
              </button>
            </div>
            <div className="font-mono-tabular text-2xl font-bold text-[#F8FAFC]">
              {interviews.length > 0 ? `${latestInterviewAvg}% Avg` : '0 Rounds'}
            </div>
            <p className="text-xs text-[#94A3B8]">
              {interviews.length > 0
                ? `${interviews.length} evaluated interview session${interviews.length === 1 ? '' : 's'}`
                : 'Start a technical or HR mock round'}
            </p>
          </div>
        </div>
      </section>

      {/* Recent Evidence Achievements & Upcoming Activities */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 surface-card rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-[#F8FAFC]">
              Recent Evidence & Achievements
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('identity')}
              className="text-xs text-[#22D3EE] hover:underline cursor-pointer"
            >
              Add Evidence
            </button>
          </div>
          {evidence.length === 0 ? (
            <p className="text-sm text-[#94A3B8] py-4">
              No projects, certificates, or achievements logged yet.
            </p>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {evidence.slice(0, 4).map((item) => (
                <div key={item.id} className="py-3 flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#F8FAFC] truncate">
                      {item.title}
                    </div>
                    <div className="text-xs text-[#94A3B8] mt-0.5">
                      {item.category} · {item.issuerOrStack || 'Verified entry'}
                      {item.dateLabel ? ` · ${item.dateLabel}` : ''}
                    </div>
                  </div>
                  <Award className="w-4 h-4 text-[#8B5CF6] shrink-0 mt-0.5" />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-6 surface-card rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-[#F8FAFC]">
              Upcoming Activities & Applications
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('admissions')}
              className="text-xs text-[#22D3EE] hover:underline cursor-pointer"
            >
              Admissions ({admissions.length})
            </button>
          </div>
          {pendingActivities.length === 0 && admissions.length === 0 ? (
            <p className="text-sm text-[#94A3B8] py-4">
              All caught up. Generate a new weekly schedule in Growth Journey or add a target
              program in Admissions.
            </p>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {pendingActivities.map((m) => (
                <div key={m.id} className="py-3 flex items-center justify-between gap-3">
                  <span className="text-sm text-[#F8FAFC] truncate">{m.title}</span>
                  <span className="text-xs font-mono-tabular text-[#94A3B8] shrink-0">
                    {m.dueDate || m.cadence}
                  </span>
                </div>
              ))}
              {admissions.slice(0, 2).map((adm) => (
                <div key={adm.id} className="py-3 flex items-center justify-between gap-3">
                  <span className="text-sm text-[#F8FAFC] truncate">
                    {adm.programName} — {adm.institution}
                  </span>
                  <span className="text-xs font-mono-tabular text-[#22D3EE] shrink-0">
                    {adm.completedDocs.length}/{adm.requiredDocuments.length} docs
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Quick Access to All 8 Major Modules */}
      <section className="space-y-4">
        <h2 className="font-display text-base font-semibold text-[#F8FAFC]">
          Quick Access to All Modules
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {MODULE_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => onNavigate(card.id)}
                className="surface-card-interactive rounded-xl p-4 text-left flex items-start justify-between gap-3 cursor-pointer"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#F8FAFC]">
                    <Icon className="w-4 h-4 text-[#22D3EE] shrink-0" />
                    <span className="truncate">{card.title}</span>
                  </div>
                  <p className="text-xs text-[#94A3B8] truncate">{card.subtitle}</p>
                </div>
                <ArrowUpRight className="w-4 h-4 text-[#94A3B8] shrink-0" />
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
