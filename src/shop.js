// Elf Shop: name your elf, try things on and spend stars on hats, suits,
// makeup, face paint, noses and extras. Your elf turns on a pedestal; drag to spin.
import * as THREE from 'three';
import { clay, glow, mesh, put, box, cyl, ring, palette as P } from './clay.js';
import { makeElf, animate, cheer } from './characters.js';
import { SLOTS, ITEMS, byItem, owns, lookOf, buy, wear, setName, elfName } from './look.js';
import { setPlace, setHint, setAction, showPad, toast, progress, renderStars, hideTalk } from './ui.js';
import { sfx, say } from './audio.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const NAMES = ['Pip', 'Jingle', 'Twinkle', 'Sprinkle', 'Holly', 'Pepper', 'Buddy', 'Snowy', 'Cocoa', 'Sparkle', 'Gumdrop', 'Ivy'];

export function createShop({ reduce }) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#4a2c5e');
  scene.fog = new THREE.Fog('#4a2c5e', 12, 26);
  const camera = new THREE.PerspectiveCamera(36, innerWidth / innerHeight, 0.1, 60);
  camera.position.set(0, 1.9, 6.2);
  scene.add(new THREE.HemisphereLight('#fff0f6', '#5a3060', 1.1));
  const key = new THREE.SpotLight('#fff4e0', 60, 18, 0.5, 0.6);
  key.position.set(2.5, 7, 4.5);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.bias = -0.0005;
  scene.add(key);
  scene.add(key.target);
  const rim = new THREE.PointLight('#ff9ad0', 6, 8);
  rim.position.set(-2.5, 2.5, -1.5);
  scene.add(rim);

  // Boutique: striped wallpaper, wood floor, round rug, a big gold mirror, string lights.
  scene.add(mesh(new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), clay('#9a6a44'), 0, 0, 0));
  for (let i = -10; i < 10; i++) scene.add(mesh(new THREE.BoxGeometry(1, 12, 0.2), clay(i & 1 ? '#f6d6e4' : '#fbe9f0'), i + 0.5, 6, -4));
  const rug = mesh(new THREE.CylinderGeometry(2.4, 2.4, 0.04, 48), clay('#c83a5a'), 0, 0.02, 0);
  scene.add(rug);
  scene.add(mesh(new THREE.CylinderGeometry(2.1, 2.1, 0.05, 48), clay('#f4d58a'), 0, 0.03, 0));
  const ped = new THREE.Group();
  ped.add(mesh(cyl(1, 1.1, 0.45, 40), clay(P.red), 0, 0.27, 0));
  put(ped, mesh(ring(1.02, 0.06), clay(P.gold, { metalness: 0.5, roughness: 0.35 }), 0, 0.5, 0)).rotation.x = Math.PI / 2;
  scene.add(ped);
  const mirror = new THREE.Group();
  mirror.add(mesh(new THREE.CircleGeometry(1.6, 48), new THREE.MeshStandardMaterial({ color: '#dcecff', metalness: 0.35, roughness: 0.25, emissive: '#5a6a90', emissiveIntensity: 0.25 })));
  mirror.add(mesh(ring(1.65, 0.14), clay(P.gold, { metalness: 0.6, roughness: 0.3 })));
  mirror.scale.set(1, 1.3, 1);
  mirror.position.set(-3.4, 2.6, -3.8);
  scene.add(mirror);
  // Shelves of hat boxes on the right
  for (const [y, cols] of [[1.2, ['#3aa0e0', '#ffc54d', '#2fae6a']], [2.4, ['#f07ab0', '#8a4ad8', '#d8342c']]]) {
    scene.add(mesh(box(2.6, 0.12, 0.7), clay('#b07a4a'), 3.6, y, -3.5));
    cols.forEach((c, i) => {
      scene.add(mesh(cyl(0.3, 0.3, 0.45), clay(c), 2.8 + i * 0.8, y + 0.28, -3.5));
      scene.add(mesh(cyl(0.32, 0.32, 0.08), clay('#fff8ee'), 2.8 + i * 0.8, y + 0.52, -3.5));
    });
  }
  const bulbs = [];
  const BULB = ['#ff4a4a', '#ffd24a', '#4ad07a', '#4aa8ff', '#ff7ad0'];
  for (let i = 0; i < 22; i++) {
    const x = -7 + i * 0.66, y = 5.2 - Math.sin(i / 21 * Math.PI) * 0.6;
    const b = mesh(new THREE.SphereGeometry(0.09, 12, 8), glow(BULB[i % 5], 1.6), x, y, -3.7);
    scene.add(b);
    bulbs.push(b);
  }

  // Your elf, dressed in whatever you are trying on.
  const spin = new THREE.Group();
  spin.position.y = 0.5;
  scene.add(spin);
  let elf = makeElf(lookOf());
  spin.add(elf);
  let trying = { ...progress.wear };
  function dress() {
    spin.remove(elf);
    elf = makeElf(lookOf(trying));
    spin.add(elf);
  }

  // Small renderer for the item pictures on the cards (made the first time the shop opens).
  let thumbR = null;
  const thumbs = new Map();
  const tScene = new THREE.Scene();
  tScene.add(new THREE.HemisphereLight('#ffffff', '#7a5a70', 1.4));
  const tKey = new THREE.DirectionalLight('#fff4e0', 2.2);
  tKey.position.set(2, 4, 5);
  tScene.add(tKey);
  const tCam = new THREE.PerspectiveCamera(30, 1, 0.1, 20);
  function thumb(it) {
    if (thumbs.has(it.id)) return thumbs.get(it.id);
    if (!thumbR) {
      thumbR = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
      thumbR.setSize(128, 128);
      thumbR.toneMapping = THREE.ACESFilmicToneMapping;
    }
    // Show the item on a plain elf so it is easy to see.
    const wearing = { hat: 'hat-red', suit: 'suit-green', cheeks: 'cheeks-rosy', paint: 'paint-none', nose: 'nose-none', extra: 'extra-none', [it.slot]: it.id };
    const e = makeElf(lookOf(wearing));
    tScene.add(e);
    const face = ['cheeks', 'paint', 'nose'].includes(it.slot), hat = it.slot === 'hat';
    if (face) { tCam.position.set(0, 1.25, 2.1); tCam.lookAt(0, 1.22, 0); }
    else if (hat) { tCam.position.set(0, 1.7, 3); tCam.lookAt(0, 1.5, 0); }
    else if (it.id === 'extra-wings' || it.id === 'extra-cape') { e.rotation.y = 2.4; tCam.position.set(0, 1.1, 4.4); tCam.lookAt(0, 0.85, 0); }
    else { tCam.position.set(0, 1.1, 4.2); tCam.lookAt(0, 0.85, 0); }
    thumbR.render(tScene, tCam);
    const url = thumbR.domElement.toDataURL('image/png');
    tScene.remove(e);
    thumbs.set(it.id, url);
    return url;
  }

  // ---------- Panel ----------
  const panel = $('shop'), tabs = $('shopTabs'), grid = $('shopGrid'), buyBar = $('shopBuy');
  let tab = 'hat', picked = null, onDone = null, active = false;

  function renderTabs() {
    tabs.innerHTML = [{ id: 'name', name: 'Name' }, ...SLOTS].map((s) =>
      `<button role="tab" data-t="${s.id}" aria-selected="${s.id === tab}">${esc(s.name)}</button>`).join('');
  }
  function renderGrid() {
    if (tab === 'name') {
      grid.className = 'name';
      grid.innerHTML = `<label for="elfName">Your elf's name</label>
        <div class="row"><input id="elfName" maxlength="12" autocomplete="off" spellcheck="false" value="${esc(elfName())}"><button id="saveName" class="pill">Save</button></div>
        <p>Or pick one:</p><div class="chips">${NAMES.map((n) => `<button data-n="${n}">${n}</button>`).join('')}</div>`;
      buyBar.hidden = true;
      return;
    }
    grid.className = '';
    grid.innerHTML = ITEMS.filter((i) => i.slot === tab).map((it) => {
      const on = trying[it.slot] === it.id, have = owns(it.id), worn = progress.wear[it.slot] === it.id;
      const tag = worn ? '<span class="tag on">Wearing</span>' : have ? '<span class="tag">Yours</span>' : `<span class="tag price">★ ${it.price}</span>`;
      return `<button class="item${on ? ' sel' : ''}${have ? '' : ' locked'}" data-id="${it.id}" aria-pressed="${on}"><img alt="" src="${thumb(it)}"><b>${esc(it.name)}</b>${tag}</button>`;
    }).join('');
    renderBuy();
  }
  function renderBuy() {
    const it = picked && byItem[picked];
    if (!it || owns(it.id)) { buyBar.hidden = true; return; }
    buyBar.hidden = false;
    const short = it.price - progress.stars;
    buyBar.innerHTML = short > 0
      ? `<span>${esc(it.name)} costs <b>★ ${it.price}</b>. Earn <b>${short} more</b> star${short === 1 ? '' : 's'} in the games!</span><button id="putBack" class="pill">Put it back</button>`
      : `<span>${esc(it.name)}: <b>★ ${it.price}</b></span><button id="buyIt" class="big green">Buy it!</button><button id="putBack" class="pill">No thanks</button>`;
  }

  tabs.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-t]');
    if (!b || !active) return;
    sfx.pop();
    tab = b.dataset.t;
    renderTabs();
    renderGrid();
  });
  grid.addEventListener('click', (e) => {
    if (!active) return;
    const chip = e.target.closest('button[data-n]');
    if (chip) { $('elfName').value = chip.dataset.n; return saveName(); }
    if (e.target.closest('#saveName')) return saveName();
    const b = e.target.closest('button.item');
    if (!b) return;
    const it = byItem[b.dataset.id];
    sfx.pop();
    trying[it.slot] = it.id;
    dress();
    hop();
    if (owns(it.id)) {
      wear(it.id);
      picked = null;
      say(it.name);
    } else {
      picked = it.id;
      say(`${it.name}. ${it.price} stars.`);
    }
    renderGrid();
  });
  grid.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'elfName') saveName(); });
  function saveName() {
    const before = elfName();
    if (!setName($('elfName').value)) { sfx.oops(); toast('Type a name!'); return; }
    sfx.good();
    hop();
    toast(`Hi, ${elfName()}!`, 1600);
    say(`Hi, ${elfName()}!`);
    if (before !== elfName()) cheerT = 1.2;
    renderGrid();
  }
  buyBar.addEventListener('click', (e) => {
    if (!active) return;
    if (e.target.closest('#buyIt')) {
      const it = byItem[picked];
      if (buy(it.id)) {
        wear(it.id);
        renderStars();
        sfx.star();
        setTimeout(() => sfx.jingle(), 200);
        toast(`New ${it.name.toLowerCase()}!`, 1800);
        say(`You bought the ${it.name}!`);
        confetti();
        cheerT = 1.4;
        picked = null;
        renderGrid();
      }
    } else if (e.target.closest('#putBack')) {
      sfx.pop();
      trying = { ...progress.wear };
      picked = null;
      dress();
      renderGrid();
    }
  });
  $('shopDone').addEventListener('click', () => { if (active) exit(); });

  // ---------- Effects ----------
  let hopT = 0, cheerT = 0;
  function hop() { hopT = 0.35; }
  const fx = [];
  function confetti() {
    for (let i = 0; i < 50; i++) {
      const m = mesh(new THREE.BoxGeometry(0.08, 0.08, 0.02), new THREE.MeshBasicMaterial({ color: BULB[i % 5], transparent: true }), 0, 2.4, 0.3);
      const a = Math.random() * Math.PI * 2, s = 1.5 + Math.random() * 2;
      m.userData = { v: new THREE.Vector3(Math.cos(a) * s, 3 + Math.random() * 3, Math.sin(a) * s * 0.5), spin: Math.random() * 10, life: 1.6 };
      scene.add(m);
      fx.push(m);
    }
  }

  // ---------- Input: drag to spin your elf ----------
  let drag = null, yaw = 0.35, vel = 0;
  function pointerDown(ndc, e) { drag = { x: e.clientX, yaw }; vel = 0; }
  function pointerMove(ndc, e) {
    if (!drag) return;
    const ny = drag.yaw + (e.clientX - drag.x) * 0.012;
    vel = (ny - yaw) * 30;
    yaw = ny;
  }
  function pointerUp() { drag = null; }
  function keyDown(e) {
    if (e.target?.tagName === 'INPUT') return;
    if (e.key === 'ArrowLeft') yaw -= 0.3;
    if (e.key === 'ArrowRight') yaw += 0.3;
    if (e.key === 'Escape') exit();
  }

  function update(dt, t) {
    if (!drag) { yaw += vel * dt; vel *= Math.pow(0.04, dt); if (!reduce && Math.abs(vel) < 0.3) yaw += dt * 0.25; }
    spin.rotation.y = yaw;
    if (hopT > 0) hopT = Math.max(0, hopT - dt);
    elf.position.y = reduce ? 0 : Math.sin((hopT / 0.35) * Math.PI) * 0.35;
    if (cheerT > 0) { cheerT -= dt; cheer(elf, t); } else animate(elf, t, { reduce });
    bulbs.forEach((b, i) => b.material.emissiveIntensity = reduce ? 1.4 : 1 + Math.sin(t * 3 + i) * 0.6);
    for (let k = fx.length - 1; k >= 0; k--) {
      const m = fx[k], u = m.userData;
      u.v.y -= dt * 6;
      m.position.addScaledVector(u.v, dt);
      m.rotation.x += u.spin * dt; m.rotation.y += u.spin * dt;
      u.life -= dt;
      m.material.opacity = Math.min(1, u.life);
      if (u.life <= 0) { scene.remove(m); fx.splice(k, 1); }
    }
    camera.lookAt(0, 1.45, 0);
  }

  // Keep your elf in the open part of the screen, beside or above the panel.
  function resize() {
    camera.aspect = innerWidth / innerHeight;
    const wide = innerWidth > innerHeight * 1.05;
    const pw = wide ? Math.min(460, innerWidth * 0.46) : 0, ph = wide ? 0 : innerHeight * 0.52;
    camera.setViewOffset(innerWidth, innerHeight, pw / 2, ph / 2 - (wide ? 0 : 20), innerWidth, innerHeight);
    camera.position.z = wide ? 6.2 : 6.2 + (ph / innerHeight) * 5 + Math.max(0, 1 - camera.aspect) * 4;
    camera.updateProjectionMatrix();
  }

  function start(done) {
    onDone = done;
    active = true;
    setPlace('Elf Shop');
    setAction(null);
    showPad(false);
    hideTalk();
    setHint('');
    trying = { ...progress.wear };
    picked = null;
    tab = 'hat';
    dress();
    resize();
    panel.hidden = false;
    $('shopDone').hidden = false;
    renderTabs();
    renderGrid();
    say(`Welcome to the Elf Shop! You have ${progress.stars} stars to spend.`);
  }
  function exit() {
    active = false;
    panel.hidden = true;
    $('shopDone').hidden = true;
    trying = { ...progress.wear };
    const cb = onDone;
    onDone = null;
    cb?.(false);
  }

  const debug = { tab: (t) => { tab = t; renderTabs(); renderGrid(); }, trying: () => ({ ...trying }), picked: () => picked };
  return { scene, camera, start, update, pointerDown, pointerMove, pointerUp, keyDown, resize, debug };
}
