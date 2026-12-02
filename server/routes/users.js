import { Router } from 'express';
import { query } from '../db.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';

const router = Router();

router.get('/profiles', requireAuth, async (req, res, next) => {
  try {
    const role = req.user.role;

    if (role === 'admin') {
      const profiles = await query(
        'SELECT id, first_name, last_name, email, role, created_at FROM profiles ORDER BY created_at DESC'
      );
      return res.json({ profiles });
    }

    if (['priest', 'server'].includes(role)) {
      const profiles = await query(
        `SELECT id, first_name, last_name, email, role, created_at
         FROM profiles
         WHERE role IN ('parishioner', 'priest', 'server') OR id = ?
         ORDER BY created_at DESC`,
        [req.user.id]
      );
      return res.json({ profiles });
    }

    // Parishioner: can read own profile and priest/server names for assigned request cards
    const profiles = await query(
      `SELECT id, first_name, last_name, email, role, created_at
       FROM profiles
       WHERE id = ? OR role IN ('priest', 'server')
       ORDER BY created_at DESC`,
      [req.user.id]
    );
    return res.json({ profiles });
  } catch (err) {
    return next(err);
  }
});

router.patch('/admin/users/:id/role', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const targetUserId = String(req.params.id);
    const newRole = String(req.body?.role || '');

    if (!['parishioner', 'priest', 'server', 'admin'].includes(newRole)) {
      return res.status(400).json({ error: `Invalid role: ${newRole}` });
    }

    if (targetUserId === req.user.id && newRole !== 'admin') {
      return res.status(400).json({ error: 'You cannot remove your own admin role.' });
    }

    await query('UPDATE profiles SET role = ? WHERE id = ?', [newRole, targetUserId]);
    return res.json({ ok: true, role: newRole });
  } catch (err) {
    return next(err);
  }
});

export default router;
