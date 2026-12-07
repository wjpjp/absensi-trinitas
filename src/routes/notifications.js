import { Router } from 'express';
import db from '../db.js';
import { asyncHandler, HttpError } from '../lib/errors.js';
import { authenticate } from '../lib/auth.js';
import { integer } from '../lib/validate.js';
import { unreadCount } from '../lib/notifications.js';

const router = Router();
router.use(authenticate);

function serialize(row) {
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    body: row.body,
    link: row.link,
    isRead: Boolean(row.is_read),
    createdAt: row.created_at
  };
}

router.get('/', asyncHandler(async (req, res) => {
  const limit = integer(req.query.limit, 'Limit', { min: 1, max: 100, fallback: 50 });
  const rows = db
    .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT ?')
    .all(req.user.id, limit)
    .map(serialize);
  res.json({ rows, unread: unreadCount(req.user.id) });
}));

router.get('/unread-count', (req, res) => {
  res.json({ unread: unreadCount(req.user.id) });
});

router.post('/read-all', (req, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0').run(req.user.id);
  res.json({ ok: true, unread: 0 });
});

router.post('/:id/read', (req, res) => {
  const id = Number.parseInt(req.params.id, 10);
  const result = db
    .prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?')
    .run(id, req.user.id);
  if (!result.changes) throw new HttpError(404, 'Notifikasi tidak ditemukan.');
  res.json({ ok: true, unread: unreadCount(req.user.id) });
});

export default router;
