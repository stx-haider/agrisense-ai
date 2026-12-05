import os
import re
import json
import httpx
from dotenv import load_dotenv

# Explicitly locate backend/.env regardless of where uvicorn is started
BASE_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
load_dotenv(os.path.join(BASE_DIR, ".env"))
load_dotenv()

# Verified working models from your live diagnostics
GROQ_MODELS = [
    "qwen/qwen3.8-27b",
    "openai/gpt-oss-120b",
    "openai/gpt-oss-20b",
]

OPENROUTER_MODELS = [
    "nvidia/nemotron-3-ultra-550b-a55b:free",
    "nvidia/nemotron-3.5-lightning:free",
    "nvidia/nemotron-3.5-super-vl:free",
    "recursive/flint-v1.0:free",
]

GEMINI_TEXT_MODELS = [
    "gemini-3.1-flash-lite",
    "gemini-3-flash-preview",
    "gemini-3.1-flash-lite-preview",
    "gemini-3.5-flash-lite",
    "gemini-flash-lite-latest",
]

GEMINI_VISION_MODELS = [
    "gemini-3-flash-preview",
    "gemini-3.1-flash-lite-preview",
    "gemini-3.5-flash-lite",
    "gemini-flash-lite-latest",
]

# Round-robin pointers to spread traffic evenly across all keys
_cursors = {"GEMINI_API_KEYS": 0, "GROQ_API_KEYS": 0, "OPENROUTER_API_KEYS": 0}


def get_keys(env_name: str) -> list[str]:
    # Load comma-separated API keys
    raw = os.getenv(env_name, "")
    return [k.strip() for k in raw.split(",") if k.strip() and not k.strip().startswith("your_")]


def get_rotated_keys(env_name: str) -> list[str]:
    # Rotate starting key on every call
    keys = get_keys(env_name)
    if not keys:
        return []
    start = _cursors.get(env_name, 0) % len(keys)
    _cursors[env_name] = _cursors.get(env_name, 0) + 1
    return keys[start:] + keys[:start]


def extract_json(text: str) -> dict:
    # Extract clean JSON object even if wrapped in markdown fences
    cleaned = text.strip()
    match = re.search(r"\{.*\}", cleaned, re.DOTALL)
    if match:
        return json.loads(match.group(0))
    return json.loads(cleaned)


async def call_openai_compatible(
    url: str,
    keys: list[str],
    models: list[str],
    prompt: str,
    system_prompt: str = "",
    json_mode: bool = False,
    extra_headers: dict | None = None,
) -> str | None:
    # Rotate across keys and verified models for Groq & OpenRouter
    if not keys:
        return None

    messages = []
    if system_prompt:
        messages.append({"role": "system", "content": system_prompt})
    messages.append({"role": "user", "content": prompt})

    async with httpx.AsyncClient(timeout=18.0) as client:
        for key in keys:
            headers = {"Authorization": f"Bearer {key}", "Content-Type": "application/json"}
            if extra_headers:
                headers.update(extra_headers)

            for model in models:
                body = {"model": model, "messages": messages, "temperature": 0.4}
                if json_mode:
                    body["response_format"] = {"type": "json_object"}
                try:
                    res = await client.post(url, headers=headers, json=body)
                    if res.status_code == 200:
                        content = res.json()["choices"][0]["message"]["content"]
                        if content and content.strip():
                            return content
                except Exception:
                    continue
    return None


async def call_gemini_text(prompt: str, system_prompt: str = "", json_mode: bool = False) -> str:
    # Rotate across all 8 Gemini keys and verified working models
    keys = get_rotated_keys("GEMINI_API_KEYS")
    if not keys:
        raise RuntimeError("No Gemini API keys configured in .env")

    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {"temperature": 0.4},
    }
    if system_prompt:
        payload["systemInstruction"] = {"parts": [{"text": system_prompt}]}
    if json_mode:
        payload["generationConfig"]["responseMimeType"] = "application/json"

    last_err = "Gemini text request failed"
    async with httpx.AsyncClient(timeout=18.0) as client:
        for key in keys:
            for model in GEMINI_TEXT_MODELS:
                url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={key}"
                try:
                    res = await client.post(url, json=payload)
                    if res.status_code == 200:
                        data = res.json()
                        return data["candidates"][0]["content"]["parts"][0]["text"]
                    last_err = f"Gemini {model} ({res.status_code}): {res.text[:100]}"
                except Exception as e:
                    last_err = str(e)
    raise RuntimeError(last_err)


async def call_gemini_vision(image_b64: str, mime_type: str, prompt: str) -> str:
    # Analyze leaf photos across all 8 Gemini keys using verified vision models
    keys = get_rotated_keys("GEMINI_API_KEYS")
    if not keys:
        raise RuntimeError("No Gemini API keys configured in .env")

    payload = {
        "contents": [
            {
                "parts": [
                    {"text": prompt},
                    {"inline_data": {"mime_type": mime_type, "data": image_b64}},
                ]
            }
        ],
        "generationConfig": {
            "temperature": 0.2,
            "responseMimeType": "application/json",
        },
    }

    last_err = "Gemini vision request failed"
    async with httpx.AsyncClient(timeout=28.0) as client:
        for key in keys:
            for model in GEMINI_VISION_MODELS:
                url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={key}"
                try:
                    res = await client.post(url, json=payload)
                    if res.status_code == 200:
                        data = res.json()
                        return data["candidates"][0]["content"]["parts"][0]["text"]
                    last_err = f"Gemini Vision {model} ({res.status_code}): {res.text[:100]}"
                except Exception as e:
                    last_err = str(e)
    raise RuntimeError(last_err)


async def call_groq_text(prompt: str, system_prompt: str = "", json_mode: bool = False) -> str:
    # Cascade: Groq (124ms) -> OpenRouter (:free) -> All 8 Gemini Keys
    groq_reply = await call_openai_compatible(
        url="https://api.groq.com/openai/v1/chat/completions",
        keys=get_rotated_keys("GROQ_API_KEYS"),
        models=GROQ_MODELS,
        prompt=prompt,
        system_prompt=system_prompt,
        json_mode=json_mode,
    )
    if groq_reply:
        return groq_reply

    or_reply = await call_openai_compatible(
        url="https://openrouter.ai/api/v1/chat/completions",
        keys=get_rotated_keys("OPENROUTER_API_KEYS"),
        models=OPENROUTER_MODELS,
        prompt=prompt,
        system_prompt=system_prompt,
        json_mode=False,
        extra_headers={"HTTP-Referer": "http://localhost:5173", "X-Title": "AgriSense AI"},
    )
    if or_reply:
        return or_reply

    # Final fallback directly to your 8 rotated Gemini keys
    return await call_gemini_text(prompt, system_prompt=system_prompt, json_mode=json_mode)