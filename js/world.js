// 世界：固定種子產生的群島（每個玩家都一樣）、島的形狀、地面高度、海浪
//   座標：x 東西、z 南北（-z＝北），海平面 y=0。起點 (0,0) 在 101 頂樓旁邊。
//   推進：以起點為圓心分成好幾圈（D.RINGS），每圈邊界要加柴油才能往外開；馬爾地夫在最外圈的正北方。
window.G = window.G || {};
(function () {
const G = window.G, D = G.D;
function rng(seed) {
  let a = seed >>> 0;
  return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
G.rng = rng;
G.pickW = (list, R = Math.random) => { let s = 0; list.forEach(x => { s += x[1]; }); let r = R() * s; for (const x of list) { r -= x[1]; if (r <= 0) return x[0]; } return list[0][0]; };
G.rint = (a, b, R = Math.random) => a + Math.floor(R() * (b - a + 1));

const W = G.W = { islands: [], MAL: { x: 0, z: -D.MAL_DIST }, SAND_Y: 0.6, GRASS_Y: 1.1, waveAmp: 1, T101: { x: -6, z: -32, r: 9 } };

W.wave = (x, z, t) => W.waveAmp * (0.35 * Math.sin(0.08 * x + t * 1.1) + 0.25 * Math.sin(0.11 * z + t * 0.9) + 0.15 * Math.sin(0.05 * (x + z) + t * 1.7));
W.R = (isl, th) => isl.r * (1 + isl.a[0] * Math.sin(3 * th + isl.p[0]) + isl.a[1] * Math.sin(5 * th + isl.p[1]) + isl.a[2] * Math.sin(8 * th + isl.p[2]));
W.edge = (isl, x, z) => { const dx = x - isl.x, dz = z - isl.z; return { d: Math.hypot(dx, dz), R: W.R(isl, Math.atan2(dz, dx)) }; };
W.inside = (isl, x, z, k = 1) => { const e = W.edge(isl, x, z); return e.d < e.R * k; };
W.groundY = (isl, x, z) => {
  const e = W.edge(isl, x, z), f = e.d / e.R;
  return f < 0.74 ? W.GRASS_Y : f < 0.8 ? W.GRASS_Y - (f - 0.74) / 0.06 * (W.GRASS_Y - W.SAND_Y) : W.SAND_Y;
};
W.clampIn = (isl, x, z, k = 0.9) => {
  const e = W.edge(isl, x, z); if (e.d <= e.R * k) return { x, z };
  const s = e.R * k / e.d; return { x: isl.x + (x - isl.x) * s, z: isl.z + (z - isl.z) * s };
};
W.shoreToward = (isl, x, z, off) => {
  const th = Math.atan2(z - isl.z, x - isl.x), R = W.R(isl, th) + off;
  return { x: isl.x + Math.cos(th) * R, z: isl.z + Math.sin(th) * R, th };
};
W.ringAt = (x, z) => D.ringAt(Math.hypot(x, z));
W.islandAt = (x, z, pad = 0) => W.islands.find(i => Math.abs(i.x - x) < i.r * 1.4 + pad && Math.abs(i.z - z) < i.r * 1.4 + pad && (() => { const e = W.edge(i, x, z); return e.d < e.R + pad; })());

const KINDS = {
  palm: [['palm', 4], ['bush', 2], ['rock', 1.5], ['scrap', 1.2]],
  forest: [['pine', 4], ['bush', 1.5], ['rock', 1.5], ['scrap', 1]],
  rock: [['rock', 4], ['scrap', 2.2], ['bush', 1], ['pine', 0.6]],
  snow: [['pine', 3], ['rock', 3], ['scrap', 1.2]],
  maldives: [['palm', 5], ['bush', 1]],
};
function makeIsland(x, z, r, type, R) {
  const isl = { id: W.islands.length, x, z, r, type, a: [0.06 + R() * 0.1, 0.03 + R() * 0.06, 0.02 + R() * 0.03], p: [R() * 6.28, R() * 6.28, R() * 6.28], nodes: [], mons: [], ruin: null, diesel: null };
  isl.ring = D.ringAt(Math.hypot(x, z)); isl.lv = isl.ring;
  W.islands.push(isl);
  return isl;
}
function freeSpot(isl, R, maxK, minGap) {
  for (let k = 0; k < 40; k++) {
    const th = R() * 6.283, d = Math.sqrt(R()) * maxK, rr = W.R(isl, th) * d;
    const x = isl.x + Math.cos(th) * rr, z = isl.z + Math.sin(th) * rr;
    if (isl.nodes.some(o => Math.hypot(o.x - x, o.z - z) < minGap)) continue;
    return { x, z };
  }
  return null;
}
function fillNodes(isl, R, n) {
  for (let i = 0; i < n; i++) {
    const p = freeSpot(isl, R, 0.72, 3.2); if (!p) continue;
    isl.nodes.push({ k: G.pickW(KINDS[isl.type], R), x: p.x, z: p.z, rot: R() * 6.28, s: 0.85 + R() * 0.35 });
  }
}
function fillMons(isl, R, n, pool) {
  for (let i = 0; i < n; i++) {
    const th = R() * 6.283, d = 0.2 + R() * 0.45, rr = W.R(isl, th) * d;
    isl.mons.push({ t: G.pickW(pool, R), x: isl.x + Math.cos(th) * rr, z: isl.z + Math.sin(th) * rr });
  }
}
// 在島上清出一塊空地放東西（廢墟、柴油桶）
function clearSpot(isl, R, k, gap) {
  const th = R() * 6.28, rr = isl.r * k, p = { x: isl.x + Math.cos(th) * rr, z: isl.z + Math.sin(th) * rr, rot: R() * 6.28 };
  isl.nodes = isl.nodes.filter(n => Math.hypot(n.x - p.x, n.z - p.z) > gap);
  isl.mons = isl.mons.filter(m => Math.hypot(m.x - p.x, m.z - p.z) > gap - 2);
  return p;
}

W.gen = function () {
  W.islands = [];
  const R = rng(20491114), maxD = D.MAL_DIST + 350;
  // 0 號：101 旁邊的新手島（只有兩隻小螃蟹）
  const st = makeIsland(52, -78, 30, 'palm', R); st.starter = true;
  fillNodes(st, R, 20);
  ['palm', 'palm', 'pine', 'rock', 'rock', 'bush', 'bush', 'scrap', 'scrap'].forEach((k, i) => { if (st.nodes[i]) st.nodes[i].k = k; });
  st.mons.push({ t: 'crab', x: st.x + 14, z: st.z - 10 }, { t: 'crab', x: st.x + 10, z: st.z - 15 });
  // 每一圈各自撒島（內圈面積小，數量照圈指定，島距也小一點）
  const edges = [140].concat(D.RINGS, [maxD]), WANT = [9, 15, 18, 20, 18];
  for (let ring = 1; ring <= D.RING_COUNT; ring++) {
    const r0 = edges[ring - 1], r1 = edges[ring], want = WANT[Math.min(ring, WANT.length) - 1], gap = ring === 1 ? 110 : 140;
    let n = 0, tries = 0;
    while (n < want && tries++ < 6000) {
      const a = R() * Math.PI * 2, d = Math.sqrt(r0 * r0 + R() * (r1 * r1 - r0 * r0)), x = Math.cos(a) * d, z = Math.sin(a) * d, r = 18 + R() * 24;
      if (Math.hypot(x - W.MAL.x, z - W.MAL.z) < 360) continue;
      if (Math.hypot(x - W.T101.x, z - W.T101.z) < 110) continue;
      if (D.RINGS.some(rb => Math.abs(d - rb) < r + 25)) continue;   // 島不要壓在圈圈邊界上
      if (W.islands.some(o => Math.hypot(o.x - x, o.z - z) < gap + o.r + r)) continue;
      const t = R(), type = ring >= 4 && t < 0.25 ? 'snow' : t < 0.5 ? 'palm' : t < 0.78 ? 'forest' : 'rock';
      const isl = makeIsland(x, z, r, type, R);
      fillNodes(isl, R, Math.round(r * 0.55));
      fillMons(isl, R, 1 + Math.floor(isl.lv * 1.3 + R() * 2), D.MON_POOL[Math.min(5, isl.lv)]);
      n++;
    }
  }
  // 每圈：2 篇隱藏故事＋柴油桶（最後一圈沒有柴油）
  for (let ring = 1; ring <= D.RING_COUNT; ring++) {
    const list = W.islands.filter(i => !i.starter && i.ring === ring).sort((a, b) => R() - 0.5);
    const lore = D.LORE.map((l, k) => k).filter(k => Math.floor(k / 2) + 1 === Math.min(ring, 5) && ring <= 5);
    lore.forEach(k => { const isl = list.find(i => !i.ruin); if (!isl) return; const p = clearSpot(isl, R, 0.18, 7); isl.ruin = Object.assign(p, { lore: k, kind: D.LORE[k].ruin }); });
    if (ring < D.RING_COUNT) for (let k = 0; k < D.DIESEL_PER_RING; k++) { const isl = list.find(i => !i.ruin && !i.diesel); if (!isl) break; isl.diesel = clearSpot(isl, R, 0.3, 4); }
  }
  // 第 3 輪：每圈的 BOSS 島、神秘商人之島、海上 BOSS 海域
  for (let ring = 1; ring <= D.RING_COUNT; ring++) {
    const list = W.islands.filter(i => !i.starter && i.ring === ring && !i.ruin && !i.diesel && !i.boss).sort((a, b) => b.r - a.r);
    (D.BOSS_LAND[Math.min(ring, 5)] || []).forEach(t => {
      const isl = list.find(i => !i.boss); if (!isl) return;
      const p = clearSpot(isl, R, 0.15, 6); isl.boss = { t, x: p.x, z: p.z };
      isl.mons = isl.mons.slice(0, Math.ceil(isl.mons.length / 2));
    });
  }
  const mc = W.islands.filter(i => !i.starter && i.ring === 2 && !i.ruin && !i.diesel && !i.boss).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[0];
  if (mc) { const p = clearSpot(mc, R, 0, 6); mc.merchant = { x: p.x, z: p.z }; mc.mons = []; W.MERCHANT_ID = mc.id; }
  W.seaBoss = [];
  for (let ring = 2; ring <= D.RING_COUNT; ring++) {
    const r0 = ring === 1 ? 140 : D.RINGS[ring - 2], r1 = D.RINGS[ring - 1] || maxD;
    (D.BOSS_SEA[Math.min(ring, 5)] || []).forEach(t => {
      for (let k = 0; k < 200; k++) {
        const a = R() * Math.PI * 2, d = r0 + 80 + R() * (r1 - r0 - 160), x = Math.cos(a) * d, z = Math.sin(a) * d;
        if (W.islands.some(i => Math.hypot(i.x - x, i.z - z) < i.r + 90)) continue;
        if (W.seaBoss.some(b => Math.hypot(b.x - x, b.z - z) < 300)) continue;
        if (Math.hypot(x - W.MAL.x, z - W.MAL.z) < 450) continue;
        W.seaBoss.push({ id: W.seaBoss.length, t, ring, x, z }); break;
      }
    });
  }
  // 第 4 輪：沿途海上的沉沒地標（往北的航線附近，每圈一個）
  W.landmarks = [];
  D.LANDMARKS.forEach((lm, k) => {
    const ring = Math.min(D.RING_COUNT, k + 2), r0 = D.RINGS[ring - 2] || 140, r1 = D.RINGS[ring - 1] || maxD - 400;
    for (let tr = 0; tr < 300; tr++) {
      const a = -Math.PI / 2 + (R() - 0.5) * 2.0, d = r0 + 60 + R() * Math.max(10, r1 - r0 - 120), x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (W.islands.some(i => Math.hypot(i.x - x, i.z - z) < i.r + 60)) continue;
      if ((W.seaBoss || []).some(b => Math.hypot(b.x - x, b.z - z) < 150)) continue;
      if (Math.hypot(x - W.MAL.x, z - W.MAL.z) < 450) continue;
      W.landmarks.push(Object.assign({ x, z, rot: R() * 6.28 }, lm)); break;
    }
  });
  // 馬爾地夫：主島＋五座小島（沒有怪物）
  const mal = makeIsland(W.MAL.x, W.MAL.z, 62, 'maldives', R); mal.goal = true; mal.a = [0.05, 0.03, 0.02];
  fillNodes(mal, R, 26); mal.nodes = mal.nodes.filter(n => Math.hypot(n.x - mal.x, n.z - mal.z) > 16);
  for (let k = 0; k < 5; k++) {
    const th = k / 5 * Math.PI * 2 + 0.4, d = 150 + R() * 40;
    fillNodes(makeIsland(W.MAL.x + Math.cos(th) * d, W.MAL.z + Math.sin(th) * d, 14 + R() * 6, 'maldives', R), R, 7);
  }
  W.MAL_ID = mal.id;
  { const st0 = W.islands.find(i => i.starter); st0.npc = { x: st0.x - 7, z: st0.z + 6 }; st0.nodes = st0.nodes.filter(n => Math.hypot(n.x - st0.npc.x, n.z - st0.npc.z) > 4.5); st0.mons = st0.mons.filter(m => Math.hypot(m.x - st0.npc.x, m.z - st0.npc.z) > 8); }   // 新手島 NPC 位置
  W.seaBoss.push({ id: W.seaBoss.length, t: 'pirate', ring: D.RING_COUNT, roam: true, ph: 0, x: W.MAL.x + D.PIRATE.orbit, z: W.MAL.z });   // 第 13 輪：遊蕩海盜船
  W.seaBoss.push({ id: W.seaBoss.length, t: 'pirate', ring: D.RING_COUNT, roam: true, ph: Math.PI, x: W.MAL.x - D.PIRATE.orbit, z: W.MAL.z });   // 第 18 輪：第二艘，在對角線另一邊一起繞
  // 第 12 輪：其他遊戲的隱藏故事建築，獨立亂數，放在第 1~4 圈沒有其他東西的島上
  const R2 = rng(91207), free = W.islands.filter(i => !i.starter && !i.goal && i.ring <= 4 && !i.ruin && !i.diesel && !i.boss && !i.merchant).sort(() => R2() - 0.5);
  let rr = 0; const pick = () => { for (let k = 0; k < 4; k++) { const ring = (rr++ % 4) + 1, i = free.findIndex(x => x.ring === ring); if (i >= 0) return free.splice(i, 1)[0]; } return free.shift(); };   // 第 1~4 圈輪流放，每圈約 3 篇
  D.LORE.forEach((L, k) => { if (!L.series) return; const isl = pick(); if (!isl) return; const p = clearSpot(isl, R2, 0.2, 8); isl.ruin = Object.assign(p, { lore: k, kind: L.ruin }); });
  // 第 16 輪：復興美工科老師，隨機一座第 1~4 圈沒有其他東西的島
  { const R3 = rng(52031), cand = W.islands.filter(i => !i.starter && !i.goal && i.ring >= 1 && i.ring <= 4 && !i.ruin && !i.diesel && !i.boss && !i.merchant && i.r >= 14);
    const isl = cand[Math.floor(R3() * cand.length)];
    if (isl) { const p = clearSpot(isl, R3, 0.15, 6); isl.teacher = true; isl.npc = { x: p.x, z: p.z }; } }
  // 新 Boss 使用獨立亂數，保留舊島嶼位置、世界種子及既有 Boss 存檔 ID。
  const extra = rng(67183);
  Object.entries(D.EXTRA_SEA_BOSSES).forEach(([key, t]) => {
    const ring = Number(key), r0 = D.RINGS[ring - 2], r1 = D.RINGS[ring - 1] || maxD;
    for (let attempt = 0; attempt < 300; attempt++) {
      const a = extra() * Math.PI * 2, d = r0 + 80 + extra() * (r1 - r0 - 160);
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (W.islands.some(i => Math.hypot(i.x - x, i.z - z) < i.r + 90)) continue;
      if (W.seaBoss.some(b => Math.hypot(b.x - x, b.z - z) < 300)) continue;
      if (W.landmarks.some(l => Math.hypot(l.x - x, l.z - z) < 150)) continue;
      if (Math.hypot(x - W.MAL.x, z - W.MAL.z) < 450) continue;
      W.seaBoss.push({ id: W.seaBoss.length, t, ring, x, z });
      break;
    }
  });

  // 最後再補齊各圈，保持原有島嶼、地標和 Boss ID 不變。
  const bossRng = rng(47021);
  function bossPosition(ring, ignoreId) {
    const inner = ring === 1 ? 270 : D.RINGS[ring - 2] + 65;
    const outer = (D.RINGS[ring - 1] || maxD) - 65;
    const spacing = ring === 1 ? 210 : 280;
    for (let attempt = 0; attempt < 600; attempt++) {
      const a = bossRng() * Math.PI * 2, d = inner + bossRng() * (outer - inner);
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (W.islands.some(i => Math.hypot(i.x - x, i.z - z) < i.r + 85)) continue;
      if (W.seaBoss.some(b => b.id !== ignoreId && Math.hypot(b.x - x, b.z - z) < spacing)) continue;
      if (W.landmarks.some(l => Math.hypot(l.x - x, l.z - z) < 145)) continue;
      if (Math.hypot(x - W.MAL.x, z - W.MAL.z) < 450) continue;
      return { x, z };
    }
    throw new Error('Could not place a large sea boss in ring ' + ring);
  }
  for (const [id, ring] of Object.entries(D.SEA_BOSS_RELOCATIONS)) {
    const boss = W.seaBoss[Number(id)];
    Object.assign(boss, bossPosition(ring, boss.id), { ring });
  }
  for (const [key, types] of Object.entries(D.SEA_BOSS_ADDITIONS)) {
    const ring = Number(key);
    for (const t of types) W.seaBoss.push({ id: W.seaBoss.length, t, ring, ...bossPosition(ring) });
  }

  const landmarkRng = rng(63752);
  for (const lm of D.EXTRA_LANDMARKS) {
    const inner = D.RINGS[lm.ring - 2] + 75, outer = D.RINGS[lm.ring - 1] - 75;
    for (let attempt = 0; attempt < 400; attempt++) {
      const a = -Math.PI / 2 + (landmarkRng() - 0.5) * 3.8, d = inner + landmarkRng() * (outer - inner);
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (W.islands.some(i => Math.hypot(i.x - x, i.z - z) < i.r + lm.r + 70)) continue;
      if (W.seaBoss.some(b => Math.hypot(b.x - x, b.z - z) < 165)) continue;
      if (W.landmarks.some(l => Math.hypot(l.x - x, l.z - z) < l.r + lm.r + 150)) continue;
      W.landmarks.push({ ...lm, x, z, rot: landmarkRng() * Math.PI * 2 });
      break;
    }
  }
  // 第 38 輪：神秘商人每圈 2 個（獨立亂數、最後才放，不影響既有島嶼／Boss／地標）
  const mRng = rng(80417);
  for (let ring = 1; ring <= D.RING_COUNT; ring++) {
    const have = W.islands.filter(i => i.ring === ring && i.merchant).length;
    const cand = W.islands.filter(i => i.ring === ring && !i.starter && !i.goal && i.type !== 'maldives' && !i.ruin && !i.diesel && !i.boss && !i.merchant && !i.teacher && !i.npc && i.r >= 9).sort((a, b) => (b.r >= 12) - (a.r >= 12) || mRng() - 0.5);   // 先挑大島，不夠再用小一點的
    // 空島不夠（第 1 圈島很少）：改放在有遺跡或柴油的大島，擺攤位置離它們遠一點
    const back = W.islands.filter(i => i.ring === ring && !i.starter && !i.goal && i.type !== 'maldives' && !i.boss && !i.merchant && !i.teacher && !i.npc && i.r >= 22 && (i.ruin || i.diesel)).sort((a, b) => b.r - a.r);
    for (let k = have; k < D.MERCHANT_PER_RING && (cand.length || back.length); k++) {
      const isl = cand.length ? cand.shift() : back.shift(), avoid = [isl.ruin, isl.diesel].filter(Boolean);
      let p = null; for (let tr = 0; tr < 40 && !p; tr++) { const q = clearSpot(isl, mRng, avoid.length ? 0.45 : 0, 6); if (avoid.every(o => Math.hypot(o.x - q.x, o.z - q.z) > 10)) p = q; }
      if (!p) { k--; continue; }
      isl.merchant = { x: p.x, z: p.z }; isl.mons = isl.mons.filter(m => Math.hypot(m.x - p.x, m.z - p.z) > 12);
    }
  }
};
W.gen();
})();
