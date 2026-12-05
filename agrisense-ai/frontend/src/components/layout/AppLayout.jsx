import React from 'react';
import Sidebar from './Sidebar';
import TopHeader from './TopHeader';
import MobileBottomNav from './MobileBottomNav';

export default function AppLayout({ children, currentUser, onLogout }) {
  return (
    <div className="min-h-screen bg-[#F4F6F0] flex flex-col md:flex-row">
      {/* Desktop Left Sidebar */}
      <Sidebar currentUser={currentUser} onLogout={onLogout} />

      {/* Main Content Area */}
      <div className="flex-1 md:pl-64 flex flex-col min-h-screen">
        <TopHeader currentUser={currentUser} onLogout={onLogout} />
        <main className="flex-1 p-4 md:p-7 pb-24 md:pb-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Fixed Bottom Navigation */}
      <MobileBottomNav />
    </div>
  );
}