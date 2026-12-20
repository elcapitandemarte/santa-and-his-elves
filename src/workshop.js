// Toy Workshop station: "Pack the Sleigh", a sliding puzzle.
// Presents slide in a straight line until they bump a wall, a candy-cane post or
// another present. Get every present into the glowing sleigh cargo zone.
// Animations aim for a juicy, bouncy feel: drop-in landings, squash on impact,
// snow puffs, sparkles when a present lands in the zone, and a party at the end.
import * as THREE from 'three';
import { clay, glow, mesh, put, ball, box, cyl, stripes, dotTexture, palette as P } from './clay.js';
import { makeElf, animate, cheer } from './characters.js';
import { present } from './village.js';
import { talk, hideTalk, toast, addStars, setPlace, setHint, setAction, showPad, progress, persist } from './ui.js';
import { sfx } from './audio.js';
import { LEVELS } from './levels.js';
import { DIRS, slideDistance, inZone, solved } from './slide.js';

const PAPER = [[P.red, P.gold], [P.blue, P.cream], [P.green, P.red], [P.pink, P.cream], ['#8a5ec8', P.gold], [P.gold, P.red]];
const CHEERS = ['Jolly!', 'Merry!', 'Ho ho ho!', 'Brilliant!', 'Snow-tastic!'];
const $ = (id) => document.getElementById(id);
const easeIn = (t) => t * t;
// Height factor for a drop that lands and bounces twice (1 = start height, 0 = on the board).
const dropHeight = (u) => {
  if (u < 0.6) return 1 - (u / 0.6) ** 2;
  if (u < 0.85) { const v = (u - 0.6) / 0.25; return 0.12 * Math.sin(Math.PI * v); }
  const v = (u - 0.85) / 0.15; return 0.04 * Math.sin(Math.PI * v);
};

export function createWorkshop({ reduce }) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#5a2e24');
  const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.1, 100);

  scene.add(new THREE.HemisphereLight('#ffe2c0', '#5a3020', 1.15));
  const key = new THREE.DirectionalLight('#ffe2c0', 2.3);
  key.position.set(-3, 10, 6);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7 });
  key.shadow.bias = -0.0006;
  scene.add(key);
  const warm = new THREE.PointLight('#ffb35c', 10, 14);
  warm.position.set(3, 4, 2);
  scene.add(warm);

  // Room: floor and back wall with shelves of presents.
  const floor = mesh(new THREE.PlaneGeometry(60, 60), clay('#8a5a3a'), 0, -1.6, 0);
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
  scene.add(mesh(box(30, 12, 0.4, 0.004), clay('#c9563f'), 0, 4, -7));
  for (const y of [1.2, 3]) {
    scene.add(mesh(box(14, 0.15, 0.9), clay('#6b4326'), 0, y, -6.4));
    for (let i = 0; i < 10; i++) {
      const [a, b] = PAPER[(i + (y > 2 ? 3 : 0)) % PAPER.length];
      const pr = present(a, b, 0.5 + (i % 3) * 0.1);
      pr.position.set(-6.2 + i * 1.4, y + 0.08, -6.4);
      pr.rotation.y = i * 0.7;
      scene.add(pr);
    }
  }

  const tinsel = makeElf({ suit: '#3d7be0', hat: P.gold, apron: true, glasses: true });
  tinsel.scale.setScalar(1.4);
  scene.add(tinsel);

  const board = new THREE.Group();
  scene.add(board);

  // ---------- Particles ----------
  const fx = [];
  const puffMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, depthWrite: false });
  const sparkTex = dotTexture();
  function puff(at, dir) {
    for (let i = 0; i < (reduce ? 3 : 9); i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), puffMat.clone());
      m.position.copy(at);
      const side = new THREE.Vector3(-dir[1], 0, dir[0]).multiplyScalar((Math.random() - 0.5) * 2.4);
      m.userData = { v: new THREE.Vector3(-dir[0] * 0.6, 0.8 + Math.random(), -dir[1] * 0.6).add(side), life: 0.5, max: 0.5, grow: 2.5 };
      scene.add(m); fx.push(m);
    }
  }
  function sparkle(at, color = P.gold, n = 18) {
    for (let i = 0; i < (reduce ? 6 : n); i++) {
      const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkTex, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      m.scale.setScalar(0.35);
      m.position.copy(at);
      const a = (i / n) * Math.PI * 2;
      m.userData = { v: new THREE.Vector3(Math.cos(a) * 2.2, 1.5 + Math.random() * 2, Math.sin(a) * 2.2), life: 0.8, max: 0.8, grow: -0.3, gravity: 3 };
      scene.add(m); fx.push(m);
    }
  }
  function confetti(at, n = 80) {
    const cols = [P.red, P.gold, P.green, P.blue, P.pink, P.cream];
    for (let i = 0; i < (reduce ? 15 : n); i++) {
      const m = mesh(new THREE.BoxGeometry(0.1, 0.1, 0.02), clay(cols[i % cols.length]), at.x, at.y, at.z);
      m.castShadow = false;
      m.userData = { v: new THREE.Vector3((Math.random() - 0.5) * 7, 5 + Math.random() * 5, (Math.random() - 0.5) * 4), life: 2.2, max: 2.2, spin: true, gravity: 9 };
      scene.add(m); fx.push(m);
    }
  }

  // ---------- Level state ----------
  let level = null, levelIdx = 0, pieces = [], meshes = [], selected = 0, moves = 0, history = [], busy = true, onDone = null;
  let combo = 0, shake = 0, zoneGlow = null, cellSize = 1;
  const anims = []; // per-mesh animation records

  const cellToWorld = (x, y, w = 1, h = 1) => new THREE.Vector3((x + w / 2 - level.W / 2) * cellSize, 0, (y + h / 2 - level.H / 2) * cellSize);

  function buildBoard() {
    while (board.children.length) board.remove(board.children[0]);
    const { W, H, zone, posts } = level;
    // Table and snowy board with a checker of soft tiles.
    board.add(mesh(box(W + 2.2, 0.4, H + 2.2, 0.01), clay('#a06a3e'), 0, -0.45, 0));
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) board.add(mesh(box(0.4, 1.4, 0.4), clay('#6b4326'), x * (W / 2 + 0.6), -1.1, z * (H / 2 + 0.6)));
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const inside = x >= zone.x && y >= zone.y && x < zone.x + zone.w && y < zone.y + zone.h;
      const tile = mesh(box(0.96, 0.18, 0.96, 0.02), clay(inside ? '#f6d68a' : (x + y) % 2 ? '#eef0fb' : '#dfe4f5'), 0, -0.14, 0);
      tile.position.add(cellToWorld(x, y));
      tile.castShadow = false;
      board.add(tile);
    }
    // Rim: candy-cane rails around the board.
    const railMat = new THREE.MeshStandardMaterial({ map: stripes(W + 2), roughness: 0.6 });
    for (const [x, z, len, rot] of [[0, -H / 2 - 0.15, W + 0.6, 0], [0, H / 2 + 0.15, W + 0.6, 0], [-W / 2 - 0.15, 0, H + 0.6, Math.PI / 2], [W / 2 + 0.15, 0, H + 0.6, Math.PI / 2]]) {
      const r = mesh(new THREE.CylinderGeometry(0.13, 0.13, len, 16), railMat, x, 0.02, z);
      r.rotation.z = Math.PI / 2;
      r.rotation.y = rot;
      board.add(r);
    }
    // Sleigh cargo zone: red sleigh sides with gold trim around the zone, and a glow.
    const zc = cellToWorld(zone.x, zone.y, zone.w, zone.h);
    const zw = zone.w * cellSize, zh = zone.h * cellSize;
    const sideMat = clay(P.red), trim = clay(P.gold, { metalness: 0.5, roughness: 0.35 });
    for (const [dx, dz, len, alongX] of [[0, -zh / 2, zw + 0.16, true], [0, zh / 2, zw + 0.16, true], [-zw / 2, 0, zh, false], [zw / 2, 0, zh, false]]) {
      const s = mesh(box(alongX ? len : 0.1, 0.22, alongX ? 0.1 : len, 0.01), sideMat, zc.x + dx, 0.02, zc.z + dz);
      board.add(s);
      board.add(mesh(box(alongX ? len : 0.13, 0.05, alongX ? 0.13 : len, 0.005), trim, zc.x + dx, 0.15, zc.z + dz));
    }
    zoneGlow = new THREE.Mesh(new THREE.PlaneGeometry(zw, zh), new THREE.MeshBasicMaterial({ color: '#ffd36a', transparent: true, opacity: 0.25, depthWrite: false, blending: THREE.AdditiveBlending }));
    zoneGlow.rotation.x = -Math.PI / 2;
    zoneGlow.position.set(zc.x, -0.03, zc.z);
    board.add(zoneGlow);
    // Posts: candy-cane stumps with a snowy cap.
    const postMat = new THREE.MeshStandardMaterial({ map: stripes(2), roughness: 0.6 });
    for (const [x, y] of posts) {
      const p = cellToWorld(x, y);
      const g = new THREE.Group();
      g.add(mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.75, 20), postMat, 0, 0.3, 0));
      put(g, mesh(ball(0.3, 1.2), clay('#fbfbff'), 0, 0.68, 0)).scale.y = 0.55;
      g.position.copy(p);
      board.add(g);
    }
  }

  function makePresent(p, i) {
    const [a, b] = PAPER[i % PAPER.length];
    const g = new THREE.Group(), body = new THREE.Group();
    g.add(body);
    const w = p.w * cellSize - 0.12, d = p.h * cellSize - 0.12, h = 0.62 + Math.min(p.w, p.h) * 0.12;
    body.add(mesh(box(w, h, d, 0.015), clay(a), 0, h / 2, 0));
    body.add(mesh(new THREE.BoxGeometry(w + 0.03, h + 0.02, 0.14), clay(b), 0, h / 2, 0));
    body.add(mesh(new THREE.BoxGeometry(0.14, h + 0.02, d + 0.03), clay(b), 0, h / 2, 0));
    for (const s of [-1, 1]) {
      const loop = mesh(new THREE.TorusGeometry(0.13, 0.05, 8, 16), clay(b), s * 0.12, h + 0.08, 0);
      loop.rotation.y = Math.PI / 2;
      loop.rotation.x = s * 0.7;
      body.add(loop);
    }
    body.add(mesh(ball(0.07), clay(b), 0, h + 0.05, 0));
    // Selection ring that glows under the chosen present.
    const sel = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.42, d + 0.42), new THREE.MeshBasicMaterial({ color: '#ffe066', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    sel.rotation.x = -Math.PI / 2;
    sel.position.y = 0.02;
    g.add(sel);
    g.userData = { body, sel, index: i, h };
    return g;
  }

  function placeAll(instant = false) {
    pieces.forEach((p, i) => {
      const m = meshes[i];
      m.position.copy(cellToWorld(p.x, p.y, p.w, p.h));
      if (instant) m.userData.body.position.y = 0;
    });
  }

  function loadLevel(i, { drop = true } = {}) {
    levelIdx = i;
    level = LEVELS[i];
    cellSize = 1;
    pieces = level.pieces.map((p) => ({ ...p }));
    history = [];
    moves = 0;
    combo = 0;
    selected = 0;
    anims.length = 0;
    meshes.forEach((m) => scene.remove(m));
    buildBoard();
    meshes = pieces.map((p, k) => { const m = makePresent(p, k); scene.add(m); return m; });
    placeAll(true);
    // Candy-style drop-in: presents fall from above one after another and bounce.
    meshes.forEach((m, k) => {
      m.userData.body.position.y = drop && !reduce ? 6 + k * 0.6 : 0;
      if (drop && !reduce) anims.push({ m, type: 'drop', t: -k * 0.12, dur: 0.55 });
    });
    if (drop && !reduce) setTimeout(() => sfx.pop(), 450);
    tinsel.position.set(level.W / 2 + 1.9, -1.6, -level.H / 2 + 1);
    tinsel.rotation.y = -0.8;
    resize();
    updateHud();
    setHint('Drag a present, or pick one with Tab and slide it with the arrow keys');
    busy = false;
  }

  function updateHud() {
    $('moves').textContent = `Puzzle ${levelIdx + 1} of ${LEVELS.length} · Moves ${moves} · Goal ${level.par}`;
    $('undo').disabled = !history.length;
    meshes.forEach((m, i) => (m.userData.sel.material.opacity = i === selected ? 0.75 : 0));
  }

  // ---------- Moves ----------
  function tryMove(i, dirName) {
    if (busy || !level || i == null) return;
    selected = i;
    const d = DIRS[dirName];
    const n = slideDistance(level, pieces, i, d);
    const m = meshes[i];
    if (!n) {
      // Blocked: a little nudge toward the obstacle and back.
      anims.push({ m, type: 'nudge', t: 0, dur: 0.28, d });
      sfx.oops();
      updateHud();
      return;
    }
    busy = true;
    history.push(pieces.map((p) => ({ ...p })));
    const from = m.position.clone();
    pieces[i] = { ...pieces[i], x: pieces[i].x + d[0] * n, y: pieces[i].y + d[1] * n };
    const to = cellToWorld(pieces[i].x, pieces[i].y, pieces[i].w, pieces[i].h);
    moves++;
    updateHud();
    sfx.pop();
    anims.push({
      m, type: 'slide', t: 0, dur: reduce ? 0.12 : 0.1 + n * 0.07, from, to, d,
      done: () => landed(i, d)
    });
  }

  function landed(i, d) {
    const m = meshes[i], p = pieces[i];
    anims.push({ m, type: 'squash', t: 0, dur: 0.45, d });
    shake = reduce ? 0 : 0.12;
    sfx.step();
    const front = m.position.clone().add(new THREE.Vector3(d[0] * p.w * 0.5, 0.15, d[1] * p.h * 0.5));
    puff(front, d);
    if (inZone(level, p)) {
      combo++;
      sparkle(m.position.clone().add(new THREE.Vector3(0, 0.8, 0)));
      sfx.good();
      if (combo >= 2) toast(CHEERS[Math.min(combo - 2, CHEERS.length - 1)], 900);
    } else combo = 0;
    if (solved(level, pieces)) return win();
    busy = false;
  }

  function undo() {
    if (busy || !history.length) return;
    pieces = history.pop();
    moves = Math.max(0, moves - 1);
    combo = 0;
    meshes.forEach((m, i) => {
      const to = cellToWorld(pieces[i].x, pieces[i].y, pieces[i].w, pieces[i].h);
      if (!m.position.equals(to)) anims.push({ m, type: 'slide', t: 0, dur: 0.2, from: m.position.clone(), to, d: [0, 0] });
    });
    sfx.pop();
    updateHud();
  }

  async function win() {
    busy = true;
    const stars = moves <= level.par ? 3 : moves <= level.par + 4 ? 2 : 1;
    progress.levels ||= {};
    const before = progress.levels[levelIdx] || 0;
    if (stars > before) { progress.levels[levelIdx] = stars; addStars(stars - before); }
    persist();
    // Party: every present hops in a wave, confetti, sparkles over the zone.
    meshes.forEach((m, k) => anims.push({ m, type: 'hop', t: -k * 0.1, dur: 0.5 }));
    const zc = cellToWorld(level.zone.x, level.zone.y, level.zone.w, level.zone.h);
    confetti(zc.clone().add(new THREE.Vector3(0, 1, 0)));
    sparkle(zc.clone().add(new THREE.Vector3(0, 1, 0)), '#ffffff', 30);
    sfx.star();
    setTimeout(() => sfx.jingle(), 300);
    toast('★'.repeat(stars) + '☆'.repeat(3 - stars), 2200);
    await new Promise((r) => setTimeout(r, 1400));
    const last = levelIdx === LEVELS.length - 1;
    const praise = stars === 3 ? `Packed in just <b>${moves} moves</b>. That's the best anyone can do!` : `Packed in ${moves} moves. Can you do it in <b>${level.par}</b>?`;
    if (last) {
      toast('Sleigh packed!', 2200);
      await talk('Tinsel', `${praise} And that's the <b>whole sleigh</b>! Santa is going to be so proud of you, Pip.`, ['Back outside', 'Play again']).then((c) => { hideTalk(); if (c === 'Play again') loadLevel(levelIdx); else finish(true); });
      return;
    }
    const c = await talk('Tinsel', praise, ['Next puzzle', 'Play again']);
    hideTalk();
    loadLevel(c === 'Next puzzle' ? levelIdx + 1 : levelIdx);
  }

  let active = false;
  function finish(all) {
    active = false;
    hideTalk();
    $('tools').hidden = true;
    onDone?.(all);
  }

  // ---------- Input ----------
  const ray = new THREE.Raycaster();
  let drag = null;
  const pieceAt = (ndc) => {
    ray.setFromCamera(ndc, camera);
    let o = ray.intersectObjects(meshes, true)[0]?.object;
    while (o && !('index' in o.userData)) o = o.parent;
    return o ? o.userData.index : null;
  };
  function pointerDown(ndc, e) {
    if (busy) return;
    const i = pieceAt(ndc);
    if (i != null) {
      drag = { i, x: e.clientX, y: e.clientY };
      selected = i;
      anims.push({ m: meshes[i], type: 'pick', t: 0, dur: 0.25 });
      updateHud();
    }
  }
  function pointerMove(ndc, e) {
    if (drag) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (Math.hypot(dx, dy) > 28) {
        const i = drag.i;
        drag = null;
        // Screen directions map to board directions because the camera faces the board head on.
        tryMove(i, Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
      }
      return;
    }
    document.body.style.cursor = !busy && pieceAt(ndc) != null ? 'grab' : '';
  }
  function pointerUp() { drag = null; }
  function keyDown(e) {
    const k = e.key;
    if (k === 'Tab') { selected = (selected + (e.shiftKey ? meshes.length - 1 : 1)) % meshes.length; anims.push({ m: meshes[selected], type: 'pick', t: 0, dur: 0.25 }); updateHud(); return; }
    const n = parseInt(k, 10);
    if (n >= 1 && n <= meshes.length) { selected = n - 1; anims.push({ m: meshes[selected], type: 'pick', t: 0, dur: 0.25 }); updateHud(); return; }
    const map = { arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right', arrowup: 'up', w: 'up', arrowdown: 'down', s: 'down' };
    if (map[k.toLowerCase()]) tryMove(selected, map[k.toLowerCase()]);
    if (k.toLowerCase() === 'z' && (e.ctrlKey || e.metaKey)) undo();
  }
  $('undo').addEventListener('click', () => { if (active) undo(); });
  $('restart').addEventListener('click', () => { if (active && !busy) { sfx.pop(); loadLevel(levelIdx, { drop: true }); } });
  $('leave').addEventListener('click', () => { if (active) finish(false); });

  // ---------- Frame update ----------
  function update(dt, t) {
    for (let k = anims.length - 1; k >= 0; k--) {
      const a = anims[k];
      a.t += dt;
      const u = Math.max(0, Math.min(1, a.t / a.dur));
      const { body } = a.m.userData;
      if (a.type === 'slide') {
        a.m.position.lerpVectors(a.from, a.to, easeIn(u));
        // Lean into the motion like a sliding sled.
        body.rotation.z = -a.d[0] * 0.08 * Math.sin(Math.PI * u);
        body.rotation.x = a.d[1] * 0.08 * Math.sin(Math.PI * u);
      } else if (a.type === 'squash') {
        // Damped wobble: squash along the move, stretch across it.
        const s = Math.exp(-u * 5) * Math.cos(u * 22) * 0.22;
        const ax = Math.abs(a.d[0]), az = Math.abs(a.d[1]);
        body.scale.set(1 - s * ax + s * 0.5 * az, 1 + s * 0.6, 1 - s * az + s * 0.5 * ax);
      } else if (a.type === 'nudge') {
        const o = Math.sin(Math.PI * u) * 0.14;
        body.position.x = a.d[0] * o;
        body.position.z = a.d[1] * o;
      } else if (a.type === 'pick') {
        body.position.y = Math.sin(Math.PI * u) * 0.3;
        const s = 1 + Math.sin(Math.PI * u) * 0.08;
        body.scale.set(s, 1 / s, s);
      } else if (a.type === 'drop') {
        if (a.t < 0) continue;
        body.position.y = 6 * dropHeight(u);
        // Squash as it lands.
        const land = u > 0.55 && u < 0.75 ? Math.sin(Math.PI * (u - 0.55) / 0.2) * 0.2 : 0;
        body.scale.set(1 + land * 0.5, 1 - land, 1 + land * 0.5);
      } else if (a.type === 'hop') {
        if (a.t < 0) continue;
        body.position.y = Math.sin(Math.PI * u) * 0.9;
        body.rotation.y = u * Math.PI * 2;
      }
      if (u >= 1) {
        anims.splice(k, 1);
        body.rotation.set(0, 0, 0);
        body.position.set(0, 0, 0);
        body.scale.set(1, 1, 1);
        a.done?.();
      }
    }
    for (let k = fx.length - 1; k >= 0; k--) {
      const m = fx[k], u = m.userData;
      u.life -= dt;
      if (u.gravity) u.v.y -= u.gravity * dt;
      m.position.addScaledVector(u.v, dt);
      u.v.multiplyScalar(1 - dt * 2.5 * (u.spin ? 0.2 : 1));
      if (u.spin) { m.rotation.x += dt * 9; m.rotation.y += dt * 7; }
      if (u.grow) m.scale.multiplyScalar(1 + u.grow * dt);
      if (m.material.transparent) m.material.opacity = Math.max(0, u.life / u.max);
      if (u.life <= 0) { scene.remove(m); fx.splice(k, 1); }
    }
    if (zoneGlow) zoneGlow.material.opacity = reduce ? 0.25 : 0.18 + Math.sin(t * 3) * 0.1;
    // Selected present breathes gently so it's easy to spot.
    meshes.forEach((m, i) => { m.userData.sel.material.opacity = i === selected ? 0.55 + Math.sin(t * 5) * 0.2 : 0; });
    animate(tinsel, t, { reduce });
    if (fx.length > 40 && !reduce) cheer(tinsel, t);
    const sx = shake > 0 ? (Math.random() - 0.5) * shake : 0, sy = shake > 0 ? (Math.random() - 0.5) * shake : 0;
    shake = Math.max(0, shake - dt * 0.8);
    camera.position.copy(camBase).add(new THREE.Vector3(sx, sy, 0));
    camera.lookAt(0, 0, 0.4);
  }

  const camBase = new THREE.Vector3();
  function resize() {
    camera.aspect = innerWidth / innerHeight;
    const size = level ? Math.max(level.W, level.H) + 3 : 9;
    const halfV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    // Fit the board both ways, with room for the speech bubble and buttons.
    const dist = Math.max(size * 0.62 / halfV, size * 0.55 / (halfV * camera.aspect));
    camBase.set(0, dist * 0.92, dist * 0.42);
    camera.updateProjectionMatrix();
  }

  async function start(done) {
    onDone = done;
    setPlace('Toy Workshop');
    setAction(null);
    showPad(false);
    $('tools').hidden = false;
    for (const id of ['moves', 'undo', 'restart']) $(id).hidden = false;
    active = true;
    busy = true;
    const next = Math.min(LEVELS.length - 1, Object.keys(progress.levels || {}).length);
    loadLevel(next);
    busy = true;
    if (!progress.done.packIntro) {
      await talk('Tinsel', "Pip, the blizzard tossed the presents everywhere! Help me <b>pack them all into the sleigh</b>, the glowing gold spot. Drag a present and it slides until it <b>bumps into something</b>. Plan your moves!", ["Let's pack!"]);
      progress.done.packIntro = true;
      persist();
    } else {
      await talk('Tinsel', `Welcome back! Let's pack <b>puzzle ${next + 1}</b>.`, ["Let's pack!"]);
    }
    hideTalk();
    busy = false;
  }

  const debug = { level: () => level, pieces: () => pieces, tryMove, isBusy: () => busy, levelIdx: () => levelIdx, loadLevel };
  return { scene, camera, start, update, pointerDown, pointerMove, pointerUp, keyDown, resize, debug };
}
