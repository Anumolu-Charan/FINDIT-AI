# FindIt AI — Lost Something? Let AI Find It.

An AI-powered Lost & Found platform powered by a four-agent backend architecture (`AgentOrchestrator` + Google Gemini `gemini-2.5-flash`), React + Vite + Tailwind CSS frontend, and Supabase (PostgreSQL, Auth, Storage, Row-Level Security).

## Architecture

- **Frontend (`client/`)**: React, TypeScript, Vite, Tailwind CSS, Lucide React, Supabase JS.
- **Backend (`server/`)**: Node.js, Express, TypeScript, `@google/genai` (`gemini-2.5-flash`), Supabase Admin + JWT Auth.
- **Multi-Agent Pipeline (`server/src/agents/`)**:
  1. `ItemDetectiveAgent` — Multimodal image + metadata inspection returning structured JSON attributes (`item_name`, `category`, `color`, `brand`, `visual_features`, `description`).
  2. `MatchmakerAgent` — Semantic & contextual matching across lost/found reports (`confidence_score`, `match_reasoning`, `matching_factors`, `discrepancies`).
  3. `OwnershipVerificationAgent` — Privacy-preserving challenge generation from isolated `item_private_details` and semantic evaluation of claimant answers.
  4. `RecoveryCoordinatorAgent` — Privacy-safe notifications, safe public meetup suggestions, handoff code generation, and dual-party confirmation.
  5. `AgentOrchestrator` — Coordinates stages sequentially and records sanitized execution logs (`agent_logs`).

## Privacy & Security

- Found-item private identifying details are stored in `public.item_private_details`, strictly protected by Postgres RLS (`auth.uid() = user_id`), and **never** returned in public listings, browse endpoints, or match notifications.
- All Gemini API calls execute exclusively on the backend (`server/`).

## Local Setup

1. **Configure `server/.env`** (copy from `server/.env.example`):
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (from Supabase Project Settings → API)
   - `GEMINI_API_KEY` (from Google AI Studio)
2. **Configure `client/.env`** (copy from `client/.env.example`):
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_API_URL=http://localhost:4000`
3. **Database Schema**: Already applied to Supabase (`supabase/migrations/001_init.sql`).
4. **Install & Run**:
   ```bash
   npm install
   npm run dev
   ```
   - Frontend: `http://localhost:5173`
   - Backend API: `http://localhost:4000`

## Testing & Verification

```bash
npm test
npm run build
```

## Deployment

- **Frontend (Vercel)**: Deploy `client/` with `client/vercel.json` and set `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_API_URL`.
- **Backend (Render)**: Deploy using `render.yaml` (`rootDir: server`) and configure `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `CLIENT_URL`.
