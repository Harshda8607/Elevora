import React, { useState } from 'react';
import {
  ArrowRight,
  Compass,
  FileText,
  GraduationCap,
  Layers,
  Mic,
  Target,
  TrendingUp,
  UserCheck,
} from 'lucide-react';

interface LandingPageProps {
  onSignIn: () => Promise<void>;
  isSigningIn: boolean;
  authError: string | null;
}

const MODULES = [
  {
    num: '01.',
    title: 'Student Identity Hub',
    desc: 'Centralize education history, technical and interpersonal skills, interests, and an Evidence Portfolio of verified projects and certificates.',
    span: 'md:col-span-2',
    icon: UserCheck,
  },
  {
    num: '02.',
    title: 'AI Career Discovery Map',
    desc: 'Generate visual career roadmaps, Future Path comparisons, and Opportunity Readiness checklists grounded in your actual skills.',
    span: 'md:col-span-1',
    icon: Compass,
  },
  {
    num: '03.',
    title: 'Smart Academic Intelligence',
    desc: 'Log subject marks, track weighted averages across terms, identify weak subjects, and view realistic performance estimates.',
    span: 'md:col-span-1',
    icon: TrendingUp,
  },
  {
    num: '04.',
    title: 'Skill Growth Studio',
    desc: 'Take diagnostic assessments in programming, communication, problem-solving, and aptitude with mission-based improvement plans.',
    span: 'md:col-span-2',
    icon: Layers,
  },
  {
    num: '05.',
    title: 'Resume Intelligence Lab',
    desc: 'Upload PDF or DOCX resumes, detect missing sections, compare against job descriptions, or build clean resumes from templates.',
    span: 'md:col-span-1',
    icon: FileText,
  },
  {
    num: '06.',
    title: 'Interview Arena',
    desc: 'Practice role-specific technical and HR interviews via text or voice dictation with rubric scoring on clarity and completeness.',
    span: 'md:col-span-1',
    icon: Mic,
  },
  {
    num: '07.',
    title: 'Personal Growth Journey',
    desc: 'Turn career goals into daily, weekly, and monthly learning missions mapped onto your chronological Personal Progress Timeline.',
    span: 'md:col-span-1',
    icon: Target,
  },
  {
    num: '08.',
    title: 'AI Admission Assistant',
    desc: 'Organize degree eligibility criteria, required document checklists, and official portal verification steps for upcoming applications.',
    span: 'md:col-span-1',
    icon: GraduationCap,
  },
];

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Build your Student Identity',
    detail:
      'Capture your degree, academic records, skills, and portfolio proof in one structured profile without fabricating claims.',
  },
  {
    step: '02',
    title: 'Surface Skill Gaps & Career DNA',
    detail:
      'Compare your current capability radar against real target roles and see why each career pathway fits your profile.',
  },
  {
    step: '03',
    title: 'Execute Weekly Missions & Labs',
    detail:
      'Close gaps through adaptive quizzes, PDF/DOCX resume audits, and voice or text mock interviews with rubric scoring.',
  },
  {
    step: '04',
    title: 'Track Transparent Growth',
    detail:
      'Monitor your Growth Scorecard across academics, skills, resume readiness, and interview preparation with explicit formula weights.',
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  onSignIn,
  isSigningIn,
  authError,
}) => {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [atlasImgFailed, setAtlasImgFailed] = useState(false);

  return (
    <div className="min-h-screen aurora-backdrop text-[#F8FAFC]">
      {/* Top Bar Contract: 3 exact zones separated by gap-8 */}
      <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#0B1020]/85 backdrop-blur-md">
        <div className="max-w-[1280px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="text-lg font-display font-bold tracking-tight text-[#F8FAFC] whitespace-nowrap shrink-0"
          >
            ELEVORA
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#94A3B8]">
            <a
              href="#platform"
              className="hover:text-[#F8FAFC] transition-colors whitespace-nowrap shrink-0"
            >
              Platform
            </a>
            <a
              href="#modules"
              className="hover:text-[#F8FAFC] transition-colors whitespace-nowrap shrink-0"
            >
              Modules
            </a>
            <a
              href="#how-it-works"
              className="hover:text-[#F8FAFC] transition-colors whitespace-nowrap shrink-0"
            >
              How It Works
            </a>
            <a
              href="#benefits"
              className="hover:text-[#F8FAFC] transition-colors whitespace-nowrap shrink-0"
            >
              Benefits
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={onSignIn}
              disabled={isSigningIn}
              className="px-4 py-2 rounded-lg bg-[#4169E1] hover:bg-[#3557C7] disabled:opacity-60 text-sm font-medium text-[#F8FAFC] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isSigningIn ? 'Signing in...' : 'Sign In'}
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        {/* Hero Section */}
        <section id="platform" className="max-w-[1280px] mx-auto px-6 pt-14 pb-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6 py-2">
              <p className="text-sm font-medium text-[#22D3EE] tracking-wide">
                Your Growth. Your Skills. Your Future.
              </p>
              <h1
                className="font-display font-bold text-[#F8FAFC] leading-[1.08]"
                style={{
                  fontSize: 'clamp(2.25rem, 4vw, 3.6rem)',
                  textWrap: 'balance',
                }}
              >
                Student growth intelligence, structured for real career readiness.
              </h1>
              <p className="text-base text-[#94A3B8] leading-relaxed max-w-[60ch]">
                ELEVORA combines your academic records, skill diagnostics, evidence
                portfolio, resume audits, and mock interviews into one personal career
                workspace—built to guide every step from coursework to offers.
              </p>

              {authError && (
                <div className="p-3 rounded-lg bg-red-500/10 border border-red-400/30 text-sm text-red-200">
                  {authError}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  type="button"
                  onClick={onSignIn}
                  disabled={isSigningIn}
                  className="inline-flex items-center gap-2.5 px-6 py-3 rounded-lg bg-[#4169E1] hover:bg-[#3557C7] disabled:opacity-60 text-sm font-semibold text-[#F8FAFC] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>{isSigningIn ? 'Connecting Google Account...' : 'Start with Google Account'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <a
                  href="#modules"
                  className="px-5 py-3 rounded-lg border border-white/[0.12] hover:border-white/25 text-sm font-medium text-[#F8FAFC] transition-colors whitespace-nowrap shrink-0"
                >
                  Explore 8 Modules
                </a>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[320px] rounded-2xl overflow-hidden border border-white/[0.1] bg-[#121A30]">
                {!heroImgFailed ? (
                  <img
                    src="/src/assets/images/hero_elevora_workspace_1797180222751.jpg"
                    alt="Students collaborating in a modern twilight university library"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-10 bg-gradient-to-br from-[#121A30] to-[#0B1020]">
                    <Compass className="w-12 h-12 text-[#22D3EE] mb-4" />
                    <p className="font-display text-lg font-semibold text-[#F8FAFC]">
                      ELEVORA Workspace
                    </p>
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#0B1020]/90 via-[#0B1020]/20 to-transparent" />
                <div className="absolute bottom-5 left-5 right-5 flex flex-wrap items-center justify-between gap-4 text-xs text-[#F8FAFC]/90">
                  <span>Career DNA · Skill Gap Radar · Growth Scorecard</span>
                  <span className="font-mono-tabular text-[#22D3EE]">8 Integrated Labs</span>
                </div>
              </div>
            </div>
          </div>

          {/* 4-column summary strip directly below hero split */}
          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-white/[0.08] rounded-xl overflow-hidden border border-white/[0.08]">
            <div className="bg-[#121A30]/95 p-5">
              <div className="text-xs text-[#94A3B8]">Pillar 01 · 25% Weight</div>
              <div className="mt-1 font-display font-semibold text-[#F8FAFC]">
                Academic Intelligence
              </div>
              <div className="mt-1 text-xs text-[#94A3B8]">
                Subject trends and weighted projections
              </div>
            </div>
            <div className="bg-[#121A30]/95 p-5">
              <div className="text-xs text-[#94A3B8]">Pillar 02 · 30% Weight</div>
              <div className="mt-1 font-display font-semibold text-[#F8FAFC]">
                Skill Gap Studio
              </div>
              <div className="mt-1 text-xs text-[#94A3B8]">
                Adaptive diagnostics and daily missions
              </div>
            </div>
            <div className="bg-[#121A30]/95 p-5">
              <div className="text-xs text-[#94A3B8]">Pillar 03 · 25% Weight</div>
              <div className="mt-1 font-display font-semibold text-[#F8FAFC]">
                Resume Lab
              </div>
              <div className="mt-1 text-xs text-[#94A3B8]">
                PDF and DOCX parsing plus JD match
              </div>
            </div>
            <div className="bg-[#121A30]/95 p-5">
              <div className="text-xs text-[#94A3B8]">Pillar 04 · 20% Weight</div>
              <div className="mt-1 font-display font-semibold text-[#F8FAFC]">
                Interview Arena
              </div>
              <div className="mt-1 text-xs text-[#94A3B8]">
                Text and voice rounds with rubric scores
              </div>
            </div>
          </div>
        </section>

        {/* 8 Modules Asymmetric Bento Showcase */}
        <section id="modules" className="max-w-[1280px] mx-auto px-6 py-16 border-t border-white/[0.06]">
          <div className="max-w-2xl mb-10 space-y-3">
            <h2
              className="font-display font-bold text-[#F8FAFC]"
              style={{ fontSize: 'clamp(1.75rem, 3vw, 2.5rem)', textWrap: 'balance' }}
            >
              Eight focused workspaces instead of a generic chat box.
            </h2>
            <p className="text-[#94A3B8] text-base">
              Every module reads from your verified student profile and updates your
              Growth Scorecard in real time.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {MODULES.map((mod) => {
              const Icon = mod.icon;
              return (
                <div
                  key={mod.num}
                  className={`surface-card rounded-xl p-6 flex flex-col justify-between space-y-4 ${mod.span}`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono-tabular text-xs text-[#22D3EE]">{mod.num}</span>
                    <Icon className="w-4 h-4 text-[#94A3B8]" />
                  </div>
                  <div className="space-y-2">
                    <h3 className="font-display text-lg font-semibold text-[#F8FAFC]">
                      {mod.title}
                    </h3>
                    <p className="text-sm text-[#94A3B8] leading-relaxed">{mod.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="max-w-[1280px] mx-auto px-6 py-16 border-t border-white/[0.06]">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-5">
              <div className="h-full min-h-[320px] rounded-2xl overflow-hidden border border-white/[0.08] bg-[#121A30] relative">
                {!atlasImgFailed ? (
                  <img
                    src="/src/assets/images/elevora_career_atlas_1797180222512.jpg"
                    alt="Minimalist architectural study notebook and aluminum laptop"
                    referrerPolicy="no-referrer"
                    onError={() => setAtlasImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center p-8">
                    <GraduationCap className="w-10 h-10 text-[#4169E1]" />
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
              <h2
                className="font-display font-bold text-[#F8FAFC]"
                style={{ fontSize: 'clamp(1.75rem, 3vw, 2.4rem)', textWrap: 'balance' }}
              >
                How ELEVORA guides you from coursework to career readiness.
              </h2>
              <div className="divide-y divide-white/[0.08] border-t border-b border-white/[0.08]">
                {WORKFLOW_STEPS.map((item) => (
                  <div key={item.step} className="py-5 grid grid-cols-12 gap-4 items-start">
                    <span className="col-span-2 sm:col-span-1 font-mono-tabular text-sm text-[#22D3EE]">
                      {item.step}
                    </span>
                    <div className="col-span-10 sm:col-span-11 space-y-1">
                      <h3 className="font-display font-semibold text-[#F8FAFC]">{item.title}</h3>
                      <p className="text-sm text-[#94A3B8] leading-relaxed">{item.detail}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Benefits for Students */}
        <section id="benefits" className="max-w-[1280px] mx-auto px-6 py-16 border-t border-white/[0.06]">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-4">
              <h2
                className="font-display font-bold text-[#F8FAFC]"
                style={{ fontSize: 'clamp(1.75rem, 3vw, 2.4rem)', textWrap: 'balance' }}
              >
                Transparent scoring, grounded guidance, and zero fabricated claims.
              </h2>
              <p className="text-[#94A3B8] leading-relaxed max-w-[65ch]">
                Every recommendation cites your real skills, academic marks, and evidence
                portfolio. Statistical academic estimates are clearly labeled as projections,
                and admissions guidance explicitly highlights items to verify on official
                university portals.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-4">
                <div>
                  <div className="font-mono-tabular text-2xl font-semibold text-[#F8FAFC]">
                    100%
                  </div>
                  <div className="text-xs text-[#94A3B8] mt-1">
                    Private user-scoped data isolation
                  </div>
                </div>
                <div>
                  <div className="font-mono-tabular text-2xl font-semibold text-[#22D3EE]">
                    PDF / DOCX
                  </div>
                  <div className="text-xs text-[#94A3B8] mt-1">
                    Real document parsing and ATS audits
                  </div>
                </div>
                <div>
                  <div className="font-mono-tabular text-2xl font-semibold text-[#8B5CF6]">
                    4-Part
                  </div>
                  <div className="text-xs text-[#94A3B8] mt-1">
                    Explainable Growth Scorecard formula
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="surface-card rounded-2xl p-7 space-y-5">
                <h3 className="font-display text-xl font-semibold text-[#F8FAFC]">
                  Ready to map your next milestone?
                </h3>
                <p className="text-sm text-[#94A3B8] leading-relaxed">
                  Sign in with your Google account to save your profile, academic history,
                  career roadmaps, and interview scores across sessions.
                </p>
                <button
                  type="button"
                  onClick={onSignIn}
                  disabled={isSigningIn}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#4169E1] hover:bg-[#3557C7] disabled:opacity-60 text-sm font-semibold text-[#F8FAFC] transition-colors cursor-pointer"
                >
                  <span>{isSigningIn ? 'Signing in...' : 'Launch My ELEVORA Workspace'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/[0.08] py-8">
        <div className="max-w-[1280px] mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#94A3B8]">
          <span>ELEVORA · Your Growth. Your Skills. Your Future.</span>
          <span>Student Growth & Career Intelligence Platform</span>
        </div>
      </footer>
    </div>
  );
};
