# FindIt AI — Lost Something? Let AI Find It.

An AI-powered Lost & Found platform powered by a four-agent backend architecture (`AgentOrchestrator` + Google Gemini `gemini-3.5-flash-lite`), a React + Vite + Tailwind CSS + Leaflet frontend, and Supabase (PostgreSQL, Auth, Storage, Row-Level Security).

## Architecture

- **Frontend (`client/`)**: React 18, TypeScript, Vite (with route-level `React.lazy` code splitting), Tailwind CSS, Leaflet (OpenStreetMap pin picker), Lucide React, Supabase JS.
- **Backend (`server/`)**: Node.js 22, Express, TypeScript, `@google/genai` (`gemini-3.5-flash-lite`), Supabase Admin + JWT Auth, Zod validation, bounded in-memory TTL caching & request deduplication, standardized `{ error, code, details }` API error responses.
- **Vercel Serverless Entrypoint (`api/index.ts` + `vercel.json`)**: Serves the compiled `client/dist` SPA and routes `/api/*` to the Express application.
- **Google Cloud Run (`Dockerfile`)**: Multi-stage Node 22 Alpine container running `server/dist/index.js` on `PORT` (default `8080`) and serving `client/dist`.
- **Multi-Agent Pipeline (`server/src/agents/`)**:
  1. `ItemDetectiveAgent` — Multimodal image + metadata inspection returning structured JSON attributes (`item_name`, `category`, `color`, `brand`, `visual_features`, `description`).
  2. `MatchmakerAgent` — Semantic & contextual matching across lost/found reports (`confidence_score`, `match_reasoning`, `matching_factors`, `discrepancies`).
  3. `OwnershipVerificationAgent` — Privacy-preserving challenge generation from isolated `item_private_details` and semantic evaluation of claimant answers.
  4. `RecoveryCoordinatorAgent` — Privacy-safe notifications, safe public meetup suggestions, handoff code generation, and dual-party confirmation.
  5. `AgentOrchestrator` — Coordinates stages in parallel where independent and records sanitized execution logs (`agent_logs`).

## Privacy & Security

- Found-item private identifying details are stored in `public.item_private_details`, strictly protected by Postgres RLS (`auth.uid() = user_id`), and **never** returned in public listings, browse endpoints, admin item listings, or match notifications.
- Verified match handover chat (`public.match_messages`) is restricted via both RLS and backend checks (`403`) to the lost-item owner and found-item finder once verification passes (`status` in `'verified'` or `'recovered'`).
- Admin moderation (`GET /api/admin/items`, `DELETE /api/admin/items/:id`) is guarded by `requireAdmin` (`403` for non-admins) and a Postgres trigger preventing client-side escalation of `profiles.is_admin`.
- All Gemini API calls execute exclusively on the backend (`server/`) with strict timeouts (`15s`) and SSRF checks on external image URLs.

## Local Setup

1. **Configure `server/.env`** (copy from `server/.env.example`):
   - `PORT=4000`
   - `CLIENT_URL=http://localhost:5173`
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (from Supabase Project Settings → API; server-only, never expose to `client`)
   - `GEMINI_API_KEY` (from Google AI Studio; server-only)
2. **Configure `client/.env`** (copy from `client/.env.example`):
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_API_URL=http://localhost:4000` (omit or leave empty when served from the same origin on Vercel / Cloud Run)
3. **Database Migrations (`supabase/migrations/`)**:
   - `001_init.sql` — Core tables (`profiles`, `items`, `item_private_details`, `matches`, `verification_sessions`, `recovery_handoffs`, `notifications`, `agent_logs`), storage bucket, RLS policies, and stats RPC.
   - `002_harden_functions.sql` — Function execution hardening.
   - `003_map_chat_admin.sql` — Map coordinates (`latitude`, `longitude`), `match_messages` table & RLS, and `profiles.is_admin` + privilege-escalation trigger.
4. **Install & Run**:
   ```bash
   npm install
   npm run dev
   ```
   - Frontend: `http://localhost:5173`
   - Backend API: `http://localhost:4000`

## Testing, Typechecking & Builds

```bash
# Run all server and client tests
npm test

# Individual workspace checks
npm --prefix server test
npm --prefix server run typecheck
npm --prefix server run build

npm --prefix client test
npm --prefix client run typecheck
npm --prefix client run build
```

## Deployment

- **Vercel (`vercel.json` + `api/index.ts`)**: Builds `client/dist` via Vite and serves `/api/*` via Express serverless functions. Configure `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, and `CLIENT_URL` in Vercel Project Settings.
- **Google Cloud Run (`Dockerfile`)**: Multi-stage production image listening on `PORT` (default `8080`), serving both `/api/*` and `client/dist`.
- **Render (`render.yaml`)**: Backend deployment using `rootDir: server`.
