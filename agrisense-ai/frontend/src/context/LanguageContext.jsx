import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { OFFLINE_MULTAN_WEATHER } from '../utils/offlineDemo';

const AppContext = createContext();

// Default hourly builder
function buildHourly(baseTemp) {
  return [
    { time: '5 PM', temp: baseTemp, isNight: false },
    { time: '6 PM', temp: baseTemp - 1, isNight: false },
    { time: '7 PM', temp: baseTemp - 2, isNight: true },
    { time: '8 PM', temp: baseTemp - 3, isNight: true },
  ];
}

// Map Open-Meteo weather code to label
function mapWeatherCode(code) {
  if (code === 0) return 'Sunny';
  if ([1, 2, 3].includes(code)) return 'Partly Cloudy';
  if ([45, 48].includes(code)) return 'Foggy';
  if ([51, 53, 55, 61, 63, 65, 80, 81, 82].includes(code)) return 'Rainy';
  if ([95, 96, 99].includes(code)) return 'Stormy';
  return 'Clear';
}

function roundWeatherValue(value) {
  return value == null || !Number.isFinite(Number(value)) ? null : Math.round(Number(value));
}

const REGISTERED_FARMS_KEY = 'agrisense_registered_farms';

function readRegisteredFarms() {
  try {
    const saved = JSON.parse(localStorage.getItem(REGISTERED_FARMS_KEY) || '[]');
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

export const LanguageProvider = ({ children }) => {
  const [lang, setLang] = useState('en');
  const [activePage, setActivePage] = useState('dashboard');
  const [theme, setTheme] = useState('Light');

  // Active weather & location state
  const [weather, setWeather] = useState({
    name: 'Multan, Punjab',
    short: 'Multan',
    lat: 30.1575,
    lon: 71.5249,
    temp: null,
    condition: 'Loading weather…',
    wind: null,
    humidity: null,
    spraySafe: null,
    bestTime: '',
    hourly: [],
  });

  // Saved locations list
  const [savedLocations, setSavedLocations] = useState([
    { name: 'Multan, Punjab', short: 'Multan', lat: 30.1575, lon: 71.5249 },
  ]);

  // Farm registry state (user registers farm first)
  const [registeredFarms, setRegisteredFarms] = useState(readRegisteredFarms);
  const [farmRegistry, setFarmRegistry] = useState(() => {
    const farms = readRegisteredFarms();
    return farms[0] || {
      isRegistered: false,
      farmName: '',
      ownerName: '',
      district: 'Multan',
      landArea: '',
      areaUnit: 'Acres',
      crops: [],
    };
  });
  const [selectedFarmId, setSelectedFarmId] = useState(() => readRegisteredFarms()[0]?.id || null);

  useEffect(() => {
    const syncFarms = () => {
      const farms = readRegisteredFarms();
      setRegisteredFarms(farms);
      setFarmRegistry((current) => farms.find((farm) => farm.id === current.id) || farms[0] || current);
      setSelectedFarmId((current) => farms.some((farm) => farm.id === current) ? current : farms[0]?.id || null);
    };
    window.addEventListener('storage', syncFarms);
    return () => window.removeEventListener('storage', syncFarms);
  }, []);

  // Dynamic farm expenses
  const [expenses, setExpenses] = useState([]);

  // Dynamic farm alerts
  const [alerts, setAlerts] = useState([
    {
      id: 1,
      type: 'info',
      titleEn: 'Complete Farm Registry to unlock personalized analytics',
      titleUr: 'ذاتی فارم ریکارڈ کے لیے فارم رجسٹری مکمل کریں',
      timeEn: 'Action needed',
      timeUr: 'ضروری مرحلہ',
      targetPage: 'farm-notebook',
    },
  ]);

  // Toggle EN / UR
  const toggleLanguage = () => setLang((prev) => (prev === 'en' ? 'ur' : 'en'));
  const t = (en, ur) => (lang === 'ur' ? ur : en);

  // Fetch live weather from Open-Meteo (no API key needed)
  const fetchLiveWeather = useCallback(async (lat, lon, fullName, shortName) => {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 8000);
    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code,visibility&hourly=temperature_2m&forecast_days=1&timezone=auto`;
      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) throw new Error('Weather service unavailable');
      const data = await res.json();

      const temp = roundWeatherValue(data.current?.temperature_2m);
      const wind = roundWeatherValue(data.current?.wind_speed_10m);
      const humidity = roundWeatherValue(data.current?.relative_humidity_2m);
      const visibility = data.current?.visibility ?? null;
      const weatherCode = data.current?.weather_code;
      let condition = Number.isFinite(weatherCode) ? mapWeatherCode(weatherCode) : 'Weather unavailable';
      if (condition !== 'Foggy' && ((visibility != null && visibility <= 2500) || (humidity != null && humidity >= 82 && temp != null && temp <= 20))) {
        condition = 'Light Fog / Misty';
      }
      const fogOrHumidity = ['Foggy', 'Light Fog / Misty'].includes(condition) || humidity >= 82;
      const weatherComplete = temp != null && wind != null && humidity != null;
      const spraySafe = weatherComplete ? wind <= 15 && !fogOrHumidity && !['Rainy', 'Stormy'].includes(condition) : null;

      const nextWeather = {
        name: fullName,
        short: shortName,
        lat,
        lon,
        temp,
        condition,
        wind,
        humidity,
        visibility,
        spraySafe,
        bestTime: !weatherComplete ? '' : fogOrHumidity
          ? '11 AM – 3 PM (After Fog Clears)'
          : spraySafe ? '5 PM – 7 PM' : '6:30 PM – 8 PM',
        hourly: temp == null ? [] : buildHourly(temp),
        isOffline: false,
      };
      setWeather(nextWeather);
      return nextWeather;
    } catch {
      const fallback = { ...OFFLINE_MULTAN_WEATHER };
      setWeather(fallback);
      return fallback;
    } finally {
      window.clearTimeout(timeoutId);
    }
  }, []);

  useEffect(() => {
    fetchLiveWeather(30.1575, 71.5249, 'Multan, Punjab', 'Multan');
  }, [fetchLiveWeather]);

  // Save location and move to top of saved list
  const applyAndSaveLocation = async (locObj) => {
    const updated = await fetchLiveWeather(locObj.lat, locObj.lon, locObj.name, locObj.short);
    setSavedLocations((prev) => {
      const filtered = prev.filter((item) => item.short.toLowerCase() !== locObj.short.toLowerCase());
      return [{ name: locObj.name, short: locObj.short, lat: locObj.lat, lon: locObj.lon }, ...filtered];
    });
    return updated;
  };

  // Register farm and initialize crops
  const registerFarm = (formData) => {
    const cropObjects = formData.crops.map((cropName, idx) => ({
      id: idx + 1,
      name: cropName.trim(),
      statusEn: 'Active',
      statusUr: 'فعال',
      health: null,
      irrigationStatus: 'Not assessed',
      yieldEstimate: '—',
    }));

    const existingFarm = registeredFarms.find(
      (farm) => farm.farmName.toLowerCase() === formData.farmName.trim().toLowerCase()
    );
    const updatedFarm = {
      id: existingFarm?.id || Date.now(),
      isRegistered: true,
      farmName: formData.farmName.trim(),
      ownerName: formData.ownerName.trim(),
      district: formData.district.trim() || weather.short,
      landArea: formData.landArea,
      areaUnit: formData.areaUnit || 'Acres',
      crops: cropObjects,
    };
    const updatedFarms = [updatedFarm, ...registeredFarms.filter((farm) => farm.id !== updatedFarm.id)];
    setRegisteredFarms(updatedFarms);
    setFarmRegistry(updatedFarm);
    setSelectedFarmId(updatedFarm.id);
    try {
      localStorage.setItem(REGISTERED_FARMS_KEY, JSON.stringify(updatedFarms));
    } catch {
      // Keep the active farm usable when browser storage is unavailable.
    }

    setAlerts((prev) => [
      {
        id: Date.now(),
        type: 'success',
        titleEn: `Farm "${formData.farmName}" registered (${formData.landArea} ${formData.areaUnit})`,
        titleUr: `فارم "${formData.farmName}" رجسٹر ہو گیا ہے`,
        timeEn: 'Just now',
        timeUr: 'ابھی',
        targetPage: 'farm-notebook',
      },
      ...prev.filter((a) => a.id !== 1),
    ]);
  };

  const selectFarm = (farmId) => {
    const selected = registeredFarms.find((farm) => farm.id === farmId);
    if (!selected) return;
    setFarmRegistry(selected);
    setSelectedFarmId(selected.id);
  };

  // Add crop to registered farm
  const addCropToFarm = (cropName) => {
    const clean = cropName.trim();
    if (!clean) return;
    setFarmRegistry((prev) => {
      const exists = prev.crops.some((c) => c.name.toLowerCase() === clean.toLowerCase());
      if (exists) return prev;
      return {
        ...prev,
        crops: [
          ...prev.crops,
          { id: Date.now(), name: clean, statusEn: 'Active', statusUr: 'فعال', health: null },
        ],
      };
    });
  };

  return (
    <AppContext.Provider
      value={{
        lang,
        setLang,
        toggleLanguage,
        t,
        activePage,
        setActivePage,
        weather,
        setWeather,
        savedLocations,
        fetchLiveWeather,
        applyAndSaveLocation,
        farmRegistry,
        registeredFarms,
        selectedFarmId,
        selectFarm,
        registerFarm,
        addCropToFarm,
        expenses,
        setExpenses,
        alerts,
        setAlerts,
        theme,
        setTheme,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useLanguage = () => useContext(AppContext);