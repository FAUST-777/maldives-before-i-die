// 遊戲邏輯：存檔、航行（圈圈＋柴油）、上岸（自動插旗）、採集、建造、種田、養動物、戰鬥（技能、BOSS）、海怪、釣魚、
//   日夜天氣、生存（補給／情緒）、摸狗、等級、裝備、船隻改造、雷達、交易所、神秘商人、教學
window.G = window.G || {};
(function () {
const G = window.G, D = G.D, W = G.W, M = G.M, R = G.R, T = THREE;
const SAVE_KEY = 'maldives-save-v2';
const t = (s, p) => G.t(s, p);
const now = () => Date.now() + (G.skew || 0);
const rnd = (a, b) => a + Math.random() * (b - a);
const ri = (a, b) => G.rint(a, b);
const pick1 = a => a[Math.floor(Math.random() * a.length)];
let S = null, noSave = false;
const RT = G.RT = { loaded: new Map(), sea: [], boat: { dest: null, spd: 0, cds: {} }, p: { x: 0, z: 0, y: 1, dest: null, act: null, cd: 0, anim: 'idle', at: 0, dx: 1, dz: 0 },
  dog: { x: 0, z: 0, cd: 0, anim: 'idle', at: 0, dx: 1, dz: 0, happy: 0 }, comp: { x: 0, z: 0, cd: 0, anim: 'idle', at: 0, dx: 1, dz: 0, hp: 1, down: 0, sk: { spin: 2, wave: 3 }, tg: null }, fish: null, place: null, focus: null, combatT: -99, flash: 0, streamT: 0, seaT: 20, dig: 100, msgT: 0,
  petCd: 0, spam: 0, spamT: 0, moodHint: 30, evT: 180, fuelT: 0, rainbow: 0, sk: { spin: 0, wave: 0 }, menuCam: false };

function newSave() {
  return {
    v: 2, name: '', look: { gender: 'm', hair: D.HAIR[0], skin: D.SKIN[1], hairStyle: 'long' }, dog: { breed: 'shiba', coat: 0, name: '小柴' },
    time: 7 * 60, weather: { k: 'sun', left: 300 }, hp: 100, sup: 85, mood: 80, lv: 1, xp: 0,
    inv: { can: 3, water: 4 }, gear: Object.assign({ head: null, acc: null }, D.START_GEAR), own: { cutter: 1, tee: 1, slippers: 1 }, rod: false,
    skills: { dodge: 0, spin: 0, wave: 0 }, flagSt: Object.assign({}, D.FLAG_DEFAULT), bossT: {}, mkt: null, shop: null,
    ship: { lv: { hull: 1, bow: 1, engine: 1, cabin: 1, cannon: 0, harpoon: 0, missile: 0, missile2: 0 }, look: { hull: 0, bow: 0, engine: 0, cabin: 0, cannon: 0, harpoon: 0, missile: 0, missile2: 0 }, hp: 240 },
    boat: { x: 0, z: 0, yaw: 0 }, ring: 1,
    land: null, px: 0, pz: 0, landAt: null,
    isl: {}, lore: [], seen: [0], tut: 0, tutHide: false, sunsetDay: 0,
    stats: { sailed: 0, fish: 0, ate: 0, pets: 0, landed: 0, wood: 0, built: {}, planted: 0, kills: 0, seaKills: 0, bosses: 0 },
    done: false, created: false, comp: null,   // 第 18 輪：comp＝伴侶 { name, look, gear }
  };
}
function load() {
  let v = null;
  try { v = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) { v = null; }
  const d = newSave();
  if (!v || v.v !== 2) return d;
  const o = Object.assign(d, v);
  ['look', 'dog', 'gear', 'own', 'boat', 'stats', 'weather', 'skills', 'flagSt', 'bossT'].forEach(k => { o[k] = Object.assign(newSave()[k], v[k] || {}); });
  o.ship = { lv: Object.assign(newSave().ship.lv, (v.ship || {}).lv || {}), look: Object.assign(newSave().ship.look, (v.ship || {}).look || {}), hp: (v.ship || {}).hp || 240 };
  o.stats.built = o.stats.built || {};
  ['seed_potato', 'seed_corn', 'seed_tomato'].forEach(k => { delete o.inv[k]; });   // 第 18 輪：拿掉種子
  if (o.comp) o.comp.gear = Object.assign({ head: null, weapon: null, body: null, feet: null, acc: null }, o.comp.gear || {});
  return o;
}
function save() { if (noSave || !S) return; try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) { /* 無痕模式 */ } }
const islS = id => (S.isl[id] = S.isl[id] || { flag: false, b: [], n: {}, m: {}, lore: false, dsl: false });
const has = cost => Object.entries(cost || {}).every(([k, n]) => (S.inv[k] || 0) >= n);
const pay = cost => Object.entries(cost || {}).forEach(([k, n]) => { S.inv[k] -= n; });
const itemTxt = (k, n) => `${D.ITEMS[k].i}${t(D.ITEMS[k].n)}+${n}`;
const give = (bag, p, silent) => {
  const parts = [];
  Object.entries(bag || {}).forEach(([k, n]) => { if (n > 0) { S.inv[k] = (S.inv[k] || 0) + n; parts.push(itemTxt(k, n)); } });
  if (parts.length && p) R.float(parts.join(' '), p, 'loot');
  if (parts.length && !silent) toast(parts.join('　'), 'good');
  return parts;
};
const rollDrops = drops => { const o = {}; Object.entries(drops).forEach(([k, [a, b]]) => { const n = ri(a, b); if (n > 0) o[k] = n; }); return o; };
const toast = (m, c) => G.UI && G.UI.toast(m, c);
const hour = () => (S.time % 1440) / 60;
const day = () => Math.floor(S.time / 1440);
const isNight = () => { const h = hour(); return h >= 19.5 || h < 5.5; };
const curIsl = () => (S.land == null ? null : W.islands[S.land]);
const V = (x, y, z) => new T.Vector3(x, y, z);

// ---------------- 能力值、等級 ----------------
function stats() { return statsOf(S.gear); }
// 第 18 輪：伴侶＝同樣公式（用伴侶身上的裝備）× 70%
function compStats() {
  const o = statsOf(S.comp.gear), k = D.COMP_K;
  o.maxHp = o.hp = Math.round(o.maxHp * k); o.atkFinal = Math.max(1, Math.round(o.atkFinal * k)); o.def = Math.round(o.def * k); o.dodge = o.dodge * k;
  return o;
}
function statsOf(gear) {
  const o = { atk: 4 + (S.lv - 1) * D.LV.atk, def: 0, hp: 100 + (S.lv - 1) * D.LV.hp, spd: 0, moodRes: 0, pet: 0, dr: 0, bossDmg: 0, regen: 0 };
  D.SLOTS.forEach(sl => { const e = D.EQUIP[gear[sl]]; if (!e || sl === 'head') return; ['atk', 'def', 'hp', 'spd', 'moodRes', 'pet', 'dr', 'bossDmg', 'regen'].forEach(k => { o[k] += e[k] || 0; }); });
  o.hp += (S.lore || []).reduce((s, k) => s + ((D.LORE[k] && D.LORE[k].hp) || 0), 0);   // 第 12 輪：其他遊戲隱藏故事，每篇 +5
  o.maxHp = o.hp;
  o.dodge = D.SKILLS.dodge.val[S.skills.dodge || 0];
  o.mood = S.mood >= D.MOOD_HI ? 'hi' : S.mood < D.MOOD_LO ? 'lo' : 'mid';
  o.atkFinal = Math.round(o.atk * (o.mood === 'hi' ? 1.15 : o.mood === 'lo' ? 0.7 : 1));
  o.speed = 6 * (1 + o.spd / 100) * (o.mood === 'lo' ? 0.8 : 1);
  return o;
}
function gainXP(n) {
  if (S.lv >= D.LV.max) return;
  S.xp += n;
  while (S.lv < D.LV.max && S.xp >= D.LV.need(S.lv)) {
    S.xp -= D.LV.need(S.lv); S.lv++;
    S.hp = stats().maxHp;
    const p = S.land != null ? V(RT.p.x, 3.4, RT.p.z) : V(S.boat.x, 4, S.boat.z);
    R.float(t('升級！Lv{n}', { n: S.lv }), p, 'mood');
    toast(t('⬆ 升到 Lv{n}！生命 +{h}、攻擊 +{a}', { n: S.lv, h: D.LV.hp, a: D.LV.atk }), 'good');
  }
}
function shipStats() {
  const L = S.ship.lv, H = D.SHIP;
  return {
    hp: H.hull.hp[L.hull] + H.cabin.hp[L.cabin], def: H.hull.def[L.hull] + H.bow.def[L.bow], speed: H.engine.speed[L.engine], ram: H.bow.ram[L.bow], mood: H.cabin.mood[L.cabin], repair: H.cabin.repair[L.cabin],
    atk: D.SHIP_WEAPONS.reduce((a, k) => a + H[k].dmg[L[k]], 0),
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
function personSheet(src) {
  G.RIG.SCALE = 1;
  const sh = G.RIG.sheet(rigLook(src)), total = Math.round(sh.canvas.width / sh.fw), frames = {};
  Object.entries(sh.frames).forEach(([a, xs]) => { frames[a] = xs.map(x => Math.round(x / sh.fw)); });
  return { canvas: sh.canvas, total, fw: sh.fw, fh: sh.fh, frames };
}

// ---------------- 模型 ----------------
const MD = { boat: null, pm: null, dm: null, cm: null, bob: null, mark: null, t101: null, comp: null };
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
// 第 18 輪：伴侶模型（跟主角同一套人物模組）
function rebuildComp() {
  const par = MD.comp && MD.comp.g.parent;
  if (MD.comp) { R.remove(MD.comp.g); MD.comp.dispose(); MD.comp = null; }
  if (!S.comp) return;
  const sh = personSheet(S.comp);
  MD.comp = R.sprite(sh, 2.9, G.RIG.ORIGIN_Y); MD.comp.frames = sh.frames;
  if (par) par.add(MD.comp.g); seatAll();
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
    if (MD.comp) { MD.boat.g.add(MD.comp.g); MD.comp.g.position.copy(MD.boat.seat.companion); MD.comp.g.visible = true; }
  } else {
    if (MD.pm) R.add(MD.pm.g);
    if (MD.dm) R.add(MD.dm.g);
    if (MD.comp) R.add(MD.comp.g);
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
  const v = R.buildIsland(isl), st = islS(isl.id), tm = now();
  const L = { isl, g: v.g, nodes: v.nodes, ruin: v.ruin, marker: v.marker, mons: [], blds: [], flag: null, barrel: null };
  v.nodes.forEach((m, i) => { m.visible = !(st.n[i] > tm); });
  if (v.marker && st.lore) v.marker.visible = false;
  if (isl.diesel && !st.dsl) {
    const b = M.barrel(); b.position.set(isl.diesel.x, W.groundY(isl, isl.diesel.x, isl.diesel.z), isl.diesel.z); b.userData.pick = { kind: 'diesel', isl };
    const mk = M.label('⛽', { h: 2, depthTest: false }); mk.position.y = 5; mk.renderOrder = 20; b.add(mk);
    L.g.add(b); L.barrel = b;
  }
  if (isl.merchant) {
    const m = M.merchant(); m.position.set(isl.merchant.x, W.groundY(isl, isl.merchant.x, isl.merchant.z), isl.merchant.z); m.userData.pick = { kind: 'merchant', isl };
    L.g.add(m); L.merchant = m;
  }
  if (isl.starter && isl.npc) { // 旅行者與派拉蒙
    const np = isl.npc;
    if (!MD.trav) { G.RIG.SCALE = 1; const sh = G.RIG.sheet({ gender: 'f', hairStyle: 'long', hair: '#d9b26a', skin: '#f6d7bf', cls: 'villager', weapon: { type: 'longsword', color: '#9ad0ff' }, armor: { v: 1, color: '#e9eef5' }, boots: { v: 1, color: '#3a5a8a' } }), tot = Math.round(sh.canvas.width / sh.fw); MD.trav = R.sprite({ canvas: sh.canvas, total: tot, fw: sh.fw, fh: sh.fh }, 2.9, G.RIG.ORIGIN_Y); MD.trav.frames = {}; Object.entries(sh.frames).forEach(([a, xs]) => { MD.trav.frames[a] = xs.map(x => Math.round(x / sh.fw)); }); }
    MD.trav.g.position.set(np.x, W.GRASS_Y, np.z); MD.trav.spr.userData.pick = { kind: 'npc', isl }; L.g.add(MD.trav.g);
    const pm = M.paramon(); pm.position.set(np.x + 1.4, W.GRASS_Y + 1.5, np.z); pm.userData.y0 = pm.position.y; pm.userData.pick = { kind: 'npc', isl }; L.g.add(pm); RT.paramon = pm;
    const lab = M.label(t('旅行者與派拉蒙'), { h: 0.6 }); lab.position.set(np.x + 0.7, W.GRASS_Y + 3.6, np.z); L.g.add(lab);
  }
  if (isl.teacher && isl.npc) { // 第 16 輪：復興美工科老師
    const np = isl.npc;
    if (!MD.teach) { G.RIG.SCALE = 1; const sh = G.RIG.sheet({ gender: 'f', hairStyle: 'long', hair: '#2b2622', skin: '#f1c9a0', cls: 'villager', hw: 'shades', armor: { v: 0, color: '#6d4c8a' }, boots: { v: 0, color: '#3a2a22' } }), tot = Math.round(sh.canvas.width / sh.fw); MD.teach = R.sprite({ canvas: sh.canvas, total: tot, fw: sh.fw, fh: sh.fh }, 2.9, G.RIG.ORIGIN_Y); MD.teach.frames = {}; Object.entries(sh.frames).forEach(([a, xs]) => { MD.teach.frames[a] = xs.map(x => Math.round(x / sh.fw)); }); }
    MD.teach.g.position.set(np.x, W.GRASS_Y, np.z); MD.teach.spr.userData.pick = { kind: 'npc', isl }; L.g.add(MD.teach.g);
    const lab = M.label(t('復興美工科老師'), { h: 0.6 }); lab.position.set(np.x, W.GRASS_Y + 3.6, np.z); L.g.add(lab);
  }
  if (isl.goal) {
    const v = M.villa(); v.position.set(isl.x, W.GRASS_Y - 0.1, isl.z - 2); L.g.add(v); RT.villa = v;
    const np = { x: isl.x + 9, z: isl.z + 9 };
    const pal = M.palico(); pal.position.set(np.x + 1.4, W.GRASS_Y, np.z); pal.userData.pick = { kind: 'npc', isl }; L.g.add(pal);
    if (!MD.hunter) { G.RIG.SCALE = 1; const sh = G.RIG.sheet({ gender: 'm', hair: '#3b2a1e', skin: '#e0b895', cls: 'villager', hw: 'knight', weapon: { type: 'longsword', color: '#c8ccd2' }, armor: { v: 2, color: '#7a5a3a' }, boots: { v: 1, color: '#5a4a3a' } }), tot = Math.round(sh.canvas.width / sh.fw); MD.hunter = R.sprite({ canvas: sh.canvas, total: tot, fw: sh.fw, fh: sh.fh }, 2.9, G.RIG.ORIGIN_Y); MD.hunter.frames = {}; Object.entries(sh.frames).forEach(([a, xs]) => { MD.hunter.frames[a] = xs.map(x => Math.round(x / sh.fw)); }); }
    MD.hunter.g.position.set(np.x, W.GRASS_Y, np.z); MD.hunter.spr.userData.pick = { kind: 'npc', isl }; L.g.add(MD.hunter.g);
    const lab = M.label(t('艾路貓與獵人'), { h: 0.6 }); lab.position.set(np.x + 0.7, W.GRASS_Y + 3.6, np.z); L.g.add(lab);
    isl.npc = np;
  }
  isl.mons.forEach((d, i) => { if (!(st.m[i] > tm)) L.mons.push(spawnMon(L, d, i)); });
  if (isl.boss && !(S.bossT['L' + isl.id] > tm)) L.mons.push(spawnMon(L, isl.boss, 'boss'));
  st.b.forEach((b, i) => addBld(L, b, i));
  if (st.flag) addFlag(L);
  RT.loaded.set(isl.id, L);
  return L;
}
function unloadIsl(L) { L.mons.forEach(m => R.bars.delete(m.bar)); R.dropIsland(L); RT.loaded.delete(L.isl.id); }
const MON_H = { crab: 1.5, boar: 1.9, gull: 1.2, golem: 4.4, clamspider: 1.6, runbird: 3.0, starfish: 1.0, octo: 2.3, skelpirate: 2.4, mutant: 2.6, werewolf: 2.5, cyclops: 3.2, deathknight: 2.6, lavagolem: 4.4, pirateking: 2.7 };
function spawnMon(L, d, i) {
  const B = D.MON[d.t], lv = L.isl.lv, boss = !!B.boss, mul = boss ? { hp: 1, dmg: 1 } : D.lvMul(lv), parts = M.mon(d.t, lv);
  const m = { i, t: d.t, boss, x: d.x, z: d.z, hx: d.x, hz: d.z, hp: Math.round(B.hp * mul.hp), max: Math.round(B.hp * mul.hp), dmg: Math.round(B.dmg * mul.dmg), r: B.r, cd: 0, atk: 0, aggro: false, wt: 0, wx: d.x, wz: d.z, parts, face: Math.random() * 6 };
  const sc = boss ? B.scale : 1 + (lv - 1) * 0.08;
  const bar = M.bar(boss ? 3.2 : 1.4, boss ? '#ff2d6a' : '#ff4d4d'); bar.position.y = (parts.spriteTop ?? MON_H[d.t] * sc) + (B.fly ? 2.4 : 0) + 0.2; bar.visible = boss; parts.g.add(bar); R.bars.add(bar); m.bar = bar;
  parts.g.userData.pick = { kind: 'mon', m };
  const lab = M.label(boss ? `👑 BOSS ${t(B.n)}` : `Lv${lv} ${t(B.n)}`, { h: boss ? 0.9 : 0.5, color: boss ? '#ffd0e0' : '#fff' }); lab.position.y = bar.position.y + (boss ? 0.8 : 0.45); parts.g.add(lab);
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
  const f = M.flag(); f.position.set(p.x, W.groundY(L.isl, p.x, p.z), p.z); L.g.add(f); L.flag = f;
}
function setFlagStyle(st) { S.flagSt = Object.assign({}, st); M.flagTexture(S.flagSt); save(); }

// ---------------- 建築狀態 ----------------
const raining = () => S.weather.k === 'rain';
function filterCount(b) { if (b.at == null) b.at = now(); const per = D.FILTER.period * (raining() ? 0.5 : 1); return Math.min(D.FILTER.cap, Math.floor((now() - b.at) / per)); }
function cropStage(b) {
  if (!b.crop && b.t === 'farm') { b.crop = pick1(Object.keys(D.CROPS)); b.pt = now(); }   // 第 18 輪：不用種子，自己長
  if (!b.crop) return -1;
  const f = (now() - b.pt) / (D.CROPS[b.crop].grow * 1000 * (raining() ? 0.67 : 1));
  return Math.max(0, Math.min(1, f));
}
function animals(b) {
  const A = D.ANIMAL, tm = now();
  if (b.n >= 2 && b.n < A.max) { const k = Math.floor((tm - b.bt) / A.breed); if (k > 0) { b.n = Math.min(A.max, b.n + k); b.bt += k * A.breed; } }
  else b.bt = tm;
  return Math.min(A.eggCap, Math.floor((tm - b.at) * b.n / A.eggPeriod));
}
function bldVisual(x) {
  const b = x.b, m = x.mesh;
  if (b.t === 'filter' && m.userData.water) { const n = filterCount(b); m.userData.water.visible = n > 0; m.userData.water.position.y = 0.2 + n / D.FILTER.cap * 1.2; }
  if (b.t === 'farm') {
    if (m.userData.water) { const n = filterCount(b); m.userData.water.visible = n > 0; m.userData.water.position.y = 0.3 + n / D.FILTER.cap * 1.0; }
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
// 雷達：所有雷達站裡最高的等級＝能偵測到第幾圈
function radarLv() { let lv = 0; Object.values(S.isl).forEach(st => (st.b || []).forEach(b => { if (b.t === 'radar') lv = Math.max(lv, b.lv || 1); })); return lv; }

// ---------------- 上岸／回船（上岸自動插旗）----------------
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
  RT.comp.x = RT.p.x - 1.2; RT.comp.z = RT.p.z + 1.2; RT.comp.down = 0; RT.comp.tg = null;
  S.stats.landed++;
  const st = islS(isl.id);
  if (!st.visited) { st.visited = true; addMood(5); }
  seatAll();
  if (!S.seen.includes(isl.id)) S.seen.push(isl.id);
  toast(isl.type === 'maldives' ? t('🏝 馬爾地夫！') : t('🏝 上岸了（第 {r} 圈・Lv{lv}{x}）', { r: isl.ring, lv: isl.lv, x: isl.starter ? t('・新手島') : isl.merchant ? t('・神秘商人之島') : isl.boss ? t('・⚠ BOSS 島') : '' }), 'good');
  if (!st.flag) plantFlag(true);
  save();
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
  else if (a.kind === 'merchant') R.selTarget = () => ({ x: isl.merchant.x, y: W.groundY(isl, isl.merchant.x, isl.merchant.z), z: isl.merchant.z, r: 2.4 });
  else if (a.kind === 'npc') R.selTarget = () => ({ x: isl.npc.x + 0.7, y: W.GRASS_Y, z: isl.npc.z, r: 2.4 });
  else R.selTarget = null;
}

// ---------------- 點畫面 ----------------
function tap(h) {
  if (!S.created || !h) return;
  if (G.UI && G.UI.busy()) return;
  if (h.kind === 'dog') { pet(); return; }
  if (RT.place) { if ((h.kind === 'ground' || h.kind === 'node' || h.kind === 'bld') && h.isl && h.isl.id === S.land) placeAt(h.point.x, h.point.z); return; }
  if (S.land == null) {
    if (h.kind === 'sea') { RT.focus = h.m; R.selTarget = () => (h.m.hp > 0 && RT.sea.includes(h.m) ? { x: h.m.x, y: 0.3, z: h.m.z, r: h.m.r + 1 } : null); toast(t('🎯 鎖定 {n}', { n: t(D.SEA[h.m.t].n) })); return; }
    if (h.kind === 'boat') return;
    if (h.kind === 'water') { sailTo(h.point.x, h.point.z); return; }
    if (h.isl) { const p = W.shoreToward(h.isl, S.boat.x, S.boat.z, 6); setDest(p.x, p.z); hint(t('靠岸後按「🏝 上岸」')); }
    return;
  }
  const isl = curIsl(), P = RT.p;
  if (h.kind === 'mon') { setAct({ kind: 'mon', m: h.m }); h.m.aggro = true; return; }
  if (h.isl && h.isl.id !== S.land) { hint(t('那是別的島，先回船再開過去')); return; }
  if (h.kind === 'node') { if (islS(S.land).n[h.i] > now()) return; setAct({ kind: 'node', i: h.i }); return; }
  if (['bld', 'ruin', 'diesel', 'merchant', 'npc'].includes(h.kind)) { setAct({ kind: h.kind, bi: h.bi }); return; }
  if (h.kind === 'ground') { const c = W.clampIn(isl, h.point.x, h.point.z, 0.9); setAct(null); P.dest = c; mark(c.x, W.groundY(isl, c.x, c.z), c.z); return; }
  if (h.kind === 'water' || h.kind === 'boat') hint(t('要回船請按「⛵ 回船」'));
}
function hint(m) { if (RT.msgT > 0) return; RT.msgT = 1.5; toast(m); }
function setDest(x, z, fromMap = false) { RT.boat.dest = { x, z, fromMap }; stopFish(); mark(x, 0.5, z); }
function sailTo(x, z, fromMap = false) {
  if (S.land != null) { toast(t('先回船上才能開船')); return; }
  const isl = W.islandAt(x, z, 4);
  if (isl) { const p = W.shoreToward(isl, S.boat.x, S.boat.z, 6); setDest(p.x, p.z, fromMap); return; }
  setDest(x, z, fromMap);
}
function mark(x, y, z) {
  if (!MD.mark) { MD.mark = new T.Group(); const c = M.add(MD.mark, new T.ConeGeometry(0.5, 1.2, 4), M.basic('#ffde59')); c.rotation.x = Math.PI; c.position.y = 1; M.add(MD.mark, new T.TorusGeometry(1, 0.12, 4, 16), M.basic('#ffffff')).rotation.x = Math.PI / 2; R.add(MD.mark); }
  MD.mark.position.set(x, y, z); MD.mark.visible = true; MD.mark.userData.t = 1.6;
}

// ---------------- 每幀 ----------------
let saveT = 0, slowT = 0;
function tick(dt) {
  RT.dt = dt; RT.msgT -= dt;
  const editing = G.UI && G.UI.step;
  if (!editing && R.shift && !RT.menuCam) R.shift = null;
  if (!S.created) { creatorCam(dt); boatTick(dt); animAll(dt); R.setEnv(hour(), S.weather.k, 0); R.frame(dt, 0); return; }
  S.time += dt * 2;
  S.weather.left -= dt * 2;
  const night = isNight();
  if (S.weather.left <= 0 || (!night && D.WEATHER[S.weather.k]?.night)) {
    const old = S.weather.k;
    S.weather.k = G.pickW(Object.entries(D.WEATHER).filter(([, w]) => !w.night || night).map(([k, w]) => [k, w.w]));
    S.weather.left = rnd(120, 360);
    if (S.weather.k !== old) toast(t('{i} 天氣變成{n}了', { i: D.WEATHER[S.weather.k].i, n: t(D.WEATHER[S.weather.k].n) }));
    if (old === 'rain' && (S.weather.k === 'sun' || S.weather.k === 'cloud') && !isNight()) { RT.rainbow = 60; addMood(15); toast(t('🌈 雨停了，天空出現彩虹！（情緒 +15）'), 'good'); }
  }
  survive(dt);
  events(dt);
  boatTick(dt);
  if (S.land != null) landTick(dt); else { seaTick(dt); fishTick(dt); }
  weaponsTick(dt);
  stream(false);
  RT.sk.spin = Math.max(0, RT.sk.spin - dt); RT.sk.wave = Math.max(0, RT.sk.wave - dt);
  if (S.land != null) { const L = RT.loaded.get(S.land); if (L) L.blds.forEach(x => { if (!x) return; const u = x.mesh.userData; if (u.gears) u.gears.forEach((gg, i) => { gg.rotation.z += dt * (i ? -1.6 : 1); }); if (u.smoke) u.smoke.children.forEach((p, i) => { const k = (R.t * 0.4 + i / 3) % 1; p.position.y = k * 1.8; p.scale.setScalar(0.6 + k); p.material.opacity = 0.55 * (1 - k); }); }); }   // 第 18 輪：補給屋齒輪、煙
  if ((slowT -= dt) <= 0) {
    slowT = 0.5;
    tutCheck(); respawnTick(); marketTick();
    RT.loaded.forEach(L => L.blds.forEach(x => { if (!x) return; bldVisual(x); if (x.mesh.userData.spin) x.mesh.userData.spin.rotation.y += 0.4; }));
    G.UI && G.UI.slow();
  }
  if ((saveT += dt) > 8) { saveT = 0; save(); }
  const c = R.cam, k = Math.min(1, dt * 5);
  if (editing) creatorCam(dt);
  else if (G.UI && G.UI.menu === 'ship') {   // 船隻改造：鏡頭對著船慢慢轉
    const p = MD.boat.g.position; RT.menuCam = true;
    c.tx += (p.x - c.tx) * k; c.ty += (p.y + 1 - c.ty) * k; c.tz += (p.z - c.tz) * k; c.dist += ((window.innerWidth >= 900 ? 14 : 24) - c.dist) * k; c.pitch += (0.42 - c.pitch) * k; c.yaw += dt * 0.25;
    R.shift = window.innerWidth >= 900 ? { x: 0.22, y: 0 } : { x: 0, y: 0.3 };
  } else {
    if (RT.menuCam) { RT.menuCam = false; R.shift = null; c.dist = 26; }
    const tg = S.land != null ? RT.p : { x: S.boat.x, y: 0.5, z: S.boat.z };
    c.tx += (tg.x - c.tx) * k; c.ty += ((tg.y || 0.5) - c.ty) * k; c.tz += (tg.z - c.tz) * k;
  }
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
  if (st.regen && S.hp > 0 && S.hp < st.maxHp) S.hp = Math.min(st.maxHp, S.hp + dt * st.regen);   // 第 16 輪：GPU算力
  RT.petCd = Math.max(0, RT.petCd - dt); RT.spamT -= dt; if (RT.spamT <= 0) RT.spam = 0;
  if (S.mood < 40 && (RT.moodHint -= dt) <= 0) { RT.moodHint = 90; toast(t('🐱 船長：你看起來心情不好……摸摸{d}吧！', { d: S.dog.name })); }
  if (S.hp <= 0) {
    if (S.land != null) { board(); toast(t('💫 你昏倒了……{d}把你拖回船上', { d: S.dog.name }), 'bad'); }
    else toast(t('💫 你昏倒了……船長貓餵了你一點東西'), 'bad');
    S.hp = st.maxHp * 0.4; S.sup = Math.max(S.sup, 30); addMood(10);
  }
}
// 摸狗：冷卻中連續點約 15 下 → 狗狗說「好啦～給你摸摸啦」舔主人，情緒額外加、冷卻 36 秒
function pet() {
  const dogPos = () => (MD.dm ? MD.dm.g.getWorldPosition(new T.Vector3()) : V(0, 0, 0));
  if (RT.petCd > 0) {
    RT.spam++; RT.spamT = 2.5;
    const p = dogPos(); R.float('♥?'.repeat(1 + RT.spam % 3), p.clone().setY(p.y + 1.8), 'mood');
    if (RT.spam >= D.PET_SPAM.taps) {
      RT.spam = 0; RT.petCd = D.PET_SPAM.cd; RT.dog.happy = 3; S.stats.pets++;
      addMood(D.PET_SPAM.mood, p.clone().setY(p.y + 2.4)); R.hearts(p); R.hearts(p);
      if (MD.dm) R.say(MD.dm.g, t(D.PET_SPAM.say), 1.9);
      toast(t('🐕 {d}：「{s}」（舔舔主人，情緒 +{n}）', { d: S.dog.name, s: t(D.PET_SPAM.say), n: D.PET_SPAM.mood }), 'good');
    } else if (RT.spam === 1) hint(t('{d}剛被摸過（{s} 秒）……再一直摸看看？', { d: S.dog.name, s: Math.ceil(RT.petCd) }));
    return;
  }
  RT.petCd = D.PET.cd; RT.dog.happy = 1.6; S.stats.pets++; RT.spam = 0;
  const p = dogPos(), add = Math.round(D.PET.mood * (1 + stats().pet / 100));
  addMood(add, p.clone().setY(p.y + 2.2));
  R.hearts(p);
  const lines = ['尾巴搖得像螺旋槳', '開心地翻肚子', '舔了你的手', '把頭靠過來蹭蹭', '汪！'];
  toast(t('🐕 {d}{l}（情緒 +{n}）', { d: S.dog.name, l: t(lines[ri(0, lines.length - 1)]), n: add }), 'good');
  G.UI && G.UI.refresh();
}
function events(dt) {
  const h = hour(), dd = day();
  S.found = S.found || {};
  W.landmarks.forEach(l => { if (!S.found[l.id] && Math.hypot(S.boat.x - l.x, S.boat.z - l.z) < 90) { S.found[l.id] = 1; addMood(10); toast(t('🗿 發現了{n}！（情緒 +10）', { n: t(l.n) }), 'good'); if (!S.seen.includes('L' + l.id)) S.seen.push('L' + l.id); } });
  if (h >= 17.8 && h < 18.6 && S.sunsetDay !== dd && S.land == null) { S.sunsetDay = dd; addMood(8); toast(t('🌅 好美的夕陽……（情緒 +8）'), 'good'); }
  if (S.land != null || isNight()) return;
  if ((RT.evT -= dt) <= 0) {
    RT.evT = rnd(150, 300);
    if (S.tut < 3) return;
    const a = Math.random() * 6.28, p = V(S.boat.x + Math.cos(a) * 14, 0, S.boat.z + Math.sin(a) * 14);
    R.dolphins(p); addMood(12); toast(t('🐬 海豚跳出水面陪你一起航行！（情緒 +12）'), 'good');
  }
}

// ---------------- 船（圈圈＋柴油）----------------
function boatTick(dt) {
  const b = S.boat, bt = RT.boat;
  if (bt.dest && S.land == null) {
    const dx = bt.dest.x - b.x, dz = bt.dest.z - b.z, d = Math.hypot(dx, dz);
    if (d < 1.2) bt.dest = null;
    else {
      // 第 11 輪：擋路判定（島／101／地標）；已經卡在邊界裡時，往外的方向放行
      const hit = (px, pz) => {
        const into = (cx, cz, lim) => { const d1 = Math.hypot(px - cx, pz - cz); return d1 < lim && d1 <= Math.hypot(b.x - cx, b.z - cz); };
        for (const L of RT.loaded.values()) { const e = W.edge(L.isl, px, pz), m1 = e.d - e.R; if (m1 < 3.5) { const e0 = W.edge(L.isl, b.x, b.z); if (m1 <= e0.d - e0.R) return true; } }   // 用離岸邊的距離比（島形不規則）
        return into(W.T101.x, W.T101.z, W.T101.r + 3) || W.landmarks.some(l => into(l.x, l.z, l.r + 3));
      };
      const clear = (yaw, len) => { for (let k = 1.5; k <= len; k += 1.5) if (hit(b.x - Math.sin(yaw) * k, b.z - Math.cos(yaw) * k)) return false; return true; };
      // 直線方向前面有陸地 → 找最接近的可通行方向繞過去
      let want = Math.atan2(-dx, -dz);
      const look = Math.min(d, 12);
      if (!clear(want, look)) { for (let o = 0.25; o <= 2.6; o += 0.25) { const a1 = want + o, a2 = want - o; const r1 = clear(a1, look), r2 = clear(a2, look); if (r1 || r2) { want = r1 && r2 ? (Math.abs(Math.atan2(Math.sin(a1 - b.yaw), Math.cos(a1 - b.yaw))) < Math.abs(Math.atan2(Math.sin(a2 - b.yaw), Math.cos(a2 - b.yaw))) ? a1 : a2) : r1 ? a1 : a2; break; } } }
      let dy = want - b.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      // 原地旋轉：角度差大就先停下來轉（轉得比較快），對準了才前進
      const pivot = Math.abs(dy) > 0.45, rate = pivot ? 2.4 : 1.4;
      b.yaw += Math.max(-dt * rate, Math.min(dt * rate, dy));
      const ship = shipStats(), vmax = pivot ? 0 : ship.speed * Math.max(0.4, Math.cos(dy));
      bt.spd += (Math.min(vmax, d * 1.2 + 1) - bt.spd) * Math.min(1, dt * (pivot ? 4 : 1.2));
      let nx = b.x - Math.sin(b.yaw) * bt.spd * dt, nz = b.z - Math.cos(b.yaw) * bt.spd * dt;
      let blocked = bt.spd > 0.01 && hit(nx, nz);
      if (blocked) { bt.spd *= 0.5; nx = b.x; nz = b.z; blocked = false; }   // 前面是陸地：減速、下一幀繼續找路轉向，不直接停船
      bt.stuckT = Math.hypot(nx - b.x, nz - b.z) < 0.002 && !pivot ? (bt.stuckT || 0) + dt : 0;
      if (bt.stuckT > 4) { bt.stuckT = 0; blocked = true; toast(t('前面過不去，換個方向試試')); }   // 真的完全卡住才停
      if (S.ring < D.RING_COUNT && Math.hypot(nx, nz) > D.RINGS[S.ring - 1] && Math.hypot(nx, nz) > Math.hypot(b.x, b.z)) {
        blocked = true;
        if (RT.fuelT <= 0) { RT.fuelT = 3; G.UI && G.UI.fuel(); }
      }
      if (blocked) { bt.dest = null; bt.spd = 0; }
      else {
        const moved = Math.hypot(nx - b.x, nz - b.z);
        S.stats.sailed += moved; b.x = nx; b.z = nz;
        if (moved > 0.0001 && S.ship.hp < ship.hp) S.ship.hp = Math.min(ship.hp, S.ship.hp + ship.repair * dt);
      }
    }
  } else bt.spd = 0;
  RT.fuelT -= dt;
  if (MD.boat) {
    const g = MD.boat.g, tt = R.t, fw = W.wave(b.x - Math.sin(b.yaw) * 3, b.z - Math.cos(b.yaw) * 3, tt), bw = W.wave(b.x + Math.sin(b.yaw) * 3, b.z + Math.cos(b.yaw) * 3, tt);
    g.position.set(b.x, (fw + bw) / 2 * 0.8 + 0.1, b.z); g.rotation.y = b.yaw; g.rotation.x = (fw - bw) * 0.08; g.rotation.z = Math.sin(tt * 1.3) * 0.03 * W.waveAmp;
  }
}
function useDiesel() {
  if (S.ring >= D.RING_COUNT) return false;
  if (!(S.inv.diesel > 0)) { toast(t('沒有船柴油'), 'bad'); return false; }
  S.inv.diesel--; S.ring++;
  toast(t('⛽ 加滿柴油！可以開往第 {r} 圈了', { r: S.ring }) + (S.ring === D.RING_COUNT ? t('——馬爾地夫就在這一圈的北方！') : ''), 'good');
  save(); G.UI && G.UI.refresh();
  return true;
}

// ---------------- 釣魚（也會釣到材料、裝備、頭飾）----------------
function fishStart() {
  if (S.land != null) return;
  if (RT.boat.dest) { toast(t('船停下來才能釣魚')); return; }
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
  else if (f.ph === 'bite' && f.t <= 0) { f.ph = 'wait'; f.t = rnd(2.5, 6) * (S.rod ? 0.6 : 1); toast(t('魚跑掉了……')); }
  const b = S.boat, x = b.x + Math.cos(b.yaw) * 4.5 - Math.sin(b.yaw) * 1.5, z = b.z - Math.sin(b.yaw) * 4.5 - Math.cos(b.yaw) * 1.5;
  MD.bob.position.set(x, W.wave(x, z, R.t) + (f.ph === 'bite' ? -0.35 + Math.sin(R.t * 30) * 0.12 : 0.05), z);
  G.UI.fishUI(f.ph);
}
function gainEquip(pool, p) {
  const list = pool.filter(id => !S.own[id]);
  if (!list.length) { give({ gold: ri(10, 30) }, p); return null; }
  const id = list[ri(0, list.length - 1)]; S.own[id] = 1;
  const e = D.EQUIP[id];
  if (p) R.float(`✨${t(e.n)}`, p, 'mood');
  toast(t('✨ 得到裝備：{n}！（到選單 → 裝備換上）', { n: t(e.n) }), 'good');
  return id;
}
function reel() {
  const f = RT.fish; if (!f) return;
  if (f.ph !== 'bite') { toast(t('太早了，魚被嚇跑了')); f.t = rnd(2.5, 5) * (S.rod ? 0.6 : 1); return; }
  let k = G.pickW(D.FISH[S.rod ? 'good' : 'basic']);
  const p = MD.bob.position.clone().setY(1.5);
  if (k === 'equip') { toast(t('🎣 好重！釣到了一件裝備！'), 'good'); gainEquip(Object.keys(D.EQUIP).filter(id => D.EQUIP[id].slot !== 'head' && (D.EQUIP[id].cost || D.EQUIP[id].boss) && D.EQUIP[id].slot !== 'weapon' || ['club', 'spear', 'machete', 'anchor', 'sharkblade'].includes(id)), p); }
  else if (k === 'hw') { toast(t('🎣 釣到一頂……頭飾？'), 'good'); gainEquip(D.HEADWEAR.map(h => 'hw_' + h), p); }
  else if (k === 'mat') give({ [D.MATS[ri(0, 2)]]: ri(6, 15) }, p);
  else {
    give({ [k]: k === 'metal' ? ri(3, 6) : 1 }, p);
    if (k === 'goldfish') addMood(5);
  }
  R.splash(MD.bob.position);
  RT.p.anim = 'attack'; RT.p.at = 0;
  S.stats.fish++; gainXP(D.XP.fish);
  f.ph = 'wait'; f.t = rnd(2.5, 6) * (S.rod ? 0.6 : 1);
}

// ---------------- 海怪＋海上 BOSS＋船載武器 ----------------
const SEA_Y = { pirate: -0.2, shark: -0.15, squid: -1.0, serpent: 0, whitewhale: 0.2, nautilus: -1.4, hydra: -0.5, jelly: -0.3, angler: -0.5, isopod: -0.5 };
const SEA_BAR = { pirate: 12, shark: 3, squid: 5.5, serpent: 3, whitewhale: 3.6, nautilus: 6.2, hydra: 7.5, jelly: 3, angler: 3.2, isopod: 2.6 };
function makeSea(tp, x, z, lv, sid) {
  const B = D.SEA[tp], boss = !!B.boss, mul = boss ? { hp: 1, dmg: 1 } : D.lvMul(lv), parts = M.mon(tp, lv);
  const m = { t: tp, boss, sid, x, z, hp: Math.round(B.hp * mul.hp), max: Math.round(B.hp * mul.hp), dmg: Math.round(B.dmg * mul.dmg), r: B.r * (boss ? D.SEA_BOSS_SCALE : 1), cd: 1, aggro: boss, parts, yaw: 0, wx: x, wz: z, wt: 0, ph: Math.random() * 6 };
  const bar = M.bar(boss ? 4.5 : 2.4, boss ? '#ff2d6a' : '#ff4d4d'); bar.position.y = parts.spriteTop == null ? SEA_BAR[tp] : parts.spriteTop + 0.4; bar.visible = boss; parts.g.add(bar); R.bars.add(bar); m.bar = bar;
  const lab = M.label(boss ? `👑 BOSS ${t(B.n)}` : `Lv${lv} ${t(B.n)}`, { h: boss ? 1.1 : 0.7, color: boss ? '#ffd0e0' : '#fff' }); lab.position.y = bar.position.y + (boss ? 1 : 0.6); parts.g.add(lab);
  parts.g.userData.pick = { kind: 'sea', m }; R.add(parts.g); R.picks.add(parts.g);
  RT.sea.push(m);
  return m;
}
function spawnSea() {
  const b = S.boat, lv = Math.min(5, W.ringAt(b.x, b.z));
  const tp = lv >= 5 && Math.random() < 0.4 ? 'serpent' : G.pickW(D.SEA_POOL[lv]);
  for (let k = 0; k < 6; k++) {   /* 第 38 輪：位置撞到島就換個方向再試，不要白白少一隻 */
    const a = Math.random() * Math.PI * 2, x = b.x + Math.cos(a) * 130, z = b.z + Math.sin(a) * 130;
    if (W.islandAt(x, z, 6)) continue;
    makeSea(tp, x, z, lv); return;
  }
}
function seaTick(dt) {
  const b = S.boat, dO = Math.hypot(b.x, b.z), dm = Math.hypot(b.x - W.MAL.x, b.z - W.MAL.z), ss = shipStats();
  const ring = W.ringAt(b.x, b.z), lv = Math.min(5, ring), near = dm < 1500 ? 2 : 0;   // 越靠近馬爾地夫怪越多
  const cap = D.SEA_CAP(lv) + near, normal = RT.sea.filter(m => !m.boss && !m.esc).length;
  if (dO > 230 && S.tut >= 4 && dm > 380) { RT.seaT -= dt * (1 + 0.25 * (lv - 1) + near * 0.3); if (RT.seaT <= 0 && normal < cap) { RT.seaT = rnd(10, 20); spawnSea(); } }   /* 第 38 輪：海怪出現頻率約 2.7 倍（原本 28~55 秒一隻） */
  // 第 13 輪：遊蕩海盜船——沒出現時照時間繞著馬爾地夫巡航，出現後地圖標記跟著船走
  W.seaBoss.forEach(sb => {
    if (!sb.roam) return;
    const live = RT.sea.find(m => m.sid === sb.id);
    if (live) { sb.x = live.x; sb.z = live.z; return; }
    const a = now() / 1000 / D.PIRATE.period * Math.PI * 2 + (sb.ph || 0); sb.x = W.MAL.x + Math.cos(a) * D.PIRATE.orbit; sb.z = W.MAL.z + Math.sin(a) * D.PIRATE.orbit;
  });
  // 海上 BOSS：開進 BOSS 海域就出現
  W.seaBoss.forEach(sb => {
    if (Math.hypot(sb.x - b.x, sb.z - b.z) > 170 || S.bossT['S' + sb.id] > now() || RT.sea.some(m => m.sid === sb.id)) return;
    const bm = makeSea(sb.t, sb.x, sb.z, sb.ring, sb.id);
    toast(t('⚠ 海上 BOSS「{n}」出現了！', { n: t(D.SEA[sb.t].n) }), 'bad');
    if (sb.ring >= D.SEA_ESCORT_RING) {   /* 第 38 輪：第 3 圈起 BOSS 身邊跟一隻小怪 */
      const lv2 = Math.min(5, sb.ring), et = G.pickW(D.SEA_POOL[lv2]), a = Math.random() * Math.PI * 2, e = makeSea(et, sb.x + Math.cos(a) * (bm.r + 10), sb.z + Math.sin(a) * (bm.r + 10), lv2);
      e.esc = bm; e.eoff = a;
    }
  });
  for (let i = RT.sea.length - 1; i >= 0; i--) {
    const m = RT.sea[i], B = D.SEA[m.t], dx = b.x - m.x, dz = b.z - m.z, d = Math.hypot(dx, dz);
    if (m.esc && (m.esc.hp <= 0 || !RT.sea.includes(m.esc))) m.esc = null;   /* 第 38 輪：BOSS 不在了就變普通海怪 */
    if (d > (m.boss || m.esc ? 400 : 330) || dm < 380) { R.remove(m.parts.g); R.bars.delete(m.bar); R.picks.delete(m.parts.g); RT.sea.splice(i, 1); if (RT.focus === m) RT.focus = null; continue; }
    if (d < 95) m.aggro = true;
    let vx = 0, vz = 0;
    m.bossWindup = false;
    if (m.t === 'pirate') { const v = pirateTick(m, B, d, dx, dz, dt, ss); vx = v[0]; vz = v[1]; if (S.ship.hp <= 0) { sink(); return; } }
    else if (m.aggro) {
      if (d > m.r + 3.4) { vx = dx / d * B.spd; vz = dz / d * B.spd; }
      else {
        m.cd -= dt;
        m.bossWindup = m.cd > 0 && m.cd <= 0.22;
        if (m.cd <= 0) {
          M.bossStrike(m.parts);
          m.cd = B.cd; const dmg = Math.max(1, Math.round(m.dmg * (1 - ss.def / (ss.def + 30))));
          S.ship.hp = Math.max(0, S.ship.hp - dmg); RT.combatT = R.t; R.float(`-${dmg}`, V(b.x, 3, b.z), 'hurt'); R.splash({ x: (b.x + m.x) / 2, z: (b.z + m.z) / 2 });
          if (ss.ram > 0) hurtSea(m, ss.ram);
          if (S.ship.hp <= 0) { sink(); return; }
        }
      }
    } else if (m.esc) {   /* 第 38 輪：護衛小怪繞在 BOSS 身邊 */
      m.eoff += dt * 0.5; const E = m.esc, rr = E.r + 10, tx = E.x + Math.cos(m.eoff) * rr - m.x, tz = E.z + Math.sin(m.eoff) * rr - m.z, td = Math.hypot(tx, tz);
      if (td > 1) { const sp = Math.min(Math.max(B.spd, D.SEA[E.t].spd || 0) * 1.3, td * 3); vx = tx / td * sp; vz = tz / td * sp; }
    } else {
      m.wt -= dt; if (m.wt <= 0) { m.wt = rnd(3, 6); m.wx = m.x + rnd(-30, 30); m.wz = m.z + rnd(-30, 30); }
      const wx = m.wx - m.x, wz = m.wz - m.z, wd = Math.hypot(wx, wz); if (wd > 1) { vx = wx / wd * B.spd * 0.4; vz = wz / wd * B.spd * 0.4; }
    }
    if (m.hp <= 0) continue;
    m.x += vx * dt; m.z += vz * dt;
    if ((vx || vz) && m.t !== 'pirate') m.yaw = Math.atan2(-vx, -vz);
    if (m.aggro && d <= m.r + 3.4) m.yaw = Math.atan2(-dx, -dz);
    const g = m.parts.g, w = W.wave(m.x, m.z, R.t);
    g.position.set(m.x, w + (SEA_Y[m.t] ?? -0.15) + (m.t === 'squid' ? Math.sin(R.t * 2 + m.ph) * 0.4 : 0), m.z); g.rotation.y = m.yaw;
    if (m.t === 'serpent') {
      const P = m.parts, ph = R.t * 3 + m.ph;
      P.head.position.set(0, 2 + Math.sin(ph) * 0.8, 0);
      P.seg.forEach((s, k) => { s.position.set(Math.sin(ph - k * 0.6) * 0.8, Math.sin(ph - (k + 1) * 0.7) * 2.2 - 0.3, 1.6 + k * 1.3); });
    }
    M.animMon(m.parts, m.t, R.t + m.ph, !!(vx || vz), m.cd > B.cd - 0.3 ? 1 : 0, m.bossWindup);
  }
}
// 第 13 輪：海盜船 AI——巡航；開戰後保持距離繞圈，三種武器各自冷卻、預判你的位置開火
function pirateTick(m, B, d, dx, dz, dt, ss) {
  const P = D.PIRATE, b = S.boat; let vx, vz;
  if (!m.aggro) {
    const a = Math.atan2(m.z - W.MAL.z, m.x - W.MAL.x) + 0.12, tx = W.MAL.x + Math.cos(a) * P.orbit - m.x, tz = W.MAL.z + Math.sin(a) * P.orbit - m.z, td = Math.hypot(tx, tz) || 1;
    vx = tx / td * B.spd * 0.6; vz = tz / td * B.spd * 0.6;
  } else {
    const ux = dx / d, uz = dz / d, fwd = d > P.keep + 10 ? 1 : d < P.keep - 8 ? -0.7 : 0;
    vx = (ux * fwd - uz * 0.75) * B.spd; vz = (uz * fwd + ux * 0.75) * B.spd;
    m.wcd = m.wcd || { cannon: 1, harpoon: 2, missile: 4 };
    const bspd = S.land == null ? RT.boat.spd : 0, bvx = -Math.sin(b.yaw) * bspd, bvz = -Math.cos(b.yaw) * bspd;
    for (const [k, Wp] of Object.entries(P.wpn)) {
      const mt = m.parts.mounts && m.parts.mounts[k];
      if (mt) mt.rotation.y = Math.atan2(-dx, -dz) - m.yaw;
      m.wcd[k] -= dt;
      if (d > Wp.range || S.land != null) continue;
      if (m.wcd[k] > 0) { if (m.wcd[k] <= 0.22) m.bossWindup = true; continue; }
      M.bossStrike(m.parts);
      m.wcd[k] = Wp.cd * (0.85 + Math.random() * 0.3); RT.combatT = R.t;
      const from = new T.Vector3(); (mt || m.parts.g).getWorldPosition(from); from.y += 0.8;
      const fly = d / (k === 'missile' ? 40 : 60), to = V(b.x + bvx * fly, 1, b.z + bvz * fly);
      R.shot(from, to, k, () => {
        if (!RT.sea.includes(m) || S.land != null) return;
        R.burst(to, k === 'harpoon' ? '#c8ccd2' : '#ff9a3a', k === 'missile' ? 16 : 6, k === 'missile' ? 9 : 5);
        if (Math.hypot(S.boat.x - to.x, S.boat.z - to.z) > Wp.aoe) { R.splash(to); return; }   // 閃過了
        const dmg = Math.max(1, Math.round(Wp.dmg * (1 - ss.def / (ss.def + 30))));
        S.ship.hp = Math.max(0, S.ship.hp - dmg); RT.combatT = R.t; R.float(`-${dmg}`, V(S.boat.x, 3, S.boat.z), 'hurt');
        if (Wp.slow) { RT.boat.spd *= Wp.slow; hint(t('🪝 被海盜的魚叉勾住了！')); }
        if (S.ship.hp <= 0) sink();
      });
    }
  }
  let dy = Math.atan2(-vx, -vz) - m.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); m.yaw += Math.max(-dt * 1.5, Math.min(dt * 1.5, dy));
  return [vx, vz];
}
function sink() {
  clearSea(); stopFish();
  S.ship.hp = Math.round(boatMax() * 0.3);
  const flags = Object.keys(S.isl).filter(id => S.isl[id].flag).map(Number);
  const tgt = flags.length ? flags.map(id => W.islands[id]).sort((a, b) => Math.hypot(a.x - S.boat.x, a.z - S.boat.z) - Math.hypot(b.x - S.boat.x, b.z - S.boat.z))[0] : W.islands[0];
  placeBoatAt(tgt);
  toast(t('🚨 船被打壞了！船長貓把破船拖回最近的旗子……（船 HP 剩 30%）'), 'bad');
}
function weaponsTick(dt) {
  if (S.land != null) return;
  const b = S.boat, bt = RT.boat;
  for (const k of D.SHIP_WEAPONS) {
    const lv = S.ship.lv[k]; if (!lv) continue;
    const W2 = D.SHIP[k], range = W2.range; bt.cds[k] = (bt.cds[k] || 0) - dt;
    const inR = m => m && m.hp > 0 && Math.hypot(m.x - b.x, m.z - b.z) <= range + m.r;
    let tg = RT.sea.includes(RT.focus) && inR(RT.focus) ? RT.focus : null;
    if (!tg) { let best = 1e9; RT.sea.forEach(m => { const d = Math.hypot(m.x - b.x, m.z - b.z); if (inR(m) && d < best) { best = d; tg = m; } }); }
    const mt = MD.boat && MD.boat.mounts[k];
    if (mt && tg) mt.rotation.y = Math.atan2(-(tg.x - b.x), -(tg.z - b.z)) - b.yaw;
    const rotor = mt?.userData.rotor;
    if (rotor && tg) rotor.rotation.z += dt * 11;
    if (!tg || bt.cds[k] > 0) continue;
    bt.cds[k] = W2.cd; RT.combatT = R.t;
    const from = new T.Vector3(), muzzle = mt?.userData.muzzle;
    if (muzzle) mt.localToWorld(from.copy(muzzle));
    else { (mt || MD.boat.g).getWorldPosition(from); from.y += 0.6; }
    const to = V(tg.x, (tg.parts.g.position.y || 0) + 1, tg.z), target = tg, dmg = W2.dmg[lv];
    const boom = (d, big) => () => { if (target.hp > 0 && RT.sea.includes(target)) hurtSea(target, d); R.burst(to, k === 'harpoon' ? '#c8ccd2' : '#ff9a3a', big ? 16 : 6, big ? 9 : 5); };
    if (k === 'missile2') {
      const targetAt = i => {
        if (S.land != null) return null;
        if (inR(target) && RT.sea.includes(target)) return target;
        const candidates = RT.sea.filter(inR);
        return candidates.length ? candidates[i % candidates.length] : null;
      };
      R.clusterShot(from, to, i => {
        const m = targetAt(i);
        return m ? V(m.x, m.parts.g.position.y + 1, m.z) : null;
      }, (i, point) => {
        const m = targetAt(i);
        if (m && Math.hypot(m.x - point.x, m.z - point.z) < m.r + 1) hurtSea(m, Math.floor(dmg / 5) + (i < dmg % 5 ? 1 : 0));
        R.burst(point, '#74e4ed', 7, 5);
      });
    } else if (k === 'missile') {   // 第 19 輪：連續發射 4 顆（只是動畫，每顆傷害 ÷4，總傷害不變）
      const d4 = Math.max(1, Math.round(dmg / 4));
      for (let i = 0; i < 4; i++) setTimeout(() => {
        const tube = mt?.userData.salvoPorts?.[i];
        const origin = tube ? mt.localToWorld(tube.clone()) : from.clone().add(V((i - 1.5) * 0.25, 0, 0));
        R.shot(origin, to.clone().add(V((i - 1.5) * 0.6, 0, (i % 2 - 0.5) * 0.6)), k, boom(d4, i === 3));
      }, i * 140);
    } else R.shot(from, to, k, boom(dmg, false));
  }
}
function bossLoot(B, p) {
  give(rollDrops(B.drops), p);
  if (B.firstLoot && !S.own[B.firstLoot]) gainEquip([B.firstLoot], p);
  if (B.loot) gainEquip(B.loot, p);
}
function hurtSea(m, dmg) {
  if (m.hp <= 0) return;
  if (m.boss) dmg = bossHit(dmg);
  m.hp -= dmg; m.aggro = true; m.bar.visible = true; m.bar.set(m.hp / m.max);
  R.float(`-${dmg}`, V(m.x, 3, m.z), 'dmg');
  if (m.hp <= 0) {
    const i = RT.sea.indexOf(m); if (i >= 0) RT.sea.splice(i, 1);
    R.remove(m.parts.g); R.bars.delete(m.bar); R.picks.delete(m.parts.g); if (RT.focus === m) { RT.focus = null; R.selTarget = null; }
    R.burst(V(m.x, 1, m.z), '#b03a2e', m.boss ? 40 : 18, m.boss ? 14 : 8);
    S.stats.seaKills++;
    const B = D.SEA[m.t];
    if (m.boss) { S.bossT['S' + m.sid] = now() + D.BOSS_RESPAWN; S.stats.bosses++; gainXP(D.XP.seaBoss * Math.max(2, (W.seaBoss[m.sid] || {}).ring || 2)); bossLoot(B, V(m.x, 4, m.z)); addMood(D.MOOD_GAIN.boss); toast(t('👑 打倒海上 BOSS「{n}」！', { n: t(B.n) }), 'good'); }
    else { gainXP(D.XP.sea * Math.min(5, W.ringAt(m.x, m.z))); addMood(D.MOOD_GAIN.kill); give(rollDrops(B.drops), V(m.x, 3, m.z)); toast(t('🎉 打倒了 {n}！', { n: t(B.n) }), 'good'); }
    save();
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
    else if (a.kind === 'mon') { if (a.m.hp <= 0 || !L.mons.includes(a.m)) setAct(null); else { tx = a.m.x; tz = a.m.z; reach = a.m.r * (a.m.boss ? 1.2 : 1) + 1.4; } }
    else if (a.kind === 'bld') { const x = L.blds[a.bi]; if (!x) setAct(null); else { tx = x.b.x; tz = x.b.z; reach = D.BUILD[x.b.t].r + 1.4; } }
    else if (a.kind === 'ruin') { tx = isl.ruin.x; tz = isl.ruin.z; reach = 5; }
    else if (a.kind === 'diesel') { if (st.dsl) setAct(null); else { tx = isl.diesel.x; tz = isl.diesel.z; reach = 2.4; } }
    else if (a.kind === 'merchant') { tx = isl.merchant.x; tz = isl.merchant.z; reach = 3; }
    else if (a.kind === 'npc') { tx = isl.npc.x; tz = isl.npc.z; reach = 3; }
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
        else if (a.kind === 'merchant') { setAct(null); G.UI.shop(); }
        else if (a.kind === 'npc') { setAct(null); G.UI.npcTalk(0, isl.starter ? 'traveler' : isl.teacher ? 'teacher' : 'hunter'); }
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
  compTick(L, dt);
  L.blds.forEach(x => x && x.pets.forEach(p => {
    p.t -= dt; if (p.t <= 0) { p.t = rnd(1, 3); p.tx = rnd(-1.6, 1.6); p.tz = rnd(-1.6, 1.6); }
    const dx = p.tx - p.x, dz = p.tz - p.z, d = Math.hypot(dx, dz); if (d > 0.1) { p.x += dx / d * dt * 0.8; p.z += dz / d * dt * 0.8; p.o.rotation.y = Math.atan2(-dx, -dz); }
    p.o.position.set(p.x, x.b.t === 'pond' ? 0.05 : 0, p.z);
  }));
  if (L.flag && L.flag.userData.cloth) L.flag.userData.cloth.rotation.y = Math.sin(R.t * 3) * 0.2;
  RT.dig -= dt;
  if (RT.dig <= 0) {
    RT.dig = rnd(80, 140);
    const k = G.pickW([['metal', 3], ['wood', 3], ['stone', 2], ['coconut', 2], ['can', 1], ['snack', 1]]);
    const n = D.MATS.includes(k) ? ri(3, 8) : 1;
    S.inv[k] = (S.inv[k] || 0) + n;
    R.float(`${D.ITEMS[k].i}+${n}`, V(RT.dog.x, 2, RT.dog.z), 'loot');
    RT.dog.happy = 1;
    toast(t('🐕 {d} 挖到了 {i} ×{n}！', { d: S.dog.name, i: D.ITEMS[k].i + t(D.ITEMS[k].n), n }), 'good');
  }
}
function gather(L, i, ss) {
  const n = L.isl.nodes[i], ND = D.NODES[n.k], bag = {};
  Object.entries(ND.give).forEach(([k, [a, b]]) => { bag[k] = ri(a, b) + (ss.mood === 'hi' ? 2 : 0); });
  (ND.extra || []).forEach(([k, p, c]) => { if (Math.random() < p) bag[k] = (bag[k] || 0) + c; });
  for (const k in bag) bag[k] *= D.GATHER_MULT;
  islS(L.isl.id).n[i] = now() + D.NODE_RESPAWN;
  L.nodes[i].visible = false;
  R.burst(V(n.x, 1.5, n.z), n.k === 'rock' ? '#9aa0a6' : n.k === 'scrap' ? '#8a5a3a' : '#5cae48', 6, 4);
  if (bag.wood) S.stats.wood += bag.wood;
  give(bag, V(n.x, 2.5, n.z), true);
  gainXP(D.XP.gather);
}
function takeDiesel(L) {
  const st = islS(L.isl.id); if (st.dsl) return;
  st.dsl = true; if (L.barrel) { L.g.remove(L.barrel); L.barrel = null; }
  give({ diesel: 1 }, V(L.isl.diesel.x, 2.5, L.isl.diesel.z));
  addMood(10); gainXP(D.XP.diesel);
  toast(t('🛢 找到一桶船柴油！開到圈圈邊界就能加油前進'), 'good'); save();
}
// 獵人之證：對 BOSS 傷害加成
function bossHit(dmg) { const b = stats().bossDmg; return b ? Math.round(dmg * (1 + b / 100)) : dmg; }
function hurtMon(L, m, dmg, fx) {
  if (m.hp <= 0) return;
  if (m.boss) dmg = bossHit(dmg);
  m.hp -= dmg; m.aggro = true; m.bar.visible = true; m.bar.set(m.hp / m.max); RT.combatT = R.t;
  R.float(`-${dmg}`, V(m.x, 2.5 + (m.boss ? 3 : 0), m.z), fx || 'dmg');
  if (m.hp <= 0) {
    const i = L.mons.indexOf(m); if (i >= 0) L.mons.splice(i, 1);
    L.g.remove(m.parts.g); R.bars.delete(m.bar);
    R.burst(V(m.x, 1, m.z), '#e8e0c8', m.boss ? 36 : 12, m.boss ? 10 : 6);
    S.stats.kills++;
    const B = D.MON[m.t];
    if (m.boss) {
      S.bossT['L' + L.isl.id] = now() + D.BOSS_RESPAWN; S.stats.bosses++;
      gainXP(D.XP.boss * L.isl.ring); bossLoot(B, V(m.x, 4, m.z)); addMood(D.MOOD_GAIN.boss);
      toast(t('👑 打倒 BOSS「{n}」！', { n: t(B.n) }), 'good');
    } else {
      islS(L.isl.id).m[m.i] = now() + 240000;
      gainXP(D.XP.kill * L.isl.lv); addMood(D.MOOD_GAIN.kill);
      give(rollDrops(B.drops), V(m.x, 2.5, m.z));
    }
    if (RT.p.act && RT.p.act.m === m) setAct(null);
    save();
  }
}
function monTick(L, m, dt) {
  const B = D.MON[m.t], P = RT.p, dpP = Math.hypot(P.x - m.x, P.z - m.z);
  if (!m.aggro && dpP < B.aggro) { m.aggro = true; if (m.boss) toast(t('⚠ BOSS「{n}」盯上你了！', { n: t(B.n) }), 'bad'); }
  // 第 18 輪：伴侶比主人近就改打伴侶
  const C = RT.comp, compOn = S.comp && MD.comp && !(C.down > 0), dc = compOn ? Math.hypot(C.x - m.x, C.z - m.z) : 1e9, useC = compOn && m.aggro && dc < dpP;
  const dx = (useC ? C.x : P.x) - m.x, dz = (useC ? C.z : P.z) - m.z, dp = Math.hypot(dx, dz);
  if (m.aggro && Math.hypot(m.x - m.hx, m.z - m.hz) > (m.boss ? 40 : 26)) { m.aggro = false; m.wx = m.hx; m.wz = m.hz; m.wt = 4; }
  let vx = 0, vz = 0;
  m.atk = Math.max(0, m.atk - dt * 3);
  if (m.aggro) {
    if (dp > m.r + 0.9) { vx = dx / dp * B.spd; vz = dz / dp * B.spd; }
    else {
      m.cd -= dt; m.yaw = Math.atan2(-dx, -dz);
      if (m.cd <= 0) {
        m.cd = B.cd; m.atk = 1; M.bossStrike(m.parts);
        if (useC) {   // 打伴侶
          const cs = compStats(); m.hitComp = true;
          if (Math.random() * 100 < cs.dodge) R.float(t('閃開！'), V(C.x, 2.8, C.z), 'loot');
          else {
            const dmg = Math.max(1, Math.round(m.dmg * (1 - cs.def / (cs.def + 40)) * (1 - cs.dr / 100)));
            C.hp -= dmg; RT.combatT = R.t; R.float(`-${dmg}`, V(C.x, 2.8, C.z), 'hurt');
            if (C.hp <= 0) { C.down = D.COMP_REVIVE; C.tg = null; toast(t('💫 {n} 倒下了，{s} 秒後回來', { n: esc0(S.comp.name), s: D.COMP_REVIVE }), 'bad'); }
          }
          return;
        }
        const st = stats();
        if (Math.random() * 100 < st.dodge) { R.float(t('閃開！'), V(P.x, 2.8, P.z), 'loot'); }
        else {
          const dmg = Math.max(1, Math.round(m.dmg * (1 - st.def / (st.def + 40)) * (1 - st.dr / 100)));
          S.hp -= dmg; RT.combatT = R.t; R.float(`-${dmg}`, V(P.x, 2.8, P.z), 'hurt');
          if (S.hp <= 0) { S.hp = st.maxHp * 0.4; S.sup = Math.max(S.sup, 30); toast(t('💫 你被打昏了……{d}把你拖回船上', { d: S.dog.name }), 'bad'); board(); return; }
        }
      }
    }
  } else {
    m.wt -= dt; if (m.wt <= 0) { m.wt = rnd(3, 6); const c = W.clampIn(L.isl, m.hx + rnd(-6, 6), m.hz + rnd(-6, 6), 0.85); m.wx = c.x; m.wz = c.z; }
    const wx = m.wx - m.x, wz = m.wz - m.z, wd = Math.hypot(wx, wz); if (wd > 0.3) { vx = wx / wd * B.spd * 0.35; vz = wz / wd * B.spd * 0.35; }
  }
  if (vx || vz) { const c = W.clampIn(L.isl, m.x + vx * dt, m.z + vz * dt, 0.9); m.x = c.x; m.z = c.z; m.yaw = Math.atan2(-vx, -vz); }
  const g = m.parts.g; g.position.set(m.x, W.groundY(L.isl, m.x, m.z) + (B.fly ? 2.4 + Math.sin(R.t * 3 + m.face) * 0.4 : 0), m.z); g.rotation.y = m.yaw || 0;
  M.animMon(m.parts, m.t, R.t + m.face, !!(vx || vz), m.atk, m.aggro && dp <= m.r + 0.9 && m.cd <= 0.22);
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
  else if (tg) { dg.dx = dx; dg.dz = dz; dg.cd -= dt; if (dg.cd <= 0) { dg.cd = 1.0; dg.anim = 'attack'; dg.at = 0; hurtMon(L, tg, D.DOG_DMG + Math.floor(S.stats.kills / 15) + S.lv); } }
  const c = W.clampIn(isl, dg.x, dg.z, 0.93); dg.x = c.x; dg.z = c.z;
  dg.at += dt;
  if (dg.anim === 'attack' && dg.at > 0.3) dg.anim = 'idle';
  if (dg.anim !== 'attack') dg.anim = dg.happy > 0 ? 'happy' : moving ? 'walk' : 'idle';
  if (MD.dm) MD.dm.g.position.set(dg.x, W.groundY(isl, dg.x, dg.z), dg.z);
}
// 第 18 輪：伴侶 AI——跟在主人身邊；主人打誰就打誰；有怪在打主人（或打自己）就反擊；不主動找怪
//   主人學會的技能伴侶也會（冷卻好了就優先放）；生命、攻擊、防禦＝主人的 70%
const esc0 = s => String(s == null ? '' : s).replace(/[&<>"']/g, '');
function compTick(L, dt) {
  if (!S.comp || !MD.comp) return;
  const P = RT.p, c = RT.comp, isl = L.isl, cs = compStats();
  if (!(c.hp > 0) && !(c.down > 0)) c.hp = cs.maxHp;
  c.hp = Math.min(c.hp, cs.maxHp);
  if (c.down > 0) {
    c.down -= dt; MD.comp.g.visible = false;
    if (c.down <= 0) { c.down = 0; c.hp = cs.maxHp; c.x = P.x - 1.2; c.z = P.z + 1; MD.comp.g.visible = true; R.float(t('{n} 回來了！', { n: esc0(S.comp.name) }), V(c.x, 3, c.z), 'loot'); }
    return;
  }
  MD.comp.g.visible = true;
  let tg = P.act && P.act.kind === 'mon' && L.mons.includes(P.act.m) ? P.act.m : null;
  if (!tg) tg = L.mons.find(m => m.aggro && (m.hitComp || Math.hypot(m.x - P.x, m.z - P.z) < m.r + 3)) || null;
  c.tg = tg;
  let tx, tz, stop;
  if (tg) { tx = tg.x; tz = tg.z; stop = tg.r + 1.2; } else { const f = Math.atan2(P.dx, P.dz); tx = P.x - Math.sin(f) * 1.8 - 1.0; tz = P.z - Math.cos(f) * 1.8; stop = 0.8; }
  const dx = tx - c.x, dz = tz - c.z, d = Math.hypot(dx, dz);
  let moving = false;
  if (d > stop) { const sp = Math.min(d - stop, (d > 8 ? 9 : 6.5) * dt); c.x += dx / d * sp; c.z += dz / d * sp; c.dx = dx; c.dz = dz; moving = true; }
  else if (tg) { c.dx = dx; c.dz = dz; c.cd -= dt; if (c.cd <= 0) { c.cd = 0.8; c.anim = 'attack'; c.at = 0; hurtMon(L, tg, cs.atkFinal + ri(0, 1)); } }
  for (const k of ['spin', 'wave']) {   // 技能：冷卻好了就優先放
    c.sk[k] = Math.max(0, (c.sk[k] || 0) - dt);
    const lv = S.skills[k], Sk = D.SKILLS[k]; if (!lv || !Sk || Sk.passive || c.sk[k] > 0 || !tg || tg.hp <= 0) continue;
    const dmg = Math.round(cs.atkFinal * Sk.mult[lv]), dt2 = Math.hypot(tg.x - c.x, tg.z - c.z);
    if (k === 'spin') {
      if (dt2 > Sk.r + tg.r) continue;
      c.sk.spin = Sk.cd; c.anim = 'attack'; c.at = 0; R.spinFx(V(c.x, W.groundY(isl, c.x, c.z), c.z), Sk.r);
      L.mons.slice().forEach(m => { if (Math.hypot(m.x - c.x, m.z - c.z) <= Sk.r + m.r) hurtMon(L, m, dmg, 'skill'); });
    } else {
      if (dt2 > Sk.range + tg.r) continue;
      c.sk.wave = Sk.cd; c.anim = 'attack'; c.at = 0; const t0 = tg;
      R.waveFx(V(c.x, W.groundY(isl, c.x, c.z) + 1.3, c.z), V(tg.x, W.groundY(isl, tg.x, tg.z) + 1.3, tg.z), () => { if (t0.hp > 0 && L.mons.includes(t0)) hurtMon(L, t0, dmg, 'skill'); });
    }
    break;
  }
  const cl = W.clampIn(isl, c.x, c.z, 0.93); c.x = cl.x; c.z = cl.z;
  c.at += dt; if (c.anim === 'attack' && c.at > 0.34) c.anim = 'idle';
  if (c.anim !== 'attack') c.anim = moving ? 'walk' : 'idle';
  MD.comp.g.position.set(c.x, W.groundY(isl, c.x, c.z), c.z);
}
function compSet(o) {   // 補給屋：改伴侶外觀／裝備
  if (!S.comp) return;
  if (o.look) Object.assign(S.comp.look, o.look);
  if (o.slot) { const id = o.id || null; if (id && !S.own[id]) return; S.comp.gear[o.slot] = id; }
  if (o.name != null) S.comp.name = String(o.name).slice(0, 20) || t(D.COMP_NAME);
  RT.comp.hp = Math.min(RT.comp.hp || 1e9, compStats().maxHp);
  rebuildComp(); save();
}
function respawnTick() {
  const tm = now();
  RT.loaded.forEach(L => {
    const st = islS(L.isl.id);
    L.nodes.forEach((m, i) => { if (!m.visible && !(st.n[i] > tm)) m.visible = true; });
    const far = d => !(S.land === L.isl.id && Math.hypot(d.x - RT.p.x, d.z - RT.p.z) < 12);
    L.isl.mons.forEach((d, i) => { if (!(st.m[i] > tm) && !L.mons.some(m => m.i === i) && far(d)) L.mons.push(spawnMon(L, d, i)); });
    if (L.isl.boss && !(S.bossT['L' + L.isl.id] > tm) && !L.mons.some(m => m.boss) && far(L.isl.boss)) L.mons.push(spawnMon(L, L.isl.boss, 'boss'));
  });
}

// ---------------- 技能 ----------------
function nearestMon(range) {
  const L = RT.loaded.get(S.land); if (!L) return null;
  if (RT.p.act && RT.p.act.kind === 'mon' && L.mons.includes(RT.p.act.m) && Math.hypot(RT.p.act.m.x - RT.p.x, RT.p.act.m.z - RT.p.z) <= range + RT.p.act.m.r) return RT.p.act.m;
  let best = null, bd = 1e9; L.mons.forEach(m => { const d = Math.hypot(m.x - RT.p.x, m.z - RT.p.z) - m.r; if (d <= range && d < bd) { bd = d; best = m; } });
  return best;
}
function skill(k) {
  if (S.land == null) { toast(t('技能要在島上用')); return; }
  const lv = S.skills[k], Sk = D.SKILLS[k]; if (!lv || Sk.passive) return;
  if (RT.sk[k] > 0) { hint(t('{n} 冷卻中（{s} 秒）', { n: t(Sk.n), s: Math.ceil(RT.sk[k]) })); return; }
  const L = RT.loaded.get(S.land), P = RT.p, st = stats(), dmg = Math.round(st.atkFinal * Sk.mult[lv]);
  if (k === 'spin') {
    RT.sk.spin = Sk.cd; P.anim = 'attack'; P.at = 0;
    R.spinFx(V(P.x, P.y, P.z), Sk.r);
    let n = 0; L.mons.slice().forEach(m => { if (Math.hypot(m.x - P.x, m.z - P.z) <= Sk.r + m.r) { hurtMon(L, m, dmg, 'skill'); n++; } });
    if (!n) R.float(t('揮空了'), V(P.x, 3, P.z), 'loot');
  } else if (k === 'wave') {
    const tg = nearestMon(Sk.range); if (!tg) { hint(t('射程內沒有敵人')); return; }
    RT.sk.wave = Sk.cd; P.anim = 'attack'; P.at = 0; P.dx = tg.x - P.x; P.dz = tg.z - P.z;
    R.waveFx(V(P.x, P.y + 1.3, P.z), V(tg.x, W.groundY(curIsl(), tg.x, tg.z) + 1.3, tg.z), () => { if (tg.hp > 0 && L.mons.includes(tg)) hurtMon(L, tg, dmg, 'skill'); });
  }
  G.UI && G.UI.refresh();
}
function learnSkill(k) {
  const Sk = D.SKILLS[k], lv = S.skills[k] || 0; if (lv >= Sk.max) return;
  const c = D.skillCost(lv + 1); if (!has(c)) { toast(t('材料不夠'), 'bad'); return; }
  pay(c); S.skills[k] = lv + 1;
  toast(t('🥋 學會了 {n} Lv{l}！', { n: t(Sk.n), l: lv + 1 }), 'good'); save();
}

// 人物／狗／貓的動畫格（sprite 面向右，往畫面左邊走就翻過來）
function frameOf(anims, anim, tt) { const A = anims[anim]; return A.loop ? Math.floor((tt / A.dur) % 1 * A.n) : Math.min(A.n - 1, Math.floor(tt / A.dur * A.n)); }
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
  if (MD.comp) { const c = RT.comp; if (S.land == null) { c.dx = -Math.sin(S.boat.yaw); c.dz = -Math.cos(S.boat.yaw); c.at += dt; if (c.anim !== 'attack' || c.at > 0.34) c.anim = 'idle'; } MD.comp.setFrame(MD.comp.frames[c.anim][frameOf(G.RIG.ANIMS, c.anim, c.anim === 'attack' ? c.at : R.t + 0.3)], R.facingLeft(c.dx, c.dz)); }
  if (MD.trav) MD.trav.setFrame(MD.trav.frames.idle[frameOf(G.RIG.ANIMS, 'idle', R.t + 0.5)], RT.p.x < MD.trav.g.position.x);
  if (RT.paramon && RT.paramon.parent) { const pm = RT.paramon; pm.position.y = pm.userData.y0 + Math.sin(R.t * 2.2) * 0.25; pm.rotation.y = Math.atan2(-(RT.p.x - pm.position.x), -(RT.p.z - pm.position.z)); pm.userData.body.rotation.z = Math.sin(R.t * 1.7) * 0.08; }
  if (MD.teach) MD.teach.setFrame(MD.teach.frames.idle[frameOf(G.RIG.ANIMS, 'idle', R.t + 1.1)], RT.p.x < MD.teach.g.position.x);
  if (MD.hunter) MD.hunter.setFrame(MD.hunter.frames.idle[frameOf(G.RIG.ANIMS, 'idle', R.t)], RT.p.x < MD.hunter.g.position.x);
  if (RT.villa && RT.villa.parent) RT.villa.userData.neon.forEach((m, i) => { m.material.color.setHSL(((R.t * 0.15 + i * 0.07) % 1), 1, 0.6); });
  if (MD.cm) MD.cm.setFrame(frameOf(G.PETS.CAT_ANIMS, 'idle', R.t), R.facingLeft(-Math.sin(S.boat.yaw), -Math.cos(S.boat.yaw)));
}
// 開場／外觀修改的鏡頭
function creatorCam(dt) {
  const c = R.cam, tgt = new T.Vector3(), k = Math.min(1, dt * 4);
  R.shift = G.UI && G.UI.step ? (window.innerWidth >= 900 ? { x: 0.2, y: 0 } : { x: 0, y: 0.27 }) : null;
  if (!(G.UI && G.UI.step)) { c.tx += (S.boat.x - c.tx) * k; c.tz += (S.boat.z - c.tz) * k; c.ty += (0.5 - c.ty) * k; return; }
  const o = G.UI.step === 'dog' ? MD.dm : MD.pm; if (!o) return;
  o.g.getWorldPosition(tgt);
  c.tx += (tgt.x - c.tx) * k; c.tz += (tgt.z - c.tz) * k; c.ty += (tgt.y + (o === MD.dm ? -0.2 : 0.7) - c.ty) * k;
}
function creatorFocus(step) {
  const c = R.cam;
  if (!step) { Object.assign(c, { dist: S.created ? 26 : 34, pitch: S.created ? 0.62 : 0.42, yaw: S.created ? c.yaw : 0.35 }); R.shift = null; }
  else Object.assign(c, step === 'dog' ? { dist: 5, pitch: 0.3, yaw: Math.PI + S.boat.yaw + 0.5 } : { dist: 6.5, pitch: 0.22, yaw: Math.PI + S.boat.yaw + 0.5 });
}

// ---------------- 建造（可以拖曳決定位置）----------------
function placeStart(tp) {
  if (S.land == null) return;
  if (!has(D.BUILD[tp].cost)) { toast(t('材料不夠'), 'bad'); return; }
  placeCancel();
  const B = D.BUILD[tp], ghost = M.building(tp), ring = new T.Mesh(new T.CylinderGeometry(B.r, B.r, 0.06, 24), new T.MeshBasicMaterial({ color: '#4caf50', transparent: true, opacity: 0.45, depthWrite: false }));
  ghost.add(ring); ring.position.y = 0.1; R.add(ghost);
  const arrows = M.selRing(); arrows.scale.set(B.r + 0.6, 1, B.r + 0.6); ghost.add(arrows);
  RT.place = { t: tp, ghost, ring, arrows, ok: false, x: 0, z: 0 };
  const P = RT.p, f = Math.atan2(P.dx, P.dz); placeAt(P.x + Math.sin(f) * (B.r + 2.5), P.z + Math.cos(f) * (B.r + 2.5));
  R.dragTest = (cx, cy) => { const p = RT.place, q = p && R.pickGround(cx, cy); return !!(q && Math.hypot(q.x - p.x, q.z - p.z) < D.BUILD[p.t].r + 2.5); };
  R.dragMove = (cx, cy) => { const q = R.pickGround(cx, cy); if (q) placeAt(q.x, q.z); };
  G.UI.refresh();
}
function placeValid(tp, x, z) {
  const isl = curIsl(), B = D.BUILD[tp], st = islS(S.land);
  if (!W.inside(isl, x, z, tp === 'dock' ? 0.86 : 0.74)) return '要蓋在島的草地上';
  if (st.b.some(b => Math.hypot(b.x - x, b.z - z) < D.BUILD[b.t].r + B.r + 0.4)) return '跟其他建築太近';
  if (isl.nodes.some(n => Math.hypot(n.x - x, n.z - z) < B.r + 1.1)) return '有樹或石頭擋住';
  if (isl.ruin && Math.hypot(isl.ruin.x - x, isl.ruin.z - z) < B.r + 5) return '廢墟旁邊不能蓋';
  if (isl.starter && isl.npc && Math.hypot(isl.npc.x - x, isl.npc.z - z) < B.r + 3) return '旅行者旁邊不能蓋';
  if (isl.teacher && isl.npc && Math.hypot(isl.npc.x - x, isl.npc.z - z) < B.r + 3) return '老師旁邊不能蓋';
  if (isl.merchant && Math.hypot(isl.merchant.x - x, isl.merchant.z - z) < B.r + 4) return '商人擺攤的地方不能蓋';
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
  if (p.ok !== 'ok') { toast(t(p.ok), 'bad'); return; }
  const B = D.BUILD[p.t]; if (!has(B.cost)) { toast(t('材料不夠'), 'bad'); return; }
  pay(B.cost);
  const st = islS(S.land), tm = now(), b = { t: p.t, x: p.x, z: p.z, rot: 0, at: tm };
  if (p.t === 'coop' || p.t === 'pond') Object.assign(b, { n: 2, bt: tm });
  if (p.t === 'radar') b.lv = 1;
  st.b.push(b); S.stats.built[p.t] = (S.stats.built[p.t] || 0) + 1;
  addBld(RT.loaded.get(S.land), b, st.b.length - 1);
  R.burst(V(p.x, 1, p.z), '#c89a5e', 10, 5);
  toast(t('{i} 蓋好了 {n}！', { i: B.i, n: t(B.n) }), 'good');
  gainXP(D.XP.build);
  placeCancel(); save();
}
function placeCancel() { const p = RT.place; if (!p) return; R.remove(p.ghost); RT.place = null; R.dragTest = null; R.dragMove = null; G.UI && G.UI.placeUI(null); G.UI && G.UI.refresh(); }

// ---------------- 建築互動 ----------------
const bldOf = bi => islS(S.land).b[bi];
const B_ACT = {
  collect(bi) { const b = bldOf(bi), n = filterCount(b); if (n <= 0) return; give({ water: n }); b.at = n >= D.FILTER.cap ? now() : b.at + n * D.FILTER.period * (raining() ? 0.5 : 1); },
  plant(bi, crop) { const b = bldOf(bi); if (b.crop || !D.CROPS[crop]) return; b.crop = crop; b.pt = now(); S.stats.planted++; toast(t('🌱 種下了{n}', { n: t(C.n) }), 'good'); },
  harvest(bi) { const b = bldOf(bi); if (cropStage(b) < 1) return; const C = D.CROPS[b.crop]; give({ [b.crop]: ri(...C.yield) }); b.crop = pick1(Object.keys(D.CROPS)); b.pt = now(); S.stats.harvested = (S.stats.harvested || 0) + 1; addMood(3); },   // 收完自己再長
  recruit() { if (S.comp || !has(D.COMP_COST)) return; pay(D.COMP_COST); S.comp = { name: t(D.COMP_NAME), look: { gender: S.look.gender === 'm' ? 'f' : 'm', hair: pick1(D.HAIR), skin: pick1(D.SKIN), hairStyle: 'long' }, gear: { head: null, weapon: S.gear.weapon, body: S.gear.body, feet: S.gear.feet, acc: null } }; RT.comp.hp = compStats().maxHp; RT.comp.x = RT.p.x - 1.2; RT.comp.z = RT.p.z + 1; rebuildComp(); toast(t('🤝 招募了一位伴侶！可以在補給屋改外觀、換裝備'), 'good'); save(); },
  eggs(bi) { const b = bldOf(bi), n = animals(b); if (n <= 0) return; give({ [D.BUILD[b.t].egg]: n }); b.at = now(); },
  kill(bi) { const b = bldOf(bi); if (b.n <= 0) return; b.n--; give({ meat: 2 }); },
  addPet(bi) { const b = bldOf(bi); if (b.n >= D.ANIMAL.max || !has(D.ANIMAL.addCost)) return; pay(D.ANIMAL.addCost); b.n++; if (b.n === 2) b.bt = now(); toast(t('{i} 多了一隻', { i: D.BUILD[b.t].i }), 'good'); },
  rest() {
    S.hp = maxHp(); addMood(20);
    if (isNight()) { const h = hour(), add = h >= 19.5 ? (24 - h + 6) * 60 : (6 - h) * 60; S.time += add; S.sup = Math.max(5, S.sup - 10); toast(t('😴 一覺睡到天亮，生命回滿、心情變好了'), 'good'); }
    else toast(t('😌 休息了一下，生命回滿、心情變好了'), 'good');
  },
  fix() { S.ship.hp = boatMax(); toast(t('🔧 船修好了'), 'good'); },
  radarUp(bi) { const b = bldOf(bi), lv = b.lv || 1; if (lv >= D.RADAR.max) return; const c = D.RADAR.cost(lv + 1); if (!has(c)) { toast(t('材料不夠'), 'bad'); return; } pay(c); b.lv = lv + 1; toast(t('📡 雷達站升到 Lv{n}：偵測到第 {n} 圈', { n: b.lv }), 'good'); },
  learn(bi, k) { learnSkill(k); },
  convert(bi, i) { const c = D.CONVERT[+i]; if (!has(c.from)) { toast(t('材料不夠'), 'bad'); return; } pay(c.from); give(c.to); },
  buy(bi, id, n) { trade(id, +n || 1); },
  sell(bi, id, n) { trade(id, -(+n || 1)); },
};

// ---------------- 交易所：股票期貨（每天早上 9 點開盤）----------------
function marketInit() {
  if (S.mkt) return;
  S.mkt = { day: -1, px: {}, hist: {}, hold: {} };
  D.STOCKS.forEach(s => { S.mkt.px[s.id] = s.p; S.mkt.hist[s.id] = [s.p]; });
}
function gauss() { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
function marketTick() {
  marketInit();
  const dd = day(), open = hour() >= D.MARKET_OPEN ? dd : dd - 1;
  if (S.mkt.day >= open) return;
  const steps = Math.min(10, S.mkt.day < 0 ? 1 : open - S.mkt.day);
  for (let k = 0; k < steps; k++) D.STOCKS.forEach(s => {
    const p = S.mkt.px[s.id] * Math.exp(s.drift - s.vol * s.vol / 2 + s.vol * gauss());
    S.mkt.px[s.id] = Math.max(1, Math.round(p * 10) / 10);
    const h = S.mkt.hist[s.id]; h.push(S.mkt.px[s.id]); while (h.length > 14) h.shift();
  });
  if (S.mkt.day >= 0) toast(t('📈 那斯達克開盤了！今天的價格出來了'));
  S.mkt.day = open;
}
function trade(id, n) {
  marketInit();
  const px = S.mkt.px[id], hd = S.mkt.hold[id] = S.mkt.hold[id] || { n: 0, cost: 0 };
  if (n > 0) {
    const c = Math.ceil(px * n); if ((S.inv.gold || 0) < c) { toast(t('金幣不夠'), 'bad'); return; }
    S.inv.gold -= c; hd.cost += c; hd.n += n; toast(t('買進 {id} ×{n}（-{c} 金幣）', { id, n, c }) + '・' + t('均價 {a}', { a: (hd.cost / hd.n).toFixed(1) }));
  } else {
    n = Math.min(-n, hd.n); if (!n) return;
    const g = Math.floor(px * n), avg = hd.cost / hd.n, pl = Math.round(g - avg * n);
    hd.cost -= avg * n; hd.n -= n; S.inv.gold = (S.inv.gold || 0) + g;
    toast(t('賣出 {id} ×{n}（+{g} 金幣，{p}）', { id, n, g, p: pl >= 0 ? t('賺 {x}', { x: pl }) : t('賠 {x}', { x: -pl }) }), pl >= 0 ? 'good' : 'bad');
    if (pl > 0) addMood(Math.min(D.MOOD_GAIN.profitMax, Math.ceil(pl / 10)));
  }
  save();
}

// ---------------- 神秘商人 ----------------
function shopStock() {
  const dd = day();
  if (!S.shop || S.shop.day !== dd) {
    const pool = Object.keys(D.EQUIP).filter(id => D.EQUIP[id].gold), R2 = G.rng(dd * 7919 + 13), items = [];
    while (items.length < Math.min(D.MERCHANT_N, pool.length)) { const id = pool[Math.floor(R2() * pool.length)]; if (!items.includes(id)) items.push(id); }
    S.shop = { day: dd, items };
  }
  return S.shop.items;
}
// 第 38 輪：花金幣刷新商品（優先換成還沒擁有的）
function shopRefresh() {
  shopStock(); const n = S.shop.ref || 0, c = D.SHOP_REFRESH(n);
  if ((S.inv.gold || 0) < c) { toast(t('金幣不夠'), 'bad'); return false; }
  S.inv.gold -= c;
  const pool = Object.keys(D.EQUIP).filter(id => D.EQUIP[id].gold), fresh = pool.filter(id => !S.own[id]).sort(() => Math.random() - 0.5), rest = pool.filter(id => S.own[id]).sort(() => Math.random() - 0.5);
  S.shop.items = fresh.concat(rest).slice(0, Math.min(D.MERCHANT_N, pool.length)); S.shop.ref = n + 1;
  toast(t('🔄 商人換了一批貨（-{c} 金幣）', { c }), 'good'); save(); return true;
}
function shopBuy(id) {
  const e = D.EQUIP[id]; if (!e || S.own[id]) return;
  if ((S.inv.gold || 0) < e.gold) { toast(t('金幣不夠'), 'bad'); return; }
  S.inv.gold -= e.gold; S.own[id] = 1; addMood(D.MOOD_GAIN.buy); toast(t('🪙 買到了 {n}！', { n: t(e.n) }), 'good'); save();
}

// ---------------- 裝備、打造（隨時都能做）----------------
function craftEquip(id) {
  const e = D.EQUIP[id]; if (!e || S.own[id] || !e.cost) return;
  if (!has(e.cost)) { toast(t('材料不夠'), 'bad'); return; }
  pay(e.cost); S.own[id] = 1; toast(t('✨ 做好了 {n}！', { n: t(e.n) }), 'good'); addMood(D.MOOD_GAIN.craft);
  equip(e.slot, id); save();
}
function craftExtra(id) {
  const c = D.CRAFT_EXTRA.find(x => x.id === id); if (!c) return;
  if (c.rod && S.rod) return;
  if (!has(c.cost)) { toast(t('材料不夠'), 'bad'); return; }
  pay(c.cost);
  if (c.rod) { S.rod = true; toast(t('🎣 換上好釣竿了！'), 'good'); } else give(c.give);
  addMood(D.MOOD_GAIN.craft);
  save();
}
function craftDiesel() {
  const c = D.DIESEL_COST(S.ring); if (!has(c)) { toast(t('材料不夠'), 'bad'); return; }
  pay(c); give({ diesel: 1 }); addMood(D.MOOD_GAIN.craft); save();
}
function equip(slot, id) {
  if (id && !S.own[id]) return;
  S.gear[slot] = id || null;
  if (slot === 'weapon' && !id) S.gear.weapon = 'cutter';
  S.hp = Math.min(S.hp, maxHp());
  rebuildPerson();
}
function shipUp(slot) {
  const P = D.SHIP[slot], lv = S.ship.lv[slot]; if (lv >= P.max) return;
  if (!atDock()) { toast(t('要在有「⚓ 船塢」的島靠岸才能升級'), 'bad'); return; }
  const c = D.shipCost(slot, lv + 1); if (!has(c)) { toast(t('材料不夠'), 'bad'); return; }
  const before = boatMax();
  pay(c); S.ship.lv[slot]++; S.ship.hp += boatMax() - before;
  rebuildBoat(); toast(t('⚓ {n} 升到 Lv{l}！', { n: t(P.n), l: lv + 1 }), 'good'); save();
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
  if (!list.length) { toast(t('沒有吃的喝的了！去釣魚、種田、蓋過濾器吧'), 'bad'); return; }
  const room = 100 - S.sup, pick = list.filter(k => D.ITEMS[k].sup <= room + 5).pop() || list[0];
  eat(pick);
}

// ---------------- 旗子、傳送、廢墟 ----------------
function plantFlag(auto) {
  if (S.land == null) return;
  const st = islS(S.land); if (st.flag) return;
  const isl = curIsl(), c = W.clampIn(isl, RT.p.x + (isl.x - RT.p.x) * 0.15, RT.p.z + (isl.z - RT.p.z) * 0.15, 0.7);
  st.flag = true; st.flagAt = { x: c.x, z: c.z };
  addFlag(RT.loaded.get(S.land));
  toast(auto ? t('🚩 自動插上旗子！以後可以從地圖傳送回來') : t('🚩 插好旗子了！'), 'good');
  G.UI && G.UI.refresh();
}
function flagAll() {
  W.islands.forEach(isl => { const st = islS(isl.id); if (!st.flag) st.flag = true; if (!S.seen.includes(isl.id)) S.seen.push(isl.id); });
  RT.loaded.forEach(L => { if (!L.flag) addFlag(L); });
  S.found = S.found || {}; W.landmarks.forEach(l => { S.found[l.id] = 1; });   /* 第 38 輪：地標也全開 */
  save();
}
function placeBoatAt(isl) {
  const toward = Math.hypot(isl.x, isl.z) < 1 ? { x: isl.x, z: isl.z + 1000 } : { x: isl.x * 0.9, z: isl.z * 0.9 };
  const p = W.shoreToward(isl, toward.x, toward.z, 7);
  S.boat.x = p.x; S.boat.z = p.z; S.boat.yaw = Math.atan2(-(isl.x - p.x), -(isl.z - p.z));
  RT.boat.dest = null; RT.boat.spd = 0;
  R.cam.tx = p.x; R.cam.tz = p.z;
  stream(true);
}
// 卡點：把船移到附近空曠的海面（設定裡的按鈕）
function seaFree(x, z) {
  if (W.islands.some(i => { const e = W.edge(i, x, z); return e.d < e.R + 9; })) return false;
  if (Math.hypot(x - W.T101.x, z - W.T101.z) < W.T101.r + 6) return false;
  if (W.landmarks.some(l => Math.hypot(x - l.x, z - l.z) < l.r + 6)) return false;
  if (S.ring < D.RING_COUNT && Math.hypot(x, z) > D.RINGS[S.ring - 1] - 6) return false;
  return true;
}
function unstuck() {
  if (S.land != null) board();
  stopFish(); clearSea();
  const b = S.boat; let p = null;
  for (let r = 6; r <= 400 && !p; r += 6) for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2, x = b.x + Math.cos(a) * r, z = b.z + Math.sin(a) * r; if (seaFree(x, z)) { p = { x, z }; break; } }
  if (!p) p = { x: 0, z: 40 };
  b.x = p.x; b.z = p.z; RT.boat.dest = null; RT.boat.spd = 0;
  R.cam.tx = p.x; R.cam.tz = p.z;
  stream(true); seatAll(); save();
  toast(t('🛟 船已移到附近的空曠海面'), 'good');
  G.UI && G.UI.refresh();
}
function teleport(id) {
  if (S.land != null) board();
  stopFish(); clearSea();
  const isl = W.islands[id]; placeBoatAt(isl);
  land(isl);
}
// 第 38 輪：傳送到去過的地標（停在地標旁邊的空曠海面）
function teleportLm(id) {
  const l = W.landmarks.find(q => q.id === id); if (!l || !(S.found || {})[id]) return;
  if (S.land != null) board();
  stopFish(); clearSea();
  const ok = (x, z) => !W.islands.some(i => { const e = W.edge(i, x, z); return e.d < e.R + 9; }) && !W.landmarks.some(q => Math.hypot(x - q.x, z - q.z) < q.r + 6);
  let p = null;
  for (let r = l.r + 10; r <= l.r + 200 && !p; r += 6) for (let k = 0; k < 24; k++) { const a = Math.atan2(-l.z, -l.x) + k / 24 * Math.PI * 2, x = l.x + Math.cos(a) * r, z = l.z + Math.sin(a) * r; if (ok(x, z)) { p = { x, z }; break; } }
  if (!p) p = { x: l.x, z: l.z + l.r + 20 };
  const b = S.boat; b.x = p.x; b.z = p.z; b.yaw = Math.atan2(-(l.x - p.x), -(l.z - p.z)); RT.boat.dest = null; RT.boat.spd = 0;
  R.cam.tx = p.x; R.cam.tz = p.z;
  stream(true); seatAll(); save();
  toast(t('🌀 傳送到「{n}」', { n: t(l.n) }), 'good');
  G.UI && G.UI.refresh();
}
function investigate() {
  const isl = curIsl(); if (!isl || !isl.ruin) return;
  const st = islS(S.land), k = isl.ruin.lore, first = !st.lore;
  if (first) { st.lore = true; if (!S.lore.includes(k)) S.lore.push(k); const L = RT.loaded.get(S.land); if (L.marker) L.marker.visible = false; addMood(20); gainXP(D.XP.lore); }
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
  if (tt.done(S, RT)) { S.tut++; give(tt.give); toast(t('🐱 船長：做得好，喵！'), 'good'); G.UI.quest(true); save(); }
}

// ---------------- 對外 ----------------
G.game = {
  get S() { return S; }, newSave, save, has, pay, give, maxHp, boatMax, stats, shipStats, hour, day, isNight, canLand, land, board, unstuck, tap, sailTo, fishStart, stopFish, reel,
  placeStart, placeAt, placeOk, placeCancel, B_ACT, filterCount, cropStage, animals, craftEquip, craftExtra, craftDiesel, equip, shipUp, shipLook, atDock, eat, eatBest, pet, plantFlag, teleport, teleportLm, nearRuin, investigate,
  useDiesel, dieselLeft, rigLook, rebuildPerson, rebuildDog, rebuildBoat, islS, curIsl, stream, now, creatorFocus, addMood, gainXP, skill, learnSkill, radarLv, setFlagStyle,
  marketInit, shopStock, shopBuy, shopRefresh, gainEquip, flagAll, compStats, compSet, rebuildComp, get RT() { return RT; },
  setNoSave(v) { noSave = v; },
  reset() { noSave = true; try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* */ } location.reload(); },
  importSave(v) { noSave = true; try { localStorage.setItem(SAVE_KEY, JSON.stringify(v)); } catch (e) { noSave = false; return false; } location.reload(); return true; },
  mood() { if (!S || !S.created) return 'sea'; if (R.t - RT.combatT < 6) return 'fight'; if (S.land == null) return 'service'; if (isNight()) return 'night'; return 'island'; },
  init() {
    S = load();
    R.init(document.getElementById('view'));
    R.onTap = (x, y) => tap(R.pick(x, y));
    M.flagTexture(S.flagSt);
    MD.t101 = M.t101(); MD.t101.position.set(W.T101.x, 0, W.T101.z); R.add(MD.t101);
    W.landmarks.forEach(l => { const m = M.landmark(l.id); m.position.x = l.x; m.position.z = l.z; m.rotation.y = l.rot; R.add(m); });
    rebuildBoat(); rebuildPerson(); rebuildDog(); rebuildComp();
    if (S.land != null) { const isl = W.islands[S.land]; RT.p.x = S.px; RT.p.z = S.pz; RT.dog.x = S.px + 1; RT.dog.z = S.pz + 1; RT.comp.x = S.px - 1; RT.comp.z = S.pz + 1; if (!S.landAt) S.landAt = { x: S.px, z: S.pz }; seatAll(); R.cam.tx = isl.x; R.cam.tz = isl.z; }
    else { R.cam.tx = S.boat.x; R.cam.tz = S.boat.z; }
    stream(true);
    if (S.land != null && !RT.loaded.has(S.land)) loadIsl(W.islands[S.land]);
    marketInit();
    let last = performance.now();
    const loop = tt => { const dt = Math.max(0, Math.min(0.1, (tt - last) / 1000)); last = Math.max(last, tt); try { tick(dt); } catch (e) { console.error(e); } requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
    window.addEventListener('beforeunload', save);
    document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
  },
};
})();
