import test from 'node:test';
import assert from 'node:assert/strict';
import { CELESTIAL_DATA } from '../data/celestialData';
import {
  advanceFactIndex,
  clampSafeFrequency,
  clampSafeGain,
  clampSphericalCamera,
  computeBlinkScaleY,
  computeCircularOrbitPos,
  computeFocusDistance,
  computeKeplerSpeedFactor,
  computeMeteorOrbitPos,
  computeSquashStretch,
  dampValue,
  evaluateQuizGuess,
  getAdjacentCelestialId,
  MAX_SAFE_AUDIO_FREQ,
  MAX_SAFE_AUDIO_GAIN,
  MIN_CAMERA_DISTANCE,
  MIN_SAFE_AUDIO_FREQ,
  pickCanvasHitId,
  pickNextQuizTarget,
  resolveFocusedTapAction,
  resolveInitialGameState,
  splitSentencesForSpeech,
  tokenizeWordsForKaraoke,
} from './gameLogic';

test('resolveInitialGameState respects autostart query parameter', () => {
  assert.equal(resolveInitialGameState(''), 'title');
  assert.equal(resolveInitialGameState('?foo=bar'), 'title');
  assert.equal(resolveInitialGameState('?autostart=1'), 'playing');
});

test('computeFocusDistance scales properly for wide vs narrow screens', () => {
  const earth = CELESTIAL_DATA.find((c) => c.id === 'earth')!;
  const astro = CELESTIAL_DATA.find((c) => c.id === 'astronaut')!;
  const wideEarth = computeFocusDistance(earth, true);
  const portraitEarth = computeFocusDistance(earth, false);
  assert.ok(portraitEarth > wideEarth);
  assert.equal(computeFocusDistance(astro, true), 3.6);
});

test('clampSphericalCamera keeps polar and distance within safe bounds', () => {
  const clamped = clampSphericalCamera(0.01, 0.5);
  assert.equal(clamped.polar, 0.25);
  assert.equal(clamped.distance, MIN_CAMERA_DISTANCE);

  const high = clampSphericalCamera(10, 500);
  assert.ok(high.polar < Math.PI);
  assert.equal(high.distance, 155);
});

test('dampValue approaches target monotonically', () => {
  const next = dampValue(0, 10, 5, 0.016);
  assert.ok(next > 0 && next < 10);
});

test('computeSquashStretch preserves clay volume and returns rest scale at ends', () => {
  const start = computeSquashStretch(0);
  assert.equal(start.scaleY, 1);
  assert.equal(start.hopY, 0);

  const mid = computeSquashStretch(0.25, 0.25);
  assert.ok(mid.hopY > 0);
  assert.ok(Math.abs(mid.scaleX * mid.scaleY * mid.scaleZ - 1) < 1e-6);

  const end = computeSquashStretch(1);
  assert.equal(end.scaleY, 1);
  assert.equal(end.hopY, 0);
});

test('computeBlinkScaleY dips briefly during blink window and opens otherwise', () => {
  const blinking = computeBlinkScaleY(0.08, 0);
  assert.ok(blinking < 0.5);
  const open = computeBlinkScaleY(1.2, 0, 0.5);
  assert.ok(open > 1.0);
});

test('pickNextQuizTarget avoids repeating immediate previous target', () => {
  for (let i = 0; i < 10; i++) {
    const next = pickNextQuizTarget(CELESTIAL_DATA, 'earth', () => i / 10);
    assert.notEqual(next.id, 'earth');
  }
});

test('evaluateQuizGuess increments stars only on exact match', () => {
  assert.deepEqual(evaluateQuizGuess('mars', 'mars', 3), {
    correct: true,
    nextStars: 4,
  });
  assert.deepEqual(evaluateQuizGuess('venus', 'mars', 3), {
    correct: false,
    nextStars: 3,
  });
});

test('advanceFactIndex wraps cleanly across fact count', () => {
  assert.equal(advanceFactIndex(0, 3), 1);
  assert.equal(advanceFactIndex(2, 3), 0);
  assert.equal(advanceFactIndex(0, 0), 0);
});

test('resolveFocusedTapAction waits while speaking, steps through facts, then zooms out', () => {
  assert.deepEqual(resolveFocusedTapAction(true, 0, 3), {
    type: 'wait-bounce',
  });
  assert.deepEqual(resolveFocusedTapAction(false, 0, 3), {
    type: 'speak-fact',
    factIndex: 0,
    nextFactCursor: 1,
  });
  assert.deepEqual(resolveFocusedTapAction(false, 1, 3), {
    type: 'speak-fact',
    factIndex: 1,
    nextFactCursor: 2,
  });
  assert.deepEqual(resolveFocusedTapAction(false, 2, 3), {
    type: 'speak-fact',
    factIndex: 2,
    nextFactCursor: 3,
  });
  assert.deepEqual(resolveFocusedTapAction(false, 3, 3), {
    type: 'zoom-out',
  });
  assert.deepEqual(resolveFocusedTapAction(false, 0, 0), {
    type: 'zoom-out',
  });
});

test('all 18 celestial items step through every fact and always resolve to zoom-out afterward', () => {
  assert.equal(CELESTIAL_DATA.length, 18);
  for (const item of CELESTIAL_DATA) {
    let cursor = 0;
    for (let i = 0; i < item.facts.length; i++) {
      const step = resolveFocusedTapAction(false, cursor, item.facts.length);
      assert.equal(step.type, 'speak-fact');
      if (step.type === 'speak-fact') {
        assert.equal(step.factIndex, i);
        cursor = step.nextFactCursor;
      }
    }
    assert.deepEqual(resolveFocusedTapAction(false, cursor, item.facts.length), {
      type: 'zoom-out',
    });
  }
});

test('pickCanvasHitId prefers focused object when overlapping hits exist', () => {
  assert.equal(pickCanvasHitId([], 'sun'), null);
  assert.equal(pickCanvasHitId(['mercury', 'sun'], 'sun'), 'sun');
  assert.equal(pickCanvasHitId(['mars', 'jupiter'], 'sun'), 'mars');
  assert.equal(pickCanvasHitId(['earth', 'moon'], null), 'earth');
});

test('getAdjacentCelestialId steps forward and backward with wrap-around', () => {
  assert.equal(getAdjacentCelestialId(CELESTIAL_DATA, 'sun', 1), 'mercury');
  assert.equal(getAdjacentCelestialId(CELESTIAL_DATA, 'sun', -1), 'galaxy');
  assert.equal(getAdjacentCelestialId(CELESTIAL_DATA, 'galaxy', 1), 'sun');
});

test('orbital math and Kepler factor behave predictably', () => {
  const p = computeCircularOrbitPos(10, 0);
  assert.equal(p.x, 10);
  assert.equal(p.z, 0);

  const meteor = computeMeteorOrbitPos(0);
  assert.ok(Number.isFinite(meteor.x) && Number.isFinite(meteor.y) && Number.isFinite(meteor.z));

  assert.ok(computeKeplerSpeedFactor(8) > computeKeplerSpeedFactor(30));
});

test('karaoke sentence and word splitters preserve accurate character offsets', () => {
  const text = 'Halo Bumi! Apa kabar?';
  const segments = splitSentencesForSpeech(text);
  assert.equal(segments.length, 2);
  assert.equal(segments[0].text, 'Halo Bumi!');
  assert.equal(segments[1].text, 'Apa kabar?');

  const words = tokenizeWordsForKaraoke(text);
  assert.equal(words.length, 4);
  assert.equal(text.slice(words[1].startOffset, words[1].endOffset), 'Bumi!');
});

test('toddler ear-safety audio clamps gain and frequency', () => {
  assert.equal(clampSafeGain(0.9), MAX_SAFE_AUDIO_GAIN);
  assert.equal(clampSafeGain(-1), 0);
  assert.equal(clampSafeFrequency(40), MIN_SAFE_AUDIO_FREQ);
  assert.equal(clampSafeFrequency(8000), MAX_SAFE_AUDIO_FREQ);
});
