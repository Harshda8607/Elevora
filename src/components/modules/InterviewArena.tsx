import React, { useEffect, useRef, useState } from 'react';
import { Loader2, Mic, MicOff, Sparkles, Trash2, Volume2 } from 'lucide-react';
import { apiFetch } from '../../lib/firestoreService';
import type { InterviewRecord, InterviewType, StudentProfile } from '../../types/elevora';

interface GeneratedQuestion {
  question: string;
  focusRubric: string[];
  coachingTip: string;
}

interface InterviewEvaluation {
  clarityScore: number;
  relevanceScore: number;
  completenessScore: number;
  overallScore: number;
  strengths: string[];
  improvements: string[];
  feedback: string;
  sampleOutline: string;
}

interface InterviewArenaProps {
  profile: StudentProfile;
  history: InterviewRecord[];
  onSaveInterview: (
    rec: Omit<InterviewRecord, 'id' | 'ownerId' | 'createdAt'>,
  ) => Promise<void>;
  onDeleteInterview: (id: string) => Promise<void>;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export const InterviewArena: React.FC<InterviewArenaProps> = ({
  profile,
  history,
  onSaveInterview,
  onDeleteInterview,
}) => {
  const [roleTitle, setRoleTitle] = useState(profile.targetRole || 'Software Engineer');
  const [interviewType, setInterviewType] = useState<InterviewType>('technical');
  const [generating, setGenerating] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [currentQ, setCurrentQ] = useState<GeneratedQuestion | null>(null);
  const [answerText, setAnswerText] = useState('');
  const [evaluation, setEvaluation] = useState<InterviewEvaluation | null>(null);

  const [isRecording, setIsRecording] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const speechAvailable =
    typeof window !== 'undefined' &&
    Boolean(
      (window as unknown as Record<string, unknown>).SpeechRecognition ||
        (window as unknown as Record<string, unknown>).webkitSpeechRecognition,
    );

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const handleGenerateQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    setError(null);
    setEvaluation(null);
    setAnswerText('');
    try {
      const data = await apiFetch<GeneratedQuestion>('/api/ai/interview/generate', {
        method: 'POST',
        body: JSON.stringify({
          roleTitle: roleTitle.trim() || 'Software Engineer',
          interviewType,
          skills: [...profile.technicalSkills, ...profile.softSkills],
          previousQuestions: history.slice(0, 6).map((h) => h.question),
        }),
      });
      setCurrentQ(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate question.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSpeakQuestion = () => {
    if (!currentQ || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(currentQ.question);
    utterance.rate = 0.98;
    window.speechSynthesis.speak(utterance);
  };

  const toggleVoiceInput = () => {
    if (!speechAvailable) return;
    if (isRecording) {
      recognitionRef.current?.stop();
      setIsRecording(false);
      return;
    }

    const win = window as unknown as Record<string, new () => SpeechRecognitionLike>;
    const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Ctor) return;

    const recognition = new Ctor();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';
    const baseText = answerText ? `${answerText.trim()} ` : '';

    recognition.onresult = (event) => {
      let transcript = '';
      for (let i = 0; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript + ' ';
      }
      setAnswerText((baseText + transcript).trim());
    };
    recognition.onerror = () => {
      setIsRecording(false);
    };
    recognition.onend = () => {
      setIsRecording(false);
    };

    recognitionRef.current = recognition;
    recognition.start();
    setIsRecording(true);
  };

  const handleEvaluate = async () => {
    if (!currentQ || !answerText.trim()) return;
    if (isRecording) {
      recognitionRef.current?.stop();
      setIsRecording(false);
    }
    setEvaluating(true);
    setError(null);
    try {
      const data = await apiFetch<InterviewEvaluation>('/api/ai/interview/evaluate', {
        method: 'POST',
        body: JSON.stringify({
          roleTitle,
          interviewType,
          question: currentQ.question,
          answerText,
        }),
      });
      setEvaluation(data);

      await onSaveInterview({
        roleTitle,
        interviewType,
        question: currentQ.question,
        answerSummary: answerText.slice(0, 2400),
        clarityScore: data.clarityScore,
        relevanceScore: data.relevanceScore,
        completenessScore: data.completenessScore,
        overallScore: data.overallScore,
        strengths: data.strengths ?? [],
        improvements: data.improvements ?? [],
        feedback: data.feedback ?? '',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Evaluation failed.');
    } finally {
      setEvaluating(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <h1 className="font-display text-2xl font-bold text-[#F8FAFC]">Interview Arena</h1>
        <p className="text-sm text-[#94A3B8]">
          Practice role-specific technical and HR interviews using text or browser voice dictation,
          scored on clarity, relevance, and completeness.
        </p>
      </div>

      {/* Round Launcher */}
      <form onSubmit={handleGenerateQuestion} className="surface-card rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0B1020] border border-white/[0.08]">
            {(['technical', 'hr'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setInterviewType(t)}
                className={`px-4 py-1.5 rounded-md text-xs font-medium uppercase tracking-wide cursor-pointer ${
                  interviewType === t
                    ? 'bg-[#4169E1] text-[#F8FAFC]'
                    : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                }`}
              >
                {t === 'technical' ? 'Technical Round' : 'HR / Behavioral'}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <input
              type="text"
              value={roleTitle}
              onChange={(e) => setRoleTitle(e.target.value)}
              placeholder="Target Role"
              className="px-3.5 py-2 rounded-lg bg-[#0B1020] border border-white/[0.1] text-sm text-[#F8FAFC] w-60"
            />
            <button
              type="submit"
              disabled={generating}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#4169E1] hover:bg-[#3557C7] disabled:opacity-60 text-sm font-semibold text-[#F8FAFC] cursor-pointer"
            >
              {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              <span>{generating ? 'Preparing...' : 'Generate Question'}</span>
            </button>
          </div>
        </div>
      </form>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-400/30 text-sm text-red-200">
          {error}
        </div>
      )}

      {/* Active Question & Response */}
      {currentQ && (
        <section className="surface-card rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/[0.06] pb-4">
            <div className="space-y-1.5 max-w-3xl">
              <div className="text-xs text-[#22D3EE] uppercase tracking-wide">
                {interviewType === 'hr' ? 'Behavioral Question' : 'Technical Question'} · {roleTitle}
              </div>
              <h2 className="font-display text-lg font-semibold text-[#F8FAFC] leading-snug">
                {currentQ.question}
              </h2>
            </div>

            {typeof window !== 'undefined' && 'speechSynthesis' in window && (
              <button
                type="button"
                onClick={handleSpeakQuestion}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/[0.12] hover:border-white/25 text-xs text-[#F8FAFC] cursor-pointer shrink-0"
              >
                <Volume2 className="w-3.5 h-3.5 text-[#22D3EE]" />
                <span>Read Aloud</span>
              </button>
            )}
          </div>

          <div className="p-4 rounded-xl bg-[#0B1020]/70 border border-white/[0.06] space-y-1.5">
            <div className="text-xs font-semibold text-[#94A3B8]">
              Evaluation Focus · Tip: {currentQ.coachingTip}
            </div>
            <div className="text-xs text-[#F8FAFC]">
              {currentQ.focusRubric.join(' · ')}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs text-[#94A3B8]">Your Response</span>
              {speechAvailable ? (
                <button
                  type="button"
                  onClick={toggleVoiceInput}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                    isRecording
                      ? 'bg-red-500/20 border border-red-400/40 text-red-200'
                      : 'border border-white/[0.12] text-[#F8FAFC] hover:border-[#22D3EE]'
                  }`}
                >
                  {isRecording ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5 text-[#22D3EE]" />}
                  <span>{isRecording ? 'Stop Voice Dictation' : 'Use Voice Dictation'}</span>
                </button>
              ) : (
                <span className="text-xs text-[#94A3B8]">
                  Text mode active (Voice dictation unsupported in this browser)
                </span>
              )}
            </div>

            <textarea
              rows={6}
              value={answerText}
              onChange={(e) => setAnswerText(e.target.value)}
              placeholder="Type your structured response (e.g., Context -> Approach -> Trade-offs -> Outcome) or dictate using the microphone..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B1020] border border-white/[0.1] text-sm text-[#F8FAFC] leading-relaxed focus:outline-none focus:border-[#4169E1]"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={!answerText.trim() || evaluating}
              onClick={handleEvaluate}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#4169E1] hover:bg-[#3557C7] disabled:opacity-50 text-sm font-semibold text-[#F8FAFC] cursor-pointer"
            >
              {evaluating && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{evaluating ? 'Evaluating Answer...' : 'Submit & Evaluate Response'}</span>
            </button>
          </div>

          {evaluation && (
            <div className="pt-5 border-t border-white/[0.08] space-y-5">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="p-3.5 rounded-xl bg-[#0B1020]/70 border border-white/[0.06]">
                  <div className="text-xs text-[#94A3B8]">Overall</div>
                  <div className="font-mono-tabular text-2xl font-bold text-[#22D3EE]">
                    {Math.round(evaluation.overallScore)}%
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#0B1020]/70 border border-white/[0.06]">
                  <div className="text-xs text-[#94A3B8]">Clarity</div>
                  <div className="font-mono-tabular text-2xl font-bold text-[#F8FAFC]">
                    {Math.round(evaluation.clarityScore)}%
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#0B1020]/70 border border-white/[0.06]">
                  <div className="text-xs text-[#94A3B8]">Relevance</div>
                  <div className="font-mono-tabular text-2xl font-bold text-[#F8FAFC]">
                    {Math.round(evaluation.relevanceScore)}%
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#0B1020]/70 border border-white/[0.06]">
                  <div className="text-xs text-[#94A3B8]">Completeness</div>
                  <div className="font-mono-tabular text-2xl font-bold text-[#F8FAFC]">
                    {Math.round(evaluation.completenessScore)}%
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-[#0B1020]/70 border border-white/[0.06] space-y-1.5">
                  <div className="text-xs font-semibold text-[#22D3EE]">Strengths</div>
                  <ul className="text-xs text-[#F8FAFC] space-y-1">
                    {evaluation.strengths.map((s, i) => (
                      <li key={i}>• {s}</li>
                    ))}
                  </ul>
                </div>
                <div className="p-4 rounded-xl bg-[#0B1020]/70 border border-white/[0.06] space-y-1.5">
                  <div className="text-xs font-semibold text-[#8B5CF6]">Improvement Areas</div>
                  <ul className="text-xs text-[#F8FAFC] space-y-1">
                    {evaluation.improvements.map((s, i) => (
                      <li key={i}>• {s}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="space-y-2 text-xs text-[#F8FAFC] leading-relaxed">
                <p>
                  <strong className="text-[#94A3B8]">Coach Feedback:</strong> {evaluation.feedback}
                </p>
                <p>
                  <strong className="text-[#94A3B8]">Suggested Answer Structure:</strong>{' '}
                  {evaluation.sampleOutline}
                </p>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Practice History */}
      <section className="surface-card rounded-2xl p-6 space-y-4">
        <h2 className="font-display text-base font-semibold text-[#F8FAFC]">
          Interview Practice History ({history.length})
        </h2>
        {history.length === 0 ? (
          <p className="text-sm text-[#94A3B8] py-4">
            No interview rounds logged yet. Generate a question above to start practicing.
          </p>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {history.map((item) => (
              <div key={item.id} className="py-4 flex items-start justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <div className="text-xs text-[#22D3EE] uppercase">
                    {item.interviewType} · {item.roleTitle}
                  </div>
                  <div className="text-sm font-medium text-[#F8FAFC]">{item.question}</div>
                  <div className="text-xs text-[#94A3B8]">
                    Clarity {Math.round(item.clarityScore)}% · Relevance{' '}
                    {Math.round(item.relevanceScore)}% · Completeness{' '}
                    {Math.round(item.completenessScore)}%
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-mono-tabular text-base font-bold text-[#F8FAFC]">
                    {Math.round(item.overallScore)}%
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeleteInterview(item.id)}
                    className="p-1.5 text-[#94A3B8] hover:text-red-300 cursor-pointer"
                    aria-label="Delete interview log"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
