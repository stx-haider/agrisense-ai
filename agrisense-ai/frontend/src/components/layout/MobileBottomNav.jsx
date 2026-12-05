import React from 'react';
import { Home, ShieldCheck, BookOpen, WalletCards, User } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

export default function MobileBottomNav() {
  const { activePage, setActivePage, t } = useLanguage();

  const tabs = [
    { id: 'dashboard', label: t('Home', 'ہوم'), icon: Home },
    { id: 'spray-checker', label: t('Spray', 'سپرے'), icon: ShieldCheck },
    { id: 'subsidy-checker', label: t('Subsidy', 'سبسڈی'), icon: WalletCards },
    { id: 'farm-notebook', label: t('Notebook', 'ڈائری'), icon: BookOpen },
    { id: 'settings', label: t('Profile', 'پروفائل'), icon: User },
  ];

  return (
    <nav className="md:hidden fixed bottom-0 inset-x-0 bg-white border-t border-gray-200 z-30 px-2 py-1.5 flex items-center justify-around shadow-[0_-2px_10px_rgba(0,0,0,0.04)]">
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isActive = activePage === tab.id;
        return (
          <button
            key={tab.id}
            onClick={() => setActivePage(tab.id)}
            className={`flex flex-col items-center justify-center py-1 px-3 rounded-xl transition ${
              isActive ? 'text-[#14452F] font-bold' : 'text-gray-400 font-medium'
            }`}
          >
            <Icon className={`w-5 h-5 mb-0.5 ${isActive ? 'text-[#14452F] stroke-[2.4]' : ''}`} />
            <span className="text-[11px]">{tab.label}</span>
          </button>
        );
      })}
    </nav>
  );
}