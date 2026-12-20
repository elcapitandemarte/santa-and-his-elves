// Reindeer Stable: a line-up puzzle. Each stall holds a line of reindeer, and only the
// reindeer at the front of a line can walk out. Pick a stall, then pick another stall
// with room, and the front reindeer walks over and joins the front of that line.
// Name posts beside each spot show who should stand where, from the back of the
// stall to the front. Stuck? Press Help! for a spare stall (no perfect bonus then).
// Puzzles come from tools/gen-stable.mjs, which proves each one solvable and finds
// its fewest moves.
import * as THREE from 'three';
import { clay, mesh, put, box, cyl, cone, dotTexture, palette as P } from './clay.js';
import { makeReindeer, animate } from './characters.js';
import { talk, hideTalk, toast, addStars, setPlace, setHint, setAction, showPad, progress, persist } from './ui.js';
import { sfx, say } from './audio.js';
import { STABLE_LEVELS as LEVELS } from './stable-levels.js';

const $ = (id) => document.getElementById(id);
const NAMES = ['Dasher', 'Dancer', 'Prancer', 'Vixen', 'Comet', 'Cupid', 'Donner', 'Blitzen', 'Rudolph'];
const COATS = ['#9a6a44', '#8a5e3c', '#a8794f', '#7a5236', '#b08a5c', '#946640', '#85603e', '#a0704a', '#9a6a44'];
const SW = 3.0, SL = 1.55, FRONT_Z = 0.6, LANE = 2.6, DEER_X = -0.62, POST_X = 0.6;

function label(text, { bg = '#fff8ee', edge = '#2f8a5a', ink = '#3a2418', w = 384, h = 128, size = 66 } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d');
  x.fillStyle = bg;
  x.beginPath(); x.roundRect(6, 6, w - 12, h - 12, Math.min(30, h / 3)); x.fill();
  x.lineWidth = 10; x.strokeStyle = edge; x.stroke();
  x.fillStyle = ink;
  x.font = `800 ${text.length > 7 ? size * 0.85 : size}px "Baloo 2", system-ui, sans-serif`;
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(text, w / 2, h / 2 + 4);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const nameTex = {};
const tagTexture = (n) => (nameTex[n] ||= label(n, { edge: n === 'Rudolph' ? '#d8342c' : '#2f8a5a' }));

export function createStable({ reduce }) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#4a2e20');
  const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.1, 100);
  scene.add(new THREE.HemisphereLight('#ffe8c8', '#4a2e20', 1.35));
  const key = new THREE.DirectionalLight('#ffe0b0', 2);
  key.position.set(-4, 12, 9);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -12, right: 12, top: 10, bottom: -8 });
  scene.add(key);
  for (const x of [-6, 0, 6]) { const l = new THREE.PointLight('#ffb35c', 7, 12); l.position.set(x, 4.5, 2); scene.add(l); }

  // Barn: plank floor with hay, back wall.
  scene.add(mesh(new THREE.PlaneGeometry(60, 40).rotateX(-Math.PI / 2), clay('#8a5a3a'), 0, 0, 0));
  for (let i = 0; i < 60; i++) put(scene, mesh(box(0.6, 0.03, 0.05), clay('#e2b85c'), (Math.random() - 0.5) * 26, 0.02, Math.random() * 9 - 4)).rotation.y = Math.random() * 3;
  scene.add(mesh(box(36, 9, 0.4, 0.004), clay('#9a3a2a'), 0, 4.5, -4.6));
  for (let i = -9; i <= 9; i++) scene.add(mesh(box(0.12, 9, 0.1), clay('#7a2a1e'), i * 2, 4.5, -4.35));

  // ---------- Puzzle state ----------
  let levelIdx = 0, cap = 3, goal = [], lines = [], startLines = [], moves = 0, history = [];
  let help = false, usedHelp = false, picked = null, busy = true, onDone = null, active = false;
  const deer = {}; // name -> reindeer group
  const stallRoot = new THREE.Group();
  scene.add(stallRoot);
  let stalls = []; // { x, ring, badge, posts }

  const capOf = (i) => (help && i === lines.length - 1 ? 1 : cap);
  const slotZ = (j, c = cap) => FRONT_Z - (c - 1 - j) * SL;
  const stallX = (i) => (i - (lines.length - 1) / 2) * SW;

  function buildStalls() {
    stallRoot.clear();
    stalls = [];
    const n = lines.length, depth = cap * SL + 0.6;
    for (let i = 0; i <= n; i++) {
      const x = (i - n / 2) * SW;
      stallRoot.add(mesh(box(0.22, 1.1, depth, 0.01), clay('#6b4326'), x, 0.55, FRONT_Z + 0.75 - depth / 2));
      stallRoot.add(mesh(box(0.3, 0.26, 0.3), clay('#5b3826'), x, 1.2, FRONT_Z + 0.75));
    }
    lines.forEach((_, i) => {
      const x = stallX(i), spare = help && i === n - 1;
      const ring = mesh(new THREE.RingGeometry(1.05, 1.25, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffe27a', transparent: true, opacity: 0 }), x, 0.04, FRONT_Z + 1.5);
      stallRoot.add(ring);
      const badge = new THREE.Sprite(new THREE.SpriteMaterial({ map: label(spare ? 'Spare' : String(i + 1), { w: 192, h: 128, size: 80, edge: spare ? '#c9a24a' : '#5b3826', bg: spare ? '#fff3c8' : '#fff8ee' }) }));
      badge.scale.set(1.1, 0.72, 1);
      badge.position.set(x, 4.3, FRONT_Z - cap * SL + 0.6);
      stallRoot.add(badge);
      // Name posts: who should stand in each spot (none for the spare stall).
      const posts = [];
      const c = capOf(i);
      for (let j = 0; j < c; j++) {
        const who = spare ? null : goal[i][j];
        const z = slotZ(j, c);
        // A little wooden board on the floor beside the spot, tilted up to be read.
        stallRoot.add(mesh(box(1.25, 0.08, 0.55), clay('#6b4326'), x + POST_X, 0.2, z));
        if (!who) continue;
        const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.14, 0.38), new THREE.MeshBasicMaterial({ map: tagTexture(who), transparent: true }));
        plate.position.set(x + POST_X, 0.26, z + 0.02);
        plate.rotation.x = -0.75;
        stallRoot.add(plate);
        const lamp = mesh(new THREE.SphereGeometry(0.09, 12, 8), new THREE.MeshBasicMaterial({ color: '#555555' }), x + POST_X, 0.3, z - 0.32);
        stallRoot.add(lamp);
        posts.push({ who, j, lamp });
      }
      stalls.push({ x, ring, badge, posts });
    });
  }

  function makeDeer() {
    for (const d of Object.values(deer)) scene.remove(d);
    for (const k in deer) delete deer[k];
    for (const n of lines.flat()) {
      const d = makeReindeer({ rudolph: n === 'Rudolph', coat: COATS[NAMES.indexOf(n)] });
      d.scale.setScalar(0.7);
      d.userData.name = n;
      const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: tagTexture(n), depthTest: false }));
      tag.scale.set(1.7, 0.57, 1);
      tag.position.set(0, 3.6, 0.3);
      tag.renderOrder = 5;
      d.add(tag);
      scene.add(d);
      deer[n] = d;
    }
  }
  function snapDeer() {
    lines.forEach((line, i) => line.forEach((n, j) => {
      const d = deer[n];
      d.position.set(stallX(i) + DEER_X, 0, slotZ(j, capOf(i)));
      d.rotation.y = 0;
    }));
  }

  // ---------- Effects ----------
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

  // ---------- Walking: a smooth curve out of one stall and into another ----------
  let walker = null;
  function walk(d, toX, toZ) {
    const a = d.position.clone().setY(0);
    const pts = [a, new THREE.Vector3(a.x, 0, LANE), new THREE.Vector3((a.x + toX) / 2, 0, LANE + 0.4), new THREE.Vector3(toX, 0, LANE), new THREE.Vector3(toX, 0, toZ)];
    if (Math.abs(a.x - toX) < 0.1) pts.splice(2, 2);
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    const len = curve.getLength();
    return new Promise((done) => { walker = { d, curve, len, s: 0, walkT: 0, done }; });
  }

  // ---------- Flow ----------
  function loadLevel(i) {
    levelIdx = i;
    const L = LEVELS[i];
    cap = L.cap;
    goal = L.goal.map((x) => [...x]);
    startLines = L.start.map((x) => [...x]);
    lines = startLines.map((x) => [...x]);
    help = false;
    usedHelp = false;
    picked = null;
    moves = 0;
    history = [];
    buildStalls();
    makeDeer();
    snapDeer();
    resize();
    renderTools();
  }

  function restart() {
    lines = startLines.map((x) => [...x]);
    if (help) lines.push([]);
    picked = null;
    moves = 0;
    history = [];
    snapDeer();
    renderTools();
  }

  const goalOf = (i) => (help && i === lines.length - 1 ? [] : goal[i]);
  const solved = () => lines.every((l, i) => l.join() === goalOf(i).join());

  function renderTools() {
    const L = LEVELS[levelIdx];
    $('moves').textContent = `Puzzle ${levelIdx + 1} of ${LEVELS.length} · Moves ${moves} · Goal ${L.par}`;
    $('undo').disabled = !history.length;
    let right = 0, total = 0;
    lines.forEach((l, i) => goalOf(i).forEach((n, j) => { total++; if (l[j] === n) right++; }));
    $('kprog').textContent = `${right} of ${total} in the right spot`;
    $('help').classList.toggle('on', help);
    $('help').textContent = help ? 'Put the spare away' : 'Help!';
    // Lamps on the name posts glow green when the right reindeer stands there.
    stalls.forEach((s, i) => s.posts.forEach((p) => p.lamp.material.color.set(lines[i][p.j] === p.who ? '#3dff6a' : '#555555')));
  }

  function toggleHelp() {
    if (!active || busy) return;
    if (help) {
      if (lines[lines.length - 1].length) { sfx.oops(); toast('Walk the reindeer out of the spare stall first', 1500); return; }
      help = false;
      lines.pop();
      history = history.map((h) => h.slice(0, goal.length));
    } else {
      help = true;
      usedHelp = true;
      lines.push([]);
      history = history.map((h) => [...h, []]);
      sfx.pop();
      say('Here is a spare stall!');
      toast('Spare stall!', 1200);
    }
    picked = null;
    buildStalls();
    snapDeer();
    resize();
    renderTools();
  }

  let shake = null;
  function choose(i) {
    if (busy || i == null || i < 0 || i >= lines.length) return;
    if (picked == null) {
      if (!lines[i].length) { sfx.oops(); return; }
      picked = i;
      sfx.pop();
      return;
    }
    if (picked === i) { picked = null; return; }
    if (lines[i].length >= capOf(i)) {
      sfx.oops();
      shake = { stall: i, t: 0 };
      toast(help && i === lines.length - 1 ? 'The spare stall is full!' : `Stall ${i + 1} is full!`, 1000);
      return;
    }
    move(picked, i);
  }

  async function move(a, b) {
    picked = null;
    busy = true;
    hideTalk();
    history.push(lines.map((l) => [...l]));
    const n = lines[a].pop();
    lines[b].push(n);
    moves++;
    renderTools();
    sfx.pop();
    const j = lines[b].length - 1;
    await walk(deer[n], stallX(b) + DEER_X, slotZ(j, capOf(b)));
    if (goalOf(b)[j] === n) { sfx.good(); hearts(new THREE.Vector3(stallX(b), 2.4, slotZ(j, capOf(b))), 6); }
    busy = false;
    if (solved()) win();
  }

  function undo() {
    if (busy || !history.length) return;
    lines = history.pop();
    moves = Math.max(0, moves - 1);
    picked = null;
    snapDeer();
    renderTools();
    sfx.pop();
  }

  let eating = 0;
  async function win() {
    busy = true;
    const par = LEVELS[levelIdx].par, perfect = moves <= par && !usedHelp;
    if (help) { help = false; lines.pop(); buildStalls(); snapDeer(); resize(); renderTools(); }
    sfx.jingle();
    // A carrot drops in front of every reindeer, then everyone munches.
    const carrots = [];
    lines.forEach((l, i) => l.forEach((n, j) => {
      const c = new THREE.Group();
      put(c, mesh(cone(0.11, 0.55), clay('#ff8a2a'), 0, 0, 0)).rotation.z = Math.PI / 2;
      put(c, mesh(cone(0.05, 0.22), clay(P.green), -0.35, 0, 0)).rotation.z = -Math.PI / 2;
      c.position.set(stallX(i) + DEER_X, 4.5, slotZ(j) + 0.75);
      c.userData.delay = (i * 3 + j) * 0.06;
      scene.add(c);
      carrots.push(c);
    }));
    const t0 = performance.now();
    await new Promise((r) => {
      const step = () => {
        const s = (performance.now() - t0) / 1000;
        let all = true;
        for (const c of carrots) {
          const k = Math.min(1, Math.max(0, (s - c.userData.delay) / 0.45));
          if (k < 1) all = false;
          c.position.y = 4.5 - 4.35 * k * k;
        }
        all ? r() : requestAnimationFrame(step);
      };
      step();
    });
    sfx.star();
    eating = 1.6;
    lines.forEach((l, i) => setTimeout(() => hearts(new THREE.Vector3(stallX(i), 2.6, FRONT_Z - SL)), i * 120));
    addStars(perfect ? 3 : 2);
    toast(perfect ? '★★★ Perfect! Fewest moves!' : '★★ Yum! Everyone is lined up!', 1800);
    say(perfect ? 'Perfect! Everyone is eating!' : 'Yum! Everyone is eating!');
    progress.stableLevel = Math.max(progress.stableLevel || 0, levelIdx + 1);
    persist();
    await wait(1700);
    carrots.forEach((c) => scene.remove(c));
    if (levelIdx === LEVELS.length - 1) return finish();
    const tip = perfect ? '' : usedHelp ? ' Next time, try it <b>without Help!</b> for a perfect bonus.' : ` You used ${moves} moves; it can be done in <b>${par}</b>.`;
    const c = await talk('Rudolph', `Everyone is in the right spot. Thank you, Pip!${tip}`, ['Next puzzle', 'Try this one again', 'Go outside']);
    hideTalk();
    if (c === 'Next puzzle') return startLevel(levelIdx + 1);
    if (c === 'Try this one again') return startLevel(levelIdx);
    exit(true);
  }

  async function startLevel(i) {
    loadLevel(i);
    busy = true;
    if (i === 0) {
      await talk('Rudolph', "Oh no, Pip! We lined up in the <b>wrong stalls</b>. The <b>name posts</b> show where each of us should stand. Only the reindeer at the <b>front</b> of a line can walk out: tap a stall, then tap a stall with room. Stuck? Press <b>Help!</b> for a spare stall.", ["Let's line them up!"]);
      hideTalk();
    } else {
      talk('Rudolph', `Puzzle ${i + 1}: <b>${lines.flat().length} reindeer</b> in ${lines.length} stalls. The fewest moves is <b>${LEVELS[i].par}</b>!`);
    }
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
    $('help').hidden = true;
    busy = true;
    document.body.style.cursor = '';
    const cb = onDone;
    onDone = null;
    cb?.(finished);
  }

  // ---------- Input ----------
  const ray = new THREE.Raycaster(), floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hitP = new THREE.Vector3();
  function stallAt(ndc) {
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(Object.values(deer), true)[0];
    if (hit) {
      let o = hit.object;
      while (o && !o.userData.name) o = o.parent;
      if (o) return lines.findIndex((l) => l.includes(o.userData.name));
    }
    if (!ray.ray.intersectPlane(floor, hitP) || hitP.z > LANE + 1.5 || hitP.z < -5) return null;
    const i = lines.findIndex((_, k) => Math.abs(hitP.x - stallX(k)) < SW / 2);
    return i < 0 ? null : i;
  }
  let hover = null;
  function pointerDown(ndc) { choose(stallAt(ndc)); }
  function pointerMove(ndc) { hover = stallAt(ndc); document.body.style.cursor = hover != null && !busy ? 'pointer' : ''; }
  function pointerUp() {}
  function keyDown(e) {
    const n = parseInt(e.key, 10);
    if (n >= 1 && n <= lines.length) choose(n - 1);
    if (e.key === 'Escape') picked = null;
    if (e.key.toLowerCase() === 'z' && (e.ctrlKey || e.metaKey)) undo();
    if (e.key.toLowerCase() === 'h') toggleHelp();
  }
  $('undo').addEventListener('click', () => { if (active) undo(); });
  $('restart').addEventListener('click', () => { if (active && !busy) { sfx.pop(); restart(); } });
  $('help').addEventListener('click', toggleHelp);
  $('leave').addEventListener('click', () => { if (onDone && active) { hideTalk(); exit(false); } });

  // ---------- Frame ----------
  const front = (i) => lines[i]?.[lines[i].length - 1];
  function update(dt, t) {
    if (walker) {
      const w = walker;
      w.s = Math.min(1, w.s + (dt * 5.2) / w.len);
      // Ease in and out so the walk starts and stops gently.
      const e = w.s < 0.5 ? 2 * w.s * w.s : 1 - (-2 * w.s + 2) ** 2 / 2;
      w.d.position.copy(w.curve.getPointAt(e));
      const tan = w.curve.getTangentAt(Math.min(0.999, Math.max(0.001, e)));
      let diff = Math.atan2(tan.x, tan.z) - w.d.rotation.y;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      w.d.rotation.y += diff * Math.min(1, dt * 10);
      w.walkT += dt * 11;
      animate(w.d, t, { moving: true, walkT: w.walkT, reduce });
      if (w.s >= 1) { walker = null; w.done(); }
    }
    const lifted = picked != null ? front(picked) : null;
    for (const [n, d] of Object.entries(deer)) {
      if (walker && walker.d === d) continue;
      let diff = -d.rotation.y;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      d.rotation.y += diff * Math.min(1, dt * 6);
      animate(d, t, { reduce });
      const want = n === lifted ? 0.35 + (reduce ? 0 : Math.abs(Math.sin(t * 6)) * 0.15) : 0;
      d.position.y += (want - d.position.y) * Math.min(1, dt * 12);
      if (eating > 0) d.userData.head.rotation.x = 0.5 + Math.sin(t * 18 + d.id) * 0.15;
    }
    if (eating > 0) {
      eating -= dt;
      if (eating <= 0) for (const d of Object.values(deer)) d.userData.head.rotation.x = 0;
    }
    // Rings: gold under the picked stall, soft white under where it could go.
    stalls.forEach((s, i) => {
      let want = 0, col = '#ffe27a';
      if (i === picked) want = 0.9;
      else if (picked != null && !busy && lines[i].length < capOf(i)) { want = 0.35 + (reduce ? 0 : Math.sin(t * 5) * 0.15); col = '#ffffff'; }
      else if (picked == null && hover === i && !busy && lines[i].length) want = 0.4;
      s.ring.material.color.set(col);
      s.ring.material.opacity += (want - s.ring.material.opacity) * Math.min(1, dt * 10);
    });
    if (shake) {
      shake.t += dt;
      const s = stalls[shake.stall];
      if (s) s.badge.position.x = stallX(shake.stall) + Math.sin(shake.t * 40) * 0.15 * Math.max(0, 1 - shake.t / 0.4);
      if (shake.t > 0.4) { if (s) s.badge.position.x = stallX(shake.stall); shake = null; }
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
    const halfW = Math.max(3, lines.length) * SW / 2 + 0.8;
    const dist = Math.max(5.2 / halfV, halfW / (halfV * camera.aspect));
    camera.position.set(0, 2 + dist * 0.6, 1.5 + dist * 0.8);
    camera.lookAt(0, 0.6, -0.6);
    camera.updateProjectionMatrix();
  }

  async function start(done) {
    onDone = done;
    active = true;
    setPlace('Reindeer Stable');
    setAction(null);
    showPad(false);
    $('tools').hidden = false;
    for (const id of ['moves', 'undo', 'restart', 'help']) $(id).hidden = false;
    $('kbar').hidden = false;
    $('oven').hidden = true;
    $('cutters').hidden = true;
    setHint('Tap a stall to pick its front reindeer, then tap a stall with room (or press stall numbers). Ctrl+Z undoes, H for Help!');
    const resume = progress.done.stable ? 0 : Math.min(progress.stableLevel || 0, LEVELS.length - 1);
    startLevel(resume);
  }

  const debug = {
    lines: () => lines.map((l) => [...l]), goal: () => goal, busy: () => busy, level: () => levelIdx, moves: () => moves,
    par: () => LEVELS[levelIdx].par, choose, help: () => help, toggleHelp
  };
  return { scene, camera, start, update, pointerDown, pointerMove, pointerUp, keyDown, resize, debug };
}
