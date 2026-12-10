import { Router } from 'express';
import { capabilities } from '../config/env.js';
import { handleRouteError } from '../lib/httpError.js';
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
        .order('created_at', { ascending: false })
        .limit(50),
      userClient
        .from('notifications')
        .select('id, user_id, type, title, message, related_item_id, related_match_id, is_read, created_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(10),
      userClient
        .from('recovery_handoffs')
        .select('id, status')
        .or(`lost_user_id.eq.${userId},found_user_id.eq.${userId}`)
        .limit(50),
    ]);

    const myItems = itemsRes.data || [];
    const myItemIds = myItems.map((i) => i.id);

    let potentialMatchesCount = 0;
    let agentLogs: Array<{
      id: string;
      item_id: string | null;
      match_id: string | null;
      agent_name: string;
      stage: string;
      status: string;
      summary: string;
      duration_ms: number | null;
      created_at: string;
    }> = [];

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
          .select('id, item_id, match_id, agent_name, stage, status, summary, duration_ms, created_at')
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
    handleRouteError(res, error, 'Failed to load dashboard');
  }
});

export default router;
