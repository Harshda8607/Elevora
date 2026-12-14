import React, { useState } from 'react';
import { CheckCircle2, Layers, Loader2, PlusCircle, Sparkles } from 'lucide-react';
import { apiFetch } from '../../lib/firestoreService';
import type {
  GrowthMission,
  SkillAssessment,
  SkillCategory,
  StudentProfile,
} from '../../types/elevora';

interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  skillTag: string;
}

interface EvaluationResult {
  strengths: string[];
  gaps: string[];
  improvementPlan: string;
  recommendedMissions: Array<{
    title: string;
    cadence: string;
    xpValue: number;
    notes: string;
  }>;
}

interface SkillGrowthStudioProps {
  profile: StudentProfile;
  assessments: SkillAssessment[];
  onSaveAssessment: (
    item: Omit<SkillAssessment, 'id' | 'ownerId' | 'createdAt'>,
  ) => Promise<void>;
  onAddMission: (
    mission: Omit<GrowthMission, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => Promise<void>;
}

const CATEGORY_OPTIONS: { id: SkillCategory; label: string; placeholder: string }[] = [
  { id: 'programming', label: 'Programming', placeholder: 'e.g., Data Structures, React, SQL' },
  { id: 'communication', label: 'Communication', placeholder: 'e.g., Technical Writing, Presentations' },
  { id: 'problem_solving', label: 'Problem-Solving', placeholder: 'e.g., System Debugging, Case Logic' },
  { id: 'aptitude', label: 'Aptitude', placeholder: 'e.g., Quantitative Reasoning, Probability' },
];

export const SkillGrowthStudio: React.FC<SkillGrowthStudioProps> = ({
  profile,
  assessments,
  onSaveAssessment,
  onAddMission,
}) => {
  const [category, setCategory] = useState<SkillCategory>('programming');
  const [topic, setTopic] = useState('Algorithms & Clean Code');
  const [loadingQuiz, setLoadingQuiz] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [evaluation, setEvaluation] = useState<EvaluationResult | null>(null);
  const [lastScore, setLastScore] = useState<number | null>(null);
  const [missionsAdded, setMissionsAdded] = useState(false);

  const handleStartQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoadingQuiz(true);
    setError(null);
    setEvaluation(null);
    setLastScore(null);
    setMissionsAdded(false);
    setAnswers({});
    try {
      const data = await apiFetch<{ questions: QuizQuestion[] }>(
        '/api/ai/skill-assessment/generate',
        {
          method: 'POST',
          body: JSON.stringify({
            category,
            topic: topic.trim() || 'Core Fundamentals',
            targetRole: profile.targetRole,
            currentSkills: [...profile.technicalSkills, ...profile.softSkills],
          }),
        },
      );
      setQuestions(data.questions ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate assessment.');
    } finally {
      setLoadingQuiz(false);
    }
  };

  const handleSubmitQuiz = async () => {
    if (questions.length === 0) return;
    setEvaluating(true);
    setError(null);
    try {
      const results = questions.map((q) => {
        const chosen = answers[q.id];
        return {
          question: q.question,
          skillTag: q.skillTag,
          isCorrect: chosen === q.correctIndex,
        };
      });
      const correctCount = results.filter((r) => r.isCorrect).length;
      const score = Math.round((correctCount / questions.length) * 100);

      const evalData = await apiFetch<EvaluationResult>('/api/ai/skill-assessment/evaluate', {
        method: 'POST',
        body: JSON.stringify({
          category,
          topic,
          targetRole: profile.targetRole,
          results,
        }),
      });

      await onSaveAssessment({
        category,
        topic,
        score,
        totalQuestions: questions.length,
        correctAnswers: correctCount,
        strengths: evalData.strengths ?? [],
        gaps: evalData.gaps ?? [],
        improvementPlan: evalData.improvementPlan ?? '',
      });

      setLastScore(score);
      setEvaluation(evalData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not evaluate assessment.');
    } finally {
      setEvaluating(false);
    }
  };

  const handleAddRecommendedMissions = async () => {
    if (!evaluation) return;
    for (const m of evaluation.recommendedMissions) {
      const cadence =
        m.cadence === 'daily' || m.cadence === 'weekly' || m.cadence === 'monthly'
          ? m.cadence
          : 'weekly';
      await onAddMission({
        title: m.title,
        cadence,
        moduleSource: 'Skill Studio',
        status: 'pending',
        dueDate: 'This week',
        xpValue: m.xpValue || 40,
        notes: m.notes,
      });
    }
    setMissionsAdded(true);
  };

  const allAnswered = questions.length > 0 && questions.every((q) => answers[q.id] !== undefined);

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <h1 className="font-display text-2xl font-bold text-[#F8FAFC]">
          Skill Growth Studio
        </h1>
        <p className="text-sm text-[#94A3B8]">
          Run diagnostic tests across programming, communication, problem-solving, and aptitude—and
          turn detected gaps into daily learning missions.
        </p>
      </div>

      {/* Assessment Launcher */}
      <form onSubmit={handleStartQuiz} className="surface-card rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap gap-2">
          {CATEGORY_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                setCategory(opt.id);
                setTopic(opt.placeholder.replace('e.g., ', '').split(',')[0]);
              }}
              className={`px-4 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                category === opt.id
                  ? 'bg-[#4169E1] text-[#F8FAFC]'
                  : 'bg-[#0B1020] border border-white/[0.08] text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder={CATEGORY_OPTIONS.find((c) => c.id === category)?.placeholder}
            className="flex-1 px-3.5 py-2.5 rounded-lg bg-[#0B1020] border border-white/[0.1] text-sm text-[#F8FAFC] focus:outline-none focus:border-[#4169E1]"
          />
          <button
            type="submit"
            disabled={loadingQuiz}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#4169E1] hover:bg-[#3557C7] disabled:opacity-60 text-sm font-semibold text-[#F8FAFC] cursor-pointer whitespace-nowrap"
          >
            {loadingQuiz ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            <span>{loadingQuiz ? 'Generating Quiz...' : 'Start 5-Question Diagnostic'}</span>
          </button>
        </div>
      </form>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-400/30 text-sm text-red-200">
          {error}
        </div>
      )}

      {/* Active Quiz */}
      {questions.length > 0 && (
        <section className="surface-card rounded-2xl p-6 space-y-6">
          <div className="flex items-center justify-between border-b border-white/[0.06] pb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-[#F8FAFC]">
                Diagnostic: {topic}
              </h2>
              <p className="text-xs text-[#94A3B8] capitalize">{category.replace('_', ' ')}</p>
            </div>
            {lastScore !== null && (
              <div className="font-mono-tabular text-lg font-bold text-[#22D3EE]">
                Score: {lastScore}%
              </div>
            )}
          </div>

          <div className="space-y-6">
            {questions.map((q, qIdx) => {
              const chosen = answers[q.id];
              const isSubmitted = evaluation !== null;
              return (
                <div
                  key={q.id}
                  className="p-4 rounded-xl bg-[#0B1020]/70 border border-white/[0.06] space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="text-sm font-medium text-[#F8FAFC]">
                      {qIdx + 1}. {q.question}
                    </div>
                    <span className="text-xs text-[#94A3B8] shrink-0">{q.skillTag}</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {q.options.map((opt, oIdx) => {
                      const isSelected = chosen === oIdx;
                      const isRight = q.correctIndex === oIdx;
                      let stateStyle =
                        'bg-[#121A30] border-white/[0.08] text-[#94A3B8] hover:text-[#F8FAFC]';
                      if (!isSubmitted && isSelected) {
                        stateStyle = 'bg-[#4169E1]/25 border-[#4169E1] text-[#F8FAFC]';
                      } else if (isSubmitted && isRight) {
                        stateStyle = 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200';
                      } else if (isSubmitted && isSelected && !isRight) {
                        stateStyle = 'bg-red-500/15 border-red-400/50 text-red-200';
                      }
                      return (
                        <button
                          key={oIdx}
                          type="button"
                          disabled={isSubmitted}
                          onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: oIdx }))}
                          className={`p-3 rounded-lg border text-left text-xs transition-colors cursor-pointer ${stateStyle}`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {isSubmitted && (
                    <p className="text-xs text-[#94A3B8] pt-1">
                      <strong className="text-[#22D3EE]">Explanation:</strong> {q.explanation}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          {!evaluation && (
            <div className="flex justify-end">
              <button
                type="button"
                disabled={!allAnswered || evaluating}
                onClick={handleSubmitQuiz}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#4169E1] hover:bg-[#3557C7] disabled:opacity-50 text-sm font-semibold text-[#F8FAFC] cursor-pointer"
              >
                {evaluating && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{evaluating ? 'Evaluating Answers...' : 'Submit & Generate Plan'}</span>
              </button>
            </div>
          )}

          {evaluation && (
            <div className="pt-4 border-t border-white/[0.08] space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-[#0B1020]/70 border border-white/[0.06] space-y-1.5">
                  <div className="text-xs font-semibold text-[#22D3EE]">Strengths Demonstrated</div>
                  <ul className="text-xs text-[#F8FAFC] space-y-1">
                    {evaluation.strengths.map((s, i) => (
                      <li key={i}>• {s}</li>
                    ))}
                  </ul>
                </div>
                <div className="p-4 rounded-xl bg-[#0B1020]/70 border border-white/[0.06] space-y-1.5">
                  <div className="text-xs font-semibold text-[#8B5CF6]">Identified Skill Gaps</div>
                  <ul className="text-xs text-[#F8FAFC] space-y-1">
                    {evaluation.gaps.map((g, i) => (
                      <li key={i}>• {g}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-[#94A3B8]">
                  Personalized Improvement Plan
                </div>
                <p className="text-sm text-[#F8FAFC] leading-relaxed">
                  {evaluation.improvementPlan}
                </p>
              </div>

              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-[#94A3B8]">
                    Recommended Learning Missions
                  </div>
                  <button
                    type="button"
                    disabled={missionsAdded}
                    onClick={handleAddRecommendedMissions}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#4169E1] hover:bg-[#3557C7] disabled:opacity-60 text-xs font-semibold text-[#F8FAFC] cursor-pointer"
                  >
                    {missionsAdded ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Added to Growth Journey</span>
                      </>
                    ) : (
                      <>
                        <PlusCircle className="w-3.5 h-3.5" />
                        <span>Save All to Growth Journey</span>
                      </>
                    )}
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {evaluation.recommendedMissions.map((m, i) => (
                    <div
                      key={i}
                      className="p-3.5 rounded-xl bg-[#0B1020]/70 border border-white/[0.06] space-y-1"
                    >
                      <div className="text-xs font-semibold text-[#F8FAFC]">{m.title}</div>
                      <div className="text-[11px] font-mono-tabular text-[#22D3EE]">
                        {m.cadence} · +{m.xpValue} XP
                      </div>
                      <p className="text-xs text-[#94A3B8]">{m.notes}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Assessment History */}
      <section className="surface-card rounded-2xl p-6 space-y-4">
        <h2 className="font-display text-base font-semibold text-[#F8FAFC]">
          Skill Assessment History ({assessments.length})
        </h2>
        {assessments.length === 0 ? (
          <div className="py-8 text-center space-y-2 text-sm text-[#94A3B8]">
            <Layers className="w-8 h-8 text-[#4169E1] mx-auto" />
            <p>Complete your first diagnostic test above to track skill growth over time.</p>
          </div>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {assessments.map((item) => (
              <div key={item.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="text-sm font-semibold text-[#F8FAFC]">{item.topic}</div>
                  <div className="text-xs text-[#94A3B8] capitalize">
                    {item.category.replace('_', ' ')} · {item.correctAnswers}/{item.totalQuestions}{' '}
                    correct
                    {item.gaps.length > 0 ? ` · Gaps: ${item.gaps.slice(0, 2).join(', ')}` : ''}
                  </div>
                </div>
                <div className="font-mono-tabular text-base font-bold text-[#22D3EE]">
                  {Math.round(item.score)}%
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
