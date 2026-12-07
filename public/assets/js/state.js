/* =========================================================
   Shared client state
   ========================================================= */

export const state = {
  user: null,
  unread: 0,
  school: null,
  server: null,
  demoAccounts: [],
  lastEvent: null,
  bootError: null
};

export const STAFF_ROLES = ['guru', 'wali', 'bk', 'admin'];
export const ADMIN_ROLES = ['admin'];

export function isStaff(role = state.user?.role) {
  return STAFF_ROLES.includes(role);
}

export function isAdmin(role = state.user?.role) {
  return role === 'admin';
}

export function isStudent(role = state.user?.role) {
  return role === 'siswa';
}

export function isParent(role = state.user?.role) {
  return role === 'ortu';
}

export function displayClass(user = state.user) {
  if (!user) return '';
  if (user.role === 'ortu') return user.child?.kelas || '';
  return user.kelas || '';
}

export function canAccess(path, role = state.user?.role) {
  if (!path.startsWith('/app')) return true;
  if (!role) return false;
  const allowed = {
    '/app': ['siswa', 'ortu', 'guru', 'wali', 'bk', 'admin'],
    '/app/absen': ['siswa'],
    '/app/riwayat': ['siswa', 'ortu'],
    '/app/rekap': ['guru', 'wali', 'bk', 'admin'],
    '/app/pembinaan': ['guru', 'wali', 'bk', 'admin'],
    '/app/konfirmasi': ['wali', 'bk', 'admin'],
    '/app/notifikasi': ['siswa', 'ortu', 'guru', 'wali', 'bk', 'admin'],
    '/app/akun': ['siswa', 'ortu', 'guru', 'wali', 'bk', 'admin'],
    '/app/pengguna': ['admin'],
    '/app/sekolah': ['admin'],
    '/app/aktivitas': ['admin']
  };
  return (allowed[path] || []).includes(role);
}

export function schoolToday() {
  return state.server?.date || new Date().toISOString().slice(0, 10);
}

export function defaultNav(role) {
  const base = [
    { path: '/app', label: 'Dasbor', icon: 'layout' }
  ];
  if (role === 'siswa') {
    base.push({ path: '/app/absen', label: 'Absen GPS', icon: 'map-pin' });
    base.push({ path: '/app/riwayat', label: 'Riwayat Saya', icon: 'clipboard-list' });
  } else if (role === 'ortu') {
    base.push({ path: '/app/riwayat', label: 'Riwayat Anak', icon: 'clipboard-list' });
  } else if (STAFF_ROLES.includes(role)) {
    base.push({ path: '/app/rekap', label: 'Rekap Harian', icon: 'clipboard-check' });
    base.push({ path: '/app/pembinaan', label: 'Pembinaan', icon: 'alert-triangle' });
    if (['wali', 'bk', 'admin'].includes(role)) {
      base.push({ path: '/app/konfirmasi', label: 'Konfirmasi Izin', icon: 'check-circle' });
    }
  }
  base.push({ path: '/app/notifikasi', label: 'Notifikasi', icon: 'bell' });
  base.push({ path: '/app/akun', label: 'Akun Saya', icon: 'user' });
  return base;
}
