import React, { useState } from 'react';
import { LanguageProvider, useLanguage } from './context/LanguageContext';
import AppLayout from './components/layout/AppLayout';
import Dashboard from './pages/Dashboard';
import CropDoctor from './pages/CropDoctor';
import VoiceChatAgent from './pages/VoiceChatAgent';
import FasalPlanner from './pages/FasalPlanner';
import SprayGuard from './pages/SprayGuard';
import FarmNotebook from './pages/FarmNotebook';
import WeatherLocations from './pages/WeatherLocations';
import SettingsProfile from './pages/SettingsProfile';
import SubsidyChecker from './pages/SubsidyChecker';
import Login from './pages/Login';

const SESSION_KEY = 'agrisense_current_user';

function readCurrentUser() {
  try {
    const user = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
    return user && typeof user === 'object' && user.id && user.fullName ? user : null;
  } catch {
    return null;
  }
}

function MainRouter() {
  const { activePage, setActivePage } = useLanguage();
  const [currentUser, setCurrentUser] = useState(readCurrentUser);

  const handleLogout = () => {
    localStorage.removeItem(SESSION_KEY);
    setCurrentUser(null);
  };

  const handleLoginSuccess = (user) => {
    setCurrentUser(user);
    setActivePage('dashboard');
  };

  if (!currentUser || activePage === 'login') {
    return <Login onLoginSuccess={handleLoginSuccess} />;
  }

  return (
    <AppLayout currentUser={currentUser} onLogout={handleLogout}>
      {activePage === 'dashboard' && <Dashboard />}
      {activePage === 'crop-doctor' && <CropDoctor />}
      {activePage === 'voice-chat' && <VoiceChatAgent />}
      {activePage === 'fasal-planner' && <FasalPlanner />}
      {activePage === 'spray-checker' && <SprayGuard />}
      {activePage === 'farm-notebook' && <FarmNotebook />}
      {activePage === 'weather-locations' && <WeatherLocations />}
      {activePage === 'subsidy-checker' && <SubsidyChecker />}
      {activePage === 'settings' && <SettingsProfile />}
    </AppLayout>
  );
}

export default function App() {
  return (
    <LanguageProvider>
      <MainRouter />
    </LanguageProvider>
  );
}