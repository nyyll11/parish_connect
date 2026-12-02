import { Router } from 'express';
import { query } from '../db.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';

const router = Router();

router.get('/services', async (req, res, next) => {
  try {
    const activeOnly = req.query.activeOnly === 'true';
    const sql = activeOnly
      ? 'SELECT id, name, description, image_url, sort_order, active FROM services WHERE active = 1 ORDER BY sort_order ASC, id ASC'
      : 'SELECT id, name, description, image_url, sort_order, active FROM services ORDER BY sort_order ASC, id ASC';
    const rows = await query(sql);
    const services = rows.map((s) => ({ ...s, active: Boolean(s.active) }));
    return res.json({ services });
  } catch (err) {
    return next(err);
  }
});

router.post('/services', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const name = String(req.body?.name || '').trim();
    const description = req.body?.description ? String(req.body.description).trim() : null;
    const imageUrl = req.body?.image_url ? String(req.body.image_url).trim() : null;
    const sortOrder = Number(req.body?.sort_order ?? 0) || 0;

    if (!name) {
      return res.status(400).json({ error: 'Service name is required.' });
    }

    const result = await query(
      'INSERT INTO services (name, description, image_url, sort_order, active) VALUES (?, ?, ?, ?, 1)',
      [name, description, imageUrl, sortOrder]
    );
    const [created] = await query(
      'SELECT id, name, description, image_url, sort_order, active FROM services WHERE id = ?',
      [result.insertId]
    );
    return res.status(201).json({ service: { ...created, active: Boolean(created.active) } });
  } catch (err) {
    return next(err);
  }
});

router.patch('/services/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const updates = [];
    const params = [];

    if (req.body?.name !== undefined) {
      updates.push('name = ?');
      params.push(String(req.body.name).trim());
    }
    if (req.body?.description !== undefined) {
      updates.push('description = ?');
      params.push(req.body.description ? String(req.body.description).trim() : null);
    }
    if (req.body?.image_url !== undefined) {
      updates.push('image_url = ?');
      params.push(req.body.image_url ? String(req.body.image_url).trim() : null);
    }
    if (req.body?.sort_order !== undefined) {
      updates.push('sort_order = ?');
      params.push(Number(req.body.sort_order) || 0);
    }
    if (req.body?.active !== undefined) {
      updates.push('active = ?');
      params.push(req.body.active ? 1 : 0);
    }

    if (!updates.length) {
      return res.status(400).json({ error: 'No fields to update.' });
    }

    params.push(id);
    await query(`UPDATE services SET ${updates.join(', ')} WHERE id = ?`, params);

    const [updated] = await query(
      'SELECT id, name, description, image_url, sort_order, active FROM services WHERE id = ?',
      [id]
    );
    if (!updated) {
      return res.status(404).json({ error: 'Service not found.' });
    }
    return res.json({ service: { ...updated, active: Boolean(updated.active) } });
  } catch (err) {
    return next(err);
  }
});

router.get('/service-blocks', async (_req, res, next) => {
  try {
    const blocks = await query(
      'SELECT id, service_id, block_date, block_time, reason, created_at FROM service_blocks ORDER BY block_date ASC, block_time ASC'
    );
    return res.json({ blocks });
  } catch (err) {
    return next(err);
  }
});

router.post('/service-blocks', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const serviceId = req.body?.service_id ? Number(req.body.service_id) : null;
    const blockDate = String(req.body?.block_date || '').trim();
    const blockTime = req.body?.block_time ? String(req.body.block_time).trim() : null;
    const reason = req.body?.reason ? String(req.body.reason).trim() : null;

    if (!blockDate) {
      return res.status(400).json({ error: 'Block date is required.' });
    }

    const result = await query(
      'INSERT INTO service_blocks (service_id, block_date, block_time, reason) VALUES (?, ?, ?, ?)',
      [serviceId, blockDate, blockTime, reason]
    );
    const [block] = await query(
      'SELECT id, service_id, block_date, block_time, reason, created_at FROM service_blocks WHERE id = ?',
      [result.insertId]
    );
    return res.status(201).json({ block });
  } catch (err) {
    return next(err);
  }
});

router.delete('/service-blocks/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    await query('DELETE FROM service_blocks WHERE id = ?', [id]);
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

export default router;
