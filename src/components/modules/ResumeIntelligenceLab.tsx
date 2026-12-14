import React, { useMemo, useState } from 'react';
import { Download, FileText, Loader2, Sparkles, Trash2, Upload } from 'lucide-react';
import { auth } from '../../lib/firebase';
import { apiFetch } from '../../lib/firestoreService';
import type {
  AcademicRecord,
  EvidenceItem,
  ResumeRecord,
  StudentProfile,
} from '../../types/elevora';

interface ResumeAuditResponse {
  atsScore: number;
  extractedSkills: string[];
  missingSections: string[];
  strengths: string[];
  suggestions: string[];
  jdMatchScore: number;
  jdComparisonNotes: string;
  missingJdKeywords: string[];
}

interface ResumeIntelligenceLabProps {
  profile: StudentProfile;
  academics: AcademicRecord[];
  evidence: EvidenceItem[];
  savedResumes: ResumeRecord[];
  onSaveResume: (
    rec: Omit<ResumeRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => Promise<void>;
  onDeleteResume: (id: string) => Promise<void>;
}

const TEMPLATES = [
  { id: 'Executive Minimal', desc: 'Clean single-column layout for software, product, and analyst roles.' },
  { id: 'Technical Matrix', desc: 'Skills-first hierarchy spotlighting projects and stack depth.' },
  { id: 'Academic Research', desc: 'Highlights coursework, GPA metrics, and verified research evidence.' },
] as const;

export const ResumeIntelligenceLab: React.FC<ResumeIntelligenceLabProps> = ({
  profile,
  academics,
  evidence,
  savedResumes,
  onSaveResume,
  onDeleteResume,
}) => {
  const [activeTab, setActiveTab] = useState<'audit' | 'builder'>('audit');
  const [resumeTitle, setResumeTitle] = useState('Primary Resume Audit');
  const [targetRole, setTargetRole] = useState(profile.targetRole || '');
  const [resumeText, setResumeText] = useState('');
  const [jobDescription, setJobDescription] = useState('');

  const [uploading, setUploading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [audit, setAudit] = useState<ResumeAuditResponse | null>(null);

  const [selectedTemplate, setSelectedTemplate] = useState<string>('Executive Minimal');

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const user = auth.currentUser;
      if (!user) throw new Error('Please sign in first.');
      const token = await user.getIdToken();
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch('/api/resume/parse', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const data = (await res.json()) as { extractedText?: string; fileName?: string; error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Could not parse resume file.');
      }
      setResumeText(data.extractedText || '');
      if (data.fileName) {
        setResumeTitle(data.fileName.replace(/\.[^/.]+$/, ''));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resumeText.trim()) {
      setError('Upload a PDF/DOCX file or paste your resume text first.');
      return;
    }
    setAnalyzing(true);
    setError(null);
    try {
      const data = await apiFetch<ResumeAuditResponse>('/api/ai/resume-analyze', {
        method: 'POST',
        body: JSON.stringify({
          resumeText,
          targetJobRole: targetRole,
          jobDescription,
        }),
      });
      setAudit(data);

      await onSaveResume({
        title: resumeTitle.trim() || 'Resume Audit',
        targetJobRole: targetRole,
        rawTextSummary: resumeText.slice(0, 3800),
        extractedSkills: data.extractedSkills ?? [],
        missingSections: data.missingSections ?? [],
        atsScore: data.atsScore ?? 0,
        suggestionsSummary: (data.suggestions ?? []).join(' | '),
        jdMatchScore: data.jdMatchScore ?? 0,
        jdComparisonNotes: data.jdComparisonNotes ?? '',
        templateName: selectedTemplate,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Resume analysis failed.');
    } finally {
      setAnalyzing(false);
    }
  };

  // Build authentic template text strictly from user's real saved data
  const generatedTemplateMarkdown = useMemo(() => {
    const lines: string[] = [];
    lines.push(`# ${profile.fullName}`);
    lines.push(`${profile.email}${profile.locationPreference ? ` · ${profile.locationPreference}` : ''}`);
    if (profile.targetRole) lines.push(`Target Role: ${profile.targetRole}`);
    lines.push('');

    if (profile.bio) {
      lines.push('## Summary');
      lines.push(profile.bio);
      lines.push('');
    }

    if (selectedTemplate === 'Technical Matrix' && (profile.technicalSkills.length > 0 || profile.softSkills.length > 0)) {
      lines.push('## Skills Matrix');
      if (profile.technicalSkills.length > 0) {
        lines.push(`- **Technical:** ${profile.technicalSkills.join(', ')}`);
      }
      if (profile.softSkills.length > 0) {
        lines.push(`- **Interpersonal:** ${profile.softSkills.join(', ')}`);
      }
      lines.push('');
    }

    lines.push('## Education');
    lines.push(
      `${profile.degree || 'Degree in progress'} — ${profile.institution || 'Institution'} (Class of ${profile.graduationYear})`,
    );
    if (academics.length > 0) {
      const avg =
        Math.round(
          (academics.reduce((s, r) => s + (r.maxScore > 0 ? (r.score / r.maxScore) * 100 : 0), 0) /
            academics.length) *
            10,
        ) / 10;
      lines.push(`- Coursework Average: ${avg}% across ${academics.length} logged subjects`);
      lines.push(`- Key Coursework: ${academics.slice(0, 5).map((a) => a.subject).join(', ')}`);
    }
    lines.push('');

    if (evidence.length > 0) {
      lines.push('## Projects, Certificates & Achievements');
      for (const item of evidence) {
        lines.push(`### ${item.title}${item.dateLabel ? ` (${item.dateLabel})` : ''}`);
        if (item.issuerOrStack) lines.push(`*${item.issuerOrStack}*`);
        if (item.description) lines.push(`- ${item.description}`);
        if (item.proofUrl) lines.push(`- Proof: ${item.proofUrl}`);
      }
      lines.push('');
    }

    if (selectedTemplate !== 'Technical Matrix' && (profile.technicalSkills.length > 0 || profile.softSkills.length > 0)) {
      lines.push('## Skills');
      if (profile.technicalSkills.length > 0) {
        lines.push(`- **Technical:** ${profile.technicalSkills.join(', ')}`);
      }
      if (profile.softSkills.length > 0) {
        lines.push(`- **Soft Skills:** ${profile.softSkills.join(', ')}`);
      }
    }

    return lines.join('\n');
  }, [profile, academics, evidence, selectedTemplate]);

  const handleDownloadTemplate = () => {
    const blob = new Blob([generatedTemplateMarkdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(profile.fullName || 'resume').toLowerCase().replace(/\s+/g, '_')}_${selectedTemplate.toLowerCase().replace(/\s+/g, '_')}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-bold text-[#F8FAFC]">
            Resume Intelligence Lab
          </h1>
          <p className="text-sm text-[#94A3B8]">
            Upload PDF or DOCX resumes for structural audits and job-description matching, or
            assemble a clean resume directly from your verified ELEVORA profile.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0B1020] border border-white/[0.08] shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('audit')}
            className={`px-4 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              activeTab === 'audit'
                ? 'bg-[#4169E1] text-[#F8FAFC]'
                : 'text-[#94A3B8] hover:text-[#F8FAFC]'
            }`}
          >
            Audit & JD Match
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('builder')}
            className={`px-4 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              activeTab === 'builder'
                ? 'bg-[#4169E1] text-[#F8FAFC]'
                : 'text-[#94A3B8] hover:text-[#F8FAFC]'
            }`}
          >
            Template Builder
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-400/30 text-sm text-red-200">
          {error}
        </div>
      )}

      {activeTab === 'audit' ? (
        <div className="space-y-8">
          <form onSubmit={handleAnalyze} className="surface-card rounded-2xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#121A30] border border-white/[0.15] hover:border-[#4169E1] text-xs font-medium text-[#F8FAFC] cursor-pointer">
                  {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4 text-[#22D3EE]" />}
                  <span>{uploading ? 'Extracting Text...' : 'Upload PDF / DOCX / TXT'}</span>
                  <input
                    type="file"
                    accept=".pdf,.docx,.txt"
                    onChange={handleFileUpload}
                    disabled={uploading}
                    className="hidden"
                  />
                </label>
                <span className="text-xs text-[#94A3B8]">Max 5 MB</span>
              </div>

              <div className="flex items-center gap-3">
                <input
                  type="text"
                  value={resumeTitle}
                  onChange={(e) => setResumeTitle(e.target.value)}
                  placeholder="Resume label"
                  className="px-3 py-1.5 rounded-lg bg-[#0B1020] border border-white/[0.1] text-xs text-[#F8FAFC]"
                />
                <input
                  type="text"
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value)}
                  placeholder="Target role (e.g., Data Engineer)"
                  className="px-3 py-1.5 rounded-lg bg-[#0B1020] border border-white/[0.1] text-xs text-[#F8FAFC]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <label className="block space-y-1.5 text-xs text-[#94A3B8]">
                <span>Resume Content (Extracted or Pasted) *</span>
                <textarea
                  rows={10}
                  value={resumeText}
                  onChange={(e) => setResumeText(e.target.value)}
                  placeholder="Upload a PDF/DOCX file above or paste your resume text here..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B1020] border border-white/[0.1] text-xs text-[#F8FAFC] leading-relaxed focus:outline-none focus:border-[#4169E1]"
                />
              </label>

              <label className="block space-y-1.5 text-xs text-[#94A3B8]">
                <span>Target Job Description (Optional — for JD Match Comparison)</span>
                <textarea
                  rows={10}
                  value={jobDescription}
                  onChange={(e) => setJobDescription(e.target.value)}
                  placeholder="Paste a job description here to compare required skills, keywords, and alignment..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B1020] border border-white/[0.1] text-xs text-[#F8FAFC] leading-relaxed focus:outline-none focus:border-[#4169E1]"
                />
              </label>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={analyzing || !resumeText.trim()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#4169E1] hover:bg-[#3557C7] disabled:opacity-50 text-sm font-semibold text-[#F8FAFC] cursor-pointer"
              >
                {analyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                <span>{analyzing ? 'Auditing Resume...' : 'Analyze & Save Audit'}</span>
              </button>
            </div>
          </form>

          {audit && (
            <section className="surface-card rounded-2xl p-6 space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-b border-white/[0.06] pb-5">
                <div>
                  <div className="text-xs text-[#94A3B8]">Structure & ATS Score</div>
                  <div className="font-mono-tabular text-3xl font-bold text-[#22D3EE] mt-1">
                    {Math.round(audit.atsScore)}%
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#94A3B8]">Job Description Match</div>
                  <div className="font-mono-tabular text-3xl font-bold text-[#8B5CF6] mt-1">
                    {jobDescription.trim() ? `${Math.round(audit.jdMatchScore)}%` : 'N/A'}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#94A3B8]">Missing Sections</div>
                  <div className="font-mono-tabular text-3xl font-bold text-[#F8FAFC] mt-1">
                    {audit.missingSections.length}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-3">
                  <h3 className="text-xs font-semibold text-[#22D3EE]">Extracted Skills</h3>
                  <p className="text-xs text-[#F8FAFC] leading-relaxed">
                    {audit.extractedSkills.join(' · ') || 'No explicit skills detected'}
                  </p>
                  <h3 className="text-xs font-semibold text-[#8B5CF6] pt-2">Missing Sections</h3>
                  <p className="text-xs text-[#F8FAFC]">
                    {audit.missingSections.join(' · ') || 'All standard resume sections present'}
                  </p>
                  {audit.missingJdKeywords.length > 0 && (
                    <>
                      <h3 className="text-xs font-semibold text-[#94A3B8] pt-2">
                        Missing Job-Description Keywords
                      </h3>
                      <p className="text-xs text-[#F8FAFC]">
                        {audit.missingJdKeywords.join(' · ')}
                      </p>
                    </>
                  )}
                </div>

                <div className="space-y-3">
                  <h3 className="text-xs font-semibold text-[#94A3B8]">
                    Professional Improvement Suggestions
                  </h3>
                  <ul className="space-y-2 text-xs text-[#F8FAFC]">
                    {audit.suggestions.map((s, idx) => (
                      <li key={idx}>• {s}</li>
                    ))}
                  </ul>
                  {audit.jdComparisonNotes && (
                    <p className="text-xs text-[#94A3B8] pt-2">{audit.jdComparisonNotes}</p>
                  )}
                </div>
              </div>
            </section>
          )}
        </div>
      ) : (
        /* Resume Template Builder */
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 surface-card rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-base font-semibold text-[#F8FAFC]">
              Select Resume Template
            </h2>
            <p className="text-xs text-[#94A3B8]">
              Populated automatically from your real Identity Hub, Academic records, and Evidence
              Portfolio.
            </p>
            <div className="space-y-2.5">
              {TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => setSelectedTemplate(tpl.id)}
                  className={`w-full p-3.5 rounded-xl text-left border transition-colors cursor-pointer ${
                    selectedTemplate === tpl.id
                      ? 'bg-[#4169E1]/15 border-[#4169E1] text-[#F8FAFC]'
                      : 'bg-[#0B1020]/70 border-white/[0.08] text-[#94A3B8] hover:text-[#F8FAFC]'
                  }`}
                >
                  <div className="text-sm font-semibold text-[#F8FAFC]">{tpl.id}</div>
                  <div className="text-xs text-[#94A3B8] mt-0.5">{tpl.desc}</div>
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#4169E1] hover:bg-[#3557C7] text-xs font-semibold text-[#F8FAFC] cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Download Template (.md)</span>
            </button>
          </div>

          <div className="lg:col-span-8 surface-card rounded-2xl p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-[#F8FAFC]">
                Live Preview — {selectedTemplate}
              </h2>
              <span className="text-xs text-[#22D3EE]">Grounded in verified data</span>
            </div>
            <pre className="p-5 rounded-xl bg-[#0B1020] border border-white/[0.08] text-xs text-[#F8FAFC] whitespace-pre-wrap font-mono-tabular leading-relaxed overflow-x-auto max-h-[520px]">
              {generatedTemplateMarkdown}
            </pre>
          </div>
        </section>
      )}

      {/* Saved Resume Audits */}
      <section className="surface-card rounded-2xl p-6 space-y-4">
        <h2 className="font-display text-base font-semibold text-[#F8FAFC]">
          Saved Resume History ({savedResumes.length})
        </h2>
        {savedResumes.length === 0 ? (
          <div className="py-6 text-center text-sm text-[#94A3B8]">
            <FileText className="w-8 h-8 text-[#4169E1] mx-auto mb-2" />
            No resume audits saved yet.
          </div>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {savedResumes.map((rec) => (
              <div key={rec.id} className="py-3.5 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#F8FAFC] truncate">{rec.title}</div>
                  <div className="text-xs text-[#94A3B8] mt-0.5">
                    Target: {rec.targetJobRole || 'General'} · ATS {Math.round(rec.atsScore)}%
                    {rec.jdMatchScore > 0 ? ` · JD Match ${Math.round(rec.jdMatchScore)}%` : ''}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteResume(rec.id)}
                  className="p-2 text-[#94A3B8] hover:text-red-300 cursor-pointer shrink-0"
                  aria-label="Delete resume audit"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
