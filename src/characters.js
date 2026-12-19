// The cast, sculpted from clay primitives. Each maker returns a Group whose
// userData holds the parts that idle animations move.
import * as THREE from 'three';
import { clay, glow, mesh, put, ball, capsule, cone, box, cyl, ring, eye, smile, palette as P } from './clay.js';

export function makeElf({ suit = P.green, hat = P.red, trim = P.cream, apron = false, glasses = false } = {}) {
  const g = new THREE.Group(), body = new THREE.Group();
  g.add(body);
  body.add(mesh(capsule(0.32, 0.35), clay(suit), 0, 0.62, 0));
  put(body, mesh(ring(0.33, 0.06), clay(P.brown), 0, 0.55, 0)).rotation.x = Math.PI / 2;
  body.add(mesh(new THREE.BoxGeometry(0.14, 0.1, 0.04), clay(P.gold, { metalness: 0.3 }), 0, 0.55, 0.36));
  if (apron) {
    const a = put(body, mesh(box(0.42, 0.45, 0.05), clay('#c98a4b'), 0, 0.5, 0.3));
    a.rotation.x = -0.12;
  }
  for (const x of [-0.14, 0.14]) {
    body.add(mesh(capsule(0.09, 0.12), clay(hat), x, 0.18, 0));
    put(body, mesh(ball(0.11), clay(suit), x, 0.04, 0.06)).scale.set(1, 0.6, 1.5);
  }
  const arms = [];
  for (const x of [-0.4, 0.4]) {
    const arm = new THREE.Group();
    arm.position.set(x * 0.8, 0.85, 0);
    const a = mesh(capsule(0.08, 0.25), clay(suit), x * 0.2, -0.12, 0);
    a.rotation.z = x > 0 ? 0.5 : -0.5;
    arm.add(a);
    arm.add(mesh(ball(0.09), clay(P.skin), x * 0.48, -0.3, 0));
    body.add(arm);
    arms.push(arm);
  }
  const head = new THREE.Group();
  head.position.y = 1.28;
  body.add(head);
  head.add(mesh(ball(0.36), clay(P.skin)));
  head.add(mesh(ball(0.07), clay('#ef9f86'), 0, -0.02, 0.35));
  for (const x of [-0.12, 0.12]) head.add(eye(x, 0.07, 0.31));
  if (glasses) {
    for (const x of [-0.12, 0.12]) head.add(mesh(ring(0.08, 0.014), clay(P.gold, { metalness: 0.5, roughness: 0.3 }), x, 0.07, 0.35));
  }
  for (const s of [-1, 1]) {
    const e = mesh(cone(0.1, 0.38), clay(P.skin), s * 0.38, 0.06, 0);
    e.rotation.z = -s * 1.25;
    head.add(e);
    head.add(mesh(ball(0.06), clay(P.blush), s * 0.2, -0.08, 0.3));
  }
  head.add(smile(0, -0.12, 0.33));
  const h = mesh(cone(0.36, 0.75), clay(hat), 0, 0.42, -0.05);
  h.rotation.x = -0.35;
  head.add(h);
  put(head, mesh(ring(0.33, 0.07), clay(trim), 0, 0.22, 0)).rotation.x = Math.PI / 2;
  head.add(mesh(ball(0.1), clay(trim), 0, 0.74, -0.32));
  g.userData = { body, head, arms, kind: 'elf' };
  return g;
}

export function makeSanta() {
  const g = new THREE.Group(), body = new THREE.Group();
  g.add(body);
  put(body, mesh(ball(0.85), clay(P.red), 0, 1.05, 0)).scale.set(1, 1.05, 0.95);
  put(body, mesh(ring(0.82, 0.12), clay('#2a1a14'), 0, 0.95, 0)).rotation.x = Math.PI / 2;
  body.add(mesh(new THREE.BoxGeometry(0.3, 0.24, 0.06), clay(P.gold, { metalness: 0.4 }), 0, 0.95, 0.88));
  for (const x of [-0.35, 0.35]) body.add(mesh(capsule(0.2, 0.2), clay('#2a1a14'), x, 0.25, 0.1));
  put(body, mesh(new THREE.CylinderGeometry(0.1, 0.1, 1, 12), clay('#fbfbff'), 0, 1.3, 0.84)).rotation.x = 0.1;
  const arms = [];
  for (const x of [-0.95, 0.95]) {
    const arm = new THREE.Group();
    arm.position.set(x * 0.7, 1.55, 0.05);
    const a = mesh(capsule(0.2, 0.5), clay(P.red), x * 0.3, -0.25, 0);
    a.rotation.z = x > 0 ? 0.6 : -0.6;
    arm.add(a);
    arm.add(mesh(ball(0.17), clay('#fbfbff'), x * 0.5, -0.6, 0.05));
    body.add(arm);
    arms.push(arm);
  }
  const head = new THREE.Group();
  head.position.y = 2.25;
  body.add(head);
  head.add(mesh(ball(0.48), clay(P.skin)));
  head.add(mesh(ball(0.1), clay('#ef8f7a'), 0, 0, 0.48));
  for (const x of [-0.16, 0.16]) head.add(eye(x, 0.12, 0.42, 0.07));
  put(head, mesh(ball(0.55, 1.6), clay('#fbfbff'), 0, -0.38, 0.18)).scale.set(1, 1.1, 0.75);
  for (const s of [-1, 1]) put(head, mesh(ball(0.16), clay('#fbfbff'), s * 0.13, -0.1, 0.46)).scale.set(1.3, 0.6, 0.7);
  put(head, mesh(ring(0.46, 0.11), clay('#fbfbff'), 0, 0.3, 0)).rotation.x = Math.PI / 2;
  const hat = mesh(cone(0.46, 0.8), clay(P.red), 0.1, 0.7, -0.1);
  hat.rotation.z = -0.5;
  head.add(hat);
  head.add(mesh(ball(0.13), clay('#fbfbff'), 0.42, 0.92, -0.1));
  g.userData = { body, head, arms, kind: 'santa' };
  return g;
}

export function makeMrsClaus() {
  const g = new THREE.Group(), body = new THREE.Group();
  g.add(body);
  body.add(mesh(cone(0.75, 1.6), clay(P.deepRed), 0, 0.8, 0));
  put(body, mesh(cyl(0.52, 0.6, 0.9), clay(P.cream), 0, 0.7, 0.18)).scale.z = 0.6;
  put(body, mesh(ring(0.72, 0.07), clay(P.cream), 0, 0.08, 0)).rotation.x = Math.PI / 2;
  for (const x of [-0.5, 0.5]) {
    const a = mesh(capsule(0.14, 0.4), clay(P.deepRed), x, 1.15, 0.12);
    a.rotation.z = x > 0 ? 0.4 : -0.4;
    a.rotation.x = -0.6;
    body.add(a);
  }
  const tray = new THREE.Group();
  tray.position.set(0, 1.05, 0.6);
  tray.add(mesh(new THREE.CylinderGeometry(0.35, 0.3, 0.05, 24), clay('#ffffff')));
  for (const [x, z] of [[-0.12, 0], [0.1, 0.08], [0, -0.12]]) tray.add(mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 16), clay('#c98a4b'), x, 0.05, z));
  tray.add(mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.22, 16), clay('#ffffff'), 0.22, 0.14, -0.1));
  body.add(tray);
  const head = new THREE.Group();
  head.position.y = 1.95;
  body.add(head);
  head.add(mesh(ball(0.42), clay(P.skin)));
  for (const x of [-0.14, 0.14]) {
    head.add(eye(x, 0.08, 0.37));
    head.add(mesh(ring(0.085, 0.015), clay(P.gold, { metalness: 0.5, roughness: 0.3 }), x, 0.08, 0.4));
  }
  for (const s of [-1, 1]) head.add(mesh(ball(0.08), clay(P.blush), s * 0.22, -0.08, 0.33));
  head.add(smile(0, -0.15, 0.38, 0.09));
  put(head, mesh(ball(0.46), clay('#eeeaf2'), 0, 0.12, -0.08)).scale.set(1, 0.85, 1);
  head.add(mesh(ball(0.22), clay('#eeeaf2'), 0, 0.5, -0.2));
  g.userData = { body, head, tray, kind: 'mrs' };
  return g;
}

export function makeReindeer({ rudolph = false, coat = P.tan } = {}) {
  const g = new THREE.Group(), body = new THREE.Group();
  g.add(body);
  put(body, mesh(capsule(0.45, 0.9), clay(coat), 0, 1.05, 0)).rotation.x = Math.PI / 2;
  body.add(mesh(ball(0.3), clay(P.fawn), 0, 1.05, 0.55));
  for (const [x, z] of [[-0.25, 0.45], [0.25, 0.45], [-0.25, -0.45], [0.25, -0.45]]) {
    body.add(mesh(capsule(0.1, 0.5), clay(coat), x, 0.4, z));
    body.add(mesh(ball(0.11), clay('#3a2418'), x, 0.08, z + 0.02));
  }
  body.add(mesh(ball(0.16), clay(P.fawn), 0, 1.25, -0.75));
  put(body, mesh(capsule(0.2, 0.4), clay(coat), 0, 1.5, 0.6)).rotation.x = 0.5;
  const head = new THREE.Group();
  head.position.set(0, 1.95, 0.8);
  body.add(head);
  put(head, mesh(ball(0.33), clay(coat))).scale.set(1, 1, 1.15);
  put(head, mesh(ball(0.22), clay(P.fawn), 0, -0.1, 0.28)).scale.set(1, 0.85, 1);
  for (const x of [-0.13, 0.13]) head.add(eye(x, 0.1, 0.3));
  const nose = mesh(ball(rudolph ? 0.11 : 0.08), rudolph ? glow('#ff2a1f', 2.2) : clay('#2a1a14'), 0, -0.06, 0.5);
  head.add(nose);
  let noseLight = null;
  if (rudolph) {
    noseLight = new THREE.PointLight('#ff3020', 4, 3);
    noseLight.position.copy(nose.position);
    head.add(noseLight);
  }
  for (const s of [-1, 1]) {
    put(head, mesh(ball(0.1), clay(coat), s * 0.3, 0.15, -0.05)).scale.set(1.6, 0.6, 0.8);
    const ant = new THREE.Group();
    ant.position.set(s * 0.15, 0.28, -0.05);
    head.add(ant);
    const seg = (len, rz, x, y) => {
      const m = mesh(capsule(0.04, len), clay('#e8d6b0'), x, y, 0);
      m.rotation.z = rz;
      return m;
    };
    ant.add(seg(0.35, -s * 0.4, 0, 0.18));
    ant.add(seg(0.2, s * 0.6, s * 0.12, 0.38));
    ant.add(seg(0.25, -s * 0.9, s * 0.2, 0.4));
  }
  g.userData = { body, head, nose, noseLight, rudolph, kind: 'reindeer' };
  return g;
}

export function makeSnowman() {
  const g = new THREE.Group(), body = new THREE.Group();
  g.add(body);
  body.add(mesh(ball(0.7, 1.2), clay('#fbfbff'), 0, 0.6, 0));
  body.add(mesh(ball(0.52, 1.2), clay('#fbfbff'), 0, 1.5, 0));
  for (const y of [1.35, 1.6, 1.85]) body.add(mesh(ball(0.06), clay(P.ink), 0, y, 0.5 - Math.abs(y - 1.6) * 0.3));
  const scarf = put(body, mesh(ring(0.4, 0.1), clay(P.blue), 0, 1.95, 0));
  scarf.rotation.x = Math.PI / 2;
  const tail = put(body, mesh(box(0.18, 0.5, 0.08), clay(P.blue), 0.25, 1.7, 0.32));
  tail.rotation.z = 0.25;
  for (const s of [-1, 1]) {
    const arm = mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.9, 6), clay('#6b4326'), s * 0.75, 1.65, 0);
    arm.rotation.z = s * -1.0;
    body.add(arm);
  }
  const head = new THREE.Group();
  head.position.y = 2.35;
  body.add(head);
  head.add(mesh(ball(0.38, 1.2), clay('#fbfbff')));
  for (const x of [-0.13, 0.13]) head.add(eye(x, 0.08, 0.33, 0.055));
  put(head, mesh(cone(0.07, 0.4), clay('#ff8a2a'), 0, -0.02, 0.5)).rotation.x = Math.PI / 2;
  head.add(smile(0, -0.15, 0.32, 0.09));
  head.add(mesh(cyl(0.3, 0.3, 0.06), clay(P.ink), 0, 0.3, 0));
  head.add(mesh(cyl(0.2, 0.22, 0.4), clay(P.ink), 0, 0.5, 0));
  head.add(mesh(cyl(0.21, 0.21, 0.08), clay(P.red), 0, 0.37, 0));
  g.userData = { body, head, kind: 'snowman' };
  return g;
}

/** Gentle idle and walk animation shared by everyone. */
export function animate(c, t, { moving = false, walkT = 0, reduce = false } = {}) {
  const { body, head, arms, nose, noseLight, rudolph, kind } = c.userData;
  if (rudolph) {
    const pulse = 1.8 + Math.sin(t * 3) * 0.8;
    nose.material.emissiveIntensity = pulse;
    noseLight.intensity = pulse * 2;
  }
  if (reduce) return;
  const phase = c.id * 0.7;
  if (moving) {
    body.position.y = Math.abs(Math.sin(walkT)) * 0.18;
    const sq = 1 - Math.abs(Math.cos(walkT)) * 0.08;
    body.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
    head.rotation.z = Math.sin(walkT) * 0.08;
    if (arms) arms.forEach((a, i) => (a.rotation.x = Math.sin(walkT + i * Math.PI) * 0.6));
    return;
  }
  body.position.y = kind === 'reindeer' ? Math.sin(t * 2 + phase) * 0.03 : 0;
  const breathe = 1 + Math.sin(t * 2 + phase) * 0.02;
  body.scale.set(1, breathe, 1);
  head.rotation.z = Math.sin(t * 1.1 + phase) * 0.05;
  if (kind === 'mrs') head.rotation.y = Math.sin(t * 0.7) * 0.2;
  if (kind === 'reindeer') head.rotation.x = Math.sin(t * 1.2 + phase) * 0.08;
  if (arms) arms.forEach((a) => (a.rotation.x *= 0.9));
}

/** A happy hop with a wave, used when someone is talking or celebrating. */
export function cheer(c, t) {
  const { body, arms } = c.userData;
  body.position.y = Math.abs(Math.sin(t * 9)) * 0.25;
  if (arms) arms[1].rotation.z = -1.6 + Math.sin(t * 12) * 0.4;
}
