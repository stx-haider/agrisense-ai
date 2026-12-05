import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  CalendarDays,
  CloudSun,
  Mic,
  ShieldCheck,
  Sprout,
  Stethoscope,
  Wind,
  WalletCards,
  History,
  Clock3,
  Trash2,
  Search,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { stopNeuralSpeech } from '../services/api';
import {
  ACTIVITY_HISTORY_UPDATED_EVENT,
  clearActivityHistory,
  getActivityHistory,
} from '../utils/activityHistory';

export default function Dashboard() {
  const { setActivePage, weather, t } = useLanguage();
  const [activityHistory, setActivityHistory] = useState(getActivityHistory);

  useEffect(() => {
    const refreshHistory = () => setActivityHistory(getActivityHistory());
    refreshHistory();
    window.addEventListener(ACTIVITY_HISTORY_UPDATED_EVENT, refreshHistory);
    window.addEventListener('storage', refreshHistory);
    return () => {
      window.removeEventListener(ACTIVITY_HISTORY_UPDATED_EVENT, refreshHistory);
      window.removeEventListener('storage', refreshHistory);
    };
  }, []);

  const navigate = (page) => {
    stopNeuralSpeech();
    setActivePage(page);
  };

  const modules = [
    { id: 'crop-doctor', title: 'AI Crop Doctor', subtitle: 'Diagnose crop issues', icon: Stethoscope },
    { id: 'voice-chat', title: 'Voice & Chat', subtitle: 'Ask an agriculture question', icon: Mic },
    { id: 'fasal-planner', title: 'Fasal Planner', subtitle: 'Build a complete crop plan', icon: CalendarDays },
    { id: 'farm-notebook', title: 'Farm Notebook', subtitle: 'Write crop notes, expenses & daily hisaab', icon: BookOpen },
    { id: 'spray-checker', title: 'Spray Checker', subtitle: 'Check tank mix and timing', icon: ShieldCheck },
    { id: 'subsidy-checker', title: 'Subsidy & Kisan Card', subtitle: 'Check schemes and application steps', icon: WalletCards },
  ];

  const foggy = /fog|mist|haze|smoke/i.test(weather.condition || '');

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <section
        aria-label="AgriSense farm overview"
        className="w-full"
      >
        <img
          src="/dashboard-banner.jpg"
          alt="AgriSense AI"
          className="h-auto w-full rounded-2xl object-contain shadow-sm"
        />
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <article className="lg:col-span-5 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-gray-500">{t('Live Weather', 'براہِ راست موسم')}</p>
              <h2 className="mt-1 text-lg font-extrabold text-gray-900">{weather.name}</h2>
              {weather.isOffline && <span className="mt-1 inline-flex rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[9px] font-extrabold text-amber-800">Offline Demo Mode</span>}
            </div>
            <CloudSun className="h-6 w-6 text-amber-500" />
          </div>
          <div className="mt-5 flex items-center justify-between gap-3">
            <div>
              <p className="text-4xl font-black text-gray-900">{weather.temp == null ? '—' : `${weather.temp}°C`}</p>
              <p className="mt-1 text-sm font-semibold text-gray-600">{weather.condition}</p>
            </div>
            <div className="space-y-2 text-right text-xs font-semibold text-gray-600">
              <p className="inline-flex items-center gap-1.5"><Wind className="h-4 w-4 text-sky-600" />{weather.wind == null ? '—' : `${weather.wind} km/h`}</p>
              <p>{t('Humidity', 'نمی')}: {weather.humidity == null ? '—' : `${weather.humidity}%`}</p>
            </div>
          </div>
          <div className={`mt-5 rounded-xl border p-3.5 ${weather.spraySafe === true ? 'border-emerald-200 bg-emerald-50' : weather.spraySafe === false ? 'border-amber-200 bg-amber-50' : 'border-gray-200 bg-gray-50'}`}>
            <p className={`text-sm font-extrabold ${weather.spraySafe === true ? 'text-emerald-800' : weather.spraySafe === false ? 'text-amber-900' : 'text-gray-700'}`}>
              {weather.spraySafe === true ? t('Spray Guard: Conditions are suitable', 'سپرے گارڈ: حالات موزوں ہیں') : weather.spraySafe === false ? t('Spray Guard: Wait for safer conditions', 'سپرے گارڈ: محفوظ حالات کا انتظار کریں') : t('Live spray conditions unavailable', 'لائیو سپرے حالات دستیاب نہیں')}
            </p>
            <p className="mt-1 text-xs font-medium text-gray-700">
              {weather.spraySafe == null
                ? t('Weather data could not be loaded yet.', 'موسم کا ڈیٹا ابھی حاصل نہیں ہو سکا۔')
                : foggy || Number(weather.humidity) >= 82
                ? t('Wait until fog and excess humidity clear.', 'دھند اور زیادہ نمی ختم ہونے تک انتظار کریں۔')
                : weather.bestTime ? `${t('Recommended time', 'بہترین وقت')}: ${weather.bestTime}` : ''}
            </p>
            {(foggy || Number(weather.humidity) >= 82) && weather.bestTime && (
              <p className="mt-1 text-xs font-bold text-amber-900">{weather.bestTime}</p>
            )}
          </div>
          <button type="button" onClick={() => navigate('weather-locations')} className="mt-4 text-xs font-bold text-[#14452F] hover:underline cursor-pointer">
            {t('Weather & Locations', 'موسم اور مقامات')} →
          </button>
        </article>

        <article className="lg:col-span-7 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-gray-500">{t('Quick Navigation', 'فوری رسائی')}</p>
              <h2 className="mt-1 text-lg font-extrabold text-gray-900">{t('Core Modules', 'اہم ماڈیولز')}</h2>
            </div>
            <Sprout className="h-6 w-6 text-[#1B5E20]" />
          </div>
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {modules.map(({ id, title, subtitle, icon: Icon }) => (
              <button key={id} type="button" onClick={() => navigate(id)} className="flex items-center gap-3 rounded-xl border border-gray-200 bg-[#FAFBF8] p-3.5 text-left transition hover:border-emerald-300 hover:bg-emerald-50 cursor-pointer">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-[#14452F]"><Icon className="h-5 w-5" /></span>
                <span className="min-w-0"><span className="block text-sm font-extrabold text-gray-900">{t(title, title)}</span><span className="mt-0.5 block text-xs text-gray-500">{t(subtitle, subtitle)}</span></span>
              </button>
            ))}
          </div>
        </article>
      </section>

      <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm" aria-labelledby="activity-history-heading">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="rounded-xl bg-emerald-50 p-2.5 text-[#14452F]"><History className="h-5 w-5" /></span>
            <div>
              <h2 id="activity-history-heading" className="text-base font-black text-gray-900">{t('Recent Searches & Activity History', 'حالیہ تلاش اور سرگرمی')}</h2>
              <p className="mt-0.5 text-xs text-gray-500">{t('Your latest activity, saved to this account.', 'آپ کی حالیہ سرگرمیاں اس اکاؤنٹ میں محفوظ ہیں۔')}</p>
            </div>
          </div>
          {activityHistory.length > 0 && (
            <button type="button" onClick={() => { clearActivityHistory(); setActivityHistory([]); }} className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-2 text-xs font-bold text-gray-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700">
              <Trash2 className="h-3.5 w-3.5" />{t('Clear History', 'سرگرمی صاف کریں')}
            </button>
          )}
        </div>

        {activityHistory.length ? (
          <div className="mt-4 divide-y divide-gray-100">
            {activityHistory.slice(0, 10).map((activity) => (
              <button key={activity.id} type="button" onClick={() => navigate(activity.pageId || 'dashboard')} className="group flex w-full flex-wrap items-start gap-3 py-3 text-left transition hover:bg-emerald-50/50">
                <span className="mt-0.5 shrink-0 rounded-full border border-emerald-100 bg-emerald-50 px-2.5 py-1 text-[10px] font-extrabold text-[#14452F]">{activity.module}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold text-gray-900 group-hover:text-[#14452F]">{activity.query}</span>
                  {activity.summary && <span className="mt-0.5 block line-clamp-2 text-xs leading-5 text-gray-500">{activity.summary}</span>}
                </span>
                <span className="inline-flex shrink-0 items-center gap-1 pt-1 text-[10px] font-medium text-gray-400"><Clock3 className="h-3 w-3" />{activity.relativeTime || activity.timestamp}</span>
              </button>
            ))}
          </div>
        ) : (
          <div className="mt-4 rounded-xl border border-dashed border-gray-200 bg-[#FAFBF8] px-4 py-8 text-center">
            <Search className="mx-auto h-6 w-6 text-gray-400" />
            <p className="mt-2 text-sm font-semibold text-gray-600">{t('No recent searches yet — try Crop Doctor, Fasal Planner, or Weather', 'ابھی کوئی حالیہ تلاش نہیں — کراپ ڈاکٹر، فصل پلانر یا موسم آزمائیں')}</p>
          </div>
        )}
      </section>
    </div>
  );
}
