import { Router } from 'express';
import { capabilities } from '../config/env.js';
import { getSupabaseAdmin, getUserSupabaseClient } from '../lib/supabase.js';
import { AuthenticatedRequest, requireAuth } from '../middleware/auth.js';

const router = Router();

router.get('/', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const userClient = getUserSupabaseClient(req.accessToken!);
    const adminOrUser = capabilities.hasSupabaseAdmin ? getSupabaseAdmin() : userClient;
    const userId = req.user!.id;

    const [itemsRes, notificationsRes, handoffsRes] = await Promise.all([
      userClient
        .from('items')
        .select('id, tracking_code, type, item_name, category, status, location, event_date, image_url, created_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: false }),
      userClient
        .from('notifications')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(10),
      userClient
        .from('recovery_handoffs')
        .select('id, status')
        .or(`lost_user_id.eq.${userId},found_user_id.eq.${userId}`),
    ]);

    const myItems = itemsRes.data || [];
    const myItemIds = myItems.map((i) => i.id);

    let potentialMatchesCount = 0;
    let agentLogs: unknown[] = [];

    if (myItemIds.length > 0) {
      const idList = myItemIds.join(',');
      const [matchesCountRes, logsRes] = await Promise.all([
        adminOrUser
          .from('matches')
          .select('id', { count: 'exact', head: true })
          .or(`lost_item_id.in.(${idList}),found_item_id.in.(${idList})`)
          .in('status', ['pending', 'verification_started', 'verified']),
        userClient
          .from('agent_logs')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(12),
      ]);

      potentialMatchesCount = matchesCountRes.count || 0;
      agentLogs = logsRes.data || [];
    }

    const totalLost = myItems.filter((i) => i.type === 'lost').length;
    const totalFound = myItems.filter((i) => i.type === 'found').length;
    const recoveredCount = (handoffsRes.data || []).filter((h) => h.status === 'completed').length;

    res.json({
      stats: {
        total_lost: totalLost,
        total_found: totalFound,
        potential_matches: potentialMatchesCount,
        recovered_items: recoveredCount,
      },
      recent_items: myItems.slice(0, 6),
      notifications: notificationsRes.data || [],
      agent_logs: agentLogs,
    });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load dashboard' });
  }
});

export default router;
