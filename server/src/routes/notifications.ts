import { Router } from 'express';
import { handleRouteError, sendError } from '../lib/httpError.js';
import { getUserSupabaseClient } from '../lib/supabase.js';
import { AuthenticatedRequest, requireAuth } from '../middleware/auth.js';

const router = Router();
const NOTIFICATION_COLUMNS =
  'id, user_id, type, title, message, related_item_id, related_match_id, is_read, created_at';

router.get('/', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    const userClient = getUserSupabaseClient(req.accessToken!);
    const { data, error } = await userClient
      .from('notifications')
      .select(NOTIFICATION_COLUMNS)
      .eq('user_id', req.user!.id)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) {
      sendError(res, 500, 'INTERNAL_ERROR', error.message);
      return;
    }
    res.json({ notifications: data || [] });
  } catch (error) {
    handleRouteError(res, error, 'Failed to load notifications');
  }
});

router.patch('/:id/read', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const userClient = getUserSupabaseClient(req.accessToken!);
    const { data, error } = await userClient
      .from('notifications')
      .update({ is_read: true })
      .eq('id', req.params.id)
      .eq('user_id', req.user!.id)
      .select(NOTIFICATION_COLUMNS)
      .single();

    if (error || !data) {
      sendError(res, 404, 'NOT_FOUND', 'Notification not found.');
      return;
    }
    res.json({ notification: data });
  } catch (error) {
    handleRouteError(res, error, 'Failed to update notification');
  }
});

router.post('/read-all', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const userClient = getUserSupabaseClient(req.accessToken!);
    const { error } = await userClient
      .from('notifications')
      .update({ is_read: true })
      .eq('user_id', req.user!.id)
      .eq('is_read', false);

    if (error) {
      sendError(res, 500, 'INTERNAL_ERROR', error.message);
      return;
    }
    res.json({ success: true });
  } catch (error) {
    handleRouteError(res, error, 'Failed to mark notifications read');
  }
});

export default router;
