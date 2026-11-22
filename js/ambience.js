// 可見的海天背景動畫，沒有戰鬥、碰撞或掉落。
(function () {
const G = window.G, T = THREE;
const TAU = Math.PI * 2;
const cameraPoint = new T.Vector3();

function pixelTexture(w, h, paint) {
  const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d'); paint(ctx);
  const texture = new T.CanvasTexture(canvas);
  texture.magFilter = texture.minFilter = T.NearestFilter;
  texture.generateMipmaps = false; texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

function shape(ctx, start, curves) {
  ctx.beginPath(); ctx.moveTo(...start);
  for (const c of curves) {
    if (c.length === 2) ctx.lineTo(...c);
    else ctx.quadraticCurveTo(...c);
  }
  ctx.closePath(); ctx.fill();
}

function shadowTexture(kind, phase) {
  const sway = [0, 5, 0, -5][phase];
  return pixelTexture(160, 78, ctx => {
    ctx.fillStyle = '#153348';
    if (kind === 'whale') {
      shape(ctx, [12, 39], [[4, 24+sway], [27, 32+sway, 35, 36], [55, 15, 98, 19], [147, 16, 153, 36],
        [159, 46, 135, 54], [94, 63, 44, 45], [25, 45, 6, 54+sway]]);
      shape(ctx, [76, 28], [[54, 17, 49, 9], [79, 11, 103, 26]]);
      shape(ctx, [86, 48], [[69, 62, 58, 68], [86, 69, 109, 50]]);
    } else if (kind === 'squid') {
      shape(ctx, [151, 39], [[130, 19, 102, 25], [88, 19, 81, 12], [80, 30, 62, 29],
        [56, 39, 64, 48], [81, 48, 79, 62], [94, 50, 110, 53], [138, 53, 151, 39]]);
      ctx.strokeStyle = '#153348'; ctx.lineCap = 'round';
      for (let i = 0; i < 8; i++) {
        const y = 26 + i * 3.8, curl = Math.sin(phase * Math.PI / 2 + i * 0.8) * 7;
        ctx.lineWidth = i === 0 || i === 7 ? 3.3 : 4.4;
        ctx.beginPath(); ctx.moveTo(74, 34 + i * 1.8);
        ctx.bezierCurveTo(53, y + curl, 37, y - curl * 0.6, i % 2 === 0 ? 8 : 24, y + curl); ctx.stroke();
      }
    } else {
      ctx.beginPath(); ctx.ellipse(79, 39, 41, 25, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(134, 39, 16, 10, 0, 0, TAU); ctx.fill();
      shape(ctx, [104, 30], [[139, 34], [137, 44], [104, 50]]);
      shape(ctx, [40, 33], [[16, 39], [41, 45]]);
      for (const side of [-1, 1]) {
        const y = 39 + side * 17;
        shape(ctx, [95, y], [[106, y + side * (6 + sway), 113, y + side * 19],
          [96, y + side * 20, 73, y + side * 5], [80, y]]);
        shape(ctx, [57, y], [[48, y + side * (8 - sway), 29, y + side * 14],
          [29, y + side * 4, 46, y - side * 3], [57, y]]);
      }
    }
  });
}

function giantShadows(scene) {
  const length = (G.M.HULL.stern - G.M.HULL.bow) * 10;
  const types = [
    { name: 'whale', width: 34 },
    { name: 'squid', width: 46 },
    { name: 'turtle', width: 68 },
  ].map(({name, width}) => ({
    name, width, textures: Array.from({ length: 4 }, (_, i) => shadowTexture(name, i)),
  }));
  const group = new T.Group(); group.name = 'undersea-giant'; group.visible = false;
  const material = new T.MeshBasicMaterial({ map: types[0].textures[0], transparent: true, depthWrite: false, opacity: 0 });
  const body = new T.Mesh(new T.PlaneGeometry(length, 1), material);
  body.rotation.x = -Math.PI / 2; body.renderOrder = 1;
  group.add(body); scene.add(group);
  return { group, body, length, types, next: 12, index: 0, run: null };
}

function moveGiant(state, camera, dt, time) {
  if (!state.run && time >= state.next) {
    const side = state.index % 2 ? -1 : 1, cs = Math.cos(camera.yaw), sn = Math.sin(camera.yaw);
    const x = camera.tx - sn * 25, z = camera.tz - cs * 25;
    if (G.W.islandAt(x, z, 12)) { state.next = time + 7; return; }
    const type = state.types[state.index++ % state.types.length];
    state.run = { type, x, z, dx: cs * side, dz: -sn * side, elapsed: 0 };
    state.body.scale.y = type.width;
    state.group.rotation.y = -Math.atan2(-sn * side, cs * side);
    state.group.userData.kind = type.name;
    state.group.visible = true;
  }
  const r = state.run;
  if (!r) return;
  r.elapsed += dt;
  const p = r.elapsed / 19;
  if (p >= 1 || Math.hypot(r.x - camera.tx, r.z - camera.tz) > 115) {
    state.run = null; state.group.visible = false; state.next = time + 24 + Math.random() * 22; return;
  }
  const d = (p - 0.5) * (state.length + 110);
  state.group.position.set(r.x + r.dx * d, -2.15 + Math.sin(r.elapsed * 0.8) * 0.14, r.z + r.dz * d);
  state.body.material.map = r.type.textures[Math.floor(r.elapsed * 3) % 4];
  state.body.material.opacity = Math.min(0.88, p * 6, (1 - p) * 6);
}

function gulls(scene) {
  const textures = [0, 1, 2].map(frame => pixelTexture(24, 12, ctx => {
    const lift = [2, 5, 8][frame];
    ctx.fillStyle = '#566b8a';
    shape(ctx, [0, lift+1], [[7, lift], [11, 6], [15, 6], [21, lift], [24, lift+1], [16, 8], [11, 9], [6, 8]]);
    ctx.fillStyle = '#f0f5fb';
    shape(ctx, [0, lift], [[7, lift-1], [12, 5], [17, lift+1], [24, lift], [16, 7], [11, 8], [6, 7]]);
  }));
  const group = new T.Group(); group.name = 'sky-gulls';
  for (let i = 0; i < 6; i++) {
    const bird = new T.Sprite(new T.SpriteMaterial({ map: textures[0], transparent: true, depthWrite: false }));
    const size = 1.95 + (i % 3) * 0.35;
    bird.scale.set(size, size * 0.5, 1); group.add(bird);
  }
  scene.add(group);
  return { group, textures };
}

function flyGulls(state, c, time, night) {
  state.group.children.forEach((bird, i) => {
    const a = time * (0.17 + (i % 3) * 0.028) + i * 1.23;
    bird.position.set(c.tx + Math.cos(a) * (21 + i * 5), 6.8 + (i % 3) * 4.6 + Math.sin(a * 2 + i) * 3, c.tz + Math.sin(a) * (21 + i * 5));
    bird.material.map = state.textures[[0, 1, 2, 1][Math.floor(time * 7 + i) % 4]];
    bird.material.rotation = Math.sin(a + c.yaw) * 0.14;
    bird.material.opacity = 0.93 - night * 0.60;
  });
}

const SHOWER_SECONDS = 10;
const METEORS = 17;
function shootingStars(scene) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(METEORS * 6), 3).setUsage(T.DynamicDrawUsage));
  const rgba = new Float32Array(METEORS * 8);
  g.setAttribute('color', new T.BufferAttribute(rgba, 4).setUsage(T.DynamicDrawUsage));
  const m = new T.LineSegments(g, new T.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, fog: false, blending: T.AdditiveBlending }));
  m.name = 'sky-meteor-shower'; m.frustumCulled = false; m.visible = false; m.renderOrder = -1;
  scene.add(m);
  return { mesh: m, start: null, next: 54 };
}

function meteorShower(state, view, time, night) {
  if (state.start == null) {
    if (time < state.next || night < 0.55) return;
    state.start = time; state.mesh.visible = true;
  }
  const age = time - state.start;
  if (age >= SHOWER_SECONDS) {
    state.mesh.visible = false; state.start = null; state.next = time + 75 + Math.random() * 95; return;
  }
  const mesh = state.mesh, p = mesh.geometry.attributes.position, c = mesh.geometry.attributes.color;
  const distance = 440, h = Math.tan(T.MathUtils.degToRad(view.fov / 2)) * distance, w = h * view.aspect;
  for (let i = 0; i < METEORS; i++) {
    const life = (age - i * 0.53) / 1.12, k = Math.max(0, Math.min(1, life));
    const x = ((i * 8 % METEORS) / (METEORS - 1) * 1.72 - 0.86) * w + h * k * 0.25;
    const y = h * (0.94 - k * 0.37 - (i % 4) * 0.037);
    cameraPoint.set(x - h * 0.115, y + h * 0.165, -distance).applyQuaternion(view.quaternion).add(view.position);
    p.setXYZ(i * 2, cameraPoint.x, cameraPoint.y, cameraPoint.z);
    cameraPoint.set(x, y, -distance).applyQuaternion(view.quaternion).add(view.position);
    p.setXYZ(i * 2 + 1, cameraPoint.x, cameraPoint.y, cameraPoint.z);
    c.setXYZW(i * 2, .32, .43, .95, 0);
    c.setXYZW(i * 2 + 1, .82, .90, 1, Math.sin(k * Math.PI) * 0.88);
  }
  p.needsUpdate = true; c.needsUpdate = true;
}

G.Ambience = {
  create(scene) { return { giants: giantShadows(scene), birds: gulls(scene), meteors: shootingStars(scene) }; },
  tick(state, camera, view, dt, time, night) {
    moveGiant(state.giants, camera, dt, time);
    flyGulls(state.birds, camera, time, night);
    meteorShower(state.meteors, view, time, night);
  },
};
})();
