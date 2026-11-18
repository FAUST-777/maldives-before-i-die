// three.js 畫面：天空、日夜、天氣、海浪、群島載入、鏡頭操作、點選
window.G = window.G || {};
(function () {
const G = window.G, D = G.D, W = G.W, M = G.M, T = THREE;
const R = G.R = { cam: { yaw: 0.5, pitch: 0.62, dist: 26, tx: 0, ty: 0, tz: 0 }, picks: new Set(), t: 0, night: 0 };
let renderer, scene, camera, hemi, sun, amb, water, wBase, sunMesh, moonMesh, stars, rain, snow, seabed, clouds;
const ray = new T.Raycaster(), v2 = new T.Vector2(), tmp = new T.Vector3();

R.init = function (el) {
  // 像素風：用低解析度畫、再用最近鄰放大（CSS image-rendering: pixelated）
  renderer = new T.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  R.setPix(G.settings && G.settings.pix);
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
  seabed = new T.Mesh(new T.CircleGeometry(420, 40), new T.MeshLambertMaterial({ color: '#f3e3b0' }));
  seabed.rotation.x = -Math.PI / 2; seabed.position.set(W.MAL.x, -2.6, W.MAL.z); scene.add(seabed);
  R.sel = M.selRing(); R.sel.visible = false; scene.add(R.sel);
  R.resize(); window.addEventListener('resize', R.resize);
  controls(renderer.domElement);
};
R.setPix = function (px) {
  R.pix = px || (Math.min(window.innerWidth, window.innerHeight) < 600 ? 2 : 3);
  if (renderer) { renderer.setPixelRatio(1 / R.pix); if (camera) R.resize(); }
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
  seabed.visible = Math.hypot(c.tx - W.MAL.x, c.tz - W.MAL.z) < 1100;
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
  // 選取圈
  if (R.selTarget) { const p = R.selTarget(); if (p) { R.sel.visible = true; R.sel.position.set(p.x, p.y + 0.05, p.z); const k = p.r * (1 + Math.sin(R.t * 6) * 0.08); R.sel.scale.set(k, 1, k); R.sel.rotation.y += dt * 1.5; } else R.sel.visible = false; }
  else if (R.sel) R.sel.visible = false;
  amb.intensity += flash || 0;
  // 血條面向鏡頭
  R.bars.forEach(b => { if (b.parent) b.quaternion.copy(camera.quaternion); });
  // 特效
  for (let i = R.fx.length - 1; i >= 0; i--) { const f = R.fx[i]; f.t -= dt; if (f.upd) f.upd(dt, f); if (f.t <= 0) { scene.remove(f.o); R.fx.splice(i, 1); } }
  floatTexts(dt);
  // 開場畫面：面板蓋住下半部（手機）或右邊（桌機）→ 把畫面往上／往左挪，人物不會被擋住
  const cw = renderer.domElement.clientWidth, ch = renderer.domElement.clientHeight;
  if (R.shift) camera.setViewOffset(cw, ch, R.shift.x * cw, R.shift.y * ch, cw, ch); else if (camera.view && camera.view.enabled) camera.clearViewOffset();
  renderer.render(scene, camera);
};
R.bars = new Set();
R.fx = [];

// ---------------- 看板 sprite（人物、狗、貓）----------------
// sheet：{ canvas, total, fw, fh }，h＝世界高度，foot＝腳底在格子裡的高度比例
R.sprite = function (sheet, h, foot) {
  const tex = new T.CanvasTexture(sheet.canvas);
  tex.magFilter = T.NearestFilter; tex.minFilter = T.NearestFilter; tex.generateMipmaps = false; tex.colorSpace = T.SRGBColorSpace;
  const spr = new T.Sprite(new T.SpriteMaterial({ map: tex, alphaTest: 0.5, transparent: false }));
  spr.center.set(0.5, 1 - foot); spr.scale.set(h * sheet.fw / sheet.fh, h, 1);
  const g = new T.Group(); g.add(spr);
  const sh = new T.Mesh(new T.CircleGeometry(h * 0.18, 12), M.basic('#000', { transparent: true, opacity: 0.28, depthWrite: false }));
  sh.rotation.x = -Math.PI / 2; sh.position.y = 0.04; sh.scale.set(1.5, 1, 1); g.add(sh);
  const o = { g, spr, tex, sheet, frame: -1, flip: false };
  o.setFrame = (i, flip) => {
    if (o.frame === i && o.flip === flip) return; o.frame = i; o.flip = flip;
    tex.repeat.x = (flip ? -1 : 1) / sheet.total; tex.offset.x = (flip ? i + 1 : i) / sheet.total;
  };
  o.setFrame(0, false);
  o.dispose = () => { tex.dispose(); spr.material.dispose(); };
  return o;
};
// 世界方向 (dx,dz) 在畫面上是往左還是往右（sprite 面向右，往左就翻過來）
R.facingLeft = function (dx, dz) {
  const rx = Math.cos(R.cam.yaw), rz = -Math.sin(R.cam.yaw);   // 鏡頭的右方向
  return dx * rx + dz * rz < 0;
};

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
// 技能特效：順劈斬（一圈刀光）、褪色者劍氣（月牙飛出去）
R.spinFx = function (p, r) {
  const m = new T.Mesh(new T.RingGeometry(r * 0.2, r * 0.32, 24, 1, 0, Math.PI * 1.6), new T.MeshBasicMaterial({ color: '#bff6ff', transparent: true, opacity: 0.85, side: T.DoubleSide, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.set(p.x, p.y + 1.1, p.z); R.scene.add(m);
  R.fx.push({ o: m, t: 0.4, upd: (dt, f) => { const k = 1 - f.t / 0.4; m.scale.setScalar(1 + k * 3); m.rotation.z += dt * 18; m.material.opacity = 0.85 * (1 - k); } });
};
R.waveFx = function (a, b, hit) {
  const m = new T.Mesh(new T.TorusGeometry(1.1, 0.16, 4, 16, Math.PI), new T.MeshBasicMaterial({ color: '#ffe8a0', transparent: true, opacity: 0.95, depthWrite: false }));
  m.position.copy(a); R.scene.add(m);
  const dur = Math.max(0.15, a.distanceTo(b) / 30); let tt = 0;
  R.fx.push({ o: m, t: dur + 0.05, upd: (dt, f) => { tt += dt; const k = Math.min(1, tt / dur); m.position.lerpVectors(a, b, k); m.lookAt(b); m.rotateY(Math.PI / 2); if (k >= 1 && !f.done) { f.done = true; f.t = 0; if (hit) hit(); } } });
};
// 頭上冒一句話（狗狗說話、BOSS 登場）
R.say = function (obj, text, h = 2.6, dur = 2.6) {
  const lab = M.label(text, { h: 0.55, bg: 'rgba(255,255,255,.92)', color: '#13263a', stroke: '#ffffff', depthTest: false });
  lab.renderOrder = 30; lab.position.y = h; obj.add(lab);
  R.fx.push({ o: lab, t: dur, upd: () => {}, keep: true });
  setTimeout(() => { if (lab.parent) lab.parent.remove(lab); }, dur * 1000);
};
// 摸狗：愛心飄上去
R.hearts = function (p) {
  for (let i = 0; i < 6; i++) {
    const m = M.label('❤', { h: 0.6, color: '#ff5a8a', stroke: '#7a1030' }); m.position.set(p.x + (Math.random() - 0.5) * 1.2, p.y + 1.2 + Math.random() * 0.5, p.z + (Math.random() - 0.5) * 1.2);
    R.scene.add(m); const v = 1 + Math.random();
    R.fx.push({ o: m, t: 1.4 + Math.random() * 0.4, upd: (dt, f) => { m.position.y += v * dt; m.material.opacity = Math.min(1, f.t); } });
  }
};
// 海豚：三隻在船旁邊跳出水面
R.dolphins = function (p) {
  for (let i = 0; i < 3; i++) {
    const g = new T.Group(); M.box(g, 0.5, 0.5, 1.8, '#7f93a8', 0, 0, 0); M.box(g, 0.1, 0.5, 0.4, '#6f8398', 0, 0.4, 0.1); M.box(g, 0.6, 0.1, 0.3, '#6f8398', 0, 0, 0.95); M.box(g, 0.2, 0.2, 0.5, '#9fb0c0', 0, -0.05, -1.1);
    const a = Math.random() * 6.28, x0 = p.x + Math.cos(a) * 3 * i, z0 = p.z + Math.sin(a) * 3 * i, dir = Math.random() * 6.28;
    g.rotation.y = dir; R.scene.add(g); let t = -i * 0.5;
    R.fx.push({ o: g, t: 4.2, upd: dt => {
      t += dt; const k = ((t % 1.4) + 1.4) % 1.4 / 1.4, hop = Math.sin(k * Math.PI);
      g.visible = t > 0; g.position.set(x0 - Math.sin(dir) * t * 6, -0.8 + hop * 2.6, z0 - Math.cos(dir) * t * 6); g.rotation.x = (k - 0.5) * 1.6;
      if (k < 0.04 || k > 0.96) R.splash({ x: g.position.x, z: g.position.z });
    } });
  }
};
// 彩虹：雨停後出現在天邊
let rainbowG = null;
R.rainbow = function (a) {
  if (!rainbowG) {
    rainbowG = new T.Group();
    ['#ff4040', '#ff9a3a', '#ffe14a', '#4cd964', '#3fa8ff', '#8a5cf6'].forEach((c, i) => {
      const m = new T.Mesh(new T.TorusGeometry(160 - i * 5, 2.5, 4, 40, Math.PI), new T.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, fog: false, depthWrite: false }));
      rainbowG.add(m);
    });
    R.scene.add(rainbowG);
  }
  rainbowG.visible = a > 0.01;
  if (!rainbowG.visible) return;
  rainbowG.position.set(R.cam.tx - Math.sin(R.cam.yaw) * 280, -20, R.cam.tz - Math.cos(R.cam.yaw) * 280); rainbowG.rotation.y = R.cam.yaw;
  rainbowG.children.forEach(m => { m.material.opacity = 0.45 * a; });
};
// 投射物：從 a 飛到 b，到了呼叫 hit
// 第 18 輪：飛彈改用「星際貨運」的飛彈造型（蜂群／生化／鑽地／炸雞），彈道先垂直升空、再斜斜俯衝打目標，尾巴有煙
const MIS_TEX = {}, MIS_TRAIL = { s_bio: '#7cff4f', s_drill: '#ff9a3c', s_chick: '#ffd23f', s_swarm: '#dfe6ee', white: '#f2f2f2' };
function misTex(id) {
  if (MIS_TEX[id]) return MIS_TEX[id];
  const cv = document.createElement('canvas'); cv.width = 48; cv.height = 24; const c = cv.getContext('2d'); c.translate(24, 12); c.scale(2.6, 2.6);
  const F = (col, x, y, w, h) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
  if (id === 's_bio') { F('#05080a', -6, -2.5, 13, 5); F('#d6ffb8', -5, -1.5, 9, 3); F('#ff3b3b', -2, -1.5, 2, 3); F('#7cff4f', 4, -1.5, 3, 3); F('#3c8a2a', -6, -3.5, 3, 2); F('#3c8a2a', -6, 1.5, 3, 2); }
  else if (id === 's_drill') { F('#05080a', -7, -3, 13, 6); F('#8f9aa6', -6, -2, 8, 4); F('#ff9a3c', -6, -2, 2, 4); c.fillStyle = '#c9d2db'; c.beginPath(); c.moveTo(2, -3); c.lineTo(9, 0); c.lineTo(2, 3); c.fill(); F('#3b3f48', 4, -1, 1, 2); F('#55606c', -7, -4, 3, 2); F('#55606c', -7, 2, 3, 2); }
  else if (id === 's_chick') { F('#f4f0e6', -7, -1, 5, 2); F('#f4f0e6', -8, -2, 2, 1.5); F('#f4f0e6', -8, 0.5, 2, 1.5); c.fillStyle = '#05080a'; c.beginPath(); c.ellipse(1, 0, 5.5, 3.6, 0, 0, Math.PI * 2); c.fill(); c.fillStyle = '#c8792a'; c.beginPath(); c.ellipse(1, 0, 4.6, 2.8, 0, 0, Math.PI * 2); c.fill(); F('#f0b25a', -1, -2, 4, 1); }
  else { F('#05080a', -6.5, -2.5, 14, 5); F('#f4f6f8', -5.5, -1.6, 9, 3.2); F('#c8ccd2', -5.5, 0.6, 9, 1); F('#e8202a', 3.5, -1.6, 3.5, 3.2); F('#ff5a5a', 3.5, -1.6, 2, 1); F('#05080a', 7, -0.8, 1, 1.6); F('#c8ccd2', -6.5, -3.5, 3, 1.5); F('#c8ccd2', -6.5, 2, 3, 1.5); }   // 第 19 輪：白色彈身＋紅色彈頭
  const tx = new T.CanvasTexture(cv); tx.magFilter = T.NearestFilter; tx.minFilter = T.NearestFilter; tx.generateMipmaps = false; tx.colorSpace = T.SRGBColorSpace;
  return (MIS_TEX[id] = tx);
}
const pA = new T.Vector3(), pB = new T.Vector3();
function missileShot(a, b, mis, hit) {
  const id = mis || 'white', spr = new T.Sprite(new T.SpriteMaterial({ map: misTex(id), transparent: true, alphaTest: 0.5, depthWrite: true, fog: false }));   // 第 19 輪：alphaTest＋不吃霧＋畫在最上層，修正飛彈變透明
  spr.renderOrder = 20; spr.scale.set(2.2, 1.1, 1); spr.position.copy(a); R.scene.add(spr);
  const dist = a.distanceTo(b), H = 6 + dist * 0.18, apex = new T.Vector3(a.x + (b.x - a.x) * 0.06, a.y + H, a.z + (b.z - a.z) * 0.06);
  const dur = 0.5 + dist / 34, at = q => {   // 前 30% 垂直升空，之後斜斜俯衝
    if (q < 0.3) { const u = q / 0.3, e = 1 - (1 - u) * (1 - u); return new T.Vector3(a.x + (apex.x - a.x) * e, a.y + (apex.y - a.y) * e, a.z + (apex.z - a.z) * e); }
    const v = (q - 0.3) / 0.7, e = v * v * 0.6 + v * 0.4; return new T.Vector3(apex.x + (b.x - apex.x) * e, apex.y + (b.y - apex.y) * e, apex.z + (b.z - apex.z) * e);
  };
  let tt = 0, puffT = 0;
  R.fx.push({ o: spr, t: dur + 0.05, upd: (dt, f) => {
    tt += dt; const k = Math.min(1, tt / dur), p = at(k), q = at(Math.max(0, k - 0.02));
    spr.position.copy(p);
    pA.copy(q).project(camera); pB.copy(p).project(camera); if (pB.distanceToSquared(pA) > 1e-10) spr.material.rotation = Math.atan2(pB.y - pA.y, (pB.x - pA.x) * (camera.aspect || 1));   // 螢幕上的飛行方向
    puffT -= dt;
    if (puffT <= 0) { puffT = 0.035; const pf = new T.Sprite(new T.SpriteMaterial({ color: MIS_TRAIL[id] || '#dfe6ee', transparent: true, opacity: 0.6, depthWrite: false })); pf.scale.setScalar(0.45); pf.position.copy(q); R.scene.add(pf);
      R.fx.push({ o: pf, t: 0.5, upd: (d2, g) => { pf.material.opacity = Math.max(0, g.t / 0.5) * 0.6; pf.scale.setScalar(0.45 + (0.5 - g.t) * 1.2); if (g.t <= d2) pf.material.dispose(); } }); }
    if (k >= 1 && !f.done) { f.done = true; f.t = 0; spr.visible = false; setTimeout(() => spr.material.dispose(), 500); if (hit) hit(); }
  } });
}
// 投射物：從 a 飛到 b，到了呼叫 hit（mis＝飛彈造型，只有 missile 用）
R.shot = function (a, b, kind, hit, mis) {
  if (kind === 'missile') { missileShot(a, b, mis, hit); return; }
  const col = { cannon: '#222', harpoon: '#c8ccd2' }[kind] || '#fff';
  const m = kind === 'harpoon' ? M.box(null, 0.08, 0.08, 1.6, col) : M.add(null, new T.IcosahedronGeometry(0.3, 0), col);
  m.position.copy(a); R.scene.add(m);
  const dist = a.distanceTo(b), dur = Math.max(0.15, dist / 60);
  let tt = 0;
  R.fx.push({ o: m, t: dur + 0.05, upd: (dt, f) => {
    tt += dt; const k = Math.min(1, tt / dur);
    m.position.lerpVectors(a, b, k); m.position.y += Math.sin(k * Math.PI) * (kind === 'cannon' ? dist * 0.12 : 1);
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
    let o = h.object;
    if (o.isSprite && !o.userData.pick && !(o.parent && o.parent.userData.pick)) continue; while (o && !o.userData.pick) o = o.parent;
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

R.pickGround = function (cx, cy, isl) {
  const rc = renderer.domElement.getBoundingClientRect();
  v2.set((cx - rc.left) / rc.width * 2 - 1, -(cy - rc.top) / rc.height * 2 + 1);
  ray.setFromCamera(v2, camera);
  const r = ray.ray, y = W.GRASS_Y; if (r.direction.y > -0.005) return null;
  const t = (y - r.origin.y) / r.direction.y; return r.origin.clone().addScaledVector(r.direction, t);
};
// ---------------- 鏡頭操作：拖曳轉、雙指／滾輪縮放、點一下 ----------------
function controls(el) {
  const ptrs = new Map(); let pinch = 0, multi = false;
  let drag = false;
  el.addEventListener('pointerdown', e => {
    el.setPointerCapture(e.pointerId);
    if (ptrs.size === 0 && R.dragTest && R.dragTest(e.clientX, e.clientY)) drag = true;
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false });
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); multi = true; }
    if (ptrs.size === 1) multi = false;
  });
  el.addEventListener('pointermove', e => {
    const p = ptrs.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (Math.hypot(p.x - p.sx, p.y - p.sy) > 9) p.moved = true;
    if (drag && ptrs.size === 1) { if (R.dragMove) R.dragMove(e.clientX, e.clientY); return; }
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
    if (drag) { drag = ptrs.size > 0; if (p.moved) return; }
    if (!p.moved && !multi && ptrs.size === 0 && R.onTap) R.onTap(e.clientX, e.clientY);
    if (ptrs.size < 2) pinch = 0;
  };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', e => { ptrs.delete(e.pointerId); });
  el.addEventListener('wheel', e => { e.preventDefault(); R.cam.dist = Math.max(R.minDist || 7, Math.min(80, R.cam.dist * (1 + e.deltaY * 0.001))); }, { passive: false });
  el.addEventListener('contextmenu', e => e.preventDefault());
}
})();
