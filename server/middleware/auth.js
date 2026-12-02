import jwt from 'jsonwebtoken';
import { query } from '../db.js';

const JWT_SECRET = process.env.JWT_SECRET || 'parish-connect-dev-secret-change-in-production';

export function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
}

export async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!token) {
      return res.status(401).json({ error: 'Authentication required.' });
    }

    const payload = jwt.verify(token, JWT_SECRET);
    const rows = await query(
      'SELECT id, first_name, last_name, email, role, created_at FROM profiles WHERE id = ? LIMIT 1',
      [payload.sub]
    );
    if (!rows.length) {
      return res.status(401).json({ error: 'Account no longer exists.' });
    }

    req.user = rows[0];
    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired session. Please sign in again.' });
  }
}

export function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required.' });
  }
  return next();
}

export function requireStaff(req, res, next) {
  if (!['admin', 'priest', 'server'].includes(req.user?.role)) {
    return res.status(403).json({ error: 'Parish staff access required.' });
  }
  return next();
}
