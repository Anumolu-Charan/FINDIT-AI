import { Router } from 'express';
import { z } from 'zod';
import { agentOrchestrator } from '../agents/orchestrator.js';
import { capabilities } from '../config/env.js';
import { getSupabaseAdmin, getUserSupabaseClient } from '../lib/supabase.js';
import { AuthenticatedRequest, requireAuth } from '../middleware/auth.js';

const router = Router();

const submitVerificationSchema = z.object({
  answers: z
    .array(
      z.object({
        question_id: z.string().min(1),
        answer: z.string().trim().min(1, 'Please answer all verification questions').max(1000),
      })
    )
    .min(1),
});

const matchMessageSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, 'Message cannot be empty.')
    .max(2000, 'Message cannot exceed 2000 characters.'),
});

interface MatchAccessResult {
  ok: true;
  match: {
    id: string;
    status: string;
    lostOwnerId: string;
    foundOwnerId: string;
    itemName: string;
  };
}

interface MatchAccessError {
  ok: false;
  status: number;
  error: string;
}

async function authorizeVerifiedMatchParticipant(
  matchId: string,
  userId: string,
  accessToken: string
): Promise<MatchAccessResult | MatchAccessError> {
  const client = capabilities.hasSupabaseAdmin
    ? getSupabaseAdmin()
    : getUserSupabaseClient(accessToken);

  const { data: match, error } = await client
    .from('matches')
    .select(
      `
      id, status,
      lost_item:items!matches_lost_item_id_fkey(id, user_id, item_name),
      found_item:items!matches_found_item_id_fkey(id, user_id, item_name)
    `
    )
    .eq('id', matchId)
    .maybeSingle();

  if (error) {
    return { ok: false, status: 500, error: error.message };
  }
  if (!match) {
    return { ok: false, status: 404, error: 'Match not found.' };
  }

  const lostItem = Array.isArray(match.lost_item) ? match.lost_item[0] : match.lost_item;
  const foundItem = Array.isArray(match.found_item) ? match.found_item[0] : match.found_item;
  const lostOwnerId = (lostItem as { user_id?: string; item_name?: string } | null)?.user_id || '';
  const foundOwnerId = (foundItem as { user_id?: string; item_name?: string } | null)?.user_id || '';

  if (userId !== lostOwnerId && userId !== foundOwnerId) {
    return { ok: false, status: 403, error: 'You are not authorized to access this match chat.' };
  }

  if (match.status !== 'verified' && match.status !== 'recovered') {
    return {
      ok: false,
      status: 403,
      error: 'Handover chat is only available after ownership verification succeeds.',
    };
  }

  const itemName =
    (foundItem as { item_name?: string } | null)?.item_name ||
    (lostItem as { item_name?: string } | null)?.item_name ||
    'Matched Item';

  return {
    ok: true,
    match: {
      id: match.id,
      status: match.status,
      lostOwnerId,
      foundOwnerId,
      itemName,
    },
  };
}

// Get matches involving the authenticated user's items (never exposes private_details)
router.get('/', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const client = capabilities.hasSupabaseAdmin
      ? getSupabaseAdmin()
      : getUserSupabaseClient(req.accessToken!);

    const { data: userItems, error: itemsErr } = await client
      .from('items')
      .select('id')
      .eq('user_id', req.user!.id);

    if (itemsErr) {
      res.status(500).json({ error: itemsErr.message });
      return;
    }

    const itemIds = (userItems || []).map((i) => i.id);
    if (itemIds.length === 0) {
      res.json({ matches: [] });
      return;
    }

    const idList = itemIds.join(',');
    const { data: matches, error } = await client
      .from('matches')
      .select(
        `
        id, lost_item_id, found_item_id, confidence_score, match_reasoning,
        matching_factors, discrepancies, status, created_at, updated_at,
        lost_item:items!matches_lost_item_id_fkey(id, tracking_code, user_id, type, item_name, category, description, color, brand, location, latitude, longitude, event_date, approximate_time, image_url, status, ai_analysis),
        found_item:items!matches_found_item_id_fkey(id, tracking_code, user_id, type, item_name, category, description, color, brand, location, latitude, longitude, event_date, approximate_time, image_url, status, ai_analysis)
      `
      )
      .or(`lost_item_id.in.(${idList}),found_item_id.in.(${idList})`)
      .order('confidence_score', { ascending: false });

    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }

    res.json({ matches: matches || [] });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to fetch matches' });
  }
});

// Get verification session for a match
router.get('/:id/verification', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const userClient = getUserSupabaseClient(req.accessToken!);
    const { data: session, error } = await userClient
      .from('verification_sessions')
      .select('*')
      .eq('match_id', req.params.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }

    res.json({ session });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load verification' });
  }
});

// Start Agent 3 ownership verification challenge
router.post('/:id/verify/start', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    if (!capabilities.hasGemini || !capabilities.hasSupabaseAdmin) {
      res.status(503).json({
        error: 'GEMINI_API_KEY and SUPABASE_SERVICE_ROLE_KEY must be configured in server/.env.',
      });
      return;
    }

    const session = await agentOrchestrator.startVerification(String(req.params.id), req.user!.id);
    res.json({ session });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Failed to start verification';
    const status = msg.includes('Only the owner') ? 403 : msg.includes('not found') ? 404 : 500;
    res.status(status).json({ error: msg });
  }
});

// Submit answers to Agent 3 and trigger Agent 4 handoff if verified
router.post('/:id/verify/submit', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    if (!capabilities.hasGemini || !capabilities.hasSupabaseAdmin) {
      res.status(503).json({
        error: 'GEMINI_API_KEY and SUPABASE_SERVICE_ROLE_KEY must be configured in server/.env.',
      });
      return;
    }

    const parsed = submitVerificationSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid answers payload' });
      return;
    }

    const result = await agentOrchestrator.submitVerification(
      String(req.params.id),
      req.user!.id,
      parsed.data.answers
    );
    res.json(result);
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Verification evaluation failed';
    const status = msg.includes('Only the') ? 403 : msg.includes('not found') ? 404 : 400;
    res.status(status).json({ error: msg });
  }
});

// Get handover chat messages for a verified/recovered match
router.get('/:id/messages', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const access = await authorizeVerifiedMatchParticipant(
      String(req.params.id),
      req.user!.id,
      req.accessToken!
    );
    if (!access.ok) {
      res.status(access.status).json({ error: access.error });
      return;
    }

    const client = capabilities.hasSupabaseAdmin
      ? getSupabaseAdmin()
      : getUserSupabaseClient(req.accessToken!);

    const { data, error } = await client
      .from('match_messages')
      .select('id, match_id, sender_id, message, created_at, sender:profiles!match_messages_sender_id_fkey(full_name)')
      .eq('match_id', access.match.id)
      .order('created_at', { ascending: true });

    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }

    const messages = (data || []).map((row) => {
      const senderProfile = Array.isArray(row.sender) ? row.sender[0] : row.sender;
      const fallbackRole = row.sender_id === access.match.lostOwnerId ? 'Lost Owner' : 'Finder';
      return {
        id: row.id,
        match_id: row.match_id,
        sender_id: row.sender_id,
        sender_name: (senderProfile as { full_name?: string } | null)?.full_name || fallbackRole,
        sender_role: row.sender_id === access.match.lostOwnerId ? 'owner' : 'finder',
        message: row.message,
        created_at: row.created_at,
      };
    });

    res.json({ messages });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load messages' });
  }
});

// Post a handover chat message for a verified/recovered match
router.post('/:id/messages', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const parsed = matchMessageSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Message cannot be empty.' });
      return;
    }

    const access = await authorizeVerifiedMatchParticipant(
      String(req.params.id),
      req.user!.id,
      req.accessToken!
    );
    if (!access.ok) {
      res.status(access.status).json({ error: access.error });
      return;
    }

    const client = capabilities.hasSupabaseAdmin
      ? getSupabaseAdmin()
      : getUserSupabaseClient(req.accessToken!);

    const { data: created, error } = await client
      .from('match_messages')
      .insert({
        match_id: access.match.id,
        sender_id: req.user!.id,
        message: parsed.data.message,
      })
      .select('id, match_id, sender_id, message, created_at')
      .single();

    if (error || !created) {
      res.status(500).json({ error: error?.message || 'Failed to send message.' });
      return;
    }

    const senderRole = req.user!.id === access.match.lostOwnerId ? 'owner' : 'finder';
    const senderName =
      (req.user!.user_metadata?.full_name as string | undefined) ||
      (senderRole === 'owner' ? 'Lost Owner' : 'Finder');

    if (capabilities.hasSupabaseAdmin) {
      try {
        const otherUserId =
          req.user!.id === access.match.lostOwnerId
            ? access.match.foundOwnerId
            : access.match.lostOwnerId;
        if (otherUserId && otherUserId !== req.user!.id) {
          await getSupabaseAdmin().from('notifications').insert({
            user_id: otherUserId,
            type: 'handover_message',
            title: `New Handover Message (${access.match.itemName})`,
            message: parsed.data.message.slice(0, 140),
            related_match_id: access.match.id,
          });
        }
      } catch {
        // Notification insert must not break chat message creation
      }
    }

    res.status(201).json({
      message: {
        ...created,
        sender_name: senderName,
        sender_role: senderRole,
      },
    });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to send message' });
  }
});

// Dismiss a match
router.post('/:id/dismiss', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const userClient = getUserSupabaseClient(req.accessToken!);
    const { data, error } = await userClient
      .from('matches')
      .update({ status: 'dismissed', updated_at: new Date().toISOString() })
      .eq('id', req.params.id)
      .select('*')
      .single();

    if (error || !data) {
      res.status(404).json({ error: 'Match not found or unauthorized.' });
      return;
    }
    res.json({ match: data });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to dismiss match' });
  }
});

export default router;
