import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { query } from '../db.js';
import { requireAuth, signToken } from '../middleware/auth.js';

const router = Router();

router.post('/signup', async (req, res, next) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const firstName = String(req.body?.firstName || '').trim();
    const lastName = String(req.body?.lastName || '').trim();

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }

    const existing = await query('SELECT id FROM profiles WHERE email = ? LIMIT 1', [email]);
    if (existing.length > 0) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const id = crypto.randomUUID();
    const passwordHash = await bcrypt.hash(password, 10);

    await query(
      `INSERT INTO profiles (id, first_name, last_name, email, password_hash, role)
       VALUES (?, ?, ?, ?, ?, 'parishioner')`,
      [id, firstName, lastName, email, passwordHash]
    );

    const [profile] = await query(
      'SELECT id, first_name, last_name, email, role, created_at FROM profiles WHERE id = ?',
      [id]
    );
    const token = signToken(profile);
    return res.status(201).json({ token, profile });
  } catch (err) {
    return next(err);
  }
});

router.post('/signin', async (req, res, next) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const rows = await query(
      'SELECT id, first_name, last_name, email, password_hash, role, created_at FROM profiles WHERE email = ? LIMIT 1',
      [email]
    );

    if (!rows.length) {
      return res.status(401).json({ error: 'Invalid login credentials' });
    }

    const userRow = rows[0];
    const ok = await bcrypt.compare(password, userRow.password_hash);
    if (!ok) {
      return res.status(401).json({ error: 'Invalid login credentials' });
    }

    const profile = {
      id: userRow.id,
      first_name: userRow.first_name,
      last_name: userRow.last_name,
      email: userRow.email,
      role: userRow.role,
      created_at: userRow.created_at,
    };
    const token = signToken(profile);
    return res.json({ token, profile });
  } catch (err) {
    return next(err);
  }
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ profile: req.user });
});

router.patch('/profile', requireAuth, async (req, res, next) => {
  try {
    const firstName = String(req.body?.first_name ?? '').trim();
    const lastName = String(req.body?.last_name ?? '').trim();

    await query(
      'UPDATE profiles SET first_name = ?, last_name = ? WHERE id = ?',
      [firstName, lastName, req.user.id]
    );

    const [profile] = await query(
      'SELECT id, first_name, last_name, email, role, created_at FROM profiles WHERE id = ?',
      [req.user.id]
    );
    return res.json({ profile });
  } catch (err) {
    return next(err);
  }
});

router.post('/change-password', requireAuth, async (req, res, next) => {
  try {
    const currentPassword = String(req.body?.currentPassword || '');
    const newPassword = String(req.body?.newPassword || '');

    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters.' });
    }

    const rows = await query(
      'SELECT password_hash FROM profiles WHERE id = ? LIMIT 1',
      [req.user.id]
    );
    if (!rows.length) {
      return res.status(404).json({ error: 'User not found.' });
    }

    const ok = await bcrypt.compare(currentPassword, rows[0].password_hash);
    if (!ok) {
      return res.status(400).json({ error: 'Current password is incorrect.' });
    }

    const nextHash = await bcrypt.hash(newPassword, 10);
    await query('UPDATE profiles SET password_hash = ? WHERE id = ?', [
      nextHash,
      req.user.id,
    ]);
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

export default router;
