const API_BASE = 'https://agrisense-ai-oyou.onrender.com/api';
const TTS_VOICE_STORAGE_KEY = 'agrisense_tts_voice';
const NEURAL_VOICES = new Set([
  'ur-IN-SalmanNeural',
  'ur-PK-AsadNeural',
  'ur-PK-UzmaNeural',
  'ur-IN-GulNeural',
]);

const SILENT_WAV =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

let sharedAudio = null;
let activeAudio = null;
let currentAudioUrl = null;
let activeSpeakerKey = null;
let activeAbortController = null;
let speechSessionId = 0;
const speakerListeners = new Set();

export function getSelectedNeuralVoice() {
  try {
    const storedVoice = localStorage.getItem(TTS_VOICE_STORAGE_KEY);
    return NEURAL_VOICES.has(storedVoice) ? storedVoice : 'ur-IN-SalmanNeural';
  } catch {
    return 'ur-IN-SalmanNeural';
  }
}

export function setSelectedNeuralVoice(voice) {
  if (!NEURAL_VOICES.has(voice)) return;
  try {
    localStorage.setItem(TTS_VOICE_STORAGE_KEY, voice);
  } catch {
    // Keep voice selection usable for this session if storage is unavailable.
  }
}

function notifySpeakerChange(key) {
  speakerListeners.forEach((fn) => {
    try {
      fn(key);
    } catch {
      // Ignore listener errors
    }
  });
}

function getSharedAudio() {
  if (!sharedAudio) {
    sharedAudio = new Audio();
    sharedAudio.preload = 'auto';
  }
  return sharedAudio;
}

// Unlock audio player inside click gesture so Chrome/Edge plays immediately
export function unlockAudioPlayer() {
  try {
    const audio = getSharedAudio();
    if (!audio.paused && audio.src && audio.src !== SILENT_WAV) {
      return;
    }
    audio.src = SILENT_WAV;
    const p = audio.play();
    if (p && typeof p.then === 'function') {
      p.then(() => {
        if (audio.src === SILENT_WAV) {
          audio.pause();
          audio.currentTime = 0;
        }
      }).catch(() => {});
    }
  } catch {
    // Ignore
  }
}

// Helper for POST requests
export async function postAPI(endpoint, body) {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 30000);
  try {
    const res = await fetch(`${API_BASE}${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || 'Backend AI request failed');
    }
    return await res.json();
  } catch (error) {
    if (error.name === 'AbortError') throw new Error('Backend request timed out. Try again when the connection is available.');
    throw error;
  } finally {
    window.clearTimeout(timeoutId);
  }
}

// Helper for GET weather
export async function fetchWeatherAPI({ city, lat, lon }) {
  const params = new URLSearchParams();
  if (city) params.append('city', city);
  if (lat != null) params.append('lat', String(lat));
  if (lon != null) params.append('lon', String(lon));
  const res = await fetch(`${API_BASE}/weather?${params.toString()}`);
  if (!res.ok) throw new Error('Weather fetch failed');
  return res.json();
}

// Immediately stop ALL audio, pending fetches, and reset red button states everywhere
export function stopNeuralSpeech() {
  speechSessionId += 1;
  activeSpeakerKey = null;

  if (activeAbortController) {
    try {
      activeAbortController.abort();
    } catch {
      // Ignore
    }
    activeAbortController = null;
  }

  if (activeAudio) {
    try {
      activeAudio.onplay = null;
      activeAudio.onended = null;
      activeAudio.onerror = null;
      activeAudio.pause();
      activeAudio.currentTime = 0;
      activeAudio.removeAttribute('src');
      activeAudio.load();
    } catch {
      // Ignore
    }
    activeAudio = null;
  }

  if (sharedAudio) {
    try {
      sharedAudio.pause();
      sharedAudio.currentTime = 0;
    } catch {
      // Ignore
    }
  }

  if (currentAudioUrl) {
    URL.revokeObjectURL(currentAudioUrl);
    currentAudioUrl = null;
  }

  notifySpeakerChange(null);
}

// Fetch and play selected Neural Voice from /api/tts
export async function playNeuralSpeech(
  urduText,
  voice,
  callbacks = {},
  speed = 1.0,
  rate = '+2%',
  preserveSpeakerKey = null
) {
  // Stop previous audio/fetch without wiping preserveSpeakerKey
  speechSessionId += 1;
  const sessionId = speechSessionId;

  if (activeAbortController) {
    try {
      activeAbortController.abort();
    } catch {
      // Ignore
    }
    activeAbortController = null;
  }

  if (activeAudio) {
    try {
      activeAudio.onplay = null;
      activeAudio.onended = null;
      activeAudio.onerror = null;
      activeAudio.pause();
      activeAudio.currentTime = 0;
      activeAudio.removeAttribute('src');
      activeAudio.load();
    } catch {
      // Ignore
    }
    activeAudio = null;
  }

  if (currentAudioUrl) {
    URL.revokeObjectURL(currentAudioUrl);
    currentAudioUrl = null;
  }

  activeSpeakerKey = preserveSpeakerKey;
  notifySpeakerChange(preserveSpeakerKey);

  const cleanUrdu = (urduText || '').replace(/[*#_`~•]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!cleanUrdu) {
    activeSpeakerKey = null;
    notifySpeakerChange(null);
    callbacks.onEnd?.();
    return;
  }

  const selectedVoice = NEURAL_VOICES.has(voice) ? voice : getSelectedNeuralVoice();
  const controller = new AbortController();
  activeAbortController = controller;

  try {
    const res = await fetch(`${API_BASE}/tts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: cleanUrdu, lang: 'ur', voice: selectedVoice, rate }),
      signal: controller.signal,
    });

    if (sessionId !== speechSessionId) return;
    if (!res.ok) throw new Error('TTS failed');

    const blob = await res.blob();
    if (sessionId !== speechSessionId) return;
    if (activeAbortController === controller) activeAbortController = null;

    const url = URL.createObjectURL(blob);
    currentAudioUrl = url;

    const audio = new Audio(url);
    activeAudio = audio;
    audio.defaultPlaybackRate = speed;
    audio.playbackRate = speed;

    audio.onplay = () => {
      if (sessionId !== speechSessionId) {
        stopNeuralSpeech();
        return;
      }
      audio.playbackRate = speed;
      callbacks.onStart?.();
    };

    audio.onended = () => {
      if (sessionId === speechSessionId) {
        activeSpeakerKey = null;
        notifySpeakerChange(null);
        callbacks.onEnd?.();
      }
      if (currentAudioUrl === url) {
        URL.revokeObjectURL(url);
        currentAudioUrl = null;
      }
      if (activeAudio === audio) activeAudio = null;
    };

    audio.onerror = () => {
      if (sessionId === speechSessionId) {
        activeSpeakerKey = null;
        notifySpeakerChange(null);
        callbacks.onError?.(new Error('Audio playback failed'));
        callbacks.onEnd?.();
      }
      if (currentAudioUrl === url) {
        URL.revokeObjectURL(url);
        currentAudioUrl = null;
      }
      if (activeAudio === audio) activeAudio = null;
    };

    await audio.play();
  } catch {
    if (sessionId === speechSessionId) {
      if (activeAudio) {
        try {
          activeAudio.pause();
          activeAudio.removeAttribute('src');
          activeAudio.load();
        } catch {
          // Ignore audio cleanup errors
        }
        activeAudio = null;
      }
      if (currentAudioUrl) {
        URL.revokeObjectURL(currentAudioUrl);
        currentAudioUrl = null;
      }
      if (activeAbortController === controller) activeAbortController = null;
      activeSpeakerKey = null;
      notifySpeakerChange(null);
      callbacks.onError?.(new Error('Neural TTS request failed'));
      callbacks.onEnd?.();
    }
  }
}

// Dedicated Salman Normal Voice (ur-IN-SalmanNeural @ 1.0x) toggle for ALL speaker icons
export async function toggleSalmanNormalSpeech(speakerKey, urduText, onStateChange) {
  if (onStateChange) {
    speakerListeners.add(onStateChange);
  }

  // If THIS red stop button is currently active, stop immediately and exit!
  if (activeSpeakerKey === speakerKey) {
    stopNeuralSpeech();
    onStateChange?.(null);
    return;
  }

  unlockAudioPlayer();

  await playNeuralSpeech(
    urduText,
    getSelectedNeuralVoice(),
    {
      onStart: () => {
        if (activeSpeakerKey === speakerKey) {
          onStateChange?.(speakerKey);
        }
      },
      onEnd: () => {
        onStateChange?.(null);
      },
    },
    1.0,
    '+2%',
    speakerKey
  );
}
