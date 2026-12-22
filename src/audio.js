// Sound: synthesized sleigh-bell effects, a soft music-box carol, and spoken
// narration so children who are still learning to read can play alone.
import { isNative, nativeSay, nativeHush } from './native.js';

let ctx = null, master = null, musicGain = null, musicTimer = null;
const state = { muted: false, voice: true };
try {
  const saved = JSON.parse(localStorage.getItem('npole-audio') || '{}');
  Object.assign(state, saved);
} catch { /* storage unavailable */ }

function save() {
  try { localStorage.setItem('npole-audio', JSON.stringify(state)); } catch { /* ignore */ }
}

/** Must be called from a click or key press: browsers only allow audio after one. */
export function unlock() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = state.muted ? 0 : 0.8;
    master.connect(ctx.destination);
    musicGain = ctx.createGain();
    musicGain.gain.value = 0.18;
    musicGain.connect(master);
  }
  if (ctx.state === 'suspended') ctx.resume();
}

function tone(freq, when, dur, { type = 'sine', vol = 0.3, dest = master } = {}) {
  if (!ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0, when);
  g.gain.linearRampToValueAtTime(vol, when + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
  o.connect(g).connect(dest);
  o.start(when);
  o.stop(when + dur + 0.05);
}

/** A short burst of filtered noise that sweeps from one pitch to another. */
let noiseBuf = null;
function noise(dur, from, to, vol) {
  if (!ctx) return;
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t = ctx.currentTime, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = noiseBuf;
  f.type = 'bandpass'; f.Q.value = 1.2;
  f.frequency.setValueAtTime(from, t);
  f.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(master);
  src.start(t);
  src.stop(t + dur + 0.05);
}

/** A bell: a fundamental plus bright inharmonic partials. */
function bell(freq, when, vol = 0.25, dest = master) {
  tone(freq, when, 1.2, { vol, dest });
  tone(freq * 2.76, when, 0.5, { vol: vol * 0.35, dest });
  tone(freq * 5.4, when, 0.25, { vol: vol * 0.15, dest });
}

export const sfx = {
  step() { if (ctx) tone(180 + Math.random() * 40, ctx.currentTime, 0.08, { type: 'triangle', vol: 0.05 }); },
  pop() { if (ctx) { const t = ctx.currentTime; tone(520, t, 0.12, { type: 'triangle', vol: 0.25 }); tone(780, t + 0.05, 0.15, { type: 'triangle', vol: 0.2 }); } },
  good() { if (ctx) { const t = ctx.currentTime; [784, 988, 1175].forEach((f, i) => bell(f, t + i * 0.08, 0.2)); } },
  oops() { if (ctx) { const t = ctx.currentTime; tone(300, t, 0.18, { type: 'sine', vol: 0.18 }); tone(240, t + 0.12, 0.22, { type: 'sine', vol: 0.15 }); } },
  star() { if (ctx) { const t = ctx.currentTime; [523, 659, 784, 1047, 1319].forEach((f, i) => bell(f, t + i * 0.09, 0.22)); } },
  whoosh() { noise(0.25, 900, 2600, 0.18); },
  splat() { if (ctx) { tone(120, ctx.currentTime, 0.16, { type: 'sine', vol: 0.3 }); noise(0.18, 1400, 500, 0.22); } },
  jingle() {
    if (!ctx) return;
    const t = ctx.currentTime;
    for (let i = 0; i < 10; i++) tone(2400 + Math.random() * 1600, t + i * 0.035 + Math.random() * 0.02, 0.12, { type: 'square', vol: 0.03 });
  }
};

// Jingle Bells chorus (public domain), as [note, beats].
const N = { C5: 523.3, D5: 587.3, E5: 659.3, F5: 698.5, G5: 784, A4: 440, B4: 493.9, G4: 392 };
const SONG = [
  ['E5', 1], ['E5', 1], ['E5', 2], ['E5', 1], ['E5', 1], ['E5', 2],
  ['E5', 1], ['G5', 1], ['C5', 1.5], ['D5', 0.5], ['E5', 4],
  ['F5', 1], ['F5', 1], ['F5', 1.5], ['F5', 0.5], ['F5', 1], ['E5', 1], ['E5', 1], ['E5', 0.5], ['E5', 0.5],
  ['E5', 1], ['D5', 1], ['D5', 1], ['E5', 1], ['D5', 2], ['G5', 2],
  ['E5', 1], ['E5', 1], ['E5', 2], ['E5', 1], ['E5', 1], ['E5', 2],
  ['E5', 1], ['G5', 1], ['C5', 1.5], ['D5', 0.5], ['E5', 4],
  ['F5', 1], ['F5', 1], ['F5', 1.5], ['F5', 0.5], ['F5', 1], ['E5', 1], ['E5', 1], ['E5', 0.5], ['E5', 0.5],
  ['G5', 1], ['G5', 1], ['F5', 1], ['D5', 1], ['C5', 4], [null, 4]
];

export function startMusic() {
  if (!ctx || musicTimer) return;
  const beat = 0.32;
  let next = ctx.currentTime + 0.2, i = 0;
  const schedule = () => {
    while (next < ctx.currentTime + 1.5) {
      const [n, b] = SONG[i];
      if (n) bell(N[n], next, 0.22, musicGain);
      next += b * beat;
      i = (i + 1) % SONG.length;
    }
  };
  schedule();
  musicTimer = setInterval(schedule, 400);
}

export function setMuted(m) {
  state.muted = m;
  save();
  if (master) master.gain.value = m ? 0 : 0.8;
  if (m) hush();
}
function hush() {
  if (isNative) nativeHush();
  else window.speechSynthesis?.cancel();
}

// Go quiet when the app or tab is in the background, and pick up again after.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hush(); ctx?.suspend(); }
  else ctx?.resume();
});
export const isMuted = () => state.muted;

let voice = null;
function pickVoice() {
  const vs = window.speechSynthesis?.getVoices() || [];
  voice = vs.find((v) => /en-US/.test(v.lang) && /(Aria|Jenny|Samantha|Google US|Zira)/i.test(v.name))
    || vs.find((v) => /^en/.test(v.lang)) || null;
}
if (window.speechSynthesis) {
  pickVoice();
  speechSynthesis.addEventListener?.('voiceschanged', pickVoice);
}

/** Read a line aloud in a warm, slightly higher voice. Markup is stripped. */
export function say(text) {
  if (state.muted || !state.voice) return;
  const plain = text.replace(/<[^>]+>/g, '');
  if (isNative) return nativeSay(plain);
  if (!window.speechSynthesis) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(plain);
  if (voice) u.voice = voice;
  u.rate = 0.95;
  u.pitch = 1.15;
  speechSynthesis.speak(u);
}
