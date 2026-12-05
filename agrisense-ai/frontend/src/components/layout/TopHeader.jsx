import React, { useState } from 'react';
import { MapPin, Sun, Wind, Bell, Menu, X, Sprout, LogOut } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

export default function TopHeader({ currentUser, onLogout }) {
  const { weather, lang, toggleLanguage, setActivePage, activePage, alerts, t } = useLanguage();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showAlertsPopover, setShowAlertsPopover] = useState(false);

  // Nav links for mobile drawer
  const navItems = [
    { id: 'dashboard', label: t('Dashboard', 'ڈیش بورڈ') },
    { id: 'crop-doctor', label: t('AI Crop Doctor', 'اے آئی کراپ ڈاکٹر') },
    { id: 'voice-chat', label: t('Voice & Chat Agent', 'وائس اور چیٹ ایجنٹ') },
    { id: 'fasal-planner', label: t('A-to-Z Fasal Planner', 'فصل پلانر') },
    { id: 'spray-checker', label: t('Spray & Weather Guard', 'سپرے چیکر') },
    { id: 'farm-notebook', label: t('Farm Notebook', 'کسان ڈائری') },
    { id: 'weather-locations', label: t('Weather & Locations', 'موسم اور مقامات') },
    { id: 'subsidy-checker', label: t('Subsidy & Kisan Card', 'سبسڈی اور کسان کارڈ') },
    { id: 'settings', label: t('Settings & Profile', 'سیٹنگز اور پروفائل') },
  ];

  const handleMobileNav = (id) => {
    setActivePage(id);
    setMobileMenuOpen(false);
  };

  return (
    <>
      {/* Desktop header */}
      <header className="hidden md:flex items-center justify-between h-16 px-8 bg-white border-b border-gray-200/80 sticky top-0 z-20">
        {/* Location button */}
        <button
          onClick={() => setActivePage('weather-locations')}
          className="flex items-center gap-2 text-gray-800 hover:text-[#14452F] font-semibold text-sm cursor-pointer"
        >
          <MapPin className="w-4 h-4 text-[#14452F]" />
          <span>{weather.name}</span>
        </button>

        {/* Weather badge */}
        <div
          onClick={() => setActivePage('weather-locations')}
          className="flex items-center gap-2.5 bg-[#F4F6F0] px-4 py-1.5 rounded-full border border-gray-200/70 cursor-pointer"
        >
          {weather.spraySafe === true ? (
            <Sun className="w-5 h-5 text-amber-500 fill-amber-400" />
          ) : (
            <Wind className="w-5 h-5 text-sky-600" />
          )}
          <span className="text-sm font-bold text-gray-900">{weather.temp == null ? '—' : `${weather.temp}°C`}</span>
          <span className="text-xs text-gray-500 font-medium">{weather.condition}</span>
        </div>

        {/* Right actions */}
        <div className="flex items-center gap-3 relative">
          {/* Language switch */}
          <button
            onClick={toggleLanguage}
            className="px-3 py-1.5 rounded-lg border border-gray-200 bg-[#F4F6F0] hover:bg-gray-200/70 text-xs font-bold text-[#14452F] transition cursor-pointer"
          >
            {lang === 'en' ? 'EN | اردو' : 'اردو | EN'}
          </button>

          {/* Alerts bell */}
          <button
            onClick={() => setShowAlertsPopover(!showAlertsPopover)}
            className="relative p-2 rounded-full hover:bg-gray-100 text-gray-700 cursor-pointer"
            title="Alerts"
          >
            <Bell className="w-5 h-5" />
            <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full" />
          </button>

          {/* Alerts popover */}
          {showAlertsPopover && (
            <div className="absolute right-12 top-12 w-72 bg-white rounded-xl shadow-lg border border-gray-200 p-3 z-50">
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-gray-100">
                <span className="text-xs font-bold text-gray-800">{t('Recent Farm Alerts', 'تازہ الرٹس')}</span>
                <button
                  onClick={() => setShowAlertsPopover(false)}
                  className="text-xs text-[#14452F] font-semibold cursor-pointer"
                >
                  {t('Close', 'بند کریں')}
                </button>
              </div>
              <div className="space-y-2">
                {alerts.map((a) => (
                  <div
                    key={a.id}
                    onClick={() => {
                      setActivePage(a.targetPage);
                      setShowAlertsPopover(false);
                    }}
                    className="p-2 rounded-lg hover:bg-[#F4F6F0] cursor-pointer text-xs"
                  >
                    <p className="font-semibold text-gray-800">{lang === 'ur' ? a.titleUr : a.titleEn}</p>
                    <p className="text-gray-400 text-[11px] mt-0.5">{lang === 'ur' ? a.timeUr : a.timeEn}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Profile avatar */}
          <button
            onClick={() => setActivePage('settings')}
            className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-full hover:bg-gray-100 transition cursor-pointer"
            title={currentUser?.fullName || 'Profile'}
          >
            <div className="w-9 h-9 rounded-full bg-[#14452F] text-white font-bold text-xs flex items-center justify-center border-2 border-[#6EE7B7]">
              {currentUser?.fullName?.trim().split(/\s+/).slice(0, 2).map((part) => part[0] || '').join('').toUpperCase() || 'K'}
            </div>
            {currentUser?.fullName && <span className="max-w-32 truncate text-xs font-bold text-gray-700">{currentUser.fullName}</span>}
          </button>
          {onLogout && (
            <button type="button" onClick={onLogout} className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-2 text-xs font-bold text-gray-700 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700">
              <LogOut className="h-4 w-4" />{t('Logout', 'لاگ آؤٹ')}
            </button>
          )}
        </div>
      </header>

      {/* Mobile header */}
      <header className="md:hidden bg-[#14452F] text-white px-4 h-14 flex items-center justify-between sticky top-0 z-30 shadow-md">
        <div
          onClick={() => setActivePage('dashboard')}
          className="flex items-center gap-2 cursor-pointer"
        >
          <Sprout className="w-6 h-6 text-[#6EE7B7]" />
          <span className="font-bold text-lg tracking-tight">
            AgriSense <span className="text-[#6EE7B7]">AI</span>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={toggleLanguage}
            className="px-2.5 py-1 rounded-md bg-white/15 text-[11px] font-bold text-white"
          >
            {lang === 'en' ? 'اردو' : 'EN'}
          </button>
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-1.5 rounded-lg hover:bg-white/10"
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </header>

      {/* Mobile drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden fixed inset-x-0 top-14 bg-[#14452F] text-white z-40 border-t border-white/10 shadow-2xl px-4 py-3 space-y-1">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => handleMobileNav(item.id)}
              className={`w-full text-left px-3.5 py-2.5 rounded-lg text-sm font-medium ${
                activePage === item.id ? 'bg-[#235D42] text-[#6EE7B7]' : 'text-white/90 hover:bg-white/10'
              }`}
            >
              {item.label}
            </button>
          ))}
          {onLogout && (
            <button type="button" onClick={() => { setMobileMenuOpen(false); onLogout(); }} className="mt-2 flex w-full items-center gap-2 rounded-lg border-t border-white/10 px-3.5 py-3 text-left text-sm font-bold text-emerald-100">
              <LogOut className="h-4 w-4" />{t('Logout', 'لاگ آؤٹ')} · {currentUser?.fullName || ''}
            </button>
          )}
        </div>
      )}
    </>
  );
}