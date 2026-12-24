// The cast, sculpted from clay primitives. Each maker returns a Group whose
// userData holds the parts that idle animations move.
import * as THREE from 'three';
import { clay, glow, mesh, put, ball, capsule, cone, box, cyl, ring, eye, smile, stripes, palette as P } from './clay.js';

export function makeElf({ suit = P.green, hat = P.red, trim = P.cream, apron = false, glasses = false,
  hatStyle = 'cone', suitStyle = 'plain', cheeks = 'rosy', paint = 'none', nose = 'none', extra = 'none' } = {}) {
  const g = new THREE.Group(), body = new THREE.Group();
  g.add(body);
  const suitMat = suitStyle === 'stripes' ? stripedSuit(suit) : clay(suit);
  body.add(mesh(capsule(0.32, 0.35), suitMat, 0, 0.62, 0));
  put(body, mesh(ring(0.33, 0.06), clay(P.brown), 0, 0.55, 0)).rotation.x = Math.PI / 2;
  body.add(mesh(new THREE.BoxGeometry(0.14, 0.1, 0.04), clay(P.gold, { metalness: 0.3 }), 0, 0.55, 0.36));
  if (apron) {
    const a = put(body, mesh(box(0.42, 0.45, 0.05), clay('#c98a4b'), 0, 0.5, 0.3));
    a.rotation.x = -0.12;
  }
  for (const x of [-0.14, 0.14]) {
    body.add(mesh(capsule(0.09, 0.12), clay(['crown', 'antlers', 'tophat'].includes(hatStyle) ? P.red : hat), x, 0.18, 0));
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
  if (glasses || extra === 'glasses') {
    for (const x of [-0.12, 0.12]) head.add(mesh(ring(0.08, 0.014), clay(P.gold, { metalness: 0.5, roughness: 0.3 }), x, 0.07, 0.35));
  }
  for (const s of [-1, 1]) {
    const e = mesh(cone(0.1, 0.38), clay(P.skin), s * 0.38, 0.06, 0);
    e.rotation.z = -s * 1.25;
    head.add(e);
    if (cheeks !== 'none') head.add(mesh(ball(0.06), CHEEKS[cheeks] ?? clay(P.blush), s * 0.2, -0.08, 0.3));
  }
  addFace(head, paint, nose);
  head.add(smile(0, -0.12, 0.33));
  addHat(head, hatStyle, hat, trim);
  addExtra(body, extra);
  g.userData = { body, head, arms, kind: 'elf' };
  return g;
}

// ---------- Dress-up parts for elves ----------
const CHEEKS = {
  rosy: clay(P.blush),
  pink: clay('#ff7fb0'),
  glitter: new THREE.MeshStandardMaterial({ color: '#ff9ad0', emissive: '#ff5fa8', emissiveIntensity: 0.35, metalness: 0.6, roughness: 0.25 })
};
const stripeCache = new Map();
function stripedSuit(color) {
  if (!stripeCache.has(color)) {
    const t = stripes(4);
    stripeCache.set(color, new THREE.MeshStandardMaterial({ color: '#ffffff', map: t, roughness: 0.82 }));
  }
  return stripeCache.get(color);
}
function flatShape(pts, depth = 0.02) {
  const sh = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false });
}
function starPts(r1, r2, n = 5) {
  const pts = [];
  for (let i = 0; i < n * 2; i++) { const a = Math.PI / 2 + i * Math.PI / n, r = i & 1 ? r2 : r1; pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
  return pts;
}
function heartPts(s) {
  const pts = [];
  for (let i = 0; i < 32; i++) {
    const t = i / 32 * Math.PI * 2;
    pts.push([16 * Math.sin(t) ** 3 * s / 16, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * s / 16]);
  }
  return pts;
}
// A sticker that sits on the cheek, turned to follow the curve of the face.
function cheekBit(head, obj, side) {
  const g = new THREE.Group();
  g.add(obj);
  g.position.set(side * 0.21, -0.07, 0.3);
  g.rotation.y = side * 0.6;
  head.add(g);
  return g;
}
function addFace(head, paint, nose) {
  if (paint === 'freckles') {
    for (const s of [-1, 1]) for (const [x, y] of [[0.17, -0.02], [0.22, -0.05], [0.15, -0.07], [0.24, 0], [0.19, -0.1]]) {
      head.add(mesh(new THREE.SphereGeometry(0.014, 8, 6), clay('#b0643a'), s * x, y, 0.325 - Math.abs(x - 0.12) * 0.35));
    }
  } else if (paint === 'star') {
    cheekBit(head, mesh(flatShape(starPts(0.075, 0.032)), new THREE.MeshStandardMaterial({ color: P.gold, emissive: '#ffae00', emissiveIntensity: 0.3, metalness: 0.5, roughness: 0.3 })), 1);
  } else if (paint === 'heart') {
    for (const s of [-1, 1]) cheekBit(head, mesh(flatShape(heartPts(0.05)), clay('#e8366a')), s);
  } else if (paint === 'snowflake') {
    const f = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: '#bfe4ff', emissive: '#7fc8ff', emissiveIntensity: 0.35, roughness: 0.3 });
    for (let i = 0; i < 3; i++) { const b = mesh(new THREE.BoxGeometry(0.15, 0.022, 0.015), m); b.rotation.z = i * Math.PI / 3; f.add(b); }
    for (const s of [-1, 1]) cheekBit(head, f.clone(), s);
  } else if (paint === 'candycane') {
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
      const b = mesh(new THREE.BoxGeometry(0.14, 0.022, 0.015), clay(k === 1 ? '#ffffff' : P.red));
      b.position.y = 0.035 - k * 0.03;
      b.rotation.z = -s * 0.25;
      cheekBit(head, b, s);
    }
  } else if (paint === 'sparkles') {
    const m = new THREE.MeshStandardMaterial({ color: '#fff3a8', emissive: '#ffd24a', emissiveIntensity: 0.8, roughness: 0.2 });
    for (const [x, y, r] of [[-0.2, 0.2, 0.04], [0.22, 0.18, 0.03], [-0.25, 0.08, 0.025], [0.27, 0.06, 0.035]]) {
      const st = mesh(flatShape(starPts(r, r * 0.4, 4), 0.01), m, x, y, 0.29);
      st.rotation.y = Math.sign(x) * 0.6;
      head.add(st);
    }
  }
  if (nose === 'red') head.add(mesh(new THREE.SphereGeometry(0.085, 20, 14), glow('#ff2a2a', 0.8), 0, -0.01, 0.37));
  if (nose === 'gold') head.add(mesh(new THREE.SphereGeometry(0.08, 20, 14), new THREE.MeshStandardMaterial({ color: P.gold, metalness: 0.7, roughness: 0.25 }), 0, -0.01, 0.37));
}
function addHat(head, style, hat, trim) {
  if (style === 'cone' || style === 'santa' || style === 'candy') {
    const mat = style === 'candy' ? new THREE.MeshStandardMaterial({ color: '#ffffff', map: stripes(3), roughness: 0.8 }) : clay(hat);
    const tall = style === 'santa' ? 0.85 : 0.75;
    const h = mesh(cone(0.36, tall), mat, 0, 0.42, -0.05);
    h.rotation.x = style === 'santa' ? -0.6 : -0.35;
    head.add(h);
    const fluff = style === 'santa' ? 0.1 : 0.07;
    put(head, mesh(ring(0.33, fluff), clay(trim), 0, 0.22, 0)).rotation.x = Math.PI / 2;
    head.add(mesh(ball(style === 'santa' ? 0.13 : 0.1), clay(trim), 0, style === 'santa' ? 0.66 : 0.74, style === 'santa' ? -0.45 : -0.32));
  } else if (style === 'beanie') {
    const b = mesh(new THREE.SphereGeometry(0.37, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), clay(hat), 0, 0.12, 0);
    head.add(b);
    put(head, mesh(ring(0.355, 0.075), clay(trim), 0, 0.14, 0)).rotation.x = Math.PI / 2;
    head.add(mesh(ball(0.13), clay(trim), 0, 0.52, 0));
    // A snowflake on the front
    const f = new THREE.Group();
    for (let i = 0; i < 3; i++) { const k = mesh(new THREE.BoxGeometry(0.16, 0.025, 0.02), clay('#ffffff')); k.rotation.z = i * Math.PI / 3; f.add(k); }
    f.position.set(0, 0.3, 0.3); f.rotation.x = -0.6;
    head.add(f);
  } else if (style === 'antlers') {
    put(head, mesh(ring(0.37, 0.035, Math.PI), clay('#6b3f24')), 0, 0.02, 0).rotation.y = Math.PI / 2;
    for (const s of [-1, 1]) {
      const a = new THREE.Group();
      a.position.set(s * 0.2, 0.3, 0);
      const main = mesh(capsule(0.04, 0.32), clay(P.tan), 0, 0.18, 0);
      a.add(main);
      for (const [y, r] of [[0.15, 0.7], [0.28, 0.6]]) {
        const tine = mesh(capsule(0.03, 0.14), clay(P.tan), s * 0.07, y, 0);
        tine.rotation.z = -s * r;
        a.add(tine);
      }
      a.rotation.z = -s * 0.35;
      head.add(a);
    }
    head.add(mesh(new THREE.SphereGeometry(0.05, 12, 8), glow('#ff3030', 0.6), 0.27, 0.22, 0.12));
  } else if (style === 'crown') {
    const gold = new THREE.MeshStandardMaterial({ color: P.gold, metalness: 0.75, roughness: 0.25 });
    head.add(mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.14, 24, 1, true), gold, 0, 0.36, 0));
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * Math.PI * 2;
      const sp = mesh(new THREE.ConeGeometry(0.06, 0.16, 8), gold, Math.sin(a) * 0.3, 0.5, Math.cos(a) * 0.3);
      sp.castShadow = true;
      head.add(sp);
      head.add(mesh(new THREE.SphereGeometry(0.03, 10, 8), glow(i & 1 ? '#3aa0ff' : '#ff3a5a', 0.5), Math.sin(a) * 0.3, 0.58, Math.cos(a) * 0.3));
    }
  } else if (style === 'tophat') {
    const black = clay('#26201e');
    head.add(mesh(cyl(0.42, 0.42, 0.04), black, 0, 0.27, 0));
    head.add(mesh(cyl(0.26, 0.28, 0.42), black, 0, 0.5, 0));
    head.add(mesh(cyl(0.285, 0.285, 0.08), clay(hat), 0, 0.33, 0));
    for (const x of [-0.06, 0.06]) head.add(mesh(new THREE.SphereGeometry(0.04, 10, 8), clay(P.red), x, 0.35, 0.28));
    const leaf = mesh(new THREE.SphereGeometry(0.06, 12, 8), clay(P.pine), 0.13, 0.36, 0.25);
    leaf.scale.set(1.4, 0.6, 0.4);
    head.add(leaf);
  } else if (style === 'bow') {
    put(head, mesh(ring(0.37, 0.03, Math.PI), clay(hat)), 0, 0.02, 0).rotation.y = Math.PI / 2;
    const bow = new THREE.Group();
    for (const s of [-1, 1]) {
      const l = mesh(ball(0.13), clay(hat), s * 0.13, 0, 0);
      l.scale.set(1.2, 0.8, 0.45);
      bow.add(l);
    }
    bow.add(mesh(ball(0.06), clay(trim), 0, 0, 0.02));
    bow.position.set(0.15, 0.34, 0.08);
    bow.rotation.z = -0.4;
    head.add(bow);
  }
}
function addExtra(body, extra) {
  if (extra === 'scarf') {
    put(body, mesh(ring(0.25, 0.08), clay(P.red), 0, 1.0, 0)).rotation.x = Math.PI / 2;
    for (const [x, c] of [[0.12, P.red]]) {
      const t = mesh(capsule(0.07, 0.22), clay(c), x, 0.82, 0.25);
      t.rotation.x = -0.2;
      body.add(t);
      body.add(mesh(new THREE.BoxGeometry(0.15, 0.03, 0.05), clay('#ffffff'), x, 0.76, 0.28));
    }
  } else if (extra === 'bell') {
    put(body, mesh(ring(0.22, 0.025), clay(P.red), 0, 1.0, 0)).rotation.x = Math.PI / 2;
    body.add(mesh(new THREE.SphereGeometry(0.09, 16, 12), new THREE.MeshStandardMaterial({ color: P.gold, metalness: 0.8, roughness: 0.2 }), 0, 0.9, 0.24));
  } else if (extra === 'cape') {
    const c = mesh(new THREE.CylinderGeometry(0.3, 0.5, 0.85, 20, 1, true, Math.PI * 0.6, Math.PI * 0.8), new THREE.MeshStandardMaterial({ color: '#7a2ad8', roughness: 0.7, side: THREE.DoubleSide }), 0, 0.6, -0.02);
    body.add(c);
    put(body, mesh(ring(0.24, 0.04), clay(P.gold), 0, 1.0, 0)).rotation.x = Math.PI / 2;
  } else if (extra === 'wings') {
    const m = new THREE.MeshStandardMaterial({ color: '#d8f0ff', emissive: '#9fd8ff', emissiveIntensity: 0.25, transparent: true, opacity: 0.85, roughness: 0.2, side: THREE.DoubleSide });
    for (const s of [-1, 1]) {
      const w = mesh(new THREE.SphereGeometry(0.28, 20, 12), m, s * 0.25, 0.85, -0.35);
      w.scale.set(1, 1.3, 0.12);
      w.rotation.z = s * 0.5;
      w.rotation.y = s * 0.4;
      body.add(w);
    }
  }
}

/** Rebuild an elf in place with a new outfit, keeping its position and any game data. */
export function restyleElf(g, opts) {
  const fresh = makeElf(opts);
  g.clear();
  for (const c of [...fresh.children]) g.add(c);
  Object.assign(g.userData, fresh.userData);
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

/** Grumble, the grumpy snow goblin: shaggy lavender fur, bushy brows, a frown and a lumpy grey beanie. */
export function makeGrumble() {
  const g = new THREE.Group(), body = new THREE.Group();
  g.add(body);
  const fur = '#8f7ac8', belly = '#c9bdf0';
  body.add(mesh(ball(0.55, 2.2), clay(fur), 0, 0.75, 0));
  put(body, mesh(ball(0.36, 1.5), clay(belly), 0, 0.68, 0.3)).scale.set(1, 1.1, 0.6);
  // Tufts of fur around the middle
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * Math.PI * 2;
    put(body, mesh(cone(0.09, 0.22, 8), clay(fur), Math.sin(a) * 0.52, 0.42, Math.cos(a) * 0.52)).rotation.set(Math.PI, 0, 0);
  }
  for (const x of [-0.2, 0.2]) {
    body.add(mesh(capsule(0.12, 0.12), clay(fur), x, 0.2, 0));
    put(body, mesh(ball(0.15), clay('#4a3a6a'), x, 0.06, 0.07)).scale.set(1, 0.6, 1.5);
  }
  const arms = [];
  for (const s of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(s * 0.5, 0.95, 0);
    const a = mesh(capsule(0.1, 0.32), clay(fur), s * 0.12, -0.18, 0);
    a.rotation.z = s * 0.45;
    arm.add(a);
    arm.add(mesh(ball(0.13), clay('#5a7ad0'), s * 0.26, -0.42, 0.02)); // blue mittens
    body.add(arm);
    arms.push(arm);
  }
  const head = new THREE.Group();
  head.position.y = 1.45;
  body.add(head);
  head.add(mesh(ball(0.42, 2), clay(fur)));
  put(head, mesh(ball(0.26), clay(belly), 0, -0.08, 0.26)).scale.set(1.2, 0.85, 0.7);
  for (const x of [-0.14, 0.14]) {
    head.add(eye(x, 0.08, 0.36, 0.065));
    // Bushy, cross eyebrows slanting down to the middle
    const brow = mesh(capsule(0.045, 0.14), clay('#4a3a6a'), x, 0.21, 0.37);
    brow.rotation.z = Math.PI / 2 + (x > 0 ? 0.45 : -0.45);
    head.add(brow);
  }
  head.add(mesh(ball(0.08), clay('#b06ab0'), 0, -0.02, 0.43));
  const frown = mesh(ring(0.085, 0.02, Math.PI), clay('#3a2050'), 0, -0.2, 0.36);
  head.add(frown);
  for (const s of [-1, 1]) {
    const e = mesh(cone(0.11, 0.3), clay(fur), s * 0.42, 0.12, 0);
    e.rotation.z = -s * 1.1;
    head.add(e);
  }
  head.add(mesh(new THREE.SphereGeometry(0.4, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), clay('#8a8a96'), 0, 0.12, -0.02));
  put(head, mesh(ring(0.39, 0.06), clay('#6e6e7a'), 0, 0.14, -0.02)).rotation.x = Math.PI / 2;
  const pom = mesh(ball(0.1), clay('#6e6e7a'), 0.12, 0.5, -0.06);
  head.add(pom);
  g.userData = { body, head, arms, kind: 'grumble' };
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
