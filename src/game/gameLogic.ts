import type { CelestialItem } from '../data/celestialData';

export const MIN_CAMERA_POLAR = 0.25;
export const MAX_CAMERA_POLAR = Math.PI - 0.35;
export const MIN_CAMERA_DISTANCE = 2.6;
export const MAX_CAMERA_DISTANCE = 155;

/** Toddler ear-safety audio caps */
export const MAX_SAFE_AUDIO_GAIN = 0.28;
export const MIN_SAFE_AUDIO_FREQ = 140;
export const MAX_SAFE_AUDIO_FREQ = 1400;

export interface SpeechSegment {
  text: string;
  startOffset: number;
  length: number;
}

export interface KaraokeWordToken {
  word: string;
  startOffset: number;
  endOffset: number;
}

export function resolveInitialGameState(search: string): 'title' | 'playing' {
  const params = new URLSearchParams(search);
  return params.get('autostart') === '1' ? 'playing' : 'title';
}

export function computeFocusDistance(
  item: Pick<CelestialItem, 'id' | 'radius'>,
  isWideScreen: boolean
): number {
  const portraitScale = isWideScreen ? 1.0 : 1.38;
  if (item.id === 'sun') return 14.5 * portraitScale;
  if (item.id === 'galaxy') return 42.0 * portraitScale;
  if (item.id === 'saturn') return 9.6 * portraitScale;
  if (item.id === 'jupiter') return 9.4 * portraitScale;
  if (item.id === 'astronaut') return 3.6 * portraitScale;
  if (item.id === 'satellite') return 3.4 * portraitScale;
  if (item.id === 'comet') return 4.6 * portraitScale;
  if (item.id === 'meteor') return 4.8 * portraitScale;
  if (item.id === 'ufo') return 4.0 * portraitScale;
  if (item.id === 'asteroid') return 5.2 * portraitScale;
  return Math.max(3.4, item.radius * 3.4) * portraitScale;
}

export function clampSphericalCamera(
  polar: number,
  distance: number
): { polar: number; distance: number } {
  return {
    polar: Math.min(MAX_CAMERA_POLAR, Math.max(MIN_CAMERA_POLAR, polar)),
    distance: Math.min(MAX_CAMERA_DISTANCE, Math.max(MIN_CAMERA_DISTANCE, distance)),
  };
}

export function dampValue(
  current: number,
  target: number,
  lambda: number,
  dt: number
): number {
  const clampedDt = Math.max(0, Math.min(dt, 0.1));
  return current + (target - current) * (1 - Math.exp(-lambda * clampedDt));
}

/**
 * Computes rubbery claymation squash-and-stretch + joyful vertical hop.
 * Preserves approximate volume (scaleX * scaleY * scaleZ ≈ 1).
 */
export function computeSquashStretch(
  progress: number,
  intensity = 0.24
): { scaleX: number; scaleY: number; scaleZ: number; hopY: number } {
  const p = Math.min(1, Math.max(0, progress));
  if (p <= 0 || p >= 1) {
    return { scaleX: 1, scaleY: 1, scaleZ: 1, hopY: 0 };
  }
  const envelope = Math.sin(p * Math.PI);
  const wobble = Math.sin(p * Math.PI * 3.5) * (1 - p);
  const deltaY = wobble * intensity;
  const scaleY = Math.max(0.72, Math.min(1.32, 1 + deltaY));
  const radialScale = 1 / Math.sqrt(scaleY);
  const hopY = Math.pow(envelope, 0.85) * 0.42;
  return {
    scaleX: radialScale,
    scaleY,
    scaleZ: radialScale,
    hopY,
  };
}

/**
 * Natural cute blinking curve for claymation eyes.
 * Eyes gently blink shut briefly every ~3.6 seconds.
 */
export function computeBlinkScaleY(
  elapsed: number,
  phaseOffset: number,
  happyBoost = 0
): number {
  const period = 3.6;
  const local = ((elapsed + phaseOffset) % period + period) % period;
  const blinkWindow = 0.16;
  if (local < blinkWindow) {
    const t = local / blinkWindow;
    return Math.max(0.12, 1 - Math.sin(t * Math.PI) * 0.88);
  }
  return 1 + Math.max(0, Math.min(0.22, happyBoost * 0.22));
}

export function pickNextQuizTarget(
  items: readonly CelestialItem[],
  previousId: string | null,
  randomFn: () => number = Math.random
): CelestialItem {
  if (items.length === 0) {
    throw new Error('CELESTIAL_DATA cannot be empty');
  }
  if (items.length === 1) {
    return items[0];
  }
  const pool = previousId ? items.filter((item) => item.id !== previousId) : items;
  const idx = Math.floor(Math.min(0.999999, Math.max(0, randomFn())) * pool.length);
  return pool[idx];
}

export function evaluateQuizGuess(
  guessedId: string,
  targetId: string,
  currentStars: number
): { correct: boolean; nextStars: number } {
  const correct = guessedId === targetId;
  return {
    correct,
    nextStars: correct ? currentStars + 1 : currentStars,
  };
}

export function advanceFactIndex(currentIndex: number, totalFacts: number): number {
  if (totalFacts <= 0) return 0;
  return (currentIndex + 1) % totalFacts;
}

export type FocusedTapAction =
  | { type: 'wait-bounce' }
  | { type: 'speak-fact'; factIndex: number; nextFactCursor: number }
  | { type: 'zoom-out' };

export function resolveFocusedTapAction(
  isSpeaking: boolean,
  factCursor: number,
  totalFacts: number
): FocusedTapAction {
  if (isSpeaking) {
    return { type: 'wait-bounce' };
  }
  const safeCursor = Math.max(0, factCursor);
  if (safeCursor < totalFacts) {
    return {
      type: 'speak-fact',
      factIndex: safeCursor,
      nextFactCursor: safeCursor + 1,
    };
  }
  return { type: 'zoom-out' };
}

export function pickCanvasHitId(
  hitIds: readonly string[],
  focusedId: string | null
): string | null {
  if (hitIds.length === 0) return null;
  if (focusedId && hitIds.includes(focusedId)) {
    return focusedId;
  }
  return hitIds[0];
}

export function getAdjacentCelestialId(
  items: readonly CelestialItem[],
  currentId: string | null,
  delta: -1 | 1
): string {
  if (items.length === 0) return 'earth';
  const currentIdx = currentId
    ? items.findIndex((item) => item.id === currentId)
    : -1;
  if (currentIdx === -1) {
    return delta > 0 ? items[0].id : items[items.length - 1].id;
  }
  const nextIdx = (currentIdx + delta + items.length) % items.length;
  return items[nextIdx].id;
}

export function computeCircularOrbitPos(
  radius: number,
  angle: number
): { x: number; y: number; z: number } {
  return {
    x: Math.cos(angle) * radius,
    y: 0,
    z: Math.sin(angle) * radius,
  };
}

export function computeMeteorOrbitPos(angle: number): {
  x: number;
  y: number;
  z: number;
} {
  const semiMajor = 25.0;
  const semiMinor = 15.0;
  const focalOffset = 14.5;
  const xLocal = Math.cos(angle) * semiMajor - focalOffset;
  const zLocal = Math.sin(angle) * semiMinor;
  const tilt = 0.24;
  return {
    x: xLocal,
    y: Math.sin(angle) * 4.2 + Math.cos(angle * 0.5) * 1.1,
    z: zLocal * Math.cos(tilt),
  };
}

export function computeKeplerSpeedFactor(distanceToSun: number): number {
  return 21.0 / Math.max(7.5, distanceToSun);
}

export function splitSentencesForSpeech(text: string): SpeechSegment[] {
  const segments: SpeechSegment[] = [];
  const regex = /[^.!?]+[.!?]*/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const raw = match[0];
    const trimmed = raw.trim();
    if (trimmed) {
      const leadingSpaces = raw.indexOf(trimmed);
      segments.push({
        text: trimmed,
        startOffset: match.index + leadingSpaces,
        length: trimmed.length,
      });
    }
  }
  return segments;
}

export function tokenizeWordsForKaraoke(text: string): KaraokeWordToken[] {
  const tokens: KaraokeWordToken[] = [];
  const regex = /\S+/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    tokens.push({
      word: match[0],
      startOffset: match.index,
      endOffset: match.index + match[0].length,
    });
  }
  return tokens;
}

export function clampSafeGain(gain: number): number {
  if (!Number.isFinite(gain)) return 0;
  return Math.min(MAX_SAFE_AUDIO_GAIN, Math.max(0, gain));
}

export function clampSafeFrequency(freq: number): number {
  if (!Number.isFinite(freq)) return 440;
  return Math.min(MAX_SAFE_AUDIO_FREQ, Math.max(MIN_SAFE_AUDIO_FREQ, freq));
}
