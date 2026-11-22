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
// 歐式帆船的船殼（不裝帆）：船舷弧線（船頭、船尾翹起）、木板條紋、前甲板＋船尾樓
//   船頭在 -z、船尾在 +z；船殼用剖面一段一段接起來，木板條紋用頂點顏色
const HULL = { bow: -5.4, stern: 4.6, deck: 0.86, fc: [-5.4, -3.6, 1.3], qd: [3.0, 4.6, 1.55] };
HULL.w = z => {                                   // 半寬
  if (z < -1) { const u = Math.min(1, (-1 - z) / 4.4); return 1.9 * Math.pow(Math.max(0, 1 - Math.pow(u, 2.2)), 0.55) + 0.04; }
  if (z > 1.5) { const u = (z - 1.5) / 3.1; return 1.9 - 0.42 * u * u; }
  return 1.9;
};
HULL.top = z => 1.21 + (z < -1 ? 0.55 * Math.pow((-1 - z) / 4.4, 2) : z > 1 ? 0.9 * Math.pow((z - 1) / 3.6, 1.5) : 0);
HULL.bot = z => -0.95 + (z < -1 ? 1.25 * Math.pow((-1 - z) / 4.4, 2.5) : z > 1 ? 0.35 * Math.pow((z - 1) / 3.6, 2) : 0);
const hullGeoC = new Map();
function hullGeo(H, lvHull) {
  const key = H.hull + H.trim + H.accent + lvHull;
  if (hullGeoC.has(key)) return hullGeoC.get(key);
  const NZ = 28, NA = 12, pos = [], col = [], c = new T.Color();
  const base = new T.Color(H.hull), dark = base.clone().multiplyScalar(0.78), trim = new T.Color(H.trim), keel = base.clone().multiplyScalar(0.55);
  const wale = new T.Color(lvHull >= 3 ? H.accent : H.trim), gold = new T.Color('#f2c14e');
  // 第 a 條木板（0 = 船舷頂，往下到龍骨）的顏色
  const bandC = a => a === 0 ? trim : a === 3 ? (lvHull >= 5 ? gold : wale) : a >= 9 ? keel : a % 2 ? dark : base;
  // 剖面點：φ 從 0（船舷頂）到 π/2（龍骨）
  const P = (z, a, side) => {
    const ph = a / NA * Math.PI / 2, w = HULL.w(z), tp = HULL.top(z), bt = HULL.bot(z);
    const x = w * Math.pow(Math.cos(ph), 0.45) * (1 - 0.06 * Math.pow(1 - a / NA, 3)); // 上緣微微內收
    return [side * x, tp - (tp - bt) * Math.sin(ph), z];
  };
  const zs = []; for (let i = 0; i <= NZ; i++) { const u = i / NZ; zs.push(HULL.bow + (HULL.stern - HULL.bow) * (u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u)) ); }
  const tri = (a, b, d, cc) => { pos.push(...a, ...b, ...d); for (let k = 0; k < 3; k++) col.push(cc.r, cc.g, cc.b); };
  for (const side of [-1, 1]) for (let i = 0; i < NZ; i++) for (let a = 0; a < NA; a++) {
    const p1 = P(zs[i], a, side), p2 = P(zs[i + 1], a, side), p3 = P(zs[i + 1], a + 1, side), p4 = P(zs[i], a + 1, side), cc = bandC(a);
    if (side > 0) { tri(p1, p2, p3, cc); tri(p1, p3, p4, cc); } else { tri(p1, p3, p2, cc); tri(p1, p4, p3, cc); }
  }
  // 船尾板（平的）
  const zt = HULL.stern, ctr = [0, (HULL.top(zt) + HULL.bot(zt)) / 2, zt];
  for (const side of [-1, 1]) for (let a = 0; a < NA; a++) tri(ctr, side > 0 ? P(zt, a, side) : P(zt, a + 1, side), side > 0 ? P(zt, a + 1, side) : P(zt, a, side), a === 0 ? trim : dark);
  const ge = new T.BufferGeometry();
  ge.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); ge.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  ge.computeVertexNormals();
  hullGeoC.set(key, ge); return ge;
}
// 甲板：照船殼寬度畫一塊，z0~z1、高度 y
function deckGeo(z0, z1, y, k = 0.93) {
  return cache(`deck${z0},${z1},${y}`, () => {
    const s = new T.Shape(), N = 14, pts = [];
    for (let i = 0; i <= N; i++) { const z = z0 + (z1 - z0) * i / N; pts.push([HULL.w(z) * k * Math.pow(Math.cos(0), 1), z]); }
    s.moveTo(pts[0][0], -pts[0][1]); pts.forEach(p => s.lineTo(p[0], -p[1])); pts.slice().reverse().forEach(p => s.lineTo(-p[0], -p[1])); s.closePath();
    const ge = new T.ShapeGeometry(s); ge.rotateX(-Math.PI / 2); ge.translate(0, y, 0); return ge;
  });
}
const shade3 = (c, f) => new T.Color(c).multiplyScalar(f).getStyle();
const glow = c => basic(c);
M.HULL = HULL;
M.boat = function (ship) {
  const g = new T.Group(), L = ship.lv, K = ship.look, ST = D.SHIP_STYLES, sty = k => ST[K[k] || 0] || ST[0];
  const H = sty('hull'), W = HULL.w;
  // 船殼（頂點顏色＝木板條紋）
  const hm = matC.get('hullVC') || (matC.set('hullVC', new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: T.DoubleSide })), matC.get('hullVC'));
  g.add(new T.Mesh(hullGeo(H, L.hull), hm));
  // 主甲板＋甲板木板線
  add(g, deckGeo(HULL.bow + 0.25, HULL.stern - 0.05, HULL.deck), H.deck);
  const plank = new T.Color(H.deck).multiplyScalar(0.8).getStyle();
  for (let x = -1.5; x <= 1.51; x += 0.5) box(g, 0.04, 0.02, 4.6, plank, x, HULL.deck + 0.01, -0.9);
  // 前甲板（船頭）
  const [f0, f1, fy] = HULL.fc;
  add(g, deckGeo(f0 + 0.6, f1, fy, 0.9), H.deck);
  box(g, W(f1) * 1.85, fy - HULL.deck, 0.12, H.trim, 0, (fy + HULL.deck) / 2, f1);
  for (let k = -3; k <= 3; k++) box(g, 0.07, 0.3, 0.07, H.trim, k * W(f1) * 0.27, fy + 0.15, f1 + 0.02);
  box(g, W(f1) * 1.75, 0.07, 0.1, H.trim, 0, fy + 0.32, f1 + 0.02);
  // 船尾樓（艙房後面高起來的甲板，有欄杆、船尾窗）
  const [q0, q1, qy] = HULL.qd;
  add(g, deckGeo(q0, q1 - 0.05, qy, 0.9), H.deck);
  box(g, W(q0) * 1.82, qy - HULL.deck, 0.12, shade3(H.hull, 0.85), 0, (qy + HULL.deck) / 2, q0);
  for (let k = -4; k <= 4; k++) box(g, 0.07, 0.36, 0.07, H.trim, k * W(q0) * 0.2, qy + 0.18, q0 + 0.02);
  box(g, W(q0) * 1.8, 0.07, 0.1, H.trim, 0, qy + 0.38, q0 + 0.02);
  for (const x of [-0.75, 0, 0.75]) add(g, bgeo(0.38, 0.32, 0.05), glow(H.glow), x, 1.12, HULL.stern + 0.03);   // 船尾窗
  box(g, 2.6, 0.08, 0.1, H.trim, 0, 0.9, HULL.stern + 0.04);
  box(g, 0.16, 1.3, 0.5, shade3(H.hull, 0.6), 0, -0.25, HULL.stern + 0.2);                                       // 舵
  // 船身兩側：砲門／舷窗（照款式）
  const hs = K.hull || 0, ports = [-2.4, -1.2, 0, 1.2];
  for (const s of [-1, 1]) ports.forEach(z => {
    const x = s * (W(z) * 0.985 + 0.02), m = hs === 2 || hs === 4 ? glow(H.glow) : '#1a1210';
    const p = add(g, bgeo(0.06, 0.26, 0.32), m, x, 0.5, z);
    if (hs === 1) box(g, 0.05, 0.08, 0.42, H.accent, x * 1.004, 0.68, z);
    if (hs === 3) add(g, cgeo(0.12, 0.12, 0.05, 8), glow(H.glow), x * 1.01, 0.5, z).rotation.z = Math.PI / 2;
    if (hs === 4) p.scale.set(1, 0.6, 0.6);
  });
  if (hs === 4) { const R = G.rng(3); for (let k = 0; k < 14; k++) { const z = -3.6 + R() * 7; add(g, bgeo(0.08, 0.08, 0.08), glow(k % 3 ? '#ffffff' : H.accent), (R() < 0.5 ? -1 : 1) * (W(z) + 0.03), 0.1 + R() * 0.8, z); } }
  // 船首斜桅
  const tipY = HULL.top(HULL.bow);
  const bsp = cyl(g, 0.05, 0.1, 2.0, H.trim, 0, tipY - 0.15 + 0.38, HULL.bow + 0.3 - 0.92, 6); bsp.rotation.x = -(Math.PI / 2 - 0.4);
  // 船首
  const B = sty('bow'), bs = K.bow || 0, bow = new T.Group(); bow.position.set(0, HULL.top(HULL.bow) - 0.55, HULL.bow + 0.35); g.add(bow);
  if (bs === 0) { const sc = add(bow, cgeo(0.22, 0.22, 0.3, 8), B.trim, 0, 0.35, -0.1); sc.rotation.z = Math.PI / 2; box(bow, 0.3, 0.5, 0.4, B.hull, 0, 0, 0.1); }   // 船頭渦卷
  if (bs === 1) { const c = add(bow, cgeo(0, 0.45, 1.6, 8), B.metal, 0, 0, -0.6); c.rotation.x = -Math.PI / 2; add(bow, cgeo(0.5, 0.5, 0.15, 8), B.accent, 0, 0, 0.1).rotation.x = Math.PI / 2; }
  if (bs === 2) { const w = add(bow, cgeo(0, 0.6, 1.4, 3), B.hull, 0, 0.1, -0.5); w.rotation.x = -Math.PI / 2; add(bow, bgeo(0.06, 0.06, 1.3), glow(B.glow), 0, 0.42, -0.5); }
  if (bs === 3) { box(bow, 0.7, 0.7, 0.6, '#ece6d8', 0, 0.4, -0.2); for (const s of [-1, 1]) box(bow, 0.18, 0.18, 0.05, '#111', s * 0.16, 0.48, -0.51); box(bow, 0.4, 0.15, 0.05, '#111', 0, 0.18, -0.51); add(bow, sgeo(0.08), glow(B.glow), 0.16, 0.48, -0.53); }
  if (bs === 4) { const c = add(bow, cache('octa', () => new T.OctahedronGeometry(0.5, 0)), glow(B.glow), 0, 0.5, -0.4); c.scale.set(0.8, 1.2, 0.8); add(bow, sgeo(0.12), glow('#ffffff'), 0, 1.3, -0.4); }
  if (L.bow >= 3) for (const s of [-1, 1]) box(g, 0.06, 0.3, 1.1, B.metal, s * (W(-4.2) + 0.03), 0.45, -4.2).rotation.y = s * 0.5;
  for (const side of [-1, 1]) {
    const shoulder = side * (W(-4.65) + 0.12);
    landmarkBeam(g, [shoulder, 0.69, -4.64], [side * 0.12, tipY - 0.08, HULL.bow - 0.2], 0.16, B.trim);
    landmarkBeam(g, [shoulder, 0.49, -4.64], [side * 0.14, tipY - 0.33, HULL.bow - 0.25], 0.17, B.metal);
    box(bow, 0.07, 0.22, 0.64, B.accent, side * 0.26, 0.25, 0.4).rotation.y = side * 0.32;
    for (const z of [0.24, 0.46, 0.68]) add(bow, sgeo(0.046), B.trim, side * 0.29, 0.26, z);
  }
  cyl(bow, 0.08, 0.13, 0.55, B.metal, 0, 0.54, -0.65, 8).rotation.x = Math.PI / 2;
  // 引擎（船尾）
  const E = sty('engine'), es = K.engine || 0, eng = new T.Group(); eng.position.set(0, HULL.qd[2], 3.85); g.add(eng);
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
  // 第 9 輪：非初始款的甲板房屋做精緻，跟同款船殼搭配
  if (cs === 1) { // 蒸氣龐克：木艙＋黃銅角柱、鉚釘帶、拱頂、煙囪、圓舷窗、齒輪
    box(cab, 2.2, 1.35, 1.9, C.cabin, 0, 0.68, 0);
    box(cab, 2.3, 0.1, 2.0, C.metal, 0, 0.05, 0); box(cab, 2.26, 0.08, 1.96, C.metal, 0, 0.72, 0);
    for (const x of [-1.1, 1.1]) for (const z of [-0.95, 0.95]) cyl(cab, 0.09, 0.09, 1.4, C.metal, x, 0.7, z, 8);
    for (let k = -4; k <= 4; k++) add(cab, sgeo(0.035), C.accent, k * 0.24, 0.72, -1.0);
    const rf = cyl(cab, 1.05, 1.05, 2.2, C.roof, 0, 1.35, 0, 12); rf.rotation.z = Math.PI / 2; rf.scale.set(0.42, 1, 1.0);
    for (const z of [-0.7, 0, 0.7]) { const rb = cyl(cab, 0.46, 0.46, 0.06, C.metal, 0, 1.35, z, 12); rb.rotation.x = Math.PI / 2; rb.scale.set(2.3, 1, 1); }
    for (const x of [-0.55, 0.55]) { add(cab, cgeo(0.27, 0.27, 0.06, 12), C.metal, x, 0.95, -0.97).rotation.x = Math.PI / 2; add(cab, cgeo(0.2, 0.2, 0.07, 12), glow(C.glow), x, 0.95, -0.98).rotation.x = Math.PI / 2; }
    box(cab, 0.5, 0.9, 0.05, C.roof, 0, 0.45, -0.97); add(cab, sgeo(0.05), C.accent, 0.15, 0.45, -1.0);
    cyl(cab, 0.18, 0.22, 1.1, C.metal, 0.6, 2.0, 0.45, 10); cyl(cab, 0.28, 0.2, 0.18, C.accent, 0.6, 2.6, 0.45, 10); add(cab, cgeo(0.14, 0.14, 0.03, 10), glow(C.glow), 0.6, 2.7, 0.45);
    cyl(cab, 0.06, 0.06, 0.9, C.metal, -1.18, 0.85, -0.3, 6); const pp = cyl(cab, 0.06, 0.06, 0.7, C.metal, -1.18, 1.3, 0.05, 6); pp.rotation.x = Math.PI / 2;
    for (const s of [-1, 1]) { const gr = cyl(cab, 0.32, 0.32, 0.06, C.accent, s * 1.13, 0.8, 0.35, 10); gr.rotation.z = Math.PI / 2; for (let k = 0; k < 8; k++) { const t = k / 8 * Math.PI * 2; box(cab, 0.06, 0.1, 0.1, C.accent, s * 1.13, 0.8 + Math.sin(t) * 0.36, 0.35 + Math.cos(t) * 0.36).rotation.x = t; } add(cab, sgeo(0.07), C.metal, s * 1.17, 0.8, 0.35); }
    roofY = 1.78;
  }
  if (cs === 2) { // 白色科技：流線艙＋環繞式發光視窗、側翼、雷達天線、燈條
    const c = cyl(cab, 1.0, 1.0, 2.0, C.cabin, 0, 0.8, 0, 16); c.rotation.x = Math.PI / 2; c.scale.set(1.1, 1, 0.8);
    box(cab, 2.3, 0.14, 2.1, C.metal, 0, 0.06, 0);
    add(cab, bgeo(2.25, 0.28, 1.6), glow(C.glow), 0, 1.0, -0.12);
    const vz = add(cab, cgeo(0.9, 0.9, 0.04, 16, 1, false), glow(C.glow), 0, 0.85, -0.82); vz.rotation.x = Math.PI / 2; vz.scale.set(1.15, 1, 0.42);
    for (const s of [-1, 1]) { box(cab, 0.05, 0.08, 1.8, C.trim, s * 1.11, 0.55, 0); const fin = box(cab, 0.06, 0.55, 0.7, C.cabin, s * 1.12, 1.25, 0.55); fin.rotation.x = -0.5; add(cab, bgeo(0.07, 0.4, 0.06), glow(C.trim), s * 1.14, 1.3, 0.75).rotation.x = -0.5; }
    box(cab, 1.6, 0.06, 0.06, C.trim, 0, 1.62, 0.4);
    cyl(cab, 0.05, 0.05, 0.6, C.metal, -0.5, 1.95, 0.5, 6); const dish = cyl(cab, 0.32, 0.08, 0.1, C.cabin, -0.5, 2.3, 0.5, 12); dish.rotation.x = -0.7; add(cab, sgeo(0.06), glow(C.trim), -0.5, 2.36, 0.42);
    cyl(cab, 0.03, 0.03, 0.8, C.metal, 0.55, 2.0, 0.6, 6); add(cab, sgeo(0.07), glow('#ff5a5a'), 0.55, 2.42, 0.6);
    roofY = 1.85;
  }
  if (cs === 3) { // 鬼盜船：歪斜船長室＋破木板、綠火燈籠、骷髏、破旗
    box(cab, 2.2, 1.5, 1.9, C.cabin, 0, 0.75, 0);
    const plk = new T.Color(C.cabin).multiplyScalar(0.7).getStyle();
    for (let k = 0; k < 5; k++) box(cab, 2.24, 0.03, 1.94, plk, 0, 0.2 + k * 0.3, 0);
    for (const x of [-1.1, 1.1]) for (const z of [-0.95, 0.95]) box(cab, 0.14, 1.6, 0.14, C.roof, x, 0.8, z);
    const r1 = box(cab, 1.4, 0.14, 2.3, C.roof, -0.55, 1.75, 0); r1.rotation.z = 0.42;
    const r2 = box(cab, 1.4, 0.14, 2.3, C.roof, 0.55, 1.7, 0); r2.rotation.z = -0.36;
    box(cab, 0.5, 0.3, 0.16, C.roof, 0.7, 1.68, -1.1).rotation.z = 0.3;
    for (const x of [-0.6, 0.6]) { add(cab, bgeo(0.42, 0.42, 0.04), glow(C.glow), x, 0.95, -0.96); box(cab, 0.05, 0.46, 0.06, C.roof, x, 0.95, -0.98); box(cab, 0.46, 0.05, 0.06, C.roof, x, 0.95, -0.98); }
    box(cab, 0.55, 0.95, 0.05, C.roof, 0, 0.48, -0.97);
    add(cab, sgeo(0.22, 1), '#ece6d8', 0, 1.62, -1.08); box(cab, 0.22, 0.12, 0.16, '#ece6d8', 0, 1.42, -1.1);
    for (const x of [-0.08, 0.08]) add(cab, sgeo(0.05), glow(C.glow), x, 1.65, -1.27);
    for (const x of [-0.3, 0.3]) { const bn = box(cab, 0.6, 0.07, 0.07, '#ece6d8', 0, 1.42, -1.12); bn.rotation.z = x > 0 ? 0.6 : -0.6; }
    for (const s of [-1, 1]) { box(cab, 0.04, 0.3, 0.04, C.metal, s * 1.2, 1.35, -0.7); box(cab, 0.18, 0.24, 0.18, C.metal, s * 1.2, 1.1, -0.7); add(cab, sgeo(0.08), glow(C.glow), s * 1.2, 1.1, -0.7); }
    cyl(cab, 0.04, 0.04, 1.2, C.roof, -0.8, 2.3, 0.6, 6); const fl = box(cab, 0.6, 0.4, 0.02, C.trim, -0.48, 2.65, 0.6); fl.rotation.y = 0.2; box(cab, 0.25, 0.15, 0.025, C.trim, -0.3, 2.4, 0.62).rotation.z = 0.4;
    roofY = 1.85;
  }
  if (cs === 4) { // 神秘銀河：星雲穹頂＋底座光環、水晶尖塔、環繞軌道、星點
    cyl(cab, 1.3, 1.35, 0.25, C.roof, 0, 0.12, 0, 16);
    add(cab, cache('ring2', () => new T.TorusGeometry(1.3, 0.06, 4, 24)), glow(C.accent), 0, 0.26, 0).rotation.x = Math.PI / 2;
    add(cab, cache('dome2', () => new T.SphereGeometry(1.2, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2)), C.cabin, 0, 0.25, 0);
    add(cab, cache('dome3', () => new T.SphereGeometry(1.24, 12, 6, Math.PI * 1.15, Math.PI * 0.7, 0.35, 0.75)), basic(C.glow, { transparent: true, opacity: 0.55, side: T.DoubleSide }), 0, 0.25, 0);
    const oc = cache('octa25', () => new T.OctahedronGeometry(0.25, 0));
    const sp = add(cab, oc, glow(C.accent), 0, 1.65, 0); sp.scale.set(0.8, 1.8, 0.8);
    for (let k = 0; k < 4; k++) { const t = k / 4 * Math.PI * 2 + 0.4; const c2 = add(cab, oc, glow(C.glow), Math.cos(t) * 0.95, 0.75, Math.sin(t) * 0.95); c2.scale.set(0.45, 1.1, 0.45); }
    const orb = add(cab, cache('ring3', () => new T.TorusGeometry(1.55, 0.03, 4, 32)), glow(C.glow), 0, 0.95, 0); orb.rotation.set(1.25, 0, 0.35);
    add(cab, sgeo(0.11), glow('#ffffff'), 1.4, 1.2, 0.4);
    for (let k = 0; k < 8; k++) add(cab, bgeo(0.07, 0.07, 0.07), glow(k % 2 ? '#fff' : C.accent), Math.cos(k * 1.3) * 0.85, 0.75 + (k % 3) * 0.22, Math.sin(k * 1.3) * 0.85);
    roofY = 1.45;
  }
  // 武器
  const mounts = {};
  const W1 = sty('cannon');
  if (L.cannon > 0) {
    const t = new T.Group(); t.position.set(0, HULL.fc[2] + 0.04, -4.15); g.add(t); mounts.cannon = t;
    const twin = L.cannon >= 3, width = twin ? 0.83 : 0.61;
    const steel = W1.metal, barrel = (K.cannon || 0) === 2 ? W1.cabin : '#39454d';
    cyl(t, 0.42, 0.51, 0.17, steel, 0, 0.1, 0, 12);
    cyl(t, 0.36, 0.42, 0.19, W1.hull, 0, 0.25, 0, 12);
    box(t, width, 0.28, 0.78, W1.hull, 0, 0.43, 0.18);
    box(t, width * 0.94, 0.065, 0.66, W1.accent, 0, 0.59, 0.2);
    for (const side of [-1, 1]) {
      cyl(t, 0.113, 0.113, 0.065, steel, side * width / 2, 0.45, 0.12, 10).rotation.z = Math.PI / 2;
      for (const z of [-0.08, 0.07, 0.22]) box(t, 0.05, 0.035, 0.065, W1.trim, side * width * 0.39, 0.634, z);
    }
    for (const x of twin ? [-0.22, 0.22] : [0]) {
      cyl(t, 0.125, 0.17, 1.58, barrel, x, 0.46, -0.69, 12).rotation.x = -Math.PI / 2;
      for (const [z, r, depth] of [[-0.15, 0.195, 0.24], [-0.77, 0.149, 0.12], [-1.46, 0.178, 0.15]]) {
        cyl(t, r, r, depth, steel, x, 0.46, z, 12).rotation.x = Math.PI / 2;
      }
      cyl(t, 0.093, 0.093, 0.014, '#131b20', x, 0.46, -1.542, 12).rotation.x = Math.PI / 2;
    }
    t.userData.muzzle = new T.Vector3(twin ? -0.22 : 0, 0.46, -1.55);
  }
  const W2 = sty('harpoon');
  if (L.harpoon > 0) {
    const t = new T.Group(); t.position.set(1.2, 0.95, -1.4); g.add(t); mounts.harpoon = t;
    cyl(t, 0.23, 0.32, 0.15, W2.metal, 0, 0.1, 0, 10);
    box(t, 0.39, 0.22, 0.66, W2.hull, 0, 0.26, 0.08);
    if (L.harpoon === D.SHIP.harpoon.max) {
      const rotor = new T.Group(); rotor.position.set(0, 0.43, -0.14); t.add(rotor);
      t.userData.rotor = rotor;
      cyl(t, 0.26, 0.29, 0.53, W2.metal, 0, 0.43, 0.14, 10).rotation.x = Math.PI / 2;
      box(t, 0.23, 0.23, 0.46, W2.accent, 0.27, 0.3, 0.16);
      for (const z of [-0.14, -0.82]) cyl(rotor, 0.235, 0.235, 0.08, W2.metal, 0, 0, z, 12).rotation.x = Math.PI / 2;
      for (let i = 0; i < 6; i++) {
        const angle = i * Math.PI / 3, x = Math.cos(angle) * 0.166, y = Math.sin(angle) * 0.166;
        cyl(rotor, 0.052, 0.062, 1.07, '#58636a', x, y, -0.52, 8).rotation.x = Math.PI / 2;
        cyl(rotor, 0.068, 0.068, 0.12, W2.trim, x, y, -1.02, 8).rotation.x = Math.PI / 2;
        cyl(rotor, 0.041, 0.041, 0.018, '#172026', x, y, -1.09, 8).rotation.x = Math.PI / 2;
      }
      t.userData.muzzle = new T.Vector3(0, 0.43, -1.26);
    } else {
      for (const side of [-1, 1]) {
        box(t, 0.09, 0.092, 1.37, W2.metal, side * 0.13, 0.38, -0.43);
        cyl(t, 0.136, 0.136, 0.075, W2.accent, side * 0.215, 0.24, 0.15, 10).rotation.z = Math.PI / 2;
      }
      box(t, 0.30, 0.065, 0.39, W2.accent, 0, 0.41, 0.22);
      box(t, 0.047, 0.047, 1.43, '#ceb85a', 0, 0.46, -0.43);
      cyl(t, 0, 0.088, 0.28, '#edcf62', 0, 0.46, -1.22, 4).rotation.x = -Math.PI / 2;
      t.userData.muzzle = new T.Vector3(0, 0.46, -1.37);
    }
  }
  if (L.missile > 0) {
    const W3 = sty('missile'), t = new T.Group();
    t.position.set(0, 0.86 + roofY * cab.scale.y, 2.0); g.add(t); mounts.missile = t;
    const columns = L.missile >= 3 ? [-0.37, 0, 0.37] : [-0.28, 0.28];
    const ports = [];
    cyl(t, 0.38, 0.48, 0.11, W3.metal, 0, 0.055, 0.06, 12);
    box(t, 1.21, 0.55, 0.94, W3.hull, 0, 0.34, 0);
    box(t, 1.27, 0.08, 1.00, W3.metal, 0, 0.65, 0);
    box(t, 1.15, 0.45, 0.05, '#27333b', 0, 0.34, -0.49);
    for (const side of [-1, 1]) {
      box(t, 0.09, 0.13, 0.91, W3.accent, side * 0.58, 0.55, 0);
      for (const z of [-0.34, 0.33]) cyl(t, 0.032, 0.032, 0.022, W3.trim, side * 0.49, 0.698, z, 6);
      for (const z of [-0.17, -0.04, 0.09, 0.22]) {
        box(t, 0.025, 0.17, 0.056, '#263138', side * 0.612, 0.32, z).rotation.x = -0.32;
      }
    }
    for (const y of [0.225, 0.466]) for (const x of columns) {
      cyl(t, 0.106, 0.115, 0.06, W3.metal, x, y, -0.534, 10).rotation.x = -Math.PI / 2;
      cyl(t, 0.075, 0.075, 0.013, '#111b22', x, y, -0.569, 10).rotation.x = Math.PI / 2;
      if (x !== 0) ports.push(new T.Vector3(x, y, -0.58));
    }
    for (const x of [-0.13, 0, 0.13]) add(t, bgeo(0.065, 0.035, 0.08), glow(W3.glow), x, 0.706, 0.28);
    t.userData.salvoPorts = ports;
  }
  if (L.missile2 > 0) {
    const W4 = sty('missile2'), t = new T.Group();
    t.position.set(-1.2, 0.9, 2.9); g.add(t); mounts.missile2 = t;
    box(t, 0.99, 0.13, 1.25, W4.metal, 0, 0.09, 0);
    box(t, 0.91, 0.28, 1.12, W4.hull, 0, 0.26, 0);
    for (const side of [-1, 1]) {
      box(t, 0.07, 0.09, 1.2, W4.accent, side * 0.43, 0.4, 0);
      for (const z of [-0.53, 0.53]) {
        box(t, 0.12, 0.47, 0.11, W4.metal, side * 0.4, 0.36, z);
        cyl(t, 0.034, 0.034, 0.04, W4.trim, side * 0.4, 0.61, z, 6);
      }
    }
    for (const x of [-0.245, 0.245]) for (const z of [-0.30, 0.30]) {
      const active = x < 0 && z < 0;
      cyl(t, 0.166, 0.182, 0.49, W4.metal, x, 0.585, z, 10);
      cyl(t, 0.184, 0.173, 0.10, W4.trim, x, 0.84, z, 10);
      cyl(t, 0.125, 0.125, 0.018, '#152128', x, 0.898, z, 10);
      if (!active) box(t, 0.18, 0.023, 0.075, W4.accent, x, 0.912, z);
      add(t, bgeo(0.05, 0.09, 0.035), active ? glow(W4.glow) : W4.accent, x, 0.62, z - 0.17);
    }
    t.userData.muzzle = new T.Vector3(-0.245, 0.925, -0.30);
  }
  return { g, mounts, seat: {
    player: new T.Vector3(0.91, HULL.deck, -0.42),
    companion: new T.Vector3(-0.88, HULL.deck, -1.15),
    dog: new T.Vector3(-0.83, HULL.deck, -2.78),
    cat: new T.Vector3(0.12, HULL.deck, -1.94),
  } };
};

// 共用貼圖，怪物各自保有動畫影格與材質。
const pixelTextures = new Map();
M.pixelTextures = function (id) {
  if (pixelTextures.has(id)) return pixelTextures.get(id);
  const textures = (G.PIXEL_ART[id] || []).map(uri => {
    const tex = new T.TextureLoader().load(uri);
    tex.magFilter = tex.minFilter = T.NearestFilter;
    tex.generateMipmaps = false; tex.colorSpace = T.SRGBColorSpace;
    return tex;
  });
  pixelTextures.set(id, textures);
  return textures;
};
const monsterTextures = new Map();
function monsterFrames(type) {
  if (monsterTextures.has(type)) return monsterTextures.get(type);
  const frames = [], image = new Image(), count = 4;
  monsterTextures.set(type, frames);
  image.onload = () => {
    if (!image.naturalWidth || image.naturalWidth % count || !image.naturalHeight) return;
    const w = image.naturalWidth / count, h = image.naturalHeight;
    const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
    for (let i = 0; i < count; i++) {
      const cell = canvas.cloneNode(), ctx = cell.getContext('2d');
      if (!ctx) { frames.splice(0).forEach(tex => tex.dispose()); return; }
      ctx.drawImage(image, i * w, 0, w, h, 0, 0, w, h);
      const tex = new T.CanvasTexture(cell);
      tex.magFilter = tex.minFilter = T.NearestFilter;
      tex.generateMipmaps = false; tex.colorSpace = T.SRGBColorSpace;
      frames.push(tex);
    }
  };
  image.src = G.MONSTER_SHEETS[type].src;
  return frames;
}
function monsterSprite(parts, type) {
  const spec = G.MONSTER_SHEETS[type], textures = monsterFrames(type);
  const sprite = new T.Sprite(new T.SpriteMaterial({ alphaTest: 0.35 }));
  sprite.position.y = spec.y; sprite.scale.set(spec.w, spec.h, 1); sprite.visible = false;
  parts.g.add(sprite);
  parts.pixelMonster = { sprite, textures, spec, y: spec.y, sea: !!spec.sea, strikeAt: -Infinity };
  parts.spriteTop = spec.y + spec.h / 2;
}
function bossSprite(parts, type) {
  const [width, height, seaCenter] = D.BOSS_ART[type];
  const scale = seaCenter == null ? 1 : D.SEA_BOSS_SCALE, w = width * scale, h = height * scale;
  const textures = M.pixelTextures(type);
  const sprite = new T.Sprite(new T.SpriteMaterial({ map: textures[0], alphaTest: 0.5 }));
  const y = seaCenter ?? h / 2;
  sprite.position.y = y; sprite.scale.set(w, h, 1);
  parts.g.add(sprite);
  parts.pixelBoss = { sprite, textures, y, sea: seaCenter != null };
  parts.spriteTop = y + h / 2;
}

// ---------------- 怪物 ----------------
M.mon = function (type, lv) {
  const g = new T.Group(), body = new T.Group(); g.add(body);
  const parts = { g, body, anim: [] };
  if (type === 'pirate') { // 第 13 輪：海盜船＝鬼盜船款滿配船隻，放大，加黑帆骷髏旗
    const L = {}, K = {}; D.SHIP_SLOTS.forEach(k => { L[k] = k === 'missile2' ? 0 : k === 'hull' ? 5 : 4; K[k] = 3; });
    const bt = M.boat({ lv: L, look: K }); body.add(bt.g); body.scale.setScalar(1.45); parts.mounts = bt.mounts;
    cyl(body, 0.12, 0.16, 7, '#2a2024', 0, 4.2, -0.6, 6);
    const sail = box(body, 3.6, 3.2, 0.06, '#1b171d', 0, 4.8, -0.6); sail.rotation.y = 0.12;
    add(body, sgeo(0.45, 1), '#ece6d8', 0, 5.0, -0.66);
    for (const x of [-0.17, 0.17]) add(body, sgeo(0.09), basic('#ff3a3a'), x, 5.05, -1.08);
    const bn = box(body, 1.2, 0.14, 0.05, '#ece6d8', 0, 4.4, -0.66); bn.rotation.z = 0.5; const bn2 = box(body, 1.2, 0.14, 0.05, '#ece6d8', 0, 4.4, -0.66); bn2.rotation.z = -0.5;
    const fl = box(body, 1.1, 0.7, 0.03, '#111', 0.6, 7.6, -0.6); fl.rotation.y = 0.3;
    body.visible = false;  // 保留三種武器的世界座標，外觀改用像素帆船。
    bossSprite(parts, type);
    return parts;
  }
  if (D.BOSS_ART[type]) { bossSprite(parts, type); return parts; }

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
  else newMon(type, body, parts);
  const B = (D.MON[type] || D.SEA[type] || {});
  const sc = B.boss ? (B.scale || 1) : type === 'shark' || type === 'squid' || type === 'serpent' ? 1 : 1 + (lv - 1) * 0.08;
  body.scale.setScalar(sc);
  if (G.MONSTER_SHEETS?.[type]) monsterSprite(parts, type);
  return parts;
};
// 第 3 輪新怪物／BOSS（方塊拼）
function legs4(body, c, w, h, xs, zs, parts) { for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const l = new T.Group(); l.position.set(sx * xs, h, sz * zs); body.add(l); box(l, w, h, w, c, 0, -h / 2, 0); parts.anim.push(l); } }
function biped(body, parts, o) {
  for (const s of [-1, 1]) { const l = new T.Group(); l.position.set(s * o.hipX, o.legH, 0); body.add(l); box(l, o.legW, o.legH, o.legW, o.leg, 0, -o.legH / 2, 0); parts.anim.push(l); }
  box(body, o.bw, o.bh, o.bd, o.body, 0, o.legH + o.bh / 2, 0);
  for (const s of [-1, 1]) { const a = new T.Group(); a.position.set(s * (o.bw / 2 + o.armW / 2), o.legH + o.bh * 0.9, 0); body.add(a); box(a, o.armW, o.armH, o.armW, o.arm || o.body, 0, -o.armH / 2, 0); parts.anim.push(a); parts.arms = parts.arms || []; parts.arms.push(a); }
  const hd = new T.Group(); hd.position.set(0, o.legH + o.bh + o.hs / 2, 0); body.add(hd); box(hd, o.hs, o.hs, o.hs, o.head, 0, 0, 0); parts.head = hd;
  return hd;
}
function newMon(type, body, parts) {
  if (type === 'clamspider') {
    box(body, 1.2, 0.5, 1.0, '#c9b8a0', 0, 0.75, 0); const top = box(body, 1.25, 0.35, 1.05, '#e0d0b8', 0, 1.1, 0.1); top.rotation.x = -0.35;
    add(body, sgeo(0.2), '#fff6e0', 0, 0.95, -0.4);
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const l = new T.Group(); l.position.set(s * 0.55, 0.7, -0.35 + k * 0.25); body.add(l); const m = box(l, 0.9, 0.08, 0.08, '#4a3a30', s * 0.4, -0.2, 0); m.rotation.z = s * 0.7; parts.anim.push(l); }
    for (const s of [-1, 1]) box(body, 0.1, 0.1, 0.05, '#ff3030', s * 0.15, 0.9, -0.52);
  } else if (type === 'runbird') {
    for (const s of [-1, 1]) { const l = new T.Group(); l.position.set(s * 0.22, 1.0, 0); body.add(l); box(l, 0.12, 1.0, 0.12, '#e8a020', 0, -0.5, 0); box(l, 0.2, 0.06, 0.3, '#e8a020', 0, -1.0, -0.08); parts.anim.push(l); }
    box(body, 0.75, 0.7, 1.0, '#f2d24a', 0, 1.35, 0); box(body, 0.3, 0.9, 0.3, '#f2d24a', 0, 2.0, -0.4);
    box(body, 0.42, 0.4, 0.55, '#f2d24a', 0, 2.5, -0.55); box(body, 0.2, 0.14, 0.3, '#e8a020', 0, 2.45, -0.92);
    for (const s of [-1, 1]) { box(body, 0.06, 0.08, 0.02, '#111', s * 0.16, 2.6, -0.83); box(body, 0.1, 0.5, 0.6, '#e8c040', s * 0.42, 1.4, 0.1); }
    box(body, 0.5, 0.3, 0.4, '#f2d24a', 0, 1.55, 0.6).rotation.x = 0.6;
  } else if (type === 'starfish') {
    const c = '#ff7a5a';
    for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2, arm = new T.Group(); arm.rotation.y = a; body.add(arm); box(arm, 0.3, 0.2, 0.9, c, 0, 0.4, -0.55); parts.anim.push(arm); }
    add(body, cgeo(0.4, 0.4, 0.25, 8), c, 0, 0.45, 0);
    for (const s of [-1, 1]) { add(body, sgeo(0.12), '#fff', s * 0.14, 0.62, -0.18); add(body, sgeo(0.06), '#111', s * 0.14, 0.66, -0.26); }
    box(body, 0.2, 0.05, 0.05, '#7a1020', 0, 0.58, -0.32);
  } else if (type === 'octo') {
    const c = '#8fbfa8';
    box(body, 0.9, 1.4, 0.8, c, 0, 1.4, 0); box(body, 0.3, 0.6, 0.3, c, 0, 1.6, -0.5);
    for (const s of [-1, 1]) { box(body, 0.22, 0.12, 0.04, '#f4f0e0', s * 0.22, 1.85, -0.42); box(body, 0.08, 0.08, 0.02, '#c03030', s * 0.22, 1.83, -0.45); box(body, 0.26, 0.05, 0.03, '#5a7a68', s * 0.22, 1.95, -0.42); }
    box(body, 0.1, 0.5, 0.1, '#3a2a1a', 0.35, 1.0, -0.45).rotation.x = 0.4;
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2, l = new T.Group(); l.position.set(Math.cos(a) * 0.35, 0.7, Math.sin(a) * 0.3); body.add(l); box(l, 0.16, 0.7, 0.16, c, 0, -0.35, 0); parts.anim.push(l); }
  } else if (type === 'skelpirate') {
    const hd = biped(body, parts, { hipX: 0.15, legH: 0.8, legW: 0.12, leg: '#ece6d8', bw: 0.5, bh: 0.7, bd: 0.3, body: '#ece6d8', armW: 0.1, armH: 0.7, hs: 0.45, head: '#ece6d8' });
    box(body, 0.56, 0.3, 0.34, '#2c3e50', 0, 1.05, 0);
    for (const s of [-1, 1]) box(hd, 0.12, 0.12, 0.02, '#111', s * 0.1, 0.03, -0.23);
    box(hd, 0.6, 0.15, 0.55, '#1a1a1a', 0, 0.28, 0); box(hd, 0.3, 0.22, 0.3, '#1a1a1a', 0, 0.42, 0); box(hd, 0.1, 0.1, 0.02, '#ece6d8', 0, 0.42, -0.16);
    box(parts.arms[1], 0.05, 0.05, 0.8, '#c8ccd2', 0, -0.7, -0.35);
  } else if (type === 'mutant') {
    const hd = biped(body, parts, { hipX: 0.2, legH: 0.9, legW: 0.22, leg: '#3a4a3a', bw: 0.75, bh: 0.85, bd: 0.4, body: '#7a9a6a', armW: 0.22, armH: 0.95, hs: 0.5, head: '#8aa878', arm: '#7a9a6a' });
    box(parts.arms[0], 0.4, 0.4, 0.4, '#a0c080', 0, -0.95, 0);
    for (const s of [-1, 1]) box(hd, 0.12, 0.1, 0.02, '#ff4040', s * 0.12, 0.05, -0.26);
    add(body, sgeo(0.25), '#b0d090', 0.3, 1.7, 0.2);
  } else if (type === 'werewolf') {
    const hd = biped(body, parts, { hipX: 0.2, legH: 0.9, legW: 0.24, leg: '#4a3a2e', bw: 0.8, bh: 0.9, bd: 0.5, body: '#6b5a4a', armW: 0.22, armH: 1.0, hs: 0.5, head: '#6b5a4a' });
    box(hd, 0.3, 0.25, 0.35, '#5a4a3a', 0, -0.08, -0.35); box(hd, 0.1, 0.08, 0.06, '#111', 0, -0.02, -0.53);
    for (const s of [-1, 1]) { const e = add(hd, cgeo(0, 0.12, 0.3, 4), '#4a3a2e', s * 0.17, 0.35, 0.05); box(hd, 0.08, 0.06, 0.02, '#ffde59', s * 0.12, 0.08, -0.26); }
    box(body, 0.84, 0.3, 0.4, '#8a7a6a', 0, 1.6, -0.08);
  } else if (type === 'cyclops') {
    const hd = biped(body, parts, { hipX: 0.3, legH: 1.0, legW: 0.35, leg: '#8a6a4a', bw: 1.1, bh: 1.1, bd: 0.7, body: '#b08a6a', armW: 0.32, armH: 1.1, hs: 0.7, head: '#b08a6a' });
    add(hd, sgeo(0.2), '#fff', 0, 0.06, -0.36); add(hd, sgeo(0.1), '#2060c0', 0, 0.06, -0.48);
    box(body, 1.15, 0.35, 0.75, '#5a3a20', 0, 1.15, 0);
    box(parts.arms[1], 0.3, 1.2, 0.3, '#6b4a2b', 0, -1.3, -0.3).rotation.x = 0.5;
  } else if (type === 'deathknight') {
    const hd = biped(body, parts, { hipX: 0.2, legH: 0.9, legW: 0.24, leg: '#3a3648', bw: 0.8, bh: 0.95, bd: 0.5, body: '#4a4458', armW: 0.22, armH: 0.9, hs: 0.48, head: '#5a5468' });
    box(hd, 0.5, 0.08, 0.02, '#9dff9d', 0, 0.02, -0.25);
    for (const s of [-1, 1]) box(body, 0.35, 0.25, 0.55, '#3a3648', s * 0.5, 1.8, 0);
    const cape = box(body, 0.8, 1.4, 0.06, '#1a1424', 0, 1.2, 0.3); cape.rotation.x = 0.15;
    box(parts.arms[1], 0.1, 0.1, 1.8, '#a8c8b8', 0, -0.9, -0.8);
  } else if (type === 'lavagolem') {
    box(body, 2.0, 1.8, 1.4, '#3a2a2a', 0, 2.1, 0); box(body, 1.0, 0.9, 0.9, '#3a2a2a', 0, 3.4, -0.1);
    for (let i = 0; i < 6; i++) add(body, bgeo(0.3, 0.3, 0.05), basic('#ff6a20'), -0.7 + (i % 3) * 0.7, 1.6 + Math.floor(i / 3) * 0.7, -0.71);
    for (const s of [-1, 1]) { box(body, 0.2, 0.2, 0.02, basic('#ffde59'), s * 0.22, 3.5, -0.56); const a = new T.Group(); a.position.set(s * 1.25, 2.8, 0); body.add(a); box(a, 0.7, 1.8, 0.7, '#4a3030', 0, -0.8, 0); parts.anim.push(a); box(body, 0.7, 1.2, 0.7, '#3a2a2a', s * 0.55, 0.6, 0); }
  } else if (type === 'pirateking') {
    const hd = biped(body, parts, { hipX: 0.2, legH: 0.9, legW: 0.24, leg: '#2a2a2a', bw: 0.85, bh: 0.95, bd: 0.5, body: '#7a1f2a', armW: 0.22, armH: 0.95, hs: 0.5, head: '#ece6d8' });
    box(hd, 0.75, 0.15, 0.6, '#1a1a1a', 0, 0.3, 0); box(hd, 0.35, 0.3, 0.35, '#1a1a1a', 0, 0.48, 0); box(hd, 0.12, 0.1, 0.02, '#f2c14e', 0, 0.5, -0.18);
    for (const s of [-1, 1]) box(hd, 0.12, 0.12, 0.02, s < 0 ? '#111' : '#9dff9d', s * 0.11, 0.03, -0.26);
    box(body, 0.9, 0.12, 0.55, '#f2c14e', 0, 1.25, 0);
    box(parts.arms[1], 0.08, 0.14, 1.2, '#dfe6ee', 0, -0.9, -0.5);
    const cape = box(body, 0.9, 1.3, 0.06, '#2a0a10', 0, 1.25, 0.3); cape.rotation.x = 0.15;
  } else if (type === 'jelly') {
    add(body, cache('jdome', () => new T.SphereGeometry(1.6, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2)), mat('#ff9ad8', { transparent: true, opacity: 0.75 }), 0, 0.4, 0);
    add(body, sgeo(0.6), basic('#ffe0f4'), 0, 0.9, 0);
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2, tn = new T.Group(); tn.position.set(Math.cos(a) * 1.0, 0.3, Math.sin(a) * 1.0); body.add(tn); box(tn, 0.12, 2.4, 0.12, mat('#ffb0e0', { transparent: true, opacity: 0.7 }), 0, -1.2, 0); parts.anim.push(tn); }
  } else if (type === 'angler') {
    box(body, 1.8, 1.6, 2.2, '#3a3348', 0, 0, 0); box(body, 1.9, 0.6, 0.6, '#2a2438', 0, -0.5, -1.2);
    for (let k = 0; k < 6; k++) { box(body, 0.1, 0.35, 0.1, '#f4f0e0', -0.75 + k * 0.3, 0.05, -1.45); box(body, 0.1, 0.3, 0.1, '#f4f0e0', -0.7 + k * 0.3, -0.25, -1.45); }
    const st = box(body, 0.08, 1.4, 0.08, '#3a3348', 0, 1.3, -0.8); st.rotation.x = -0.6; add(body, sgeo(0.28), basic('#ffef7a'), 0, 1.75, -1.65);
    for (const s2 of [-1, 1]) add(body, sgeo(0.18), basic('#ffef7a'), s2 * 0.55, 0.45, -1.0);
    const tl = new T.Group(); tl.position.set(0, 0, 1.1); body.add(tl); box(tl, 0.12, 1.2, 0.8, '#2a2438', 0, 0, 0.4); parts.anim.push(tl);
  } else if (type === 'isopod') {
    for (let k = 0; k < 7; k++) box(body, 2.2 - Math.abs(k - 3) * 0.15, 0.9 - Math.abs(k - 3) * 0.05, 0.6, k % 2 ? '#8a8aa0' : '#9a9ab4', 0, 0.2, -1.8 + k * 0.6);
    for (const s2 of [-1, 1]) { for (let k = 0; k < 6; k++) { const l = new T.Group(); l.position.set(s2 * 1.0, -0.1, -1.5 + k * 0.6); body.add(l); box(l, 0.7, 0.1, 0.1, '#6a6a80', s2 * 0.35, -0.2, 0).rotation.z = s2 * 0.5; parts.anim.push(l); } box(body, 0.2, 0.15, 0.05, '#111', s2 * 0.45, 0.4, -2.12); box(body, 0.06, 0.06, 1.2, '#7a7a90', s2 * 0.4, 0.3, -2.6).rotation.y = s2 * 0.4; }
  } else if (type === 'whitewhale') {
    box(body, 2.6, 2.2, 7, '#eef2f4', 0, 0, 0); box(body, 2.2, 1.2, 1.4, '#eef2f4', 0, 0.4, -4); box(body, 2.4, 0.6, 6, '#cfd8de', 0, -1.1, 0);
    const tl = new T.Group(); tl.position.set(0, 0, 3.6); body.add(tl); box(tl, 3.6, 0.2, 1.2, '#dfe6ea', 0, 0.3, 0.8); parts.anim.push(tl);
    for (const s of [-1, 1]) { box(body, 0.15, 0.2, 0.2, '#111', s * 1.1, 0.4, -3.4); box(body, 1.4, 0.15, 0.8, '#dfe6ea', s * 1.6, -0.6, -1).rotation.z = s * 0.4; }
  } else if (type === 'nautilus') {
    add(body, cache('naut', () => new T.TorusGeometry(2.2, 1.2, 6, 12)), '#e8d0b0', 0, 2.2, 0.6).rotation.y = Math.PI / 2;
    for (let k = 0; k < 6; k++) box(body, 0.3, 0.3, 2.6, '#a0522d', 0.2, 1 + k * 0.6, 0.6).rotation.x = k * 0.5;
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI - Math.PI / 2, t = new T.Group(); t.position.set(Math.sin(a) * 1.1, 0.6, -1.6); body.add(t); box(t, 0.2, 0.2, 2.0, '#c89a7a', 0, 0, -1); parts.anim.push(t); }
    for (const s of [-1, 1]) add(body, sgeo(0.3), '#111', s * 0.8, 1.6, -1.7);
  } else if (type === 'hydra') {
    const c = '#2e5d7f';
    box(body, 3.2, 1.6, 4.5, c, 0, 0, 0);
    parts.heads = [];
    for (let k = 0; k < 9; k++) {
      const a = -1 + k * 0.25, n = new T.Group(); n.position.set(Math.sin(a) * 1.4, 0.6, -1.6); n.rotation.y = a; body.add(n);
      box(n, 0.5, 0.5, 0.5, c, 0, 1.0, 0); box(n, 0.45, 0.45, 0.45, c, 0, 2.0, -0.2); const h = box(n, 0.8, 0.6, 1.0, '#3a7a9a', 0, 3.0, -0.5);
      box(n, 0.1, 0.1, 0.05, '#ffde59', 0.2, 3.15, -1.0); box(n, 0.1, 0.1, 0.05, '#ffde59', -0.2, 3.15, -1.0);
      parts.heads.push(n);
    }
  }
}
M.bossStrike = function (parts) {
  const boss = parts.pixelBoss;
  if (boss) {
    boss.strikeAt = G.R.t;
    boss.sprite.material.map = boss.textures[2];
  }
  const mon = parts.pixelMonster;
  if (mon) {
    mon.strikeAt = G.R.t;
    if (mon.textures.length) setMonsterFrame(parts, 3);
  }
};
function setMonsterFrame(parts, frame) {
  const mon = parts.pixelMonster, { sprite, textures, spec } = mon;
  if (!sprite.visible) {
    const { width, height } = textures[frame].image;
    const h = Math.min(spec.h, spec.w * height / width);
    sprite.scale.set(h * width / height, h, 1);
    if (!mon.sea) mon.y = spec.y - (spec.h - h) / 2;
    sprite.position.y = mon.y;
    sprite.material.map = textures[frame];
    sprite.material.needsUpdate = true;
    sprite.visible = true;
    parts.body.visible = false;
  } else sprite.material.map = textures[frame];
}
M.animMon = function (p, type, t, moving, atk, windup = false) {
  if (p.pixelMonster?.textures.length === 4) {
    const mon = p.pixelMonster, since = G.R.t - mon.strikeAt;
    let frame;
    if (since >= 0 && since < 0.22) frame = 3;
    else if ((since >= 0 && since < 0.38) || windup) frame = 2;
    else frame = moving ? Math.floor(t * (mon.sea ? 5 : 8)) % 2 : 0;
    setMonsterFrame(p, frame);
    mon.sprite.position.y = mon.y + Math.sin(t * (mon.sea ? 2.8 : 7)) * (mon.sea ? 0.12 : moving ? 0.06 : 0.025);
    return;
  }
  if (p.pixelBoss) {
    const { sprite, textures, y, sea, strikeAt = -Infinity } = p.pixelBoss;
    const since = G.R.t - strikeAt;
    const moveFrames = textures.length - 4;
    const frame = since < 0.16 ? 2 : since < 0.34 ? 3 : windup ? 1
      : moving && moveFrames > 0 ? 4 + Math.floor(t * (sea ? 5 : 7)) % moveFrames : 0;
    sprite.material.map = textures[frame];
    sprite.position.y = y + Math.sin(t * (sea ? 2 : 6)) * (sea ? 0.14 : moving ? 0.15 : 0.06);
    sprite.material.rotation = Math.sin(t * 2) * (sea ? 0.035 : 0.015);
    return;
  }
  if (p.heads) p.heads.forEach((n, i) => { n.rotation.x = Math.sin(t * 2 + i) * 0.25 - (atk > 0 ? atk * 0.6 : 0); });
  if (['clamspider', 'runbird', 'octo', 'skelpirate', 'mutant', 'werewolf', 'cyclops', 'deathknight', 'pirateking', 'lavagolem'].includes(type)) {
    p.anim.forEach((l, i) => { l.rotation.x = (p.arms && p.arms.includes(l) && atk > 0) ? -1.8 * atk : moving ? Math.sin(t * 9 + i * Math.PI) * 0.6 : 0; });
    return;
  }
  if (type === 'starfish') { p.body.rotation.y += moving ? 0.15 : 0.02; return; }
  if (type === 'jelly') { p.body.position.y = Math.sin(t * 2) * 0.3; p.anim.forEach((x, i) => { x.rotation.x = Math.sin(t * 3 + i) * 0.3; }); return; }
  if (type === 'isopod') { p.anim.forEach((x, i) => { x.rotation.x = Math.sin(t * 10 + i) * 0.4; }); return; }
  if (type === 'whitewhale' || type === 'nautilus' || type === 'angler') { p.anim.forEach((x, i) => { x.rotation.x = Math.sin(t * 3 + i) * 0.3; }); return; }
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
  } else if (t === 'farm') {   // 第 18 輪：水耕農場＝田地＋角落的淡水過濾塔＋澆水管
    box(g, 3.2, 0.25, 3.2, '#6b4a2b', 0, 0.12, 0);
    for (let i = 0; i < 4; i++) box(g, 3.0, 0.12, 0.35, '#4a321c', 0, 0.28, -1.1 + i * 0.73);
    const crop = new T.Group(); g.add(crop); g.userData.crop = crop;
    for (const s of [-1, 1]) box(g, 0.08, 0.6, 3.3, '#8a6a43', s * 1.65, 0.3, 0);
    const tk = new T.Group(); tk.position.set(2.05, 0, -1.3); g.add(tk);
    cyl(tk, 0.5, 0.55, 1.3, '#6f8faf', 0, 0.65, 0, 10); add(tk, cgeo(0.65, 0.15, 0.45, 10), '#a0b8c8', 0, 1.5, 0);
    const lv = add(tk, cgeo(0.42, 0.42, 0.05, 10), '#4fc3f7', 0, 1.0, 0); g.userData.water = lv;
    box(g, 0.08, 0.08, 2.9, '#9aa3ad', 1.75, 0.55, 0.05); for (let k = 0; k < 4; k++) box(g, 0.06, 0.18, 0.06, '#4fc3f7', 1.75, 0.42, -1.1 + k * 0.73);   // 澆水管
  } else if (t === 'house') {   // 第 18 輪：蒸氣龐克補給屋——鉚釘鐵板牆、黃銅框、圓舷窗、銅管、齒輪、煙囪、銅圓頂
    const BR = '#c8933a', CU = '#b5653a', IRON = '#4a4540', DARK = '#2e2a26';
    box(g, 4.4, 0.3, 3.8, DARK, 0, 0.15, 0);                                  // 底座
    box(g, 4, 2.4, 3.4, '#6b5a48', 0, 1.5, 0);                                 // 牆
    for (let k = 0; k < 5; k++) box(g, 0.12, 2.4, 0.06, BR, -1.8 + k * 0.9, 1.5, -1.72);   // 黃銅肋條
    box(g, 4.1, 0.16, 0.08, BR, 0, 0.42, -1.72); box(g, 4.1, 0.16, 0.08, BR, 0, 2.6, -1.72);
    for (let k = 0; k < 9; k++) box(g, 0.07, 0.07, 0.04, '#e8c070', -1.8 + k * 0.45, 2.6, -1.78);   // 鉚釘
    box(g, 1.0, 1.6, 0.08, '#3a2a1a', 0, 1.1, -1.74); box(g, 1.15, 0.12, 0.1, BR, 0, 1.95, -1.76);   // 門
    add(g, cache('wheel', () => new T.TorusGeometry(0.22, 0.05, 4, 10)), BR, 0.25, 1.1, -1.8);        // 門上的轉輪
    for (const x of [-1.3, 1.3]) { const p = add(g, cache('port', () => new T.TorusGeometry(0.32, 0.08, 5, 12)), BR, x, 1.7, -1.76); add(g, cgeo(0.28, 0.28, 0.04, 12), basic('#ffd27a'), x, 1.7, -1.74).rotation.x = Math.PI / 2; p.rotation.y = 0; }   // 發光圓舷窗
    const dome = add(g, cache('dome', () => new T.SphereGeometry(2.1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2)), CU, 0, 2.7, 0); dome.scale.set(1, 0.6, 0.85);   // 銅圓頂
    add(g, cgeo(0.15, 0.15, 0.5, 8), BR, 0, 4.0, 0); add(g, sgeo(0.2), basic('#7cf0d0'), 0, 4.35, 0);   // 頂上的避雷針燈
    cyl(g, 0.28, 0.32, 1.8, IRON, 1.4, 4.0, 0.9, 8); cyl(g, 0.38, 0.38, 0.18, BR, 1.4, 4.9, 0.9, 8);   // 煙囪
    const smoke = new T.Group(); smoke.position.set(1.4, 5.2, 0.9); g.add(smoke); g.userData.smoke = smoke;
    for (let k = 0; k < 3; k++) add(smoke, sgeo(0.3 + k * 0.08), new T.MeshBasicMaterial({ color: '#cfcfcf', transparent: true, opacity: 0.55, depthWrite: false }), 0, k * 0.6, 0);
    const gear = (x, y, r) => { const gg = new T.Group(); gg.position.set(x, y, -1.82); g.add(gg); add(gg, cache('gear' + r, () => new T.TorusGeometry(r, r * 0.25, 4, 12)), BR, 0, 0, 0); for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; add(gg, bgeo(r * 0.3, r * 0.3, 0.08), BR, Math.cos(a) * r * 1.2, Math.sin(a) * r * 1.2, 0); } return gg; };
    g.userData.gears = [gear(-1.55, 0.85, 0.32), gear(-1.0, 0.65, 0.2)];   // 會轉的齒輪
    for (const z of [-1, 1]) box(g, 0.14, 0.14, 3.0, CU, -2.08, 1.9 + z * 0.35, 0);   // 側面銅管
    cyl(g, 0.45, 0.45, 1.0, CU, -2.4, 0.8, 1.0, 10); box(g, 0.5, 0.12, 0.12, BR, -2.4, 1.35, 1.0);   // 鍋爐桶
  } else if (t === 'coop' || t === 'pond') {
    if (t === 'coop') { box(g, 1.6, 1.1, 1.2, '#d0a060', -0.8, 0.55, 0.8); add(g, cgeo(0, 1.3, 0.7, 4), '#a0522d', -0.8, 1.45, 0.8).rotation.y = Math.PI / 4; }
    else add(g, cgeo(2, 2, 0.12, 14), '#4fa3d8', 0, 0.08, 0);
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; box(g, 0.1, 0.6, 0.1, '#8a6a43', Math.cos(a) * 2.3, 0.3, Math.sin(a) * 2.3); }
    g.userData.pets = new T.Group(); g.add(g.userData.pets);
  } else if (t === 'radar') {
    box(g, 1.6, 1.2, 1.6, '#6f7a86', 0, 0.6, 0); cyl(g, 0.12, 0.15, 3, '#9aa3ad', 0, 2.6, 0);
    const dish = new T.Group(); dish.position.y = 4.1; g.add(dish); g.userData.spin = dish;
    const d = add(dish, cache('dish', () => new T.SphereGeometry(1.3, 10, 5, 0, Math.PI * 2, 0, Math.PI / 3)), '#e8edf2', 0, 0, 0); d.rotation.x = Math.PI / 2.4;
    add(dish, sgeo(0.15), basic('#ff4040'), 0, 0.3, -0.6);
  } else if (t === 'dojo') {
    box(g, 4.6, 0.2, 4.6, '#b08a5a', 0, 0.1, 0);
    for (const [x, z] of [[-1.4, -1.2], [1.4, -1.2], [0, 1.3]]) { cyl(g, 0.3, 0.35, 1.8, '#9a7040', x, 1.1, z, 8); box(g, 1.3, 0.18, 0.18, '#7a5030', x, 1.5, z - 0.3); add(g, sgeo(0.32), '#9a7040', x, 2.2, z); }
    box(g, 0.2, 2.6, 0.2, '#5a3a20', -2.1, 1.3, 2.1); box(g, 0.2, 2.6, 0.2, '#5a3a20', 2.1, 1.3, 2.1); box(g, 4.6, 0.3, 0.3, '#c0392b', 0, 2.6, 2.1);
  } else if (t === 'exchange') {
    box(g, 4.6, 3.0, 3.6, '#e8edf2', 0, 1.5, 0); box(g, 4.9, 0.3, 3.9, '#2c3e50', 0, 3.1, 0);
    for (let k = 0; k < 4; k++) box(g, 0.3, 2.6, 0.3, '#cfd6dd', -1.8 + k * 1.2, 1.3, -1.9);
    const board = box(g, 3.6, 1.0, 0.06, basic('#0a2a1a'), 0, 3.9, -1.0);
    const bars = [0.4, 0.7, 0.5, 0.9, 1.1]; bars.forEach((h, k) => add(g, bgeo(0.4, h * 0.7, 0.05), basic(k % 2 ? '#40e070' : '#ff5050'), -1.2 + k * 0.6, 3.6 + h * 0.35, -1.04));
    add(g, cgeo(0, 0.6, 1.0, 4), '#40e070', 1.9, 4.3, -1.0).rotation.z = -0.6;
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
M.flag = function () {
  const g = new T.Group();
  cyl(g, 0.06, 0.06, 4, '#ddd', 0, 2, 0);
  const f = new T.Mesh(cache('flagp', () => new T.PlaneGeometry(1.92, 1.2)), cache('flagm', () => new T.MeshLambertMaterial({ map: M.flagTexture(), side: T.DoubleSide, transparent: true, alphaTest: 0.3 })));
  f.position.set(0.98, 3.4, 0); g.add(f); g.userData.cloth = f;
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
  } else if (kind === 'skyshrine') { // 第 12 輪：天空裂洞・浮空石塔碎片
    for (let i = 0; i < 4; i++) { const b = box(g, 3.2 - i * 0.5, 1.8, 3.2 - i * 0.5, i % 2 ? '#b9b2d8' : '#d8d2ec', 0, 0.9 + i * 1.8, 0); b.rotation.y = i * 0.3; }
    box(g, 1.0, 1.6, 0.1, '#3a2f6a', 0, 0.8, -1.62);
    add(g, bgeo(0.12, 4.2, 0.06), basic('#c99bff'), 0.7, 3.6, -1.32).rotation.z = 0.15;
    const cr = add(g, cache('octa25', () => new T.OctahedronGeometry(0.25, 0)), basic('#7fe8ff'), 0, 8.4, 0); cr.scale.set(2.4, 4, 2.4);
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; const r = box(g, 0.6, 0.6, 0.6, '#cfc8e8', Math.cos(a) * 2.6, 5 + (i % 2) * 1.4, Math.sin(a) * 2.6); r.rotation.set(a, a, 0); }
  } else if (kind === 'petshop') { // 喵汪星人吸貓擼狗店
    box(g, 5, 3.2, 4, '#f3e3c3', 0, 1.6, 0); box(g, 5.4, 0.3, 4.4, '#8a5a3a', 0, 3.35, 0);
    for (let i = 0; i < 6; i++) { const a = box(g, 0.84, 0.12, 1.1, i % 2 ? '#ffffff' : '#ff7a8a', -2.1 + i * 0.84, 2.7, -2.45); a.rotation.x = 0.45; }
    box(g, 1.1, 2, 0.1, '#6b4a2a', -1.2, 1.0, -2.02); box(g, 1.8, 1.1, 0.08, '#9fd8f0', 1.1, 1.4, -2.02);
    box(g, 3.2, 0.9, 0.15, '#ffd36b', 0, 4.0, -1.9);
    for (const x of [-1.3, 1.3]) add(g, cgeo(0, 0.35, 0.6, 3), '#ffd36b', x, 4.7, -1.9);
    add(g, sgeo(0.28), '#ff9a3a', 0, 4.0, -2.05); for (const [x, y] of [[-0.3, 4.3], [0, 4.4], [0.3, 4.3]]) add(g, sgeo(0.1), '#ff9a3a', x, y, -2.05);
    box(g, 0.5, 0.35, 0.8, '#f2a64a', 2.7, 0.2, -1.2); add(g, sgeo(0.22), '#f2a64a', 2.7, 0.55, -1.55);
  } else if (kind === 'crypt') { // 殭屍王逆襲・陵墓
    box(g, 5, 0.5, 4.6, '#6e6a62', 0, 0.25, 0); box(g, 4.2, 3, 3.6, '#8d877c', 0, 2, 0);
    const pd = add(g, cgeo(0, 2.6, 1.4, 3), '#77726a', 0, 4.2, 0); pd.rotation.y = Math.PI / 2; pd.scale.set(1, 1, 1.4);
    for (const x of [-1.7, -0.6, 0.6, 1.7]) cyl(g, 0.22, 0.25, 3, '#a8a39a', x, 2, -1.95, 8);
    box(g, 1.3, 2.2, 0.12, '#2a2430', 0, 1.6, -1.82); add(g, sgeo(0.32, 1), '#ece6d8', 0, 3.25, -1.9);
    for (const x of [-0.12, 0.12]) add(g, sgeo(0.07), basic('#9dff9d'), x, 3.3, -2.18);
    for (const [x, z] of [[-3.2, -1.5], [3.1, -0.6], [-2.8, 2.3], [2.9, 2.4]]) { const t = box(g, 0.8, 1.1, 0.25, '#9a958a', x, 0.55, z); t.rotation.z = (x > 0 ? -1 : 1) * 0.15; }
    for (const x of [-2.2, 2.2]) { box(g, 0.2, 1.2, 0.2, '#3a3a3a', x, 0.6, -2.6); add(g, sgeo(0.2), basic('#9dff9d'), x, 1.35, -2.6); }
  } else if (kind === 'oldhome') { // 主角的故事・淹水的舊公寓
    const t = new T.Group(); t.rotation.z = -0.08; g.add(t);
    box(t, 4.4, 9, 4, '#c9c2b4', 0, 4.5, 0);
    for (let f = 0; f < 4; f++) for (const x of [-1.2, 1.2]) { box(t, 1.2, 1.1, 0.06, f === 2 && x > 0 ? '#ffd27a' : '#5a7a92', x, 1.6 + f * 2.1, -2.02); box(t, 1.4, 0.12, 0.4, '#9a938a', x, 1.0 + f * 2.1, -2.15); }
    box(t, 0.7, 0.5, 0.45, '#e8e8e8', 2.0, 3.1, -2.3); box(t, 0.7, 0.5, 0.45, '#e8e8e8', -2.0, 7.3, -2.3);
    cyl(t, 0.7, 0.7, 1.2, '#4a7ac0', 1.1, 9.6, 0.8, 10); box(t, 0.08, 1.4, 0.08, '#777', -1.5, 9.7, -1.2);
    box(t, 1.0, 1.8, 0.08, '#6b4a2a', 0, 0.9, -2.03);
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

// ---------------- 神秘商人（兜帽斗篷＋提燈）----------------
M.merchant = function () {
  const g = new T.Group();
  add(g, cgeo(0.5, 0.9, 1.8, 8), '#3a2a5a', 0, 0.9, 0);
  add(g, cgeo(0.1, 0.55, 0.8, 8), '#2a1a4a', 0, 2.1, 0);
  box(g, 0.5, 0.35, 0.05, '#111', 0, 1.95, -0.35);
  for (const s of [-1, 1]) add(g, sgeo(0.06), basic('#ffde59'), s * 0.1, 1.98, -0.38);
  box(g, 0.05, 0.6, 0.05, '#5a3a20', 0.6, 1.3, -0.3); add(g, sgeo(0.18), basic('#ffb040'), 0.6, 0.95, -0.3);
  box(g, 1.6, 0.6, 1.0, '#7a5030', -1.4, 0.3, 0.2); for (let k = 0; k < 3; k++) add(g, sgeo(0.15), basic(['#f06ccb', '#7fd8ff', '#f2c14e'][k]), -1.9 + k * 0.5, 0.75, 0.2);
  const lab = M.label('🪙', { h: 1.4, depthTest: false }); lab.position.y = 3.4; lab.renderOrder = 20; g.add(lab);
  return g;
};
// ---------------- 旗子樣式（底色、材質、邊框、底圖、符號、家徽）----------------
M.drawFlag = function (cx, st, W, H) {
  const u = W / 64;
  cx.save(); cx.scale(u, u); const w = 64, h = 40;
  cx.fillStyle = st.bg; cx.fillRect(0, 0, w, h);
  const fg = st.fg;
  cx.fillStyle = fg; cx.globalAlpha = 0.55;
  if (st.pat === 'hstripe') for (let y = 0; y < h; y += 10) cx.fillRect(0, y, w, 5);
  if (st.pat === 'vstripe') for (let x = 0; x < w; x += 12) cx.fillRect(x, 0, 6, h);
  if (st.pat === 'cross') { cx.fillRect(18, 0, 7, h); cx.fillRect(0, 16, w, 7); }
  if (st.pat === 'diag') for (let k = -h; k < w; k += 10) { cx.beginPath(); cx.moveTo(k, h); cx.lineTo(k + 5, h); cx.lineTo(k + 5 + h, 0); cx.lineTo(k + h, 0); cx.fill(); }
  if (st.pat === 'checker') for (let y = 0; y < h; y += 8) for (let x = (y / 8 % 2) * 8; x < w; x += 16) cx.fillRect(x, y, 8, 8);
  if (st.pat === 'dots') for (let y = 4; y < h; y += 9) for (let x = 4 + (y % 2) * 4; x < w; x += 10) cx.fillRect(x, y, 2, 2);
  cx.globalAlpha = 1;
  // 家徽（在符號後面）
  const CX = 32, CY = 20;
  if (st.crest === 'shield') { cx.fillStyle = 'rgba(0,0,0,.3)'; cx.beginPath(); cx.moveTo(CX - 11, CY - 13); cx.lineTo(CX + 11, CY - 13); cx.lineTo(CX + 11, CY + 2); cx.lineTo(CX, CY + 15); cx.lineTo(CX - 11, CY + 2); cx.closePath(); cx.fill(); cx.strokeStyle = fg; cx.lineWidth = 2; cx.stroke(); }
  if (st.crest === 'circle') { cx.strokeStyle = fg; cx.lineWidth = 2; cx.beginPath(); cx.arc(CX, CY, 13, 0, 7); cx.stroke(); cx.beginPath(); cx.arc(CX, CY, 10, 0, 7); cx.stroke(); }
  if (st.crest === 'laurel') { cx.fillStyle = '#5aa04a'; for (let k = 0; k < 6; k++) for (const s of [-1, 1]) { cx.beginPath(); cx.ellipse(CX + s * (11 + Math.sin(k) * 1), CY + 10 - k * 3.6, 2.4, 1.2, s * 0.7, 0, 7); cx.fill(); } }
  if (st.crest === 'crown') { cx.fillStyle = '#f2c14e'; cx.beginPath(); cx.moveTo(CX - 10, CY - 8); cx.lineTo(CX - 10, CY - 15); cx.lineTo(CX - 5, CY - 11); cx.lineTo(CX, CY - 17); cx.lineTo(CX + 5, CY - 11); cx.lineTo(CX + 10, CY - 15); cx.lineTo(CX + 10, CY - 8); cx.closePath(); cx.fill(); }
  if (st.crest === 'swords') { cx.strokeStyle = '#dfe6ee'; cx.lineWidth = 2.4; cx.beginPath(); cx.moveTo(CX - 14, CY - 14); cx.lineTo(CX + 14, CY + 14); cx.moveTo(CX + 14, CY - 14); cx.lineTo(CX - 14, CY + 14); cx.stroke(); }
  // 符號
  cx.fillStyle = fg; cx.strokeStyle = fg; cx.lineWidth = 2.4; cx.lineCap = 'round';
  const sym = st.sym;
  if (sym === 'anchor') { cx.beginPath(); cx.arc(CX, CY - 8, 2.5, 0, 7); cx.moveTo(CX, CY - 5); cx.lineTo(CX, CY + 9); cx.moveTo(CX - 5, CY - 2); cx.lineTo(CX + 5, CY - 2); cx.moveTo(CX - 8, CY + 3); cx.quadraticCurveTo(CX, CY + 14, CX + 8, CY + 3); cx.stroke(); }
  if (sym === 'skull') { cx.beginPath(); cx.arc(CX, CY - 2, 8, 0, 7); cx.fill(); cx.fillRect(CX - 5, CY + 4, 10, 5); cx.fillStyle = st.bg; cx.fillRect(CX - 5, CY - 4, 4, 4); cx.fillRect(CX + 1, CY - 4, 4, 4); cx.fillRect(CX - 1, CY + 2, 2, 2); }
  if (sym === 'star') { cx.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? 4.5 : 10; cx.lineTo(CX + Math.cos(a) * r, CY + Math.sin(a) * r); } cx.fill(); }
  if (sym === 'heart') { cx.beginPath(); cx.moveTo(CX, CY + 9); cx.bezierCurveTo(CX - 14, CY - 2, CX - 6, CY - 12, CX, CY - 4); cx.bezierCurveTo(CX + 6, CY - 12, CX + 14, CY - 2, CX, CY + 9); cx.fill(); }
  if (sym === 'paw') { cx.beginPath(); cx.ellipse(CX, CY + 4, 6, 5, 0, 0, 7); cx.fill(); [[-7, -3], [-2.5, -7], [2.5, -7], [7, -3]].forEach(([x, y]) => { cx.beginPath(); cx.arc(CX + x, CY + y, 2.4, 0, 7); cx.fill(); }); }
  if (sym === 'cat') { cx.beginPath(); cx.arc(CX, CY + 1, 8, 0, 7); cx.moveTo(CX - 8, CY - 2); cx.lineTo(CX - 7, CY - 11); cx.lineTo(CX - 2, CY - 6); cx.moveTo(CX + 8, CY - 2); cx.lineTo(CX + 7, CY - 11); cx.lineTo(CX + 2, CY - 6); cx.fill(); cx.fillStyle = st.bg; cx.fillRect(CX - 4, CY - 1, 2, 3); cx.fillRect(CX + 2, CY - 1, 2, 3); }
  if (sym === 'sun') { cx.beginPath(); cx.arc(CX, CY, 6, 0, 7); cx.fill(); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; cx.beginPath(); cx.moveTo(CX + Math.cos(a) * 8, CY + Math.sin(a) * 8); cx.lineTo(CX + Math.cos(a) * 12, CY + Math.sin(a) * 12); cx.stroke(); } }
  if (sym === 'wave') { for (const dy of [-5, 2, 9]) { cx.beginPath(); for (let x = -12; x <= 12; x += 1) cx.lineTo(CX + x, CY + dy + Math.sin(x * 0.5) * 2.5); cx.stroke(); } }
  if (sym === 'palm') { cx.beginPath(); cx.moveTo(CX - 1, CY + 12); cx.quadraticCurveTo(CX + 2, CY, CX, CY - 6); cx.stroke(); for (let k = 0; k < 5; k++) { const a = -Math.PI + k * Math.PI / 4; cx.beginPath(); cx.moveTo(CX, CY - 6); cx.quadraticCurveTo(CX + Math.cos(a) * 6, CY - 12, CX + Math.cos(a) * 11, CY - 4 + Math.abs(Math.sin(a)) * -2); cx.stroke(); } }
  if (sym === 't101') { for (let k = 0; k < 4; k++) { cx.beginPath(); cx.moveTo(CX - 4, CY + 10 - k * 5); cx.lineTo(CX + 4, CY + 10 - k * 5); cx.lineTo(CX + 5.5, CY + 5 - k * 5); cx.lineTo(CX - 5.5, CY + 5 - k * 5); cx.closePath(); cx.fill(); } cx.fillRect(CX - 0.6, CY - 16, 1.2, 6); }
  // 材質
  if (st.mat === 'silk') { const gr = cx.createLinearGradient(0, 0, w, h); gr.addColorStop(0, 'rgba(255,255,255,.35)'); gr.addColorStop(0.5, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,.25)'); cx.fillStyle = gr; cx.fillRect(0, 0, w, h); }
  if (st.mat === 'leather') { const R = G.rng(5); cx.fillStyle = 'rgba(60,30,10,.35)'; cx.fillRect(0, 0, w, h); for (let k = 0; k < 140; k++) { cx.fillStyle = `rgba(0,0,0,${R() * 0.25})`; cx.fillRect(R() * w, R() * h, 1, 1); } }
  if (st.mat === 'metal') { cx.fillStyle = 'rgba(255,255,255,.18)'; for (let y = 0; y < h; y += 4) cx.fillRect(0, y, w, 1); cx.fillStyle = 'rgba(0,0,0,.25)'; [4, 60].forEach(x => [4, 36].forEach(y => cx.fillRect(x - 1, y - 1, 2, 2))); }
  if (st.mat === 'rag') { cx.clearRect(0, 0, 0, 0); cx.globalCompositeOperation = 'destination-out'; const R = G.rng(9); for (let y = 0; y < h; y += 3) { const d = 2 + R() * 6; cx.fillRect(w - d, y, d, 3); } for (let k = 0; k < 5; k++) { cx.beginPath(); cx.arc(10 + R() * 44, 5 + R() * 30, 1 + R() * 2, 0, 7); cx.fill(); } cx.globalCompositeOperation = 'source-over'; }
  // 邊框
  const bc = st.border === 'gold' ? '#f2c14e' : fg;
  cx.strokeStyle = bc; cx.lineCap = 'butt';
  if (st.border === 'thin') { cx.lineWidth = 1.5; cx.strokeRect(1.5, 1.5, w - 3, h - 3); }
  if (st.border === 'thick' || st.border === 'gold') { cx.lineWidth = 4; cx.strokeRect(2, 2, w - 4, h - 4); }
  if (st.border === 'double') { cx.lineWidth = 1.5; cx.strokeRect(1.5, 1.5, w - 3, h - 3); cx.strokeRect(5, 5, w - 10, h - 10); }
  if (st.border === 'zigzag') { cx.fillStyle = fg; for (let x = 0; x < w; x += 4) { cx.beginPath(); cx.moveTo(x, h); cx.lineTo(x + 2, h - 4); cx.lineTo(x + 4, h); cx.fill(); cx.beginPath(); cx.moveTo(x, 0); cx.lineTo(x + 2, 4); cx.lineTo(x + 4, 0); cx.fill(); } }
  cx.restore();
};
let flagCanvas = null, flagTex = null;
M.flagTexture = function (st) {
  if (!flagCanvas) { flagCanvas = document.createElement('canvas'); flagCanvas.width = 64; flagCanvas.height = 40; flagTex = new T.CanvasTexture(flagCanvas); flagTex.magFilter = T.NearestFilter; flagTex.minFilter = T.NearestFilter; flagTex.generateMipmaps = false; flagTex.colorSpace = T.SRGBColorSpace; }
  if (st) { const cx = flagCanvas.getContext('2d'); cx.clearRect(0, 0, 64, 40); M.drawFlag(cx, st, 64, 40); flagTex.needsUpdate = true; }
  return flagTex;
};
M.flagURL = function (st, w = 128) { const c = document.createElement('canvas'); c.width = w; c.height = w * 40 / 64; M.drawFlag(c.getContext('2d'), st, c.width, c.height); return c.toDataURL(); };

// ---------------- 第 4 輪：沉沒的地標（只露出上半部）----------------
function landmarkTower(g, x, z, w, h, stone, roof, base = 0) {
  box(g, w, h, w, stone, x, base + h / 2, z);
  box(g, w * 1.12, 0.54, w * 1.12, stone, x, base + h, z);
  box(g, w * 0.29, h * 0.29, 0.16, '#343e42', x, base + h * 0.72, z + w / 2);
  cyl(g, 0, w * 0.8, w * 1.45, roof, x, base + h + w * 0.73, z, 4).rotation.y = Math.PI / 4;
}
function landmarkRoof(g, w, d, h, x, y, z, color) {
  const pivot = new T.Group();
  pivot.position.set(x, y, z);
  pivot.scale.set(w / Math.SQRT2, h, d / Math.SQRT2);
  g.add(pivot);
  cyl(pivot, 0.38, 1, 1, color, 0, 0.5, 0, 4).rotation.y = Math.PI / 4;
  box(g, w * 1.04, 0.4, d * 1.04, color, x, y, z);
}
function landmarkBeam(g, a, b, thickness, color) {
  const start = new T.Vector3(...a), end = new T.Vector3(...b);
  const axis = end.clone().sub(start), mid = start.addScaledVector(axis, 0.5);
  const beam = box(g, thickness, axis.length(), thickness, color, ...mid.toArray());
  beam.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), axis.normalize());
}
function landmarkDome(g, x, y, z, r, height, color) {
  const geo = cache('landmarkDome', () => new T.SphereGeometry(1, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2));
  add(g, geo, color, x, y, z).scale.set(r, height, r);
}
function landmarkCross(g, x, y, z, color) {
  box(g, 0.32, 2.6, 0.32, color, x, y + 1.3, z);
  box(g, 1.46, 0.32, 0.32, color, x, y + 1.65, z);
}
const landmarkModels = {
  giza(g) {
    for (const [x, z, size] of [[-8, -4, 24], [10, 3, 17], [0, 13, 9]]) {
      for (const [level, color] of ['#ae8a59', '#bd9a68', '#ceb07b', '#dfc28d'].entries()) {
        const radius = size * (1 - level / 4) / Math.SQRT2;
        cyl(g, radius - size / 4 / Math.SQRT2, radius, size * 0.17, color, x, -1 + size * 0.17 * (level + 0.5), z, 4).rotation.y = Math.PI / 4;
      }
    }
  },
  burj(g) {
    box(g, 20, 2, 14, '#9c9487', 0, -1, 0);
    for (let i = 0; i < 15; i++) {
      const width = 13 - i * 0.7;
      box(g, width, 1.56, 5.2 - i * 0.2, i % 2 ? '#6cabb9' : '#487787', (13 - width) / 2, i * 1.56, 0);
      box(g, width, 0.14, 0.22, '#e1e9df', (13 - width) / 2, i * 1.56 + 0.7, 2.66 - i * 0.1);
    }
    landmarkBeam(g, [6.5, 0, 0], [6.5, 26, 0], 0.92, '#e9e9dc');
    landmarkBeam(g, [-6.8, 0, 0], [-3, 15, 0], 0.65, '#e9e9dc');
    landmarkBeam(g, [-3, 15, 0], [6.5, 26, 0], 0.65, '#e9e9dc');
    cyl(g, 3.1, 2.65, 0.48, '#748c70', 8.6, 19, 1, 12);
  },
  kyoto(g) {
    box(g, 17, 2, 13, '#6e7260', 0, -1, -3);
    for (const x of [-7, -3.5, 0, 3.5, 7]) for (const z of [2, 6, 10]) {
      box(g, 0.6, 8, 0.6, '#654232', x, 0, z);
      box(g, 0.43, 0.44, 4.4, '#895c3c', x, 1.6, z - 2);
    }
    box(g, 17, 0.7, 18, '#996c48', 0, 4, 2);
    box(g, 13, 5, 9, '#b18b62', 0, 6.7, -2);
    for (const x of [-5, -2.5, 0, 2.5, 5]) box(g, 0.55, 5, 0.34, '#62412f', x, 6.7, 2.62);
    landmarkRoof(g, 17, 12, 3.6, 0, 9.2, -2, '#424945');
  },
  grand(g) {
    box(g, 35, 3.4, 19, '#a48662', 0, 0, 0);
    for (const [y, w] of [[4, 33], [8, 27], [12, 20]]) {
      box(g, w, 3.9, w * 0.52, '#a64435', 0, y, 0);
      for (let x = -w / 2 + 1.8; x < w / 2; x += 3.2) box(g, 1.48, 1.83, 0.11, '#e5bd76', x, y, w * 0.26 + 0.04);
      landmarkRoof(g, w + 3, w * 0.55 + 2, y === 12 ? 3.5 : 1.2, 0, y + 1.95, 0, '#c79a37');
    }
  },
  tokyo(g) {
    const levels = [[-2, 6.8], [7, 4.6], [14, 2.8], [20, 1.25], [28, 0.38]];
    for (let i = 1; i < levels.length; i++) {
      const [y, w] = levels[i], [lowY, lowW] = levels[i - 1];
      const color = i % 2 ? '#c84232' : '#e8e2d3';
      for (const s of [-1, 1]) {
        landmarkBeam(g, [s * lowW, lowY, lowW], [s * w, y, w], 0.64, color);
        landmarkBeam(g, [s * lowW, lowY, -lowW], [s * w, y, -w], 0.64, color);
        landmarkBeam(g, [s * lowW, lowY, lowW], [s * w, y, -w], 0.25, color);
      }
      landmarkBeam(g, [-lowW, lowY, lowW], [w, y, w], 0.25, color);
      box(g, w * 2.35, i === 2 ? 1.2 : 0.38, w * 2.35, color, 0, y, 0);
    }
    cyl(g, 0.14, 0.26, 5, '#c84232', 0, 30.5, 0, 6);
  },
  wall(g) {
    const points = [[-33, -1, -9], [-17, 2, 3], [0, 5, 0], [15, 3, -8], [32, 1, 1]];
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i];
      landmarkBeam(g, a, b, 3.9, '#a59b86');
      for (let k = 1; k < 8; k++) {
        const t = k / 8;
        box(g, 1, 0.7, 4.1, '#c0b29b', a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + 2, a[2] + (b[2] - a[2]) * t);
      }
    }
    for (const [x, y, z] of points) {
      box(g, 5.8, 6, 5.8, '#b2a48a', x, y + 1, z);
      for (const dx of [-2, 2]) for (const dz of [-2, 2]) box(g, 1.35, 0.9, 1.35, '#c3b69b', x + dx, y + 4.4, z + dz);
    }
  },
  angkor(g) {
    for (let i = 0; i < 4; i++) box(g, 42 - i * 7, 1.2, 33 - i * 6, i % 2 ? '#a99b7c' : '#827b61', 0, i * 1.2 - 1, 0);
    for (const [x, z, size] of [[0, 0, 1.28], [-10, -7, 0.83], [10, -7, 0.83], [-10, 7, 0.83], [10, 7, 0.83]]) {
      box(g, size * 6.4, size * 4.2, size * 6.4, '#827963', x, 3 + size * 2.1, z);
      for (let i = 0; i < 6; i++) cyl(g, (3.25 - i * 0.51) * size, (3.55 - i * 0.51) * size, 2.05 * size, i % 2 ? '#988b6d' : '#a59877', x, 3 + size * (5 + i * 1.9), z, 8);
    }
  },
  rome(g) {
    const a = 20, b = 14;
    const columns = 24;
    for (let i = 0; i < columns; i++) {
      const angle = i * Math.PI * 2 / columns;
      const next = (i + 1) * Math.PI * 2 / columns;
      const levels = i < 9 ? 4 : 2;
      const x = a * Math.cos(angle), z = b * Math.sin(angle);
      const xx = a * Math.cos(next), zz = b * Math.sin(next);
      box(g, 1.45, levels * 3.2, 1.45, '#b49b79', x, levels * 1.6 - 1, z);
      for (let level = 0; level < levels; level++) {
        const y = level * 3.2 + 1.8;
        landmarkBeam(g, [x, y, z], [xx, y, zz], 0.86, '#cab696');
        box(g, 1.45, 0.5, 1.45, '#ddc7a6', x, y - 0.63, z);
      }
    }
    cyl(g, 1, 1, 1.5, '#a28c71', 0, -1.6, 0, 24).scale.set(a, 1, b);
  },
  forbidden(g) {
    box(g, 46, 2, 36, '#9b8167', 0, -1, 0);
    for (const side of [-1, 1]) {
      box(g, 44, 4.2, 1, '#8d4238', 0, 1.8, side * 16);
      box(g, 1, 4.2, 32, '#8d4238', side * 21.5, 1.8, 0);
      for (const z of [-15, 15]) {
        box(g, 4.8, 5.4, 4.8, '#a05140', side * 20.8, 3.15, z);
        landmarkRoof(g, 6, 6, 1.6, side * 20.8, 5.8, z, '#be943b');
      }
    }
    for (const [z, w, y] of [[-7, 25, 5], [7, 17, 3.7]]) {
      box(g, w, y, 8, '#aa483b', 0, y / 2, z);
      for (let x = -w / 2 + 2; x < w / 2; x += 3.2) box(g, 0.42, y, 0.38, '#d9794d', x, y / 2, z + 4.15);
      landmarkRoof(g, w + 3, 10, 2.8, 0, y, z, '#ce9c35');
    }
  },
  taj(g) {
    const ivory = '#e0d9c4';
    box(g, 39, 2, 31, '#c1b6a4', 0, -1, 0);
    box(g, 20, 10, 16, ivory, 0, 5, 0);
    for (const x of [-6.2, 0, 6.2]) {
      box(g, 2, 4.7, 0.19, '#8c9698', x, 3, 8.06);
      landmarkDome(g, x, 5.3, 7.97, 1, 1.65, '#8c9698');
    }
    cyl(g, 5.5, 5.5, 2.4, ivory, 0, 11.2, 0, 12);
    landmarkDome(g, 0, 12.4, 0, 6.3, 8.8, ivory);
    cyl(g, 0, 0.33, 2.5, '#ad9c6e', 0, 22.2, 0, 6);
    for (const x of [-17, 17]) for (const z of [-12.5, 12.5]) {
      cyl(g, 0.9, 1.2, 13.5, ivory, x, 6.7, z, 10);
      for (const y of [4.5, 8.7, 13]) cyl(g, 1.42, 1.3, 0.4, '#beb39e', x, y, z, 10);
      landmarkDome(g, x, 14, z, 1.25, 1.7, ivory);
    }
  },
  aztec(g) {
    for (let i = 0; i < 8; i++) {
      box(g, 34 - i * 2.9, 1.5, 30 - i * 2.55, i % 2 ? '#9c896f' : '#b09f7f', 0, i * 1.48 - 0.4, 0);
      box(g, 7, 0.48, 1.34, '#d1bc92', 0, i * 1.48 + 0.2, 16 - i * 1.48);
    }
    for (const x of [-3.6, 3.6]) {
      box(g, 5.5, 4, 5.2, '#a76a53', x, 12.7, 0);
      box(g, 6.2, 0.7, 6, '#c6aa83', x, 15, 0);
      box(g, 1.6, 2.6, 0.22, '#493b35', x, 12.4, 2.68);
    }
  },
  ckm(g) {
    for (let i = 0; i < 6; i++) box(g, 29 - i * 1.7, 0.82, 27 - i * 1.8, '#c9c9bd', 0, i * 0.78 - 0.9, -i * 0.35);
    box(g, 19, 7.6, 17, '#e0dfd3', 0, 7, -2);
    box(g, 6.4, 5.3, 0.3, '#545c61', 0, 5.9, 6.58);
    for (const x of [-4.3, 4.3]) box(g, 0.8, 6.3, 0.9, '#f0eddf', x, 6.7, 6.6);
    cyl(g, 3.2, 14.1, 4.5, '#354963', 0, 13, -2, 8).rotation.y = Math.PI / 8;
    cyl(g, 0, 3.5, 2.6, '#495f79', 0, 16.35, -2, 8);
    cyl(g, 0.19, 0.49, 0.9, '#cab677', 0, 18, -2, 8);
  },
  taichung(g) {
    box(g, 31, 13, 19, '#c4c5b8', 0, 5.2, 0);
    box(g, 30.6, 0.6, 19.4, '#e0dfd1', 0, 11.8, 0);
    for (const [x, y, w, h] of [[-9.3, 5.6, 3.8, 6.5], [0, 6.8, 4, 5], [9.4, 5.3, 3.5, 6.4]]) {
      for (const z of [-9.55, 9.55]) {
        add(g, sgeo(1, 1), '#446675', x, y, z).scale.set(w, h, 0.25);
        for (const offset of [-1, 0, 1]) box(g, 0.13, h * 1.32, 0.15, '#94a7a5', x + offset * w * 0.45, y, z + Math.sign(z) * 0.24);
      }
    }
  },
  president(g) {
    for (const [x, w, h] of [[0, 16, 10], [-14, 15, 6], [14, 15, 6]]) {
      box(g, w, h, 11, '#a95849', x, h / 2 - 1, 0);
      for (let y = 1; y < h - 1; y += 2.1) {
        box(g, w + 0.2, 0.26, 11.25, '#d1bfa8', x, y - 0.9, 0);
        for (let dx = -w / 2 + 1.4; dx < w / 2; dx += 2.3) box(g, 0.78, 1.1, 0.15, '#52514e', x + dx, y, 5.56);
      }
    }
    box(g, 6.3, 12, 6.3, '#a95849', 0, 13, 0);
    for (const y of [10, 14, 18]) box(g, 6.7, 0.44, 6.7, '#d0bda4', 0, y, 0);
    landmarkRoof(g, 7.3, 7.3, 2.6, 0, 19, 0, '#53645f');
  },
  sky85(g) {
    for (const x of [-5, 5]) {
      box(g, 8, 17, 9, '#527c80', x, 7.5, 0);
      for (let y = 2; y <= 15; y += 2.6) box(g, 8.25, 0.22, 9.3, '#94aaa6', x, y, 0);
    }
    box(g, 13, 5, 9.1, '#60888b', 0, 17.5, 0);
    box(g, 7.3, 12, 7.4, '#47777c', 0, 24, 0);
    for (let y = 19; y < 31; y += 2.3) box(g, 7.5, 0.24, 7.6, '#9aadab', 0, y, 0);
    box(g, 1.2, 3.4, 1.15, '#a5aea5', 0, 31.6, 0);
  },
  danjiang(g) {
    box(g, 67, 0.95, 5.2, '#9da8a5', 0, 1.35, 0);
    for (const z of [-2.55, 2.55]) box(g, 67, 0.32, 0.18, '#c8c9ba', 0, 2.02, z);
    landmarkBeam(g, [2, -2, 0], [0, 9, 0], 2.55, '#c0c4b5');
    landmarkBeam(g, [0, 9, 0], [6.3, 27, 0], 1.77, '#d3d6c8');
    for (let i = 0; i < 7; i++) {
      const y = 10 + i * 2.3, x = (y - 9) * 0.35;
      for (const side of [-1, 1]) landmarkBeam(g, [x, y, 0], [side * (6 + i * 4.15), 1.8, side * 1.4], 0.13, '#d0d6cc');
    }
  },
  notredame(g) {
    const limestone = '#b3a691', roof = '#596262';
    box(g, 16, 8.5, 26, limestone, 0, 3.1, 0);
    landmarkRoof(g, 14, 22, 5, 0, 7.4, -2, roof);
    for (const x of [-5, 5]) {
      box(g, 5.7, 17, 5.8, limestone, x, 7.5, 11);
      for (const d of [-1.25, 1.25]) box(g, 0.75, 3.8, 0.15, '#514d45', x + d, 11.6, 13.96);
      box(g, 6.1, 0.65, 6.2, '#cbbb9e', x, 15.95, 11);
      for (const z of [-9, -4, 1, 6]) landmarkBeam(g, [x * 1.95, 0, z], [x * 1.4, 6, z], 0.74, limestone);
    }
    cyl(g, 1.86, 1.86, 0.24, '#546277', 0, 6.7, 13.2, 14).rotation.x = Math.PI / 2;
    cyl(g, 0.03, 0.68, 6.8, roof, 0, 15.4, -1, 6);
  },
  stpeter(g) {
    const stone = '#c2b6a1';
    box(g, 18, 9, 22, stone, 0, 4, -5);
    box(g, 30, 7.7, 7, stone, 0, 3.4, 7);
    for (let x = -13; x <= 13; x += 2.6) cyl(g, 0.38, 0.49, 7, '#e0d3ba', x, 3.7, 10.7, 8);
    box(g, 31, 1, 7.4, '#d6c8ae', 0, 7.45, 7);
    cyl(g, 6.2, 6.2, 3.4, stone, 0, 10.15, -5, 14);
    landmarkDome(g, 0, 11.85, -5, 6.4, 7.9, '#798786');
    landmarkTower(g, 0, -5, 1.8, 2, stone, '#777d77', 19.2);
    landmarkCross(g, 0, 22.25, -5, '#c9ab69');
  },
  sagrada(g) {
    const stone = '#aa8d70';
    box(g, 20, 10, 24, stone, 0, 4, 0);
    for (const z of [-7.8, 7.8]) for (const x of [-7.5, -3.6, 3.6, 7.5]) {
      const h = Math.abs(x) > 5 ? 20 : 24;
      cyl(g, 0.48, 2.02, h, stone, x, h / 2, z, 8);
      for (let y = 8; y < h; y += 3.4) cyl(g, 1.95 - y * 0.055, 2.05 - y * 0.055, 0.42, '#c6ab84', x, y, z, 8);
      add(g, sgeo(0.68), z < 0 ? '#788f78' : '#b46c54', x, h + 0.18, z);
    }
    cyl(g, 0.4, 2.5, 19, '#bc9f7f', 0, 19.25, 0, 10);
    landmarkCross(g, 0, 28.8, 0, '#d8c6a6');
  },
  cologne(g) {
    const stone = '#797b70', roof = '#485250';
    box(g, 17, 10, 26, stone, 0, 4, -1);
    landmarkRoof(g, 16, 19, 4.6, 0, 9, -4, roof);
    for (const x of [-5.4, 5.4]) {
      landmarkTower(g, x, 9, 5.5, 19, stone, roof);
      for (const dx of [-2.45, 2.45]) for (const dz of [-2.38, 2.38]) {
        landmarkTower(g, x + dx, 9 + dz, 0.92, 4.7, '#949287', roof, 14);
      }
      landmarkCross(g, x, 26.9, 9, '#a8a294');
    }
    for (const z of [-10, -4, 2]) for (const side of [-1, 1]) landmarkBeam(g, [side * 10.2, 0, z], [side * 7.8, 7, z], 0.68, stone);
  },
  florence(g) {
    const stone = '#d8cbbb', tile = '#a7523b';
    box(g, 25, 8, 18, stone, -4, 3.1, 0);
    landmarkRoof(g, 22, 16, 3, -5, 7.1, 0, '#718172');
    cyl(g, 8, 8, 6, stone, 6, 8.4, 0, 8);
    landmarkDome(g, 6, 11.4, 0, 8.3, 10, tile);
    landmarkTower(g, 6, 0, 1.4, 2.1, stone, '#aa593f', 21);
    box(g, 5.8, 19, 5.8, stone, -13.5, 8.4, 11);
    for (const y of [3, 7, 11, 15, 18]) {
      box(g, 6.05, 0.52, 6.05, '#759083', -13.5, y, 11);
      box(g, 1.35, 1.85, 0.15, '#675e56', -13.5, y - 1.3, 13.98);
    }
  },
  basil(g) {
    box(g, 29, 2.3, 24, '#9d5f50', 0, -0.8, 0);
    const towers = [[0, 0, 15, '#559684'], [-7, -5, 10.5, '#bfa044'], [7, -5, 10.5, '#a7464d'], [-7, 5, 9, '#537a9d'], [7, 5, 9, '#669f63'], [0, 8, 8.2, '#bb8246'], [0, -8, 8.2, '#9c4153']];
    for (const [x, z, h, roof] of towers) {
      cyl(g, 2.45, 2.9, h, '#aa6555', x, h / 2, z, 8);
      cyl(g, 2.15, 2.5, 0.6, '#d4b691', x, h, z, 8);
      const onion = cache('onionDome', () => new T.LatheGeometry([[0.04, 0], [0.72, 0.18], [1, 0.42], [0.8, 0.66], [0.37, 0.83], [0.02, 1]].map(([r, y]) => new T.Vector2(r, y)), 14));
      add(g, onion, roof, x, h + 0.15, z).scale.set(2.75, 5.2, 2.75);
      landmarkCross(g, x, h + 5.1, z, '#d9bd72');
    }
  },
};
M.landmark = function (id) {
  const g = new T.Group();
  if (id === 'liberty') {
    const c = '#6fa58f', d = '#5a8a76';
    box(g, 8, 6, 8, '#9a9080', 0, -2, 0); box(g, 6, 3, 6, '#a89e8e', 0, 2.5, 0);
    add(g, cgeo(1.6, 2.8, 9, 8), c, 0, 8.5, 0);
    box(g, 2.4, 2.2, 2.0, c, 0, 14, 0); box(g, 1.6, 1.8, 1.6, c, 0, 16, 0);
    for (let k = 0; k < 7; k++) { const a = -Math.PI / 2 + (k - 3) * 0.35, sp = add(g, cgeo(0, 0.25, 1.6, 4), d, Math.sin(a) * 0.9, 17.4, Math.cos(a) * 0.9 - 0.3); sp.rotation.x = -0.5; sp.rotation.z = -Math.sin(a) * 0.5; }
    const arm = box(g, 0.8, 5, 0.8, c, 1.5, 17.5, 0); arm.rotation.z = -0.2;
    add(g, cgeo(0.7, 0.4, 1.2, 8), '#c8a050', 2.0, 20.4, 0); add(g, cgeo(0, 0.6, 1.4, 6), basic('#ffb040'), 2.0, 21.6, 0);
    box(g, 1.6, 2, 0.4, d, -1.4, 12, -0.8).rotation.z = 0.3;
    g.rotation.z = 0.12;
  } else if (id === 'sphinx') {
    const c = '#d8b878', d = '#b89858';
    box(g, 7, 4, 16, c, 0, 0, 0);
    for (const s2 of [-1, 1]) box(g, 2.2, 1.6, 6, d, s2 * 2.4, -0.8, -9.5);
    box(g, 5, 5, 4.4, c, 0, 4.4, -7);
    box(g, 6.4, 4.6, 3.4, '#2e5aa8', 0, 5, -6.4); for (let k = 0; k < 4; k++) box(g, 6.5, 0.4, 3.5, '#f2c14e', 0, 3.2 + k * 1.1, -6.4);
    box(g, 4, 3.6, 0.3, c, 0, 4.6, -9.2); box(g, 0.8, 0.5, 0.2, '#3a2a1a', -0.9, 5.4, -9.4); box(g, 0.8, 0.5, 0.2, '#3a2a1a', 0.9, 5.4, -9.4);
    g.position.y = -1.5;
  } else if (id === 'eiffel') {
    const c = '#7a5a40';
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const l = box(g, 1.2, 16, 1.2, c, sx * 4.2, 0, sz * 4.2); l.rotation.x = sz * 0.22; l.rotation.z = -sx * 0.22; }
    box(g, 9, 0.8, 9, c, 0, 7.5, 0);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const l = box(g, 0.8, 12, 0.8, c, sx * 1.6, 13.5, sz * 1.6); l.rotation.x = sz * 0.12; l.rotation.z = -sx * 0.12; }
    box(g, 4.4, 0.6, 4.4, c, 0, 19.5, 0); add(g, cgeo(0.3, 1.0, 12, 4), c, 0, 25.5, 0).rotation.y = Math.PI / 4;
    add(g, sgeo(0.4), basic('#ffde59'), 0, 31.6, 0);
    for (let k = 0; k < 6; k++) box(g, 8.8 - k * 0.6, 0.15, 0.15, '#5a4030', 0, 1 + k * 1.1, 4.3 - k * 0.2);
    g.rotation.x = 0.08;
  } else if (id === 'pisa') {
    const t2 = new T.Group(); t2.rotation.z = 0.28; g.add(t2);
    for (let k = 0; k < 7; k++) {
      cyl(t2, 3, 3, 3.2, '#f4f0e6', 0, k * 3.4, 0, 14);
      cyl(t2, 3.3, 3.3, 0.4, '#d8d0c0', 0, k * 3.4 + 1.6, 0, 14);
      for (let a = 0; a < 10; a++) { const an = a / 10 * Math.PI * 2; box(t2, 0.5, 2.2, 0.2, '#9a9080', Math.cos(an) * 3.05, k * 3.4, Math.sin(an) * 3.05).rotation.y = -an; }
    }
    cyl(t2, 2.2, 2.4, 2.6, '#f4f0e6', 0, 24.5, 0, 12);
    g.position.y = -5;
  } else if (id === 'torii') {
    const red = '#ad3a31', trim = '#312a2f';
    for (const side of [-1, 1]) {
      const pillar = cyl(g, 0.9, 1.14, 14, red, side * 5, 4.1, 0, 10);
      pillar.rotation.z = side * 0.035;
      cyl(g, 1.3, 1.3, 1.6, trim, side * 5.25, 0.2, 0, 10);
      box(g, 0.76, 4.3, 0.8, '#793931', side * 7.2, -0.25, 2.2);
    }
    box(g, 16.4, 0.72, 0.9, red, 0, 7.2, 0);
    box(g, 18.1, 1.05, 1.36, red, 0, 11.0, 0);
    box(g, 18.7, 0.45, 1.66, trim, 0, 11.72, 0);
    for (const side of [-1, 1]) {
      box(g, 3.4, 0.65, 1.62, trim, side * 9.0, 12.0, 0).rotation.z = side * 0.18;
    }
    box(g, 1.45, 2.6, 0.54, '#6e2c2d', 0, 9.0, 0);
    box(g, 0.82, 1.8, 0.09, '#d09d72', 0, 9.0, 0.32);
  } else if (id === 'moai') {
    const stone = '#7b8073', weathered = '#575f55';
    box(g, 30, 2.4, 10, weathered, 0, -2, 0);
    for (const [x, z, scale, tilt] of [[-9, 0, 0.79, -0.12], [0, -1.3, 1.0, 0.04], [8.5, 0.8, 0.65, 0.13]]) {
      const m = new T.Group(); m.position.set(x, -1.4, z); m.scale.setScalar(scale); m.rotation.z = tilt; g.add(m);
      box(m, 4.3, 6.2, 3.4, weathered, 0, 3, 0);
      box(m, 3.75, 8.7, 3.8, stone, 0, 9.3, 0);
      box(m, 4.1, 0.8, 0.82, '#919582', 0, 11.5, 2.0);
      box(m, 1.1, 3.15, 1.3, '#939784', 0, 9.7, 2.35);
      box(m, 2.06, 0.37, 0.25, '#4a524a', 0, 8.0, 1.98);
      box(m, 2.85, 1.05, 0.46, weathered, 0, 6.8, 1.99);
      for (const side of [-1,1]) box(m, 0.48, 3.5, 1.2, '#656f61', side * 1.96, 9.8, 0.42);
    }
  } else if (id === 'opera') {
    box(g, 36, 3.8, 22, '#947b68', 0, -1.7, 0);
    box(g, 34, 1.1, 20, '#b09b88', 0, 0.15, 0);
    box(g, 27, 2.7, 14, '#66584e', -0.8, 1.2, 0);
    for (let i = 0; i < 6; i++) box(g, 1.4, 1.7, 0.14, '#4b6673', -10 + i * 4, 1.55, 7.06);
    const shellGeo = cache('operaShell', () => new T.SphereGeometry(1, 11, 7, 0, Math.PI * 2, 0, Math.PI / 2));
    for (const [x, z, h, rotation] of [[-10, -2, 7.8, -0.43], [-5, -2.8, 10, -0.34], [1, -3.6, 12.7, -0.38],
      [5, 4.0, 7.1, -0.40], [10, 3.6, 9.0, -0.31], [13, -3.0, 5.5, -0.2]]) {
      const roof = new T.Group(); roof.position.set(x, 2.15, z); roof.rotation.z = rotation; g.add(roof);
      const shell = add(roof, shellGeo, '#e9e4d0', 0, 0, 0); shell.scale.set(5.0, h, 3.4);
      const glass = box(roof, 7.4, 1.15, 0.38, '#597782', -0.20, 0.52, 2.05);
      glass.rotation.y = -0.08;
      for (const rib of [-2.3, 0, 2.3]) box(roof, 0.24, 1.3, 0.42, '#cdc7b2', rib, 0.55, 2.12);
    }
    for (let step = 0; step < 4; step++) box(g, 12.5 + step * 1.3, 0.33, 1.15, '#ae9581', 1.3, 0.3 - step * 0.26, 7.6 + step * 0.8);
  }
  if (landmarkModels[id]) landmarkModels[id](g);
  return g;
};
// ---------------- 第 4 輪：馬爾地夫中央的兩層茅草華麗別墅（霓虹燈）----------------
M.villa = function () {
  const g = new T.Group(), neon = [];
  box(g, 16, 0.6, 14, '#e8dcc0', 0, 0.3, 0);
  add(g, bgeo(8, 0.1, 5), basic('#2bd0c8'), 3, 0.65, 4.5);   // 無邊際泳池
  // 一樓
  box(g, 12, 4, 9, '#f6eedc', 0, 2.6, -1);
  box(g, 10, 2.6, 0.12, '#7fd0f0', 0, 2.4, 3.52);
  for (let k = 0; k < 6; k++) cyl(g, 0.22, 0.22, 4, '#a07a4a', -5.6 + k * 2.24, 2.6, 3.8, 6);
  box(g, 13.2, 0.4, 10.4, '#8a6a43', 0, 4.8, -1);
  // 二樓
  box(g, 9, 3.4, 7, '#f6eedc', 0, 6.7, -1.6);
  box(g, 7, 2, 0.12, '#7fd0f0', 0, 6.7, 1.92);
  box(g, 10.4, 0.2, 2.4, '#a07a4a', 0, 5.1, 3.0); for (let k = 0; k < 9; k++) box(g, 0.1, 0.9, 0.1, '#7a5a3a', -4.8 + k * 1.2, 5.6, 4.1);
  // 茅草屋頂（兩層）
  const r1 = add(g, cgeo(0, 10.5, 3.2, 4), '#c8a060', 0, 10.0, -1.6); r1.rotation.y = Math.PI / 4; r1.scale.set(1, 1, 0.75);
  const r2 = add(g, cgeo(0, 6.4, 2.6, 4), '#b08848', 0, 12.4, -1.6); r2.rotation.y = Math.PI / 4; r2.scale.set(1, 1, 0.75);
  add(g, sgeo(0.4), '#8a6a3a', 0, 13.8, -1.6);
  // 霓虹燈：沿著兩層樓的屋簷、還有一個大大的愛心
  const nc = ['#ff3ab0', '#3af0ff', '#ffe03a', '#8a5aff'];
  [[12.4, 4.55, 3.55], [9.4, 8.45, 1.95]].forEach(([w, y, z], i) => { const m = add(g, bgeo(w, 0.18, 0.18), basic(nc[i]), 0, y, z); neon.push(m); for (const s2 of [-1, 1]) { const v = add(g, bgeo(0.18, i ? 3.4 : 4, 0.18), basic(nc[i + 2]), s2 * w / 2, y - (i ? 1.7 : 2), z); neon.push(v); } });
  const heart = new T.Group(); heart.position.set(0, 9.6, 1.98); g.add(heart);
  for (let k = 0; k < 20; k++) { const a = k / 20 * Math.PI * 2, x = 16 * Math.pow(Math.sin(a), 3) / 18, y = (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 18; const m = add(heart, bgeo(0.22, 0.22, 0.1), basic('#ff3ab0'), x, y, 0); neon.push(m); }
  const sign = M.label('VILLA', { h: 1.2, color: '#3af0ff', stroke: '#13263a' }); sign.position.set(0, 6.0, 3.7); g.add(sign);
  g.userData.neon = neon;
  return g;
};
// ---------------- 第 4 輪：艾路貓（灰貓戴橡果頭盔）----------------
// 派拉蒙：浮在空中的小嚮導（原創造型：薄荷綠短髮、貝殼髮夾、深藍小斗篷、透明小鰭）
M.paramon = function () {
  const g = new T.Group(), b = new T.Group(); g.add(b); g.userData.body = b;
  add(b, cgeo(0.16, 0.34, 0.5, 8), '#2f4f9a', 0, 0.25, 0);
  cyl(b, 0.36, 0.36, 0.05, '#f2c14e', 0, 0.02, 0, 8);
  box(b, 0.1, 0.1, 0.03, '#f2c14e', 0, 0.36, -0.2);
  add(b, sgeo(0.32, 1), '#ffe3cf', 0, 0.75, 0);
  add(b, cache('phair', () => new T.SphereGeometry(0.35, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55)), '#7fd6c8', 0, 0.77, 0.03);
  for (const s of [-1, 1]) { box(b, 0.12, 0.32, 0.12, '#7fd6c8', s * 0.29, 0.62, -0.06); box(b, 0.07, 0.1, 0.02, '#1d2a44', s * 0.11, 0.76, -0.31); box(b, 0.09, 0.04, 0.02, '#ff9ab0', s * 0.19, 0.67, -0.29); }
  add(b, cgeo(0, 0.11, 0.07, 6), '#ff9ab0', 0.2, 1.03, -0.12).rotation.x = -0.5;
  for (const s of [-1, 1]) { const f = add(b, bgeo(0.03, 0.26, 0.36), basic('#bfefff', { transparent: true, opacity: 0.7 }), s * 0.34, 0.35, 0.08); f.rotation.z = s * 0.45; }
  return g;
};
M.palico = function () {
  const g = new T.Group(), c = '#9aa0a8';
  box(g, 0.5, 0.6, 0.4, c, 0, 0.5, 0); box(g, 0.56, 0.4, 0.46, '#7a5a30', 0, 0.62, 0);
  const h = new T.Group(); h.position.y = 1.1; g.add(h);
  box(h, 0.56, 0.48, 0.48, c, 0, 0, 0);
  for (const s2 of [-1, 1]) { add(h, cgeo(0, 0.12, 0.24, 4), c, s2 * 0.18, 0.32, 0).rotation.y = Math.PI / 4; box(h, 0.08, 0.1, 0.02, '#2a6a2a', s2 * 0.12, 0.02, -0.25); }
  add(h, cache('acorn', () => new T.SphereGeometry(0.34, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2)), '#8a5a2a', 0, 0.18, 0);
  box(g, 0.08, 0.4, 0.08, c, 0, 0.6, 0.3).rotation.x = 0.6;
  box(g, 0.06, 0.6, 0.06, '#c8ccd2', 0.32, 0.6, -0.1);
  return g;
};
})();
