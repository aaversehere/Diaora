import { currentTimeHHMM, daysBetweenISO, toLocalDateISO } from './clinical.js';
import { getPatientData, markMedicationTaken } from './storage.js';

class AlarmService {
  constructor() {
    this.audioCtx = null;
    this.tickerId = null;
    this.chimeLoopId = null;
    this.activeAlarm = null; // { kind, id, title, subtitle, detail, time }
    this.snoozedUntil = {}; // key -> timestamp ms
    this.dismissedMinuteKeys = new Set(); // `${id}_${date}_${HHMM}`
    this.onAlarmChange = null;
    this.onDataChange = null;
    this.patientId = null;
  }

  ensureAudioContext() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    if (!this.audioCtx) {
      this.audioCtx = new AudioContextClass();
    }
    if (this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }
    return this.audioCtx;
  }

  playBellChime() {
    const ctx = this.ensureAudioContext();
    if (!ctx) return false;

    const now = ctx.currentTime;
    const playStrike = (offset, baseFreq) => {
      const partials = [
        { mult: 1, gain: 0.28, dur: 1.1 },
        { mult: 2.0, gain: 0.14, dur: 0.8 },
        { mult: 3.01, gain: 0.08, dur: 0.55 }
      ];
      partials.forEach((p) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(baseFreq * p.mult, now + offset);

        gain.gain.setValueAtTime(0.0001, now + offset);
        gain.gain.exponentialRampToValueAtTime(p.gain, now + offset + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + p.dur);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + p.dur + 0.05);
      });
    };

    // Double chime: Ting-Tang!
    playStrike(0, 880);
    playStrike(0.32, 1046.5);
    return true;
  }

  async requestNotificationPermission() {
    if (!('Notification' in window)) return 'unsupported';
    if (Notification.permission === 'granted') return 'granted';
    if (Notification.permission === 'denied') return 'denied';
    try {
      return await Notification.requestPermission();
    } catch {
      return 'default';
    }
  }

  sendBrowserNotification(title, body) {
    if ('Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification(title, {
          body,
          icon: './assets/icon.svg',
          tag: 'diaora-alarm'
        });
      } catch {
        // Ignore browser notification errors in restricted contexts
      }
    }
  }

  start(patientId, { onAlarmChange, onDataChange }) {
    this.stop();
    this.patientId = patientId;
    this.onAlarmChange = onAlarmChange;
    this.onDataChange = onDataChange;

    if (!patientId) return;

    this.checkNow();
    this.tickerId = window.setInterval(() => this.checkNow(), 1000);
  }

  stop() {
    if (this.tickerId) {
      clearInterval(this.tickerId);
      this.tickerId = null;
    }
    this.stopChimeLoop();
    this.activeAlarm = null;
    this.patientId = null;
    if (this.onAlarmChange) this.onAlarmChange(null);
  }

  startChimeLoop() {
    this.stopChimeLoop();
    this.playBellChime();
    this.chimeLoopId = window.setInterval(() => {
      if (this.activeAlarm) {
        this.playBellChime();
      }
    }, 3200);
  }

  stopChimeLoop() {
    if (this.chimeLoopId) {
      clearInterval(this.chimeLoopId);
      this.chimeLoopId = null;
    }
  }

  triggerAlarm(alarmObj, { openModal = true } = {}) {
    this.activeAlarm = { ...alarmObj, openModal };
    this.startChimeLoop();
    this.sendBrowserNotification(alarmObj.title, alarmObj.subtitle);
    if (this.onAlarmChange) {
      this.onAlarmChange(this.activeAlarm);
    }
  }

  triggerTestBell() {
    this.requestNotificationPermission();
    this.triggerAlarm({
      kind: 'test',
      id: 'test_bell',
      title: 'Tes Lonceng Pengingat Diaora',
      subtitle: 'Lonceng berdering aktif! Suara & notifikasi pengingat siap digunakan.',
      detail: 'Setiap kali jam pengingat insulin atau obat Anda tiba, lonceng ini akan berdering otomatis.',
      time: currentTimeHHMM()
    });
  }

  confirmActiveAlarm() {
    if (!this.activeAlarm || !this.patientId) {
      this.silenceActiveAlarm();
      return;
    }
    const today = toLocalDateISO();
    if (this.activeAlarm.kind === 'medication') {
      markMedicationTaken(this.patientId, this.activeAlarm.id, today);
      if (this.onDataChange) this.onDataChange();
    }
    const key = `${this.activeAlarm.id}_${today}_${this.activeAlarm.time}`;
    this.dismissedMinuteKeys.add(key);
    delete this.snoozedUntil[this.activeAlarm.id];
    this.silenceActiveAlarm();
  }

  snoozeActiveAlarm(minutes = 10) {
    if (!this.activeAlarm) return;
    const today = toLocalDateISO();
    const key = `${this.activeAlarm.id}_${today}_${this.activeAlarm.time}`;
    this.dismissedMinuteKeys.add(key);
    this.snoozedUntil[this.activeAlarm.id] = {
      until: Date.now() + minutes * 60 * 1000,
      alarm: { ...this.activeAlarm, time: currentTimeHHMM() }
    };
    this.silenceActiveAlarm();
  }

  silenceActiveAlarm() {
    if (this.activeAlarm) {
      const today = toLocalDateISO();
      const key = `${this.activeAlarm.id}_${today}_${this.activeAlarm.time}`;
      this.dismissedMinuteKeys.add(key);
    }
    this.stopChimeLoop();
    this.activeAlarm = null;
    if (this.onAlarmChange) this.onAlarmChange(null);
  }

  getTodayPendingCount() {
    if (!this.patientId) return 0;
    const today = toLocalDateISO();
    const data = getPatientData(this.patientId);
    return (data.medReminders || []).filter(
      (r) => r.active && !(r.takenDates || []).includes(today)
    ).length;
  }

  checkNow() {
    if (!this.patientId || this.activeAlarm) return;

    const now = new Date();
    const today = toLocalDateISO(now);
    const hhmm = currentTimeHHMM(now);
    const data = getPatientData(this.patientId);

    // 1. Check snoozed alarms
    for (const [id, entry] of Object.entries(this.snoozedUntil)) {
      if (Date.now() >= entry.until) {
        delete this.snoozedUntil[id];
        this.triggerAlarm({
          ...entry.alarm,
          subtitle: `Pengingat tunda kembali berdering (${hhmm}).`
        });
        return;
      }
    }

    // 2. Check daily medication & insulin schedules
    for (const rem of data.medReminders || []) {
      if (!rem.active) continue;
      if ((rem.takenDates || []).includes(today)) continue;
      if (rem.time !== hhmm) continue;

      const key = `${rem.id}_${today}_${hhmm}`;
      if (this.dismissedMinuteKeys.has(key)) continue;

      const jenisLabel = rem.category === 'insulin' ? 'Suntik Insulin' : 'Minum Obat';
      this.triggerAlarm({
        kind: 'medication',
        id: rem.id,
        title: `Waktunya ${jenisLabel}!`,
        subtitle: `Jadwal pukul ${rem.time} telah tiba.`,
        detail: `${rem.name} — Dosis: ${rem.dose}`,
        time: rem.time
      });
      return;
    }

    // 3. Check 2-week routine control schedule (H-1 & H-0 at configured hour)
    const sched = data.controlSchedule;
    if (sched && sched.nextControlDate) {
      const remTime = sched.reminderTime || '08:00';
      const diff = daysBetweenISO(today, sched.nextControlDate);
      if ((diff === 0 || diff === 1) && hhmm === remTime) {
        const key = `control_${today}_${hhmm}`;
        if (!this.dismissedMinuteKeys.has(key)) {
          this.triggerAlarm({
            kind: 'control',
            id: 'control_visit',
            title: diff === 0 ? 'Hari Ini Jadwal Kontrol 2 Minggu!' : 'Besok Jadwal Kontrol Rutin',
            subtitle: `Pengingat kontrol kesehatan pukul ${remTime}.`,
            detail: `${sched.facility || 'Fasilitas Kesehatan'} (${sched.doctorName || 'Dokter/Nakes'}) — ${sched.notes || ''}`,
            time: remTime
          });
        }
      }
    }
  }
}

export const alarmService = new AlarmService();
