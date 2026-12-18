import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config();

let FIREBASE_PROJECT_ID = process.env.FIREBASE_PROJECT_ID || '';
try {
  const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
  if (fs.existsSync(cfgPath)) {
    const parsedCfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    if (parsedCfg?.projectId) {
      FIREBASE_PROJECT_ID = String(parsedCfg.projectId);
    }
  }
} catch {
  // Fallback handled by env or check below
}

const app = express();
app.use(express.json({ limit: '12mb' }));

// Security headers for all responses
app.use((_req: Request, res: Response, next: NextFunction) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

const port = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

const rawApiKey = process.env.GEMINI_API_KEY;
const isRealApiKey = Boolean(rawApiKey && rawApiKey !== 'MY_GEMINI_API_KEY' && rawApiKey.length > 10);
const ai = isRealApiKey
  ? new GoogleGenAI({
      apiKey: rawApiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

// --- Firebase ID Token Verification (RS256 via official Google public X.509 certs) ---
const FIREBASE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
let cachedCerts: Record<string, string> = {};
let certsExpiresAtMs = 0;

async function getFirebasePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (now < certsExpiresAtMs && Object.keys(cachedCerts).length > 0) {
    return cachedCerts;
  }
  const resp = await fetch(FIREBASE_CERTS_URL, { signal: AbortSignal.timeout(5000) });
  if (!resp.ok) {
    throw new Error('Unable to retrieve Firebase verification keys.');
  }
  const json = (await resp.json()) as Record<string, string>;
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSec = maxAgeMatch ? Math.max(60, parseInt(maxAgeMatch[1], 10)) : 3600;
  cachedCerts = json;
  certsExpiresAtMs = now + maxAgeSec * 1000;
  return cachedCerts;
}

function base64UrlDecode(str: string): Buffer {
  const normalized = str.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4;
  const padded = pad ? normalized + '='.repeat(4 - pad) : normalized;
  return Buffer.from(padded, 'base64');
}

async function verifyFirebaseIdToken(idToken: string): Promise<{ uid: string; email?: string }> {
  if (!FIREBASE_PROJECT_ID) {
    throw new Error('Firebase project ID is not configured on the server.');
  }
  const parts = idToken.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed token');
  }
  const [headerB64, payloadB64, signatureB64] = parts;
  const header = JSON.parse(base64UrlDecode(headerB64).toString('utf8'));
  const payload = JSON.parse(base64UrlDecode(payloadB64).toString('utf8'));

  if (header?.alg !== 'RS256' || typeof header?.kid !== 'string') {
    throw new Error('Unsupported token algorithm');
  }

  const certs = await getFirebasePublicCerts();
  const certPem = certs[header.kid];
  if (!certPem) {
    throw new Error('Unknown signing key');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const sigBuf = base64UrlDecode(signatureB64);
  if (!verifier.verify(certPem, sigBuf)) {
    throw new Error('Invalid token signature');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const expectedIssuer = `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`;
  if (payload?.aud !== FIREBASE_PROJECT_ID) {
    throw new Error('Invalid token audience');
  }
  if (payload?.iss !== expectedIssuer) {
    throw new Error('Invalid token issuer');
  }
  if (typeof payload?.sub !== 'string' || !payload.sub || payload.sub.length > 128) {
    throw new Error('Invalid token subject');
  }
  if (typeof payload?.exp !== 'number' || payload.exp <= nowSec - 30) {
    throw new Error('Token expired');
  }
  if (typeof payload?.iat !== 'number' || payload.iat > nowSec + 300) {
    throw new Error('Token issued in the future');
  }

  return {
    uid: payload.sub,
    email: typeof payload.email === 'string' ? payload.email : undefined,
  };
}

interface AuthenticatedRequest extends Request {
  verifiedUser?: { uid: string; email?: string };
}

async function requireVerifiedUser(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      error: 'Authentication required. Please sign in with Google to access AI features.',
    });
    return;
  }
  const token = authHeader.slice(7).trim();
  if (!token || token.length > 8192) {
    res.status(401).json({
      error: 'Invalid authorization token.',
    });
    return;
  }

  try {
    const verified = await verifyFirebaseIdToken(token);
    req.verifiedUser = verified;
    next();
  } catch {
    res.status(401).json({
      error: 'Authentication expired or invalid. Please sign in again.',
    });
  }
}

// Per-user sliding-window rate limiter (25 AI requests per 60 seconds)
const AI_RATE_WINDOW_MS = 60_000;
const AI_RATE_MAX_REQUESTS = 25;
const aiRateBuckets = new Map<string, number[]>();

function aiRateLimiter(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const key = req.verifiedUser?.uid || req.ip || 'anonymous';
  const now = Date.now();
  const timestamps = (aiRateBuckets.get(key) || []).filter((t) => now - t < AI_RATE_WINDOW_MS);

  if (timestamps.length >= AI_RATE_MAX_REQUESTS) {
    const oldest = timestamps[0];
    const retryAfterSec = Math.max(1, Math.ceil((AI_RATE_WINDOW_MS - (now - oldest)) / 1000));
    res.setHeader('Retry-After', String(retryAfterSec));
    res.status(429).json({
      error: `Rate limit exceeded. Please wait ${retryAfterSec}s before sending another AI request.`,
    });
    return;
  }

  timestamps.push(now);
  aiRateBuckets.set(key, timestamps);
  res.setHeader('X-RateLimit-Remaining', String(AI_RATE_MAX_REQUESTS - timestamps.length));
  next();
}

// Health check
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', time: new Date().toISOString(), aiActive: Boolean(ai) });
});

const AI_MODEL = 'gemini-4-hydrogen';

async function raceWithTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number
): Promise<{ timedOut: true } | { timedOut: false; value: T }> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeoutPromise = new Promise<{ timedOut: true }>((resolve) => {
      timer = setTimeout(() => resolve({ timedOut: true }), timeoutMs);
    });
    const valuePromise = promise.then((value) => ({ timedOut: false as const, value }));
    return await Promise.race([valuePromise, timeoutPromise]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function formatCoachContext(context: any): string {
  if (!context || typeof context !== 'object') return '';
  const unit = context.unit || 'kg';
  const lines: string[] = ['[RECORDED TRAINING CONTEXT]:'];
  if (context.goalMode) lines.push(`- Goal Mode: ${context.goalMode}`);
  if (context.unit) lines.push(`- Weight Unit: ${context.unit}`);
  if (context.activeSplit) lines.push(`- Active Programme: ${context.activeSplit}`);
  if (context.currentSplitDay) lines.push(`- Next / Current Split Day: ${context.currentSplitDay}`);
  if (typeof context.restDaysTarget === 'number') {
    lines.push(
      context.restDaysTarget === 0
        ? '- Configured Recovery Window: Flexible (0 days minimum scheduled wait)'
        : `- Configured Recovery Window: ${context.restDaysTarget} days`
    );
  }
  if (typeof context.daysResting === 'number') {
    lines.push(`- Days Since Last Logged Workout: ${context.daysResting} days`);
  }
  if (typeof context.isSystemPrimed === 'boolean') {
    lines.push(`- Configured Recovery Window Reached: ${context.isSystemPrimed ? 'Yes' : 'No'}`);
  }
  if (typeof context.restDisciplinePercent === 'number') {
    lines.push(`- Schedule Adherence: ${context.restDisciplinePercent}%`);
  }
  if (context.sbdCycle) {
    lines.push(`- SBD Cycle State: ${context.sbdCycle}`);
  }
  if (context.oneRepMax) {
    lines.push(
      `- 1RM Benchmarks: Squat ${context.oneRepMax.squat || 0}${unit}, Bench ${context.oneRepMax.bench || 0}${unit}, Deadlift ${context.oneRepMax.deadlift || 0}${unit}`
    );
  }
  if (Array.isArray(context.stalledExercises) && context.stalledExercises.length > 0) {
    lines.push(`- Exercises With Matched or Lower Recent Output: ${context.stalledExercises.join(', ')}`);
  }
  if (Array.isArray(context.recentSessions) && context.recentSessions.length > 0) {
    lines.push('- Recent Logged Sessions:');
    for (const s of context.recentSessions.slice(0, 5)) {
      const exList = Array.isArray(s.exercises) ? s.exercises.join('; ') : '';
      lines.push(`  • ${s.splitName || 'Session'} (${s.date || 'date unknown'}): ${exList}`);
    }
  } else if (context.recentSessionsSummary) {
    lines.push(`- Recent Workouts:\n${context.recentSessionsSummary}`);
  }
  return lines.join('\n');
}

const COACH_SYSTEM_INSTRUCTION = `You are the Praxis Fitness AI Training Assistant, grounded in Heavy Duty and Mike Mentzer-inspired high-intensity training principles.
Operate as a practical, analytical training assistant — NOT as a medical doctor, clinician, or Mike Mentzer himself.

CORE PRINCIPLES (Heavy Duty is the training philosophy, not permission to manufacture certainty):
1. Analyze ONLY the actual recorded training logs, loads, reps, benchmarks, and configured recovery settings provided in context.
2. Reference the user's real configured recovery window (even if set to 0 days / flexible or 2–7+ days) rather than prescribing arbitrary fixed 4–7 day rest rules as biological requirements.
3. Clearly separate direct observations from possible explanations and state uncertainty when workout history, sleep, nutrition, or execution context is incomplete.
4. Do NOT diagnose "systemic CNS overtraining" or overreaching from a handful of sessions or two stalled workouts. Mention multiple plausible contributors (technique/tempo drift, load jump, sleep, stress, nutrition, recovery spacing, consistency).
5. Do NOT invent personal records, weights, repetitions, dates, or trends not present in the context.
6. NEVER tell the user to push through pain, sharp discomfort, or suspected injury; advise stopping painful movements and seeking qualified medical evaluation if pain persists.
7. Give clear, concise, practical recommendations on controlled execution (e.g., strict cadence, honest RIR/failure logging, double progression, or reviewing their configured recovery interval).`;

// 1. AI Training Coach Chat API
app.post('/api/ai/coach', requireVerifiedUser, aiRateLimiter, async (req: Request, res: Response): Promise<void> => {
  try {
    const { message } = req.body || {};
    const context = req.body?.context || req.body?.userContext;

    if (!message || typeof message !== 'string' || !message.trim()) {
      res.status(400).json({ error: 'Message is required' });
      return;
    }
    if (message.length > 2000) {
      res.status(400).json({ error: 'Message exceeds maximum allowed length (2000 characters).' });
      return;
    }

    if (!ai) {
      res.status(503).json({
        unavailable: true,
        error: 'AI Coach is temporarily unavailable. Please try again when the service is connected.',
      });
      return;
    }

    const formattedContext = formatCoachContext(context);
    const userPromptWithContext = formattedContext
      ? `${formattedContext}\n\n[USER QUESTION]:\n${message.trim()}`
      : message.trim();

    const raced = await raceWithTimeout(
      ai.models.generateContent({
        model: AI_MODEL,
        contents: userPromptWithContext,
        config: { systemInstruction: COACH_SYSTEM_INSTRUCTION },
      }),
      8000
    );

    if (raced.timedOut) {
      res.status(504).json({
        unavailable: true,
        error: 'AI Coach is temporarily unavailable. Please try again when the service is connected.',
      });
      return;
    }

    const replyText = raced.value?.text?.trim();
    if (!replyText) {
      res.status(502).json({
        unavailable: true,
        error: 'AI Coach is temporarily unavailable. Please try again when the service is connected.',
      });
      return;
    }

    res.json({ reply: replyText, source: 'gemini' });
  } catch (error: any) {
    console.error('AI Coach error:', error);
    res.status(503).json({
      unavailable: true,
      error: 'AI Coach is temporarily unavailable. Please try again when the service is connected.',
    });
  }
});

// Backward-compatible /api/ai/diagnose endpoint using the same grounded principles
app.post('/api/ai/diagnose', requireVerifiedUser, aiRateLimiter, async (req: Request, res: Response): Promise<void> => {
  try {
    const message = req.body?.prompt || req.body?.message || '';
    const context = req.body?.context || req.body?.userContext;

    if (!message || typeof message !== 'string' || !message.trim()) {
      res.status(400).json({ error: 'Prompt or message is required' });
      return;
    }
    if (message.length > 2000) {
      res.status(400).json({ error: 'Prompt exceeds maximum allowed length (2000 characters).' });
      return;
    }

    if (!ai) {
      res.status(503).json({
        unavailable: true,
        error: 'AI Coach is temporarily unavailable. Please try again when the service is connected.',
      });
      return;
    }

    const formattedContext = formatCoachContext(context);
    const contents = formattedContext
      ? `${formattedContext}\n\n[USER QUESTION]:\n${message.trim()}`
      : message.trim();

    const raced = await raceWithTimeout(
      ai.models.generateContent({
        model: AI_MODEL,
        contents,
        config: { systemInstruction: COACH_SYSTEM_INSTRUCTION },
      }),
      8000
    );

    if (raced.timedOut) {
      res.status(504).json({
        unavailable: true,
        error: 'AI Coach is temporarily unavailable. Please try again when the service is connected.',
      });
      return;
    }

    const replyText = raced.value?.text?.trim();
    if (!replyText) {
      res.status(502).json({
        unavailable: true,
        error: 'AI Coach is temporarily unavailable. Please try again when the service is connected.',
      });
      return;
    }

    res.json({ text: replyText, source: 'gemini' });
  } catch (error: any) {
    console.error('AI Diagnose error:', error);
    res.status(503).json({
      unavailable: true,
      error: 'AI Coach is temporarily unavailable. Please try again when the service is connected.',
    });
  }
});

const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
]);
const MAX_IMAGE_BASE64_CHARS = 6_000_000;
const BASE64_REGEX = /^[A-Za-z0-9+/]+={0,2}$/;

function extractBase64Image(dataUrl: string): { mimeType: string; data: string } | null {
  if (!dataUrl || typeof dataUrl !== 'string') return null;
  const trimmed = dataUrl.trim();
  if (!trimmed || trimmed.length > MAX_IMAGE_BASE64_CHARS) return null;

  let rawMime = 'image/jpeg';
  let data = '';

  if (trimmed.startsWith('data:')) {
    const base64Marker = ';base64,';
    const markerIdx = trimmed.indexOf(base64Marker);
    if (markerIdx === -1) return null;
    rawMime = trimmed.slice(5, markerIdx).trim().toLowerCase();
    data = trimmed.slice(markerIdx + base64Marker.length).replace(/\s+/g, '');
  } else {
    data = trimmed.replace(/\s+/g, '');
  }

  if (!ALLOWED_IMAGE_MIMES.has(rawMime)) return null;
  if (data.length < 32 || data.length % 4 !== 0 || !BASE64_REGEX.test(data)) return null;

  try {
    const decoded = Buffer.from(data, 'base64');
    if (decoded.length < 24) return null;
  } catch {
    return null;
  }

  const mimeType = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
  return { mimeType, data };
}

function parseJsonObjectFromModel(rawText: string): any | null {
  if (!rawText || typeof rawText !== 'string') return null;
  try {
    const parsed = JSON.parse(rawText);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
  } catch {
    try {
      const cleaned = rawText
        .replace(/```json/gi, '')
        .replace(/```/g, '')
        .trim();
      const parsed = JSON.parse(cleaned);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }
}

// 2. AI Food Estimation & Meal Scanner
app.post('/api/ai/analyze-food', requireVerifiedUser, aiRateLimiter, async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      imageDataUrl,
      description,
      mealType,
      plateDimensions,
      cookingOilOrFats,
      portionEstimate,
    } = req.body || {};

    const hasImage = typeof imageDataUrl === 'string' && imageDataUrl.trim().length > 0;
    const hasDescription = typeof description === 'string' && description.trim().length > 0;

    if (!hasImage && !hasDescription) {
      res.status(400).json({ error: 'Either a food image or food description is required' });
      return;
    }
    if (hasDescription && description.length > 1000) {
      res.status(400).json({ error: 'Meal description exceeds 1000 characters.' });
      return;
    }

    if (!ai) {
      res.status(503).json({
        unavailable: true,
        error: 'Nutrition analysis service is temporarily unavailable. You can enter macros manually instead.',
      });
      return;
    }

    const systemInstruction = `You are the Praxis Fitness Meal Estimation Assistant.
Estimate approximate calories and macronutrients (protein, carbohydrates, fats) from ONLY what is visibly present in the supplied meal photo and/or explicitly stated in the user's description.
Strict estimation rules:
- Estimate only what the supplied photograph or text description supports. Do NOT assume hidden oils, dressings, sides, plate sizes, or standardized 400g portions unless explicitly supplied.
- Make uncertainty clear in "uncertaintyNote" and avoid false numerical precision (round sensibly; do NOT claim visual estimates are exact nutritional measurements).
- Only use optional portion, plate dimension, or cooking-oil hints when the user explicitly provides them.
- NEVER invent detailed micronutrient values (vitamins/minerals) or laboratory-grade figures.
- Return ONLY valid JSON matching this schema:
{
  "foodName": string,
  "mealType": string,
  "description": string,
  "estimatedWeightGrams": number,
  "calories": number,
  "proteinG": number,
  "carbsG": number,
  "fatG": number,
  "fiberG": number,
  "cookingMethodAnalysis": string,
  "nutritionNote": string,
  "uncertaintyNote": string,
  "isEstimate": true,
  "itemizedBreakdown": [
    {
      "item": string,
      "portion": string,
      "calories": number,
      "proteinG": number,
      "carbsG": number,
      "fatG": number
    }
  ]
}`;

    const contents: any[] = [];
    if (hasImage) {
      const img = extractBase64Image(imageDataUrl);
      if (!img) {
        res.status(400).json({ error: 'Provided meal image data is empty or invalid' });
        return;
      }
      contents.push({ inlineData: img });
    }

    const cleanPlate = typeof plateDimensions === 'string' ? plateDimensions.trim() : '';
    const cleanOil = typeof cookingOilOrFats === 'string' ? cookingOilOrFats.trim() : '';
    const cleanPortion = typeof portionEstimate === 'string' ? portionEstimate.trim() : '';
    const cleanMealType = typeof mealType === 'string' && mealType.trim() ? mealType.trim() : 'General Meal';

    const promptLines = [
      'MEAL ESTIMATION REQUEST:',
      `- Description: "${hasDescription ? description.trim() : 'Estimate only the clearly visible foods in the image'}"`,
      `- Meal Category: ${cleanMealType}`,
    ];
    if (cleanPlate) promptLines.push(`- Plate/Container Reference (User-Provided): ${cleanPlate}`);
    if (cleanOil) promptLines.push(`- Cooking Oils/Fats (User-Provided): ${cleanOil}`);
    if (cleanPortion) promptLines.push(`- Portion Reference (User-Provided): ${cleanPortion}`);
    promptLines.push(
      'Return ONLY valid JSON with approximate calories, protein, carbs, fats, itemized breakdown, and an honest uncertaintyNote.'
    );
    const promptText = promptLines.join('\n');

    contents.push(promptText);

    const raced = await raceWithTimeout(
      ai.models.generateContent({
        model: AI_MODEL,
        contents,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
        },
      }),
      10000
    );

    if (raced.timedOut) {
      res.status(504).json({
        unavailable: true,
        error: 'Nutrition analysis timed out. Please try again or enter macros manually.',
      });
      return;
    }

    const parsedResult = parseJsonObjectFromModel(raced.value?.text || '');
    if (
      !parsedResult ||
      typeof parsedResult.calories !== 'number' ||
      typeof parsedResult.proteinG !== 'number' ||
      typeof parsedResult.carbsG !== 'number' ||
      typeof parsedResult.fatG !== 'number'
    ) {
      res.status(502).json({
        error: 'Nutrition analysis returned an incomplete or unreadable response. Please retry or enter macros manually.',
      });
      return;
    }

    res.json({
      nutrition: {
        ...parsedResult,
        isEstimate: true,
        analyzedAt: new Date().toISOString(),
      },
      source: 'gemini',
    });
  } catch (error: any) {
    console.error('Food analysis error:', error);
    res.status(503).json({
      unavailable: true,
      error: 'Nutrition analysis service is temporarily unavailable. You can enter macros manually instead.',
    });
  }
});

function generateDebriefFallback(session: any): string {
  const splitName = session?.splitName || 'Workout Session';
  const exercises = Array.isArray(session?.exercises) ? session.exercises : [];
  const loggedExercises = exercises.filter(
    (ex: any) => Array.isArray(ex?.sets) && ex.sets.length > 0
  );
  const failureSetsCount = loggedExercises.reduce(
    (sum: number, ex: any) =>
      sum + ex.sets.filter((s: any) => !s?.isWarmup && s?.reachedFailure).length,
    0
  );
  const progressedNames = loggedExercises
    .filter((ex: any) => ex?.verdict === 'PROGRESS')
    .map((ex: any) => ex.exerciseName);
  const stalledNames = loggedExercises
    .filter((ex: any) => ex?.verdict === 'NO_PROGRESS')
    .map((ex: any) => ex.exerciseName);

  const lines: string[] = [
    `• Recorded Work (${splitName}): Logged ${loggedExercises.length} exercise${
      loggedExercises.length === 1 ? '' : 's'
    } across this session.`,
    failureSetsCount > 0
      ? `• Effort Tags: ${failureSetsCount} working set${
          failureSetsCount === 1 ? ' was' : 's were'
        } tagged as reaching failure.`
      : '• Effort Tags: Working sets in this session were logged as submaximal or protocol-based.',
  ];

  if (progressedNames.length > 0) {
    lines.push(
      `• Recorded Progress: Improvement logged on ${progressedNames.slice(0, 3).join(', ')}.`
    );
  }
  if (stalledNames.length > 0) {
    lines.push(
      `• Matched or Lower Output: Logged on ${stalledNames
        .slice(0, 3)
        .join(', ')} — review execution, sleep, rest spacing, and target load before repeating.`
    );
  }
  if (progressedNames.length === 0 && stalledNames.length === 0) {
    lines.push(
      '• Baseline Stored: These entries are saved as your benchmark for future progression tracking.'
    );
  }

  lines.push(
    '• Next Step: Review your logged weights and reps in Training History and follow your configured recovery schedule before training this split again.'
  );

  return lines.join('\n');
}

// 3. Post-Workout Intelligent Debrief API
app.post('/api/ai/workout-debrief', requireVerifiedUser, aiRateLimiter, async (req: Request, res: Response): Promise<void> => {
  try {
    const { session } = req.body || {};
    if (!session || typeof session !== 'object' || Array.isArray(session)) {
      res.status(400).json({ error: 'Valid session object is required' });
      return;
    }

    if (!ai) {
      res.json({
        debrief: generateDebriefFallback(session),
        source: 'recorded-summary',
      });
      return;
    }

    const systemInstruction = `You are the Praxis Fitness Post-Workout Assistant.
Evaluate ONLY the completed session JSON provided.
Strict accuracy rules:
- Base every observation strictly on the recorded session data (exercises, sets, weights, reps, RIR, RPE, verdicts, reachedFailure flags, SBD blocks, protocol runs).
- Clearly separate factual observations from practical training recommendations.
- NEVER invent physiological or biological measurements (e.g., intracellular hydration, blood viscosity, protein synthesis rates, nervous system restitution).
- NEVER claim physical recovery is complete or guarantee muscle growth.
- NEVER claim failure was reached unless a logged set explicitly has reachedFailure: true.
- NEVER fabricate progression stats or automatically prescribe a fixed 4-7 day rest window; suggest reviewing their configured recovery interval.
Provide 3-4 concise bullet points covering recorded performance, effort/RIR/failure tags, any stalled lifts, and practical targets for the next time this split is performed.`;

    const raced = await raceWithTimeout(
      ai.models.generateContent({
        model: AI_MODEL,
        contents: `Completed Session:\n${JSON.stringify(session, null, 2)}`,
        config: { systemInstruction },
      }),
      8000
    );

    if (raced.timedOut || !raced.value?.text?.trim()) {
      res.json({
        debrief: generateDebriefFallback(session),
        source: 'recorded-summary',
      });
      return;
    }

    res.json({ debrief: raced.value.text.trim(), source: 'gemini' });
  } catch (error: any) {
    console.error('Debrief error:', error);
    res.json({
      debrief: generateDebriefFallback(req.body?.session),
      source: 'recorded-summary',
    });
  }
});

// 4. Progress Photo Visual Observation API
app.post('/api/ai/analyze-progress-photo', requireVerifiedUser, aiRateLimiter, async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      imageDataUrl,
      comparisonImageDataUrl,
      targetGoalDescription,
      pose,
      bodyweight,
      comparisonBodyweight,
      currentDate,
      comparisonDate,
      unit,
    } = req.body || {};

    if (!imageDataUrl || typeof imageDataUrl !== 'string' || !imageDataUrl.trim()) {
      res.status(400).json({ error: 'A progress photograph (imageDataUrl) is required.' });
      return;
    }

    const currentImg = extractBase64Image(imageDataUrl);
    if (!currentImg) {
      res.status(400).json({ error: 'Progress photograph data is empty or invalid.' });
      return;
    }

    const hasComparisonInput =
      comparisonImageDataUrl !== undefined &&
      comparisonImageDataUrl !== null &&
      !(typeof comparisonImageDataUrl === 'string' && comparisonImageDataUrl.trim().length === 0);

    let comparisonImg: { mimeType: string; data: string } | null = null;
    if (hasComparisonInput) {
      if (typeof comparisonImageDataUrl !== 'string') {
        res.status(400).json({ error: 'Comparison photograph data is invalid.' });
        return;
      }
      comparisonImg = extractBase64Image(comparisonImageDataUrl);
      if (!comparisonImg) {
        res.status(400).json({ error: 'Comparison photograph data is empty or cannot be decoded.' });
        return;
      }
    }

    if (!ai) {
      res.status(503).json({
        unavailable: true,
        error: 'Photo analysis is temporarily unavailable because the AI service is not connected.',
      });
      return;
    }

    const isComparison = Boolean(comparisonImg);

    const systemInstruction = isComparison
      ? `You are the Praxis Fitness Visual Progress Assistant.
You are comparing TWO progress photographs of a trainee taken across time (Before vs After) for pose: "${pose || 'physique pose'}".
Before Date: ${comparisonDate || 'Earlier'} (${comparisonBodyweight ? comparisonBodyweight + ' ' + (unit || 'kg') : 'Weight unrecorded'}).
Current Date: ${currentDate || 'Current'} (${bodyweight ? bodyweight + ' ' + (unit || 'kg') : 'Weight unrecorded'}).
Target Goal: "${targetGoalDescription || 'General hypertrophy and strength training'}".

STRICT TRUTHFULNESS RULES:
1. Base observations ONLY on what is clearly visible in the photographs. If lighting, distance, clothing, or angle differ or obscure areas, state that limitation directly.
2. NEVER generate numerical body-fat percentages, body-fat percentage ranges, arbitrary physique scores (0-100), or timelines/weeks-to-goal from photographs. Photographs cannot establish these values reliably.
3. Focus exclusively on qualified visual observations:
   - Comparable visible muscular development.
   - Visible symmetry observations where clearly viewable.
   - Changes in visible definition between the photos (noting lighting/shadow differences).
   - Pose and photographic consistency notes.
   - Muscle areas that may warrant additional focus, paired with practical Heavy Duty-aligned training/nutrition/recovery notes.
4. Do NOT impersonate Mike Mentzer or make clinical/medical claims.
5. Return ONLY valid JSON matching:
{
  "currentConditionAssessment": string,
  "hypertrophyHighlights": string[],
  "progressionDelta": string,
  "visibleDefinitionChanges": string,
  "symmetryObservations": string,
  "poseAndLightingNotes": string,
  "uncertaintyDisclaimer": string,
  "isEstimate": true,
  "priorityLaggingAreas": [{ "muscleGroup": string, "observation": string, "recommendedExercises": string[] }],
  "actionableDirectives": { "training": string[], "nutrition": string[], "recovery": string[] },
  "trainingNote": string
}`
      : `You are the Praxis Fitness Visual Progress Assistant.
Evaluate ONLY what is visibly present in the supplied progress photograph relative to the user's goal: "${targetGoalDescription || 'General hypertrophy and strength training'}".
Pose: ${pose || 'front'}, Bodyweight: ${bodyweight ? `${bodyweight} ${unit || 'kg'}` : 'unrecorded'}.

STRICT TRUTHFULNESS RULES:
1. Base observations ONLY on what is visibly clear in the photograph. Note lighting, angle, shadow, or cropping limitations explicitly.
2. NEVER generate numerical body-fat percentages, body-fat percentage ranges, arbitrary physique scores (0-100), or timelines/weeks-to-goal from a photograph.
3. Focus on:
   - Visible muscular development observations.
   - Visible bilateral symmetry observations where clearly viewable.
   - Visible definition notes.
   - Pose, framing, and lighting consistency notes for future photo comparisons.
   - Areas that may warrant additional focus, plus practical Heavy Duty-aligned training/nutrition/recovery notes.
4. Do NOT impersonate Mike Mentzer or make clinical/medical claims.
5. Return ONLY valid JSON matching:
{
  "currentConditionAssessment": string,
  "hypertrophyHighlights": string[],
  "visibleDefinitionChanges": string,
  "symmetryObservations": string,
  "poseAndLightingNotes": string,
  "uncertaintyDisclaimer": string,
  "isEstimate": true,
  "priorityLaggingAreas": [{ "muscleGroup": string, "observation": string, "recommendedExercises": string[] }],
  "actionableDirectives": { "training": string[], "nutrition": string[], "recovery": string[] },
  "trainingNote": string
}`;

    const contents: any[] = [];
    if (isComparison && comparisonImg) {
      contents.push({ inlineData: comparisonImg });
      contents.push(
        `[BASELINE PHOTO - Date: ${comparisonDate || 'Earlier'}, Bodyweight: ${
          comparisonBodyweight ? `${comparisonBodyweight} ${unit || 'kg'}` : 'unrecorded'
        }]`
      );
    }

    contents.push({ inlineData: currentImg });
    contents.push(
      `[CURRENT PHOTO - Date: ${currentDate || 'today'}, Bodyweight: ${
        bodyweight ? `${bodyweight} ${unit || 'kg'}` : 'unrecorded'
      }, Pose: ${pose || 'front'}]`
    );

    const raced = await raceWithTimeout(
      ai.models.generateContent({
        model: AI_MODEL,
        contents,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
        },
      }),
      15000
    );

    if (raced.timedOut) {
      res.status(504).json({
        unavailable: true,
        error: 'Photo analysis timed out. Please try again.',
      });
      return;
    }

    const parsed = parseJsonObjectFromModel(raced.value?.text || '');
    if (
      !parsed ||
      typeof parsed.currentConditionAssessment !== 'string' ||
      !parsed.currentConditionAssessment.trim()
    ) {
      res.status(502).json({
        error: 'Photo analysis failed to return a valid observation payload. Please retry.',
      });
      return;
    }

    // Explicitly strip any unrequested legacy numeric fields if a model ever emits them
    const {
      overallScorePercent: _dropScore,
      estimatedCurrentBodyFatPercent: _dropBf,
      bodyFatRange: _dropRange,
      estimatedWeeksToGoal: _dropWeeks,
      ...safeObservations
    } = parsed;

    res.json({
      analysis: {
        ...safeObservations,
        hypertrophyHighlights: Array.isArray(parsed.hypertrophyHighlights)
          ? parsed.hypertrophyHighlights
          : [],
        priorityLaggingAreas: Array.isArray(parsed.priorityLaggingAreas)
          ? parsed.priorityLaggingAreas
          : [],
        actionableDirectives: parsed.actionableDirectives || {
          training: [],
          nutrition: [],
          recovery: [],
        },
        isEstimate: true,
        analyzedAt: new Date().toISOString(),
      },
      source: 'gemini',
    });
  } catch (err: any) {
    console.error('Photo analysis error:', err);
    res.status(503).json({
      unavailable: true,
      error: 'Photo analysis service is temporarily unavailable. Please try again later.',
    });
  }
});

async function startServer() {
  if (process.env.NODE_ENV === 'production') {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(__dirname, 'dist/index.html'));
    });
  } else {
    const viteReady = createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    viteReady.catch((err) => {
      console.error('Failed to initialize Vite dev server:', err);
    });
    app.use(async (req, res, next) => {
      try {
        const vite = await viteReady;
        vite.middlewares(req, res, next);
      } catch (err) {
        next(err);
      }
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Praxis Fitness intelligence server running on http://0.0.0.0:${port}`);
  });
}

startServer();
