import { Router } from 'express';
import { query } from '../db.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

function formatRequestRow(row) {
  const { service_name, service_description, ...rest } = row;
  return {
    ...rest,
    services: {
      name: service_name || 'Parish Service',
      description: service_description || null,
    },
  };
}

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const scope = String(req.query.scope || 'own');
    const baseSelect = `
      SELECT r.id, r.user_id, r.service_id, r.assigned_priest_id, r.assigned_server_id,
             r.preferred_date, r.preferred_time, r.notes, r.status,
             r.location_lat, r.location_lng, r.location_address, r.created_at,
             s.name AS service_name, s.description AS service_description
      FROM requests r
      LEFT JOIN services s ON s.id = r.service_id
    `;

    let rows = [];
    if (scope === 'all') {
      if (req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Only admins can view all requests.' });
      }
      rows = await query(`${baseSelect} ORDER BY r.created_at DESC`);
    } else if (scope === 'assigned') {
      if (!['priest', 'server'].includes(req.user.role)) {
        return res.status(403).json({ error: 'Priest or server role required.' });
      }
      rows = await query(
        `${baseSelect} WHERE r.assigned_priest_id = ? OR r.assigned_server_id = ? ORDER BY r.preferred_date ASC, r.preferred_time ASC`,
        [req.user.id, req.user.id]
      );
    } else {
      rows = await query(
        `${baseSelect} WHERE r.user_id = ? ORDER BY r.created_at DESC`,
        [req.user.id]
      );
    }

    return res.json({ requests: rows.map(formatRequestRow) });
  } catch (err) {
    return next(err);
  }
});

router.post('/', requireAuth, async (req, res, next) => {
  try {
    const serviceId = Number(req.body?.service_id);
    const preferredDate = String(req.body?.preferred_date || '').trim();
    const preferredTime = req.body?.preferred_time ? String(req.body.preferred_time).trim() : null;
    const notes = req.body?.notes ? String(req.body.notes).trim() : null;
    const locationLat = req.body?.location_lat != null ? Number(req.body.location_lat) : null;
    const locationLng = req.body?.location_lng != null ? Number(req.body.location_lng) : null;
    const locationAddress = req.body?.location_address
      ? String(req.body.location_address).trim()
      : null;

    if (!serviceId || !preferredDate) {
      return res.status(400).json({ error: 'Service and preferred date are required.' });
    }

    // Enforce service_blocks availability rules
    const blocks = await query(
      `SELECT id, reason FROM service_blocks
       WHERE block_date = ?
         AND (service_id IS NULL OR service_id = ?)
         AND (block_time IS NULL OR block_time = ?)
       LIMIT 1`,
      [preferredDate, serviceId, preferredTime || '']
    );

    if (blocks.length > 0) {
      const reason = blocks[0].reason ? `: ${blocks[0].reason}` : '.';
      return res.status(400).json({
        error: `This service is not accepting requests on the selected date or time${reason}`,
      });
    }

    const result = await query(
      `INSERT INTO requests
        (user_id, service_id, preferred_date, preferred_time, notes, status, location_lat, location_lng, location_address)
       VALUES (?, ?, ?, ?, ?, 'active', ?, ?, ?)`,
      [
        req.user.id,
        serviceId,
        preferredDate,
        preferredTime,
        notes,
        locationLat,
        locationLng,
        locationAddress,
      ]
    );

    const [created] = await query(
      `SELECT r.*, s.name AS service_name, s.description AS service_description
       FROM requests r
       LEFT JOIN services s ON s.id = r.service_id
       WHERE r.id = ?`,
      [result.insertId]
    );
    return res.status(201).json({ request: formatRequestRow(created) });
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id', requireAuth, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const existingRows = await query('SELECT * FROM requests WHERE id = ? LIMIT 1', [id]);
    if (!existingRows.length) {
      return res.status(404).json({ error: 'Request not found.' });
    }
    const existing = existingRows[0];

    const isAdmin = req.user.role === 'admin';
    const isAssignedStaff =
      ['priest', 'server'].includes(req.user.role) &&
      (existing.assigned_priest_id === req.user.id ||
        existing.assigned_server_id === req.user.id);

    if (!isAdmin && !isAssignedStaff) {
      return res.status(403).json({ error: 'Not authorized to update this request.' });
    }

    const updates = [];
    const params = [];

    if (req.body?.status !== undefined) {
      if (!['active', 'completed'].includes(req.body.status)) {
        return res.status(400).json({ error: 'Invalid status value.' });
      }
      updates.push('status = ?');
      params.push(req.body.status);
    }

    if (isAdmin) {
      if (req.body?.assigned_priest_id !== undefined) {
        updates.push('assigned_priest_id = ?');
        params.push(req.body.assigned_priest_id || null);
      }
      if (req.body?.assigned_server_id !== undefined) {
        updates.push('assigned_server_id = ?');
        params.push(req.body.assigned_server_id || null);
      }
    }

    if (!updates.length) {
      return res.status(400).json({ error: 'No valid fields to update.' });
    }

    params.push(id);
    await query(`UPDATE requests SET ${updates.join(', ')} WHERE id = ?`, params);

    const [updated] = await query(
      `SELECT r.*, s.name AS service_name, s.description AS service_description
       FROM requests r
       LEFT JOIN services s ON s.id = r.service_id
       WHERE r.id = ?`,
      [id]
    );
    return res.json({ request: formatRequestRow(updated) });
  } catch (err) {
    return next(err);
  }
});

export default router;
