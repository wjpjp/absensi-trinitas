/* =========================================================
   Absensi Digital · application bootstrap & router
   ========================================================= */

import { api, onUnauthorized } from './api.js';
import { state, canAccess } from './state.js';
import {
  icon,
  navTitle,
  toast,
  closeModal
} from './ui.js';
import {
  appLayout,
  publicLayout,
  errorPage,
  pageLoading
} from './layout.js';

import { homePage } from './pages/home.js';
import { boardPage } from './pages/board.js';
import { loginPage, registerPage } from './pages/auth.js';
import { dashboardPage } from './pages/dashboard.js';
import { checkinPage } from './pages/checkin.js';
import { historyPage } from './pages/history.js';
import { reportsPage } from './pages/reports.js';
import { pembinaanPage } from './pages/pembinaan.js';
import { absencePage } from './pages/absence.js';
import { notificationsPage } from './pages/notifications.js';
import { accountPage } from './pages/account.js';
import { usersPage, schoolPage, activityPage } from './pages/admin.js';

const ROUTES = {
  '/': homePage,
  '/papan': boardPage,
  '/masuk': loginPage,
  '/daftar': registerPage,
  '/app': dashboardPage,
  '/app/absen': checkinPage,
  '/app/riwayat': historyPage,
  '/app/rekap': reportsPage,
  '/app/pembinaan': pembinaanPage,
  '/app/konfirmasi': absencePage,
  '/app/notifikasi': notificationsPage,
  '/app/akun': accountPage,
  '/app/pengguna': usersPage,
  '/app/sekolah': schoolPage,
  '/app/aktivitas': activityPage
};

const appRoot = document.querySelector('#app');
const THEME_KEY = 'trinitas-theme';

let activePage = null;
let activeCleanup = null;
let renderId = 0;
let clockTimer = 0;
let unreadTimer = 0;
let events = null;

/* =========================================================
   HASH ROUTING
   ========================================================= */

function parseHash() {
  const raw = location.hash.startsWith('#') ? location.hash.slice(1) : location.hash;
  const value = raw || '/';
  const queryIndex = value.indexOf('?');
  let path = queryIndex >= 0 ? value.slice(0, queryIndex) : value;
  const query = new URLSearchParams(queryIndex >= 0 ? value.slice(queryIndex + 1) : '');
  if (!path.startsWith('/')) path = `/${path}`;
  if (path.length > 1) path = path.replace(/\/+$/, '');
  return { path, query, raw: value };
}

function normalize(to) {
  let value = String(to || '/').trim();
  if (!value.startsWith('/')) value = `/${value}`;
  return value;
}

function navigate(to, { replace = false } = {}) {
  const normalized = normalize(to);
  const target = `#${normalized}`;

  if (replace) {
    if (location.hash === target) {
      renderRoute();
      return;
    }
    history.replaceState(null, '', target);
    renderRoute();
    return;
  }

  if (location.hash === target) {
    renderRoute();
    return;
  }
  location.hash = normalized;
}

function buildContext(path, query) {
  return {
    get user() {
      return state.user;
    },
    get path() {
      return path;
    },
    query,
    navigate,
    refresh() {
      return renderRoute({ preserveScroll: true });
    },
    updateUnread(value) {
      state.unread = Math.max(0, Number(value) || 0);
      applyUnreadBadge();
    }
  };
}

/* =========================================================
   THEME, DRAWERS, CLOCK
   ========================================================= */

function applyTheme(theme) {
  const value = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.dataset.theme = value;
  document.documentElement.style.colorScheme = value;
  try {
    localStorage.setItem(THEME_KEY, value);
  } catch {
    // Tema tetap berlaku untuk sesi ini meskipun localStorage diblokir.
  }
}

function toggleTheme() {
  applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
}

function closeDrawer() {
  document.querySelector('[data-drawer]')?.classList.remove('is-open');
}

function closeSidebar() {
  document.querySelector('.shell')?.classList.remove('sidebar-open');
}

function tickClock() {
  const now = new Date();
  const time = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  })
    .format(now)
    .replace(':', '.');
  const date = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    weekday: 'short',
    day: 'numeric',
    month: 'short'
  }).format(now);

  document.querySelectorAll('[data-clock]').forEach((node) => {
    node.textContent = time;
  });
  document.querySelectorAll('[data-clock-date]').forEach((node) => {
    node.textContent = date;
  });
}

/* =========================================================
   UNREAD BADGES
   ========================================================= */

function badgeText(unread) {
  return unread > 99 ? '99+' : String(unread);
}

function applyUnreadBadge() {
  const unread = Math.max(0, Number(state.unread) || 0);

  document.querySelectorAll('.notif-count, .sidebar-badge').forEach((node) => {
    if (unread > 0) {
      node.textContent = badgeText(unread);
      node.hidden = false;
    } else {
      node.remove();
    }
  });

  if (unread <= 0) return;

  const topbarBell = document.querySelector('.topbar-actions a[href="#/app/notifikasi"]');
  if (topbarBell && !topbarBell.querySelector('.notif-count')) {
    const badge = document.createElement('span');
    badge.className = 'notif-count';
    badge.textContent = badgeText(unread);
    topbarBell.append(badge);
    topbarBell.setAttribute('aria-label', `Notifikasi, ${unread} belum dibaca`);
  }

  const sidebarBell = document.querySelector('.sidebar-link[href="#/app/notifikasi"]');
  if (sidebarBell && !sidebarBell.querySelector('.sidebar-badge')) {
    const badge = document.createElement('span');
    badge.className = 'sidebar-badge';
    badge.textContent = badgeText(unread);
    sidebarBell.append(badge);
  }

  const bottomBell = document.querySelector('.bottom-nav a[href="#/app/notifikasi"]');
  if (bottomBell && !bottomBell.querySelector('.notif-count')) {
    const badge = document.createElement('span');
    badge.className = 'notif-count';
    badge.textContent = badgeText(unread);
    bottomBell.append(badge);
  }
}

async function refreshUnread() {
  if (!state.user) return;
  try {
    const result = await api.get('/notifications/unread-count');
    state.unread = Math.max(0, Number(result.unread) || 0);
    applyUnreadBadge();
  } catch {
    // Abaikan kegagalan pembaruan badge.
  }
}

function scheduleUnreadRefresh() {
  window.clearTimeout(unreadTimer);
  unreadTimer = window.setTimeout(refreshUnread, 1400);
}

/* =========================================================
   SERVER-SENT EVENTS
   ========================================================= */

function handleEvent(event) {
  let data = {};
  try {
    data = JSON.parse(event.data || '{}');
  } catch {
    data = { type: event.type };
  }
  data.type = data.type || event.type;
  state.lastEvent = data;

  if (data.type === 'hello') {
    if (data.server?.date) state.server = data.server;
    return;
  }

  if (activePage && typeof activePage.onEvent === 'function') {
    try {
      activePage.onEvent.call(activePage, data);
    } catch {
      // Halaman tetap berfungsi meski pembaruan langsung gagal.
    }
  }

  if (data.type === 'attendance') scheduleUnreadRefresh();
  if (data.type === 'settings') {
    api
      .get('/public/school')
      .then((result) => {
        if (result.school) state.school = result.school;
        if (result.server) state.server = result.server;
      })
      .catch(() => {});
  }
}

function connectEvents() {
  if (typeof EventSource === 'undefined') return;
  try {
    events = new EventSource('/api/events');
  } catch {
    events = null;
    return;
  }

  const types = ['hello', 'attendance', 'settings'];
  types.forEach((type) => {
    events.addEventListener(type, handleEvent);
  });
  events.addEventListener('error', () => {
    // EventSource akan mencoba menyambung ulang secara otomatis.
  });
}

/* =========================================================
   ERROR / GUARD SCREENS
   ========================================================= */

function appShell(content, { title = 'Dasbor', subtitle = '' } = {}) {
  return appLayout({
    user: state.user,
    unread: state.unread,
    path: parseHash().path,
    title,
    subtitle,
    content
  });
}

function renderNotFound() {
  const { path } = parseHash();
  const isApp = path.startsWith('/app') && state.user;
  const content = errorPage({
    code: '404',
    title: 'Halaman tidak ditemukan',
    message: 'Tautan yang kamu buka mungkin sudah dipindahkan atau tidak pernah ada.',
    action: `<div class="row" style="justify-content:center;flex-wrap:wrap">
      <a class="btn btn-primary" href="#${isApp ? '/app' : '/'}">${isApp ? 'Kembali ke dasbor' : 'Kembali ke beranda'}</a>
      <a class="btn btn-ghost" href="#/papan">Papan kehadiran</a>
    </div>`
  });

  appRoot.innerHTML = isApp
    ? appShell(content, { title: 'Halaman tidak ditemukan' })
    : publicLayout({ content, user: state.user, active: '' });
  document.title = 'Halaman tidak ditemukan · Absensi Digital';
  window.scrollTo(0, 0);
}

function renderForbidden(path) {
  const content = errorPage({
    code: '403',
    title: 'Akses terbatas',
    message: 'Halaman ini tidak tersedia untuk peran akunmu. Hubungi administrator sekolah bila kamu membutuhkan akses.',
    action: '<a class="btn btn-primary" href="#/app">Kembali ke dasbor</a>'
  });
  appRoot.innerHTML = appShell(content, { title: 'Akses terbatas' });
  document.title = 'Akses terbatas · Absensi Digital';
  window.scrollTo(0, 0);
}

function renderLoadError(error, path) {
  const isApp = path.startsWith('/app') && state.user;
  const content = `
    <div class="card card-pad" style="max-width:620px;margin:40px auto;text-align:center">
      <div class="empty-icon" style="margin:0 auto 14px">${icon('alert-circle', 26)}</div>
      <h2 style="font-family:var(--font-serif);font-size:1.5rem;margin-bottom:8px">Data gagal dimuat</h2>
      <p class="muted small" style="line-height:1.6;margin-bottom:18px">${String(
        error?.message || 'Terjadi kesalahan saat menghubungi server.'
      ).replace(/[<>&]/g, '')}</p>
      <div class="row" style="justify-content:center;gap:8px;flex-wrap:wrap">
        <button class="btn btn-primary" type="button" data-retry>${icon('refresh', 16)} Coba lagi</button>
        <a class="btn btn-ghost" href="#${isApp ? '/app' : '/'}">${isApp ? 'Kembali ke dasbor' : 'Beranda'}</a>
      </div>
    </div>
  `;
  appRoot.innerHTML = isApp
    ? appShell(content, { title: 'Data gagal dimuat' })
    : publicLayout({ content, user: state.user, active: '' });
  document.title = 'Data gagal dimuat · Absensi Digital';
}

/* =========================================================
   RENDER LOOP
   ========================================================= */

function scrollToSection(id) {
  if (!id) return false;
  const target = document.getElementById(id);
  if (!target) return false;
  const top = target.getBoundingClientRect().top + window.scrollY - 78;
  window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  return true;
}

async function renderRoute({ preserveScroll = false } = {}) {
  const id = ++renderId;
  const startedAtScroll = window.scrollY;
  let { path, query, raw } = parseHash();
  let redirected = false;

  if (activeCleanup) {
    try {
      activeCleanup();
    } catch {
      // Abaikan pembersihan halaman lama yang gagal.
    }
    activeCleanup = null;
  }
  activePage = null;
  closeModal();
  closeSidebar();
  closeDrawer();

  // Guard: halaman aplikasi membutuhkan sesi masuk.
  if (path.startsWith('/app') && !state.user) {
    const next = encodeURIComponent(raw.startsWith('/') ? raw : `/${raw}`);
    history.replaceState(null, '', `#/masuk?next=${next}`);
    ({ path, query, raw } = parseHash());
    redirected = true;
  }

  // Pengguna yang sudah masuk diarahkan ke dasbor.
  if (state.user && (path === '/masuk' || path === '/daftar')) {
    history.replaceState(null, '', '#/app');
    ({ path, query, raw } = parseHash());
    redirected = true;
  }

  const page = ROUTES[path];
  if (!page) {
    renderNotFound();
    return;
  }

  if (!canAccess(path, state.user?.role)) {
    renderForbidden(path);
    return;
  }

  const ctx = buildContext(path, query);
  const isApp = path.startsWith('/app');

  if (isApp && state.user) {
    appRoot.innerHTML = appShell(pageLoading(), {
      title: navTitle(path, state.user.role),
      subtitle: state.school?.name || 'SMA Trinitas Bandung'
    });
  }

  let data;
  try {
    data = page.load ? await page.load(ctx) : undefined;
  } catch (error) {
    if (id !== renderId) return;
    if (error?.status === 401) return;
    if (error?.status === 403) {
      renderForbidden(path);
      return;
    }
    renderLoadError(error, path);
    return;
  }

  if (id !== renderId) return;

  let title = 'Absensi Digital';
  try {
    title = page.title ? page.title(ctx) : title;
  } catch {
    // Abaikan kegagalan pembuatan judul.
  }

  let html;
  try {
    const content = page.render(ctx, data);
    if (page.raw) {
      html = content;
    } else if (isApp) {
      html = appShell(content, {
        title: navTitle(path, state.user.role),
        subtitle: state.school?.name || 'SMA Trinitas Bandung'
      });
    } else {
      html = content;
    }
  } catch (error) {
    if (id !== renderId) return;
    console.error(error);
    renderLoadError(error, path);
    return;
  }

  document.title =
    path.startsWith('/app') && title && title !== 'Absensi Digital'
      ? `${title} · Absensi Digital`
      : title || 'Absensi Digital';

  appRoot.innerHTML = html;

  if (typeof page.mount === 'function') {
    try {
      const cleanup = page.mount.call(page, ctx, data);
      if (typeof cleanup === 'function') activeCleanup = cleanup;
    } catch (error) {
      console.error(error);
      toast(error.message || 'Sebagian fitur halaman gagal dimuat.', { type: 'error' });
    }
  }

  activePage = page;

  const scrollTarget = query.get('scroll');
  if (scrollTarget && scrollToSection(scrollTarget)) {
    // Biarkan posisi gulir di bagian yang dituju.
  } else if (preserveScroll) {
    window.scrollTo(0, startedAtScroll);
  } else {
    window.scrollTo(0, 0);
  }

  if (redirected) {
    // Sesudah redirect, pastikan alamat hash sudah sesuai.
    history.replaceState(null, '', `#${raw}`);
  }
}

/* =========================================================
   GLOBAL INTERACTIONS
   ========================================================= */

function bindGlobalEvents() {
  window.addEventListener('hashchange', () => renderRoute());

  document.addEventListener('click', async (event) => {
    const target = event.target;

    if (target.closest('[data-theme-toggle]')) {
      toggleTheme();
      return;
    }

    if (target.closest('[data-open-drawer]')) {
      document.querySelector('[data-drawer]')?.classList.add('is-open');
      return;
    }

    if (target.closest('[data-close-drawer]') || target.closest('.mobile-drawer-panel a')) {
      closeDrawer();
      return;
    }

    if (target.closest('[data-toggle-sidebar]')) {
      document.querySelector('.shell')?.classList.toggle('sidebar-open');
      return;
    }

    if (target.closest('[data-close-sidebar]') || target.closest('.sidebar a')) {
      closeSidebar();
      return;
    }

    if (target.closest('[data-retry]')) {
      renderRoute();
      return;
    }

    const logoutButton = target.closest('[data-action="logout"]');
    if (logoutButton) {
      if (logoutButton.getAttribute('aria-busy') === 'true') return;
      logoutButton.setAttribute('aria-busy', 'true');
      logoutButton.disabled = true;
      try {
        await api.post('/auth/logout');
      } catch {
        // Sesi mungkin sudah berakhir; tetap bersihkan keadaan lokal.
      }
      state.user = null;
      state.unread = 0;
      toast('Kamu telah keluar dari akun.', { type: 'info', title: 'Sampai jumpa' });
      navigate('/', { replace: true });
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      refreshUnread();
      tickClock();
    }
  });

  onUnauthorized(() => {
    if (!state.user) return;
    state.user = null;
    state.unread = 0;
    if (!parseHash().path.startsWith('/app')) return;
    const next = encodeURIComponent(location.hash.replace(/^#/, '') || '/app');
    toast('Sesi kamu telah berakhir. Silakan masuk kembali.', {
      type: 'warning',
      title: 'Perlu masuk ulang'
    });
    navigate(`/masuk?next=${next}`, { replace: true });
  });
}

/* =========================================================
   BOOT
   ========================================================= */

async function boot() {
  const [me, school] = await Promise.allSettled([
    api.get('/auth/me'),
    api.get('/public/school')
  ]);

  if (me.status === 'fulfilled') {
    state.user = me.value.user || null;
    state.unread = Math.max(0, Number(me.value.unread) || 0);
  } else {
    state.user = null;
  }

  if (school.status === 'fulfilled') {
    state.school = school.value.school || null;
    state.server = school.value.server || null;
    state.demoAccounts = school.value.demoAccounts || [];
  }

  bindGlobalEvents();
  connectEvents();
  tickClock();
  clockTimer = window.setInterval(tickClock, 15_000);
  void clockTimer;

  await renderRoute();
}

if (appRoot) {
  boot().catch((error) => {
    console.error(error);
    appRoot.innerHTML = publicLayout({
      content: errorPage({
        code: '500',
        title: 'Aplikasi gagal dimuat',
        message: 'Tidak dapat menghubungi server. Periksa koneksi internet lalu muat ulang halaman.',
        action: '<button class="btn btn-primary" type="button" onclick="location.reload()">Muat ulang</button>'
      }),
      user: null
    });
  });
}
