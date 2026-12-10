-- FindIt AI Migration 003: Map Coordinates, In-App Handover Chat, and Admin Moderation

-- 1. Interactive Map Location Pin coordinates on items
ALTER TABLE public.items
  ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_items_latitude_range'
  ) THEN
    ALTER TABLE public.items
      ADD CONSTRAINT chk_items_latitude_range
      CHECK (latitude IS NULL OR (latitude >= -90 AND latitude <= 90));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_items_longitude_range'
  ) THEN
    ALTER TABLE public.items
      ADD CONSTRAINT chk_items_longitude_range
      CHECK (longitude IS NULL OR (longitude >= -180 AND longitude <= 180));
  END IF;
END $$;

-- 2. In-App Handover Chat messages for verified/recovered matches
CREATE TABLE IF NOT EXISTS public.match_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID NOT NULL REFERENCES public.matches(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  message TEXT NOT NULL CHECK (char_length(trim(message)) > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_match_messages_match_created
  ON public.match_messages(match_id, created_at ASC);

ALTER TABLE public.match_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Match participants can view verified match messages" ON public.match_messages;
CREATE POLICY "Match participants can view verified match messages"
  ON public.match_messages FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.matches m
      JOIN public.items li ON li.id = m.lost_item_id
      JOIN public.items fi ON fi.id = m.found_item_id
      WHERE m.id = match_messages.match_id
        AND m.status IN ('verified', 'recovered')
        AND (li.user_id = auth.uid() OR fi.user_id = auth.uid())
    )
  );

DROP POLICY IF EXISTS "Match participants can send verified match messages" ON public.match_messages;
CREATE POLICY "Match participants can send verified match messages"
  ON public.match_messages FOR INSERT TO authenticated
  WITH CHECK (
    sender_id = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.matches m
      JOIN public.items li ON li.id = m.lost_item_id
      JOIN public.items fi ON fi.id = m.found_item_id
      WHERE m.id = match_messages.match_id
        AND m.status IN ('verified', 'recovered')
        AND (li.user_id = auth.uid() OR fi.user_id = auth.uid())
    )
  );

-- 3. Admin Moderation flag on profiles + privilege escalation protection
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_admin BOOLEAN NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION public.protect_profile_admin_flag()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF auth.uid() IS NOT NULL THEN
      NEW.is_admin := false;
    END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF NEW.is_admin IS DISTINCT FROM OLD.is_admin AND auth.uid() IS NOT NULL THEN
      RAISE EXCEPTION 'Modifying is_admin is not permitted';
    END IF;
    RETURN NEW;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_profile_admin_flag ON public.profiles;
CREATE TRIGGER trg_protect_profile_admin_flag
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_admin_flag();

DROP POLICY IF EXISTS "Admins can delete any item" ON public.items;
CREATE POLICY "Admins can delete any item"
  ON public.items FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.is_admin = true
    )
  );
