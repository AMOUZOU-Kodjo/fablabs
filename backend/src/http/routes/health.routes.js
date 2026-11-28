import { Router } from 'express';
import { pool } from '../../db/pool.js';

const router = Router();

router.get('/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({
      status: 'ok',
      checks: {
        db: 'ok'
      },
      requestId: req.requestId
    });
  } catch (e) {
    res.status(503).json({
      status: 'degraded',
      checks: {
        db: 'fail'
      },
      requestId: req.requestId
    });
  }
});

router.get('/ready', (req, res) => {
  res.json({ status: 'ready', requestId: req.requestId });
});

export default router;
