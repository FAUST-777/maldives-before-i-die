// 世界：固定種子產生的群島（每個玩家都一樣）、島的形狀、地面高度、海浪
//   座標：x 東西、z 南北（-z＝北），海平面 y=0。起點 (0,0)，馬爾地夫在正北 3200。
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

const W = G.W = { islands: [], MAL: { x: 0, z: -3200 }, STORM_R: 440, SAND_Y: 0.6, GRASS_Y: 1.1, waveAmp: 1 };

// 海浪：模擬與畫面共用（船跟著浪起伏）
W.wave = (x, z, t) => W.waveAmp * (0.35 * Math.sin(0.08 * x + t * 1.1) + 0.25 * Math.sin(0.11 * z + t * 0.9) + 0.15 * Math.sin(0.05 * (x + z) + t * 1.7));

// 島的輪廓：半徑隨角度起伏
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
// 島邊緣往外 off 的點（off 負數＝往內）
W.shoreToward = (isl, x, z, off) => {
  const th = Math.atan2(z - isl.z, x - isl.x), R = W.R(isl, th) + off;
  return { x: isl.x + Math.cos(th) * R, z: isl.z + Math.sin(th) * R, th };
};
W.lvAt = (x, z) => Math.max(1, Math.min(5, 1 + Math.floor(Math.hypot(x, z) / 650)));
W.islandAt = (x, z, pad = 0) => W.islands.find(i => { const e = W.edge(i, x, z); return e.d < e.R + pad; });
W.byId = id => W.islands[id];

const KINDS = {
  palm: [['palm', 4], ['bush', 2], ['rock', 1.5], ['scrap', 1]],
  forest: [['pine', 4], ['bush', 1.5], ['rock', 1.5], ['scrap', 0.7]],
  rock: [['rock', 4], ['scrap', 2], ['bush', 1], ['pine', 0.6]],
  snow: [['pine', 3], ['rock', 3], ['scrap', 1]],
  maldives: [['palm', 5], ['bush', 1]],
};

function makeIsland(x, z, r, type, R) {
  const isl = { id: W.islands.length, x, z, r, type, a: [0.06 + R() * 0.1, 0.03 + R() * 0.06, 0.02 + R() * 0.03], p: [R() * 6.28, R() * 6.28, R() * 6.28], lv: W.lvAt(x, z), nodes: [], mons: [], ruin: null };
  W.islands.push(isl);
  return isl;
}
function freeSpot(isl, R, maxK, minGap) {
  for (let k = 0; k < 40; k++) {
    const th = R() * 6.283, d = Math.sqrt(R()) * maxK, rr = W.R(isl, th) * d;
    const x = isl.x + Math.cos(th) * rr, z = isl.z + Math.sin(th) * rr;
    if (isl.nodes.some(o => Math.hypot(o.x - x, o.z - z) < minGap)) continue;
    if (isl.ruin && Math.hypot(isl.ruin.x - x, isl.ruin.z - z) < 7) continue;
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
    isl.mons.push({ t: typeof pool === 'string' ? pool : G.pickW(pool, R), x: isl.x + Math.cos(th) * rr, z: isl.z + Math.sin(th) * rr });
  }
}

W.gen = function () {
  W.islands = [];
  const R = rng(20491111);
  // 0 號：新手島（船長教學用，只有兩隻小螃蟹）
  const st = makeIsland(46, -84, 30, 'palm', R); st.lv = 1; st.starter = true;
  fillNodes(st, R, 20);
  // 確保新手島資源齊全
  ['palm', 'palm', 'pine', 'rock', 'rock', 'bush', 'bush', 'scrap'].forEach((k, i) => { if (st.nodes[i]) st.nodes[i].k = k; });
  st.mons.push({ t: 'crab', x: st.x + 14, z: st.z - 10 }, { t: 'crab', x: st.x + 10, z: st.z - 15 });
  // 其他島
  let tries = 0;
  while (W.islands.length < 52 && tries++ < 4000) {
    const x = -1500 + R() * 3000, z = -3050 + R() * 3600, r = 18 + R() * 24;
    if (Math.hypot(x, z) < 130) continue;
    if (Math.hypot(x - W.MAL.x, z - W.MAL.z) < W.STORM_R + 90) continue;
    if (W.islands.some(o => Math.hypot(o.x - x, o.z - z) < 150 + o.r + r)) continue;
    const t = R(), type = z < -1800 && t < 0.3 ? 'snow' : t < 0.5 ? 'palm' : t < 0.78 ? 'forest' : 'rock';
    const isl = makeIsland(x, z, r, type, R);
    fillNodes(isl, R, Math.round(r * 0.55));
    fillMons(isl, R, 1 + Math.floor(isl.lv * 1.3 + R() * 2), D.MON_POOL[isl.lv]);
  }
  // 隱藏故事：由近到遠分給 10 座島
  const far = W.islands.filter(i => !i.starter).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z));
  D.LORE.forEach((lo, k) => {
    const isl = far[Math.min(far.length - 1, Math.round(k * (far.length - 1) / (D.LORE.length - 1) * 0.92))];
    const th = R() * 6.28, rr = isl.r * 0.18;
    isl.ruin = { lore: k, kind: lo.ruin, x: isl.x + Math.cos(th) * rr, z: isl.z + Math.sin(th) * rr, rot: R() * 6.28 };
    isl.nodes = isl.nodes.filter(n => Math.hypot(n.x - isl.ruin.x, n.z - isl.ruin.z) > 7);
    isl.mons = isl.mons.filter(m => Math.hypot(m.x - isl.ruin.x, m.z - isl.ruin.z) > 5);
  });
  // 馬爾地夫：主島＋五座小島（沒有怪物）
  const mal = makeIsland(W.MAL.x, W.MAL.z, 62, 'maldives', R); mal.goal = true; mal.lv = 5; mal.a = [0.05, 0.03, 0.02];
  fillNodes(mal, R, 26);
  mal.nodes = mal.nodes.filter(n => Math.hypot(n.x - mal.x, n.z - mal.z) > 16);
  for (let k = 0; k < 5; k++) {
    const th = k / 5 * Math.PI * 2 + 0.4, d = 150 + R() * 40;
    const s = makeIsland(W.MAL.x + Math.cos(th) * d, W.MAL.z + Math.sin(th) * d, 14 + R() * 6, 'maldives', R); s.lv = 5;
    fillNodes(s, R, 7);
  }
  W.MAL_ID = mal.id;
};
W.gen();
})();
