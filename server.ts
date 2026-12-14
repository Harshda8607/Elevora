import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import multer from 'multer';
import mammoth from 'mammoth';
import { GoogleGenAI, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';

dotenv.config();

interface FirebaseConfig {
  apiKey?: string;
  projectId?: string;
}

interface AuthenticatedRequest extends Request {
  authUser?: {
    uid: string;
    email: string;
  };
}

const rootDir = process.cwd();
const firebaseConfigPath = path.resolve(rootDir, 'firebase-applet-config.json');
let firebaseApiKey = '';
if (fs.existsSync(firebaseConfigPath)) {
  try {
    const parsed = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf-8')) as FirebaseConfig;
    firebaseApiKey = parsed.apiKey ?? '';
  } catch {
    firebaseApiKey = '';
  }
}

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const GEMINI_MODEL = 'gemini-4-hydrogen';
const FALLBACK_GEMINI_MODEL = 'gemini-3.5-flash-lite';

function isTransientHighDemandError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const record = err as Record<string, unknown>;
  const status = typeof record.status === 'number' ? record.status : 0;
  const code = typeof record.code === 'number' ? record.code : 0;
  const msg = typeof record.message === 'string' ? record.message : '';
  return (
    status === 503 ||
    code === 503 ||
    status === 429 ||
    code === 429 ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('high demand') ||
    msg.includes('overloaded') ||
    msg.includes('"code":503')
  );
}

async function generateContentWithRetry(
  params: Omit<Parameters<typeof ai.models.generateContent>[0], 'model'>,
) {
  const modelsToTry = [GEMINI_MODEL, GEMINI_MODEL, FALLBACK_GEMINI_MODEL];
  let lastError: unknown;

  for (let attempt = 0; attempt < modelsToTry.length; attempt++) {
    const model = modelsToTry[attempt];
    try {
      return await ai.models.generateContent({
        ...params,
        model,
      });
    } catch (err) {
      lastError = err;
      if (!isTransientHighDemandError(err) || attempt === modelsToTry.length - 1) {
        throw err;
      }
      const delayMs = 700 * (attempt + 1);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }

  throw lastError;
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const allowedMimes = [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'text/plain',
    ];
    if (ext === '.pdf' || ext === '.docx' || ext === '.txt' || allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Unsupported file format. Please upload a PDF, DOCX, or TXT file.'));
    }
  },
});

function extractNestedApiMessage(rawMsg: string): { code?: number; statusText?: string; message: string } {
  const trimmed = rawMsg.trim();
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as {
        error?: { code?: number; status?: string; message?: string };
      };
      if (parsed.error?.message) {
        return {
          code: parsed.error.code,
          statusText: parsed.error.status,
          message: parsed.error.message,
        };
      }
    } catch {
      // Fall back to raw message below
    }
  }
  return { message: rawMsg };
}

function getErrorMessage(err: unknown): { status: number; message: string } {
  if (err && typeof err === 'object') {
    const record = err as Record<string, unknown>;
    const rawMsg = typeof record.message === 'string' ? record.message : 'AI service error';
    const parsed = extractNestedApiMessage(rawMsg);
    const status = parsed.code ?? (typeof record.status === 'number' ? record.status : 500);
    const msg = parsed.message;

    if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || status === 403) {
      return {
        status: 403,
        message: 'Gemini API key is missing or invalid. Please configure GEMINI_API_KEY in your environment.',
      };
    }
    if (
      status === 503 ||
      parsed.statusText === 'UNAVAILABLE' ||
      rawMsg.includes('UNAVAILABLE') ||
      msg.toLowerCase().includes('high demand')
    ) {
      return {
        status: 503,
        message: 'The AI model is temporarily experiencing high demand. Please wait a few seconds and try again.',
      };
    }
    if (msg.includes('RESOURCE_EXHAUSTED') || status === 429) {
      return {
        status: 429,
        message: 'AI rate limit reached. Please wait a moment and try again.',
      };
    }
    return { status: status >= 400 && status < 600 ? status : 500, message: msg };
  }
  return { status: 500, message: 'Unexpected server error.' };
}

async function requireFirebaseAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Authentication required. Please sign in.' });
      return;
    }
    const idToken = authHeader.slice('Bearer '.length).trim();
    if (!idToken || idToken.length > 4096) {
      res.status(401).json({ error: 'Invalid authentication token.' });
      return;
    }
    if (!firebaseApiKey) {
      res.status(500).json({ error: 'Firebase configuration missing on server.' });
      return;
    }

    const lookupRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseApiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      },
    );

    if (!lookupRes.ok) {
      res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
      return;
    }

    const lookupData = (await lookupRes.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const user = lookupData.users?.[0];
    if (!user?.localId || !user.emailVerified) {
      res.status(403).json({ error: 'A verified email account is required.' });
      return;
    }

    req.authUser = { uid: user.localId, email: user.email ?? '' };
    next();
  } catch {
    res.status(401).json({ error: 'Failed to verify authentication session.' });
  }
}

function clampString(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function clampStringList(val: unknown, maxItems = 25, maxLen = 100): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .filter((item): item is string => typeof item === 'string')
    .map((s) => s.trim().slice(0, maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'elevora-api' });
  });

  // Module 2: AI Career Discovery Map & Career DNA
  app.post('/api/ai/career-discovery', requireFirebaseAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const body = req.body as Record<string, unknown>;
      const profile = (body.profile ?? {}) as Record<string, unknown>;
      const academicSummary = clampString(body.academicSummary, 1500);
      const evidenceSummary = clampString(body.evidenceSummary, 1500);
      const focusRole = clampString(body.focusRole, 120);

      const prompt = `Analyze this student's real profile and recommend personalized career pathways.
CRITICAL RULES:
- Base every recommendation strictly on the student's actual education, interests, skills, academics, and portfolio evidence provided below.
- Never fabricate skills, degrees, or achievements the student does not have.
- Explain clearly WHY each career fits this specific student.

Student Profile:
- Name: ${clampString(profile.fullName, 100)}
- Institution & Degree: ${clampString(profile.institution, 120)} | ${clampString(profile.degree, 120)} (Class of ${Number(profile.graduationYear) || 2026})
- Target Role: ${clampString(profile.targetRole, 120) || 'Open to exploration'}
- Work Style & Location: ${clampString(profile.workStyle, 60)} | ${clampString(profile.locationPreference, 80)}
- Interests: ${clampStringList(profile.interests).join(', ') || 'None specified'}
- Technical Skills: ${clampStringList(profile.technicalSkills).join(', ') || 'None specified'}
- Soft Skills: ${clampStringList(profile.softSkills).join(', ') || 'None specified'}
- Academic Snapshot: ${academicSummary || 'No academic records logged yet'}
- Evidence Portfolio: ${evidenceSummary || 'No projects/certificates logged yet'}
${focusRole ? `- Specific Role to Include & Evaluate: ${focusRole}` : ''}

Return 3 tailored career path recommendations (including the specific role if provided) plus 6 Career DNA dimension scores (0-100) reflecting the student's current profile.`;

      const response = await generateContentWithRetry({
        contents: prompt,
        config: {
          systemInstruction:
            'You are ELEVORA Career Intelligence Engine. Provide structured, realistic, honest, and actionable career guidance tailored strictly to the student profile.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              careerPaths: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    roleTitle: { type: Type.STRING },
                    matchScore: { type: Type.NUMBER },
                    whyRecommended: { type: Type.STRING },
                    requiredSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
                    missingSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
                    tools: { type: Type.ARRAY, items: { type: Type.STRING } },
                    qualifications: { type: Type.STRING },
                    roadmapSummary: { type: Type.STRING },
                    readinessSteps: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                  required: [
                    'roleTitle',
                    'matchScore',
                    'whyRecommended',
                    'requiredSkills',
                    'missingSkills',
                    'tools',
                    'qualifications',
                    'roadmapSummary',
                    'readinessSteps',
                  ],
                },
              },
              careerDna: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    dimension: { type: Type.STRING },
                    score: { type: Type.NUMBER },
                    insight: { type: Type.STRING },
                  },
                  required: ['dimension', 'score', 'insight'],
                },
              },
            },
            required: ['careerPaths', 'careerDna'],
          },
        },
      });

      const parsed = JSON.parse(response.text ?? '{}');
      res.json(parsed);
    } catch (err) {
      const { status, message } = getErrorMessage(err);
      res.status(status).json({ error: message });
    }
  });

  // Module 3: Smart Academic Intelligence
  app.post('/api/ai/academic-intelligence', requireFirebaseAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const body = req.body as Record<string, unknown>;
      const records = Array.isArray(body.records) ? body.records.slice(0, 50) : [];
      const targetRole = clampString(body.targetRole, 120);

      if (records.length === 0) {
        res.status(400).json({ error: 'Please add at least one academic subject record first.' });
        return;
      }

      const formattedRecords = records
        .map((r: unknown) => {
          const rec = r as Record<string, unknown>;
          return `${clampString(rec.subject, 80)} (${clampString(rec.term, 30)}): ${Number(rec.score)}/${Number(rec.maxScore)} | Credits: ${Number(rec.credits)} | Category: ${clampString(rec.category, 40)}`;
        })
        .join('\n');

      const prompt = `Analyze these real academic records for a student targeting "${targetRole || 'their degree & career goals'}":
${formattedRecords}

Requirements:
- Identify strong subjects and weak subjects strictly from the marks above.
- Compute realistic performance estimates for next term based strictly on current weighted averages and subject variance.
- Clearly distinguish estimates from guaranteed results in an explicit disclaimer.
- Provide specific, practical improvement actions for the weakest subjects.`;

      const response = await generateContentWithRetry({
        contents: prompt,
        config: {
          systemInstruction:
            'You are ELEVORA Academic Intelligence Advisor. Never fabricate grades. Clearly distinguish statistical estimates from guaranteed outcomes.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              strongSubjects: { type: Type.ARRAY, items: { type: Type.STRING } },
              weakSubjects: { type: Type.ARRAY, items: { type: Type.STRING } },
              estimatedNextTermAverage: { type: Type.NUMBER },
              estimateRangeLabel: { type: Type.STRING },
              estimateDisclaimer: { type: Type.STRING },
              overallDiagnosis: { type: Type.STRING },
              improvementPlan: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    subject: { type: Type.STRING },
                    priority: { type: Type.STRING },
                    actionStep: { type: Type.STRING },
                  },
                  required: ['subject', 'priority', 'actionStep'],
                },
              },
            },
            required: [
              'strongSubjects',
              'weakSubjects',
              'estimatedNextTermAverage',
              'estimateRangeLabel',
              'estimateDisclaimer',
              'overallDiagnosis',
              'improvementPlan',
            ],
          },
        },
      });

      res.json(JSON.parse(response.text ?? '{}'));
    } catch (err) {
      const { status, message } = getErrorMessage(err);
      res.status(status).json({ error: message });
    }
  });

  // Module 4A: Skill Growth Studio - Generate Assessment
  app.post('/api/ai/skill-assessment/generate', requireFirebaseAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const body = req.body as Record<string, unknown>;
      const category = clampString(body.category, 40) || 'programming';
      const topic = clampString(body.topic, 100) || 'Core Fundamentals';
      const targetRole = clampString(body.targetRole, 120);
      const currentSkills = clampStringList(body.currentSkills);

      const prompt = `Generate a 5-question multiple-choice diagnostic assessment.
Category: ${category}
Topic: ${topic}
Student Target Role: ${targetRole || 'General Graduate Readiness'}
Student Current Skills: ${currentSkills.join(', ') || 'Foundational'}

Each question should test practical understanding (not trivial definitions), have 4 distinct options, 1 correctIndex (0-3), a concise explanation, and a specific skillTag.`;

      const response = await generateContentWithRetry({
        contents: prompt,
        config: {
          systemInstruction:
            'You are ELEVORA Skill Assessment Architect. Create fair, challenging, unambiguous diagnostic questions.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    question: { type: Type.STRING },
                    options: { type: Type.ARRAY, items: { type: Type.STRING } },
                    correctIndex: { type: Type.INTEGER },
                    explanation: { type: Type.STRING },
                    skillTag: { type: Type.STRING },
                  },
                  required: ['id', 'question', 'options', 'correctIndex', 'explanation', 'skillTag'],
                },
              },
            },
            required: ['questions'],
          },
        },
      });

      res.json(JSON.parse(response.text ?? '{}'));
    } catch (err) {
      const { status, message } = getErrorMessage(err);
      res.status(status).json({ error: message });
    }
  });

  // Module 4B: Skill Growth Studio - Evaluate Assessment & Generate Missions
  app.post('/api/ai/skill-assessment/evaluate', requireFirebaseAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const body = req.body as Record<string, unknown>;
      const category = clampString(body.category, 40);
      const topic = clampString(body.topic, 100);
      const targetRole = clampString(body.targetRole, 120);
      const results = Array.isArray(body.results) ? body.results.slice(0, 15) : [];

      const summary = results
        .map((r: unknown, i: number) => {
          const item = r as Record<string, unknown>;
          return `Q${i + 1} [${clampString(item.skillTag, 40)}]: ${item.isCorrect ? 'CORRECT' : 'MISSED'} — ${clampString(item.question, 160)}`;
        })
        .join('\n');

      const prompt = `Evaluate this student's completed ${category} assessment on "${topic}" (Target role: ${targetRole || 'Career Growth'}):
${summary}

Identify demonstrated strengths, concrete skill gaps, a concise personalized improvement plan, and 3 small daily/weekly learning missions to close those gaps.`;

      const response = await generateContentWithRetry({
        contents: prompt,
        config: {
          systemInstruction: 'You are ELEVORA Skill Coach. Be encouraging, specific, and practical.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
              gaps: { type: Type.ARRAY, items: { type: Type.STRING } },
              improvementPlan: { type: Type.STRING },
              recommendedMissions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    cadence: { type: Type.STRING },
                    xpValue: { type: Type.INTEGER },
                    notes: { type: Type.STRING },
                  },
                  required: ['title', 'cadence', 'xpValue', 'notes'],
                },
              },
            },
            required: ['strengths', 'gaps', 'improvementPlan', 'recommendedMissions'],
          },
        },
      });

      res.json(JSON.parse(response.text ?? '{}'));
    } catch (err) {
      const { status, message } = getErrorMessage(err);
      res.status(status).json({ error: message });
    }
  });

  // Module 5A: Resume Intelligence Lab - Upload & Parse PDF/DOCX/TXT
  app.post(
    '/api/resume/parse',
    requireFirebaseAuth,
    upload.single('file'),
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const file = req.file;
        if (!file) {
          res.status(400).json({ error: 'Please select a PDF, DOCX, or TXT resume file.' });
          return;
        }

        const ext = path.extname(file.originalname).toLowerCase();
        let extractedText = '';

        if (ext === '.docx' || file.mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
          const result = await mammoth.extractRawText({ buffer: file.buffer });
          extractedText = result.value.trim();
        } else if (ext === '.txt' || file.mimetype === 'text/plain') {
          extractedText = file.buffer.toString('utf-8').trim();
        } else if (ext === '.pdf' || file.mimetype === 'application/pdf') {
          const base64Pdf = file.buffer.toString('base64');
          const response = await generateContentWithRetry({
            contents: {
              parts: [
                {
                  inlineData: {
                    mimeType: 'application/pdf',
                    data: base64Pdf,
                  },
                },
                {
                  text: 'Extract all readable text from this resume document verbatim, preserving section headings, bullet points, dates, skills, and education cleanly. Do not add or invent any information not present in the PDF.',
                },
              ],
            },
          });
          extractedText = (response.text ?? '').trim();
        }

        if (!extractedText) {
          res.status(400).json({ error: 'Could not extract readable text from the uploaded file.' });
          return;
        }

        res.json({
          fileName: path.basename(file.originalname),
          extractedText: extractedText.slice(0, 12000),
        });
      } catch (err) {
        const { status, message } = getErrorMessage(err);
        res.status(status).json({ error: message });
      }
    },
  );

  // Module 5B: Resume Intelligence Lab - Analyze & Compare with Job Description
  app.post('/api/ai/resume-analyze', requireFirebaseAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const body = req.body as Record<string, unknown>;
      const resumeText = clampString(body.resumeText, 12000);
      const targetJobRole = clampString(body.targetJobRole, 120);
      const jobDescription = clampString(body.jobDescription, 6000);

      if (!resumeText) {
        res.status(400).json({ error: 'Please upload or paste resume content first.' });
        return;
      }

      const prompt = `Audit this resume strictly and honestly.
Target Role: ${targetJobRole || 'Not specified'}
Resume Content:
${resumeText}

${jobDescription ? `Target Job Description to Compare Against:\n${jobDescription}` : 'No specific job description provided — evaluate general ATS structure and role readiness.'}

CRITICAL RULES:
- Extract ONLY skills and sections actually present in the resume text.
- Never fabricate qualifications, metrics, or work experience.
- Identify missing sections (e.g., Quantified Impact, Projects, Education Dates, Summary, Technical Skills).
- Provide concrete, actionable rewrite and structure suggestions.`;

      const response = await generateContentWithRetry({
        contents: prompt,
        config: {
          systemInstruction:
            'You are ELEVORA Resume Intelligence Lab. Provide precise ATS structure auditing, skill extraction, and job-description gap comparison without fabricating experience.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              atsScore: { type: Type.NUMBER },
              extractedSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
              missingSections: { type: Type.ARRAY, items: { type: Type.STRING } },
              strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
              suggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
              jdMatchScore: { type: Type.NUMBER },
              jdComparisonNotes: { type: Type.STRING },
              missingJdKeywords: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: [
              'atsScore',
              'extractedSkills',
              'missingSections',
              'strengths',
              'suggestions',
              'jdMatchScore',
              'jdComparisonNotes',
              'missingJdKeywords',
            ],
          },
        },
      });

      res.json(JSON.parse(response.text ?? '{}'));
    } catch (err) {
      const { status, message } = getErrorMessage(err);
      res.status(status).json({ error: message });
    }
  });

  // Module 6A: Interview Arena - Generate Question
  app.post('/api/ai/interview/generate', requireFirebaseAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const body = req.body as Record<string, unknown>;
      const roleTitle = clampString(body.roleTitle, 120) || 'Software Engineer';
      const interviewType = clampString(body.interviewType, 20) === 'hr' ? 'hr' : 'technical';
      const skills = clampStringList(body.skills);
      const previousQuestions = clampStringList(body.previousQuestions, 10, 200);

      const prompt = `Generate 1 realistic ${interviewType === 'hr' ? 'HR / Behavioral' : 'Technical'} interview question for a candidate applying for "${roleTitle}".
Candidate's listed skills: ${skills.join(', ') || 'General'}
Avoid repeating these previous questions: ${previousQuestions.join(' | ') || 'None'}

Return the question, a 3-point evaluation rubric (what a great answer includes), and a brief coaching tip before they begin.`;

      const response = await generateContentWithRetry({
        contents: prompt,
        config: {
          systemInstruction: 'You are ELEVORA Interview Coach. Ask crisp, realistic, role-relevant interview questions.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              question: { type: Type.STRING },
              focusRubric: { type: Type.ARRAY, items: { type: Type.STRING } },
              coachingTip: { type: Type.STRING },
            },
            required: ['question', 'focusRubric', 'coachingTip'],
          },
        },
      });

      res.json(JSON.parse(response.text ?? '{}'));
    } catch (err) {
      const { status, message } = getErrorMessage(err);
      res.status(status).json({ error: message });
    }
  });

  // Module 6B: Interview Arena - Evaluate Answer
  app.post('/api/ai/interview/evaluate', requireFirebaseAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const body = req.body as Record<string, unknown>;
      const roleTitle = clampString(body.roleTitle, 120);
      const interviewType = clampString(body.interviewType, 20);
      const question = clampString(body.question, 600);
      const answerText = clampString(body.answerText, 3000);

      if (!question || !answerText) {
        res.status(400).json({ error: 'Both question and candidate answer are required.' });
        return;
      }

      const prompt = `Evaluate this ${interviewType} interview answer for "${roleTitle}".
Question: ${question}
Candidate Answer: ${answerText}

Score 0-100 on Clarity, Relevance, and Completeness, compute Overall Score, list specific strengths, concrete improvement areas, actionable feedback, and a brief structured outline for an ideal answer.`;

      const response = await generateContentWithRetry({
        contents: prompt,
        config: {
          systemInstruction:
            'You are ELEVORA Interview Evaluator. Give honest, constructive, rubric-grounded feedback.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              clarityScore: { type: Type.NUMBER },
              relevanceScore: { type: Type.NUMBER },
              completenessScore: { type: Type.NUMBER },
              overallScore: { type: Type.NUMBER },
              strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
              improvements: { type: Type.ARRAY, items: { type: Type.STRING } },
              feedback: { type: Type.STRING },
              sampleOutline: { type: Type.STRING },
            },
            required: [
              'clarityScore',
              'relevanceScore',
              'completenessScore',
              'overallScore',
              'strengths',
              'improvements',
              'feedback',
              'sampleOutline',
            ],
          },
        },
      });

      res.json(JSON.parse(response.text ?? '{}'));
    } catch (err) {
      const { status, message } = getErrorMessage(err);
      res.status(status).json({ error: message });
    }
  });

  // Module 7: Personal Growth Journey - Generate Schedule & Missions
  app.post('/api/ai/growth-plan', requireFirebaseAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const body = req.body as Record<string, unknown>;
      const studentName = clampString(body.studentName, 100);
      const targetRole = clampString(body.targetRole, 120);
      const weakAreas = clampStringList(body.weakAreas, 15, 100);
      const completedCount = Number(body.completedCount) || 0;
      const pendingCount = Number(body.pendingCount) || 0;
      const goalFocus = clampString(body.goalFocus, 300);

      const prompt = `Create a personalized learning schedule and 4 structured growth missions (daily, weekly, monthly, milestone) for ${studentName || 'this student'}.
Target Role: ${targetRole || 'Career & Academic Excellence'}
Current Gaps / Weak Areas: ${weakAreas.join(', ') || 'General readiness'}
Actual Progress So Far: ${completedCount} completed missions, ${pendingCount} pending missions.
Focus Request: ${goalFocus || 'Balanced weekly academic + skill + career execution'}

Include a motivating reflection grounded strictly in their actual progress (${completedCount} completed tasks), a 5-day structured learning schedule, and 4 realistic missions.`;

      const response = await generateContentWithRetry({
        contents: prompt,
        config: {
          systemInstruction:
            'You are ELEVORA Growth Planner. Create sustainable, realistic student study & skill schedules.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              motivationalMessage: { type: Type.STRING },
              weeklySchedule: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    day: { type: Type.STRING },
                    focusBlock: { type: Type.STRING },
                    duration: { type: Type.STRING },
                  },
                  required: ['day', 'focusBlock', 'duration'],
                },
              },
              missions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    cadence: { type: Type.STRING },
                    xpValue: { type: Type.INTEGER },
                    dueDate: { type: Type.STRING },
                    notes: { type: Type.STRING },
                  },
                  required: ['title', 'cadence', 'xpValue', 'dueDate', 'notes'],
                },
              },
            },
            required: ['motivationalMessage', 'weeklySchedule', 'missions'],
          },
        },
      });

      res.json(JSON.parse(response.text ?? '{}'));
    } catch (err) {
      const { status, message } = getErrorMessage(err);
      res.status(status).json({ error: message });
    }
  });

  // Module 8: AI Admission Assistant
  app.post('/api/ai/admission-assistant', requireFirebaseAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const body = req.body as Record<string, unknown>;
      const programName = clampString(body.programName, 140);
      const institution = clampString(body.institution, 140);
      const countryOrRegion = clampString(body.countryOrRegion, 80);
      const currentQualification = clampString(body.currentQualification, 140);
      const academicAverage = clampString(body.academicAverage, 60);

      if (!programName || !institution) {
        res.status(400).json({ error: 'Please specify both target program and institution/university.' });
        return;
      }

      const prompt = `Provide structured admissions guidance for:
Program: ${programName}
Institution: ${institution}
Country/Region: ${countryOrRegion || 'Not specified'}
Student Current Qualification: ${currentQualification || 'Undergraduate / High School'}
Academic Performance: ${academicAverage || 'Not specified'}

CRITICAL ACCURACY RULES:
- Explain typical admission procedures, course overview, and standard eligibility criteria clearly.
- Provide a practical required documents checklist.
- Provide general admission cycle timeline guidance.
- Explicitly list every item (exact deadlines, application fees, cutoff scores, scholarship rules, visa timelines) that MUST be verified directly on the official ${institution} admissions portal. Never claim unverified exact dates or guaranteed cutoffs as final facts.`;

      const response = await generateContentWithRetry({
        contents: prompt,
        config: {
          systemInstruction:
            'You are ELEVORA Admission Assistant. Be transparent, well-organized, and clearly distinguish general guidance from details requiring official portal verification.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              courseOverview: { type: Type.STRING },
              eligibilitySummary: { type: Type.STRING },
              admissionSteps: { type: Type.ARRAY, items: { type: Type.STRING } },
              importantDatesGuidance: { type: Type.STRING },
              requiredDocuments: { type: Type.ARRAY, items: { type: Type.STRING } },
              verificationWarnings: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: [
              'courseOverview',
              'eligibilitySummary',
              'admissionSteps',
              'importantDatesGuidance',
              'requiredDocuments',
              'verificationWarnings',
            ],
          },
        },
      });

      res.json(JSON.parse(response.text ?? '{}'));
    } catch (err) {
      const { status, message } = getErrorMessage(err);
      res.status(status).json({ error: message });
    }
  });

  // Multer / express error handler
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const msg = err instanceof Error ? err.message : 'Request failed';
    res.status(400).json({ error: msg });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(rootDir, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`ELEVORA server running on http://0.0.0.0:${port}`);
  });
}

startServer();
