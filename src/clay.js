// Clay toolkit: hand-made looking materials and geometry shared by every scene.
import * as THREE from 'three';

// A grey canvas with soft speckles and curved "fingerprint" smudges, used as a bump map.
function fingerprintTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#808080';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2500; i++) {
    const v = (110 + Math.random() * 40) | 0;
    g.fillStyle = `rgba(${v},${v},${v},.25)`;
    g.beginPath();
    g.arc(Math.random() * 256, Math.random() * 256, Math.random() * 3 + 1, 0, 7);
    g.fill();
  }
  g.lineWidth = 1.2;
  for (let i = 0; i < 60; i++) {
    const x = Math.random() * 256, y = Math.random() * 256, r = 6 + Math.random() * 14, a = Math.random() * 6;
    const s = Math.random() < 0.5 ? 60 : 200;
    g.strokeStyle = `rgba(${s},${s},${s},.18)`;
    for (let k = 0; k < 4; k++) {
      g.beginPath();
      g.arc(x, y, r + k * 2.2, a, a + 1.6);
      g.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

const bump = fingerprintTexture();
const cache = new Map();

/** Matte clay material, cached per colour and options. */
export function clay(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!cache.has(key)) {
    cache.set(key, new THREE.MeshStandardMaterial({
      color, roughness: 0.82, metalness: 0, bumpMap: bump, bumpScale: 0.035, ...opts
    }));
  }
  return cache.get(key);
}

/** Glowing material for windows, lights and Rudolph's nose. */
export function glow(color, intensity = 1.4) {
  return new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, roughness: 0.4 });
}

/** Nudge vertices with smooth pseudo-noise so shapes look pressed by hand. */
export function lumpy(geo, amt = 0.03, seed = Math.random() * 10) {
  const p = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = Math.sin(v.x * 5 + seed) * Math.cos(v.y * 4.3 + seed * 2) * Math.sin(v.z * 5.7 + seed * 0.5);
    v.multiplyScalar(1 + n * amt);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

export function mesh(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** Add a child and return the child (Object3D.add returns the parent). */
export const put = (parent, child) => (parent.add(child), child);

export const ball = (r, s = 1) => lumpy(new THREE.SphereGeometry(r, 32, 24), 0.04 * s);
export const capsule = (r, l) => lumpy(new THREE.CapsuleGeometry(r, l, 8, 20), 0.03);
export const cone = (r, h, seg = 24) => lumpy(new THREE.ConeGeometry(r, h, seg, 6), 0.03);
export const box = (w, h, d, a = 0.02) => lumpy(new THREE.BoxGeometry(w, h, d, 4, 4, 4), a);
export const cyl = (rt, rb, h, seg = 24) => lumpy(new THREE.CylinderGeometry(rt, rb, h, seg, 3), 0.02);
export const ring = (r, t, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, 10, 28, arc);

/** Shiny-dot clay eye. */
export function eye(x, y, z, s = 0.06) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.SphereGeometry(s, 16, 12), clay('#1a1410', { roughness: 0.3 })));
  g.add(mesh(new THREE.SphereGeometry(s * 0.35, 8, 8), clay('#ffffff', { roughness: 0.2 }), s * 0.3, s * 0.35, s * 0.75));
  g.position.set(x, y, z);
  return g;
}

/** Curved clay smile. */
export function smile(x, y, z, r = 0.08) {
  const m = mesh(ring(r, r * 0.22, Math.PI), clay('#7a2a1a'), x, y, z);
  m.rotation.z = Math.PI;
  return m;
}

/** Red and white candy-cane stripe texture. */
export function stripes(repeat = 3) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#d8342c';
  for (let i = -64; i < 128; i += 20) {
    g.beginPath();
    g.moveTo(i, 0); g.lineTo(i + 10, 0); g.lineTo(i + 74, 64); g.lineTo(i + 64, 64);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1, repeat);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Soft round sprite used for snow and sparkles. */
export function dotTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d'), r = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  r.addColorStop(0, '#fff');
  r.addColorStop(1, '#fff0');
  g.fillStyle = r;
  g.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}

export const palette = {
  red: '#d8342c', deepRed: '#b8283a', green: '#2f9a5e', pine: '#2f8a5a', gold: '#ffc54d',
  cream: '#fff8ee', snow: '#f4f1ff', skin: '#f6cfae', blush: '#f2a090', brown: '#5b3826',
  tan: '#9a6a44', fawn: '#e9cfa8', blue: '#3d7be0', pink: '#f0a2c4', ink: '#1a1410'
};
