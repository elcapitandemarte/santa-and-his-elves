// Grumble the snow goblin wanders the village paths. Every so often he plants
// himself on a station's doorway circle, crosses his arms and blocks the way in.
// Talk to him and he stomps off (eventually).
import * as THREE from 'three';
import { makeGrumble, animate } from './characters.js';

const RING = 3.7; // the path ring around the plaza tree
const SPEED = 2.2;

export function createGrumble(V, { reduce }) {
  const g = makeGrumble();
  g.userData.name = 'Grumble';
  g.userData.id = 'grumble';
  V.scene.add(g);
  const collider = { x: 0, z: 0, r: 0.6 };
  V.colliders.push(collider);

  // "Hmph!" sign that floats over him while he blocks a door.
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const x2 = c.getContext('2d');
  x2.fillStyle = '#fff8ee';
  x2.beginPath(); x2.roundRect(8, 8, 240, 96, 40); x2.fill();
  x2.beginPath(); x2.moveTo(110, 100); x2.lineTo(128, 124); x2.lineTo(146, 100); x2.fill();
  x2.fillStyle = '#6a3a9a';
  x2.font = '800 58px "Baloo 2", system-ui, sans-serif';
  x2.textAlign = 'center'; x2.textBaseline = 'middle';
  x2.fillText('Hmph!', 128, 58);
  const sign = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthTest: false }));
  sign.scale.set(1.6, 0.8, 1);
  sign.position.y = 2.6;
  sign.visible = false;
  g.add(sign);

  const ang = (x, z) => Math.atan2(z, x);
  const ringPt = (a) => new THREE.Vector3(Math.cos(a) * RING, 0, Math.sin(a) * RING);
  // Follow the paths: out to the ring, around it, then along the spoke to the goal.
  function route(goal) {
    const from = g.position, pts = [];
    let a = ang(from.x, from.z);
    const b = ang(goal.x, goal.z);
    if (from.length() > RING + 0.8) pts.push(ringPt(a));
    let d = Math.atan2(Math.sin(b - a), Math.cos(b - a));
    const steps = Math.ceil(Math.abs(d) / 0.45);
    for (let i = 1; i <= steps; i++) pts.push(ringPt(a + d * i / steps));
    pts.push(goal.clone());
    return pts;
  }

  let state = 'walk', path = [], wait = 0, blocking = null, lastBlocked = null, walkT = 0, stuck = 0;
  g.position.set(3.2, 0, 3.6);

  function pickNext() {
    // Two times in three he heads for a doorway to sit in the way; otherwise a stroll.
    const choices = V.stations.filter((s) => s.id !== lastBlocked);
    if (Math.random() < 0.67) {
      const s = choices[Math.floor(Math.random() * choices.length)];
      path = route(new THREE.Vector3(s.x, 0, s.z));
      path.goal = s;
    } else {
      const a = Math.random() * Math.PI * 2;
      path = route(ringPt(a));
      path.goal = null;
    }
    state = 'walk';
  }
  pickNext();

  function startBlock(s) {
    state = 'block';
    blocking = s;
    lastBlocked = s.id;
    wait = 14 + Math.random() * 10;
    sign.visible = true;
    // Face out, toward the plaza, arms crossed.
    g.rotation.y = Math.atan2(-s.x, -s.z);
  }
  function leave() {
    blocking = null;
    g.userData.arms.forEach((a) => (a.rotation.z = 0));
    sign.visible = false;
    pickNext();
  }

  function update(dt, t, paused) {
    collider.x = g.position.x; collider.z = g.position.z;
    const ud = g.userData;
    if (paused) { animate(g, t, { reduce }); return; }
    if (state === 'walk') {
      const target = path[0];
      if (!target) { if (path.goal) startBlock(path.goal); else { state = 'idle'; wait = 3 + Math.random() * 4; } return; }
      const d = target.clone().sub(g.position).setY(0);
      if (d.length() < 0.25) { path.shift(); return; }
      d.normalize();
      const before = g.position.clone();
      g.position.addScaledVector(d, dt * SPEED);
      stuck = g.position.distanceTo(before) < dt * 0.3 ? stuck + dt : 0;
      if (stuck > 1.5) { stuck = 0; path.shift(); }
      let turn = Math.atan2(d.x, d.z) - g.rotation.y;
      turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      g.rotation.y += turn * Math.min(1, dt * 8);
      walkT += dt * 10;
      animate(g, t, { moving: true, walkT, reduce });
    } else {
      wait -= dt;
      animate(g, t, { reduce });
      if (state === 'block') {
        // Arms crossed, foot tapping, a cross little hop now and then.
        ud.arms.forEach((a, i) => { a.rotation.x = 0; a.rotation.z = (i ? -1 : 1) * 0.9; });
        if (!reduce) { ud.body.position.y = Math.max(0, Math.sin(t * 7)) * 0.05; sign.position.y = 2.6 + Math.sin(t * 3) * 0.06; }
      } else ud.arms.forEach((a) => (a.rotation.z *= 0.9));
      if (wait <= 0) { if (state === 'block') leave(); else pickNext(); }
    }
  }

  const blockedId = () => blocking?.id ?? null;
  return {
    obj: g, update, blockedId, leave,
    debug: { state: () => state, blockAt: (id) => { const s = V.stations.find((x) => x.id === id); g.position.set(s.x, 0, s.z); startBlock(s); } }
  };
}
