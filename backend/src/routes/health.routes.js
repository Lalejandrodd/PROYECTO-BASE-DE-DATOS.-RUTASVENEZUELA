import { Router } from 'express';
import { query } from '../config/db.js';

const router = Router();

router.get('/', (req, res) => {
  res.json({ status: 'ok', uptime: process.uptime() });
});

router.get('/db', async (req, res, next) => {
  try {
    const { rows } = await query('SELECT version() AS version');
    res.json({ db: 'ok', version: rows[0].version });
  } catch (err) {
    next(err);
  }
});

export default router;
