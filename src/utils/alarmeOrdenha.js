// Utilitários do alarme de ordenha do AMARternar+.
// Calcula o horário da próxima ordenha, toca o som, vibra, mostra a
// notificação do sistema e gera o arquivo .ics para a agenda do celular.

export const DEFAULT_ALARM_SETTINGS = {
  enabled: false,
  mode: 'auto', // 'auto' = média dos últimos intervalos | 'interval' = intervalo fixo
  intervalMinutes: 180,
  leadMinutes: 0,
  sound: true,
  vibrate: true,
  snoozeMinutes: 10,
};

const MIN_INTERVAL = 30 * 60 * 1000; // ignora intervalos menores que 30 min
const MAX_INTERVAL = 12 * 60 * 60 * 1000; // ignora intervalos maiores que 12 h

function sortByDateDesc(records = []) {
  return [...records]
    .filter((record) => record?.date && !Number.isNaN(new Date(record.date).getTime()))
    .sort((a, b) => new Date(b.date) - new Date(a.date));
}

// Retorna a data estimada da próxima ordenha ou null.
export function computeNextPumping(records, settings = DEFAULT_ALARM_SETTINGS) {
  const sorted = sortByDateDesc(records);

  if (sorted.length === 0) {
    return null;
  }

  const last = new Date(sorted[0].date).getTime();
  const fixedInterval = (Number(settings?.intervalMinutes) || 180) * 60 * 1000;

  if (settings?.mode === 'interval') {
    return new Date(last + fixedInterval);
  }

  const intervals = [];

  for (let index = 0; index < Math.min(sorted.length - 1, 5); index += 1) {
    const diff = new Date(sorted[index].date) - new Date(sorted[index + 1].date);

    if (diff >= MIN_INTERVAL && diff <= MAX_INTERVAL) {
      intervals.push(diff);
    }
  }

  const average = intervals.length
    ? intervals.reduce((total, value) => total + value, 0) / intervals.length
    : fixedInterval;

  return new Date(last + average);
}

// Horário em que o alarme deve tocar (próxima ordenha menos a antecedência).
export function computeAlarmTime(records, settings, snoozedUntil) {
  if (!settings?.enabled) {
    return null;
  }

  if (snoozedUntil && new Date(snoozedUntil).getTime() > Date.now()) {
    return new Date(snoozedUntil);
  }

  const next = computeNextPumping(records, settings);

  if (!next) {
    return null;
  }

  return new Date(next.getTime() - (Number(settings.leadMinutes) || 0) * 60 * 1000);
}

// ---------- Som ----------
let audioContext = null;

function getAudioContext() {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;

  if (!AudioCtx) {
    return null;
  }

  if (!audioContext) {
    audioContext = new AudioCtx();
  }

  return audioContext;
}

// Chamado num clique da usuária para liberar o áudio no navegador.
export function unlockAudio() {
  const context = getAudioContext();

  if (context && context.state === 'suspended') {
    context.resume().catch(() => {});
  }
}

// Toca um toque suave de três notas.
export function playChime() {
  const context = getAudioContext();

  if (!context) {
    return;
  }

  if (context.state === 'suspended') {
    context.resume().catch(() => {});
  }

  const notes = [659.25, 783.99, 1046.5];
  const start = context.currentTime + 0.05;

  notes.forEach((frequency, index) => {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const noteStart = start + index * 0.28;

    oscillator.type = 'sine';
    oscillator.frequency.value = frequency;

    gain.gain.setValueAtTime(0.0001, noteStart);
    gain.gain.exponentialRampToValueAtTime(0.35, noteStart + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, noteStart + 0.6);

    oscillator.connect(gain);
    gain.connect(context.destination);

    oscillator.start(noteStart);
    oscillator.stop(noteStart + 0.65);
  });
}

export function vibrate() {
  if (navigator.vibrate) {
    navigator.vibrate([400, 200, 400, 200, 400]);
  }
}

// ---------- Notificações ----------
export function notificationsSupported() {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function notificationPermission() {
  return notificationsSupported() ? Notification.permission : 'unsupported';
}

export async function requestNotificationPermission() {
  if (!notificationsSupported()) {
    return 'unsupported';
  }

  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export async function showSystemNotification(title, body) {
  if (notificationPermission() !== 'granted') {
    return false;
  }

  const options = {
    body,
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    tag: 'amarternar-ordenha',
    renotify: true,
    requireInteraction: true,
    vibrate: [400, 200, 400],
    data: { url: '/?aba=ordenha' },
  };

  try {
    if ('serviceWorker' in navigator) {
      const registration = await navigator.serviceWorker.getRegistration();

      if (registration) {
        await registration.showNotification(title, options);
        return true;
      }
    }

    new Notification(title, options);
    return true;
  } catch {
    return false;
  }
}

// ---------- Agenda (.ics) ----------
function toIcsDate(date) {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

// Gera um evento com alarme nativo, que toca mesmo com o app fechado.
export function downloadIcs(date, { title, description, leadMinutes = 0 }) {
  const end = new Date(date.getTime() + 20 * 60 * 1000);
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//AMARternar+//Alarme de ordenha//PT-BR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:ordenha-${date.getTime()}@amarternar-plus`,
    `DTSTAMP:${toIcsDate(new Date())}`,
    `DTSTART:${toIcsDate(date)}`,
    `DTEND:${toIcsDate(end)}`,
    `SUMMARY:${title}`,
    `DESCRIPTION:${description}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${title}`,
    `TRIGGER:-PT${Math.max(0, Number(leadMinutes) || 0)}M`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');

  link.href = url;
  link.download = 'proxima-ordenha.ics';
  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
