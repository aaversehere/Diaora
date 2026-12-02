import {
  classifyGlucose,
  evaluateFootRisk,
  FOOT_CARE_ACTIONS,
  FOOT_SYMPTOMS,
  formatDateID,
  toLocalDateISO
} from '../clinical.js';
import { renderDailyGlucoseChart } from '../components/glucoseChart.js';
import { getAllPatients, getPatientData } from '../storage.js';
import { escapeHTML } from '../uiHelpers.js';

export function renderNakesView(container, { user, activeTab = 'glucose', onTabChange }) {
  const patients = getAllPatients();
  let selectedPatientId = patients[0]?.id || '';
  let searchQuery = '';
  let chartDays = 7;
  let glucoseFilter = 'all';
  let selectedFootDate = toLocalDateISO();
  let tab = activeTab; // 'glucose' | 'footcare'

  const setTab = (nextTab) => {
    tab = nextTab;
    if (onTabChange) onTabChange(nextTab);
    render();
  };

  const render = () => {
    const today = toLocalDateISO();
    const filteredPatients = patients.filter((p) =>
      p.name.toLowerCase().includes(searchQuery.trim().toLowerCase()) ||
      p.identifier.toLowerCase().includes(searchQuery.trim().toLowerCase())
    );

    if (!patients.some((p) => p.id === selectedPatientId) && patients.length > 0) {
      selectedPatientId = patients[0].id;
    }

    const selectedPatient = patients.find((p) => p.id === selectedPatientId) || null;
    const patientData = selectedPatient ? getPatientData(selectedPatient.id) : null;

    // Count high-risk alerts across all patients
    let alertPatientsCount = 0;
    patients.forEach((p) => {
      const pd = getPatientData(p.id);
      const latestG = pd.glucoseLogs[0];
      const gHigh = latestG && classifyGlucose(latestG.value, latestG.type).code === 'danger';
      const footDates = Object.keys(pd.footCareLogs || {}).sort((a, b) => b.localeCompare(a));
      const latestFoot = footDates[0] ? pd.footCareLogs[footDates[0]] : null;
      const fHigh = latestFoot && evaluateFootRisk(latestFoot).level === 'danger';
      if (gHigh || fHigh) alertPatientsCount++;
    });

    // If selectedFootDate has no entry yet, pick latest recorded foot date or today
    const footLogs = patientData ? patientData.footCareLogs || {} : {};
    const recordedFootDates = Object.keys(footLogs).sort((a, b) => b.localeCompare(a));
    if (selectedPatient && !footLogs[selectedFootDate] && recordedFootDates.length > 0 && selectedFootDate === today) {
      // keep today unless user picks another, or show clear message
    }

    container.innerHTML = `
      <div class="card card-hero">
        <div class="muted-text" style="font-size:0.78rem;">Portal Pemantauan Tenaga Kesehatan</div>
        <h1 class="page-title" style="color:#fff; margin-top:2px;">${escapeHTML(user.name)}</h1>
        <div style="display:flex; gap:6px; flex-wrap:wrap; margin-top:4px;">
          <span class="badge" style="background:rgba(255,255,255,0.2); color:#fff;">
            ${escapeHTML(user.profession || 'Tenaga Kesehatan')}
          </span>
          ${
            user.facility
              ? `<span class="badge" style="background:rgba(255,255,255,0.2); color:#fff;">${escapeHTML(user.facility)}</span>`
              : ''
          }
        </div>
        <div class="muted-text" style="margin-top:10px; font-size:0.8rem;">
          Total Pasien: <strong>${patients.length}</strong> • Perlu Perhatian Khusus: <strong>${alertPatientsCount} pasien</strong>
        </div>
      </div>

      <!-- Patient Directory -->
      <div class="card">
        <div class="card-title">👥 Pilih Pasien (${filteredPatients.length})</div>
        <div class="form-group" style="margin-bottom:10px;">
          <input id="nakes-search" type="search" class="form-control" value="${escapeHTML(searchQuery)}"
            placeholder="Cari nama atau email pasien..." />
        </div>

        ${
          filteredPatients.length === 0
            ? `<p class="muted-text" style="margin:0;">Tidak ada pasien yang cocok atau belum ada pasien terdaftar.</p>`
            : `
          <div class="item-list" style="max-height:220px; overflow-y:auto;">
            ${filteredPatients
              .map((p) => {
                const pd = getPatientData(p.id);
                const latestG = pd.glucoseLogs[0] || null;
                const gStatus = latestG ? classifyGlucose(latestG.value, latestG.type) : null;
                const latestFootDate = Object.keys(pd.footCareLogs || {}).sort((a, b) => b.localeCompare(a))[0];
                const latestFoot = latestFootDate ? pd.footCareLogs[latestFootDate] : null;
                const fStatus = latestFoot ? evaluateFootRisk(latestFoot) : null;
                const isSelected = p.id === selectedPatientId;

                return `
                  <div class="list-row" data-select-patient="${escapeHTML(p.id)}"
                    style="cursor:pointer; ${isSelected ? 'border-color:var(--primary); background:var(--primary-light);' : ''}">
                    <div>
                      <div style="font-weight:700; font-size:0.9rem;">
                        ${isSelected ? '▶ ' : ''}${escapeHTML(p.name)}
                      </div>
                      <div class="muted-text" style="font-size:0.74rem;">
                        ${escapeHTML(p.diabetesType || 'Pasien Diabetes')} • ${escapeHTML(p.identifier)}
                      </div>
                      <div style="display:flex; gap:5px; flex-wrap:wrap; margin-top:5px;">
                        ${
                          latestG
                            ? `<span class="badge ${gStatus.badgeClass}">Gula: ${latestG.value} (${latestG.type})</span>`
                            : `<span class="badge badge-neutral">Belum ada gula</span>`
                        }
                        ${
                          fStatus
                            ? `<span class="badge ${fStatus.badgeClass}">Kaki: ${
                                fStatus.level === 'normal' ? 'Aman' : fStatus.level === 'danger' ? 'Bahaya' : 'Pantau'
                              }</span>`
                            : `<span class="badge badge-neutral">Kaki: Belum cek</span>`
                        }
                      </div>
                    </div>
                  </div>
                `;
              })
              .join('')}
          </div>
        `
        }
      </div>

      ${
        selectedPatient && patientData
          ? `
        <div class="segmented">
          <button type="button" class="seg-btn ${tab === 'glucose' ? 'active' : ''}" data-nakes-tab="glucose">
            📈 Riwayat Gula &amp; Grafik
          </button>
          <button type="button" class="seg-btn ${tab === 'footcare' ? 'active' : ''}" data-nakes-tab="footcare">
            🦶 Checklist Kaki Harian
          </button>
        </div>

        ${
          tab === 'glucose'
            ? renderNakesGlucoseSection(selectedPatient, patientData, chartDays, glucoseFilter)
            : renderNakesFootCareSection(selectedPatient, patientData, selectedFootDate)
        }
      `
          : ''
      }
    `;

    // Bind search
    const searchInput = container.querySelector('#nakes-search');
    searchInput?.addEventListener('input', (e) => {
      searchQuery = e.target.value;
      const pos = searchInput.selectionStart;
      render();
      const nextInput = container.querySelector('#nakes-search');
      if (nextInput) {
        nextInput.focus();
        nextInput.setSelectionRange(pos, pos);
      }
    });

    // Bind select patient
    container.querySelectorAll('[data-select-patient]').forEach((row) => {
      row.addEventListener('click', () => {
        selectedPatientId = row.dataset.selectPatient;
        selectedFootDate = toLocalDateISO();
        render();
      });
    });

    // Bind tabs
    container.querySelectorAll('[data-nakes-tab]').forEach((btn) => {
      btn.addEventListener('click', () => setTab(btn.dataset.nakesTab));
    });

    // Render chart if on glucose tab
    if (tab === 'glucose' && patientData) {
      const canvas = container.querySelector('#nakes-glucose-canvas');
      renderDailyGlucoseChart(canvas, patientData.glucoseLogs || [], chartDays);

      container.querySelectorAll('[data-nakes-days]').forEach((btn) => {
        btn.addEventListener('click', () => {
          chartDays = Number(btn.dataset.nakesDays);
          render();
        });
      });

      container.querySelectorAll('[data-nakes-glfilter]').forEach((btn) => {
        btn.addEventListener('click', () => {
          glucoseFilter = btn.dataset.nakesGlfilter;
          render();
        });
      });
    }

    // Bind foot care date picker & history click
    if (tab === 'footcare') {
      container.querySelector('#nakes-foot-date')?.addEventListener('change', (e) => {
        selectedFootDate = e.target.value || toLocalDateISO();
        render();
      });

      container.querySelectorAll('[data-nakes-footpick]').forEach((row) => {
        row.addEventListener('click', () => {
          selectedFootDate = row.dataset.nakesFootpick;
          render();
        });
      });
    }
  };

  render();
}

function renderNakesGlucoseSection(patient, data, chartDays, glucoseFilter) {
  const logs = data.glucoseLogs || [];
  const puasaLogs = logs.filter((l) => l.type === 'puasa');
  const sewaktuLogs = logs.filter((l) => l.type === 'sewaktu');

  const avg = (arr) => (arr.length ? Math.round(arr.reduce((s, x) => s + Number(x.value), 0) / arr.length) : '-');
  const filtered = glucoseFilter === 'all' ? logs : logs.filter((l) => l.type === glucoseFilter);

  return `
    <div class="card">
      <div class="card-title">
        <span>📈 Grafik Gula Darah: ${escapeHTML(patient.name)}</span>
        <div style="display:flex; gap:4px;">
          ${[7, 14, 30]
            .map(
              (d) =>
                `<button type="button" class="pill-btn ${chartDays === d ? 'active' : ''}" data-nakes-days="${d}">${d}H</button>`
            )
            .join('')}
        </div>
      </div>

      <div class="grid-2" style="margin-bottom:10px;">
        <div class="list-row" style="margin:0;">
          <div>
            <div class="muted-text" style="font-size:0.74rem;">Rata-rata Puasa</div>
            <strong style="font-size:1.1rem; color:var(--primary);">${avg(puasaLogs)} mg/dL</strong>
          </div>
        </div>
        <div class="list-row" style="margin:0;">
          <div>
            <div class="muted-text" style="font-size:0.74rem;">Rata-rata Sewaktu</div>
            <strong style="font-size:1.1rem; color:#d97706;">${avg(sewaktuLogs)} mg/dL</strong>
          </div>
        </div>
      </div>

      <div class="chart-wrap">
        <canvas id="nakes-glucose-canvas" class="chart-canvas"></canvas>
      </div>
      <div class="chart-legend">
        <span><span class="legend-dot" style="background:#0d7c66;"></span>Puasa</span>
        <span><span class="legend-dot" style="background:#f59e0b;"></span>Sewaktu</span>
      </div>
    </div>

    <div class="card">
      <div class="card-title">📋 Riwayat Gula Darah Pasien (${filtered.length})</div>
      <div class="pill-row">
        <button type="button" class="pill-btn ${glucoseFilter === 'all' ? 'active' : ''}" data-nakes-glfilter="all">Semua</button>
        <button type="button" class="pill-btn ${glucoseFilter === 'puasa' ? 'active' : ''}" data-nakes-glfilter="puasa">Puasa</button>
        <button type="button" class="pill-btn ${glucoseFilter === 'sewaktu' ? 'active' : ''}" data-nakes-glfilter="sewaktu">Sewaktu</button>
      </div>
      ${
        filtered.length === 0
          ? `<p class="muted-text" style="margin:0;">Pasien belum memiliki catatan gula darah pada kategori ini.</p>`
          : `
        <div class="item-list">
          ${filtered
            .map((item) => {
              const info = classifyGlucose(item.value, item.type);
              return `
                <div class="list-row">
                  <div>
                    <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                      <strong>${item.value} mg/dL</strong>
                      <span class="badge ${info.badgeClass}">${escapeHTML(info.label)}</span>
                    </div>
                    <div class="muted-text" style="margin-top:3px;">
                      ${escapeHTML(formatDateID(item.date))} pukul ${escapeHTML(item.time)}
                      ${item.note ? ` • ${escapeHTML(item.note)}` : ''}
                    </div>
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>
      `
      }
    </div>
  `;
}

function renderNakesFootCareSection(patient, data, selectedDate) {
  const logs = data.footCareLogs || {};
  const entry = logs[selectedDate] || null;
  const recordedDates = Object.keys(logs).sort((a, b) => b.localeCompare(a));
  const risk = entry ? evaluateFootRisk(entry) : null;

  return `
    <div class="card">
      <div class="card-title">🦶 Checklist Perawatan Kaki: ${escapeHTML(patient.name)}</div>
      <div class="form-group">
        <label class="form-label" for="nakes-foot-date">Pilih Tanggal Pemeriksaan</label>
        <input id="nakes-foot-date" type="date" value="${escapeHTML(selectedDate)}" class="form-control" />
      </div>

      ${
        entry
          ? `
        <div class="alert-box ${risk.alertClass}">
          <strong>${escapeHTML(risk.title)}</strong><br/>
          <span>${escapeHTML(risk.message)}</span>
        </div>

        <div style="margin-bottom:12px;">
          <strong style="font-size:0.86rem; display:block; margin-bottom:6px;">Kondisi / Gejala Kaki (${escapeHTML(formatDateID(selectedDate))}):</strong>
          <div class="item-list">
            ${FOOT_SYMPTOMS.map((sym) => {
              const found = Boolean(entry.symptoms && entry.symptoms[sym.id]);
              return `
                <div class="list-row ${found ? 'is-ringing-row' : ''}" style="padding:8px 10px;">
                  <span style="font-size:0.82rem;">${escapeHTML(sym.label)}</span>
                  <span class="badge ${found ? 'badge-danger' : 'badge-normal'}">
                    ${found ? '⚠ Ditemukan' : '✓ Tidak Ada'}
                  </span>
                </div>
              `;
            }).join('')}
          </div>
        </div>

        <div style="margin-bottom:10px;">
          <strong style="font-size:0.86rem; display:block; margin-bottom:6px;">Langkah Perawatan yang Dilakukan:</strong>
          <div class="item-list">
            ${FOOT_CARE_ACTIONS.map((act) => {
              const done = Boolean(entry.actions && entry.actions[act.id]);
              return `
                <div class="list-row" style="padding:8px 10px;">
                  <span style="font-size:0.82rem;">${escapeHTML(act.label)}</span>
                  <span class="badge ${done ? 'badge-normal' : 'badge-neutral'}">
                    ${done ? '✓ Dilakukan' : 'Belum'}
                  </span>
                </div>
              `;
            }).join('')}
          </div>
        </div>

        ${
          entry.notes
            ? `<div class="alert-box alert-info" style="margin-bottom:0;"><strong>Catatan Pasien:</strong> ${escapeHTML(entry.notes)}</div>`
            : ''
        }
      `
          : `
        <div class="alert-box alert-warn" style="margin-bottom:0;">
          Pasien belum mengisi checklist perawatan kaki pada tanggal <strong>${escapeHTML(formatDateID(selectedDate))}</strong>.
          ${recordedDates.length > 0 ? ' Pilih salah satu tanggal pada daftar riwayat di bawah.' : ''}
        </div>
      `
      }
    </div>

    <div class="card">
      <div class="card-title">📅 Riwayat Harian Perawatan Kaki (${recordedDates.length} hari)</div>
      ${
        recordedDates.length === 0
          ? `<p class="muted-text" style="margin:0;">Pasien belum pernah mengisi checklist perawatan kaki.</p>`
          : `
        <div class="item-list">
          ${recordedDates
            .map((dt) => {
              const e = logs[dt];
              const r = evaluateFootRisk(e);
              const activeNames = FOOT_SYMPTOMS.filter((s) => e.symptoms && e.symptoms[s.id]).map((s) =>
                s.id.replace('_', ' ')
              );
              const doneCount = FOOT_CARE_ACTIONS.filter((a) => e.actions && e.actions[a.id]).length;
              return `
                <div class="list-row" data-nakes-footpick="${escapeHTML(dt)}"
                  style="cursor:pointer; ${dt === selectedDate ? 'border-color:var(--primary); background:var(--primary-light);' : ''}">
                  <div>
                    <strong>${escapeHTML(formatDateID(dt))}</strong>
                    <div class="muted-text" style="font-size:0.76rem;">
                      ${
                        activeNames.length
                          ? `Temuan: <strong>${escapeHTML(activeNames.join(', '))}</strong>`
                          : 'Tidak ada keluhan'
                      } • Perawatan ${doneCount}/${FOOT_CARE_ACTIONS.length}
                    </div>
                  </div>
                  <span class="badge ${r.badgeClass}">
                    ${r.level === 'normal' ? 'Aman' : r.level === 'danger' ? 'Bahaya' : 'Pantau'}
                  </span>
                </div>
              `;
            })
            .join('')}
        </div>
      `
      }
    </div>
  `;
}
