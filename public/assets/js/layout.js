/* =========================================================
   Layouts and shared page fragments
   ========================================================= */

import {
  esc,
  icon,
  brandMark,
  avatar,
  roleLabel,
  emptyState
} from './ui.js';
import { defaultNav, isStaff, isAdmin } from './state.js';

export function themeToggle(extraClass = '') {
  return `
    <button class="theme-toggle ${extraClass}" type="button" data-theme-toggle aria-label="Ganti tema terang atau gelap" title="Ganti tema">
      <svg class="icon-sun" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.9 4.9 1.4 1.4"/><path d="m17.7 17.7 1.4 1.4"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m4.9 19.1 1.4-1.4"/><path d="m17.7 6.3 1.4-1.4"/></svg>
      <svg class="icon-moon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/></svg>
    </button>
  `;
}

export function brand({ href = '/', sub = 'SMA Trinitas Bandung' } = {}) {
  return `
    <a class="brand" href="#${href}" aria-label="Beranda Absensi Digital SMA Trinitas">
      <span class="brand-mark">${brandMark(22)}</span>
      <span class="brand-text">
        <span class="brand-name">Absensi Digital</span>
        <span class="brand-sub">${esc(sub)}</span>
      </span>
    </a>
  `;
}

export function publicNavLinks(active = '') {
  const links = [
    { href: '/', label: 'Beranda', key: 'home' },
    { href: '/papan', label: 'Papan Kehadiran', key: 'board' },
    { href: '/?scroll=cara-kerja', label: 'Cara Kerja', key: 'how' },
    { href: '/?scroll=peran', label: 'Peran', key: 'roles' }
  ];
  return links
    .map((link) => `<a href="#${link.href}"${active === link.key ? ' aria-current="page"' : ''}>${link.label}</a>`)
    .join('');
}

export function publicHeader({ active = '', user = null, light = false } = {}) {
  return `
    <header class="public-header ${light ? 'is-solid' : ''}" data-public-header>
      <div class="container public-nav">
        ${brand({ href: '/' })}
        <nav class="public-links" aria-label="Navigasi utama">${publicNavLinks(active)}</nav>
        <div class="public-actions">
          ${themeToggle()}
          ${
            user
              ? `<a class="btn btn-primary btn-sm" href="#/app">${icon('layout', 15)} Dasbor</a>`
              : `<a class="btn btn-ghost btn-sm" href="#/masuk">Masuk</a>
                 <a class="btn btn-primary btn-sm" href="#/daftar">Daftar</a>`
          }
          <button class="mobile-menu-btn" type="button" data-open-drawer aria-label="Buka menu">${icon('menu', 20)}</button>
        </div>
      </div>
    </header>
    <div class="mobile-drawer" data-drawer>
      <div class="mobile-drawer-backdrop" data-close-drawer></div>
      <div class="mobile-drawer-panel" role="dialog" aria-label="Menu navigasi" aria-modal="true">
        <div class="mobile-drawer-head">
          ${brand({ href: '/' })}
          <button class="icon-btn" type="button" data-close-drawer aria-label="Tutup menu">${icon('x', 18)}</button>
        </div>
        <a href="#/">Beranda</a>
        <a href="#/papan">Papan Kehadiran</a>
        <a href="#/?scroll=cara-kerja">Cara Kerja</a>
        <a href="#/?scroll=peran">Peran Pengguna</a>
        <hr class="divider">
        ${
          user
            ? `<a href="#/app">Dasbor saya</a><a href="#/app/akun">Akun</a>`
            : `<a href="#/masuk">Masuk</a><a href="#/daftar">Daftar akun</a>`
        }
      </div>
    </div>
  `;
}

export function publicFooter() {
  return `
    <footer class="public-footer">
      <div class="container">
        <div class="footer-grid">
          <div class="footer-brand">
            ${brand({ href: '/' })}
            <p>Absensi sekolah berbasis GPS untuk SMA Trinitas Bandung. Transparan, real-time, dan menghubungkan siswa, orang tua, guru, serta sekolah.</p>
          </div>
          <div>
            <div class="footer-title">Aplikasi</div>
            <div class="footer-links">
              <a href="#/papan">Papan kehadiran</a>
              <a href="#/masuk">Masuk</a>
              <a href="#/daftar">Daftar akun</a>
            </div>
          </div>
          <div>
            <div class="footer-title">Peran</div>
            <div class="footer-links">
              <a href="#/daftar?role=siswa">Siswa</a>
              <a href="#/daftar?role=ortu">Orang tua</a>
              <a href="#/daftar?role=guru">Guru &amp; staf</a>
            </div>
          </div>
          <div>
            <div class="footer-title">Sekolah</div>
            <div class="footer-links">
              <span>SMA Trinitas Bandung</span>
              <span>Jl. Kebon Jati, Ciroyom, Andir</span>
              <span>Kota Bandung, Jawa Barat 40181</span>
            </div>
          </div>
        </div>
        <div class="footer-bottom">
          <span>© ${new Date().getFullYear()} SMA Trinitas Bandung · Proyek INSPIRE XII-4</span>
          <span>Dibangun dengan fokus pada privasi dan kedisiplinan siswa.</span>
        </div>
      </div>
    </footer>
  `;
}

export function publicLayout({ content, active = '', user = null }) {
  return `
    <div class="public-shell">
      ${publicHeader({ active, user })}
      <main id="main-content" class="public-main">${content}</main>
      ${publicFooter()}
    </div>
  `;
}

/* =========================================================
   APPLICATION SHELL
   ========================================================= */

function sidebarLink(item, path, unread) {
  const active =
    item.path === '/app'
      ? path === '/app' || path === '/app/'
      : path === item.path || path.startsWith(`${item.path}/`);
  const badge =
    item.path === '/app/notifikasi' && unread > 0
      ? `<span class="sidebar-badge">${unread > 99 ? '99+' : unread}</span>`
      : '';
  return `
    <a class="sidebar-link ${active ? 'is-active' : ''}" href="#${item.path}"${active ? ' aria-current="page"' : ''}>
      ${icon(item.icon, 18)}
      <span>${esc(item.label)}</span>
      ${badge}
    </a>
  `;
}

export function appSidebar({ user, path, unread }) {
  const nav = defaultNav(user.role);
  const adminItems = [
    { path: '/app/pengguna', label: 'Manajemen Pengguna', icon: 'users' },
    { path: '/app/sekolah', label: 'Pengaturan Sekolah', icon: 'settings' },
    { path: '/app/aktivitas', label: 'Log Aktivitas', icon: 'activity' }
  ];
  return `
    <aside class="sidebar" aria-label="Navigasi aplikasi">
      ${brand({ href: '/app', sub: 'SMA Trinitas Bandung' })}
      <div class="sidebar-label">Menu ${isStaff(user.role) ? 'staf' : roleLabel(user.role)}</div>
      <nav class="sidebar-nav">
        ${nav.map((item) => sidebarLink(item, path, unread)).join('')}
      </nav>
      ${
        isAdmin(user.role)
          ? `<div class="sidebar-label">Administrasi</div>
             <nav class="sidebar-nav">
               ${adminItems.map((item) => sidebarLink(item, path, unread)).join('')}
             </nav>`
          : ''
      }
      <div class="sidebar-foot">
        <div class="sidebar-user">
          ${avatar(user.name, user.role)}
          <div class="sidebar-user-info">
            <div class="sidebar-user-name">${esc(user.name)}</div>
            <div class="sidebar-user-role">${esc(roleLabel(user.role))}${user.kelas ? ` · ${esc(user.kelas)}` : ''}</div>
          </div>
          <button class="btn btn-icon btn-sm" type="button" data-action="logout" title="Keluar" aria-label="Keluar dari akun">${icon('log-out', 15)}</button>
        </div>
        <div class="sidebar-version">Absensi Digital v2.0 · ${new Date().getFullYear()}</div>
      </div>
    </aside>
  `;
}

function bottomNav(user, path, unread) {
  let items = defaultNav(user.role);
  if (items.length > 5) {
    items = items.slice(0, 4).concat(items[items.length - 1]);
  }
  if (isAdmin(user.role)) {
    items = [
      { path: '/app', label: 'Dasbor', icon: 'layout' },
      { path: '/app/rekap', label: 'Rekap', icon: 'clipboard-check' },
      { path: '/app/pengguna', label: 'Pengguna', icon: 'users' },
      { path: '/app/notifikasi', label: 'Notifikasi', icon: 'bell' },
      { path: '/app/akun', label: 'Akun', icon: 'user' }
    ];
  }
  return `
    <nav class="bottom-nav" aria-label="Navigasi cepat">
      ${items
        .map((item) => {
          const active = item.path === '/app' ? path === '/app' : path.startsWith(item.path);
          const badge =
            item.path === '/app/notifikasi' && unread > 0
              ? `<span class="notif-count">${unread > 9 ? '9+' : unread}</span>`
              : '';
          return `<a href="#${item.path}" class="${active ? 'is-active' : ''}"${active ? ' aria-current="page"' : ''}>
            ${icon(item.icon, 20)}<span>${esc(item.label.split(' ')[0])}</span>${badge}
          </a>`;
        })
        .join('')}
    </nav>
  `;
}

export function appTopbar({ user, title, subtitle, unread }) {
  return `
    <header class="topbar">
      <button class="icon-btn mobile-menu-in-app" type="button" data-toggle-sidebar aria-label="Buka menu">${icon('menu', 18)}</button>
      <div class="topbar-title">
        <h1>${esc(title || 'Dasbor')}</h1>
        <span>${esc(subtitle || '')}</span>
      </div>
      <div class="topbar-actions">
        <div class="topbar-clock" aria-label="Waktu sekolah">
          <strong data-clock>--.--</strong>
          <span>WIB · <span data-clock-date>—</span></span>
        </div>
        ${themeToggle()}
        <a class="icon-btn" href="#/app/notifikasi" aria-label="Notifikasi${unread ? `, ${unread} belum dibaca` : ''}">
          ${icon('bell', 18)}
          ${unread > 0 ? `<span class="notif-count">${unread > 99 ? '99+' : unread}</span>` : ''}
        </a>
      </div>
    </header>
  `;
}

export function appLayout({ user, unread, path, title, subtitle, content }) {
  return `
    <div class="shell" data-shell>
      <div class="sidebar-scrim" data-close-sidebar></div>
      ${appSidebar({ user, path, unread })}
      <div class="app-stage">
        ${appTopbar({ user, title, subtitle, unread })}
        <main id="main-content" class="app-main">${content}</main>
      </div>
      ${bottomNav(user, path, unread)}
    </div>
  `;
}

/* =========================================================
   REUSABLE PAGE PIECES
   ========================================================= */

export function pageHeader({ eyebrow = '', title, subtitle = '', actions = '', id = '' }) {
  return `
    <div class="page-head" ${id ? `id="${id}"` : ''}>
      <div class="page-head-left">
        ${eyebrow ? `<div class="page-eyebrow">${esc(eyebrow)}</div>` : ''}
        <h2 class="page-title">${esc(title)}</h2>
        ${subtitle ? `<p class="page-sub">${subtitle}</p>` : ''}
      </div>
      ${actions ? `<div class="page-actions">${actions}</div>` : ''}
    </div>
  `;
}

export function statCard({ label, value, foot = '', iconName = 'activity', accent = '', small = '' }) {
  return `
    <div class="stat ${accent ? `stat-accent-${accent}` : ''}">
      <span class="stat-icon">${icon(iconName, 17)}</span>
      <span class="stat-label">${esc(label)}</span>
      <span class="stat-value">${value}${small ? ` <small>${esc(small)}</small>` : ''}</span>
      ${foot ? `<span class="stat-foot">${foot}</span>` : ''}
    </div>
  `;
}

export function errorPage({ code = '404', title = 'Halaman tidak ditemukan', message = 'Tautan yang kamu buka tidak tersedia atau sudah dipindahkan.', action = '<a class="btn btn-primary" href="#/">Kembali ke beranda</a>' } = {}) {
  return `
    <div class="error-page">
      <div class="error-code">${esc(code)}</div>
      <h1>${esc(title)}</h1>
      <p>${esc(message)}</p>
      ${action}
    </div>
  `;
}

export function emptyPanel(opts) {
  return `<div class="card">${emptyState(opts)}</div>`;
}

export function pageLoading() {
  return `
    <div class="stack" style="gap:18px">
      <div class="skeleton" style="height:88px;border-radius:18px"></div>
      <div class="stat-grid">
        ${Array.from({ length: 4 }, () => '<div class="skeleton" style="height:112px;border-radius:18px"></div>').join('')}
      </div>
      <div class="skeleton" style="height:320px;border-radius:18px"></div>
    </div>
  `;
}
