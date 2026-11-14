// three.js 畫面：天空、日夜、天氣、海浪、群島載入、鏡頭操作、點選
window.G = window.G || {};
(function () {
const G = window.G, D = G.D, W = G.W, M = G.M, T = THREE;
const R = G.R = { cam: { yaw: 0.5, pitch: 0.62, dist: 30, tx: 0, ty: 0, tz: 0 }, picks: new Set(), t: 0, night: 0 };
let renderer, scene, camera, hemi, sun, amb, water, wBase, sunMesh, moonMesh, stars, rain, snow, storm, seabed, clouds;
const ray = new T.Raycaster(), v2 = new T.Vector2(), tmp = new T.Vector3();

R.init = function (el) {
  renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  el.appendChild(renderer.domElement);
  R.canvas = renderer.domElement;
  scene = new T.Scene(); R.scene = scene;
  scene.background = new T.Color('#9fd8ef'); scene.fog = new T.Fog('#9fd8ef', 90, 400);
  camera = new T.PerspectiveCamera(55, 1, 0.3, 560); R.camera = camera;
  hemi = new T.HemisphereLight('#ffffff', '#2a5a7a', 0.8); sun = new T.DirectionalLight('#fff4e0', 1.1); amb = new T.AmbientLight('#ffffff', 0.15);
  scene.add(hemi, sun, sun.target, amb);
  // 海面：跟著鏡頭移動的網格，浪用世界座標算，所以看起來是連續的
  const N = 110, SIZE = 660; R.wStep = SIZE / N;
  const wg = new T.PlaneGeometry(SIZE, SIZE, N, N); wg.rotateX(-Math.PI / 2);
  wBase = Float32Array.from(wg.attributes.position.array);
  water = new T.Mesh(wg, new T.MeshPhongMaterial({ color: '#1f7fb6', flatShading: true, shininess: 70, specular: '#9fd8ff', transparent: true, opacity: 0.86 }));
  water.renderOrder = 2; scene.add(water); R.water = water;
  // 太陽、月亮、星星（不受霧影響）
  sunMesh = new T.Mesh(new T.SphereGeometry(14, 12, 8), new T.MeshBasicMaterial({ color: '#fff3c4', fog: false }));
  moonMesh = new T.Mesh(new T.SphereGeometry(9, 12, 8), new T.MeshBasicMaterial({ color: '#e8eef8', fog: false }));
  scene.add(sunMesh, moonMesh);
  const sp = []; const SR = G.rng(99);
  for (let i = 0; i < 500; i++) { const a = SR() * Math.PI * 2, e = 0.08 + SR() * 1.4; sp.push(Math.cos(a) * Math.cos(e) * 480, Math.sin(e) * 480, Math.sin(a) * Math.cos(e) * 480); }
  const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.Float32BufferAttribute(sp, 3));
  stars = new T.Points(sg, new T.PointsMaterial({ color: '#ffffff', size: 2.2, sizeAttenuation: false, fog: false, transparent: true, opacity: 0 }));
  scene.add(stars);
  // 雲
  clouds = new T.Group(); scene.add(clouds);
  const CR = G.rng(5);
  for (let i = 0; i < 26; i++) {
    const c = new T.Group(); c.userData.o = { x: CR() * 900 - 450, z: CR() * 900 - 450 }; c.position.y = 70 + CR() * 30;
    for (let k = 0; k < 4; k++) M.box(c, 14 + CR() * 16, 5 + CR() * 4, 10 + CR() * 12, '#ffffff', k * 9 - 14, CR() * 3, CR() * 8 - 4);
    clouds.add(c);
  }
  R.cloudMat = M.mat('#ffffff');
  // 雨、雪
  const rp = new Float32Array(1100 * 6);
  for (let i = 0; i < 1100; i++) { const x = Math.random() * 140 - 70, y = Math.random() * 70, z = Math.random() * 140 - 70; rp.set([x, y, z, x + 0.3, y + 1.4, z], i * 6); }
  const rg = new T.BufferGeometry(); rg.setAttribute('position', new T.BufferAttribute(rp, 3));
  rain = new T.LineSegments(rg, new T.LineBasicMaterial({ color: '#c8dcf0', transparent: true, opacity: 0.55 })); rain.visible = false; rain.frustumCulled = false; scene.add(rain);
  const np = new Float32Array(1300 * 3);
  for (let i = 0; i < 1300; i++) np.set([Math.random() * 140 - 70, Math.random() * 60, Math.random() * 140 - 70], i * 3);
  const ng = new T.BufferGeometry(); ng.setAttribute('position', new T.BufferAttribute(np, 3));
  snow = new T.Points(ng, new T.PointsMaterial({ color: '#ffffff', size: 0.2, transparent: true, opacity: 0.85 })); snow.visible = false; snow.frustumCulled = false; scene.add(snow);
  // 馬爾地夫：淺海（透出來是湖水綠）＋外圍暴風帶
  seabed = new T.Mesh(new T.CircleGeometry(W.STORM_R - 20, 40), new T.MeshLambertMaterial({ color: '#f3e3b0' }));
  seabed.rotation.x = -Math.PI / 2; seabed.position.set(W.MAL.x, -2.6, W.MAL.z); scene.add(seabed);
  storm = new T.Group(); storm.position.set(W.MAL.x, 0, W.MAL.z); scene.add(storm);
  for (let k = 0; k < 2; k++) {
    const m = new T.Mesh(new T.CylinderGeometry(W.STORM_R + k * 18, W.STORM_R + k * 18, 140, 48, 1, true), new T.MeshBasicMaterial({ color: k ? '#2a2e36' : '#3a404a', transparent: true, opacity: 0.38, side: T.DoubleSide, depthWrite: false }));
    m.position.y = 60; storm.add(m);
  }
  R.resize(); window.addEventListener('resize', R.resize);
  controls(renderer.domElement);
};
R.resize = function () {
  const el = renderer.domElement.parentElement, w = el.clientWidth || window.innerWidth, h = el.clientHeight || window.innerHeight;
  renderer.setSize(w, h, false); renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%';
  camera.aspect = w / h; camera.updateProjectionMatrix();
};

// ---------------- 日夜＋天氣 ----------------
const KEYS = [ // 小時、天空、太陽光、環境光、海
  [0, '#0b1230', 0.0, 0.35, '#0d2a4a'], [4.8, '#0b1230', 0.0, 0.35, '#0d2a4a'], [6, '#f2a07b', 0.5, 0.55, '#3a6a9a'],
  [8, '#9fd8ef', 1.1, 0.85, '#1f7fb6'], [16.5, '#9fd8ef', 1.1, 0.85, '#1f7fb6'], [18.2, '#f08a5d', 0.55, 0.6, '#3a5a8a'],
  [19.6, '#1a1f45', 0.05, 0.4, '#11305a'], [24, '#0b1230', 0.0, 0.35, '#0d2a4a'],
];
const cA = new T.Color(), cB = new T.Color(), cS = new T.Color(), cW = new T.Color(), GREY = new T.Color('#8c96a3'), DARK = new T.Color('#5d6670'), SNOWC = new T.Color('#c9d3dc');
function skyAt(h) {
  let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1][0] <= h) i++;
  const a = KEYS[i], b = KEYS[i + 1], f = (h - a[0]) / (b[0] - a[0] || 1);
  cS.set(a[1]).lerp(cB.set(b[1]), f); cW.set(a[4]).lerp(cA.set(b[4]), f);
  return { sun: a[2] + (b[2] - a[2]) * f, amb: a[3] + (b[3] - a[3]) * f };
}
const LAGOON = new T.Color('#2bd0c8');
R.setEnv = function (hour, wk, nearStorm, lagoon = 0) {
  const k = skyAt(hour);
  const wf = { sun: 0, cloud: 0.4, rain: 0.62, snow: 0.45 }[wk] || 0, wcol = wk === 'snow' ? SNOWC : wk === 'rain' ? DARK : GREY;
  const st = Math.max(wf, nearStorm * 0.75);
  cS.lerp(cA.copy(wcol).multiplyScalar(0.35 + k.amb * 0.7), st);
  scene.background.copy(cS); scene.fog.color.copy(cS);
  const fogFar = 400 - st * 170, fogNear = 90 - st * 50;
  scene.fog.near = fogNear; scene.fog.far = fogFar;
  water.material.color.copy(cW.lerp(cA.set('#3d5566'), st * 0.6)).lerp(LAGOON, lagoon * (0.3 + k.sun * 0.5));   // 馬爾地夫：湖水綠的淺海
  water.material.opacity = 0.86 - lagoon * 0.2;
  sun.intensity = k.sun * (1 - st * 0.65); hemi.intensity = 0.25 + k.amb * 0.7 * (1 - st * 0.3); amb.intensity = 0.12 + (1 - k.sun) * 0.12;
  R.night = Math.max(0, Math.min(1, 1 - k.sun / 0.5));
  stars.material.opacity = R.night * (1 - st);
  const a = (hour - 6) / 12 * Math.PI, c = R.cam;
  sunMesh.position.set(c.tx + Math.cos(a) * 420, Math.sin(a) * 300, c.tz - 160); sunMesh.visible = Math.sin(a) > -0.05 && st < 0.5;
  moonMesh.position.set(c.tx - Math.cos(a) * 420, -Math.sin(a) * 300, c.tz - 120); moonMesh.visible = Math.sin(a) < 0.05 && st < 0.5;
  sun.position.set(c.tx + Math.cos(a) * 100, Math.max(20, Math.abs(Math.sin(a)) * 120), c.tz - 40); sun.target.position.set(c.tx, 0, c.tz);
  if (Math.sin(a) < 0) { sun.intensity = 0.15 * (1 - st); sun.color.set('#9fb4ff'); } else sun.color.set('#fff4e0');
  rain.visible = wk === 'rain' || nearStorm > 0.3; snow.visible = wk === 'snow' && nearStorm < 0.3;
  R.cloudMat.color.set(st > 0.5 ? '#9aa3ad' : '#ffffff');
  clouds.children.forEach((c, i) => { c.visible = i < (wk === 'sun' ? 8 : 26); });
  W.waveAmp = 1 + st * 0.9;
  stars.position.set(c.tx, 0, c.tz);
  storm.visible = Math.hypot(c.tx - W.MAL.x, c.tz - W.MAL.z) < 1100;
  seabed.visible = storm.visible;
};

// ---------------- 每幀更新 ----------------
R.frame = function (dt, flash) {
  R.t += dt;
  const c = R.cam;
  // 鏡頭
  const cp = Math.cos(c.pitch);
  camera.position.set(c.tx + Math.sin(c.yaw) * cp * c.dist, c.ty + Math.sin(c.pitch) * c.dist, c.tz + Math.cos(c.yaw) * cp * c.dist);
  camera.lookAt(c.tx, c.ty + 1, c.tz);
  // 海浪
  const st = R.wStep, ox = Math.round(c.tx / st) * st, oz = Math.round(c.tz / st) * st;
  water.position.set(ox, 0, oz);
  const pa = water.geometry.attributes.position, arr = pa.array, t = R.t;
  for (let i = 0; i < arr.length; i += 3) arr[i + 1] = W.wave(wBase[i] + ox, wBase[i + 2] + oz, t);
  pa.needsUpdate = true;
  // 雲
  clouds.children.forEach(cl => {
    const o = cl.userData.o; o.x += dt * 3;
    const wrap = v => ((v % 900) + 900) % 900 - 450;
    cl.position.x = c.tx + wrap(o.x - c.tx); cl.position.z = c.tz + wrap(o.z - c.tz);
  });
  // 雨雪
  if (rain.visible) {
    rain.position.set(c.tx, 0, c.tz);
    const a = rain.geometry.attributes.position.array;
    for (let i = 0; i < a.length; i += 6) { a[i + 1] -= dt * 55; a[i + 4] -= dt * 55; if (a[i + 1] < -1) { a[i + 1] += 70; a[i + 4] += 70; } }
    rain.geometry.attributes.position.needsUpdate = true;
  }
  if (snow.visible) {
    snow.position.set(c.tx, 0, c.tz);
    const a = snow.geometry.attributes.position.array;
    for (let i = 0; i < a.length; i += 3) { a[i + 1] -= dt * 3.5; a[i] += Math.sin(t + i) * dt * 0.6; if (a[i + 1] < -1) a[i + 1] += 60; }
    snow.geometry.attributes.position.needsUpdate = true;
  }
  if (storm.visible) storm.rotation.y += dt * 0.05;
  amb.intensity += flash || 0;
  // 血條面向鏡頭
  R.bars.forEach(b => { if (b.parent) b.quaternion.copy(camera.quaternion); });
  // 特效
  for (let i = R.fx.length - 1; i >= 0; i--) { const f = R.fx[i]; f.t -= dt; if (f.upd) f.upd(dt, f); if (f.t <= 0) { scene.remove(f.o); R.fx.splice(i, 1); } }
  floatTexts(dt);
  renderer.render(scene, camera);
};
R.bars = new Set();
R.fx = [];

// ---------------- 島嶼建模 ----------------
const TYPE_COL = { palm: ['#ecd9a0', '#6cb64f'], forest: ['#d9c690', '#3f8f3f'], rock: ['#c9bfa8', '#8a8a80'], snow: ['#d8d4c8', '#f2f6fa'], maldives: ['#fff3d6', '#7ccf5a'] };
R.buildIsland = function (isl) {
  const g = new T.Group(), pts = [], N = 56;
  for (let i = 0; i < N; i++) { const th = i / N * Math.PI * 2, r = W.R(isl, th); pts.push(new T.Vector2(Math.cos(th) * r, -Math.sin(th) * r)); }
  const geos = [];
  const mk = (scale, depth, bevel, y, col) => {
    const shp = new T.Shape(pts.map(p => p.clone().multiplyScalar(scale)));
    const ge = new T.ExtrudeGeometry(shp, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 2, bevelSegments: 2, curveSegments: 3 });
    ge.rotateX(-Math.PI / 2); geos.push(ge);
    const m = new T.Mesh(ge, M.mat(col)); m.position.set(isl.x, y - depth - bevel, isl.z); m.userData.pick = { kind: 'ground', isl }; g.add(m);
    return m;
  };
  const [sc, gc] = TYPE_COL[isl.type];
  mk(1, 3.6, 0.5, W.SAND_Y, sc);
  mk(0.76, 0.5, 0.2, W.GRASS_Y, gc);
  g.userData.geos = geos;
  // 資源點
  const nodes = isl.nodes.map((n, i) => {
    const m = M.node(n.k, isl.type); m.position.set(n.x, W.groundY(isl, n.x, n.z) - 0.05, n.z); m.rotation.y = n.rot; m.scale.setScalar(n.s);
    m.userData.pick = { kind: 'node', isl, i }; g.add(m); return m;
  });
  let ruin = null, marker = null;
  if (isl.ruin) {
    ruin = M.ruin(isl.ruin.kind); ruin.position.set(isl.ruin.x, W.groundY(isl, isl.ruin.x, isl.ruin.z) - 0.1, isl.ruin.z); ruin.rotation.y = isl.ruin.rot;
    ruin.userData.pick = { kind: 'ruin', isl }; g.add(ruin);
    marker = M.label('❗', { h: 2.4, depthTest: false }); marker.position.set(isl.ruin.x, 12, isl.ruin.z); marker.renderOrder = 20; g.add(marker);
  }
  if (isl.goal) { const rs = M.resort(); rs.position.set(isl.x, 0, isl.z); g.add(rs); }
  R.scene.add(g); R.picks.add(g);
  return { g, nodes, ruin, marker };
};
R.dropIsland = function (L) {
  R.scene.remove(L.g); R.picks.delete(L.g);
  (L.g.userData.geos || []).forEach(ge => ge.dispose());
};
R.add = o => { R.scene.add(o); return o; };
R.remove = o => { if (o && o.parent) o.parent.remove(o); };

// ---------------- 特效 ----------------
R.burst = function (p, color, n = 8, spd = 5) {
  for (let i = 0; i < n; i++) {
    const m = M.box(null, 0.25, 0.25, 0.25, color); m.position.copy(p);
    const v = new T.Vector3((Math.random() - 0.5) * spd, Math.random() * spd, (Math.random() - 0.5) * spd);
    R.scene.add(m);
    R.fx.push({ o: m, t: 0.8, upd: (dt) => { v.y -= 14 * dt; m.position.addScaledVector(v, dt); m.rotation.x += dt * 5; } });
  }
};
R.splash = p => R.burst(new T.Vector3(p.x, 0.3, p.z), '#e8f6ff', 10, 6);
// 投射物：從 a 飛到 b，到了呼叫 hit
R.shot = function (a, b, kind, hit) {
  const col = { cannon: '#222', harpoon: '#c8ccd2', missile: '#f2f2f2' }[kind] || '#fff';
  const m = kind === 'missile' ? M.box(null, 0.3, 0.3, 1.2, col) : kind === 'harpoon' ? M.box(null, 0.08, 0.08, 1.6, col) : M.add(null, new T.IcosahedronGeometry(0.3, 0), col);
  m.position.copy(a); R.scene.add(m);
  const dist = a.distanceTo(b), dur = Math.max(0.15, dist / (kind === 'missile' ? 40 : 60));
  let tt = 0;
  R.fx.push({ o: m, t: dur + 0.05, upd: (dt, f) => {
    tt += dt; const k = Math.min(1, tt / dur);
    m.position.lerpVectors(a, b, k); m.position.y += Math.sin(k * Math.PI) * (kind === 'missile' ? dist * 0.25 : kind === 'cannon' ? dist * 0.12 : 1);
    m.lookAt(b);
    if (k >= 1 && !f.done) { f.done = true; f.t = 0; if (hit) hit(); }
  } });
};

// ---------------- 浮動文字（傷害、拿到東西）----------------
const floats = [];
R.float = function (text, p, cls) {
  const el = document.createElement('div'); el.className = 'float ' + (cls || ''); el.textContent = text;
  document.getElementById('fx').appendChild(el);
  floats.push({ el, p: p.clone(), t: 1.2 });
};
function floatTexts(dt) {
  const w = renderer.domElement.clientWidth, h = renderer.domElement.clientHeight;
  for (let i = floats.length - 1; i >= 0; i--) {
    const f = floats[i]; f.t -= dt; f.p.y += dt * 1.5;
    if (f.t <= 0) { f.el.remove(); floats.splice(i, 1); continue; }
    tmp.copy(f.p).project(camera);
    f.el.style.transform = `translate(${(tmp.x * 0.5 + 0.5) * w}px, ${(-tmp.y * 0.5 + 0.5) * h}px) translate(-50%, -50%)`;
    f.el.style.opacity = Math.min(1, f.t * 2);
    f.el.hidden = tmp.z > 1;
  }
}
R.toScreen = function (p) { tmp.copy(p).project(camera); return { x: (tmp.x * 0.5 + 0.5) * renderer.domElement.clientWidth, y: (-tmp.y * 0.5 + 0.5) * renderer.domElement.clientHeight, ok: tmp.z < 1 }; };

// ---------------- 點選 ----------------
R.pick = function (cx, cy) {
  const rc = renderer.domElement.getBoundingClientRect();
  v2.set((cx - rc.left) / rc.width * 2 - 1, -(cy - rc.top) / rc.height * 2 + 1);
  ray.setFromCamera(v2, camera);
  const hits = ray.intersectObjects([...R.picks], true);
  for (const h of hits) {
    if (h.object.isSprite) continue;
    let o = h.object; while (o && !o.userData.pick) o = o.parent;
    if (o) {
      // 打到島的地面但點在海上（遠處斜射）→ 當作海
      if (o.userData.pick.kind === 'ground' && h.point.y < 0.2) break;
      return Object.assign({}, o.userData.pick, { point: h.point });
    }
  }
  const r = ray.ray;
  if (r.direction.y < -0.005) { const t = -r.origin.y / r.direction.y; return { kind: 'water', point: r.origin.clone().addScaledVector(r.direction, t) }; }
  return null;
};

// ---------------- 鏡頭操作：拖曳轉、雙指／滾輪縮放、點一下 ----------------
function controls(el) {
  const ptrs = new Map(); let pinch = 0, multi = false;
  el.addEventListener('pointerdown', e => {
    el.setPointerCapture(e.pointerId);
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false });
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); multi = true; }
    if (ptrs.size === 1) multi = false;
  });
  el.addEventListener('pointermove', e => {
    const p = ptrs.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (Math.hypot(p.x - p.sx, p.y - p.sy) > 9) p.moved = true;
    if (ptrs.size === 1 && p.moved && !R.lockCam) {
      R.cam.yaw -= dx * 0.006; R.cam.pitch = Math.max(0.12, Math.min(1.4, R.cam.pitch + dy * 0.005));
    } else if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch > 0) R.cam.dist = Math.max(R.minDist || 7, Math.min(80, R.cam.dist * pinch / d));
      pinch = d;
    }
  });
  const up = e => {
    const p = ptrs.get(e.pointerId); if (!p) return;
    ptrs.delete(e.pointerId);
    if (!p.moved && !multi && ptrs.size === 0 && R.onTap) R.onTap(e.clientX, e.clientY);
    if (ptrs.size < 2) pinch = 0;
  };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', e => { ptrs.delete(e.pointerId); });
  el.addEventListener('wheel', e => { e.preventDefault(); R.cam.dist = Math.max(R.minDist || 7, Math.min(80, R.cam.dist * (1 + e.deltaY * 0.001))); }, { passive: false });
  el.addEventListener('contextmenu', e => e.preventDefault());
}
})();
