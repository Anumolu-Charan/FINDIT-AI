import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { capabilities } from '../config/env.js';
import { getSupabaseAdmin, getUserSupabaseClient } from '../lib/supabase.js';
import { AuthenticatedRequest, requireAuth } from '../middleware/auth.js';

const router = Router();

const scheduleSchema = z.object({
  meetup_location: z.string().trim().min(3).max(250),
  meetup_time: z.string().trim().min(3).max(120),
});

const messageSchema = z.object({
  text: z.string().trim().min(1).max(1000),
});

// List recovery handoffs for user
router.get('/', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const userClient = getUserSupabaseClient(req.accessToken!);
    const { data, error } = await userClient
      .from('recovery_handoffs')
      .select(
        `
        *,
        match:matches(
          id, confidence_score, status,
          lost_item:items!matches_lost_item_id_fkey(id, tracking_code, item_name, image_url, location),
          found_item:items!matches_found_item_id_fkey(id, tracking_code, item_name, image_url, location)
        )
      `
      )
      .order('updated_at', { ascending: false });

    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }
    res.json({ handoffs: data || [] });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load recovery handoffs' });
  }
});

// Get single handoff by matchId
router.get('/match/:matchId', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const userClient = getUserSupabaseClient(req.accessToken!);
    const { data, error } = await userClient
      .from('recovery_handoffs')
      .select('*')
      .eq('match_id', req.params.matchId)
      .maybeSingle();

    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }
    res.json({ handoff: data });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load handoff' });
  }
});

// Propose/update meetup schedule
router.patch('/:id/schedule', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const parsed = scheduleSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid schedule fields' });
      return;
    }

    const userClient = getUserSupabaseClient(req.accessToken!);
    const { data, error } = await userClient
      .from('recovery_handoffs')
      .update({
        meetup_location: parsed.data.meetup_location,
        meetup_time: parsed.data.meetup_time,
        status: 'scheduled',
        updated_at: new Date().toISOString(),
      })
      .eq('id', req.params.id)
      .select('*')
      .single();

    if (error || !data) {
      res.status(404).json({ error: 'Recovery handoff not found or unauthorized.' });
      return;
    }

    if (capabilities.hasSupabaseAdmin) {
      const admin = getSupabaseAdmin();
      const otherUserId = data.lost_user_id === req.user!.id ? data.found_user_id : data.lost_user_id;
      if (otherUserId && otherUserId !== req.user!.id) {
        await admin.from('notifications').insert({
          user_id: otherUserId,
          type: 'handoff_scheduled',
          title: 'Recovery Meetup Updated',
          message: `Meetup proposed at "${parsed.data.meetup_location}" (${parsed.data.meetup_time}). Handoff code: ${data.handoff_code}.`,
          related_match_id: data.match_id,
        });
      }
    }

    res.json({ handoff: data });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to schedule meetup' });
  }
});

// Append message to recovery coordination thread
router.post('/:id/messages', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const parsed = messageSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Message text is required' });
      return;
    }

    const userClient = getUserSupabaseClient(req.accessToken!);
    const { data: handoff, error: fetchErr } = await userClient
      .from('recovery_handoffs')
      .select('*')
      .eq('id', req.params.id)
      .single();

    if (fetchErr || !handoff) {
      res.status(404).json({ error: 'Recovery handoff not found or unauthorized.' });
      return;
    }

    const senderName =
      (req.user!.user_metadata?.full_name as string | undefined) ||
      req.user!.email?.split('@')[0] ||
      'User';

    const existingMessages = Array.isArray(handoff.messages) ? handoff.messages : [];
    const nextMessages = [
      ...existingMessages,
      {
        id: crypto.randomUUID(),
        sender_id: req.user!.id,
        sender_name: senderName,
        text: parsed.data.text,
        created_at: new Date().toISOString(),
      },
    ];

    const { data: updated, error: updateErr } = await userClient
      .from('recovery_handoffs')
      .update({
        messages: nextMessages,
        updated_at: new Date().toISOString(),
      })
      .eq('id', req.params.id)
      .select('*')
      .single();

    if (updateErr || !updated) {
      res.status(500).json({ error: updateErr?.message || 'Failed to send message' });
      return;
    }

    res.json({ handoff: updated });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to send message' });
  }
});

// Confirm physical item handoff
router.post('/:id/confirm', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const userClient = getUserSupabaseClient(req.accessToken!);
    const { data: handoff, error: fetchErr } = await userClient
      .from('recovery_handoffs')
      .select('*')
      .eq('id', req.params.id)
      .single();

    if (fetchErr || !handoff) {
      res.status(404).json({ error: 'Recovery handoff not found or unauthorized.' });
      return;
    }

    const isClaimant = handoff.lost_user_id === req.user!.id;
    const isFinder = handoff.found_user_id === req.user!.id;
    if (!isClaimant && !isFinder) {
      res.status(403).json({ error: 'Unauthorized to confirm this handoff.' });
      return;
    }

    const claimantConfirmed = isClaimant ? true : handoff.claimant_confirmed;
    const finderConfirmed = isFinder ? true : handoff.finder_confirmed;
    const bothConfirmed = claimantConfirmed && finderConfirmed;

    const { data: updated, error: updateErr } = await userClient
      .from('recovery_handoffs')
      .update({
        claimant_confirmed: claimantConfirmed,
        finder_confirmed: finderConfirmed,
        status: bothConfirmed ? 'completed' : handoff.status,
        updated_at: new Date().toISOString(),
      })
      .eq('id', req.params.id)
      .select('*')
      .single();

    if (updateErr || !updated) {
      res.status(500).json({ error: updateErr?.message || 'Failed to confirm handoff' });
      return;
    }

    if (bothConfirmed && capabilities.hasSupabaseAdmin) {
      const admin = getSupabaseAdmin();
      const { data: match } = await admin
        .from('matches')
        .update({ status: 'recovered', updated_at: new Date().toISOString() })
        .eq('id', handoff.match_id)
        .select('lost_item_id, found_item_id')
        .single();

      if (match) {
        await admin
          .from('items')
          .update({ status: 'recovered', updated_at: new Date().toISOString() })
          .in('id', [match.lost_item_id, match.found_item_id]);
      }

      const notes = [
        {
          user_id: handoff.lost_user_id,
          type: 'item_recovered',
          title: 'Item Successfully Recovered!',
          message: `Handoff ${handoff.handoff_code} confirmed by both parties. Case marked as Recovered!`,
          related_match_id: handoff.match_id,
        },
        {
          user_id: handoff.found_user_id,
          type: 'item_recovered',
          title: 'Recovery Completed — Thank You!',
          message: `Handoff ${handoff.handoff_code} confirmed by both parties. Thanks for helping reunite an item!`,
          related_match_id: handoff.match_id,
        },
      ];
      await admin
        .from('notifications')
        .insert(handoff.lost_user_id === handoff.found_user_id ? [notes[0]] : notes);
    }

    res.json({ handoff: updated });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to confirm handoff' });
  }
});

export default router;
