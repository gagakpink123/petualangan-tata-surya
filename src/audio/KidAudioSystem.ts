import type { SoundProfile } from '../data/celestialData';
import {
  clampSafeFrequency,
  clampSafeGain,
  splitSentencesForSpeech,
} from '../game/gameLogic';

export interface KaraokeCallbacks {
  onInit: (text: string) => void;
  onSegmentStart: (startOffset: number, length: number) => void;
  onWordBoundary: (charIndex: number) => void;
  onSegmentFinish: (endOffset: number) => void;
  onDone: (delayMs: number) => void;
}

/**
 * Toddler-safe Web Audio synthesizer & Indonesian narrator.
 * Every oscillator and noise generator passes through a soft 3.5 kHz low-pass
 * filter and DynamicsCompressorNode with strict gain clamping (<= 0.28)
 * to protect young ears from sudden spikes or harsh high frequencies.
 */
export class KidAudioSystem {
  public enabled = true;
  private ctx: AudioContext | null = null;
  private masterBus: GainNode | null = null;
  private speechGen = 0;
  private speaking = false;
  private indonesianVoice: SpeechSynthesisVoice | null = null;
  private fallbackTimers: number[] = [];
  private activeUtterances: SpeechSynthesisUtterance[] = [];
  private karaoke: KaraokeCallbacks | null = null;

  constructor(callbacks?: KaraokeCallbacks) {
    this.karaoke = callbacks ?? null;
    this.initVoices();
  }

  public isSpeaking(): boolean {
    return this.speaking;
  }

  public setKaraokeCallbacks(callbacks: KaraokeCallbacks): void {
    this.karaoke = callbacks;
  }

  private initVoices(): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const loadVoices = (): void => {
      try {
        const voices = window.speechSynthesis.getVoices();
        this.indonesianVoice =
          voices.find(
            (v) =>
              v.lang.toLowerCase().includes('id') &&
              (v.name.toLowerCase().includes('female') ||
                v.name.toLowerCase().includes('gadis') ||
                v.name.toLowerCase().includes('damayanti'))
          ) ||
          voices.find((v) => v.lang.toLowerCase().includes('id')) ||
          null;
      } catch {
        // Ignore browser voice enumeration errors
      }
    };
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
  }

  public unlock(): void {
    try {
      if (!this.ctx && typeof window !== 'undefined') {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
          const lowpass = this.ctx.createBiquadFilter();
          lowpass.type = 'lowpass';
          lowpass.frequency.value = 3400;
          lowpass.Q.value = 0.7;

          const compressor = this.ctx.createDynamicsCompressor();
          compressor.threshold.value = -18;
          compressor.knee.value = 18;
          compressor.ratio.value = 6;
          compressor.attack.value = 0.01;
          compressor.release.value = 0.2;

          const master = this.ctx.createGain();
          master.gain.value = 0.85;

          master.connect(lowpass);
          lowpass.connect(compressor);
          compressor.connect(this.ctx.destination);
          this.masterBus = master;
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
    } catch {
      // Safe fallback when audio context cannot start
    }
  }

  public playTone(
    freq: number,
    duration = 0.24,
    type: OscillatorType = 'sine',
    delay = 0,
    gainVal = 0.14
  ): void {
    if (!this.enabled) return;
    try {
      this.unlock();
      if (!this.ctx || !this.masterBus) return;
      const now = this.ctx.currentTime + Math.max(0, delay);
      const safeFreq = clampSafeFrequency(freq);
      const safeGain = clampSafeGain(gainVal);

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(safeFreq, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(safeGain, now + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(0.08, duration));

      osc.connect(gain);
      gain.connect(this.masterBus);
      osc.start(now);
      osc.stop(now + duration + 0.04);
    } catch {
      // Ignore audio scheduling errors
    }
  }

  public playPop(): void {
    this.playTone(480, 0.13, 'sine', 0, 0.16);
    this.playTone(720, 0.16, 'triangle', 0.055, 0.13);
  }

  public playBounceGiggle(): void {
    this.playTone(392, 0.11, 'sine', 0, 0.15);
    this.playTone(523.25, 0.12, 'sine', 0.06, 0.15);
    this.playTone(659.25, 0.16, 'triangle', 0.12, 0.13);
  }

  public playSparkle(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.28, 'sine', idx * 0.065, 0.14);
    });
  }

  public playGentleBoing(): void {
    if (!this.enabled) return;
    try {
      this.unlock();
      if (!this.ctx || !this.masterBus) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(300, now);
      osc.frequency.exponentialRampToValueAtTime(210, now + 0.24);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
      osc.connect(gain);
      gain.connect(this.masterBus);
      osc.start(now);
      osc.stop(now + 0.3);
    } catch {
      // Ignore
    }
  }

  public playSoftWhoosh(): void {
    if (!this.enabled) return;
    try {
      this.unlock();
      if (!this.ctx || !this.masterBus) return;
      const duration = 0.36;
      const bufferSize = Math.floor(this.ctx.sampleRate * duration);
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * 0.45;
      }
      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;

      const bandpass = this.ctx.createBiquadFilter();
      bandpass.type = 'bandpass';
      bandpass.frequency.setValueAtTime(420, this.ctx.currentTime);
      bandpass.frequency.exponentialRampToValueAtTime(
        820,
        this.ctx.currentTime + duration * 0.5
      );
      bandpass.frequency.exponentialRampToValueAtTime(
        340,
        this.ctx.currentTime + duration
      );
      bandpass.Q.value = 1.6;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, this.ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.15, this.ctx.currentTime + 0.08);
      gain.gain.exponentialRampToValueAtTime(
        0.0001,
        this.ctx.currentTime + duration
      );

      noise.connect(bandpass);
      bandpass.connect(gain);
      gain.connect(this.masterBus);
      noise.start();
    } catch {
      // Ignore
    }
  }

  public playSoundForProfile(profile: SoundProfile): void {
    if (!this.enabled) return;
    switch (profile) {
      case 'warm-sun':
        this.playTone(329.63, 0.34, 'sine', 0, 0.14);
        this.playTone(440, 0.34, 'sine', 0.05, 0.12);
        this.playTone(523.25, 0.38, 'triangle', 0.1, 0.11);
        break;
      case 'marimba':
        this.playTone(392, 0.18, 'triangle', 0, 0.16);
        this.playTone(523.25, 0.22, 'sine', 0.07, 0.15);
        break;
      case 'kalimba':
        this.playTone(587.33, 0.22, 'sine', 0, 0.15);
        this.playTone(880, 0.26, 'sine', 0.08, 0.11);
        break;
      case 'earth-chime':
        this.playTone(523.25, 0.24, 'sine', 0, 0.14);
        this.playTone(659.25, 0.26, 'sine', 0.07, 0.14);
        this.playTone(783.99, 0.3, 'sine', 0.14, 0.12);
        break;
      case 'alien-bip':
        this.playTone(540, 0.09, 'sine', 0, 0.14);
        this.playTone(760, 0.09, 'sine', 0.09, 0.14);
        this.playTone(620, 0.13, 'triangle', 0.18, 0.13);
        break;
      case 'whoosh':
        this.playSoftWhoosh();
        this.playTone(587.33, 0.2, 'sine', 0.08, 0.1);
        break;
      case 'astro-boing':
        this.playBounceGiggle();
        break;
      case 'galaxy-harp':
        [392, 493.88, 587.33, 783.99].forEach((n, idx) => {
          this.playTone(n, 0.32, 'sine', idx * 0.055, 0.12);
        });
        break;
    }
  }

  private clearFallbackTimers(): void {
    this.fallbackTimers.forEach((id) => window.clearTimeout(id));
    this.fallbackTimers = [];
  }

  private runTimedKaraokeFallback(text: string, gen: number): void {
    this.clearFallbackTimers();
    const words = text.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      this.speaking = false;
      this.karaoke?.onDone(0);
      return;
    }
    this.speaking = true;
    let offset = 0;
    const msPerWord = 285;
    words.forEach((word, idx) => {
      const charIdx = text.indexOf(word, offset);
      offset = Math.max(offset, charIdx + word.length);
      const timerId = window.setTimeout(() => {
        if (gen !== this.speechGen) return;
        this.karaoke?.onWordBoundary(charIdx);
      }, idx * msPerWord);
      this.fallbackTimers.push(timerId);
    });

    const endTimerId = window.setTimeout(() => {
      if (gen !== this.speechGen) return;
      this.speaking = false;
      this.karaoke?.onSegmentFinish(text.length);
      this.karaoke?.onDone(1300);
    }, words.length * msPerWord);
    this.fallbackTimers.push(endTimerId);
  }

  public speak(text: string): void {
    this.clearFallbackTimers();
    this.activeUtterances = [];
    this.karaoke?.onInit(text);

    this.speechGen++;
    const currentGen = this.speechGen;
    const trimmed = text.trim();
    if (!trimmed) {
      this.speaking = false;
      return;
    }

    this.speaking = true;

    const canSpeech =
      this.enabled &&
      typeof window !== 'undefined' &&
      'speechSynthesis' in window;

    if (!canSpeech) {
      this.runTimedKaraokeFallback(text, currentGen);
      return;
    }

    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore speech cancel issues
    }

    const segments = splitSentencesForSpeech(text);
    if (segments.length === 0) {
      this.speaking = false;
      return;
    }

    let anyStarted = false;
    const startTimer = window.setTimeout(() => {
      if (currentGen !== this.speechGen || !this.enabled) {
        if (currentGen === this.speechGen) {
          this.speaking = false;
        }
        return;
      }

      segments.forEach((seg, idx) => {
        try {
          const utter = new SpeechSynthesisUtterance(seg.text);
          utter.lang = 'id-ID';
          if (this.indonesianVoice) {
            utter.voice = this.indonesianVoice;
          }
          utter.pitch = 1.22;
          utter.rate = 0.94;
          utter.volume = 0.85;

          let segBoundaryReceived = false;
          const segTimers: number[] = [];
          const clearSegTimers = (): void => {
            segTimers.forEach((id) => window.clearTimeout(id));
            segTimers.length = 0;
          };

          utter.onstart = () => {
            if (currentGen !== this.speechGen) return;
            anyStarted = true;
            this.karaoke?.onSegmentStart(seg.startOffset, seg.length);

            // Schedule smooth word-by-word fallback in case this voice/browser
            // does not emit SpeechSynthesisUtterance.onboundary events
            const segWords = seg.text.trim().split(/\s+/).filter(Boolean);
            let segOffset = 0;
            const segMsPerWord = 290;
            segWords.forEach((word, wIdx) => {
              const localIdx = seg.text.indexOf(word, segOffset);
              segOffset = Math.max(segOffset, localIdx + word.length);
              if (wIdx === 0) return;
              const tId = window.setTimeout(() => {
                if (currentGen !== this.speechGen || segBoundaryReceived) return;
                this.karaoke?.onWordBoundary(seg.startOffset + Math.max(0, localIdx));
              }, wIdx * segMsPerWord);
              segTimers.push(tId);
              this.fallbackTimers.push(tId);
            });
          };

          utter.onboundary = (ev) => {
            if (currentGen === this.speechGen && (ev.name === 'word' || ev.name === undefined)) {
              segBoundaryReceived = true;
              clearSegTimers();
              this.karaoke?.onWordBoundary(seg.startOffset + (ev.charIndex || 0));
            }
          };

          utter.onend = () => {
            clearSegTimers();
            if (currentGen !== this.speechGen) return;
            this.karaoke?.onSegmentFinish(seg.startOffset + seg.length);
            if (idx === segments.length - 1) {
              this.speaking = false;
              this.activeUtterances = [];
              this.karaoke?.onDone(1200);
            }
          };

          utter.onerror = () => {
            clearSegTimers();
            if (currentGen === this.speechGen && anyStarted && idx === segments.length - 1) {
              this.speaking = false;
              this.activeUtterances = [];
              this.karaoke?.onDone(600);
            }
          };

          this.activeUtterances.push(utter);
          window.speechSynthesis.speak(utter);
        } catch {
          // Ignore utterance failure
        }
      });

      // Fallback timer if browser has no active speech engine (e.g., silent Linux/headless)
      const watchdog = window.setTimeout(() => {
        if (currentGen === this.speechGen && !anyStarted) {
          this.runTimedKaraokeFallback(text, currentGen);
        }
      }, 360);
      this.fallbackTimers.push(watchdog);

      // Safety watchdog in case SpeechSynthesis stalls without firing onend
      const wordCount = Math.max(1, trimmed.split(/\s+/).length);
      const safetyTimeoutMs = Math.max(4000, wordCount * 750 + 2500);
      const safetyTimer = window.setTimeout(() => {
        if (currentGen === this.speechGen && this.speaking) {
          this.speaking = false;
          this.activeUtterances = [];
          this.karaoke?.onSegmentFinish(text.length);
          this.karaoke?.onDone(800);
        }
      }, safetyTimeoutMs);
      this.fallbackTimers.push(safetyTimer);
    }, 60);
    this.fallbackTimers.push(startTimer);
  }

  public stopSpeech(): void {
    this.speechGen++;
    this.speaking = false;
    this.activeUtterances = [];
    this.clearFallbackTimers();
    this.karaoke?.onDone(0);
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // Ignore
    }
  }
}
