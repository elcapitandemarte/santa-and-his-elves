// Snowball Fight: Team Holly (Pip and two friends) against Team Frost, each behind
// a snow fort. Every elf wears a target on their chest. Aim with the pointer or the
// arrow keys, throw with a tap or Space, and hold Duck to hide behind the wall.
// Snowballs fly in an arc and take time to land, so players have to time their
// throws for when an elf pops up. The team with more target hits after a minute wins.
import * as THREE from 'three';
import { clay, mesh, put, ball, box, cone, cyl, palette as P } from './clay.js';
import { makeElf, makeSnowman, animate } from './characters.js';
import { myElf } from './look.js';
import { talk, hideTalk, toast, addStars, setPlace, setHint, setAction, showPad, progress, persist } from './ui.js';
import { sfx, say } from './audio.js';

const $ = (id) => document.getElementById(id);
const ROUND = 60, G = 18, ENEMY_Z = -12, HOME_Z = 0, WALL_TOP = 1.2;
const UP = 1.0, DOWN = 0, BACK = 1.0, CHEST = 0.85, HIT_R = 0.55;
const LEVELS = {
  'Snow flurry': { up: [2.2, 3.2], down: [1.2, 2.0], every: 2.4, miss: 1.4, step: 0 },
  'Snowstorm': { up: [1.4, 2.4], down: [1.0, 1.7], every: 1.8, miss: 1.0, step: 0.7 },
  'Blizzard': { up: [0.9, 1.6], down: [0.8, 1.4], every: 1.3, miss: 0.65, step: 1.3 }
};
const CHEERS = ['Bullseye!', 'Snow-tastic!', 'Splat-tacular!', 'Frosty!', 'Nice throw!'];
const rnd = (a, b) => a + Math.random() * (b - a);

function targetTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  ['#d8342c', '#fff8ee', '#d8342c', '#fff8ee', '#d8342c'].forEach((col, i) => {
    x.fillStyle = col;
    x.beginPath(); x.arc(64, 64, 62 - i * 12.5, 0, Math.PI * 2); x.fill();
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createSnowball({ reduce }) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#bcd6f2');
  scene.fog = new THREE.Fog('#bcd6f2', 28, 60);
  const camera = new THREE.PerspectiveCamera(48, innerWidth / innerHeight, 0.1, 120);
  scene.add(new THREE.HemisphereLight('#ffffff', '#9fb4d8', 1.6));
  const sun = new THREE.DirectionalLight('#fff4e0', 2.2);
  sun.position.set(6, 14, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 6, bottom: -24 });
  sun.target.position.set(0, 0, -8);
  scene.add(sun, sun.target);

  // Snowy field with drifts, pines and a cheering snowman on the side.
  scene.add(mesh(new THREE.PlaneGeometry(90, 90).rotateX(-Math.PI / 2), clay(P.snow), 0, 0, -8));
  for (let i = 0; i < 16; i++) put(scene, mesh(ball(rnd(0.6, 1.4)), clay(P.snow), rnd(-16, 16), -0.3, rnd(-26, 6))).scale.y = 0.35;
  for (const [x, z, s] of [[-12, -20, 1.4], [-9, -24, 1.1], [11, -22, 1.3], [14, -17, 1], [-15, -10, 1.2], [15, -6, 1.1], [-13, 2, 1], [13, 3, 1.2], [0, -27, 1.5], [-5, -26, 1], [6, -26, 1.2]]) {
    const tr = new THREE.Group();
    tr.add(mesh(cyl(0.25, 0.3, 1), clay(P.brown), 0, 0.5, 0));
    [[1.6, 2, 1.6], [1.2, 1.8, 2.7], [0.8, 1.5, 3.7]].forEach(([r, h, y]) => tr.add(mesh(cone(r, h), clay(P.pine), 0, y, 0)));
    tr.add(mesh(cone(0.55, 0.5), clay(P.snow), 0, 4.45, 0));
    tr.position.set(x, 0, z);
    tr.scale.setScalar(s);
    scene.add(tr);
  }
  const frosty = makeSnowman();
  frosty.position.set(-8.5, 0, -7);
  frosty.rotation.y = 0.9;
  scene.add(frosty);
  // Flags for each team.
  for (const [x, z, col] of [[-6.2, 0.6, P.green], [6.2, 0.6, P.green], [-6.2, ENEMY_Z - 0.6, P.blue], [6.2, ENEMY_Z - 0.6, P.blue]]) {
    scene.add(mesh(cyl(0.05, 0.05, 2.6), clay(P.brown), x, 1.3, z));
    put(scene, mesh(box(0.9, 0.55, 0.05), clay(col), x + 0.45, 2.3, z)).rotation.y = 0;
  }

  // Forts: one wall per elf so each can be hit or blocked on its own.
  const walls = [];
  function fort(z, team) {
    for (const x of [-4, 0, 4]) {
      const w = new THREE.Group();
      w.add(mesh(box(2.8, WALL_TOP, 0.7, 0.05), clay(P.snow), 0, WALL_TOP / 2, 0));
      for (let i = 0; i < 5; i++) w.add(mesh(ball(0.32), clay('#ffffff'), -1.1 + i * 0.55, WALL_TOP, rnd(-0.1, 0.1)));
      w.position.set(x, 0, z);
      scene.add(w);
      walls.push({ x, z, hw: 1.4, team, group: w });
    }
  }
  fort(HOME_Z - 1, 'holly');
  fort(ENEMY_Z + 1, 'frost');

  // Elves: each has a target on the chest.
  const tTex = targetTexture();
  const elves = [];
  function addElf(team, x, z, isPip = false) {
    const e = isPip
      ? myElf(makeElf())
      : team === 'holly' ? makeElf({ suit: '#3aa56a', hat: P.red }) : makeElf({ suit: P.blue, hat: '#f4f1ff', trim: '#8fc4ff' });
    const target = mesh(new THREE.CircleGeometry(0.3, 32), new THREE.MeshBasicMaterial({ map: tTex }), 0, CHEST, 0.36);
    e.userData.body.add(target);
    e.position.set(x, team === 'holly' ? UP : DOWN, z);
    // A packed-snow step to stand on when popping up over the wall.
    const step = mesh(box(1.1, UP, 0.8, 0.04), clay('#eef0fb'), x, UP / 2, z);
    scene.add(step);
    e.rotation.y = team === 'holly' ? Math.PI : 0;
    scene.add(e);
    const elf = { e, team, x, homeX: x, goalX: x, z, isPip, state: isPip ? 'up' : 'down', timer: rnd(0.3, 1.5), y: e.position.y, throwT: rnd(0.8, 2), dizzy: 0, hitFlash: 0, zo: isPip ? 0 : (team === 'holly' ? BACK : -BACK), step };
    elves.push(elf);
    return elf;
  }
  const pip = addElf('holly', 0, HOME_Z, true);
  addElf('holly', -4, HOME_Z);
  addElf('holly', 4, HOME_Z);
  for (const x of [-4, 0, 4]) addElf('frost', x, ENEMY_Z);

  // Aiming: a reticle on the enemy line and a dotted arc from Pip's hand.
  const reticle = new THREE.Group();
  const rMat = new THREE.MeshBasicMaterial({ color: '#ff3b5c', transparent: true, opacity: 0.9, depthTest: false });
  reticle.add(new THREE.Mesh(new THREE.RingGeometry(0.32, 0.42, 32), rMat));
  for (const a of [0, 1, 2, 3]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.28), rMat); b.position.set(Math.cos(a * Math.PI / 2) * 0.55, Math.sin(a * Math.PI / 2) * 0.55, 0); b.rotation.z = a * Math.PI / 2; reticle.add(b); }
  reticle.renderOrder = 10;
  reticle.children.forEach((c) => (c.renderOrder = 10));
  scene.add(reticle);
  const aim = new THREE.Vector3(0, 1.85, ENEMY_Z);
  const dots = [];
  const dotMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85 });
  for (let i = 0; i < 12; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), dotMat); scene.add(d); dots.push(d); }

  // ---------- Snowballs and effects ----------
  const balls = [], fx = [];
  const ballGeo = new THREE.SphereGeometry(0.17, 16, 12), ballMat = clay('#ffffff');
  const hand = (el) => new THREE.Vector3(el.x + (el.team === 'holly' ? 0.35 : -0.35), el.y + 1.0, el.z + el.zo + (el.team === 'holly' ? -0.4 : 0.4));
  function launch(from, to) {
    const T = 0.3 + from.distanceTo(to) / 30;
    const v = to.clone().sub(from).divideScalar(T);
    v.y += 0.5 * G * T;
    return { v, T };
  }
  function throwBall(el, to) {
    const from = hand(el);
    const { v } = launch(from, to);
    const m = new THREE.Mesh(ballGeo, ballMat);
    m.castShadow = true;
    m.position.copy(from);
    scene.add(m);
    balls.push({ m, v, team: el.team, by: el });
    el.windup = 0.3;
    sfx.whoosh();
  }
  function splat(p, n = 14) {
    sfx.splat();
    for (let i = 0; i < (reduce ? 5 : n); i++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(rnd(0.05, 0.11), 6, 5), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true }));
      s.position.copy(p);
      s.userData = { v: new THREE.Vector3(rnd(-3, 3), rnd(1, 4), rnd(-3, 3)), life: 0.6, max: 0.6, g: true };
      scene.add(s);
      fx.push(s);
    }
  }
  function stars(p) {
    for (let i = 0; i < (reduce ? 3 : 10); i++) {
      const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.1), new THREE.MeshBasicMaterial({ color: ['#ffd36a', '#ff6a8a', '#7fd0ff'][i % 3], transparent: true }));
      s.position.copy(p);
      s.userData = { v: new THREE.Vector3(rnd(-2, 2), rnd(2, 4), rnd(-1, 1)), life: 0.9, max: 0.9 };
      scene.add(s);
      fx.push(s);
    }
  }

  // ---------- Round state ----------
  let onDone = null, active = false, playing = false, level = LEVELS.Snowstorm;
  let clock = ROUND, score = { holly: 0, frost: 0 }, cooldown = 0, ducking = false, myHits = 0, streak = 0;
  const keys = {};
  function renderScore() {
    const s = Math.max(0, Math.ceil(clock));
    $('score').innerHTML = `<span class="holly">Holly ${score.holly}</span><span class="frost">Frost ${score.frost}</span><span class="clock">${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}</span>`;
  }

  function hitElf(el, b, p) {
    const center = new THREE.Vector3(el.x, el.y + CHEST, el.z + el.zo);
    const bull = p.distanceTo(center) < 0.22;
    score[b.team]++;
    el.state = 'dizzy';
    el.dizzy = 1.4;
    el.hitFlash = 1;
    splat(p, 18);
    stars(center.clone().add(new THREE.Vector3(0, 0.9, 0)));
    if (b.by === pip) {
      myHits++;
      streak++;
      sfx.good();
      toast(bull ? 'Bullseye!' : streak > 1 ? `${CHEERS[streak % CHEERS.length]} ×${streak}` : 'Hit!', 900);
    } else if (el === pip) {
      streak = 0;
      sfx.oops();
      toast('Splat! Hold Duck to hide!', 1200);
    }
    renderScore();
  }

  function pickTarget(team) {
    const foes = elves.filter((e) => e.team !== team && e.state !== 'dizzy');
    if (team === 'frost') {
      // Team Frost likes to aim at Pip half the time.
      const p = foes.includes(pip) && Math.random() < 0.5 ? pip : foes[Math.floor(Math.random() * foes.length)];
      return p;
    }
    const up = foes.filter((e) => e.state === 'up');
    return (up.length ? up : foes)[Math.floor(Math.random() * (up.length ? up.length : foes.length))];
  }

  function aiThink(el, dt) {
    const lv = el.team === 'frost' ? level : LEVELS.Snowstorm;
    if (el.state === 'dizzy') {
      el.dizzy -= dt;
      if (el.dizzy <= 0) { el.state = 'down'; el.timer = rnd(...lv.down); }
      return;
    }
    el.timer -= dt;
    if (el.timer <= 0) {
      el.state = el.state === 'up' ? 'down' : 'up';
      el.timer = rnd(...(el.state === 'up' ? lv.up : lv.down));
      if (el.state === 'down' && lv.step) el.goalX = el.homeX + rnd(-0.8, 0.8);
      if (el.state === 'up') el.throwT = rnd(0.25, 0.6);
    }
    if (lv.step && el.team === 'frost') el.x += (el.goalX - el.x) * Math.min(1, dt * lv.step * 2);
    if (el.state === 'up' && playing) {
      el.throwT -= dt;
      if (el.throwT <= 0) {
        el.throwT = lv.every * rnd(0.8, 1.3);
        const t = pickTarget(el.team);
        if (!t) return;
        const miss = el.team === 'frost' ? level.miss : 1.15;
        const to = new THREE.Vector3(t.x + rnd(-miss, miss), UP + CHEST + rnd(-miss * 0.5, miss * 0.5), t.z);
        throwBall(el, to);
      }
    }
  }

  // ---------- Input ----------
  const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -ENEMY_Z);
  function aimAt(ndc) {
    ray.setFromCamera(ndc, camera);
    const p = ray.ray.intersectPlane(plane, new THREE.Vector3());
    if (p) { aim.x = THREE.MathUtils.clamp(p.x, -7, 7); aim.y = THREE.MathUtils.clamp(p.y, 0.3, 4); }
  }
  function fire() {
    if (!playing || ducking || pip.state === 'dizzy' || cooldown > 0) return;
    cooldown = 0.55;
    throwBall(pip, aim.clone());
  }
  function setDuck(on) {
    ducking = on;
    $('duck').classList.toggle('down', on);
  }
  function pointerDown(ndc, e) { aimAt(ndc); if (e.target === $('duck')) return; fire(); }
  function pointerMove(ndc) { aimAt(ndc); }
  function pointerUp() {}
  function keyDown(e) {
    if (e.key === ' ') { e.preventDefault(); fire(); }
    if (e.key === 'Shift' || e.key.toLowerCase() === 'c') setDuck(true);
    keys[e.key] = 1;
  }
  addEventListener('keyup', (e) => {
    keys[e.key] = 0;
    if (active && (e.key === 'Shift' || e.key.toLowerCase() === 'c')) setDuck(false);
  });
  const duckBtn = $('duck');
  duckBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); setDuck(true); });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) duckBtn.addEventListener(ev, () => setDuck(false));
  $('leave').addEventListener('click', () => { if (onDone && active) { hideTalk(); exit(false); } });

  // ---------- Loop ----------
  const tmp = new THREE.Vector3();
  function update(dt, t) {
    // Keyboard aiming
    const ax = (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0), ay = (keys.ArrowUp ? 1 : 0) - (keys.ArrowDown ? 1 : 0);
    if (ax || ay) { aim.x = THREE.MathUtils.clamp(aim.x + ax * dt * 7, -7, 7); aim.y = THREE.MathUtils.clamp(aim.y + ay * dt * 4, 0.3, 4); }
    cooldown -= dt;

    if (playing) {
      clock -= dt;
      if (Math.ceil(clock) !== Math.ceil(clock + dt)) renderScore();
      if (clock <= 0) { clock = 0; endRound(); }
    }

    // Pip
    if (pip.state === 'dizzy') { pip.dizzy -= dt; if (pip.dizzy <= 0) pip.state = 'up'; }
    else pip.state = ducking ? 'down' : 'up';
    for (const el of elves) {
      if (!el.isPip) aiThink(el, dt);
      // Up: hop onto the step. Down (or dizzy): hop back off it, behind the wall.
      const up = el.state === 'up';
      const wantZ = up ? 0 : el.team === 'holly' ? BACK : -BACK;
      el.zo += (wantZ - el.zo) * Math.min(1, dt * 12);
      const along = 1 - Math.abs(el.zo) / BACK; // 1 on the step, 0 behind it
      el.y = DOWN + (UP - DOWN) * Math.min(1, along * 1.6) + Math.sin(Math.PI * along) * 0.35;
      el.e.position.set(el.x, el.y, el.z + el.zo);
      el.step.position.x = el.x;
      animate(el.e, t, { reduce });
      const u = el.e.userData;
      if (el.state === 'dizzy') u.body.rotation.y = t * 9;
      else u.body.rotation.y *= 0.8;
      if (el.windup > 0) {
        el.windup -= dt;
        u.arms[1].rotation.x = -2.6 * Math.sin(Math.PI * (el.windup / 0.3));
      }
      if (el.hitFlash > 0) {
        el.hitFlash = Math.max(0, el.hitFlash - dt * 3);
        const s = 1 + el.hitFlash * 0.25;
        u.body.scale.set(s, 1 / s, s);
      }
    }

    // Snowballs
    for (let k = balls.length - 1; k >= 0; k--) {
      const b = balls[k], p = b.m.position;
      b.v.y -= G * dt;
      p.addScaledVector(b.v, dt);
      let gone = false;
      for (const el of elves) {
        if (el.team === b.team || el.state === 'dizzy') continue;
        tmp.set(el.x, el.y + CHEST, el.z + el.zo);
        if (p.distanceTo(tmp) < HIT_R) { hitElf(el, b, p.clone()); gone = true; break; }
      }
      if (!gone) for (const w of walls) {
        if (w.team === b.team) continue;
        if (Math.abs(p.x - w.x) < w.hw && Math.abs(p.z - w.z) < 0.45 && p.y < WALL_TOP + 0.25) { splat(p.clone(), 10); gone = true; break; }
      }
      if (!gone && p.y < 0.05) { splat(p.clone().setY(0.05), 8); gone = true; }
      if (!gone && (p.z < -30 || p.z > 8)) gone = true;
      if (gone) { scene.remove(b.m); balls.splice(k, 1); }
    }

    // Effects
    for (let k = fx.length - 1; k >= 0; k--) {
      const m = fx[k], u = m.userData;
      u.life -= dt;
      if (u.g) u.v.y -= 9 * dt;
      m.position.addScaledVector(u.v, dt);
      m.rotation.y += dt * 6;
      m.material.opacity = Math.max(0, u.life / u.max);
      if (u.life <= 0) { scene.remove(m); m.geometry.dispose(); fx.splice(k, 1); }
    }

    // Aim preview
    const show = playing && !ducking && pip.state !== 'dizzy';
    reticle.visible = show;
    reticle.position.copy(aim);
    reticle.quaternion.copy(camera.quaternion);
    const from = hand(pip), { v, T } = launch(from, aim);
    dots.forEach((d, i) => {
      d.visible = show;
      const s = (T * (i + 1)) / (dots.length + 1);
      d.position.set(from.x + v.x * s, from.y + v.y * s - 0.5 * G * s * s, from.z + v.z * s);
    });
    reticle.scale.setScalar(cooldown > 0 ? 0.8 : 1 + (reduce ? 0 : Math.sin(t * 6) * 0.05));
    animate(frosty, t, { reduce });
  }

  function resize() {
    camera.aspect = innerWidth / innerHeight;
    // Keep the whole enemy fort in view on narrow screens.
    const halfV = 7.5 / (19 * camera.aspect);
    camera.fov = Math.max(42, THREE.MathUtils.radToDeg(2 * Math.atan(halfV)));
    camera.position.set(0.6, 5.2, 6.5);
    camera.lookAt(0, 1.3, -8);
    camera.updateProjectionMatrix();
  }

  // ---------- Flow ----------
  function reset() {
    for (const b of balls) scene.remove(b.m);
    balls.length = 0;
    score = { holly: 0, frost: 0 };
    clock = ROUND;
    myHits = 0;
    streak = 0;
    for (const el of elves) { el.x = el.homeX; el.goalX = el.homeX; el.state = el.isPip ? 'up' : 'down'; el.timer = rnd(0.3, 1.5); el.dizzy = 0; }
    aim.set(0, 1.85, ENEMY_Z);
    renderScore();
  }

  async function begin() {
    playing = false;
    reset();
    const c = await talk('Frosty', 'How wild should the snowstorm be?', Object.keys(LEVELS));
    level = LEVELS[c];
    hideTalk();
    for (const n of ['3', '2', '1']) { toast(n, 600); sfx.pop(); await wait(700); }
    toast('Snowball fight!', 900);
    sfx.jingle();
    playing = true;
  }

  async function endRound() {
    playing = false;
    setDuck(false);
    const win = score.holly > score.frost, tie = score.holly === score.frost;
    let text;
    if (win) {
      sfx.star();
      setTimeout(() => sfx.jingle(), 300);
      elves.filter((e) => e.team === 'holly').forEach((e, i) => setTimeout(() => stars(new THREE.Vector3(e.x, 2.6, e.z)), i * 150));
      addStars(2);
      toast('★★ Team Holly wins!', 1800);
      say('Team Holly wins!');
      progress.done.snowball = true;
      persist();
      text = `<b>Team Holly wins, ${score.holly} to ${score.frost}!</b> You hit ${myHits} target${myHits === 1 ? '' : 's'} yourself. What an arm, Pip!`;
    } else if (tie) {
      sfx.oops();
      text = `<b>It's a tie, ${score.holly} to ${score.frost}!</b> So close. One more round to break the tie?`;
    } else {
      sfx.oops();
      text = `<b>Team Frost wins, ${score.frost} to ${score.holly}.</b> Tip: throw just before an elf pops up, because snowballs take a moment to land. And duck when one flies at you!`;
    }
    const c = await talk('Frosty', text, win ? ['Back to the village', 'Play again'] : ['Play again', 'Back to the village']);
    hideTalk();
    if (c === 'Play again') begin(); else exit(win);
  }

  function exit(finished) {
    active = false;
    playing = false;
    setDuck(false);
    $('bbar').hidden = true;
    $('tools').hidden = true;
    for (const id of ['moves', 'undo', 'restart']) $(id).hidden = false;
    document.body.style.cursor = '';
    const cb = onDone;
    onDone = null;
    cb?.(finished);
  }

  async function start(done) {
    onDone = done;
    active = true;
    setPlace('Snowball Fight');
    setAction(null);
    showPad(false);
    $('tools').hidden = false;
    for (const id of ['moves', 'undo', 'restart']) $(id).hidden = true;
    $('bbar').hidden = false;
    setHint('Aim with the mouse or arrow keys · tap or Space to throw · hold Duck (or Shift) to hide');
    document.body.style.cursor = 'crosshair';
    resize();
    reset();
    await talk('Frosty', "Welcome to the snowball field! It's <b>Team Holly</b> (that's you, Pip!) against <b>Team Frost</b>. Hit the <b>targets</b> on their elves. The team with the most hits in one minute wins!", ["Let's throw!"]);
    begin();
  }

  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const debug = {
    score: () => ({ ...score }), clock: () => clock, playing: () => playing, myHits: () => myHits,
    enemies: () => elves.filter((e) => e.team === 'frost').map((e) => ({ x: e.x, y: e.y, z: e.z + e.zo, state: e.state })),
    setClock: (s) => (clock = s), aim: (x, y) => aim.set(x, y, ENEMY_Z), fire, pip: () => ({ state: pip.state, y: pip.y })
  };
  return { scene, camera, start, update, pointerDown, pointerMove, pointerUp, keyDown, resize, debug };
}
