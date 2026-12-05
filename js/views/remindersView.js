import {
  addDaysISO,
  currentTimeHHMM,
  daysBetweenISO,
  formatDateID,
  toLocalDateISO
} from '../clinical.js';
import { alarmService } from '../alarmService.js';
import {
  addMedicationReminder,
  completeControlVisit,
  deleteMedicationReminder,
  getPatientData,
  markMedicationTaken,
  toggleMedicationActive,
  updateControlSchedule
} from '../storage.js';
import { escapeHTML, showToast } from '../uiHelpers.js';

export function renderRemindersView(container, { user, onDataChanged }) {
  const render = () => {
    const today = toLocalDateISO();
    const nowTime = currentTimeHHMM();
    const data = getPatientData(user.id);
    const meds = data.medReminders || [];
    const sched = data.controlSchedule || {};
    const diff = sched.nextControlDate ? daysBetweenISO(today, sched.nextControlDate) : null;

    const notifPermission = 'Notification' in window ? Notification.permission : 'unsupported';

    container.innerHTML = `
      <h1 class="page-title">Pengingat &amp; Jadwal</h1>
      <p class="page-subtitle">Atur jam lonceng insulin/obat harian serta jadwal kontrol rutin setiap 2 minggu.</p>

      <!-- Bell Control Card -->
      <div class="card" style="background:linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%); border-color:#fcd34d;">
        <div class="card-title">
          <span>🔔 Status Lonceng Pengingat</span>
          <span class="badge badge-warn">Jam Kini: ${escapeHTML(nowTime)}</span>
        </div>
        <p class="muted-text" style="margin-top:0; margin-bottom:10px; color:#78350f;">
          Saat jam pengingat tiba, ikon lonceng akan bergetar dan suara lonceng berdering otomatis selama aplikasi terbuka.
        </p>
        <div class="grid-2" style="max-width:460px;">
          <button type="button" id="test-bell-btn" class="btn btn-primary btn-sm">
            🔔 Tes Lonceng Berdering
          </button>
          <button type="button" id="enable-notif-btn" class="btn btn-outline btn-sm">
            ${notifPermission === 'granted' ? '✓ Notifikasi Aktif' : 'Aktifkan Notifikasi'}
          </button>
        </div>
      </div>

      <!-- Adaptive 2-Column Split on Laptop: Daily Meds (Left) + 2-Week Control (Right) -->
      <div class="split-layout equal">
        <div class="col-stack">
          <div class="card">
            <div class="card-title">
              <span>💉 Jadwal Insulin &amp; Obat Harian (${meds.length})</span>
            </div>

            ${
              meds.length === 0
                ? `<p class="muted-text">Belum ada jadwal. Tambahkan jadwal insulin atau obat di form bawah.</p>`
                : `
              <div class="item-list" style="margin-bottom:14px;">
                ${meds
                  .map((rem) => {
                    const takenToday = (rem.takenDates || []).includes(today);
                    const isDueNow = rem.active && !takenToday && rem.time === nowTime;
                    return `
                      <div class="list-row ${isDueNow ? 'is-ringing-row' : ''}">
                        <div style="flex:1;">
                          <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                            <span class="${isDueNow ? 'bell-ringing-icon' : ''}" aria-hidden="true">🔔</span>
                            <strong>${escapeHTML(rem.time)}</strong>
                            <span class="badge ${rem.category === 'insulin' ? 'badge-low' : 'badge-neutral'}">
                              ${rem.category === 'insulin' ? 'Insulin' : 'Obat'}
                            </span>
                            ${takenToday ? '<span class="badge badge-normal">✓ Selesai Hari Ini</span>' : ''}
                          </div>
                          <div style="margin-top:4px; font-weight:600;">${escapeHTML(rem.name)}</div>
                          <div class="muted-text">Dosis: ${escapeHTML(rem.dose)}</div>
                          <div style="display:flex; gap:6px; margin-top:8px; flex-wrap:wrap;">
                            ${
                              !takenToday && rem.active
                                ? `<button type="button" class="btn btn-primary btn-sm" data-mark-taken="${escapeHTML(rem.id)}">✓ Sudah Diminum/Suntik</button>`
                                : ''
                            }
                            <button type="button" class="btn btn-ghost btn-sm" data-del-med="${escapeHTML(rem.id)}">Hapus</button>
                          </div>
                        </div>
                        <label class="switch" title="Aktifkan/Nonaktifkan pengingat">
                          <input type="checkbox" ${rem.active ? 'checked' : ''} data-toggle-med="${escapeHTML(rem.id)}" />
                          <span class="slider"></span>
                        </label>
                      </div>
                    `;
                  })
                  .join('')}
              </div>
            `
            }

            <form id="add-med-form" style="border-top:1px solid var(--border); padding-top:12px;">
              <div class="card-title" style="font-size:0.9rem;">+ Tambah Pengingat Harian</div>
              <div class="grid-2">
                <div class="form-group">
                  <label class="form-label" for="med-cat">Kategori</label>
                  <select id="med-cat" name="category" class="form-control">
                    <option value="insulin">Insulin</option>
                    <option value="obat">Obat Minum</option>
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label" for="med-time">Jam Lonceng</label>
                  <input id="med-time" name="time" type="time" value="${nowTime}" required class="form-control" />
                </div>
              </div>
              <div class="grid-2">
                <div class="form-group">
                  <label class="form-label" for="med-name">Nama Insulin / Obat</label>
                  <input id="med-name" name="name" type="text" required class="form-control" placeholder="Misal: Insulin Novorapid" />
                </div>
                <div class="form-group">
                  <label class="form-label" for="med-dose">Dosis</label>
                  <input id="med-dose" name="dose" type="text" required class="form-control" placeholder="Misal: 8 Unit / 1 Tablet" />
                </div>
              </div>
              <button type="submit" class="btn btn-secondary btn-block">Simpan Jadwal Pengingat</button>
            </form>
          </div>
        </div>

        <div class="col-stack">
          <div class="card">
            <div class="card-title">
              <span>🏥 Pengingat Kontrol Setiap 2 Minggu</span>
              <span class="badge ${
                diff === null ? 'badge-neutral' : diff <= 0 ? 'badge-danger' : diff <= 2 ? 'badge-warn' : 'badge-normal'
              }">
                ${
                  diff === null
                    ? 'Belum Diatur'
                    : diff < 0
                    ? `Terlewat ${Math.abs(diff)} Hari`
                    : diff === 0
                    ? 'Hari Ini!'
                    : `H-${diff} Hari`
                }
              </span>
            </div>

            <div class="alert-box alert-info" style="margin-bottom:12px;">
              <div>Kontrol Terakhir: <strong>${escapeHTML(formatDateID(sched.lastControlDate))}</strong></div>
              <div>Kontrol Berikutnya (+14 hari): <strong>${escapeHTML(formatDateID(sched.nextControlDate))}</strong></div>
              <div>Jam Lonceng Pengingat (H-1 &amp; Hari-H): <strong>${escapeHTML(sched.reminderTime || '08:00')}</strong></div>
            </div>

            <button type="button" id="complete-control-btn" class="btn btn-primary btn-block" style="margin-bottom:14px;">
              ✓ Tandai Sudah Kontrol Hari Ini (Jadwalkan +2 Minggu)
            </button>

            <form id="control-form" style="border-top:1px solid var(--border); padding-top:12px;">
              <div class="grid-2">
                <div class="form-group">
                  <label class="form-label" for="ctrl-last">Tanggal Kontrol Terakhir</label>
                  <input id="ctrl-last" name="lastControlDate" type="date" value="${escapeHTML(sched.lastControlDate || today)}" class="form-control" />
                </div>
                <div class="form-group">
                  <label class="form-label" for="ctrl-time">Jam Pengingat</label>
                  <input id="ctrl-time" name="reminderTime" type="time" value="${escapeHTML(sched.reminderTime || '08:00')}" class="form-control" />
                </div>
              </div>
              <div class="grid-2">
                <div class="form-group">
                  <label class="form-label" for="ctrl-facility">Faskes / Klinik</label>
                  <input id="ctrl-facility" name="facility" type="text" value="${escapeHTML(sched.facility || '')}" class="form-control" />
                </div>
                <div class="form-group">
                  <label class="form-label" for="ctrl-doctor">Dokter / Nakes</label>
                  <input id="ctrl-doctor" name="doctorName" type="text" value="${escapeHTML(sched.doctorName || '')}" class="form-control" />
                </div>
              </div>
              <div class="form-group">
                <label class="form-label" for="ctrl-notes">Catatan Kontrol</label>
                <input id="ctrl-notes" name="notes" type="text" value="${escapeHTML(sched.notes || '')}" class="form-control" />
              </div>
              <button type="submit" class="btn btn-outline btn-block">Perbarui Jadwal Kontrol 2 Minggu</button>
            </form>
          </div>
        </div>
      </div>
    `;

    container.querySelector('#test-bell-btn')?.addEventListener('click', () => {
      alarmService.triggerTestBell();
    });

    container.querySelector('#enable-notif-btn')?.addEventListener('click', async () => {
      const res = await alarmService.requestNotificationPermission();
      if (res === 'granted') showToast('Notifikasi browser diaktifkan.');
      else if (res === 'denied') showToast('Izin notifikasi ditolak browser. Lonceng dalam aplikasi tetap aktif.');
      else showToast('Gunakan tombol Tes Lonceng untuk memverifikasi bunyi alarm.');
      render();
    });

    container.querySelector('#add-med-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      addMedicationReminder(user.id, {
        category: String(fd.get('category') || 'obat'),
        time: String(fd.get('time') || '07:00'),
        name: String(fd.get('name') || ''),
        dose: String(fd.get('dose') || '')
      });
      alarmService.ensureAudioContext();
      if (onDataChanged) onDataChanged();
      showToast('Jadwal pengingat lonceng ditambahkan!');
      render();
    });

    container.querySelectorAll('[data-toggle-med]').forEach((chk) => {
      chk.addEventListener('change', () => {
        toggleMedicationActive(user.id, chk.dataset.toggleMed);
        if (onDataChanged) onDataChanged();
        render();
      });
    });

    container.querySelectorAll('[data-mark-taken]').forEach((btn) => {
      btn.addEventListener('click', () => {
        markMedicationTaken(user.id, btn.dataset.markTaken, today);
        if (onDataChanged) onDataChanged();
        showToast('Dosis hari ini dicatat selesai.');
        render();
      });
    });

    container.querySelectorAll('[data-del-med]').forEach((btn) => {
      btn.addEventListener('click', () => {
        deleteMedicationReminder(user.id, btn.dataset.delMed);
        if (onDataChanged) onDataChanged();
        showToast('Jadwal dihapus.');
        render();
      });
    });

    container.querySelector('#complete-control-btn')?.addEventListener('click', () => {
      const updated = completeControlVisit(user.id, today);
      showToast(`Kontrol selesai! Jadwal berikutnya: ${formatDateID(updated.nextControlDate)}`);
      render();
    });

    container.querySelector('#control-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const lastDate = String(fd.get('lastControlDate') || today);
      updateControlSchedule(user.id, {
        lastControlDate: lastDate,
        nextControlDate: addDaysISO(lastDate, 14),
        reminderTime: String(fd.get('reminderTime') || '08:00'),
        facility: String(fd.get('facility') || ''),
        doctorName: String(fd.get('doctorName') || ''),
        notes: String(fd.get('notes') || '')
      });
      showToast('Jadwal kontrol rutin 2 minggu diperbarui.');
      render();
    });
  };

  render();
}
