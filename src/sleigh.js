// Sleigh Delivery: fly over two snowy blocks at night (25 houses each) and drop a
// present down the chimney of each house, in order. Santa's laser targeting system
// shows exactly where a present will land and steers near-misses onto the right
// roof. Rudolph can slow the sleigh down to help, and his nose flashes bright on
// every good delivery. A wrong house or a miss means swooping back to try again.
import * as THREE from 'three';
import { clay, glow, mesh, put, ball, box, cone, cyl, dotTexture, palette as P } from './clay.js';
import { makeReindeer, makeSanta, makeElf, animate } from './characters.js';
import { present } from './village.js';
import { talk, hideTalk, toast, addStars, setPlace, setHint, setAction, showPad, progress, persist } from './ui.js';
import { sfx, say } from './audio.js';

const $ = (id) => document.getElementById(id);
const BLOCK = 25, GOAL = 50, GAP = 34; // houses per block, total, space between blocks
const SPACING = 4.2, HOUSE_W = 2.8, ROOF_Y = 3.6, SLEIGH_Y = 8, GRAVITY = 18;
const COLORS = [
  ['red', '#d8342c'], ['blue', '#3d7be0'], ['green', '#2f8a5a'], ['yellow', '#f2c14e'], ['purple', '#8a5ec8'], ['pink', '#f0a2c4'], ['orange', '#ee8a3a']
];
// Stable pseudo-random colour per house number so the street never changes.
const colorOf = (n) => COLORS[((n * 2654435761) >>> 0) % COLORS.length];
const houseX = (n) => n * SPACING + (n > BLOCK ? GAP : 0);
const blockOf = (n) => (n > BLOCK ? 2 : 1);
const numOf = (n) => ((n - 1) % BLOCK) + 1; // number painted on the house
// House index nearest to a street position.
const nearest = (px) => (px > houseX(BLOCK) + GAP / 2 ? Math.round((px - GAP) / SPACING) : Math.round(px / SPACING));

function numberTexture(n, bg) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#fff8ee';
  x.beginPath(); x.roundRect(6, 6, 244, 116, 30); x.fill();
  x.lineWidth = 10; x.strokeStyle = bg; x.stroke();
  x.fillStyle = '#3a2418';
  x.font = '800 78px "Baloo 2", system-ui, sans-serif';
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(String(n), 128, 70);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createSleigh({ reduce }) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#141c3c');
  scene.fog = new THREE.Fog('#141c3c', 30, 70);
  const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 200);
  scene.add(new THREE.HemisphereLight('#ffffff', '#5a5070', 1.5));
  const moon = new THREE.DirectionalLight('#fff6e8', 1.9);
  moon.position.set(-10, 20, 10);
  moon.castShadow = true;
  moon.shadow.mapSize.set(2048, 2048);
  Object.assign(moon.shadow.camera, { left: -25, right: 25, top: 20, bottom: -10 });
  scene.add(moon, moon.target);

  // Sky: moon and twinkling stars that follow the camera.
  const sky = new THREE.Group();
  scene.add(sky);
  sky.add(mesh(new THREE.SphereGeometry(2.2, 32, 20), glow('#fff4d0', 0.9), 14, 20, -40));
  const starGeo = new THREE.BufferGeometry(), sp = [];
  for (let i = 0; i < 400; i++) sp.push((Math.random() - 0.5) * 140, 6 + Math.random() * 40, -45 - Math.random() * 10);
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ size: 0.5, map: dotTexture(), transparent: true, depthWrite: false, color: '#fff8e0' }));
  sky.add(stars);

  // Ground strip that follows the sleigh.
  const ground = mesh(new THREE.PlaneGeometry(200, 40).rotateX(-Math.PI / 2), clay('#e8ecff', { bumpScale: 0.05 }), 0, 0, -6);
  ground.castShadow = false;
  scene.add(ground);

  // ---------- Houses (recycled as the sleigh flies) ----------
  function makeHouse() {
    const g = new THREE.Group();
    const wall = mesh(box(HOUSE_W, 2.6, 2.6, 0.012), clay('#d8342c'), 0, 1.3, 0);
    g.add(wall);
    const roof = mesh(new THREE.ConeGeometry(2.2, 1.4, 4, 1), clay('#fbfbff'), 0, 3.3, 0);
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1, 1, 0.9);
    g.add(roof);
    const chimney = mesh(box(0.55, 1.0, 0.55, 0.02), clay('#8a4a36'), 0.6, 3.7, 0);
    g.add(chimney);
    g.add(mesh(ball(0.32, 1.2), clay('#fbfbff'), 0.6, 4.25, 0));
    g.add(mesh(box(0.7, 1.2, 0.1), clay(P.brown), -0.6, 0.6, 1.32));
    const winMat = new THREE.MeshStandardMaterial({ color: '#2a2a40', emissive: '#ffcf73', emissiveIntensity: 0.15 });
    const win = mesh(new THREE.BoxGeometry(0.7, 0.6, 0.08), winMat, 0.6, 1.5, 1.32);
    win.castShadow = false;
    g.add(win);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.6), new THREE.MeshBasicMaterial({ transparent: true }));
    sign.position.set(0, 2.3, 1.33);
    g.add(sign);
    g.userData = { wall, sign, winMat, n: -1 };
    return g;
  }
  const houses = Array.from({ length: 14 }, () => { const h = makeHouse(); scene.add(h); return h; });
  function syncHouses(centerN) {
    // Keep houses centerN-4 .. centerN+9 assigned to the pool.
    for (let k = 0; k < houses.length; k++) {
      const n = centerN - 4 + k;
      const h = houses[((n % houses.length) + houses.length) % houses.length];
      if (h.userData.n === n) continue;
      h.userData.n = n;
      h.position.set(houseX(n), 0, 0);
      h.visible = n >= 1 && n <= GOAL;
      if (!h.visible) continue;
      const [, col] = colorOf(n);
      h.userData.wall.material = clay(col);
      h.userData.sign.material.map?.dispose();
      h.userData.sign.material.map = numberTexture(numOf(n), col);
      h.userData.sign.material.needsUpdate = true;
      const done = n <= progress.sleighCount;
      h.userData.winMat.emissiveIntensity = done ? 1.4 : 0.15;
    }
  }

  // ---------- Sleigh team ----------
  const team = new THREE.Group();
  const sled = new THREE.Group();
  sled.add(mesh(box(2.4, 0.9, 1.4, 0.03), clay(P.red), 0, 0.45, 0));
  sled.add(mesh(box(0.8, 0.9, 1.4, 0.03), clay(P.red), -0.9, 1.1, 0));
  sled.add(mesh(box(2.5, 0.12, 1.45), clay(P.gold, { metalness: 0.5, roughness: 0.35 }), 0, 0.92, 0));
  for (const z of [-0.6, 0.6]) {
    const runner = mesh(new THREE.TorusGeometry(1.4, 0.06, 8, 30, Math.PI * 0.6), clay(P.gold, { metalness: 0.5, roughness: 0.35 }), 0.4, 1.2, z);
    runner.rotation.z = Math.PI * 1.2;
    sled.add(runner);
  }
  const sack = mesh(ball(0.6, 1.5), clay('#7a5a3a'), -0.3, 1.3, 0);
  sled.add(sack);
  const santa = makeSanta();
  santa.scale.setScalar(0.45);
  santa.position.set(0.3, 0.4, 0);
  santa.rotation.y = Math.PI / 2;
  sled.add(santa);
  const pip = makeElf();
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
  scene.add(team);
  const rudolph = deer.find((d) => d.userData.rudolph);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTexture(), color: '#ff3030', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  halo.scale.setScalar(3);
  scene.add(halo);
  let noseFlash = 0, slow = false, slowMul = 1;

  // Laser targeting: a beam from the sleigh to where the present will land, and a
  // crosshair there. It turns green and locks on over the right house.
  const beamMat = new THREE.MeshBasicMaterial({ color: '#ff3b3b', transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1, 8, 1, true).translate(0, 0.5, 0), beamMat);
  scene.add(beam);
  const cross = new THREE.Group();
  const crossMat = new THREE.MeshBasicMaterial({ color: '#ff3b3b', transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide });
  cross.add(new THREE.Mesh(new THREE.RingGeometry(0.55, 0.68, 40), crossMat));
  for (let a = 0; a < 4; a++) { const b = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.5), crossMat); b.position.set(Math.cos(a * Math.PI / 2) * 0.9, Math.sin(a * Math.PI / 2) * 0.9, 0); b.rotation.z = a * Math.PI / 2; cross.add(b); }
  cross.rotation.x = -Math.PI / 2;
  scene.add(cross);
  // A beacon over the house that gets the next present.
  const beacon = new THREE.Group();
  beacon.add(mesh(cone(0.35, 0.6, 4), glow('#7dff8a', 1.6), 0, 0, 0));
  beacon.children[0].rotation.x = Math.PI;
  scene.add(beacon);

  // Landing guide: a glowing ring on the rooftops where a present would land now.
  const guide = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.55, 32), new THREE.MeshBasicMaterial({ color: '#ffe066', transparent: true, opacity: 0.8, depthWrite: false }));
  guide.rotation.x = -Math.PI / 2;
  guide.visible = false; // replaced by the laser crosshair

  // Effects
  const fx = [];
  const dot = dotTexture();
  function puff(at, color = '#ffffff', n = 12, speed = 2) {
    for (let i = 0; i < (reduce ? 4 : n); i++) {
      const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color, transparent: true, depthWrite: false, blending: color === '#ffffff' ? THREE.NormalBlending : THREE.AdditiveBlending }));
      m.scale.setScalar(0.45);
      m.position.copy(at);
      const a = Math.random() * Math.PI * 2;
      m.userData = { v: new THREE.Vector3(Math.cos(a) * speed, 1 + Math.random() * 2, Math.sin(a) * speed * 0.5), life: 0.9, max: 0.9, gravity: 2 };
      scene.add(m); fx.push(m);
    }
  }
  function trail() {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: '#ffd36a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.scale.setScalar(0.35);
    m.position.copy(team.position).add(new THREE.Vector3(-1.4, 0.3, (Math.random() - 0.5) * 0.8));
    m.userData = { v: new THREE.Vector3(0, -0.2, 0), life: 1, max: 1 };
    scene.add(m); fx.push(m);
  }

  // ---------- State ----------
  let x = 0, speed = 5.5, falling = null, state = 'idle', onDone = null, swoop = null, streak = 0;
  const target = () => progress.sleighCount + 1;

  function updateOrder() {
    const n = target();
    const [name, col] = colorOf(n);
    const done = progress.sleighCount - (blockOf(n) - 1) * BLOCK;
    $('order').innerHTML = `<i style="background:${col}"></i><span>Block ${blockOf(n)}: house ${numOf(n)}, the ${name} house</span><small>${done} of ${BLOCK} on this block</small>`;
  }

  function drop() {
    if (state !== 'fly' || falling) return;
    sfx.pop();
    const p = present(...[[P.red, P.gold], [P.blue, P.cream], [P.green, P.red], [P.pink, P.cream]][progress.sleighCount % 4], 0.5);
    p.position.copy(team.position).add(new THREE.Vector3(-0.3, 0.6, 0));
    scene.add(p);
    // Laser guidance: if the present would land close to the right house, steer it
    // onto that chimney.
    const v = speed * slowMul, tFall = fallTime(), landX = p.position.x + v * tFall;
    const aimX = houseX(target()) + 0.3;
    const vx = Math.abs(landX - aimX) < HOUSE_W / 2 + 1.3 ? (aimX - p.position.x) / tFall : v;
    falling = { obj: p, vx, vy: 1.5, spin: (Math.random() - 0.5) * 6 };
  }

  function landedAt(px) {
    // Which house did it land on? Rooftop spans the house width.
    const n = nearest(px);
    const onRoof = Math.abs(px - houseX(n)) <= HOUSE_W / 2 + 0.2 && n >= 1 && n <= GOAL;
    return onRoof ? n : null;
  }

  async function resolve(n, at) {
    const want = target();
    if (n === want) {
      progress.sleighCount++;
      persist();
      streak++;
      const h = houses.find((k) => k.userData.n === n);
      if (h) h.userData.winMat.emissiveIntensity = 1.4;
      puff(at, '#ffd36a', 18, 2.5);
      sfx.good();
      const c = progress.sleighCount;
      noseFlash = 1;
      if (c % 5 === 0) { addStars(1); toast(`★ ${numOf(c)} houses on block ${blockOf(c)}!`, 1400); } else toast(['Down the chimney!', 'Merry Christmas!', 'Ho ho ho!', 'Perfect drop!'][c % 4], 800);
      if (streak > 0 && streak % 5 === 0) speed = Math.min(8, speed + 0.3);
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
      await talk('Santa', n ? `Oops, that's <b>house ${numOf(n)}</b>! This present is for <b>house ${numOf(want)}</b>, the ${name} house. Let's swing around and try again!` : `Whoops, it landed in the snow! Let's swing around and try <b>house ${numOf(want)}</b> again.`, ['Try again']);
      hideTalk();
      // Swoop back so the target house is ahead again.
      swoop = { from: x, to: houseX(want) - 14, t: 0, turn: true };
      state = 'swoop';
    }
  }

  async function nextBlock() {
    state = 'busy';
    sfx.star();
    addStars(3);
    toast('★★★ Block 1 done!', 1800);
    await talk('Santa', '<b>All 25 houses on the first block!</b> Ho ho ho! Rudolph, take us to the <b>second block</b>!', ['Fly to block 2!']);
    hideTalk();
    swoop = { from: x, to: houseX(BLOCK + 1) - 14, t: 0, turn: false };
    state = 'swoop';
  }

  async function finishAll() {
    state = 'busy';
    sfx.star();
    setTimeout(() => sfx.jingle(), 300);
    for (let i = 0; i < 6; i++) setTimeout(() => puff(team.position.clone().add(new THREE.Vector3(i - 3, 2, 0)), ['#ffd36a', '#ff7a7a', '#7fd0ff'][i % 3], 20, 4), i * 200);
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
    const cb = onDone;
    onDone = null;
    cb?.(finished);
  }

  // ---------- Input ----------
  function pointerDown() { drop(); }
  function pointerMove() {}
  function pointerUp() {}
  function keyDown(e) {
    if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowDown') drop();
    if (e.key.toLowerCase() === 's' || e.key === 'ArrowLeft') setSlow(!slow);
  }
  function setSlow(on) {
    if (on === slow) return;
    slow = on;
    $('slow').classList.toggle('on', on);
    $('slow').textContent = on ? 'Rudolph: speed up' : 'Rudolph: slow down';
    sfx.pop();
    if (state === 'fly') toast(on ? 'Rudolph slows down for you!' : 'Full speed ahead!', 900);
  }
  $('drop').addEventListener('click', drop);
  $('slow').addEventListener('click', () => { if (onDone) setSlow(!slow); });
  $('leave').addEventListener('click', () => { if (onDone && !$('sbar').hidden) { hideTalk(); exit(false); } });

  // ---------- Frame ----------
  let trailT = 0;
  function update(dt, t) {
    slowMul += ((slow ? 0.5 : 1) - slowMul) * Math.min(1, dt * 4);
    if (state === 'fly') {
      x += speed * slowMul * dt;
      // Missed the target house completely? Swing back.
      if (!falling && x > houseX(target()) + SPACING * 0.9) resolve(null, team.position.clone().setY(1));
    } else if (state === 'swoop' && swoop) {
      swoop.t = Math.min(1, swoop.t + dt / 1.4);
      const e = swoop.t < 0.5 ? 2 * swoop.t ** 2 : 1 - (-2 * swoop.t + 2) ** 2 / 2;
      x = swoop.from + (swoop.to - swoop.from) * e;
      if (swoop.turn) team.rotation.y = Math.sin(Math.PI * swoop.t) * Math.PI;
      if (swoop.t >= 1) { team.rotation.y = 0; swoop = null; state = 'fly'; say(`House ${numOf(target())}`); }
    }
    const bob = reduce ? 0 : Math.sin(t * 2.2) * 0.25;
    team.position.set(x, SLEIGH_Y + bob, 0);
    if (!reduce) team.rotation.z = Math.sin(t * 2.2 + 1) * 0.05;
    deer.forEach((d, i) => { d.userData.body.position.y = reduce ? 0 : Math.sin(t * 6 + i) * 0.15; animate(d, t, { reduce }); });
    // Rudolph's nose: brighter while he is slowing down, and a big flash on a good drop.
    noseFlash = Math.max(0, noseFlash - dt * 0.8);
    const boost = noseFlash * 9 + (slow ? 1.5 : 0);
    rudolph.userData.nose.material.emissiveIntensity += boost;
    rudolph.userData.noseLight.intensity += boost * 6;
    rudolph.userData.nose.getWorldPosition(halo.position);
    halo.material.opacity = Math.min(1, noseFlash * 1.2 + (slow ? 0.35 : 0));
    halo.scale.setScalar(1.5 + noseFlash * 4 + (reduce ? 0 : Math.sin(t * 8) * 0.2));
    animate(santa, t, { reduce });
    if ((trailT += dt) > 0.05 && state !== 'idle' && !reduce) { trailT = 0; trail(); }

    // Laser: predict where a present would land right now.
    const landRaw = team.position.x - 0.3 + speed * slowMul * fallTime();
    const lock = Math.abs(landRaw - (houseX(target()) + 0.3)) < HOUSE_W / 2 + 1.3;
    const landX = lock ? houseX(target()) + 0.3 : landRaw;
    const n = landedAt(landX);
    const y = n ? ROOF_Y + 0.75 : 0.05;
    const col = lock ? '#3dff6a' : '#ff3b3b';
    beamMat.color.set(col);
    crossMat.color.set(col);
    cross.position.set(landX, y, 0.9);
    cross.rotation.z = reduce ? 0 : t * 1.5;
    cross.scale.setScalar(lock ? 1 + (reduce ? 0 : Math.sin(t * 10) * 0.08) : 0.8);
    const from = team.position.clone().add(new THREE.Vector3(-0.3, 0.2, 0));
    const to = new THREE.Vector3(landX, y, 0.9);
    beam.position.copy(from);
    beam.scale.set(1, from.distanceTo(to), 1);
    beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
    beam.visible = cross.visible = state === 'fly' && !falling;
    beacon.visible = state === 'fly' || state === 'swoop';
    beacon.position.set(houseX(target()) + 0.6, 5.6 + (reduce ? 0 : Math.sin(t * 4) * 0.2), 0);
    beacon.rotation.y = t * 2;

    if (falling) {
      const f = falling;
      f.vy -= GRAVITY * dt;
      f.obj.position.x += f.vx * dt;
      f.obj.position.y += f.vy * dt;
      f.obj.rotation.z += f.spin * dt;
      const floorY = landedAt(f.obj.position.x) ? ROOF_Y : 0.2;
      if (f.obj.position.y <= floorY) {
        scene.remove(f.obj);
        falling = null;
        resolve(landedAt(f.obj.position.x), f.obj.position.clone());
      }
    }

    syncHouses(nearest(x));
    for (let k = fx.length - 1; k >= 0; k--) {
      const m = fx[k], u = m.userData;
      u.life -= dt;
      if (u.gravity) u.v.y -= u.gravity * dt;
      m.position.addScaledVector(u.v, dt);
      m.material.opacity = Math.max(0, u.life / u.max);
      if (u.life <= 0) { scene.remove(m); fx.splice(k, 1); }
    }
    ground.position.x = x;
    sky.position.x = x;
    moon.position.set(x - 10, 20, 10);
    moon.target.position.set(x, 0, 0);
    camera.position.set(x + 3, 6.5, 15 + camExtra);
    camera.lookAt(x + 3, 4.8, 0);
  }

  function fallTime() {
    const vy = 1.5, h = team.position.y + 0.6 - ROOF_Y;
    return (vy + Math.sqrt(vy * vy + 2 * GRAVITY * h)) / GRAVITY;
  }

  let camExtra = 0;
  function resize() {
    camera.aspect = innerWidth / innerHeight;
    camExtra = camera.aspect < 1 ? (1 / camera.aspect - 1) * 9 : 0;
    camera.updateProjectionMatrix();
  }

  async function start(done) {
    onDone = done;
    progress.sleighCount ||= 0;
    // Older saves counted up to 1,000 houses; a finished night starts over.
    if (progress.sleighCount >= GOAL) progress.sleighCount = 0;
    setSlow(false);
    setPlace('Sleigh Delivery');
    setAction(null);
    showPad(false);
    $('tools').hidden = false;
    for (const id of ['moves', 'undo', 'restart']) $(id).hidden = true;
    $('sbar').hidden = false;
    setHint('Space, tap or Drop! to drop a present. The laser turns green when it locks on to the right house. Press S (or the Rudolph button) to slow down.');
    resize();
    speed = 5.5;
    streak = 0;
    x = houseX(target()) - 14;
    syncHouses(nearest(x));
    updateOrder();
    state = 'busy';
    const first = progress.sleighCount === 0;
    await talk('Santa', first
      ? "Hop in, Pip! Tonight we deliver to <b>two blocks of 25 houses</b>. My new <b>laser targeting system</b> shows where each present will land, and it turns <b>green</b> when it locks on to the right house. Need more time? Ask <b>Rudolph to slow down</b>!"
      : `Welcome back, Pip! Next stop is <b>block ${blockOf(target())}, house ${numOf(target())}</b>. ${GOAL - progress.sleighCount} houses to go!`, ['Fly!']);
    hideTalk();
    sfx.jingle();
    state = 'fly';
    say(`House ${numOf(target())}`);
  }

  const debug = { slow: setSlow, lock: () => beamMat.color.getHexString(), state: () => state, x: () => x, target, drop, setX: (v) => (x = v), speed: () => speed, landX: () => guide.position.x };
  return { scene, camera, start, update, pointerDown, pointerMove, pointerUp, keyDown, resize, debug };
}
