import React, { useState } from 'react';
import {
  ArrowLeft,
  Search,
  MapPin,
  Sun,
  Wind,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { addActivityHistory } from '../utils/activityHistory';

export default function WeatherLocations() {
  const {
    setActivePage,
    weather,
    savedLocations,
    fetchLiveWeather,
    applyAndSaveLocation,
    t,
  } = useLanguage();

  const [locationMode, setLocationMode] = useState('current');
  const [searchQuery, setSearchQuery] = useState('');
  const [previewLocation, setPreviewLocation] = useState(weather);
  const [loadingWeather, setLoadingWeather] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [searchError, setSearchError] = useState('');
  const fogRisk = /fog|mist|haze|smoke/i.test(previewLocation.condition || '') || Number(previewLocation.humidity) >= 82;

  // Use browser GPS current location
  const handleUseCurrentLocation = () => {
    setLocationMode('current');
    setLoadingWeather(true);

    if (!navigator.geolocation) {
      fetchLiveWeather(30.1575, 71.5249, 'Multan, Punjab', 'Multan').then((w) => {
        setPreviewLocation(w);
        setLoadingWeather(false);
      });
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        const w = await fetchLiveWeather(
          latitude,
          longitude,
          'Current GPS Location',
          'Current Area'
        );
        setPreviewLocation(w);
        setLoadingWeather(false);
      },
      async () => {
        const w = await fetchLiveWeather(30.1575, 71.5249, 'Multan, Punjab', 'Multan');
        setPreviewLocation(w);
        setLoadingWeather(false);
      },
      { timeout: 6000 }
    );
  };

  // Search any city or area via Open-Meteo Geocoding API
  const handleSearchLocation = async (e) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;

    setLocationMode('search');
    setLoadingWeather(true);
    setSearchError('');

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 8000);
    try {
      const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=1&language=en&format=json`;
      const res = await fetch(geoUrl, { signal: controller.signal });
      if (!res.ok) throw new Error('Location search unavailable');
      const data = await res.json();

      if (data.results && data.results.length > 0) {
        const place = data.results[0];
        const fullName = place.admin1 ? `${place.name}, ${place.admin1}` : place.name;
        const w = await fetchLiveWeather(place.latitude, place.longitude, fullName, place.name);
        setPreviewLocation(w);
        if (w.temp != null) {
          addActivityHistory({
            module: 'Weather & Locations',
            query: q,
            summary: `${w.condition || 'Weather updated'} · ${w.name}`,
            pageId: 'weather-locations',
          });
        }
      } else {
        setSearchError(t('No matching city was found. Check the name and try again.', 'یہ شہر نہیں ملا۔ نام درست کر کے دوبارہ تلاش کریں۔'));
      }
    } catch {
      const fallbackWeather = await fetchLiveWeather(30.1575, 71.5249, 'Multan, Punjab', 'Multan');
      setPreviewLocation(fallbackWeather);
      if (!fallbackWeather.isOffline) {
        setSearchError(t('City search is unavailable; showing Multan weather instead.', 'شہر کی تلاش دستیاب نہیں؛ اس کے بجائے ملتان کا موسم دکھایا جا رہا ہے۔'));
      }
    } finally {
      window.clearTimeout(timeoutId);
      setLoadingWeather(false);
    }
  };

  // Save location and show on top of Saved Locations
  const handleSaveLocation = async () => {
    setLoadingWeather(true);
    const saved = await applyAndSaveLocation({
      name: previewLocation.name,
      short: previewLocation.short,
      lat: previewLocation.lat,
      lon: previewLocation.lon,
    });
    setPreviewLocation(saved);
    setLoadingWeather(false);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2200);
  };

  return (
    <div className="max-w-5xl mx-auto">
      <div className="bg-white rounded-2xl shadow-md border border-gray-200/90 overflow-hidden">
        {/* Top Green Header */}
        <div className="bg-[#14452F] text-white px-5 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setActivePage('dashboard')}
              className="p-1.5 rounded-lg hover:bg-white/15 transition cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <h1 className="text-lg font-bold tracking-tight">
              {t('Weather Location Settings', 'موسم اور مقام کی ترتیبات')}
            </h1>
          </div>
          {previewLocation.isOffline && <span className="rounded-full border border-amber-200/30 bg-amber-100/15 px-3 py-1 text-[10px] font-extrabold text-amber-100">Offline Demo Mode</span>}
        </div>

        {/* 3-Column Settings Grid */}
        <div className="p-5 md:p-6 grid grid-cols-1 md:grid-cols-12 gap-5 items-stretch">
          {/* Column 1: Set Your Location */}
          <div className="md:col-span-4 space-y-3.5 md:border-r md:border-gray-200 md:pr-5">
            <h2 className="text-sm font-extrabold text-gray-900">
              {t('Set Your Location', 'اپنا مقام منتخب کریں')}
            </h2>

            <button
              type="button"
              onClick={handleUseCurrentLocation}
              className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border text-sm font-bold transition cursor-pointer ${
                locationMode === 'current'
                  ? 'bg-[#FAFBF8] border-[#14452F] text-gray-900'
                  : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'
              }`}
            >
              <CheckCircle2
                className={`w-4 h-4 ${
                  locationMode === 'current' ? 'text-[#14452F]' : 'text-gray-300'
                }`}
              />
              <span>{t('Use Current Location', 'موجودہ لوکیشن استعمال کریں')}</span>
            </button>

            <div className="flex items-center gap-2 text-xs font-bold text-gray-700 pt-1">
              <Search className="w-4 h-4 text-gray-500" />
              <span>{t('Search City or Area', 'شہر یا علاقہ تلاش کریں')}</span>
            </div>

            <form onSubmit={handleSearchLocation} className="space-y-2">
              <div className="relative">
                <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t('e.g. Rajanpur, Bahawalpur, Lahore...', 'مثلاً: راجن پور، بہاولپور، ملتان...')}
                  className="w-full rounded-xl border border-gray-300 bg-[#FAFBF8] pl-9 pr-3 py-2 text-sm font-semibold text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#14452F]/30"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2 px-3 rounded-xl bg-[#F4F6F0] hover:bg-emerald-100 text-[#14452F] text-xs font-extrabold border border-emerald-200 transition cursor-pointer"
              >
                {t('Search Location', 'لوکیشن تلاش کریں')}
              </button>
            </form>
            {searchError && <p role="alert" className="text-xs font-semibold text-rose-700">{searchError}</p>}
          </div>

          {/* Column 2: Saved Locations (Newest saved shows on top) */}
          <div className="md:col-span-4 flex flex-col justify-between space-y-3 md:border-r md:border-gray-200 md:pr-5">
            <div className="space-y-2.5">
              <h2 className="text-sm font-extrabold text-gray-900">
                {t('Saved Locations', 'محفوظ کردہ مقامات')}
              </h2>

              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {savedLocations.map((loc, idx) => {
                  const isActive = weather.short.toLowerCase() === loc.short.toLowerCase();
                  return (
                    <button
                      key={`${loc.short}-${idx}`}
                      type="button"
                      onClick={async () => {
                        setLoadingWeather(true);
                        const w = await applyAndSaveLocation(loc);
                        setPreviewLocation(w);
                        setLoadingWeather(false);
                      }}
                      className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-sm font-bold transition cursor-pointer ${
                        isActive
                          ? 'bg-emerald-50 border-[#14452F] text-[#14452F]'
                          : 'bg-[#FAFBF8] border-gray-200 text-gray-800 hover:bg-gray-100'
                      }`}
                    >
                      <div className="flex items-center gap-2 truncate">
                        <MapPin className="w-4 h-4 text-[#14452F] shrink-0" />
                        <span className="truncate">{loc.short}</span>
                      </div>
                      {isActive && (
                        <span className="text-[10px] font-extrabold uppercase bg-[#14452F] text-white px-2 py-0.5 rounded shrink-0">
                          Active
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Column 3: Weather Preview & Save Location CTA */}
          <div className="md:col-span-4 flex flex-col justify-between space-y-4">
            <div>
              <h2 className="text-sm font-extrabold text-gray-900">
                {t(`Weather – ${previewLocation.short}`, `موسم – ${previewLocation.short}`)}
              </h2>

              {loadingWeather ? (
                <div className="py-8 flex items-center justify-center gap-2 text-xs font-bold text-[#14452F]">
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>{t('Fetching Live Weather...', 'لائیو موسم حاصل کیا جا رہا ہے...')}</span>
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-3.5 mt-4">
                    {previewLocation.spraySafe === true ? (
                      <Sun className="w-12 h-12 text-amber-500 fill-amber-400 shrink-0" />
                    ) : (
                      <Wind className="w-12 h-12 text-sky-600 shrink-0" />
                    )}
                    <div>
                      <div className="flex items-baseline gap-2">
                        <span className="text-3xl font-extrabold text-gray-900">
                          {previewLocation.temp == null ? '—' : `${previewLocation.temp}°C`}
                        </span>
                        <span className="text-sm font-semibold text-gray-500">
                          {previewLocation.condition}
                        </span>
                      </div>
                    </div>
                  </div>

                  <p className="text-xs font-semibold text-gray-600 mt-3">
                    {t('Wind', 'ہوا')}: <span className="font-bold">{previewLocation.wind == null ? '—' : `${previewLocation.wind} km/h`}</span> &nbsp;|&nbsp;{' '}
                    {t('Humidity', 'نمی')}: <span className="font-bold">{previewLocation.humidity == null ? '—' : `${previewLocation.humidity}%`}</span>
                  </p>
                  <div className={`mt-3 rounded-xl border p-3 ${previewLocation.spraySafe === true ? 'border-emerald-200 bg-emerald-50' : previewLocation.spraySafe === false ? 'border-amber-200 bg-amber-50' : 'border-gray-200 bg-gray-50'}`}>
                    <p className={`text-xs font-extrabold ${previewLocation.spraySafe === true ? 'text-emerald-800' : previewLocation.spraySafe === false ? 'text-amber-900' : 'text-gray-700'}`}>
                      {previewLocation.spraySafe == null
                        ? t('Live spray conditions unavailable', 'لائیو سپرے حالات دستیاب نہیں')
                        : previewLocation.spraySafe
                        ? t('Spray conditions are suitable', 'سپرے کے حالات موزوں ہیں')
                        : fogRisk
                          ? t('Wait until fog clears before spraying', 'سپرے سے پہلے دھند ختم ہونے کا انتظار کریں')
                          : t('Wait for safer conditions before spraying', 'سپرے سے پہلے محفوظ حالات کا انتظار کریں')}
                    </p>
                    <p className="mt-1 text-[11px] font-semibold text-gray-700">
                      {previewLocation.bestTime && `${t('Recommended window', 'تجویز کردہ وقت')}: ${previewLocation.bestTime}`}
                    </p>
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={handleSaveLocation}
              className="w-full bg-[#14452F] hover:bg-[#0E3322] text-white font-bold text-sm py-3 px-4 rounded-xl shadow-sm transition cursor-pointer"
            >
              {savedToast
                ? t('Location Saved & Active!', 'مقام محفوظ اور فعال ہو گیا!')
                : t('Save Location', 'مقام محفوظ کریں')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}