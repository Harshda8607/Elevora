import React, { useMemo, useState } from 'react';
import { Calendar, CheckCircle2, Circle, Loader2, Plus, Sparkles, Trash2 } from 'lucide-react';
import { apiFetch } from '../../lib/firestoreService';
import { FIELD_LIMITS } from '../../lib/validation';
import type {
  AcademicRecord,
  EvidenceItem,
  GrowthMission,
  InterviewRecord,
  MissionCadence,
  SkillAssessment,
  StudentProfile,
} from '../../types/elevora';

interface AiGrowthPlan {
  motivationalMessage: string;
  weeklySchedule: Array<{ day: string; focusBlock: string; duration: string }>;
  missions: Array<{
    title: string;
    cadence: string;
    xpValue: number;
    dueDate: string;
    notes: string;
  }>;
}

interface PersonalGrowthJourneyProps {
  profile: StudentProfile;
  missions: GrowthMission[];
  evidence: EvidenceItem[];
  academics: AcademicRecord[];
  assessments: SkillAssessment[];
  interviews: InterviewRecord[];
  onAddMission: (
    m: Omit<GrowthMission, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => Promise<void>;
  onToggleMission: (m: GrowthMission) => Promise<void>;
  onDeleteMission: (id: string) => Promise<void>;
}

export const PersonalGrowthJourney: React.FC<PersonalGrowthJourneyProps> = ({
  profile,
  missions,
  evidence,
  academics,
  assessments,
  interviews,
  onAddMission,
  onToggleMission,
  onDeleteMission,
}) => {
  const [title, setTitle] = useState('');
  const [cadence, setCadence] = useState<MissionCadence>('weekly');
  const [dueDate, setDueDate] = useState('This week');
  const [xpValue, setXpValue] = useState('35');
  const [notes, setNotes] = useState('');
  const [filterCadence, setFilterCadence] = useState<'all' | MissionCadence>('all');

  const [goalFocus, setGoalFocus] = useState('');
  const [generatingPlan, setGeneratingPlan] = useState(false);
  const [aiPlan, setAiPlan] = useState<AiGrowthPlan | null>(null);
  const [error, setError] = useState<string | null>(null);

  const stats = useMemo(() => {
    const completed = missions.filter((m) => m.status === 'completed');
    const totalXp = completed.reduce((s, m) => s + m.xpValue, 0);
    const completionRate =
      missions.length > 0 ? Math.round((completed.length / missions.length) * 100) : 0;
    return { completedCount: completed.length, pendingCount: missions.length - completed.length, totalXp, completionRate };
  }, [missions]);

  const timelineEvents = useMemo(() => {
    const list: Array<{ label: string; category: string; detail: string; status: string }> = [];
    for (const m of missions.filter((x) => x.status === 'completed').slice(0, 5)) {
      list.push({
        label: m.title,
        category: `${m.cadence} mission`,
        detail: `+${m.xpValue} XP earned`,
        status: 'Completed',
      });
    }
    for (const a of assessments.slice(0, 4)) {
      list.push({
        label: `Skill Quiz: ${a.topic}`,
        category: a.category.replace('_', ' '),
        detail: `${Math.round(a.score)}% score`,
        status: 'Assessed',
      });
    }
    for (const i of interviews.slice(0, 4)) {
      list.push({
        label: `Mock Interview: ${i.roleTitle}`,
        category: `${i.interviewType.toUpperCase()} round`,
        detail: `${Math.round(i.overallScore)}% overall`,
        status: 'Evaluated',
      });
    }
    for (const ev of evidence.slice(0, 4)) {
      list.push({
        label: ev.title,
        category: ev.category,
        detail: ev.issuerOrStack || 'Portfolio item',
        status: 'Verified',
      });
    }
    return list;
  }, [missions, assessments, interviews, evidence]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setError(null);
    try {
      await onAddMission({
        title,
        cadence,
        moduleSource: 'Growth Journey',
        status: 'pending',
        dueDate,
        xpValue: Number(xpValue) || 30,
        notes,
      });
      setTitle('');
      setNotes('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create mission.');
    }
  };

  const handleGenerateSchedule = async () => {
    setGeneratingPlan(true);
    setError(null);
    try {
      const weakSubjects = academics
        .filter((a) => a.maxScore > 0 && (a.score / a.maxScore) * 100 < 70)
        .map((a) => a.subject);
      const skillGaps = assessments.flatMap((a) => a.gaps).slice(0, 6);

      const plan = await apiFetch<AiGrowthPlan>('/api/ai/growth-plan', {
        method: 'POST',
        body: JSON.stringify({
          studentName: profile.fullName,
          targetRole: profile.targetRole,
          weakAreas: [...weakSubjects, ...skillGaps],
          completedCount: stats.completedCount,
          pendingCount: stats.pendingCount,
          goalFocus,
        }),
      });
      setAiPlan(plan);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not generate schedule.');
    } finally {
      setGeneratingPlan(false);
    }
  };

  const handleImportAiMissions = async () => {
    if (!aiPlan) return;
    for (const m of aiPlan.missions) {
      const cleanCadence: MissionCadence =
        m.cadence === 'daily' ||
        m.cadence === 'weekly' ||
        m.cadence === 'monthly' ||
        m.cadence === 'milestone'
          ? m.cadence
          : 'weekly';
      await onAddMission({
        title: m.title,
        cadence: cleanCadence,
        moduleSource: 'AI Schedule',
        status: 'pending',
        dueDate: m.dueDate,
        xpValue: m.xpValue || 35,
        notes: m.notes,
      });
    }
  };

  const visibleMissions =
    filterCadence === 'all' ? missions : missions.filter((m) => m.cadence === filterCadence);

  return (
    <div className="space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-bold text-[#F8FAFC]">
            Personal Growth Journey & Progress Timeline
          </h1>
          <p className="text-sm text-[#94A3B8]">
            Manage daily, weekly, and monthly learning missions, generate personalized schedules,
            and review your chronological milestone timeline.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={goalFocus}
            onChange={(e) => setGoalFocus(e.target.value)}
            placeholder="Focus (e.g., DSA + Resume polish)"
            className="px-3 py-2 rounded-lg bg-[#0B1020] border border-white/[0.1] text-xs text-[#F8FAFC] w-56"
          />
          <button
            type="button"
            onClick={handleGenerateSchedule}
            disabled={generatingPlan}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#4169E1] hover:bg-[#3557C7] disabled:opacity-60 text-xs font-semibold text-[#F8FAFC] cursor-pointer"
          >
            {generatingPlan ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            <span>{generatingPlan ? 'Planning...' : 'Generate AI Weekly Plan'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-400/30 text-sm text-red-200">
          {error}
        </div>
      )}

      {/* Progress Stats */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="surface-card rounded-xl p-5">
          <div className="text-xs text-[#94A3B8]">Missions Completed</div>
          <div className="font-mono-tabular text-2xl font-bold text-[#22D3EE] mt-1">
            {stats.completedCount} / {missions.length}
          </div>
          <div className="text-xs text-[#94A3B8] mt-1">{stats.completionRate}% completion rate</div>
        </div>
        <div className="surface-card rounded-xl p-5">
          <div className="text-xs text-[#94A3B8]">Growth XP Earned</div>
          <div className="font-mono-tabular text-2xl font-bold text-[#F8FAFC] mt-1">
            {stats.totalXp} XP
          </div>
          <div className="text-xs text-[#94A3B8] mt-1">Earned from completed challenges</div>
        </div>
        <div className="surface-card rounded-xl p-5">
          <div className="text-xs text-[#94A3B8]">Progress Reflection</div>
          <div className="text-xs text-[#F8FAFC] mt-1.5 leading-relaxed">
            {aiPlan?.motivationalMessage ||
              (stats.completedCount > 0
                ? `You have completed ${stats.completedCount} mission(s) so far—keep stacking consistent weekly wins.`
                : 'Log your first daily or weekly mission below to begin building momentum.')}
          </div>
        </div>
      </section>

      {/* AI Schedule Output */}
      {aiPlan && (
        <section className="surface-card rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] pb-3">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#22D3EE]" />
              <h2 className="font-display text-base font-semibold text-[#F8FAFC]">
                AI Personalized Weekly Learning Schedule
              </h2>
            </div>
            <button
              type="button"
              onClick={handleImportAiMissions}
              className="px-3.5 py-1.5 rounded-lg bg-[#4169E1] hover:bg-[#3557C7] text-xs font-semibold text-[#F8FAFC] cursor-pointer"
            >
              Add {aiPlan.missions.length} Recommended Missions
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
            {aiPlan.weeklySchedule.map((block, i) => (
              <div
                key={i}
                className="p-3.5 rounded-xl bg-[#0B1020]/70 border border-white/[0.06] space-y-1"
              >
                <div className="text-xs font-semibold text-[#22D3EE]">{block.day}</div>
                <div className="text-xs text-[#F8FAFC]">{block.focusBlock}</div>
                <div className="text-[11px] font-mono-tabular text-[#94A3B8]">{block.duration}</div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Mission Creator & List */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleAdd} className="lg:col-span-4 surface-card rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-[#F8FAFC]">
            Create Goal or Milestone
          </h2>
          <label className="block space-y-1 text-xs text-[#94A3B8]">
            <span>Mission Title *</span>
            <input
              type="text"
              required
              maxLength={FIELD_LIMITS.missionTitleMax}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Solve 5 graph problems"
              className="w-full px-3 py-2 rounded-lg bg-[#0B1020] border border-white/[0.1] text-sm text-[#F8FAFC]"
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1 text-xs text-[#94A3B8]">
              <span>Cadence</span>
              <select
                value={cadence}
                onChange={(e) => setCadence(e.target.value as MissionCadence)}
                className="w-full px-3 py-2 rounded-lg bg-[#0B1020] border border-white/[0.1] text-sm text-[#F8FAFC]"
              >
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="milestone">Milestone</option>
              </select>
            </label>
            <label className="space-y-1 text-xs text-[#94A3B8]">
              <span>XP Reward</span>
              <input
                type="number"
                min={5}
                max={500}
                value={xpValue}
                onChange={(e) => setXpValue(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#0B1020] border border-white/[0.1] text-sm font-mono-tabular text-[#F8FAFC]"
              />
            </label>
          </div>
          <label className="block space-y-1 text-xs text-[#94A3B8]">
            <span>Target Window / Due Date</span>
            <input
              type="text"
              maxLength={FIELD_LIMITS.missionDueDateMax}
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#0B1020] border border-white/[0.1] text-sm text-[#F8FAFC]"
            />
          </label>
          <label className="block space-y-1 text-xs text-[#94A3B8]">
            <span>Notes</span>
            <textarea
              rows={2}
              maxLength={FIELD_LIMITS.missionNotesMax}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#0B1020] border border-white/[0.1] text-sm text-[#F8FAFC]"
            />
          </label>
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#4169E1] hover:bg-[#3557C7] text-sm font-semibold text-[#F8FAFC] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Mission</span>
          </button>
        </form>

        <div className="lg:col-span-8 surface-card rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-base font-semibold text-[#F8FAFC]">
              Active Missions ({visibleMissions.length})
            </h2>
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0B1020] border border-white/[0.08]">
              {(['all', 'daily', 'weekly', 'monthly', 'milestone'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilterCadence(tab)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium capitalize cursor-pointer ${
                    filterCadence === tab
                      ? 'bg-[#4169E1] text-[#F8FAFC]'
                      : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          {visibleMissions.length === 0 ? (
            <p className="text-sm text-[#94A3B8] py-8 text-center">
              No missions in this view. Add a mission or generate an AI weekly schedule.
            </p>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {visibleMissions.map((m) => (
                <div key={m.id} className="py-3.5 flex items-start justify-between gap-4">
                  <button
                    type="button"
                    onClick={() => onToggleMission(m)}
                    className="flex items-start gap-3 text-left flex-1 min-w-0 cursor-pointer"
                  >
                    {m.status === 'completed' ? (
                      <CheckCircle2 className="w-4 h-4 text-[#22D3EE] mt-0.5 shrink-0" />
                    ) : (
                      <Circle className="w-4 h-4 text-[#94A3B8] mt-0.5 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div
                        className={`text-sm font-medium ${
                          m.status === 'completed'
                            ? 'line-through text-[#94A3B8]'
                            : 'text-[#F8FAFC]'
                        }`}
                      >
                        {m.title}
                      </div>
                      <div className="text-xs text-[#94A3B8] mt-0.5">
                        {m.cadence} · +{m.xpValue} XP · {m.dueDate || 'Flexible'}
                        {m.notes ? ` · ${m.notes}` : ''}
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteMission(m.id)}
                    className="p-1.5 text-[#94A3B8] hover:text-red-300 cursor-pointer shrink-0"
                    aria-label="Delete mission"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Personal Progress Timeline */}
      <section className="surface-card rounded-2xl p-6 space-y-4">
        <h2 className="font-display text-base font-semibold text-[#F8FAFC]">
          Personal Progress Timeline
        </h2>
        {timelineEvents.length === 0 ? (
          <p className="text-sm text-[#94A3B8]">
            Your timeline populates automatically as you complete missions, skill quizzes,
            interviews, and portfolio items.
          </p>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {timelineEvents.map((ev, idx) => (
              <div key={idx} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-medium text-[#F8FAFC]">{ev.label}</div>
                  <div className="text-xs text-[#94A3B8] capitalize">
                    {ev.category} · {ev.detail}
                  </div>
                </div>
                <span className="text-xs font-mono-tabular text-[#22D3EE]">{ev.status}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
