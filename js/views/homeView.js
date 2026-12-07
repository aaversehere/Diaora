import {
  addDaysISO,
  classifyGlucose,
  daysBetweenISO,
  evaluateFootRisk,
  formatDateID,
  toLocalDateISO
} from '../clinical.js';
import { EDUCATION_EPISODES } from '../data/educationData.js';
import { WEEKLY_TARGET_MINUTES } from '../data/physicalActivityData.js';
import { alarmService } from '../alarmService.js';
import { getPatientData, markMedicationTaken } from '../storage.js';
import { escapeHTML, showToast } from '../uiHelpers.js';

export function renderHomeView(container, { user, onNavigate, onDataChanged }) {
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

  const weekStart = addDaysISO(today, -6);
  const weeklyMinutes = (data.activityLogs || [])
    .filter((l) => l.date >= weekStart && l.date <= today)
    .reduce((sum, l) => sum + Number(l.durationMin || 0), 0);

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
      <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:12px; flex-wrap:wrap;">
        <div>
          <div class="muted-text" style="font-size:0.8rem;">Halo, Pejuang Sehat 👋</div>
          <h1 class="page-title" style="color:#fff; margin-top:2px;">${escapeHTML(user.name)}</h1>
          <span class="badge" style="background:rgba(255,255,255,0.2); color:#fff;">
            ${escapeHTML(user.diabetesType || 'Pasien Diabetes')}
          </span>
        </div>
        <button type="button" id="home-test-bell-btn" class="btn btn-sm" style="background:rgba(255,255,255,0.2); color:#fff;">
          🔔 Tes Lonceng
        </button>
      </div>
      <div class="muted-text" style="margin-top:12px; font-size:0.82rem;">
        Hari ini: <strong>${escapeHTML(formatDateID(today))}</strong> • ${pendingMeds.length} pengingat obat/insulin belum ditandai
      </div>
    </div>

    <!-- Top Summary Cards: 1 col on HP -> 2 cols on Tablet -> 3 cols on Laptop -->
    <div class="stats-grid">
      <!-- 1. Ringkasan Gula Darah -->
      <div class="card" style="display:flex; flex-direction:column; justify-content:space-between;">
        <div>
          <div class="card-title">
            <span>🩸 Gula Darah Terakhir</span>
            <button type="button" class="btn btn-secondary btn-sm" data-nav="glucose">+ Catat / Grafik</button>
          </div>
          ${
            latestGlucose
              ? `
            <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap;">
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
            <p class="muted-text" style="margin:0;">Belum ada catatan gula darah. Catat gula darah puasa atau sewaktu hari ini.</p>
          `
          }
        </div>
      </div>

      <!-- 2. Pengingat Insulin & Obat -->
      <div class="card" style="display:flex; flex-direction:column; justify-content:space-between;">
        <div>
          <div class="card-title">
            <span>🔔 Insulin &amp; Obat</span>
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
      </div>

      <!-- 3. Pengingat Kontrol 2 Minggu -->
      <div class="card" style="display:flex; flex-direction:column; justify-content:space-between;">
        <div>
          <div class="card-title">
            <span>🏥 Kontrol 2 Minggu</span>
            <span class="badge ${controlBadgeClass}">${escapeHTML(controlBadgeText)}</span>
          </div>
          <div class="muted-text">
            Jadwal berikutnya: <strong>${escapeHTML(formatDateID(sched.nextControlDate))}</strong><br/>
            Lokasi: ${escapeHTML(sched.facility || '-')}
          </div>
        </div>
        <div style="margin-top:12px;">
          <button type="button" class="btn btn-outline btn-sm btn-block" data-nav="reminders">Lihat Detail &amp; Kelola Kontrol</button>
        </div>
      </div>
    </div>

    <!-- Bottom Cards: Perawatan Kaki, Aktivitas Fisik, & Video Edukasi (3 cols on Laptop) -->
    <div class="stats-grid" style="margin-bottom:0;">
      <div class="card" style="margin-bottom:0; display:flex; flex-direction:column; justify-content:space-between;">
        <div>
          <div class="card-title">
            <span>🦶 Perawatan Kaki</span>
            ${
              todayFoot
                ? `<span class="badge ${footRisk.badgeClass}">${
                    footRisk.level === 'normal' ? 'Kondisi Aman' : footRisk.level === 'danger' ? 'Ada Tanda Bahaya' : 'Perlu Pantau'
                  }</span>`
                : `<span class="badge badge-warn">Belum Dicek</span>`
            }
          </div>
          <p class="muted-text" style="margin:0 0 12px;">
            ${todayFoot ? 'Checklist inspeksi kaki harian sudah diisi hari ini.' : 'Lakukan inspeksi telapak, punggung kaki, dan sela jari setiap hari.'}
          </p>
        </div>
        <button type="button" class="btn btn-secondary btn-sm btn-block" data-nav="footcare">Buka Checklist Kaki</button>
      </div>

      <div class="card" style="margin-bottom:0; display:flex; flex-direction:column; justify-content:space-between;">
        <div>
          <div class="card-title">
            <span>🏃 Aktivitas Fisik</span>
            <span class="badge ${weeklyMinutes >= WEEKLY_TARGET_MINUTES ? 'badge-normal' : 'badge-low'}">${weeklyMinutes}/${WEEKLY_TARGET_MINUTES} mnt</span>
          </div>
          <p class="muted-text" style="margin:0 0 12px;">
            Poster Jalan Kaki Sehat, Video Senam Diabetes, &amp; catatan latihan mingguan Anda.
          </p>
        </div>
        <button type="button" class="btn btn-secondary btn-sm btn-block" data-nav="activity">Buka Aktivitas Fisik</button>
      </div>

      <div class="card" style="margin-bottom:0; display:flex; flex-direction:column; justify-content:space-between;">
        <div>
          <div class="card-title">
            <span>🎬 Video Edukasi</span>
            <span class="badge badge-low">${watchedCount}/${totalEpisodes} Episode</span>
          </div>
          <p class="muted-text" style="margin:0 0 12px;">
            Materi praktis Diet Diabetes (3 eps), Perawatan Kaki (3 eps), dan Penggunaan Insulin (2 eps).
          </p>
        </div>
        <button type="button" class="btn btn-secondary btn-sm btn-block" data-nav="education">Tonton Video Edukasi</button>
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
      if (onDataChanged) onDataChanged();
      showToast('Jadwal insulin/obat hari ini ditandai selesai.');
      renderHomeView(container, { user, onNavigate, onDataChanged });
    });
  });
}
