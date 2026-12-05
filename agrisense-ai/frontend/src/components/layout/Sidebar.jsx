import React from 'react';
import {
  LayoutDashboard,
  Sprout,
  Mic,
  CalendarDays,
  ShieldCheck,
  BookOpen,
  CloudSun,
  Settings,
  MapPin,
  WalletCards,
  LogOut,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

export default function Sidebar({ currentUser, onLogout }) {
  const { activePage, setActivePage, weather, t } = useLanguage();

  // Sidebar menu items matching reference UI
  const navItems = [
    { id: 'dashboard', label: t('Dashboard', 'ڈیش بورڈ'), icon: LayoutDashboard },
    { id: 'crop-doctor', label: t('AI Crop Doctor', 'اے آئی کراپ ڈاکٹر'), icon: Sprout },
    { id: 'voice-chat', label: t('Voice & Chat', 'وائس اور چیٹ'), icon: Mic },
    { id: 'fasal-planner', label: t('Fasal Planner', 'فصل پلانر'), icon: CalendarDays },
    { id: 'spray-checker', label: t('Spray Checker', 'سپرے چیکر'), icon: ShieldCheck },
    { id: 'farm-notebook', label: t('Farm Notebook', 'کسان ڈائری'), icon: BookOpen },
    { id: 'weather-locations', label: t('Weather & Locations', 'موسم اور مقامات'), icon: CloudSun },
    { id: 'subsidy-checker', label: t('Subsidy & Kisan Card', 'سبسڈی اور کسان کارڈ'), icon: WalletCards },
    { id: 'settings', label: t('Settings', 'سیٹنگز'), icon: Settings },
  ];

  return (
    <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-[#14452F] text-white z-30 shadow-xl">
      {/* Brand header */}
      <div
        onClick={() => setActivePage('dashboard')}
        className="flex items-center gap-2.5 px-6 h-16 border-b border-white/10 cursor-pointer"
      >
        <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center">
          <Sprout className="w-6 h-6 text-[#6EE7B7]" />
        </div>
        <span className="text-xl font-bold tracking-tight">
          AgriSense <span className="text-[#6EE7B7] font-semibold">AI</span>
        </span>
      </div>

      {/* Navigation links */}
      <nav className="flex-1 px-3 py-5 space-y-1.5 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activePage === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActivePage(item.id)}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all cursor-pointer ${
                isActive
                  ? 'bg-[#235D42] text-white shadow-sm border border-white/15'
                  : 'text-white/80 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Icon className={`w-5 h-5 ${isActive ? 'text-[#6EE7B7]' : 'text-white/75'}`} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Bottom location card */}
      <div className="p-4">
        <div
          onClick={() => setActivePage('weather-locations')}
          className="bg-[#0E3322] hover:bg-[#0B291B] transition-colors rounded-xl p-3.5 border border-white/10 cursor-pointer flex items-start gap-3"
        >
          <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center shrink-0 mt-0.5">
            <MapPin className="w-4 h-4 text-[#6EE7B7]" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white truncate">{weather.name}</p>
            <p className="text-xs text-[#6EE7B7] mt-0.5">{t('Change Location', 'مقام تبدیل کریں')}</p>
          </div>
        </div>
        {currentUser && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 p-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#6EE7B7]/60 bg-[#235D42] text-xs font-black text-white">
              {currentUser.fullName.trim().split(/\s+/).slice(0, 2).map((part) => part[0] || '').join('').toUpperCase() || 'K'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold text-white">{currentUser.fullName}</p>
              <p className="truncate text-[10px] text-white/55">{currentUser.identifier}</p>
            </div>
            <button type="button" onClick={onLogout} aria-label="Log out" title="Log out" className="rounded-lg p-2 text-white/70 transition hover:bg-white/10 hover:text-white">
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}