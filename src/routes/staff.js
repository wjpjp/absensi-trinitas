import { Router } from 'express';
import { asyncHandler } from '../lib/errors.js';
import { authenticate, requireRole, ensureClassAccess } from '../lib/auth.js';
import { clean } from '../lib/validate.js';
import { getStudents, getClasses } from '../lib/attendance.js';

const router = Router();
router.use(authenticate, requireRole('guru', 'wali', 'bk', 'admin'));

router.get('/students', asyncHandler(async (req, res) => {
  let kelas = clean(req.query.kelas) || null;
  if (req.user.role === 'wali') {
    if (kelas) ensureClassAccess(req.user, kelas);
    kelas = req.user.kelas;
  }
  const search = clean(req.query.search) || null;
  const rows = getStudents({ kelas, search }).map((student) => ({
    id: student.id,
    name: student.name,
    nis: student.nis,
    kelas: student.kelas
  }));
  res.json({ rows, classes: getClasses() });
}));

export default router;
