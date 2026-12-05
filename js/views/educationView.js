import { EDUCATION_CATEGORIES, EDUCATION_EPISODES } from '../data/educationData.js';
import { getPatientData, markEpisodeWatched } from '../storage.js';
import { escapeHTML, showToast } from '../uiHelpers.js';
import { deleteEpisodeVideoBlob, getEpisodeVideoBlob, saveEpisodeVideoBlob } from '../videoStore.js';

function drawVideoScene(canvas, episode, progressSec, isPlaying) {
  if (!canvas || !episode) return;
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

  const scenes = episode.scenes || [];
  const totalSec = episode.durationSec || 28;
  const sceneIdx = Math.min(
    scenes.length - 1,
    Math.max(0, Math.floor((progressSec / totalSec) * scenes.length))
  );
  const scene = scenes[sceneIdx] || { heading: episode.title, caption: episode.summary };

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#0a221d');
  grad.addColorStop(1, episode.accentColor || '#0d7c66');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const t = progressSec * 2.2;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.beginPath();
  ctx.arc(w - 54, 60, 34 + Math.sin(t) * 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(w - 54, 60, 22 + Math.cos(t) * 3, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.fillRect(14, 14, 178, 22);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${episode.categoryLabel.toUpperCase()} • EPS ${episode.episodeNumber}`, 22, 25);

  const iconMap = {
    diet: '🥗',
    kaki: '🦶',
    insulin: '💉'
  };
  ctx.font = '32px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(iconMap[episode.category] || '🎬', w - 54, 61);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(scene.heading, 16, 62, w - 108);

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
  ctx.fillRect(w - 110, h - 30, 96, 20);
  ctx.fillStyle = '#ffffff';
  ctx.font = '10.5px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    isPlaying ? `▶ Adegan ${sceneIdx + 1}/${scenes.length}` : `⏸ Dijeda (${sceneIdx + 1}/${scenes.length})`,
    w - 62,
    h - 20
  );

  ctx.restore();
}

export function renderEducationView(container, { user }) {
  let activeCategory = 'all';
  let currentEpisode = EDUCATION_EPISODES[0];
  let progressSec = 0;
  let isPlaying = false;
  let timerId = null;
  let voiceEnabled = false;
  let lastSpokenScene = -1;
  let customObjectUrl = null;
  let customSourceEpId = null;
  let hasCustomVideo = false;
  let renderToken = 0;

  const revokeCustomUrl = () => {
    if (customObjectUrl) {
      URL.revokeObjectURL(customObjectUrl);
      customObjectUrl = null;
      customSourceEpId = null;
      hasCustomVideo = false;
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

  const speakCurrentScene = () => {
    if (!voiceEnabled || !('speechSynthesis' in window)) return;
    const scenes = currentEpisode.scenes || [];
    const sceneIdx = Math.min(
      scenes.length - 1,
      Math.max(0, Math.floor((progressSec / currentEpisode.durationSec) * scenes.length))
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

  const formatTimer = (sec) => {
    const s = Math.floor(sec);
    return `00:${String(s).padStart(2, '0')}`;
  };

  const render = async () => {
    const myToken = ++renderToken;
    if (customSourceEpId !== currentEpisode.id) {
      revokeCustomUrl();
      const blob = await getEpisodeVideoBlob(currentEpisode.id);
      if (myToken !== renderToken) return;
      if (blob) {
        customObjectUrl = URL.createObjectURL(blob);
        customSourceEpId = currentEpisode.id;
        hasCustomVideo = true;
      }
    }

    const activeVideoUrl = customObjectUrl || currentEpisode.videoSrc || null;
    const data = getPatientData(user.id);
    const watchedSet = new Set(data.watchedEpisodes || []);
    const filtered =
      activeCategory === 'all'
        ? EDUCATION_EPISODES
        : EDUCATION_EPISODES.filter((ep) => ep.category === activeCategory);

    const isCurrentWatched = watchedSet.has(currentEpisode.id);

    container.innerHTML = `
      <div class="section-header">
        <div>
          <h1 class="page-title">Video Edukasi</h1>
          <p class="page-subtitle" style="margin-bottom:0;">
            Diet Diabetes (2 eps) • Perawatan Kaki (3 eps) • Penggunaan Insulin (2 eps)
          </p>
        </div>
        <span class="badge badge-normal">${watchedSet.size}/${EDUCATION_EPISODES.length} Selesai</span>
      </div>

      <!-- Laptop 2-Column Theater Layout: Player (Left) + Playlist (Right) -->
      <div class="edu-layout">
        <div class="col-stack">
          <div class="card" style="padding:14px;">
            <div class="video-stage">
              ${
                activeVideoUrl
                  ? `<video id="edu-native-video" class="video-element" controls playsinline preload="metadata" src="${escapeHTML(activeVideoUrl)}"></video>`
                  : `
                    <canvas id="edu-video-canvas" class="video-canvas"></canvas>
                    <div class="video-controls">
                      <button type="button" id="edu-play-btn" class="btn btn-primary btn-sm">
                        ${isPlaying ? '⏸ Jeda' : '▶ Putar'}
                      </button>
                      <input id="edu-seek" class="video-seek" type="range" min="0" max="${currentEpisode.durationSec}" step="0.5" value="${progressSec}" />
                      <span id="edu-time-label" class="video-time">${formatTimer(progressSec)} / ${formatTimer(currentEpisode.durationSec)}</span>
                    </div>
                  `
              }
            </div>

            <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap; margin-bottom:6px;">
              <span class="badge badge-low">${escapeHTML(currentEpisode.categoryLabel)} • Episode ${currentEpisode.episodeNumber}</span>
              <span class="badge ${activeVideoUrl ? 'badge-normal' : 'badge-warn'}">
                ${hasCustomVideo ? '🎬 Video Unggahan Anda' : currentEpisode.videoSrc ? '🎬 Video Edukasi Diaora' : '🎞 Mode Simulasi'}
              </span>
            </div>

            <h2 style="margin:4px 0 6px; font-size:1.05rem;">${escapeHTML(currentEpisode.title)}</h2>
            <p class="muted-text" style="margin:0 0 10px;">${escapeHTML(currentEpisode.summary)}</p>

            <div style="background:var(--bg-subtle); border:1px solid var(--border); border-radius:10px; padding:10px 12px; margin-bottom:10px;">
              <strong style="font-size:0.84rem;">Poin Penting Episode Ini:</strong>
              <ul style="margin:6px 0 0; padding-left:18px; font-size:0.82rem; color:var(--text-secondary);">
                ${currentEpisode.keyPoints.map((pt) => `<li style="margin-bottom:4px;">${escapeHTML(pt)}</li>`).join('')}
              </ul>
            </div>

            <div class="grid-2" style="margin-bottom:8px;">
              ${
                activeVideoUrl
                  ? `<button type="button" id="edu-fullscreen-btn" class="btn btn-outline btn-sm">
                      ⛶ Layar Penuh
                    </button>`
                  : `<button type="button" id="edu-voice-btn" class="btn btn-outline btn-sm">
                      ${voiceEnabled ? '🔊 Narasi Suara: ON' : '🔈 Narasi Suara'}
                    </button>`
              }
              <button type="button" id="edu-watched-btn" class="btn ${isCurrentWatched ? 'btn-secondary' : 'btn-primary'} btn-sm">
                ${isCurrentWatched ? '✓ Sudah Ditonton' : 'Tandai Selesai'}
              </button>
            </div>

            ${
              !activeVideoUrl
                ? `
              <label class="btn btn-secondary btn-sm btn-block" style="cursor:pointer;">
                📤 Pasang File Video MP4 untuk Episode Ini
                <input id="edu-upload-input" type="file" accept="video/mp4,video/*" class="hidden" />
              </label>
            `
                : hasCustomVideo
                ? `
              <button type="button" id="edu-reset-video-btn" class="btn btn-ghost btn-sm btn-block">
                ${currentEpisode.videoSrc ? 'Kembalikan ke Video Bawaan Episode Ini' : 'Hapus Video Unggahan (Kembali ke Mode Simulasi)'}
              </button>
            `
                : ''
            }
          </div>
        </div>

        <div class="col-stack">
          <div class="card">
            <div class="card-title">📚 Daftar Episode Kurikulum</div>
            <div class="pill-row">
              ${EDUCATION_CATEGORIES.map(
                (cat) => `
                <button type="button" class="pill-btn ${activeCategory === cat.id ? 'active' : ''}" data-cat="${escapeHTML(cat.id)}">
                  ${escapeHTML(cat.label)}
                </button>
              `
              ).join('')}
            </div>

            <div>
              ${filtered
                .map((ep) => {
                  const watched = watchedSet.has(ep.id);
                  const active = ep.id === currentEpisode.id;
                  return `
                    <div class="episode-card ${active ? 'active' : ''}" data-ep="${escapeHTML(ep.id)}">
                      <div style="flex:1;">
                        <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap; margin-bottom:3px;">
                          <span class="badge badge-neutral">${escapeHTML(ep.categoryLabel)} • Eps ${ep.episodeNumber}</span>
                          ${ep.videoSrc ? '<span class="badge badge-low">MP4</span>' : `<span class="muted-text" style="font-size:0.74rem;">⏱ ${escapeHTML(ep.durationLabel)}</span>`}
                          ${watched ? '<span class="badge badge-normal">✓ Selesai</span>' : ''}
                        </div>
                        <div style="font-weight:700; font-size:0.88rem;">${escapeHTML(ep.title)}</div>
                      </div>
                      <span style="font-size:1.2rem;">${active ? '▶' : '🎬'}</span>
                    </div>
                  `;
                })
                .join('')}
            </div>
          </div>
        </div>
      </div>
    `;

    // Bind native <video> ended event if MP4 active
    const nativeVideo = container.querySelector('#edu-native-video');
    if (nativeVideo) {
      nativeVideo.addEventListener('ended', () => {
        markEpisodeWatched(user.id, currentEpisode.id, true);
        showToast(`Episode "${currentEpisode.title}" selesai ditonton!`);
        render();
      });
      nativeVideo.addEventListener('error', () => {
        showToast('Video gagal dimuat. Pastikan aplikasi dijalankan lewat start-diaora.bat lalu muat ulang halaman.');
      });
      container.querySelector('#edu-fullscreen-btn')?.addEventListener('click', () => {
        const req = nativeVideo.requestFullscreen || nativeVideo.webkitRequestFullscreen || nativeVideo.webkitEnterFullscreen;
        if (req) {
          try {
            const p = req.call(nativeVideo);
            if (p && typeof p.catch === 'function') p.catch(() => {});
          } catch {
            /* abaikan */
          }
        }
      });
    } else {
      const canvas = container.querySelector('#edu-video-canvas');
      drawVideoScene(canvas, currentEpisode, progressSec, isPlaying);

      container.querySelector('#edu-play-btn')?.addEventListener('click', () => {
        if (isPlaying) {
          stopPlayback();
          render();
        } else {
          if (progressSec >= currentEpisode.durationSec) {
            progressSec = 0;
          }
          isPlaying = true;
          lastSpokenScene = -1;
          speakCurrentScene();
          timerId = window.setInterval(() => {
            progressSec += 0.25;
            if (progressSec >= currentEpisode.durationSec) {
              progressSec = currentEpisode.durationSec;
              stopPlayback();
              markEpisodeWatched(user.id, currentEpisode.id, true);
              showToast(`Episode "${currentEpisode.title}" selesai ditonton!`);
              render();
              return;
            }
            speakCurrentScene();
            const c = container.querySelector('#edu-video-canvas');
            const seek = container.querySelector('#edu-seek');
            const lbl = container.querySelector('#edu-time-label');
            if (c) drawVideoScene(c, currentEpisode, progressSec, true);
            if (seek) seek.value = String(progressSec);
            if (lbl) lbl.textContent = `${formatTimer(progressSec)} / ${formatTimer(currentEpisode.durationSec)}`;
          }, 250);
          render();
        }
      });

      container.querySelector('#edu-seek')?.addEventListener('input', (e) => {
        progressSec = Number(e.target.value);
        lastSpokenScene = -1;
        const c = container.querySelector('#edu-video-canvas');
        const lbl = container.querySelector('#edu-time-label');
        if (c) drawVideoScene(c, currentEpisode, progressSec, isPlaying);
        if (lbl) lbl.textContent = `${formatTimer(progressSec)} / ${formatTimer(currentEpisode.durationSec)}`;
      });

      container.querySelector('#edu-voice-btn')?.addEventListener('click', () => {
        voiceEnabled = !voiceEnabled;
        lastSpokenScene = -1;
        if (!voiceEnabled && 'speechSynthesis' in window) {
          window.speechSynthesis.cancel();
        } else if (voiceEnabled && isPlaying) {
          speakCurrentScene();
        }
        render();
      });
    }

    container.querySelector('#edu-upload-input')?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      await saveEpisodeVideoBlob(currentEpisode.id, file);
      revokeCustomUrl();
      stopPlayback();
      showToast(`Video "${file.name}" berhasil dipasang ke ${currentEpisode.categoryLabel} Eps ${currentEpisode.episodeNumber}!`);
      render();
    });

    container.querySelector('#edu-reset-video-btn')?.addEventListener('click', async () => {
      await deleteEpisodeVideoBlob(currentEpisode.id);
      revokeCustomUrl();
      showToast('Video kustom dihapus.');
      render();
    });

    container.querySelector('#edu-watched-btn')?.addEventListener('click', () => {
      markEpisodeWatched(user.id, currentEpisode.id, !isCurrentWatched);
      showToast(!isCurrentWatched ? 'Episode ditandai selesai ditonton.' : 'Status selesai dibatalkan.');
      render();
    });

    container.querySelectorAll('[data-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeCategory = btn.dataset.cat;
        render();
      });
    });

    container.querySelectorAll('[data-ep]').forEach((card) => {
      card.addEventListener('click', () => {
        const ep = EDUCATION_EPISODES.find((item) => item.id === card.dataset.ep);
        if (!ep) return;
        stopPlayback();
        progressSec = 0;
        lastSpokenScene = -1;
        currentEpisode = ep;
        render();
      });
    });
  };

  render();

  const handleResize = () => {
    const c = container.querySelector('#edu-video-canvas');
    if (c) drawVideoScene(c, currentEpisode, progressSec, isPlaying);
  };
  window.addEventListener('resize', handleResize);

  return () => {
    window.removeEventListener('resize', handleResize);
    stopPlayback();
    revokeCustomUrl();
  };
}
