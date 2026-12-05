import { addDaysISO, formatShortDateID, toLocalDateISO } from '../clinical.js';

/**
 * Renders a daily glucose chart on an HTML5 canvas showing Puasa vs Sewaktu readings per day.
 */
export function renderDailyGlucoseChart(canvas, logs = [], daysCount = 7) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  const width = Math.max(260, rect.width || 360);
  const height = Math.max(200, rect.height || 220);

  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  const today = toLocalDateISO();
  const dates = [];
  for (let i = daysCount - 1; i >= 0; i--) {
    dates.push(addDaysISO(today, -i));
  }

  // Group daily average (or single reading) for Puasa and Sewaktu
  const byDate = {};
  dates.forEach((d) => {
    byDate[d] = { puasa: [], sewaktu: [] };
  });

  logs.forEach((log) => {
    if (byDate[log.date]) {
      if (log.type === 'puasa') byDate[log.date].puasa.push(Number(log.value));
      else byDate[log.date].sewaktu.push(Number(log.value));
    }
  });

  const avg = (arr) => (arr.length ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : null);

  const puasaSeries = dates.map((d) => avg(byDate[d].puasa));
  const sewaktuSeries = dates.map((d) => avg(byDate[d].sewaktu));

  const allVals = [...puasaSeries, ...sewaktuSeries].filter((v) => v !== null);
  const maxVal = Math.max(220, ...(allVals.length ? allVals : [180])) + 20;
  const minVal = Math.min(50, ...(allVals.length ? allVals : [70]));

  const pad = { top: 18, right: 16, bottom: 32, left: 38 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const xPos = (idx) => {
    if (dates.length <= 1) return pad.left + plotW / 2;
    return pad.left + (idx / (dates.length - 1)) * plotW;
  };
  const yPos = (val) => {
    const ratio = (val - minVal) / (maxVal - minVal || 1);
    return pad.top + plotH - ratio * plotH;
  };

  // Normal target band (70-140 mg/dL)
  const yTopBand = yPos(140);
  const yBotBand = yPos(70);
  ctx.fillStyle = 'rgba(22, 163, 74, 0.08)';
  ctx.fillRect(pad.left, yTopBand, plotW, Math.max(2, yBotBand - yTopBand));

  // Horizontal grid lines & Y axis labels
  const gridTicks = [70, 100, 140, 200];
  if (maxVal > 240) gridTicks.push(Math.round(maxVal - 15));
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';

  gridTicks.forEach((t) => {
    if (t < minVal || t > maxVal) return;
    const y = yPos(t);
    ctx.strokeStyle = t === 140 || t === 70 ? 'rgba(13, 124, 102, 0.25)' : '#e5eeeb';
    ctx.lineWidth = 1;
    ctx.setLineDash(t === 140 ? [4, 4] : []);
    ctx.beginPath();
    ctx.moveTo(pad.left, y);
    ctx.lineTo(width - pad.right, y);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#6f857f';
    ctx.fillText(String(t), pad.left - 6, y);
  });

  // X axis labels (skip intermediate labels on 14/30-day charts)
  const step = daysCount <= 7 ? 1 : daysCount <= 14 ? 2 : 5;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  dates.forEach((d, idx) => {
    if (idx % step === 0 || idx === dates.length - 1) {
      ctx.fillStyle = '#6f857f';
      ctx.fillText(formatShortDateID(d), xPos(idx), height - pad.bottom + 8);
    }
  });

  const drawSeries = (series, color) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    let started = false;
    series.forEach((val, idx) => {
      if (val === null) {
        started = false;
        return;
      }
      const x = xPos(idx);
      const y = yPos(val);
      if (!started) {
        ctx.moveTo(x, y);
        started = true;
      } else {
        ctx.lineTo(x, y);
      }
    });
    ctx.stroke();

    // Points & value labels (if <= 14 days)
    series.forEach((val, idx) => {
      if (val === null) return;
      const x = xPos(idx);
      const y = yPos(val);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x, y, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      if (daysCount <= 7) {
        ctx.fillStyle = color;
        ctx.font = 'bold 10px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(String(val), x, y - 7);
      }
    });
  };

  drawSeries(puasaSeries, '#0d7c66');
  drawSeries(sewaktuSeries, '#f59e0b');

  if (allVals.length === 0) {
    ctx.fillStyle = '#6f857f';
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Belum ada data gula darah pada rentang hari ini.', width / 2, height / 2);
  }
}
