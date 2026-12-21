/**
 * Procedural Web Audio API soundscape & interaction foley.
 * Zero external audio assets; unlocks cleanly on first user gesture for iOS/mobile.
 */

export function createAudioEngine() {
  let ctx = null;
  let masterGain = null;
  let enabled = true;
  let ambienceTimer = null;
  let ambienceStep = 0;
  let lastFootstepAt = 0;

  // Gentle winter music-box progression (F major / D minor pentatonic warmth)
  const AMBIENCE_NOTES = [
    523.25, 659.25, 783.99, 659.25,
    587.33, 698.46, 880.0, 698.46,
    523.25, 659.25, 1046.5, 783.99,
    440.0, 587.33, 659.25, 523.25,
  ];

  function ensureContext() {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    if (!ctx) {
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.value = enabled ? 0.85 : 0.0;
      masterGain.connect(ctx.destination);
    }

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function playTone({
    freq,
    type = 'sine',
    startOffset = 0,
    duration = 0.5,
    peakGain = 0.14,
    attack = 0.012,
  }) {
    const audio = ensureContext();
    if (!audio || !enabled) return;
    const now = audio.currentTime + startOffset;

    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peakGain, now + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.04);
  }

  /**
   * Tactile wooden knock with rising warmth across taps 1, 2, 3.
   */
  function playKnock(tapIndex = 1) {
    const audio = ensureContext();
    if (!audio || !enabled) return;
    const now = audio.currentTime;

    // Low hollow wooden thud
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    const baseFreq = 128 + tapIndex * 18;
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(baseFreq * 1.45, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.52, now + 0.11);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.32, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);

    osc.connect(gain);
    gain.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.19);

    // Subtle brass latch resonance that grows warmer with each knock
    const chimeFreq = 392 + tapIndex * 66;
    playTone({
      freq: chimeFreq,
      type: 'sine',
      startOffset: 0.025,
      duration: 0.28 + tapIndex * 0.08,
      peakGain: 0.035 + tapIndex * 0.02,
      attack: 0.01,
    });
  }

  /**
   * Iron latch release + warm holiday chord swell when the doors swing open.
   */
  function playDoorOpen() {
    const audio = ensureContext();
    if (!audio || !enabled) return;

    // Crisp latch click
    playTone({
      freq: 620,
      type: 'triangle',
      startOffset: 0,
      duration: 0.09,
      peakGain: 0.14,
      attack: 0.004,
    });

    // Warm rising holiday chime chord (C4, E4, G4, B4, C5, G5)
    const chord = [261.63, 329.63, 392.0, 493.88, 523.25, 783.99];
    chord.forEach((freq, idx) => {
      playTone({
        freq,
        type: idx < 3 ? 'triangle' : 'sine',
        startOffset: 0.08 + idx * 0.085,
        duration: 1.55,
        peakGain: idx < 3 ? 0.07 : 0.095,
        attack: 0.04,
      });
    });
  }

  /**
   * Soft snow crunch step, throttled to natural walking cadence.
   */
  function playFootstep() {
    const audio = ensureContext();
    if (!audio || !enabled) return;
    const nowMs = performance.now();
    if (nowMs - lastFootstepAt < 380) return;
    lastFootstepAt = nowMs;

    const duration = 0.085;
    const bufferSize = Math.floor(audio.sampleRate * duration);
    const buffer = audio.createBuffer(1, bufferSize, audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const env = Math.sin((i / bufferSize) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env * 0.35;
    }

    const noise = audio.createBufferSource();
    noise.buffer = buffer;

    const filter = audio.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1150 + Math.random() * 350;
    filter.Q.value = 1.4;

    const gain = audio.createGain();
    gain.gain.value = 0.075;

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);
    noise.start();
  }

  /**
   * Friendly two-note villager greeting chime.
   */
  function playVillagerChime() {
    playTone({
      freq: 523.25,
      type: 'sine',
      startOffset: 0,
      duration: 0.35,
      peakGain: 0.09,
    });
    playTone({
      freq: 659.25,
      type: 'sine',
      startOffset: 0.09,
      duration: 0.45,
      peakGain: 0.1,
    });
  }

  /**
   * Magical music-box arpeggio when a gift box opens.
   */
  function playGiftOpen() {
    const sparkle = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    sparkle.forEach((freq, idx) => {
      playTone({
        freq,
        type: 'sine',
        startOffset: idx * 0.065,
        duration: 0.85,
        peakGain: 0.085,
        attack: 0.008,
      });
    });
  }

  /**
   * Comedic wooden baseball bat bonk + cartoon dizzy chime for Ross.
   */
  function playBatHit() {
    const audio = ensureContext();
    if (!audio || !enabled) return;
    const now = audio.currentTime;

    // Crisp wooden bat crack
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(92, now + 0.12);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.38, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);

    osc.connect(gain);
    gain.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.18);

    // Cartoon dizzy wobble notes
    const dizzy = [740, 587.33, 659.25, 523.25];
    dizzy.forEach((freq, idx) => {
      playTone({
        freq,
        type: 'sine',
        startOffset: 0.09 + idx * 0.065,
        duration: 0.24,
        peakGain: 0.075,
        attack: 0.008,
      });
    });
  }

  function startAmbience() {
    if (ambienceTimer) return;
    ambienceTimer = window.setInterval(() => {
      if (!enabled || !ctx || ctx.state !== 'running') return;
      const freq = AMBIENCE_NOTES[ambienceStep % AMBIENCE_NOTES.length];
      ambienceStep += 1;
      playTone({
        freq,
        type: 'sine',
        startOffset: 0,
        duration: 1.6,
        peakGain: 0.022,
        attack: 0.05,
      });
    }, 1150);
  }

  function stopAmbience() {
    if (ambienceTimer) {
      window.clearInterval(ambienceTimer);
      ambienceTimer = null;
    }
  }

  function setEnabled(nextEnabled) {
    enabled = Boolean(nextEnabled);
    if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(enabled ? 0.85 : 0.0, ctx.currentTime, 0.06);
    }
    if (enabled) {
      ensureContext();
      startAmbience();
    } else {
      stopAmbience();
    }
  }

  return {
    unlock: ensureContext,
    playKnock,
    playDoorOpen,
    playFootstep,
    playVillagerChime,
    playGiftOpen,
    playBatHit,
    startAmbience,
    setEnabled,
    dispose() {
      stopAmbience();
      if (ctx) {
        ctx.close().catch(() => {});
        ctx = null;
      }
    },
  };
}
