import React, { useState } from 'react';
import {
  ArrowLeft,
  User,
  Bell,
  Globe,
  Shield,
  Info,
  Check,
  LogOut,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

function readCurrentUser() {
  try {
    return JSON.parse(localStorage.getItem('agrisense_current_user') || 'null');
  } catch {
    return null;
  }
}

export default function SettingsProfile() {
  const { setActivePage, lang, setLang, theme, setTheme, t } = useLanguage();
  const [activeSection, setActiveSection] = useState('Profile');
  const [isEditing, setIsEditing] = useState(false);
  const [profileName, setProfileName] = useState(() => readCurrentUser()?.fullName || '');
  const [profileRole, setProfileRole] = useState('Farmer');
  const [notifyWeather, setNotifyWeather] = useState(true);
  const [notifyPest, setNotifyPest] = useState(true);

  const menuItems = [
    { id: 'Profile', label: t('Profile', 'پروفائل'), icon: User },
    { id: 'Notifications', label: t('Notifications', 'نوٹیفکیشنز'), icon: Bell },
    { id: 'Language', label: t('Language', 'زبان'), icon: Globe },
    { id: 'Privacy', label: t('Privacy', 'پرائیویسی'), icon: Shield },
    { id: 'About', label: t('About', 'تعارف'), icon: Info },
  ];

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
              {t('Settings & Profile', 'سیٹنگز اور پروفائل')}
            </h1>
          </div>

          {/* Quick button to preview Login screen */}
          <button
            onClick={() => setActivePage('login')}
            className="flex items-center gap-1.5 bg-white/15 hover:bg-white/25 text-white text-xs font-bold px-3 py-1.5 rounded-lg transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{t('Sign Out / Login UI', 'لاگ آؤٹ')}</span>
          </button>
        </div>

        {/* Inner Split Layout */}
        <div className="grid grid-cols-1 md:grid-cols-12 min-h-[340px]">
          {/* Left Dark-Green Inner Menu (3 cols) */}
          <div className="md:col-span-3 bg-[#14452F] text-white p-3 space-y-1">
            {menuItems.map((item) => {
              const Icon = item.icon;
              const isSelected = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveSection(item.id)}
                  className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${
                    isSelected
                      ? 'bg-[#235D42] text-white border border-white/15'
                      : 'text-white/80 hover:bg-white/10'
                  }`}
                >
                  <Icon className="w-4 h-4 text-[#6EE7B7]" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Center Profile Card (5 cols) */}
          <div className="md:col-span-5 p-6 flex flex-col items-center justify-center text-center border-b md:border-b-0 md:border-r border-gray-200">
            {activeSection === 'Notifications' ? (
              <div className="w-full space-y-3 text-left">
                <h3 className="text-base font-extrabold text-gray-900">
                  {t('Farm Alert Preferences', 'زرعی الرٹ کی ترتیبات')}
                </h3>
                <label className="flex items-center justify-between p-3 rounded-xl bg-[#FAFBF8] border border-gray-200 cursor-pointer">
                  <span className="text-sm font-semibold text-gray-800">
                    {t('Weather & Spray Alerts', 'موسم اور سپرے الرٹس')}
                  </span>
                  <input
                    type="checkbox"
                    checked={notifyWeather}
                    onChange={(e) => setNotifyWeather(e.target.checked)}
                    className="w-4 h-4 accent-[#14452F]"
                  />
                </label>
                <label className="flex items-center justify-between p-3 rounded-xl bg-[#FAFBF8] border border-gray-200 cursor-pointer">
                  <span className="text-sm font-semibold text-gray-800">
                    {t('Crop Disease Outbreak Warnings', 'بیماری کے پھیلاؤ کی وارننگ')}
                  </span>
                  <input
                    type="checkbox"
                    checked={notifyPest}
                    onChange={(e) => setNotifyPest(e.target.checked)}
                    className="w-4 h-4 accent-[#14452F]"
                  />
                </label>
              </div>
            ) : activeSection === 'About' ? (
              <div className="space-y-2">
                <h3 className="text-lg font-extrabold text-[#14452F]">AgriSense AI v1.0</h3>
                <p className="text-xs text-gray-600 leading-relaxed">
                  Smart Farming, Better Tomorrow — Bilingual AI Crop Advisory built for South Punjab farmers and Venture Spark (MNSUAM).
                </p>
              </div>
            ) : (
              <>
                <div className="w-20 h-20 rounded-full bg-[#14452F] text-white text-2xl font-extrabold flex items-center justify-center border-4 border-emerald-100 shadow-sm mb-3">
                  {profileName.trim().split(/\s+/).slice(0, 2).map((part) => part[0] || '').join('').toUpperCase() || 'K'}
                </div>

                {isEditing ? (
                  <div className="w-full max-w-xs space-y-2">
                    <input
                      type="text"
                      value={profileName}
                      onChange={(e) => setProfileName(e.target.value)}
                      className="w-full text-center rounded-lg border border-gray-300 px-3 py-1.5 text-sm font-bold"
                    />
                    <input
                      type="text"
                      value={profileRole}
                      onChange={(e) => setProfileRole(e.target.value)}
                      className="w-full text-center rounded-lg border border-gray-300 px-3 py-1 text-xs font-semibold text-gray-600"
                    />
                  </div>
                ) : (
                  <>
                    <h2 className="text-lg font-extrabold text-gray-900">{profileName}</h2>
                    <p className="text-xs font-semibold text-gray-500 mt-0.5">{profileRole}</p>
                  </>
                )}

                <button
                  onClick={() => setIsEditing(!isEditing)}
                  className="mt-4 px-5 py-2 rounded-xl border border-gray-300 hover:bg-gray-100 text-xs font-extrabold text-gray-800 inline-flex items-center gap-1.5 transition cursor-pointer"
                >
                  {isEditing ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span>{t('Save Profile', 'محفوظ کریں')}</span>
                    </>
                  ) : (
                    <span>{t('Edit Profile', 'پروفائل میں ترمیم کریں')}</span>
                  )}
                </button>
              </>
            )}
          </div>

          {/* Right Preferences Column (4 cols) */}
          <div className="md:col-span-4 p-6 flex flex-col justify-center space-y-4">
            <div>
              <label className="block text-xs font-extrabold text-gray-800 mb-1.5">
                {t('Language Preference', 'زبان کا انتخاب')}
              </label>
              <select
                value={lang}
                onChange={(e) => setLang(e.target.value)}
                className="w-full rounded-xl border border-gray-300 bg-[#FAFBF8] px-3.5 py-2.5 text-sm font-bold text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#14452F]/30 cursor-pointer"
              >
                <option value="en">English</option>
                <option value="ur">اردو (Urdu)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-extrabold text-gray-800 mb-1.5">
                {t('Theme', 'تھیم')}
              </label>
              <select
                value={theme}
                onChange={(e) => setTheme(e.target.value)}
                className="w-full rounded-xl border border-gray-300 bg-[#FAFBF8] px-3.5 py-2.5 text-sm font-bold text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#14452F]/30 cursor-pointer"
              >
                <option value="Light">{t('Light', 'لائٹ')}</option>
                <option value="Dark">{t('Dark', 'ڈارک')}</option>
              </select>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}