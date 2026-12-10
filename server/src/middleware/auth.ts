import { NextFunction, Request, Response } from 'express';
import { User } from '@supabase/supabase-js';
import { capabilities } from '../config/env.js';
import { getSupabaseAdmin, getUserSupabaseClient, verifyUserToken } from '../lib/supabase.js';

export interface AuthenticatedRequest extends Request {
  user?: User;
  accessToken?: string;
  isAdmin?: boolean;
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Authentication required. Missing Bearer token.' });
      return;
    }

    const token = header.slice('Bearer '.length).trim();
    if (!token) {
      res.status(401).json({ error: 'Invalid authorization token.' });
      return;
    }

    const user = await verifyUserToken(token);
    if (!user) {
      res.status(401).json({ error: 'Invalid or expired session token.' });
      return;
    }

    req.user = user;
    req.accessToken = token;
    next();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Authentication verification failed';
    res.status(500).json({ error: message });
  }
}

export async function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user || !req.accessToken) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const client = capabilities.hasSupabaseAdmin
      ? getSupabaseAdmin()
      : getUserSupabaseClient(req.accessToken);

    const { data: profile, error } = await client
      .from('profiles')
      .select('is_admin')
      .eq('id', req.user.id)
      .maybeSingle();

    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }

    if (!profile?.is_admin) {
      res.status(403).json({ error: 'Administrator access required.' });
      return;
    }

    req.isAdmin = true;
    next();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Admin verification failed';
    res.status(500).json({ error: message });
  }
}
