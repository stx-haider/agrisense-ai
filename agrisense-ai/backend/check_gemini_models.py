import os
import time
import httpx
from dotenv import load_dotenv

load_dotenv()


def get_api_keys():
    # Load keys from .env or ask user
    raw = os.getenv("GEMINI_API_KEYS", "")
    keys = [k.strip() for k in raw.split(",") if k.strip() and not k.strip().startswith("your_")]
    if not keys:
        manual = input("Paste your Gemini API key: ").strip()
        if manual:
            keys = [manual]
    return keys


def fetch_supported_models(client: httpx.Client, api_key: str) -> list[str]:
    # Fetch all models enabled for this key
    url = f"https://generativelanguage.googleapis.com/v1beta/models?key={api_key}"
    res = client.get(url)
    if res.status_code != 200:
        print(f"  [ERROR] Could not fetch model list ({res.status_code}): {res.text[:120]}")
        return []

    models = []
    for m in res.json().get("models", []):
        methods = m.get("supportedGenerationMethods", [])
        name = m.get("name", "").replace("models/", "")
        # Filter standard text/vision generation models
        if "generateContent" in methods and "gemini" in name:
            if not any(skip in name for skip in ["embedding", "aqa", "imagen", "veo", "tts", "robotics"]):
                models.append(name)
    return models


def test_single_model(client: httpx.Client, api_key: str, model_name: str) -> tuple[str, str]:
    # Send tiny test prompt to check live status
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent?key={api_key}"
    payload = {
        "contents": [{"parts": [{"text": "Reply with one word: OK"}]}],
        "generationConfig": {"maxOutputTokens": 10},
    }
    start = time.time()
    try:
        res = client.post(url, json=payload)
        ms = int((time.time() - start) * 1000)

        if res.status_code == 200:
            return "WORKING", f"{ms} ms"
        if res.status_code == 429:
            return "QUOTA_EXHAUSTED (429)", f"{ms} ms"
        if res.status_code == 503:
            return "SERVER_BUSY (503)", f"{ms} ms"
        if res.status_code == 404:
            return "NOT_FOUND (404)", f"{ms} ms"
        return f"ERROR ({res.status_code})", res.text[:60]
    except Exception as e:
        return "TIMEOUT/NET_ERR", str(e)[:50]


def main():
    keys = get_api_keys()
    if not keys:
        print("No API key provided.")
        return

    with httpx.Client(timeout=20.0) as client:
        for idx, key in enumerate(keys, start=1):
            masked = f"{key[:8]}...{key[-4:]}"
            print(f"\n==========================================")
            print(f"Testing Key #{idx}: {masked}")
            print(f"==========================================")

            models = fetch_supported_models(client, key)
            if not models:
                continue

            working_models = []
            for model in models:
                status, info = test_single_model(client, key, model)
                icon = "[OK]" if status == "WORKING" else "[X] "
                print(f"{icon} {model:<32} -> {status} ({info})")
                if status == "WORKING":
                    working_models.append(model)

            print("\nReady-to-use models for this key:")
            print(working_models)


if __name__ == "__main__":
    main()