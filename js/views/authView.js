import { loginUser, registerUser } from '../storage.js';
import { escapeHTML, showToast } from '../uiHelpers.js';

export function renderAuthView(container, { initialMode = 'login', initialRole = 'pasien', onAuthSuccess }) {
  let mode = initialMode; // 'login' | 'register'
  let role = initialRole; // 'pasien' | 'nakes'
  let errorMsg = '';

  const render = () => {
    container.innerHTML = `
      <div class="auth-hero">
        <img src="./assets/icon.svg" alt="Logo Diaora" class="auth-logo" />
        <h1 class="page-title">Diaora</h1>
        <p class="page-subtitle">Pemantauan Diabetes Mellitus untuk Pasien &amp; Tenaga Kesehatan</p>
      </div>

      <div class="card">
        <div class="segmented" role="tablist" aria-label="Pilih mode masuk atau daftar">
          <button type="button" class="seg-btn ${mode === 'login' ? 'active' : ''}" data-mode="login">
            Masuk (Login)
          </button>
          <button type="button" class="seg-btn ${mode === 'register' ? 'active' : ''}" data-mode="register">
            Daftar Akun
          </button>
        </div>

        <label class="form-label">Pilih Peran Pengguna</label>
        <div class="role-selector">
          <button type="button" class="role-card ${role === 'pasien' ? 'active' : ''}" data-role="pasien">
            <span class="role-card-icon" aria-hidden="true">🩺</span>
            <span class="role-card-title">Pasien</span>
            <span class="role-card-desc">Pantau gula, obat, kaki &amp; video</span>
          </button>
          <button type="button" class="role-card ${role === 'nakes' ? 'active' : ''}" data-role="nakes">
            <span class="role-card-icon" aria-hidden="true">👩‍⚕️</span>
            <span class="role-card-title">Nakes</span>
            <span class="role-card-desc">Pantau grafik &amp; kaki pasien</span>
          </button>
        </div>

        ${errorMsg ? `<div class="form-error" role="alert">${escapeHTML(errorMsg)}</div>` : ''}

        <form id="auth-form" novalidate>
          ${
            mode === 'register'
              ? `
            <div class="form-group">
              <label class="form-label" for="auth-name">${role === 'nakes' ? 'Nama Lengkap &amp; Gelar' : 'Nama Lengkap'}</label>
              <input id="auth-name" name="name" type="text" class="form-control" required
                placeholder="${role === 'nakes' ? 'Contoh: Ns. Rina Kusuma, S.Kep' : 'Contoh: Ibu Siti Aminah'}" />
            </div>
          `
              : ''
          }

          <div class="form-group">
            <label class="form-label" for="auth-identifier">Email atau Nomor HP</label>
            <input id="auth-identifier" name="identifier" type="text" class="form-control" required
              placeholder="${role === 'nakes' ? 'nakes@diaora.id' : 'siti@diaora.id atau 0812...'}" />
          </div>

          ${
            mode === 'register' && role === 'pasien'
              ? `
            <div class="grid-2">
              <div class="form-group">
                <label class="form-label" for="auth-birth">Tanggal Lahir</label>
                <input id="auth-birth" name="birthDate" type="date" class="form-control" />
              </div>
              <div class="form-group">
                <label class="form-label" for="auth-dm-type">Tipe Diabetes</label>
                <select id="auth-dm-type" name="diabetesType" class="form-control">
                  <option value="Diabetes Tipe 2">Diabetes Tipe 2</option>
                  <option value="Diabetes Tipe 1">Diabetes Tipe 1</option>
                  <option value="Diabetes Gestasional">Diabetes Gestasional</option>
                  <option value="Pra-Diabetes">Pra-Diabetes</option>
                </select>
              </div>
            </div>
          `
              : ''
          }

          ${
            mode === 'register' && role === 'nakes'
              ? `
            <div class="grid-2">
              <div class="form-group">
                <label class="form-label" for="auth-profession">Profesi</label>
                <select id="auth-profession" name="profession" class="form-control">
                  <option value="Perawat Edukator Diabetes">Perawat Edukator</option>
                  <option value="Dokter">Dokter</option>
                  <option value="Ahli Gizi">Ahli Gizi</option>
                  <option value="Tenaga Kesehatan">Nakes Lainnya</option>
                </select>
              </div>
              <div class="form-group">
                <label class="form-label" for="auth-facility">Fasilitas Kesehatan</label>
                <input id="auth-facility" name="facility" type="text" class="form-control"
                  placeholder="Puskesmas / Klinik / RS" />
              </div>
            </div>
          `
              : ''
          }

          <div class="form-group">
            <label class="form-label" for="auth-password">Kata Sandi</label>
            <div class="input-with-action">
              <input id="auth-password" name="password" type="password" class="form-control" required
                placeholder="Minimal 6 karakter" />
              <button type="button" class="input-action-btn" data-toggle-pass="auth-password">Lihat</button>
            </div>
          </div>

          ${
            mode === 'register'
              ? `
            <div class="form-group">
              <label class="form-label" for="auth-password2">Konfirmasi Kata Sandi</label>
              <div class="input-with-action">
                <input id="auth-password2" name="password2" type="password" class="form-control" required
                  placeholder="Ulangi kata sandi" />
                <button type="button" class="input-action-btn" data-toggle-pass="auth-password2">Lihat</button>
              </div>
            </div>
          `
              : ''
          }

          <button type="submit" class="btn btn-primary btn-block">
            ${
              mode === 'login'
                ? `Masuk sebagai ${role === 'nakes' ? 'Nakes' : 'Pasien'}`
                : `Daftar sebagai ${role === 'nakes' ? 'Nakes' : 'Pasien'}`
            }
          </button>
        </form>
      </div>

      <div class="card">
        <div class="card-title">Coba Cepat (Akun Demo)</div>
        <p class="muted-text" style="margin-top:0; margin-bottom:10px;">
          Gunakan akun contoh untuk langsung melihat data Pasien maupun Portal Pemantauan Nakes:
        </p>
        <div class="grid-2">
          <button type="button" id="demo-pasien-btn" class="btn btn-secondary btn-sm">
            🩺 Demo Pasien
          </button>
          <button type="button" id="demo-nakes-btn" class="btn btn-outline btn-sm">
            👩‍⚕️ Demo Nakes
          </button>
        </div>
      </div>
    `;

    // Mode switch
    container.querySelectorAll('[data-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        mode = btn.dataset.mode;
        errorMsg = '';
        render();
      });
    });

    // Role switch
    container.querySelectorAll('[data-role]').forEach((btn) => {
      btn.addEventListener('click', () => {
        role = btn.dataset.role;
        errorMsg = '';
        render();
      });
    });

    // Password visibility toggle
    container.querySelectorAll('[data-toggle-pass]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const input = container.querySelector(`#${btn.dataset.togglePass}`);
        if (!input) return;
        const isPass = input.type === 'password';
        input.type = isPass ? 'text' : 'password';
        btn.textContent = isPass ? 'Tutup' : 'Lihat';
      });
    });

    // Demo login buttons
    container.querySelector('#demo-pasien-btn')?.addEventListener('click', async () => {
      try {
        const user = await loginUser({ role: 'pasien', identifier: 'siti@diaora.id', password: '123456' });
        showToast(`Selamat datang, ${user.name}`);
        onAuthSuccess(user);
      } catch (err) {
        errorMsg = err.message;
        render();
      }
    });

    container.querySelector('#demo-nakes-btn')?.addEventListener('click', async () => {
      try {
        const user = await loginUser({ role: 'nakes', identifier: 'nakes@diaora.id', password: '123456' });
        showToast(`Selamat datang, ${user.name}`);
        onAuthSuccess(user);
      } catch (err) {
        errorMsg = err.message;
        render();
      }
    });

    // Form submit
    container.querySelector('#auth-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const identifier = String(fd.get('identifier') || '').trim();
      const password = String(fd.get('password') || '');

      if (!identifier || !password) {
        errorMsg = 'Email/Nomor HP dan kata sandi wajib diisi.';
        render();
        return;
      }

      if (mode === 'register') {
        const name = String(fd.get('name') || '').trim();
        const password2 = String(fd.get('password2') || '');
        if (!name) {
          errorMsg = 'Nama lengkap wajib diisi.';
          render();
          return;
        }
        if (password.length < 6) {
          errorMsg = 'Kata sandi minimal 6 karakter.';
          render();
          return;
        }
        if (password !== password2) {
          errorMsg = 'Konfirmasi kata sandi tidak cocok.';
          render();
          return;
        }

        try {
          const user = await registerUser({
            role,
            name,
            identifier,
            password,
            birthDate: String(fd.get('birthDate') || ''),
            diabetesType: String(fd.get('diabetesType') || 'Diabetes Tipe 2'),
            profession: String(fd.get('profession') || 'Tenaga Kesehatan'),
            facility: String(fd.get('facility') || '')
          });
          showToast(`Pendaftaran berhasil! Halo, ${user.name}`);
          onAuthSuccess(user);
        } catch (err) {
          errorMsg = err.message;
          render();
        }
      } else {
        try {
          const user = await loginUser({ role, identifier, password });
          showToast(`Berhasil masuk sebagai ${user.name}`);
          onAuthSuccess(user);
        } catch (err) {
          errorMsg = err.message;
          render();
        }
      }
    });
  };

  render();
}
