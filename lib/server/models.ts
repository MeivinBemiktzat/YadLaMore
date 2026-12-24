import 'server-only';

// Model ids from the Gemini API docs, December 2026
// (https://ai.google.dev/gemini-api/docs/models). Each job tries its list in
// order, so a retired or unavailable model does not take the site down.
export type Job = 'text' | 'check' | 'image' | 'live';

const DEFAULTS: Record<Job, string[]> = {
  text: ['gemini-helium', 'gemini-4-hydrogen', 'gemini-3.5-flash-lite'],
  check: ['gemini-3.5-flash-lite', 'gemini-4-hydrogen', 'gemini-helium'],
  image: ['gemini-nano-banana-3', 'gemini-nano-banana-2.1', 'gemini-3.1-flash-lite-image'],
  live: ['gemini-live-1', 'gemini-4-live', 'gemini-3.8-live'],
};

const OVERRIDES: Record<Job, string | undefined> = {
  text: process.env.GEMINI_TEXT_MODEL,
  check: process.env.GEMINI_CHECK_MODEL,
  image: process.env.GEMINI_IMAGE_MODEL,
  live: process.env.GEMINI_LIVE_MODEL,
};

export function modelsFor(job: Job): string[] {
  const first = OVERRIDES[job]?.trim();
  return first ? [first, ...DEFAULTS[job].filter((m) => m !== first)] : DEFAULTS[job];
}
