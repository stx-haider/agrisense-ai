import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  RefreshCw,
  CheckCircle2,
  Circle,
  Plus,
  Sparkles,
  ArrowRight,
  Volume2,
  Square,
  Languages,
  Check,
  FileText,
  Trash2,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { postAPI, toggleSalmanNormalSpeech, stopNeuralSpeech } from '../services/api';
import { addActivityHistory, getUserScopedStorageKey } from '../utils/activityHistory';
import { createOfflineWheatPlan, createOfflineWheatSummary } from '../utils/offlineDemo';

export default function FasalPlanner() {
  const { setActivePage, lang, t } = useLanguage();
  const savedPlansKey = getUserScopedStorageKey('agrisense_saved_plans');
  const [cropName, setCropName] = useState('');
  const [landArea, setLandArea] = useState('');
  const [areaUnit, setAreaUnit] = useState('Acres');
  const [sowingDate, setSowingDate] = useState('');
  const [customDemand, setCustomDemand] = useState('');
  const [newMilestone, setNewMilestone] = useState('');
  const [timeline, setTimeline] = useState([]);
  const [summary, setSummary] = useState({
    totalCostPKR: 0,
    expectedYield: '0 Mounds',
    netProfitPKR: 0,
    riskSummaryRoman: '',
    riskSummaryUr: '',
  });
  const [summaryReady, setSummaryReady] = useState(false);
  const [formError, setFormError] = useState('');
  const [offlineDemo, setOfflineDemo] = useState(false);
  const [isCheckingSummary, setIsCheckingSummary] = useState(false);
  const [isGeneratingFull, setIsGeneratingFull] = useState(false);
  const [fullPlan, setFullPlan] = useState(null);
  const [showSummaryUrdu, setShowSummaryUrdu] = useState(false);
  const [showFullPlanUrdu, setShowFullPlanUrdu] = useState(false);
  const [syncedDone, setSyncedDone] = useState(false);
  const [speakingId, setSpeakingId] = useState(null);
  const [savedPlans, setSavedPlans] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(savedPlansKey) || '[]');
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    const refreshSavedPlans = () => {
      try {
        const saved = JSON.parse(localStorage.getItem(savedPlansKey) || '[]');
        setSavedPlans(Array.isArray(saved) ? saved : []);
      } catch {
        setSavedPlans([]);
      }
    };
    window.addEventListener('storage', refreshSavedPlans);
    window.addEventListener('agrisense-saved-plans-updated', refreshSavedPlans);
    return () => {
      window.removeEventListener('storage', refreshSavedPlans);
      window.removeEventListener('agrisense-saved-plans-updated', refreshSavedPlans);
    };
  }, [savedPlansKey]);

  const persistSavedPlan = (overrides = {}) => {
    const cleanCrop = cropName.trim();
    const numericArea = Number(landArea);
    if (!cleanCrop || !Number.isFinite(numericArea) || numericArea <= 0 || (!summaryReady && !overrides.summary && !overrides.fullPlan)) return null;
    const planId = `${cleanCrop}-${numericArea}-${areaUnit}-${sowingDate}`.toLowerCase().replace(/[^a-z0-9-]+/g, '-');
    const plan = {
      id: planId,
      cropName: cleanCrop,
      landArea: numericArea,
      areaUnit,
      sowingDate,
      demand: customDemand.trim(),
      timeline,
      summary,
      fullPlan,
      savedAt: new Date().toISOString(),
      ...overrides,
    };
    try {
      const raw = localStorage.getItem(savedPlansKey);
      const existing = raw ? JSON.parse(raw) : [];
      const plans = Array.isArray(existing) ? existing : [];
      const updated = [plan, ...plans.filter((item) => item.id !== plan.id)];
      localStorage.setItem(savedPlansKey, JSON.stringify(updated));
      setSavedPlans(updated);
      window.dispatchEvent(new Event('agrisense-saved-plans-updated'));
    } catch {
      // Keep planner usable if browser storage is unavailable.
    }
    return plan;
  };

  const loadSavedPlan = (plan) => {
    setCropName(plan.cropName || '');
    setLandArea(String(plan.landArea ?? ''));
    setAreaUnit(plan.areaUnit || 'Acres');
    setSowingDate(plan.sowingDate || '');
    setCustomDemand(plan.demand || '');
    setTimeline(Array.isArray(plan.timeline) ? plan.timeline : []);
    setSummary(plan.summary || {
      totalCostPKR: 0,
      expectedYield: '0 Mounds',
      netProfitPKR: 0,
      riskSummaryRoman: '',
      riskSummaryUr: '',
    });
    setSummaryReady(Boolean(plan.summary));
    setFullPlan(plan.fullPlan || null);
    setShowSummaryUrdu(false);
    setShowFullPlanUrdu(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const deleteSavedPlan = (event, id) => {
    event.stopPropagation();
    const updated = savedPlans.filter((plan) => plan.id !== id);
    setSavedPlans(updated);
    try {
      localStorage.setItem(savedPlansKey, JSON.stringify(updated));
      window.dispatchEvent(new Event('agrisense-saved-plans-updated'));
    } catch {
      // Keep the in-memory list updated if storage is unavailable.
    }
  };

  const handleToggleMilestone = (idx) => {
    setTimeline((prev) => prev.map((item, i) => (i === idx ? { ...item, done: !item.done } : item)));
  };

  const markPlanInputsChanged = () => {
    setSummaryReady(false);
    setFormError('');
    setFullPlan(null);
    setSummary({ totalCostPKR: 0, expectedYield: '0 Mounds', netProfitPKR: 0, riskSummaryRoman: '', riskSummaryUr: '' });
    setTimeline([]);
  };

  const validatePlanInputs = () => {
    if (!cropName.trim() || !Number.isFinite(Number(landArea)) || Number(landArea) <= 0 || !sowingDate) {
      setFormError(t('Enter a crop name, land area, and sowing date first.', 'پہلے فصل کا نام، رقبہ اور تاریخِ کاشت درج کریں۔'));
      return false;
    }
    setFormError('');
    return true;
  };

  const handleAddMilestone = () => {
    const clean = newMilestone.trim();
    if (!clean) return;
    setTimeline((prev) => [...prev, { text: clean, done: false }]);
    setNewMilestone('');
  };

  const handleSyncToDashboard = () => {
    if (!summaryReady) return;
    if (!persistSavedPlan()) return;
    setSyncedDone(true);
    setTimeout(() => setSyncedDone(false), 3000);
  };

  const handleCheckSummary = async () => {
    if (!validatePlanInputs()) return;
    setIsCheckingSummary(true);
    setOfflineDemo(false);
    try {
      const res = await postAPI('/fasal-planner', {
        crop_name: cropName.trim(),
        land_area: Number(landArea),
        area_unit: areaUnit,
        sowing_date: sowingDate,
        timeline: timeline.map((item) => item.text),
        demand: customDemand.trim(),
        mode: 'summary',
        lang,
      });
      const updatedSummary = {
        totalCostPKR: res.totalCostPKR ?? 0,
        expectedYield: res.expectedYield || '0 Mounds',
        netProfitPKR: res.netProfitPKR ?? 0,
        riskSummaryRoman: res.riskSummaryRoman || '',
        riskSummaryUr: res.riskSummaryUr || '',
      };
      const updatedTimeline = Array.isArray(res.timeline) && res.timeline.length
        ? res.timeline.map((step, index) => ({ text: step, done: index === 0 }))
        : timeline;
      setSummary(updatedSummary);
      setSummaryReady(true);
      setTimeline(updatedTimeline);
      persistSavedPlan({ summary: updatedSummary, timeline: updatedTimeline });
      addActivityHistory({
        module: 'Fasal Planner',
        query: `${cropName.trim()} · ${Number(landArea)} ${areaUnit}`,
        summary: updatedSummary.riskSummaryRoman || `${updatedSummary.expectedYield} estimated yield`,
        pageId: 'fasal-planner',
      });
    } catch {
      const offlineSummary = createOfflineWheatSummary({ cropName: cropName.trim(), landArea: Number(landArea), areaUnit });
      const offlineTimeline = [
        { text: 'Field moisture check before first irrigation', done: true },
        { text: 'Review fertilizer requirement with local advisor', done: false },
        { text: 'Scout crop for weeds and disease', done: false },
        { text: 'Check harvest readiness and local mandi rates', done: false },
      ];
      setSummary(offlineSummary);
      setSummaryReady(true);
      setTimeline(offlineTimeline);
      setOfflineDemo(true);
      persistSavedPlan({ summary: offlineSummary, timeline: offlineTimeline });
      addActivityHistory({
        module: 'Fasal Planner',
        query: `${cropName.trim()} · ${Number(landArea)} ${areaUnit}`,
        summary: offlineSummary.riskSummaryRoman,
        pageId: 'fasal-planner',
      });
    } finally {
      setIsCheckingSummary(false);
    }
  };

  const handleGenerateFullPlan = async () => {
    if (!validatePlanInputs()) return;
    setIsGeneratingFull(true);
    setOfflineDemo(false);
    try {
      const res = await postAPI('/fasal-planner', {
        crop_name: cropName.trim(),
        land_area: Number(landArea),
        area_unit: areaUnit,
        sowing_date: sowingDate,
        timeline: timeline.map((item) => item.text),
        demand: customDemand.trim(),
        mode: 'full',
        lang,
      });
      setFullPlan(res);
      persistSavedPlan({ fullPlan: res });
      addActivityHistory({
        module: 'Fasal Planner',
        query: `${cropName.trim()} · ${Number(landArea)} ${areaUnit}`,
        summary: res.planTitleRoman || res.fullPlanRoman || 'Crop plan generated',
        pageId: 'fasal-planner',
      });
    } catch {
      const offlinePlan = createOfflineWheatPlan({ cropName: cropName.trim(), landArea: Number(landArea), areaUnit, sowingDate });
      setFullPlan(offlinePlan);
      setOfflineDemo(true);
      persistSavedPlan({ fullPlan: offlinePlan });
      addActivityHistory({
        module: 'Fasal Planner',
        query: `${cropName.trim()} · ${Number(landArea)} ${areaUnit}`,
        summary: offlinePlan.planTitleRoman,
        pageId: 'fasal-planner',
      });
    } finally {
      setIsGeneratingFull(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      <div className="bg-white rounded-2xl shadow-md border border-gray-200/90 overflow-hidden">
        {/* Top Green Header */}
        <div className="bg-[#14452F] text-white px-5 py-3.5 flex items-center justify-between gap-3">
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
              {t('A-to-Z Fasal Planner', 'مکمل فصل پلانر')}
            </h1>
          </div>

          {offlineDemo && <span className="rounded-full border border-amber-200/30 bg-amber-100/15 px-3 py-1 text-[10px] font-extrabold text-amber-100">Offline Demo Mode</span>}

          <button
            type="button"
            onClick={handleSyncToDashboard}
            disabled={!summaryReady}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer shadow-xs ${
              syncedDone
                ? 'bg-[#6EE7B7] text-[#14452F]'
                : 'bg-white/15 hover:bg-white/25 text-white border border-white/20'
            }`}
          >
            {syncedDone ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>{t('Synced to Dashboard', 'ڈیش بورڈ سے سنک ہو گیا')}</span>
              </>
            ) : (
              <>
                <Plus className="w-3.5 h-3.5" />
                <span>{t('Sync to Dashboard', 'ڈیش بورڈ سے سنک کریں')}</span>
              </>
            )}
          </button>
        </div>

        {/* Main Body */}
        <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 bg-[#FAFBF8]">
          {/* Left 7 Columns: Form + Cost Summary + Risk Message */}
          <div className="lg:col-span-7 space-y-5">
            <div>
              <label className="block text-xs font-bold text-gray-800 mb-1.5">
                {t('Crop Name (Write Any Crop)', 'فصل کا نام لکھیں')}
              </label>
              <input
                type="text"
                value={cropName}
                onChange={(e) => { setCropName(e.target.value); markPlanInputsChanged(); }}
                id="fasal-plan-crop-name"
                placeholder="Enter a crop name"
                className="w-full bg-white border border-gray-200 rounded-xl px-4 py-2.5 text-sm font-semibold text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#14452F]/30"
              />
            </div>

            {formError && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800">{formError}</p>}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-gray-800 mb-1.5">
                  {t('Land Area (Custom)', 'زمین کا رقبہ')}
                </label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min="0.5"
                    step="0.5"
                    value={landArea}
                    onChange={(e) => { setLandArea(e.target.value); markPlanInputsChanged(); }}
                    className="w-24 bg-white border border-gray-200 rounded-xl px-3 py-2.5 text-sm font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#14452F]/30"
                  />
                  <select
                    value={areaUnit}
                    onChange={(e) => { setAreaUnit(e.target.value); markPlanInputsChanged(); }}
                    className="flex-1 bg-white border border-gray-200 rounded-xl px-3 py-2.5 text-sm font-semibold text-gray-800 focus:outline-none cursor-pointer"
                  >
                    <option value="Acres">Acres</option>
                    <option value="Kanal">Kanal</option>
                    <option value="Marla">Marla</option>
                    <option value="Hectares">Hectares</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-800 mb-1.5">
                  {t('Sowing Date', 'تاریخِ کاشت')}
                </label>
                <input
                  type="date"
                  value={sowingDate}
                  onChange={(e) => { setSowingDate(e.target.value); markPlanInputsChanged(); }}
                  className="w-full bg-white border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#14452F]/30"
                />
              </div>
            </div>

            {/* Farmer Specific Demand / Goal */}
            <div>
              <label className="block text-xs font-bold text-gray-800 mb-1.5">
                {t(
                  'Your Special Demand / Farming Goal (Optional)',
                  'آپ کی خاص ڈیمانڈ یا ہدف (اختیاری)'
                )}
              </label>
              <input
                type="text"
                value={customDemand}
                onChange={(e) => { setCustomDemand(e.target.value); markPlanInputsChanged(); }}
                placeholder="Add an optional farming goal"
                className="w-full bg-white border border-gray-200 rounded-xl px-4 py-2 text-xs font-medium text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#14452F]/30"
              />
            </div>

            {/* Timeline Card */}
            <div className="bg-white rounded-2xl border border-gray-200/90 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold text-gray-900">
                  {t('Crop Timeline (Auto-Dated)', 'فصل کے مراحل')}
                </h3>
                <span className="text-[11px] font-bold text-[#14452F]">
                  {t('From Sowing Date', 'تاریخِ کاشت کے مطابق')}
                </span>
              </div>

              <div className="space-y-2">
                {timeline.length ? timeline.map((item, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleToggleMilestone(idx)}
                    className="w-full flex items-center gap-2.5 text-left text-xs font-semibold text-gray-700 hover:text-[#14452F] transition cursor-pointer"
                  >
                    {item.done ? (
                      <CheckCircle2 className="w-4 h-4 text-[#1B5E20] shrink-0" />
                    ) : (
                      <Circle className="w-4 h-4 text-gray-300 shrink-0" />
                    )}
                    <span className={item.done ? 'text-gray-900 font-bold' : ''}>
                      {item.text}
                    </span>
                  </button>
                )) : <p className="rounded-lg bg-[#FAFBF8] px-3 py-3 text-xs text-gray-500">No milestones yet. Add your own or calculate a summary to create a crop timeline.</p>}
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="text"
                  value={newMilestone}
                  onChange={(e) => setNewMilestone(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleAddMilestone()}
                  placeholder={t('Add custom milestone...', 'نیا مرحلہ شامل کریں...')}
                  className="flex-1 bg-[#F4F6F0] rounded-lg px-3 py-1.5 text-xs text-gray-800 placeholder-gray-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddMilestone}
                  className="w-7 h-7 rounded-lg bg-[#14452F] hover:bg-[#0E3322] text-white flex items-center justify-center transition cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Cost Summary Header + Check Summary Button */}
            <div className="flex items-center justify-between pt-1">
              <h3 className="text-sm font-extrabold text-gray-900">
                {t('Cost Summary (AI Latest Prices)', 'اخراجات اور منافع کا خلاصہ')}
              </h3>
              <button
                type="button"
                onClick={handleCheckSummary}
                disabled={isCheckingSummary}
                className="inline-flex items-center gap-1.5 bg-[#14452F] hover:bg-[#0E3322] disabled:opacity-60 text-white text-xs font-bold px-3.5 py-2 rounded-xl shadow-xs transition cursor-pointer"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${isCheckingSummary ? 'animate-spin' : ''}`}
                />
                <span>
                  {isCheckingSummary
                    ? t('Calculating...', 'حساب ہو رہا ہے...')
                    : t('Check Summary (AI)', 'خلاصہ چیک کریں')}
                </span>
              </button>
            </div>

            {/* 3 KPI Boxes */}
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-white border border-gray-200/90 rounded-2xl p-3.5 text-center shadow-2xs">
                <p className="text-[11px] font-semibold text-gray-500">
                  {t('Total Cost', 'کل لاگت')}
                </p>
                <p className="text-base sm:text-lg font-black text-gray-900 mt-1">
                  PKR {Number(summary.totalCostPKR).toLocaleString()}
                </p>
              </div>

              <div className="bg-white border border-gray-200/90 rounded-2xl p-3.5 text-center shadow-2xs">
                <p className="text-[11px] font-semibold text-gray-500">
                  {t('Expected Yield', 'متوقع پیداوار')}
                </p>
                <p className="text-base sm:text-lg font-black text-gray-900 mt-1">
                  {summary.expectedYield}
                </p>
              </div>

              <div className="bg-white border border-gray-200/90 rounded-2xl p-3.5 text-center shadow-2xs">
                <p className="text-[11px] font-semibold text-gray-500">
                  {t('Net Profit', 'خالص منافع')}
                </p>
                <p className="text-base sm:text-lg font-black text-[#1B5E20] mt-1">
                  PKR {Number(summary.netProfitPKR).toLocaleString()}
                </p>
              </div>
            </div>

            {/* Bottom Risk & Profit Message Box WITH Salman Normal Speaker Button */}
            <div className="bg-[#FFFBEB] border border-amber-200/90 rounded-2xl p-4 space-y-2.5">
              <div className="flex items-start justify-between gap-3">
                <p className="text-xs leading-relaxed font-semibold text-amber-950">
                  {summaryReady && summary.riskSummaryRoman
                    ? summary.riskSummaryRoman
                    : t('Run an AI summary to see crop-specific risks and financial guidance.', 'فصل کے خطرات اور مالی رہنمائی کے لیے اے آئی خلاصہ بنائیں۔')}
                </p>

                {summaryReady && summary.riskSummaryUr && <button
                  type="button"
                  onClick={() =>
                    toggleSalmanNormalSpeech(
                      'planner-summary',
                      summary.riskSummaryUr || '',
                      setSpeakingId
                    )
                  }
                  title="Listen in Salman's Natural Voice"
                  className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                    speakingId === 'planner-summary'
                      ? 'bg-red-600 text-white'
                      : 'bg-[#14452F] hover:bg-[#0E3322] text-white'
                  }`}
                >
                  {speakingId === 'planner-summary' ? (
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
                </button>}
              </div>

              {showSummaryUrdu && summary.riskSummaryUr && (
                <div
                  dir="rtl"
                  className="pt-2 border-t border-amber-200/80 text-right text-xs leading-loose font-semibold text-[#14452F]"
                >
                  {summary.riskSummaryUr}
                </div>
              )}

              {summary.riskSummaryUr && (
                <button
                  type="button"
                  onClick={() => setShowSummaryUrdu((prev) => !prev)}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-[#14452F] hover:text-emerald-700 cursor-pointer"
                >
                  <Languages className="w-3.5 h-3.5" />
                  <span>{showSummaryUrdu ? 'Hide Urdu' : 'Translate in Urdu'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Right 5 Columns: Crop Preview Card + Generate Full AI Plan Button */}
          <div className="lg:col-span-5 flex flex-col justify-between gap-4">
            <div className="relative rounded-2xl overflow-hidden shadow-md border border-gray-200 min-h-[340px] flex-1 bg-gradient-to-br from-[#14452F] via-[#1E5B3A] to-[#D97706]">
              <img
                src="https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=900&q=80"
                alt={cropName}
                className="absolute inset-0 w-full h-full object-cover opacity-85"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />

              <div className="relative h-full flex flex-col justify-end p-5 text-white">
                <span className="inline-flex items-center gap-1 w-fit text-[11px] font-bold bg-white/20 backdrop-blur-xs px-2.5 py-0.5 rounded-full mb-2">
                  <Sparkles className="w-3 h-3 text-[#6EE7B7]" />
                  <span>{t('Pakistan Agri-Planner', 'پاکستان ایگری پلانر')}</span>
                </span>
                <h2 className="text-xl font-black tracking-tight">
                  {cropName || t('Your crop', 'آپ کی فصل')}{landArea ? ` — ${landArea} ${areaUnit}` : ''}
                </h2>
                {sowingDate && <p className="text-xs font-semibold text-gray-200 mt-0.5">Sowing: {sowingDate}</p>}
                {customDemand.trim() && (
                  <p className="text-[11px] text-[#6EE7B7] font-semibold mt-1">
                    Demand: {customDemand.trim()}
                  </p>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={handleGenerateFullPlan}
              disabled={isGeneratingFull}
              className="w-full py-3.5 px-5 rounded-2xl bg-[#14452F] hover:bg-[#0E3322] disabled:opacity-65 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-md transition cursor-pointer"
            >
              <span>
                {isGeneratingFull
                  ? t('Generating Full AI Plan...', 'مکمل پلان تیار ہو رہا ہے...')
                  : t('Generate Full AI Plan', 'مکمل اے آئی پلان بنائیں')}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm" aria-labelledby="saved-plans-heading">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="saved-plans-heading" className="text-base font-extrabold text-gray-900">
              {t('Already Planned Crops (Saved Plans)', 'پہلے سے منصوبہ بند فصلیں (محفوظ پلان)')}
            </h2>
            <p className="mt-1 text-xs text-gray-500">
              {t('Select a saved crop to restore its full plan, timeline and financial summary.', 'محفوظ فصل منتخب کریں تاکہ مکمل پلان، ٹائم لائن اور مالی خلاصہ واپس کھل جائے۔')}
            </p>
          </div>
          <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-[#14452F]">
            {savedPlans.length} {t('saved', 'محفوظ')}
          </span>
        </div>

        {savedPlans.length > 0 ? (
          <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
            {savedPlans.map((plan) => (
              <article
                key={plan.id}
                className="rounded-xl border border-gray-200 bg-[#FAFBF8] p-4 transition hover:border-emerald-300 hover:bg-emerald-50/60"
              >
                <button type="button" onClick={() => loadSavedPlan(plan)} className="w-full text-left cursor-pointer">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-extrabold text-gray-900">
                        {plan.cropName} — {plan.landArea} {plan.areaUnit}
                      </h3>
                      <p className="mt-1 text-xs text-gray-500">
                        {t('Sowing date', 'تاریخِ کاشت')}: {plan.sowingDate || '—'}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-lg bg-white px-2 py-1 text-[10px] font-bold text-[#14452F] border border-gray-200">
                      {(plan.timeline || []).length} {t('steps', 'مراحل')}
                    </span>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                    <p className="text-gray-600">{t('Cost', 'لاگت')}: <b className="text-gray-900">PKR {Number(plan.summary?.totalCostPKR || 0).toLocaleString()}</b></p>
                    <p className="text-gray-600">{t('Net profit', 'خالص منافع')}: <b className="text-[#1B5E20]">PKR {Number(plan.summary?.netProfitPKR || 0).toLocaleString()}</b></p>
                  </div>
                  <p className="mt-3 truncate text-[11px] font-semibold text-gray-500">
                    {plan.fullPlan ? t('Complete A-to-Z plan saved', 'مکمل اے ٹو زیڈ پلان محفوظ ہے') : t('Financial summary saved', 'مالی خلاصہ محفوظ ہے')}
                  </p>
                </button>
                <div className="mt-2 flex justify-end">
                  <button
                    type="button"
                    aria-label={`${t('Delete saved plan', 'محفوظ پلان حذف کریں')}: ${plan.cropName}`}
                    onClick={(event) => deleteSavedPlan(event, plan.id)}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold text-red-700 hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> {t('Delete', 'حذف')}
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="mt-4 rounded-xl border border-dashed border-gray-300 p-5 text-center">
            <p className="text-sm text-gray-500">{t('No saved crop plans yet.', 'ابھی کوئی فصل کا پلان محفوظ نہیں ہے۔')}</p>
            <button type="button" onClick={() => document.getElementById('fasal-plan-crop-name')?.focus()} className="mt-3 rounded-lg bg-[#14452F] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#0E3322]">{t('Plan First Crop', 'پہلی فصل کا پلان بنائیں')}</button>
          </div>
        )}
      </section>

      {/* Generated Full A-to-Z AI Plan Result Section */}
      {fullPlan && (
        <div className="bg-white rounded-2xl shadow-md border border-emerald-200 overflow-hidden">
          <div className="bg-[#14452F] text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-[#6EE7B7]" />
              <h2 className="text-base font-extrabold">
                {fullPlan.planTitleRoman ||
                  `Full A-to-Z AI Plan: ${cropName} (${landArea} ${areaUnit})`}
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowFullPlanUrdu((prev) => !prev)}
                className="inline-flex items-center gap-1 bg-white/15 hover:bg-white/25 text-white text-xs font-bold px-3 py-1.5 rounded-lg transition cursor-pointer"
              >
                <Languages className="w-3.5 h-3.5" />
                <span>{showFullPlanUrdu ? 'Hide Urdu' : 'Translate in Urdu'}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  toggleSalmanNormalSpeech(
                    'planner-full',
                    fullPlan.fullPlanUr || '',
                    setSpeakingId
                  )
                }
                className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-lg transition cursor-pointer ${
                  speakingId === 'planner-full'
                    ? 'bg-red-600 text-white'
                    : 'bg-[#6EE7B7] text-[#14452F] hover:bg-emerald-300'
                }`}
              >
                {speakingId === 'planner-full' ? (
                  <>
                    <Square className="w-3.5 h-3.5 fill-current" />
                    <span>Stop</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>Listen Full Plan (Salman)</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="p-6 bg-[#FAFBF8] space-y-4">
            {Array.isArray(fullPlan.sections) && fullPlan.sections.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {fullPlan.sections.map((sec, idx) => (
                  <div
                    key={idx}
                    className="bg-white border border-gray-200 rounded-2xl p-4 shadow-2xs space-y-1.5"
                  >
                    <h4 className="text-xs font-extrabold text-[#14452F]">
                      {sec.headingRoman}
                    </h4>
                    <p className="text-xs leading-relaxed font-medium text-gray-800">
                      {sec.bodyRoman}
                    </p>
                    {showFullPlanUrdu && sec.bodyUr && (
                      <p
                        dir="rtl"
                        className="pt-2 border-t border-gray-100 text-right text-xs leading-loose font-semibold text-[#14452F]"
                      >
                        {sec.bodyUr}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="bg-emerald-50/80 border border-emerald-200 rounded-2xl p-4 space-y-2">
              <p className="text-xs font-bold text-gray-900 leading-relaxed">
                {fullPlan.fullPlanRoman}
              </p>
              {showFullPlanUrdu && fullPlan.fullPlanUr && (
                <p
                  dir="rtl"
                  className="pt-2 border-t border-emerald-200 text-right text-xs leading-loose font-semibold text-[#14452F]"
                >
                  {fullPlan.fullPlanUr}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}