import { Router } from 'express';
import { capabilities } from '../config/env.js';
import { GEMINI_MODEL } from '../lib/gemini.js';

const router = Router();

router.get('/', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'FindIt AI Backend',
    model: GEMINI_MODEL,
    capabilities,
    timestamp: new Date().toISOString(),
  });
});

export default router;
