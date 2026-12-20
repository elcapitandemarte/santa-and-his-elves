// Reindeer Stable: a line-up puzzle. Every stall has a feed bucket with a reindeer's
// name on it, plus one empty spare stall. The reindeer are standing in the wrong
// stalls. Tap a reindeer and it walks into whichever stall is empty. Use the empty
// stall as a parking spot to get every reindeer to its own bucket, then they eat.
// The fewest moves is (reindeer out of place) + (loops of reindeer swapping places),
// so planning which reindeer to move first matters.
import * as THREE from 'three';
import { clay, mesh, put, ball, box, cyl, cone, dotTexture, palette as P } from './clay.js';
import { makeReindeer, animate } from './characters.js';
import { talk, hideTalk, toast, addStars, setPlace, setHint, setAction, showPad, progress, persist } from './ui.js';
import { sfx, say } from './audio.js';

const $ = (id) => document.getElementById(id);
const NAMES = ['Dasher', 'Dancer', 'Prancer', 'Vixen', 'Comet', 'Cupid', 'Donner', 'Blitzen', 'Rudolph'];
const COATS = ['#9a6a44', '#8a5e3c', '#a8794f', '#7a5236', '#b08a5c', '#946640', '#85603e', '#a0704a', '#9a6a44'];
// Reindeer count and minimum number of loops per puzzle.
const LEVELS = [{ n: 3, loops: 1 }, { n: 4, loops: 1 }, { n: 5, loops: 2 }, { n: 6, loops: 2 }, { n: 7, loops: 2 }, { n: 8, loops: 3 }, { n: 9, loops: 3 }];
const SW = 2.5, LANE = 2.5, STALL_Z = -1.3;

function nameTexture(name) {
  const c = document.createElement('canvas');
  c.width = 384; c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = name ? '#fff8ee' : '#e8dcc8';
  x.beginPath(); x.roundRect(6, 6, 372, 116, 30); x.fill();
  x.lineWidth = 10; x.strokeStyle = name === 'Rudolph' ? '#d8342c' : name ? '#2f8a5a' : '#a08a6a'; x.stroke();
  x.fillStyle = name ? '#3a2418' : '#7a6650';
  x.font = `800 ${name && name.length > 6 ? 62 : 70}px "Baloo 2", system-ui, sans-serif`;
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(name || 'Spare stall', 192, 70);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/** Loops in the arrangement: groups of misplaced reindeer that sit in each other's stalls. */
function countLoops(pos, home) {
  const seen = new Set();
  let loops = 0;
  pos.forEach((name, i) => {
    if (!name || home[i] === name || seen.has(i)) return;
    let j = i, empty = false;
    while (!seen.has(j)) { seen.add(j); const n = pos[j]; if (!n) { empty = true; break; } j = home.indexOf(n); }
    if (!empty) loops++;
  });
  return loops;
}
const misplaced = (pos, home) => pos.filter((n, i) => n && home[i] !== n).length;
const fewest = (pos, home) => misplaced(pos, home) + countLoops(pos, home);

/** Best next move: which stall's reindeer should walk into the empty stall. */
function bestMove(pos, home) {
  const e = pos.indexOf(null);
  if (home[e]) return pos.indexOf(home[e]); // the owner of the empty stall walks home
  return pos.findIndex((n, i) => n && home[i] !== n); // break a loop
}

export function createStable({ reduce }) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#4a2e20');
  const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.1, 100);
  scene.add(new THREE.HemisphereLight('#ffe8c8', '#4a2e20', 1.3));
  const key = new THREE.DirectionalLight('#ffe0b0', 2);
  key.position.set(-4, 10, 8);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -14, right: 14, top: 10, bottom: -6 });
  scene.add(key);
  for (const x of [-8, 0, 8]) { const l = new THREE.PointLight('#ffb35c', 8, 11); l.position.set(x, 4.5, 2); scene.add(l); }

  // Barn: plank floor with hay, back wall with planks.
  scene.add(mesh(new THREE.PlaneGeometry(60, 40).rotateX(-Math.PI / 2), clay('#8a5a3a'), 0, 0, 0));
  for (let i = 0; i < 50; i++) put(scene, mesh(box(0.6, 0.03, 0.05), clay('#e2b85c'), (Math.random() - 0.5) * 24, 0.02, Math.random() * 7 - 2.5)).rotation.y = Math.random() * 3;
  scene.add(mesh(box(36, 9, 0.4, 0.004), clay('#9a3a2a'), 0, 4.5, -3.2));
  for (let i = -9; i <= 9; i++) scene.add(mesh(box(0.12, 9, 0.1), clay('#7a2a1e'), i * 2, 4.5, -2.95));

  // Stalls are rebuilt for each puzzle, since the count changes.
  const stallRoot = new THREE.Group();
  scene.add(stallRoot);
  let stalls = []; // { x, name (bucket owner or null for spare), sign, bucket, glow }
  let deer = {}; // name -> reindeer group
  let pos = []; // pos[i] = name of reindeer standing in stall i, or null
  let home = []; // home[i] = name on stall i's bucket, or null for the spare stall

  function buildStalls(count) {
    stallRoot.clear();
    stalls = [];
    for (let i = 0; i <= count; i++) {
      const x = (i - count / 2) * SW;
      stallRoot.add(mesh(box(0.22, 2, 3, 0.01), clay('#6b4326'), x, 1, -1.5));
      stallRoot.add(mesh(box(0.3, 0.28, 0.3), clay('#5b3826'), x, 2.1, 0));
    }
    for (let i = 0; i < count; i++) {
      const x = (i - (count - 1) / 2) * SW;
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.95, 0.65), new THREE.MeshBasicMaterial({ transparent: true }));
      sign.position.set(x, 3.55, 0.05);
      stallRoot.add(sign);
      const bucket = new THREE.Group();
      bucket.add(mesh(cyl(0.42, 0.34, 0.6), clay('#c8ccd8', { metalness: 0.5, roughness: 0.4 }), 0, 0.3, 0));
      put(bucket, mesh(new THREE.TorusGeometry(0.42, 0.04, 8, 30), clay('#9aa0b0', { metalness: 0.5, roughness: 0.4 }), 0, 0.6, 0)).rotation.x = Math.PI / 2;
      bucket.position.set(x + 0.72, 0, 0.45);
      stallRoot.add(bucket);
      const glow = mesh(new THREE.RingGeometry(0.9, 1.1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffe27a', transparent: true, opacity: 0 }), x, 0.04, STALL_Z);
      stallRoot.add(glow);
      stalls.push({ x, sign, bucket, glow, food: null });
    }
  }

  function setSigns() {
    stalls.forEach((s, i) => {
      s.sign.material.map?.dispose();
      s.sign.material.map = nameTexture(home[i]);
      s.sign.material.needsUpdate = true;
      s.bucket.visible = !!home[i];
    });
  }

  function placeDeer() {
    for (const d of Object.values(deer)) scene.remove(d);
    deer = {};
    pos.forEach((n, i) => {
      if (!n) return;
      const d = makeReindeer({ rudolph: n === 'Rudolph', coat: COATS[NAMES.indexOf(n)] });
      d.scale.setScalar(0.78);
      d.position.set(stalls[i].x, 0, STALL_Z);
      d.userData.name = n;
      scene.add(d);
      deer[n] = d;
    });
  }

  // Name tag that floats over each reindeer so players can match names to buckets.
  const tags = {};
  function refreshTags() {
    for (const t of Object.values(tags)) t.parent?.remove(t);
    for (const [n, d] of Object.entries(deer)) {
      const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: nameTexture(n), depthTest: false }));
      tag.scale.set(1.8, 0.6, 1);
      tag.position.set(0, 3.25, 0.4);
      tag.renderOrder = 5;
      d.add(tag);
      tags[n] = tag;
    }
  }

  // Effects
  const fx = [];
  const dot = dotTexture();
  function hearts(at, n = 10) {
    for (let i = 0; i < (reduce ? 3 : n); i++) {
      const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: i % 2 ? '#ff6a8a' : '#ffd36a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      m.scale.setScalar(0.4);
      m.position.copy(at);
      m.userData = { v: new THREE.Vector3((Math.random() - 0.5) * 2, 1.5 + Math.random() * 1.5, (Math.random() - 0.5)), life: 1, max: 1 };
      scene.add(m); fx.push(m);
    }
  }
  const wait = (ms) => new Promise((r) => setTimeout(r, reduce ? Math.min(ms, 120) : ms));

  // ---------- Walking ----------
  let walker = null; // { d, path: [Vector3], seg, t, done }
  function walk(d, toX) {
    const from = d.position.clone();
    const path = [from, new THREE.Vector3(from.x, 0, LANE), new THREE.Vector3(toX, 0, LANE), new THREE.Vector3(toX, 0, STALL_Z)];
    return new Promise((done) => { walker = { d, path, seg: 0, t: 0, walkT: 0, done }; });
  }

  // ---------- Puzzle state ----------
  let levelIdx = 0, moves = 0, history = [], busy = true, onDone = null, active = false, startPos = [];

  function newLevel(i) {
    levelIdx = i;
    const { n, loops } = LEVELS[i];
    const names = shuffle([...NAMES.filter((x) => x !== 'Rudolph')]).slice(0, n - 1).concat('Rudolph');
    const spare = Math.floor(Math.random() * (n + 1));
    for (let tries = 0; tries < 500; tries++) {
      const order = shuffle([...names]);
      home = [...order.slice(0, spare), null, ...order.slice(spare)];
      // Reindeer start in other reindeer's stalls; the spare stall starts empty.
      const mixed = shuffle([...names]);
      pos = home.map((h) => (h ? mixed.pop() : null));
      if (misplaced(pos, home) === n && countLoops(pos, home) >= loops) break;
    }
    startPos = [...pos];
    buildStalls(n + 1);
    setSigns();
    placeDeer();
    refreshTags();
    moves = 0;
    history = [];
    resize();
    renderTools();
  }

  function restart() {
    pos = [...startPos];
    placeDeer();
    refreshTags();
    moves = 0;
    history = [];
    renderTools();
  }

  function renderTools() {
    $('moves').textContent = `Puzzle ${levelIdx + 1} of ${LEVELS.length} · Moves ${moves} · Goal ${fewest(startPos, home)}`;
    $('undo').disabled = !history.length;
    const home_ = pos.filter((n, i) => n && home[i] === n).length;
    $('kprog').textContent = `${home_} of ${LEVELS[levelIdx].n} at their bucket`;
  }

  async function moveFrom(i) {
    if (busy || i == null || i < 0 || !pos[i]) return;
    const e = pos.indexOf(null);
    const n = pos[i], d = deer[n];
    busy = true;
    hideTalk();
    sfx.pop();
    history.push([...pos]);
    pos[e] = n;
    pos[i] = null;
    moves++;
    renderTools();
    await walk(d, stalls[e].x);
    if (home[e] === n) {
      sfx.good();
      hearts(new THREE.Vector3(stalls[e].x, 2.6, STALL_Z + 0.5), 6);
    }
    busy = false;
    if (pos.every((x, k) => !x || home[k] === x)) solved();
  }

  function undo() {
    if (busy || !history.length) return;
    pos = history.pop();
    moves = Math.max(0, moves - 1);
    placeDeer();
    refreshTags();
    renderTools();
    sfx.pop();
  }

  async function solved() {
    busy = true;
    const par = fewest(startPos, home), perfect = moves <= par;
    // Food lands in every bucket, then everyone munches.
    sfx.jingle();
    for (const s of stalls) {
      if (!s.bucket.visible) continue;
      const c = new THREE.Group();
      put(c, mesh(cone(0.12, 0.6), clay('#ff8a2a'), 0, 0, 0)).rotation.z = Math.PI / 2;
      put(c, mesh(cone(0.05, 0.25), clay(P.green), -0.38, 0, 0)).rotation.z = -Math.PI / 2;
      c.position.set(s.x + 0.72, 4.5, 0.45);
      stallRoot.add(c);
      s.food = c;
    }
    const t0 = performance.now();
    await new Promise((r) => {
      const step = () => {
        const k = Math.min(1, (performance.now() - t0) / 500);
        for (const s of stalls) if (s.food) s.food.position.y = 4.5 - 3.9 * k * k;
        k < 1 ? requestAnimationFrame(step) : r();
      };
      step();
    });
    sfx.star();
    eating = 1.4;
    stalls.forEach((s, i) => s.bucket.visible && setTimeout(() => hearts(new THREE.Vector3(s.x, 2.5, STALL_Z + 0.6)), i * 90));
    addStars(2);
    if (perfect) addStars(1);
    toast(perfect ? '★★★ Perfect! Fewest moves!' : '★★ Yum! Everyone is eating!', 1800);
    say(perfect ? 'Perfect! Everyone is eating!' : 'Yum! Everyone is eating!');
    progress.stableLevel = Math.max(progress.stableLevel || 0, levelIdx + 1);
    persist();
    await wait(1600);
    for (const s of stalls) if (s.food) { stallRoot.remove(s.food); s.food = null; }
    const last = levelIdx === LEVELS.length - 1;
    if (last) return finish();
    const tip = perfect ? '' : ` You used ${moves} moves; it can be done in <b>${par}</b>. Can you find the shortcut next time?`;
    const c = await talk('Rudolph', `Every reindeer is at the right bucket. Thank you, Pip!${tip}`, ['Next puzzle', 'Try this one again', 'Go outside']);
    hideTalk();
    if (c === 'Next puzzle') return startLevel(levelIdx + 1);
    if (c === 'Try this one again') { restart(); busy = false; return; }
    exit(true);
  }

  async function startLevel(i) {
    newLevel(i);
    busy = true;
    if (i === 0) {
      await talk('Rudolph', "Oh no, Pip! We all wandered into the <b>wrong stalls</b>, and we can only eat from the bucket with <b>our own name</b>. Tap a reindeer and it walks into the <b>empty stall</b>. Can you line us up?", ["Let's line them up!"]);
    } else if (i === 2) {
      await talk('Rudolph', 'Tricky! Some of us are <b>swapped</b>. Park one of us in the empty stall to make room, then the rest can walk home.', ['Got it!']);
    } else {
      talk('Rudolph', `Puzzle ${i + 1}: <b>${LEVELS[i].n} hungry reindeer</b>! Try to do it in <b>${fewest(startPos, home)} moves</b>.`);
    }
    if (i === 0 || i === 2) hideTalk();
    busy = false;
  }

  async function finish() {
    busy = true;
    progress.done.stable = true;
    persist();
    sfx.star();
    setTimeout(() => sfx.jingle(), 300);
    toast('Every puzzle solved!', 2000);
    const c = await talk('Rudolph', "You solved every stable puzzle! All nine of us are full, and we have the energy to <b>pull Santa's sleigh</b> all night!", ['Back outside', 'Play again']);
    hideTalk();
    if (c === 'Play again') return startLevel(0);
    exit(true);
  }

  function exit(finished) {
    active = false;
    $('kbar').hidden = true;
    $('tools').hidden = true;
    busy = true;
    document.body.style.cursor = '';
    const cb = onDone;
    onDone = null;
    cb?.(finished);
  }

  // ---------- Input ----------
  const ray = new THREE.Raycaster(), floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  function stallAt(ndc) {
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(Object.values(deer), true)[0];
    if (hit) {
      let o = hit.object;
      while (o && !o.userData.name) o = o.parent;
      if (o) return pos.indexOf(o.userData.name);
    }
    const p = ray.ray.intersectPlane(floor, new THREE.Vector3());
    if (!p || p.z > 0.8 || p.z < -3) return null;
    const i = stalls.findIndex((s) => Math.abs(p.x - s.x) < SW / 2);
    return i < 0 ? null : i;
  }
  let hover = null;
  function pointerDown(ndc) { const i = stallAt(ndc); if (i != null && pos[i]) moveFrom(i); }
  function pointerMove(ndc) { hover = stallAt(ndc); document.body.style.cursor = hover != null && pos[hover] && !busy ? 'pointer' : ''; }
  function pointerUp() {}
  function keyDown(e) {
    const n = parseInt(e.key, 10);
    if (n >= 1 && n <= stalls.length) moveFrom(n - 1);
    if (e.key.toLowerCase() === 'z' && (e.ctrlKey || e.metaKey)) undo();
  }
  $('undo').addEventListener('click', () => { if (active) undo(); });
  $('restart').addEventListener('click', () => { if (active && !busy) { sfx.pop(); restart(); } });
  $('leave').addEventListener('click', () => { if (onDone && active) { hideTalk(); exit(false); } });

  let eating = 0;
  function update(dt, t) {
    if (walker) {
      const w = walker, a = w.path[w.seg], b = w.path[w.seg + 1];
      const len = Math.max(0.01, a.distanceTo(b));
      w.t += (dt * 5.5) / len;
      w.walkT += dt * 12;
      const k = Math.min(1, w.t);
      w.d.position.lerpVectors(a, b, k);
      const dir = b.clone().sub(a);
      if (dir.lengthSq() > 1e-4) {
        let diff = Math.atan2(dir.x, dir.z) - w.d.rotation.y;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        w.d.rotation.y += diff * Math.min(1, dt * 14);
      }
      animate(w.d, t, { moving: true, walkT: w.walkT, reduce });
      if (k >= 1) {
        w.seg++;
        w.t = 0;
        if (w.seg >= w.path.length - 1) { walker = null; w.d.userData.turnHome = true; w.done(); }
      }
    }
    for (const d of Object.values(deer)) {
      if (walker && walker.d === d) continue;
      // Turn to face the front after walking in.
      let diff = -d.rotation.y;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      d.rotation.y += diff * Math.min(1, dt * 6);
      animate(d, t, { reduce });
      if (eating > 0) d.userData.head.rotation.x = 0.5 + Math.sin(t * 18) * 0.15;
    }
    if (eating > 0) {
      eating -= dt;
      if (eating <= 0) for (const d of Object.values(deer)) d.userData.head.rotation.x = 0;
    }
    // Glow under the empty stall, and highlight the reindeer you are pointing at.
    const e = pos.indexOf(null);
    stalls.forEach((s, i) => {
      const want = i === e && !busy ? 0.55 + (reduce ? 0 : Math.sin(t * 4) * 0.25) : 0;
      s.glow.material.opacity += (want - s.glow.material.opacity) * Math.min(1, dt * 8);
    });
    for (const [n, d] of Object.entries(deer)) {
      const lift = hover != null && pos[hover] === n && !busy ? 0.12 : 0;
      d.position.y += (lift - d.position.y) * Math.min(1, dt * 12);
    }
    for (let k = fx.length - 1; k >= 0; k--) {
      const m = fx[k], u = m.userData;
      u.life -= dt;
      m.position.addScaledVector(u.v, dt);
      m.material.opacity = Math.max(0, u.life / u.max);
      if (u.life <= 0) { scene.remove(m); fx.splice(k, 1); }
    }
  }

  function resize() {
    camera.aspect = innerWidth / innerHeight;
    const halfV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const halfW = (stalls.length || 6) * SW / 2 + 0.6;
    const dist = Math.max(4.6 / halfV, halfW / (halfV * camera.aspect));
    camera.position.set(0, 1.5 + dist * 0.42, 1 + dist * 0.9);
    camera.lookAt(0, 0.9, 0);
    camera.updateProjectionMatrix();
  }

  async function start(done) {
    onDone = done;
    active = true;
    setPlace('Reindeer Stable');
    setAction(null);
    showPad(false);
    $('tools').hidden = false;
    for (const id of ['moves', 'undo', 'restart']) $(id).hidden = false;
    $('kbar').hidden = false;
    $('oven').hidden = true;
    $('cutters').hidden = true;
    setHint('Tap a reindeer to walk it into the empty stall, or press its stall number (1, 2, 3...). Ctrl+Z undoes.');
    const resume = Math.min(progress.stableLevel || 0, LEVELS.length - 1);
    startLevel(progress.done.stable ? 0 : resume);
  }

  const debug = {
    pos: () => [...pos], home: () => [...home], busy: () => busy, level: () => levelIdx, moves: () => moves,
    best: () => bestMove(pos, home), par: () => fewest(startPos, home), moveFrom
  };
  return { scene, camera, start, update, pointerDown, pointerMove, pointerUp, keyDown, resize, debug };
}
