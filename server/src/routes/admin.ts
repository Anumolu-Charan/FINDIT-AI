import { Router } from 'express';
import { capabilities } from '../config/env.js';
import { getSupabaseAdmin, getUserSupabaseClient } from '../lib/supabase.js';
import { AuthenticatedRequest, requireAdmin, requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth, requireAdmin);

interface RawVerificationSession {
  id: string;
  match_id: string;
  status: string;
  ai_score: number | null;
  passed: boolean | null;
  attempts: number;
}

// List all reports with verification flags for admin moderation (never exposes raw private_details)
router.get('/items', async (req: AuthenticatedRequest, res) => {
  try {
    const client = capabilities.hasSupabaseAdmin
      ? getSupabaseAdmin()
      : getUserSupabaseClient(req.accessToken!);

    const { type, status, search } = req.query;

    let query = client
      .from('items')
      .select(
        `
        id, tracking_code, user_id, type, item_name, category, description,
        color, brand, location, latitude, longitude, event_date, approximate_time,
        image_url, image_path, status, ai_analysis, ai_analyzed_at, created_at, updated_at,
        reporter:profiles!items_user_id_fkey(id, full_name, email),
        item_private_details(item_id)
      `
      )
      .order('created_at', { ascending: false })
      .limit(200);

    if (type === 'lost' || type === 'found') {
      query = query.eq('type', type);
    }
    if (typeof status === 'string' && status && status !== 'All') {
      query = query.eq('status', status);
    }
    if (typeof search === 'string' && search.trim()) {
      const q = search.trim().replace(/[%_]/g, '');
      query = query.or(
        `item_name.ilike.%${q}%,description.ilike.%${q}%,location.ilike.%${q}%,tracking_code.ilike.%${q}%`
      );
    }

    const { data: items, error } = await query;
    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }

    const itemRows = items || [];
    const itemIds = itemRows.map((i) => i.id);

    const matchByItem = new Map<string, Array<{ id: string; status: string }>>();
    const sessionsByMatch = new Map<string, RawVerificationSession[]>();

    if (itemIds.length > 0) {
      const idList = itemIds.join(',');
      const { data: matches } = await client
        .from('matches')
        .select('id, lost_item_id, found_item_id, status')
        .or(`lost_item_id.in.(${idList}),found_item_id.in.(${idList})`);

      const matchIds: string[] = [];
      for (const m of matches || []) {
        matchIds.push(m.id);
        for (const itemId of [m.lost_item_id, m.found_item_id]) {
          const list = matchByItem.get(itemId) || [];
          list.push({ id: m.id, status: m.status });
          matchByItem.set(itemId, list);
        }
      }

      if (matchIds.length > 0) {
        const { data: sessions } = await client
          .from('verification_sessions')
          .select('id, match_id, status, ai_score, passed, attempts')
          .in('match_id', matchIds);

        for (const s of sessions || []) {
          const list = sessionsByMatch.get(s.match_id) || [];
          list.push(s as RawVerificationSession);
          sessionsByMatch.set(s.match_id, list);
        }
      }
    }

    const enriched = itemRows.map((item) => {
      const rawPriv = (item as Record<string, unknown>).item_private_details;
      const hasPrivateDetails = Array.isArray(rawPriv)
        ? rawPriv.length > 0
        : Boolean(rawPriv);

      const itemMatches = matchByItem.get(item.id) || [];
      const relatedSessions = itemMatches.flatMap((m) => sessionsByMatch.get(m.id) || []);
      const latestSession = relatedSessions[0] || null;

      const flags: string[] = [];
      if (!item.image_url) flags.push('No Photo');
      if (!item.ai_analyzed_at) flags.push('Pending AI Analysis');
      if (item.type === 'found' && !hasPrivateDetails) flags.push('Missing Private Details');
      if (relatedSessions.some((s) => s.status === 'failed')) flags.push('Failed Verification');
      if (relatedSessions.some((s) => s.status === 'passed')) flags.push('Verified Ownership');

      const reporter = Array.isArray(item.reporter) ? item.reporter[0] : item.reporter;
      const { item_private_details: _omitted, ...safeItem } = item as Record<string, unknown>;

      return {
        ...safeItem,
        reporter: reporter || null,
        verification_flags: {
          has_private_details: hasPrivateDetails,
          ai_analyzed: Boolean(item.ai_analyzed_at),
          match_count: itemMatches.length,
          verification_status: latestSession?.status || null,
          latest_ai_score: latestSession?.ai_score ?? null,
          flags,
        },
      };
    });

    res.json({ items: enriched });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load admin items' });
  }
});

// Permanently delete any spam/fake item report as an admin
router.delete('/items/:id', async (req: AuthenticatedRequest, res) => {
  try {
    const client = capabilities.hasSupabaseAdmin
      ? getSupabaseAdmin()
      : getUserSupabaseClient(req.accessToken!);

    const { data: existing, error: fetchError } = await client
      .from('items')
      .select('id, image_path')
      .eq('id', req.params.id)
      .maybeSingle();

    if (fetchError) {
      res.status(500).json({ error: fetchError.message });
      return;
    }

    if (!existing) {
      res.status(404).json({ error: 'Item not found.' });
      return;
    }

    if (existing.image_path) {
      await client.storage.from('item-images').remove([existing.image_path]);
    }

    const { error: deleteError } = await client
      .from('items')
      .delete()
      .eq('id', req.params.id);

    if (deleteError) {
      res.status(500).json({ error: deleteError.message });
      return;
    }

    res.json({ deleted: true, id: req.params.id });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to delete item' });
  }
});

export default router;
