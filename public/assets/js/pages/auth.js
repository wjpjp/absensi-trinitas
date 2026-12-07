/* =========================================================
   Authentication pages: login & registration
   ========================================================= */

import { api } from '../api.js';
import { state, displayClass } from '../state.js';
import {
  esc,
  icon,
  brandMark,
  roleLabel,
  clearFieldErrors,
  formError,
  setFieldError,
  setLoading,
  toast
} from '../ui.js';

const ROLE_OPTIONS = [
  { value: 'siswa', label: 'Siswa', icon: 'graduation-cap' },
  { value: 'ortu', label: 'Orang Tua', icon: 'heart' },
  { value: 'guru', label: 'Guru', icon: 'book-open' },
  { value: 'wali', label: 'Wali Kelas', icon: 'clipboard-check' },
  { value: 'bk', label: 'Guru BK', icon: 'compass' }
];

function authAside() {
  return `
    <aside class="auth-aside" aria-hidden="false">
      <div class="auth-aside-top">
        <a class="brand" href="#/">
          <span class="brand-mark">${brandMark(22)}</span>
          <span class="brand-text">
            <span class="brand-name">Absensi Digital</span>
            <span class="brand-sub">SMA Trinitas Bandung</span>
          </span>
        </a>
      </div>
      <div class="auth-aside-body">
        <h1>Kehadiran yang <em>jujur</em>, tumbuh dari kebiasaan kecil.</h1>
        <p>Absensi berbasis GPS yang menghubungkan siswa, orang tua, guru, dan sekolah dalam satu catatan yang transparan.</p>
        <div class="auth-points">
          <div class="auth-point">
            <span class="auth-point-icon">${icon('crosshair', 18)}</span>
            <div><strong>Lokasi terverifikasi</strong><span>Absen hanya dapat dilakukan di dalam radius sekolah.</span></div>
          </div>
          <div class="auth-point">
            <span class="auth-point-icon">${icon('bell', 18)}</span>
            <div><strong>Kabar untuk orang tua</strong><span>Notifikasi kehadiran dan keterlambatan terkirim otomatis.</span></div>
          </div>
          <div class="auth-point">
            <span class="auth-point-icon">${icon('shield-check', 18)}</span>
            <div><strong>Data sensitif terlindungi</strong><span>NIS dan koordinat GPS hanya untuk staf berwenang.</span></div>
          </div>
        </div>
      </div>
      <div class="auth-aside-foot">
        ${icon('heart', 14)} Proyek INSPIRE XII-4 · SMA Trinitas Bandung · ${new Date().getFullYear()}
      </div>
    </aside>
  `;
}

function authShell({ content, backHref = '/', backLabel = 'Kembali ke beranda' }) {
  return `
    <div class="auth-shell">
      ${authAside()}
      <section class="auth-panel">
        <div class="auth-panel-top">
          <a class="back-link" href="#${backHref}">${icon('arrow-left', 15)} ${esc(backLabel)}</a>
          <button class="theme-toggle" type="button" data-theme-toggle aria-label="Ganti tema">
            <svg class="icon-sun" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.9 4.9 1.4 1.4"/><path d="m17.7 17.7 1.4 1.4"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m4.9 19.1 1.4-1.4"/><path d="m17.7 6.3 1.4-1.4"/></svg>
            <svg class="icon-moon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/></svg>
          </button>
        </div>
        <div class="auth-card">${content}</div>
      </section>
    </div>
  `;
}

function errorBanner() {
  return `<div class="form-error" role="alert">${icon('alert-circle', 17)}<span class="form-error-text"></span></div>`;
}

function revealButton(target) {
  return `<button class="btn-reveal" type="button" data-reveal="${esc(target)}" aria-label="Tampilkan password">${icon('eye', 18)}</button>`;
}

function bindReveal(root) {
  root.querySelectorAll('[data-reveal]').forEach((button) => {
    button.addEventListener('click', () => {
      const input = root.querySelector(`#${CSS.escape(button.dataset.reveal)}`);
      if (!input) return;
      const showing = input.type === 'text';
      input.type = showing ? 'password' : 'text';
      button.innerHTML = icon(showing ? 'eye' : 'eye-off', 18);
      button.setAttribute('aria-label', showing ? 'Tampilkan password' : 'Sembunyikan password');
    });
  });
}

function safeNext(next) {
  if (typeof next === 'string' && next.startsWith('/app') && !next.startsWith('//')) return next;
  return '/app';
}

/* =========================================================
   LOGIN
   ========================================================= */

export const loginPage = {
  title: () => 'Masuk · Absensi Digital SMA Trinitas',
  raw: true,

  async load() {
    let school = null;
    try {
      school = await api.get('/public/school');
      state.demoAccounts = school.demoAccounts || [];
      state.server = school.server;
    } catch {
      school = null;
    }
    return { school };
  },

  render(ctx, data) {
    const demo = data.school?.demoAccounts || [];
    return authShell({
      content: `
        <div class="auth-kicker">Selamat datang kembali</div>
        <h1 class="auth-title">Masuk ke akunmu</h1>
        <p class="auth-sub">Gunakan email dan password yang terdaftar. Setiap peran memiliki dasbor yang berbeda.</p>

        <form id="login-form" novalidate>
          ${errorBanner()}
          <div class="stack" style="gap:16px">
            <div class="field">
              <label for="login-email">Email</label>
              <input class="input" type="email" id="login-email" name="email" autocomplete="email" inputmode="email" placeholder="nama@email.com" required>
            </div>
            <div class="field">
              <label for="login-password">Password</label>
              <div class="input-group">
                <input class="input" type="password" id="login-password" name="password" autocomplete="current-password" placeholder="Masukkan password" required>
                ${revealButton('login-password')}
              </div>
            </div>
            <button class="btn btn-primary btn-lg btn-block" type="submit" id="login-submit">${icon('log-in', 18)} Masuk</button>
          </div>
        </form>

        ${
          demo.length
            ? `<div class="auth-divider">Akun demo</div>
               <div class="demo-box">
                 <div class="demo-box-title">${icon('sparkles', 15)} Coba tanpa mendaftar — klik untuk mengisi</div>
                 ${demo
                   .map(
                     (account) => `
                       <div class="demo-row">
                         <span class="muted">${esc(account.label)}</span>
                         <button class="copy-code" type="button" data-demo-email="${esc(account.email)}" data-demo-password="${esc(account.password)}" title="Isi form dengan akun demo">
                           ${esc(account.email)}
                         </button>
                       </div>
                     `
                   )
                   .join('')}
               </div>`
            : ''
        }

        <div class="auth-footer">
          Belum punya akun? <a href="#/daftar">Daftar sekarang</a>
        </div>
      `
    });
  },

  mount(ctx, data) {
    const form = document.querySelector('#login-form');
    if (!form) return;
    bindReveal(document);

    document.querySelectorAll('[data-demo-email]').forEach((button) => {
      button.addEventListener('click', () => {
        form.querySelector('#login-email').value = button.dataset.demoEmail;
        form.querySelector('#login-password').value = button.dataset.demoPassword;
        form.querySelector('#login-email').focus();
        toast('Akun demo terisi. Tekan Masuk untuk melanjutkan.', { type: 'info' });
      });
    });

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      clearFieldErrors(form);
      const submit = form.querySelector('#login-submit');
      const emailInput = form.querySelector('#login-email');
      const passwordInput = form.querySelector('#login-password');
      const email = emailInput.value.trim();
      const password = passwordInput.value;

      let invalid = false;
      if (!email) {
        setFieldError(emailInput, 'Email wajib diisi.');
        invalid = true;
      } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
        setFieldError(emailInput, 'Format email tidak valid.');
        invalid = true;
      }
      if (!password) {
        setFieldError(passwordInput, 'Password wajib diisi.');
        invalid = true;
      }
      if (invalid) return;

      setLoading(submit, true, 'Memeriksa…');
      try {
        const result = await api.post('/auth/login', { email, password });
        state.user = result.user;
        state.unread = 0;
        try {
          const me = await api.get('/auth/me');
          state.user = me.user;
          state.unread = me.unread;
        } catch {
          // abaikan; sesi tetap valid
        }
        toast(`Selamat datang, ${result.user.name.split(' ')[0]}!`, { type: 'success', title: 'Berhasil masuk' });
        ctx.navigate(safeNext(ctx.query.get('next')), { replace: true });
      } catch (error) {
        formError(form, error.message || 'Gagal masuk. Coba lagi.');
        if (error.status === 401) setFieldError(passwordInput, 'Email atau password salah.');
        setLoading(submit, false);
      }
    });
  }
};

/* =========================================================
   REGISTER
   ========================================================= */

export const registerPage = {
  title: () => 'Daftar Akun · Absensi Digital SMA Trinitas',
  raw: true,

  async load(ctx) {
    const requested = (ctx.query.get('role') || 'siswa').toLowerCase();
    const role = ROLE_OPTIONS.some((option) => option.value === requested) ? requested : 'siswa';
    let classes = [];
    try {
      const result = await api.get('/public/classes');
      classes = result.classes || [];
    } catch {
      classes = [];
    }
    return { role, classes };
  },

  render(ctx, data) {
    const { role, classes } = data;
    const kelasList = classes.map((item) => item.name);

    return authShell({
      backLabel: 'Kembali ke beranda',
      content: `
        <div class="auth-kicker">Buat akun baru</div>
        <h1 class="auth-title">Daftar sesuai peranmu</h1>
        <p class="auth-sub">Satu akun untuk satu orang. Pilih peran, lalu isi data yang diminta.</p>

        <form id="register-form" novalidate>
          ${errorBanner()}

          <div class="field" style="margin-bottom:16px">
            <span class="label">Saya mendaftar sebagai <span class="req">*</span></span>
            <div class="role-picker" role="radiogroup" aria-label="Pilih peran akun">
              ${ROLE_OPTIONS.map(
                (option) => `
                  <button class="role-option ${option.value === role ? 'is-active' : ''}" type="button" role="radio" aria-checked="${option.value === role}" data-role-option="${option.value}">
                    ${icon(option.icon, 20)}
                    <span>${esc(option.label)}</span>
                  </button>
                `
              ).join('')}
            </div>
          </div>

          <div class="stack" style="gap:16px">
            <div class="field">
              <label for="reg-name">Nama lengkap <span class="req">*</span></label>
              <input class="input" type="text" id="reg-name" autocomplete="name" placeholder="Contoh: Lionel Villarreal" required>
            </div>
            <div class="field">
              <label for="reg-email">Email <span class="req">*</span></label>
              <input class="input" type="email" id="reg-email" autocomplete="email" inputmode="email" placeholder="nama@email.com" required>
            </div>
            <div class="form-grid">
              <div class="field">
                <label for="reg-phone">Nomor telepon <span class="muted tiny">(opsional)</span></label>
                <input class="input" type="tel" id="reg-phone" autocomplete="tel" placeholder="08xx-xxxx-xxxx">
              </div>
              <div class="field" data-fields="siswa">
                <label for="reg-nis">NIS <span class="req">*</span></label>
                <input class="input" type="text" id="reg-nis" placeholder="Nomor induk siswa" autocomplete="off">
              </div>
              <div class="field" data-fields="siswa wali">
                <label for="reg-kelas">Kelas <span class="req">*</span></label>
                <input class="input" type="text" id="reg-kelas" list="kelas-options" placeholder="Contoh: XII-4" autocomplete="off">
                <datalist id="kelas-options">
                  ${kelasList.map((name) => `<option value="${esc(name)}"></option>`).join('')}
                </datalist>
              </div>
              <div class="field span-2" data-fields="ortu">
                <label for="reg-child-nis">NIS anak <span class="req">*</span></label>
                <input class="input" type="text" id="reg-child-nis" placeholder="NIS siswa yang sudah terdaftar" autocomplete="off">
                <span class="hint">Akun anak harus dibuat terlebih dahulu. NIS digunakan untuk menautkan akun orang tua.</span>
              </div>
              <div class="field span-2" data-fields="guru wali bk">
                <label for="reg-staff-code">Kode staf sekolah <span class="req">*</span></label>
                <input class="input" type="password" id="reg-staff-code" autocomplete="off" placeholder="Minta kode kepada admin sekolah">
                <span class="hint">Diperlukan untuk mencegah pendaftaran staf oleh orang yang tidak berwenang.</span>
              </div>
            </div>

            <div class="form-grid">
              <div class="field">
                <label for="reg-password">Password <span class="req">*</span></label>
                <div class="input-group">
                  <input class="input" type="password" id="reg-password" autocomplete="new-password" placeholder="Minimal 8 karakter" required>
                  ${revealButton('reg-password')}
                </div>
              </div>
              <div class="field">
                <label for="reg-confirm">Ulangi password <span class="req">*</span></label>
                <div class="input-group">
                  <input class="input" type="password" id="reg-confirm" autocomplete="new-password" placeholder="Ketik ulang password" required>
                  ${revealButton('reg-confirm')}
                </div>
              </div>
            </div>
            <p class="hint">Password minimal 8 karakter dan harus memuat huruf serta angka.</p>

            <button class="btn btn-primary btn-lg btn-block" type="submit" id="reg-submit">${icon('user-plus', 18)} Buat akun</button>
          </div>
        </form>

        <div class="auth-footer">
          Sudah punya akun? <a href="#/masuk">Masuk di sini</a>
        </div>
        <p class="hint center" style="margin-top:10px">Akun administrator hanya dibuat oleh sekolah melalui konfigurasi server.</p>
      `
    });
  },

  mount(ctx, data) {
    const form = document.querySelector('#register-form');
    if (!form) return;
    bindReveal(document);
    let role = data.role;

    const roleSections = [...form.querySelectorAll('[data-fields]')];
    const applyRole = (nextRole) => {
      role = nextRole;
      form.querySelectorAll('[data-role-option]').forEach((button) => {
        const active = button.dataset.roleOption === role;
        button.classList.toggle('is-active', active);
        button.setAttribute('aria-checked', String(active));
      });
      roleSections.forEach((section) => {
        const applies = section.dataset.fields.split(' ').includes(role);
        section.classList.toggle('hidden', !applies);
      });
    };

    applyRole(role);
    form.querySelectorAll('[data-role-option]').forEach((button) => {
      button.addEventListener('click', () => {
        applyRole(button.dataset.roleOption);
        clearFieldErrors(form);
      });
    });

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      clearFieldErrors(form);
      const submit = form.querySelector('#reg-submit');

      const nameInput = form.querySelector('#reg-name');
      const emailInput = form.querySelector('#reg-email');
      const phoneInput = form.querySelector('#reg-phone');
      const nisInput = form.querySelector('#reg-nis');
      const kelasInput = form.querySelector('#reg-kelas');
      const childInput = form.querySelector('#reg-child-nis');
      const staffInput = form.querySelector('#reg-staff-code');
      const passwordInput = form.querySelector('#reg-password');
      const confirmInput = form.querySelector('#reg-confirm');

      const payload = {
        name: nameInput.value.trim(),
        email: emailInput.value.trim(),
        phone: phoneInput.value.trim(),
        password: passwordInput.value,
        role
      };

      let invalid = false;
      if (payload.name.length < 2) {
        setFieldError(nameInput, 'Nama lengkap minimal 2 karakter.');
        invalid = true;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(payload.email)) {
        setFieldError(emailInput, 'Format email tidak valid.');
        invalid = true;
      }
      if (role === 'siswa') {
        payload.nis = nisInput.value.trim();
        payload.kelas = kelasInput.value.trim();
        if (!payload.nis) {
          setFieldError(nisInput, 'NIS wajib diisi.');
          invalid = true;
        }
        if (!payload.kelas) {
          setFieldError(kelasInput, 'Kelas wajib diisi.');
          invalid = true;
        }
      }
      if (role === 'ortu') {
        payload.childNis = childInput.value.trim();
        if (!payload.childNis) {
          setFieldError(childInput, 'NIS anak wajib diisi.');
          invalid = true;
        }
      }
      if (role === 'wali') {
        payload.kelas = kelasInput.value.trim();
        if (!payload.kelas) {
          setFieldError(kelasInput, 'Kelas yang diampu wajib diisi.');
          invalid = true;
        }
      }
      if (['guru', 'wali', 'bk'].includes(role)) {
        payload.staffCode = staffInput.value;
        if (!payload.staffCode) {
          setFieldError(staffInput, 'Kode staf wajib diisi.');
          invalid = true;
        }
      }
      if (payload.password.length < 8) {
        setFieldError(passwordInput, 'Password minimal 8 karakter.');
        invalid = true;
      } else if (!/[A-Za-z]/.test(payload.password) || !/\d/.test(payload.password)) {
        setFieldError(passwordInput, 'Password harus memuat huruf dan angka.');
        invalid = true;
      }
      if (payload.password !== confirmInput.value) {
        setFieldError(confirmInput, 'Ulangi password dengan benar.');
        invalid = true;
      }
      if (invalid) return;

      setLoading(submit, true, 'Membuat akun…');
      try {
        const result = await api.post('/auth/register', payload);
        state.user = result.user;
        state.unread = 0;
        toast(`Akun ${roleLabel(result.user.role).toLowerCase()} berhasil dibuat.`, {
          type: 'success',
          title: 'Selamat datang!'
        });
        ctx.navigate('/app', { replace: true });
      } catch (error) {
        formError(form, error.message || 'Pendaftaran gagal. Periksa kembali data kamu.');
        if (error.status === 409) {
          if (/email/i.test(error.message)) setFieldError(emailInput, error.message);
          else if (/NIS anak/i.test(error.message)) setFieldError(childInput, error.message);
          else if (/NIS/i.test(error.message)) setFieldError(nisInput, error.message);
        }
        if (error.status === 403) setFieldError(staffInput, error.message);
        setLoading(submit, false);
      }
    });
  }
};
