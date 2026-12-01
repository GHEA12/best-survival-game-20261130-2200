// Lanternwood — sound, synthesized live with WebAudio. No audio files, no
// network: every effect is a short oscillator or noise burst, and the night
// carries a low wind bed.
export function createAudio() {
  return { ctx: null, muted: false, windNodes: null };
}

export function unlockAudio(audio) {
  if (audio.ctx) {
    if (audio.ctx.state === 'suspended') audio.ctx.resume();
    return;
  }
  try {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    audio.ctx = new Ctor();
  } catch {
    audio.ctx = null;
  }
}

function tone(audio, freq, dur, type, vol, slideTo) {
  if (!audio.ctx || audio.muted) return;
  const t0 = audio.ctx.currentTime;
  const osc = audio.ctx.createOscillator();
  const gain = audio.ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain);
  gain.connect(audio.ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noiseBurst(audio, dur, vol, lowpass) {
  if (!audio.ctx || audio.muted) return;
  const t0 = audio.ctx.currentTime;
  const len = Math.floor(audio.ctx.sampleRate * dur);
  const buffer = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = audio.ctx.createBufferSource();
  src.buffer = buffer;
  const filter = audio.ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const gain = audio.ctx.createGain();
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(audio.ctx.destination);
  src.start(t0);
}

export const sfx = {
  chop(audio) { tone(audio, 180, 0.09, 'square', 0.16, 90); noiseBurst(audio, 0.06, 0.1, 900); },
  pickup(audio) { tone(audio, 620, 0.1, 'sine', 0.18, 940); },
  craft(audio) { tone(audio, 440, 0.12, 'triangle', 0.2, 660); tone(audio, 660, 0.16, 'triangle', 0.16, 880); },
  eat(audio) { tone(audio, 300, 0.08, 'sine', 0.2, 420); },
  hurt(audio) { tone(audio, 140, 0.22, 'sawtooth', 0.22, 70); },
  wolfHit(audio) { noiseBurst(audio, 0.14, 0.22, 1400); tone(audio, 220, 0.12, 'square', 0.12, 110); },
  howl(audio) { tone(audio, 520, 0.9, 'sine', 0.07, 780); tone(audio, 780, 0.7, 'sine', 0.04, 1040); },
  fire(audio) { noiseBurst(audio, 0.3, 0.06, 500); },
  win(audio) { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(audio, f, 0.25, 'triangle', 0.2), i * 140)); },
  lose(audio) { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(audio, f, 0.3, 'triangle', 0.18), i * 160)); },
};

export function startWind(audio, on) {
  if (!audio.ctx) return;
  if (on && !audio.windNodes) {
    const len = audio.ctx.sampleRate * 2;
    const buffer = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = audio.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = audio.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    const gain = audio.ctx.createGain();
    gain.gain.value = 0.035;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(audio.ctx.destination);
    src.start();
    audio.windNodes = { src, gain };
  } else if (!on && audio.windNodes) {
    audio.windNodes.src.stop();
    audio.windNodes = null;
  }
}
