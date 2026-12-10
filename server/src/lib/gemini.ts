import { GoogleGenAI, Part } from '@google/genai';
import { env } from '../config/env.js';

export const GEMINI_MODEL = 'gemini-3.5-flash-lite';
export const GEMINI_TIMEOUT_MS = 15_000;
export const MAX_IMAGE_BYTES = 6 * 1024 * 1024;

let geminiInstance: GoogleGenAI | null = null;

export function getGeminiClient(): GoogleGenAI {
  if (!env.geminiApiKey) {
    throw new Error('GEMINI_API_KEY is not configured in server/.env.');
  }
  if (!geminiInstance) {
    geminiInstance = new GoogleGenAI({ apiKey: env.geminiApiKey });
  }
  return geminiInstance;
}

export function truncatePromptText(value: string | null | undefined, maxLength = 1500): string {
  if (!value) return '';
  return value.length > maxLength ? `${value.slice(0, maxLength)}...` : value;
}

export function isSafeExternalImageUrl(parsed: URL): boolean {
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return false;
  }
  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host === '[::1]' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.startsWith('127.') ||
    host.startsWith('10.') ||
    host.startsWith('192.168.') ||
    host.startsWith('169.254.') ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
  ) {
    return false;
  }
  return true;
}

export async function generateContentWithTimeout(
  params: Parameters<GoogleGenAI['models']['generateContent']>[0],
  timeoutMs = GEMINI_TIMEOUT_MS
): Promise<Awaited<ReturnType<GoogleGenAI['models']['generateContent']>>> {
  const ai = getGeminiClient();
  let timer: ReturnType<typeof setTimeout> | undefined;

  const timeoutPromise = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`Gemini API request timed out after ${timeoutMs}ms.`));
    }, timeoutMs);
  });

  try {
    return await Promise.race([ai.models.generateContent(params), timeoutPromise]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function fetchImageAsPart(imageUrl: string): Promise<Part | null> {
  try {
    const parsed = new URL(imageUrl);
    if (!isSafeExternalImageUrl(parsed)) {
      return null;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);
    const response = await fetch(imageUrl, { signal: controller.signal });
    clearTimeout(timeout);

    if (!response.ok) {
      return null;
    }

    const contentType = response.headers.get('content-type') || 'image/jpeg';
    if (!contentType.startsWith('image/')) {
      return null;
    }

    const contentLength = Number(response.headers.get('content-length') || 0);
    if (contentLength > MAX_IMAGE_BYTES) {
      return null;
    }

    const arrayBuffer = await response.arrayBuffer();
    if (arrayBuffer.byteLength === 0 || arrayBuffer.byteLength > MAX_IMAGE_BYTES) {
      return null;
    }

    return {
      inlineData: {
        data: Buffer.from(arrayBuffer).toString('base64'),
        mimeType: contentType.split(';')[0],
      },
    };
  } catch {
    return null;
  }
}

export function safeJsonParse<T>(raw: string | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    const cleaned = raw.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    try {
      return JSON.parse(cleaned) as T;
    } catch {
      return fallback;
    }
  }
}
