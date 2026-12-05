import os
import time
import httpx
from dotenv import load_dotenv

# Always load .env from the same folder as this script
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
load_dotenv(os.path.join(BASE_DIR, ".env"))


def get_first_key(env_name: str) -> str:
    raw = os.getenv(env_name, "")
    keys = [k.strip() for k in raw.split(",") if k.strip() and not k.strip().startswith("your_")]
    return keys[0] if keys else ""


def test_chat_model(client: httpx.Client, chat_url: str, api_key: str, model_id: str, extra_headers=None):
    headers = {"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"}
    if extra_headers:
        headers.update(extra_headers)

    payload = {
        "model": model_id,
        "messages": [{"role": "user", "content": "Reply with one word: OK"}],
        "max_tokens": 10,
    }
    start = time.time()
    try:
        res = client.post(chat_url, headers=headers, json=payload)
        ms = int((time.time() - start) * 1000)
        if res.status_code == 200:
            return "WORKING", f"{ms} ms"
        if res.status_code == 429:
            return "RATE_LIMIT (429)", f"{ms} ms"
        if res.status_code == 404:
            return "NOT_FOUND (404)", f"{ms} ms"
        return f"ERROR ({res.status_code})", res.text[:70]
    except Exception as e:
        return "TIMEOUT/ERR", str(e)[:50]


def check_provider(client: httpx.Client, name: str, env_var: str, models_url: str, chat_url: str, filter_fn, extra_headers=None):
    key = get_first_key(env_var)
    print(f"\n==========================================")
    print(f"Checking {name} ({env_var})")
    print(f"==========================================")
    if not key:
        print(f"[SKIP] No key found in .env for {env_var}")
        return []

    headers = {"Authorization": f"Bearer {key}"}
    if extra_headers:
        headers.update(extra_headers)

    res = client.get(models_url, headers=headers)
    if res.status_code != 200:
        print(f"[ERROR] Failed to fetch models ({res.status_code}): {res.text[:120]}")
        return []

    all_ids = [m["id"] for m in res.json().get("data", []) if "id" in m]
    candidate_models = [mid for mid in all_ids if filter_fn(mid)][:15]  # Test top 15 matching models

    working = []
    for mid in candidate_models:
        status, info = test_chat_model(client, chat_url, key, mid, extra_headers)
        icon = "[OK]" if status == "WORKING" else "[X] "
        print(f"{icon} {mid:<45} -> {status} ({info})")
        if status == "WORKING":
            working.append(mid)

    print(f"\nReady-to-use {name} models:")
    print(working)
    return working


def main():
    with httpx.Client(timeout=20.0) as client:
        # 1. Groq
        check_provider(
            client,
            name="GroqCloud",
            env_var="GROQ_API_KEYS",
            models_url="https://api.groq.com/openai/v1/models",
            chat_url="https://api.groq.com/openai/v1/chat/completions",
            filter_fn=lambda m: not any(x in m.lower() for x in ["whisper", "guard", "tts", "orpheus", "playai"]),
        )

        # 2. OpenRouter (Only :free models)
        check_provider(
            client,
            name="OpenRouter (Free)",
            env_var="OPENROUTER_API_KEYS",
            models_url="https://openrouter.ai/api/v1/models",
            chat_url="https://openrouter.ai/api/v1/chat/completions",
            filter_fn=lambda m: m.endswith(":free"),
            extra_headers={"HTTP-Referer": "http://localhost:5173", "X-Title": "AgriSense AI"},
        )

        # 3. Mistral
        check_provider(
            client,
            name="Mistral AI",
            env_var="MISTRAL_API_KEYS",
            models_url="https://api.mistral.ai/v1/models",
            chat_url="https://api.mistral.ai/v1/chat/completions",
            filter_fn=lambda m: any(x in m.lower() for x in ["small", "nemo", "ministral", "medium", "large"])
            and not any(x in m.lower() for x in ["embed", "ocr", "moderation", "voxtral"]),
        )


if __name__ == "__main__":
    main()