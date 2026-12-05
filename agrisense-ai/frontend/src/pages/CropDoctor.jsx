import React, { useState, useRef } from 'react';
import {
  ArrowLeft,
  Upload,
  Stethoscope,
  Sparkles,
  Volume2,
  Square,
  Languages,
  FileText,
  AlertCircle,
  CheckCircle2,
  Info,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import {
  postAPI,
  toggleSalmanNormalSpeech,
  stopNeuralSpeech,
} from '../services/api';
import { addActivityHistory } from '../utils/activityHistory';
import { OFFLINE_CROP_DIAGNOSIS } from '../utils/offlineDemo';

export default function CropDoctor() {
  const { setActivePage, lang, t } = useLanguage();
  const fileInputRef = useRef(null);

  const [imagePreview, setImagePreview] = useState(null);
  const [imageBase64, setImageBase64] = useState(null);
  const [mimeType, setMimeType] = useState('image/jpeg');
  const [symptomText, setSymptomText] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [offlineDemo, setOfflineDemo] = useState(false);

  const [showDiagnosisUrdu, setShowDiagnosisUrdu] = useState(false);
  const [showParchiUrdu, setShowParchiUrdu] = useState(false);
  const [speakingId, setSpeakingId] = useState(null);

  const [diagnosis, setDiagnosis] = useState(null);

  const handleImageSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setMimeType(file.type || 'image/jpeg');
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result;
      setImagePreview(dataUrl);
      const base64Part = String(dataUrl).split(',')[1] || '';
      setImageBase64(base64Part);
    };
    reader.readAsDataURL(file);
  };

  const handleAnalyzeLeaf = async () => {
    if (!imageBase64 && !symptomText.trim()) {
      alert(
        t(
          'Please upload a leaf photo or enter symptoms first.',
          'پہلے پتے کی تصویر اپ لوڈ کریں یا علامات لکھیں۔'
        )
      );
      return;
    }

    stopNeuralSpeech();
    setSpeakingId(null);
    setIsAnalyzing(true);
    setOfflineDemo(false);

    try {
      const res = await postAPI('/crop-doctor/analyze', {
        image_base64: imageBase64,
        mime_type: mimeType,
        symptom_text: symptomText.trim(),
        lang,
      });
      setDiagnosis(res);
      addActivityHistory({
        module: 'AI Crop Doctor',
        query: symptomText.trim() || (imageBase64 ? 'Uploaded crop leaf image' : ''),
        summary: res.nameRoman || res.replyRoman || 'Crop analysis completed',
        pageId: 'crop-doctor',
      });
    } catch {
      setDiagnosis(OFFLINE_CROP_DIAGNOSIS);
      setOfflineDemo(true);
      addActivityHistory({
        module: 'AI Crop Doctor',
        query: symptomText.trim() || 'Uploaded crop leaf image',
        summary: OFFLINE_CROP_DIAGNOSIS.nameRoman,
        pageId: 'crop-doctor',
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  const parchiVoiceText = `${diagnosis?.nameUr || ''}. ${
    diagnosis?.parchiSummaryUr || diagnosis?.replyUr || ''
  }`.trim();

  return (
    <div className="max-w-6xl mx-auto">
      <div className="bg-white rounded-2xl shadow-md border border-gray-200/90 overflow-hidden">
        {/* Top Green Header */}
        <div className="bg-[#14452F] text-white px-5 py-3.5 flex items-center justify-between">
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
              {t('AI Crop Doctor & Digital Dawai Parchi', 'اے آئی فصل ڈاکٹر اور ڈیجیٹل دوائی پرچی')}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            {offlineDemo && <span className="rounded-full border border-amber-200/30 bg-amber-100/15 px-3 py-1 text-[10px] font-extrabold text-amber-100">Offline Demo Mode</span>}
            <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-bold bg-white/15 px-3 py-1 rounded-full">
              <Sparkles className="w-3.5 h-3.5 text-[#6EE7B7]" />
              <span>{t('Pakistani Plant Pathologist', 'پاکستانی زرعی ماہر')}</span>
            </span>
          </div>
        </div>

        {/* Main Split Grid */}
        <div className="p-6 bg-[#FAFBF8] grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left 5 Columns: Leaf Photo Upload + Diagnosis Message with Small Speaker */}
          <div className="lg:col-span-5 space-y-4">
            <div
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-emerald-300 hover:border-[#14452F] bg-white rounded-2xl p-5 text-center cursor-pointer transition flex flex-col items-center justify-center min-h-[220px]"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageSelect}
                className="hidden"
              />

              {imagePreview ? (
                <div className="w-full space-y-2">
                  <img
                    src={imagePreview}
                    alt="Uploaded leaf"
                    className="w-full h-44 object-cover rounded-xl border border-gray-200"
                  />
                  <p className="text-[11px] font-bold text-[#14452F]">
                    {t('Click to change leaf photo', 'تصویر تبدیل کرنے کے لیے کلک کریں')}
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="w-12 h-12 rounded-full bg-emerald-50 text-[#14452F] flex items-center justify-center mx-auto">
                    <Upload className="w-6 h-6" />
                  </div>
                  <p className="text-sm font-extrabold text-gray-800">
                    {t('Upload Affected Crop Leaf Photo', 'متاثرہ پتے کی تصویر اپ لوڈ کریں')}
                  </p>
                  <p className="text-xs text-gray-500">
                    JPG, PNG crop-leaf images
                  </p>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-800 mb-1.5">
                {t('Farmer Notes / Symptoms (Optional)', 'کسان کی طرف سے علامات (اختیاری)')}
              </label>
              <input
                type="text"
                value={symptomText}
                onChange={(e) => setSymptomText(e.target.value)}
                placeholder="e.g. Patton par peele dhabbe aur jhulsaao..."
                className="w-full bg-white border border-gray-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#14452F]/30"
              />
            </div>

            <button
              type="button"
              onClick={handleAnalyzeLeaf}
              disabled={isAnalyzing}
              className="w-full py-3 rounded-xl bg-[#14452F] hover:bg-[#0E3322] disabled:opacity-60 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-sm transition cursor-pointer"
            >
              <Stethoscope className="w-4 h-4" />
              <span>
                {isAnalyzing
                  ? t('Inspecting Leaf...', 'پتے کا معائنہ ہو رہا ہے...')
                  : t('Diagnose Crop Leaf (AI)', 'بیماری کی تشخیص کریں')}
              </span>
            </button>

            {/* Bottom AI Message Box below Upload with Small Salman Speaker Button */}
            {diagnosis && (
              <div className="bg-white border border-emerald-200 rounded-2xl p-4 shadow-2xs space-y-2">
                <div className="flex items-start justify-between gap-2.5">
                  <div>
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#14452F] bg-emerald-50 px-2 py-0.5 rounded-full">
                      {t('AI Leaf Analysis', 'اے آئی تشخیص')}
                    </span>
                    <p className="text-xs leading-relaxed font-semibold text-gray-800 mt-1.5">
                      {diagnosis.replyRoman}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      toggleSalmanNormalSpeech(
                        'doctor-left-msg',
                        diagnosis.replyUr || '',
                        setSpeakingId
                      )
                    }
                    title={speakingId === 'doctor-left-msg' ? 'Stop speaking' : "Listen in Salman's Voice"}
                    aria-label={speakingId === 'doctor-left-msg' ? 'Stop speaking' : 'Listen in Salmans voice'}
                    className={`shrink-0 p-1.5 rounded-lg transition cursor-pointer ${
                      speakingId === 'doctor-left-msg'
                        ? 'bg-red-600 text-white'
                        : 'bg-[#14452F] hover:bg-[#0E3322] text-white'
                    }`}
                  >
                    {speakingId === 'doctor-left-msg' ? (
                      <Square className="w-3.5 h-3.5 fill-current" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>

                {showDiagnosisUrdu && diagnosis.replyUr && (
                  <div
                    dir="rtl"
                    className="pt-2 border-t border-gray-100 text-right text-xs leading-loose font-semibold text-[#14452F]"
                  >
                    {diagnosis.replyUr}
                  </div>
                )}

                {diagnosis.replyUr && (
                  <button
                    type="button"
                    onClick={() => setShowDiagnosisUrdu((prev) => !prev)}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#14452F] hover:text-emerald-700 cursor-pointer"
                  >
                    <Languages className="w-3.5 h-3.5" />
                    <span>{showDiagnosisUrdu ? 'Hide Urdu' : 'Translate in Urdu'}</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Right 7 Columns: Original Digital Dawai Parchi (Economy & Standard) */}
          <div className="lg:col-span-7 bg-white border border-gray-200 rounded-2xl p-5 shadow-2xs space-y-4">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-[#14452F]" />
                <div>
                  <h2 className="text-sm font-black text-gray-900">
                    {t('Digital Dawai Parchi', 'ڈیجیٹل دوائی پرچی')}
                  </h2>
                  <p className="text-[11px] text-gray-500 font-semibold">
                    {t(
                      'Verified Pakistani Agri-Dealer Prescription',
                      'پاکستانی زرعی ماہر کا تجویز کردہ نسخہ'
                    )}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowParchiUrdu((prev) => !prev)}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#14452F] bg-emerald-50 hover:bg-emerald-100 px-2.5 py-1 rounded-lg transition cursor-pointer"
              >
                <Languages className="w-3.5 h-3.5" />
                <span>{showParchiUrdu ? 'Hide Urdu' : 'Translate in Urdu'}</span>
              </button>
            </div>

            {/* Disease Status Box with Small Salman Speaker Button */}
            {diagnosis && (
              <div
                className={`rounded-2xl border p-4 space-y-2 ${
                  diagnosis.has_disease === false
                    ? 'bg-emerald-50/70 border-emerald-200'
                    : 'bg-amber-50/70 border-amber-200'
                }`}
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {diagnosis.has_disease === false ? (
                        <CheckCircle2 className="w-4 h-4 text-[#1B5E20]" />
                      ) : (
                        <AlertCircle className="w-4 h-4 text-amber-700" />
                      )}
                      <h3 className="text-sm font-black text-gray-900">
                        {diagnosis.nameRoman}
                      </h3>
                      <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-white border border-gray-200 text-gray-700">
                        {diagnosis.severityRoman}
                      </span>
                    </div>

                    <p className="text-xs leading-relaxed font-semibold text-gray-800">
                      {diagnosis.parchiSummaryRoman || diagnosis.replyRoman}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      toggleSalmanNormalSpeech(
                        'parchi-disease',
                        parchiVoiceText,
                        setSpeakingId
                      )
                    }
                    title={speakingId === 'parchi-disease' ? 'Stop speaking' : 'Listen Disease Report in Salmans Voice'}
                    aria-label={speakingId === 'parchi-disease' ? 'Stop speaking' : 'Listen to disease report'}
                    className={`shrink-0 p-1.5 rounded-lg transition cursor-pointer ${
                      speakingId === 'parchi-disease'
                        ? 'bg-red-600 text-white'
                        : 'bg-[#14452F] hover:bg-[#0E3322] text-white'
                    }`}
                  >
                    {speakingId === 'parchi-disease' ? (
                      <Square className="w-3.5 h-3.5 fill-current" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>

                {showParchiUrdu && (
                  <div
                    dir="rtl"
                    className="pt-2 border-t border-amber-200/70 text-right text-xs leading-loose font-semibold text-[#14452F]"
                  >
                    <p className="font-bold">{diagnosis.nameUr}</p>
                    <p>{diagnosis.parchiSummaryUr || diagnosis.replyUr}</p>
                  </div>
                )}
              </div>
            )}

            {/* Original 2-Tier Economy & Standard Cards + Usage Instructions */}
            {diagnosis?.tiers && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {[
                  {
                    key: 'economy',
                    label: 'Economy',
                    data: diagnosis.tiers.economy,
                  },
                  {
                    key: 'standard',
                    label: 'Standard',
                    data: diagnosis.tiers.standard,
                  },
                ].map(({ key, label, data }) => {
                  if (!data) return null;
                  const speakerKey = `med-${key}`;
                  const medSpeechUrdu = `${data.brand}. ${data.salt || ''}. ${data.usageUr || ''}`.trim();

                  return (
                    <div
                      key={key}
                      className="rounded-2xl border border-gray-200 bg-[#FAFBF8] p-4 flex flex-col justify-between space-y-3"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-extrabold uppercase tracking-wider bg-emerald-100 text-[#14452F] px-3 py-0.5 rounded-full">
                            {label}
                          </span>

                          <button
                            type="button"
                            onClick={() =>
                              toggleSalmanNormalSpeech(
                                speakerKey,
                                medSpeechUrdu,
                                setSpeakingId
                              )
                            }
                            title={speakingId === speakerKey ? 'Stop speaking' : 'Listen to usage instructions'}
                            aria-label={speakingId === speakerKey ? 'Stop speaking' : 'Listen to usage instructions'}
                            className={`p-1.5 rounded-md transition cursor-pointer ${
                              speakingId === speakerKey
                                ? 'bg-red-600 text-white'
                                : 'bg-[#14452F] hover:bg-[#0E3322] text-white'
                            }`}
                          >
                            {speakingId === speakerKey ? (
                              <Square className="w-3 h-3 fill-current" />
                            ) : (
                              <Volume2 className="w-3 h-3" />
                            )}
                          </button>
                        </div>

                        <div>
                          <h4 className="text-sm font-black text-gray-900">
                            {data.brand}
                          </h4>
                          <p className="text-[11px] font-semibold text-gray-500">
                            Salt: {data.salt} • Pack: {data.pack}
                          </p>
                        </div>

                        <div className="bg-white rounded-xl p-2.5 border border-gray-200/80 space-y-1">
                          <p className="text-xs font-black text-[#1B5E20]">
                            {data.price}
                          </p>
                          <p className="text-[11px] font-bold text-gray-800">
                            Dose: {data.dose}
                          </p>
                        </div>

                        {/* Medicine Usage & Do's/Don'ts */}
                        {data.usageRoman && (
                          <div className="bg-emerald-50/70 border border-emerald-200/80 rounded-xl p-3 space-y-1.5">
                            <div className="flex items-center gap-1 text-[11px] font-extrabold text-[#14452F]">
                              <Info className="w-3.5 h-3.5 shrink-0" />
                              <span>Istemaal ka Tareeqa</span>
                            </div>
                            <p className="text-[11px] leading-relaxed font-semibold text-gray-800">
                              {data.usageRoman}
                            </p>

                            {showParchiUrdu && data.usageUr && (
                              <p
                                dir="rtl"
                                className="pt-1.5 border-t border-emerald-200/70 text-right text-[11px] leading-loose font-semibold text-[#14452F]"
                              >
                                {data.usageUr}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}