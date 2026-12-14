import React, { useMemo, useState } from 'react';
import { AlertCircle, Loader2, Plus, Sparkles, Trash2 } from 'lucide-react';
import { apiFetch } from '../../lib/firestoreService';
import { FIELD_LIMITS } from '../../lib/validation';
import { AcademicBarChart } from '../Charts';
import type { AcademicRecord, StudentProfile } from '../../types/elevora';

interface AcademicAnalysisResult {
  strongSubjects: string[];
  weakSubjects: string[];
  estimatedNextTermAverage: number;
  estimateRangeLabel: string;
  estimateDisclaimer: string;
  overallDiagnosis: string;
  improvementPlan: Array<{
    subject: string;
    priority: string;
    actionStep: string;
  }>;
}

interface AcademicIntelligenceProps {
  profile: StudentProfile;
  records: AcademicRecord[];
  onAddRecord: (
    rec: Omit<AcademicRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => Promise<void>;
  onDeleteRecord: (id: string) => Promise<void>;
}

export const AcademicIntelligence: React.FC<AcademicIntelligenceProps> = ({
  profile,
  records,
  onAddRecord,
  onDeleteRecord,
}) => {
  const [subject, setSubject] = useState('');
  const [term, setTerm] = useState('Sem 1');
  const [score, setScore] = useState('82');
  const [maxScore, setMaxScore] = useState('100');
  const [credits, setCredits] = useState('4');
  const [category, setCategory] = useState('Core');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<AcademicAnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const stats = useMemo(() => {
    if (records.length === 0) {
      return { weightedAvg: 0, totalCredits: 0, strong: [] as AcademicRecord[], weak: [] as AcademicRecord[] };
    }
    let weightedSum = 0;
    let totalCredits = 0;
    for (const r of records) {
      const pct = r.maxScore > 0 ? (r.score / r.maxScore) * 100 : 0;
      const w = r.credits > 0 ? r.credits : 1;
      weightedSum += pct * w;
      totalCredits += w;
    }
    const sorted = [...records].sort(
      (a, b) => b.score / b.maxScore - a.score / a.maxScore,
    );
    return {
      weightedAvg: Math.round((weightedSum / totalCredits) * 10) / 10,
      totalCredits,
      strong: sorted.filter((r) => (r.score / r.maxScore) * 100 >= 75),
      weak: sorted.filter((r) => (r.score / r.maxScore) * 100 < 70),
    };
  }, [records]);

  const chartItems = useMemo(
    () =>
      records.map((r) => ({
        label: r.subject,
        percentage: r.maxScore > 0 ? (r.score / r.maxScore) * 100 : 0,
        term: r.term,
      })),
    [records],
  );

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const numScore = Number(score);
    const numMax = Number(maxScore);
    if (!subject.trim() || !term.trim()) {
      setError('Subject and term are required.');
      return;
    }
    if (numMax <= 0 || numScore < 0 || numScore > numMax) {
      setError('Score must be between 0 and Max Score.');
      return;
    }
    setSaving(true);
    try {
      await onAddRecord({
        subject,
        term,
        score: numScore,
        maxScore: numMax,
        credits: Number(credits) || 3,
        category,
        notes,
      });
      setSubject('');
      setNotes('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save record.');
    } finally {
      setSaving(false);
    }
  };

  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const text = await file.text();
      const lines = text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      let added = 0;
      for (const line of lines.slice(0, 15)) {
        const [sub, trm, sc, mx, cr] = line.split(',').map((s) => s.trim());
        if (!sub || sub.toLowerCase() === 'subject') continue;
        const parsedScore = Number(sc);
        const parsedMax = Number(mx) || 100;
        if (!Number.isFinite(parsedScore) || parsedScore > parsedMax) continue;
        await onAddRecord({
          subject: sub,
          term: trm || 'Imported',
          score: parsedScore,
          maxScore: parsedMax,
          credits: Number(cr) || 3,
          category: 'Imported',
          notes: '',
        });
        added++;
      }
      if (added === 0) {
        setError('No valid rows found. CSV format: Subject, Term, Score, MaxScore, Credits');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not import CSV.');
    } finally {
      e.target.value = '';
    }
  };

  const handleAnalyze = async () => {
    setAnalyzing(true);
    setError(null);
    try {
      const data = await apiFetch<AcademicAnalysisResult>('/api/ai/academic-intelligence', {
        method: 'POST',
        body: JSON.stringify({
          records,
          targetRole: profile.targetRole,
        }),
      });
      setAnalysis(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Academic analysis failed.');
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-bold text-[#F8FAFC]">
            Smart Academic Intelligence
          </h1>
          <p className="text-sm text-[#94A3B8]">
            Track subject-wise grades, analyze strong and weak domains, and generate realistic
            statistical projections.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="px-3.5 py-2 rounded-lg border border-white/[0.12] hover:border-white/25 text-xs font-medium text-[#F8FAFC] cursor-pointer">
            <span>Upload CSV Marks</span>
            <input type="file" accept=".csv,.txt" onChange={handleCsvUpload} className="hidden" />
          </label>
          <button
            type="button"
            onClick={handleAnalyze}
            disabled={analyzing || records.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#4169E1] hover:bg-[#3557C7] disabled:opacity-50 text-xs font-semibold text-[#F8FAFC] cursor-pointer"
          >
            {analyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            <span>{analyzing ? 'Analyzing Marks...' : 'Run AI Academic Analysis'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-400/30 text-sm text-red-200">
          {error}
        </div>
      )}

      {/* KPI Summary */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="surface-card rounded-xl p-5">
          <div className="text-xs text-[#94A3B8]">Weighted Average</div>
          <div className="font-mono-tabular text-2xl font-bold text-[#22D3EE] mt-1">
            {stats.weightedAvg}%
          </div>
          <div className="text-xs text-[#94A3B8] mt-1">
            Across {records.length} subject(s) · {stats.totalCredits} credits
          </div>
        </div>
        <div className="surface-card rounded-xl p-5">
          <div className="text-xs text-[#94A3B8]">Strong Subjects (&ge;75%)</div>
          <div className="font-mono-tabular text-2xl font-bold text-[#F8FAFC] mt-1">
            {stats.strong.length}
          </div>
          <div className="text-xs text-[#94A3B8] mt-1 truncate">
            {stats.strong.map((s) => s.subject).join(', ') || 'None yet'}
          </div>
        </div>
        <div className="surface-card rounded-xl p-5">
          <div className="text-xs text-[#94A3B8]">Priority Improvement (&lt;70%)</div>
          <div className="font-mono-tabular text-2xl font-bold text-[#8B5CF6] mt-1">
            {stats.weak.length}
          </div>
          <div className="text-xs text-[#94A3B8] mt-1 truncate">
            {stats.weak.map((s) => s.subject).join(', ') || 'None flagged'}
          </div>
        </div>
      </section>

      {/* Chart & Entry Form */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleAdd} className="lg:col-span-5 surface-card rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-[#F8FAFC]">
            Log Academic Subject
          </h2>
          <div className="grid grid-cols-2 gap-3">
            <label className="col-span-2 space-y-1 text-xs text-[#94A3B8]">
              <span>Subject Name *</span>
              <input
                type="text"
                required
                maxLength={FIELD_LIMITS.subjectMax}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g., Data Structures & Algorithms"
                className="w-full px-3 py-2 rounded-lg bg-[#0B1020] border border-white/[0.1] text-sm text-[#F8FAFC] focus:outline-none focus:border-[#4169E1]"
              />
            </label>
            <label className="space-y-1 text-xs text-[#94A3B8]">
              <span>Term / Semester *</span>
              <input
                type="text"
                required
                maxLength={FIELD_LIMITS.termMax}
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#0B1020] border border-white/[0.1] text-sm text-[#F8FAFC] focus:outline-none focus:border-[#4169E1]"
              />
            </label>
            <label className="space-y-1 text-xs text-[#94A3B8]">
              <span>Category</span>
              <input
                type="text"
                maxLength={FIELD_LIMITS.categoryMax}
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#0B1020] border border-white/[0.1] text-sm text-[#F8FAFC] focus:outline-none focus:border-[#4169E1]"
              />
            </label>
            <label className="space-y-1 text-xs text-[#94A3B8]">
              <span>Score Obtained *</span>
              <input
                type="number"
                step="0.1"
                required
                value={score}
                onChange={(e) => setScore(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#0B1020] border border-white/[0.1] text-sm font-mono-tabular text-[#F8FAFC] focus:outline-none focus:border-[#4169E1]"
              />
            </label>
            <label className="space-y-1 text-xs text-[#94A3B8]">
              <span>Max Score *</span>
              <input
                type="number"
                step="0.1"
                required
                value={maxScore}
                onChange={(e) => setMaxScore(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#0B1020] border border-white/[0.1] text-sm font-mono-tabular text-[#F8FAFC] focus:outline-none focus:border-[#4169E1]"
              />
            </label>
            <label className="space-y-1 text-xs text-[#94A3B8]">
              <span>Credits</span>
              <input
                type="number"
                step="0.5"
                min={0.5}
                max={20}
                value={credits}
                onChange={(e) => setCredits(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#0B1020] border border-white/[0.1] text-sm font-mono-tabular text-[#F8FAFC] focus:outline-none focus:border-[#4169E1]"
              />
            </label>
            <label className="space-y-1 text-xs text-[#94A3B8]">
              <span>Notes</span>
              <input
                type="text"
                maxLength={FIELD_LIMITS.academicNotesMax}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Lab or exam focus"
                className="w-full px-3 py-2 rounded-lg bg-[#0B1020] border border-white/[0.1] text-sm text-[#F8FAFC] focus:outline-none focus:border-[#4169E1]"
              />
            </label>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#4169E1] hover:bg-[#3557C7] disabled:opacity-60 text-sm font-semibold text-[#F8FAFC] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Subject Mark'}</span>
          </button>
        </form>

        <div className="lg:col-span-7 surface-card rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-[#F8FAFC]">
            Subject Performance Distribution
          </h2>
          <AcademicBarChart items={chartItems} />
        </div>
      </section>

      {/* AI Academic Intelligence Output with Explicit Estimate vs Guaranteed Disclaimer */}
      {analysis && (
        <section className="surface-card rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/[0.06] pb-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#F8FAFC]">
                AI Academic Projection & Improvement Plan
              </h2>
              <p className="text-xs text-[#94A3B8] mt-0.5">{analysis.overallDiagnosis}</p>
            </div>
            <div className="text-right">
              <div className="text-xs text-[#94A3B8]">Estimated Next-Term Average</div>
              <div className="font-mono-tabular text-2xl font-bold text-[#22D3EE]">
                ~{Math.round(analysis.estimatedNextTermAverage)}%
              </div>
              <div className="text-xs text-[#94A3B8]">{analysis.estimateRangeLabel}</div>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#8B5CF6]/10 border border-[#8B5CF6]/30 flex items-start gap-3 text-xs text-[#F8FAFC]">
            <AlertCircle className="w-4 h-4 text-[#22D3EE] shrink-0 mt-0.5" />
            <div>
              <strong>Statistical Estimate — Not a Guaranteed Result:</strong>{' '}
              {analysis.estimateDisclaimer}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-[#0B1020]/70 border border-white/[0.06] space-y-1.5">
              <div className="text-xs font-semibold text-[#22D3EE]">Strong Subjects</div>
              <div className="text-sm text-[#F8FAFC]">
                {analysis.strongSubjects.join(' · ') || 'Keep building momentum'}
              </div>
            </div>
            <div className="p-4 rounded-xl bg-[#0B1020]/70 border border-white/[0.06] space-y-1.5">
              <div className="text-xs font-semibold text-[#8B5CF6]">Needs Attention</div>
              <div className="text-sm text-[#F8FAFC]">
                {analysis.weakSubjects.join(' · ') || 'No weak subjects identified'}
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-xs font-semibold text-[#94A3B8]">Targeted Study Actions</h3>
            <div className="divide-y divide-white/[0.06]">
              {analysis.improvementPlan.map((step, idx) => (
                <div key={idx} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-medium text-[#F8FAFC]">{step.subject}</div>
                    <div className="text-xs text-[#94A3B8] mt-0.5">{step.actionStep}</div>
                  </div>
                  <span className="text-xs font-mono-tabular text-[#22D3EE] shrink-0">
                    {step.priority}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Logged Marks Table */}
      <section className="surface-card rounded-2xl p-6 space-y-4">
        <h2 className="font-display text-base font-semibold text-[#F8FAFC]">
          Academic Ledger ({records.length})
        </h2>
        {records.length === 0 ? (
          <p className="text-sm text-[#94A3B8] py-4">
            No marks logged yet. Enter a subject above or upload a CSV file (`Subject, Term, Score,
            MaxScore, Credits`).
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-white/[0.08] text-xs text-[#94A3B8]">
                <tr>
                  <th className="py-2.5 pr-4 font-medium">Subject</th>
                  <th className="py-2.5 pr-4 font-medium">Term</th>
                  <th className="py-2.5 pr-4 font-medium text-right">Score</th>
                  <th className="py-2.5 pr-4 font-medium text-right">Percent</th>
                  <th className="py-2.5 pr-4 font-medium text-right">Credits</th>
                  <th className="py-2.5 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {records.map((rec) => {
                  const pct = rec.maxScore > 0 ? Math.round((rec.score / rec.maxScore) * 100) : 0;
                  return (
                    <tr key={rec.id} className="hover:bg-white/[0.02]">
                      <td className="py-3 pr-4 font-medium text-[#F8FAFC]">{rec.subject}</td>
                      <td className="py-3 pr-4 text-xs text-[#94A3B8]">{rec.term}</td>
                      <td className="py-3 pr-4 text-right font-mono-tabular text-[#F8FAFC]">
                        {rec.score}/{rec.maxScore}
                      </td>
                      <td className="py-3 pr-4 text-right font-mono-tabular text-[#22D3EE]">
                        {pct}%
                      </td>
                      <td className="py-3 pr-4 text-right font-mono-tabular text-[#94A3B8]">
                        {rec.credits}
                      </td>
                      <td className="py-3 text-right">
                        <button
                          type="button"
                          onClick={() => onDeleteRecord(rec.id)}
                          className="p-1.5 text-[#94A3B8] hover:text-red-300 cursor-pointer"
                          aria-label="Delete academic record"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
