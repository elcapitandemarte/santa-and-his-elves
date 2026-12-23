// Mrs. Claus's Kitchen: bake cookies for Santa in four steps.
//   1. Roll the dough: drag the rolling pin back and forth until the dough is flat.
//   2. Shape them out: pick a cookie cutter and stamp four cookies (they can't overlap).
//   3. Bake: take the tray out when the needle is in the golden zone.
//   4. Add chocolate chips: tap each cookie until it has four chips.
import * as THREE from 'three';
import { clay, glow, mesh, put, ball, box, cyl, dotTexture, palette as P } from './clay.js';
import { makeMrsClaus, animate, cheer } from './characters.js';
import { talk, hideTalk, toast, addStars, setPlace, setHint, setAction, showPad, progress, persist } from './ui.js';
import { sfx } from './audio.js';

const $ = (id) => document.getElementById(id);
const DOUGH = new THREE.Color('#f3dcae'), GOLDEN = new THREE.Color('#d9963a'), BURNT = new THREE.Color('#5a3418');
const NEED_COOKIES = 4, NEED_CHIPS = 4;
const GOLD_ZONE = [0.55, 0.78];

// ---------- Cookie shapes (flat 2D outlines, extruded into thick clay cookies) ----------
function starShape(r = 0.5) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r;
    const x = Math.cos(a) * rr, y = Math.sin(a) * rr;
    i ? s.lineTo(x, y) : s.moveTo(x, y);
  }
  return s;
}
function heartShape(r = 0.5) {
  const s = new THREE.Shape(), k = r / 0.5;
  s.moveTo(0, -0.45 * k);
  s.bezierCurveTo(-0.55 * k, -0.05 * k, -0.5 * k, 0.45 * k, 0, 0.22 * k);
  s.bezierCurveTo(0.5 * k, 0.45 * k, 0.55 * k, -0.05 * k, 0, -0.45 * k);
  return s;
}
function treeShape(r = 0.5) {
  const s = new THREE.Shape(), k = r / 0.5;
  const pts = [[0, 0.5], [0.3, 0.12], [0.18, 0.12], [0.42, -0.25], [0.1, -0.25], [0.1, -0.48], [-0.1, -0.48], [-0.1, -0.25], [-0.42, -0.25], [-0.18, 0.12], [-0.3, 0.12]];
  pts.forEach(([x, y], i) => (i ? s.lineTo(x * k, y * k) : s.moveTo(x * k, y * k)));
  return s;
}
function circleShape(r = 0.5) {
  const s = new THREE.Shape();
  s.absarc(0, 0, r * 0.9, 0, Math.PI * 2);
  return s;
}
const CUTTERS = [
  { id: 'star', name: 'Star', shape: starShape, svg: '<path d="M20 3l4.9 10 11 1.6-8 7.8 1.9 11L20 28.2 10.2 33.4l1.9-11-8-7.8 11-1.6z" fill="#d8342c"/>' },
  { id: 'heart', name: 'Heart', shape: heartShape, svg: '<path d="M20 35S4 25 4 14a8 8 0 0 1 16-2 8 8 0 0 1 16 2c0 11-16 21-16 21z" fill="#f0a2c4"/>' },
  { id: 'tree', name: 'Tree', shape: treeShape, svg: '<path d="M20 2l9 13h-4l8 11h-11v10h-4V26H7l8-11h-4z" fill="#2f8a5a"/>' },
  { id: 'circle', name: 'Circle', shape: circleShape, svg: '<circle cx="20" cy="20" r="15" fill="#e9a944"/>' }
];
function cookieGeo(shape) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 3, curveSegments: 16 });
  g.rotateX(-Math.PI / 2);
  return g;
}

export function createKitchen({ reduce }) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#7a3a48');
  const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.1, 100);
  scene.add(new THREE.HemisphereLight('#fff0e0', '#6a3a40', 1.2));
  const key = new THREE.DirectionalLight('#fff0dc', 2.2);
  key.position.set(-3, 10, 6);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8 });
  key.shadow.bias = -0.0006;
  scene.add(key);

  // Room: pink tiled wall, wooden counter, a big clay oven.
  scene.add(mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), clay('#8a5a3a'), 0, -2, 0));
  const wall = mesh(box(30, 12, 0.4, 0.004), clay('#e9a6b6'), 0, 3, -5.5);
  scene.add(wall);
  for (let i = -6; i <= 6; i++) for (let j = 0; j < 3; j++) scene.add(mesh(box(0.9, 0.9, 0.1, 0.01), clay(((i + j) & 1) ? '#f6c6d2' : '#fbe4ea'), i * 1, 0.6 + j, -5.25));
  scene.add(mesh(box(13, 0.5, 6.5, 0.006), clay('#c98a4b'), 0, -0.25, -0.5));
  scene.add(mesh(box(13, 1.5, 6, 0.006), clay('#b8283a'), 0, -1.25, -0.5));

  const oven = new THREE.Group();
  oven.add(mesh(box(3.4, 3, 2.4, 0.01), clay('#fbfbff'), 0, 1.5, 0));
  oven.add(mesh(box(3.6, 0.3, 2.6, 0.01), clay(P.red), 0, 3.1, 0));
  const ovenWindow = mesh(box(2.4, 1.3, 0.1), new THREE.MeshStandardMaterial({ color: '#2a1a14', emissive: '#ff7a20', emissiveIntensity: 0, roughness: 0.4 }), 0, 1.3, 1.22);
  oven.add(ovenWindow);
  put(oven, mesh(cyl(0.08, 0.08, 2.2), clay(P.gold, { metalness: 0.5, roughness: 0.35 }), 0, 2.25, 1.35)).rotation.z = Math.PI / 2;
  for (const x of [-1, -0.4, 0.4, 1]) put(oven, mesh(cyl(0.14, 0.14, 0.12), clay('#2a1a14'), x, 2.75, 1.22)).rotation.x = Math.PI / 2;
  const ovenLight = new THREE.PointLight('#ff8a30', 0, 6);
  ovenLight.position.set(0, 1.3, 1.8);
  oven.add(ovenLight);
  oven.position.set(4.6, 0, -3.5);
  scene.add(oven);

  const mrs = makeMrsClaus();
  mrs.userData.tray.visible = false;
  mrs.position.set(-7.8, -2, -1.2);
  mrs.rotation.y = 0.7;
  mrs.scale.setScalar(1.7);
  scene.add(mrs);

  // Effects
  const fx = [];
  const dot = dotTexture();
  function flour(at, n = 8) {
    for (let i = 0; i < (reduce ? 2 : n); i++) {
      const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: '#ffffff', transparent: true, depthWrite: false }));
      m.scale.setScalar(0.4);
      m.position.copy(at);
      m.userData = { v: new THREE.Vector3((Math.random() - 0.5) * 2, 0.8 + Math.random(), (Math.random() - 0.5) * 2), life: 0.7, max: 0.7, grow: 1.5 };
      scene.add(m); fx.push(m);
    }
  }
  function sparkle(at, color = P.gold, n = 16) {
    for (let i = 0; i < (reduce ? 5 : n); i++) {
      const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      m.scale.setScalar(0.3);
      m.position.copy(at);
      const a = (i / n) * Math.PI * 2;
      m.userData = { v: new THREE.Vector3(Math.cos(a) * 2, 1.5 + Math.random() * 2, Math.sin(a) * 2), life: 0.8, max: 0.8, gravity: 3 };
      scene.add(m); fx.push(m);
    }
  }
  function steam(at) {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: '#ffffff', transparent: true, opacity: 0.5, depthWrite: false }));
    m.scale.setScalar(0.3);
    m.position.copy(at);
    m.userData = { v: new THREE.Vector3((Math.random() - 0.5) * 0.2, 0.8, 0), life: 1.2, max: 1.2, grow: 0.6, fade: 0.25 };
    scene.add(m); fx.push(m);
  }
  const tweens = [];
  function tween(obj, to, { dur = 0.6, arc = 0, scale, done } = {}) {
    tweens.push({ obj, from: obj.position.clone(), to, s0: obj.scale.x, s1: scale ?? obj.scale.x, dur, arc, t: 0, done });
  }
  const wait = (ms) => new Promise((r) => setTimeout(r, reduce ? Math.min(ms, 200) : ms));

  // ---------- Objects for the steps ----------
  const doughMat = clay('#f3dcae');
  let dough = null, pin = null, tray = null, cookies = [], cutter = CUTTERS[0], cutterObj = null;
  const work = new THREE.Group();
  scene.add(work);
  const counterPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  function clearWork() { while (work.children.length) work.remove(work.children[0]); cookies = []; }

  function makePin() {
    const g = new THREE.Group(), roll = new THREE.Group();
    roll.add(mesh(cyl(0.32, 0.32, 3.2, 28), clay('#e8c890')));
    for (const s of [-1, 1]) roll.add(mesh(cyl(0.13, 0.15, 0.9, 16), clay('#b07a4a'), 0, s * 2.05, 0));
    roll.rotation.z = Math.PI / 2;
    g.add(roll);
    g.userData.roll = roll;
    return g;
  }
  function makeTray() {
    const g = new THREE.Group();
    g.add(mesh(box(5.2, 0.08, 3.4, 0.004), clay('#c8ccd8', { metalness: 0.6, roughness: 0.35 }), 0, 0.04, 0));
    for (const [x, z, w, d] of [[0, -1.7, 5.2, 0.1], [0, 1.7, 5.2, 0.1], [-2.6, 0, 0.1, 3.4], [2.6, 0, 0.1, 3.4]]) g.add(mesh(new THREE.BoxGeometry(w, 0.16, d), clay('#c8ccd8', { metalness: 0.6, roughness: 0.35 }), x, 0.1, z));
    return g;
  }
  function makeCookie(shape) {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: DOUGH.clone(), roughness: 0.85, bumpMap: doughMat.bumpMap, bumpScale: 0.04 });
    const m = mesh(cookieGeo(shape), mat);
    g.add(m);
    g.userData = { mat, chips: 0, cookie: true };
    return g;
  }

  // ---------- Step state ----------
  let step = 'intro', rollProgress = 0, dragging = false, lastPt = null, bake = 0, baking = false, onDone = null, perfectBake = false;
  const prog = (t) => ($('kprog').textContent = t);

  // Step 1: roll
  function startRoll() {
    step = 'roll';
    clearWork();
    rollProgress = 0;
    dough = mesh(lumpy3(), doughMat, 0, 0.45, 0.2);
    work.add(dough);
    pin = makePin();
    pin.position.set(0, 1.1, 2.3);
    work.add(pin);
    setHint('Drag the rolling pin back and forth over the dough · or hold the left and right arrow keys');
    prog('Rolled 0%');
  }
  function lumpy3() { return new THREE.SphereGeometry(1, 40, 28); }
  function applyRoll() {
    const p = rollProgress;
    const r = 1 + p * 2.0, h = 0.9 - p * 0.72;
    dough.scale.set(r, h, r * 0.72);
    dough.position.y = h * 0.5 + 0.02;
    prog(`Rolled ${Math.round(p * 100)}%`);
  }
  function rollBy(dist, at) {
    if (step !== 'roll') return;
    const radius = dough.scale.x;
    if (Math.abs(at.x - dough.position.x) > radius + 1 || Math.abs(at.z - dough.position.z) > dough.scale.z + 0.8) return;
    rollProgress = Math.min(1, rollProgress + Math.abs(dist) * 0.045);
    pin.userData.roll.rotation.x += dist * 2;
    if (Math.random() < 0.25) flour(new THREE.Vector3(at.x, 0.4, at.z), 3);
    if (Math.random() < 0.15) sfx.step();
    applyRoll();
    if (rollProgress >= 1) finishRoll();
  }
  async function finishRoll() {
    step = 'busy';
    sfx.good();
    sparkle(new THREE.Vector3(0, 0.6, 0.2), '#ffffff', 22);
    toast('Nice and flat!', 1200);
    addStars(1);
    tween(pin, new THREE.Vector3(-4.6, 0.4, 2.6), { dur: 0.6, arc: 0.6 });
    await wait(900);
    startCut();
  }

  // Step 2: cut
  function startCut() {
    step = 'cut';
    // Flatten the dough into a sheet sized for four cookies.
    dough.geometry = new THREE.CylinderGeometry(1, 1, 1, 48);
    dough.scale.set(3, 0.18, 2.1);
    dough.position.y = 0.1;
    cutterObj = new THREE.Group();
    work.add(cutterObj);
    renderCutters();
    setCutter(CUTTERS[0]);
    $('cutters').hidden = false;
    setHint('Pick a cookie cutter, then tap the dough to cut a cookie. Leave room between them!');
    prog(`Cookies 0 of ${NEED_COOKIES}`);
    talk('Mrs. Claus', `Lovely rolling, dear! Now pick a <b>cookie cutter</b> and press out <b>${NEED_COOKIES} cookies</b>. Don't let them overlap!`);
  }
  function renderCutters() {
    $('cutters').innerHTML = CUTTERS.map((c) => `<button data-id="${c.id}" aria-label="${c.name} cutter" aria-pressed="false"><svg viewBox="0 0 40 40" aria-hidden="true">${c.svg}</svg></button>`).join('');
    $('cutters').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { sfx.pop(); setCutter(CUTTERS.find((c) => c.id === b.dataset.id)); }));
  }
  function setCutter(c) {
    cutter = c;
    $('cutters').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === c.id)));
    while (cutterObj.children.length) cutterObj.remove(cutterObj.children[0]);
    // A tin cutter outline that follows the pointer.
    const outline = new THREE.Mesh(cookieGeo(c.shape(0.56)), new THREE.MeshStandardMaterial({ color: '#d0d6e2', metalness: 0.7, roughness: 0.3, transparent: true, opacity: 0.55 }));
    outline.scale.y = 2.2;
    cutterObj.add(outline);
    cutterObj.position.set(0, 0.9, 0.2);
  }
  function insideDough(p) {
    const dx = (p.x - dough.position.x) / (dough.scale.x - 0.55), dz = (p.z - dough.position.z) / (dough.scale.z - 0.55);
    return dx * dx + dz * dz <= 1;
  }
  async function stamp(p) {
    if (step !== 'cut') return;
    const clash = cookies.some((c) => c.position.distanceTo(new THREE.Vector3(p.x, c.position.y, p.z)) < 1.08);
    if (!insideDough(p) || clash) {
      sfx.oops();
      talk('Mrs. Claus', clash ? 'Oops, that would squish another cookie. Try a spot with <b>more room</b>!' : 'Cut it <b>on the dough</b>, dear!');
      cutterObj.userData.wiggle = 0.3;
      return;
    }
    hideTalk();
    step = 'busy';
    cutterObj.position.set(p.x, 0.9, p.z);
    cutterObj.userData.press = 0.25; // pressing animation
    sfx.pop();
    await wait(180);
    const c = makeCookie(cutter.shape(0.5));
    c.position.set(p.x, 0.2, p.z);
    c.scale.set(1.15, 1, 1.15);
    tween(c, c.position.clone(), { scale: 1, dur: 0.25 });
    work.add(c);
    cookies.push(c);
    flour(new THREE.Vector3(p.x, 0.3, p.z), 6);
    prog(`Cookies ${cookies.length} of ${NEED_COOKIES}`);
    if (cookies.length >= NEED_COOKIES) return finishCut();
    step = 'cut';
  }
  async function finishCut() {
    $('cutters').hidden = true;
    work.remove(cutterObj);
    sfx.good();
    toast('Four cookies!', 1200);
    addStars(1);
    await wait(500);
    // Scraps vanish in a puff; cookies hop onto the baking tray.
    flour(new THREE.Vector3(0, 0.3, 0.2), 20);
    tween(dough, dough.position.clone(), { scale: 0.01, dur: 0.35 });
    await wait(400);
    work.remove(dough);
    tray = makeTray();
    tray.position.set(0, 0, 0.2);
    work.add(tray);
    cookies.forEach((c, i) => {
      const x = -0.9 + (i % 2) * 1.8, z = -0.55 + Math.floor(i / 2) * 1.4;
      setTimeout(() => { sfx.pop(); tween(c, new THREE.Vector3(x, 0.12, z), { dur: 0.45, arc: 0.9 }); }, i * 110);
      c.userData.home = new THREE.Vector3(x, 0.12, z);
    });
    await wait(1200);
    cookies.forEach((c) => { work.remove(c); tray.add(c); c.position.copy(c.userData.home); });
    startBake();
  }

  // Step 3: bake
  async function startBake() {
    step = 'busy';
    setHint('');
    prog('');
    await talk('Mrs. Claus', 'Into the oven they go! Watch the needle and take them out when they are <b>golden</b>. Not too soon, not too late!', ['Bake them!']);
    hideTalk();
    tween(tray, new THREE.Vector3(4.6, 1.0, -2.9), { dur: 0.8, arc: 0.8, scale: 0.55 });
    await wait(850);
    tray.visible = false;
    bake = 0;
    baking = true;
    step = 'bake';
    $('oven').hidden = false;
    $('takeout').focus({ preventScroll: true });
    sfx.jingle();
  }
  async function takeOut() {
    if (step !== 'bake') return;
    if (bake < GOLD_ZONE[0]) {
      sfx.oops();
      talk('Mrs. Claus', 'Still a little <b>doughy</b>. Give them a bit longer!');
      return;
    }
    baking = false;
    step = 'busy';
    $('oven').hidden = true;
    hideTalk();
    if (bake > GOLD_ZONE[1] && bake <= 1) {
      // Crispy is okay, just not perfect.
      toast('A little crispy!', 1300);
    } else {
      perfectBake = true;
      toast('Perfectly golden!', 1300);
      addStars(1);
    }
    addStars(1);
    sfx.good();
    tray.visible = true;
    tween(tray, new THREE.Vector3(0, 0, 0.2), { dur: 0.8, arc: 0.8, scale: 1 });
    await wait(900);
    startChips();
  }
  async function burnt() {
    baking = false;
    step = 'busy';
    $('oven').hidden = true;
    sfx.oops();
    await talk('Mrs. Claus', "Oh dear, those got <b>too crispy</b>! Don't worry, I have more dough. Let's bake a fresh batch and watch closely this time.", ['Try again']);
    hideTalk();
    bake = 0;
    cookies.forEach((c) => c.userData.mat.color.copy(DOUGH));
    baking = true;
    step = 'bake';
    $('oven').hidden = false;
  }
  function cookieColor(b) {
    const c = new THREE.Color();
    if (b < GOLD_ZONE[0]) c.lerpColors(DOUGH, GOLDEN, b / GOLD_ZONE[0] * 0.6);
    else if (b < GOLD_ZONE[1]) c.lerpColors(DOUGH, GOLDEN, 0.6 + 0.4 * (b - GOLD_ZONE[0]) / (GOLD_ZONE[1] - GOLD_ZONE[0]));
    else c.lerpColors(GOLDEN, BURNT, Math.min(1, (b - GOLD_ZONE[1]) / (1 - GOLD_ZONE[1])));
    return c;
  }

  // Step 4: chips
  function startChips() {
    step = 'chips';
    setHint('Tap a cookie to drop a chocolate chip on it · or press Space');
    prog(`Chips 0 of ${NEED_COOKIES * NEED_CHIPS}`);
    talk('Mrs. Claus', `Mmm, smell that! Now the best part: tap each cookie to add <b>${NEED_CHIPS} chocolate chips</b>.`);
  }
  const chipGeo = new THREE.ConeGeometry(0.12, 0.16, 12);
  const CHIP_SPOTS = [[-0.18, -0.12], [0.17, -0.1], [-0.1, 0.18], [0.14, 0.16]];
  function addChip(c, local) {
    if (step !== 'chips' || c.userData.chips >= NEED_CHIPS) {
      if (step === 'chips') { sfx.oops(); c.userData.wiggle = 0.3; }
      return;
    }
    hideTalk();
    c.userData.chips++;
    // Place chips around the cookie so they spread out nicely.
    const [sx, sz] = CHIP_SPOTS[c.userData.chips - 1];
    const p = new THREE.Vector3(sx + (Math.random() - 0.5) * 0.06, 0, sz + (Math.random() - 0.5) * 0.06);
    const chip = mesh(chipGeo, clay('#3a1e10', { roughness: 0.5 }), p.x, 1.4, p.z);
    chip.rotation.y = Math.random() * 3;
    c.add(chip);
    tween(chip, new THREE.Vector3(p.x, 0.27, p.z), { dur: 0.3 });
    chip.userData.bounce = 0;
    sfx.pop();
    const total = cookies.reduce((s, k) => s + k.userData.chips, 0);
    prog(`Chips ${total} of ${NEED_COOKIES * NEED_CHIPS}`);
    if (c.userData.chips === NEED_CHIPS) {
      setTimeout(() => { sparkle(c.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.4, 0))); sfx.good(); }, 300);
    }
    if (total === NEED_COOKIES * NEED_CHIPS) finishChips();
  }
  async function finishChips() {
    step = 'busy';
    addStars(1);
    await wait(700);
    toast('Cookies for Santa!', 2000);
    sfx.star();
    setTimeout(() => sfx.jingle(), 300);
    // Serve: plate and a glass of milk appear, cookies stack onto the plate.
    const plate = new THREE.Group();
    plate.add(mesh(cyl(1.3, 1.1, 0.12), clay('#ffffff'), 0, 0.06, 0));
    put(plate, mesh(new THREE.TorusGeometry(1.25, 0.06, 8, 40), clay(P.red), 0, 0.12, 0)).rotation.x = Math.PI / 2;
    const milk = new THREE.Group();
    milk.add(mesh(cyl(0.38, 0.32, 1.2), new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.6, roughness: 0.1 }), 0, 0.6, 0));
    milk.add(mesh(cyl(0.34, 0.3, 1.0), clay('#fbfbff'), 0, 0.52, 0));
    plate.position.set(-1.2, 0, 2.2);
    milk.position.set(1.4, 0, 2.3);
    plate.scale.setScalar(0.01); milk.scale.setScalar(0.01);
    work.add(plate, milk);
    tween(plate, plate.position.clone(), { scale: 1, dur: 0.35 });
    tween(milk, milk.position.clone(), { scale: 1, dur: 0.35 });
    await wait(400);
    cookies.forEach((c, i) => {
      const wp = c.getWorldPosition(new THREE.Vector3());
      tray.remove(c);
      work.add(c);
      c.position.copy(wp);
      setTimeout(() => { sfx.pop(); tween(c, new THREE.Vector3(-1.2 + (i % 2 ? 0.25 : -0.25), 0.2 + i * 0.2, 2.2), { dur: 0.45, arc: 1 }); }, i * 130);
    });
    await wait(1500);
    sparkle(new THREE.Vector3(-1.2, 1.4, 2.2), '#ffffff', 30);
    const extra = perfectBake ? ' And baked to a perfect golden brown!' : '';
    await talk('Mrs. Claus', `Four chocolate chip cookies and a glass of milk, just the way Santa likes them!${extra} Thank you, Pip!`, ['Back outside', 'Bake again']).then((c) => {
      hideTalk();
      if (c === 'Bake again') begin(false);
      else finish();
    });
  }

  function finish() {
    $('kbar').hidden = true;
    $('tools').hidden = true;
    progress.done.kitchen = true;
    persist();
    onDone?.(true);
  }

  // ---------- Input ----------
  const ray = new THREE.Raycaster();
  const hitPoint = (ndc) => { ray.setFromCamera(ndc, camera); return ray.ray.intersectPlane(counterPlane, new THREE.Vector3()); };
  function pointerDown(ndc) {
    const p = hitPoint(ndc);
    if (!p) return;
    if (step === 'roll') {
      ray.setFromCamera(ndc, camera);
      dragging = true;
      lastPt = p;
      pin.position.set(p.x, 1.1, p.z);
    } else if (step === 'cut') stamp(p);
    else if (step === 'chips') {
      ray.setFromCamera(ndc, camera);
      let o = ray.intersectObjects(cookies, true)[0]?.object;
      while (o && !o.userData.cookie) o = o.parent;
      if (o) {
        const local = o.worldToLocal(p.clone());
        local.y = 0;
        if (local.length() > 0.38) local.setLength(0.38);
        addChip(o, local);
      }
    }
  }
  function pointerMove(ndc) {
    const p = hitPoint(ndc);
    if (!p) return;
    if (step === 'roll' && dragging) {
      const d = p.x - lastPt.x;
      pin.position.set(p.x, 1.1, p.z);
      rollBy(d, p);
      lastPt = p;
    } else if (step === 'cut' && cutterObj) {
      cutterObj.position.x = p.x;
      cutterObj.position.z = p.z;
    }
    document.body.style.cursor = step === 'roll' ? 'grab' : step === 'cut' || step === 'chips' ? 'pointer' : '';
  }
  function pointerUp() { dragging = false; }
  const held = {};
  function keyDown(e) {
    const k = e.key.toLowerCase();
    held[k] = 1;
    if (step === 'bake' && (k === ' ' || k === 'enter')) takeOut();
    if (step === 'chips' && (k === ' ' || k === 'enter')) { const c = cookies.find((x) => x.userData.chips < NEED_CHIPS); if (c) addChip(c); }
    if (step === 'cut' && (k === ' ' || k === 'enter')) {
      // Keyboard players: stamp at the next free spot in a neat grid.
      for (let z = -1.3; z <= 1.3; z += 0.25) for (let x = -2.5; x <= 2.5; x += 0.25) {
        const p = new THREE.Vector3(x, 0, z + dough.position.z);
        if (insideDough(p) && !cookies.some((c) => c.position.distanceTo(new THREE.Vector3(p.x, c.position.y, p.z)) < 1.08)) { stamp(p); return; }
      }
    }
    if (step === 'cut' && /^[1-4]$/.test(k)) setCutter(CUTTERS[+k - 1]);
  }
  addEventListener('keyup', (e) => (held[e.key.toLowerCase()] = 0));
  $('takeout').addEventListener('click', takeOut);

  // ---------- Frame update ----------
  let rollDir = 1;
  function update(dt, t) {
    // Keyboard rolling: hold left/right to push the pin across.
    if (step === 'roll' && (held.arrowleft || held.arrowright || held.a || held.d)) {
      const dir = held.arrowleft || held.a ? -1 : 1;
      const nx = THREE.MathUtils.clamp(pin.position.x + dir * dt * 5, -3.2, 3.2);
      const d = nx - pin.position.x;
      pin.position.set(nx, 1.1, 0.2);
      rollBy(d, pin.position);
      rollDir = dir;
    }
    for (let k = tweens.length - 1; k >= 0; k--) {
      const w = tweens[k];
      w.t = Math.min(1, w.t + dt / w.dur);
      const e = w.t < 0.5 ? 2 * w.t * w.t : 1 - (-2 * w.t + 2) ** 2 / 2;
      w.obj.position.lerpVectors(w.from, w.to, e);
      w.obj.position.y += Math.sin(Math.PI * e) * w.arc;
      w.obj.scale.setScalar(w.s0 + (w.s1 - w.s0) * e);
      if (w.t >= 1) { tweens.splice(k, 1); w.done?.(); }
    }
    if (cutterObj) {
      const u = cutterObj.userData;
      if (u.press > 0) { u.press -= dt; cutterObj.position.y = 0.9 - Math.sin(Math.PI * (1 - u.press / 0.25)) * 0.75; }
      else cutterObj.position.y = 0.9 + (reduce ? 0 : Math.sin(t * 4) * 0.05);
      if (u.wiggle > 0) { u.wiggle -= dt; cutterObj.rotation.y = Math.sin(u.wiggle * 40) * 0.2; } else cutterObj.rotation.y = 0;
    }
    for (const c of cookies) {
      const u = c.userData;
      if (u.wiggle > 0) { u.wiggle -= dt; c.rotation.y = Math.sin(u.wiggle * 40) * 0.15; } else c.rotation.y = 0;
    }
    if (step === 'bake' || baking) {
      if (baking) {
        bake += dt / 6.5;
        $('needle').style.left = Math.min(100, bake * 100) + '%';
        cookies.forEach((c) => c.userData.mat.color.copy(cookieColor(bake)));
        if (bake > 1.0) burnt();
      }
      const flick = 1.4 + Math.sin(t * 13) * 0.15 + Math.sin(t * 7) * 0.1;
      ovenWindow.material.emissiveIntensity = flick;
      ovenLight.intensity = flick * 4;
    } else {
      ovenWindow.material.emissiveIntensity *= 0.95;
      ovenLight.intensity *= 0.95;
    }
    if (step === 'chips' && !reduce && Math.random() < dt * 2.5) {
      const c = cookies[Math.floor(Math.random() * cookies.length)];
      if (c) steam(c.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.3, 0)));
    }
    for (let k = fx.length - 1; k >= 0; k--) {
      const m = fx[k], u = m.userData;
      u.life -= dt;
      if (u.gravity) u.v.y -= u.gravity * dt;
      m.position.addScaledVector(u.v, dt);
      u.v.multiplyScalar(1 - dt * 2);
      if (u.grow) m.scale.multiplyScalar(1 + u.grow * dt);
      m.material.opacity = Math.max(0, u.life / u.max) * (u.fade ?? 1);
      if (u.life <= 0) { scene.remove(m); fx.splice(k, 1); }
    }
    animate(mrs, t, { reduce });
    if (fx.length > 25 && !reduce) cheer(mrs, t);
    camera.lookAt(0, 0.2, -0.3);
  }

  function resize() {
    camera.aspect = innerWidth / innerHeight;
    const halfV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const dist = Math.max(5.6 / halfV, 7.2 / (halfV * camera.aspect));
    camera.position.set(0, dist * 0.72, dist * 0.7);
    camera.updateProjectionMatrix();
  }

  async function begin(first) {
    perfectBake = false;
    $('kbar').hidden = false;
    $('oven').hidden = true;
    $('cutters').hidden = true;
    prog('');
    startRoll();
    step = 'busy';
    await talk('Mrs. Claus', first
      ? "Hello, Pip! Santa needs his <b>milk and cookies</b> before the big trip. First, <b>roll the dough</b> flat. Drag the rolling pin back and forth!"
      : "Another batch? Wonderful! <b>Roll the dough</b> flat to start.", ["Let's bake!"]);
    hideTalk();
    step = 'roll';
  }

  function start(done) {
    onDone = done;
    setPlace("Mrs. Claus's Kitchen");
    setAction(null);
    showPad(false);
    $('tools').hidden = false;
    for (const id of ['moves', 'undo', 'restart']) $(id).hidden = true;
    resize();
    begin(true);
  }

  // Leaving early from the shared "Go outside" button.
  $('leave').addEventListener('click', () => {
    if (!onDone || $('kbar').hidden) return;
    baking = false;
    $('kbar').hidden = true;
    $('tools').hidden = true;
    hideTalk();
    const cb = onDone;
    onDone = null;
    cb(false);
  });

  const debug = { step: () => step, rollBy: (d) => rollBy(d, new THREE.Vector3(0, 0, 0.2)), stamp, takeOut, bake: () => bake, setBake: (b) => (bake = b), cookies: () => cookies, addChip, keyDown };
  return { scene, camera, start, update, pointerDown, pointerMove, pointerUp, keyDown, resize, debug };
}
