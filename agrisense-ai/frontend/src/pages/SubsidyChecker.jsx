import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  Check,
  CircleHelp,
  FileText,
  Languages,
  LoaderCircle,
  MapPin,
  ShieldCheck,
  Volume2,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { getSelectedNeuralVoice, playNeuralSpeech, postAPI, stopNeuralSpeech } from '../services/api';
import { addActivityHistory } from '../utils/activityHistory';

const DISTRICTS = [
  'Multan', 'Lahore', 'Faisalabad', 'Rawalpindi', 'Bahawalpur', 'Dera Ghazi Khan',
  'Sahiwal', 'Sargodha', 'Gujranwala', 'Sialkot', 'Rahim Yar Khan', 'Khanewal',
  'Vehari', 'Lodhran', 'Muzaffargarh', 'Layyah', 'Jhang', 'Okara', 'Other Punjab district',
];

const LAND_UNITS = {
  acres: { label: 'Acres (ایکڑ)', shortLabel: 'Acres', toAcres: (val) => val },
  kanal: { label: 'Kanal (کنال)', shortLabel: 'Kanal', toAcres: (val) => val / 8 },
  marla: { label: 'Marla (مرلہ)', shortLabel: 'Marla', toAcres: (val) => val / 160 },
  murabba: { label: 'Murabba (مربع)', shortLabel: 'Murabba', toAcres: (val) => val * 25 },
};

const statusStyles = {
  ELIGIBLE: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  'PARTIAL / VERIFY': 'border-amber-200 bg-amber-50 text-amber-800',
  'NOT ELIGIBLE': 'border-rose-200 bg-rose-50 text-rose-800',
};

function ToggleField({ label, checked, onChange }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-gray-200 bg-white px-4 py-3">
      <span className="text-sm font-semibold text-gray-700">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative h-6 w-11 shrink-0 rounded-full transition ${checked ? 'bg-[#14452F]' : 'bg-gray-300'}`}
      >
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? 'left-[22px]' : 'left-0.5'}`} />
      </button>
    </div>
  );
}

export default function SubsidyChecker() {
  const { setActivePage, lang } = useLanguage();
  const [landValue, setLandValue] = useState('');
  const [landUnit, setLandUnit] = useState('acres');
  const [ownershipType, setOwnershipType] = useState('');
  const [hasOwnSim, setHasOwnSim] = useState(false);
  const [cleanCreditHistory, setCleanCreditHistory] = useState(false);
  const [hasTubewell, setHasTubewell] = useState(false);
  const [district, setDistrict] = useState('Multan');
  const [primaryNeed, setPrimaryNeed] = useState('all');
  const [guideLanguage, setGuideLanguage] = useState('roman');
  const [result, setResult] = useState(null);
  const [isChecking, setIsChecking] = useState(false);
  const [error, setError] = useState('');
  const [speakingId, setSpeakingId] = useState(null);

  const numericLandValue = Number(landValue);
  const unitConfig = LAND_UNITS[landUnit] || LAND_UNITS.acres;
  const convertedAcres = Number.isFinite(numericLandValue) && numericLandValue > 0
    ? Number(unitConfig.toAcres(numericLandValue).toFixed(4))
    : 0;

  const handleCheck = async (event) => {
    event.preventDefault();
    if (!Number.isFinite(numericLandValue) || numericLandValue <= 0 || convertedAcres <= 0) {
      setError('Enter a land area greater than zero.');
      return;
    }
    stopNeuralSpeech();
    setSpeakingId(null);
    setError('');
    setIsChecking(true);
    try {
      const data = await postAPI('/subsidy-checker', {
        land_acres: convertedAcres,
        ownership_type: ownershipType,
        has_own_sim: hasOwnSim,
        clean_credit_history: cleanCreditHistory,
        has_tubewell: hasTubewell,
        primary_need: primaryNeed,
        district,
        lang,
      });
      setResult(data);
      const queryUnitText = landUnit === 'acres'
        ? `${convertedAcres} acres`
        : `${numericLandValue} ${unitConfig.shortLabel} (${convertedAcres.toFixed(2)} acres)`;
      addActivityHistory({
        module: 'Subsidy & Kisan Card',
        query: `${queryUnitText} · ${district}`,
        summary: data.summaryRoman || 'Eligibility check completed',
        pageId: 'subsidy-checker',
      });
    } catch (requestError) {
      setError(requestError.message || 'Unable to check schemes right now. Please try again.');
    } finally {
      setIsChecking(false);
    }
  };

  const toggleSpeech = (scheme) => {
    if (speakingId === scheme.id) {
      stopNeuralSpeech();
      setSpeakingId(null);
      return;
    }
    const speech = [
      result?.summaryUr,
      scheme.titleUr,
      scheme.reasonUr,
      scheme.openingWindowUr,
      ...(scheme.applyStepsUr || []),
      result?.antiScamNoticeUr,
    ].filter(Boolean).join('۔ ');
    setSpeakingId(scheme.id);
    playNeuralSpeech(speech, getSelectedNeuralVoice(), {
      onEnd: () => setSpeakingId(null),
      onError: () => setSpeakingId(null),
    });
  };

  const guideText = (scheme, romanKey, urKey) => scheme[guideLanguage === 'roman' ? romanKey : urKey];

  return (
    <main className="mx-auto max-w-6xl space-y-6">
      <header className="overflow-hidden rounded-2xl bg-[#14452F] text-white shadow-sm">
        <div className="flex items-start gap-3 px-5 py-5 sm:px-7">
          <button
            type="button"
            onClick={() => { stopNeuralSpeech(); setActivePage('dashboard'); }}
            aria-label="Back to dashboard"
            className="mt-0.5 rounded-lg p-2 transition hover:bg-white/15"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-200">Punjab farmer support</p>
            <h1 className="mt-1 text-xl font-black tracking-tight sm:text-2xl">Subsidy &amp; Kisan Card Checker</h1>
            <p className="mt-1 max-w-3xl text-sm text-white/75">Check preliminary eligibility, seasonal application windows, required documents, and official application steps.</p>
          </div>
          <ShieldCheck className="hidden h-9 w-9 shrink-0 text-emerald-200 sm:block" />
        </div>
      </header>

      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <form onSubmit={handleCheck} className="space-y-5 rounded-2xl border border-gray-200 bg-[#FAFBF8] p-5 shadow-sm lg:col-span-5 sm:p-6">
          <div>
            <h2 className="text-lg font-black text-gray-900">Your farm details</h2>
            <p className="mt-1 text-xs text-gray-500">Used for a preliminary screening only. Final approval belongs to the official department or bank.</p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="block sm:col-span-2">
              <span className="mb-1.5 block text-xs font-bold text-gray-700">Land Area (زمین کا رقبہ)</span>
              <div className="flex overflow-hidden rounded-xl border border-gray-200 bg-white focus-within:ring-2 focus-within:ring-emerald-800/20">
                <input
                  type="number"
                  min="0.1"
                  step="any"
                  placeholder={landUnit === 'marla' ? 'e.g. 80' : landUnit === 'kanal' ? 'e.g. 16' : 'e.g. 5'}
                  value={landValue}
                  onChange={(e) => setLandValue(e.target.value)}
                  className="min-w-0 flex-1 bg-transparent px-3.5 py-2.5 text-sm font-semibold text-gray-800 outline-none"
                />
                <select
                  aria-label="Land area unit"
                  value={landUnit}
                  onChange={(e) => setLandUnit(e.target.value)}
                  className="border-l border-gray-200 bg-emerald-50/70 px-3 py-2.5 text-xs font-extrabold text-[#14452F] outline-none sm:text-sm"
                >
                  {Object.entries(LAND_UNITS).map(([key, unit]) => (
                    <option key={key} value={key}>{unit.label}</option>
                  ))}
                </select>
              </div>
              {landUnit !== 'acres' && convertedAcres > 0 && (
                <p className="mt-1.5 text-[11px] font-bold text-emerald-800">
                  ≈ {convertedAcres.toFixed(2)} Acres ({convertedAcres.toFixed(2)} ایکڑ کے برابر)
                </p>
              )}
            </div>

            <label className="block sm:col-span-2">
              <span className="mb-1.5 block text-xs font-bold text-gray-700">Ownership Type</span>
              <select required value={ownershipType} onChange={(e) => setOwnershipType(e.target.value)} className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm font-semibold text-gray-800 outline-none focus:ring-2 focus:ring-emerald-800/20">
                <option value="" disabled>Select ownership</option>
                <option value="owner_plra">PLRA Land Owner</option>
                <option value="tenant_lease">Theka / Tenant (Lease)</option>
              </select>
            </label>

            <label className="block">
              <span className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-gray-700"><MapPin className="h-3.5 w-3.5" />District</span>
              <select value={district} onChange={(e) => setDistrict(e.target.value)} className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm font-semibold text-gray-800 outline-none focus:ring-2 focus:ring-emerald-800/20">
                {DISTRICTS.map((name) => <option key={name} value={name}>{name}</option>)}
              </select>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-bold text-gray-700">Primary Need</span>
              <select value={primaryNeed} onChange={(e) => setPrimaryNeed(e.target.value)} className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm font-semibold text-gray-800 outline-none focus:ring-2 focus:ring-emerald-800/20">
                <option value="inputs">Seed, fertilizer &amp; crop inputs</option>
                <option value="solar_tubewell">Solar tubewell</option>
                <option value="tractor_machinery">Tractor &amp; machinery</option>
                <option value="all">All available support</option>
              </select>
            </label>
          </div>

          <div className="space-y-2.5">
            <ToggleField label="Mobile SIM is registered on my own CNIC" checked={hasOwnSim} onChange={setHasOwnSim} />
            <ToggleField label="I have a clean credit history" checked={cleanCreditHistory} onChange={setCleanCreditHistory} />
            <ToggleField label="I have an existing tubewell" checked={hasTubewell} onChange={setHasTubewell} />
          </div>

          {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm font-semibold text-rose-800">{error}</p>}
          <button type="submit" disabled={isChecking} className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#14452F] px-4 py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-[#0E3322] disabled:cursor-wait disabled:opacity-60">
            {isChecking ? <><LoaderCircle className="h-4 w-4 animate-spin" />Checking official scheme criteria...</> : <><BadgeCheck className="h-4 w-4" />Check my eligibility</>}
          </button>
        </form>

        <div className="space-y-4 lg:col-span-7">
          <div className="rounded-2xl border border-sky-200 bg-sky-50 p-4">
            <div className="flex gap-3">
              <CircleHelp className="mt-0.5 h-5 w-5 shrink-0 text-sky-700" />
              <div>
                <h2 className="text-sm font-extrabold text-sky-950">Opening dates are subject to official notification</h2>
                <p className="mt-1 text-xs leading-5 text-sky-900">Rabi 2026 status and typical seasonal windows are shown as guidance. Expected cycles are not confirmed opening dates; verify district quotas and active balloting before applying.</p>
              </div>
            </div>
          </div>

          {result ? (
            <>
              <article className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-emerald-800">Preliminary result · {district}</p>
                    <h2 className="mt-1 text-lg font-black text-gray-900">Your support snapshot</h2>
                  </div>
                  <span className="rounded-xl bg-emerald-50 p-2.5 text-[#14452F]"><Check className="h-5 w-5" /></span>
                </div>
                <p className="mt-3 text-sm leading-6 text-gray-700">{guideLanguage === 'roman' ? result.summaryRoman : result.summaryUr}</p>
                <p className="mt-3 rounded-xl bg-[#FAFBF8] px-3.5 py-2.5 text-sm font-extrabold text-[#14452F]">Kisan Card seasonal limit: PKR {Number(result.kisanCardLimitPKR || 0).toLocaleString()}</p>
              </article>

              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-black text-gray-900">Schemes &amp; application guides</h2>
                <div className="inline-flex rounded-xl border border-gray-200 bg-white p-1 shadow-sm" aria-label="Application guide language">
                  <button type="button" onClick={() => setGuideLanguage('roman')} className={`rounded-lg px-3 py-1.5 text-xs font-bold ${guideLanguage === 'roman' ? 'bg-[#14452F] text-white' : 'text-gray-600'}`}>Roman Urdu</button>
                  <button type="button" onClick={() => setGuideLanguage('urdu')} className={`rounded-lg px-3 py-1.5 text-xs font-bold ${guideLanguage === 'urdu' ? 'bg-[#14452F] text-white' : 'text-gray-600'}`}>اردو</button>
                </div>
              </div>

              {result.eligibleSchemes?.map((scheme) => (
                <article key={scheme.id} className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
                  <div className="p-5 sm:p-6">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex min-w-0 items-start gap-3">
                        <span className="mt-0.5 rounded-xl bg-emerald-50 p-2.5 text-[#14452F]"><FileText className="h-5 w-5" /></span>
                        <div>
                          <h3 className="font-black text-gray-900">{scheme.title}</h3>
                          <p className="mt-1 text-sm font-bold text-emerald-800">{scheme.maxBenefitLabel}</p>
                        </div>
                      </div>
                      <span className={`rounded-full border px-3 py-1 text-[10px] font-black tracking-wide ${statusStyles[scheme.status] || statusStyles['PARTIAL / VERIFY']}`}>{scheme.status}</span>
                    </div>

                    <p className="mt-4 text-sm leading-6 text-gray-700">{guideText(scheme, 'reasonRoman', 'reasonUr')}</p>

                    <section className="mt-4 rounded-xl border border-amber-200 bg-amber-50/80 p-4">
                      <h4 className="text-xs font-black uppercase tracking-wide text-amber-950">Scheme Opening Schedule &amp; Dates</h4>
                      <p className="mt-1.5 text-sm leading-6 text-amber-950">{guideText(scheme, 'openingWindowRoman', 'openingWindowUr')}</p>
                      <p className="mt-2 text-xs font-bold text-amber-900">Official verification: {scheme.officialChannel}</p>
                    </section>

                    <section className="mt-4">
                      <h4 className="text-sm font-extrabold text-gray-900">Step-by-Step Apply Karne Ka Tareeqa</h4>
                      <ol className="mt-2 space-y-2">
                        {(guideText(scheme, 'applyStepsRoman', 'applyStepsUr') || []).map((step, index) => (
                          <li key={`${scheme.id}-${index}`} className="flex gap-3 text-sm leading-6 text-gray-700">
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-[11px] font-black text-[#14452F]">{index + 1}</span>
                            <span>{step}</span>
                          </li>
                        ))}
                      </ol>
                    </section>

                    <section className="mt-4">
                      <h4 className="text-xs font-black uppercase tracking-wide text-gray-600">Required Documents</h4>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {(scheme.documentsRequired || []).map((document) => <span key={document} className="rounded-lg border border-gray-200 bg-gray-50 px-2.5 py-1.5 text-xs font-semibold text-gray-700">{document}</span>)}
                      </div>
                    </section>

                    <button type="button" onClick={() => toggleSpeech(scheme)} className="mt-4 inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-extrabold text-[#14452F] transition hover:bg-emerald-100">
                      <Volume2 className="h-4 w-4" />{speakingId === scheme.id ? 'Audio chal rahi hai — band karein' : 'Audio Sunain'}
                    </button>
                  </div>
                </article>
              ))}
            </>
          ) : (
            <div className="flex min-h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-gray-300 bg-white px-6 py-10 text-center">
              <span className="rounded-2xl bg-emerald-50 p-3 text-[#14452F]"><BadgeCheck className="h-7 w-7" /></span>
              <h2 className="mt-4 text-base font-black text-gray-900">Check schemes that may fit your farm</h2>
              <p className="mt-1 max-w-sm text-sm leading-6 text-gray-500">Enter your land area (Acres, Kanal, Marla, or Murabba) and farm details to get a preliminary result with opening windows, documents, and official steps.</p>
            </div>
          )}
        </div>
      </section>

      <aside className="rounded-2xl border-2 border-rose-200 bg-rose-50 p-5 sm:p-6">
        <div className="flex gap-3">
          <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-rose-700" />
          <div>
            <h2 className="font-black text-rose-950">Anti-Scam Warning &amp; Official Helpline</h2>
            <p className="mt-1 text-sm leading-6 text-rose-900">{result
              ? (guideLanguage === 'roman' ? result.antiScamNoticeRoman : result.antiScamNoticeUr)
              : 'Hoshiyar: Kisi agent ko fee, OTP, PIN ya bank password na dein. Sirf official government portals, 8070 aur helpline 0800-17000 se rabta karein.'}</p>
            <a href="tel:080017000" className="mt-3 inline-flex items-center gap-2 rounded-xl bg-rose-800 px-4 py-2.5 text-sm font-black text-white hover:bg-rose-900"><Languages className="h-4 w-4" />Official helpline: 0800-17000</a>
          </div>
        </div>
      </aside>
    </main>
  );
}