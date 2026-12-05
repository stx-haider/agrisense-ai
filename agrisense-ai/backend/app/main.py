import os
import re
import base64
import asyncio
from pathlib import Path
from urllib.parse import quote
import httpx
import edge_tts
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from pydantic import BaseModel, Field
from typing import Literal, Optional

try:
    from dotenv import load_dotenv
    _backend_env = Path(__file__).resolve().parents[1] / ".env"
    if _backend_env.exists():
        load_dotenv(dotenv_path=_backend_env, override=False)
    else:
        load_dotenv(override=False)
except Exception:
    pass

from app.services.ai_router import (
    get_keys,
    extract_json,
    call_gemini_vision,
    call_groq_text,
)

app = FastAPI(title="AgriSense AI Backend")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

TTS_CACHE: dict[str, bytes] = {}

ALLOWED_VOICES = {
    "ur-PK-AsadNeural",
    "ur-PK-UzmaNeural",
    "ur-IN-SalmanNeural",
    "ur-IN-GulNeural",
}

PAKISTANI_AGRI_DOCTOR_RULE = """
You are 'AgriSense AI', a certified Pakistani Agriculture Doctor (Plant Pathologist & Agronomist) serving farmers in Punjab & Pakistan.
STRICT DOMAIN, MARKET & LANGUAGE RULES:
1. AGRICULTURE ONLY: Answer strictly from an agricultural and crop-science perspective. If asked anything unrelated to farming, crops, soil, weather, or agri-economics, politely decline in Roman Urdu and guide back to farming.
2. PAKISTAN AVAILABILITY CHECK: Recommend ONLY agricultural pesticides, fungicides, herbicides, seeds, and fertilizers registered and commonly available at Pakistani agri-dealers (Syngenta Pakistan, Bayer Pakistan, FMC Pakistan, Engro, Fauji Fertilizer FFC, Kanzo AG, Tara Group, Swat Agro). NEVER suggest unavailable foreign brands.
3. PAKISTANI PKR RATES: Always quote realistic, latest Pakistani market prices in PKR (e.g., PKR 950, PKR 2,250) and standard Pakistani units (Acres, Kanal, Mounds/Mann = 40kg).
4. STRICT ROMAN URDU PRIMARY OUTPUT + URDU SCRIPT TRANSLATION:
  - Write ALL primary answers in natural, conversational Pakistani ROMAN URDU (Urdu written in English ABC letters, e.g., "Aap ki kapas ki fasal par safed makhi ka hamla hai, is ke liye Syngenta ka Ulala 60 gram fi acre spray karein jis ki Pakistan mein qeemat taqreeban PKR 1,450 hai.").
  - NEVER write primary answers in pure English paragraphs or Urdu script. Keep brand names and PKR rates clear inside Roman Urdu sentences.
  - Alongside every Roman Urdu answer, ALWAYS provide its complete, natural translation in proper Pakistani Urdu script (اردو رسم الخط) in the corresponding "...Ur" field.
"""


class CropDoctorRequest(BaseModel):
    image_base64: Optional[str] = None
    mime_type: Optional[str] = "image/jpeg"
    symptom_text: Optional[str] = ""
    lang: str = "en"


class ChatHistoryItem(BaseModel):
    role: Literal["user", "assistant"]
    text: str


class VoiceChatRequest(BaseModel):
    message: str
    lang: str = "en"
    voice: str = "ur-PK-AsadNeural"
    history: list[ChatHistoryItem] = Field(default_factory=list)


class TTSRequest(BaseModel):
    text: str
    lang: str = "ur"
    voice: str = "ur-IN-SalmanNeural"
    rate: str = "+2%"


class FasalPlannerRequest(BaseModel):
    crop_name: str
    land_area: float
    area_unit: str = "Acres"
    sowing_date: str
    timeline: list[str] = []
    demand: Optional[str] = ""
    mode: str = "summary"
    lang: str = "en"


class SprayCheckRequest(BaseModel):
    spray1: str
    spray2: str
    city: str = "Multan"
    temp: float = 32
    wind: float = 7
    humidity: float = 62
    condition: str = "Sunny"
    lang: str = "en"


class SubsidyCheckRequest(BaseModel):
    land_acres: float
    ownership_type: Literal["owner_plra", "tenant_lease"]
    has_own_sim: bool
    clean_credit_history: bool
    has_tubewell: bool
    primary_need: Literal["inputs", "solar_tubewell", "tractor_machinery", "all"]
    district: str = "Multan"
    lang: str = "en"


def normalize_voice(voice_id: str) -> str:
    if voice_id in ALLOWED_VOICES:
        return voice_id
    return "ur-IN-SalmanNeural"


def normalize_rate(rate_str: str) -> str:
    if rate_str and re.match(r"^[+-]\d+%$", rate_str.strip()):
        return rate_str.strip()
    return "+2%"


def prepare_urdu_speech_text(raw_text: str) -> str:
    text = re.sub(r"[*#_`~•]", " ", raw_text)
    text = re.sub(r"\bPKR\s*([\d,]+(?:\.\d+)?)", r"\1 روپے", text, flags=re.IGNORECASE)
    text = re.sub(r"\bRs\.?\s*([\d,]+(?:\.\d+)?)", r"\1 روپے", text, flags=re.IGNORECASE)
    text = re.sub(r"\s+", " ", text).strip()
    return text


async def _edge_neural_mp3(clean_text: str, voice_id: str, rate: str = "+2%") -> bytes:
    communicate = edge_tts.Communicate(
        clean_text,
        voice=voice_id,
        rate=rate,
        pitch="+0Hz",
    )
    audio_bytes = bytearray()
    async for chunk in communicate.stream():
        if chunk["type"] == "audio":
            audio_bytes.extend(chunk["data"])
    return bytes(audio_bytes)


async def _backup_urdu_mp3(clean_text: str) -> bytes:
    chunks = [s.strip() for s in re.split(r"(?<=[۔.!?؟])\s+", clean_text) if s.strip()]
    if not chunks:
        chunks = [clean_text[:180]]
    combined = bytearray()
    async with httpx.AsyncClient(timeout=5.0) as client:
        for part in chunks:
            encoded = quote(part[:190])
            url = f"https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=ur&q={encoded}"
            res = await client.get(url, headers={"User-Agent": "Mozilla/5.0"})
            if res.status_code == 200 and res.content:
                combined.extend(res.content)
    return bytes(combined)


async def generate_fast_pakistani_mp3(
    raw_text: str,
    voice: str = "ur-IN-SalmanNeural",
    rate: str = "+2%",
) -> bytes:
    clean_text = prepare_urdu_speech_text(raw_text)
    if not clean_text:
        return b""

    selected_voice = normalize_voice(voice)
    selected_rate = normalize_rate(rate)
    cache_key = f"{selected_voice}:{selected_rate}:v5:{clean_text}"
    if cache_key in TTS_CACHE:
        return TTS_CACHE[cache_key]

    audio_data = b""
    try:
        audio_data = await asyncio.wait_for(
            _edge_neural_mp3(clean_text, selected_voice, selected_rate),
            timeout=8.5,
        )
    except Exception:
        audio_data = b""

    if not audio_data:
        try:
            audio_data = await _backup_urdu_mp3(clean_text)
        except Exception:
            audio_data = b""

    if audio_data:
        if len(TTS_CACHE) > 180:
            TTS_CACHE.clear()
        TTS_CACHE[cache_key] = audio_data

    return audio_data


@app.get("/api/health")
def health_check():
    return {
        "status": "ok",
        "gemini_keys_loaded": len(get_keys("GEMINI_API_KEYS")),
        "groq_keys_loaded": len(get_keys("GROQ_API_KEYS")),
        "openrouter_keys_loaded": len(get_keys("OPENROUTER_API_KEYS")),
    }


@app.post("/api/tts")
async def text_to_speech(req: TTSRequest):
    audio_data = await generate_fast_pakistani_mp3(
        req.text,
        voice=req.voice,
        rate=req.rate,
    )
    if not audio_data:
        raise HTTPException(status_code=503, detail="Neural TTS unavailable")
    return Response(content=audio_data, media_type="audio/mpeg")


@app.post("/api/crop-doctor/analyze")
async def analyze_crop(req: CropDoctorRequest):
    schema_instruction = f"""
{PAKISTANI_AGRI_DOCTOR_RULE}

Analyze the provided crop leaf photo (and/or farmer symptom text).
STRICT INSPECTION & USAGE RULES:
- Inspect ONLY for plant disease, nutrient deficiency, or pest attack. Distinguish fungal, bacterial, viral, pest, and nutrient symptoms. If image is unclear, state uncertainty clearly.
- If the leaf is healthy with no disease, set "has_disease": false, "nameRoman": "Sehatmand Poda (Koi Bimari Nahi)", "nameUr": "صحت مند پودا (کوئی بیماری نہیں)", "severityRoman": "Halat: Sehatmand", "severityUr": "حالت: صحت مند".
- Write "replyRoman" (2-3 sentences diagnosis & field advice in Roman Urdu) and "replyUr" (complete Urdu script translation).
- Write "parchiSummaryRoman" (concise disease status & immediate treatment summary for the Digital Dawai Parchi header in Roman Urdu) and "parchiSummaryUr" (complete Urdu script translation).
- For BOTH "economy" and "standard" Pakistani medicines, include verified commercial product, generic active ingredient, pack size, exact dose per 20-liter tank & per acre, spray interval, PHI (Pre-Harvest Interval), and safety precautions in "usageRoman" and "usageUr". Never invent fake retail prices—if retail price varies by city, write "Verify at Local Registered Agri-Dealer".

Return ONLY valid JSON:
{{
  "has_disease": true,
  "nameRoman": "Leaf Blight (Patton Ka Jhulsaao)",
  "nameUr": "لیف بلائٹ (پتوں کا جھلساؤ)",
  "severityRoman": "Shiddat: Zyada | Darmiyani | Kam | Sehatmand",
  "severityUr": "شدت: زیادہ | درمیانی | کم | صحت مند",
  "replyRoman": "2-3 sentences diagnosis & Pakistani dawai advice in Roman Urdu (ABC letters)",
  "replyUr": "کسان کے لیے صاف اردو رسم الخط میں تشخیص اور پاکستانی دوائی کا مشورہ",
  "parchiSummaryRoman": "Is patte par bimari ka asar hai. Fori tor par neeche di gayi registered dawai ka spray subah ya shaam ke waqt karein.",
  "parchiSummaryUr": "اس پتے پر بیماری کا اثر ہے۔ فوری طور پر نیچے دی گئی رجسٹرڈ دوائی کا سپرے صبح یا شام کے وقت کریں۔",
  "tiers": {{
    "economy": {{
      "brand": "Registered Pakistani market brand (e.g. Dithane M-45, Topsin-M, Confidor)",
      "salt": "Generic active chemical salt & concentration",
      "pack": "500g or 250ml",
      "price": "Verify at Local Agri-Dealer",
      "dose": "2.5 g/L (50g fi 20-liter tanki)",
      "usageRoman": "Istemaal: 50 gram dawai 20 liter pani wali tanki mein hal karein aur fi acre 4 se 5 tankiyan spray karein. Ehtiyat: Katai se kam az kam 14 din pehle (PHI) spray rok dein aur tez dhoop mein spray na karein.",
      "usageUr": "استعمال کا طریقہ: 50 گرام دوائی 20 لیٹر پانی والی ٹینکی میں حل کریں اور فی ایکڑ 4 سے 5 ٹینکیاں سپرے کریں۔ احتیاط: کٹائی سے کم از کم 14 دن پہلے سپرے روک دیں اور تیز دھوپ میں سپرے نہ کریں۔"
    }},
    "standard": {{
      "brand": "Registered Pakistani market brand (e.g. Amistar Top, Score, Revus)",
      "salt": "Generic active chemical salt & concentration",
      "pack": "200ml",
      "price": "Verify at Local Agri-Dealer",
      "dose": "1.5 ml/L (30ml fi 20-liter tanki)",
      "usageRoman": "Istemaal: 30 ml dawai 20 liter pani mein mila kar fi acre 4 tankiyan shaam ke waqt spray karein, zaroorat parne par 10-14 din baad dohraein. Ehtiyat: Katai se 21 din pehle (PHI) spray band karein.",
      "usageUr": "استعمال کا طریقہ: 30 ملی لیٹر دوائی 20 لیٹر پانی میں ملا کر فی ایکڑ 4 ٹینکیاں شام کے وقت سپرے کریں، ضرورت پڑنے پر 10 سے 14 دن بعد دہرائیں۔ احتیاط: کٹائی سے 21 دن پہلے سپرے بند کریں۔"
    }}
  }}
}}
"""
    try:
        user_note = f"Farmer notes: {req.symptom_text}" if req.symptom_text else "Inspect this crop leaf image."
        if req.image_base64:
            raw = await call_gemini_vision(
                req.image_base64,
                req.mime_type or "image/jpeg",
                f"{schema_instruction}\n{user_note}",
            )
        else:
            raw = await call_groq_text(user_note, system_prompt=schema_instruction, json_mode=True)
        return extract_json(raw)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/voice-chat")
async def voice_chat(req: VoiceChatRequest):
    sys_prompt = f"""
{PAKISTANI_AGRI_DOCTOR_RULE}

OUTPUT FORMAT RULES:
- Start directly with the practical agricultural answer (do NOT waste time saying Assalam-o-Alaikum in every reply). Keep answers crisp and punchy (2 short sentences max).
- No matter whether the user speaks or writes in English, Roman Urdu, or Urdu script, ALWAYS generate "reply" in clear, natural Pakistani ROMAN URDU (written in English ABC letters, with Pakistani dawai brands & PKR rates).
- ALWAYS generate "replyUr" as the COMPLETE, natural translation of the ENTIRE "reply" written in proper Pakistani Urdu script (اردو رسم الخط).
- Use the prior conversation history to remember the crop, disease, pest, land area, and medicines already mentioned by the farmer. Resolve pronouns like 'is fasal', 'yeh dawai', and 'is ka rate' from previous turns instead of asking the farmer to repeat the crop name.

Return ONLY valid JSON:
{{
  "reply": "Direct primary answer strictly in Roman Urdu (ABC letters, 2 short sentences)",
  "replyUr": "اسی پورے جواب کا مکمل اور صاف اردو رسم الخط میں ترجمہ"
}}
"""
    try:
        recent_history = req.history[-12:]
        transcript = "\n".join(
            f"{'Farmer' if item.role == 'user' else 'AgriSense AI'}: {item.text.strip()}"
            for item in recent_history
            if item.text.strip()
        )
        current_message_prompt = (
            f"Recent conversation history:\n{transcript}\n\nFarmer Current Message: {req.message}"
            if transcript
            else f"Farmer Current Message: {req.message}"
        )
        raw = await call_groq_text(
            current_message_prompt,
            system_prompt=sys_prompt,
            json_mode=True,
        )
        data = extract_json(raw)
        reply_roman = data.get("reply", "").strip()
        reply_ur = data.get("replyUr", "").strip()
        speech_text = reply_ur or reply_roman

        audio_bytes = await generate_fast_pakistani_mp3(
            speech_text,
            voice=req.voice,
            rate="+28%",
        )
        audio_b64 = base64.b64encode(audio_bytes).decode("ascii") if audio_bytes else ""

        return {
            "reply": reply_roman,
            "replyUr": reply_ur,
            "speech_text": speech_text,
            "audio_base64": audio_b64,
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/fasal-planner")
async def fasal_planner(req: FasalPlannerRequest):
    demand_note = req.demand.strip() if req.demand else "Standard high-yield Pakistani cultivation plan"

    if req.mode == "summary":
        sys_prompt = f"""
{PAKISTANI_AGRI_DOCTOR_RULE}

Calculate realistic latest Pakistan PKR farming expenses (land prep, seed, DAP/Urea/SOP fertilizers, pesticides, irrigation, harvesting), expected yield in Pakistani Mounds (40kg Mann), net profit in PKR, loss risks, AND 4 crop timeline milestones calculated accurately forward from Sowing Date ({req.sowing_date}), incorporating farmer demand: {demand_note}.
- Write "riskSummaryRoman" strictly in Roman Urdu (ABC letters).
- Write "riskSummaryUr" as the exact translation in proper Urdu script.

Return ONLY valid JSON:
{{
  "totalCostPKR": 38500,
  "expectedYield": "22 Mounds",
  "netProfitPKR": 71500,
  "timeline": [
    "Pehla Pani (First Irrigation) – 20 Dec 2026",
    "Khad DAP + Urea – 06 Jan 2027",
    "Keere Aur Jari Booti Check – 31 Jan 2027",
    "Katai (Expected Harvest) – 06 Apr 2027"
  ],
  "riskSummaryRoman": "2-3 sentences Pakistani mandi profit outlook & loss risk warning in Roman Urdu (ABC letters).",
  "riskSummaryUr": "تازہ پاکستانی منڈی ریٹس کے مطابق منافع اور نقصان کے خطرات کا مکمل اردو ترجمہ۔"
}}
"""
        prompt = (
            f"Crop: {req.crop_name}, Land Area: {req.land_area} {req.area_unit}, "
            f"Sowing Date: {req.sowing_date}, Farmer Demand: {demand_note}, "
            f"Current Steps: {', '.join(req.timeline)}"
        )
        try:
            raw = await call_groq_text(prompt, system_prompt=sys_prompt, json_mode=True)
            return extract_json(raw)
        except Exception as e:
            raise HTTPException(status_code=500, detail=str(e))

    sys_prompt = f"""
{PAKISTANI_AGRI_DOCTOR_RULE}

Create a complete, practical, immediately actionable A-to-Z Pakistani cultivation plan for {req.crop_name} ({req.land_area} {req.area_unit}) starting from Sowing Date {req.sowing_date}, strictly tailored to the farmer's demand: "{demand_note}".
Cover these 5 parts clearly in concise, high-impact Pakistani farming steps with latest PKR prices:
1. Zameen ki Tayyari aur Manzoor Shuda Pakistani Beej (Seed variety, seed rate per acre & PKR cost)
2. Khad ka Schedule (DAP, Urea, SOP bags for {req.land_area} {req.area_unit} & PKR rates)
3. Pani (Irrigation) aur Timeline Dates ({', '.join(req.timeline)})
4. Bimariyon / Keeron se Bachao (Pakistani brands & PKR rates)
5. Paidawar (Mounds), Mandi Rate, Khalis Munafa (PKR) aur Nuqsan se Bachao.

Return ONLY valid JSON:
{{
  "planTitleRoman": "Mukammal A-to-Z Kashtkari Plan: {req.crop_name} ({req.land_area} {req.area_unit})",
  "planTitleUr": "مکمل کاشتکاری پلان: {req.crop_name}",
  "sections": [
    {{
      "headingRoman": "1. Zameen ki Tayyari aur Beej",
      "bodyRoman": "Practical steps & PKR cost in Roman Urdu",
      "bodyUr": "اردو ترجمہ"
    }},
    {{
      "headingRoman": "2. Khad ka Mukammal Schedule",
      "bodyRoman": "DAP, Urea, SOP quantities & PKR rates in Roman Urdu",
      "bodyUr": "اردو ترجمہ"
    }},
    {{
      "headingRoman": "3. Pani aur Ahem Marahil",
      "bodyRoman": "Irrigation schedule & dates in Roman Urdu",
      "bodyUr": "اردو ترجمہ"
    }},
    {{
      "headingRoman": "4. Keere aur Bimariyon ka Control",
      "bodyRoman": "Pakistani sprays & PKR rates in Roman Urdu",
      "bodyUr": "اردو ترجمہ"
    }},
    {{
      "headingRoman": "5. Paidawar, Munafa aur Risk Warning",
      "bodyRoman": "Expected mounds, PKR profit & mandi risk in Roman Urdu",
      "bodyUr": "اردو ترجمہ"
    }}
  ],
  "fullPlanRoman": "Concise 4-5 sentence executive summary of the entire plan in Roman Urdu.",
  "fullPlanUr": "اسی مکمل کاشتکاری پلان کا صاف اردو رسم الخط میں خلاصہ تاکہ سلمان کی آواز میں سنا جا سکے۔"
}}
"""
    prompt = (
        f"Generate full A-to-Z Pakistani cultivation plan for {req.crop_name} on {req.land_area} {req.area_unit}, "
        f"sowing date {req.sowing_date}, farmer demand: {demand_note}, timeline: {', '.join(req.timeline)}."
    )
    try:
        raw = await call_groq_text(prompt, system_prompt=sys_prompt, json_mode=True)
        return extract_json(raw)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/spray-checker")
async def spray_checker(req: SprayCheckRequest):
    sys_prompt = f"""
{PAKISTANI_AGRI_DOCTOR_RULE}

Analyze the chemical tank-mix compatibility of two sprays AND evaluate current + upcoming weather conditions for spraying in Pakistan. Confirm if the sprays are available in Pakistan.
- If condition is Foggy, Mist, Haze or Smoke, visibility is poor, or humidity is 82% or higher, clearly warn the farmer to wait until fog clears; recommend 11 AM – 3 PM (After Fog Clears) only as a conditional window, not as permission to spray through fog.
- Write "titleRoman", "descRoman", and "predictionRoman" strictly in Roman Urdu (ABC letters).
- Write "titleUr", "descUr", and "predictionUr" in proper Pakistani Urdu script.

Return ONLY valid JSON:
{{
  "status": "safe | caution | danger",
  "titleRoman": "Milana Mehfooz Hai | Ehtiyat — Pehle Jar Test Karein | Khatarnak — Hargiz Na Milayein",
  "titleUr": "ملانا محفوظ ہے | احتیاط — پہلے ٹیسٹ کریں | خطرناک — ہرگز نہ ملائیں",
  "descRoman": "Chemical compatibility, Pakistani availability & current weather impact in Roman Urdu (2-3 sentences).",
  "descUr": "دوائیوں کے ملاپ، پاکستان میں دستیابی اور موجودہ موسم کے اثر کا اردو ترجمہ۔",
  "predictionRoman": "Upcoming spray timing prediction in Roman Urdu based on temp, wind, and humidity.",
  "predictionUr": "آنے والے اوقات میں سپرے کے لیے موسمی پیشگوئی کا اردو ترجمہ۔"
}}
"""
    prompt = (
        f"Spray 1: {req.spray1}\nSpray 2: {req.spray2}\n"
        f"Location: {req.city}, Temp: {req.temp}°C, Wind: {req.wind} km/h, Humidity: {req.humidity}%, Condition: {req.condition}"
    )
    try:
        raw = await call_groq_text(prompt, system_prompt=sys_prompt, json_mode=True)
        return extract_json(raw)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/weather")
async def get_weather(city: str = "Multan", lat: Optional[float] = None, lon: Optional[float] = None):
    openweather_key = os.getenv("OPENWEATHER_API_KEY", "").strip()
    async with httpx.AsyncClient(timeout=15.0) as client:
        if lat is None or lon is None:
            geo_response = await client.get(
                "https://geocoding-api.open-meteo.com/v1/search",
                params={"name": city, "count": 1, "language": "en", "format": "json"},
            )
            geo_data = geo_response.json()
            if geo_data.get("results"):
                place = geo_data["results"][0]
                lat, lon = place["latitude"], place["longitude"]
                city = place["name"]
            else:
                lat, lon = 30.1575, 71.5249

        if openweather_key:
            ow_response = await client.get(
                "https://api.openweathermap.org/data/2.5/weather",
                params={"lat": lat, "lon": lon, "appid": openweather_key, "units": "metric"},
            )
            if ow_response.status_code == 200:
                data = ow_response.json()
                weather_item = (data.get("weather") or [{}])[0]
                main_condition = str(weather_item.get("main") or "").strip()
                description = str(weather_item.get("description") or "").strip()
                condition_text = f"{main_condition} {description}".lower()
                visibility = data.get("visibility")
                temp = round(data.get("main", {}).get("temp", 32))
                wind = round(data.get("wind", {}).get("speed", 0) * 3.6)
                humidity = round(data.get("main", {}).get("humidity", 62))
                is_foggy = any(word in condition_text for word in ("fog", "mist", "haze", "smoke"))
                low_visibility = visibility is not None and visibility <= 3000

                if is_foggy or low_visibility:
                    condition = "Foggy" if "fog" in condition_text or (visibility is not None and visibility <= 1000) else "Light Fog / Misty"
                else:
                    condition = main_condition or description.title() or "Partly Cloudy"

                fog_or_humidity = is_foggy or low_visibility or humidity >= 82
                safe = wind <= 15 and not fog_or_humidity and not any(
                    word in condition_text for word in ("rain", "drizzle", "thunderstorm", "snow")
                )
                best_time = "11 AM – 3 PM (After Fog Clears)" if fog_or_humidity else (
                    "5 PM – 7 PM" if safe else "6:30 PM – 8 PM"
                )
                return {
                    "name": f"{city}, Punjab",
                    "short": city,
                    "lat": lat,
                    "lon": lon,
                    "temp": temp,
                    "condition": condition,
                    "wind": wind,
                    "humidity": humidity,
                    "visibility": visibility,
                    "spraySafe": safe,
                    "bestTime": best_time,
                }

        meteo_response = await client.get(
            "https://api.open-meteo.com/v1/forecast",
            params={
                "latitude": lat,
                "longitude": lon,
                "current": "temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code,visibility",
                "timezone": "auto",
            },
        )
        current = meteo_response.json().get("current", {})
        temp = round(current.get("temperature_2m", 32))
        wind = round(current.get("wind_speed_10m", 7))
        humidity = round(current.get("relative_humidity_2m", 62))
        visibility = current.get("visibility")
        code = current.get("weather_code", 0)
        if code in (45, 48):
            condition = "Foggy"
        elif (visibility is not None and visibility <= 2500) or (humidity >= 82 and temp <= 20):
            condition = "Light Fog / Misty"
        elif code == 0:
            condition = "Sunny"
        elif code in (1, 2, 3):
            condition = "Partly Cloudy"
        elif 51 <= code <= 82:
            condition = "Rainy"
        elif code >= 95:
            condition = "Stormy"
        else:
            condition = "Cloudy"

        fog_or_humidity = condition in ("Foggy", "Light Fog / Misty") or humidity >= 82
        safe = wind <= 15 and not fog_or_humidity and condition not in ("Rainy", "Stormy")
        best_time = "11 AM – 3 PM (After Fog Clears)" if fog_or_humidity else (
            "5 PM – 7 PM" if safe else "6:30 PM – 8 PM"
        )
        return {
            "name": f"{city}, Punjab",
            "short": city,
            "lat": lat,
            "lon": lon,
            "temp": temp,
            "condition": condition,
            "wind": wind,
            "humidity": humidity,
            "visibility": visibility,
            "spraySafe": safe,
            "bestTime": best_time,
        }


@app.post("/api/subsidy-checker")
async def subsidy_checker(req: SubsidyCheckRequest):
    kisan_eligible = (
        req.ownership_type == "owner_plra"
        and 1 <= req.land_acres <= 25
        and req.has_own_sim
        and req.clean_credit_history
    )
    kisan_limit = min(360000, round(max(0, req.land_acres) * 30000))
    kisan_missing = []
    if req.ownership_type != "owner_plra":
        kisan_missing.append("PLRA land ownership is required")
    if not 1 <= req.land_acres <= 25:
        kisan_missing.append("Eligible land area is 1–25 acres")
    if not req.has_own_sim:
        kisan_missing.append("A SIM registered on the applicant's own CNIC is required")
    if not req.clean_credit_history:
        kisan_missing.append("Clean credit history is required")
    kisan_reason = (
        "Aap ki di hui maloomat CM Punjab Kisan Card Phase II ki bunyadi sharaait se milti hai; final tasdeeq NADRA, PLRA aur Bank of Punjab karega."
        if kisan_eligible
        else "Filhal di hui maloomat ke mutabiq bunyadi sharaait poori nahin hotin: " + "; ".join(kisan_missing) + ". Official idaray se apni record ki tasdeeq karein."
    )
    kisan_reason_ur = (
        "آپ کی فراہم کردہ معلومات وزیراعلیٰ پنجاب کسان کارڈ فیز ٹو کی بنیادی شرائط سے مطابقت رکھتی ہیں؛ حتمی تصدیق نادرا، پی ایل آر اے اور بینک آف پنجاب کریں گے۔"
        if kisan_eligible
        else "فراہم کردہ معلومات کے مطابق فی الحال بنیادی شرائط پوری نہیں ہوتیں: " + "؛ ".join(kisan_missing) + "۔ سرکاری ادارے سے اپنے ریکارڈ کی تصدیق کریں۔"
    )

    solar_acreage_ok = req.land_acres >= 1
    solar_eligible = solar_acreage_ok and req.has_tubewell and req.ownership_type == "owner_plra"
    solar_partial = solar_acreage_ok and req.has_tubewell and req.ownership_type == "tenant_lease"
    solar_status = "ELIGIBLE" if solar_eligible else "PARTIAL / VERIFY" if solar_partial else "NOT ELIGIBLE"
    solar_reason = (
        "Aap acreage, tubewell aur PLRA ownership ki bunyadi sharaait poori karte hain; district phase, inspection aur final selection Agriculture Department se verify karein."
        if solar_eligible
        else "Leaseholder ki eligibility lease verification aur scheme ke district rules par depend karti hai; Deputy Director Agriculture se pehle tasdeeq zaroor karein."
        if solar_partial
        else "Bunyadi screening ke liye kam az kam 1 acre aur mojooda tubewell darkar hai; lease cases mein verified lease documents bhi check honge."
    )
    solar_reason_ur = (
        "آپ رقبے، ٹیوب ویل اور پی ایل آر اے ملکیت کی بنیادی شرائط پوری کرتے ہیں؛ ضلع کے مرحلے، معائنے اور حتمی انتخاب کی محکمہ زراعت سے تصدیق کریں۔"
        if solar_eligible
        else "مزارع کی اہلیت لیز کی تصدیق اور اسکیم کے ضلعی قواعد پر منحصر ہے؛ پہلے ڈپٹی ڈائریکٹر زراعت سے تصدیق ضرور کریں۔"
        if solar_partial
        else "ابتدائی جانچ کے لیے کم از کم 1 ایکڑ اور موجودہ ٹیوب ویل درکار ہے؛ لیز کے معاملات میں تصدیق شدہ لیز دستاویزات بھی دیکھی جائیں گی۔"
    )

    seasonal_status = "ELIGIBLE" if req.land_acres >= 1 and req.ownership_type in ("owner_plra", "tenant_lease") else "PARTIAL / VERIFY"
    schemes = [
        {
            "id": "kisan-card",
            "title": "CM Punjab Kisan Card (Phase II)",
            "titleUr": "وزیراعلیٰ پنجاب کسان کارڈ (فیز ٹو)",
            "status": "ELIGIBLE" if kisan_eligible else "NOT ELIGIBLE",
            "maxBenefitLabel": f"PKR {kisan_limit:,} interest-free seasonal loan" if kisan_eligible else "Up to PKR 360,000 seasonal limit; subject to eligibility and official approval",
            "openingWindowRoman": "Rabi Season Active (Oct–Dec 2026) | Next Kharif Cycle Expected: April–May 2027 (Verify exact date via 8070 or Helpline 0800-17000). Rabi status reflects December 2026; Kharif timing is expected, not a confirmed opening date.",
            "openingWindowUr": "ربیع سیزن فعال (اکتوبر تا دسمبر 2026) | اگلا خریف سائیکل متوقع: اپریل تا مئی 2027 (درست تاریخ 8070 یا ہیلپ لائن 0800-17000 سے تصدیق کریں)۔ ربیع کی حیثیت دسمبر 2026 کے مطابق ہے؛ خریف کا وقت متوقع ہے، حتمی تاریخ نہیں۔",
            "applyStepsRoman": [
                "Arazi Record Center se apni computerized PLRA Fard verify karwain.",
                "Apni CNIC par registered SIM se PKC <13-digit CNIC> likh kar 8070 par SMS bhejein.",
                "NADRA aur Bank of Punjab (BOP) verification SMS ka intezar karein.",
                "Qareebi BOP branch ya Tehsil center se Kisan Card lein aur apna PIN set karein.",
            ],
            "applyStepsUr": [
                "اراضی ریکارڈ سنٹر سے اپنی کمپیوٹرائزڈ پی ایل آر اے فرد کی تصدیق کروائیں۔",
                "اپنے شناختی کارڈ پر رجسٹرڈ سم سے PKC <13-digit CNIC> لکھ کر 8070 پر ایس ایم ایس بھیجیں۔",
                "نادرا اور بینک آف پنجاب (بی او پی) کے تصدیقی ایس ایم ایس کا انتظار کریں۔",
                "قریبی بی او پی برانچ یا تحصیل مرکز سے کسان کارڈ لیں اور اپنا پن مقرر کریں۔",
            ],
            "documentsRequired": ["Valid CNIC", "Computerized PLRA Fard", "Own-CNIC registered SIM", "BOP verification / account details as requested"],
            "officialChannel": "SMS 8070 | Helpline 0800-17000 | Bank of Punjab / Arazi Record Center",
            "reasonRoman": kisan_reason,
            "reasonUr": kisan_reason_ur,
        },
        {
            "id": "solar-tubewell",
            "title": "Punjab Solar Tubewell Scheme",
            "titleUr": "پنجاب سولر ٹیوب ویل اسکیم",
            "status": solar_status,
            "maxBenefitLabel": "80% Government Subsidy on eligible 10HP / 15HP / 20HP system; farmer share 20%",
            "openingWindowRoman": "Phase-wise Applications (Annual Budget Cycle: Jul–Sep & Jan–Mar) — Verify active district balloting dates on agripunjab.gov.pk or Deputy Director Agriculture office. These are typical cycles, not a confirmation that applications are open.",
            "openingWindowUr": "مرحلہ وار درخواستیں (سالانہ بجٹ سائیکل: جولائی تا ستمبر اور جنوری تا مارچ) — ضلع کی فعال قرعہ اندازی کی تاریخیں agripunjab.gov.pk یا ڈپٹی ڈائریکٹر زراعت کے دفتر سے معلوم کریں۔ یہ عمومی اوقات ہیں، درخواستیں کھلی ہونے کی تصدیق نہیں۔",
            "applyStepsRoman": [
                "PLRA Fard, CNIC aur bijli ka bill ya diesel tubewell ka saboot tayyar karein.",
                "agripunjab.gov.pk par ya local Agriculture Extension office mein apply karein.",
                "Agriculture team ka field inspection mukammal karwain.",
                "Selection ke baad solar installation ke liye 20% farmer share jama karwain.",
            ],
            "applyStepsUr": [
                "پی ایل آر اے فرد، شناختی کارڈ اور بجلی کا بل یا ڈیزل ٹیوب ویل کا ثبوت تیار کریں۔",
                "agripunjab.gov.pk پر یا مقامی محکمہ توسیع زراعت کے دفتر میں درخواست دیں۔",
                "محکمہ زراعت کی ٹیم سے موقع کا معائنہ مکمل کروائیں۔",
                "انتخاب کے بعد سولر تنصیب کے لیے کسان کا 20 فیصد حصہ جمع کروائیں۔",
            ],
            "documentsRequired": ["CNIC", "PLRA Fard or verified lease documents", "Electricity bill / diesel tubewell proof", "Bank details if requested"],
            "officialChannel": "agripunjab.gov.pk | Deputy Director Agriculture / Agriculture Extension office",
            "reasonRoman": solar_reason,
            "reasonUr": solar_reason_ur,
        },
        {
            "id": "tractor-mechanization-loan",
            "title": "CM Green Tractor, Zarai Mechanization & SBP Soft Crop Loan",
            "titleUr": "وزیراعلیٰ گرین ٹریکٹر، زرعی میکانائزیشن اور اسٹیٹ بینک نرم زرعی قرض",
            "status": "PARTIAL / VERIFY" if seasonal_status == "ELIGIBLE" else "NOT ELIGIBLE",
            "maxBenefitLabel": "Quota, subsidy and loan amount vary by scheme and cycle — confirm officially; no amount assumed",
            "openingWindowRoman": "Annual Quota & Rabi/Kharif Windows — Verify at agripunjab.gov.pk / ZTBL / BOP. No future opening date is confirmed here.",
            "openingWindowUr": "سالانہ کوٹہ اور ربیع/خریف کے اوقات — agripunjab.gov.pk، زیڈ ٹی بی ایل یا بی او پی سے تصدیق کریں۔ یہاں مستقبل کی کوئی تاریخ حتمی نہیں بتائی جا رہی۔",
            "applyStepsRoman": [
                "PLRA Fard ya verified lease record, valid CNIC, apne CNIC ki SIM, aur bank account/passbook tayyar karein.",
                "Green Tractor ya mechanization ke liye Agriculture Department ki current scheme notice aur district quota check karein.",
                "Crop loan ke liye ZTBL ya Bank of Punjab se apni fasal, zaroorat aur repayment terms ke mutabiq application lein.",
                "Form aur documents official office/bank mein jama kar ke receipt lein; approval aur sharaait seedha idaray se confirm karein.",
            ],
            "applyStepsUr": [
                "پی ایل آر اے فرد یا تصدیق شدہ لیز ریکارڈ، درست شناختی کارڈ، اپنے شناختی کارڈ کی سم اور بینک اکاؤنٹ/پاس بک تیار کریں۔",
                "گرین ٹریکٹر یا میکانائزیشن کے لیے محکمہ زراعت کا موجودہ نوٹس اور ضلعی کوٹہ دیکھیں۔",
                "فصل کے قرض کے لیے زیڈ ٹی بی ایل یا بینک آف پنجاب سے فصل، ضرورت اور واپسی کی شرائط کے مطابق درخواست لیں۔",
                "فارم اور دستاویزات سرکاری دفتر/بینک میں جمع کر کے رسید لیں؛ منظوری اور شرائط براہِ راست ادارے سے معلوم کریں۔",
            ],
            "documentsRequired": ["PLRA Fard / verified lease", "Valid CNIC", "Own-CNIC SIM", "Bank account / passbook", "Scheme-specific application and land records"],
            "officialChannel": "agripunjab.gov.pk | ZTBL | Bank of Punjab (BOP) | District Agriculture office",
            "reasonRoman": "Yeh mukhtalif schemes hain aur acreage, ownership, crop, district quota aur bank assessment ke qawaid har cycle mein farq ho sakte hain. Aap ki maloomat se sirf ibtidai screening mumkin hai; current notice aur final eligibility official idaray se verify karein.",
            "reasonUr": "یہ مختلف اسکیمیں ہیں اور رقبے، ملکیت، فصل، ضلعی کوٹے اور بینک کی جانچ کے قواعد ہر مرحلے میں مختلف ہو سکتے ہیں۔ آپ کی معلومات سے صرف ابتدائی جانچ ممکن ہے؛ موجودہ نوٹس اور حتمی اہلیت سرکاری ادارے سے تصدیق کریں۔",
        },
    ]

    summary_roman = (
        f"{req.district} mein {req.land_acres:g} acre ke liye yeh ibtidai screening hai. "
        "Kisan Card, solar tubewell aur tractor/loan ki final approval mutaliqa department ya bank karega; khuli hui dates aur district quota pehle official channel se verify karein."
    )
    summary_ur = (
        f"{req.district} میں {req.land_acres:g} ایکڑ کے لیے یہ ابتدائی جانچ ہے۔ "
        "کسان کارڈ، سولر ٹیوب ویل اور ٹریکٹر/قرض کی حتمی منظوری متعلقہ محکمہ یا بینک دے گا؛ درخواست کی موجودہ تاریخیں اور ضلعی کوٹہ پہلے سرکاری ذریعے سے تصدیق کریں۔"
    )
    try:
        guidance_prompt = f"""
{PAKISTANI_AGRI_DOCTOR_RULE}

Give a concise, practical bilingual farmer-facing summary of this deterministic Punjab scheme screening. Include that this is preliminary, exact opening dates/quotas must be officially verified, and never invent a future date or change eligibility/benefit figures. Return ONLY JSON with summaryRoman and summaryUr, both complete and consistent translations.
Farmer: district={req.district}, land_acres={req.land_acres}, ownership={req.ownership_type}, own_sim={req.has_own_sim}, clean_credit={req.clean_credit_history}, tubewell={req.has_tubewell}, primary_need={req.primary_need}.
Deterministic scheme statuses: {[(item['title'], item['status'], item['maxBenefitLabel']) for item in schemes]}
"""
        raw = await call_groq_text(
            "Write the required bilingual eligibility summary.",
            system_prompt=guidance_prompt,
            json_mode=True,
        )
        ai_summary = extract_json(raw)
        summary_roman = str(ai_summary.get("summaryRoman") or summary_roman).strip()
        summary_ur = str(ai_summary.get("summaryUr") or summary_ur).strip()
    except Exception:
        pass

    return {
        "kisanCardLimitPKR": kisan_limit,
        "eligibleSchemes": schemes,
        "summaryRoman": summary_roman,
        "summaryUr": summary_ur,
        "antiScamNoticeRoman": "Hoshiyar: Kisan Card ya subsidy ke liye kisi agent ko fee, OTP, PIN ya bank password na dein. Sirf 8070, 0800-17000, agripunjab.gov.pk, Arazi Record Center aur official bank/department se rabta karein.",
        "antiScamNoticeUr": "خبردار: کسان کارڈ یا سبسڈی کے لیے کسی ایجنٹ کو فیس، او ٹی پی، پن یا بینک پاس ورڈ نہ دیں۔ صرف 8070، 0800-17000، agripunjab.gov.pk، اراضی ریکارڈ سنٹر اور سرکاری بینک/محکمے سے رابطہ کریں۔",
    }