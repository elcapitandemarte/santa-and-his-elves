// Toy Workshop station: a sorting puzzle. Toys and presents ride a conveyor belt
// and the player sorts each one into the right crate. Three rounds get harder:
//   1. Sort toys by kind (vehicles, stuffed animals, music)
//   2. Sort presents by house number: even or odd
//   3. Sort presents by the answer to the math fact on their tag
// Number sizes and math facts scale with the grade the player picks (2nd to 5th).
import * as THREE from 'three';
import { clay, mesh, put, ball, capsule, cone, box, cyl, ring, eye, palette as P } from './clay.js';
import { makeElf, animate, cheer } from './characters.js';
import { present } from './village.js';
import { talk, hideTalk, toast, addStars, setPlace, setHint, setAction, showPad, progress, persist } from './ui.js';
import { sfx, say } from './audio.js';

// ---------- Toy models (base at y = 0) ----------
const g = () => new THREE.Group();
const gold = () => clay(P.gold, { metalness: 0.5, roughness: 0.35 });
const TOY_MODELS = {
  train() {
    const t = g();
    t.add(mesh(box(1.4, 0.7, 0.8), clay(P.red), 0, 0.6, 0));
    t.add(mesh(box(0.6, 0.7, 0.86), clay(P.blue), -0.42, 1.3, 0));
    t.add(mesh(cyl(0.13, 0.17, 0.55), clay('#2a1a14'), 0.42, 1.2, 0));
    for (const [x, z] of [[-0.45, 0.42], [0.45, 0.42], [-0.45, -0.42], [0.45, -0.42]]) put(t, mesh(cyl(0.24, 0.24, 0.1), clay(P.gold), x, 0.25, z)).rotation.x = Math.PI / 2;
    return t;
  },
  rocket() {
    const t = g();
    t.add(mesh(capsule(0.4, 0.9), clay('#fbfbff'), 0, 1.05, 0));
    t.add(mesh(cone(0.4, 0.6), clay(P.red), 0, 2.05, 0));
    for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3; put(t, mesh(box(0.08, 0.55, 0.45), clay(P.blue), Math.sin(a) * 0.45, 0.4, Math.cos(a) * 0.45)).rotation.y = a; }
    t.add(mesh(ring(0.16, 0.05), clay(P.gold), 0, 1.3, 0.4));
    return t;
  },
  car() {
    const t = g();
    t.add(mesh(box(1.5, 0.5, 0.85), clay(P.blue), 0, 0.5, 0));
    t.add(mesh(box(0.8, 0.45, 0.8), clay('#7fd0ff'), -0.1, 0.95, 0));
    for (const [x, z] of [[-0.5, 0.45], [0.5, 0.45], [-0.5, -0.45], [0.5, -0.45]]) put(t, mesh(cyl(0.22, 0.22, 0.12), clay('#2a1a14'), x, 0.24, z)).rotation.x = Math.PI / 2;
    return t;
  },
  teddy() {
    const t = g();
    put(t, mesh(ball(0.55), clay('#b07a4a'), 0, 0.6, 0)).scale.set(1, 1.05, 0.9);
    t.add(mesh(ball(0.42), clay('#b07a4a'), 0, 1.45, 0));
    put(t, mesh(ball(0.17), clay(P.fawn), 0, 1.38, 0.33)).scale.set(1.2, 0.9, 0.8);
    t.add(mesh(ball(0.06), clay('#2a1a14'), 0, 1.44, 0.47));
    t.add(eye(-0.14, 1.55, 0.35, 0.05), eye(0.14, 1.55, 0.35, 0.05));
    for (const s of [-1, 1]) put(t, mesh(ball(0.16), clay('#b07a4a'), s * 0.32, 1.8, -0.02)).scale.z = 0.6;
    return t;
  },
  bunny() {
    const t = g();
    put(t, mesh(ball(0.5), clay('#f4eef8'), 0, 0.55, 0)).scale.set(1, 1.05, 0.9);
    t.add(mesh(ball(0.38), clay('#f4eef8'), 0, 1.3, 0));
    t.add(eye(-0.13, 1.38, 0.32, 0.05), eye(0.13, 1.38, 0.32, 0.05));
    t.add(mesh(ball(0.06), clay(P.pink), 0, 1.27, 0.37));
    for (const s of [-1, 1]) {
      put(t, mesh(capsule(0.1, 0.55), clay('#f4eef8'), s * 0.16, 1.9, 0)).rotation.z = s * -0.15;
      put(t, mesh(capsule(0.05, 0.4), clay(P.pink), s * 0.16, 1.9, 0.06)).rotation.z = s * -0.15;
    }
    return t;
  },
  penguin() {
    const t = g();
    put(t, mesh(ball(0.55), clay('#24304a'), 0, 0.75, 0)).scale.set(1, 1.3, 0.95);
    put(t, mesh(ball(0.42), clay('#fbfbff'), 0, 0.7, 0.2)).scale.set(1, 1.3, 0.7);
    t.add(eye(-0.14, 1.25, 0.4, 0.05), eye(0.14, 1.25, 0.4, 0.05));
    put(t, mesh(cone(0.1, 0.25), clay('#ff8a2a'), 0, 1.12, 0.52)).rotation.x = Math.PI / 2;
    for (const s of [-1, 1]) put(t, mesh(ball(0.14), clay('#ff8a2a'), s * 0.2, 0.06, 0.2)).scale.set(1, 0.4, 1.5);
    return t;
  },
  drum() {
    const t = g();
    t.add(mesh(cyl(0.6, 0.6, 0.8), clay(P.red), 0, 0.4, 0));
    for (const y of [0.05, 0.75]) put(t, mesh(ring(0.6, 0.06), clay(P.gold), 0, y, 0)).rotation.x = Math.PI / 2;
    t.add(mesh(cyl(0.56, 0.56, 0.04), clay(P.cream), 0, 0.82, 0));
    for (const s of [-1, 1]) {
      put(t, mesh(capsule(0.04, 0.7), clay('#c98a4b'), s * 0.25, 1.15, 0)).rotation.z = s * 0.6;
      t.add(mesh(ball(0.08), clay(P.cream), s * 0.47, 1.45, 0));
    }
    return t;
  },
  bell() {
    const t = g();
    t.add(mesh(cone(0.6, 1.0, 28), gold(), 0, 0.75, 0));
    t.add(mesh(ball(0.15), gold(), 0, 0.2, 0));
    t.add(mesh(ring(0.18, 0.05), gold(), 0, 1.35, 0));
    for (const s of [-1, 1]) put(t, mesh(ball(0.18), clay(P.red), s * 0.2, 1.3, 0.1)).scale.set(1.2, 0.6, 0.6);
    return t;
  },
  horn() {
    const t = g();
    put(t, mesh(cyl(0.06, 0.06, 1.2), gold(), 0, 0.9, 0)).rotation.z = Math.PI / 2;
    put(t, mesh(cone(0.4, 0.6, 28), gold(), 0.85, 0.9, 0)).rotation.z = Math.PI / 2;
    for (const x of [-0.2, 0, 0.2]) t.add(mesh(cyl(0.05, 0.05, 0.3), clay(P.cream), x, 1.1, 0));
    t.add(mesh(box(0.9, 0.12, 0.3), clay(P.red), 0, 0.3, 0));
    t.add(mesh(cyl(0.05, 0.05, 0.6), gold(), 0, 0.6, 0));
    return t;
  }
};
const KINDS = [
  { label: 'Vehicles', toys: [['train', 'toy train'], ['rocket', 'rocket ship'], ['car', 'race car']], why: 'it goes places' },
  { label: 'Stuffed animals', toys: [['teddy', 'teddy bear'], ['bunny', 'bunny'], ['penguin', 'penguin']], why: "it's soft and cuddly" },
  { label: 'Music', toys: [['drum', 'drum'], ['bell', 'jingle bell'], ['horn', 'horn']], why: 'it makes music' }
];

// ---------- Rounds ----------
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; };

function kindsRound() {
  const items = KINDS.flatMap((k, i) => shuffle([...k.toys]).slice(0, 2).map(([id, name]) => ({ model: id, name, answer: i })));
  return {
    title: 'Sort the toys',
    intro: 'Toys are coming down the belt! Put each one in the right crate: <b>Vehicles</b>, <b>Stuffed animals</b> or <b>Music</b>.',
    bins: KINDS.map((k) => k.label),
    items: shuffle(items).map((it) => ({ ...it, speak: `A ${it.name}!` })),
    hint: (it) => `A ${it.name} goes in <b>${KINDS[it.answer].label}</b>, because ${KINDS[it.answer].why}.`
  };
}

function evenOddRound(grade) {
  const [lo, hi] = grade <= 2 ? [10, 99] : grade === 3 ? [100, 999] : [1000, 9999];
  const items = [];
  for (let i = 0; i < 6; i++) {
    let n = rnd(lo, hi);
    if ((n % 2) !== (i % 2)) n = n === hi ? n - 1 : n + 1; // three even, three odd
    items.push({ tag: String(n), answer: n % 2, speak: String(n) });
  }
  return {
    title: 'Even or odd street',
    intro: 'These presents go to houses on <b>Even Street</b> or <b>Odd Street</b>. Look at the house number on each tag!',
    bins: ['Even Street', 'Odd Street'],
    items: shuffle(items),
    hint: (it) => { const d = +it.tag.at(-1); return `Look at the last digit, <b>${d}</b>. ${d} is ${d % 2 ? 'odd' : 'even'}, so it goes on <b>${d % 2 ? 'Odd' : 'Even'} Street</b>.`; }
  };
}

function mathRound(grade) {
  // Three answer crates, two facts per answer.
  const facts = new Map();
  const add = (ans, text, speak) => {
    if (!facts.has(ans)) facts.set(ans, []);
    if (!facts.get(ans).some((f) => f.text === text)) facts.get(ans).push({ text, speak });
  };
  if (grade <= 2) {
    for (let a = 2; a <= 12; a++) for (let b = 2; b <= 12; b++) if (a + b >= 11 && a + b <= 20) add(a + b, `${a} + ${b}`, `${a} plus ${b}`);
  } else if (grade === 3) {
    for (const a of [2, 5, 10]) for (let b = 2; b <= 10; b++) { add(a * b, `${a} × ${b}`, `${a} times ${b}`); add(a * b, `${b} × ${a}`, `${b} times ${a}`); }
  } else if (grade === 4) {
    for (let a = 3; a <= 9; a++) for (let b = 3; b <= 9; b++) add(a * b, `${a} × ${b}`, `${a} times ${b}`);
  } else {
    for (let q = 4; q <= 9; q++) for (let d = 3; d <= 9; d++) add(q, `${q * d} ÷ ${d}`, `${q * d} divided by ${d}`);
  }
  const usable = [...facts.entries()].filter(([, f]) => f.length >= 2);
  const picks = shuffle(usable).slice(0, 3).sort((a, b) => a[0] - b[0]);
  const items = picks.flatMap(([ans, f], i) => shuffle([...f]).slice(0, 2).map((x) => ({ tag: x.text, speak: x.speak, answer: i, value: ans })));
  return {
    title: 'Math tag match',
    intro: 'Each present has a math problem on its tag. Solve it, then put the present in the crate with the <b>answer</b>!',
    bins: picks.map(([ans]) => String(ans)),
    items: shuffle(items),
    hint: (it) => `${it.speak} equals <b>${it.value}</b>. Try that crate!`
  };
}

// ---------- Canvas labels ----------
function labelTexture(text, { w = 512, h = 192, bg = P.cream, ink = '#3a2418', border = P.red, size = 84 } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d');
  x.fillStyle = bg;
  x.beginPath(); x.roundRect(8, 8, w - 16, h - 16, Math.min(44, h / 2 - 8)); x.fill();
  x.lineWidth = 12; x.strokeStyle = border; x.stroke();
  x.fillStyle = ink;
  x.textAlign = 'center'; x.textBaseline = 'middle';
  let s = size;
  do { x.font = `800 ${s}px "Baloo 2", system-ui, sans-serif`; s -= 4; } while (x.measureText(text).width > w - 60 && s > 20);
  x.fillText(text, w / 2, h / 2 + 6);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Grey rubber belt with slats, scrolled to show movement.
function beltTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 32;
  const x = c.getContext('2d');
  x.fillStyle = '#4a4a58'; x.fillRect(0, 0, 128, 32);
  x.fillStyle = '#5c5c6c';
  for (let i = 0; i < 128; i += 16) x.fillRect(i, 0, 8, 32);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(10, 1);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const PRAISE = ['Perfect!', 'Great job!', 'Yes!', 'Super!', 'Nice sorting!', 'You got it!'];
const PAPER = [[P.blue, P.gold], [P.pink, P.cream], [P.green, P.red], [P.red, P.gold], ['#8a5ec8', P.cream]];
const CRATE_COLORS = [P.red, P.green, P.blue];

export function createWorkshop({ reduce }) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#5a2e24');
  const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.1, 100);

  scene.add(new THREE.HemisphereLight('#ffe2c0', '#5a3020', 1.2));
  const key = new THREE.DirectionalLight('#ffd9a8', 2.2);
  key.position.set(3, 8, 6);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7 });
  scene.add(key);
  const lamp = new THREE.PointLight('#ffb35c', 12, 12);
  lamp.position.set(0, 4, 1);
  scene.add(lamp);

  // Room: floor, back wall with shelves of wrapped presents.
  const floor = mesh(new THREE.PlaneGeometry(40, 40), clay('#8a5a3a'), 0, -1.2, 0);
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
  scene.add(mesh(box(20, 10, 0.4, 0.005), clay('#c9563f'), 0, 3.5, -5));
  for (const y of [2.2, 3.8]) {
    scene.add(mesh(box(10, 0.15, 0.9), clay('#6b4326'), 0, y, -4.4));
    for (let i = 0; i < 8; i++) {
      const [a, b] = PAPER[(i + (y > 3 ? 2 : 0)) % PAPER.length];
      const pr = present(a, b, 0.45 + (i % 2) * 0.12);
      pr.position.set(-4.4 + i * 1.25, y + 0.08, -4.4);
      pr.rotation.y = i;
      scene.add(pr);
    }
  }
  // Platform for the crates, and the conveyor belt in front.
  scene.add(mesh(box(9, 0.35, 2.4), clay('#a06a3e'), 0, -0.18, -1.6));
  const beltTex = beltTexture();
  const beltTop = new THREE.MeshStandardMaterial({ map: beltTex, roughness: 0.75 });
  const side = clay('#3a3a44');
  scene.add(mesh(new THREE.BoxGeometry(14, 0.25, 1.5), [side, side, beltTop, side, side, side], -2, -0.12, 1.4));
  for (const x of [-8.5, -5, -1.5, 2, 4.6]) scene.add(mesh(box(0.3, 1.1, 1.2), clay('#6b4326'), x, -0.75, 1.4));
  for (const x of [-9, 5]) put(scene, mesh(cyl(0.2, 0.2, 1.6), gold(), x, -0.1, 1.4)).rotation.x = Math.PI / 2;

  const tinsel = makeElf({ suit: '#3d7be0', hat: P.gold, apron: true, glasses: true });
  tinsel.position.set(5.3, -1.2, -0.7);
  tinsel.rotation.y = -0.9;
  tinsel.scale.setScalar(1.25);
  scene.add(tinsel);

  const binRoot = g();
  scene.add(binRoot);
  let bins = [];

  function makeCrate(label, i) {
    const c = g();
    const col = CRATE_COLORS[i % CRATE_COLORS.length];
    const W = 2.1, H = 1.1, D = 1.5, T = 0.12;
    c.add(mesh(box(W, T, D), clay('#8a5a3a'), 0, T / 2, 0));
    c.add(mesh(box(W, H, T), clay(col), 0, H / 2, -D / 2));
    for (const s of [-1, 1]) c.add(mesh(box(T, H, D), clay(col), s * W / 2, H / 2, 0));
    c.add(mesh(box(W, H * 0.7, T), clay(col), 0, H * 0.35, D / 2));
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 0.79), new THREE.MeshStandardMaterial({ map: labelTexture(label, { border: col, size: label.length <= 4 ? 120 : 84 }), roughness: 0.8, transparent: true }));
    sign.position.set(0, H * 0.95, D / 2 + 0.1);
    sign.rotation.x = -0.2;
    c.add(sign);
    // Number badge, so keyboard players know which key to press.
    const badge = new THREE.Mesh(new THREE.CircleGeometry(0.22, 24), new THREE.MeshStandardMaterial({ map: labelTexture(String(i + 1), { w: 128, h: 128, size: 80, border: col }), transparent: true }));
    badge.position.set(-W / 2 + 0.3, 0.3, D / 2 + 0.08);
    c.add(badge);
    c.userData = { bin: i, label };
    return c;
  }

  function setBins(labels) {
    while (binRoot.children.length) binRoot.remove(binRoot.children[0]);
    const gap = labels.length === 2 ? 3 : 2.6;
    bins = labels.map((l, i) => {
      const c = makeCrate(l, i);
      c.position.set((i - (labels.length - 1) / 2) * gap, 0, -1.6);
      binRoot.add(c);
      return c;
    });
  }

  // ---------- Effects ----------
  const confetti = [];
  function burst(at, n = 50) {
    const cols = [P.red, P.gold, P.green, P.blue, P.pink, P.cream];
    for (let i = 0; i < (reduce ? 10 : n); i++) {
      const c = mesh(new THREE.BoxGeometry(0.08, 0.08, 0.02), clay(cols[i % cols.length]), at.x, at.y, at.z);
      c.userData.v = new THREE.Vector3((Math.random() - 0.5) * 4, 3 + Math.random() * 3, (Math.random() - 0.5) * 2);
      c.userData.life = 1.4;
      scene.add(c);
      confetti.push(c);
    }
  }
  const tweens = [], bounces = [], wobbles = [];
  function tween(obj, to, { scale, dur = 0.55, arc = 1.4, done } = {}) {
    tweens.push({ obj, from: obj.position.clone(), to, s0: obj.scale.x, s1: scale ?? obj.scale.x, dur, arc, t: 0, done });
  }

  // ---------- Round flow ----------
  let grade = 3, rounds = [], roundIdx = 0, round = null, itemIdx = 0, item = null, itemObj = null, busy = true, mistakes = 0, onDone = null;
  const counter = () => setHint(`${round.title}: ${itemIdx + 1} of ${round.items.length} · tap a crate or press 1 to ${round.bins.length}`);

  function makeItemObject(it) {
    const holder = g();
    let body;
    if (it.model) {
      body = TOY_MODELS[it.model]();
      body.scale.setScalar(0.85);
    } else {
      const [a, b] = PAPER[rnd(0, PAPER.length - 1)];
      body = present(a, b, 1.0);
      const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTexture(it.tag, { w: 384, h: 192, size: 110, border: P.green }), depthTest: false }));
      tag.scale.set(1.7, 0.85, 1);
      tag.position.set(1.45, 0.75, 0.3);
      tag.renderOrder = 5;
      holder.add(tag);
    }
    holder.add(body);
    holder.userData.body = body;
    return holder;
  }

  function nextItem() {
    if (itemIdx >= round.items.length) return finishRound();
    item = round.items[itemIdx];
    itemObj = makeItemObject(item);
    itemObj.position.set(-8, 0, 1.4);
    scene.add(itemObj);
    busy = true;
    counter();
    tween(itemObj, new THREE.Vector3(0, 0, 1.4), {
      arc: 0, dur: reduce ? 0.2 : 0.9, done: () => { busy = false; say(item.speak); }
    });
  }

  function choose(i) {
    if (busy || !item || i < 0 || i >= bins.length) return;
    const crate = bins[i];
    if (i === item.answer) {
      busy = true;
      sfx.pop();
      hideTalk();
      tween(itemObj, crate.position.clone().add(new THREE.Vector3(0, 0.35, 0)), {
        scale: 0.45, done: () => {
          scene.remove(itemObj);
          itemObj = null;
          bounces.push({ obj: crate, t: 0 });
          sfx.good();
          burst(crate.position.clone().add(new THREE.Vector3(0, 1.2, 0)), 20);
          toast(PRAISE[rnd(0, PRAISE.length - 1)], 800);
          itemIdx++;
          setTimeout(nextItem, 350);
        }
      });
    } else {
      mistakes++;
      sfx.oops();
      wobbles.push({ obj: crate, t: 0 });
      talk('Tinsel', `Not quite! ${round.hint(item)}`);
    }
  }

  async function finishRound() {
    busy = true;
    item = null;
    setHint('');
    sfx.jingle();
    burst(new THREE.Vector3(0, 2, 0), 60);
    addStars(1);
    if (mistakes === 0) addStars(1);
    toast(mistakes === 0 ? 'Perfect round!' : 'Round complete!', 1800);
    roundIdx++;
    await new Promise((r) => setTimeout(r, 1400));
    if (roundIdx < rounds.length) {
      await talk('Tinsel', mistakes === 0 ? 'Wow, <b>no mistakes</b>, that earns a bonus star! Ready for something trickier?' : 'Great sorting! Ready for something trickier?', ['Next round!']);
      startRound();
    } else {
      toast('Workshop done!', 2200);
      await talk('Tinsel', 'You sorted <b>everything</b>, Pip! Every present is ready for the sleigh. Go tell Santa the good news!', ['Back outside']);
      hideTalk();
      onDone?.();
    }
  }

  async function startRound() {
    round = rounds[roundIdx];
    itemIdx = 0;
    mistakes = 0;
    setBins(round.bins);
    setHint('');
    await talk('Tinsel', `<b>Round ${roundIdx + 1}: ${round.title}.</b> ${round.intro}`, ["I'm ready!"]);
    hideTalk();
    nextItem();
  }

  // ---------- Input ----------
  const ray = new THREE.Raycaster();
  const crateAt = (ndc) => {
    ray.setFromCamera(ndc, camera);
    let o = ray.intersectObjects(bins, true)[0]?.object;
    while (o && !('bin' in o.userData)) o = o.parent;
    return o || null;
  };
  let hover = null;
  function pointerDown(ndc) { const c = crateAt(ndc); if (c) choose(c.userData.bin); }
  function pointerMove(ndc) { hover = crateAt(ndc); document.body.style.cursor = hover && !busy ? 'pointer' : ''; }
  function keyDown(e) { const n = parseInt(e.key, 10); if (n >= 1) choose(n - 1); }

  function update(dt, t) {
    if (!reduce) beltTex.offset.x -= dt * 0.6;
    for (let k = tweens.length - 1; k >= 0; k--) {
      const w = tweens[k];
      w.t = Math.min(1, w.t + dt / w.dur);
      const e = w.t < 0.5 ? 2 * w.t * w.t : 1 - (-2 * w.t + 2) ** 2 / 2;
      w.obj.position.lerpVectors(w.from, w.to, e);
      w.obj.position.y += Math.sin(Math.PI * e) * w.arc;
      w.obj.scale.setScalar(w.s0 + (w.s1 - w.s0) * e);
      if (w.t >= 1) { tweens.splice(k, 1); w.done?.(); }
    }
    for (const c of bins) {
      const lift = c === hover && !busy ? 0.12 : 0;
      c.position.y += (lift - c.position.y) * Math.min(1, dt * 12);
    }
    for (let k = bounces.length - 1; k >= 0; k--) {
      const b = bounces[k]; b.t += dt;
      const s = 1 + Math.sin(b.t * 18) * 0.08 * (1 - b.t / 0.4);
      b.obj.scale.set(1 / s, s, 1 / s);
      if (b.t > 0.4) { b.obj.scale.setScalar(1); bounces.splice(k, 1); }
    }
    for (let k = wobbles.length - 1; k >= 0; k--) {
      const w = wobbles[k]; w.t += dt;
      w.obj.rotation.z = Math.sin(w.t * 30) * 0.12 * (1 - w.t / 0.5);
      if (w.t > 0.5) { w.obj.rotation.z = 0; wobbles.splice(k, 1); }
    }
    if (itemObj && !busy && !reduce) {
      itemObj.userData.body.rotation.y = Math.sin(t * 1.2) * 0.5;
      itemObj.userData.body.position.y = Math.abs(Math.sin(t * 2.5)) * 0.08;
    }
    for (let k = confetti.length - 1; k >= 0; k--) {
      const c = confetti[k], v = c.userData.v;
      v.y -= 9 * dt;
      c.position.addScaledVector(v, dt);
      c.rotation.x += dt * 8; c.rotation.y += dt * 6;
      if ((c.userData.life -= dt) <= 0) { scene.remove(c); confetti.splice(k, 1); }
    }
    animate(tinsel, t, { reduce });
    if (confetti.length > 20 && !reduce) cheer(tinsel, t);
    camera.lookAt(0, 0.6, -0.2);
  }

  function resize() {
    camera.aspect = innerWidth / innerHeight;
    // Stand back far enough that the three crates (about 8 units wide) fit the screen width.
    const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const dist = Math.max(8.6, 4.4 / (halfH * camera.aspect));
    camera.position.set(0, dist * 0.55, dist * 0.85);
    camera.updateProjectionMatrix();
  }

  async function start(done) {
    onDone = done;
    setPlace('Toy Workshop');
    setAction(null);
    showPad(false);
    setBins([]);
    resize();
    busy = true;
    const grades = ['2nd grade', '3rd grade', '4th grade', '5th grade'];
    const pick = await talk('Tinsel', 'Welcome to the Toy Workshop, Pip! The blizzard mixed up all the presents, and we need to <b>sort them</b> before Santa leaves. First, which grade are you in?', grades);
    grade = grades.indexOf(pick) + 2;
    progress.grade = grade;
    persist();
    rounds = [kindsRound(), evenOddRound(grade), mathRound(grade)];
    roundIdx = 0;
    startRound();
  }

  // Test hook: answer the current item correctly or not.
  const debug = { current: () => item, choose, isBusy: () => busy, round: () => roundIdx };

  return { scene, camera, start, update, pointerDown, pointerMove, keyDown, resize, debug };
}
