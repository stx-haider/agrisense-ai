import React, { useState } from 'react';
import {
  ArrowLeft,
  ShieldCheck,
  AlertTriangle,
  XCircle,
  Wind,
  Thermometer,
  Droplets,
  Sparkles,
  Volume2,
  Square,
  Languages,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import {
  postAPI,
  toggleSalmanNormalSpeech,
  stopNeuralSpeech,
} from '../services/api';
import { addActivityHistory } from '../utils/activityHistory';
import { OFFLINE_SPRAY_RESULT } from '../utils/offlineDemo';

const COMMON_PAKISTANI_SPRAYS = [
  'Confidor (Imidacloprid)',
  'Amistar Top (Azoxystrobin)',
  'Urea Foliar Spray',
  'Lambda-Cyhalothrin',
  'Dithane M-45 (Mancozeb)',
  'Emamectin Benzoate',
];

export default function SprayChecker() {
  const { setActivePage, lang, weather, t } = useLanguage();

  const [spray1, setSpray1] = useState('');
  const [spray2, setSpray2] = useState('');
  const [city, setCity] = useState(weather.short);
  const [temp, setTemp] = useState('');
  const [wind, setWind] = useState('');
  const [humidity, setHumidity] = useState('');
  const [weatherInputsEdited, setWeatherInputsEdited] = useState(false);
  const condition = weather.condition;

  const [isChecking, setIsChecking] = useState(false);
  const [showUrdu, setShowUrdu] = useState(false);
  const [speakingId, setSpeakingId] = useState(null);
  const [offlineDemo, setOfflineDemo] = useState(false);

  const [result, setResult] = useState(null);

  const handleCheckCompatibility = async (e) => {
    e.preventDefault();
    if (!spray1.trim() || !spray2.trim()) return;
    const currentTemp = weatherInputsEdited ? temp : weather.temp;
    const currentWind = weatherInputsEdited ? wind : weather.wind;
    const currentHumidity = weatherInputsEdited ? humidity : weather.humidity;
    if (![currentTemp, currentWind, currentHumidity].every((value) => value != null && value !== '' && Number.isFinite(Number(value)))) {
      alert(t('Enter temperature, wind, and humidity values to check spray conditions.', 'سپرے کے حالات جانچنے کے لیے درجہ حرارت، ہوا اور نمی درج کریں۔'));
      return;
    }

    stopNeuralSpeech();
    setSpeakingId(null);
    setOfflineDemo(false);
    setIsChecking(true);

    try {
      const res = await postAPI('/spray-checker', {
        spray1: spray1.trim(),
        spray2: spray2.trim(),
        city,
        temp: Number(currentTemp),
        wind: Number(currentWind),
        humidity: Number(currentHumidity),
        condition,
        lang,
      });
      setResult(res);
      addActivityHistory({
        module: 'Spray Checker',
        query: `${spray1.trim()} + ${spray2.trim()}`,
        summary: res.titleRoman || res.status || 'Compatibility check completed',
        pageId: 'spray-checker',
      });
    } catch {
      setResult(OFFLINE_SPRAY_RESULT);
      setOfflineDemo(true);
      addActivityHistory({
        module: 'Spray Checker',
        query: `${spray1.trim()} + ${spray2.trim()}`,
        summary: OFFLINE_SPRAY_RESULT.titleRoman,
        pageId: 'spray-checker',
      });
    } finally {
      setIsChecking(false);
    }
  };

  const statusStyles = {
    safe: {
      bg: 'bg-emerald-50/90 border-emerald-200',
      badge: 'bg-[#14452F] text-white',
      icon: <ShieldCheck className="w-5 h-5 text-[#1B5E20]" />,
    },
    caution: {
      bg: 'bg-amber-50/90 border-amber-200',
      badge: 'bg-amber-600 text-white',
      icon: <AlertTriangle className="w-5 h-5 text-amber-600" />,
    },
    danger: {
      bg: 'bg-red-50/90 border-red-200',
      badge: 'bg-red-600 text-white',
      icon: <XCircle className="w-5 h-5 text-red-600" />,
    },
  };

  const activeStyle = statusStyles[result?.status] || statusStyles.caution;
  const fogRisk = /fog|mist|haze|smoke/i.test(weather.condition || '') || Number(weather.humidity) >= 82;
  const fullUrduSpeech = `${result?.titleUr || ''}. ${result?.descUr || ''} ${
    result?.predictionUr || ''
  }`.trim();

  return (
    <div className="max-w-4xl mx-auto">
      <div className="bg-white rounded-2xl shadow-md border border-gray-200/90 overflow-hidden">
        {/* Top Green Header */}
        <div className="bg-[#14452F] text-white px-5 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                stopNeuralSpeech();
                setActivePage('dashboard');
              }}
              className="p-1.5 rounded-lg hover:bg-white/15 transition cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <h1 className="text-lg font-bold tracking-tight">
              {t('Spray Compatibility & Weather Guard', 'سپرے ملاپ اور موسمی گارڈ')}
            </h1>
          </div>

          {offlineDemo && <span className="rounded-full border border-amber-200/30 bg-amber-100/15 px-3 py-1 text-[10px] font-extrabold text-amber-100">Offline Demo Mode</span>}

          <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-bold bg-white/15 px-3 py-1 rounded-full">
            <Sparkles className="w-3.5 h-3.5 text-[#6EE7B7]" />
            <span>{t('Pakistan Tank-Mix Check', 'پاکستانی دوائی ٹیسٹ')}</span>
          </span>
        </div>

        <div className="p-6 bg-[#FAFBF8] space-y-5">
          {/* Weather Guard Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-white border border-gray-200/90 rounded-2xl p-3.5">
            <div>
              <label className="text-[10px] font-bold text-gray-500 uppercase">City</label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full text-xs font-extrabold text-gray-900 bg-transparent focus:outline-none mt-0.5"
              />
            </div>

            <div className="flex items-center gap-2">
              <Thermometer className="w-4 h-4 text-amber-600 shrink-0" />
              <div>
                <span className="block text-[10px] font-bold text-gray-500">Temp (°C)</span>
                <input
                  type="number"
                  value={(weatherInputsEdited ? temp : weather.temp) ?? ''}
                  onChange={(e) => { setWeatherInputsEdited(true); setTemp(e.target.value); }}
                  className="w-14 text-xs font-extrabold text-gray-900 bg-transparent focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Wind className="w-4 h-4 text-sky-600 shrink-0" />
              <div>
                <span className="block text-[10px] font-bold text-gray-500">Wind (km/h)</span>
                <input
                  type="number"
                  value={(weatherInputsEdited ? wind : weather.wind) ?? ''}
                  onChange={(e) => { setWeatherInputsEdited(true); setWind(e.target.value); }}
                  className="w-14 text-xs font-extrabold text-gray-900 bg-transparent focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Droplets className="w-4 h-4 text-emerald-600 shrink-0" />
              <div>
                <span className="block text-[10px] font-bold text-gray-500">Humidity (%)</span>
                <input
                  type="number"
                  value={(weatherInputsEdited ? humidity : weather.humidity) ?? ''}
                  onChange={(e) => { setWeatherInputsEdited(true); setHumidity(e.target.value); }}
                  className="w-14 text-xs font-extrabold text-gray-900 bg-transparent focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className={`rounded-xl border px-4 py-3 ${weather.spraySafe === true ? 'border-emerald-200 bg-emerald-50' : weather.spraySafe === false ? 'border-amber-200 bg-amber-50' : 'border-gray-200 bg-gray-50'}`}>
            <p className={`text-xs font-extrabold ${weather.spraySafe === true ? 'text-emerald-800' : weather.spraySafe === false ? 'text-amber-900' : 'text-gray-700'}`}>
              {weather.spraySafe == null
                ? t('Live weather data unavailable; enter current conditions below.', 'لائیو موسم دستیاب نہیں؛ نیچے موجودہ حالات درج کریں۔')
                : weather.spraySafe
                ? `${weather.condition} — ${t('spray conditions are suitable', 'سپرے کے حالات موزوں ہیں')}`
                : `${weather.condition} — ${fogRisk ? t('wait until fog clears before spraying', 'سپرے سے پہلے دھند ختم ہونے کا انتظار کریں') : t('wait for safer spray conditions', 'سپرے کے لیے محفوظ حالات کا انتظار کریں')}`}
            </p>
            {weather.bestTime && <p className="mt-1 text-[11px] font-semibold text-gray-700">{t('Recommended window', 'تجویز کردہ وقت')}: {weather.bestTime}</p>}
          </div>

          {/* Spray Mix Form */}
          <form onSubmit={handleCheckCompatibility} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-gray-800 mb-1.5">
                  {t('First Spray / Fertilizer', 'پہلی دوائی / کھاد')}
                </label>
                <input
                  type="text"
                  value={spray1}
                  onChange={(e) => setSpray1(e.target.value)}
                  placeholder={t('Enter spray or fertilizer name', 'سپرے یا کھاد کا نام درج کریں')}
                  className="w-full bg-white border border-gray-200 rounded-xl px-4 py-2.5 text-sm font-semibold text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#14452F]/30"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {COMMON_PAKISTANI_SPRAYS.slice(0, 3).map((spray) => (
                    <button key={spray} type="button" onClick={() => setSpray1(spray)} className="cursor-pointer rounded-lg border border-gray-200 bg-white px-2 py-1 text-[10px] font-bold text-gray-700 transition hover:border-emerald-300 hover:bg-emerald-50">
                      {spray}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-800 mb-1.5">
                  {t('Second Spray / Fungicide', 'دوسری دوائی / فنجی سائیڈ')}
                </label>
                <input
                  type="text"
                  value={spray2}
                  onChange={(e) => setSpray2(e.target.value)}
                  placeholder={t('Enter second spray or fertilizer name', 'دوسرے سپرے یا کھاد کا نام درج کریں')}
                  className="w-full bg-white border border-gray-200 rounded-xl px-4 py-2.5 text-sm font-semibold text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#14452F]/30"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {COMMON_PAKISTANI_SPRAYS.slice(3).map((spray) => (
                    <button key={spray} type="button" onClick={() => setSpray2(spray)} className="cursor-pointer rounded-lg border border-gray-200 bg-white px-2 py-1 text-[10px] font-bold text-gray-700 transition hover:border-emerald-300 hover:bg-emerald-50">
                      {spray}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={isChecking}
              className="w-full py-3 rounded-xl bg-[#14452F] hover:bg-[#0E3322] disabled:opacity-60 text-white font-extrabold text-sm shadow-sm transition cursor-pointer"
            >
              {isChecking
                ? t('Checking Tank-Mix & Weather...', 'دوائیوں کا ملاپ چیک ہو رہا ہے...')
                : t('Check Spray Compatibility (AI)', 'سپرے ملاپ چیک کریں')}
            </button>
          </form>

          {/* Bottom AI Result Box WITH Salman Normal Speaker Button */}
          {result && (
            <div className={`rounded-2xl border p-5 space-y-3 ${activeStyle.bg}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  {activeStyle.icon}
                  <h3 className="text-sm font-black text-gray-900">
                    {result.titleRoman}
                  </h3>
                </div>

                {/* Salman Normal Voice Speaker Button */}
                <button
                  type="button"
                  onClick={() =>
                    toggleSalmanNormalSpeech(
                      'spray-result',
                      fullUrduSpeech,
                      setSpeakingId
                    )
                  }
                  title="Listen in Salman's Natural Voice"
                  className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                    speakingId === 'spray-result'
                      ? 'bg-red-600 text-white'
                      : 'bg-[#14452F] hover:bg-[#0E3322] text-white'
                  }`}
                >
                  {speakingId === 'spray-result' ? (
                    <>
                      <Square className="w-3 h-3 fill-current" />
                      <span>Stop</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>Salman</span>
                    </>
                  )}
                </button>
              </div>

              <p className="text-xs leading-relaxed font-semibold text-gray-800">
                {result.descRoman}
              </p>

              {result.predictionRoman && (
                <p className="text-xs leading-relaxed font-bold text-[#14452F] bg-white/75 rounded-xl px-3.5 py-2 border border-gray-200/70">
                  {result.predictionRoman}
                </p>
              )}

              {showUrdu && (result.descUr || result.predictionUr) && (
                <div
                  dir="rtl"
                  className="pt-2.5 border-t border-gray-200/80 text-right text-xs leading-loose font-semibold text-[#14452F] space-y-1"
                >
                  {result.descUr && <p>{result.descUr}</p>}
                  {result.predictionUr && <p>{result.predictionUr}</p>}
                </div>
              )}

              {result.descUr && (
                <button
                  type="button"
                  onClick={() => setShowUrdu((prev) => !prev)}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-[#14452F] hover:text-emerald-700 cursor-pointer"
                >
                  <Languages className="w-3.5 h-3.5" />
                  <span>{showUrdu ? 'Hide Urdu' : 'Translate in Urdu'}</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}