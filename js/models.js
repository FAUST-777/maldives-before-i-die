// 3D 模型：全部用方塊／基本幾何拼，不用外部素材
//   方向慣例：模型的「前方」是本地 -z（船頭、角色臉、怪物頭都朝 -z）
window.G = window.G || {};
(function () {
const G = window.G, D = G.D, T = THREE;
const geoC = new Map(), matC = new Map();
const cache = (k, f) => { let g = geoC.get(k); if (!g) { g = f(); geoC.set(k, g); } return g; };
const bgeo = (w, h, d) => cache(`b${w},${h},${d}`, () => new T.BoxGeometry(w, h, d));
const cgeo = (rt, rb, h, s = 8) => cache(`c${rt},${rb},${h},${s}`, () => new T.CylinderGeometry(rt, rb, h, s));
const sgeo = (r, d = 0) => cache(`s${r},${d}`, () => new T.IcosahedronGeometry(r, d));
const dgeo = r => cache(`d${r}`, () => new T.DodecahedronGeometry(r, 0));
const mat = (c, o) => {
  const k = c + (o ? JSON.stringify(o) : '');
  let m = matC.get(k);
  if (!m) { m = new T.MeshLambertMaterial(Object.assign({ color: c, flatShading: true }, o || {})); matC.set(k, m); }
  return m;
};
const basic = (c, o) => { const k = 'B' + c + JSON.stringify(o || {}); let m = matC.get(k); if (!m) { m = new T.MeshBasicMaterial(Object.assign({ color: c }, o || {})); matC.set(k, m); } return m; };
function add(p, geo, c, x = 0, y = 0, z = 0) { const m = new T.Mesh(geo, typeof c === 'string' || typeof c === 'number' ? mat(c) : c); m.position.set(x, y, z); if (p) p.add(m); return m; }
const box = (p, w, h, d, c, x, y, z) => add(p, bgeo(w, h, d), c, x, y, z);
const cyl = (p, rt, rb, h, c, x, y, z, s) => add(p, cgeo(rt, rb, h, s), c, x, y, z);
const M = G.M = { mat, basic, box, cyl, bgeo, cgeo, add };

// ---------------- 文字標籤（CanvasTexture）----------------
M.label = function (text, opt = {}) {
  const fs = 48, cv = document.createElement('canvas'), cx = cv.getContext('2d');
  cx.font = `900 ${fs}px system-ui, sans-serif`;
  const w = Math.ceil(cx.measureText(text).width) + 28; cv.width = w; cv.height = fs + 24;
  cx.font = `900 ${fs}px system-ui, sans-serif`; cx.textAlign = 'center'; cx.textBaseline = 'middle';
  if (opt.bg) { cx.fillStyle = opt.bg; cx.beginPath(); cx.roundRect(0, 0, w, cv.height, 18); cx.fill(); }
  cx.lineWidth = 8; cx.strokeStyle = opt.stroke || '#000'; cx.strokeText(text, w / 2, cv.height / 2 + 2);
  cx.fillStyle = opt.color || '#fff'; cx.fillText(text, w / 2, cv.height / 2 + 2);
  const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace;
  const sp = new T.Sprite(new T.SpriteMaterial({ map: tex, depthTest: opt.depthTest !== false, fog: false, transparent: true }));
  const h = opt.h || 1; sp.scale.set(h * w / cv.height, h, 1);
  return sp;
};

// ---------------- 血條 ----------------
M.bar = function (w = 1.6, col = '#ff4d4d') {
  const g = new T.Group();
  const bg = new T.Mesh(bgeo(w + 0.08, 0.2, 0.01), basic('#111', { depthTest: false, transparent: true }));
  const fg = new T.Mesh(bgeo(w, 0.14, 0.01), basic(col, { depthTest: false, transparent: true }));
  bg.renderOrder = 10; fg.renderOrder = 11; fg.position.z = 0.01;
  g.add(bg, fg); g.userData.w = w;
  g.set = f => { f = Math.max(0, Math.min(1, f)); fg.scale.x = Math.max(0.001, f); fg.position.x = -w * (1 - f) / 2; };
  return g;
};

// ---------------- 船（7 個部位 × 5 款外觀，參考天空裂洞物語的飛空艇紙娃娃）----------------
let hullShape = null;
function boatShape() {
  if (hullShape) return hullShape;
  const s = new T.Shape();
  s.moveTo(-1.6, -4); s.lineTo(1.6, -4); s.lineTo(1.75, 1.2); s.quadraticCurveTo(1.45, 3.6, 0, 4.9); s.quadraticCurveTo(-1.45, 3.6, -1.75, 1.2); s.lineTo(-1.6, -4);
  return (hullShape = s);
}
const glow = c => basic(c);
M.boat = function (ship) {
  const g = new T.Group(), L = ship.lv, K = ship.look, ST = D.SHIP_STYLES, sty = k => ST[K[k] || 0] || ST[0];
  const H = sty('hull');
  // 船體
  const hull = new T.Mesh(cache('hull', () => { const ge = new T.ExtrudeGeometry(boatShape(), { depth: 1.5, bevelEnabled: true, bevelThickness: 0.2, bevelSize: 0.2, bevelSegments: 1 }); ge.rotateX(-Math.PI / 2); return ge; }), mat(H.hull));
  hull.position.y = -0.85; g.add(hull);
  const deck = new T.Mesh(cache('deck', () => { const ge = new T.ShapeGeometry(boatShape()); ge.rotateX(-Math.PI / 2); ge.scale(0.92, 1, 0.92); return ge; }), mat(H.deck));
  deck.position.y = 0.86; g.add(deck);
  for (const s of [-1, 1]) {
    box(g, 0.1, 0.28, 6.4, H.trim, s * 1.74, 0.92, -0.4);                        // 船舷欄杆
    box(g, 0.06, 0.16, 7.2, L.hull >= 3 ? H.accent : H.trim, s * 1.84, 0.25, -0.2); // 腰線
    if (L.hull >= 5) box(g, 0.06, 0.1, 7.2, '#f2c14e', s * 1.85, 0.5, -0.2);
  }
  const hs = K.hull || 0;
  if (hs === 1) for (const s of [-1, 1]) for (let k = 0; k < 7; k++) box(g, 0.08, 0.12, 0.12, H.accent, s * 1.86, 0.62, -3.4 + k);
  if (hs === 2) for (const s of [-1, 1]) add(g, bgeo(0.05, 0.12, 6.8), glow(H.glow), s * 1.86, 0.05, -0.2);
  if (hs === 3) for (const s of [-1, 1]) for (let k = 0; k < 3; k++) add(g, cgeo(0.16, 0.16, 0.05, 8), glow(H.glow), s * 1.85, 0.45, -2 + k * 1.6).rotation.z = Math.PI / 2;
  if (hs === 4) { const R = G.rng(3); for (let k = 0; k < 14; k++) add(g, bgeo(0.08, 0.08, 0.08), glow(k % 3 ? '#ffffff' : H.accent), (R() < 0.5 ? -1 : 1) * 1.86, -0.4 + R() * 1.1, -3.6 + R() * 7); }
  // 船首
  const B = sty('bow'), bs = K.bow || 0, bow = new T.Group(); bow.position.set(0, 0.6, -4.7); g.add(bow);
  if (bs === 0) { const sp = cyl(bow, 0.08, 0.12, 2.4, B.trim, 0, 0.5, -0.9, 6); sp.rotation.x = Math.PI / 2 - 0.35; box(bow, 0.5, 0.5, 0.3, B.hull, 0, 0, 0.1); }
  if (bs === 1) { const c = add(bow, cgeo(0, 0.45, 1.6, 8), B.metal, 0, 0, -0.6); c.rotation.x = -Math.PI / 2; add(bow, cgeo(0.5, 0.5, 0.15, 8), B.accent, 0, 0, 0.1).rotation.x = Math.PI / 2; }
  if (bs === 2) { const w = add(bow, cgeo(0, 0.6, 1.4, 3), B.hull, 0, 0.1, -0.5); w.rotation.x = -Math.PI / 2; add(bow, bgeo(0.06, 0.06, 1.3), glow(B.glow), 0, 0.42, -0.5); }
  if (bs === 3) { box(bow, 0.7, 0.7, 0.6, '#ece6d8', 0, 0.4, -0.2); for (const s of [-1, 1]) box(bow, 0.18, 0.18, 0.05, '#111', s * 0.16, 0.48, -0.51); box(bow, 0.4, 0.15, 0.05, '#111', 0, 0.18, -0.51); add(bow, sgeo(0.08), glow(B.glow), 0.16, 0.48, -0.53); }
  if (bs === 4) { const c = add(bow, cache('octa', () => new T.OctahedronGeometry(0.5, 0)), glow(B.glow), 0, 0.5, -0.4); c.scale.set(0.8, 1.2, 0.8); add(bow, sgeo(0.12), glow('#ffffff'), 0, 1.3, -0.4); }
  if (L.bow >= 3) for (const s of [-1, 1]) box(g, 0.12, 0.5, 1.2, B.metal, s * 1.0, 0.1, -3.9).rotation.y = s * 0.45;
  // 引擎（船尾）
  const E = sty('engine'), es = K.engine || 0, eng = new T.Group(); eng.position.set(0, 0.86, 4.1); g.add(eng);
  const twin = L.engine >= 4;
  (twin ? [-0.65, 0.65] : [0]).forEach(x => {
    if (es === 0) { box(eng, 0.7, 0.8, 0.7, E.metal, x, 0.4, 0.2); box(eng, 0.16, 1.2, 0.16, '#333', x, -0.4, 0.5); }
    if (es === 1) { cyl(eng, 0.45, 0.45, 1.0, E.metal, x, 0.5, 0, 10).rotation.x = Math.PI / 2; cyl(eng, 0.12, 0.16, 1.4, E.trim, x, 1.3, -0.1, 8); add(eng, cgeo(0.2, 0.2, 0.06, 8), glow(E.glow), x, 0.5, 0.52).rotation.x = Math.PI / 2; }
    if (es === 2) { cyl(eng, 0.35, 0.3, 1.0, E.cabin, x, 0.35, 0.3, 10).rotation.x = Math.PI / 2; add(eng, cgeo(0.26, 0.26, 0.05, 10), glow(E.glow), x, 0.35, 0.82).rotation.x = Math.PI / 2; }
    if (es === 3) { box(eng, 0.8, 0.7, 0.6, E.hull, x, 0.35, 0.1); add(eng, sgeo(0.28), glow(E.glow), x, 0.9, 0.1); }
    if (es === 4) { add(eng, sgeo(0.42, 1), glow(E.glow), x, 0.6, 0.2); add(eng, cache('ring', () => new T.TorusGeometry(0.62, 0.06, 4, 16)), glow(E.accent), x, 0.6, 0.2).rotation.x = 1.2; }
  });
  // 甲板房屋
  const C = sty('cabin'), cs = K.cabin || 0, cab = new T.Group(); cab.position.set(0, 0.86, 2.0); cab.scale.setScalar(0.92 + 0.05 * L.cabin); g.add(cab);
  let roofY = 1.7;
  if (cs === 0) { box(cab, 2.2, 1.4, 1.9, C.cabin, 0, 0.7, 0); box(cab, 2.5, 0.18, 2.2, C.roof, 0, 1.5, 0); box(cab, 1.5, 0.45, 0.04, '#7fc8f0', 0, 0.95, -0.96); }
  if (cs === 1) { box(cab, 2.2, 1.4, 1.9, C.cabin, 0, 0.7, 0); box(cab, 2.4, 0.2, 2.1, C.roof, 0, 1.5, 0); for (const s of [-1, 1]) cyl(cab, 0.1, 0.1, 1.6, C.metal, s * 1.15, 0.8, 0.6, 6); add(cab, cgeo(0.3, 0.3, 0.05, 10), glow(C.glow), 0.6, 0.95, -0.96).rotation.x = Math.PI / 2; add(cab, cgeo(0.3, 0.3, 0.05, 10), glow(C.glow), -0.6, 0.95, -0.96).rotation.x = Math.PI / 2; }
  if (cs === 2) { const c = cyl(cab, 1.0, 1.0, 2.0, C.cabin, 0, 0.8, 0, 12); c.rotation.x = Math.PI / 2; c.scale.set(1.1, 1, 0.8); add(cab, bgeo(2.25, 0.25, 1.6), glow(C.glow), 0, 1.0, -0.1); roofY = 1.85; }
  if (cs === 3) { box(cab, 2.2, 1.5, 1.9, C.cabin, 0, 0.75, 0); box(cab, 2.5, 0.16, 2.2, C.roof, 0, 1.55, 0); for (const x of [-0.6, 0.6]) add(cab, bgeo(0.4, 0.4, 0.04), glow(C.glow), x, 0.95, -0.96); box(cab, 0.4, 0.4, 0.3, '#ece6d8', 0, 1.85, -0.9); }
  if (cs === 4) { add(cab, cache('dome2', () => new T.SphereGeometry(1.2, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2)), C.cabin, 0, 0.1, 0); add(cab, bgeo(1.4, 0.3, 0.05), glow(C.glow), 0, 0.7, -1.05); for (let k = 0; k < 5; k++) add(cab, bgeo(0.08, 0.08, 0.08), glow('#fff'), Math.cos(k * 1.3) * 0.8, 0.9 + (k % 2) * 0.3, Math.sin(k * 1.3) * 0.8); roofY = 1.3; }
  // 武器
  const mounts = {};
  const W1 = sty('cannon');
  if (L.cannon > 0) {
    const t = new T.Group(); t.position.set(0, 0.9, -3.0); g.add(t); mounts.cannon = t;
    cyl(t, 0.4, 0.5, 0.3, W1.metal, 0, 0.15, 0);
    (L.cannon >= 3 ? [-0.18, 0.18] : [0]).forEach(x => { const br = cyl(t, 0.13, 0.17, 1.6, (K.cannon || 0) === 2 ? W1.cabin : '#1d2127', x, 0.45, -0.6); br.rotation.x = Math.PI / 2; });
    box(t, 0.5, 0.12, 0.3, W1.accent, 0, 0.32, 0.25);
  }
  const W2 = sty('harpoon');
  if (L.harpoon > 0) {
    const t = new T.Group(); t.position.set(1.25, 0.95, -1.0); g.add(t); mounts.harpoon = t;
    box(t, 0.3, 0.3, 0.9, W2.hull, 0, 0.2, 0); box(t, 0.36, 0.08, 0.3, W2.accent, 0, 0.38, 0.2);
    box(t, 0.05, 0.05, 1.4, '#c8ccd2', 0, 0.38, -0.5); add(t, cgeo(0, 0.08, 0.25, 4), W2.metal, 0, 0.38, -1.3).rotation.x = -Math.PI / 2;
  }
  const W3 = sty('missile');
  if (L.missile > 0) {
    const t = new T.Group(); t.position.set(0, 0.86 + roofY * cab.scale.y, 2.0); g.add(t); mounts.missile = t;
    box(t, 1.2, 0.55, 1.0, W3.hull, 0, 0.3, 0); box(t, 1.24, 0.1, 1.04, W3.accent, 0, 0.6, 0);
    const n = L.missile >= 3 ? 6 : 4;
    for (let k = 0; k < n; k++) box(t, 0.18, 0.18, 0.04, (K.missile || 0) >= 2 ? glow(W3.glow) : '#222', -0.36 + (k % (n / 2)) * (0.72 / (n / 2 - 1)), 0.18 + Math.floor(k / (n / 2)) * 0.24, -0.51);
  }
  return { g, mounts, seat: { player: new T.Vector3(0.1, 0.86, 0.2), dog: new T.Vector3(-0.95, 0.86, -0.9), cat: new T.Vector3(0.95, 0.86, -2.0) } };
};

// ---------------- 怪物 ----------------
M.mon = function (type, lv) {
  const g = new T.Group(), body = new T.Group(); g.add(body);
  const parts = { g, body, anim: [] };
  if (type === 'crab') {
    const c = lv >= 3 ? '#8a2a4a' : '#c8432b';
    box(body, 1.1, 0.42, 0.8, c, 0, 0.45, 0);
    for (const s of [-1, 1]) {
      const cl = new T.Group(); cl.position.set(s * 0.55, 0.5, -0.5); body.add(cl); parts.anim.push(cl);
      box(cl, 0.3, 0.3, 0.45, c, 0, 0, -0.2); box(cl, 0.12, 0.12, 0.3, '#f2d0b0', s * 0.08, 0.1, -0.45);
      box(body, 0.06, 0.25, 0.06, c, s * 0.18, 0.75, -0.3); box(body, 0.12, 0.12, 0.12, '#111', s * 0.18, 0.9, -0.3);
      for (let k = 0; k < 3; k++) { const l = box(body, 0.5, 0.08, 0.08, c, s * 0.7, 0.3, -0.2 + k * 0.25); l.rotation.z = s * -0.5; }
    }
  } else if (type === 'boar') {
    box(body, 0.8, 0.7, 1.4, '#6b4a32', 0, 0.75, 0);
    box(body, 0.6, 0.55, 0.5, '#5a3a24', 0, 0.8, -0.85);
    box(body, 0.34, 0.26, 0.2, '#e0a0a0', 0, 0.72, -1.15);
    for (const s of [-1, 1]) { box(body, 0.06, 0.24, 0.06, '#fffbe8', s * 0.2, 0.86, -1.16).rotation.x = -0.4; box(body, 0.08, 0.08, 0.02, '#111', s * 0.18, 0.96, -1.11); }
    box(body, 0.12, 0.25, 0.9, '#3a2a1a', 0, 1.15, -0.2);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const l = box(body, 0.18, 0.45, 0.18, '#4a3222', sx * 0.25, 0.22, sz * 0.45); parts.anim.push(l); }
  } else if (type === 'gull') {
    box(body, 0.36, 0.34, 0.8, '#f4f4f4', 0, 0, 0);
    box(body, 0.28, 0.28, 0.28, '#f4f4f4', 0, 0.12, -0.45);
    box(body, 0.1, 0.08, 0.26, '#f0a020', 0, 0.08, -0.7);
    for (const s of [-1, 1]) { box(body, 0.06, 0.06, 0.02, '#c02020', s * 0.1, 0.18, -0.6); const w = new T.Group(); w.position.set(s * 0.18, 0.1, 0); body.add(w); box(w, 1.0, 0.05, 0.4, '#9aa3ad', s * 0.5, 0, 0); parts.anim.push(w); }
  } else if (type === 'golem') {
    const c = '#9a8f88', k = '#ff7a8a';
    box(body, 1.8, 1.6, 1.2, c, 0, 2.0, 0);
    box(body, 0.9, 0.8, 0.8, c, 0, 3.2, -0.1);
    for (const s of [-1, 1]) { box(body, 0.16, 0.16, 0.04, '#40e0d0', s * 0.2, 3.3, -0.51); const a = new T.Group(); a.position.set(s * 1.15, 2.6, 0); body.add(a); box(a, 0.6, 1.6, 0.6, c, 0, -0.7, 0); parts.anim.push(a); box(body, 0.6, 1.2, 0.6, c, s * 0.5, 0.6, 0); }
    for (let i = 0; i < 6; i++) add(body, sgeo(0.22), k, -0.7 + (i % 3) * 0.7, 2.6 + Math.floor(i / 3) * 0.4 - 1, -0.62);
  } else if (type === 'shark') {
    box(body, 0.9, 0.8, 3.2, '#6d7f8f', 0, 0, 0);
    box(body, 0.8, 0.3, 2.8, '#e6ecef', 0, -0.35, 0);
    box(body, 0.7, 0.6, 0.8, '#6d7f8f', 0, 0, -1.9);
    const fin = box(body, 0.12, 1.1, 0.8, '#5a6b7a', 0, 0.85, 0.1); fin.rotation.x = 0.4;
    const tl = new T.Group(); tl.position.set(0, 0, 1.6); body.add(tl); box(tl, 0.12, 1.2, 0.6, '#5a6b7a', 0, 0.2, 0.3); parts.anim.push(tl);
    for (const s of [-1, 1]) box(body, 0.06, 0.1, 0.1, '#111', s * 0.36, 0.12, -2.0);
  } else if (type === 'squid') {
    const c = '#8e44ad';
    add(body, cgeo(0.5, 1.2, 3, 8), c, 0, 1.6, 0);
    add(body, cgeo(0, 0.5, 1, 8), c, 0, 3.6, 0);
    for (const s of [-1, 1]) { add(body, sgeo(0.28), '#fff', s * 0.55, 1.0, -0.8); add(body, sgeo(0.14), '#111', s * 0.58, 1.0, -1.02); }
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, t = new T.Group(); t.position.set(Math.cos(a) * 0.9, 0.1, Math.sin(a) * 0.9); t.rotation.y = -a; body.add(t); box(t, 1.8, 0.22, 0.22, '#a05cc0', 0.9, 0, 0); parts.anim.push(t); }
  } else if (type === 'serpent') {
    const c = '#2e7d4f';
    const head = new T.Group(); body.add(head); parts.head = head;
    box(head, 1.4, 1.2, 2.2, c, 0, 0, 0);
    box(head, 1.2, 0.3, 1.6, '#e8f0c0', 0, -0.6, -0.3);
    for (const s of [-1, 1]) { box(head, 0.2, 0.3, 0.2, '#ffd000', s * 0.55, 0.4, -0.7); box(head, 0.12, 0.6, 0.12, '#e8f0c0', s * 0.4, 0.8, 0.5).rotation.x = 0.5; }
    parts.seg = [];
    for (let i = 0; i < 9; i++) { const s = box(body, 1.2 - i * 0.07, 1.1 - i * 0.06, 1.4, i % 2 ? c : '#256b42', 0, 0, 0); parts.seg.push(s); }
  }
  const sc = type === 'shark' || type === 'squid' || type === 'serpent' ? 1 : 1 + (lv - 1) * 0.08;
  body.scale.setScalar(sc);
  return parts;
};
M.animMon = function (p, type, t, moving, atk) {
  if (type === 'gull') p.anim.forEach((w, i) => { w.rotation.z = Math.sin(t * 12) * 0.7 * (i ? -1 : 1); });
  else if (type === 'crab') p.anim.forEach((c, i) => { c.rotation.x = atk > 0 ? -0.8 * atk : Math.sin(t * 3 + i) * 0.15; });
  else if (type === 'boar') p.anim.forEach((l, i) => { l.rotation.x = moving ? Math.sin(t * 14 + (i % 2) * Math.PI) * 0.6 : 0; });
  else if (type === 'golem') p.anim.forEach((a, i) => { a.rotation.x = atk > 0 ? -1.8 * atk : moving ? Math.sin(t * 4 + i * Math.PI) * 0.4 : 0; });
  else if (type === 'shark') p.anim.forEach(tl => { tl.rotation.y = Math.sin(t * 8) * 0.4; });
  else if (type === 'squid') p.anim.forEach((tn, i) => { tn.rotation.z = Math.sin(t * 3 + i) * 0.4 - 0.2; });
};

// ---------------- 資源點 ----------------
M.node = function (k, itype) {
  const g = new T.Group(), snow = itype === 'snow';
  if (k === 'palm') {
    let x = 0, y = 0;
    for (let i = 0; i < 5; i++) { const s = cyl(g, 0.2, 0.26, 1.1, '#8a6a43', x, y + 0.55, 0, 6); s.rotation.z = -0.12; x += 0.13; y += 1.05; }
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, l = new T.Group(); l.position.set(x, y, 0); l.rotation.y = a; g.add(l); const f = box(l, 2.2, 0.08, 0.6, i % 2 ? '#3f9b45' : '#4fb050', 1.0, -0.25, 0); f.rotation.z = -0.35; }
    for (let i = 0; i < 3; i++) add(g, sgeo(0.18), '#6b4a2b', x + Math.cos(i * 2) * 0.25, y - 0.25, Math.sin(i * 2) * 0.25);
  } else if (k === 'pine') {
    cyl(g, 0.22, 0.3, 1.6, '#6b4a2b', 0, 0.8, 0, 6);
    add(g, cgeo(0, 1.6, 2.4, 7), snow ? '#e8f0f4' : '#2f7a3f', 0, 2.6, 0);
    add(g, cgeo(0, 1.2, 2.0, 7), snow ? '#ffffff' : '#3a8f4a', 0, 3.7, 0);
  } else if (k === 'rock') {
    add(g, dgeo(1.0), snow ? '#c8ccd0' : '#8a8f96', 0, 0.5, 0).scale.set(1.3, 0.8, 1.1);
    add(g, dgeo(0.55), '#9aa0a6', 0.8, 0.3, 0.4);
  } else if (k === 'bush') {
    add(g, sgeo(0.8), '#4c9a3c', 0, 0.5, 0).scale.set(1.2, 0.8, 1.2);
    add(g, sgeo(0.55), '#5cae48', 0.6, 0.4, 0.3);
    for (let i = 0; i < 3; i++) box(g, 0.12, 0.12, 0.12, '#e84a5f', Math.cos(i * 2.1) * 0.7, 0.8, Math.sin(i * 2.1) * 0.6);
  } else if (k === 'scrap') {
    box(g, 1.2, 0.5, 0.8, '#8a5a3a', 0, 0.25, 0).rotation.y = 0.4;
    box(g, 0.8, 0.4, 0.6, '#6f7a86', 0.4, 0.6, 0.2).rotation.z = 0.3;
    add(g, cache('tire', () => new T.TorusGeometry(0.4, 0.15, 5, 10)), '#222', -0.6, 0.15, 0.5).rotation.x = Math.PI / 2;
    box(g, 0.1, 0.9, 0.1, '#a0522d', 0.6, 0.5, -0.4).rotation.z = 0.6;
  }
  return g;
};

// ---------------- 建築 ----------------
M.building = function (t, b) {
  const g = new T.Group();
  if (t === 'filter') {
    cyl(g, 0.7, 0.75, 1.4, '#6f8faf', 0, 0.7, 0, 10);
    add(g, cgeo(0.9, 0.2, 0.6, 10), '#a0b8c8', 0, 1.7, 0);
    box(g, 0.1, 0.4, 0.1, '#555', 0.8, 0.3, 0);
    const lv = add(g, cgeo(0.6, 0.6, 0.05, 10), '#4fc3f7', 0, 1.42, 0); g.userData.water = lv;
  } else if (t === 'farm') {
    box(g, 3.2, 0.25, 3.2, '#6b4a2b', 0, 0.12, 0);
    for (let i = 0; i < 4; i++) box(g, 3.0, 0.12, 0.35, '#4a321c', 0, 0.28, -1.1 + i * 0.73);
    const crop = new T.Group(); g.add(crop); g.userData.crop = crop;
    for (const s of [-1, 1]) box(g, 0.08, 0.6, 3.3, '#8a6a43', s * 1.65, 0.3, 0);
  } else if (t === 'house') {
    box(g, 4, 2.4, 3.4, '#c89a5e', 0, 1.2, 0);
    const roof = add(g, cgeo(0, 3.4, 1.6, 4), '#9b3b2b', 0, 3.2, 0); roof.rotation.y = Math.PI / 4; roof.scale.set(1, 1, 0.85);
    box(g, 0.9, 1.5, 0.05, '#5a3a20', 0, 0.75, -1.72);
    box(g, 0.8, 0.6, 0.05, '#7fc8f0', 1.2, 1.4, -1.72);
    box(g, 0.4, 0.8, 0.4, '#777', 1.2, 3.4, 0.6);
  } else if (t === 'coop' || t === 'pond') {
    if (t === 'coop') { box(g, 1.6, 1.1, 1.2, '#d0a060', -0.8, 0.55, 0.8); add(g, cgeo(0, 1.3, 0.7, 4), '#a0522d', -0.8, 1.45, 0.8).rotation.y = Math.PI / 4; }
    else add(g, cgeo(2, 2, 0.12, 14), '#4fa3d8', 0, 0.08, 0);
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; box(g, 0.1, 0.6, 0.1, '#8a6a43', Math.cos(a) * 2.3, 0.3, Math.sin(a) * 2.3); }
    g.userData.pets = new T.Group(); g.add(g.userData.pets);
  } else if (t === 'dock') {
    box(g, 3.4, 0.3, 5.5, '#8a6a43', 0, 0.3, 0);
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) cyl(g, 0.15, 0.15, 2, '#5a3a20', s * 1.6, -0.5, -2 + k * 2);
    box(g, 0.3, 4, 0.3, '#f2c14e', 1.3, 2.2, 1.8);
    box(g, 3, 0.25, 0.25, '#f2c14e', 0.0, 4.1, 1.8);
    box(g, 0.05, 1.4, 0.05, '#333', -1.3, 3.3, 1.8);
    box(g, 1.2, 0.8, 1.0, '#7b8794', -1.0, 0.85, -1.8);
  }
  return g;
};
M.pet = function (kind) {
  const g = new T.Group(), duck = kind === 'duck';
  box(g, 0.34, 0.3, 0.46, duck ? '#f6f2e0' : '#fff', 0, 0.3, 0);
  box(g, 0.24, 0.24, 0.24, duck ? '#2e7d4f' : '#fff', 0, 0.55, -0.22);
  box(g, 0.12, 0.06, 0.14, '#f0a020', 0, 0.52, -0.38);
  if (!duck) box(g, 0.06, 0.12, 0.14, '#d02020', 0, 0.72, -0.22);
  for (const s of [-1, 1]) box(g, 0.05, 0.16, 0.05, '#f0a020', s * 0.08, 0.08, 0);
  return g;
};
M.crop = function (kind, stage) {
  const g = new T.Group(), col = { potato: '#5c9a3c', corn: '#7cb342', tomato: '#4c8a3c' }[kind], fruit = { potato: '#b08850', corn: '#f2c14e', tomato: '#e53935' }[kind];
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
    const x = -1.1 + j * 1.1, z = -1.1 + i * 0.73, h = 0.15 + stage * (kind === 'corn' ? 1.2 : 0.6);
    box(g, 0.16, h, 0.16, col, x, 0.3 + h / 2, z);
    if (stage >= 1) box(g, 0.22, 0.22, 0.22, fruit, x + 0.1, 0.3 + h * 0.8, z);
  }
  return g;
};
M.flag = function (color) {
  const g = new T.Group();
  cyl(g, 0.06, 0.06, 4, '#ddd', 0, 2, 0);
  const f = box(g, 1.6, 1.0, 0.05, color || '#e94f37', 0.82, 3.4, 0); g.userData.cloth = f;
  add(g, sgeo(0.12), '#f2c14e', 0, 4.05, 0);
  return g;
};

// ---------------- 廢墟（隱藏故事）----------------
M.ruin = function (kind) {
  const g = new T.Group(), st = '#a8a39a', dk = '#77726a';
  if (kind === 'lighthouse') {
    for (let i = 0; i < 4; i++) cyl(g, 1.4 - i * 0.18, 1.5 - i * 0.18, 2, i % 2 ? '#c0392b' : '#f4f4f4', 0, 1 + i * 2, 0, 10);
    cyl(g, 0.8, 0.8, 1, '#ffe08a', 0, 8.5, 0, 10);
    const tp = add(g, cgeo(0, 1.1, 1, 10), '#333', 0, 9.5, 0); tp.rotation.z = 0.5; tp.position.x = 0.6;
  } else if (kind === 'spire') {
    const t = new T.Group(); t.rotation.z = 0.25; g.add(t);
    box(t, 2.6, 6, 2.6, st, 0, 3, 0); add(t, cgeo(0, 1.9, 4, 4), dk, 0, 8, 0).rotation.y = Math.PI / 4;
    box(t, 0.2, 1.4, 0.2, '#555', 0, 10.5, 0); box(t, 0.8, 0.2, 0.2, '#555', 0, 10.7, 0);
    box(t, 0.8, 1.6, 0.05, '#4a6ad8', 0, 3.5, -1.31);
    box(g, 5, 1.2, 0.5, st, 2.5, 0.6, 2); box(g, 0.5, 2, 4, st, 4.8, 1, 0);
  } else if (kind === 'plane') {
    const f = add(g, cgeo(1.1, 1.1, 9, 10), '#e6e9ec', 0, 0.9, 0); f.rotation.x = Math.PI / 2; f.rotation.z = 0.15;
    box(g, 9, 0.2, 1.8, '#d0d4d8', 0.4, 0.8, 0.4).rotation.z = -0.12;
    box(g, 0.2, 2.2, 1.6, '#c0392b', 0, 2.2, 4.2);
    for (let i = 0; i < 4; i++) box(g, 0.4, 0.3, 0.05, '#2c3e50', 1.12, 1.2, -3 + i * 1.3);
  } else if (kind === 'station') {
    add(g, cache('dome', () => new T.SphereGeometry(3, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2)), '#dfe6ee', 0, 0, 0);
    box(g, 1.2, 1.8, 0.2, '#555', 0, 0.9, -2.9);
    cyl(g, 0.08, 0.08, 4, '#888', 2, 4, 0); box(g, 1.4, 0.1, 0.1, '#888', 2, 5.6, 0);
    add(g, cgeo(0.8, 0.1, 0.4, 8), '#ccc', -1.5, 3.2, 0).rotation.z = 0.6;
  } else if (kind === 'huts' || kind === 'store' || kind === 'bell') {
    const n = kind === 'huts' ? 3 : 1;
    for (let i = 0; i < n; i++) {
      const h = new T.Group(); h.position.set((i - (n - 1) / 2) * 4.5, 0, i % 2); h.rotation.z = (i - 1) * 0.06; g.add(h);
      const w = kind === 'store' ? 6 : 3, H = kind === 'bell' ? 3 : 2.2;
      box(h, w, H, 3, kind === 'store' ? '#e9e1cc' : '#b08a5a', 0, H / 2, 0);
      box(h, 1, 0.5, 0.05, '#222', 0.6, H * 0.6, -1.52);
      if (kind === 'store') { box(h, 6.2, 0.6, 0.1, '#2e86de', 0, H + 0.1, -1.5); box(h, 6.2, 0.2, 0.1, '#e94f37', 0, H - 0.25, -1.5); }
      else if (kind === 'huts') add(h, cgeo(0, 2.4, 1.4, 4), '#7a6a4a', 0, H + 0.7, 0).rotation.y = Math.PI / 4;
      if (kind === 'bell') { box(h, 1.6, 4, 1.6, '#c9b9a0', 0, H + 2, 0); add(h, cgeo(0.3, 0.6, 0.7, 8), '#c9a227', 0, H + 3.2, 0); add(h, cgeo(0, 1.3, 1.2, 4), '#7a3a2a', 0, H + 4.6, 0).rotation.y = Math.PI / 4; }
    }
  } else if (kind === 'containers') {
    const cs = ['#c0392b', '#2e86de', '#27ae60', '#f39c12', '#8e44ad'];
    const hull = box(g, 5, 2, 12, '#3c434e', 0, 0.5, 0); hull.rotation.z = 0.2;
    for (let i = 0; i < 6; i++) { const c = box(g, 2.2, 1.2, 3.4, cs[i % 5], (i % 2) * 2.3 - 1.1, 2.0 + Math.floor(i / 4) * 1.2, -3.6 + (i % 3) * 3.6); c.rotation.z = 0.2; c.rotation.y = (i - 3) * 0.05; }
  } else if (kind === 'weather') {
    box(g, 2.5, 2, 2.5, '#d8d4c8', 0, 1, 0);
    cyl(g, 0.08, 0.1, 6, '#888', 0, 5, 0);
    for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; add(g, sgeo(0.25), '#ccc', Math.cos(a) * 0.6, 8, Math.sin(a) * 0.6); }
    add(g, sgeo(0.6, 1), '#fafafa', 0, 2.6, 0);
  } else if (kind === 'pier') {
    box(g, 4, 1.2, 10, '#bdb7ad', 0, 0.3, 0);
    box(g, 4.4, 3, 0.6, '#9aa0a6', 0, 1.8, -4.8);
    box(g, 1.6, 2.2, 0.2, '#2c3e50', 0, 1.4, -5.15);
    for (let i = 0; i < 6; i++) add(g, sgeo(0.4), ['#ff7a8a', '#ffb070', '#40e0d0'][i % 3], (i % 2 ? 1.6 : -1.6), 1.1, -3 + i);
  }
  return g;
};

// ---------------- 馬爾地夫度假村 ----------------
M.resort = function () {
  const g = new T.Group();
  for (let i = 0; i < 9; i++) {
    const a = -0.9 + i * 0.22, R = 78, v = new T.Group(); v.position.set(Math.sin(a) * R, 0, -Math.cos(a) * R); v.rotation.y = -a; g.add(v);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) cyl(v, 0.12, 0.12, 3, '#8a6a43', sx * 1.4, 0, sz * 1.4, 5);
    box(v, 3.4, 0.25, 3.4, '#c89a5e', 0, 1.5, 0);
    box(v, 3, 1.8, 3, '#f6eedc', 0, 2.5, 0);
    add(v, cgeo(0, 2.8, 1.6, 4), '#c8a060', 0, 4.2, 0).rotation.y = Math.PI / 4;
    box(v, 0.8, 0.12, 6, '#a07a4a', 0, 1.4, 4.6);
  }
  const sign = M.label('MALDIVES', { h: 3, color: '#fff7d6', stroke: '#1e6a8a' }); sign.position.set(0, 9, 0); g.add(sign);
  for (let i = 0; i < 4; i++) { const c = add(g, cgeo(0.5, 0.5, 0.1, 12), '#40e0d0', -6 + i * 4, 1.2, 10); }
  return g;
};

// ---------------- 台北 101（只剩頂樓露出水面）----------------
M.t101 = function () {
  const g = new T.Group(), glass = '#4f8f8a', frame = '#a9cfc8';
  for (let i = 0; i < 5; i++) {
    const y = -18 + i * 7.2, seg = add(g, cgeo(8.2, 6.4, 7.2, 4), glass, 0, y + 3.6, 0); seg.rotation.y = Math.PI / 4;
    const band = add(g, cgeo(6.6, 6.6, 0.5, 4), frame, 0, y + 0.3, 0); band.rotation.y = Math.PI / 4;
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; box(g, 0.25, 6.8, 0.25, frame, Math.cos(a) * 5.4, y + 3.6, Math.sin(a) * 5.4); }
  }
  const top = -18 + 5 * 7.2;
  add(g, cgeo(4.6, 5.6, 3.2, 4), glass, 0, top + 1.6, 0).rotation.y = Math.PI / 4;
  add(g, cgeo(3, 3.8, 3, 4), frame, 0, top + 4.7, 0).rotation.y = Math.PI / 4;
  add(g, cgeo(1.6, 2.2, 2.2, 4), glass, 0, top + 7.3, 0).rotation.y = Math.PI / 4;
  cyl(g, 0.25, 0.5, 13, '#d0d6dc', 0, top + 15, 0, 6);
  add(g, sgeo(0.45), basic('#ff4040'), 0, top + 21.6, 0);
  const sign = M.label('TAIPEI 101', { h: 1.6, color: '#e8fff8', stroke: '#1e4a46' }); sign.position.set(0, top + 25, 0); g.add(sign);
  return g;
};
// ---------------- 柴油桶 ----------------
M.barrel = function () {
  const g = new T.Group();
  for (let k = 0; k < 3; k++) { const b = cyl(g, 0.55, 0.55, 1.4, '#c0392b', (k - 1) * 1.15, 0.7, (k % 2) * 0.5, 10); box(g, 1.12, 0.12, 1.12, '#f2c14e', (k - 1) * 1.15, 0.9, (k % 2) * 0.5).visible = false; cyl(g, 0.57, 0.57, 0.14, '#f2c14e', (k - 1) * 1.15, 0.95, (k % 2) * 0.5, 10); }
  return g;
};
// ---------------- 選取圈（點到的東西底下發光）----------------
M.selRing = function () {
  const g = new T.Group();
  const r = add(g, cache('selr', () => new T.TorusGeometry(1, 0.09, 4, 28)), basic('#ffe066', { transparent: true, opacity: 0.95, depthWrite: false }));
  r.rotation.x = Math.PI / 2;
  const d = add(g, cache('seld', () => new T.CircleGeometry(1, 28)), basic('#fff3a0', { transparent: true, opacity: 0.25, depthWrite: false }));
  d.rotation.x = -Math.PI / 2; d.position.y = 0.02;
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2, m = add(g, cgeo(0, 0.18, 0.4, 4), basic('#ffe066'), Math.cos(a) * 1.25, 0.25, Math.sin(a) * 1.25); m.rotation.z = Math.PI / 2; m.rotation.y = -a; }
  g.renderOrder = 5;
  return g;
};
})();
