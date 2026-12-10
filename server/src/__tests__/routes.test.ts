import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

interface MockState {
  profiles: Array<{ id: string; full_name: string; email: string; is_admin: boolean }>;
  items: Array<Record<string, unknown>>;
  matches: Array<Record<string, unknown>>;
  verification_sessions: Array<Record<string, unknown>>;
  match_messages: Array<Record<string, unknown>>;
  notifications: Array<Record<string, unknown>>;
  deletedStoragePaths: string[];
}

const mockState: MockState = {
  profiles: [],
  items: [],
  matches: [],
  verification_sessions: [],
  match_messages: [],
  notifications: [],
  deletedStoragePaths: [],
};

function resetMockState() {
  mockState.profiles = [
    { id: 'user-owner', full_name: 'Alex Owner', email: 'owner@example.com', is_admin: false },
    { id: 'user-finder', full_name: 'Sam Finder', email: 'finder@example.com', is_admin: false },
    { id: 'user-stranger', full_name: 'Eve Stranger', email: 'eve@example.com', is_admin: false },
    { id: 'user-admin', full_name: 'Admin User', email: 'admin@example.com', is_admin: true },
  ];
  mockState.items = [
    {
      id: 'item-1',
      tracking_code: 'FND-123456',
      user_id: 'user-finder',
      type: 'found',
      item_name: 'Leather Wallet',
      category: 'Wallets and Accessories',
      description: 'Brown leather bifold wallet found near campus café',
      color: 'Brown',
      brand: 'Fossil',
      location: 'Student Union',
      latitude: 37.7749,
      longitude: -122.4194,
      event_date: '2026-12-09',
      approximate_time: '14:00',
      image_url: 'https://example.com/wallet.jpg',
      image_path: 'user-finder/wallet.jpg',
      status: 'open',
      ai_analysis: null,
      ai_analyzed_at: '2026-12-09T15:00:00Z',
      created_at: '2026-12-09T14:30:00Z',
      item_private_details: [{ item_id: 'item-1', private_details: 'SECRET_SHOULD_NOT_LEAK' }],
    },
    {
      id: 'item-lost-1',
      tracking_code: 'LST-654321',
      user_id: 'user-owner',
      type: 'lost',
      item_name: 'Brown Leather Wallet',
      category: 'Wallets and Accessories',
      description: 'Lost my brown Fossil leather wallet near Student Union',
      color: 'Brown',
      brand: 'Fossil',
      location: 'Student Union',
      latitude: 37.775,
      longitude: -122.419,
      event_date: '2026-12-09',
      approximate_time: '13:30',
      image_url: null,
      image_path: null,
      status: 'open',
      ai_analysis: null,
      ai_analyzed_at: null,
      created_at: '2026-12-09T14:00:00Z',
      item_private_details: [],
    },
  ];
  mockState.matches = [
    {
      id: 'match-verified',
      lost_item_id: 'item-lost-1',
      found_item_id: 'item-1',
      confidence_score: 94,
      match_reasoning: 'Strong match',
      matching_factors: ['Fossil', 'Brown'],
      discrepancies: [],
      status: 'verified',
      created_at: '2026-12-09T16:00:00Z',
      updated_at: '2026-12-09T16:00:00Z',
    },
    {
      id: 'match-pending',
      lost_item_id: 'item-lost-1',
      found_item_id: 'item-1',
      confidence_score: 82,
      match_reasoning: 'Pending match',
      matching_factors: ['Wallet'],
      discrepancies: [],
      status: 'pending',
      created_at: '2026-12-09T16:00:00Z',
      updated_at: '2026-12-09T16:00:00Z',
    },
  ];
  mockState.verification_sessions = [
    {
      id: 'vs-1',
      match_id: 'match-verified',
      status: 'passed',
      ai_score: 95,
      passed: true,
      attempts: 1,
    },
  ];
  mockState.match_messages = [
    {
      id: 'msg-1',
      match_id: 'match-verified',
      sender_id: 'user-owner',
      message: 'Hi! Can we meet at the Student Union lobby?',
      created_at: '2026-12-09T17:00:00Z',
    },
  ];
  mockState.notifications = [];
  mockState.deletedStoragePaths = [];
}

function createMockSupabaseClient() {
  const buildQuery = (table: keyof MockState) => {
    let op: 'select' | 'insert' | 'update' | 'delete' = 'select';
    let selectClause = '*';
    let insertPayload: Record<string, unknown> | null = null;
    let updatePayload: Record<string, unknown> | null = null;
    const filters: Array<(row: Record<string, unknown>) => boolean> = [];

    const execute = (): { data: unknown; error: null } => {
      if (op === 'insert' && insertPayload) {
        const record = {
          id: `${String(table)}-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
          created_at: new Date().toISOString(),
          ...insertPayload,
        };
        (mockState[table] as Array<Record<string, unknown>>).push(record);
        return { data: [record], error: null };
      }

      if (op === 'update' && updatePayload) {
        const current = mockState[table] as Array<Record<string, unknown>>;
        const updatedRows: Array<Record<string, unknown>> = [];
        mockState[table] = current.map((row) => {
          if (filters.every((fn) => fn(row))) {
            const next = { ...row, ...updatePayload };
            updatedRows.push(next);
            return next;
          }
          return row;
        }) as never;
        return { data: updatedRows, error: null };
      }

      if (op === 'delete') {
        const current = mockState[table] as Array<Record<string, unknown>>;
        const remaining = current.filter((row) => !filters.every((fn) => fn(row)));
        (mockState[table] as Array<Record<string, unknown>>) = remaining;
        return { data: [], error: null };
      }

      let rows = (mockState[table] as Array<Record<string, unknown>>).filter((row) =>
        filters.every((fn) => fn(row))
      );

      if (table === 'items') {
        rows = rows.map((row) => {
          const cloned: Record<string, unknown> = { ...row };
          // Public queries never select private_details; strip item_private_details unless requested
          if (!selectClause.includes('item_private_details')) {
            delete cloned.item_private_details;
          }
          if (selectClause.includes('reporter:profiles')) {
            const reporter = mockState.profiles.find((p) => p.id === row.user_id) || null;
            cloned.reporter = reporter
              ? { id: reporter.id, full_name: reporter.full_name, email: reporter.email }
              : null;
          }
          return cloned;
        });
      }

      if (table === 'matches') {
        rows = rows.map((row) => {
          const lost = mockState.items.find((i) => i.id === row.lost_item_id) || null;
          const found = mockState.items.find((i) => i.id === row.found_item_id) || null;
          return {
            ...row,
            lost_item: lost,
            found_item: found,
          };
        });
      }

      if (table === 'match_messages') {
        rows = rows.map((row) => {
          const sender = mockState.profiles.find((p) => p.id === row.sender_id);
          return {
            ...row,
            sender: sender ? { full_name: sender.full_name } : null,
          };
        });
      }

      return { data: rows, error: null };
    };

    const builder: Record<string, unknown> = {
      select(clause = '*') {
        selectClause = clause;
        return builder;
      },
      insert(payload: Record<string, unknown>) {
        op = 'insert';
        insertPayload = payload;
        return builder;
      },
      update(payload: Record<string, unknown>) {
        op = 'update';
        updatePayload = payload;
        return builder;
      },
      delete() {
        op = 'delete';
        return builder;
      },
      eq(col: string, val: unknown) {
        filters.push((row) => row[col] === val);
        return builder;
      },
      neq(col: string, val: unknown) {
        filters.push((row) => row[col] !== val);
        return builder;
      },
      in(col: string, vals: unknown[]) {
        filters.push((row) => vals.includes(row[col]));
        return builder;
      },
      or(expr: string) {
        // Handle expressions like lost_item_id.in.(a,b),found_item_id.in.(a,b)
        const parts = expr.split(',');
        filters.push((row) =>
          parts.some((p) => {
            const match = p.match(/^([^.]+)\.in\.\((.+)\)$/);
            if (!match) return true;
            const [, col, list] = match;
            return list.split(',').includes(String(row[col]));
          })
        );
        return builder;
      },
      order() {
        return builder;
      },
      limit() {
        return builder;
      },
      single() {
        const res = execute();
        const list = res.data as Array<Record<string, unknown>>;
        return Promise.resolve({
          data: list[0] || null,
          error: list[0] ? null : { message: 'Not found' },
        });
      },
      maybeSingle() {
        const res = execute();
        const list = res.data as Array<Record<string, unknown>>;
        return Promise.resolve({ data: list[0] || null, error: null });
      },
      then(resolve: (val: { data: unknown; error: null }) => void) {
        return Promise.resolve(execute()).then(resolve);
      },
    };

    return builder;
  };

  return {
    rpc: vi.fn().mockResolvedValue({
      data: {
        total_lost: 2,
        total_found: 3,
        total_matches: 1,
        total_recovered: 1,
        active_reports: 4,
      },
      error: null,
    }),
    storage: {
      from: vi.fn(() => ({
        remove: vi.fn((paths: string[]) => {
          mockState.deletedStoragePaths.push(...paths);
          return Promise.resolve({ data: paths, error: null });
        }),
      })),
    },
    from: vi.fn((table: keyof MockState) => buildQuery(table)),
  };
}

vi.mock('../config/env.js', () => ({
  env: {
    port: 4000,
    clientUrl: 'http://localhost:5173',
    supabaseUrl: 'https://mock.supabase.co',
    supabaseAnonKey: 'mock-anon-key',
    supabaseServiceRoleKey: 'mock-service-key',
    geminiApiKey: '',
  },
  capabilities: {
    hasSupabasePublic: true,
    hasSupabaseAdmin: true,
    hasGemini: false,
  },
}));

vi.mock('../lib/supabase.js', () => {
  const tokenUsers: Record<string, { id: string; email: string; user_metadata: { full_name: string } }> = {
    'token-owner': { id: 'user-owner', email: 'owner@example.com', user_metadata: { full_name: 'Alex Owner' } },
    'token-finder': { id: 'user-finder', email: 'finder@example.com', user_metadata: { full_name: 'Sam Finder' } },
    'token-stranger': { id: 'user-stranger', email: 'eve@example.com', user_metadata: { full_name: 'Eve Stranger' } },
    'token-admin': { id: 'user-admin', email: 'admin@example.com', user_metadata: { full_name: 'Admin User' } },
  };

  return {
    verifyUserToken: vi.fn(async (token: string) => tokenUsers[token] || null),
    getSupabaseAdmin: vi.fn(() => createMockSupabaseClient()),
    getSupabaseAuthClient: vi.fn(() => createMockSupabaseClient()),
    getUserSupabaseClient: vi.fn(() => createMockSupabaseClient()),
  };
});

import { createApp } from '../index.js';

let server: http.Server;
let baseUrl = '';

beforeAll(async () => {
  const app = createApp();
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (addr && typeof addr === 'object') {
        baseUrl = `http://127.0.0.1:${addr.port}`;
      }
      resolve();
    });
  });
});

beforeEach(() => {
  resetMockState();
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe('FindIt AI HTTP API Routes', () => {
  it('GET /api/health returns service status and gemini-3.5-flash-lite model', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { status: string; model: string };
    expect(body.status).toBe('ok');
    expect(body.model).toBe('gemini-3.5-flash-lite');
  });

  it('GET /api/items/stats returns real platform stats object', async () => {
    const res = await fetch(`${baseUrl}/api/items/stats`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { total_lost: number; total_found: number };
    expect(body.total_lost).toBe(2);
    expect(body.total_found).toBe(3);
  });

  it('GET /api/items never exposes private_details in public listings and returns map coordinates', async () => {
    const res = await fetch(`${baseUrl}/api/items`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { items: Array<Record<string, unknown>> };
    expect(body.items.length).toBeGreaterThanOrEqual(1);
    expect(body.items[0].private_details).toBeUndefined();
    expect(body.items[0].item_private_details).toBeUndefined();
    expect(body.items[0].latitude).toBe(37.7749);
    expect(body.items[0].longitude).toBe(-122.4194);
  });

  it('Protected endpoints reject unauthenticated requests with 401', async () => {
    const endpoints = [
      { method: 'POST', path: '/api/items' },
      { method: 'GET', path: '/api/dashboard' },
      { method: 'GET', path: '/api/matches' },
      { method: 'GET', path: '/api/matches/match-verified/messages' },
      { method: 'POST', path: '/api/matches/match-verified/messages' },
      { method: 'GET', path: '/api/notifications' },
      { method: 'GET', path: '/api/recovery' },
      { method: 'GET', path: '/api/admin/items' },
      { method: 'DELETE', path: '/api/admin/items/item-1' },
    ];

    for (const ep of endpoints) {
      const res = await fetch(`${baseUrl}${ep.path}`, { method: ep.method });
      expect(res.status).toBe(401);
    }
  });

  describe('Map Location Pin Coordinates on Items', () => {
    const validItemBase = {
      type: 'lost',
      item_name: 'AirPods Pro 2',
      category: 'Electronics',
      description: 'White wireless earbuds in charging case lost near gym',
      color: 'White',
      location: 'Campus Recreation Center',
      event_date: '2026-12-10',
    };

    it('POST /api/items stores valid latitude and longitude coordinates', async () => {
      const res = await fetch(`${baseUrl}/api/items`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer token-owner',
        },
        body: JSON.stringify({
          ...validItemBase,
          latitude: 37.77986,
          longitude: -122.42905,
        }),
      });

      expect(res.status).toBe(201);
      const body = (await res.json()) as { item: { latitude: number; longitude: number } };
      expect(body.item.latitude).toBe(37.77986);
      expect(body.item.longitude).toBe(-122.42905);
    });

    it('POST /api/items rejects out-of-range coordinates or single-axis coordinate', async () => {
      const badLatRes = await fetch(`${baseUrl}/api/items`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer token-owner',
        },
        body: JSON.stringify({
          ...validItemBase,
          latitude: 95,
          longitude: -122.42,
        }),
      });
      expect(badLatRes.status).toBe(400);
      const badLatBody = (await badLatRes.json()) as { error: string; code: string };
      expect(badLatBody.code).toBe('VALIDATION_ERROR');

      const partialCoordRes = await fetch(`${baseUrl}/api/items`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer token-owner',
        },
        body: JSON.stringify({
          ...validItemBase,
          latitude: 37.77,
          longitude: null,
        }),
      });
      expect(partialCoordRes.status).toBe(400);
    });
  });

  describe('In-App Handover Chat Authorization & Messaging', () => {
    it('Rejects non-participants with 403 on GET and POST messages', async () => {
      const getRes = await fetch(`${baseUrl}/api/matches/match-verified/messages`, {
        headers: { Authorization: 'Bearer token-stranger' },
      });
      expect(getRes.status).toBe(403);

      const postRes = await fetch(`${baseUrl}/api/matches/match-verified/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer token-stranger',
        },
        body: JSON.stringify({ message: 'Trying to snoop' }),
      });
      expect(postRes.status).toBe(403);
    });

    it('Rejects chat access on unverified/pending matches with 403', async () => {
      const getRes = await fetch(`${baseUrl}/api/matches/match-pending/messages`, {
        headers: { Authorization: 'Bearer token-owner' },
      });
      expect(getRes.status).toBe(403);

      const postRes = await fetch(`${baseUrl}/api/matches/match-pending/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer token-finder',
        },
        body: JSON.stringify({ message: 'Before verification' }),
      });
      expect(postRes.status).toBe(403);
    });

    it('Rejects empty or whitespace-only chat messages with 400', async () => {
      const res = await fetch(`${baseUrl}/api/matches/match-verified/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer token-owner',
        },
        body: JSON.stringify({ message: '   ' }),
      });
      expect(res.status).toBe(400);
    });

    it('Allows verified match owner and finder to read and send handover messages', async () => {
      const getRes = await fetch(`${baseUrl}/api/matches/match-verified/messages`, {
        headers: { Authorization: 'Bearer token-finder' },
      });
      expect(getRes.status).toBe(200);
      const initialBody = (await getRes.json()) as {
        messages: Array<{ message: string; sender_name: string }>;
      };
      expect(initialBody.messages).toHaveLength(1);
      expect(initialBody.messages[0].sender_name).toBe('Alex Owner');

      const postRes = await fetch(`${baseUrl}/api/matches/match-verified/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer token-finder',
        },
        body: JSON.stringify({ message: 'Yes! Meet me at the information desk at 3 PM.' }),
      });
      expect(postRes.status).toBe(201);
      const sentBody = (await postRes.json()) as {
        message: { message: string; sender_role: string };
      };
      expect(sentBody.message.message).toBe('Yes! Meet me at the information desk at 3 PM.');
      expect(sentBody.message.sender_role).toBe('finder');
      expect(mockState.notifications).toHaveLength(1);
    });
  });

  describe('Admin Moderation Guard & Endpoints', () => {
    it('Rejects non-admin authenticated users with 403 on GET and DELETE /api/admin/items', async () => {
      const listRes = await fetch(`${baseUrl}/api/admin/items`, {
        headers: { Authorization: 'Bearer token-owner' },
      });
      expect(listRes.status).toBe(403);

      const deleteRes = await fetch(`${baseUrl}/api/admin/items/item-1`, {
        method: 'DELETE',
        headers: { Authorization: 'Bearer token-finder' },
      });
      expect(deleteRes.status).toBe(403);
    });

    it('Allows admin to list all reports with verification flags without exposing raw private details', async () => {
      const res = await fetch(`${baseUrl}/api/admin/items`, {
        headers: { Authorization: 'Bearer token-admin' },
      });
      expect(res.status).toBe(200);
      const body = (await res.json()) as {
        items: Array<{
          id: string;
          private_details?: unknown;
          item_private_details?: unknown;
          verification_flags: {
            has_private_details: boolean;
            verification_status: string | null;
            flags: string[];
          };
        }>;
      };
      expect(body.items).toHaveLength(2);
      const foundItem = body.items.find((i) => i.id === 'item-1');
      expect(foundItem).toBeDefined();
      expect(foundItem?.private_details).toBeUndefined();
      expect(foundItem?.item_private_details).toBeUndefined();
      expect(foundItem?.verification_flags.has_private_details).toBe(true);
      expect(foundItem?.verification_flags.verification_status).toBe('passed');
      expect(foundItem?.verification_flags.flags).toContain('Verified Ownership');
    });

    it('Allows admin to delete a fake/spam report and removes its storage image', async () => {
      const res = await fetch(`${baseUrl}/api/admin/items/item-1`, {
        method: 'DELETE',
        headers: { Authorization: 'Bearer token-admin' },
      });
      expect(res.status).toBe(200);
      const body = (await res.json()) as { deleted: boolean; id: string };
      expect(body.deleted).toBe(true);
      expect(body.id).toBe('item-1');
      expect(mockState.deletedStoragePaths).toContain('user-finder/wallet.jpg');
      expect(mockState.items.find((i) => i.id === 'item-1')).toBeUndefined();
    });
  });

  describe('Static Client Serving & API 404 Handling', () => {
    it('Returns 404 JSON for unknown /api routes even when client/dist exists', async () => {
      const res = await fetch(`${baseUrl}/api/nonexistent-endpoint`);
      expect(res.status).toBe(404);
      const body = (await res.json()) as { error: string };
      expect(body.error).toBe('API route not found');
    });

    it('Serves client/dist/index.html for non-API routes when built', async () => {
      const currentDir = path.dirname(fileURLToPath(import.meta.url));
      const clientIndexPath = path.resolve(currentDir, '../../../client/dist/index.html');
      if (!fs.existsSync(clientIndexPath)) {
        return;
      }

      const res = await fetch(`${baseUrl}/dashboard`);
      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toContain('text/html');
      const html = await res.text();
      expect(html).toContain('FindIt AI');
    });
  });

  describe('Standardized Error Contracts & Edge Cases', () => {
    it('Returns standardized { error, code } payload on 401, 403, 404, and 400 responses', async () => {
      const unauthRes = await fetch(`${baseUrl}/api/matches`);
      expect(unauthRes.status).toBe(401);
      const unauthBody = (await unauthRes.json()) as { error: string; code: string };
      expect(unauthBody.code).toBe('UNAUTHORIZED');
      expect(typeof unauthBody.error).toBe('string');

      const forbiddenRes = await fetch(`${baseUrl}/api/admin/items`, {
        headers: { Authorization: 'Bearer token-owner' },
      });
      expect(forbiddenRes.status).toBe(403);
      const forbiddenBody = (await forbiddenRes.json()) as { error: string; code: string };
      expect(forbiddenBody.code).toBe('FORBIDDEN');

      const missingItemRes = await fetch(`${baseUrl}/api/items/not-a-valid-item-id`);
      expect(missingItemRes.status).toBe(404);
      const missingItemBody = (await missingItemRes.json()) as { error: string; code: string };
      expect(missingItemBody.code).toBe('NOT_FOUND');

      const foundMissingPrivRes = await fetch(`${baseUrl}/api/items`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer token-finder',
        },
        body: JSON.stringify({
          type: 'found',
          item_name: 'Found Phone',
          category: 'Electronics',
          description: 'Black smartphone found near cafeteria entrance',
          color: 'Black',
          location: 'Cafeteria',
          event_date: '2026-12-10',
          private_details: 'abc',
        }),
      });
      expect(foundMissingPrivRes.status).toBe(400);
      const privBody = (await foundMissingPrivRes.json()) as { error: string; code: string };
      expect(privBody.code).toBe('VALIDATION_ERROR');
    });

    it('Returns 404 NOT_FOUND for missing notification or missing admin delete target', async () => {
      const notifRes = await fetch(`${baseUrl}/api/notifications/nonexistent-notif/read`, {
        method: 'PATCH',
        headers: { Authorization: 'Bearer token-owner' },
      });
      expect(notifRes.status).toBe(404);

      const adminDeleteMissingRes = await fetch(`${baseUrl}/api/admin/items/nonexistent-item`, {
        method: 'DELETE',
        headers: { Authorization: 'Bearer token-admin' },
      });
      expect(adminDeleteMissingRes.status).toBe(404);
    });
  });
});
