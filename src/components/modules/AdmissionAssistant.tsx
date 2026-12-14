import React, { useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  CheckCircle2,
  Circle,
  Loader2,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { apiFetch } from '../../lib/firestoreService';
import type { AdmissionPlan, StudentProfile } from '../../types/elevora';

interface AdmissionGuidance {
  courseOverview: string;
  eligibilitySummary: string;
  admissionSteps: string[];
  importantDatesGuidance: string;
  requiredDocuments: string[];
  verificationWarnings: string[];
}

interface AdmissionAssistantProps {
  profile: StudentProfile;
  savedPlans: AdmissionPlan[];
  onSavePlan: (
    plan: Omit<AdmissionPlan, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => Promise<void>;
  onToggleDoc: (plan: AdmissionPlan, docLabel: string) => Promise<void>;
  onDeletePlan: (id: string) => Promise<void>;
}

export const AdmissionAssistant: React.FC<AdmissionAssistantProps> = ({
  profile,
  savedPlans,
  onSavePlan,
  onToggleDoc,
  onDeletePlan,
}) => {
  const [programName, setProgramName] = useState('');
  const [institution, setInstitution] = useState('');
  const [countryOrRegion, setCountryOrRegion] = useState('');
  const [currentQualification, setCurrentQualification] = useState(profile.degree || '');
  const [academicAverage, setAcademicAverage] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guidance, setGuidance] = useState<AdmissionGuidance | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!programName.trim() || !institution.trim()) {
      setError('Please enter both a target program and institution.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<AdmissionGuidance>('/api/ai/admission-assistant', {
        method: 'POST',
        body: JSON.stringify({
          programName,
          institution,
          countryOrRegion,
          currentQualification,
          academicAverage,
        }),
      });
      setGuidance(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate admission guide.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveChecklist = async () => {
    if (!guidance) return;
    setSaving(true);
    try {
      await onSavePlan({
        programName,
        institution,
        countryOrRegion,
        eligibilitySummary: guidance.eligibilitySummary,
        importantDates: guidance.importantDatesGuidance,
        requiredDocuments: guidance.requiredDocuments,
        completedDocs: [],
        verificationNote: guidance.verificationWarnings.join(' · '),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <h1 className="font-display text-2xl font-bold text-[#F8FAFC]">
          AI Admission Assistant
        </h1>
        <p className="text-sm text-[#94A3B8]">
          Explore degree eligibility, application procedures, and document checklists—with clear
          flags on deadlines and requirements that require official portal verification.
        </p>
      </div>

      {/* Query Form */}
      <form onSubmit={handleSearch} className="surface-card rounded-2xl p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <label className="space-y-1 text-xs text-[#94A3B8]">
            <span>Target Course / Program *</span>
            <input
              type="text"
              required
              value={programName}
              onChange={(e) => setProgramName(e.target.value)}
              placeholder="e.g., M.S. in Computer Science"
              className="w-full px-3 py-2 rounded-lg bg-[#0B1020] border border-white/[0.1] text-sm text-[#F8FAFC]"
            />
          </label>
          <label className="space-y-1 text-xs text-[#94A3B8]">
            <span>University / Institution *</span>
            <input
              type="text"
              required
              value={institution}
              onChange={(e) => setInstitution(e.target.value)}
              placeholder="e.g., Georgia Tech / ETH Zurich"
              className="w-full px-3 py-2 rounded-lg bg-[#0B1020] border border-white/[0.1] text-sm text-[#F8FAFC]"
            />
          </label>
          <label className="space-y-1 text-xs text-[#94A3B8]">
            <span>Country / Region</span>
            <input
              type="text"
              value={countryOrRegion}
              onChange={(e) => setCountryOrRegion(e.target.value)}
              placeholder="e.g., USA, Germany, India"
              className="w-full px-3 py-2 rounded-lg bg-[#0B1020] border border-white/[0.1] text-sm text-[#F8FAFC]"
            />
          </label>
          <label className="space-y-1 text-xs text-[#94A3B8]">
            <span>Your Current Qualification</span>
            <input
              type="text"
              value={currentQualification}
              onChange={(e) => setCurrentQualification(e.target.value)}
              placeholder="e.g., B.Tech CSE Final Year"
              className="w-full px-3 py-2 rounded-lg bg-[#0B1020] border border-white/[0.1] text-sm text-[#F8FAFC]"
            />
          </label>
          <label className="space-y-1 text-xs text-[#94A3B8]">
            <span>Current GPA / Percentage</span>
            <input
              type="text"
              value={academicAverage}
              onChange={(e) => setAcademicAverage(e.target.value)}
              placeholder="e.g., 3.7/4.0 or 86%"
              className="w-full px-3 py-2 rounded-lg bg-[#0B1020] border border-white/[0.1] text-sm text-[#F8FAFC]"
            />
          </label>
          <div className="flex items-end">
            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#4169E1] hover:bg-[#3557C7] disabled:opacity-60 text-sm font-semibold text-[#F8FAFC] cursor-pointer"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              <span>{loading ? 'Preparing Guide...' : 'Generate Admission Guide'}</span>
            </button>
          </div>
        </div>
      </form>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-400/30 text-sm text-red-200">
          {error}
        </div>
      )}

      {/* AI Guidance Output */}
      {guidance && (
        <section className="surface-card rounded-2xl p-6 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/[0.06] pb-4">
            <div>
              <h2 className="font-display text-lg font-bold text-[#F8FAFC]">
                {programName} — {institution}
              </h2>
              <p className="text-xs text-[#94A3B8] mt-1">{guidance.courseOverview}</p>
            </div>
            <button
              type="button"
              onClick={handleSaveChecklist}
              disabled={saving}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#4169E1] hover:bg-[#3557C7] text-xs font-semibold text-[#F8FAFC] cursor-pointer"
            >
              <Bookmark className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving...' : 'Save Application Checklist'}</span>
            </button>
          </div>

          {/* Mandatory Official Verification Warning */}
          <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-400/30 space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-200">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>Verify Directly on Official {institution} Admissions Portal</span>
            </div>
            <ul className="text-xs text-amber-100/90 space-y-1">
              {guidance.verificationWarnings.map((w, i) => (
                <li key={i}>• {w}</li>
              ))}
            </ul>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div>
                <h3 className="text-xs font-semibold text-[#22D3EE] mb-1">
                  Eligibility Criteria Guidance
                </h3>
                <p className="text-xs text-[#F8FAFC] leading-relaxed">
                  {guidance.eligibilitySummary}
                </p>
              </div>
              <div>
                <h3 className="text-xs font-semibold text-[#94A3B8] mb-1">
                  Admission Cycle & Important Dates Guidance
                </h3>
                <p className="text-xs text-[#F8FAFC] leading-relaxed">
                  {guidance.importantDatesGuidance}
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <h3 className="text-xs font-semibold text-[#94A3B8] mb-1.5">
                  Admission Procedure Steps
                </h3>
                <ol className="space-y-1.5 text-xs text-[#F8FAFC]">
                  {guidance.admissionSteps.map((step, i) => (
                    <li key={i}>
                      <span className="font-mono-tabular text-[#22D3EE] mr-1.5">{i + 1}.</span>
                      {step}
                    </li>
                  ))}
                </ol>
              </div>
              <div>
                <h3 className="text-xs font-semibold text-[#94A3B8] mb-1.5">
                  Required Documents Checklist
                </h3>
                <ul className="space-y-1 text-xs text-[#F8FAFC]">
                  {guidance.requiredDocuments.map((docItem, i) => (
                    <li key={i}>• {docItem}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Saved Admission Checklists */}
      <section className="space-y-4">
        <h2 className="font-display text-base font-semibold text-[#F8FAFC]">
          Saved Admission Checklists ({savedPlans.length})
        </h2>
        {savedPlans.length === 0 ? (
          <div className="surface-card rounded-2xl p-8 text-center text-sm text-[#94A3B8]">
            No admission checklists saved yet. Generate a guide above and save it to track
            required documents.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {savedPlans.map((plan) => (
              <div key={plan.id} className="surface-card rounded-2xl p-6 space-y-4">
                <div className="flex items-start justify-between gap-3 border-b border-white/[0.06] pb-3">
                  <div>
                    <h3 className="font-display font-semibold text-[#F8FAFC]">
                      {plan.programName}
                    </h3>
                    <div className="text-xs text-[#94A3B8] mt-0.5">
                      {plan.institution}
                      {plan.countryOrRegion ? ` · ${plan.countryOrRegion}` : ''} ·{' '}
                      <span className="font-mono-tabular text-[#22D3EE]">
                        {plan.completedDocs.length}/{plan.requiredDocuments.length} docs ready
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeletePlan(plan.id)}
                    className="p-1.5 text-[#94A3B8] hover:text-red-300 cursor-pointer"
                    aria-label="Delete admission plan"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-2">
                  {plan.requiredDocuments.map((docLabel) => {
                    const done = plan.completedDocs.includes(docLabel);
                    return (
                      <button
                        key={docLabel}
                        type="button"
                        onClick={() => onToggleDoc(plan, docLabel)}
                        className="w-full flex items-center gap-2.5 text-left py-1 text-xs cursor-pointer"
                      >
                        {done ? (
                          <CheckCircle2 className="w-4 h-4 text-[#22D3EE] shrink-0" />
                        ) : (
                          <Circle className="w-4 h-4 text-[#94A3B8] shrink-0" />
                        )}
                        <span className={done ? 'line-through text-[#94A3B8]' : 'text-[#F8FAFC]'}>
                          {docLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {plan.verificationNote && (
                  <p className="text-[11px] text-amber-200/80 pt-2 border-t border-white/[0.06]">
                    Official check required: {plan.verificationNote}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
