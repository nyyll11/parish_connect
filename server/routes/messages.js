import { Router } from 'express';
import { query } from '../db.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const isStaff = ['admin', 'priest', 'server'].includes(req.user.role);

    if (isStaff && req.query.summary === 'true') {
      const messages = await query(
        'SELECT id, user_id, sender_id, body, created_at FROM messages ORDER BY created_at DESC'
      );
      return res.json({ messages });
    }

    const targetUserId = isStaff && req.query.userId ? String(req.query.userId) : req.user.id;
    const messages = await query(
      'SELECT id, user_id, sender_id, body, created_at FROM messages WHERE user_id = ? ORDER BY created_at ASC',
      [targetUserId]
    );
    return res.json({ messages });
  } catch (err) {
    return next(err);
  }
});

router.post('/', requireAuth, async (req, res, next) => {
  try {
    const body = String(req.body?.body || '').trim();
    if (!body) {
      return res.status(400).json({ error: 'Message body cannot be empty.' });
    }

    const isStaff = ['admin', 'priest', 'server'].includes(req.user.role);
    const targetUserId =
      isStaff && req.body?.user_id ? String(req.body.user_id) : req.user.id;

    const result = await query(
      'INSERT INTO messages (user_id, sender_id, body) VALUES (?, ?, ?)',
      [targetUserId, req.user.id, body]
    );
    const [message] = await query(
      'SELECT id, user_id, sender_id, body, created_at FROM messages WHERE id = ?',
      [result.insertId]
    );
    return res.status(201).json({ message });
  } catch (err) {
    return next(err);
  }
});

export default router;
