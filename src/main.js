// Game entry: renderer, the village you walk around, and switching into stations.
import * as THREE from 'three';
import '@fontsource/baloo-2/latin-500.css';
import '@fontsource/baloo-2/latin-600.css';
import '@fontsource/baloo-2/latin-700.css';
import '@fontsource/baloo-2/latin-800.css';
import { buildVillage, BOUNDS } from './village.js';
import { animate } from './characters.js';
import { createWorkshop } from './workshop.js';
import { createKitchen } from './kitchen.js';
import { createSleigh } from './sleigh3d.js';
import { createStable } from './stable.js';
import { createPoseParty } from './pose.js';
import { createSnowball } from './snowball.js';
import { onBack } from './native.js';
import { createShop } from './shop.js';
import { chat } from './chat.js';
import { createGrumble } from './grumble.js';
import { unlock, startMusic, sfx } from './audio.js';
import { talk, hideTalk, setPlace, setHint, setAction, runAction, hasAction, showPad, toast, addStars, progress, persist } from './ui.js';

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
document.body.prepend(renderer.domElement);

const fade = Object.assign(document.createElement('div'), { style: 'position:fixed;inset:0;background:#1b2340;opacity:0;pointer-events:none;transition:opacity .35s;z-index:9' });
document.body.append(fade);
const fadeTo = (o) => new Promise((r) => { fade.style.opacity = o; setTimeout(r, reduce ? 0 : 380); });

const V = buildVillage();
const grumble = createGrumble(V, { reduce });
const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 200);
const workshop = createWorkshop({ reduce });
const kitchen = createKitchen({ reduce });
const sleigh = createSleigh({ reduce });
const stable = createStable({ reduce });
const pose = createPoseParty({ reduce });
const snowball = createSnowball({ reduce });
const shop = createShop({ reduce });
const stationGames = {
  shop: { game: shop, exit: [0, 0], face: 0 },
  snowball: { game: snowball, exit: [0, 1.8], face: Math.PI, after: 'What a snowball fight! Come back for a rematch any time, Pip.' },
  workshop: { game: workshop, exit: [0, 1.6], face: Math.PI, after: 'Hooray, the sleigh is packed! Go and tell <b>Santa</b>. He is standing by the big tree.' },
  pose: { game: pose, exit: [1.6, 0], face: Math.PI / 2, after: 'The kids could not stop giggling! You are a posing superstar, Pip.' },
  stable: { game: stable, exit: [-1.6, 0], face: -Math.PI / 2, after: 'Listen to those happy reindeer! They are ready to fly.' },
  sleigh: { game: sleigh, exit: [-1.4, -1.4], face: Math.PI, after: 'What a ride! Every house on the street got its present. Santa must be so proud!' },
  kitchen: { game: kitchen, exit: [1.6, 0], face: Math.PI / 2, after: 'Mmm, I can smell those cookies from here! Go and tell <b>Santa</b> his snack is ready.' }
};
let active = null;
let mode = 'title'; // title | village | station
const byId = Object.fromEntries(V.npcs.map((n) => [n.userData.id, n]));

// ---------- Dialogue ----------
const LINES = {
  frosty: () => !progress.done.workshop
    ? "Hi Pip! I'm Frosty. The blizzard put Christmas behind schedule! Follow the path north to the <b>Toy Workshop</b>, where the yellow circle glows."
    : !progress.done.kitchen
      ? "Great packing! Now <b>Mrs. Claus</b> needs help baking cookies. Her <b>kitchen</b> is to the west, the pink house."
      : "Wonderful work! Rudolph's team needs feeding in the <b>stable</b>, and Santa's <b>sleigh</b> is ready for deliveries!",
  tinsel: () => progress.done.workshop ? 'You are the best present packer at the North Pole!' : 'Hello, Pip! The presents are a mess and the sleigh needs packing. <b>Step into the yellow circle</b> by the door and come inside!',
  santa: () => progress.done.workshop
    ? 'The whole sleigh packed already? Ho ho ho! You are a <b>natural</b>, Pip!'
    : 'Ho ho ho! Hello, Pip! The toys come first. <b>Tinsel</b> is waiting for you at the workshop.',
  mrs: () => progress.done.kitchen ? 'Those cookies came out <b>beautifully</b>, Pip. You are a natural baker!' : "Santa needs his <b>milk and cookies</b>! Come into my <b>kitchen</b> and help me bake. Step into the glowing circle by my door.",
  grumble: () => grumble.blockedId() ? 'Hmph!' : "What do YOU want? I'm <b>Grumble</b>. I don't like jingle bells, I don't like tinsel, and I <i>definitely</i> don't like cheerful elves. Hmph.",
  rudolph: () => progress.done.stable ? 'My tummy is full and my nose is glowing! Thank you, Pip!' : "Hi Pip! My nose glows when I'm happy. The team is <b>hungry</b>! Come into the <b>stable</b> and help me feed everyone."
};

const GRUMPY = [
  "Hmph! This door is <b>mine</b> now. Nobody goes in. Not you, not anybody!",
  "Go away! I'm standing here because it annoys everyone. Hmph!",
  "Too much jingling! Too much baking! I'm <b>blocking</b> this door until it all stops!",
  "Nope. Not moving. I like it right here, where I'm in the way."
];
const SOFTEN = {
  'Please move?': "Well... since you asked so <b>politely</b>. Hmph. Fine. FINE! I'll go be grumpy somewhere else.",
  'Tell him a joke': "What do you call a snowman with a six-pack? An abdominal snowman! ...Hee. I mean, HMPH. That was not funny. I'm leaving.",
  'Wish him Merry Christmas': "M-Merry...? Nobody ever says that to ME. My ears feel warm. Ugh! I have to go. Hmph!"
};
async function talkGrumble() {
  const c = await talk('Grumble', GRUMPY[Math.floor(Math.random() * GRUMPY.length)], Object.keys(SOFTEN));
  sfx.pop();
  await talk('Grumble', SOFTEN[c], ['Bye, Grumble!']);
  grumble.leave();
  toast('The way is clear!', 1400);
}

let talking = null;
async function talkTo(npc) {
  const id = npc.userData.id;
  if (id === 'grumble') {
    talking = npc;
    sfx.pop();
    if (grumble.blockedId()) await talkGrumble();
    else await chat('grumble', 'Grumble', LINES.grumble() + ' <i>Ask me something, if you must.</i>');
    hideTalk();
    talking = null;
    nearKey = '';
    return;
  }
  talking = npc;
  sfx.pop();
  if (id === 'frosty') {
    // Frosty always offers a snowball fight.
    const c = await chat('frosty', 'Frosty', LINES.frosty() + '<br>Hey, do you want to play a <b>snowball fight</b>? Aim at the targets on the other team\'s elves! Or ask me anything.', ['Yes, snowball fight!']);
    hideTalk();
    talking = null;
    if (c === 'Yes, snowball fight!') enterStation({ id: 'snowball', name: 'Snowball Fight', open: true, x: npc.position.x, z: npc.position.z });
    return;
  }
  await chat(id, npc.userData.name, LINES[id]() + ' <i>Ask me a question!</i>');
  if (id === 'santa' && progress.done.kitchen && !progress.done.santaCookies) {
    progress.done.santaCookies = true;
    persist();
    await talk('Santa', 'Are those <b>chocolate chip cookies</b>? My favorite! Ho ho ho, thank you, Pip!', ['You are welcome!']);
    addStars(1);
    toast('★ +1');
  }
  if (id === 'santa' && progress.done.workshop && !progress.done.santaThanks) {
    progress.done.santaThanks = true;
    persist();
    addStars(1);
    toast('★ +1');
  }
  hideTalk();
  talking = null;
}

// ---------- Input ----------
const keys = {}, pad = {};
addEventListener('keydown', (e) => {
  unlock();
  if (e.target?.tagName === 'INPUT') return; // typing your elf's name
  keys[e.key.toLowerCase()] = 1;
  if (e.key.startsWith('Arrow') || e.key === ' ' || (mode === 'station' && e.key === 'Tab')) e.preventDefault();
  if (mode === 'village' && (e.key === ' ' || e.key === 'Enter') && hasAction() && !talking && document.activeElement?.tagName !== 'BUTTON') runAction();
  if (mode === 'station') active.game.keyDown(e);
});
addEventListener('keyup', (e) => (keys[e.key.toLowerCase()] = 0));
addEventListener('blur', () => { for (const k in keys) keys[k] = 0; });
document.querySelectorAll('#pad button').forEach((b) => {
  const d = b.dataset.d;
  const on = (e) => { e.preventDefault(); unlock(); pad[d] = 1; target = null; };
  const off = () => (pad[d] = 0);
  b.addEventListener('pointerdown', on);
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, off);
});

let target = null;
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
const toNdc = (e) => ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
renderer.domElement.addEventListener('pointerdown', (e) => {
  unlock();
  toNdc(e);
  if (mode === 'station') return active.game.pointerDown(ndc, e);
  if (mode !== 'village' || talking) return;
  ray.setFromCamera(ndc, camera);
  // Tapping a character walks you to them.
  const hitNpc = ray.intersectObjects(V.npcs, true)[0];
  if (hitNpc) {
    let o = hitNpc.object;
    while (o && !o.userData.id) o = o.parent;
    if (o) { target = o.position.clone().add(V.pip.position.clone().sub(o.position).setY(0).normalize().multiplyScalar(1.8)); return; }
  }
  const hit = ray.intersectObject(V.ground)[0];
  if (hit) target = hit.point.clone().setY(0);
});
renderer.domElement.addEventListener('pointermove', (e) => { if (mode === 'station') active.game.pointerMove(toNdc(e), e); });
addEventListener('pointerup', (e) => { if (mode === 'station') active.game.pointerUp(toNdc(e), e); });

// ---------- Movement and collisions ----------
const PR = 0.45; // Pip's radius
function collide(p) {
  for (const c of V.colliders) {
    if ('r' in c) {
      const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), min = c.r + PR;
      if (d < min && d > 1e-4) { p.x = c.x + dx / d * min; p.z = c.z + dz / d * min; }
    } else {
      const x1 = c.x1 - PR, x2 = c.x2 + PR, z1 = c.z1 - PR, z2 = c.z2 + PR;
      if (p.x > x1 && p.x < x2 && p.z > z1 && p.z < z2) {
        const push = [[p.x - x1, 'x', x1], [x2 - p.x, 'x', x2], [p.z - z1, 'z', z1], [z2 - p.z, 'z', z2]].sort((a, b) => a[0] - b[0])[0];
        p[push[1]] = push[2];
      }
    }
  }
  const d = Math.hypot(p.x, p.z);
  if (d > BOUNDS) p.multiplyScalar(BOUNDS / d);
}

const camOff = new THREE.Vector3(0, 6, 9.5), camPos = new THREE.Vector3(), look = new THREE.Vector3();
let walkT = 0, lastStep = 0, nearKey = '';

function updateVillage(dt, t) {
  const pip = V.pip;
  const dir = new THREE.Vector3(
    (keys.arrowright || keys.d || pad.r ? 1 : 0) - (keys.arrowleft || keys.a || pad.l ? 1 : 0), 0,
    (keys.arrowdown || keys.s || pad.d ? 1 : 0) - (keys.arrowup || keys.w || pad.u ? 1 : 0));
  if (talking) dir.set(0, 0, 0), target = null;
  if (dir.lengthSq()) target = null;
  else if (target) { dir.subVectors(target, pip.position).setY(0); if (dir.length() < 0.2) { target = null; dir.set(0, 0, 0); } }
  const moving = dir.lengthSq() > 0;
  if (moving) {
    dir.normalize();
    const before = pip.position.clone();
    pip.position.addScaledVector(dir, dt * 4.5);
    collide(pip.position);
    if (target && pip.position.distanceTo(before) < dt * 0.5) target = null; // stuck on something
    let diff = Math.atan2(dir.x, dir.z) - pip.rotation.y;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    pip.rotation.y += diff * Math.min(1, dt * 12);
    walkT += dt * 12;
    if (walkT - lastStep > Math.PI) { lastStep = walkT; sfx.step(); }
  }
  animate(pip, t, { moving, walkT, reduce });

  // Characters turn to face Pip when close.
  grumble.update(dt, t, talking === grumble.obj);
  let near = null, nearD = 2.8;
  for (const n of [...V.npcs, grumble.obj]) {
    const d = n.position.distanceTo(pip.position);
    if (d < nearD) { near = n; nearD = d; }
  }
  for (const n of [...V.npcs, ...V.team]) {
    if (n === grumble.obj) continue;
    const want = n === near ? Math.atan2(pip.position.x - n.position.x, pip.position.z - n.position.z) : n.userData.rest ?? n.rotation.y;
    let d = want - n.rotation.y;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    n.rotation.y += d * Math.min(1, dt * 4);
    animate(n, t, { reduce });
  }

  // Station circles pulse; standing in one offers the way in.
  let station = null;
  for (const s of V.stations) {
    s.ring.scale.setScalar(reduce ? 1 : 1 + Math.sin(t * 3) * 0.06);
    if (Math.hypot(pip.position.x - s.x, pip.position.z - s.z) < 1.5) station = s;
  }
  const blocked = station && grumble.blockedId() === station.id;
  const key = station ? 's:' + station.id + (blocked ? ':g' : '') : near ? 'n:' + near.userData.id : '';
  if (key !== nearKey && !talking) {
    nearKey = key;
    if (blocked) setAction('Grumble is in the way!', () => talkTo(grumble.obj));
    else if (station) setAction(station.open ? `Go in: ${station.name}` : `${station.name}`, () => enterStation(station));
    else if (near) setAction(`Talk to ${near.userData.name}`, () => talkTo(near));
    else setAction(null);
  }

  // Snow
  const p = V.snow.geometry.attributes.position, n = p.count;
  for (let i = 0; i < n; i++) {
    let y = p.getY(i) - dt * (reduce ? 0.4 : 1.1);
    if (y < 0) y = 20;
    p.setY(i, y);
    p.setX(i, p.getX(i) + Math.sin(t + i) * dt * 0.2);
  }
  p.needsUpdate = true;
  V.snow.position.set(pip.position.x, 0, pip.position.z);

  camPos.copy(pip.position).add(camOff);
  camera.position.lerp(camPos, Math.min(1, dt * 3));
  look.lerp(pip.position.clone().setY(1), Math.min(1, dt * 4));
  camera.lookAt(look);
  V.sun.position.set(pip.position.x + 8, 14, pip.position.z + 6);
  V.sun.target.position.copy(pip.position);
}

// ---------- Stations ----------
async function enterStation(s) {
  if (!s.open) {
    sfx.oops();
    talking = true;
    await talk('Frosty', `The <b>${s.name}</b> is still getting ready. It opens in the next part of the adventure!`, ['Okay!']);
    hideTalk();
    talking = null;
    return;
  }
  const station = stationGames[s.id];
  if (!station) return;
  setAction(null);
  sfx.jingle();
  await fadeTo(1);
  document.getElementById('kprog').textContent = '';
  mode = 'station';
  active = station;
  document.body.dataset.mode = 'station';
  station.game.start(async (finished) => {
    const firstFinish = finished && !progress.done[s.id + 'Thanked'];
    if (finished) { progress.done[s.id] = true; if (firstFinish) progress.done[s.id + 'Thanked'] = true; }
    persist();
    await fadeTo(1);
    mode = 'village';
    active = null;
    enterVillage();
    V.pip.position.set(s.x + station.exit[0], 0, s.z + station.exit[1]);
    V.pip.rotation.y = station.face;
    camera.position.copy(V.pip.position).add(camOff);
    await fadeTo(0);
    if (!firstFinish) return;
    talking = true;
    await talk('Frosty', station.after, ['Okay!']);
    hideTalk();
    talking = null;
  });
  await fadeTo(0);
}

function enterVillage() {
  document.body.dataset.mode = 'village';
  setPlace('North Pole Village');
  setHint('Arrow keys or WASD to walk · tap the snow to walk there · Space to talk');
  showPad(true);
  nearKey = '';
  document.body.style.cursor = '';
}

// The Elf Shop opens from the button by your stars, wherever you are in the village.
document.getElementById('shopBtn').addEventListener('click', () => {
  unlock();
  if (mode !== 'village' || talking) return;
  stationGames.shop.face = V.pip.rotation.y;
  enterStation({ id: 'shop', name: 'Elf Shop', open: true, x: V.pip.position.x, z: V.pip.position.z });
});

// ---------- Boot ----------
const title = document.getElementById('title'), hud = document.getElementById('hud');
document.getElementById('play').addEventListener('click', async () => {
  unlock();
  startMusic();
  sfx.jingle();
  title.hidden = true;
  hud.hidden = false;
  mode = 'village';
  enterVillage();
  if (!progress.done.intro) {
    talking = true;
    await talk('Frosty', LINES.frosty(), ["Let's go!"]);
    hideTalk();
    talking = null;
    progress.done.intro = true;
    persist();
  }
});

camera.position.copy(V.pip.position).add(camOff).add(new THREE.Vector3(0, 6, 8));
look.set(0, 1, 0);
const clock = new THREE.Clock();
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
  if (mode === 'station') {
    active.game.update(dt, t);
    renderer.render(active.game.scene, active.game.camera);
  } else {
    if (mode === 'title') {
      // Slow orbit over the village behind the title card.
      const a = reduce ? 0.6 : t * 0.08;
      camera.position.set(Math.sin(a) * 22, 11, Math.cos(a) * 22);
      camera.lookAt(0, 1, -2);
      for (const n of [...V.npcs, ...V.team]) animate(n, t, { reduce });
      grumble.update(dt, t, false);
    } else updateVillage(dt, t);
    renderer.render(V.scene, camera);
  }
  requestAnimationFrame(frame);
}
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  workshop.resize();
  kitchen.resize();
  sleigh.resize();
  stable.resize();
  pose.resize();
  snowball.resize();
  shop.resize();
});

// Android back: leave a station first, then the app.
onBack(() => {
  if (mode !== 'station') return false;
  document.getElementById(active.game === shop ? 'shopDone' : 'leave').click();
  return true;
});

// Test hook: ?debug exposes internals for automated play-throughs.
if (new URLSearchParams(location.search).has('debug')) window.__npole = { V, enterStation, workshop, kitchen, sleigh, stable, pose, snowball, shop, grumble };

frame();
// Wait for the game font so labels drawn on canvases use it.
await Promise.race([document.fonts.load('800 40px "Baloo 2"'), new Promise((r) => setTimeout(r, 2500))]).catch(() => {});
title.hidden = false;
const ld = document.getElementById('load');
ld.style.opacity = 0;
setTimeout(() => ld.remove(), 500);
