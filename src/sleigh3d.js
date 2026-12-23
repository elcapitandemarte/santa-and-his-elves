// Sleigh Delivery: a top-down scrolling flight over a snowy neighborhood at night,
// in the style of classic vertical arcade games. Houses are spread out across the
// map; fly the sleigh anywhere on screen and drop each present down the right
// chimney, in number order. Santa's
// laser targeting shows where the present will land and locks on (green) near the
// right house, steering the present onto its chimney. Rudolph can slow down, and
// his nose flashes on every good delivery. Two blocks of 25 houses; progress saved.
import * as THREE from 'three';
import { clay, glow, mesh, put, ball, box, cone, cyl, dotTexture, palette as P } from './clay.js';
import { makeReindeer, makeSanta, makeElf, animate } from './characters.js';
import { myElf } from './look.js';
import { present } from './village.js';
import { talk, hideTalk, toast, addStars, setPlace, setHint, setAction, showPad, progress, persist } from './ui.js';
import { sfx, say } from './audio.js';

const $ = (id) => document.getElementById(id);
const BLOCK = 25, GOAL = 50, GAP = 4; // houses per block, total, empty lots between blocks
const ZS = 11, HW = 2.8, HD = 2.6, ROOF_Y = 3.6, SLEIGH_Y = 8.5, GRAVITY = 18, X_MAX = 8.5, OZ_MIN = -7, OZ_MAX = 5;
const COLORS = [
  ['red', '#d8342c'], ['blue', '#3d7be0'], ['green', '#2f8a5a'], ['yellow', '#f2c14e'], ['purple', '#8a5ec8'], ['pink', '#f0a2c4'], ['orange', '#ee8a3a']
];
const colorOf = (n) => COLORS[((n * 2654435761) >>> 0) % COLORS.length];
const blockOf = (n) => (n > BLOCK ? 2 : 1);
const numOf = (n) => ((n - 1) % BLOCK) + 1; // number painted on the house
// Houses are spread across the neighborhood: each one further along than the last,
// at a spot across the map that jumps around (never right next to the previous one).
const slotOf = (n) => numOf(n) + (n > BLOCK ? BLOCK + GAP : 0);
const hash = (n) => (((n * 2246822519) ^ (n * 3266489917 >>> 7)) >>> 0) / 2 ** 32;
const XS = [-7, -3.5, 0, 3.5, 7];
const lanes = [0];
for (let n = 1; n <= GOAL; n++) {
  let l = Math.floor(hash(n) * XS.length);
  if (Math.abs(l - lanes[n - 1]) < 2) l = (l + 2 + Math.floor(hash(n + 99) * 2)) % XS.length;
  lanes.push(l);
}
const houseX = (n) => XS[lanes[n]] + (hash(n + 7) - 0.5) * 1.2;
const houseZ = (n) => -slotOf(n) * ZS + (hash(n + 13) - 0.5) * 2;
/** The house under a point, or null. */
function houseAt(p) {
  const near = Math.round(-p.z / ZS);
  for (let s = near - 1; s <= near + 1; s++) {
    const block2 = s > BLOCK + GAP / 2, num = block2 ? s - BLOCK - GAP : s;
    if (num < 1 || num > BLOCK) continue;
    const n = num + (block2 ? BLOCK : 0);
    if (Math.abs(p.x - houseX(n)) <= HW / 2 + 0.35 && Math.abs(p.z - houseZ(n)) <= HD / 2 + 0.35) return n;
  }
  return null;
}
const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const damp = (dt, k) => 1 - Math.exp(-dt * k); // frame-rate independent smoothing

// Some houses left out cookies and milk for Santa: a bonus when you deliver there.
const mix = (n) => { let h = Math.imul(n ^ 0x5bd1e995, 0x9e3779b1); h ^= h >>> 15; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; return (h >>> 0) / 2 ** 32; };
const hasTreat = (n) => mix(n + 77) < 0.28;

function numberTexture(n, col, treat) {
  const c = document.createElement('canvas');
  c.width = treat ? 400 : 256; c.height = 160;
  const x = c.getContext('2d');
  x.fillStyle = treat ? '#fff3c8' : '#fff8ee';
  x.beginPath(); x.roundRect(8, 8, c.width - 16, 144, 40); x.fill();
  x.lineWidth = 14; x.strokeStyle = col; x.stroke();
  x.fillStyle = '#3a2418';
  x.font = '800 100px "Baloo 2", system-ui, sans-serif';
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(String(n), 128, 88);
  if (treat) {
    // A chocolate chip cookie and a glass of milk.
    x.fillStyle = '#d99a4e'; x.beginPath(); x.arc(262, 82, 40, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#5a3418';
    for (const [dx, dy] of [[-14, -12], [12, -16], [-4, 8], [18, 10], [-20, 14]]) { x.beginPath(); x.arc(262 + dx, 82 + dy, 6, 0, Math.PI * 2); x.fill(); }
    x.fillStyle = '#ffffff'; x.strokeStyle = '#9ab0d0'; x.lineWidth = 5;
    x.beginPath(); x.moveTo(318, 44); x.lineTo(366, 44); x.lineTo(360, 126); x.lineTo(324, 126); x.closePath(); x.fill(); x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createSleigh({ reduce }) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#141c3c');
  scene.fog = new THREE.Fog('#141c3c', 35, 95);
  const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 220);
  scene.add(new THREE.HemisphereLight('#c8d4ff', '#3a3560', 1.05));
  const moon = new THREE.DirectionalLight('#dfe6ff', 1.3);
  moon.castShadow = true;
  moon.shadow.mapSize.set(2048, 2048);
  Object.assign(moon.shadow.camera, { left: -20, right: 20, top: 30, bottom: -30, far: 80 });
  scene.add(moon, moon.target);

  // Sky that travels with the sleigh: moon and stars.
  const sky = new THREE.Group();
  scene.add(sky);
  sky.add(mesh(new THREE.SphereGeometry(3, 32, 20), glow('#fff4d0', 0.9), -18, 30, -80));
  const sp = [];
  for (let i = 0; i < 500; i++) sp.push((Math.random() - 0.5) * 200, 12 + Math.random() * 60, -60 - Math.random() * 40);
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  sky.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ size: 0.6, map: dotTexture(), transparent: true, depthWrite: false, color: '#fff8e0' })));

  // Snowy ground that follows the sleigh.
  const ground = mesh(new THREE.PlaneGeometry(120, 220).rotateX(-Math.PI / 2), clay('#aeb9dd', { bumpScale: 0.05 }), 0, 0, 0);
  ground.castShadow = false;
  scene.add(ground);
  // Scattered pine trees, recycled as the map scrolls.
  const trees = [];
  for (let i = 0; i < 40; i++) {
    const tr = new THREE.Group();
    tr.add(mesh(cyl(0.18, 0.22, 0.7), clay(P.brown), 0, 0.35, 0));
    [[1.1, 1.4, 1.2], [0.85, 1.2, 1.95], [0.55, 1, 2.6]].forEach(([r, h, y]) => tr.add(mesh(cone(r, h), clay(P.pine), 0, y, 0)));
    tr.add(mesh(cone(0.4, 0.4), clay(P.snow), 0, 3.05, 0));
    tr.userData.k = -1;
    scene.add(tr);
    trees.push(tr);
  }
  function syncTrees(z) {
    const first = Math.floor(-z / 4) - 6;
    for (let k = first; k < first + 20; k++) for (let j = 0; j < 2; j++) {
      const id = k * 2 + j, tr = trees[((id % 40) + 40) % 40];
      if (tr.userData.k === id) continue;
      tr.userData.k = id;
      const x = (hash(id + 500) - 0.5) * 30, zz = -k * 4 - hash(id + 900) * 4;
      // Keep trees off the houses.
      const blocked = [0, 1, 2].some((d) => { const s = Math.round(-zz / ZS) + d - 1; const b2 = s > BLOCK + GAP / 2, num = b2 ? s - BLOCK - GAP : s; if (num < 1 || num > BLOCK) return false; const n = num + (b2 ? BLOCK : 0); return Math.abs(x - houseX(n)) < 3 && Math.abs(zz - houseZ(n)) < 3; });
      tr.visible = !blocked;
      tr.position.set(x, 0, zz);
      tr.scale.setScalar(0.55 + hash(id + 3) * 0.4);
    }
  }

  // ---------- Houses (a pool, recycled along the street) ----------
  function makeHouse() {
    const g = new THREE.Group();
    const body = new THREE.Group(); // front of the house faces +z before turning
    g.add(body);
    const wall = mesh(box(HW, 2.6, HD, 0.012), clay('#d8342c'), 0, 1.3, 0);
    body.add(wall);
    const roof = mesh(new THREE.ConeGeometry(2.2, 1.4, 4, 1), clay('#fbfbff'), 0, 3.3, 0);
    roof.rotation.y = Math.PI / 4;
    body.add(roof);
    body.add(mesh(box(0.55, 1.0, 0.55, 0.02), clay('#8a4a36'), 0.3, 3.7, 0.3));
    body.add(mesh(ball(0.32, 1.2), clay('#fbfbff'), 0.3, 4.25, 0.3));
    body.add(mesh(box(0.7, 1.2, 0.1), clay(P.brown), -0.6, 0.6, HD / 2 + 0.02));
    const winMat = new THREE.MeshStandardMaterial({ color: '#2a2a40', emissive: '#ffcf73', emissiveIntensity: 0.15 });
    for (const wx of [0.6]) { const w = mesh(new THREE.BoxGeometry(0.7, 0.6, 0.08), winMat, wx, 1.5, HD / 2 + 0.02); w.castShadow = false; body.add(w); }
    // Lamp post by the front door.
    body.add(mesh(cyl(0.07, 0.09, 2.6), clay('#3a3a4a'), 1.6, 1.3, HD / 2 + 1.2));
    body.add(mesh(ball(0.2), glow('#ffd88a', 1.6), 1.6, 2.7, HD / 2 + 1.2));
    const sign = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true }));
    sign.scale.set(2.4, 1.5, 1);
    sign.position.set(0, 5.4, 1.6);
    g.add(sign);
    const lit = new THREE.PointLight('#ffcf73', 0, 7);
    lit.position.set(0, 2, HD / 2 + 1);
    body.add(lit);
    // Cookies and milk on a little table by the front door (bonus houses only).
    const treat = new THREE.Group();
    treat.add(mesh(cyl(0.55, 0.45, 0.12), clay('#fff8ee'), 0, 0, 0));
    for (const [cx, cz] of [[-0.2, -0.1], [0.15, 0.12], [0.05, -0.25]]) put(treat, mesh(cyl(0.2, 0.2, 0.07), clay('#d99a4e'), cx, 0.1, cz));
    treat.add(mesh(cyl(0.16, 0.13, 0.5), clay('#ffffff'), 0.35, 0.3, -0.15));
    const sparkle = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTexture(), color: '#ffd36a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    sparkle.scale.setScalar(2);
    sparkle.position.y = 0.4;
    treat.add(sparkle);
    treat.position.set(-1.6, 0.9, HD / 2 + 0.9);
    treat.add(mesh(cyl(0.08, 0.08, 0.9), clay(P.brown), 0, -0.45, 0));
    body.add(treat);
    g.userData = { wall, sign, winMat, lit, treat, sparkle, n: -1 };
    return g;
  }
  const POOL = 22;
  const houses = Array.from({ length: POOL }, () => { const h = makeHouse(); h.visible = false; scene.add(h); return h; });
  const houseOf = (n) => houses[n % POOL];
  function syncHouses(from) {
    for (let n = Math.max(1, from - 6); n <= Math.min(GOAL, from + POOL - 7); n++) {
      const h = houseOf(n);
      if (h.userData.n === n) continue;
      h.userData.n = n;
      h.visible = true;
      h.position.set(houseX(n), 0, houseZ(n));
      h.children[0].rotation.y = (hash(n + 21) - 0.5) * 0.8;
      const [, col] = colorOf(n);
      h.userData.wall.material = clay(col);
      h.userData.sign.material.map?.dispose();
      const treat = hasTreat(n);
      h.userData.sign.material.map = numberTexture(numOf(n), col, treat);
      h.userData.sign.scale.set(treat ? 3.75 : 2.4, 1.5, 1);
      h.userData.treat.visible = treat && n > progress.sleighCount;
      h.userData.sign.material.needsUpdate = true;
      const done = n <= progress.sleighCount;
      h.userData.winMat.emissiveIntensity = done ? 1.4 : 0.15;
      h.userData.lit.intensity = done ? 3 : 0;
    }
  }

  // ---------- Sleigh team (built facing +x, turned to fly down -z) ----------
  const holder = new THREE.Group();
  const team = new THREE.Group();
  holder.add(team);
  holder.rotation.y = Math.PI / 2;
  const sled = new THREE.Group();
  sled.add(mesh(box(2.4, 0.9, 1.4, 0.03), clay(P.red), 0, 0.45, 0));
  sled.add(mesh(box(0.8, 0.9, 1.4, 0.03), clay(P.red), -0.9, 1.1, 0));
  sled.add(mesh(box(2.5, 0.12, 1.45), clay(P.gold, { metalness: 0.5, roughness: 0.35 }), 0, 0.92, 0));
  for (const z of [-0.6, 0.6]) {
    const runner = mesh(new THREE.TorusGeometry(1.4, 0.06, 8, 30, Math.PI * 0.6), clay(P.gold, { metalness: 0.5, roughness: 0.35 }), 0.4, 1.2, z);
    runner.rotation.z = Math.PI * 1.2;
    sled.add(runner);
  }
  sled.add(mesh(ball(0.6, 1.5), clay('#7a5a3a'), -0.3, 1.3, 0));
  const santa = makeSanta();
  santa.scale.setScalar(0.45);
  santa.position.set(0.3, 0.4, 0);
  santa.rotation.y = Math.PI / 2;
  sled.add(santa);
  const pip = myElf(makeElf());
  pip.scale.setScalar(0.5);
  pip.position.set(-0.6, 0.6, 0.35);
  pip.rotation.y = Math.PI / 2;
  sled.add(pip);
  team.add(sled);
  const deer = [];
  for (let i = 0; i < 3; i++) for (const z of i === 2 ? [0] : [-0.45, 0.45]) {
    const r = makeReindeer({ rudolph: i === 2 });
    r.scale.setScalar(0.42);
    r.rotation.y = Math.PI / 2;
    r.position.set(2.4 + i * 1.3, 0.3, z);
    team.add(r);
    deer.push(r);
  }
  holder.scale.setScalar(0.85);
  scene.add(holder);
  const rudolph = deer.find((d) => d.userData.rudolph);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTexture(), color: '#ff3030', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  scene.add(halo);

  // ---------- Laser targeting ----------
  const beamMat = new THREE.MeshBasicMaterial({ color: '#ff3b3b', transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 8, 1, true).translate(0, 0.5, 0), beamMat);
  scene.add(beam);
  const cross = new THREE.Group();
  const crossMat = new THREE.MeshBasicMaterial({ color: '#ff3b3b', transparent: true, depthWrite: false, side: THREE.DoubleSide });
  cross.add(new THREE.Mesh(new THREE.RingGeometry(0.6, 0.75, 40), crossMat));
  for (let a = 0; a < 4; a++) { const b = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.55), crossMat); b.position.set(Math.cos(a * Math.PI / 2) * 1, Math.sin(a * Math.PI / 2) * 1, 0); b.rotation.z = a * Math.PI / 2; cross.add(b); }
  const crossWrap = new THREE.Group();
  crossWrap.add(cross);
  cross.rotation.x = -Math.PI / 2;
  scene.add(crossWrap);
  // Beacon over the house that gets the next present.
  const beacon = mesh(cone(0.45, 0.8, 4), glow('#7dff8a', 1.6), 0, 0, 0);
  beacon.rotation.x = Math.PI;
  scene.add(beacon);

  // ---------- Effects ----------
  const fx = [];
  const dot = dotTexture();
  function puff(at, color = '#ffffff', n = 12, speed = 2) {
    for (let i = 0; i < (reduce ? 4 : n); i++) {
      const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color, transparent: true, depthWrite: false, blending: color === '#ffffff' ? THREE.NormalBlending : THREE.AdditiveBlending }));
      m.scale.setScalar(0.5);
      m.position.copy(at);
      const a = Math.random() * Math.PI * 2;
      m.userData = { v: new THREE.Vector3(Math.cos(a) * speed, 1 + Math.random() * 2, Math.sin(a) * speed), life: 0.9, max: 0.9, gravity: 2 };
      scene.add(m); fx.push(m);
    }
  }
  function trail() {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: '#ffd36a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.scale.setScalar(0.35);
    m.position.set(pos.x + (Math.random() - 0.5) * 0.8, pos.y + 0.3, pos.z + 1.4);
    m.userData = { v: new THREE.Vector3(0, -0.2, 0), life: 1.1, max: 1.1 };
    scene.add(m); fx.push(m);
  }

  // ---------- State ----------
  const pos = new THREE.Vector3(0, SLEIGH_Y, 0);
  let vx = 0, vz = 0, oz = 0, scrollZ = 0, steerTo = null, speed = 5, slow = false, slowMul = 1, noseFlash = 0;
  let falling = null, state = 'idle', onDone = null, swoop = null, streak = 0;
  const keys = {};
  const target = () => progress.sleighCount + 1;

  function updateOrder() {
    const n = target();
    const [name, col] = colorOf(n);
    const done = progress.sleighCount - (blockOf(n) - 1) * BLOCK;
    $('order').innerHTML = `<i style="background:${col}"></i><span>Block ${blockOf(n)}: house ${numOf(n)}, the ${name} house${hasTreat(n) ? ' <small>(cookies and milk!)</small>' : ''}</span><small>${done} of ${BLOCK} on this block</small>`;
  }

  function fallTime() {
    const h = pos.y + 0.4 - ROOF_Y;
    return Math.sqrt(2 * h / GRAVITY);
  }
  // Presents drop straight down, so they land right under the sleigh: what you see
  // under the sleigh is where it goes. Is the laser locked on to the right house?
  function predict() {
    const t = fallTime();
    const raw = new THREE.Vector3(pos.x, ROOF_Y, pos.z);
    const n = target(), hx = houseX(n), hz = houseZ(n);
    const lock = Math.abs(raw.x - hx) < HW / 2 + 1.4 && Math.abs(raw.z - hz) < HD / 2 + 1.6;
    return { raw, lock, aim: new THREE.Vector3(hx, ROOF_Y, hz), t };
  }

  function drop() {
    if (state !== 'fly' || falling) return;
    sfx.pop();
    const p = present(...[[P.red, P.gold], [P.blue, P.cream], [P.green, P.red], [P.pink, P.cream]][progress.sleighCount % 4], 0.55);
    p.position.set(pos.x, pos.y + 0.4, pos.z);
    scene.add(p);
    const { lock, aim, t } = predict();
    // Laser guidance: a locked-on present glides onto the chimney.
    const vel = lock
      ? new THREE.Vector3((aim.x - p.position.x) / t, 0, (aim.z - p.position.z) / t)
      : new THREE.Vector3(0, 0, 0);
    falling = { aim: aim.clone(), lock, obj: p, vel, spin: new THREE.Vector3(Math.random() * 4 - 2, Math.random() * 4 - 2, 0) };
  }

  function landedAt(p) {
    return houseAt(p);
  }

  async function resolve(n, at) {
    const want = target();
    if (n === want) {
      progress.sleighCount++;
      persist();
      streak++;
      const h = houseOf(n);
      if (h.userData.n === n) { h.userData.winMat.emissiveIntensity = 1.4; h.userData.lit.intensity = 3; }
      puff(at, '#ffd36a', 18, 2.5);
      sfx.good();
      noseFlash = 1;
      if (hasTreat(n)) {
        // Cookies and milk! Santa enjoys his snack.
        if (h.userData.n === n) h.userData.treat.visible = false;
        addStars(1);
        sfx.star();
        say('Yummy!');
        puff(at.clone().add(new THREE.Vector3(0, 1, 0)), '#ffb35c', 20, 3);
        santaYum = 1.2;
        setTimeout(() => toast('Santa: "Yummy! Cookies and milk!" ★ +1', 1600), 150);
      }
      const c = progress.sleighCount;
      if (c % 5 === 0) addStars(1);
      if (hasTreat(n)) { /* the yummy toast is showing */ } else if (c % 5 === 0) toast(`★ ${numOf(c)} houses on block ${blockOf(c)}!`, 1400); else toast(['Down the chimney!', 'Merry Christmas!', 'Ho ho ho!', 'Perfect drop!'][c % 4], 800);
      if (streak % 5 === 0) speed = Math.min(8, speed + 0.25);
      updateOrder();
      if (c >= GOAL) return finishAll();
      if (c === BLOCK) return nextBlock();
      say(`House ${numOf(c + 1)}`);
    } else {
      streak = 0;
      sfx.oops();
      puff(at, '#ffffff', 14);
      state = 'busy';
      const [name] = colorOf(want);
      await talk('Santa', n ? `Oops, that's <b>house ${numOf(n)}</b>! This present is for <b>house ${numOf(want)}</b>, the ${name} house. Let's loop around and try again!` : `Whoops, it landed in the snow! Let's loop around and try <b>house ${numOf(want)}</b> again.`, ['Try again']);
      hideTalk();
      startSwoop(houseZ(want) + 20, true);
    }
  }

  function startSwoop(toZ, turn) {
    swoop = { fromZ: scrollZ, toZ, fromX: pos.x, fromO: oz, t: 0, turn, dur: turn ? 2.2 : 2.6 };
    state = 'swoop';
  }

  async function nextBlock() {
    state = 'busy';
    sfx.star();
    addStars(3);
    toast('★★★ Block 1 done!', 1800);
    await talk('Santa', '<b>All 25 houses on the first block!</b> Ho ho ho! Rudolph, take us to the <b>second block</b>!', ['Fly to block 2!']);
    hideTalk();
    startSwoop(houseZ(BLOCK + 1) + 20, false);
  }

  async function finishAll() {
    state = 'busy';
    sfx.star();
    setTimeout(() => sfx.jingle(), 300);
    for (let i = 0; i < 6; i++) setTimeout(() => puff(pos.clone().add(new THREE.Vector3(i - 3, 2, 0)), ['#ffd36a', '#ff7a7a', '#7fd0ff'][i % 3], 20, 4), i * 200);
    addStars(3);
    progress.done.sleigh = true;
    persist();
    toast('★★★ Both blocks delivered!', 3000);
    await talk('Santa', "<b>Fifty houses on two blocks!</b> Every child has a present. Ho ho ho, Pip, you and Rudolph are the best delivery team in the world!", ['Back to the North Pole']);
    hideTalk();
    exit(true);
  }

  function exit(finished) {
    state = 'idle';
    $('sbar').hidden = true;
    $('tools').hidden = true;
    $('steer').hidden = true;
    const cb = onDone;
    onDone = null;
    cb?.(finished);
  }

  // ---------- Input ----------
  // Mouse: move to steer, click to drop. Touch: drag to steer, tap to drop.
  let down = null;
  const ray = new THREE.Raycaster(), flyPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -SLEIGH_Y), hitP = new THREE.Vector3();
  // The sleigh flies toward the spot under the pointer (in the sky, at sleigh height).
  function aim(ndc) {
    ray.setFromCamera(ndc, camera);
    if (!ray.ray.intersectPlane(flyPlane, hitP)) return;
    steerTo = { x: THREE.MathUtils.clamp(hitP.x, -X_MAX, X_MAX), o: THREE.MathUtils.clamp(hitP.z - scrollZ, OZ_MIN, OZ_MAX) };
  }
  function pointerDown(ndc, e) { down = { x: e.clientX, y: e.clientY, time: performance.now() }; if (e.pointerType !== 'mouse') aim(ndc); }
  function pointerMove(ndc, e) { if (e.pointerType === 'mouse' || down) aim(ndc); }
  function pointerUp(ndc, e) {
    if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 12 && performance.now() - down.time < 400 && e.target.tagName === 'CANVAS') drop();
    down = null;
  }
  function keyDown(e) {
    const k = e.key.toLowerCase();
    if (k === ' ' || k === 'enter') drop();
    if (k === 'shift') setSlow(!slow);
    if (k === 'v') toggleView();
    const d = { arrowleft: 'l', a: 'l', arrowright: 'r', d: 'r', arrowup: 'u', w: 'u', arrowdown: 'b', s: 'b' }[k];
    if (d) { keys[d] = 1; steerTo = null; }
  }
  addEventListener('keyup', (e) => {
    const d = { arrowleft: 'l', a: 'l', arrowright: 'r', d: 'r', arrowup: 'u', w: 'u', arrowdown: 'b', s: 'b' }[e.key.toLowerCase()];
    if (d) keys[d] = 0;
  });
  for (const [id, dir] of [['steerL', 'l'], ['steerR', 'r'], ['steerU', 'u'], ['steerD', 'b']]) {
    const b = $(id);
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); keys[dir] = 1; steerTo = null; });
    for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, () => (keys[dir] = 0));
  }
  function setSlow(on) {
    if (on === slow) return;
    slow = on;
    $('slow').classList.toggle('on', on);
    $('slow').textContent = on ? 'Rudolph: speed up' : 'Rudolph: slow down';
    sfx.pop();
    if (state === 'fly') toast(on ? 'Rudolph slows down for you!' : 'Full speed ahead!', 900);
  }
  function toggleView() {
    view = view === 'behind' ? 'top' : 'behind';
    $('view').textContent = view === 'behind' ? 'View: behind' : 'View: top';
    sfx.pop();
  }
  $('view').addEventListener('click', () => { if (onDone) toggleView(); });
  $('drop').addEventListener('click', () => { if (onDone) drop(); });
  $('slow').addEventListener('click', () => { if (onDone) setSlow(!slow); });
  $('leave').addEventListener('click', () => { if (onDone && !$('sbar').hidden) { hideTalk(); exit(false); } });

  // ---------- Frame ----------
  let trailT = 0, bank = 0, yaw = 0, lastLand = null, view = 'behind', santaYum = 0;
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), lookGoal = new THREE.Vector3();
  function update(dt, t) {
    slowMul += ((slow ? 0.5 : 1) - slowMul) * damp(dt, 4);
    // Steering: keys push a velocity; the mouse or a drag sets a goal position.
    // Steering in all four directions: keys push a velocity; the pointer sets a goal.
    let wx = 0, wz = 0;
    if (state === 'fly' || state === 'busy') {
      if (keys.l || keys.r || keys.u || keys.b) { wx = ((keys.r ? 1 : 0) - (keys.l ? 1 : 0)) * 9; wz = ((keys.b ? 1 : 0) - (keys.u ? 1 : 0)) * 7; }
      else if (steerTo) { wx = THREE.MathUtils.clamp((steerTo.x - pos.x) * 3, -10, 10); wz = THREE.MathUtils.clamp((steerTo.o - oz) * 3, -8, 8); }
    }
    vx += (wx - vx) * damp(dt, 6);
    vz += (wz - vz) * damp(dt, 6);
    if (state === 'fly') {
      scrollZ -= speed * slowMul * dt;
      pos.x = THREE.MathUtils.clamp(pos.x + vx * dt, -X_MAX, X_MAX);
      oz = THREE.MathUtils.clamp(oz + vz * dt, OZ_MIN, OZ_MAX);
      if (Math.abs(pos.x) >= X_MAX) vx = 0;
      // The target house scrolled off the bottom of the screen? Loop around.
      if (!falling && houseZ(target()) > scrollZ + OZ_MAX + 3) resolve(null, new THREE.Vector3(pos.x, 1, pos.z));
    } else if (state === 'swoop' && swoop) {
      swoop.t = Math.min(1, swoop.t + dt / swoop.dur);
      const e = ease(swoop.t);
      scrollZ = swoop.fromZ + (swoop.toZ - swoop.fromZ) * e;
      pos.x = swoop.fromX * (1 - e);
      oz = swoop.fromO * (1 - e);
      yaw = swoop.turn ? swoop.t * Math.PI * 2 : 0; // a full loop-the-loop spin
      pos.y = SLEIGH_Y + Math.sin(Math.PI * swoop.t) * 3;
      if (swoop.t >= 1) { yaw = 0; swoop = null; vx = vz = 0; steerTo = null; state = 'fly'; say(`House ${numOf(target())}`); }
    }
    pos.z = scrollZ + oz;
    if (state !== 'swoop') pos.y += (SLEIGH_Y - pos.y) * damp(dt, 3);
    const bob = reduce ? 0 : Math.sin(t * 2.2) * 0.22;
    holder.position.set(pos.x, pos.y + bob, pos.z);
    bank += (-vx * 0.05 - bank) * damp(dt, 8);
    holder.rotation.set(0, Math.PI / 2 + yaw, 0);
    team.rotation.x = reduce ? 0 : bank;
    team.rotation.z = reduce ? 0 : Math.sin(t * 2.2 + 1) * 0.04;
    deer.forEach((d, i) => { d.userData.body.position.y = reduce ? 0 : Math.sin(t * 6 + i) * 0.15; animate(d, t, { reduce }); });
    animate(santa, t, { reduce });
    if (santaYum > 0) {
      santaYum = Math.max(0, santaYum - dt);
      santa.position.y = 0.4 + Math.abs(Math.sin(santaYum * 12)) * 0.25 * santaYum;
      santa.userData.arms?.forEach((a) => (a.rotation.x = -2.2 * Math.min(1, santaYum * 2)));
    }
    for (const h of houses) if (h.userData.treat.visible) h.userData.sparkle.material.opacity = 0.5 + (reduce ? 0 : Math.sin(t * 5 + h.userData.n) * 0.4);
    if ((trailT += dt) > 0.04 && state !== 'idle' && !reduce) { trailT = 0; trail(); }

    // Rudolph's nose: brighter while slowing down, a big flash on a good drop.
    noseFlash = Math.max(0, noseFlash - dt * 0.8);
    const boost = noseFlash * 9 + (slow ? 1.5 : 0);
    rudolph.userData.nose.material.emissiveIntensity += boost;
    rudolph.userData.noseLight.intensity += boost * 6;
    rudolph.userData.nose.getWorldPosition(halo.position);
    halo.material.opacity = Math.min(1, noseFlash * 1.2 + (slow ? 0.35 : 0));
    halo.scale.setScalar(1.5 + noseFlash * 4 + (reduce ? 0 : Math.sin(t * 8) * 0.2));

    // Laser beam and crosshair.
    const pr = predict();
    const land = pr.lock ? pr.aim : pr.raw;
    const n = landedAt(land);
    const ly = pr.lock || n ? ROOF_Y + 0.9 : 0.06;
    const col = pr.lock ? '#3dff6a' : '#ff3b3b';
    beamMat.color.set(col);
    crossMat.color.set(col);
    crossWrap.position.set(land.x, ly, land.z);
    cross.rotation.z = reduce ? 0 : t * 1.5;
    crossWrap.scale.setScalar(pr.lock ? 1.1 + (reduce ? 0 : Math.sin(t * 10) * 0.08) : 0.85);
    const from = new THREE.Vector3(pos.x, holder.position.y + 0.2, pos.z - 0.3), to = new THREE.Vector3(land.x, ly, land.z);
    beam.position.copy(from);
    beam.scale.set(1, from.distanceTo(to), 1);
    beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.sub(from).normalize());
    beam.visible = crossWrap.visible = state === 'fly' && !falling;
    beacon.visible = state === 'fly' || state === 'swoop';
    beacon.position.set(houseX(target()), 6.9 + (reduce ? 0 : Math.sin(t * 4) * 0.2), houseZ(target()));
    beacon.rotation.y = t * 2;

    if (falling) {
      const f = falling;
      f.vel.y -= GRAVITY * dt;
      f.obj.position.addScaledVector(f.vel, dt);
      f.obj.rotation.x += f.spin.x * dt;
      f.obj.rotation.y += f.spin.y * dt;
      const on = landedAt(f.obj.position);
      const floorY = on ? ROOF_Y : 0.2;
      if (f.obj.position.y <= floorY) {
        scene.remove(f.obj);
        falling = null;
        lastLand = { at: f.obj.position.clone(), on, want: target(), aim: f.aim, lock: f.lock };
        resolve(on, f.obj.position.clone());
      }
    }

    syncHouses(target());
    syncTrees(scrollZ);
    for (let k = fx.length - 1; k >= 0; k--) {
      const m = fx[k], u = m.userData;
      u.life -= dt;
      if (u.gravity) u.v.y -= u.gravity * dt;
      m.position.addScaledVector(u.v, dt);
      m.material.opacity = Math.max(0, u.life / u.max);
      if (u.life <= 0) { scene.remove(m); fx.splice(k, 1); }
    }
    ground.position.z = scrollZ - 60;
    sky.visible = false;
    moon.position.set(pos.x - 12, 30, pos.z + 10);
    moon.target.position.set(pos.x, 0, pos.z - 12);

    // Top-down camera that scrolls with the map, tilted just a little.
    if (view === 'behind') {
      // Above and just behind the sleigh, following it, so the spot under it is easy to judge.
      camPos.set(pos.x * 0.85, pos.y + 13 + camExtra * 0.5, pos.z + 9 + camExtra * 0.4);
      lookGoal.set(pos.x * 0.9, 0, pos.z - 7);
    } else {
      // Straight down over the sleigh.
      camPos.set(pos.x * 0.6, 34 + camExtra, scrollZ + 3);
      lookGoal.set(pos.x * 0.6, 0, scrollZ - 3);
    }
    if (snapCam) { camera.position.copy(camPos); camLook.copy(lookGoal); snapCam = false; }
    camera.position.lerp(camPos, damp(dt, 5));
    camLook.lerp(lookGoal, damp(dt, 6));
    camera.lookAt(camLook);
  }

  let camExtra = 0, snapCam = true;
  function resize() {
    camera.aspect = innerWidth / innerHeight;
    // Keep the whole width of the neighborhood in view on narrow screens.
    const halfW = 11, dist = 42;
    camera.fov = Math.max(48, THREE.MathUtils.radToDeg(2 * Math.atan(halfW / (dist * camera.aspect))));
    camExtra = 0;
    camera.updateProjectionMatrix();
  }

  async function start(done) {
    onDone = done;
    progress.sleighCount ||= 0;
    if (progress.sleighCount >= GOAL) progress.sleighCount = 0;
    setSlow(false);
    setPlace('Sleigh Delivery');
    setAction(null);
    showPad(false);
    $('tools').hidden = false;
    for (const id of ['moves', 'undo', 'restart']) $(id).hidden = true;
    $('sbar').hidden = false;
    $('steer').hidden = false;
    setHint('Fly with the mouse, a drag, or the arrow keys. Presents drop straight down: line the sleigh up over the house. Space drops, Shift slows down, V changes the view.');
    resize();
    speed = 6;
    streak = 0;
    vx = 0;
    steerTo = null;
    yaw = 0;
    scrollZ = houseZ(target()) + 22;
    oz = 0;
    vz = 0;
    pos.set(0, SLEIGH_Y, scrollZ);
    snapCam = true;
    syncHouses(target());
    updateOrder();
    state = 'busy';
    const first = progress.sleighCount === 0;
    await talk('Santa', first
      ? "Hop in, Pip! Tonight we deliver to <b>two neighborhoods of 25 houses</b>, all spread out. Fly us over each house <b>in number order</b> (the green arrow points to the next one). My <b>laser</b> turns <b>green</b> when it locks on. Need more time? Ask <b>Rudolph to slow down</b>!"
      : `Welcome back, Pip! Next stop is <b>block ${blockOf(target())}, house ${numOf(target())}</b>. ${GOAL - progress.sleighCount} houses to go!`, ['Fly!']);
    hideTalk();
    sfx.jingle();
    state = 'fly';
    say(`House ${numOf(target())}`);
  }

  const debug = {
    state: () => state, pos: () => pos.clone(), target, drop, slow: setSlow, lock: () => predict().lock,
    last: () => lastLand, steer: (x, o = 0) => (steerTo = { x, o }), scroll: () => scrollZ, houseX: (n) => houseX(n), houseZ: (n) => houseZ(n), count: () => progress.sleighCount
  };
  return { scene, camera, start, update, pointerDown, pointerMove, pointerUp, keyDown, resize, debug };
}
