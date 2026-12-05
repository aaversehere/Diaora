import { classifyGlucose, currentTimeHHMM, formatDateID, toLocalDateISO } from '../clinical.js';
import { renderDailyGlucoseChart } from '../components/glucoseChart.js';
import { addGlucoseLog, deleteGlucoseLog, getPatientData } from '../storage.js';
import { escapeHTML, showToast } from '../uiHelpers.js';

export function renderGlucoseView(container, { user }) {
  let chartDays = 7;
  let historyFilter = 'all'; // 'all' | 'puasa' | 'sewaktu'
  let latestFeedback = null;

  const redrawChart = () => {
    const canvas = container.querySelector('#patient-glucose-canvas');
    if (!canvas) return;
    const data = getPatientData(user.id);
    renderDailyGlucoseChart(canvas, data.glucoseLogs || [], chartDays);
  };

  const render = () => {
    const today = toLocalDateISO();
    const nowTime = currentTimeHHMM();
    const data = getPatientData(user.id);
    const logs = data.glucoseLogs || [];

    const filteredLogs =
      historyFilter === 'all' ? logs : logs.filter((l) => l.type === historyFilter);

    container.innerHTML = `
      <h1 class="page-title">Pencatatan Gula Darah</h1>
      <p class="page-subtitle">Catat gula darah sewaktu maupun puasa untuk memantau grafik harian Anda.</p>

      ${
        latestFeedback
          ? `
        <div class="alert-box ${
          latestFeedback.code === 'normal'
            ? 'alert-normal'
            : latestFeedback.code === 'danger'
            ? 'alert-danger'
            : 'alert-warn'
        }">
          <strong>${escapeHTML(latestFeedback.label)}</strong><br/>
          ${escapeHTML(latestFeedback.advice)}
        </div>
      `
          : ''
      }

      <div class="split-layout">
        <!-- Left Column: Input Form -->
        <div class="col-stack">
          <div class="card">
            <div class="card-title">📝 Tambah Catatan Baru</div>
            <form id="glucose-form">
              <div class="grid-2">
                <div class="form-group">
                  <label class="form-label" for="gl-type">Jenis Pemeriksaan</label>
                  <select id="gl-type" name="type" class="form-control">
                    <option value="sewaktu">Gula Darah Sewaktu</option>
                    <option value="puasa">Gula Darah Puasa</option>
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label" for="gl-value">Kadar Gula (mg/dL)</label>
                  <input id="gl-value" name="value" type="number" min="20" max="600" required class="form-control" placeholder="Contoh: 115" />
                </div>
              </div>

              <div class="grid-2">
                <div class="form-group">
                  <label class="form-label" for="gl-date">Tanggal</label>
                  <input id="gl-date" name="date" type="date" value="${today}" required class="form-control" />
                </div>
                <div class="form-group">
                  <label class="form-label" for="gl-time">Jam</label>
                  <input id="gl-time" name="time" type="time" value="${nowTime}" required class="form-control" />
                </div>
              </div>

              <div class="form-group">
                <label class="form-label" for="gl-note">Catatan (opsional)</label>
                <input id="gl-note" name="note" type="text" class="form-control" placeholder="Misal: sebelum sarapan / 2 jam setelah makan" />
              </div>

              <button type="submit" class="btn btn-primary btn-block">Simpan Catatan Gula Darah</button>
            </form>
          </div>
        </div>

        <!-- Right Column: Chart + History List -->
        <div class="col-stack">
          <div class="card">
            <div class="card-title">
              <span>📈 Grafik Gula Darah Harian</span>
              <div style="display:flex; gap:4px;">
                ${[7, 14, 30]
                  .map(
                    (d) =>
                      `<button type="button" class="pill-btn ${chartDays === d ? 'active' : ''}" data-days="${d}">${d}H</button>`
                  )
                  .join('')}
              </div>
            </div>
            <div class="chart-wrap">
              <canvas id="patient-glucose-canvas" class="chart-canvas"></canvas>
            </div>
            <div class="chart-legend">
              <span><span class="legend-dot" style="background:#0d7c66;"></span>Puasa (Target 70–99)</span>
              <span><span class="legend-dot" style="background:#f59e0b;"></span>Sewaktu (Target 70–139)</span>
            </div>
          </div>

          <div class="card">
            <div class="card-title">
              <span>📋 Riwayat Pengukuran (${filteredLogs.length})</span>
            </div>
            <div class="pill-row">
              <button type="button" class="pill-btn ${historyFilter === 'all' ? 'active' : ''}" data-filter="all">Semua</button>
              <button type="button" class="pill-btn ${historyFilter === 'puasa' ? 'active' : ''}" data-filter="puasa">Puasa</button>
              <button type="button" class="pill-btn ${historyFilter === 'sewaktu' ? 'active' : ''}" data-filter="sewaktu">Sewaktu</button>
            </div>

            ${
              filteredLogs.length === 0
                ? `<p class="muted-text" style="margin:0;">Belum ada riwayat pada kategori ini.</p>`
                : `
              <div class="item-list">
                ${filteredLogs
                  .map((item) => {
                    const info = classifyGlucose(item.value, item.type);
                    return `
                      <div class="list-row">
                        <div>
                          <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                            <strong style="font-size:1.05rem;">${item.value} mg/dL</strong>
                            <span class="badge ${info.badgeClass}">${escapeHTML(info.label)}</span>
                          </div>
                          <div class="muted-text" style="margin-top:3px;">
                            ${escapeHTML(formatDateID(item.date))} pukul ${escapeHTML(item.time)}
                            ${item.note ? ` • ${escapeHTML(item.note)}` : ''}
                          </div>
                        </div>
                        <button type="button" class="btn btn-ghost btn-sm" data-delete-gl="${escapeHTML(item.id)}" aria-label="Hapus catatan">🗑</button>
                      </div>
                    `;
                  })
                  .join('')}
              </div>
            `
            }
          </div>
        </div>
      </div>
    `;

    redrawChart();

    container.querySelectorAll('[data-days]').forEach((btn) => {
      btn.addEventListener('click', () => {
        chartDays = Number(btn.dataset.days);
        render();
      });
    });

    container.querySelectorAll('[data-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        historyFilter = btn.dataset.filter;
        render();
      });
    });

    container.querySelector('#glucose-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const value = Number(fd.get('value'));
      const type = String(fd.get('type') || 'sewaktu');
      const date = String(fd.get('date') || today);
      const time = String(fd.get('time') || nowTime);
      const note = String(fd.get('note') || '');

      if (Number.isNaN(value) || value < 20 || value > 600) {
        showToast('Masukkan kadar gula darah antara 20–600 mg/dL.');
        return;
      }

      addGlucoseLog(user.id, { date, time, type, value, note });
      latestFeedback = classifyGlucose(value, type);
      showToast('Catatan gula darah berhasil disimpan!');
      render();
    });

    container.querySelectorAll('[data-delete-gl]').forEach((btn) => {
      btn.addEventListener('click', () => {
        deleteGlucoseLog(user.id, btn.dataset.deleteGl);
        showToast('Catatan gula darah dihapus.');
        render();
      });
    });
  };

  render();

  const handleResize = () => redrawChart();
  window.addEventListener('resize', handleResize);
  return () => window.removeEventListener('resize', handleResize);
}
