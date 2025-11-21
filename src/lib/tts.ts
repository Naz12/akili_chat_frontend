/**
 * Text-to-Speech service with support for multiple languages including Amharic
 */

export type TTSLanguage = 'en' | 'am' | 'auto';

export interface TTSOptions {
  text: string;
  language?: TTSLanguage;
  rate?: number;
  pitch?: number;
  volume?: number;
}

export interface TTSResponse {
  audioUrl?: string;
  error?: string;
}

/**
 * Detects the language of the text (simple heuristic)
 */
function detectLanguage(text: string): TTSLanguage {
  // Check for Amharic characters (Ethiopic script: U+1200 to U+137F)
  const amharicPattern = /[\u1200-\u137F]/;
  if (amharicPattern.test(text)) {
    return 'am';
  }
  
  // Default to English
  return 'en';
}

/**
 * Uses Web Speech API for supported languages (English, etc.)
 */
function useWebSpeechAPI(text: string, lang: string): Promise<void> {
  return new Promise((resolve, reject) => {
    if (!('speechSynthesis' in window)) {
      reject(new Error('Speech synthesis not supported'));
      return;
    }

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    utterance.rate = 1.0;
    utterance.pitch = 1.0;
    utterance.volume = 1.0;

    currentUtterance = utterance;

    utterance.onend = () => {
      currentUtterance = null;
      resolve();
    };
    utterance.onerror = (error) => {
      currentUtterance = null;
      reject(error);
    };

    window.speechSynthesis.speak(utterance);
  });
}

/**
 * Calls backend TTS API for languages not supported by Web Speech API (like Amharic)
 */
async function useBackendTTS(
  text: string,
  language: TTSLanguage
): Promise<string> {
  if (typeof window === 'undefined') {
    throw new Error('TTS is only available in browser');
  }

  const { getStoredUser, getAccessToken } = await import('./api-client');
  const { buildApiUrl } = await import('./config');
  
  const user = getStoredUser();
  const region = user?.region || 'local';
  const token = getAccessToken();
  
  try {
    const response = await fetch(buildApiUrl(`/${region}/tts`), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        text,
        language,
      }),
    });

    if (!response.ok) {
      throw new Error(`TTS API error: ${response.statusText}`);
    }

    const blob = await response.blob();
    const audioUrl = URL.createObjectURL(blob);
    return audioUrl;
  } catch (error) {
    console.error('Backend TTS error:', error);
    throw error;
  }
}

/**
 * Main TTS function that handles both Web Speech API and backend TTS
 */
let currentUtterance: SpeechSynthesisUtterance | null = null;
let currentAudio: HTMLAudioElement | null = null;

export async function speakText(options: TTSOptions): Promise<void> {
  const {
    text,
    language = 'auto',
    rate = 1.0,
    pitch = 1.0,
    volume = 1.0,
  } = options;

  // Clean text content
  const cleanText = text
    .replace(/```[\s\S]*?```/g, '') // Remove code blocks
    .replace(/`[^`]+`/g, '') // Remove inline code
    .replace(/#{1,6}\s+/g, '') // Remove markdown headers
    .replace(/\*\*([^*]+)\*\*/g, '$1') // Remove bold
    .replace(/\*([^*]+)\*/g, '$1') // Remove italic
    .replace(/\[([^\]]+)\]\([^\)]+\)/g, '$1') // Remove links, keep text
    .replace(/\n+/g, ' ') // Replace newlines with spaces
    .trim();

  if (!cleanText) {
    throw new Error('No text content to speak');
  }

  // Detect language if auto
  const detectedLang = language === 'auto' ? detectLanguage(cleanText) : language;

  // For Amharic and other languages not well-supported by Web Speech API, use backend
  if (detectedLang === 'am') {
    try {
      const audioUrl = await useBackendTTS(cleanText, 'am');
      const audio = new Audio(audioUrl);
      currentAudio = audio;
      
      return new Promise((resolve, reject) => {
        audio.onended = () => {
          URL.revokeObjectURL(audioUrl);
          currentAudio = null;
          resolve();
        };
        audio.onerror = (error) => {
          URL.revokeObjectURL(audioUrl);
          currentAudio = null;
          reject(error);
        };
        audio.play();
      });
    } catch (error) {
      console.warn('Backend TTS failed, falling back to Web Speech API:', error);
      // Fallback to Web Speech API even for Amharic (may not work well)
      const langCode = detectedLang === 'am' ? 'am-ET' : 'en-US';
      return useWebSpeechAPI(cleanText, langCode);
    }
  }

  // For English and other well-supported languages, use Web Speech API
  const langCode = detectedLang === 'en' ? 'en-US' : 'en-US';
  return useWebSpeechAPI(cleanText, langCode);
}

/**
 * Stop current speech
 */
export function stopSpeech(): void {
  if (currentUtterance) {
    window.speechSynthesis.cancel();
    currentUtterance = null;
  }
  if (currentAudio) {
    currentAudio.pause();
    currentAudio.currentTime = 0;
    currentAudio = null;
  }
}

/**
 * Check if speech is currently playing
 */
export function isSpeaking(): boolean {
  return window.speechSynthesis.speaking || (currentAudio !== null && !currentAudio.paused);
}

