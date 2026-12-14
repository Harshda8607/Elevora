import React, { useState } from 'react';
import { Award, ExternalLink, Plus, Trash2 } from 'lucide-react';
import type { EvidenceCategory, EvidenceItem, StudentProfile } from '../../types/elevora';
import { FIELD_LIMITS, isValidSafeUrl } from '../../lib/validation';

interface StudentIdentityHubProps {
  profile: StudentProfile;
  evidence: EvidenceItem[];
  onSaveProfile: (
    updates: Partial<Omit<StudentProfile, 'uid' | 'email' | 'createdAt' | 'updatedAt'>>,
  ) => Promise<void>;
  onAddEvidence: (
    item: Omit<EvidenceItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => Promise<void>;
  onDeleteEvidence: (id: string) => Promise<void>;
}

export const StudentIdentityHub: React.FC<StudentIdentityHubProps> = ({
  profile,
  evidence,
  onSaveProfile,
  onAddEvidence,
  onDeleteEvidence,
}) => {
  const [fullName, setFullName] = useState(profile.fullName);
  const [institution, setInstitution] = useState(profile.institution);
  const [degree, setDegree] = useState(profile.degree);
  const [graduationYear, setGraduationYear] = useState(String(profile.graduationYear));
  const [targetRole, setTargetRole] = useState(profile.targetRole);
  const [workStyle, setWorkStyle] = useState(profile.workStyle || 'Hybrid');
  const [locationPreference, setLocationPreference] = useState(profile.locationPreference);
  const [bio, setBio] = useState(profile.bio);

  const [interests, setInterests] = useState<string[]>(profile.interests);
  const [technicalSkills, setTechnicalSkills] = useState<string[]>(profile.technicalSkills);
  const [softSkills, setSoftSkills] = useState<string[]>(profile.softSkills);

  const [interestInput, setInterestInput] = useState('');
  const [techInput, setTechInput] = useState('');
  const [softInput, setSoftInput] = useState('');

  const [savingProfile, setSavingProfile] = useState(false);
  const [profileStatus, setProfileStatus] = useState<string | null>(null);

  // Evidence form
  const [evTitle, setEvTitle] = useState('');
  const [evCategory, setEvCategory] = useState<EvidenceCategory>('project');
  const [evIssuer, setEvIssuer] = useState('');
  const [evDate, setEvDate] = useState('');
  const [evUrl, setEvUrl] = useState('');
  const [evDesc, setEvDesc] = useState('');
  const [evSkills, setEvSkills] = useState('');
  const [evFilter, setEvFilter] = useState<'all' | EvidenceCategory>('all');
  const [savingEvidence, setSavingEvidence] = useState(false);
  const [evidenceError, setEvidenceError] = useState<string | null>(null);

  const addTag = (
    raw: string,
    list: string[],
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    clearInput: () => void,
    max: number,
  ) => {
    const parts = raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 0) return;
    const next = [...list];
    for (const part of parts) {
      if (!next.some((x) => x.toLowerCase() === part.toLowerCase()) && next.length < max) {
        next.push(part.slice(0, FIELD_LIMITS.skillItemMaxLen));
      }
    }
    setter(next);
    clearInput();
  };

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      setProfileStatus('Full name is required.');
      return;
    }
    setSavingProfile(true);
    setProfileStatus(null);
    try {
      await onSaveProfile({
        fullName,
        institution,
        degree,
        graduationYear: Number(graduationYear) || 2027,
        targetRole,
        workStyle,
        locationPreference,
        bio,
        interests,
        technicalSkills,
        softSkills,
      });
      setProfileStatus('Profile saved.');
    } catch (err) {
      setProfileStatus(err instanceof Error ? err.message : 'Failed to save profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleEvidenceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEvidenceError(null);
    if (!evTitle.trim()) {
      setEvidenceError('Please enter a title for your project, certificate, or achievement.');
      return;
    }
    if (!isValidSafeUrl(evUrl)) {
      setEvidenceError('Proof URL must start with https:// or http://');
      return;
    }
    setSavingEvidence(true);
    try {
      await onAddEvidence({
        title: evTitle,
        category: evCategory,
        issuerOrStack: evIssuer,
        dateLabel: evDate,
        proofUrl: evUrl,
        description: evDesc,
        linkedSkills: evSkills
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      });
      setEvTitle('');
      setEvIssuer('');
      setEvDate('');
      setEvUrl('');
      setEvDesc('');
      setEvSkills('');
    } catch (err) {
      setEvidenceError(err instanceof Error ? err.message : 'Could not save evidence.');
    } finally {
      setSavingEvidence(false);
    }
  };

  const filteredEvidence =
    evFilter === 'all' ? evidence : evidence.filter((item) => item.category === evFilter);

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <h1 className="font-display text-2xl font-bold text-[#F8FAFC]">
          Student Identity Hub & Evidence Portfolio
        </h1>
        <p className="text-sm text-[#94A3B8]">
          Your education, skills, Career DNA, and verified proof of work power every AI analysis in
          ELEVORA.
        </p>
      </div>

      {/* Career DNA Visual Summary */}
      <section className="surface-card rounded-2xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-semibold text-[#F8FAFC]">Career DNA</h2>
            <p className="text-xs text-[#94A3B8]">
              Live snapshot of your academic orientation, skills, and portfolio depth
            </p>
          </div>
          <span className="text-xs font-mono-tabular text-[#22D3EE]">
            {technicalSkills.length + softSkills.length} Verified Skills · {evidence.length} Evidence Items
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="p-4 rounded-xl bg-[#0B1020]/70 border border-white/[0.06] space-y-1">
            <div className="text-xs text-[#94A3B8]">Target Trajectory</div>
            <div className="text-sm font-semibold text-[#F8FAFC]">
              {targetRole || 'Define target role'}
            </div>
            <div className="text-xs text-[#94A3B8]">
              {workStyle} · {locationPreference || 'Flexible location'}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#0B1020]/70 border border-white/[0.06] space-y-1">
            <div className="text-xs text-[#94A3B8]">Core Interests</div>
            <div className="text-sm text-[#F8FAFC]">
              {interests.length > 0 ? interests.slice(0, 3).join(' · ') : 'Add interests below'}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#0B1020]/70 border border-white/[0.06] space-y-1">
            <div className="text-xs text-[#94A3B8]">Technical Stack</div>
            <div className="text-sm text-[#F8FAFC]">
              {technicalSkills.length > 0
                ? technicalSkills.slice(0, 4).join(' · ')
                : 'Add technical skills'}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#0B1020]/70 border border-white/[0.06] space-y-1">
            <div className="text-xs text-[#94A3B8]">Interpersonal Core</div>
            <div className="text-sm text-[#F8FAFC]">
              {softSkills.length > 0
                ? softSkills.slice(0, 3).join(' · ')
                : 'Add soft skills'}
            </div>
          </div>
        </div>
      </section>

      {/* Profile Editor Form */}
      <form onSubmit={handleProfileSubmit} className="surface-card rounded-2xl p-6 space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-semibold text-[#F8FAFC]">
            Academic & Career Profile
          </h2>
          {profileStatus && (
            <span className="text-xs text-[#22D3EE]">{profileStatus}</span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <label className="space-y-1.5 text-xs text-[#94A3B8]">
            <span>Full Name *</span>
            <input
              type="text"
              required
              maxLength={FIELD_LIMITS.fullNameMax}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#0B1020] border border-white/[0.1] text-sm text-[#F8FAFC] focus:outline-none focus:border-[#4169E1]"
            />
          </label>

          <label className="space-y-1.5 text-xs text-[#94A3B8]">
            <span>Institution / University</span>
            <input
              type="text"
              maxLength={FIELD_LIMITS.institutionMax}
              value={institution}
              onChange={(e) => setInstitution(e.target.value)}
              placeholder="e.g., University of Michigan"
              className="w-full px-3 py-2 rounded-lg bg-[#0B1020] border border-white/[0.1] text-sm text-[#F8FAFC] focus:outline-none focus:border-[#4169E1]"
            />
          </label>

          <label className="space-y-1.5 text-xs text-[#94A3B8]">
            <span>Degree / Program</span>
            <input
              type="text"
              maxLength={FIELD_LIMITS.degreeMax}
              value={degree}
              onChange={(e) => setDegree(e.target.value)}
              placeholder="e.g., B.S. Computer Science"
              className="w-full px-3 py-2 rounded-lg bg-[#0B1020] border border-white/[0.1] text-sm text-[#F8FAFC] focus:outline-none focus:border-[#4169E1]"
            />
          </label>

          <label className="space-y-1.5 text-xs text-[#94A3B8]">
            <span>Graduation Year</span>
            <input
              type="number"
              min={2015}
              max={2040}
              value={graduationYear}
              onChange={(e) => setGraduationYear(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#0B1020] border border-white/[0.1] text-sm font-mono-tabular text-[#F8FAFC] focus:outline-none focus:border-[#4169E1]"
            />
          </label>

          <label className="space-y-1.5 text-xs text-[#94A3B8]">
            <span>Target Career Role</span>
            <input
              type="text"
              maxLength={FIELD_LIMITS.targetRoleMax}
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              placeholder="e.g., Full-Stack Engineer / Data Analyst"
              className="w-full px-3 py-2 rounded-lg bg-[#0B1020] border border-white/[0.1] text-sm text-[#F8FAFC] focus:outline-none focus:border-[#4169E1]"
            />
          </label>

          <label className="space-y-1.5 text-xs text-[#94A3B8]">
            <span>Preferred Work Style & Location</span>
            <div className="flex gap-2">
              <select
                value={workStyle}
                onChange={(e) => setWorkStyle(e.target.value)}
                className="px-3 py-2 rounded-lg bg-[#0B1020] border border-white/[0.1] text-sm text-[#F8FAFC] focus:outline-none focus:border-[#4169E1]"
              >
                <option value="Hybrid">Hybrid</option>
                <option value="Remote">Remote</option>
                <option value="On-site">On-site</option>
                <option value="Research">Research</option>
              </select>
              <input
                type="text"
                maxLength={FIELD_LIMITS.locationMax}
                value={locationPreference}
                onChange={(e) => setLocationPreference(e.target.value)}
                placeholder="City / Region"
                className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[#0B1020] border border-white/[0.1] text-sm text-[#F8FAFC] focus:outline-none focus:border-[#4169E1]"
              />
            </div>
          </label>
        </div>

        <label className="block space-y-1.5 text-xs text-[#94A3B8]">
          <span>Personal Statement & Career Summary</span>
          <textarea
            rows={3}
            maxLength={FIELD_LIMITS.bioMax}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Summarize your academic focus, strengths, and the problems you enjoy solving..."
            className="w-full px-3 py-2 rounded-lg bg-[#0B1020] border border-white/[0.1] text-sm text-[#F8FAFC] focus:outline-none focus:border-[#4169E1]"
          />
        </label>

        {/* Skills & Interests Tag Editors */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Technical Skills */}
          <div className="space-y-2">
            <label className="text-xs text-[#94A3B8]">Technical Skills ({technicalSkills.length}/30)</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={techInput}
                onChange={(e) => setTechInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addTag(techInput, technicalSkills, setTechnicalSkills, () => setTechInput(''), 30);
                  }
                }}
                placeholder="Add Python, SQL, React..."
                className="flex-1 min-w-0 px-3 py-1.5 rounded-lg bg-[#0B1020] border border-white/[0.1] text-sm text-[#F8FAFC] focus:outline-none focus:border-[#4169E1]"
              />
              <button
                type="button"
                onClick={() =>
                  addTag(techInput, technicalSkills, setTechnicalSkills, () => setTechInput(''), 30)
                }
                className="px-3 py-1.5 rounded-lg bg-[#121A30] border border-white/[0.12] text-xs font-medium text-[#F8FAFC] cursor-pointer"
              >
                Add
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {technicalSkills.map((skill) => (
                <button
                  key={skill}
                  type="button"
                  onClick={() => setTechnicalSkills((prev) => prev.filter((s) => s !== skill))}
                  className="px-2.5 py-1 rounded-md bg-[#4169E1]/15 border border-[#4169E1]/30 text-xs text-[#F8FAFC] hover:bg-red-500/20 cursor-pointer"
                  title="Click to remove"
                >
                  {skill} ×
                </button>
              ))}
            </div>
          </div>

          {/* Soft Skills */}
          <div className="space-y-2">
            <label className="text-xs text-[#94A3B8]">Non-Technical & Soft Skills ({softSkills.length}/20)</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={softInput}
                onChange={(e) => setSoftInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addTag(softInput, softSkills, setSoftSkills, () => setSoftInput(''), 20);
                  }
                }}
                placeholder="Add Leadership, Public Speaking..."
                className="flex-1 min-w-0 px-3 py-1.5 rounded-lg bg-[#0B1020] border border-white/[0.1] text-sm text-[#F8FAFC] focus:outline-none focus:border-[#4169E1]"
              />
              <button
                type="button"
                onClick={() =>
                  addTag(softInput, softSkills, setSoftSkills, () => setSoftInput(''), 20)
                }
                className="px-3 py-1.5 rounded-lg bg-[#121A30] border border-white/[0.12] text-xs font-medium text-[#F8FAFC] cursor-pointer"
              >
                Add
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {softSkills.map((skill) => (
                <button
                  key={skill}
                  type="button"
                  onClick={() => setSoftSkills((prev) => prev.filter((s) => s !== skill))}
                  className="px-2.5 py-1 rounded-md bg-[#8B5CF6]/15 border border-[#8B5CF6]/30 text-xs text-[#F8FAFC] hover:bg-red-500/20 cursor-pointer"
                  title="Click to remove"
                >
                  {skill} ×
                </button>
              ))}
            </div>
          </div>

          {/* Interests */}
          <div className="space-y-2">
            <label className="text-xs text-[#94A3B8]">Career Interests ({interests.length}/15)</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={interestInput}
                onChange={(e) => setInterestInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addTag(interestInput, interests, setInterests, () => setInterestInput(''), 15);
                  }
                }}
                placeholder="Add FinTech, Health AI, Cloud..."
                className="flex-1 min-w-0 px-3 py-1.5 rounded-lg bg-[#0B1020] border border-white/[0.1] text-sm text-[#F8FAFC] focus:outline-none focus:border-[#4169E1]"
              />
              <button
                type="button"
                onClick={() =>
                  addTag(interestInput, interests, setInterests, () => setInterestInput(''), 15)
                }
                className="px-3 py-1.5 rounded-lg bg-[#121A30] border border-white/[0.12] text-xs font-medium text-[#F8FAFC] cursor-pointer"
              >
                Add
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {interests.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setInterests((prev) => prev.filter((s) => s !== item))}
                  className="px-2.5 py-1 rounded-md bg-[#22D3EE]/15 border border-[#22D3EE]/30 text-xs text-[#F8FAFC] hover:bg-red-500/20 cursor-pointer"
                  title="Click to remove"
                >
                  {item} ×
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingProfile}
            className="px-5 py-2.5 rounded-lg bg-[#4169E1] hover:bg-[#3557C7] disabled:opacity-60 text-sm font-semibold text-[#F8FAFC] transition-colors cursor-pointer"
          >
            {savingProfile ? 'Saving Profile...' : 'Save Student Profile'}
          </button>
        </div>
      </form>

      {/* Evidence Portfolio */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleEvidenceSubmit} className="lg:col-span-5 surface-card rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-[#F8FAFC]">
            Add Evidence Portfolio Item
          </h2>
          {evidenceError && (
            <div className="p-2.5 rounded-lg bg-red-500/10 border border-red-400/30 text-xs text-red-200">
              {evidenceError}
            </div>
          )}

          <label className="block space-y-1 text-xs text-[#94A3B8]">
            <span>Title *</span>
            <input
              type="text"
              required
              maxLength={FIELD_LIMITS.evidenceTitleMax}
              value={evTitle}
              onChange={(e) => setEvTitle(e.target.value)}
              placeholder="e.g., Distributed Task Scheduler"
              className="w-full px-3 py-2 rounded-lg bg-[#0B1020] border border-white/[0.1] text-sm text-[#F8FAFC] focus:outline-none focus:border-[#4169E1]"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1 text-xs text-[#94A3B8]">
              <span>Category</span>
              <select
                value={evCategory}
                onChange={(e) => setEvCategory(e.target.value as EvidenceCategory)}
                className="w-full px-3 py-2 rounded-lg bg-[#0B1020] border border-white/[0.1] text-sm text-[#F8FAFC] focus:outline-none focus:border-[#4169E1]"
              >
                <option value="project">Project</option>
                <option value="certificate">Certificate</option>
                <option value="achievement">Achievement</option>
              </select>
            </label>

            <label className="space-y-1 text-xs text-[#94A3B8]">
              <span>Date / Term</span>
              <input
                type="text"
                maxLength={FIELD_LIMITS.evidenceDateMax}
                value={evDate}
                onChange={(e) => setEvDate(e.target.value)}
                placeholder="e.g., Nov 2026"
                className="w-full px-3 py-2 rounded-lg bg-[#0B1020] border border-white/[0.1] text-sm text-[#F8FAFC] focus:outline-none focus:border-[#4169E1]"
              />
            </label>
          </div>

          <label className="block space-y-1 text-xs text-[#94A3B8]">
            <span>Issuer / Tech Stack</span>
            <input
              type="text"
              maxLength={FIELD_LIMITS.evidenceIssuerMax}
              value={evIssuer}
              onChange={(e) => setEvIssuer(e.target.value)}
              placeholder="e.g., React, Node.js, AWS or Coursera"
              className="w-full px-3 py-2 rounded-lg bg-[#0B1020] border border-white/[0.1] text-sm text-[#F8FAFC] focus:outline-none focus:border-[#4169E1]"
            />
          </label>

          <label className="block space-y-1 text-xs text-[#94A3B8]">
            <span>Proof URL (GitHub, Credential Link, Demo)</span>
            <input
              type="url"
              maxLength={FIELD_LIMITS.evidenceUrlMax}
              value={evUrl}
              onChange={(e) => setEvUrl(e.target.value)}
              placeholder="https://..."
              className="w-full px-3 py-2 rounded-lg bg-[#0B1020] border border-white/[0.1] text-sm text-[#F8FAFC] focus:outline-none focus:border-[#4169E1]"
            />
          </label>

          <label className="block space-y-1 text-xs text-[#94A3B8]">
            <span>Linked Skills (comma-separated)</span>
            <input
              type="text"
              value={evSkills}
              onChange={(e) => setEvSkills(e.target.value)}
              placeholder="TypeScript, System Design"
              className="w-full px-3 py-2 rounded-lg bg-[#0B1020] border border-white/[0.1] text-sm text-[#F8FAFC] focus:outline-none focus:border-[#4169E1]"
            />
          </label>

          <label className="block space-y-1 text-xs text-[#94A3B8]">
            <span>Outcome & Impact Description</span>
            <textarea
              rows={2}
              maxLength={FIELD_LIMITS.evidenceDescMax}
              value={evDesc}
              onChange={(e) => setEvDesc(e.target.value)}
              placeholder="Describe what you built, verified, or won..."
              className="w-full px-3 py-2 rounded-lg bg-[#0B1020] border border-white/[0.1] text-sm text-[#F8FAFC] focus:outline-none focus:border-[#4169E1]"
            />
          </label>

          <button
            type="submit"
            disabled={savingEvidence}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#4169E1] hover:bg-[#3557C7] disabled:opacity-60 text-sm font-semibold text-[#F8FAFC] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{savingEvidence ? 'Saving...' : 'Add to Evidence Portfolio'}</span>
          </button>
        </form>

        <div className="lg:col-span-7 surface-card rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-base font-semibold text-[#F8FAFC]">
              Evidence Portfolio ({filteredEvidence.length})
            </h2>
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0B1020] border border-white/[0.08]">
              {(['all', 'project', 'certificate', 'achievement'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setEvFilter(tab)}
                  className={`px-3 py-1 rounded-md text-xs font-medium capitalize transition-colors cursor-pointer ${
                    evFilter === tab
                      ? 'bg-[#4169E1] text-[#F8FAFC]'
                      : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          {filteredEvidence.length === 0 ? (
            <div className="py-12 text-center text-sm text-[#94A3B8]">
              No items in this category yet. Attach your real projects, certificates, or awards to
              strengthen career and resume intelligence.
            </div>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {filteredEvidence.map((item) => (
                <div key={item.id} className="py-4 flex items-start justify-between gap-4">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center gap-2 text-xs text-[#22D3EE]">
                      <Award className="w-3.5 h-3.5" />
                      <span className="capitalize">{item.category}</span>
                      {item.dateLabel && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#94A3B8]">{item.dateLabel}</span>
                        </>
                      )}
                    </div>
                    <h3 className="text-sm font-semibold text-[#F8FAFC]">{item.title}</h3>
                    {item.issuerOrStack && (
                      <div className="text-xs text-[#94A3B8]">{item.issuerOrStack}</div>
                    )}
                    {item.description && (
                      <p className="text-xs text-[#94A3B8] leading-relaxed">{item.description}</p>
                    )}
                    {item.linkedSkills.length > 0 && (
                      <div className="text-xs text-[#94A3B8]">
                        Skills: {item.linkedSkills.join(' · ')}
                      </div>
                    )}
                    {item.proofUrl && isValidSafeUrl(item.proofUrl) && (
                      <a
                        href={item.proofUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-[#22D3EE] hover:underline pt-0.5"
                      >
                        <span>View Proof</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteEvidence(item.id)}
                    className="p-2 text-[#94A3B8] hover:text-red-300 transition-colors cursor-pointer shrink-0"
                    aria-label="Delete evidence item"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
