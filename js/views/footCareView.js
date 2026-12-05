import {
  evaluateFootRisk,
  FOOT_CARE_ACTIONS,
  FOOT_SYMPTOMS,
  formatDateID,
  toLocalDateISO
} from '../clinical.js';
import { getPatientData, saveFootCareEntry } from '../storage.js';
import { escapeHTML, showToast } from '../uiHelpers.js';

export function renderFootCareView(container, { user }) {
  let selectedDate = toLocalDateISO();

  const render = () => {
    const data = getPatientData(user.id);
    const logs = data.footCareLogs || {};
    const existing = logs[selectedDate] || {
      date: selectedDate,
      symptoms: {},
      actions: {},
      notes: ''
    };

    const draft = {
      symptoms: { ...(existing.symptoms || {}) },
      actions: { ...(existing.actions || {}) },
      notes: existing.notes || ''
    };

    const sortedHistory = Object.values(logs).sort((a, b) => b.date.localeCompare(a.date));

    const updateRiskBannerOnly = () => {
      const risk = evaluateFootRisk(draft);
      const banner = container.querySelector('#foot-risk-banner');
      if (banner) {
        banner.className = `alert-box ${risk.alertClass}`;
        banner.innerHTML = `<strong>${escapeHTML(risk.title)}</strong><br/><span>${escapeHTML(risk.message)}</span>`;
      }
    };

    const drawUI = () => {
      const risk = evaluateFootRisk(draft);
      const isSaved = Boolean(logs[selectedDate]);

      container.innerHTML = `
        <h1 class="page-title">Perawatan Kaki Harian</h1>
        <p class="page-subtitle">Periksa kondisi kaki setiap hari untuk mencegah luka diabetes (ulkus diabetikum).</p>

        <div class="split-layout">
          <!-- Left / Main Column: Active Checklist Form -->
          <div class="col-stack">
            <div class="card">
              <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap;">
                <div>
                  <label class="form-label" for="foot-date" style="margin-bottom:2px;">Tanggal Pemeriksaan</label>
                  <input id="foot-date" type="date" value="${escapeHTML(selectedDate)}" class="form-control" style="padding:7px 10px;" />
                </div>
                <span class="badge ${isSaved ? 'badge-normal' : 'badge-warn'}">
                  ${isSaved ? '✓ Tersimpan' : 'Belum Disimpan'}
                </span>
              </div>
            </div>

            <div id="foot-risk-banner" class="alert-box ${risk.alertClass}">
              <strong>${escapeHTML(risk.title)}</strong><br/>
              <span>${escapeHTML(risk.message)}</span>
            </div>

            <form id="foot-care-form">
              <div class="card">
                <div class="card-title">1. Checklist Gejala / Kondisi Kaki</div>
                <p class="muted-text" style="margin-top:0; margin-bottom:10px;">
                  Centang bila ditemukan keluhan berikut pada kaki kanan atau kiri hari ini:
                </p>
                ${FOOT_SYMPTOMS.map((sym) => {
                  const checked = Boolean(draft.symptoms[sym.id]);
                  return `
                    <label class="check-item ${checked ? 'checked-danger' : ''}">
                      <input type="checkbox" data-symptom="${escapeHTML(sym.id)}" ${checked ? 'checked' : ''} />
                      <div>
                        <div style="font-weight:600; font-size:0.88rem;">${escapeHTML(sym.label)}</div>
                        <div class="muted-text" style="font-size:0.75rem;">${escapeHTML(sym.desc)}</div>
                      </div>
                    </label>
                  `;
                }).join('')}
                <button type="button" id="clear-symptoms-btn" class="btn btn-outline btn-sm" style="margin-top:4px;">
                  ✓ Tidak Ada Keluhan (Semua Normal)
                </button>
              </div>

              <div class="card">
                <div class="card-title">2. Checklist Langkah Perawatan Harian</div>
                ${FOOT_CARE_ACTIONS.map((act) => {
                  const checked = Boolean(draft.actions[act.id]);
                  return `
                    <label class="check-item ${checked ? 'checked-safe' : ''}">
                      <input type="checkbox" data-action="${escapeHTML(act.id)}" ${checked ? 'checked' : ''} />
                      <div style="font-size:0.86rem; font-weight:500;">${escapeHTML(act.label)}</div>
                    </label>
                  `;
                }).join('')}

                <div class="form-group" style="margin-top:10px;">
                  <label class="form-label" for="foot-notes">Catatan Kondisi Kaki</label>
                  <textarea id="foot-notes" rows="2" class="form-control" placeholder="Misal: telapak kanan bersih, tumit sedikit kering...">${escapeHTML(draft.notes)}</textarea>
                </div>

                <button type="submit" class="btn btn-primary btn-block">Simpan Checklist Kaki (${escapeHTML(formatDateID(selectedDate))})</button>
              </div>
            </form>
          </div>

          <!-- Right Column: History Log -->
          <div class="col-stack">
            <div class="card">
              <div class="card-title">📅 Riwayat Checklist Harian (${sortedHistory.length})</div>
              ${
                sortedHistory.length === 0
                  ? `<p class="muted-text" style="margin:0;">Belum ada riwayat perawatan kaki yang tersimpan.</p>`
                  : `
                <div class="item-list">
                  ${sortedHistory
                    .slice(0, 14)
                    .map((entry) => {
                      const r = evaluateFootRisk(entry);
                      const activeSymptoms = FOOT_SYMPTOMS.filter((s) => entry.symptoms && entry.symptoms[s.id]).map(
                        (s) => s.label.split(' ')[0]
                      );
                      const doneActions = FOOT_CARE_ACTIONS.filter((a) => entry.actions && entry.actions[a.id]).length;
                      const isCurrent = entry.date === selectedDate;
                      return `
                        <div class="list-row" style="cursor:pointer; ${isCurrent ? 'border-color:var(--primary); background:var(--primary-light);' : ''}" data-pick-date="${escapeHTML(entry.date)}">
                          <div>
                            <strong>${escapeHTML(formatDateID(entry.date))}</strong>
                            <div class="muted-text" style="margin-top:2px;">
                              ${
                                activeSymptoms.length
                                  ? `Temuan: <strong>${escapeHTML(activeSymptoms.join(', '))}</strong>`
                                  : 'Tidak ada gejala bahaya'
                              } • Perawatan: ${doneActions}/${FOOT_CARE_ACTIONS.length}
                            </div>
                            ${entry.notes ? `<div class="muted-text" style="font-size:0.75rem;">"${escapeHTML(entry.notes)}"</div>` : ''}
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
          </div>
        </div>
      `;

      container.querySelector('#foot-date')?.addEventListener('change', (e) => {
        selectedDate = e.target.value || toLocalDateISO();
        render();
      });

      container.querySelectorAll('[data-symptom]').forEach((chk) => {
        chk.addEventListener('change', () => {
          draft.symptoms[chk.dataset.symptom] = chk.checked;
          chk.closest('.check-item')?.classList.toggle('checked-danger', chk.checked);
          updateRiskBannerOnly();
        });
      });

      container.querySelectorAll('[data-action]').forEach((chk) => {
        chk.addEventListener('change', () => {
          draft.actions[chk.dataset.action] = chk.checked;
          chk.closest('.check-item')?.classList.toggle('checked-safe', chk.checked);
        });
      });

      container.querySelector('#foot-notes')?.addEventListener('input', (e) => {
        draft.notes = e.target.value;
      });

      container.querySelector('#clear-symptoms-btn')?.addEventListener('click', () => {
        draft.symptoms = {};
        drawUI();
      });

      container.querySelector('#foot-care-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        saveFootCareEntry(user.id, selectedDate, draft);
        showToast(`Checklist kaki ${formatDateID(selectedDate)} disimpan!`);
        render();
      });

      container.querySelectorAll('[data-pick-date]').forEach((row) => {
        row.addEventListener('click', () => {
          selectedDate = row.dataset.pickDate;
          render();
        });
      });
    };

    drawUI();
  };

  render();
}
