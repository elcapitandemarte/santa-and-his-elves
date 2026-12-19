// Reindeer Stable: feed the reindeer. A voice says which reindeer is hungry
// ("Put the carrot in Vixen's bucket!") and the player puts the food in the bucket
// with that name. Each right bucket earns 2 stars. The stalls shuffle between
// feedings, so players have to read the names every time.
import * as THREE from 'three';
import { clay, mesh, put, ball, box, cyl, cone, dotTexture, palette as P } from './clay.js';
import { makeReindeer, animate } from './characters.js';
import { talk, hideTalk, toast, addStars, setPlace, setHint, setAction, showPad, progress, persist } from './ui.js';
import { sfx, say } from './audio.js';

const $ = (id) => document.getElementById(id);
const NAMES = ['Dasher', 'Dancer', 'Prancer', 'Vixen', 'Comet', 'Cupid', 'Donner', 'Blitzen', 'Rudolph'];
const COATS = ['#9a6a44', '#8a5e3c', '#a8794f', '#7a5236', '#b08a5c', '#946640', '#85603e', '#a0704a', '#9a6a44'];
const FEEDINGS = 8, STALLS = 5;
const FOODS = [
  { name: 'carrot', make: () => { const g = new THREE.Group(); put(g, mesh(cone(0.16, 0.8), clay('#ff8a2a'), 0, 0, 0)).rotation.z = Math.PI; for (const r of [-0.3, 0, 0.3]) put(g, mesh(cone(0.05, 0.3), clay(P.green), r * 0.2, 0.5, 0)).rotation.z = r; return g; } },
  { name: 'apple', make: () => { const g = new THREE.Group(); g.add(mesh(ball(0.3), clay(P.red))); g.add(mesh(cyl(0.03, 0.03, 0.18), clay('#6b4326'), 0, 0.32, 0)); put(g, mesh(ball(0.1), clay(P.green), 0.1, 0.36, 0)).scale.set(1.4, 0.5, 0.8); return g; } },
  { name: 'oats', make: () => { const g = new THREE.Group(); g.add(mesh(ball(0.36, 1.4), clay('#e9d3a0'))); put(g, mesh(cyl(0.12, 0.2, 0.25), clay('#c9a86a'), 0, 0.36, 0)); return g; } }
];

function nameTexture(name) {
  const c = document.createElement('canvas');
  c.width = 384; c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#fff8ee';
  x.beginPath(); x.roundRect(6, 6, 372, 116, 30); x.fill();
  x.lineWidth = 10; x.strokeStyle = name === 'Rudolph' ? '#d8342c' : '#2f8a5a'; x.stroke();
  x.fillStyle = '#3a2418';
  x.font = '800 70px "Baloo 2", system-ui, sans-serif';
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(name, 192, 70);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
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
  Object.assign(key.shadow.camera, { left: -12, right: 12, top: 10, bottom: -6 });
  scene.add(key);
  for (const x of [-6, 0, 6]) { const l = new THREE.PointLight('#ffb35c', 8, 10); l.position.set(x, 4.5, 2); scene.add(l); }

  // Barn: plank floor with hay, back wall, stall dividers.
  scene.add(mesh(new THREE.PlaneGeometry(60, 40).rotateX(-Math.PI / 2), clay('#8a5a3a'), 0, 0, 0));
  for (let i = 0; i < 40; i++) put(scene, mesh(box(0.6, 0.03, 0.05), clay('#e2b85c'), (Math.random() - 0.5) * 18, 0.02, Math.random() * 6 - 2)).rotation.y = Math.random() * 3;
  scene.add(mesh(box(30, 9, 0.4, 0.004), clay('#9a3a2a'), 0, 4.5, -3.2));
  for (let i = -7; i <= 7; i++) scene.add(mesh(box(0.12, 9, 0.1), clay('#7a2a1e'), i * 2, 4.5, -2.95));
  const SW = 3.4; // stall width
  for (let i = 0; i <= STALLS; i++) {
    const x = (i - STALLS / 2) * SW;
    scene.add(mesh(box(0.25, 2.2, 3.2, 0.01), clay('#6b4326'), x, 1.1, -1.4));
    scene.add(mesh(box(0.35, 0.3, 0.35), clay('#5b3826'), x, 2.3, 0.2));
  }

  // Stalls: reindeer, bucket with a name sign.
  const stalls = [];
  for (let i = 0; i < STALLS; i++) {
    const x = (i - (STALLS - 1) / 2) * SW;
    const holder = new THREE.Group();
    holder.position.set(x, 0, 0);
    const bucket = new THREE.Group();
    bucket.add(mesh(cyl(0.6, 0.48, 0.9), clay('#c8ccd8', { metalness: 0.5, roughness: 0.4 }), 0, 0.45, 0));
    put(bucket, mesh(new THREE.TorusGeometry(0.6, 0.05, 8, 30), clay('#9aa0b0', { metalness: 0.5, roughness: 0.4 }), 0, 0.9, 0)).rotation.x = Math.PI / 2;
    const handle = mesh(new THREE.TorusGeometry(0.55, 0.03, 6, 24, Math.PI), clay('#6a7080', { metalness: 0.6 }), 0, 0.9, 0);
    bucket.add(handle);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 0.7), new THREE.MeshBasicMaterial({ transparent: true }));
    sign.position.set(0, 3.05, 0.42);
    holder.add(sign);
    bucket.position.set(0, 0, 1.3);
    holder.add(bucket);
    scene.add(holder);
    stalls.push({ holder, bucket, sign, deer: null, name: null, index: i });
  }

  // The food Pip is holding, in a basket at the front.
  const basket = new THREE.Group();
  basket.add(mesh(cyl(0.8, 0.6, 0.6), clay('#c98a4b'), 0, 0.3, 0));
  const basketHandle = mesh(new THREE.TorusGeometry(0.7, 0.06, 8, 24, Math.PI), clay('#a06a3e'), 0, 0.6, 0);
  basket.add(basketHandle);
  basket.position.set(0, 0, 4);
  scene.add(basket);
  let food = null;

  // Effects
  const fx = [];
  const dot = dotTexture();
  function hearts(at) {
    for (let i = 0; i < (reduce ? 3 : 10); i++) {
      const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: i % 2 ? '#ff6a8a' : '#ffd36a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      m.scale.setScalar(0.4);
      m.position.copy(at);
      m.userData = { v: new THREE.Vector3((Math.random() - 0.5) * 2, 1.5 + Math.random() * 1.5, (Math.random() - 0.5)), life: 1, max: 1 };
      scene.add(m); fx.push(m);
    }
  }
  const tweens = [];
  function tween(obj, to, { dur = 0.6, arc = 0, done } = {}) { tweens.push({ obj, from: obj.position.clone(), to, dur, arc, t: 0, done }); }
  const wait = (ms) => new Promise((r) => setTimeout(r, reduce ? Math.min(ms, 200) : ms));

  // ---------- Round flow ----------
  let fed = 0, wanted = null, foodKind = null, busy = true, onDone = null, eating = null, shaking = null;

  function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  function arrange(mustInclude) {
    // Pick five reindeer (always including the hungry one) in a fresh order.
    const others = shuffle(NAMES.filter((n) => n !== mustInclude)).slice(0, STALLS - 1);
    const names = shuffle([mustInclude, ...others]);
    stalls.forEach((s, i) => {
      if (s.deer) s.holder.remove(s.deer);
      const n = names[i];
      const d = makeReindeer({ rudolph: n === 'Rudolph', coat: COATS[NAMES.indexOf(n)] });
      d.position.set(0, 0, -1.2);
      d.rotation.y = i % 2 ? 0.55 : -0.55;
      d.scale.setScalar(0.95);
      s.holder.add(d);
      s.deer = d;
      s.name = n;
      s.sign.material.map?.dispose();
      s.sign.material.map = nameTexture(n);
      s.sign.material.needsUpdate = true;
    });
  }

  async function nextFeeding() {
    if (fed >= FEEDINGS) return finish();
    wanted = NAMES[Math.floor(Math.random() * NAMES.length)];
    foodKind = FOODS[Math.floor(Math.random() * FOODS.length)];
    arrange(wanted);
    if (food) basket.remove(food);
    food = foodKind.make();
    food.position.set(0, 0.9, 0);
    basket.add(food);
    $('kprog').textContent = `Fed ${fed} of ${FEEDINGS}`;
    const line = `Put the <b>${foodKind.name}</b> in <b>${wanted}'s</b> bucket!`;
    talk('Rudolph', line);
    busy = false;
  }

  async function choose(i) {
    if (busy) return;
    const s = stalls[i];
    if (s.name === wanted) {
      busy = true;
      hideTalk();
      sfx.pop();
      // Food flies from the basket into the bucket.
      const wp = food.getWorldPosition(new THREE.Vector3());
      basket.remove(food);
      scene.add(food);
      food.position.copy(wp);
      const target = s.holder.position.clone().add(new THREE.Vector3(0, 0.9, 1.3));
      await new Promise((r) => tween(food, target, { dur: 0.6, arc: 2, done: r }));
      scene.remove(food);
      food = null;
      sfx.good();
      eating = { deer: s.deer, t: 0 };
      hearts(s.holder.position.clone().add(new THREE.Vector3(0, 2.4, 0.5)));
      fed++;
      addStars(2);
      toast('★★ Yum!', 1000);
      say(`Yum! Thank you!`);
      await wait(1300);
      nextFeeding();
    } else {
      sfx.oops();
      shaking = { deer: s.deer, t: 0 };
      talk('Rudolph', `That's <b>${s.name}'s</b> bucket. Look for the bucket that says <b>${wanted}</b>!`);
    }
  }

  async function finish() {
    busy = true;
    $('kprog').textContent = `Fed ${fed} of ${FEEDINGS}`;
    sfx.star();
    setTimeout(() => sfx.jingle(), 300);
    toast('Everyone is full!', 2000);
    stalls.forEach((s, i) => setTimeout(() => hearts(s.holder.position.clone().add(new THREE.Vector3(0, 2.4, 0.5))), i * 120));
    progress.done.stable = true;
    persist();
    await talk('Rudolph', "Thank you, Pip! Every reindeer has a full tummy. Now we have the energy to <b>pull Santa's sleigh</b> all night!", ['Back outside', 'Feed them again']).then((c) => {
      hideTalk();
      if (c === 'Feed them again') { fed = 0; nextFeeding(); } else exit(true);
    });
  }

  function exit(finished) {
    active = false;
    $('kbar').hidden = true;
    $('tools').hidden = true;
    busy = true;
    const cb = onDone;
    onDone = null;
    cb?.(finished);
  }

  // ---------- Input ----------
  const ray = new THREE.Raycaster();
  function stallAt(ndc) {
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(stalls.map((s) => s.holder), true)[0];
    if (!hit) return null;
    let o = hit.object;
    while (o && !stalls.some((s) => s.holder === o)) o = o.parent;
    return o ? stalls.findIndex((s) => s.holder === o) : null;
  }
  function pointerDown(ndc) { const i = stallAt(ndc); if (i != null) choose(i); }
  let hover = null;
  function pointerMove(ndc) { hover = stallAt(ndc); document.body.style.cursor = hover != null && !busy ? 'pointer' : ''; }
  function pointerUp() {}
  function keyDown(e) { const n = parseInt(e.key, 10); if (n >= 1 && n <= STALLS) choose(n - 1); }
  let active = false;
  $('leave').addEventListener('click', () => { if (onDone && active) { active = false; hideTalk(); exit(false); } });

  function update(dt, t) {
    for (let k = tweens.length - 1; k >= 0; k--) {
      const w = tweens[k];
      w.t = Math.min(1, w.t + dt / w.dur);
      const e = w.t < 0.5 ? 2 * w.t * w.t : 1 - (-2 * w.t + 2) ** 2 / 2;
      w.obj.position.lerpVectors(w.from, w.to, e);
      w.obj.position.y += Math.sin(Math.PI * e) * w.arc;
      w.obj.rotation.z += dt * 8;
      if (w.t >= 1) { tweens.splice(k, 1); w.done?.(); }
    }
    stalls.forEach((s, i) => {
      if (!s.deer) return;
      animate(s.deer, t, { reduce });
      const lift = hover === i && !busy ? 0.15 : 0;
      s.bucket.position.y += (lift - s.bucket.position.y) * Math.min(1, dt * 12);
    });
    if (eating) {
      eating.t += dt;
      const h = eating.deer.userData.head;
      h.rotation.x = 0.6 + Math.sin(eating.t * 18) * 0.15; // munching into the bucket
      if (eating.t > 1.1) { h.rotation.x = 0; eating = null; }
    }
    if (shaking) {
      shaking.t += dt;
      shaking.deer.userData.head.rotation.y = Math.sin(shaking.t * 25) * 0.35 * (1 - shaking.t / 0.6);
      if (shaking.t > 0.6) { shaking.deer.userData.head.rotation.y = 0; shaking = null; }
    }
    if (food && !reduce) { food.rotation.y += dt; food.position.y = 0.9 + Math.sin(t * 3) * 0.08; }
    for (let k = fx.length - 1; k >= 0; k--) {
      const m = fx[k], u = m.userData;
      u.life -= dt;
      m.position.addScaledVector(u.v, dt);
      m.material.opacity = Math.max(0, u.life / u.max);
      if (u.life <= 0) { scene.remove(m); fx.splice(k, 1); }
    }
    camera.lookAt(0, 1.4, 0);
  }

  function resize() {
    camera.aspect = innerWidth / innerHeight;
    const halfV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const dist = Math.max(4.5 / halfV, 9.5 / (halfV * camera.aspect));
    camera.position.set(0, 1.4 + dist * 0.45, dist * 0.9);
    camera.updateProjectionMatrix();
  }

  async function start(done) {
    onDone = done;
    active = true;
    setPlace('Reindeer Stable');
    setAction(null);
    showPad(false);
    $('tools').hidden = false;
    for (const id of ['moves', 'undo', 'restart']) $(id).hidden = true;
    $('kbar').hidden = false;
    $('oven').hidden = true;
    $('cutters').hidden = true;
    setHint('Tap the bucket with the right name, or press 1 to 5');
    resize();
    fed = 0;
    busy = true;
    arrange('Rudolph');
    await talk('Rudolph', "Hi Pip! We're so hungry after all that flying practice. I'll tell you <b>who is hungry</b>. Put the food in the <b>bucket with their name</b> on it!", ["Let's feed them!"]);
    hideTalk();
    nextFeeding();
  }

  const debug = { wanted: () => wanted, names: () => stalls.map((s) => s.name), choose, busy: () => busy, fed: () => fed };
  return { scene, camera, start, update, pointerDown, pointerMove, pointerUp, keyDown, resize, debug };
}
