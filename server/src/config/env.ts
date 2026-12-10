import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const currentDir = import.meta.url
  ? path.dirname(fileURLToPath(import.meta.url))
  : path.resolve(process.cwd(), 'server/dist/config');
// Load server/.env regardless of whether process is started from root or server/
dotenv.config({ path: path.resolve(currentDir, '../../.env') });
dotenv.config();

export const env = {
  port: Number(process.env.PORT || (process.env.NODE_ENV === 'production' ? 8080 : 4000)),
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  supabaseUrl: process.env.SUPABASE_URL || '',
  supabaseAnonKey: process.env.SUPABASE_ANON_KEY || '',
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
};

export const capabilities = {
  hasSupabasePublic: Boolean(env.supabaseUrl && env.supabaseAnonKey),
  hasSupabaseAdmin: Boolean(env.supabaseUrl && env.supabaseServiceRoleKey),
  hasGemini: Boolean(env.geminiApiKey),
};
