import { useEffect, useRef, useState } from 'react';
import { AlarmClock, BellRing, Droplets, X } from 'lucide-react';

import { useStore } from '../store';
import {
  DEFAULT_ALARM_SETTINGS,
  computeAlarmTime,
  playChime,
  showSystemNotification,
  unlockAudio,
  vibrate,
} from '../utils/alarmeOrdenha';

const TEXT = {
  pt: {
    title: 'Hora da ordenha',
    body: 'Está na hora da sua próxima ordenha. Registre quando terminar para o app calcular a seguinte.',
    early: (minutes) => `Sua próxima ordenha é em ${minutes} min.`,
    registerNow: 'Registrar ordenha agora',
    snooze: (minutes) => `Adiar ${minutes} min`,
    dismiss: 'Dispensar',
    close: 'Fechar aviso',
  },
  en: {
    title: 'Time to pump',
    body: 'It is time for your next pumping session. Log it when you finish so the app can estimate the next one.',
    early: (minutes) => `Your next pumping session is in ${minutes} min.`,
    registerNow: 'Log pumping now',
    snooze: (minutes) => `Snooze ${minutes} min`,
    dismiss: 'Dismiss',
    close: 'Close alert',
  },
};

// Fica montado enquanto a usuária está logada. Verifica a cada 15 segundos
// se chegou a hora do alarme e, quando chega, mostra o aviso na tela,
// toca o som, vibra e envia a notificação do sistema.
export default function AlarmeOrdenhaAviso({ onOpenOrdenha }) {
  const {
    language,
    ordenhaRecords,
    pumpingAlarm,
    alarmSnoozedUntil,
    lastAlarmFiredFor,
    markAlarmFired,
    snoozePumpingAlarm,
    requestOpenPumpingForm,
  } = useStore();

  const [ringing, setRinging] = useState(false);
  const repeatRef = useRef(null);

  const text = TEXT[language] || TEXT.pt;
  const settings = { ...DEFAULT_ALARM_SETTINGS, ...pumpingAlarm };
  const alarmTime = computeAlarmTime(ordenhaRecords, settings, alarmSnoozedUntil);
  const alarmKey = alarmTime ? alarmTime.toISOString() : null;
  const lead = Number(settings.leadMinutes) || 0;

  function stopRepeating() {
    if (repeatRef.current) {
      clearInterval(repeatRef.current);
      repeatRef.current = null;
    }
  }

  function fire() {
    markAlarmFired(alarmKey);
    setRinging(true);

    const body = lead > 0 ? `${text.early(lead)} ${text.body}` : text.body;

    showSystemNotification(text.title, body);

    const ring = () => {
      if (settings.sound) playChime();
      if (settings.vibrate) vibrate();
    };

    ring();
    stopRepeating();

    // Repete o toque a cada 20 s, por até 2 minutos, até a usuária responder.
    let count = 0;
    repeatRef.current = setInterval(() => {
      count += 1;
      if (count >= 6) {
        stopRepeating();
        return;
      }
      ring();
    }, 20000);
  }

  useEffect(() => {
    if (!alarmKey || !settings.enabled) {
      return undefined;
    }

    function check() {
      if (lastAlarmFiredFor === alarmKey) {
        return;
      }

      const target = new Date(alarmKey).getTime();
      const now = Date.now();

      // Se o app ficou fechado por mais de 1 hora depois do horário, não toca
      // atrasado: apenas marca como disparado.
      if (now >= target && now - target > 60 * 60 * 1000) {
        markAlarmFired(alarmKey);
        return;
      }

      if (now >= target) {
        fire();
      }
    }

    check();

    const interval = setInterval(check, 15000);
    const delay = new Date(alarmKey).getTime() - Date.now();
    const timeout =
      delay > 0 && delay < 2 ** 31 - 1 ? setTimeout(check, delay + 250) : null;

    document.addEventListener('visibilitychange', check);

    return () => {
      clearInterval(interval);
      if (timeout) clearTimeout(timeout);
      document.removeEventListener('visibilitychange', check);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [alarmKey, lastAlarmFiredFor, settings.enabled]);

  useEffect(() => () => stopRepeating(), []);

  // O navegador só libera o som depois de um toque na página.
  useEffect(() => {
    const unlock = () => unlockAudio();
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });

    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  // Mostra o título da aba piscando enquanto o alarme está ativo.
  useEffect(() => {
    if (!ringing) return undefined;

    const original = document.title;
    let toggle = false;
    const interval = setInterval(() => {
      toggle = !toggle;
      document.title = toggle ? `⏰ ${text.title}` : original;
    }, 1000);

    return () => {
      clearInterval(interval);
      document.title = original;
    };
  }, [ringing, text.title]);

  if (!ringing) {
    return null;
  }

  function close() {
    stopRepeating();
    setRinging(false);
  }

  function handleRegister() {
    close();
    requestOpenPumpingForm();
    onOpenOrdenha?.();
  }

  function handleSnooze() {
    close();
    snoozePumpingAlarm(settings.snoozeMinutes);
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/40 p-4 sm:items-center"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="alarme-ordenha-titulo"
      aria-describedby="alarme-ordenha-texto"
    >
      <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
        <div className="mb-4 flex items-start justify-between">
          <div className="flex h-14 w-14 animate-pulse items-center justify-center rounded-2xl bg-gradient-to-br from-[#FFCBA4] to-[#DCD0FF]">
            <BellRing className="h-7 w-7 text-white" />
          </div>

          <button
            type="button"
            onClick={close}
            className="rounded-full p-2 text-gray-400 hover:bg-gray-100"
            aria-label={text.close}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <h2 id="alarme-ordenha-titulo" className="text-xl font-bold text-gray-800">
          {text.title}
        </h2>

        <p id="alarme-ordenha-texto" className="mt-2 text-base text-gray-600">
          {lead > 0 ? `${text.early(lead)} ` : ''}
          {text.body}
        </p>

        <div className="mt-6 space-y-2">
          <button
            type="button"
            onClick={handleRegister}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FFCBA4] to-[#DCD0FF] py-3 text-base font-semibold text-[#4A3B5C] shadow-md hover:shadow-lg"
          >
            <Droplets className="h-5 w-5" />
            {text.registerNow}
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleSnooze}
              className="flex items-center justify-center gap-2 rounded-xl bg-[#F5F0FF] py-3 text-base font-medium text-[#6B5A85] hover:bg-[#E6E6FA]"
            >
              <AlarmClock className="h-5 w-5" />
              {text.snooze(settings.snoozeMinutes)}
            </button>

            <button
              type="button"
              onClick={close}
              className="rounded-xl bg-gray-100 py-3 text-base font-medium text-gray-600 hover:bg-gray-200"
            >
              {text.dismiss}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
