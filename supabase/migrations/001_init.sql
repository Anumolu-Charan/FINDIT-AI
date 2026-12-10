-- FindIt AI Initial Database Schema & Storage Setup
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Profiles table linked to auth.users
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT 'FindIt User',
  email TEXT NOT NULL,
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Profiles are viewable by authenticated users"
  ON public.profiles FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
CREATE POLICY "Users can insert own profile"
  ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    COALESCE(NEW.email, '')
  )
  ON CONFLICT (id) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    email = EXCLUDED.email,
    updated_at = now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 2. Items table (Lost & Found public metadata only — NEVER private_details)
CREATE TABLE IF NOT EXISTS public.items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tracking_code TEXT UNIQUE NOT NULL,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('lost', 'found')),
  item_name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN (
    'Electronics', 'Wallets and Accessories', 'Bags', 'Books and Documents',
    'Clothing', 'Jewellery', 'Keys', 'ID Cards', 'Other'
  )),
  description TEXT NOT NULL,
  color TEXT NOT NULL,
  brand TEXT,
  location TEXT NOT NULL,
  event_date DATE NOT NULL,
  approximate_time TEXT,
  image_url TEXT,
  image_path TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'matched', 'verifying', 'verified', 'recovered', 'closed')),
  ai_analysis JSONB,
  ai_analyzed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_items_type_status ON public.items(type, status);
CREATE INDEX IF NOT EXISTS idx_items_user_id ON public.items(user_id);
CREATE INDEX IF NOT EXISTS idx_items_category ON public.items(category);
CREATE INDEX IF NOT EXISTS idx_items_created_at ON public.items(created_at DESC);

ALTER TABLE public.items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public can view items" ON public.items FOR SELECT USING (true);
CREATE POLICY "Authenticated users can insert own items" ON public.items FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own items" ON public.items FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can delete own items" ON public.items FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- 3. Private details table (strictly isolated for finder + backend service role)
CREATE TABLE IF NOT EXISTS public.item_private_details (
  item_id UUID PRIMARY KEY REFERENCES public.items(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  private_details TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.item_private_details ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Only finder can read own item private details" ON public.item_private_details FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Only finder can insert own item private details" ON public.item_private_details FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Only finder can update own item private details" ON public.item_private_details FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Only finder can delete own item private details" ON public.item_private_details FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- 4. AI Matches table
CREATE TABLE IF NOT EXISTS public.matches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lost_item_id UUID NOT NULL REFERENCES public.items(id) ON DELETE CASCADE,
  found_item_id UUID NOT NULL REFERENCES public.items(id) ON DELETE CASCADE,
  confidence_score INTEGER NOT NULL CHECK (confidence_score BETWEEN 0 AND 100),
  match_reasoning TEXT NOT NULL,
  matching_factors JSONB NOT NULL DEFAULT '[]'::jsonb,
  discrepancies JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'verification_started', 'verified', 'rejected', 'recovered', 'dismissed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(lost_item_id, found_item_id)
);

CREATE INDEX IF NOT EXISTS idx_matches_lost_item ON public.matches(lost_item_id);
CREATE INDEX IF NOT EXISTS idx_matches_found_item ON public.matches(found_item_id);

ALTER TABLE public.matches ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Involved users can view matches" ON public.matches FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.items i WHERE (i.id = matches.lost_item_id OR i.id = matches.found_item_id) AND i.user_id = auth.uid()));
CREATE POLICY "Involved users can update match status" ON public.matches FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.items i WHERE (i.id = matches.lost_item_id OR i.id = matches.found_item_id) AND i.user_id = auth.uid()));

-- 5. Ownership Verification Sessions
CREATE TABLE IF NOT EXISTS public.verification_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID NOT NULL REFERENCES public.matches(id) ON DELETE CASCADE,
  claimant_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  finder_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  questions JSONB NOT NULL DEFAULT '[]'::jsonb,
  answers JSONB,
  ai_score INTEGER CHECK (ai_score BETWEEN 0 AND 100),
  ai_feedback TEXT,
  passed BOOLEAN,
  status TEXT NOT NULL DEFAULT 'awaiting_answers' CHECK (status IN ('awaiting_answers', 'passed', 'failed')),
  attempts INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.verification_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Claimant or finder can view verification sessions" ON public.verification_sessions FOR SELECT TO authenticated
  USING (auth.uid() = claimant_id OR auth.uid() = finder_id);

-- 6. Recovery Handoffs
CREATE TABLE IF NOT EXISTS public.recovery_handoffs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID UNIQUE NOT NULL REFERENCES public.matches(id) ON DELETE CASCADE,
  verification_session_id UUID REFERENCES public.verification_sessions(id) ON DELETE SET NULL,
  lost_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  found_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  handoff_code TEXT NOT NULL,
  suggested_meetup_plan TEXT,
  meetup_location TEXT,
  meetup_time TEXT,
  claimant_confirmed BOOLEAN NOT NULL DEFAULT false,
  finder_confirmed BOOLEAN NOT NULL DEFAULT false,
  status TEXT NOT NULL DEFAULT 'coordinating' CHECK (status IN ('coordinating', 'scheduled', 'completed', 'cancelled')),
  messages JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.recovery_handoffs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Involved parties can view recovery handoffs" ON public.recovery_handoffs FOR SELECT TO authenticated USING (auth.uid() = lost_user_id OR auth.uid() = found_user_id);
CREATE POLICY "Involved parties can update recovery handoffs" ON public.recovery_handoffs FOR UPDATE TO authenticated USING (auth.uid() = lost_user_id OR auth.uid() = found_user_id);

-- 7. Notifications
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  related_item_id UUID REFERENCES public.items(id) ON DELETE SET NULL,
  related_match_id UUID REFERENCES public.matches(id) ON DELETE SET NULL,
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON public.notifications(user_id, is_read, created_at DESC);

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own notifications" ON public.notifications FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can update own notifications" ON public.notifications FOR UPDATE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own notifications" ON public.notifications FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- 8. Agent Execution Logs (Sanitized - never stores private details)
CREATE TABLE IF NOT EXISTS public.agent_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id UUID REFERENCES public.items(id) ON DELETE SET NULL,
  match_id UUID REFERENCES public.matches(id) ON DELETE SET NULL,
  agent_name TEXT NOT NULL,
  stage TEXT NOT NULL,
  status TEXT NOT NULL,
  summary TEXT NOT NULL,
  payload JSONB,
  duration_ms INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.agent_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated users can view agent logs for their items or matches" ON public.agent_logs FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.items i WHERE i.id = agent_logs.item_id AND i.user_id = auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.matches m
      JOIN public.items i ON (i.id = m.lost_item_id OR i.id = m.found_item_id)
      WHERE m.id = agent_logs.match_id AND i.user_id = auth.uid()
    )
  );

-- 9. Storage Bucket for item images
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('item-images', 'item-images', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Public read access for item images" ON storage.objects FOR SELECT USING (bucket_id = 'item-images');
CREATE POLICY "Authenticated users can upload item images to own folder" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'item-images' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Users can update own item images" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'item-images' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Users can delete own item images" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'item-images' AND (storage.foldername(name))[1] = auth.uid()::text);

-- 10. Platform Statistics RPC
CREATE OR REPLACE FUNCTION public.get_platform_stats()
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE result JSONB;
BEGIN
  SELECT jsonb_build_object(
    'total_lost', (SELECT count(*) FROM public.items WHERE type = 'lost'),
    'total_found', (SELECT count(*) FROM public.items WHERE type = 'found'),
    'total_matches', (SELECT count(*) FROM public.matches WHERE confidence_score >= 55),
    'total_recovered', (SELECT count(*) FROM public.recovery_handoffs WHERE status = 'completed'),
    'active_reports', (SELECT count(*) FROM public.items WHERE status IN ('open', 'matched', 'verifying', 'verified'))
  ) INTO result;
  RETURN result;
END;
$$;
