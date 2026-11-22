// three.js 畫面：天空、日夜、天氣、海浪、群島載入、鏡頭操作、點選
window.G = window.G || {};
(function () {
const G = window.G, D = G.D, W = G.W, M = G.M, T = THREE;
const R = G.R = { cam: { yaw: 0.5, pitch: 0.62, dist: 26, tx: 0, ty: 0, tz: 0 }, picks: new Set(), t: 0, night: 0 };
let renderer, scene, camera, hemi, sun, amb, water, wBase, sunMesh, moonMesh, stars, rain, snow, petals, aurora, seabed, clouds, fishSchool, sailGuide, ambience;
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
  sailGuide = makeSailGuide(); scene.add(sailGuide);
  // 太陽、月亮、星星（不受霧影響）
  sunMesh = new T.Mesh(new T.SphereGeometry(14, 12, 8), new T.MeshBasicMaterial({ color: '#fff3c4', fog: false }));
  moonMesh = new T.Mesh(new T.SphereGeometry(9, 12, 8), new T.MeshBasicMaterial({ color: '#e8eef8', fog: false }));
  scene.add(sunMesh, moonMesh);
  const sp = []; const SR = G.rng(99);
  for (let i = 0; i < 500; i++) { const a = SR() * Math.PI * 2, e = 0.08 + SR() * 1.4; sp.push(Math.cos(a) * Math.cos(e) * 480, Math.sin(e) * 480, Math.sin(a) * Math.cos(e) * 480); }
  const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.Float32BufferAttribute(sp, 3));
  stars = new T.Points(sg, new T.PointsMaterial({ color: '#ffffff', size: 2.2, sizeAttenuation: false, fog: false, transparent: true, opacity: 0 }));
  scene.add(stars);
  // 平面半透明像素雲，貼圖自動面向鏡頭。
  clouds = new T.Group(); clouds.name = 'sky-clouds'; scene.add(clouds);
  const CR = G.rng(5), cloudTextures = M.pixelTextures('clouds');
  for (let i = 0; i < 26; i++) {
    const map = cloudTextures[i % cloudTextures.length];
    const c = new T.Sprite(new T.SpriteMaterial({ map, transparent: true, opacity: 0.58, depthWrite: false }));
    const width = 56 + CR() * 49;
    c.scale.set(width, width * G.CLOUD_ASPECTS[i % cloudTextures.length], 1);
    c.userData.o = { x: CR() * 900 - 450, z: CR() * 900 - 450, speed: 1.8 + CR() * 1.6 };
    c.position.y = 52 + CR() * 35;
    clouds.add(c);
  }
  fishSchool = makeFishSchool();
  scene.add(fishSchool.group);
  ambience = G.Ambience.create(scene);
  // 雨、雪
  const rp = new Float32Array(1100 * 6);
  for (let i = 0; i < 1100; i++) { const x = Math.random() * 140 - 70, y = Math.random() * 70, z = Math.random() * 140 - 70; rp.set([x, y, z, x + 0.3, y + 1.4, z], i * 6); }
  const rg = new T.BufferGeometry(); rg.setAttribute('position', new T.BufferAttribute(rp, 3));
  rain = new T.LineSegments(rg, new T.LineBasicMaterial({ color: '#c8dcf0', transparent: true, opacity: 0.55 })); rain.visible = false; rain.frustumCulled = false; scene.add(rain);
  snow = fallingWeather(1750, '#ffffff', 0.28);
  petals = fallingWeather(680, '#ff88ba', 0.54, petalTexture());
  aurora = auroraSky();
  snow.name = 'snow'; petals.name = 'blossom'; aurora.name = 'aurora';
  scene.add(snow, petals, aurora);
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
function fallingWeather(count, color, size, map = null) {
  const p = new Float32Array(count * 3);
  for (let i = 0; i < p.length; i += 3) p.set([Math.random() * 100 - 50, Math.random() * 40 - 2, Math.random() * 100 - 50], i);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3));
  const effect = new T.Points(g, new T.PointsMaterial({ map, color, size, transparent: true, opacity: 0.9, depthWrite: false, alphaTest: 0.2 }));
  effect.visible = false; effect.frustumCulled = false;
  return effect;
}
function petalTexture() {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 8;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(2, 2, 5, 3); ctx.fillRect(3, 1, 2, 1); ctx.fillRect(3, 5, 3, 1); ctx.fillRect(3, 6, 1, 1);
  ctx.fillStyle = '#ffb9d9'; ctx.fillRect(2, 4, 4, 1);
  const tex = new T.CanvasTexture(canvas);
  tex.magFilter = tex.minFilter = T.NearestFilter; tex.generateMipmaps = false; tex.colorSpace = T.SRGBColorSpace;
  return tex;
}
function auroraSky() {
  const mat = new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    uniforms: { time: { value: 0 }, opacity: { value: 0 } },
    vertexShader: `
      varying vec2 uvSky;
      void main() { uvSky = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      varying vec2 uvSky;
      uniform float time;
      uniform float opacity;
      float curtain(float center, float width, float folds) {
        float d = (uvSky.y - center) / width;
        return exp(-abs(d) * 2.4) * (0.58 + 0.42 * folds);
      }
      void main() {
        float x = uvSky.x, y = uvSky.y, t = time * 0.28;
        float bend = sin(x * 8.0 + t) * 0.16 + sin(x * 17.0 - t) * 0.065;
        float folds = 0.5 + 0.5 * sin(x * 155.0 + sin(x * 17.0 + t) * 3.0 - t);
        float a = curtain(0.55 + bend, 0.30, folds);
        float b = curtain(0.30 - bend * 0.55, 0.18, folds);
        float fade = smoothstep(0.0, 0.16, x) * (1.0 - smoothstep(0.84, 1.0, x))
          * smoothstep(0.0, 0.17, y) * (1.0 - smoothstep(0.81, 1.0, y));
        vec3 color = mix(vec3(0.46, 0.17, 1.0), vec3(1.0, 0.22, 0.87), clamp(y + sin(x * 8.0 + t) * 0.20, 0.0, 1.0));
        gl_FragColor = vec4(color, clamp((a + b * 0.55) * fade * opacity, 0.0, 0.85));
      }`,
  });
  const mesh = new T.Mesh(new T.PlaneGeometry(1, 1), mat);
  mesh.visible = false; mesh.frustumCulled = false; mesh.renderOrder = -1;
  return mesh;
}
function driftWeather(effect, cameraPos, dt, time, blossom) {
  effect.position.set(cameraPos.tx, 0, cameraPos.tz);
  const pos = effect.geometry.attributes.position, a = pos.array;
  for (let i = 0; i < a.length; i += 3) {
    const sway = Math.sin(time * (blossom ? 2 : 1) + i);
    a[i] += dt * (blossom ? 2 + sway * 1.6 : sway * 0.75);
    a[i + 1] -= dt * (blossom ? 2.2 + (i % 13) * 0.09 : 3.2 + (i % 10) * 0.12);
    if (a[i + 1] < -2) a[i + 1] += 40;
    if (a[i] > 50) a[i] -= 100;
    if (a[i] < -50) a[i] += 100;
  }
  pos.needsUpdate = true;
}
function makeFishSchool() {
  // 小魚只有身體與三格尾擺，以像素貼圖繪製。
  const textures = [false, true].map(left => [-1, 0, 1].map(tail => {
    const canvas = document.createElement('canvas'); canvas.width = 14; canvas.height = 8;
    const ctx = canvas.getContext('2d');
    if (left) { ctx.translate(14, 0); ctx.scale(-1, 1); }
    ctx.fillStyle = '#62cfd3'; ctx.fillRect(1, 2 + tail, 2, 4); ctx.fillRect(3, 3, 2, 2);
    ctx.fillStyle = '#cef7e3'; ctx.fillRect(5, 2, 6, 4); ctx.fillRect(6, 1, 3, 1); ctx.fillRect(11, 3, 2, 2);
    ctx.fillStyle = '#7cc9d7'; ctx.fillRect(5, 5, 6, 1); ctx.fillRect(7, 6, 3, 1);
    ctx.fillStyle = '#27596f'; ctx.fillRect(10, 3, 1, 1);
    const tex = new T.CanvasTexture(canvas);
    tex.magFilter = tex.minFilter = T.NearestFilter;
    tex.generateMipmaps = false; tex.colorSpace = T.SRGBColorSpace;
    return tex;
  }));
  const group = new T.Group(); group.name = 'underwater-fish-school'; group.visible = false;
  const material = new T.SpriteMaterial({ map: textures[0][0], transparent: true, depthWrite: false, opacity: 0 });
  for (let i = 0; i < 11; i++) {
    const fish = new T.Sprite(material.clone()), size = 1.15 + (i % 4) * 0.14;
    fish.scale.set(size, size * 8 / 14, 1); fish.renderOrder = 1;
    group.add(fish);
  }
  material.dispose();
  return { group, textures, next: 5, run: null };
}
function swimFish(dt) {
  const s = fishSchool, c = R.cam;
  if (!s.run && R.t >= s.next) {
    const cos = Math.cos(c.yaw), sin = Math.sin(c.yaw), side = Math.random() < 0.5 ? -1 : 1;
    for (const ahead of [9, 16, -6]) {
      const x = c.tx - sin * ahead, z = c.tz - cos * ahead;
      const dx = cos * side, dz = -sin * side;
      if ([-16, -8, 0, 8, 16].some(d => W.islandAt(x + dx * d, z + dz * d, 7))) continue;
      s.run = { x, z, dx, dz, side, time: 0, duration: 7 + Math.random() * 3 };
      s.group.visible = true;
      break;
    }
    if (!s.run) s.next = R.t + 3;
  }
  const a = s.run;
  if (!a) return;
  a.time += dt;
  const p = a.time / a.duration;
  if (p >= 1 || Math.hypot(a.x - c.tx, a.z - c.tz) > 52) {
    s.group.visible = false; s.run = null; s.next = R.t + 13 + Math.random() * 15;
    return;
  }
  s.group.children.forEach((fish, i) => {
    const along = -15 + 30 * p - Math.floor(i / 3) * 1.25;
    const across = (i % 3 - 1) * 1.35 + Math.sin(a.time * 2.5 + i) * 0.34;
    const x = a.x + a.dx * along - a.dz * across, z = a.z + a.dz * along + a.dx * across;
    const y = W.wave(x, z, R.t) - (0.95 + (i % 4) * 0.24) + Math.sin(a.time * 3 + i) * 0.14;
    fish.position.set(x, y, z);
    fish.material.map = s.textures[a.side < 0 ? 1 : 0][Math.floor(a.time * 10 + i) % 3];
    fish.material.opacity = Math.min(1, p * 6, (1 - p) * 6);
  });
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
  rain.visible = wk === 'rain' || nearStorm > 0.3;
  snow.visible = wk === 'snow' && nearStorm < 0.3;
  petals.visible = wk === 'blossom' && nearStorm < 0.3;
  aurora.visible = wk === 'aurora' && R.night > 0.35 && nearStorm < 0.3;
  aurora.material.uniforms.opacity.value = R.night * 0.9;
  cA.set(st > 0.5 ? '#b5bfcc' : '#ffffff').lerp(cB.set('#7886b7'), R.night * 0.65);
  clouds.children.forEach((c, i) => {
    c.visible = i < (st < 0.3 ? 8 : 26);
    c.material.color.copy(cA);
    c.material.opacity = 0.62 - R.night * 0.32 - st * 0.08;
  });
  W.waveAmp = 1 + st * 0.9;
  stars.position.set(c.tx, 0, c.tz);
  seabed.visible = Math.hypot(c.tx - W.MAL.x, c.tz - W.MAL.z) < 1100;
};

// 大地圖航行指引：只畫鏡頭附近的一段，沿海浪起伏。
const SAIL_GUIDE_STEPS = 48;
function makeSailGuide() {
  const geometry = new T.BufferGeometry(), indices = [];
  const positions = new T.BufferAttribute(new Float32Array((SAIL_GUIDE_STEPS + 1) * 6), 3);
  positions.setUsage(T.DynamicDrawUsage); geometry.setAttribute('position', positions);
  const colors = [], tint = new T.Color('#66ff9c');
  for (let i = 0; i <= SAIL_GUIDE_STEPS; i++) {
    const t = i / SAIL_GUIDE_STEPS, a = Math.min(1, t * 12, (1 - t) * 5);
    colors.push(tint.r, tint.g, tint.b, a, tint.r, tint.g, tint.b, a);
    if (i < SAIL_GUIDE_STEPS) { const k = i * 2; indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 4)); geometry.setIndex(indices);
  const mesh = new T.Mesh(geometry, new T.MeshBasicMaterial({
    side: T.DoubleSide, vertexColors: true, transparent: true, opacity: 0.50, depthWrite: false,
  }));
  mesh.name = 'map-sailing-guide'; mesh.visible = false; mesh.frustumCulled = false; mesh.renderOrder = 3;
  return mesh;
}
function updateSailGuide(t) {
  const S = G.game?.S, dest = G.RT?.boat.dest;
  sailGuide.visible = false;
  if (!S?.created || S.land != null || !dest?.fromMap) return;
  const boat = S.boat, dx = dest.x - boat.x, dz = dest.z - boat.z, distance = Math.hypot(dx, dz);
  const start = 4.5, end = Math.min(145, distance);
  if (end < start + 1) return;
  const ux = dx / distance, uz = dz / distance, half = 0.46, p = sailGuide.geometry.attributes.position;
  for (let i = 0; i <= SAIL_GUIDE_STEPS; i++) {
    const d = start + (end - start) * i / SAIL_GUIDE_STEPS, x = boat.x + ux * d, z = boat.z + uz * d;
    const x0 = x - uz * half, z0 = z + ux * half, x1 = x + uz * half, z1 = z - ux * half;
    p.setXYZ(i * 2, x0, W.wave(x0, z0, t) + 0.22, z0);
    p.setXYZ(i * 2 + 1, x1, W.wave(x1, z1, t) + 0.22, z1);
  }
  p.needsUpdate = true; sailGuide.visible = true;
}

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
  updateSailGuide(t);
  // 雲
  clouds.children.forEach(cl => {
    const o = cl.userData.o; o.x += dt * o.speed;
    const wrap = v => ((v % 900) + 900) % 900 - 450;
    cl.position.x = c.tx + wrap(o.x - c.tx); cl.position.z = c.tz + wrap(o.z - c.tz);
  });
  swimFish(dt);
  G.Ambience.tick(ambience, c, camera, dt, t, R.night);
  // 雨雪
  if (rain.visible) {
    rain.position.set(c.tx, 0, c.tz);
    const a = rain.geometry.attributes.position.array;
    for (let i = 0; i < a.length; i += 6) { a[i + 1] -= dt * 55; a[i + 4] -= dt * 55; if (a[i + 1] < -1) { a[i + 1] += 70; a[i + 4] += 70; } }
    rain.geometry.attributes.position.needsUpdate = true;
  }
  if (snow.visible) driftWeather(snow, c, dt, t, false);
  if (petals.visible) driftWeather(petals, c, dt, t, true);
  if (aurora.visible) {
    const distance = 430, halfHeight = Math.tan(T.MathUtils.degToRad(camera.fov / 2)) * distance;
    aurora.quaternion.copy(camera.quaternion);
    aurora.position.set(0, halfHeight * 0.67, -distance).applyQuaternion(camera.quaternion).add(camera.position);
    aurora.scale.set(2.05 * halfHeight * camera.aspect, 0.54 * halfHeight, 1);
    aurora.material.uniforms.time.value = t;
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
const pA = new T.Vector3(), pB = new T.Vector3();
function missileEffect(id, p, w, h, ttl) {
  const o = new T.Sprite(new T.SpriteMaterial({
    map: M.pixelTextures(id)[0], transparent: true, alphaTest: 0.12, depthWrite: false, fog: false,
  }));
  o.renderOrder = id === 'smoke' ? 18 : 20; o.scale.set(w, h, 1); o.position.copy(p);
  R.scene.add(o);
  if (ttl) R.fx.push({ o, t: ttl, upd: (dt, f) => {
    const age = 1 - Math.max(0, f.t) / ttl;
    o.material.opacity = 1 - age;
    o.scale.set(w * (1 + age), h * (1 + age), 1);
    if (f.t <= 0) o.material.dispose();
  } });
  return o;
}
function missileFlight(id, from, w, h, dur, sample, done) {
  const o = missileEffect(id, from, w, h), prev = from.clone();
  let elapsed = 0, puffT = 0;
  R.fx.push({ o, t: dur + 0.1, upd: (dt, f) => {
    elapsed += dt;
    const k = Math.min(1, elapsed / dur), p = sample(k);
    pA.copy(prev).project(camera); pB.copy(p).project(camera);
    if (pB.distanceToSquared(pA) > 1e-10) o.material.rotation = Math.atan2(pB.y - pA.y, (pB.x - pA.x) * camera.aspect);
    o.position.copy(p);
    puffT -= dt;
    if (puffT <= 0) {
      puffT = 0.045;
      missileEffect('smoke', prev, h * 0.8, h * 0.65, 0.42);
    }
    prev.copy(p);
    if (k >= 1) {
      f.t = 0; o.material.dispose();
      if (done) done(p);
    }
  } });
}
function missileShot(a, b, hit) {
  const dist = a.distanceTo(b), H = 6 + dist * 0.18;
  const apex = a.clone().lerp(b, 0.06); apex.y = a.y + H;
  missileFlight('missile', a, 3.4, 1.35, 0.5 + dist / 34, k => {
    if (k < 0.3) return a.clone().lerp(apex, 1 - (1 - k / 0.3) ** 2);
    const v = (k - 0.3) / 0.7;
    return apex.clone().lerp(b, v * v * 0.6 + v * 0.4);
  }, hit);
}
R.clusterShot = function (from, fallback, locate, hit) {
  const apex = from.clone(); apex.y += 16;
  missileFlight('carrier', from, 4.4, 1.7, 0.65, k => from.clone().lerp(apex, k * k), () => {
    missileEffect('missileBurst', apex, 5, 5, 0.42);
    for (let i = 0; i < 5; i++) {
      const a = i * 2 * Math.PI / 5, arc = new T.Vector3(Math.cos(a) * 9, 3 + i * 0.45, Math.sin(a) * 9);
      let target = locate(i) || fallback;
      const duration = 0.75 + Math.min(1.5, apex.distanceTo(target) / 45) + i * 0.045;
      missileFlight('submissile', apex, 2, 0.8, duration, k => {
        target = locate(i) || target;
        return apex.clone().lerp(target, k * k).addScaledVector(arc, Math.sin(Math.PI * k));
      }, p => hit(i, p));
    }
  });
};
// 投射物：從 a 飛到 b，到了呼叫 hit。
R.shot = function (a, b, kind, hit) {
  if (kind === 'missile') { missileShot(a, b, hit); return; }
  let m;
  if (kind === 'harpoon') {
    m = new T.Group();
    M.box(m, 0.24, 0.24, 1.6, M.basic('#ffe23d'), 0, 0, -0.13);
    const tip = M.add(m, new T.ConeGeometry(0.25, 0.4, 4), M.basic('#fff387'), 0, 0, 0.76);
    tip.rotation.x = Math.PI / 2;
  } else {
    m = M.add(null, new T.IcosahedronGeometry(0.6, 0), M.basic('#ff8424'));
  }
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
