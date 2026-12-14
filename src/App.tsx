/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Loader2 } from 'lucide-react';
import { DashboardView } from './components/DashboardView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingPage } from './components/LandingPage';
import { SidebarLayout } from './components/SidebarLayout';
import { AcademicIntelligence } from './components/modules/AcademicIntelligence';
import { AdmissionAssistant } from './components/modules/AdmissionAssistant';
import { CareerDiscoveryMap } from './components/modules/CareerDiscoveryMap';
import { InterviewArena } from './components/modules/InterviewArena';
import { PersonalGrowthJourney } from './components/modules/PersonalGrowthJourney';
import { ResumeIntelligenceLab } from './components/modules/ResumeIntelligenceLab';
import { SkillGrowthStudio } from './components/modules/SkillGrowthStudio';
import { StudentIdentityHub } from './components/modules/StudentIdentityHub';
import { auth, logoutStudent, signInWithGoogle } from './lib/firebase';
import {
  createAcademicRecord,
  createEvidenceItem,
  createGrowthMission,
  deleteAcademicRecord,
  deleteAdmissionPlan,
  deleteCareerPath,
  deleteEvidenceItem,
  deleteGrowthMission,
  deleteInterviewRecord,
  deleteResumeRecord,
  ensureStudentProfile,
  loadAllStudentData,
  saveAdmissionPlan,
  saveCareerPath,
  saveInterviewRecord,
  saveResumeRecord,
  saveSkillAssessment,
  toggleAdmissionDoc,
  toggleMissionStatus,
  updateStudentProfile,
} from './lib/firestoreService';
import { computeGrowthScorecard } from './lib/scorecard';
import type {
  AcademicRecord,
  AdmissionPlan,
  CareerPath,
  EvidenceItem,
  GrowthMission,
  InterviewRecord,
  ModuleId,
  ResumeRecord,
  SkillAssessment,
  StudentProfile,
} from './types/elevora';

function ElevoraApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [loadingWorkspace, setLoadingWorkspace] = useState(false);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [activeModule, setActiveModule] = useState<ModuleId>('dashboard');

  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [evidence, setEvidence] = useState<EvidenceItem[]>([]);
  const [academics, setAcademics] = useState<AcademicRecord[]>([]);
  const [careerPaths, setCareerPaths] = useState<CareerPath[]>([]);
  const [assessments, setAssessments] = useState<SkillAssessment[]>([]);
  const [missions, setMissions] = useState<GrowthMission[]>([]);
  const [resumes, setResumes] = useState<ResumeRecord[]>([]);
  const [interviews, setInterviews] = useState<InterviewRecord[]>([]);
  const [admissions, setAdmissions] = useState<AdmissionPlan[]>([]);

  const hydrateWorkspace = useCallback(async (firebaseUser: User) => {
    setLoadingWorkspace(true);
    setWorkspaceError(null);
    try {
      const studentProfile = await ensureStudentProfile(
        firebaseUser.uid,
        firebaseUser.displayName,
        firebaseUser.email,
      );
      const data = await loadAllStudentData(firebaseUser.uid);
      setProfile(studentProfile);
      setEvidence(data.evidence);
      setAcademics(data.academics);
      setCareerPaths(data.careerPaths);
      setAssessments(data.assessments);
      setMissions(data.missions);
      setResumes(data.resumes);
      setInterviews(data.interviews);
      setAdmissions(data.admissions);
    } catch (err) {
      setWorkspaceError(
        err instanceof Error ? err.message : 'Unable to load your ELEVORA profile.',
      );
    } finally {
      setLoadingWorkspace(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        await hydrateWorkspace(nextUser);
      } else {
        setProfile(null);
        setWorkspaceError(null);
        setEvidence([]);
        setAcademics([]);
        setCareerPaths([]);
        setAssessments([]);
        setMissions([]);
        setResumes([]);
        setInterviews([]);
        setAdmissions([]);
      }
    });
    return unsubscribe;
  }, [hydrateWorkspace]);

  const handleSignIn = async () => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Google sign-in could not be completed.',
      );
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleLogout = async () => {
    await logoutStudent();
    setActiveModule('dashboard');
  };

  const scorecard = useMemo(
    () =>
      computeGrowthScorecard({
        profile,
        academics,
        assessments,
        resumes,
        interviews,
      }),
    [profile, academics, assessments, resumes, interviews],
  );

  if (!authReady || (user && loadingWorkspace)) {
    return (
      <div className="min-h-screen aurora-backdrop flex flex-col items-center justify-center gap-3 text-[#F8FAFC]">
        <Loader2 className="w-7 h-7 animate-spin text-[#22D3EE]" />
        <p className="text-sm text-[#94A3B8]">Loading ELEVORA Workspace...</p>
      </div>
    );
  }

  if (user && workspaceError) {
    return (
      <div className="min-h-screen aurora-backdrop flex items-center justify-center p-6">
        <div className="surface-card rounded-2xl max-w-lg w-full p-8 space-y-4">
          <h2 className="font-display text-xl font-semibold text-[#F8FAFC]">
            Could not load your student workspace
          </h2>
          <p className="text-sm text-[#94A3B8] leading-relaxed">
            {workspaceError.startsWith('{')
              ? 'Firestore denied access to your profile document. Please retry or sign out and back in.'
              : workspaceError}
          </p>
          <div className="flex items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => hydrateWorkspace(user)}
              className="px-4 py-2 rounded-lg bg-[#4169E1] hover:bg-[#3557C7] text-sm font-semibold text-[#F8FAFC] cursor-pointer"
            >
              Retry
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="px-4 py-2 rounded-lg border border-white/[0.12] hover:border-white/25 text-sm font-medium text-[#F8FAFC] cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!user || !profile) {
    return (
      <LandingPage
        onSignIn={handleSignIn}
        isSigningIn={isSigningIn}
        authError={authError}
      />
    );
  }

  const uid = user.uid;

  return (
    <SidebarLayout
      activeModule={activeModule}
      onSelectModule={setActiveModule}
      profile={profile}
      overallReadiness={scorecard.overallScore}
      onLogout={handleLogout}
    >
      {activeModule === 'dashboard' && (
        <DashboardView
          profile={profile}
          scorecard={scorecard}
          evidence={evidence}
          academics={academics}
          careerPaths={careerPaths}
          assessments={assessments}
          missions={missions}
          resumes={resumes}
          interviews={interviews}
          admissions={admissions}
          onNavigate={setActiveModule}
          onToggleMission={async (mission) => {
            const updated = await toggleMissionStatus(uid, mission);
            setMissions((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
          }}
        />
      )}

      {activeModule === 'identity' && (
        <StudentIdentityHub
          profile={profile}
          evidence={evidence}
          onSaveProfile={async (updates) => {
            const updated = await updateStudentProfile(uid, updates, profile);
            setProfile(updated);
          }}
          onAddEvidence={async (item) => {
            const created = await createEvidenceItem(uid, item);
            setEvidence((prev) => [created, ...prev]);
          }}
          onDeleteEvidence={async (id) => {
            await deleteEvidenceItem(uid, id);
            setEvidence((prev) => prev.filter((item) => item.id !== id));
          }}
        />
      )}

      {activeModule === 'career' && (
        <CareerDiscoveryMap
          profile={profile}
          academics={academics}
          evidence={evidence}
          savedPaths={careerPaths}
          onSavePath={async (path) => {
            const created = await saveCareerPath(uid, path);
            setCareerPaths((prev) => [created, ...prev]);
          }}
          onDeletePath={async (id) => {
            await deleteCareerPath(uid, id);
            setCareerPaths((prev) => prev.filter((p) => p.id !== id));
          }}
        />
      )}

      {activeModule === 'academics' && (
        <AcademicIntelligence
          profile={profile}
          records={academics}
          onAddRecord={async (rec) => {
            const created = await createAcademicRecord(uid, rec);
            setAcademics((prev) => [created, ...prev]);
          }}
          onDeleteRecord={async (id) => {
            await deleteAcademicRecord(uid, id);
            setAcademics((prev) => prev.filter((r) => r.id !== id));
          }}
        />
      )}

      {activeModule === 'skills' && (
        <SkillGrowthStudio
          profile={profile}
          assessments={assessments}
          onSaveAssessment={async (item) => {
            const created = await saveSkillAssessment(uid, item);
            setAssessments((prev) => [created, ...prev]);
          }}
          onAddMission={async (mission) => {
            const created = await createGrowthMission(uid, mission);
            setMissions((prev) => [created, ...prev]);
          }}
        />
      )}

      {activeModule === 'resume' && (
        <ResumeIntelligenceLab
          profile={profile}
          academics={academics}
          evidence={evidence}
          savedResumes={resumes}
          onSaveResume={async (rec) => {
            const created = await saveResumeRecord(uid, rec);
            setResumes((prev) => [created, ...prev]);
          }}
          onDeleteResume={async (id) => {
            await deleteResumeRecord(uid, id);
            setResumes((prev) => prev.filter((r) => r.id !== id));
          }}
        />
      )}

      {activeModule === 'interview' && (
        <InterviewArena
          profile={profile}
          history={interviews}
          onSaveInterview={async (rec) => {
            const created = await saveInterviewRecord(uid, rec);
            setInterviews((prev) => [created, ...prev]);
          }}
          onDeleteInterview={async (id) => {
            await deleteInterviewRecord(uid, id);
            setInterviews((prev) => prev.filter((r) => r.id !== id));
          }}
        />
      )}

      {activeModule === 'growth' && (
        <PersonalGrowthJourney
          profile={profile}
          missions={missions}
          evidence={evidence}
          academics={academics}
          assessments={assessments}
          interviews={interviews}
          onAddMission={async (m) => {
            const created = await createGrowthMission(uid, m);
            setMissions((prev) => [created, ...prev]);
          }}
          onToggleMission={async (m) => {
            const updated = await toggleMissionStatus(uid, m);
            setMissions((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
          }}
          onDeleteMission={async (id) => {
            await deleteGrowthMission(uid, id);
            setMissions((prev) => prev.filter((x) => x.id !== id));
          }}
        />
      )}

      {activeModule === 'admissions' && (
        <AdmissionAssistant
          profile={profile}
          savedPlans={admissions}
          onSavePlan={async (plan) => {
            const created = await saveAdmissionPlan(uid, plan);
            setAdmissions((prev) => [created, ...prev]);
          }}
          onToggleDoc={async (plan, docLabel) => {
            const updated = await toggleAdmissionDoc(uid, plan, docLabel);
            setAdmissions((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
          }}
          onDeletePlan={async (id) => {
            await deleteAdmissionPlan(uid, id);
            setAdmissions((prev) => prev.filter((p) => p.id !== id));
          }}
        />
      )}
    </SidebarLayout>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ElevoraApp />
    </ErrorBoundary>
  );
}
