// 遊戲邏輯：存檔、航行、上岸、採集、建造、種田、養動物、戰鬥、釣魚、日夜天氣、生存、教學
window.G = window.G || {};
(function () {
const G = window.G, D = G.D, W = G.W, M = G.M, R = G.R, T = THREE;
const SAVE_KEY = 'maldives-save';
const now = () => Date.now() + (G.skew || 0);
const rnd = (a, b) => a + Math.random() * (b - a);
const ri = (a, b) => G.rint(a, b);
let S = null, noSave = false;
const RT = G.RT = { loaded: new Map(), sea: [], boat: { dest: null, spd: 0, cds: {} }, p: { x: 0, z: 0, y: 1, dest: null, act: null, atk: 0, cd: 0, face: 0 }, dog: { x: 0, z: 0, cd: 0 }, fish: null, place: null, focus: null, combatT: -99, flash: 0, streamT: 0, slowT: 0, seaT: 20, dig: 100, msgT: 0 };

function newSave() {
  return {
    v: 1, name: '', gender: 'm', look: { skin: 0, hair: 0, hairCol: 0, shirt: 1, pants: 0 }, dog: { breed: 'shiba', coat: 0, name: '小柴' },
    time: 7 * 60, weather: { k: 'sun', left: 300 }, hp: 100, food: 85, water: 85,
    inv: { can: 3, water: 4, seed_potato: 3 }, gear: { weapon: null, armor: null, rod: false }, made: {},
    boat: { x: 0, z: 0, yaw: 0, hp: 200, hull: 1, engine: 1, weap: {} },
    land: null, px: 0, pz: 0, landAt: null,
    isl: {}, lore: [], seen: [0], tut: 0, tutHide: false,
    stats: { sailed: 0, fish: 0, ate: 0, landed: 0, wood: 0, built: {}, planted: 0, kills: 0, seaKills: 0 },
    done: false, created: false,
  };
}
function load() {
  let v = null;
  try { v = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) { v = null; }
  const d = newSave();
  if (!v || v.v !== 1) return d;
  const o = Object.assign(d, v);
  ['look', 'dog', 'gear', 'boat', 'stats', 'weather'].forEach(k => { o[k] = Object.assign(newSave()[k], v[k] || {}); });
  o.stats.built = o.stats.built || {};
  return o;
}
function save() { if (noSave || !S) return; try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) { /* 無痕模式 */ } }
const islS = id => (S.isl[id] = S.isl[id] || { flag: false, b: [], n: {}, m: {}, lore: false });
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
const maxHp = () => 100 + ((D.craft(S.gear.armor) || {}).hp || 0);
const boatMax = () => D.HULL[S.boat.hull - 1].hp;
const hour = () => (S.time % 1440) / 60;
const isNight = () => { const h = hour(); return h >= 19.5 || h < 5.5; };
const curIsl = () => (S.land == null ? null : W.islands[S.land]);
const V = (x, y, z) => new T.Vector3(x, y, z);

// ---------------- 模型 ----------------
const MD = { boat: null, pm: null, dm: null, cm: null, bob: null, mark: null, ring: null };
function rebuildBoat() {
  const old = MD.boat; if (old) R.remove(old.g);
  MD.boat = M.boat(S.boat); MD.boat.g.rotation.order = 'YXZ'; R.add(MD.boat.g);
  MD.boat.g.userData.pick = { kind: 'boat' }; R.picks.add(MD.boat.g);
  if (old) R.picks.delete(old.g);
  if (!MD.cm) MD.cm = M.cat();
  MD.boat.g.add(MD.cm.g); MD.cm.g.position.copy(MD.boat.seat.cat);
  seatAll();
}
function rebuildPerson() {
  const par = MD.pm && MD.pm.g.parent;
  if (MD.pm) R.remove(MD.pm.g);
  MD.pm = M.person(S);
  if (par) par.add(MD.pm.g); seatAll();
}
function rebuildDog() {
  if (MD.dm) R.remove(MD.dm.g);
  MD.dm = M.dog(S.dog); seatAll();
}
function seatAll() {
  if (!MD.boat) return;
  if (S.land == null) {
    if (MD.pm) { MD.boat.g.add(MD.pm.g); MD.pm.g.position.copy(MD.boat.seat.player); MD.pm.g.rotation.set(0, 0, 0); }
    if (MD.dm) { MD.boat.g.add(MD.dm.g); MD.dm.g.position.copy(MD.boat.seat.dog); MD.dm.g.rotation.set(0, -0.6, 0); }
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
  const L = { isl, g: v.g, nodes: v.nodes, ruin: v.ruin, marker: v.marker, mons: [], blds: [], flag: null };
  v.nodes.forEach((m, i) => { m.visible = !(st.n[i] > t); });
  if (v.marker && st.lore) v.marker.visible = false;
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
  bldVisual(L.blds[i], L.isl);
}
function addFlag(L) {
  const st = islS(L.isl.id), p = st.flagAt || W.shoreToward(L.isl, L.isl.x, L.isl.z + 999, -L.isl.r * 0.3);
  const f = M.flag(D.LOOK.shirt[S.look.shirt]); f.position.set(p.x, W.groundY(L.isl, p.x, p.z), p.z); L.g.add(f); L.flag = f;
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
function bldVisual(x, isl) {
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
  const e = W.edge(isl, S.boat.x, S.boat.z), th = Math.atan2(S.boat.z - isl.z, S.boat.x - isl.x), r = W.R(isl, th) * 0.84;
  S.land = isl.id; S.landAt = { x: isl.x + Math.cos(th) * r, z: isl.z + Math.sin(th) * r };
  RT.p.x = S.px = S.landAt.x; RT.p.z = S.pz = S.landAt.z; RT.p.dest = null; RT.p.act = null; RT.p.face = Math.atan2(-(isl.x - RT.p.x), -(isl.z - RT.p.z));
  RT.dog.x = RT.p.x + 1.2; RT.dog.z = RT.p.z + 1.2;
  S.stats.landed++;
  seatAll(); save();
  if (!S.seen.includes(isl.id)) S.seen.push(isl.id);
  toast(isl.type === 'maldives' ? '🏝 馬爾地夫！' : `🏝 上岸了（Lv${isl.lv}${isl.starter ? '・新手島' : ''}）`, 'good');
  if (isl.type === 'maldives' && !S.done && G.UI) { S.done = true; save(); setTimeout(() => G.UI.ending(), 600); }
  G.UI && G.UI.refresh();
}
function board() {
  if (S.land == null) return;
  S.land = null; RT.p.act = null; RT.p.dest = null; RT.place && placeCancel();
  seatAll(); save();
  G.UI && G.UI.refresh();
}
function clearSea() { RT.sea.forEach(m => { R.remove(m.parts.g); R.bars.delete(m.bar); R.picks.delete(m.parts.g); }); RT.sea = []; RT.focus = null; }

// ---------------- 點畫面 ----------------
function tap(h) {
  if (!S.created || !h) return;
  if (G.UI && G.UI.busy()) return;
  if (RT.place) { if ((h.kind === 'ground' || h.kind === 'node' || h.kind === 'bld') && h.isl && h.isl.id === S.land) placeAt(h.point.x, h.point.z); return; }
  if (S.land == null) {
    if (h.kind === 'sea') { RT.focus = h.m; toast(`🎯 鎖定 ${D.SEA[h.m.t].n}`); return; }
    if (h.kind === 'boat') { G.UI.sheet('craft'); return; }
    if (h.kind === 'water') { sailTo(h.point.x, h.point.z); return; }
    if (h.isl) { const p = W.shoreToward(h.isl, S.boat.x, S.boat.z, 6); setDest(p.x, p.z); hint('靠岸後按「🏝 上岸」'); }
    return;
  }
  const isl = curIsl(), P = RT.p;
  if (h.kind === 'mon') { P.act = { kind: 'mon', m: h.m }; h.m.aggro = true; return; }
  if (h.isl && h.isl.id !== S.land) { hint('那是別的島，先回船再開過去'); return; }
  if (h.kind === 'node') { const st = islS(S.land); if (st.n[h.i] > now()) return; P.act = { kind: 'node', i: h.i }; return; }
  if (h.kind === 'bld') { P.act = { kind: 'bld', bi: h.bi }; return; }
  if (h.kind === 'ruin') { P.act = { kind: 'ruin' }; return; }
  if (h.kind === 'ground') { const c = W.clampIn(isl, h.point.x, h.point.z, 0.9); P.act = null; P.dest = c; mark(c.x, W.groundY(isl, c.x, c.z), c.z); return; }
  if (h.kind === 'water' || h.kind === 'boat') { hint('要回船請按「⛵ 回船」'); }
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
  if (!S.created) { creatorCam(dt); animIdle(dt); R.setEnv(hour(), S.weather.k, 0); R.frame(dt, 0); return; }
  // 時間、天氣
  S.time += dt * 2;
  S.weather.left -= dt * 2;
  if (S.weather.left <= 0) {
    const old = S.weather.k;
    S.weather.k = G.pickW(Object.entries(D.WEATHER).map(([k, w]) => [k, w.w]));
    S.weather.left = rnd(120, 360);
    if (S.weather.k !== old) toast(`${D.WEATHER[S.weather.k].i} 天氣變成${D.WEATHER[S.weather.k].n}了`);
  }
  survive(dt);
  boatTick(dt);
  if (S.land != null) landTick(dt); else { seaTick(dt); fishTick(dt); }
  weaponsTick(dt);
  stream(false);
  // 慢的檢查（半秒一次）
  if ((slowT -= dt) <= 0) {
    slowT = 0.5;
    tutCheck(); respawnTick();
    RT.loaded.forEach(L => L.blds.forEach(x => x && bldVisual(x, L.isl)));
    G.UI && G.UI.slow();
  }
  if ((saveT += dt) > 8) { saveT = 0; save(); }
  // 鏡頭跟隨
  const c = R.cam, tg = S.land != null ? RT.p : { x: S.boat.x, y: 0.5, z: S.boat.z }, k = Math.min(1, dt * 5);
  c.tx += (tg.x - c.tx) * k; c.ty += ((tg.y || 0.5) - c.ty) * k; c.tz += (tg.z - c.tz) * k;
  // 環境
  const dm = Math.hypot(S.boat.x - W.MAL.x, S.boat.z - W.MAL.z), inside = dm < W.STORM_R - 60;
  const near = inside ? 0 : Math.max(0, 1 - Math.abs(dm - W.STORM_R) / 260);
  if (near > 0.45 && Math.random() < dt * 0.35) RT.flash = 1.4;
  RT.flash = Math.max(0, RT.flash - dt * 4);
  R.setEnv(hour(), inside ? 'sun' : S.weather.k, near, Math.max(0, Math.min(1, (W.STORM_R - 40 - dm) / 120)));
  animIdle(dt);
  if (MD.mark && MD.mark.visible) { MD.mark.userData.t -= dt; MD.mark.rotation.y += dt * 3; if (MD.mark.userData.t <= 0 && !(S.land == null && RT.boat.dest)) MD.mark.visible = false; }
  R.frame(dt, RT.flash);
}

// ---------------- 生存 ----------------
function survive(dt) {
  const snow = S.weather.k === 'snow', sun = S.weather.k === 'sun' && !isNight();
  S.food = Math.max(0, S.food - dt * 0.0694 * (snow ? 1.3 : 1));
  S.water = Math.max(0, S.water - dt * 0.0926 * (sun ? 1.15 : 1));
  const mh = maxHp();
  if (S.food <= 0) S.hp -= dt * 0.5;
  if (S.water <= 0) S.hp -= dt * 0.5;
  if (S.food > 40 && S.water > 40 && S.hp < mh) S.hp = Math.min(mh, S.hp + dt * 0.35);
  if (S.hp <= 0) {
    if (S.land != null) { board(); toast(`💫 你昏倒了……${S.dog.name}把你拖回船上`, 'bad'); }
    else toast('💫 你昏倒了……船長貓餵了你一點東西', 'bad');
    S.hp = mh * 0.4; S.food = Math.max(S.food, 30); S.water = Math.max(S.water, 30);
  }
}

// ---------------- 船 ----------------
function boatTick(dt) {
  const b = S.boat, bt = RT.boat;
  if (bt.dest && S.land == null) {
    const dx = bt.dest.x - b.x, dz = bt.dest.z - b.z, d = Math.hypot(dx, dz);
    if (d < 1.2) { bt.dest = null; }
    else {
      const want = Math.atan2(-dx, -dz); let dy = want - b.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      b.yaw += Math.max(-dt * 1.4, Math.min(dt * 1.4, dy));
      const vmax = D.ENGINE[b.engine - 1].speed * (Math.abs(dy) > 1.2 ? 0.3 : 1);
      bt.spd += (Math.min(vmax, d * 1.2 + 1) - bt.spd) * Math.min(1, dt * 1.2);
      const nx = b.x - Math.sin(b.yaw) * bt.spd * dt, nz = b.z - Math.cos(b.yaw) * bt.spd * dt;
      let blocked = false;
      for (const L of RT.loaded.values()) { const e = W.edge(L.isl, nx, nz); if (e.d < e.R + 3.5) { blocked = true; break; } }
      if (blocked) { bt.dest = null; bt.spd = 0; }
      else { S.stats.sailed += Math.hypot(nx - b.x, nz - b.z); b.x = nx; b.z = nz; }
    }
  } else bt.spd = 0;
  // 暴風帶
  const dm = Math.hypot(b.x - W.MAL.x, b.z - W.MAL.z);
  if (dm < W.STORM_R + 8 && dm > W.STORM_R - 70 && !D.HULL[b.hull - 1].storm) {
    const k = (W.STORM_R + 12) / dm; b.x = W.MAL.x + (b.x - W.MAL.x) * k; b.z = W.MAL.z + (b.z - W.MAL.z) * k;
    bt.dest = null; bt.spd = 0; b.hp = Math.max(1, b.hp - 15);
    toast('🌪 暴風把船打回來了！船長：「船身要在船塢升到 Lv3 才過得去，喵！」', 'bad');
  }
  // 模型
  if (MD.boat) {
    const g = MD.boat.g, t = R.t, fw = W.wave(b.x - Math.sin(b.yaw) * 3, b.z - Math.cos(b.yaw) * 3, t), bw = W.wave(b.x + Math.sin(b.yaw) * 3, b.z + Math.cos(b.yaw) * 3, t);
    g.position.set(b.x, (fw + bw) / 2 * 0.8 + 0.1, b.z); g.rotation.y = b.yaw; g.rotation.x = (fw - bw) * 0.08; g.rotation.z = Math.sin(t * 1.3) * 0.03 * W.waveAmp;
    MD.boat.wheel.rotation.z += (bt.spd > 0.5 ? dt * 2 : 0);
  }
}

// ---------------- 釣魚 ----------------
function fishStart() {
  if (S.land != null) return;
  if (RT.boat.dest) { toast('船停下來才能釣魚'); return; }
  RT.fish = { ph: 'wait', t: rnd(2.5, 6) * (S.gear.rod ? 0.6 : 1) };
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
  else if (f.ph === 'bite' && f.t <= 0) { f.ph = 'wait'; f.t = rnd(2.5, 6) * (S.gear.rod ? 0.6 : 1); toast('魚跑掉了……'); }
  const b = S.boat, x = b.x + Math.cos(b.yaw) * 4.5 - Math.sin(b.yaw) * 1.5, z = b.z - Math.sin(b.yaw) * 4.5 - Math.cos(b.yaw) * 1.5;
  MD.bob.position.set(x, W.wave(x, z, R.t) + (f.ph === 'bite' ? -0.35 + Math.sin(R.t * 30) * 0.12 : 0.05), z);
  G.UI.fishUI(f.ph);
}
function reel() {
  const f = RT.fish; if (!f) return;
  if (f.ph !== 'bite') { toast('太早了，魚被嚇跑了'); f.t = rnd(2.5, 5) * (S.gear.rod ? 0.6 : 1); return; }
  let k = G.pickW(D.FISH[S.gear.rod ? 'good' : 'basic']);
  if (k === 'seed') k = ['seed_potato', 'seed_corn', 'seed_tomato'][ri(0, 2)];
  const bag = { [k]: 1 }; give(bag, MD.bob.position.clone().setY(1.5));
  R.splash(MD.bob.position);
  S.stats.fish++;
  f.ph = 'wait'; f.t = rnd(2.5, 6) * (S.gear.rod ? 0.6 : 1);
}

// ---------------- 海怪＋船載武器 ----------------
const SEA_Y = { shark: -0.15, squid: -1.0, serpent: 0 };
function spawnSea() {
  const b = S.boat, lv = W.lvAt(b.x, b.z), dm = Math.hypot(b.x - W.MAL.x, b.z - W.MAL.z);
  const t = dm < 1100 && Math.random() < 0.5 ? 'serpent' : G.pickW(D.SEA_POOL[lv]);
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
  const b = S.boat, dO = Math.hypot(b.x, b.z), dm = Math.hypot(b.x - W.MAL.x, b.z - W.MAL.z);
  const lv = W.lvAt(b.x, b.z), cap = 1 + Math.floor(lv / 2);
  if (dO > 230 && S.tut >= 3 && dm > W.STORM_R - 60) { RT.seaT -= dt; if (RT.seaT <= 0 && RT.sea.length < cap) { RT.seaT = rnd(28, 55); spawnSea(); } }
  for (let i = RT.sea.length - 1; i >= 0; i--) {
    const m = RT.sea[i], B = D.SEA[m.t], dx = b.x - m.x, dz = b.z - m.z, d = Math.hypot(dx, dz);
    if (d > 330 || dm < W.STORM_R - 60) { R.remove(m.parts.g); R.bars.delete(m.bar); R.picks.delete(m.parts.g); RT.sea.splice(i, 1); if (RT.focus === m) RT.focus = null; continue; }
    if (d < 95) m.aggro = true;
    let vx = 0, vz = 0;
    if (m.aggro) {
      if (d > m.r + 3.4) { vx = dx / d * B.spd; vz = dz / d * B.spd; }
      else { m.cd -= dt; if (m.cd <= 0) { m.cd = B.cd; b.hp = Math.max(0, b.hp - m.dmg); RT.combatT = R.t; R.float(`-${m.dmg}`, V(b.x, 3, b.z), 'hurt'); R.splash({ x: (b.x + m.x) / 2, z: (b.z + m.z) / 2 }); if (b.hp <= 0) { sink(); return; } } }
    } else {
      m.wt -= dt; if (m.wt <= 0) { m.wt = rnd(3, 6); m.wx = m.x + rnd(-30, 30); m.wz = m.z + rnd(-30, 30); }
      const wx = m.wx - m.x, wz = m.wz - m.z, wd = Math.hypot(wx, wz); if (wd > 1) { vx = wx / wd * B.spd * 0.4; vz = wz / wd * B.spd * 0.4; }
    }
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
  S.boat.hp = Math.round(boatMax() * 0.3);
  const flags = Object.keys(S.isl).filter(id => S.isl[id].flag).map(Number);
  const tgt = flags.length ? flags.map(id => W.islands[id]).sort((a, b) => Math.hypot(a.x - S.boat.x, a.z - S.boat.z) - Math.hypot(b.x - S.boat.x, b.z - S.boat.z))[0] : W.islands[0];
  placeBoatAt(tgt);
  toast('🚨 船被打壞了！船長貓把破船拖回最近的旗子……（船身剩 30%）', 'bad');
}
function weaponsTick(dt) {
  if (S.land != null) return;
  const b = S.boat, bt = RT.boat;
  for (const k of ['harpoon', 'cannon', 'missile']) {
    if (!b.weap[k]) continue;
    const W2 = D.craft(k); bt.cds[k] = (bt.cds[k] || 0) - dt;
    const inR = m => m && m.hp > 0 && Math.hypot(m.x - b.x, m.z - b.z) <= W2.range;
    let tg = RT.sea.includes(RT.focus) && inR(RT.focus) ? RT.focus : null;
    if (!tg) { let best = 1e9; RT.sea.forEach(m => { const d = Math.hypot(m.x - b.x, m.z - b.z); if (d <= W2.range && d < best) { best = d; tg = m; } }); }
    const mt = MD.boat && MD.boat.mounts[k];
    if (mt && tg) mt.rotation.y = Math.atan2(-(tg.x - b.x), -(tg.z - b.z)) - b.yaw;
    if (!tg || bt.cds[k] > 0) continue;
    bt.cds[k] = W2.cd; RT.combatT = R.t;
    const from = new T.Vector3(); (mt || MD.boat.g).getWorldPosition(from); from.y += 0.6;
    const to = V(tg.x, (tg.parts.g.position.y || 0) + 1, tg.z), target = tg;
    R.shot(from, to, k, () => { if (target.hp > 0 && RT.sea.includes(target)) hurtSea(target, W2.dmg); R.burst(to, k === 'harpoon' ? '#c8ccd2' : '#ff9a3a', k === 'missile' ? 16 : 6, k === 'missile' ? 9 : 5); });
  }
}
function hurtSea(m, dmg) {
  m.hp -= dmg; m.aggro = true; m.bar.visible = true; m.bar.set(m.hp / m.max);
  R.float(`-${dmg}`, V(m.x, 3, m.z), 'dmg');
  if (m.hp <= 0) {
    const i = RT.sea.indexOf(m); if (i >= 0) RT.sea.splice(i, 1);
    R.remove(m.parts.g); R.bars.delete(m.bar); R.picks.delete(m.parts.g); if (RT.focus === m) RT.focus = null;
    R.burst(V(m.x, 1, m.z), '#b03a2e', 18, 8);
    S.stats.seaKills++;
    give(rollDrops(D.SEA[m.t].drops), V(m.x, 3, m.z));
    toast(`🎉 打倒了 ${D.SEA[m.t].n}！`, 'good');
  }
}

// ---------------- 陸地 ----------------
function landTick(dt) {
  const isl = curIsl(), L = RT.loaded.get(S.land), P = RT.p, st = islS(S.land);
  if (!L) return;
  let moving = false;
  // 動作目標
  if (P.act) {
    const a = P.act; let tx, tz, reach;
    if (a.kind === 'node') { const n = isl.nodes[a.i]; if (st.n[a.i] > now()) { P.act = null; } else { tx = n.x; tz = n.z; reach = 1.9 * n.s; } }
    else if (a.kind === 'mon') { if (a.m.hp <= 0 || !L.mons.includes(a.m)) P.act = null; else { tx = a.m.x; tz = a.m.z; reach = a.m.r + 1.3 + (S.gear.weapon === 'spear' ? 0.6 : 0); } }
    else if (a.kind === 'bld') { const x = L.blds[a.bi]; if (!x) P.act = null; else { tx = x.b.x; tz = x.b.z; reach = D.BUILD[x.b.t].r + 1.4; } }
    else if (a.kind === 'ruin') { tx = isl.ruin.x; tz = isl.ruin.z; reach = 5; }
    else if (a.kind === 'boat') { tx = S.landAt.x; tz = S.landAt.z; reach = 1.2; }
    if (P.act) {
      const d = Math.hypot(tx - P.x, tz - P.z);
      if (d > reach) { const c = W.clampIn(isl, tx, tz, 0.93); P.dest = c; }
      else {
        P.dest = null; P.face = Math.atan2(-(tx - P.x), -(tz - P.z));
        if (a.kind === 'node') { a.t = (a.t || 0) + dt; P.atk = Math.max(P.atk, 0.01); if (P.atk <= 0.02) P.atk = 1; if (a.t >= 0.9) { gather(L, a.i); P.act = null; } }
        else if (a.kind === 'mon') {
          P.cd -= dt;
          if (P.cd <= 0) { P.cd = 0.75; P.atk = 1; const dmg = ((D.craft(S.gear.weapon) || {}).dmg || 5) + ri(0, 2); hurtMon(L, a.m, dmg); }
        }
        else if (a.kind === 'bld') { P.act = null; G.UI.sheet('bld:' + a.bi); }
        else if (a.kind === 'ruin') { P.act = null; investigate(); }
        else if (a.kind === 'boat') { P.act = null; board(); return; }
      }
    }
  }
  if (P.dest) {
    const dx = P.dest.x - P.x, dz = P.dest.z - P.z, d = Math.hypot(dx, dz);
    if (d < 0.2) P.dest = null;
    else { const s = Math.min(d, 6 * dt); P.x += dx / d * s; P.z += dz / d * s; P.face = Math.atan2(-dx, -dz); moving = true; }
  }
  P.y = W.groundY(isl, P.x, P.z); S.px = P.x; S.pz = P.z;
  P.atk = Math.max(0, P.atk - dt * 3);
  if (MD.pm) { MD.pm.g.position.set(P.x, P.y, P.z); MD.pm.g.rotation.y = P.face; M.animPerson(MD.pm, R.t, moving, P.atk); }
  // 怪物
  for (const m of L.mons.slice()) { monTick(L, m, dt); if (S.land == null) return; }
  // 狗狗
  dogTick(L, dt);
  // 寵物在圍欄裡閒晃
  L.blds.forEach(x => x && x.pets.forEach(p => {
    p.t -= dt; if (p.t <= 0) { p.t = rnd(1, 3); p.tx = rnd(-1.6, 1.6); p.tz = rnd(-1.6, 1.6); }
    const dx = p.tx - p.x, dz = p.tz - p.z, d = Math.hypot(dx, dz); if (d > 0.1) { p.x += dx / d * dt * 0.8; p.z += dz / d * dt * 0.8; p.o.rotation.y = Math.atan2(-dx, -dz); }
    p.o.position.set(p.x, x.b.t === 'pond' ? 0.05 : 0, p.z);
  }));
  if (L.flag && L.flag.userData.cloth) L.flag.userData.cloth.rotation.y = Math.sin(R.t * 3) * 0.2;
  // 狗狗挖寶
  RT.dig -= dt;
  if (RT.dig <= 0) {
    RT.dig = rnd(90, 150);
    const k = G.pickW([['scrap', 3], ['fiber', 3], ['seed_potato', 1], ['seed_corn', 1], ['seed_tomato', 1], ['can', 1], ['powder', 1]]);
    const n = k === 'scrap' || k === 'fiber' ? ri(1, 3) : 1;
    S.inv[k] = (S.inv[k] || 0) + n;
    R.float(`${D.ITEMS[k].i}+${n}`, V(RT.dog.x, 2, RT.dog.z), 'loot');
    toast(`🐕 ${S.dog.name} 挖到了 ${D.ITEMS[k].i}${D.ITEMS[k].n} ×${n}！`, 'good');
  }
  // 建造預覽跟著
  if (RT.place && RT.place.ghost) RT.place.ghost.rotation.y = 0;
}
function gather(L, i) {
  const n = L.isl.nodes[i], ND = D.NODES[n.k], bag = Object.assign({}, ND.give);
  (ND.extra || []).forEach(([k, p, c]) => { if (Math.random() < p) bag[k] = (bag[k] || 0) + c; });
  islS(L.isl.id).n[i] = now() + D.NODE_RESPAWN;
  L.nodes[i].visible = false;
  R.burst(V(n.x, 1.5, n.z), n.k === 'rock' ? '#9aa0a6' : n.k === 'scrap' ? '#8a5a3a' : '#5cae48', 6, 4);
  if (bag.wood) S.stats.wood += bag.wood;
  give(bag, V(n.x, 2.5, n.z), true);
}
function hurtMon(L, m, dmg) {
  m.hp -= dmg; m.aggro = true; m.bar.visible = true; m.bar.set(m.hp / m.max); RT.combatT = R.t;
  R.float(`-${dmg}`, V(m.x, 2.5, m.z), 'dmg');
  if (m.hp <= 0) {
    const i = L.mons.indexOf(m); if (i >= 0) L.mons.splice(i, 1);
    L.g.remove(m.parts.g); R.bars.delete(m.bar);
    islS(L.isl.id).m[m.i] = now() + 240000;
    R.burst(V(m.x, 1, m.z), '#e8e0c8', 12, 6);
    S.stats.kills++;
    give(rollDrops(D.MON[m.t].drops), V(m.x, 2.5, m.z));
    if (RT.p.act && RT.p.act.m === m) RT.p.act = null;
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
        const def = (D.craft(S.gear.armor) || {}).def || 0, dmg = Math.max(1, Math.round(m.dmg * (1 - def)));
        S.hp -= dmg; RT.combatT = R.t; R.float(`-${dmg}`, V(P.x, 2.6, P.z), 'hurt');
        if (S.hp <= 0) { S.hp = maxHp() * 0.4; S.food = Math.max(S.food, 30); S.water = Math.max(S.water, 30); toast(`💫 你被打昏了……${S.dog.name}把你拖回船上`, 'bad'); board(); return; }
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
  if (tg) { tx = tg.x; tz = tg.z; stop = tg.r + 0.8; } else { tx = P.x + Math.sin(P.face + 0.9) * 1.6; tz = P.z + Math.cos(P.face + 0.9) * 1.6; stop = 0.6; }
  const dx = tx - dg.x, dz = tz - dg.z, d = Math.hypot(dx, dz);
  let moving = false;
  if (d > stop) { const s = Math.min(d - stop, (d > 8 ? 9 : 6.5) * dt); dg.x += dx / d * s; dg.z += dz / d * s; dg.face = Math.atan2(-dx, -dz); moving = true; }
  else if (tg) { dg.face = Math.atan2(-dx, -dz); dg.cd -= dt; if (dg.cd <= 0) { dg.cd = 1.0; hurtMon(L, tg, D.DOG_DMG + Math.floor(S.stats.kills / 15)); } }
  const c = W.clampIn(isl, dg.x, dg.z, 0.93); dg.x = c.x; dg.z = c.z;
  if (MD.dm) { MD.dm.g.position.set(dg.x, W.groundY(isl, dg.x, dg.z), dg.z); MD.dm.g.rotation.y = dg.face || 0; M.animDog(MD.dm, R.t, moving); }
}
function respawnTick() {
  const t = now();
  RT.loaded.forEach(L => {
    const st = islS(L.isl.id);
    L.nodes.forEach((m, i) => { if (!m.visible && !(st.n[i] > t)) m.visible = true; });
    L.isl.mons.forEach((d, i) => { if (!(st.m[i] > t) && !L.mons.some(m => m.i === i) && !(S.land === L.isl.id && Math.hypot(d.x - RT.p.x, d.z - RT.p.z) < 12)) L.mons.push(spawnMon(L, d, i)); });
  });
}
function animIdle(dt) {
  if (MD.cm) { MD.cm.tail.rotation.z = Math.sin(R.t * 2) * 0.3; MD.cm.head.rotation.y = Math.sin(R.t * 0.5) * 0.5; }
  if (S.land == null) { if (MD.pm) M.animPerson(MD.pm, R.t, false, 0); if (MD.dm) M.animDog(MD.dm, R.t, false); }
}
function creatorCam(dt) {
  const c = R.cam, tgt = new T.Vector3();
  if (!MD.boat) return;
  boatTick(dt);
  if (!(G.UI && G.UI.step)) {   // 開場劇情播放中：鏡頭拉遠看船
    const k = Math.min(1, dt * 2); c.tx += (S.boat.x - c.tx) * k; c.tz += (S.boat.z - c.tz) * k; c.ty += (0.5 - c.ty) * k;
    c.dist += (24 - c.dist) * k; c.pitch += (0.5 - c.pitch) * k; c.yaw += (2.4 - c.yaw) * k * 0.5; return;
  }
  const o = G.UI.step === 'dog' ? MD.dm : MD.pm; if (!o) return;
  o.g.getWorldPosition(tgt);
  c.tx = tgt.x; c.tz = tgt.z; c.ty = tgt.y + (o === MD.dm ? -0.6 : 0.1);
  const k = Math.min(1, dt * 4);
  c.dist += ((o === MD.dm ? 3.4 : 4.6) - c.dist) * k; c.pitch += ((o === MD.dm ? 0.35 : 0.18) - c.pitch) * k;
  c.yaw += (Math.PI + S.boat.yaw + (o === MD.dm ? 0.95 : -0.7) - c.yaw) * k;
}

// ---------------- 建造 ----------------
function placeStart(t) {
  if (S.land == null) return;
  if (!has(D.BUILD[t].cost)) { toast('材料不夠', 'bad'); return; }
  placeCancel();
  const B = D.BUILD[t], ghost = M.building(t), ring = new T.Mesh(new T.CylinderGeometry(B.r, B.r, 0.06, 24), new T.MeshBasicMaterial({ color: '#4caf50', transparent: true, opacity: 0.45, depthWrite: false }));
  ghost.add(ring); ring.position.y = 0.1; R.add(ghost);
  RT.place = { t, ghost, ring, ok: false, x: 0, z: 0 };
  const P = RT.p; placeAt(P.x - Math.sin(P.face) * (B.r + 2), P.z - Math.cos(P.face) * (B.r + 2));
  G.UI.refresh();
}
function placeValid(t, x, z) {
  const isl = curIsl(), B = D.BUILD[t], st = islS(S.land);
  if (!W.inside(isl, x, z, t === 'dock' ? 0.86 : 0.74)) return '要蓋在島的草地上';
  if (st.b.some(b => Math.hypot(b.x - x, b.z - z) < D.BUILD[b.t].r + B.r + 0.4)) return '跟其他建築太近';
  if (isl.nodes.some(n => Math.hypot(n.x - x, n.z - z) < B.r + 1.1)) return '有樹或石頭擋住';
  if (isl.ruin && Math.hypot(isl.ruin.x - x, isl.ruin.z - z) < B.r + 5) return '廢墟旁邊不能蓋';
  if (Math.hypot(S.landAt.x - x, S.landAt.z - z) < B.r + 1.5) return '別擋住上岸的地方';
  return 'ok';
}
function placeAt(x, z) {
  const p = RT.place; if (!p) return;
  p.x = x; p.z = z; p.ok = placeValid(p.t, x, z);
  p.ghost.position.set(x, W.groundY(curIsl(), x, z), z);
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
function placeCancel() { const p = RT.place; if (!p) return; R.remove(p.ghost); RT.place = null; G.UI && G.UI.placeUI(null); G.UI && G.UI.refresh(); }

// ---------------- 建築互動 ----------------
const bldOf = bi => islS(S.land).b[bi];
const B_ACT = {
  collect(bi) { const b = bldOf(bi), n = filterCount(b); if (n <= 0) return; give({ water: n }); b.at = n >= D.FILTER.cap ? now() : b.at + n * D.FILTER.period * (raining() ? 0.5 : 1); },
  plant(bi, crop) { const b = bldOf(bi), C = D.CROPS[crop]; if (b.crop || !(S.inv[C.seed] > 0)) return; S.inv[C.seed]--; b.crop = crop; b.pt = now(); S.stats.planted++; toast(`🌱 種下了${C.n}`, 'good'); },
  harvest(bi) { const b = bldOf(bi); if (cropStage(b) < 1) return; const C = D.CROPS[b.crop]; give({ [b.crop]: ri(...C.yield), [C.seed]: ri(...C.back) }); b.crop = null; },
  eggs(bi) { const b = bldOf(bi), n = animals(b); if (n <= 0) return; give({ [D.BUILD[b.t].egg]: n }); b.at = now(); },
  kill(bi) { const b = bldOf(bi); if (b.n <= 0) return; b.n--; give({ meat: 2, fiber: 1 }); },
  addPet(bi) { const b = bldOf(bi); if (b.n >= D.ANIMAL.max || !has(D.ANIMAL.addCost)) return; pay(D.ANIMAL.addCost); b.n++; if (b.n === 2) b.bt = now(); toast(`${D.BUILD[b.t].i} 多了一隻`, 'good'); },
  rest() {
    S.hp = maxHp();
    if (isNight()) { const h = hour(), add = h >= 19.5 ? (24 - h + 6) * 60 : (6 - h) * 60; S.time += add; S.food = Math.max(5, S.food - 10); S.water = Math.max(5, S.water - 10); toast('😴 一覺睡到天亮，生命回滿了', 'good'); }
    else toast('😌 休息了一下，生命回滿了', 'good');
  },
  hull() { const b = S.boat, nx = D.HULL[b.hull]; if (!nx || !has(nx.cost)) return; pay(nx.cost); b.hull++; b.hp = boatMax(); rebuildBoat(); toast(`⚓ 船身升級：${nx.n}（耐久 ${nx.hp}）`, 'good'); },
  engine() { const b = S.boat, nx = D.ENGINE[b.engine]; if (!nx || !has(nx.cost)) return; pay(nx.cost); b.engine++; rebuildBoat(); toast(`⚓ 引擎升級：${nx.n}（速度 ${nx.speed}）`, 'good'); },
  fix() { S.boat.hp = boatMax(); toast('🔧 船修好了', 'good'); },
};

// ---------------- 打造、吃喝 ----------------
function craft(id) {
  const c = D.craft(id); if (!c) return;
  if (S.land != null) { toast('回到船上才能打造'); return; }
  if (c.cat === 'boat' && S.boat.weap[id]) return;
  if ((c.cat === 'weapon' || c.cat === 'armor' || c.cat === 'tool') && S.made[id]) { equip(id); return; }
  if (!has(c.cost)) { toast('材料不夠', 'bad'); return; }
  pay(c.cost);
  if (c.cat === 'use') { give(c.give); return; }
  if (c.cat === 'boat') { S.boat.weap[id] = 1; rebuildBoat(); toast(`${c.i} 船上裝好了 ${c.n}！`, 'good'); save(); return; }
  S.made[id] = 1; toast(`${c.i} 做好了 ${c.n}！`, 'good');
  equip(id, true);
  save();
}
function equip(id, force) {
  const c = D.craft(id);
  if (c.cat === 'weapon') S.gear.weapon = S.gear.weapon === id && !force ? null : id;
  if (c.cat === 'armor') S.gear.armor = S.gear.armor === id && !force ? null : id;
  if (c.cat === 'tool') S.gear.rod = true;
  S.hp = Math.min(S.hp, maxHp());
  rebuildPerson();
}
function eat(id) {
  const it = D.ITEMS[id]; if (!it || !(S.inv[id] > 0)) return;
  S.inv[id]--;
  if (it.food) S.food = Math.min(100, S.food + it.food);
  if (it.water) S.water = Math.min(100, S.water + it.water);
  if (it.heal) S.hp = Math.min(maxHp(), S.hp + it.heal);
  S.stats.ate++;
  const p = S.land != null ? V(RT.p.x, 2.6, RT.p.z) : V(S.boat.x, 3, S.boat.z);
  R.float(`${it.i} ${it.food ? '🍖+' + it.food : ''}${it.water ? ' 💧+' + it.water : ''}${it.heal ? ' ❤+' + it.heal : ''}`, p, 'loot');
}
function eatBest() {
  const list = Object.keys(S.inv).filter(k => S.inv[k] > 0 && D.ITEMS[k] && D.ITEMS[k].food && !D.ITEMS[k].heal).sort((a, b) => D.ITEMS[a].food - D.ITEMS[b].food);
  if (!list.length) { toast('沒有吃的了！去釣魚、種田或打怪吧', 'bad'); return; }
  // 挑「吃了不會浪費」裡最大的
  const room = 100 - S.food, pick = list.filter(k => D.ITEMS[k].food <= room + 5).pop() || list[0];
  eat(pick);
}
function drinkBest() {
  const k = ['water', 'coconut', 'tomato'].find(x => S.inv[x] > 0);
  if (!k) { toast('沒有水了！蓋淡水過濾器或找椰子', 'bad'); return; }
  eat(k);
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
  const p = W.shoreToward(isl, isl.x, isl.z + 1000, 7);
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
  if (first) { st.lore = true; if (!S.lore.includes(k)) S.lore.push(k); const L = RT.loaded.get(S.land); if (L.marker) L.marker.visible = false; }
  G.UI.lore(k, first);
  if (first) { give(D.LORE[k].give, V(isl.ruin.x, 4, isl.ruin.z)); save(); }
}
function nearRuin() { const isl = curIsl(); return isl && isl.ruin && Math.hypot(isl.ruin.x - RT.p.x, isl.ruin.z - RT.p.z) < 14 ? isl : null; }

// ---------------- 教學 ----------------
function tutCheck() {
  const tt = D.TUT[S.tut]; if (!tt || S.tut >= D.TUT.length - 1) return;
  if (tt.done(S, RT)) { S.tut++; give(tt.give); toast(`🐱 船長：做得好，喵！`, 'good'); G.UI.quest(); save(); }
}

// ---------------- 對外 ----------------
G.game = {
  get S() { return S; }, newSave, save, has, pay, give, maxHp, boatMax, hour, isNight, canLand, land, board, tap, sailTo, fishStart, stopFish, reel,
  placeStart, placeOk, placeCancel, B_ACT, filterCount, cropStage, animals, craft, equip, eat, eatBest, drinkBest, plantFlag, teleport, nearRuin, investigate,
  rebuildPerson, rebuildDog, rebuildBoat, islS, curIsl, stream, now,
  setNoSave(v) { noSave = v; },
  reset() { noSave = true; try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* */ } location.reload(); },
  importSave(v) { noSave = true; try { localStorage.setItem(SAVE_KEY, JSON.stringify(v)); } catch (e) { noSave = false; return false; } location.reload(); return true; },
  mood() { if (!S || !S.created) return 'sea'; if (R.t - RT.combatT < 6) return 'fight'; if (isNight()) return 'night'; return S.land != null ? 'island' : 'sea'; },
  init() {
    S = load();
    R.init(document.getElementById('view'));
    R.onTap = (x, y) => tap(R.pick(x, y));
    rebuildBoat(); rebuildPerson(); rebuildDog();
    if (S.land != null) { const isl = W.islands[S.land]; RT.p.x = S.px; RT.p.z = S.pz; RT.dog.x = S.px + 1; RT.dog.z = S.pz + 1; if (!S.landAt) S.landAt = { x: S.px, z: S.pz }; seatAll(); R.cam.tx = isl.x; R.cam.tz = isl.z; }
    else { R.cam.tx = S.boat.x; R.cam.tz = S.boat.z; }
    stream(true);
    if (S.land != null && !RT.loaded.has(S.land)) loadIsl(W.islands[S.land]);
    let last = performance.now();
    const loop = t => { const dt = Math.min(0.1, (t - last) / 1000); last = t; try { tick(dt); } catch (e) { console.error(e); } requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
    window.addEventListener('beforeunload', save);
    document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
  },
};
})();
