// Elf Pose Party: Pip visits a child's house. Each night, pick a spot in the living
// room and a pose. In the morning the kids find Pip. A new spot AND a new pose makes
// them giggle with delight and earns 2 stars; repeating yourself gets a "we saw that
// already!" Five nights per visit.
import * as THREE from 'three';
import { clay, glow, mesh, put, ball, box, cone, cyl, capsule, eye, smile, stripes, dotTexture, palette as P } from './clay.js';
import { makeElf, animate } from './characters.js';
import { myElf, elfName } from './look.js';
import { present } from './village.js';
import { talk, hideTalk, toast, addStars, setPlace, setHint, setAction, showPad, progress, persist } from './ui.js';
import { sfx, say } from './audio.js';

const $ = (id) => document.getElementById(id);
const NIGHTS = 5;

const SPOTS = [
  { id: 'mantel', name: 'Fireplace mantel', pos: [-4.2, 2.45, -2.6], face: 0 },
  { id: 'shelf', name: 'Top of the bookshelf', pos: [4.4, 3.45, -2.7], face: 0 },
  { id: 'tree', name: 'Christmas tree', pos: [0.4, 2.4, -1.2], face: 0 },
  { id: 'couch', name: 'Couch armrest', pos: [-1.6, 1.25, 1.2], face: 0.4 },
  { id: 'window', name: 'Window sill', pos: [1.9, 1.95, -2.75], face: 0 }
];

// Each pose sets the elf's whole-body transform and arm angles; `anim` adds motion.
const POSES = [
  { id: 'wave', name: 'Big wave', set: (e) => { e.arms[1].rotation.z = 2.5; e.arms[0].rotation.z = -0.3; }, anim: (e, t) => { e.arms[1].rotation.z = 2.5 + Math.sin(t * 8) * 0.35; } },
  { id: 'handstand', name: 'Handstand', set: (e, g) => { g.rotation.z = Math.PI; g.position.y += 1.62; e.arms[0].rotation.z = -2.9; e.arms[1].rotation.z = 2.9; } },
  { id: 'peek', name: 'Peek-a-boo', set: (e) => { e.arms[0].rotation.set(-2.1, 0, 0.6); e.arms[1].rotation.set(-2.1, 0, -0.6); } },
  { id: 'hero', name: 'Superhero flying', set: (e, g) => { g.rotation.x = Math.PI / 2.2; g.position.y += 0.35; e.arms[0].rotation.x = -2.9; e.arms[1].rotation.x = -2.9; e.head.rotation.x = -0.9; }, anim: (e, t, g) => { g.position.y = g.userData.baseY + 0.35 + Math.sin(t * 2) * 0.06; } },
  { id: 'ballet', name: 'Ballerina spin', set: (e) => { e.arms[0].rotation.z = -2.7; e.arms[1].rotation.z = 2.7; }, anim: (e, t, g) => { g.rotation.y = g.userData.baseRot + t * 2; } },
  { id: 'sleepy', name: 'Sleepy snooze', set: (e, g) => { g.rotation.z = Math.PI / 2; g.position.y += 0.35; e.arms[0].rotation.z = -1.2; e.arms[1].rotation.z = 0.5; } }
];

function makeKid({ pj = '#7fb0ff', hair = '#5a3418', skin = '#f2c8a6' } = {}) {
  const g = new THREE.Group(), body = new THREE.Group();
  g.add(body);
  body.add(mesh(capsule(0.34, 0.5), clay(pj), 0, 0.75, 0));
  for (const x of [-0.15, 0.15]) body.add(mesh(capsule(0.11, 0.25), clay(pj), x, 0.22, 0));
  const arms = [];
  for (const x of [-0.42, 0.42]) {
    const a = new THREE.Group();
    a.position.set(x * 0.85, 1.0, 0);
    put(a, mesh(capsule(0.09, 0.35), clay(pj), x * 0.15, -0.2, 0)).rotation.z = x > 0 ? 0.3 : -0.3;
    body.add(a);
    arms.push(a);
  }
  const head = new THREE.Group();
  head.position.y = 1.5;
  body.add(head);
  head.add(mesh(ball(0.38), clay(skin)));
  put(head, mesh(ball(0.4), clay(hair), 0, 0.1, -0.06)).scale.set(1, 0.85, 1);
  for (const x of [-0.13, 0.13]) head.add(eye(x, 0.02, 0.33, 0.055));
  for (const s of [-1, 1]) head.add(mesh(ball(0.06), clay(P.blush), s * 0.21, -0.1, 0.28));
  const mouth = smile(0, -0.13, 0.35, 0.08);
  head.add(mouth);
  g.userData = { body, head, arms, mouth, kind: 'kid' };
  return g;
}

const low = (s) => s.toLowerCase().replace('christmas', 'Christmas');
export function createPoseParty({ reduce }) {
  const scene = new THREE.Scene();
  const NIGHT_BG = new THREE.Color('#1a2040'), DAY_BG = new THREE.Color('#f3d9b8');
  scene.background = NIGHT_BG.clone();
  const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 100);
  const hemi = new THREE.HemisphereLight('#ffffff', '#5a4060', 0.5);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff0d8', 0.3);
  sun.position.set(3, 8, 7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9 });
  scene.add(sun);
  const fire = new THREE.PointLight('#ff8a30', 6, 7);
  fire.position.set(-4.2, 0.8, -2);
  scene.add(fire);
  const treeLight = new THREE.PointLight('#ffd36a', 4, 6);
  treeLight.position.set(0.4, 2, -1);
  scene.add(treeLight);

  // Living room
  scene.add(mesh(new THREE.PlaneGeometry(30, 30).rotateX(-Math.PI / 2), clay('#a07050'), 0, 0, 0));
  const rug = mesh(cyl(3, 3, 0.04, 40), clay('#b8283a'), 0, 0.03, 0.8);
  rug.scale.z = 0.6;
  scene.add(rug);
  scene.add(mesh(box(16, 8, 0.4, 0.004), clay('#7fa58a'), 0, 4, -3.4));
  // Window with the sky outside
  const sky = mesh(new THREE.PlaneGeometry(2.2, 1.8), new THREE.MeshBasicMaterial({ color: '#1a2850' }), 1.9, 3, -3.18);
  scene.add(sky);
  for (const [x, y, w, h] of [[1.9, 3.95, 2.5, 0.15], [1.9, 2.05, 2.6, 0.2], [0.65, 3, 0.15, 2], [3.15, 3, 0.15, 2], [1.9, 3, 0.1, 1.8]]) scene.add(mesh(new THREE.BoxGeometry(w, h, 0.25), clay('#fbfbff'), x, y, -3.1));
  scene.add(mesh(box(2.8, 0.15, 0.6), clay('#fbfbff'), 1.9, 1.88, -2.85));
  // Fireplace
  scene.add(mesh(box(2.8, 2.2, 0.8, 0.01), clay('#b85a40'), -4.2, 1.1, -2.9));
  scene.add(mesh(box(1.6, 1.2, 0.3), clay('#2a1a14'), -4.2, 0.6, -2.5));
  const flames = [];
  for (const [x, s] of [[-4.5, 0.3], [-4.2, 0.4], [-3.9, 0.28]]) { const f = mesh(cone(s * 0.6, s * 1.6, 12), glow('#ffa030', 2), x, 0.45, -2.4); f.castShadow = false; scene.add(f); flames.push(f); }
  scene.add(mesh(box(3.2, 0.2, 1, 0.01), clay('#6b4326'), -4.2, 2.3, -2.75));
  for (const x of [-5, -4.2, -3.4]) { const st = mesh(capsule(0.16, 0.4), clay(P.red), x, 1.85, -2.25); scene.add(st); scene.add(mesh(ball(0.17), clay(P.cream), x, 2.15, -2.25)); }
  // Bookshelf
  scene.add(mesh(box(2.2, 3.4, 0.8, 0.008), clay('#6b4326'), 4.4, 1.7, -3));
  for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) scene.add(mesh(box(0.2, 0.75, 0.55), clay([P.red, P.blue, P.green, P.gold, P.pink, '#8a5ec8'][(i + r) % 6]), 3.65 + i * 0.3, 0.55 + r * 1.05, -2.75));
  // Christmas tree with presents
  const treeG = new THREE.Group();
  treeG.add(mesh(cyl(0.18, 0.22, 0.5, 10), clay('#6b4326'), 0, 0.25, 0));
  [[1.4, 1.7, 1.2], [1.1, 1.5, 2.1], [0.75, 1.2, 2.9]].forEach(([r, h, y]) => treeG.add(mesh(cone(r, h), clay(P.pine), 0, y, 0)));
  treeG.add(mesh(ball(0.2), glow(P.gold, 1.4), 0, 3.6, 0));
  for (let i = 0; i < 24; i++) { const y = 0.7 + (i / 24) * 2.5, r = 1.35 * (1 - (y - 0.4) / 3.3) + 0.08, a = i * 2.3; treeG.add(mesh(new THREE.SphereGeometry(0.07, 8, 6), glow([P.red, P.gold, P.blue, P.pink][i % 4], 1.5), Math.cos(a) * r, y, Math.sin(a) * r)); }
  treeG.position.set(0, 0, -2);
  scene.add(treeG);
  for (const [x, z, a, b] of [[-0.9, -1.2, P.blue, P.gold], [0.9, -1.1, P.pink, P.cream], [0.1, -0.8, P.green, P.red]]) { const pr = present(a, b, 0.45); pr.position.set(x, 0, z); scene.add(pr); }
  // Couch
  scene.add(mesh(box(3.6, 0.8, 1.3, 0.02), clay('#3d6be0'), -3.2, 0.5, 1.2));
  scene.add(mesh(box(3.6, 1.2, 0.35, 0.02), clay('#3d6be0'), -3.2, 1.1, 0.7));
  for (const x of [-5.1, -1.4]) scene.add(mesh(box(0.4, 1.1, 1.4, 0.02), clay('#2f56c0'), x, 0.6, 1.2));

  // Spot markers: glowing stars you can tap.
  const markers = SPOTS.map((s, i) => {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTexture(), color: '#ffe066', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.scale.setScalar(0.9);
    m.position.set(s.pos[0], s.pos[1] + 0.6, s.pos[2]);
    m.userData.spot = i;
    scene.add(m);
    return m;
  });

  const pip = myElf(makeElf());
  pip.scale.setScalar(0.62);
  scene.add(pip);
  const kids = [makeKid(), makeKid({ pj: '#f0a2c4', hair: '#e0b050', skin: '#e8b890' })];
  kids.forEach((k) => { k.scale.setScalar(1.25); k.visible = false; scene.add(k); });

  // Effects
  const fx = [];
  const dot = dotTexture();
  function burst(at, colors = ['#ff6a8a', '#ffd36a'], n = 14) {
    for (let i = 0; i < (reduce ? 4 : n); i++) {
      const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: colors[i % colors.length], transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      m.scale.setScalar(0.45);
      m.position.copy(at);
      m.userData = { v: new THREE.Vector3((Math.random() - 0.5) * 3, 1.5 + Math.random() * 2, (Math.random() - 0.5) * 1.5), life: 1.1, max: 1.1 };
      scene.add(m); fx.push(m);
    }
  }
  const wait = (ms) => new Promise((r) => setTimeout(r, reduce ? Math.min(ms, 200) : ms));

  // ---------- State ----------
  let night = 0, spot = null, pose = null, used = { spots: new Set(), poses: new Set() }, day = 0, dayTarget = 0, onDone = null, active = false, kidsState = 'away', kidsT = 0, happy = 0;
  const camGoal = new THREE.Vector3(0, 4.5, 10), lookGoal = new THREE.Vector3(0, 1.8, -1), camLook = new THREE.Vector3(0, 1.8, -1);

  function resetPip() {
    pip.rotation.set(0, 0, 0);
    const e = pip.userData;
    e.arms.forEach((a) => a.rotation.set(0, 0, 0));
    e.head.rotation.set(0, 0, 0);
    e.body.position.set(0, 0, 0);
    e.body.scale.set(1, 1, 1);
  }
  function placePip(i) {
    resetPip();
    const s = SPOTS[i];
    pip.position.set(...s.pos);
    pip.rotation.y = s.face;
    pip.userData.baseY = s.pos[1];
    pip.userData.baseRot = s.face;
    pip.visible = true;
  }
  function applyPose(k) {
    placePip(spot);
    pose = k;
    POSES[k].set(pip.userData, pip);
    pip.userData.baseY = SPOTS[spot].pos[1];
  }
  function focus(i) {
    if (i == null) { camGoal.set(0, 4.5, 10 + camExtra); lookGoal.set(0, 1.8, -1); return; }
    const p = new THREE.Vector3(...SPOTS[i].pos);
    camGoal.set(p.x * 0.6, p.y + 1.6, p.z + 5.5 + camExtra * 0.5);
    lookGoal.copy(p).add(new THREE.Vector3(0, 0.3, 0));
  }

  async function startNight() {
    if (night >= NIGHTS) return finish();
    dayTarget = 0;
    kidsState = 'away';
    kids.forEach((k) => (k.visible = false));
    pip.visible = false;
    markers.forEach((m) => (m.visible = true));
    focus(null);
    $('kprog').textContent = `Night ${night + 1} of ${NIGHTS}`;
    spot = null;
    pose = null;
    const options = SPOTS.map((s) => s.name);
    const choice = await talk('Frosty', `<b>Night ${night + 1}.</b> Everyone is asleep! Where should Pip hide tonight? Pick a spot, or tap a glowing star.`, options);
    pickSpot(options.indexOf(choice));
  }

  async function pickSpot(i) {
    if (spot != null || i < 0) return;
    spot = i;
    hideTalk();
    sfx.pop();
    markers.forEach((m) => (m.visible = false));
    placePip(i);
    burst(pip.position.clone().add(new THREE.Vector3(0, 0.5, 0)), ['#ffffff', '#ffd36a'], 10);
    focus(i);
    choosePose();
  }

  async function choosePose() {
    const names = POSES.map((p) => p.name);
    const c = await talk('Frosty', `Now strike a pose on the <b>${low(SPOTS[spot].name)}</b>!`, names);
    applyPose(names.indexOf(c));
    sfx.pop();
    burst(pip.position.clone().add(new THREE.Vector3(0, 0.6, 0)), ['#ffffff', '#ffd36a'], 8);
    const ok = await talk('Frosty', `Ooh, <b>${POSES[pose].name.toLowerCase()}</b>! Keep this pose for the morning?`, ['Yes, keep it!', 'Try another pose']);
    if (ok === 'Try another pose') return choosePose();
    hideTalk();
    morning();
  }

  async function morning() {
    focus(null);
    dayTarget = 1;
    sfx.jingle();
    await wait(1500);
    kids.forEach((k, i) => { k.visible = true; k.position.set(-7 - i * 1.2, 0, 2.5); k.rotation.y = Math.PI / 2; });
    kidsState = 'walk';
    kidsT = 0;
    await wait(2200);
    const oldSpot = used.spots.has(spot), oldPose = used.poses.has(pose);
    const fresh = !oldSpot && !oldPose;
    used.spots.add(spot);
    used.poses.add(pose);
    kidsState = fresh ? 'cheer' : 'shrug';
    if (fresh) {
      happy++;
      sfx.star();
      burst(kids[0].position.clone().add(new THREE.Vector3(0.6, 2.4, 0)), ['#ff6a8a', '#ffd36a', '#7fd0ff'], 24);
      addStars(2);
      toast('★★ The kids are so happy!', 1800);
      say('Look! ' + elfName() + ' is doing a ' + POSES[pose].name + '! Hee hee!');
      await wait(900);
      await talk('Kids', `"Look, Pip is doing a <b>${POSES[pose].name.toLowerCase()}</b> on the <b>${low(SPOTS[spot].name)}</b>! Hee hee!"`, ['Next night']);
    } else {
      sfx.oops();
      const why = oldSpot && oldPose ? '"We saw that yesterday!"'
        : oldSpot ? `"Pip was on the ${low(SPOTS[spot].name)} before..."`
          : `"Pip already did a ${POSES[pose].name.toLowerCase()}..."`;
      await talk('Kids', `${why} Kids love surprises. <b>Try a new spot and a new pose</b> next time!`, ['Next night']);
    }
    hideTalk();
    night++;
    dayTarget = 0;
    startNight();
  }

  async function finish() {
    kidsState = 'cheer';
    progress.done.pose = true;
    persist();
    sfx.star();
    setTimeout(() => sfx.jingle(), 300);
    toast(`${happy} happy mornings!`, 2000);
    const c = await talk('Frosty', happy >= NIGHTS
      ? '<b>Five happy mornings in a row!</b> The kids say this was the most magical Christmas ever. Great posing, Pip!'
      : `The kids had <b>${happy} happy mornings</b>! Next visit, try a different spot and pose every night for even more giggles.`, ['Back to the North Pole', 'Visit again']);
    hideTalk();
    if (c === 'Visit again') return begin();
    exit(true);
  }

  function exit(finished) {
    active = false;
    $('kbar').hidden = true;
    $('tools').hidden = true;
    const cb = onDone;
    onDone = null;
    cb?.(finished);
  }

  // ---------- Input ----------
  const ray = new THREE.Raycaster();
  function pointerDown(ndc) {
    if (spot != null) return;
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(markers.filter((m) => m.visible))[0];
    if (hit) pickSpot(hit.object.userData.spot);
  }
  function pointerMove(ndc) {
    ray.setFromCamera(ndc, camera);
    const over = spot == null && ray.intersectObjects(markers.filter((m) => m.visible))[0];
    document.body.style.cursor = over ? 'pointer' : '';
  }
  function pointerUp() {}
  function keyDown() {}
  $('leave').addEventListener('click', () => { if (active) { hideTalk(); exit(false); } });

  function update(dt, t) {
    day += (dayTarget - day) * Math.min(1, dt * 1.5);
    scene.background.lerpColors(NIGHT_BG, DAY_BG, day);
    sky.material.color.lerpColors(new THREE.Color('#1a2850'), new THREE.Color('#9fd0ff'), day);
    hemi.intensity = 0.5 + day * 1.0;
    sun.intensity = 0.3 + day * 1.8;
    flames.forEach((f, i) => { f.scale.y = 1 + Math.sin(t * 12 + i * 2) * 0.15; });
    fire.intensity = 5 + Math.sin(t * 13) * 1;
    markers.forEach((m, i) => m.scale.setScalar(0.8 + Math.sin(t * 4 + i) * 0.15));
    if (pip.visible && pose != null && POSES[pose].anim && !reduce) POSES[pose].anim(pip.userData, t, pip);
    if (spot != null && pose == null && !reduce) pip.userData.body.position.y = Math.abs(Math.sin(t * 6)) * 0.1;
    // Kids walk in, then react.
    if (kidsState === 'walk') {
      kidsT += dt;
      kids.forEach((k, i) => {
        const tx = -2.4 + i * 1.4;
        k.position.x += (tx - k.position.x) * Math.min(1, dt * 1.6);
        k.userData.body.position.y = Math.abs(Math.sin(kidsT * 9 + i)) * 0.1;
        const want = Math.atan2(pip.position.x - k.position.x, pip.position.z - k.position.z);
        k.rotation.y += (want - k.rotation.y) * Math.min(1, dt * 3);
      });
    } else if (kidsState === 'cheer') {
      kids.forEach((k, i) => {
        k.userData.body.position.y = Math.abs(Math.sin(t * 8 + i)) * 0.35;
        k.userData.arms[0].rotation.z = -2.6 + Math.sin(t * 10) * 0.3;
        k.userData.arms[1].rotation.z = 2.6 - Math.sin(t * 10) * 0.3;
      });
    } else if (kidsState === 'shrug') {
      kids.forEach((k) => { k.userData.body.position.y = 0; k.userData.arms[0].rotation.z = -0.9; k.userData.arms[1].rotation.z = 0.9; k.userData.head.rotation.z = Math.sin(t * 2) * 0.12; });
    }
    for (let k = fx.length - 1; k >= 0; k--) {
      const m = fx[k], u = m.userData;
      u.life -= dt;
      m.position.addScaledVector(u.v, dt);
      m.material.opacity = Math.max(0, u.life / u.max);
      if (u.life <= 0) { scene.remove(m); fx.splice(k, 1); }
    }
    camera.position.lerp(camGoal, Math.min(1, dt * 2.5));
    camLook.lerp(lookGoal, Math.min(1, dt * 2.5));
    camera.lookAt(camLook);
  }

  let camExtra = 0;
  function resize() {
    camera.aspect = innerWidth / innerHeight;
    camExtra = camera.aspect < 1.3 ? (1.3 / camera.aspect - 1) * 8 : 0;
    camera.updateProjectionMatrix();
  }

  async function begin() {
    night = 0;
    happy = 0;
    used = { spots: new Set(), poses: new Set() };
    pose = null;
    await talk('Frosty', "Welcome to the Parker family's house! Every night, Pip hides in a <b>new spot</b> with a <b>new pose</b>. Surprise the kids each morning to make them happy!", ["Let's pose!"]);
    startNight();
  }

  function start(done) {
    onDone = done;
    active = true;
    setPlace('Elf Pose Party');
    setAction(null);
    showPad(false);
    $('tools').hidden = false;
    for (const id of ['moves', 'undo', 'restart']) $(id).hidden = true;
    $('kbar').hidden = false;
    $('oven').hidden = true;
    $('cutters').hidden = true;
    setHint('Choose a spot and a pose. A new spot and a new pose each night makes the kids happiest!');
    resize();
    camera.position.set(0, 4.5, 10 + camExtra);
    pip.visible = false;
    dayTarget = 0; day = 0;
    begin();
  }

  const debug = { night: () => night, happy: () => happy };
  return { scene, camera, start, update, pointerDown, pointerMove, pointerUp, keyDown, resize, debug };
}
