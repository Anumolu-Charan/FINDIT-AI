import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { agentOrchestrator } from '../agents/orchestrator.js';
import { capabilities } from '../config/env.js';
import { dedupeInFlight, TtlCache } from '../lib/cache.js';
import { handleRouteError, sendError } from '../lib/httpError.js';
import { getSupabaseAdmin, getSupabaseAuthClient, getUserSupabaseClient } from '../lib/supabase.js';
import { AuthenticatedRequest, requireAuth } from '../middleware/auth.js';
import { ITEM_CATEGORIES, ITEM_FULL_COLUMNS, ITEM_PUBLIC_COLUMNS } from '../types/domain.js';

const router = Router();
export const itemsCache = new TtlCache<unknown>(100);
export const statsCache = new TtlCache<unknown>(10);

export function invalidateItemsCaches(): void {
  itemsCache.invalidatePrefix('items:');
  statsCache.delete('stats');
}

const coordinatePairRefinement = (
  data: { latitude?: number | null; longitude?: number | null },
  ctx: z.RefinementCtx
) => {
  const hasLat = typeof data.latitude === 'number';
  const hasLng = typeof data.longitude === 'number';
  if (hasLat !== hasLng) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Both latitude and longitude must be provided together.',
      path: [hasLat ? 'longitude' : 'latitude'],
    });
  }
};

const createItemSchema = z
  .object({
    type: z.enum(['lost', 'found']),
    item_name: z.string().trim().min(2, 'Item name must be at least 2 characters').max(120),
    category: z.enum(ITEM_CATEGORIES),
    description: z.string().trim().min(10, 'Description must be at least 10 characters').max(2000),
    color: z.string().trim().min(2, 'Color is required').max(60),
    brand: z.string().trim().max(80).optional().nullable(),
    location: z.string().trim().min(2, 'Location is required').max(200),
    latitude: z.number().min(-90, 'Latitude must be between -90 and 90').max(90, 'Latitude must be between -90 and 90').optional().nullable(),
    longitude: z.number().min(-180, 'Longitude must be between -180 and 180').max(180, 'Longitude must be between -180 and 180').optional().nullable(),
    event_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Valid date (YYYY-MM-DD) is required'),
    approximate_time: z.string().trim().max(60).optional().nullable(),
    image_url: z.string().url().optional().nullable(),
    image_path: z.string().max(400).optional().nullable(),
    private_details: z.string().trim().max(2000).optional().nullable(),
  })
  .superRefine(coordinatePairRefinement);

const updateItemSchema = z
  .object({
    item_name: z.string().trim().min(2).max(120).optional(),
    category: z.enum(ITEM_CATEGORIES).optional(),
    description: z.string().trim().min(10).max(2000).optional(),
    color: z.string().trim().min(2).max(60).optional(),
    brand: z.string().trim().max(80).optional().nullable(),
    location: z.string().trim().min(2).max(200).optional(),
    latitude: z.number().min(-90).max(90).optional().nullable(),
    longitude: z.number().min(-180).max(180).optional().nullable(),
    status: z.enum(['open', 'closed']).optional(),
  })
  .superRefine(coordinatePairRefinement);

function generateTrackingCode(type: 'lost' | 'found'): string {
  const prefix = type === 'lost' ? 'LST' : 'FND';
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}-${suffix}`;
}

// Public platform stats from real DB (with short TTL + in-flight deduplication)
router.get('/stats', async (_req, res) => {
  try {
    if (process.env.NODE_ENV !== 'test') {
      const cached = statsCache.get('stats');
      if (cached) {
        res.json(cached);
        return;
      }
    }

    const fetchStats = async () => {
      const client = capabilities.hasSupabaseAdmin ? getSupabaseAdmin() : getSupabaseAuthClient();
      const { data, error } = await client.rpc('get_platform_stats');
      if (error) throw new Error(error.message);
      if (process.env.NODE_ENV !== 'test') {
        statsCache.set('stats', data, 15_000);
      }
      return data;
    };

    const data = await dedupeInFlight('stats', fetchStats);
    res.json(data);
  } catch (error) {
    handleRouteError(res, error, 'Failed to fetch stats');
  }
});

// Public browse endpoint (NEVER exposes private_details)
router.get('/', async (req, res) => {
  try {
    const { type, category, search, status, limit = '20' } = req.query;
    const boundedLimit = Math.min(50, Math.max(1, Number(limit) || 20));
    const cacheKey = `items:${String(type || '')}:${String(category || '')}:${String(status || '')}:${String(search || '').trim()}:${boundedLimit}`;

    if (process.env.NODE_ENV !== 'test') {
      const cached = itemsCache.get(cacheKey);
      if (cached) {
        res.json({ items: cached });
        return;
      }
    }

    const fetchItems = async () => {
      const client = capabilities.hasSupabaseAdmin ? getSupabaseAdmin() : getSupabaseAuthClient();
      let query = client
        .from('items')
        .select(ITEM_PUBLIC_COLUMNS)
        .order('created_at', { ascending: false })
        .limit(boundedLimit);

      if (type === 'lost' || type === 'found') {
        query = query.eq('type', type);
      }
      if (typeof category === 'string' && category && category !== 'All') {
        query = query.eq('category', category);
      }
      if (typeof status === 'string' && status && status !== 'All') {
        query = query.eq('status', status);
      } else {
        query = query.neq('status', 'closed');
      }
      if (typeof search === 'string' && search.trim()) {
        const q = search.trim().replace(/[%_,()]/g, '');
        if (q) {
          query = query.or(
            `item_name.ilike.%${q}%,description.ilike.%${q}%,location.ilike.%${q}%,color.ilike.%${q}%,brand.ilike.%${q}%,tracking_code.ilike.%${q}%`
          );
        }
      }

      const { data, error } = await query;
      if (error) throw new Error(error.message);
      const list = data || [];
      if (process.env.NODE_ENV !== 'test') {
        itemsCache.set(cacheKey, list, 10_000);
      }
      return list;
    };

    const items = await dedupeInFlight(cacheKey, fetchItems);
    res.json({ items });
  } catch (error) {
    handleRouteError(res, error, 'Failed to fetch items');
  }
});

// Authenticated user's own reports (includes finder's own private_details for found items)
router.get('/my', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const supabase = getUserSupabaseClient(req.accessToken!);
    const { data: items, error } = await supabase
      .from('items')
      .select(`${ITEM_FULL_COLUMNS}, item_private_details(private_details)`)
      .eq('user_id', req.user!.id)
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) {
      sendError(res, 500, 'INTERNAL_ERROR', error.message);
      return;
    }
    res.json({ items: items || [] });
  } catch (error) {
    handleRouteError(res, error, 'Failed to load user items');
  }
});

// Single public item view (never leaks private_details)
router.get('/:id', async (req, res) => {
  try {
    const client = capabilities.hasSupabaseAdmin ? getSupabaseAdmin() : getSupabaseAuthClient();
    const { data, error } = await client
      .from('items')
      .select(ITEM_PUBLIC_COLUMNS)
      .eq('id', req.params.id)
      .single();

    if (error || !data) {
      sendError(res, 404, 'NOT_FOUND', 'Item not found.');
      return;
    }
    res.json({ item: data });
  } catch (error) {
    handleRouteError(res, error, 'Failed to load item');
  }
});

// Create lost or found item + trigger multi-agent AI pipeline
router.post('/', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const parsed = createItemSchema.safeParse(req.body);
    if (!parsed.success) {
      sendError(
        res,
        400,
        'VALIDATION_ERROR',
        parsed.error.issues[0]?.message || 'Validation failed',
        parsed.error.issues
      );
      return;
    }

    const input = parsed.data;
    if (input.type === 'found' && (!input.private_details || input.private_details.trim().length < 5)) {
      sendError(
        res,
        400,
        'VALIDATION_ERROR',
        'Private identifying details (at least 5 characters) are required for found items so the Ownership Verification Agent can protect true ownership.'
      );
      return;
    }

    const userClient = getUserSupabaseClient(req.accessToken!);
    const trackingCode = generateTrackingCode(input.type);

    const { data: created, error: insertError } = await userClient
      .from('items')
      .insert({
        tracking_code: trackingCode,
        user_id: req.user!.id,
        type: input.type,
        item_name: input.item_name,
        category: input.category,
        description: input.description,
        color: input.color,
        brand: input.brand || null,
        location: input.location,
        latitude: input.latitude ?? null,
        longitude: input.longitude ?? null,
        event_date: input.event_date,
        approximate_time: input.approximate_time || null,
        image_url: input.image_url || null,
        image_path: input.image_path || null,
        status: 'open',
      })
      .select(ITEM_FULL_COLUMNS)
      .single();

    if (insertError || !created) {
      sendError(res, 500, 'INTERNAL_ERROR', insertError?.message || 'Failed to save item report.');
      return;
    }

    // Store private details in strictly isolated table
    if (input.type === 'found' && input.private_details) {
      const { error: privErr } = await userClient.from('item_private_details').insert({
        item_id: created.id,
        user_id: req.user!.id,
        private_details: input.private_details,
      });

      if (privErr) {
        // Roll back item if private details failed to save
        await userClient.from('items').delete().eq('id', created.id);
        sendError(
          res,
          500,
          'INTERNAL_ERROR',
          `Failed to securely save private details: ${privErr.message}`
        );
        return;
      }
    }

    // Trigger Multi-Agent Pipeline (Agent 1 -> Agent 2 -> Agent 4)
    let aiPipeline = null;
    let aiWarning: string | null = null;
    if (capabilities.hasGemini && capabilities.hasSupabaseAdmin) {
      try {
        aiPipeline = await agentOrchestrator.runNewItemPipeline(created.id);
      } catch (err) {
        aiWarning = err instanceof Error ? err.message : 'AI analysis encountered an error.';
      }
    } else {
      aiWarning = 'AI pipeline skipped: configure GEMINI_API_KEY and SUPABASE_SERVICE_ROLE_KEY in server/.env.';
    }

    invalidateItemsCaches();

    // Re-fetch updated item after AI analysis
    const { data: latestItem } = await userClient
      .from('items')
      .select(ITEM_FULL_COLUMNS)
      .eq('id', created.id)
      .single();

    res.status(201).json({
      item: latestItem || created,
      aiPipeline,
      aiWarning,
    });
  } catch (error) {
    handleRouteError(res, error, 'Failed to report item');
  }
});

// Trigger or re-run AI analysis manually on own item
router.post('/:id/analyze', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    if (!capabilities.hasGemini || !capabilities.hasSupabaseAdmin) {
      sendError(
        res,
        503,
        'SERVICE_UNAVAILABLE',
        'GEMINI_API_KEY and SUPABASE_SERVICE_ROLE_KEY must be configured in server/.env to run AI agents.'
      );
      return;
    }

    const userClient = getUserSupabaseClient(req.accessToken!);
    const { data: item, error } = await userClient
      .from('items')
      .select('id, user_id')
      .eq('id', req.params.id)
      .single();

    if (error || !item) {
      sendError(res, 404, 'NOT_FOUND', 'Item not found.');
      return;
    }
    if (item.user_id !== req.user!.id) {
      sendError(res, 403, 'FORBIDDEN', 'You can only trigger AI analysis for your own items.');
      return;
    }

    const aiPipeline = await agentOrchestrator.runNewItemPipeline(item.id);
    invalidateItemsCaches();
    const { data: updated } = await userClient
      .from('items')
      .select(ITEM_FULL_COLUMNS)
      .eq('id', item.id)
      .single();

    res.json({ item: updated, aiPipeline });
  } catch (error) {
    handleRouteError(res, error, 'AI analysis failed');
  }
});

// Update own item
router.patch('/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const parsed = updateItemSchema.safeParse(req.body);
    if (!parsed.success) {
      sendError(
        res,
        400,
        'VALIDATION_ERROR',
        parsed.error.issues[0]?.message || 'Invalid update payload',
        parsed.error.issues
      );
      return;
    }

    const userClient = getUserSupabaseClient(req.accessToken!);
    const { data, error } = await userClient
      .from('items')
      .update({ ...parsed.data, updated_at: new Date().toISOString() })
      .eq('id', req.params.id)
      .eq('user_id', req.user!.id)
      .select(ITEM_FULL_COLUMNS)
      .single();

    if (error || !data) {
      sendError(res, 404, 'NOT_FOUND', 'Item not found or unauthorized.');
      return;
    }
    invalidateItemsCaches();
    res.json({ item: data });
  } catch (error) {
    handleRouteError(res, error, 'Failed to update item');
  }
});

// Delete own item (and image from storage if present)
router.delete('/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const userClient = getUserSupabaseClient(req.accessToken!);
    const { data: existing } = await userClient
      .from('items')
      .select('id, user_id, image_path')
      .eq('id', req.params.id)
      .single();

    if (!existing || existing.user_id !== req.user!.id) {
      sendError(res, 404, 'NOT_FOUND', 'Item not found or unauthorized.');
      return;
    }

    if (existing.image_path) {
      await userClient.storage.from('item-images').remove([existing.image_path]);
    }

    const { error } = await userClient
      .from('items')
      .delete()
      .eq('id', req.params.id)
      .eq('user_id', req.user!.id);

    if (error) {
      sendError(res, 500, 'INTERNAL_ERROR', error.message);
      return;
    }
    invalidateItemsCaches();
    res.json({ deleted: true });
  } catch (error) {
    handleRouteError(res, error, 'Failed to delete item');
  }
});

export default router;
