// HUD helpers: speech bubbles with spoken narration, stars, toasts, the action button.
import { say, sfx, setMuted, isMuted, unlock } from './audio.js';

const $ = (id) => document.getElementById(id);
const bubble = $('bubble'), who = $('who'), line = $('line'), choices = $('choices');
const act = $('act'), starsEl = $('stars'), toastEl = $('toast'), muteBtn = $('mute');

let saved = { stars: 0, done: {} };
try { saved = { ...saved, ...JSON.parse(localStorage.getItem('npole-save') || '{}') }; } catch { /* no storage */ }
export const progress = saved;
export function persist() {
  try { localStorage.setItem('npole-save', JSON.stringify(progress)); } catch { /* ignore */ }
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/**
 * Show a line of dialogue and read it aloud. `text` may contain <b> for emphasis
 * (our own strings only). Returns a promise for the label of the chosen button,
 * or resolves at once when there are no choices.
 */
// Your elf can have any name: lines are written with "Pip" and swapped here.
const named = (s) => String(s).replace(/\bPip\b/g, progress.elfName || 'Pip');
export function talk(name, text, options = []) {
  text = named(text);
  const raw = options;
  options = options.map(named);
  who.textContent = name ? named(name) + ':' : '';
  line.innerHTML = text;
  choices.innerHTML = options.map((o, i) => `<button data-i="${i}"${o === "Ask anything!" ? " data-ask" : ""}>${esc(o)}</button>`).join("");
  bubble.classList.add('on');
  say((name ? name + ' says: ' : '') + text);
  if (!options.length) return Promise.resolve(null);
  return new Promise((resolve) => {
    choices.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
      unlock();
      sfx.pop();
      resolve(raw[+b.dataset.i]);
    }, { once: true }));
    choices.querySelector('button').focus({ preventScroll: true });
  });
}

export function hideTalk() {
  bubble.classList.remove('on');
  choices.innerHTML = '';
}

export function setPlace(text) { $('place').textContent = text; }
export function setHint(text) { $('hint').textContent = text; }

let actFn = null;
export function setAction(label, fn) {
  actFn = fn;
  act.hidden = !label;
  if (label) act.textContent = label;
}
act.addEventListener('click', () => { unlock(); actFn?.(); });
export const runAction = () => actFn?.();
export const hasAction = () => !!actFn;

export function showPad(on) { $('pad').hidden = !on; }

export function addStars(n = 1) {
  progress.stars += n;
  persist();
  renderStars();
  starsEl.classList.add('bump');
  setTimeout(() => starsEl.classList.remove('bump'), 250);
  sfx.star();
}
export function renderStars() { starsEl.textContent = `★ ${progress.stars}`; }

let toastTimer = 0;
export function toast(text, ms = 1600) {
  toastEl.textContent = named(text);
  toastEl.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('on'), ms);
}

function renderMute() {
  muteBtn.innerHTML = `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#3a2418" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="#3a2418"/>${isMuted() ? '<path d="M17 9l5 6M22 9l-5 6"/>' : '<path d="M17 8.5a5 5 0 0 1 0 7M19.5 6a8.5 8.5 0 0 1 0 12"/>'}</svg>`;
  muteBtn.setAttribute('aria-pressed', String(isMuted()));
}
muteBtn.addEventListener('click', () => { unlock(); setMuted(!isMuted()); renderMute(); });
renderMute();
renderStars();
