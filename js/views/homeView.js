import {
  classifyGlucose,
  daysBetweenISO,
  evaluateFootRisk,
  formatDateID,
  toLocalDateISO
} from '../clinical.js';
import { EDUCATION_EPISODES } from '../data/educationData.js';
import { alarmService } from '../alarmService.js';
import { getPatientData, markMedicationTaken } from '../storage.js';
import { escapeHTML, showToast } from '../uiHelpers.js';

export function renderHomeView(container, { user, onNavigate }) {
  const today = toLocalDateISO();
  const data = getPatientData(user.id);

  const latestGlucose = data.glucoseLogs[0] || null;
  const glucoseInfo = latestGlucose ? classifyGlucose(latestGlucose.value, latestGlucose.type) : null;

  const activeMeds = (data.medReminders || []).filter((r) => r.active);
  const pendingMeds = activeMeds.filter((r) => !(r.takenDates || []).includes(today));
  const nextMed = pendingMeds[0] || activeMeds[0] || null;

  const sched = data.controlSchedule || {};
  const controlDiff = sched.nextControlDate ? daysBetweenISO(today, sched.nextControlDate) : null;

  const todayFoot = data.footCareLogs ? data.footCareLogs[today] : null;
  const footRisk = todayFoot ? evaluateFootRisk(todayFoot) : null;

  const watchedCount = (data.watchedEpisodes || []).length;
  const totalEpisodes = EDUCATION_EPISODES.length;

  let controlBadgeText = 'Belum Diatur';
  let controlBadgeClass = 'badge-neutral';
  if (controlDiff !== null) {
    if (controlDiff < 0) {
      controlBadgeText = `Terlewat ${Math.abs(controlDiff)} hari`;
      controlBadgeClass = 'badge-danger';
    } else if (controlDiff === 0) {
      controlBadgeText = 'Hari Ini Kontrol!';
      controlBadgeClass = 'badge-danger';
    } else if (controlDiff <= 2) {
      controlBadgeText = `H-${controlDiff} Menjelang Kontrol`;
      controlBadgeClass = 'badge-warn';
    } else {
      controlBadgeText = `H-${controlDiff} (Tiap 2 Minggu)`;
      controlBadgeClass = 'badge-normal';
    }
  }

  container.innerHTML = `
    <div class="card card-hero">
      <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px;">
        <div>
          <div class="muted-text" style="font-size:0.78rem;">Halo, Pejuang Sehat 👋</div>
          <h1 class="page-title" style="color:#fff; margin-top:2px;">${escapeHTML(user.name)}</h1>
          <span class="badge" style="background:rgba(255,255,255,0.2); color:#fff;">
            ${escapeHTML(user.diabetesType || 'Pasien Diabetes')}
          </span>
        </div>
        <button type="button" id="home-test-bell-btn" class="btn btn-sm" style="background:rgba(255,255,255,0.2); color:#fff;">
          🔔 Tes Lonceng
        </button>
      </div>
      <div class="muted-text" style="margin-top:12px; font-size:0.8rem;">
        Hari ini: <strong>${escapeHTML(formatDateID(today))}</strong> • ${pendingMeds.length} pengingat obat/insulin belum ditandai
      </div>
    </div>

    <!-- 1. Ringkasan Gula Darah -->
    <div class="card">
      <div class="card-title">
        <span>🩸 Gula Darah Terakhir</span>
        <button type="button" class="btn btn-secondary btn-sm" data-nav="glucose">+ Catat / Grafik</button>
      </div>
      ${
        latestGlucose
          ? `
        <div style="display:flex; align-items:center; justify-content:space-between; gap:10px;">
          <div>
            <div class="metric-big">${latestGlucose.value} <span style="font-size:0.85rem; font-weight:600; color:var(--text-secondary);">mg/dL</span></div>
            <div class="muted-text" style="margin-top:4px;">
              Jenis: <strong>${latestGlucose.type === 'puasa' ? 'Puasa' : 'Sewaktu'}</strong> • ${escapeHTML(formatDateID(latestGlucose.date))} (${escapeHTML(latestGlucose.time)})
            </div>
          </div>
          <span class="badge ${glucoseInfo.badgeClass}">${escapeHTML(glucoseInfo.label)}</span>
        </div>
      `
          : `
        <p class="muted-text" style="margin:0;">Belum ada catatan gula darah. Catat gula darah puasa atau sewaktu hari ini untuk melihat grafik harian.</p>
      `
      }
    </div>

    <!-- 2. Pengingat Insulin & Obat -->
    <div class="card">
      <div class="card-title">
        <span>🔔 Pengingat Insulin &amp; Obat</span>
        <button type="button" class="btn btn-outline btn-sm" data-nav="reminders">Atur Jadwal</button>
      </div>
      ${
        nextMed
          ? `
        <div class="list-row">
          <div>
            <strong>${escapeHTML(nextMed.name)}</strong>
            <div class="muted-text">${nextMed.category === 'insulin' ? 'Insulin' : 'Obat Oral'} • ${escapeHTML(nextMed.dose)} • Pukul <strong>${escapeHTML(nextMed.time)}</strong></div>
          </div>
          ${
            (nextMed.takenDates || []).includes(today)
              ? `<span class="badge badge-normal">✓ Selesai</span>`
              : `<button type="button" class="btn btn-primary btn-sm" data-take-med="${escapeHTML(nextMed.id)}">Tandai</button>`
          }
        </div>
      `
          : `<p class="muted-text" style="margin:0;">Belum ada jadwal aktif. Tambahkan jam pengingat agar lonceng berdering otomatis.</p>`
      }
    </div>

    <!-- 3. Pengingat Kontrol 2 Minggu -->
    <div class="card">
      <div class="card-title">
        <span>🏥 Kontrol Rutin (2 Minggu)</span>
        <span class="badge ${controlBadgeClass}">${escapeHTML(controlBadgeText)}</span>
      </div>
      <div class="muted-text">
        Jadwal berikutnya: <strong>${escapeHTML(formatDateID(sched.nextControlDate))}</strong><br/>
        Lokasi: ${escapeHTML(sched.facility || '-')}
      </div>
      <div style="margin-top:10px;">
        <button type="button" class="btn btn-outline btn-sm btn-block" data-nav="reminders">Lihat Detail &amp; Kelola Kontrol</button>
      </div>
    </div>

    <!-- 4. Perawatan Kaki Harian & Video Edukasi -->
    <div class="grid-2">
      <div class="card" style="margin-bottom:0;">
        <div class="card-title" style="font-size:0.9rem;">🦶 Kaki Hari Ini</div>
        ${
          todayFoot
            ? `<span class="badge ${footRisk.badgeClass}" style="margin-bottom:8px;">${
                footRisk.level === 'normal' ? 'Kondisi Aman' : footRisk.level === 'danger' ? 'Ada Tanda Bahaya' : 'Perlu Pantau'
              }</span>`
            : `<span class="badge badge-warn" style="margin-bottom:8px;">Belum Dicek</span>`
        }
        <div class="muted-text" style="font-size:0.76rem; margin-bottom:10px;">
          ${todayFoot ? 'Checklist harian sudah diisi.' : 'Lakukan inspeksi kaki harian.'}
        </div>
        <button type="button" class="btn btn-secondary btn-sm btn-block" data-nav="footcare">Isi Checklist</button>
      </div>

      <div class="card" style="margin-bottom:0;">
        <div class="card-title" style="font-size:0.9rem;">🎬 Video Edukasi</div>
        <span class="badge badge-low" style="margin-bottom:8px;">${watchedCount}/${totalEpisodes} Episode</span>
        <div class="muted-text" style="font-size:0.76rem; margin-bottom:10px;">
          Diet (2), Kaki (3), Insulin (2)
        </div>
        <button type="button" class="btn btn-secondary btn-sm btn-block" data-nav="education">Tonton Video</button>
      </div>
    </div>
  `;

  container.querySelectorAll('[data-nav]').forEach((btn) => {
    btn.addEventListener('click', () => onNavigate(btn.dataset.nav));
  });

  container.querySelector('#home-test-bell-btn')?.addEventListener('click', () => {
    alarmService.triggerTestBell();
  });

  container.querySelectorAll('[data-take-med]').forEach((btn) => {
    btn.addEventListener('click', () => {
      markMedicationTaken(user.id, btn.dataset.takeMed, today);
      showToast('Jadwal insulin/obat hari ini ditandai selesai.');
      renderHomeView(container, { user, onNavigate });
    });
  });
}
