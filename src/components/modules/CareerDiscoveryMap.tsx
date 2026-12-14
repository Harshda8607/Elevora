import React, { useMemo, useState } from 'react';
import { Bookmark, CheckSquare, Compass, GitCompare, Loader2, Sparkles, Trash2 } from 'lucide-react';
import { apiFetch } from '../../lib/firestoreService';
import { SkillGapRadarChart } from '../Charts';
import type {
  AcademicRecord,
  CareerDnaDimension,
  CareerPath,
  EvidenceItem,
  StudentProfile,
} from '../../types/elevora';

interface GeneratedCareerPath {
  roleTitle: string;
  matchScore: number;
  whyRecommended: string;
  requiredSkills: string[];
  missingSkills: string[];
  tools: string[];
  qualifications: string;
  roadmapSummary: string;
  readinessSteps: string[];
}

interface CareerDiscoveryMapProps {
  profile: StudentProfile;
  academics: AcademicRecord[];
  evidence: EvidenceItem[];
  savedPaths: CareerPath[];
  onSavePath: (
    path: Omit<CareerPath, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => Promise<void>;
  onDeletePath: (id: string) => Promise<void>;
}

export const CareerDiscoveryMap: React.FC<CareerDiscoveryMapProps> = ({
  profile,
  academics,
  evidence,
  savedPaths,
  onSavePath,
  onDeletePath,
}) => {
  const [focusRole, setFocusRole] = useState(profile.targetRole || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [generatedPaths, setGeneratedPaths] = useState<GeneratedCareerPath[]>([]);
  const [careerDna, setCareerDna] = useState<CareerDnaDimension[]>([]);
  const [selectedIndex, setSelectedIndex] = useState<number>(0);

  // Future Path Simulator comparison state
  const [compareA, setCompareA] = useState<string>('');
  const [compareB, setCompareB] = useState<string>('');
  const [savingTitle, setSavingTitle] = useState<string | null>(null);

  const allPool = useMemo(() => {
    const merged: Array<GeneratedCareerPath & { id?: string; isSaved: boolean }> = [
      ...savedPaths.map((p) => ({ ...p, isSaved: true })),
    ];
    for (const gp of generatedPaths) {
      if (!merged.some((m) => m.roleTitle.toLowerCase() === gp.roleTitle.toLowerCase())) {
        merged.push({ ...gp, isSaved: false });
      }
    }
    return merged;
  }, [savedPaths, generatedPaths]);

  const activeCareer = allPool[selectedIndex] ?? allPool[0] ?? null;

  const studentSkillSet = useMemo(
    () =>
      new Set(
        [...profile.technicalSkills, ...profile.softSkills].map((s) => s.toLowerCase()),
      ),
    [profile.technicalSkills, profile.softSkills],
  );

  const radarData = useMemo(() => {
    if (!activeCareer || activeCareer.requiredSkills.length < 3) return [];
    return activeCareer.requiredSkills.slice(0, 6).map((skill) => ({
      label: skill,
      current: studentSkillSet.has(skill.toLowerCase()) ? 82 : 28,
      target: 90,
    }));
  }, [activeCareer, studentSkillSet]);

  const handleDiscover = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const academicSummary = academics
        .slice(0, 12)
        .map((a) => `${a.subject} (${Math.round((a.score / a.maxScore) * 100)}%)`)
        .join(', ');
      const evidenceSummary = evidence
        .slice(0, 8)
        .map((ev) => `${ev.category}: ${ev.title} (${ev.issuerOrStack})`)
        .join('; ');

      const data = await apiFetch<{
        careerPaths: GeneratedCareerPath[];
        careerDna: CareerDnaDimension[];
      }>('/api/ai/career-discovery', {
        method: 'POST',
        body: JSON.stringify({
          profile,
          academicSummary,
          evidenceSummary,
          focusRole: focusRole.trim(),
        }),
      });

      setGeneratedPaths(data.careerPaths ?? []);
      setCareerDna(data.careerDna ?? []);
      if (data.careerPaths?.length) {
        setSelectedIndex(savedPaths.length);
        setCompareA(data.careerPaths[0]?.roleTitle ?? '');
        setCompareB(data.careerPaths[1]?.roleTitle ?? savedPaths[0]?.roleTitle ?? '');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Career discovery failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (path: GeneratedCareerPath) => {
    setSavingTitle(path.roleTitle);
    try {
      await onSavePath(path);
    } finally {
      setSavingTitle(null);
    }
  };

  const pathA = allPool.find((p) => p.roleTitle === compareA) ?? allPool[0] ?? null;
  const pathB = allPool.find((p) => p.roleTitle === compareB) ?? allPool[1] ?? null;

  return (
    <div className="space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-bold text-[#F8FAFC]">
            AI Career Discovery Map & Future Path Simulator
          </h1>
          <p className="text-sm text-[#94A3B8]">
            Discover roles aligned with your real skills, academics, and portfolio—and simulate
            the readiness gap before you apply.
          </p>
        </div>

        <form onSubmit={handleDiscover} className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={focusRole}
            onChange={(e) => setFocusRole(e.target.value)}
            placeholder="Optional role (e.g., ML Engineer)"
            className="px-3.5 py-2 rounded-lg bg-[#0B1020] border border-white/[0.12] text-sm text-[#F8FAFC] focus:outline-none focus:border-[#4169E1] w-64"
          />
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#4169E1] hover:bg-[#3557C7] disabled:opacity-60 text-sm font-semibold text-[#F8FAFC] cursor-pointer whitespace-nowrap"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            <span>{loading ? 'Mapping Careers...' : 'Generate Career Map'}</span>
          </button>
        </form>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-400/30 text-sm text-red-200">
          {error}
        </div>
      )}

      {/* Career DNA Breakdown */}
      {careerDna.length > 0 && (
        <section className="surface-card rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-[#F8FAFC]">
            AI Career DNA Profile
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {careerDna.map((dim) => (
              <div
                key={dim.dimension}
                className="p-4 rounded-xl bg-[#0B1020]/70 border border-white/[0.06] space-y-2"
              >
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-[#F8FAFC]">{dim.dimension}</span>
                  <span className="font-mono-tabular text-[#22D3EE]">{Math.round(dim.score)}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                  <div
                    className="h-full bg-[#4169E1]"
                    style={{ width: `${Math.min(100, Math.max(0, dim.score))}%` }}
                  />
                </div>
                <p className="text-xs text-[#94A3B8]">{dim.insight}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {allPool.length === 0 ? (
        <div className="surface-card rounded-2xl p-12 text-center space-y-3">
          <Compass className="w-10 h-10 text-[#22D3EE] mx-auto" />
          <h2 className="font-display text-lg font-semibold text-[#F8FAFC]">
            No Career Roadmaps Generated Yet
          </h2>
          <p className="text-sm text-[#94A3B8] max-w-lg mx-auto">
            Click "Generate Career Map" above to receive tailored career options with skill gap
            radars, tools, qualifications, and opportunity readiness checklists based on your
            Identity Hub.
          </p>
        </div>
      ) : (
        <>
          {/* Path Selector + Active Career Detail & Skill Gap Radar */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-4 space-y-3">
              <h2 className="text-xs font-medium text-[#94A3B8] uppercase tracking-wider">
                Explored & Saved Paths ({allPool.length})
              </h2>
              {allPool.map((path, idx) => {
                const selected = idx === selectedIndex;
                return (
                  <div
                    key={`${path.roleTitle}-${idx}`}
                    onClick={() => setSelectedIndex(idx)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') setSelectedIndex(idx);
                    }}
                    className={`rounded-xl p-4 cursor-pointer transition-colors border ${
                      selected
                        ? 'bg-[#4169E1]/15 border-[#4169E1]/60'
                        : 'surface-card hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-[#F8FAFC]">{path.roleTitle}</div>
                        <div className="text-xs text-[#94A3B8] mt-0.5">
                          {path.isSaved ? 'Saved to profile' : 'AI recommendation'} ·{' '}
                          {path.missingSkills.length} skill gap(s)
                        </div>
                      </div>
                      <span className="font-mono-tabular text-xs font-semibold text-[#22D3EE]">
                        {Math.round(path.matchScore)}%
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {activeCareer && (
              <div className="lg:col-span-8 surface-card rounded-2xl p-6 space-y-6">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/[0.06] pb-4">
                  <div className="space-y-1">
                    <div className="text-xs text-[#22D3EE] font-mono-tabular">
                      {Math.round(activeCareer.matchScore)}% Alignment Score
                    </div>
                    <h3 className="font-display text-xl font-bold text-[#F8FAFC]">
                      {activeCareer.roleTitle}
                    </h3>
                  </div>

                  <div className="flex items-center gap-2">
                    {!activeCareer.isSaved ? (
                      <button
                        type="button"
                        onClick={() => handleSave(activeCareer)}
                        disabled={savingTitle === activeCareer.roleTitle}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#4169E1] hover:bg-[#3557C7] text-xs font-semibold text-[#F8FAFC] cursor-pointer"
                      >
                        <Bookmark className="w-3.5 h-3.5" />
                        <span>
                          {savingTitle === activeCareer.roleTitle ? 'Saving...' : 'Save Career Path'}
                        </span>
                      </button>
                    ) : (
                      activeCareer.id && (
                        <button
                          type="button"
                          onClick={() => onDeletePath(activeCareer.id!)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-white/[0.1] hover:border-red-400/40 text-xs text-[#94A3B8] hover:text-red-300 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remove</span>
                        </button>
                      )
                    )}
                  </div>
                </div>

                {/* Why Recommended */}
                <div className="space-y-1.5">
                  <h4 className="text-xs font-semibold text-[#94A3B8]">
                    Why This Career Fits Your Profile
                  </h4>
                  <p className="text-sm text-[#F8FAFC] leading-relaxed">
                    {activeCareer.whyRecommended}
                  </p>
                </div>

                {/* Skill Gap Radar + Required vs Missing */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                  <div className="p-4 rounded-xl bg-[#0B1020]/60 border border-white/[0.06]">
                    <SkillGapRadarChart data={radarData} size={260} />
                  </div>

                  <div className="space-y-4">
                    <div>
                      <h4 className="text-xs font-semibold text-[#94A3B8] mb-1.5">
                        Required Skills & Tools
                      </h4>
                      <div className="text-xs text-[#F8FAFC] leading-relaxed">
                        {[...activeCareer.requiredSkills, ...activeCareer.tools].join(' · ')}
                      </div>
                    </div>

                    <div>
                      <h4 className="text-xs font-semibold text-[#22D3EE] mb-1.5">
                        Missing Skills to Acquire
                      </h4>
                      <div className="text-xs text-[#F8FAFC] leading-relaxed">
                        {activeCareer.missingSkills.length > 0
                          ? activeCareer.missingSkills.join(' · ')
                          : 'No major core skill gaps detected'}
                      </div>
                    </div>

                    <div>
                      <h4 className="text-xs font-semibold text-[#94A3B8] mb-1">
                        Recommended Qualifications
                      </h4>
                      <p className="text-xs text-[#94A3B8]">{activeCareer.qualifications}</p>
                    </div>
                  </div>
                </div>

                {/* Visual Roadmap & Opportunity Readiness */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2 border-t border-white/[0.06]">
                  <div className="space-y-2">
                    <h4 className="text-xs font-semibold text-[#94A3B8]">Career Roadmap</h4>
                    <p className="text-xs text-[#F8FAFC] leading-relaxed whitespace-pre-line">
                      {activeCareer.roadmapSummary}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <h4 className="text-xs font-semibold text-[#94A3B8] flex items-center gap-1.5">
                      <CheckSquare className="w-3.5 h-3.5 text-[#22D3EE]" />
                      <span>Opportunity Readiness Checklist</span>
                    </h4>
                    <ul className="space-y-2">
                      {activeCareer.readinessSteps.map((step, i) => (
                        <li key={i} className="text-xs text-[#F8FAFC] flex items-start gap-2">
                          <span className="font-mono-tabular text-[#22D3EE]">{i + 1}.</span>
                          <span>{step}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* Future Path Simulator (Side-by-Side Comparison) */}
          {allPool.length >= 2 && pathA && pathB && (
            <section className="surface-card rounded-2xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <GitCompare className="w-4 h-4 text-[#22D3EE]" />
                  <h2 className="font-display text-base font-semibold text-[#F8FAFC]">
                    Future Path Simulator
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <select
                    value={pathA.roleTitle}
                    onChange={(e) => setCompareA(e.target.value)}
                    className="px-3 py-1.5 rounded-lg bg-[#0B1020] border border-white/[0.1] text-xs text-[#F8FAFC]"
                  >
                    {allPool.map((p, i) => (
                      <option key={`a-${i}`} value={p.roleTitle}>
                        Path A: {p.roleTitle}
                      </option>
                    ))}
                  </select>
                  <span className="text-xs text-[#94A3B8]">vs</span>
                  <select
                    value={pathB.roleTitle}
                    onChange={(e) => setCompareB(e.target.value)}
                    className="px-3 py-1.5 rounded-lg bg-[#0B1020] border border-white/[0.1] text-xs text-[#F8FAFC]"
                  >
                    {allPool.map((p, i) => (
                      <option key={`b-${i}`} value={p.roleTitle}>
                        Path B: {p.roleTitle}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {[pathA, pathB].map((item, idx) => (
                  <div
                    key={`${item.roleTitle}-sim-${idx}`}
                    className="p-5 rounded-xl bg-[#0B1020]/70 border border-white/[0.06] space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="font-display font-semibold text-[#F8FAFC]">
                        {item.roleTitle}
                      </h3>
                      <span className="font-mono-tabular text-sm font-semibold text-[#22D3EE]">
                        {Math.round(item.matchScore)}% Match
                      </span>
                    </div>
                    <div className="text-xs text-[#94A3B8]">
                      <strong className="text-[#F8FAFC]">Missing Skills:</strong>{' '}
                      {item.missingSkills.join(', ') || 'None'}
                    </div>
                    <div className="text-xs text-[#94A3B8]">
                      <strong className="text-[#F8FAFC]">Core Tools:</strong>{' '}
                      {item.tools.join(', ')}
                    </div>
                    <div className="text-xs text-[#94A3B8]">
                      <strong className="text-[#F8FAFC]">Qualifications:</strong>{' '}
                      {item.qualifications}
                    </div>
                    <div className="text-xs text-[#94A3B8]">
                      <strong className="text-[#F8FAFC]">Next Milestone:</strong>{' '}
                      {item.readinessSteps[0] || 'Begin roadmap phase 1'}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
};
