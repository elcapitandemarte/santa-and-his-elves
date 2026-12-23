// The North Pole village: buildings for each station, set dressing, snow, and the cast.
import * as THREE from 'three';
import { clay, glow, mesh, put, ball, cone, box, cyl, stripes, dotTexture, palette as P } from './clay.js';
import { makeElf, makeSanta, makeMrsClaus, makeReindeer, makeSnowman } from './characters.js';
import { myElf } from './look.js';

export const BOUNDS = 21;

function sign(text, color = P.red) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 160;
  const g = c.getContext('2d');
  g.fillStyle = '#fff8ee';
  g.beginPath(); g.roundRect(8, 8, 496, 144, 40); g.fill();
  g.lineWidth = 10; g.strokeStyle = color; g.stroke();
  g.fillStyle = '#3a2418';
  g.font = '800 64px "Baloo 2", system-ui, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 256, 86);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  const group = new THREE.Group();
  group.add(mesh(cyl(0.08, 0.1, 2.2), clay('#6b4326'), 0, 1.1, 0));
  const board = mesh(new THREE.BoxGeometry(2, 0.62, 0.1), [clay('#6b4326'), clay('#6b4326'), clay('#6b4326'), clay('#6b4326'), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 }), clay('#6b4326')], 0, 2.1, 0);
  group.add(board);
  return group;
}

function tree(x, z, s = 1, lights = false) {
  const g = new THREE.Group();
  g.add(mesh(cyl(0.18, 0.22, 0.6, 10), clay('#6b4326'), 0, 0.3, 0));
  [[1.3, 1.6, 1.1], [1, 1.4, 2], [0.7, 1.1, 2.8]].forEach(([r, h, y]) => g.add(mesh(cone(r, h), clay(P.pine), 0, y, 0)));
  g.add(mesh(ball(0.18), glow(P.gold, 1), 0, 3.45, 0));
  if (lights) {
    const cols = [P.red, P.gold, P.blue, P.pink, '#7fe0ff'];
    for (let i = 0; i < 26; i++) {
      const y = 0.7 + (i / 26) * 2.4, r = 1.25 * (1 - (y - 0.4) / 3.2) + 0.08, a = i * 2.3;
      g.add(mesh(new THREE.SphereGeometry(0.07, 10, 8), glow(cols[i % cols.length], 1.6), Math.cos(a) * r, y, Math.sin(a) * r));
    }
  }
  g.position.set(x, 0, z);
  g.scale.setScalar(s);
  return g;
}

export function present(col, rib, s = 0.6) {
  const g = new THREE.Group();
  g.add(mesh(box(s, s, s, 0.03), clay(col), 0, s / 2, 0));
  g.add(mesh(new THREE.BoxGeometry(s * 1.04, s * 1.04, s * 0.18), clay(rib), 0, s / 2, 0));
  g.add(mesh(new THREE.BoxGeometry(s * 0.18, s * 1.04, s * 1.04), clay(rib), 0, s / 2, 0));
  for (const r of [-0.6, 0.6]) {
    const loop = mesh(new THREE.TorusGeometry(s * 0.14, s * 0.05, 8, 16), clay(rib), r * s * 0.18, s * 1.08, 0);
    loop.rotation.y = Math.PI / 2;
    loop.rotation.x = r;
    g.add(loop);
  }
  return g;
}

function lamp(x, z) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.6, 12), new THREE.MeshStandardMaterial({ map: stripes(5), roughness: 0.6 }), 0, 1.3, 0));
  g.add(mesh(ball(0.22), glow('#ffd27a', 1.6), 0, 2.75, 0));
  const l = new THREE.PointLight('#ffb35c', 6, 7);
  l.position.y = 2.75;
  g.add(l);
  g.position.set(x, 0, z);
  return g;
}

function cottage({ w = 6, d = 4, h = 3, wall = '#c9563f', roofCol = '#f7f3ff', door = P.brown }) {
  const g = new THREE.Group();
  g.add(mesh(box(w, h, d, 0.015), clay(wall), 0, h / 2, 0));
  const roof = mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.78, h * 0.75, 4, 1), clay(roofCol), 0, h + h * 0.36, 0);
  roof.rotation.y = Math.PI / 4;
  roof.scale.z = d / w * 1.05;
  g.add(roof);
  g.add(mesh(box(1.4, 2, 0.3), clay(door), 0, 1, d / 2 + 0.05));
  g.add(mesh(ball(0.08), clay(P.gold, { metalness: 0.4 }), 0.45, 1, d / 2 + 0.24));
  for (const x of [-w * 0.32, w * 0.32]) {
    const win = mesh(new THREE.BoxGeometry(1, 0.9, 0.2), glow('#ffcf73', 1.3), x, h * 0.58, d / 2 + 0.02);
    win.castShadow = false;
    g.add(win);
    put(g, mesh(new THREE.BoxGeometry(1.2, 0.14, 0.3), clay(roofCol), x, h * 0.58 - 0.5, d / 2 + 0.05));
  }
  // Snow on the eaves
  for (let i = 0; i < 7; i++) put(g, mesh(ball(0.3, 1.3), clay('#fbfbff'), -w / 2 + (i + 0.5) * (w / 7), h + 0.05, d / 2 + 0.1)).scale.set(1.2, 0.5, 0.8);
  return g;
}

export function buildVillage() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#2a3566');
  scene.fog = new THREE.Fog('#2a3566', 22, 55);

  scene.add(new THREE.HemisphereLight('#bcd0ff', '#6b4a3a', 1.1));
  const sun = new THREE.DirectionalLight('#ffd9a8', 2.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16 });
  sun.shadow.bias = -0.0005;
  scene.add(sun, sun.target);

  // Rolling snowy ground that rises into hills beyond the village.
  const groundGeo = new THREE.PlaneGeometry(110, 110, 110, 110);
  groundGeo.rotateX(-Math.PI / 2);
  const p = groundGeo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), d = Math.hypot(x, z);
    p.setY(i, d > 24 ? Math.sin(x * 0.25) * Math.cos(z * 0.2) * 1.6 * (d - 24) / 8 + (d - 24) * 0.25 : Math.sin(x * 1.3 + z) * 0.04);
  }
  groundGeo.computeVertexNormals();
  const ground = mesh(groundGeo, clay(P.snow, { bumpScale: 0.05 }));
  ground.castShadow = false;
  scene.add(ground);

  // Paths: pressed, slightly darker clay discs from the plaza to each station.
  const pathMat = clay('#dcd6ee');
  const path = (x1, z1, x2, z2) => {
    const n = Math.max(1, Math.ceil(Math.hypot(x2 - x1, z2 - z1) / 0.9));
    for (let i = 0; i <= n; i++) {
      const d = mesh(new THREE.CylinderGeometry(0.75, 0.8, 0.04, 20), pathMat, x1 + (x2 - x1) * i / n, 0.02, z1 + (z2 - z1) * i / n);
      d.castShadow = false;
      scene.add(d);
    }
  };
  path(0, 9, 0, 3.2); path(0, -3.2, 0, -8.5); path(-3.2, -1, -9.5, -2); path(3.2, -1, 9.5, -2); path(1.5, 3.5, 7, 9.5); path(-1.5, 3.5, -7.6, 9.5);
  // A ring of path around the plaza tree
  for (let i = 0; i < 22; i++) { const a = i / 22 * Math.PI * 2; path(Math.cos(a) * 3.3, Math.sin(a) * 3.3, Math.cos(a) * 3.3, Math.sin(a) * 3.3); }

  const colliders = [];
  const block = (x, z, r) => colliders.push({ x, z, r });
  const wall = (x1, z1, x2, z2) => colliders.push({ x1, z1, x2, z2 });

  // Plaza tree
  scene.add(tree(0, 0, 1.5, true));
  block(0, 0, 2);
  [[1.6, 1.2, P.blue, P.gold], [-1.4, 1.5, P.pink, P.cream], [0.2, 2, P.green, P.red, 0.45]].forEach(([x, z, a, b, s]) => {
    const pr = present(a, b, s);
    pr.position.set(x, 0, z);
    pr.rotation.y = x;
    scene.add(pr);
  });

  // Toy Workshop (north)
  const shop = cottage({ w: 8, d: 5, h: 4 });
  shop.position.set(0, 0, -13);
  for (const x of [-4.2, 4.2]) shop.add(mesh(new THREE.CylinderGeometry(0.2, 0.2, 4.4, 16), new THREE.MeshStandardMaterial({ map: stripes(), roughness: 0.6 }), x, 2.2, 2.6));
  shop.add(mesh(box(0.9, 1.8, 0.9, 0.03), clay('#8a4a36'), 2.4, 6.4, 0));
  scene.add(shop);
  wall(-4, -15.5, 4, -10.4);
  for (const x of [-4.2, 4.2]) block(x, -10.4, 0.5);
  const shopSign = sign('Toy Workshop');
  shopSign.position.set(-3, 0, -8.6);
  scene.add(shopSign);

  // Mrs. Claus's Kitchen (west)
  const kitchen = cottage({ w: 6, d: 4.5, h: 3.2, wall: '#e9a6b6', door: '#b8283a' });
  kitchen.position.set(-15, 0, -2);
  kitchen.rotation.y = Math.PI / 2;
  kitchen.add(mesh(box(0.7, 1.4, 0.7, 0.03), clay('#8a4a36'), -1.6, 4.4, 0));
  scene.add(kitchen);
  wall(-17.3, -5.1, -12.6, 1.1);
  const kSign = sign('Kitchen', '#b8283a');
  kSign.position.set(-11, 0, 1.2);
  kSign.rotation.y = Math.PI / 2;
  scene.add(kSign);

  // Reindeer Stable (east)
  const stable = cottage({ w: 7, d: 4.5, h: 3.2, wall: '#9a6a44', roofCol: '#fbfbff', door: '#5b3826' });
  stable.position.set(15, 0, -2);
  stable.rotation.y = -Math.PI / 2;
  scene.add(stable);
  wall(12.6, -5.6, 17.3, 1.6);
  for (let i = 0; i < 3; i++) {
    const hay = mesh(cyl(0.5, 0.5, 0.7), clay('#e2b85c'), 11.5, 0.35, -8 + i * 1.1);
    hay.rotation.z = Math.PI / 2;
    scene.add(hay);
  }
  block(11.5, -6.9, 1.6);
  const sSign = sign('Stable', P.green);
  sSign.position.set(11, 0, 1.4);
  sSign.rotation.y = -Math.PI / 2;
  scene.add(sSign);

  // The kids' house for the Elf Pose Party (south-west)
  const kidsHouse = cottage({ w: 6, d: 4.5, h: 3.2, wall: '#7fa5e0', roofCol: '#fbfbff', door: '#ffc54d' });
  kidsHouse.position.set(-11, 0, 9.5);
  kidsHouse.rotation.y = Math.PI / 2;
  kidsHouse.add(mesh(box(0.7, 1.4, 0.7, 0.03), clay('#8a4a36'), 1.6, 4.4, 0));
  scene.add(kidsHouse);
  wall(-13.3, 6.4, -8.6, 12.6);
  const pSign = sign('Pose Party', '#3d7be0');
  pSign.position.set(-7.2, 0, 12.4);
  pSign.rotation.y = Math.PI / 2;
  scene.add(pSign);

  // Santa's sleigh (south-east)
  const sleigh = new THREE.Group();
  put(sleigh, mesh(box(2.6, 1.1, 1.6, 0.03), clay(P.red), 0, 0.95, 0));
  put(sleigh, mesh(box(0.9, 0.9, 1.6, 0.03), clay(P.red), -0.9, 1.75, 0));
  for (const z of [-0.65, 0.65]) {
    const runner = mesh(new THREE.TorusGeometry(1.6, 0.07, 8, 30, Math.PI * 0.6), clay(P.gold, { metalness: 0.5, roughness: 0.35 }), 0.3, 1.7, z);
    runner.rotation.z = Math.PI * 1.2;
    sleigh.add(runner);
  }
  sleigh.add(mesh(box(2.5, 0.12, 1.65), clay(P.gold, { metalness: 0.4, roughness: 0.4 }), 0, 1.5, 0));
  const sack = put(sleigh, mesh(ball(0.75, 1.5), clay('#7a5a3a'), 0.5, 1.9, 0));
  sack.scale.set(1, 1.1, 0.9);
  sleigh.position.set(9, 0, 11);
  sleigh.rotation.y = -0.6;
  scene.add(sleigh);
  block(9, 11, 2);
  const slSign = sign('Sleigh', P.blue);
  slSign.position.set(5.5, 0, 8.6);
  slSign.rotation.y = -0.6;
  scene.add(slSign);

  // Set dressing: a ring of trees and lamps
  const trees = [[-8, -9, 1.2], [8, -8, 1], [-12, 4.5, 1.2], [12, 6, 1.3], [-6, 13, 0.9], [-14, -11, 1.6], [14, -12, 1.5], [-18, 8, 1.3], [18, 9, 1.2], [-4, 17, 1.4], [3, 18, 1.1], [16, 15, 1.5], [-17, -6, 1.1], [17, -16, 1.3], [-9, -16, 1.4], [8, -17, 1.2]];
  for (const [x, z, s] of trees) { scene.add(tree(x, z, s)); block(x, z, 1.2 * s); }
  for (const [x, z] of [[-2, 5], [2, 5], [-2, -6], [2, -6], [-6, -1], [6, -1]]) { scene.add(lamp(x, z)); block(x, z, 0.3); }

  // Snowfall
  const snowN = 1100, snowGeo = new THREE.BufferGeometry(), sp = new Float32Array(snowN * 3);
  for (let i = 0; i < snowN; i++) { sp[i * 3] = (Math.random() - 0.5) * 60; sp[i * 3 + 1] = Math.random() * 20; sp[i * 3 + 2] = (Math.random() - 0.5) * 60; }
  snowGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({ size: 0.22, map: dotTexture(), transparent: true, depthWrite: false }));
  scene.add(snow);

  // Cast
  const pip = myElf(makeElf());
  pip.position.set(0, 0, 10);
  pip.rotation.y = Math.PI;
  scene.add(pip);

  const npc = (obj, x, z, rot, data) => {
    obj.position.set(x, 0, z);
    obj.rotation.y = rot;
    obj.userData.rest = rot;
    Object.assign(obj.userData, data);
    scene.add(obj);
    block(x, z, data.r ?? 0.9);
    return obj;
  };
  const npcs = [
    npc(makeSnowman(), -2.6, 7, 0.6, { name: 'Frosty', id: 'frosty', r: 0.9 }),
    npc(makeElf({ suit: '#3d7be0', hat: P.gold, apron: true, glasses: true }), 2.2, -8.6, -0.3, { name: 'Tinsel', id: 'tinsel', r: 0.7 }),
    npc(makeSanta(), -3.8, -4.2, 0.5, { name: 'Santa', id: 'santa', r: 1.2 }),
    npc(makeMrsClaus(), -10.5, -4, 1.3, { name: 'Mrs. Claus', id: 'mrs', r: 1 }),
    npc(makeReindeer({ rudolph: true }), 10.8, 1.5, -2.2, { name: 'Rudolph', id: 'rudolph', r: 1.2 })
  ];
  // The rest of the team, resting by the stable
  const team = [];
  for (const [x, z, rot, coat] of [[18.5, 3, -2.6, '#8a5e3c'], [19, -7, -0.8, '#a8794f']]) {
    const r = makeReindeer({ coat });
    r.position.set(x, 0, z); r.rotation.y = rot;
    scene.add(r); team.push(r);
  }

  // Station doorways: walk into the glowing circle to see the action button.
  const stations = [
    { id: 'workshop', name: 'Toy Workshop', x: 0, z: -9.6, open: true },
    { id: 'kitchen', name: "Mrs. Claus's Kitchen", x: -11.2, z: -2, open: true },
    { id: 'stable', name: 'Reindeer Stable', x: 11.2, z: -2, open: true },
    { id: 'sleigh', name: 'Sleigh Delivery', x: 7, z: 9, open: true },
    { id: 'pose', name: 'Elf Pose Party', x: -7.6, z: 9.5, open: true }
  ];
  for (const s of stations) {
    const ringMesh = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.15, 40), new THREE.MeshBasicMaterial({ color: s.open ? P.gold : '#9fb0ff', transparent: true, opacity: 0.8 }));
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.set(s.x, 0.05, s.z);
    scene.add(ringMesh);
    s.ring = ringMesh;
  }

  return { scene, sun, ground, colliders, snow, pip, npcs, team, stations };
}
