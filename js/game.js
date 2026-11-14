// 遊戲邏輯：存檔、航行（圈圈＋柴油）、上岸、採集、建造、種田、養動物、戰鬥、海怪、釣魚、日夜天氣、生存（補給／情緒）、摸狗、裝備、船隻改造、教學
window.G = window.G || {};
(function () {
const G = window.G, D = G.D, W = G.W, M = G.M, R = G.R, T = THREE;
const SAVE_KEY = 'maldives-save-v2';
const now = () => Date.now() + (G.skew || 0);
const rnd = (a, b) => a + Math.random() * (b - a);
const ri = (a, b) => G.rint(a, b);
let S = null, noSave = false;
const RT = G.RT = { loaded: new Map(), sea: [], boat: { dest: null, spd: 0, cds: {} }, p: { x: 0, z: 0, y: 1, dest: null, act: null, cd: 0, anim: 'idle', at: 0, dx: 1, dz: 0 },
  dog: { x: 0, z: 0, cd: 0, anim: 'idle', at: 0, dx: 1, dz: 0, happy: 0 }, fish: null, place: null, focus: null, combatT: -99, flash: 0, streamT: 0, seaT: 20, dig: 100, msgT: 0,
  petCd: 0, moodHint: 30, evT: 180, fuelT: 0, rainbow: 0 };

function newSave() {
  return {
    v: 2, name: '', look: { gender: 'm', hair: D.HAIR[0], skin: D.SKIN[1], hairStyle: 'long' }, dog: { breed: 'shiba', coat: 0, name: '小柴' },
    time: 7 * 60, weather: { k: 'sun', left: 300 }, hp: 100, sup: 85, mood: 80,
    inv: { can: 3, water: 4, seed_potato: 3 }, gear: Object.assign({ head: null, acc: null }, D.START_GEAR), own: { cutter: 1, tee: 1, slippers: 1 }, rod: false,
    ship: { lv: { hull: 1, bow: 1, engine: 1, cabin: 1, cannon: 0, harpoon: 0, missile: 0 }, look: { hull: 0, bow: 0, engine: 0, cabin: 0, cannon: 0, harpoon: 0, missile: 0 }, hp: 240 },
    boat: { x: 0, z: 0, yaw: 0 }, ring: 1,
    land: null, px: 0, pz: 0, landAt: null,
    isl: {}, lore: [], seen: [0], tut: 0, tutHide: false, sunsetDay: 0,
    stats: { sailed: 0, fish: 0, ate: 0, pets: 0, landed: 0, wood: 0, built: {}, planted: 0, kills: 0, seaKills: 0 },
    done: false, created: false,
  };
}
function load() {
  let v = null;
  try { v = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) { v = null; }
  const d = newSave();
  if (!v || v.v !== 2) return d;
  const o = Object.assign(d, v);
  ['look', 'dog', 'gear', 'own', 'boat', 'stats', 'weather'].forEach(k => { o[k] = Object.assign(newSave()[k], v[k] || {}); });
  o.ship = { lv: Object.assign(newSave().ship.lv, (v.ship || {}).lv || {}), look: Object.assign(newSave().ship.look, (v.ship || {}).look || {}), hp: (v.ship || {}).hp || 240 };
  o.stats.built = o.stats.built || {};
  return o;
}
function save() { if (noSave || !S) return; try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) { /* 無痕模式 */ } }
const islS = id => (S.isl[id] = S.isl[id] || { flag: false, b: [], n: {}, m: {}, lore: false, dsl: false });
const has = cost => Object.entries(cost || {}).every(([k, n]) => (S.inv[k] || 0) >= n);
const pay = cost => Object.entries(cost || {}).forEach(([k, n]) => { S.inv[k] -= n; });
const give = (bag, p, silent) => {
  const parts = [];
  Object.entries(bag || {}).forEach(([k, n]) => { if (n > 0) { S.inv[k] = (S.inv[k] || 0) + n; parts.push(`${D.ITEMS[k].i}${D.ITEMS[k].n}+${n}`); } });
  if (parts.length && p) R.float(parts.join(' '), p, 'loot');
  if (parts.length && !silent) toast(parts.join('　'), 'good');
  return parts;
};
const rollDrops = drops => { const o = {}; Object.entries(drops).forEach(([k, [a, b]]) => { const n = ri(a, b); if (n > 0) o[k] = n; }); return o; };
const toast = (m, c) => G.UI && G.UI.toast(m, c);
const hour = () => (S.time % 1440) / 60;
const isNight = () => { const h = hour(); return h >= 19.5 || h < 5.5; };
const curIsl = () => (S.land == null ? null : W.islands[S.land]);
const V = (x, y, z) => new T.Vector3(x, y, z);

// ---------------- 能力值 ----------------
function stats() {
  const o = { atk: 4, def: 0, hp: 100, spd: 0, moodRes: 0, pet: 0 };
  D.SLOTS.forEach(sl => { const e = D.EQUIP[S.gear[sl]]; if (!e) return; ['atk', 'def', 'hp', 'spd', 'moodRes', 'pet'].forEach(k => { o[k] += e[k] || 0; }); });
  o.maxHp = o.hp;
  o.mood = S.mood >= D.MOOD_HI ? 'hi' : S.mood < D.MOOD_LO ? 'lo' : 'mid';
  o.atkFinal = Math.round(o.atk * (o.mood === 'hi' ? 1.15 : o.mood === 'lo' ? 0.7 : 1));
  o.speed = 6 * (1 + o.spd / 100) * (o.mood === 'lo' ? 0.8 : 1);
  return o;
}
function shipStats() {
  const L = S.ship.lv, H = D.SHIP;
  return {
    hp: H.hull.hp[L.hull] + H.cabin.hp[L.cabin], def: H.hull.def[L.hull] + H.bow.def[L.bow], speed: H.engine.speed[L.engine], ram: H.bow.ram[L.bow], mood: H.cabin.mood[L.cabin],
    atk: ['cannon', 'harpoon', 'missile'].reduce((a, k) => a + H[k].dmg[L[k]], 0),
  };
}
const maxHp = () => stats().maxHp;
const boatMax = () => shipStats().hp;
function addMood(n, p) {
  const before = S.mood; S.mood = Math.max(0, Math.min(100, S.mood + n));
  if (p && n > 0) R.float(`💗+${Math.round(S.mood - before)}`, p, 'mood');
}

// ---------------- 角色外觀（天空裂洞物語的人物模組）----------------
function rigLook(src) {
  const s = src || S, g = s.gear, eq = k => D.EQUIP[g[k]];
  return {
    gender: s.look.gender, hair: s.look.hair, skin: s.look.skin, hairStyle: s.look.gender === 'f' ? s.look.hairStyle : undefined, cls: 'villager',
    hw: eq('head') ? eq('head').hw : null,
    weapon: eq('weapon') ? Object.assign({}, eq('weapon').look) : { type: 'cutter', color: '#f2c14e' },
    armor: eq('body') ? Object.assign({}, eq('body').look) : null,
    boots: eq('feet') ? Object.assign({}, eq('feet').look) : null,
    accessory: eq('acc') ? Object.assign({}, eq('acc').look) : null,
  };
}
function personSheet() {
  G.RIG.SCALE = 1;
  const sh = G.RIG.sheet(rigLook()), total = Math.round(sh.canvas.width / sh.fw), frames = {};
  Object.entries(sh.frames).forEach(([a, xs]) => { frames[a] = xs.map(x => Math.round(x / sh.fw)); });
  return { canvas: sh.canvas, total, fw: sh.fw, fh: sh.fh, frames };
}

// ---------------- 模型 ----------------
const MD = { boat: null, pm: null, dm: null, cm: null, bob: null, mark: null, t101: null };
function rebuildBoat() {
  const old = MD.boat; if (old) { R.remove(old.g); R.picks.delete(old.g); }
  MD.boat = M.boat(S.ship); MD.boat.g.rotation.order = 'YXZ'; R.add(MD.boat.g);
  MD.boat.g.userData.pick = { kind: 'boat' }; R.picks.add(MD.boat.g);
  if (!MD.cm) MD.cm = R.sprite(G.PETS.catSheet(), 0.95, G.PETS.CAT_FOOT / G.PETS.CAT_FH);
  MD.boat.g.add(MD.cm.g); MD.cm.g.position.copy(MD.boat.seat.cat);
  seatAll();
}
function rebuildPerson() {
  const par = MD.pm && MD.pm.g.parent;
  if (MD.pm) { R.remove(MD.pm.g); MD.pm.dispose(); }
  const sh = personSheet();
  MD.pm = R.sprite(sh, 2.9, G.RIG.ORIGIN_Y); MD.pm.frames = sh.frames;
  if (par) par.add(MD.pm.g); seatAll();
}
function rebuildDog() {
  if (MD.dm) { R.remove(MD.dm.g); MD.dm.dispose(); }
  const sh = G.PETS.dogSheet(S.dog);
  MD.dm = R.sprite(sh, 1.75, G.PETS.DOG_FOOT / G.PETS.DOG_FH); MD.dm.frames = sh.frames;
  MD.dm.spr.userData.pick = { kind: 'dog' };
  seatAll();
}
function seatAll() {
  if (!MD.boat) return;
  if (S.land == null) {
    if (MD.pm) { MD.boat.g.add(MD.pm.g); MD.pm.g.position.copy(MD.boat.seat.player); }
    if (MD.dm) { MD.boat.g.add(MD.dm.g); MD.dm.g.position.copy(MD.boat.seat.dog); }
  } else {
    if (MD.pm) R.add(MD.pm.g);
    if (MD.dm) R.add(MD.dm.g);
  }
}

// ---------------- 島嶼載入（靠近才建模）----------------
function stream(force) {
  if (!force && (RT.streamT -= RT.dt) > 0) return;
  RT.streamT = 0.5;
  const cx = S.land != null ? RT.p.x : S.boat.x, cz = S.land != null ? RT.p.z : S.boat.z;
  for (const isl of W.islands) {
    const d = Math.hypot(isl.x - cx, isl.z - cz) - isl.r, L = RT.loaded.get(isl.id);
    if (!L && d < 380) loadIsl(isl);
    else if (L && d > 470 && S.land !== isl.id) unloadIsl(L);
    if (d < 200 && !S.seen.includes(isl.id)) S.seen.push(isl.id);
  }
}
function loadIsl(isl) {
  const v = R.buildIsland(isl), st = islS(isl.id), t = now();
  const L = { isl, g: v.g, nodes: v.nodes, ruin: v.ruin, marker: v.marker, mons: [], blds: [], flag: null, barrel: null };
  v.nodes.forEach((m, i) => { m.visible = !(st.n[i] > t); });
  if (v.marker && st.lore) v.marker.visible = false;
  if (isl.diesel && !st.dsl) {
    const b = M.barrel(); b.position.set(isl.diesel.x, W.groundY(isl, isl.diesel.x, isl.diesel.z), isl.diesel.z); b.userData.pick = { kind: 'diesel', isl };
    const mk = M.label('⛽', { h: 2, depthTest: false }); mk.position.y = 5; mk.renderOrder = 20; b.add(mk);
    L.g.add(b); L.barrel = b;
  }
  isl.mons.forEach((d, i) => { if (!(st.m[i] > t)) L.mons.push(spawnMon(L, d, i)); });
  st.b.forEach((b, i) => addBld(L, b, i));
  if (st.flag) addFlag(L);
  RT.loaded.set(isl.id, L);
  return L;
}
function unloadIsl(L) { L.mons.forEach(m => R.bars.delete(m.bar)); R.dropIsland(L); RT.loaded.delete(L.isl.id); }
const MON_H = { crab: 1.5, boar: 1.9, gull: 1.2, golem: 4.4 };
function spawnMon(L, d, i) {
  const B = D.MON[d.t], lv = L.isl.lv, mul = D.lvMul(lv), parts = M.mon(d.t, lv);
  const m = { i, t: d.t, x: d.x, z: d.z, hx: d.x, hz: d.z, hp: Math.round(B.hp * mul.hp), max: Math.round(B.hp * mul.hp), dmg: Math.round(B.dmg * mul.dmg), r: B.r, cd: 0, atk: 0, aggro: false, wt: 0, wx: d.x, wz: d.z, parts, face: Math.random() * 6 };
  const bar = M.bar(1.4); bar.position.y = MON_H[d.t] * (1 + (lv - 1) * 0.08) + (B.fly ? 2.4 : 0); bar.visible = false; parts.g.add(bar); R.bars.add(bar); m.bar = bar;
  parts.g.userData.pick = { kind: 'mon', m };
  const lab = M.label(`Lv${lv} ${B.n}`, { h: 0.5 }); lab.position.y = bar.position.y + 0.45; parts.g.add(lab);
  L.g.add(parts.g);
  parts.g.position.set(m.x, W.groundY(L.isl, m.x, m.z) + (B.fly ? 2.4 : 0), m.z); parts.g.rotation.y = m.face;
  return m;
}
function addBld(L, b, i) {
  const mesh = M.building(b.t); mesh.position.set(b.x, W.groundY(L.isl, b.x, b.z) - 0.05, b.z); mesh.rotation.y = b.rot || 0;
  mesh.userData.pick = { kind: 'bld', isl: L.isl, bi: i }; L.g.add(mesh);
  L.blds[i] = { b, mesh, pets: [] };
  bldVisual(L.blds[i]);
}
function addFlag(L) {
  const st = islS(L.isl.id), p = st.flagAt || W.shoreToward(L.isl, L.isl.x, L.isl.z + 999, -L.isl.r * 0.3);
  const f = M.flag('#e94f37'); f.position.set(p.x, W.groundY(L.isl, p.x, p.z), p.z); L.g.add(f); L.flag = f;
}

// ---------------- 建築狀態 ----------------
const raining = () => S.weather.k === 'rain';
function filterCount(b) { const per = D.FILTER.period * (raining() ? 0.5 : 1); return Math.min(D.FILTER.cap, Math.floor((now() - b.at) / per)); }
function cropStage(b) {
  if (!b.crop) return -1;
  const f = (now() - b.pt) / (D.CROPS[b.crop].grow * 1000 * (raining() ? 0.67 : 1));
  return Math.max(0, Math.min(1, f));
}
function animals(b) {
  const A = D.ANIMAL, t = now();
  if (b.n >= 2 && b.n < A.max) { const k = Math.floor((t - b.bt) / A.breed); if (k > 0) { b.n = Math.min(A.max, b.n + k); b.bt += k * A.breed; } }
  else b.bt = t;
  return Math.min(A.eggCap, Math.floor((t - b.at) * b.n / A.eggPeriod));
}
function bldVisual(x) {
  const b = x.b, m = x.mesh;
  if (b.t === 'filter' && m.userData.water) { const n = filterCount(b); m.userData.water.visible = n > 0; m.userData.water.position.y = 0.2 + n / D.FILTER.cap * 1.2; }
  if (b.t === 'farm') {
    const st = cropStage(b), key = b.crop ? `${b.crop}${st >= 1 ? 2 : st > 0.5 ? 1 : 0}` : '';
    if (m.userData.ck !== key) { m.userData.ck = key; m.userData.crop.clear(); if (b.crop) m.userData.crop.add(M.crop(b.crop, st >= 1 ? 1 : st > 0.5 ? 0.6 : 0.2)); }
  }
  if (b.t === 'coop' || b.t === 'pond') {
    animals(b);
    const pg = m.userData.pets;
    while (x.pets.length < b.n) { const p = M.pet(D.BUILD[b.t].animal); pg.add(p); x.pets.push({ o: p, x: rnd(-1.5, 1.5), z: rnd(-1.5, 1.5), tx: 0, tz: 0, t: 0 }); }
    while (x.pets.length > b.n) { const p = x.pets.pop(); pg.remove(p.o); }
  }
}
function atDock() {
  for (const L of RT.loaded.values()) for (const x of L.blds) if (x && x.b.t === 'dock') {
    if (S.land === L.isl.id) return true;
    if (S.land == null && Math.hypot(x.b.x - S.boat.x, x.b.z - S.boat.z) < 45) return true;
  }
  return false;
}

// ---------------- 上岸／回船 ----------------
function canLand() {
  if (S.land != null) return null;
  for (const L of RT.loaded.values()) { const e = W.edge(L.isl, S.boat.x, S.boat.z); if (e.d < e.R + 15) return L.isl; }
  return null;
}
function land(isl) {
  if (!isl) isl = canLand(); if (!isl) return;
  if (!RT.loaded.has(isl.id)) loadIsl(isl);
  stopFish(); RT.boat.dest = null; RT.boat.spd = 0; clearSea();
  const th = Math.atan2(S.boat.z - isl.z, S.boat.x - isl.x), r = W.R(isl, th) * 0.84;
  S.land = isl.id; S.landAt = { x: isl.x + Math.cos(th) * r, z: isl.z + Math.sin(th) * r };
  RT.p.x = S.px = S.landAt.x; RT.p.z = S.pz = S.landAt.z; RT.p.dest = null; setAct(null);
  RT.dog.x = RT.p.x + 1.2; RT.dog.z = RT.p.z + 1.2;
  S.stats.landed++;
  if (!islS(isl.id).visited) { islS(isl.id).visited = true; addMood(5); }
  seatAll(); save();
  if (!S.seen.includes(isl.id)) S.seen.push(isl.id);
  toast(isl.type === 'maldives' ? '🏝 馬爾地夫！' : `🏝 上岸了（第 ${isl.ring} 圈・Lv${isl.lv}${isl.starter ? '・新手島' : ''}）`, 'good');
  if (isl.type === 'maldives' && !S.done && G.UI) { S.done = true; save(); setTimeout(() => G.UI.ending(), 600); }
  R.cam.dist = Math.min(R.cam.dist, 20);
  G.UI && G.UI.refresh();
}
function board() {
  if (S.land == null) return;
  S.land = null; setAct(null); RT.p.dest = null; if (RT.place) placeCancel();
  seatAll(); save();
  G.UI && G.UI.refresh();
}
function clearSea() { RT.sea.forEach(m => { R.remove(m.parts.g); R.bars.delete(m.bar); R.picks.delete(m.parts.g); }); RT.sea = []; RT.focus = null; }

// ---------------- 選取（點到的東西底下發光圈）----------------
function setAct(a) {
  RT.p.act = a;
  if (!a) { R.selTarget = null; return; }
  const isl = curIsl();
  if (a.kind === 'node') { const n = isl.nodes[a.i]; R.selTarget = () => ({ x: n.x, y: W.groundY(isl, n.x, n.z), z: n.z, r: n.k === 'palm' || n.k === 'pine' ? 1.3 : 1.6 }); }
  else if (a.kind === 'mon') { const m = a.m; R.selTarget = () => (m.hp > 0 ? { x: m.x, y: W.groundY(isl, m.x, m.z), z: m.z, r: m.r + 0.6 } : null); }
  else if (a.kind === 'bld') { const x = RT.loaded.get(S.land).blds[a.bi]; R.selTarget = () => x && ({ x: x.b.x, y: W.groundY(isl, x.b.x, x.b.z), z: x.b.z, r: D.BUILD[x.b.t].r + 0.4 }); }
  else if (a.kind === 'ruin') R.selTarget = () => ({ x: isl.ruin.x, y: W.groundY(isl, isl.ruin.x, isl.ruin.z), z: isl.ruin.z, r: 4 });
  else if (a.kind === 'diesel') R.selTarget = () => ({ x: isl.diesel.x, y: W.groundY(isl, isl.diesel.x, isl.diesel.z), z: isl.diesel.z, r: 2.2 });
  else R.selTarget = null;
}

// ---------------- 點畫面 ----------------
function tap(h) {
  if (!S.created || !h) return;
  if (G.UI && G.UI.busy()) return;
  if (h.kind === 'dog') { pet(); return; }
  if (RT.place) { if ((h.kind === 'ground' || h.kind === 'node' || h.kind === 'bld') && h.isl && h.isl.id === S.land) placeAt(h.point.x, h.point.z); return; }
  if (S.land == null) {
    if (h.kind === 'sea') { RT.focus = h.m; R.selTarget = () => (h.m.hp > 0 && RT.sea.includes(h.m) ? { x: h.m.x, y: 0.3, z: h.m.z, r: h.m.r + 1 } : null); toast(`🎯 鎖定 ${D.SEA[h.m.t].n}`); return; }
    if (h.kind === 'boat') return;
    if (h.kind === 'water') { sailTo(h.point.x, h.point.z); return; }
    if (h.isl) { const p = W.shoreToward(h.isl, S.boat.x, S.boat.z, 6); setDest(p.x, p.z); hint('靠岸後按「🏝 上岸」'); }
    return;
  }
  const isl = curIsl(), P = RT.p;
  if (h.kind === 'mon') { setAct({ kind: 'mon', m: h.m }); h.m.aggro = true; return; }
  if (h.isl && h.isl.id !== S.land) { hint('那是別的島，先回船再開過去'); return; }
  if (h.kind === 'node') { if (islS(S.land).n[h.i] > now()) return; setAct({ kind: 'node', i: h.i }); return; }
  if (h.kind === 'bld') { setAct({ kind: 'bld', bi: h.bi }); return; }
  if (h.kind === 'ruin') { setAct({ kind: 'ruin' }); return; }
  if (h.kind === 'diesel') { setAct({ kind: 'diesel' }); return; }
  if (h.kind === 'ground') { const c = W.clampIn(isl, h.point.x, h.point.z, 0.9); setAct(null); P.dest = c; mark(c.x, W.groundY(isl, c.x, c.z), c.z); return; }
  if (h.kind === 'water' || h.kind === 'boat') hint('要回船請按「⛵ 回船」');
}
function hint(m) { if (RT.msgT > 0) return; RT.msgT = 1.5; toast(m); }
function setDest(x, z) { RT.boat.dest = { x, z }; stopFish(); mark(x, 0.5, z); }
function sailTo(x, z) {
  if (S.land != null) { toast('先回船上才能開船'); return; }
  const isl = W.islandAt(x, z, 4);
  if (isl) { const p = W.shoreToward(isl, S.boat.x, S.boat.z, 6); setDest(p.x, p.z); return; }
  setDest(x, z);
}
function mark(x, y, z) {
  if (!MD.mark) { MD.mark = new T.Group(); const c = M.add(MD.mark, new T.ConeGeometry(0.5, 1.2, 4), M.basic('#ffde59')); c.rotation.x = Math.PI; c.position.y = 1; M.add(MD.mark, new T.TorusGeometry(1, 0.12, 4, 16), M.basic('#ffffff')).rotation.x = Math.PI / 2; R.add(MD.mark); }
  MD.mark.position.set(x, y, z); MD.mark.visible = true; MD.mark.userData.t = 1.6;
}

// ---------------- 每幀 ----------------
let saveT = 0, slowT = 0;
function tick(dt) {
  RT.dt = dt; RT.msgT -= dt;
  if (S.created && R.shift) R.shift = null;
  if (!S.created) { creatorCam(dt); boatTick(dt); animAll(dt); R.setEnv(hour(), S.weather.k, 0); R.frame(dt, 0); return; }
  S.time += dt * 2;
  S.weather.left -= dt * 2;
  if (S.weather.left <= 0) {
    const old = S.weather.k;
    S.weather.k = G.pickW(Object.entries(D.WEATHER).map(([k, w]) => [k, w.w]));
    S.weather.left = rnd(120, 360);
    if (S.weather.k !== old) toast(`${D.WEATHER[S.weather.k].i} 天氣變成${D.WEATHER[S.weather.k].n}了`);
    if (old === 'rain' && (S.weather.k === 'sun' || S.weather.k === 'cloud') && !isNight()) { RT.rainbow = 60; addMood(15); toast('🌈 雨停了，天空出現彩虹！（情緒 +15）', 'good'); }
  }
  survive(dt);
  events(dt);
  boatTick(dt);
  if (S.land != null) landTick(dt); else { seaTick(dt); fishTick(dt); }
  weaponsTick(dt);
  stream(false);
  if ((slowT -= dt) <= 0) {
    slowT = 0.5;
    tutCheck(); respawnTick();
    RT.loaded.forEach(L => L.blds.forEach(x => x && bldVisual(x)));
    G.UI && G.UI.slow();
  }
  if ((saveT += dt) > 8) { saveT = 0; save(); }
  const c = R.cam, tg = S.land != null ? RT.p : { x: S.boat.x, y: 0.5, z: S.boat.z }, k = Math.min(1, dt * 5);
  c.tx += (tg.x - c.tx) * k; c.ty += ((tg.y || 0.5) - c.ty) * k; c.tz += (tg.z - c.tz) * k;
  const dm = Math.hypot(S.boat.x - W.MAL.x, S.boat.z - W.MAL.z);
  RT.flash = Math.max(0, RT.flash - dt * 4);
  R.setEnv(hour(), dm < 380 ? 'sun' : S.weather.k, 0, Math.max(0, Math.min(1, (380 - dm) / 120)));
  R.rainbow(RT.rainbow > 0 ? Math.min(1, RT.rainbow / 5) : 0); RT.rainbow = Math.max(0, RT.rainbow - dt);
  animAll(dt);
  if (MD.mark && MD.mark.visible) { MD.mark.userData.t -= dt; MD.mark.rotation.y += dt * 3; if (MD.mark.userData.t <= 0 && !(S.land == null && RT.boat.dest)) MD.mark.visible = false; }
  R.frame(dt, RT.flash);
}

// ---------------- 生存：補給（水／食物）＋情緒 ----------------
function survive(dt) {
  const st = stats(), sun = S.weather.k === 'sun' && !isNight();
  S.sup = Math.max(0, S.sup - dt * D.SUP_RATE * (sun ? 1.1 : 1) * (S.weather.k === 'snow' ? 1.2 : 1));
  S.mood = Math.max(0, S.mood - dt * D.MOOD_RATE * (1 - Math.min(80, st.moodRes) / 100) * (S.weather.k === 'rain' ? 1.2 : 1));
  if (S.land == null) S.mood = Math.min(100, S.mood + dt * shipStats().mood / 60);
  if (S.sup <= 0) S.hp -= dt * 0.6;
  if (S.sup > 40 && S.mood >= D.MOOD_LO && S.hp < st.maxHp) S.hp = Math.min(st.maxHp, S.hp + dt * 0.4);
  RT.petCd = Math.max(0, RT.petCd - dt);
  if (S.mood < 40 && (RT.moodHint -= dt) <= 0) { RT.moodHint = 90; toast(`🐱 船長：你看起來心情不好……摸摸${S.dog.name}吧！`); }
  if (S.hp <= 0) {
    if (S.land != null) { board(); toast(`💫 你昏倒了……${S.dog.name}把你拖回船上`, 'bad'); }
    else toast('💫 你昏倒了……船長貓餵了你一點東西', 'bad');
    S.hp = st.maxHp * 0.4; S.sup = Math.max(S.sup, 30); addMood(10);
  }
}
function pet() {
  if (RT.petCd > 0) { hint(`${S.dog.name}剛被摸過，等一下再摸（${Math.ceil(RT.petCd)} 秒）`); return; }
  RT.petCd = D.PET.cd; RT.dog.happy = 1.6; S.stats.pets++;
  const p = MD.dm ? MD.dm.g.getWorldPosition(new T.Vector3()) : V(0, 0, 0), add = Math.round(D.PET.mood * (1 + stats().pet / 100));
  addMood(add, p.clone().setY(p.y + 2.2));
  R.hearts(p);
  const lines = ['尾巴搖得像螺旋槳', '開心地翻肚子', '舔了你的手', '把頭靠過來蹭蹭', '汪！'];
  toast(`🐕 ${S.dog.name}${lines[ri(0, lines.length - 1)]}（情緒 +${add}）`, 'good');
  G.UI && G.UI.refresh();
}
// 特殊事件：海豚、夕陽（彩虹在天氣變化時）
function events(dt) {
  const h = hour(), day = Math.floor(S.time / 1440);
  if (h >= 17.8 && h < 18.6 && S.sunsetDay !== day && S.land == null) { S.sunsetDay = day; addMood(8); toast('🌅 好美的夕陽……（情緒 +8）', 'good'); }
  if (S.land != null || isNight()) return;
  if ((RT.evT -= dt) <= 0) {
    RT.evT = rnd(150, 300);
    if (S.tut < 3) return;
    const a = Math.random() * 6.28, p = V(S.boat.x + Math.cos(a) * 14, 0, S.boat.z + Math.sin(a) * 14);
    R.dolphins(p); addMood(12); toast('🐬 海豚跳出水面陪你一起航行！（情緒 +12）', 'good');
  }
}

// ---------------- 船（圈圈＋柴油）----------------
function boatTick(dt) {
  const b = S.boat, bt = RT.boat;
  if (bt.dest && S.land == null) {
    const dx = bt.dest.x - b.x, dz = bt.dest.z - b.z, d = Math.hypot(dx, dz);
    if (d < 1.2) bt.dest = null;
    else {
      const want = Math.atan2(-dx, -dz); let dy = want - b.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      b.yaw += Math.max(-dt * 1.4, Math.min(dt * 1.4, dy));
      const vmax = shipStats().speed * (Math.abs(dy) > 1.2 ? 0.3 : 1);
      bt.spd += (Math.min(vmax, d * 1.2 + 1) - bt.spd) * Math.min(1, dt * 1.2);
      const nx = b.x - Math.sin(b.yaw) * bt.spd * dt, nz = b.z - Math.cos(b.yaw) * bt.spd * dt;
      let blocked = false;
      for (const L of RT.loaded.values()) { const e = W.edge(L.isl, nx, nz); if (e.d < e.R + 3.5) { blocked = true; break; } }
      if (Math.hypot(nx - W.T101.x, nz - W.T101.z) < W.T101.r + 3) blocked = true;
      // 圈圈邊界：沒油了（往內開不擋）
      if (S.ring < D.RING_COUNT && Math.hypot(nx, nz) > D.RINGS[S.ring - 1] && Math.hypot(nx, nz) > Math.hypot(b.x, b.z)) {
        blocked = true;
        if (RT.fuelT <= 0) { RT.fuelT = 3; G.UI && G.UI.fuel(); }
      }
      if (blocked) { bt.dest = null; bt.spd = 0; }
      else { S.stats.sailed += Math.hypot(nx - b.x, nz - b.z); b.x = nx; b.z = nz; }
    }
  } else bt.spd = 0;
  RT.fuelT -= dt;
  if (MD.boat) {
    const g = MD.boat.g, t = R.t, fw = W.wave(b.x - Math.sin(b.yaw) * 3, b.z - Math.cos(b.yaw) * 3, t), bw = W.wave(b.x + Math.sin(b.yaw) * 3, b.z + Math.cos(b.yaw) * 3, t);
    g.position.set(b.x, (fw + bw) / 2 * 0.8 + 0.1, b.z); g.rotation.y = b.yaw; g.rotation.x = (fw - bw) * 0.08; g.rotation.z = Math.sin(t * 1.3) * 0.03 * W.waveAmp;
  }
}
function useDiesel() {
  if (S.ring >= D.RING_COUNT) return false;
  if (!(S.inv.diesel > 0)) { toast('沒有船柴油', 'bad'); return false; }
  S.inv.diesel--; S.ring++;
  toast(`⛽ 加滿柴油！可以開往第 ${S.ring} 圈了${S.ring === D.RING_COUNT ? '——馬爾地夫就在這一圈的北方！' : ''}`, 'good');
  save(); G.UI && G.UI.refresh();
  return true;
}

// ---------------- 釣魚 ----------------
function fishStart() {
  if (S.land != null) return;
  if (RT.boat.dest) { toast('船停下來才能釣魚'); return; }
  RT.fish = { ph: 'wait', t: rnd(2.5, 6) * (S.rod ? 0.6 : 1) };
  if (!MD.bob) { MD.bob = new T.Group(); M.add(MD.bob, new T.IcosahedronGeometry(0.25, 0), '#e53935'); M.add(MD.bob, new T.IcosahedronGeometry(0.18, 0), '#ffffff', 0, 0.2, 0); R.add(MD.bob); }
  MD.bob.visible = true;
  G.UI.refresh();
}
function stopFish() { if (!RT.fish) return; RT.fish = null; if (MD.bob) MD.bob.visible = false; G.UI && G.UI.refresh(); }
function fishTick(dt) {
  const f = RT.fish; if (!f) return;
  if (RT.boat.dest) { stopFish(); return; }
  f.t -= dt;
  if (f.ph === 'wait' && f.t <= 0) { f.ph = 'bite'; f.t = 1.5; }
  else if (f.ph === 'bite' && f.t <= 0) { f.ph = 'wait'; f.t = rnd(2.5, 6) * (S.rod ? 0.6 : 1); toast('魚跑掉了……'); }
  const b = S.boat, x = b.x + Math.cos(b.yaw) * 4.5 - Math.sin(b.yaw) * 1.5, z = b.z - Math.sin(b.yaw) * 4.5 - Math.cos(b.yaw) * 1.5;
  MD.bob.position.set(x, W.wave(x, z, R.t) + (f.ph === 'bite' ? -0.35 + Math.sin(R.t * 30) * 0.12 : 0.05), z);
  G.UI.fishUI(f.ph);
}
function reel() {
  const f = RT.fish; if (!f) return;
  if (f.ph !== 'bite') { toast('太早了，魚被嚇跑了'); f.t = rnd(2.5, 5) * (S.rod ? 0.6 : 1); return; }
  let k = G.pickW(D.FISH[S.rod ? 'good' : 'basic']);
  if (k === 'seed') k = ['seed_potato', 'seed_corn', 'seed_tomato'][ri(0, 2)];
  give({ [k]: k === 'metal' ? ri(3, 6) : 1 }, MD.bob.position.clone().setY(1.5));
  if (k === 'goldfish') addMood(5);
  R.splash(MD.bob.position);
  RT.p.anim = 'attack'; RT.p.at = 0;
  S.stats.fish++;
  f.ph = 'wait'; f.t = rnd(2.5, 6) * (S.rod ? 0.6 : 1);
}

// ---------------- 海怪＋船載武器 ----------------
const SEA_Y = { shark: -0.15, squid: -1.0, serpent: 0 };
function spawnSea() {
  const b = S.boat, lv = Math.min(5, W.ringAt(b.x, b.z));
  const t = lv >= 5 && Math.random() < 0.4 ? 'serpent' : G.pickW(D.SEA_POOL[lv]);
  const a = Math.random() * Math.PI * 2, x = b.x + Math.cos(a) * 130, z = b.z + Math.sin(a) * 130;
  if (W.islandAt(x, z, 6)) return;
  const B = D.SEA[t], mul = D.lvMul(lv), parts = M.mon(t, lv);
  const m = { t, x, z, hp: Math.round(B.hp * mul.hp), max: Math.round(B.hp * mul.hp), dmg: Math.round(B.dmg * mul.dmg), r: B.r, cd: 1, aggro: false, parts, yaw: 0, wx: x, wz: z, wt: 0, ph: Math.random() * 6 };
  const bar = M.bar(2.4); bar.position.y = t === 'squid' ? 5.5 : 3; bar.visible = false; parts.g.add(bar); R.bars.add(bar); m.bar = bar;
  const lab = M.label(`Lv${lv} ${B.n}`, { h: 0.7 }); lab.position.y = bar.position.y + 0.6; parts.g.add(lab);
  parts.g.userData.pick = { kind: 'sea', m }; R.add(parts.g); R.picks.add(parts.g);
  RT.sea.push(m);
}
function seaTick(dt) {
  const b = S.boat, dO = Math.hypot(b.x, b.z), dm = Math.hypot(b.x - W.MAL.x, b.z - W.MAL.z), ss = shipStats();
  const lv = Math.min(5, W.ringAt(b.x, b.z)), cap = 1 + Math.floor(lv / 2);
  if (dO > 230 && S.tut >= 4 && dm > 380) { RT.seaT -= dt; if (RT.seaT <= 0 && RT.sea.length < cap) { RT.seaT = rnd(28, 55); spawnSea(); } }
  for (let i = RT.sea.length - 1; i >= 0; i--) {
    const m = RT.sea[i], B = D.SEA[m.t], dx = b.x - m.x, dz = b.z - m.z, d = Math.hypot(dx, dz);
    if (d > 330 || dm < 380) { R.remove(m.parts.g); R.bars.delete(m.bar); R.picks.delete(m.parts.g); RT.sea.splice(i, 1); if (RT.focus === m) RT.focus = null; continue; }
    if (d < 95) m.aggro = true;
    let vx = 0, vz = 0;
    if (m.aggro) {
      if (d > m.r + 3.4) { vx = dx / d * B.spd; vz = dz / d * B.spd; }
      else {
        m.cd -= dt;
        if (m.cd <= 0) {
          m.cd = B.cd; const dmg = Math.max(1, Math.round(m.dmg * (1 - ss.def / (ss.def + 30))));
          S.ship.hp = Math.max(0, S.ship.hp - dmg); RT.combatT = R.t; R.float(`-${dmg}`, V(b.x, 3, b.z), 'hurt'); R.splash({ x: (b.x + m.x) / 2, z: (b.z + m.z) / 2 });
          if (ss.ram > 0) hurtSea(m, ss.ram);
          if (S.ship.hp <= 0) { sink(); return; }
        }
      }
    } else {
      m.wt -= dt; if (m.wt <= 0) { m.wt = rnd(3, 6); m.wx = m.x + rnd(-30, 30); m.wz = m.z + rnd(-30, 30); }
      const wx = m.wx - m.x, wz = m.wz - m.z, wd = Math.hypot(wx, wz); if (wd > 1) { vx = wx / wd * B.spd * 0.4; vz = wz / wd * B.spd * 0.4; }
    }
    if (m.hp <= 0) continue;
    m.x += vx * dt; m.z += vz * dt;
    if (vx || vz) m.yaw = Math.atan2(-vx, -vz);
    if (m.aggro && d <= m.r + 3.4) m.yaw = Math.atan2(-dx, -dz);
    const g = m.parts.g, w = W.wave(m.x, m.z, R.t);
    g.position.set(m.x, w + SEA_Y[m.t] + (m.t === 'squid' ? Math.sin(R.t * 2 + m.ph) * 0.4 : 0), m.z); g.rotation.y = m.yaw;
    if (m.t === 'serpent') {
      const P = m.parts, ph = R.t * 3 + m.ph;
      P.head.position.set(0, 2 + Math.sin(ph) * 0.8, 0);
      P.seg.forEach((s, k) => { s.position.set(Math.sin(ph - k * 0.6) * 0.8, Math.sin(ph - (k + 1) * 0.7) * 2.2 - 0.3, 1.6 + k * 1.3); });
    }
    M.animMon(m.parts, m.t, R.t + m.ph, true, 0);
  }
}
function sink() {
  clearSea(); stopFish();
  S.ship.hp = Math.round(boatMax() * 0.3);
  const flags = Object.keys(S.isl).filter(id => S.isl[id].flag).map(Number);
  const tgt = flags.length ? flags.map(id => W.islands[id]).sort((a, b) => Math.hypot(a.x - S.boat.x, a.z - S.boat.z) - Math.hypot(b.x - S.boat.x, b.z - S.boat.z))[0] : W.islands[0];
  placeBoatAt(tgt);
  toast('🚨 船被打壞了！船長貓把破船拖回最近的旗子……（船 HP 剩 30%）', 'bad');
}
function weaponsTick(dt) {
  if (S.land != null) return;
  const b = S.boat, bt = RT.boat;
  for (const k of ['harpoon', 'cannon', 'missile']) {
    const lv = S.ship.lv[k]; if (!lv) continue;
    const W2 = D.SHIP[k], range = W2.range; bt.cds[k] = (bt.cds[k] || 0) - dt;
    const inR = m => m && m.hp > 0 && Math.hypot(m.x - b.x, m.z - b.z) <= range;
    let tg = RT.sea.includes(RT.focus) && inR(RT.focus) ? RT.focus : null;
    if (!tg) { let best = 1e9; RT.sea.forEach(m => { const d = Math.hypot(m.x - b.x, m.z - b.z); if (d <= range && d < best) { best = d; tg = m; } }); }
    const mt = MD.boat && MD.boat.mounts[k];
    if (mt && tg) mt.rotation.y = Math.atan2(-(tg.x - b.x), -(tg.z - b.z)) - b.yaw;
    if (!tg || bt.cds[k] > 0) continue;
    bt.cds[k] = W2.cd; RT.combatT = R.t;
    const from = new T.Vector3(); (mt || MD.boat.g).getWorldPosition(from); from.y += 0.6;
    const to = V(tg.x, (tg.parts.g.position.y || 0) + 1, tg.z), target = tg, dmg = W2.dmg[lv];
    R.shot(from, to, k, () => { if (target.hp > 0 && RT.sea.includes(target)) hurtSea(target, dmg); R.burst(to, k === 'harpoon' ? '#c8ccd2' : '#ff9a3a', k === 'missile' ? 16 : 6, k === 'missile' ? 9 : 5); });
  }
}
function hurtSea(m, dmg) {
  if (m.hp <= 0) return;
  m.hp -= dmg; m.aggro = true; m.bar.visible = true; m.bar.set(m.hp / m.max);
  R.float(`-${dmg}`, V(m.x, 3, m.z), 'dmg');
  if (m.hp <= 0) {
    const i = RT.sea.indexOf(m); if (i >= 0) RT.sea.splice(i, 1);
    R.remove(m.parts.g); R.bars.delete(m.bar); R.picks.delete(m.parts.g); if (RT.focus === m) { RT.focus = null; R.selTarget = null; }
    R.burst(V(m.x, 1, m.z), '#b03a2e', 18, 8);
    S.stats.seaKills++;
    give(rollDrops(D.SEA[m.t].drops), V(m.x, 3, m.z));
    toast(`🎉 打倒了 ${D.SEA[m.t].n}！`, 'good');
  }
}

// ---------------- 陸地 ----------------
function landTick(dt) {
  const isl = curIsl(), L = RT.loaded.get(S.land), P = RT.p, st = islS(S.land), ss = stats();
  if (!L) return;
  let moving = false;
  if (P.act) {
    const a = P.act; let tx, tz, reach;
    if (a.kind === 'node') { const n = isl.nodes[a.i]; if (st.n[a.i] > now()) setAct(null); else { tx = n.x; tz = n.z; reach = 1.9 * n.s; } }
    else if (a.kind === 'mon') { if (a.m.hp <= 0 || !L.mons.includes(a.m)) setAct(null); else { tx = a.m.x; tz = a.m.z; reach = a.m.r + 1.4; } }
    else if (a.kind === 'bld') { const x = L.blds[a.bi]; if (!x) setAct(null); else { tx = x.b.x; tz = x.b.z; reach = D.BUILD[x.b.t].r + 1.4; } }
    else if (a.kind === 'ruin') { tx = isl.ruin.x; tz = isl.ruin.z; reach = 5; }
    else if (a.kind === 'diesel') { if (st.dsl) setAct(null); else { tx = isl.diesel.x; tz = isl.diesel.z; reach = 2.4; } }
    else if (a.kind === 'boat') { tx = S.landAt.x; tz = S.landAt.z; reach = 1.2; }
    if (P.act) {
      const d = Math.hypot(tx - P.x, tz - P.z);
      if (d > reach) P.dest = W.clampIn(isl, tx, tz, 0.93);
      else {
        P.dest = null; P.dx = tx - P.x || P.dx; P.dz = tz - P.z || P.dz;
        if (a.kind === 'node') { a.t = (a.t || 0) + dt; if (P.anim !== 'attack' || P.at > 0.34) { P.anim = 'attack'; P.at = 0; } if (a.t >= D.GATHER_TIME) { gather(L, a.i, ss); setAct(null); } }
        else if (a.kind === 'mon') {
          P.cd -= dt;
          if (P.cd <= 0) { P.cd = 0.7; P.anim = 'attack'; P.at = 0; hurtMon(L, a.m, ss.atkFinal + ri(0, 2)); }
        }
        else if (a.kind === 'bld') { setAct(null); G.UI.sheet('bld:' + a.bi); }
        else if (a.kind === 'ruin') { setAct(null); investigate(); }
        else if (a.kind === 'diesel') { setAct(null); takeDiesel(L); }
        else if (a.kind === 'boat') { setAct(null); board(); return; }
      }
    }
  }
  if (P.dest) {
    const dx = P.dest.x - P.x, dz = P.dest.z - P.z, d = Math.hypot(dx, dz);
    if (d < 0.2) P.dest = null;
    else { const s = Math.min(d, ss.speed * dt); P.x += dx / d * s; P.z += dz / d * s; P.dx = dx; P.dz = dz; moving = true; }
  }
  P.y = W.groundY(isl, P.x, P.z); S.px = P.x; S.pz = P.z;
  P.at += dt;
  if (P.anim === 'attack' && P.at > 0.34) P.anim = 'idle';
  if (P.anim !== 'attack') { const want = moving ? 'walk' : 'idle'; if (P.anim !== want) { P.anim = want; P.at = 0; } }
  if (MD.pm) MD.pm.g.position.set(P.x, P.y, P.z);
  for (const m of L.mons.slice()) { monTick(L, m, dt); if (S.land == null) return; }
  dogTick(L, dt);
  L.blds.forEach(x => x && x.pets.forEach(p => {
    p.t -= dt; if (p.t <= 0) { p.t = rnd(1, 3); p.tx = rnd(-1.6, 1.6); p.tz = rnd(-1.6, 1.6); }
    const dx = p.tx - p.x, dz = p.tz - p.z, d = Math.hypot(dx, dz); if (d > 0.1) { p.x += dx / d * dt * 0.8; p.z += dz / d * dt * 0.8; p.o.rotation.y = Math.atan2(-dx, -dz); }
    p.o.position.set(p.x, x.b.t === 'pond' ? 0.05 : 0, p.z);
  }));
  if (L.flag && L.flag.userData.cloth) L.flag.userData.cloth.rotation.y = Math.sin(R.t * 3) * 0.2;
  RT.dig -= dt;
  if (RT.dig <= 0) {
    RT.dig = rnd(80, 140);
    const k = G.pickW([['metal', 3], ['wood', 3], ['stone', 2], ['seed_potato', 1], ['seed_corn', 1], ['seed_tomato', 1], ['can', 1], ['snack', 1]]);
    const n = D.MATS.includes(k) ? ri(3, 8) : 1;
    S.inv[k] = (S.inv[k] || 0) + n;
    R.float(`${D.ITEMS[k].i}+${n}`, V(RT.dog.x, 2, RT.dog.z), 'loot');
    RT.dog.happy = 1;
    toast(`🐕 ${S.dog.name} 挖到了 ${D.ITEMS[k].i}${D.ITEMS[k].n} ×${n}！`, 'good');
  }
}
function gather(L, i, ss) {
  const n = L.isl.nodes[i], ND = D.NODES[n.k], bag = {};
  Object.entries(ND.give).forEach(([k, [a, b]]) => { bag[k] = ri(a, b) + (ss.mood === 'hi' ? 2 : 0); });
  (ND.extra || []).forEach(([k, p, c]) => { if (Math.random() < p) bag[k] = (bag[k] || 0) + c; });
  islS(L.isl.id).n[i] = now() + D.NODE_RESPAWN;
  L.nodes[i].visible = false;
  R.burst(V(n.x, 1.5, n.z), n.k === 'rock' ? '#9aa0a6' : n.k === 'scrap' ? '#8a5a3a' : '#5cae48', 6, 4);
  if (bag.wood) S.stats.wood += bag.wood;
  give(bag, V(n.x, 2.5, n.z), true);
}
function takeDiesel(L) {
  const st = islS(L.isl.id); if (st.dsl) return;
  st.dsl = true; if (L.barrel) { L.g.remove(L.barrel); L.barrel = null; }
  give({ diesel: 1 }, V(L.isl.diesel.x, 2.5, L.isl.diesel.z));
  addMood(10);
  toast('🛢 找到一桶船柴油！開到圈圈邊界就能加油前進', 'good'); save();
}
function hurtMon(L, m, dmg) {
  if (m.hp <= 0) return;
  m.hp -= dmg; m.aggro = true; m.bar.visible = true; m.bar.set(m.hp / m.max); RT.combatT = R.t;
  R.float(`-${dmg}`, V(m.x, 2.5, m.z), 'dmg');
  if (m.hp <= 0) {
    const i = L.mons.indexOf(m); if (i >= 0) L.mons.splice(i, 1);
    L.g.remove(m.parts.g); R.bars.delete(m.bar);
    islS(L.isl.id).m[m.i] = now() + 240000;
    R.burst(V(m.x, 1, m.z), '#e8e0c8', 12, 6);
    S.stats.kills++;
    give(rollDrops(D.MON[m.t].drops), V(m.x, 2.5, m.z));
    if (RT.p.act && RT.p.act.m === m) setAct(null);
  }
}
function monTick(L, m, dt) {
  const B = D.MON[m.t], P = RT.p, dx = P.x - m.x, dz = P.z - m.z, dp = Math.hypot(dx, dz);
  if (!m.aggro && dp < B.aggro) m.aggro = true;
  if (m.aggro && Math.hypot(m.x - m.hx, m.z - m.hz) > 26) { m.aggro = false; m.wx = m.hx; m.wz = m.hz; m.wt = 4; }
  let vx = 0, vz = 0;
  m.atk = Math.max(0, m.atk - dt * 3);
  if (m.aggro) {
    if (dp > m.r + 0.9) { vx = dx / dp * B.spd; vz = dz / dp * B.spd; }
    else {
      m.cd -= dt; m.yaw = Math.atan2(-dx, -dz);
      if (m.cd <= 0) {
        m.cd = B.cd; m.atk = 1;
        const st = stats(), dmg = Math.max(1, Math.round(m.dmg * (1 - st.def / (st.def + 40))));
        S.hp -= dmg; RT.combatT = R.t; R.float(`-${dmg}`, V(P.x, 2.8, P.z), 'hurt');
        if (S.hp <= 0) { S.hp = st.maxHp * 0.4; S.sup = Math.max(S.sup, 30); toast(`💫 你被打昏了……${S.dog.name}把你拖回船上`, 'bad'); board(); return; }
      }
    }
  } else {
    m.wt -= dt; if (m.wt <= 0) { m.wt = rnd(3, 6); const c = W.clampIn(L.isl, m.hx + rnd(-6, 6), m.hz + rnd(-6, 6), 0.85); m.wx = c.x; m.wz = c.z; }
    const wx = m.wx - m.x, wz = m.wz - m.z, wd = Math.hypot(wx, wz); if (wd > 0.3) { vx = wx / wd * B.spd * 0.35; vz = wz / wd * B.spd * 0.35; }
  }
  if (vx || vz) { const c = W.clampIn(L.isl, m.x + vx * dt, m.z + vz * dt, 0.9); m.x = c.x; m.z = c.z; m.yaw = Math.atan2(-vx, -vz); }
  const g = m.parts.g; g.position.set(m.x, W.groundY(L.isl, m.x, m.z) + (B.fly ? 2.4 + Math.sin(R.t * 3 + m.face) * 0.4 : 0), m.z); g.rotation.y = m.yaw || 0;
  M.animMon(m.parts, m.t, R.t + m.face, !!(vx || vz), m.atk);
}
function dogTick(L, dt) {
  const P = RT.p, dg = RT.dog, isl = L.isl;
  let tg = P.act && P.act.kind === 'mon' && L.mons.includes(P.act.m) ? P.act.m : null;
  if (!tg) tg = L.mons.find(m => m.aggro && Math.hypot(m.x - P.x, m.z - P.z) < 10) || null;
  let tx, tz, stop;
  if (tg) { tx = tg.x; tz = tg.z; stop = tg.r + 0.8; } else { const f = Math.atan2(P.dx, P.dz); tx = P.x - Math.sin(f) * 1.6 + 0.8; tz = P.z - Math.cos(f) * 1.6; stop = 0.7; }
  const dx = tx - dg.x, dz = tz - dg.z, d = Math.hypot(dx, dz);
  let moving = false;
  if (d > stop) { const s = Math.min(d - stop, (d > 8 ? 9 : 6.5) * dt); dg.x += dx / d * s; dg.z += dz / d * s; dg.dx = dx; dg.dz = dz; moving = true; }
  else if (tg) { dg.dx = dx; dg.dz = dz; dg.cd -= dt; if (dg.cd <= 0) { dg.cd = 1.0; dg.anim = 'attack'; dg.at = 0; hurtMon(L, tg, D.DOG_DMG + Math.floor(S.stats.kills / 15)); } }
  const c = W.clampIn(isl, dg.x, dg.z, 0.93); dg.x = c.x; dg.z = c.z;
  dg.at += dt;
  if (dg.anim === 'attack' && dg.at > 0.3) dg.anim = 'idle';
  if (dg.anim !== 'attack') dg.anim = dg.happy > 0 ? 'happy' : moving ? 'walk' : 'idle';
  if (MD.dm) MD.dm.g.position.set(dg.x, W.groundY(isl, dg.x, dg.z), dg.z);
}
function respawnTick() {
  const t = now();
  RT.loaded.forEach(L => {
    const st = islS(L.isl.id);
    L.nodes.forEach((m, i) => { if (!m.visible && !(st.n[i] > t)) m.visible = true; });
    L.isl.mons.forEach((d, i) => { if (!(st.m[i] > t) && !L.mons.some(m => m.i === i) && !(S.land === L.isl.id && Math.hypot(d.x - RT.p.x, d.z - RT.p.z) < 12)) L.mons.push(spawnMon(L, d, i)); });
  });
}
// 人物／狗／貓的動畫格（sprite 面向右，往畫面左邊走就翻過來）
function frameOf(anims, anim, t) { const A = anims[anim]; return A.loop ? Math.floor((t / A.dur) % 1 * A.n) : Math.min(A.n - 1, Math.floor(t / A.dur * A.n)); }
function animAll(dt) {
  const P = RT.p, dg = RT.dog;
  dg.happy = Math.max(0, dg.happy - dt);
  if (S.land == null) {
    const fx = -Math.sin(S.boat.yaw), fz = -Math.cos(S.boat.yaw);
    P.at += dt; if (P.anim === 'attack' && P.at > 0.34) P.anim = 'idle'; if (P.anim === 'walk') P.anim = 'idle';
    P.dx = fx; P.dz = fz; dg.dx = fx; dg.dz = fz; dg.at += dt;
    if (dg.anim !== 'attack' || dg.at > 0.3) dg.anim = dg.happy > 0 ? 'happy' : 'idle';
  }
  if (MD.pm) MD.pm.setFrame(MD.pm.frames[P.anim][frameOf(G.RIG.ANIMS, P.anim, P.anim === 'attack' ? P.at : R.t)], R.facingLeft(P.dx, P.dz));
  if (MD.dm) MD.dm.setFrame(MD.dm.frames[dg.anim][frameOf(G.PETS.DOG_ANIMS, dg.anim, dg.anim === 'attack' ? dg.at : R.t)], R.facingLeft(dg.dx, dg.dz));
  if (MD.cm) MD.cm.setFrame(frameOf(G.PETS.CAT_ANIMS, 'idle', R.t), R.facingLeft(-Math.sin(S.boat.yaw), -Math.cos(S.boat.yaw)));
}
function creatorCam(dt) {
  const c = R.cam, tgt = new T.Vector3(), k = Math.min(1, dt * 4);
  R.shift = G.UI && G.UI.step ? (window.innerWidth >= 900 ? { x: 0.2, y: 0 } : { x: 0, y: 0.27 }) : null;
  if (!(G.UI && G.UI.step)) { c.tx += (S.boat.x - c.tx) * k; c.tz += (S.boat.z - c.tz) * k; c.ty += (0.5 - c.ty) * k; return; }
  const o = G.UI.step === 'dog' ? MD.dm : MD.pm; if (!o) return;
  o.g.getWorldPosition(tgt);
  c.tx += (tgt.x - c.tx) * k; c.tz += (tgt.z - c.tz) * k; c.ty += (tgt.y + (o === MD.dm ? -0.2 : 0.7) - c.ty) * k;
}
// 開場鏡頭：每換一步設定一次，之後玩家可以自由拖曳旋轉、縮放
function creatorFocus(step) {
  const c = R.cam;
  if (!step) Object.assign(c, { dist: 34, pitch: 0.42, yaw: 0.35 });
  else Object.assign(c, step === 'dog' ? { dist: 5, pitch: 0.3, yaw: Math.PI + S.boat.yaw + 0.5 } : { dist: 6.5, pitch: 0.22, yaw: Math.PI + S.boat.yaw + 0.5 });
}

// ---------------- 建造（可以拖曳決定位置）----------------
function placeStart(t) {
  if (S.land == null) return;
  if (!has(D.BUILD[t].cost)) { toast('材料不夠', 'bad'); return; }
  placeCancel();
  const B = D.BUILD[t], ghost = M.building(t), ring = new T.Mesh(new T.CylinderGeometry(B.r, B.r, 0.06, 24), new T.MeshBasicMaterial({ color: '#4caf50', transparent: true, opacity: 0.45, depthWrite: false }));
  ghost.add(ring); ring.position.y = 0.1; R.add(ghost);
  const arrows = M.selRing(); arrows.scale.set(B.r + 0.6, 1, B.r + 0.6); ghost.add(arrows);
  RT.place = { t, ghost, ring, arrows, ok: false, x: 0, z: 0 };
  const P = RT.p, f = Math.atan2(P.dx, P.dz); placeAt(P.x + Math.sin(f) * (B.r + 2.5), P.z + Math.cos(f) * (B.r + 2.5));
  R.dragTest = (cx, cy) => { const p = RT.place, q = p && R.pickGround(cx, cy); return !!(q && Math.hypot(q.x - p.x, q.z - p.z) < D.BUILD[p.t].r + 2.5); };
  R.dragMove = (cx, cy) => { const q = R.pickGround(cx, cy); if (q) placeAt(q.x, q.z); };
  G.UI.refresh();
}
function placeValid(t, x, z) {
  const isl = curIsl(), B = D.BUILD[t], st = islS(S.land);
  if (!W.inside(isl, x, z, t === 'dock' ? 0.86 : 0.74)) return '要蓋在島的草地上';
  if (st.b.some(b => Math.hypot(b.x - x, b.z - z) < D.BUILD[b.t].r + B.r + 0.4)) return '跟其他建築太近';
  if (isl.nodes.some(n => Math.hypot(n.x - x, n.z - z) < B.r + 1.1)) return '有樹或石頭擋住';
  if (isl.ruin && Math.hypot(isl.ruin.x - x, isl.ruin.z - z) < B.r + 5) return '廢墟旁邊不能蓋';
  if (isl.diesel && !st.dsl && Math.hypot(isl.diesel.x - x, isl.diesel.z - z) < B.r + 2.5) return '柴油桶擋住了';
  if (Math.hypot(S.landAt.x - x, S.landAt.z - z) < B.r + 1.5) return '別擋住上岸的地方';
  return 'ok';
}
function placeAt(x, z) {
  const p = RT.place; if (!p) return;
  const c = W.clampIn(curIsl(), x, z, 0.92);
  p.x = c.x; p.z = c.z; p.ok = placeValid(p.t, p.x, p.z);
  p.ghost.position.set(p.x, W.groundY(curIsl(), p.x, p.z), p.z);
  p.ring.material.color.set(p.ok === 'ok' ? '#4caf50' : '#e53935');
  G.UI.placeUI(p);
}
function placeOk() {
  const p = RT.place; if (!p) return;
  if (p.ok !== 'ok') { toast(p.ok, 'bad'); return; }
  const B = D.BUILD[p.t]; if (!has(B.cost)) { toast('材料不夠', 'bad'); return; }
  pay(B.cost);
  const st = islS(S.land), t = now(), b = { t: p.t, x: p.x, z: p.z, rot: 0, at: t };
  if (p.t === 'coop' || p.t === 'pond') Object.assign(b, { n: 2, bt: t });
  st.b.push(b); S.stats.built[p.t] = (S.stats.built[p.t] || 0) + 1;
  addBld(RT.loaded.get(S.land), b, st.b.length - 1);
  R.burst(V(p.x, 1, p.z), '#c89a5e', 10, 5);
  toast(`${B.i} 蓋好了 ${B.n}！`, 'good');
  placeCancel(); save();
}
function placeCancel() { const p = RT.place; if (!p) return; R.remove(p.ghost); RT.place = null; R.dragTest = null; R.dragMove = null; G.UI && G.UI.placeUI(null); G.UI && G.UI.refresh(); }

// ---------------- 建築互動 ----------------
const bldOf = bi => islS(S.land).b[bi];
const B_ACT = {
  collect(bi) { const b = bldOf(bi), n = filterCount(b); if (n <= 0) return; give({ water: n }); b.at = n >= D.FILTER.cap ? now() : b.at + n * D.FILTER.period * (raining() ? 0.5 : 1); },
  plant(bi, crop) { const b = bldOf(bi), C = D.CROPS[crop]; if (b.crop || !(S.inv[C.seed] > 0)) return; S.inv[C.seed]--; b.crop = crop; b.pt = now(); S.stats.planted++; toast(`🌱 種下了${C.n}`, 'good'); },
  harvest(bi) { const b = bldOf(bi); if (cropStage(b) < 1) return; const C = D.CROPS[b.crop]; give({ [b.crop]: ri(...C.yield), [C.seed]: ri(...C.back) }); b.crop = null; addMood(3); },
  eggs(bi) { const b = bldOf(bi), n = animals(b); if (n <= 0) return; give({ [D.BUILD[b.t].egg]: n }); b.at = now(); },
  kill(bi) { const b = bldOf(bi); if (b.n <= 0) return; b.n--; give({ meat: 2 }); },
  addPet(bi) { const b = bldOf(bi); if (b.n >= D.ANIMAL.max || !has(D.ANIMAL.addCost)) return; pay(D.ANIMAL.addCost); b.n++; if (b.n === 2) b.bt = now(); toast(`${D.BUILD[b.t].i} 多了一隻`, 'good'); },
  rest() {
    S.hp = maxHp(); addMood(20);
    if (isNight()) { const h = hour(), add = h >= 19.5 ? (24 - h + 6) * 60 : (6 - h) * 60; S.time += add; S.sup = Math.max(5, S.sup - 10); toast('😴 一覺睡到天亮，生命回滿、心情變好了', 'good'); }
    else toast('😌 休息了一下，生命回滿、心情變好了', 'good');
  },
  fix() { S.ship.hp = boatMax(); toast('🔧 船修好了', 'good'); },
};

// ---------------- 裝備、打造 ----------------
function craftEquip(id) {
  const e = D.EQUIP[id]; if (!e || S.own[id]) return;
  if (S.land != null) { toast('回到船上才能打造'); return; }
  if (!has(e.cost)) { toast('材料不夠', 'bad'); return; }
  pay(e.cost); S.own[id] = 1; toast(`✨ 做好了 ${e.n}！`, 'good');
  equip(e.slot, id); save();
}
function craftExtra(id) {
  const c = D.CRAFT_EXTRA.find(x => x.id === id); if (!c) return;
  if (S.land != null) { toast('回到船上才能打造'); return; }
  if (c.rod && S.rod) return;
  if (!has(c.cost)) { toast('材料不夠', 'bad'); return; }
  pay(c.cost);
  if (c.rod) { S.rod = true; toast('🎣 換上好釣竿了！', 'good'); } else give(c.give);
  save();
}
function craftDiesel() {
  if (S.land != null) { toast('回到船上才能打造'); return; }
  const c = D.DIESEL_COST(S.ring); if (!has(c)) { toast('材料不夠', 'bad'); return; }
  pay(c); give({ diesel: 1 }); save();
}
function equip(slot, id) {
  if (id && !S.own[id]) return;
  S.gear[slot] = id || null;
  if (slot === 'weapon' && !id) S.gear.weapon = 'cutter';
  S.hp = Math.min(S.hp, maxHp());
  rebuildPerson();
}
// 船隻部件：升級要在船塢；外觀隨時換
function shipUp(slot) {
  const P = D.SHIP[slot], lv = S.ship.lv[slot]; if (lv >= P.max) return;
  if (!atDock()) { toast('要在有「⚓ 船塢」的島靠岸才能升級', 'bad'); return; }
  const c = D.shipCost(slot, lv + 1); if (!has(c)) { toast('材料不夠', 'bad'); return; }
  const before = boatMax();
  pay(c); S.ship.lv[slot]++; S.ship.hp += boatMax() - before;
  rebuildBoat(); toast(`⚓ ${P.n} 升到 Lv${lv + 1}！`, 'good'); save();
}
function shipLook(slot, i) { S.ship.look[slot] = i; rebuildBoat(); save(); }
function eat(id) {
  const it = D.ITEMS[id]; if (!it || !(S.inv[id] > 0)) return;
  S.inv[id]--;
  if (it.sup) S.sup = Math.min(100, S.sup + it.sup);
  if (it.heal) S.hp = Math.min(maxHp(), S.hp + it.heal);
  const p = S.land != null ? V(RT.p.x, 2.8, RT.p.z) : V(S.boat.x, 3, S.boat.z);
  if (it.mood) addMood(it.mood);
  if (id === 'snack') RT.dog.happy = 2;
  if (it.sup) S.stats.ate++;
  R.float(`${it.i} ${it.sup ? '🍱+' + it.sup : ''}${it.mood ? ' 💗+' + it.mood : ''}${it.heal ? ' ❤+' + it.heal : ''}`, p, 'loot');
}
function eatBest() {
  const list = Object.keys(S.inv).filter(k => S.inv[k] > 0 && D.ITEMS[k] && D.ITEMS[k].sup && k !== 'goldfish').sort((a, b) => D.ITEMS[a].sup - D.ITEMS[b].sup);
  if (!list.length) { toast('沒有吃的喝的了！去釣魚、種田、蓋過濾器吧', 'bad'); return; }
  const room = 100 - S.sup, pick = list.filter(k => D.ITEMS[k].sup <= room + 5).pop() || list[0];
  eat(pick);
}

// ---------------- 旗子、傳送、廢墟 ----------------
function plantFlag() {
  if (S.land == null) return;
  const st = islS(S.land); if (st.flag) return;
  const isl = curIsl(), c = W.clampIn(isl, RT.p.x, RT.p.z, 0.7);
  st.flag = true; st.flagAt = { x: c.x, z: c.z };
  addFlag(RT.loaded.get(S.land));
  toast('🚩 插好旗子了！以後可以從地圖傳送回來', 'good'); save();
  G.UI.refresh();
}
function placeBoatAt(isl) {
  const toward = Math.hypot(isl.x, isl.z) < 1 ? { x: isl.x, z: isl.z + 1000 } : { x: isl.x * 0.9, z: isl.z * 0.9 };   // 停在靠起點那一側（不會停到圈外）
  const p = W.shoreToward(isl, toward.x, toward.z, 7);
  S.boat.x = p.x; S.boat.z = p.z; S.boat.yaw = Math.atan2(-(isl.x - p.x), -(isl.z - p.z));
  RT.boat.dest = null; RT.boat.spd = 0;
  R.cam.tx = p.x; R.cam.tz = p.z;
  stream(true);
}
function teleport(id) {
  if (S.land != null) board();
  stopFish(); clearSea();
  const isl = W.islands[id]; placeBoatAt(isl);
  land(isl);
}
function investigate() {
  const isl = curIsl(); if (!isl || !isl.ruin) return;
  const st = islS(S.land), k = isl.ruin.lore, first = !st.lore;
  if (first) { st.lore = true; if (!S.lore.includes(k)) S.lore.push(k); const L = RT.loaded.get(S.land); if (L.marker) L.marker.visible = false; addMood(20); }
  G.UI.lore(k, first);
  if (first) { give(D.LORE[k].give, V(isl.ruin.x, 4, isl.ruin.z)); save(); }
}
function nearRuin() { const isl = curIsl(); return isl && isl.ruin && Math.hypot(isl.ruin.x - RT.p.x, isl.ruin.z - RT.p.z) < 14 ? isl : null; }
function dieselLeft(ring) {
  const list = W.islands.filter(i => i.ring === ring && i.diesel);
  return { total: list.length, found: list.filter(i => (S.isl[i.id] || {}).dsl).length };
}

// ---------------- 教學 ----------------
function tutCheck() {
  const tt = D.TUT[S.tut]; if (!tt || S.tut >= D.TUT.length - 1) return;
  if (tt.done(S, RT)) { S.tut++; give(tt.give); toast('🐱 船長：做得好，喵！', 'good'); G.UI.quest(); save(); }
}

// ---------------- 對外 ----------------
G.game = {
  get S() { return S; }, newSave, save, has, pay, give, maxHp, boatMax, stats, shipStats, hour, isNight, canLand, land, board, tap, sailTo, fishStart, stopFish, reel,
  placeStart, placeOk, placeCancel, B_ACT, filterCount, cropStage, animals, craftEquip, craftExtra, craftDiesel, equip, shipUp, shipLook, atDock, eat, eatBest, pet, plantFlag, teleport, nearRuin, investigate,
  useDiesel, dieselLeft, rigLook, rebuildPerson, rebuildDog, rebuildBoat, islS, curIsl, stream, now, creatorFocus, addMood,
  setNoSave(v) { noSave = v; },
  reset() { noSave = true; try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* */ } location.reload(); },
  importSave(v) { noSave = true; try { localStorage.setItem(SAVE_KEY, JSON.stringify(v)); } catch (e) { noSave = false; return false; } location.reload(); return true; },
  mood() { if (!S || !S.created) return 'sea'; if (R.t - RT.combatT < 6) return 'fight'; if (isNight()) return 'night'; return S.land != null ? 'island' : 'sea'; },
  init() {
    S = load();
    R.init(document.getElementById('view'));
    R.onTap = (x, y) => tap(R.pick(x, y));
    MD.t101 = M.t101(); MD.t101.position.set(W.T101.x, 0, W.T101.z); R.add(MD.t101);
    rebuildBoat(); rebuildPerson(); rebuildDog();
    if (S.land != null) { const isl = W.islands[S.land]; RT.p.x = S.px; RT.p.z = S.pz; RT.dog.x = S.px + 1; RT.dog.z = S.pz + 1; if (!S.landAt) S.landAt = { x: S.px, z: S.pz }; seatAll(); R.cam.tx = isl.x; R.cam.tz = isl.z; }
    else { R.cam.tx = S.boat.x; R.cam.tz = S.boat.z; }
    stream(true);
    if (S.land != null && !RT.loaded.has(S.land)) loadIsl(W.islands[S.land]);
    let last = performance.now();
    const loop = t => { const dt = Math.max(0, Math.min(0.1, (t - last) / 1000)); last = Math.max(last, t); try { tick(dt); } catch (e) { console.error(e); } requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
    window.addEventListener('beforeunload', save);
    document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
  },
};
})();
