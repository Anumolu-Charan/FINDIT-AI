import { NextFunction, Request, Response } from 'express';
import { User } from '@supabase/supabase-js';
import { capabilities } from '../config/env.js';
import { handleRouteError, sendError } from '../lib/httpError.js';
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
      sendError(res, 401, 'UNAUTHORIZED', 'Authentication required. Missing Bearer token.');
      return;
    }

    const token = header.slice('Bearer '.length).trim();
    if (!token) {
      sendError(res, 401, 'UNAUTHORIZED', 'Invalid authorization token.');
      return;
    }

    const user = await verifyUserToken(token);
    if (!user) {
      sendError(res, 401, 'UNAUTHORIZED', 'Invalid or expired session token.');
      return;
    }

    req.user = user;
    req.accessToken = token;
    next();
  } catch (error) {
    handleRouteError(res, error, 'Authentication verification failed');
  }
}

export async function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user || !req.accessToken) {
      sendError(res, 401, 'UNAUTHORIZED', 'Authentication required.');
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
      sendError(res, 500, 'INTERNAL_ERROR', error.message);
      return;
    }

    if (!profile?.is_admin) {
      sendError(res, 403, 'FORBIDDEN', 'Administrator access required.');
      return;
    }

    req.isAdmin = true;
    next();
  } catch (error) {
    handleRouteError(res, error, 'Admin verification failed');
  }
}
