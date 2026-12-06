import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  Mic,
  MicOff,
  PhoneOff,
  Send,
  Languages,
  Bot,
  Sparkles,
  Volume2,
  Gauge,
  Trash2,
  PhoneCall,
  History,
  Clock3,
  X,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import {
  postAPI,
  playNeuralSpeech,
  stopNeuralSpeech,
  unlockAudioPlayer,
  getSelectedNeuralVoice,
  setSelectedNeuralVoice,
} from '../services/api';
import { addActivityHistory, getUserScopedStorageKey } from '../utils/activityHistory';

const PAKISTANI_VOICES = [
  {
    id: 'ur-PK-AsadNeural',
    shortName: 'Asad',
    label: 'Asad — Pakistani Male',
    sample: 'السلام علیکم! میں اسد ہوں، آپ کی فصل کے علاج اور پاکستانی کھاد ریٹس کے لیے حاضر ہوں۔',
  },
  {
    id: 'ur-PK-UzmaNeural',
    shortName: 'Uzma',
    label: 'Uzma — Pakistani Female',
    sample: 'السلام علیکم! میں عظمیٰ ہوں، آپ اپنی فصل کی بیماری یا سپرے کے بارے میں پوچھ سکتے ہیں۔',
  },
  {
    id: 'ur-IN-SalmanNeural',
    shortName: 'Salman',
    label: 'Salman — Natural Urdu Male',
    sample: 'السلام علیکم! میں سلمان ہوں، آپ کی فصل کی پیداوار بڑھانے کے لیے رہنمائی حاضر ہے۔',
  },
  {
    id: 'ur-IN-GulNeural',
    shortName: 'Gul',
    label: 'Gul — Natural Urdu Female',
    sample: 'السلام علیکم! میں گل ہوں، فصلوں کی بیماریوں اور موسم کے مطابق سپرے کا مشورہ حاضر ہے۔',
  },
];

const SPEED_OPTIONS = [
  { value: 1.0, label: '1.0x Normal' },
  { value: 1.2, label: '1.2x Fast' },
  { value: 1.35, label: '1.35x Rapid' },
];

function readStoredList(key) {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function formatCallDuration(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60).toString().padStart(2, '0');
  const seconds = (totalSeconds % 60).toString().padStart(2, '0');
  return `${minutes}:${seconds}`;
}

function formatSessionDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
}

export default function VoiceChatAgent() {
  const { setActivePage, lang, t } = useLanguage();
  const chatStorageKey = getUserScopedStorageKey('agrisense_voice_chat');
  const sessionsStorageKey = getUserScopedStorageKey('agrisense_voice_sessions');
  const [selectedVoice, setSelectedVoice] = useState(getSelectedNeuralVoice);
  const [speechSpeed, setSpeechSpeed] = useState(1.2);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState('Tap to Speak');
  const [inputText, setInputText] = useState('');
  const [translatedIds, setTranslatedIds] = useState({});
  const [messages, setMessages] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(chatStorageKey) || '[]');
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });
  const [chatSessions, setChatSessions] = useState(() => readStoredList(sessionsStorageKey));
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isPhoneCallOpen, setIsPhoneCallOpen] = useState(false);
  const [mobileMode, setMobileMode] = useState('launcher');
  const [phoneCallState, setPhoneCallState] = useState('listening');
  const [phoneCallSeconds, setPhoneCallSeconds] = useState(0);
  const [phoneCallSubtitle, setPhoneCallSubtitle] = useState('');
  const [phoneCallError, setPhoneCallError] = useState('');
  const [mobileChatBounds, setMobileChatBounds] = useState({ top: 56, bottom: 64 });

  const chatEndRef = useRef(null);
  const recognitionRef = useRef(null);
  const messagesRef = useRef(messages);
  messagesRef.current = messages;
  const chatGenerationRef = useRef(0);
  const phoneRecognitionRef = useRef(null);
  const phoneCallOpenRef = useRef(false);
  const phoneRecognitionPausedRef = useRef(false);
  const phoneRecognitionRunningRef = useRef(false);
  const phoneCallRecognitionAvailableRef = useRef(false);
  const phoneUtteranceRef = useRef('');
  const phoneLatestTranscriptRef = useRef('');
  const phoneSilenceTimerRef = useRef(null);
  const phoneRestartTimerRef = useRef(null);
  const phoneCallStartedAtRef = useRef(0);
  const phoneCallGenerationRef = useRef(0);
  const [isMobileViewport, setIsMobileViewport] = useState(() => window.innerWidth < 768);

  useEffect(() => {
    try {
      if (messages.length) localStorage.setItem(chatStorageKey, JSON.stringify(messages));
      else localStorage.removeItem(chatStorageKey);
    } catch {
      // Ignore storage errors
    }
  }, [chatStorageKey, messages]);

  useEffect(() => {
    try {
      if (chatSessions.length) localStorage.setItem(sessionsStorageKey, JSON.stringify(chatSessions));
      else localStorage.removeItem(sessionsStorageKey);
    } catch {
      // Ignore storage errors
    }
  }, [chatSessions, sessionsStorageKey]);

  useEffect(() => {
    if (!isPhoneCallOpen) return undefined;
    const timerId = window.setInterval(() => {
      setPhoneCallSeconds(Math.floor((Date.now() - phoneCallStartedAtRef.current) / 1000));
    }, 1000);
    return () => window.clearInterval(timerId);
  }, [isPhoneCallOpen]);

  // Measure exact TopHeader and MobileBottomNav heights so chat fits with 0px gap
  useEffect(() => {
    if (!isMobileViewport || mobileMode !== 'chat') return undefined;

    const measureBars = () => {
      const headerEl = document.querySelector('header');
      const navEl = document.querySelector('nav.fixed');
      const topHeight = headerEl ? Math.round(headerEl.getBoundingClientRect().height) : 56;
      const bottomHeight = navEl ? Math.round(navEl.getBoundingClientRect().height) : 64;
      setMobileChatBounds({
        top: topHeight > 0 ? topHeight : 56,
        bottom: bottomHeight > 0 ? bottomHeight : 64,
      });
    };

    measureBars();
    window.addEventListener('resize', measureBars);

    const html = document.documentElement;
    const body = document.body;
    const prevHtmlOverflow = html.style.overflow;
    const prevBodyOverflow = body.style.overflow;
    const prevOverscroll = body.style.overscrollBehavior;

    html.style.overflow = 'hidden';
    body.style.overflow = 'hidden';
    body.style.overscrollBehavior = 'none';

    return () => {
      window.removeEventListener('resize', measureBars);
      html.style.overflow = prevHtmlOverflow;
      body.style.overflow = prevBodyOverflow;
      body.style.overscrollBehavior = prevOverscroll;
    };
  }, [isMobileViewport, mobileMode]);

  useEffect(() => () => {
    phoneCallOpenRef.current = false;
    phoneCallGenerationRef.current += 1;
    clearTimeout(phoneSilenceTimerRef.current);
    clearTimeout(phoneRestartTimerRef.current);
    const recognition = phoneRecognitionRef.current;
    if (recognition) {
      recognition.onstart = null;
      recognition.onresult = null;
      recognition.onerror = null;
      recognition.onend = null;
      try {
        recognition.stop();
      } catch {
        // Ignore
      }
    }
    phoneRecognitionRef.current = null;
    stopNeuralSpeech();
  }, []);

  const activeVoiceObj =
    PAKISTANI_VOICES.find((v) => v.id === selectedVoice) || PAKISTANI_VOICES[0];

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isThinking, translatedIds]);

  const toggleUrduTranslation = (id) => {
    setTranslatedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const archiveConversation = (thread = messages) => {
    if (!thread.length) return;
    const firstUserMessage = thread.find((message) => message.sender === 'user');
    const session = {
      id: globalThis.crypto?.randomUUID?.() || `session-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      title: (firstUserMessage?.text || t('Agri-Doctor conversation', 'ایگری ڈاکٹر گفتگو')).trim().slice(0, 72),
      updatedAt: new Date().toISOString(),
      messages: thread,
    };
    const updated = [session, ...chatSessions].slice(0, 50);
    setChatSessions(updated);
    try {
      localStorage.setItem(sessionsStorageKey, JSON.stringify(updated));
    } catch {
      // Ignore
    }
  };

  const handleClearChat = () => {
    archiveConversation();
    chatGenerationRef.current += 1;
    stopNeuralSpeech();
    setIsThinking(false);
    setIsSpeaking(false);
    setMessages([]);
    setTranslatedIds({});
    setInputText('');
    try {
      localStorage.removeItem(chatStorageKey);
    } catch {
      // Ignore
    }
  };

  const handleLoadChatSession = (session) => {
    if (messages.length) archiveConversation();
    chatGenerationRef.current += 1;
    setIsThinking(false);
    stopNeuralSpeech();
    setMessages(Array.isArray(session.messages) ? session.messages : []);
    setTranslatedIds({});
    setInputText('');
    setIsHistoryOpen(false);
  };

  const handleDeleteChatSession = (sessionId) => {
    setChatSessions((current) => current.filter((session) => session.id !== sessionId));
  };

  const clearPhoneCallTimers = () => {
    if (phoneSilenceTimerRef.current) window.clearTimeout(phoneSilenceTimerRef.current);
    if (phoneRestartTimerRef.current) window.clearTimeout(phoneRestartTimerRef.current);
    phoneSilenceTimerRef.current = null;
    phoneRestartTimerRef.current = null;
  };

  const pausePhoneRecognition = () => {
    phoneRecognitionPausedRef.current = true;
    if (phoneRestartTimerRef.current) window.clearTimeout(phoneRestartTimerRef.current);
    phoneRestartTimerRef.current = null;
    const recognition = phoneRecognitionRef.current;
    if (recognition && phoneRecognitionRunningRef.current) {
      try {
        recognition.stop();
      } catch {
        phoneRecognitionRunningRef.current = false;
      }
    }
  };

  const startPhoneRecognition = useCallback(() => {
    if (!phoneCallOpenRef.current || phoneRecognitionPausedRef.current || phoneRecognitionRunningRef.current) return;
    const recognition = phoneRecognitionRef.current;
    if (!recognition) return;
    try {
      phoneRecognitionRunningRef.current = true;
      recognition.start();
    } catch {
      phoneRecognitionRunningRef.current = false;
    }
  }, []);

  const resumePhoneRecognition = useCallback(() => {
    if (!phoneCallOpenRef.current) return;
    phoneRecognitionPausedRef.current = false;
    phoneUtteranceRef.current = '';
    phoneLatestTranscriptRef.current = '';
    setPhoneCallState('listening');
    if (phoneRestartTimerRef.current) window.clearTimeout(phoneRestartTimerRef.current);
    phoneRestartTimerRef.current = window.setTimeout(startPhoneRecognition, 300);
  }, [startPhoneRecognition]);

  const submitPhoneUtterance = useCallback(() => {
    if (phoneSilenceTimerRef.current) window.clearTimeout(phoneSilenceTimerRef.current);
    phoneSilenceTimerRef.current = null;

    const utterance = (phoneUtteranceRef.current || phoneLatestTranscriptRef.current).trim();
    phoneUtteranceRef.current = '';
    phoneLatestTranscriptRef.current = '';
    setPhoneCallSubtitle('');
    if (!utterance || !phoneCallOpenRef.current) return;
    pausePhoneRecognition();
    setPhoneCallState('thinking');
    handleSendMessage(utterance, true, true);
  }, []);

  const startPhoneCall = useCallback(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    phoneCallOpenRef.current = true;
    phoneRecognitionPausedRef.current = false;
    phoneRecognitionRunningRef.current = false;
    phoneUtteranceRef.current = '';
    phoneLatestTranscriptRef.current = '';
    phoneCallRecognitionAvailableRef.current = true;
    phoneCallGenerationRef.current += 1;
    phoneCallStartedAtRef.current = Date.now();
    setPhoneCallSeconds(0);
    setPhoneCallError('');
    setPhoneCallSubtitle('');
    setPhoneCallState(SpeechRecognition ? 'listening' : 'unsupported');
    setIsPhoneCallOpen(true);

    unlockAudioPlayer();
    try {
      const silentAudio = new Audio('data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA');
      silentAudio.play().catch(() => {});
    } catch {
      // Ignore
    }

    if (!SpeechRecognition) {
      setPhoneCallError(t('Live phone calls require speech recognition in Chrome or Edge.', 'لائیو کال کے لیے Chrome یا Edge میں اسپیچ ریکگنیشن ضروری ہے۔'));
      return;
    }

    const recognition = new SpeechRecognition();
    const isMobile = window.innerWidth < 768;
    recognition.lang = lang === 'ur' ? 'ur-PK' : 'en-US';
    recognition.continuous = !isMobile;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      phoneRecognitionRunningRef.current = true;
      if (!phoneRecognitionPausedRef.current) setPhoneCallState('listening');
    };

    recognition.onresult = (event) => {
      if (phoneRecognitionPausedRef.current || !phoneCallOpenRef.current) return;
      let interim = '';
      let finalChunk = '';
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const transcript = event.results[index][0]?.transcript?.trim() || '';
        if (!transcript) continue;
        if (event.results[index].isFinal) {
          finalChunk = `${finalChunk} ${transcript}`.trim();
        } else {
          interim = `${interim} ${transcript}`.trim();
        }
      }

      if (finalChunk) {
        phoneUtteranceRef.current = `${phoneUtteranceRef.current} ${finalChunk}`.trim();
      }
      const preview = `${phoneUtteranceRef.current} ${interim}`.trim();
      phoneLatestTranscriptRef.current = preview;

      if (preview) {
        setPhoneCallSubtitle(preview);
        if (phoneSilenceTimerRef.current) window.clearTimeout(phoneSilenceTimerRef.current);
        phoneSilenceTimerRef.current = window.setTimeout(() => {
          submitPhoneUtterance();
        }, 1600);
      }
    };

    recognition.onerror = (event) => {
      if (event.error === 'no-speech' || event.error === 'aborted') return;
      phoneCallRecognitionAvailableRef.current = false;
      setPhoneCallError(t('Microphone recognition stopped. Check microphone permission and try again.', 'مائیک ریکگنیشن رک گئی۔ اجازت چیک کر کے دوبارہ کوشش کریں۔'));
      setPhoneCallState('unsupported');
    };

    recognition.onend = () => {
      phoneRecognitionRunningRef.current = false;
      if (!phoneCallOpenRef.current || phoneRecognitionPausedRef.current || !phoneCallRecognitionAvailableRef.current) return;

      if (phoneLatestTranscriptRef.current.trim()) {
        submitPhoneUtterance();
        return;
      }

      if (phoneRestartTimerRef.current) window.clearTimeout(phoneRestartTimerRef.current);
      phoneRestartTimerRef.current = window.setTimeout(startPhoneRecognition, 300);
    };

    phoneRecognitionRef.current = recognition;
    startPhoneRecognition();
  }, [lang, t, startPhoneRecognition, submitPhoneUtterance]);

  useEffect(() => {
    const syncViewport = () => setIsMobileViewport(window.innerWidth < 768);
    syncViewport();
    window.addEventListener('resize', syncViewport);
    return () => window.removeEventListener('resize', syncViewport);
  }, []);

  const endPhoneCall = () => {
    phoneCallOpenRef.current = false;
    phoneCallGenerationRef.current += 1;
    phoneRecognitionPausedRef.current = true;
    phoneCallRecognitionAvailableRef.current = false;
    clearPhoneCallTimers();
    const recognition = phoneRecognitionRef.current;
    if (recognition) {
      recognition.onstart = null;
      recognition.onresult = null;
      recognition.onerror = null;
      recognition.onend = null;
      try {
        recognition.stop();
      } catch {
        // Ignore
      }
    }
    phoneRecognitionRef.current = null;
    phoneRecognitionRunningRef.current = false;
    phoneUtteranceRef.current = '';
    phoneLatestTranscriptRef.current = '';
    stopNeuralSpeech();
    setIsSpeaking(false);
    setIsListening(false);
    setIsThinking(false);
    setPhoneCallSubtitle('');
    setPhoneCallError('');
    setPhoneCallState('listening');
    setIsPhoneCallOpen(false);
  };

  const voiceCallbacks = {
    onStart: () => {
      setIsSpeaking(true);
      setVoiceStatus(
        t(`${activeVoiceObj.shortName} Speaking...`, `${activeVoiceObj.shortName} بول رہا ہے...`)
      );
    },
    onEnd: () => {
      setIsSpeaking(false);
      setVoiceStatus(t('Tap to Speak', 'بولنے کے لیے دبائیں'));
    },
  };

  const handleTestSelectedVoice = () => {
    unlockAudioPlayer();
    stopNeuralSpeech();
    setVoiceStatus(t(`Loading ${activeVoiceObj.shortName}...`, 'آواز تیار ہو رہی ہے...'));
    playNeuralSpeech(activeVoiceObj.sample, selectedVoice, voiceCallbacks, speechSpeed);
  };

  const handleSendMessage = async (customText, autoSpeak = false, phoneCallTurn = false) => {
    const clean = (customText ?? inputText).trim();
    if (!clean) return;
    const requestGeneration = chatGenerationRef.current;
    const phoneGeneration = phoneCallGenerationRef.current;

    const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setMessages((prev) => [...prev, { id: Date.now(), sender: 'user', text: clean, time: now }]);
    if (!customText) setInputText('');
    setIsThinking(true);
    if (phoneCallTurn) setPhoneCallState('thinking');

    try {
      const data = await postAPI('/voice-chat', {
        message: clean,
        lang,
        voice: selectedVoice,
        history: messagesRef.current.slice(-12).map((message) => ({
          role: message.sender === 'user' ? 'user' : 'assistant',
          text: message.text || message.reply || '',
        })).filter((turn) => turn.text.trim()),
      });
      if (requestGeneration !== chatGenerationRef.current || (phoneCallTurn && phoneGeneration !== phoneCallGenerationRef.current)) return;
      const replyRoman = data.reply;
      const replyUr = data.replyUr || '';
      addActivityHistory({
        module: 'Voice & Chat',
        query: clean,
        summary: replyRoman || replyUr || 'Agri question answered',
        pageId: 'voice-chat',
      });

      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          sender: 'ai',
          text: replyRoman,
          textUr: replyUr || replyRoman,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);

      const textToSpeak = replyUr || data.speech_text || replyRoman || '';

      if (phoneCallTurn) {
        pausePhoneRecognition();
        setPhoneCallState('speaking');
        setPhoneCallSubtitle(replyRoman || replyUr);
        if (textToSpeak) {
          playNeuralSpeech(textToSpeak, selectedVoice, {
            onStart: () => {
              setIsSpeaking(true);
              setPhoneCallState('speaking');
            },
            onEnd: () => {
              setIsSpeaking(false);
              setPhoneCallSubtitle('');
              resumePhoneRecognition();
            },
            onError: () => {
              setIsSpeaking(false);
              setPhoneCallSubtitle('');
              resumePhoneRecognition();
            },
          }, speechSpeed);
        } else {
          resumePhoneRecognition();
        }
      } else if (autoSpeak && textToSpeak) {
        playNeuralSpeech(textToSpeak, selectedVoice, voiceCallbacks, speechSpeed);
      }
    } catch (err) {
      if (requestGeneration !== chatGenerationRef.current || (phoneCallTurn && phoneGeneration !== phoneCallGenerationRef.current)) return;
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          sender: 'ai',
          text: `Connection Error: ${err.message}`,
          textUr: `کنکشن خرابی: ${err.message}`,
          time: 'Error',
        },
      ]);
      if (phoneCallTurn) {
        setPhoneCallError(err.message);
        resumePhoneRecognition();
      }
    } finally {
      if (requestGeneration === chatGenerationRef.current && (!phoneCallTurn || phoneGeneration === phoneCallGenerationRef.current)) setIsThinking(false);
    }
  };

  const toggleVoiceMic = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert('Speech recognition is supported in Chrome/Edge browsers.');
      return;
    }

    unlockAudioPlayer();
    stopNeuralSpeech();
    setIsSpeaking(false);

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      setVoiceStatus(t('Tap to Speak', 'بولنے کے لیے دبائیں'));
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'ur-PK';
    recognition.interimResults = false;

    recognition.onstart = () => {
      setIsListening(true);
      setVoiceStatus(t('Listening... Speak now', 'بولیں، میں سن رہا ہوں...'));
    };

    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      handleSendMessage(transcript, true);
    };

    recognition.onerror = () => {
      setIsListening(false);
      setVoiceStatus(t('Tap to Speak', 'بولنے کے لیے دبائیں'));
    };

    recognition.onend = () => {
      setIsListening(false);
      if (!isSpeaking) {
        setVoiceStatus(t('Tap to Speak', 'بولنے کے لیے دبائیں'));
      }
    };

    recognitionRef.current = recognition;
    recognition.start();
  };

  const handleEndCall = () => {
    recognitionRef.current?.stop();
    stopNeuralSpeech();
    setIsListening(false);
    setIsSpeaking(false);
    setVoiceStatus(t('Call Ended — Tap to Start', 'کال ختم — دوبارہ دبائیں'));
  };

  const activeWave = isListening || isThinking || isSpeaking;

  return (
    <>
      {isMobileViewport && mobileMode === 'launcher' && (
        <div className="mx-auto flex min-h-[calc(100dvh-9.5rem)] w-full max-w-md flex-col justify-center px-1 py-6">
          <div className="mb-8 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#14452F] shadow-lg">
              <Bot className="h-7 w-7 text-[#6EE7B7]" />
            </div>
            <h1 className="mt-4 text-2xl font-black text-[#14452F]">{t('Agri-Doctor', 'ایگری ڈاکٹر')}</h1>
          </div>
          <div className="grid gap-4">
            <button
              type="button"
              onClick={startPhoneCall}
              className="flex min-h-36 w-full flex-col items-start justify-between rounded-3xl bg-gradient-to-r from-[#7ef263] to-[#34d399] p-6 text-left text-[#062417] shadow-xl shadow-emerald-900/10 transition active:scale-[0.98]"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/55"><PhoneCall className="h-6 w-6" /></span>
              <span className="mt-6 text-xl font-extrabold">{t('Make a Voice Call', 'وائس کال کریں')}</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileMode('chat')}
              className="flex min-h-36 w-full flex-col items-start justify-between rounded-3xl border-2 border-emerald-100 bg-white p-6 text-left text-[#14452F] shadow-lg transition active:scale-[0.98]"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50"><Send className="h-6 w-6" /></span>
              <span className="mt-6 text-xl font-extrabold">{t('Make a Chat', 'چیٹ کریں')}</span>
            </button>
          </div>
        </div>
      )}

      {isMobileViewport && mobileMode === 'chat' && createPortal(
        <div
          style={{ top: `${mobileChatBounds.top}px`, bottom: `${mobileChatBounds.bottom}px` }}
          className="fixed inset-x-0 z-30 flex w-full flex-col overflow-hidden overscroll-none bg-white"
        >
          <header className="flex shrink-0 touch-none select-none items-center justify-between bg-[#14452F] px-3 py-3 text-white">
            <button
              type="button"
              onClick={() => setMobileMode('launcher')}
              className="rounded-lg p-2 hover:bg-white/10 active:scale-95"
              aria-label="Back"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <p className="text-sm font-black tracking-tight">Agri-Doctor Chat</p>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={startPhoneCall}
                className="rounded-full bg-gradient-to-r from-[#7ef263] to-[#34d399] p-2 text-[#062417] active:scale-95"
                aria-label="Make a Voice Call"
              >
                <PhoneCall className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsHistoryOpen(true)}
                className="rounded-lg p-2 text-white/90 hover:bg-white/10 active:scale-95"
                aria-label="Chat History"
              >
                <History className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={handleClearChat}
                className="rounded-lg p-2 text-white/90 hover:bg-white/10 active:scale-95"
                aria-label="Clear Chat"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </header>

          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain bg-[#F4F6F0] p-3">
            {!messages.length && !isThinking && (
              <div className="flex h-full min-h-40 flex-col items-center justify-center text-center text-sm font-semibold text-gray-500">
                <Bot className="mb-2 h-8 w-8 text-emerald-800/50" />
                {t('Ask your first farming question.', 'اپنا پہلا زرعی سوال پوچھیں۔')}
              </div>
            )}
            {messages.map((msg) => (
              <div key={msg.id} className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed shadow-sm ${msg.sender === 'user' ? 'rounded-br-sm bg-[#DCF8C6] text-gray-900' : 'rounded-bl-sm border border-gray-200 bg-white text-gray-800'}`}>
                  <p className="whitespace-pre-line">{msg.text}</p>
                  {msg.sender === 'ai' && translatedIds[msg.id] && msg.textUr && <p dir="rtl" className="mt-2 border-t border-emerald-100 pt-2 text-right text-[#14452F]">{msg.textUr}</p>}
                  {msg.sender === 'ai' && msg.textUr && <button type="button" onClick={() => toggleUrduTranslation(msg.id)} className="mt-2 text-[11px] font-bold text-[#14452F]">{translatedIds[msg.id] ? 'Hide Urdu' : 'Translate in Urdu'}</button>}
                </div>
              </div>
            ))}
            {isThinking && <div className="animate-pulse text-xs font-bold text-[#14452F]">{t('Agri-Doctor is answering...', 'ایگری ڈاکٹر جواب دے رہا ہے...')}</div>}
            <div ref={chatEndRef} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
            className="flex shrink-0 touch-none items-center gap-2 border-t border-gray-200 bg-white p-3"
          >
            <button
              type="button"
              onClick={toggleVoiceMic}
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition ${isListening ? 'bg-red-600 text-white animate-pulse' : 'bg-emerald-50 text-[#14452F]'}`}
              aria-label="Quick microphone"
            >
              {isListening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
            </button>
            <input
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={t('Ask a farming question...', 'زرعی سوال پوچھیں...')}
              className="min-w-0 flex-1 rounded-full bg-[#F4F6F0] px-4 py-2.5 text-sm outline-none"
            />
            <button
              type="submit"
              disabled={isThinking}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#14452F] text-white disabled:opacity-50 active:scale-95"
              aria-label="Send"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>,
        document.body
      )}

      {!isMobileViewport && (
        <div className="mx-auto max-w-5xl">
          <div className="bg-white rounded-2xl shadow-md border border-gray-200/90 overflow-hidden">
            <div className="bg-[#14452F] text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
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
                  {t('Voice & Chat Agri-Doctor', 'وائس اور چیٹ ایگری ڈاکٹر')}
                </h1>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-1.5">
                <button type="button" onClick={startPhoneCall} className="inline-flex items-center gap-1.5 rounded-full border border-lime-200/60 bg-gradient-to-r from-[#7ef263] to-[#34d399] px-3 py-1.5 text-[10px] font-extrabold text-[#062417] shadow-md shadow-emerald-950/30 transition hover:brightness-105">
                  <PhoneCall className="h-3.5 w-3.5" />{t('Make Voice Call', 'وائس کال کریں')}
                </button>
                <button type="button" onClick={() => setIsHistoryOpen(true)} className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-[10px] font-bold text-white transition hover:bg-white/20">
                  <History className="h-3.5 w-3.5" />{t('Chat History', 'چیٹ کی تاریخ')}
                </button>
                <button type="button" onClick={handleClearChat} className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-[10px] font-bold text-white transition hover:bg-white/20" title={t('Clear Chat', 'چیٹ صاف کریں')}>
                  <Trash2 className="h-3.5 w-3.5" />{t('Clear Chat', 'چیٹ صاف کریں')}
                </button>
                <span className="hidden md:inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs font-bold text-white">
                  <Sparkles className="w-3.5 h-3.5 text-[#6EE7B7]" />
                  {t('Pakistani Agri-Doctor (Roman English + Urdu)', 'پاکستانی ایگری ڈاکٹر')}
                </span>
              </div>
            </div>

            <div className="grid min-h-[calc(100dvh-11rem)] grid-cols-1 md:min-h-[490px] md:grid-cols-12">
              <div className="hidden md:col-span-5 md:flex bg-[#FAFBF8] border-b md:border-b-0 md:border-r border-gray-200 p-5 flex-col items-center justify-between text-center">
                <div className="w-full space-y-2.5">
                  <div className="inline-block text-xs font-bold uppercase tracking-wider text-[#14452F] bg-emerald-100/70 px-3 py-1 rounded-full">
                    {t('Live AI Voice Call', 'لائیو اے آئی وائس کال')}
                  </div>

                  <div className="bg-white border border-gray-200 rounded-xl p-2.5 shadow-2xs text-left space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-[11px] font-bold text-[#14452F] flex items-center gap-1">
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>{t('Pakistani Voice', 'پاکستانی آواز منتخب کریں')}</span>
                      </label>
                      <button
                        type="button"
                        onClick={handleTestSelectedVoice}
                        className="text-[10px] font-bold bg-emerald-50 hover:bg-emerald-100 text-[#14452F] px-2 py-0.5 rounded-md transition cursor-pointer"
                      >
                        {t('Test Voice', 'ٹیسٹ کریں')}
                      </button>
                    </div>

                    <select
                      value={selectedVoice}
                      onChange={(e) => {
                        stopNeuralSpeech();
                        setIsSpeaking(false);
                        setSelectedVoice(e.target.value);
                        setSelectedNeuralVoice(e.target.value);
                      }}
                      className="w-full bg-[#F4F6F0] border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#14452F]/30 cursor-pointer"
                    >
                      {PAKISTANI_VOICES.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.label}
                        </option>
                      ))}
                    </select>

                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <span className="text-[11px] font-bold text-gray-600 flex items-center gap-1">
                        <Gauge className="w-3.5 h-3.5 text-[#14452F]" />
                        <span>{t('Reading Speed', 'رفتار')}</span>
                      </span>
                      <select
                        value={speechSpeed}
                        onChange={(e) => setSpeechSpeed(Number(e.target.value))}
                        className="bg-[#F4F6F0] border border-gray-200 rounded-lg px-2 py-1 text-[11px] font-bold text-[#14452F] focus:outline-none cursor-pointer"
                      >
                        {SPEED_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                <div className="my-4 flex flex-col items-center">
                  <button
                    onClick={toggleVoiceMic}
                    className={`relative w-24 h-24 rounded-full flex items-center justify-center transition-all cursor-pointer shadow-lg ${
                      isListening
                        ? 'bg-red-600 ring-8 ring-red-100 scale-105'
                        : isSpeaking
                        ? 'bg-emerald-700 ring-8 ring-emerald-200 scale-105'
                        : 'bg-[#1B5E20] hover:bg-[#14452F] ring-8 ring-emerald-100'
                    }`}
                  >
                    {isListening ? (
                      <MicOff className="w-10 h-10 text-white animate-pulse" />
                    ) : (
                      <Mic className="w-10 h-10 text-white" />
                    )}
                  </button>

                  <p className="mt-3 text-sm font-bold text-gray-900">
                    {isListening ? t('Listening...', 'سن رہا ہوں...') : voiceStatus}
                  </p>

                  <div className="flex items-center justify-center gap-1 h-8 mt-2">
                    {[14, 24, 32, 18, 28, 36, 22, 30, 16, 26, 34, 20, 28, 14].map((h, idx) => (
                      <span
                        key={idx}
                        style={{ height: activeWave ? `${h}px` : `${Math.max(8, h * 0.55)}px` }}
                        className={`w-1 rounded-full transition-all duration-300 ${
                          idx % 2 === 0 ? 'bg-[#14452F]' : 'bg-sky-500'
                        } ${activeWave ? 'animate-pulse' : ''}`}
                      />
                    ))}
                  </div>

                  <p className="text-[11px] font-semibold text-gray-500 mt-1">
                    ({activeVoiceObj.label})
                  </p>
                </div>

                <button
                  onClick={handleEndCall}
                  className="w-11 h-11 rounded-full bg-red-600 hover:bg-red-700 text-white flex items-center justify-center shadow-md transition cursor-pointer"
                  title={t('End Call / Stop Voice', 'کال ختم کریں')}
                >
                  <PhoneOff className="w-5 h-5" />
                </button>
              </div>

              <div className="flex min-h-[calc(100dvh-11rem)] flex-col bg-[#F4F6F0]/60 md:col-span-7 md:min-h-0">
                <div className="min-h-0 flex-1 overflow-y-auto p-5 max-h-[calc(100dvh-17rem)] space-y-4 md:max-h-[385px]">
                  {!messages.length && !isThinking && (
                    <div className="flex min-h-40 flex-col items-center justify-center text-center">
                      <Bot className="h-8 w-8 text-emerald-800/50" />
                      <p className="mt-2 text-sm font-semibold text-gray-600">{t('Ask your first farming question to start a conversation.', 'گفتگو شروع کرنے کے لیے اپنا پہلا زرعی سوال پوچھیں۔')}</p>
                    </div>
                  )}
                  {messages.map((msg) => {
                    const isUrduShown = !!translatedIds[msg.id];
                    return (
                      <div
                        key={msg.id}
                        className={`flex items-end gap-2.5 ${
                          msg.sender === 'user' ? 'justify-end' : 'justify-start'
                        }`}
                      >
                        {msg.sender === 'ai' && (
                          <div className="w-8 h-8 rounded-full bg-[#14452F] text-white flex items-center justify-center shrink-0">
                            <Bot className="w-4 h-4 text-[#6EE7B7]" />
                          </div>
                        )}

                        <div
                          className={`max-w-[84%] rounded-2xl px-4 py-2.5 shadow-2xs ${
                            msg.sender === 'user'
                              ? 'bg-[#DCF8C6] text-gray-900 rounded-br-sm'
                              : 'bg-white text-gray-800 border border-gray-200/80 rounded-bl-sm'
                          }`}
                        >
                          <p className="text-sm leading-relaxed font-medium whitespace-pre-line">
                            {msg.text}
                          </p>

                          {msg.sender === 'ai' && isUrduShown && msg.textUr && (
                            <div
                              dir="rtl"
                              className="mt-2.5 pt-2.5 border-t border-emerald-100 text-right text-sm leading-loose font-semibold text-[#14452F] bg-emerald-50/60 rounded-xl px-3 py-2"
                            >
                              {msg.textUr}
                            </div>
                          )}

                          <div className="flex items-center justify-between gap-3 mt-2">
                            {msg.sender === 'ai' && msg.textUr ? (
                              <button
                                type="button"
                                onClick={() => toggleUrduTranslation(msg.id)}
                                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#14452F] hover:text-emerald-700 bg-emerald-50 hover:bg-emerald-100/80 px-2.5 py-0.5 rounded-md transition cursor-pointer"
                              >
                                <Languages className="w-3.5 h-3.5" />
                                <span>{isUrduShown ? 'Hide Urdu' : 'Translate in Urdu'}</span>
                              </button>
                            ) : (
                              <span />
                            )}
                            <span className="text-[10px] text-gray-400">{msg.time}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  {isThinking && (
                    <div className="text-xs font-bold text-[#14452F] px-2 animate-pulse">
                      {t(
                        'Agri-Doctor is checking Pakistan market rates...',
                        'ایگری ڈاکٹر پاکستانی ریٹس اور علاج چیک کر رہا ہے...'
                      )}
                    </div>
                  )}
                  <div ref={chatEndRef} />
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSendMessage();
                  }}
                  className="p-3 bg-white border-t border-gray-200 flex items-center gap-2"
                >
                  <button
                    type="button"
                    onClick={toggleVoiceMic}
                    className="p-2.5 rounded-full text-[#14452F] hover:bg-emerald-50 transition cursor-pointer"
                  >
                    <Mic className="w-5 h-5" />
                  </button>

                  <input
                    type="text"
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    placeholder={t(
                      'Fasal ki bimari, khad ya PKR rate poochein...',
                      'فصل کی بیماری، کھاد یا پاکستانی ریٹ پوچھیں...'
                    )}
                    className="flex-1 bg-[#F4F6F0] rounded-full px-4 py-2.5 text-sm text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#14452F]/30"
                  />

                  <button
                    type="submit"
                    disabled={isThinking}
                    className="w-10 h-10 rounded-full bg-[#14452F] hover:bg-[#0E3322] disabled:opacity-50 text-white flex items-center justify-center shadow-sm transition cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>
      )}

      {isPhoneCallOpen && createPortal(
        <section
          role="dialog"
          aria-modal="true"
          aria-label="AgriSense AI phone call"
          className="fixed inset-0 z-[9999] flex h-[100dvh] w-full flex-col justify-between overflow-hidden overscroll-none bg-gradient-to-br from-[#03170e] via-[#0b3b27] to-[#061d13] px-5 py-4 text-white sm:py-8"
        >
          <div
            className="pointer-events-none absolute inset-0 opacity-20"
            aria-hidden="true"
            style={{ backgroundImage: 'radial-gradient(circle at 50% 35%, rgba(126,242,99,.35), transparent 32%)' }}
          />

          <div className="relative z-10 mx-auto flex w-full max-w-lg shrink-0 items-center justify-between">
            <button
              type="button"
              onClick={endPhoneCall}
              aria-label="Back to Agri-Doctor"
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-bold text-emerald-50 backdrop-blur-md transition active:scale-95 hover:bg-white/20"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>{t('Back', 'واپس')}</span>
            </button>

            <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-100">
              <PhoneCall className="h-3.5 w-3.5" />
              <span>AgriSense AI</span>
            </div>

            <div className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-mono text-emerald-50 backdrop-blur-md">
              <Clock3 className="h-3.5 w-3.5" />
              {formatCallDuration(phoneCallSeconds)}
            </div>
          </div>

          <div className="relative z-10 mx-auto flex min-h-0 w-full max-w-lg flex-1 flex-col items-center justify-center py-2 text-center">
            <div className="relative mb-4 flex h-24 w-24 shrink-0 items-center justify-center sm:mb-6 sm:h-32 sm:w-32">
              {(phoneCallState === 'listening' || phoneCallState === 'speaking') && (
                <span className="absolute inset-0 animate-ping rounded-full border border-emerald-200/30" />
              )}
              <span className="absolute inset-2 rounded-full border border-emerald-300/25 bg-emerald-100/5 shadow-[0_0_70px_rgba(74,222,128,.18)]" />
              <span className="relative flex h-16 w-16 items-center justify-center rounded-full border border-emerald-200/30 bg-[#14452F] shadow-xl sm:h-22 sm:w-22">
                <Bot className="h-8 w-8 text-emerald-200 sm:h-10 sm:w-10" />
              </span>
            </div>

            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-200 sm:text-xs">
              AgriSense AI — Live Agri-Doctor
            </p>
            <h2 className="mt-1 text-xl font-black sm:text-3xl">{activeVoiceObj.shortName}</h2>
            <p className="mt-0.5 text-xs text-emerald-50/65 sm:text-sm">{activeVoiceObj.label}</p>

            <div className="mt-4 flex h-9 shrink-0 items-center justify-center gap-1.5 sm:mt-6 sm:h-12" aria-hidden="true">
              {[16, 28, 20, 38, 24, 34, 18, 30, 42, 22, 32, 18, 36, 24, 14].map((height, index) => (
                <span
                  key={index}
                  className={`w-1 rounded-full transition-all sm:w-1.5 ${
                    phoneCallState === 'thinking'
                      ? 'bg-amber-300/75'
                      : phoneCallState === 'speaking'
                      ? 'bg-lime-300'
                      : 'bg-emerald-200'
                  } ${phoneCallState === 'listening' || phoneCallState === 'speaking' ? 'animate-pulse' : ''}`}
                  style={{
                    height: `${phoneCallState === 'thinking' ? Math.max(8, height * 0.4) : height * 0.8}px`,
                    animationDelay: `${index * 45}ms`,
                  }}
                />
              ))}
            </div>

            <p className="mt-3 text-sm font-bold text-white sm:text-base">
              {phoneCallState === 'thinking'
                ? t('Thinking...', 'سوچ رہا ہوں...')
                : phoneCallState === 'speaking'
                ? t('Speaking...', 'جواب دے رہا ہوں...')
                : phoneCallState === 'unsupported'
                ? t('Microphone unavailable', 'مائیک دستیاب نہیں')
                : t('Listening — Bolein...', 'سن رہا ہوں — بولیے...')}
            </p>

            <div
              aria-live="polite"
              className="mt-2.5 max-h-24 w-full overflow-y-auto rounded-2xl border border-white/10 bg-black/20 px-4 py-2.5 text-xs leading-5 text-emerald-50/85 backdrop-blur-sm sm:text-sm"
            >
              {phoneCallError ||
                phoneCallSubtitle ||
                (phoneCallState === 'thinking'
                  ? t('Checking your farming question…', 'آپ کے زرعی سوال کا جواب تیار ہو رہا ہے…')
                  : t('Speak naturally. I will wait for your pause before replying.', 'آرام سے بات کریں؛ جواب دینے سے پہلے آپ کے وقفے کا انتظار ہوگا۔'))}
            </div>
          </div>

          <div className="relative z-10 mx-auto flex w-full max-w-lg shrink-0 items-center justify-center gap-6 pb-2">
            {phoneCallSubtitle && phoneCallState === 'listening' && (
              <button
                type="button"
                onClick={submitPhoneUtterance}
                className="flex h-14 items-center gap-1.5 rounded-full bg-emerald-500 px-5 text-xs font-extrabold text-[#062417] shadow-lg transition active:scale-95"
              >
                <Send className="h-4 w-4" />
                <span>{t('Send Now', 'بھیجیں')}</span>
              </button>
            )}

            <div className="flex flex-col items-center gap-1.5">
              <button
                type="button"
                onClick={endPhoneCall}
                aria-label="End call"
                className="flex h-14 w-14 items-center justify-center rounded-full bg-rose-600 text-white shadow-[0_10px_35px_rgba(244,63,94,.45)] transition active:scale-95 hover:bg-rose-700 sm:h-16 sm:w-16"
              >
                <PhoneOff className="h-6 w-6 sm:h-7 sm:w-7" />
              </button>
              <span className="text-[11px] font-semibold text-emerald-100/80">{t('End Call', 'کال ختم کریں')}</span>
            </div>
          </div>
        </section>,
        document.body
      )}

      {isHistoryOpen && createPortal(
        <div className="fixed inset-0 z-[70]">
          <button type="button" aria-label="Close chat history" onClick={() => setIsHistoryOpen(false)} className="absolute inset-0 h-full w-full bg-black/45 backdrop-blur-[2px]" />
          <aside role="dialog" aria-modal="true" aria-labelledby="voice-session-heading" className="absolute inset-y-0 right-0 flex w-full max-w-md flex-col border-l border-gray-200 bg-white shadow-2xl">
            <header className="flex items-center justify-between border-b border-gray-200 bg-[#14452F] px-5 py-4 text-white">
              <div>
                <h2 id="voice-session-heading" className="text-lg font-black">{t('Chat History', 'چیٹ کی تاریخ')}</h2>
                <p className="mt-0.5 text-xs text-emerald-100/75">{t('Saved conversations for your account', 'آپ کے اکاؤنٹ کی محفوظ گفتگو')}</p>
              </div>
              <button type="button" onClick={() => setIsHistoryOpen(false)} aria-label="Close" className="rounded-full p-2 text-white/80 transition hover:bg-white/10 hover:text-white"><X className="h-5 w-5" /></button>
            </header>
            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {chatSessions.length ? chatSessions.map((session) => (
                <article key={session.id} className="flex items-start gap-2 rounded-xl border border-gray-200 bg-[#FAFBF8] p-3.5 transition hover:border-emerald-200">
                  <button type="button" onClick={() => handleLoadChatSession(session)} className="min-w-0 flex-1 text-left">
                    <span className="block truncate text-sm font-extrabold text-gray-900">{session.title || t('Agri-Doctor conversation', 'ایگری ڈاکٹر گفتگو')}</span>
                    <span className="mt-1 flex items-center gap-1 text-[10px] font-medium text-gray-500"><Clock3 className="h-3 w-3" />{formatSessionDate(session.updatedAt)}<span className="mx-1">·</span>{session.messages?.length || 0} {t('messages', 'پیغامات')}</span>
                  </button>
                  <button type="button" onClick={() => handleDeleteChatSession(session.id)} aria-label={t('Delete saved conversation', 'محفوظ گفتگو حذف کریں')} className="rounded-lg p-2 text-gray-400 transition hover:bg-rose-50 hover:text-rose-700"><Trash2 className="h-4 w-4" /></button>
                </article>
              )) : (
                <div className="flex min-h-56 flex-col items-center justify-center rounded-xl border border-dashed border-gray-300 px-5 text-center">
                  <History className="h-8 w-8 text-gray-300" />
                  <p className="mt-3 text-sm font-semibold text-gray-600">{t('No saved conversations yet.', 'ابھی کوئی محفوظ گفتگو نہیں۔')}</p>
                  <p className="mt-1 text-xs text-gray-400">{t('Clear a chat to archive it here.', 'چیٹ صاف کریں تاکہ اسے یہاں محفوظ کیا جا سکے۔')}</p>
                </div>
              )}
            </div>
          </aside>
        </div>,
        document.body
      )}
    </>
  );
}
