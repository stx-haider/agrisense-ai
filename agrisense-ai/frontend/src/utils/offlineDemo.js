export const OFFLINE_MULTAN_WEATHER = {
  name: 'Multan, Punjab',
  short: 'Multan',
  lat: 30.1575,
  lon: 71.5249,
  temp: 21,
  condition: 'Light Fog / Misty',
  wind: 5,
  humidity: 88,
  visibility: null,
  spraySafe: false,
  bestTime: '11 AM – 3 PM (After Fog Clears)',
  hourly: [],
  isOffline: true,
};

export const OFFLINE_CROP_DIAGNOSIS = {
  has_disease: true,
  nameRoman: 'Wheat Leaf Rust (Gandum ka Zang)',
  nameUr: 'گندم کا زنگ',
  severityRoman: 'Shiddat: Darmiyani — Offline Demo Result',
  severityUr: 'شدت: درمیانی — آف لائن ڈیمو نتیجہ',
  replyRoman: 'Offline demo screening: Gandum ke patton par zang jaisay nishanat nazar aa sakte hain. Tasdeeq ke liye field agronomist se mashwara karein aur registered product ka label follow karein.',
  replyUr: 'آف لائن ڈیمو جانچ: گندم کے پتوں پر زنگ جیسی علامات ہو سکتی ہیں۔ تصدیق کے لیے زرعی ماہر سے مشورہ کریں اور رجسٹرڈ دوا کے لیبل پر عمل کریں۔',
  parchiSummaryRoman: 'Demo guidance: pehle tashkhees ki tasdeeq karein; spray se pehle registered product ka label aur local agronomist ki hidayat follow karein.',
  parchiSummaryUr: 'ڈیمو رہنمائی: پہلے تشخیص کی تصدیق کریں؛ سپرے سے پہلے رجسٹرڈ دوا کے لیبل اور مقامی زرعی ماہر کی ہدایات پر عمل کریں۔',
  tiers: {
    economy: {
      brand: 'Mancozeb 80% WP (registered product; verify current label)',
      salt: 'Mancozeb 80% WP',
      pack: 'Check registered dealer pack',
      price: 'Verify at Local Registered Agri-Dealer',
      dose: 'Use only the current registered product label dose',
      usageRoman: 'Offline demo only: Gandum leaf rust ki tasdeeq ke baad hi spray karein. Dose, PHI aur safety ke liye product ka current registered label follow karein.',
      usageUr: 'صرف آف لائن ڈیمو: گندم کے زنگ کی تصدیق کے بعد ہی سپرے کریں۔ مقدار، قبل از برداشت وقفہ اور حفاظت کے لیے موجودہ رجسٹرڈ لیبل پر عمل کریں۔',
    },
    standard: {
      brand: 'Registered wheat rust fungicide (confirm locally)',
      salt: 'Choose by local extension recommendation',
      pack: 'Confirm with registered dealer',
      price: 'Verify at Local Registered Agri-Dealer',
      dose: 'Use only the current registered product label dose',
      usageRoman: 'Offline demo only: registered fungicide, dose aur PHI district Agriculture Extension se confirm karein.',
      usageUr: 'صرف آف لائن ڈیمو: رجسٹرڈ فنجی سائیڈ، مقدار اور قبل از برداشت وقفہ ضلعی محکمہ توسیع زراعت سے معلوم کریں۔',
    },
  },
};

export const OFFLINE_SPRAY_RESULT = {
  status: 'caution',
  titleRoman: 'Offline Demo — Jar Test aur Label Verify Karein',
  titleUr: 'آف لائن ڈیمو — جار ٹیسٹ اور لیبل کی تصدیق کریں',
  descRoman: 'Network available nahin tha. Is demo result ko chemical compatibility ki tasdeeq na samjhein; har product label check karein aur chhoti quantity ka jar test karein.',
  descUr: 'نیٹ ورک دستیاب نہیں تھا۔ اس ڈیمو نتیجے کو کیمیائی مطابقت کی تصدیق نہ سمجھیں؛ ہر پروڈکٹ کا لیبل دیکھیں اور تھوڑی مقدار کا جار ٹیسٹ کریں۔',
  predictionRoman: 'Live weather unavailable. Multan demo weather: 21°C, Light Fog / Misty. Dhund mein spray na karein.',
  predictionUr: 'لائیو موسم دستیاب نہیں۔ ملتان ڈیمو موسم: 21 ڈگری، ہلکی دھند۔ دھند میں سپرے نہ کریں۔',
};

export function createOfflineWheatSummary({ cropName = 'Wheat', landArea = 5, areaUnit = 'Acres' } = {}) {
  const cachedWheatAvailable = /^wheat$/i.test(String(cropName).trim());
  return {
    totalCostPKR: cachedWheatAvailable ? 192500 : 0,
    expectedYield: cachedWheatAvailable ? '210 Mounds' : '0 Mounds',
    netProfitPKR: cachedWheatAvailable ? 164000 : 0,
    riskSummaryRoman: cachedWheatAvailable
      ? `Offline Demo Mode: cached ${landArea} ${areaUnit} wheat estimate — verify all costs, yield, and mandi prices locally before making decisions.`
      : `Offline Demo Mode: no cached estimate is available for ${cropName}. Connect to the service for crop-specific costs and yield.`,
    riskSummaryUr: cachedWheatAvailable
      ? `آف لائن ڈیمو: ${landArea} ${areaUnit} گندم کا محفوظ تخمینہ — فیصلے سے پہلے تمام لاگت، پیداوار اور منڈی کے نرخ مقامی طور پر تصدیق کریں۔`
      : `آف لائن ڈیمو: ${cropName} کے لیے محفوظ تخمینہ دستیاب نہیں۔ فصل کے مطابق لاگت اور پیداوار کے لیے سروس سے رابطہ کریں۔`,
  };
}

export function createOfflineWheatPlan({ cropName = 'Wheat', landArea = 5, areaUnit = 'Acres', sowingDate = '' } = {}) {
  return {
    planTitleRoman: `Offline Demo Mode — ${cropName} (${landArea} ${areaUnit})`,
    planTitleUr: `آف لائن ڈیمو — ${cropName}`,
    sections: [
      { headingRoman: 'Field preparation', bodyRoman: 'Demo guidance only. Confirm soil preparation locally.', bodyUr: 'صرف ڈیمو رہنمائی۔ زمین کی تیاری مقامی طور پر معلوم کریں۔' },
      { headingRoman: 'Seed and inputs', bodyRoman: 'Use certified seed and follow local Agriculture Extension recommendations.', bodyUr: 'تصدیق شدہ بیج استعمال کریں اور محکمہ توسیع زراعت کی مقامی سفارشات پر عمل کریں۔' },
      { headingRoman: 'Irrigation', bodyRoman: 'Set irrigation timing according to soil moisture and current weather.', bodyUr: 'آبپاشی کا وقت مٹی کی نمی اور موجودہ موسم کے مطابق رکھیں۔' },
      { headingRoman: 'Crop scouting', bodyRoman: 'Inspect the field regularly and confirm pests or disease before treatment.', bodyUr: 'کھیت کا باقاعدگی سے معائنہ کریں اور علاج سے پہلے کیڑے یا بیماری کی تصدیق کریں۔' },
    ],
    fullPlanRoman: `Offline Demo Mode: General ${cropName} planning notes for ${landArea} ${areaUnit}, sown ${sowingDate || 'date not specified'}. Verify locally before use.`,
    fullPlanUr: `آف لائن ڈیمو: ${landArea} ${areaUnit} ${cropName} کے عمومی منصوبہ بندی نوٹس، تاریخ کاشت ${sowingDate || 'درج نہیں'}۔ استعمال سے پہلے مقامی تصدیق کریں۔`,
  };
}
