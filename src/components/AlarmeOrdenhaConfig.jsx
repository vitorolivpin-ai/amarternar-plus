import { useEffect, useState } from 'react';
import {
  AlarmClock,
  Bell,
  BellOff,
  CalendarPlus,
  ChevronDown,
  Info,
  Volume2,
} from 'lucide-react';

import { useStore } from '../store';
import {
  DEFAULT_ALARM_SETTINGS,
  computeAlarmTime,
  computeNextPumping,
  downloadIcs,
  notificationPermission,
  playChime,
  requestNotificationPermission,
  unlockAudio,
} from '../utils/alarmeOrdenha';

const TEXT = {
  pt: {
    title: 'Alarme da próxima ordenha',
    subtitle: 'O app avisa você quando chegar a hora, com base nos seus registros.',
    on: 'Ligado',
    off: 'Desligado',
    turnOn: 'Ligar alarme',
    turnOff: 'Desligar alarme',
    nextAlarm: 'Próximo alarme',
    snoozed: 'adiado',
    rang: (time) => `O alarme tocou às ${time}. Registre a ordenha para programar o próximo.`,
    settings: 'Ajustar alarme',
    noRecords: 'Registre a primeira ordenha para o alarme ser programado.',
    mode: 'Como calcular o horário',
    modeAuto: 'Pela minha rotina',
    modeAutoHint: 'média dos últimos intervalos',
    modeInterval: 'Intervalo fixo',
    modeIntervalHint: 'sempre o mesmo tempo',
    every: 'A cada',
    hours: 'h',
    lead: 'Avisar com antecedência',
    leadOnTime: 'Na hora',
    sound: 'Som',
    vibration: 'Vibração',
    test: 'Testar som',
    calendar: 'Adicionar à agenda do celular',
    calendarHint: 'Cria um lembrete na agenda que toca mesmo com o app fechado.',
    blocked:
      'As notificações estão bloqueadas neste navegador. Libere nas configurações do site para receber o aviso fora do app.',
    unsupported:
      'Este navegador não mostra notificações. O aviso aparece na tela quando o app estiver aberto.',
    tip:
      'Dica: para o aviso funcionar com o celular bloqueado, instale o AMARternar+ na tela inicial e use também "Adicionar à agenda".',
    eventTitle: 'Hora da ordenha - AMARternar+',
    eventDescription: 'Lembrete criado pelo AMARternar+. Registre a ordenha no app ao terminar.',
  },
  en: {
    title: 'Next pumping alarm',
    subtitle: 'The app reminds you when it is time, based on your records.',
    on: 'On',
    off: 'Off',
    turnOn: 'Turn alarm on',
    turnOff: 'Turn alarm off',
    nextAlarm: 'Next alarm',
    snoozed: 'snoozed',
    rang: (time) => `The alarm rang at ${time}. Log your session to schedule the next one.`,
    settings: 'Alarm settings',
    noRecords: 'Log your first pumping session to schedule the alarm.',
    mode: 'How to calculate the time',
    modeAuto: 'From my routine',
    modeAutoHint: 'average of recent intervals',
    modeInterval: 'Fixed interval',
    modeIntervalHint: 'always the same time',
    every: 'Every',
    hours: 'h',
    lead: 'Remind me in advance',
    leadOnTime: 'On time',
    sound: 'Sound',
    vibration: 'Vibration',
    test: 'Test sound',
    calendar: 'Add to phone calendar',
    calendarHint: 'Creates a calendar reminder that rings even when the app is closed.',
    blocked:
      'Notifications are blocked in this browser. Allow them in the site settings to be alerted outside the app.',
    unsupported:
      'This browser does not show notifications. The alert appears on screen while the app is open.',
    tip:
      'Tip: to be alerted with the phone locked, install AMARternar+ on your home screen and also use "Add to calendar".',
    eventTitle: 'Time to pump - AMARternar+',
    eventDescription: 'Reminder created by AMARternar+. Log the session in the app when you finish.',
  },
};

const INTERVAL_OPTIONS = [120, 150, 180, 210, 240, 300];
const LEAD_OPTIONS = [0, 5, 10, 15];

export default function AlarmeOrdenhaConfig() {
  const {
    language,
    ordenhaRecords,
    pumpingAlarm,
    alarmSnoozedUntil,
    lastAlarmFiredFor,
    setPumpingAlarm,
  } = useStore();

  const [showSettings, setShowSettings] = useState(false);

  const text = TEXT[language] || TEXT.pt;
  const locale = language === 'en' ? 'en-US' : 'pt-BR';
  const settings = { ...DEFAULT_ALARM_SETTINGS, ...pumpingAlarm };
  const [permission, setPermission] = useState(notificationPermission());

  useEffect(() => {
    setPermission(notificationPermission());
  }, [settings.enabled]);

  const alarmTime = computeAlarmTime(ordenhaRecords, settings, alarmSnoozedUntil);
  const nextPumping = computeNextPumping(ordenhaRecords, settings);
  const alreadyRang =
    alarmTime && lastAlarmFiredFor === alarmTime.toISOString();
  const isSnoozed =
    alarmSnoozedUntil && new Date(alarmSnoozedUntil).getTime() > Date.now();

  function formatTime(date) {
    const sameDay = date.toDateString() === new Date().toDateString();

    return date.toLocaleString(locale, {
      ...(sameDay ? {} : { day: '2-digit', month: '2-digit' }),
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  async function toggleEnabled() {
    unlockAudio();

    if (!settings.enabled) {
      const result = await requestNotificationPermission();
      setPermission(result);
    }

    setPumpingAlarm({ enabled: !settings.enabled });
  }

  function handleCalendar() {
    if (!nextPumping) return;

    downloadIcs(nextPumping, {
      title: text.eventTitle,
      description: text.eventDescription,
      leadMinutes: settings.leadMinutes,
    });
  }

  const optionClass = (active) =>
    `flex-1 rounded-xl px-3 py-2 text-sm font-medium transition-all ${
      active
        ? 'bg-gradient-to-r from-[#FFCBA4] to-[#DCD0FF] text-[#4A3B5C] shadow-md'
        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
    }`;

  return (
    <section
      className="rounded-2xl border border-[#E6E6FA]/30 bg-white p-4 shadow-sm"
      aria-labelledby="alarme-config-titulo"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E6E6FA]/40">
            <AlarmClock className="h-5 w-5 text-[#B8A9C9]" />
          </div>

          <div>
            <h3 id="alarme-config-titulo" className="text-base font-semibold text-gray-700">
              {text.title}
            </h3>
            <p className="text-sm text-gray-500">{text.subtitle}</p>
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={settings.enabled}
          aria-label={settings.enabled ? text.turnOff : text.turnOn}
          onClick={toggleEnabled}
          className={`relative h-8 w-14 shrink-0 rounded-full transition-colors ${
            settings.enabled ? 'bg-[#B8A9C9]' : 'bg-gray-300'
          }`}
        >
          <span
            className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all ${
              settings.enabled ? 'left-7' : 'left-1'
            }`}
          />
        </button>
      </div>

      {settings.enabled && (
        <div className="mt-4 space-y-4">
          <div className="flex items-center gap-3 rounded-xl bg-gradient-to-r from-[#E6E6FA]/40 to-[#FFDAB9]/40 p-3">
            <Bell className="h-5 w-5 shrink-0 text-[#B8A9C9]" />
            {alarmTime && alreadyRang ? (
              <p className="text-base text-gray-700">{text.rang(formatTime(alarmTime))}</p>
            ) : alarmTime ? (
              <p className="text-base text-gray-700">
                {text.nextAlarm}:{' '}
                <strong className="text-[#6B5A85]">{formatTime(alarmTime)}</strong>
                {isSnoozed ? ` (${text.snoozed})` : ''}
              </p>
            ) : (
              <p className="text-base text-gray-600">{text.noRecords}</p>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowSettings(!showSettings)}
            aria-expanded={showSettings}
            className="flex w-full items-center justify-between rounded-xl bg-gray-50 px-4 py-3 text-base font-medium text-gray-700 hover:bg-gray-100"
          >
            {text.settings}
            <ChevronDown
              className={`h-5 w-5 transition-transform ${showSettings ? 'rotate-180' : ''}`}
            />
          </button>

          {showSettings && (
            <div className="space-y-4">
              <div>
                <p className="mb-2 text-sm font-medium text-gray-600">{text.mode}</p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setPumpingAlarm({ mode: 'auto' })}
                    className={optionClass(settings.mode === 'auto')}
                    aria-pressed={settings.mode === 'auto'}
                  >
                    {text.modeAuto}
                    <span className="block text-xs font-normal opacity-90">{text.modeAutoHint}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPumpingAlarm({ mode: 'interval' })}
                    className={optionClass(settings.mode === 'interval')}
                    aria-pressed={settings.mode === 'interval'}
                  >
                    {text.modeInterval}
                    <span className="block text-xs font-normal opacity-90">{text.modeIntervalHint}</span>
                  </button>
                </div>
              </div>

              {settings.mode === 'interval' && (
                <div>
                  <p className="mb-2 text-sm font-medium text-gray-600">{text.every}</p>
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                    {INTERVAL_OPTIONS.map((minutes) => (
                      <button
                        key={minutes}
                        type="button"
                        onClick={() => setPumpingAlarm({ intervalMinutes: minutes })}
                        className={optionClass(settings.intervalMinutes === minutes)}
                        aria-pressed={settings.intervalMinutes === minutes}
                      >
                        {(minutes / 60).toLocaleString(locale)}
                        {text.hours}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <p className="mb-2 text-sm font-medium text-gray-600">{text.lead}</p>
                <div className="grid grid-cols-4 gap-2">
                  {LEAD_OPTIONS.map((minutes) => (
                    <button
                      key={minutes}
                      type="button"
                      onClick={() => setPumpingAlarm({ leadMinutes: minutes })}
                      className={optionClass(settings.leadMinutes === minutes)}
                      aria-pressed={settings.leadMinutes === minutes}
                    >
                      {minutes === 0 ? text.leadOnTime : `${minutes} min`}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <label className="flex items-center gap-2 text-base text-gray-700">
                  <input
                    type="checkbox"
                    checked={settings.sound}
                    onChange={(event) => setPumpingAlarm({ sound: event.target.checked })}
                    className="h-5 w-5 accent-[#B8A9C9]"
                  />
                  {text.sound}
                </label>

                <label className="flex items-center gap-2 text-base text-gray-700">
                  <input
                    type="checkbox"
                    checked={settings.vibrate}
                    onChange={(event) => setPumpingAlarm({ vibrate: event.target.checked })}
                    className="h-5 w-5 accent-[#B8A9C9]"
                  />
                  {text.vibration}
                </label>

                <button
                  type="button"
                  onClick={() => {
                    unlockAudio();
                    playChime();
                  }}
                  className="ml-auto flex items-center gap-1 rounded-xl bg-[#F5F0FF] px-3 py-2 text-sm font-medium text-[#6B5A85] hover:bg-[#E6E6FA]"
                >
                  <Volume2 className="h-4 w-4" />
                  {text.test}
                </button>
              </div>
            </div>
          )}

          <div>
            <button
              type="button"
              onClick={handleCalendar}
              disabled={!nextPumping}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#DCD0FF] py-3 text-base font-medium text-[#6B5A85] hover:bg-[#F5F0FF] disabled:opacity-50"
            >
              <CalendarPlus className="h-5 w-5" />
              {text.calendar}
            </button>
            <p className="mt-1 text-center text-xs text-gray-500">{text.calendarHint}</p>
          </div>

          {(permission === 'denied' || permission === 'unsupported') && (
            <div className="flex gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
              <BellOff className="h-5 w-5 shrink-0" />
              <p>{permission === 'denied' ? text.blocked : text.unsupported}</p>
            </div>
          )}

          <div className="flex gap-2 rounded-xl bg-[#F5F0FF] p-3 text-sm text-gray-600">
            <Info className="h-5 w-5 shrink-0 text-[#B8A9C9]" />
            <p>{text.tip}</p>
          </div>
        </div>
      )}
    </section>
  );
}
