import { GoogleGenAI, Part } from '@google/genai';
import { env } from '../config/env.js';

export const GEMINI_MODEL = 'gemini-3.5-flash-lite';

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

export async function fetchImageAsPart(imageUrl: string): Promise<Part | null> {
  try {
    const parsed = new URL(imageUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    const response = await fetch(imageUrl, { signal: controller.signal });
    clearTimeout(timeout);

    if (!response.ok) {
      return null;
    }

    const contentType = response.headers.get('content-type') || 'image/jpeg';
    if (!contentType.startsWith('image/')) {
      return null;
    }

    const arrayBuffer = await response.arrayBuffer();
    if (arrayBuffer.byteLength === 0 || arrayBuffer.byteLength > 6 * 1024 * 1024) {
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
