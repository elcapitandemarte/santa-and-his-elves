// Toy Workshop station: build three toys by tapping the pieces that match the
// glowing outline on Tinsel's bench, then wrap each one with a chosen ribbon.
import * as THREE from 'three';
import { clay, mesh, put, ball, capsule, cone, box, cyl, ring, eye, smile, palette as P } from './clay.js';
import { makeElf, animate, cheer } from './characters.js';
import { present } from './village.js';
import { talk, hideTalk, toast, addStars, setPlace, setHint, setAction, showPad } from './ui.js';
import { sfx } from './audio.js';

// Each part: a spoken name and a builder that returns geometry placed relative to the toy's base.
const TOYS = [
  {
    id: 'train', name: 'toy train',
    parts: [
      { name: 'red engine', build: (m) => mesh(box(1.4, 0.7, 0.8), m(P.red), 0, 0.6, 0) },
      { name: 'blue cabin', build: (m) => mesh(box(0.6, 0.7, 0.86), m(P.blue), -0.42, 1.3, 0) },
      { name: 'black chimney', build: (m) => mesh(cyl(0.13, 0.17, 0.55), m('#2a1a14'), 0.42, 1.2, 0) },
      {
        name: 'yellow wheels', build: (m) => {
          const g = new THREE.Group();
          for (const [x, z] of [[-0.45, 0.42], [0.45, 0.42], [-0.45, -0.42], [0.45, -0.42]]) put(g, mesh(cyl(0.24, 0.24, 0.1), m(P.gold), x, 0.25, z)).rotation.x = Math.PI / 2;
          return g;
        }
      }
    ]
  },
  {
    id: 'rocket', name: 'rocket ship',
    parts: [
      { name: 'white body', build: (m) => mesh(capsule(0.4, 0.9), m('#fbfbff'), 0, 1.05, 0) },
      { name: 'red nose', build: (m) => mesh(cone(0.4, 0.6), m(P.red), 0, 2.05, 0) },
      {
        name: 'blue fins', build: (m) => {
          const g = new THREE.Group();
          for (let i = 0; i < 3; i++) {
            const a = i * Math.PI * 2 / 3, f = mesh(box(0.08, 0.55, 0.45), m(P.blue), Math.sin(a) * 0.45, 0.4, Math.cos(a) * 0.45);
            f.rotation.y = a;
            g.add(f);
          }
          return g;
        }
      },
      {
        name: 'round window', build: (m) => {
          const g = new THREE.Group();
          g.add(mesh(ring(0.16, 0.05), m(P.gold), 0, 1.3, 0.4));
          g.add(mesh(new THREE.CircleGeometry(0.15, 20), m('#7fd0ff'), 0, 1.3, 0.41));
          return g;
        }
      }
    ]
  },
  {
    id: 'teddy', name: 'teddy bear',
    parts: [
      { name: 'fuzzy body', build: (m) => { const b = mesh(ball(0.55), m('#b07a4a'), 0, 0.6, 0); b.scale.set(1, 1.05, 0.9); return b; } },
      {
        name: 'smiley head', build: (m) => {
          const g = new THREE.Group();
          g.add(mesh(ball(0.42), m('#b07a4a'), 0, 1.45, 0));
          put(g, mesh(ball(0.17), m('#e9cfa8'), 0, 1.38, 0.33)).scale.set(1.2, 0.9, 0.8);
          g.add(mesh(ball(0.06), m('#2a1a14'), 0, 1.44, 0.47));
          if (m === solid) { g.add(eye(-0.14, 1.55, 0.35, 0.05)); g.add(eye(0.14, 1.55, 0.35, 0.05)); g.add(smile(0, 1.3, 0.45, 0.06)); }
          return g;
        }
      },
      {
        name: 'round ears', build: (m) => {
          const g = new THREE.Group();
          for (const s of [-1, 1]) put(g, mesh(ball(0.16), m('#b07a4a'), s * 0.32, 1.8, -0.02)).scale.z = 0.6;
          return g;
        }
      },
      {
        name: 'red bow tie', build: (m) => {
          const g = new THREE.Group();
          for (const s of [-1, 1]) put(g, mesh(cone(0.13, 0.26, 12), m(P.red), s * 0.13, 1.06, 0.42)).rotation.z = s * Math.PI / 2;
          g.add(mesh(ball(0.07), m(P.red), 0, 1.06, 0.45));
          return g;
        }
      }
    ]
  }
];

const solid = (color) => clay(color);
const ghostMat = new THREE.MeshStandardMaterial({ color: '#cfe0ff', emissive: '#6f8fff', emissiveIntensity: 0.5, transparent: true, opacity: 0.28, depthWrite: false });
const ghost = () => ghostMat;
const PRAISE = ['Perfect!', 'Great job!', 'Yes!', 'Super!', 'Wow!'];
const RIBBONS = { 'Red ribbon': P.red, 'Gold ribbon': P.gold, 'Green ribbon': P.green };
const PAPER = ['#3d7be0', '#f0a2c4', '#2f8a5a'];

export function createWorkshop({ reduce }) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#5a2e24');
  const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.1, 100);

  scene.add(new THREE.HemisphereLight('#ffe2c0', '#5a3020', 1.2));
  const key = new THREE.DirectionalLight('#ffd9a8', 2.2);
  key.position.set(3, 8, 5);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6 });
  scene.add(key);
  const lampL = new THREE.PointLight('#ffb35c', 12, 10);
  lampL.position.set(0, 3.5, 0.5);
  scene.add(lampL);

  // Room: plank floor, back wall with shelves of finished toys, the workbench.
  const floor = mesh(new THREE.PlaneGeometry(30, 30), clay('#8a5a3a'), 0, -1.2, 0);
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
  const back = mesh(box(16, 9, 0.4, 0.005), clay('#c9563f'), 0, 3, -4);
  scene.add(back);
  for (const y of [1.2, 2.8]) {
    scene.add(mesh(box(9, 0.15, 0.9), clay('#6b4326'), 0, y, -3.4));
    for (let i = 0; i < 7; i++) {
      const pr = present(PAPER[(i + y * 2) % 3 | 0], [P.gold, P.cream, P.red][i % 3], 0.45 + (i % 2) * 0.12);
      pr.position.set(-3.8 + i * 1.25, y + 0.08, -3.4);
      pr.rotation.y = i;
      scene.add(pr);
    }
  }
  scene.add(mesh(box(7.5, 0.35, 3.6), clay('#a06a3e'), 0, -0.18, 0.2));
  for (const [x, z] of [[-3.4, -1.3], [3.4, -1.3], [-3.4, 1.7], [3.4, 1.7]]) scene.add(mesh(box(0.35, 1.1, 0.35), clay('#6b4326'), x, -0.8, z));

  const tinsel = makeElf({ suit: '#3d7be0', hat: P.gold, apron: true, glasses: true });
  tinsel.position.set(4.3, -1.2, -0.8);
  tinsel.rotation.y = -0.7;
  tinsel.scale.setScalar(1.25);
  scene.add(tinsel);

  const pile = [];
  const toyRoot = new THREE.Group();
  toyRoot.position.set(0, 0, -0.5);
  scene.add(toyRoot);
  const trayRoot = new THREE.Group();
  scene.add(trayRoot);

  // Confetti burst
  const confetti = [];
  function burst(at) {
    const cols = [P.red, P.gold, P.green, P.blue, P.pink, P.cream];
    for (let i = 0; i < (reduce ? 12 : 60); i++) {
      const c = mesh(new THREE.BoxGeometry(0.08, 0.08, 0.02), clay(cols[i % cols.length]), at.x, at.y, at.z);
      c.userData.v = new THREE.Vector3((Math.random() - 0.5) * 5, 3 + Math.random() * 4, (Math.random() - 0.5) * 3);
      c.userData.life = 1.6;
      scene.add(c);
      confetti.push(c);
    }
  }

  const tweens = [];
  function tween(obj, to, { scale, dur = 0.55, arc = 1.2, done } = {}) {
    tweens.push({ obj, from: obj.position.clone(), to, s0: obj.scale.x, s1: scale ?? obj.scale.x, dur, arc, t: 0, done });
  }

  let toyIndex = 0, current = null, tray = [], needed = [], busy = true, onDone = null, wobble = [];

  function clearGroup(g) { while (g.children.length) g.remove(g.children[0]); }

  function setupToy() {
    const toy = TOYS[toyIndex];
    clearGroup(toyRoot);
    clearGroup(trayRoot);
    toyRoot.rotation.y = 0;
    current = { toy, ghosts: toy.parts.map((p) => { const g = p.build(ghost); g.traverse((o) => { o.castShadow = false; }); toyRoot.add(g); return g; }) };
    needed = toy.parts.map((_, i) => i);
    // Tray: this toy's four parts plus two pieces from other toys, shuffled.
    const others = TOYS.filter((t) => t !== toy).flatMap((t) => t.parts.map((p) => ({ p, toy: t })));
    const extras = others.sort(() => Math.random() - 0.5).slice(0, 2);
    const items = [...toy.parts.map((p, i) => ({ p, toy, i })), ...extras].sort(() => Math.random() - 0.5);
    tray = items.map((it, k) => {
      const holder = new THREE.Group();
      const part = it.p.build(solid);
      // Centre each part on its own base so it sits nicely on a coaster.
      const bb = new THREE.Box3().setFromObject(part), c = bb.getCenter(new THREE.Vector3());
      part.position.sub(new THREE.Vector3(c.x, bb.min.y, c.z));
      holder.add(part);
      holder.userData = { ...it, slot: k, home: new THREE.Vector3(-2.75 + k * 1.1, 0.02, 1.35), offset: new THREE.Vector3(c.x, bb.min.y, c.z) };
      holder.position.copy(holder.userData.home);
      holder.scale.setScalar(0.55);
      const coaster = mesh(cyl(0.42, 0.45, 0.06), clay(P.cream), holder.userData.home.x, 0.03, holder.userData.home.z);
      trayRoot.add(coaster);
      trayRoot.add(holder);
      return holder;
    });
    const list = toy.parts.map((p) => p.name);
    const spoken = list.slice(0, -1).join(', ') + ' and the ' + list.at(-1);
    talk('Tinsel', `Let's build a <b>${toy.name}</b>! Find the ${spoken}.`);
    setHint('Tap a piece on the bench, or press 1 to 6');
    busy = false;
  }

  function pick(holder) {
    if (busy || !holder || holder.userData.used) return;
    const { toy, i } = holder.userData;
    if (toy === current.toy) {
      busy = true;
      holder.userData.used = true;
      sfx.pop();
      // Fly the piece onto the toy, shrinking the tray offset back to full size.
      const target = toyRoot.position.clone().add(holder.userData.offset);
      tween(holder, target, {
        scale: 1, done: () => {
          toyRoot.remove(current.ghosts[i]);
          const part = toy.parts[i].build(solid);
          toyRoot.add(part);
          holder.visible = false;
          needed = needed.filter((n) => n !== i);
          sfx.good();
          toast(PRAISE[Math.floor(Math.random() * PRAISE.length)], 900);
          if (!needed.length) finishToy(); else busy = false;
        }
      });
    } else {
      sfx.oops();
      wobble.push({ obj: holder, t: 0 });
      const want = current.toy.parts[needed[0]].name;
      talk('Tinsel', `Oops, that piece is for the ${toy.name}. Try the <b>${want}</b>!`);
    }
  }

  async function finishToy() {
    setHint('');
    sfx.jingle();
    burst(new THREE.Vector3(0, 1.5, -0.5));
    // Box drops over the finished toy.
    const paper = PAPER[toyIndex % PAPER.length];
    const wrap = new THREE.Group();
    wrap.add(mesh(box(1.9, 2.3, 1.5, 0.02), clay(paper), 0, 1.15, 0));
    wrap.position.set(0, 4, -0.5);
    wrap.scale.setScalar(0.01);
    scene.add(wrap);
    await new Promise((r) => setTimeout(r, 700));
    tween(wrap, new THREE.Vector3(0, 0, -0.5), { scale: 1, arc: 0, dur: 0.45, done: () => { clearGroup(toyRoot); sfx.pop(); } });
    const choice = await talk('Tinsel', `A perfect ${current.toy.name}! Now let's wrap it. Which ribbon should we use?`, Object.keys(RIBBONS));
    const rib = RIBBONS[choice];
    wrap.add(mesh(new THREE.BoxGeometry(1.95, 2.35, 0.3), clay(rib), 0, 1.15, 0));
    wrap.add(mesh(new THREE.BoxGeometry(0.3, 2.35, 1.55), clay(rib), 0, 1.15, 0));
    for (const s of [-1, 1]) { const l = mesh(ring(0.25, 0.08), clay(rib), s * 0.22, 2.45, 0); l.rotation.y = Math.PI / 2; l.rotation.x = s * 0.6; wrap.add(l); }
    wrap.add(mesh(ball(0.12), clay(rib), 0, 2.38, 0));
    sfx.good();
    burst(new THREE.Vector3(0, 2.5, -0.5));
    addStars(1);
    toast('★ +1');
    // Slide the present to the pile beside the bench.
    const spot = new THREE.Vector3(-3.1 + (pile.length % 2) * 0.4, pile.length >= 2 ? 1.05 : 0, -0.4 - (pile.length % 2) * 0.3);
    await new Promise((r) => setTimeout(r, 600));
    tween(wrap, spot, { scale: 0.45, arc: 1.5, dur: 0.7 });
    pile.push(wrap);
    toyIndex++;
    if (toyIndex < TOYS.length) {
      await new Promise((r) => setTimeout(r, 900));
      setupToy();
    } else {
      await new Promise((r) => setTimeout(r, 900));
      addStars(2);
      toast('Workshop done!', 2200);
      await talk('Tinsel', 'You did it, Pip! <b>Three toys</b>, all wrapped and ready for the sleigh. Go tell Santa the good news!', ['Back outside']);
      hideTalk();
      onDone?.();
    }
  }

  // Input
  const ray = new THREE.Raycaster();
  function pointerDown(ndc) {
    if (busy) return;
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(tray.filter((h) => !h.userData.used), true)[0];
    if (!hit) return;
    let o = hit.object;
    while (o && !('slot' in o.userData)) o = o.parent;
    pick(o);
  }
  function keyDown(e) {
    const n = parseInt(e.key, 10);
    if (n >= 1 && n <= tray.length) pick(tray[n - 1]);
  }

  // Hover: lift the piece under the pointer so it feels touchable.
  let hover = null;
  function pointerMove(ndc) {
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(tray.filter((h) => !h.userData.used), true)[0];
    let o = hit?.object;
    while (o && !('slot' in o.userData)) o = o.parent;
    hover = o || null;
    document.body.style.cursor = hover ? 'pointer' : '';
  }

  function update(dt, t) {
    for (let k = tweens.length - 1; k >= 0; k--) {
      const w = tweens[k];
      w.t = Math.min(1, w.t + dt / w.dur);
      const e = w.t < 0.5 ? 2 * w.t * w.t : 1 - (-2 * w.t + 2) ** 2 / 2;
      w.obj.position.lerpVectors(w.from, w.to, e);
      w.obj.position.y += Math.sin(Math.PI * e) * w.arc;
      w.obj.scale.setScalar(w.s0 + (w.s1 - w.s0) * e);
      if (w.t >= 1) { tweens.splice(k, 1); w.done?.(); }
    }
    for (let k = wobble.length - 1; k >= 0; k--) {
      const w = wobble[k];
      w.t += dt;
      w.obj.rotation.z = Math.sin(w.t * 30) * 0.25 * (1 - w.t / 0.5);
      if (w.t > 0.5) { w.obj.rotation.z = 0; wobble.splice(k, 1); }
    }
    for (const h of tray) {
      if (h.userData.used) continue;
      const lift = h === hover && !busy ? 0.18 : 0;
      h.position.y += (h.userData.home.y + lift - h.position.y) * Math.min(1, dt * 12);
      if (!reduce) h.rotation.y = Math.sin(t * 0.8 + h.userData.slot) * 0.3;
    }
    if (!reduce) toyRoot.rotation.y = Math.sin(t * 0.5) * 0.35;
    for (let k = confetti.length - 1; k >= 0; k--) {
      const c = confetti[k], v = c.userData.v;
      v.y -= 9 * dt;
      c.position.addScaledVector(v, dt);
      c.rotation.x += dt * 8; c.rotation.y += dt * 6;
      if ((c.userData.life -= dt) <= 0) { scene.remove(c); confetti.splice(k, 1); }
    }
    animate(tinsel, t, { reduce });
    if (busy && !reduce && confetti.length) cheer(tinsel, t);
    camera.lookAt(0, 0.5, 0);
  }

  function resize() {
    camera.aspect = innerWidth / innerHeight;
    // Stand far enough back that all six pieces (about 7.2 units wide) fit the screen width.
    const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const dist = Math.max(7.8, 3.8 / (halfH * camera.aspect));
    camera.position.set(0, dist * 0.56, dist * 0.82);
    camera.updateProjectionMatrix();
  }

  function start(done) {
    onDone = done;
    toyIndex = 0;
    pile.forEach((p) => scene.remove(p));
    pile.length = 0;
    setPlace('Toy Workshop');
    setAction(null);
    showPad(false);
    resize();
    busy = true;
    talk('Tinsel', "Welcome to the Toy Workshop, Pip! Santa needs <b>three toys</b>. Look at the glowing outline on my bench, then tap the pieces that fit it.", ["Let's build!"]).then(setupToy);
  }

  return { scene, camera, start, update, pointerDown, pointerMove, keyDown, resize };
}
