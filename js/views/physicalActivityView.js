import { addDaysISO, currentTimeHHMM, formatDateID, toLocalDateISO } from '../clinical.js';
import { PHYSICAL_ACTIVITIES, WEEKLY_TARGET_MINUTES } from '../data/physicalActivityData.js';
import {
  addPhysicalActivityLog,
  deletePhysicalActivityLog,
  getPatientData,
  markActivityVideoWatched
} from '../storage.js';
import { escapeHTML, showToast } from '../uiHelpers.js';
import { deleteEpisodeVideoBlob, getEpisodeVideoBlob, saveEpisodeVideoBlob } from '../videoStore.js';

const VIDEO_STORE_KEY_PREFIX = 'phys_';

function drawGymnasticsScene(canvas, activity, progressSec, isPlaying) {
  if (!canvas || !activity) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(260, rect.width || 400);
  const h = Math.max(200, rect.height || 210);

  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }

  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const scenes = activity.scenes || [];
  const totalSec = activity.durationSec || 30;
  const sceneIdx = Math.min(
    scenes.length - 1,
    Math.max(0, Math.floor((progressSec / totalSec) * scenes.length))
  );
  const scene = scenes[sceneIdx] || { heading: activity.title, caption: activity.summary };

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#092435');
  grad.addColorStop(1, activity.accentColor || '#0284c7');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const t = progressSec * 2.4;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.09)';
  ctx.beginPath();
  ctx.arc(w - 56, 62, 35 + Math.sin(t) * 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(w - 56, 62, 22 + Math.cos(t) * 3, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.fillRect(14, 14, 210, 22);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('AKTIVITAS FISIK • SENAM DIABETES', 22, 25);

  ctx.font = '32px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('🤸', w - 56, 63);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(scene.heading, 16, 62, w - 110);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.font = '12.5px system-ui, sans-serif';
  const words = scene.caption.split(' ');
  let line = '';
  let y = 92;
  const maxW = w - 32;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW) {
      ctx.fillText(line, 16, y);
      line = word;
      y += 18;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, 16, y);

  for (let i = 0; i < scenes.length; i++) {
    ctx.fillStyle = i === sceneIdx ? '#ffffff' : 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.arc(20 + i * 14, h - 18, i === sceneIdx ? 4.5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(w - 114, h - 30, 100, 20);
  ctx.fillStyle = '#ffffff';
  ctx.font = '10.5px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    isPlaying ? `▶ Tahap ${sceneIdx + 1}/${scenes.length}` : `⏸ Dijeda (${sceneIdx + 1}/${scenes.length})`,
    w - 64,
    h - 20
  );

  ctx.restore();
}

export function renderPhysicalActivityView(container, { user }) {
  let activeTabId = 'jalan_kaki'; // 'jalan_kaki' | 'senam_diabetes'
  let logFilter = 'all'; // 'all' | 'jalan_kaki' | 'senam_diabetes'
  let posterZoomOpen = false;

  // Video player state (specifically for Senam Diabetes)
  let progressSec = 0;
  let isPlaying = false;
  let timerId = null;
  let voiceEnabled = false;
  let lastSpokenScene = -1;
  let customObjectUrl = null;
  let hasCustomVideo = false;
  let loadedVideoKey = null;
  let renderToken = 0;

  const revokeCustomUrl = () => {
    if (customObjectUrl) {
      URL.revokeObjectURL(customObjectUrl);
      customObjectUrl = null;
      hasCustomVideo = false;
      loadedVideoKey = null;
    }
  };

  const stopPlayback = () => {
    isPlaying = false;
    if (timerId) {
      clearInterval(timerId);
      timerId = null;
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  };

  const formatTimer = (sec) => {
    const s = Math.floor(sec);
    return `00:${String(s).padStart(2, '0')}`;
  };

  const speakCurrentScene = (activity) => {
    if (!voiceEnabled || !('speechSynthesis' in window) || !activity?.scenes) return;
    const scenes = activity.scenes;
    const sceneIdx = Math.min(
      scenes.length - 1,
      Math.max(0, Math.floor((progressSec / (activity.durationSec || 30)) * scenes.length))
    );
    if (sceneIdx === lastSpokenScene) return;
    lastSpokenScene = sceneIdx;
    const sc = scenes[sceneIdx];
    if (!sc) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(`${sc.heading}. ${sc.caption}`);
    utter.lang = 'id-ID';
    utter.rate = 0.98;
    window.speechSynthesis.speak(utter);
  };

  const render = async () => {
    const myToken = ++renderToken;
    const currentActivity =
      PHYSICAL_ACTIVITIES.find((a) => a.id === activeTabId) || PHYSICAL_ACTIVITIES[0];

    if (currentActivity.mediaType === 'video') {
      const storeKey = `${VIDEO_STORE_KEY_PREFIX}${currentActivity.id}`;
      if (loadedVideoKey !== storeKey) {
        revokeCustomUrl();
        const blob = await getEpisodeVideoBlob(storeKey);
        if (myToken !== renderToken) return;
        loadedVideoKey = storeKey;
        if (blob) {
          customObjectUrl = URL.createObjectURL(blob);
          hasCustomVideo = true;
        }
      }
    } else {
      stopPlayback();
    }

    const today = toLocalDateISO();
    const nowTime = currentTimeHHMM();
    const weekStart = addDaysISO(today, -6);

    const data = getPatientData(user.id);
    const logs = data.activityLogs || [];
    const watchedSet = new Set(data.watchedActivityVideos || []);
    const isSenamWatched = watchedSet.has('senam_diabetes');

    const weeklyLogs = logs.filter((l) => l.date >= weekStart && l.date <= today);
    const weeklyMinutes = weeklyLogs.reduce((sum, l) => sum + Number(l.durationMin || 0), 0);
    const walkingWeekMin = weeklyLogs
      .filter((l) => l.activityType === 'jalan_kaki')
      .reduce((sum, l) => sum + Number(l.durationMin || 0), 0);
    const senamWeekMin = weeklyLogs
      .filter((l) => l.activityType === 'senam_diabetes')
      .reduce((sum, l) => sum + Number(l.durationMin || 0), 0);
    const pctTarget = Math.min(100, Math.round((weeklyMinutes / WEEKLY_TARGET_MINUTES) * 100));

    const filteredLogs =
      logFilter === 'all' ? logs : logs.filter((l) => l.activityType === logFilter);

    const activeVideoUrl =
      currentActivity.mediaType === 'video'
        ? customObjectUrl || currentActivity.videoSrc || null
        : null;

    container.innerHTML = `
      <div class="section-header">
        <div>
          <h1 class="page-title">Aktivitas Fisik</h1>
          <p class="page-subtitle" style="margin-bottom:0;">
            Panduan &amp; pencatatan latihan rutin penyandang diabetes: <strong>1. Jalan Kaki</strong> dan <strong>2. Senam Diabetes</strong>.
          </p>
        </div>
        <span class="badge ${weeklyMinutes >= WEEKLY_TARGET_MINUTES ? 'badge-normal' : 'badge-low'}">
          7 Hari: ${weeklyMinutes}/${WEEKLY_TARGET_MINUTES} Menit (${pctTarget}%)
        </span>
      </div>

      <!-- Sub-menu Selector: 1. Jalan Kaki | 2. Senam Diabetes -->
      <div class="segmented" role="tablist" aria-label="Pilih jenis aktivitas fisik">
        ${PHYSICAL_ACTIVITIES.map(
          (act) => `
          <button type="button" class="seg-btn ${activeTabId === act.id ? 'active' : ''}" data-act-tab="${escapeHTML(act.id)}">
            ${act.order}. ${act.icon} ${escapeHTML(act.shortLabel)}
          </button>
        `
        ).join('')}
      </div>

      <!-- Adaptive 2-Column Layout on Laptop, 1-Column on HP -->
      <div class="edu-layout">
        <!-- Left Column: Poster (for Jalan Kaki) OR Video Edukasi (for Senam Diabetes) -->
        <div class="col-stack">
          <div class="card">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:10px;">
              <span class="badge badge-low">${currentActivity.order}. ${escapeHTML(currentActivity.title)}</span>
              ${
                currentActivity.mediaType === 'poster'
                  ? `<span class="badge badge-normal">🖼️ Poster Edukasi Jalan Kaki Sehat</span>`
                  : `<span class="badge ${activeVideoUrl ? 'badge-normal' : 'badge-warn'}">
                      ${
                        hasCustomVideo
                          ? '🎬 Video MP4 Terpasang'
                          : currentActivity.videoSrc
                          ? '🎬 Video MP4 Resmi'
                          : '🎞 Pratinjau Simulasi (Siap Dipasang MP4)'
                      }
                    </span>`
              }
            </div>

            ${
              currentActivity.mediaType === 'poster'
                ? `
              <!-- Poster Edukasi Jalan Kaki Sehat (Tanpa Video) -->
              <div class="poster-frame" id="open-poster-zoom" title="Klik untuk memperbesar poster">
                <img src="${escapeHTML(currentActivity.posterSrc)}" alt="Poster Jalan Kaki Sehat untuk Diabetes" class="poster-img" />
              </div>
              <div class="grid-2" style="margin-top:10px; margin-bottom:12px;">
                <button type="button" id="zoom-poster-btn" class="btn btn-secondary btn-sm">
                  🔍 Perbesar Poster
                </button>
                <a href="${escapeHTML(currentActivity.posterSrc)}" download="Poster-Jalan-Kaki-Sehat-Diaora.svg" class="btn btn-outline btn-sm" style="text-decoration:none;">
                  ⬇️ Simpan Poster
                </a>
              </div>
            `
                : `
              <!-- Video Edukasi Senam Diabetes -->
              <div class="video-stage">
                ${
                  activeVideoUrl
                    ? `<video id="senam-native-video" class="video-element" controls playsinline preload="metadata" src="${escapeHTML(activeVideoUrl)}"></video>`
                    : `
                      <canvas id="senam-video-canvas" class="video-canvas"></canvas>
                      <div class="video-controls">
                        <button type="button" id="senam-play-btn" class="btn btn-primary btn-sm">
                          ${isPlaying ? '⏸ Jeda' : '▶ Putar'}
                        </button>
                        <input id="senam-seek" class="video-seek" type="range" min="0" max="${currentActivity.durationSec}" step="0.5" value="${progressSec}" />
                        <span id="senam-time-label" class="video-time">${formatTimer(progressSec)} / ${formatTimer(currentActivity.durationSec)}</span>
                      </div>
                    `
                }
              </div>

              <div class="grid-2" style="margin-bottom:8px;">
                ${
                  activeVideoUrl
                    ? `<label class="btn btn-outline btn-sm" style="cursor:pointer;">
                        📁 Ganti Video Senam MP4
                        <input id="senam-upload-input" type="file" accept="video/mp4,video/*" class="hidden" />
                      </label>`
                    : `<button type="button" id="senam-voice-btn" class="btn btn-outline btn-sm">
                        ${voiceEnabled ? '🔊 Narasi Suara: ON' : '🔈 Narasi Suara'}
                      </button>`
                }
                <button type="button" id="senam-watched-btn" class="btn ${isSenamWatched ? 'btn-secondary' : 'btn-primary'} btn-sm">
                  ${isSenamWatched ? '✓ Video Sudah Ditonton' : 'Tandai Selesai Ditonton'}
                </button>
              </div>

              ${
                !activeVideoUrl
                  ? `
                <label class="btn btn-secondary btn-sm btn-block" style="cursor:pointer; margin-bottom:12px;">
                  📤 Pasang File Video MP4 Senam Diabetes
                  <input id="senam-upload-input" type="file" accept="video/mp4,video/*" class="hidden" />
                </label>
              `
                  : hasCustomVideo
                  ? `
                <button type="button" id="senam-reset-video-btn" class="btn btn-ghost btn-sm btn-block" style="margin-bottom:10px;">
                  ${currentActivity.videoSrc ? 'Kembalikan ke Video Bawaan' : 'Hapus Video Unggahan (Mode Simulasi)'}
                </button>
              `
                  : ''
              }
            `
            }

            <h2 style="margin:4px 0 6px; font-size:1.06rem;">${escapeHTML(currentActivity.title)}</h2>
            <p class="muted-text" style="margin:0 0 10px;">${escapeHTML(currentActivity.summary)}</p>

            <div style="background:var(--bg-subtle); border:1px solid var(--border); border-radius:10px; padding:11px 13px;">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:6px;">
                <strong style="font-size:0.84rem;">Panduan Keamanan Diabetesi:</strong>
                <span class="badge badge-neutral">${escapeHTML(currentActivity.frequencyLabel)}</span>
              </div>
              <ul style="margin:0; padding-left:18px; font-size:0.81rem; color:var(--text-secondary);">
                ${currentActivity.safetyPoints
                  .map((pt) => `<li style="margin-bottom:4px;">${escapeHTML(pt)}</li>`)
                  .join('')}
              </ul>
            </div>
          </div>
        </div>

        <!-- Right Column: Weekly Progress + Activity Logger + History -->
        <div class="col-stack">
          <div class="card">
            <div class="card-title">📊 Capaian Aktivitas 7 Hari Terakhir</div>
            <div class="grid-2" style="margin-bottom:10px;">
              <div class="list-row" style="margin:0;">
                <div>
                  <div class="muted-text" style="font-size:0.74rem;">🚶 Jalan Kaki</div>
                  <strong style="font-size:1.08rem; color:var(--primary);">${walkingWeekMin} menit</strong>
                </div>
              </div>
              <div class="list-row" style="margin:0;">
                <div>
                  <div class="muted-text" style="font-size:0.74rem;">🤸 Senam Diabetes</div>
                  <strong style="font-size:1.08rem; color:#0284c7;">${senamWeekMin} menit</strong>
                </div>
              </div>
            </div>
            <div class="progress-track" role="progressbar" aria-valuenow="${pctTarget}" aria-valuemin="0" aria-valuemax="100">
              <div class="progress-fill" style="width:${pctTarget}%;"></div>
            </div>
            <div class="muted-text" style="margin-top:6px; font-size:0.77rem;">
              Total <strong>${weeklyMinutes} menit</strong> dari rekomendasi klinis <strong>${WEEKLY_TARGET_MINUTES} menit/minggu</strong>.
            </div>
          </div>

          <div class="card">
            <div class="card-title">📝 Catat Aktivitas Fisik Harian</div>
            <form id="activity-log-form">
              <div class="grid-2">
                <div class="form-group">
                  <label class="form-label" for="act-type">Jenis Aktivitas</label>
                  <select id="act-type" name="activityType" class="form-control">
                    <option value="jalan_kaki" ${activeTabId === 'jalan_kaki' ? 'selected' : ''}>1. Jalan Kaki</option>
                    <option value="senam_diabetes" ${activeTabId === 'senam_diabetes' ? 'selected' : ''}>2. Senam Diabetes</option>
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label" for="act-duration">Durasi (Menit)</label>
                  <input id="act-duration" name="durationMin" type="number" min="5" max="240" value="${currentActivity.recommendedMin}" required class="form-control" />
                </div>
              </div>

              <div class="grid-2">
                <div class="form-group">
                  <label class="form-label" for="act-date">Tanggal</label>
                  <input id="act-date" name="date" type="date" value="${today}" required class="form-control" />
                </div>
                <div class="form-group">
                  <label class="form-label" for="act-time">Jam Latihan</label>
                  <input id="act-time" name="time" type="time" value="${nowTime}" required class="form-control" />
                </div>
              </div>

              <div class="form-group">
                <label class="form-label" for="act-intensity">Intensitas Latihan</label>
                <select id="act-intensity" name="intensity" class="form-control">
                  <option value="ringan">Ringan (Santai &amp; nyaman berbicara)</option>
                  <option value="sedang">Sedang (Napas sedikit cepat, berkeringat ringan)</option>
                </select>
              </div>

              <div class="form-group">
                <label class="form-label" for="act-note">Catatan Kondisi Tubuh / Kaki (opsional)</label>
                <input id="act-note" name="note" type="text" class="form-control" placeholder="Misal: memakai sepatu olahraga, tubuh terasa segar" />
              </div>

              <button type="submit" class="btn btn-primary btn-block">Simpan Catatan Aktivitas Fisik</button>
            </form>
          </div>

          <div class="card">
            <div class="card-title">📋 Riwayat Aktivitas Fisik (${filteredLogs.length})</div>
            <div class="pill-row">
              <button type="button" class="pill-btn ${logFilter === 'all' ? 'active' : ''}" data-act-filter="all">Semua</button>
              <button type="button" class="pill-btn ${logFilter === 'jalan_kaki' ? 'active' : ''}" data-act-filter="jalan_kaki">🚶 Jalan Kaki</button>
              <button type="button" class="pill-btn ${logFilter === 'senam_diabetes' ? 'active' : ''}" data-act-filter="senam_diabetes">🤸 Senam Diabetes</button>
            </div>

            ${
              filteredLogs.length === 0
                ? `<p class="muted-text" style="margin:0;">Belum ada catatan aktivitas fisik pada kategori ini.</p>`
                : `
              <div class="item-list">
                ${filteredLogs
                  .map((item) => {
                    const isWalk = item.activityType === 'jalan_kaki';
                    return `
                      <div class="list-row">
                        <div>
                          <div style="display:flex; align-items:center; gap:7px; flex-wrap:wrap;">
                            <strong>${isWalk ? '🚶 Jalan Kaki' : '🤸 Senam Diabetes'}</strong>
                            <span class="badge ${isWalk ? 'badge-normal' : 'badge-low'}">${Number(item.durationMin)} menit</span>
                            <span class="badge badge-neutral">Intensitas ${escapeHTML(item.intensity || 'ringan')}</span>
                          </div>
                          <div class="muted-text" style="margin-top:3px;">
                            ${escapeHTML(formatDateID(item.date))} pukul ${escapeHTML(item.time)}
                            ${item.note ? ` • ${escapeHTML(item.note)}` : ''}
                          </div>
                        </div>
                        <button type="button" class="btn btn-ghost btn-sm" data-del-act="${escapeHTML(item.id)}" aria-label="Hapus catatan aktivitas">🗑</button>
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

      ${
        posterZoomOpen && currentActivity.mediaType === 'poster'
          ? `
        <div id="poster-lightbox" class="modal-overlay" role="dialog" aria-modal="true" aria-label="Pratinjau Penuh Poster Jalan Kaki Sehat">
          <div class="poster-lightbox-card">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; margin-bottom:10px;">
              <strong style="color:#fff; font-size:0.95rem;">🖼️ Poster Jalan Kaki Sehat untuk Diabetes</strong>
              <button type="button" id="close-poster-zoom" class="btn btn-sm btn-danger">✕ Tutup</button>
            </div>
            <img src="${escapeHTML(currentActivity.posterSrc)}" alt="Poster Jalan Kaki Sehat" class="poster-lightbox-img" />
          </div>
        </div>
      `
          : ''
      }
    `;

    // Sub-tab switch (1. Jalan Kaki vs 2. Senam Diabetes)
    container.querySelectorAll('[data-act-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (activeTabId === btn.dataset.actTab) return;
        stopPlayback();
        progressSec = 0;
        lastSpokenScene = -1;
        posterZoomOpen = false;
        activeTabId = btn.dataset.actTab;
        render();
      });
    });

    // Poster Lightbox handlers (Jalan Kaki)
    container.querySelector('#open-poster-zoom')?.addEventListener('click', () => {
      posterZoomOpen = true;
      render();
    });
    container.querySelector('#zoom-poster-btn')?.addEventListener('click', () => {
      posterZoomOpen = true;
      render();
    });
    container.querySelector('#close-poster-zoom')?.addEventListener('click', () => {
      posterZoomOpen = false;
      render();
    });
    container.querySelector('#poster-lightbox')?.addEventListener('click', (e) => {
      if (e.target.id === 'poster-lightbox') {
        posterZoomOpen = false;
        render();
      }
    });

    // Video handlers (Senam Diabetes only)
    if (currentActivity.mediaType === 'video') {
      const storeKey = `${VIDEO_STORE_KEY_PREFIX}${currentActivity.id}`;
      const nativeVideo = container.querySelector('#senam-native-video');

      if (nativeVideo) {
        nativeVideo.addEventListener('ended', () => {
          markActivityVideoWatched(user.id, currentActivity.id, true);
          showToast('Video Senam Diabetes selesai ditonton!');
          render();
        });
      } else {
        const canvas = container.querySelector('#senam-video-canvas');
        drawGymnasticsScene(canvas, currentActivity, progressSec, isPlaying);

        container.querySelector('#senam-play-btn')?.addEventListener('click', () => {
          if (isPlaying) {
            stopPlayback();
            render();
          } else {
            if (progressSec >= currentActivity.durationSec) progressSec = 0;
            isPlaying = true;
            lastSpokenScene = -1;
            speakCurrentScene(currentActivity);
            timerId = window.setInterval(() => {
              progressSec += 0.25;
              if (progressSec >= currentActivity.durationSec) {
                progressSec = currentActivity.durationSec;
                stopPlayback();
                markActivityVideoWatched(user.id, currentActivity.id, true);
                showToast('Panduan Senam Diabetes selesai diputar!');
                render();
                return;
              }
              speakCurrentScene(currentActivity);
              const c = container.querySelector('#senam-video-canvas');
              const seek = container.querySelector('#senam-seek');
              const lbl = container.querySelector('#senam-time-label');
              if (c) drawGymnasticsScene(c, currentActivity, progressSec, true);
              if (seek) seek.value = String(progressSec);
              if (lbl) lbl.textContent = `${formatTimer(progressSec)} / ${formatTimer(currentActivity.durationSec)}`;
            }, 250);
            render();
          }
        });

        container.querySelector('#senam-seek')?.addEventListener('input', (e) => {
          progressSec = Number(e.target.value);
          lastSpokenScene = -1;
          const c = container.querySelector('#senam-video-canvas');
          const lbl = container.querySelector('#senam-time-label');
          if (c) drawGymnasticsScene(c, currentActivity, progressSec, isPlaying);
          if (lbl) lbl.textContent = `${formatTimer(progressSec)} / ${formatTimer(currentActivity.durationSec)}`;
        });

        container.querySelector('#senam-voice-btn')?.addEventListener('click', () => {
          voiceEnabled = !voiceEnabled;
          lastSpokenScene = -1;
          if (!voiceEnabled && 'speechSynthesis' in window) {
            window.speechSynthesis.cancel();
          } else if (voiceEnabled && isPlaying) {
            speakCurrentScene(currentActivity);
          }
          render();
        });
      }

      container.querySelector('#senam-upload-input')?.addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        await saveEpisodeVideoBlob(storeKey, file);
        revokeCustomUrl();
        stopPlayback();
        showToast(`Video "${file.name}" berhasil dipasang untuk Senam Diabetes!`);
        render();
      });

      container.querySelector('#senam-reset-video-btn')?.addEventListener('click', async () => {
        await deleteEpisodeVideoBlob(storeKey);
        revokeCustomUrl();
        showToast('Video unggahan Senam Diabetes dihapus.');
        render();
      });

      container.querySelector('#senam-watched-btn')?.addEventListener('click', () => {
        markActivityVideoWatched(user.id, currentActivity.id, !isSenamWatched);
        showToast(!isSenamWatched ? 'Video Senam Diabetes ditandai selesai.' : 'Status selesai dibatalkan.');
        render();
      });
    }

    // Form submit: log daily activity
    container.querySelector('#activity-log-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const activityType = String(fd.get('activityType') || activeTabId);
      const durationMin = Number(fd.get('durationMin'));
      const date = String(fd.get('date') || today);
      const time = String(fd.get('time') || nowTime);
      const intensity = String(fd.get('intensity') || 'ringan');
      const note = String(fd.get('note') || '');

      if (Number.isNaN(durationMin) || durationMin < 5 || durationMin > 240) {
        showToast('Masukkan durasi latihan antara 5–240 menit.');
        return;
      }

      addPhysicalActivityLog(user.id, { date, time, activityType, durationMin, intensity, note });
      const label = activityType === 'jalan_kaki' ? 'Jalan Kaki' : 'Senam Diabetes';
      showToast(`Catatan ${label} (${durationMin} menit) berhasil disimpan!`);
      render();
    });

    // Filter & delete handlers
    container.querySelectorAll('[data-act-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        logFilter = btn.dataset.actFilter;
        render();
      });
    });

    container.querySelectorAll('[data-del-act]').forEach((btn) => {
      btn.addEventListener('click', () => {
        deletePhysicalActivityLog(user.id, btn.dataset.delAct);
        showToast('Catatan aktivitas fisik dihapus.');
        render();
      });
    });
  };

  render();

  const handleResize = () => {
    const currentActivity = PHYSICAL_ACTIVITIES.find((a) => a.id === activeTabId);
    const c = container.querySelector('#senam-video-canvas');
    if (c && currentActivity?.mediaType === 'video') {
      drawGymnasticsScene(c, currentActivity, progressSec, isPlaying);
    }
  };
  window.addEventListener('resize', handleResize);

  return () => {
    window.removeEventListener('resize', handleResize);
    stopPlayback();
    revokeCustomUrl();
  };
}
