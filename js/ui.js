// 介面：抬頭顯示、動作按鈕、選單（物品／裝備／打造／船隻）、建造面板、地圖、設定、存檔、開場（取名→紙娃娃→選狗→劇情）
window.G = window.G || {};
(function () {
const G = window.G, D = G.D, W = G.W;
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const UI = G.UI = { step: null, sheetK: null, menu: null, sel: {} };
const gm = () => G.game, St = () => G.game.S;

// ---------------- 設定（跟存檔分開）----------------
const SET_KEY = 'maldives-settings';
G.settings = { bgmOn: true, bgmVol: 50, pix: 0 };
try { Object.assign(G.settings, JSON.parse(localStorage.getItem(SET_KEY)) || {}); } catch (e) { /* 無痕模式 */ }
const saveSettings = () => { try { localStorage.setItem(SET_KEY, JSON.stringify(G.settings)); } catch (e) { /* */ } };

// ---------------- 小工具 ----------------
UI.toast = function (m, cls) {
  const box = $('#toast'), el = document.createElement('div'); el.className = cls || ''; el.textContent = m;
  box.appendChild(el); while (box.children.length > 4) box.firstChild.remove();
  setTimeout(() => el.remove(), 3200);
};
function modal(html, lock) { $('#modalBody').innerHTML = html; $('#modal').hidden = false; UI.modalLock = !!lock; }
function closeModal() { $('#modal').hidden = true; UI.modalLock = false; }
UI.busy = () => !$('#modal').hidden || !$('#menu').hidden;
const costHtml = cost => Object.entries(cost || {}).map(([k, n]) => { const h = St().inv[k] || 0; return `<span class="${h >= n ? 'ok' : 'no'}">${D.ITEMS[k].i}${D.ITEMS[k].n} ${h}/${n}</span>`; }).join(' ');
const fmtT = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const statTxt = e => [e.atk ? `攻擊 +${e.atk}` : '', e.def ? `防禦 +${e.def}` : '', e.hp ? `生命 +${e.hp}` : '', e.spd ? `移動 +${e.spd}%` : '', e.moodRes ? `情緒下降 -${e.moodRes}%` : '', e.pet ? `摸狗加成 +${e.pet}%` : ''].filter(Boolean).join('・') || '外觀';
// 紙娃娃預覽（天空裂洞物語的 G.RIG.doll）
const dollC = new Map();
function dollImg(look, h) { try { const k = JSON.stringify(look); if (!dollC.has(k)) { if (dollC.size > 30) dollC.delete(dollC.keys().next().value); dollC.set(k, G.RIG.doll(look).toDataURL()); } return `<img class="doll" style="height:${h}px" src="${dollC.get(k)}" alt="">`; } catch (e) { return ''; } }
const hwIcon = k => { try { return `<img class="hwi" src="${G.RIG.hwIcon(k)}" alt="">`; } catch (e) { return '🎩'; } };
const eqIcon = id => { const e = D.EQUIP[id]; return e && e.hw ? hwIcon(e.hw) : e ? e.i : '—'; };

// ---------------- 抬頭顯示 ----------------
function hud() {
  const S = St(), st = gm().stats(), h = gm().hour(), day = Math.floor(S.time / 1440) + 1, w = D.WEATHER[S.weather.k], bm = gm().boatMax();
  const set = (sel, v, max, txt) => { const el = $(sel); el.querySelector('i').style.width = Math.max(0, Math.min(100, v / max * 100)) + '%'; el.querySelector('span').textContent = txt; el.classList.toggle('low', v / max < 0.25); };
  set('#bHp', S.hp, st.maxHp, `❤ ${Math.ceil(S.hp)}/${st.maxHp}`);
  set('#bSup', S.sup, 100, `🍱 水／食物 ${Math.ceil(S.sup)}`);
  set('#bMood', S.mood, 100, `💗 情緒 ${Math.ceil(S.mood)}${st.mood === 'hi' ? ' 開心' : st.mood === 'lo' ? ' 低落' : ''}`);
  set('#bBoat', S.ship.hp, bm, `⛵ ${Math.ceil(S.ship.hp)}/${bm}`);
  $('#clock').textContent = `第 ${day} 天 ${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor(h % 1 * 60)).padStart(2, '0')} ${gm().isNight() ? '🌙' : w.i}${w.n}・第 ${S.ring}/${D.RING_COUNT} 圈・⛽${S.inv.diesel || 0}`;
  const pn = $('#pname'); if (pn.textContent !== S.name) pn.textContent = S.name;
  const b = S.land != null ? { x: G.RT.p.x, z: G.RT.p.z } : S.boat, dx = W.MAL.x - b.x, dz = W.MAL.z - b.z, d = Math.hypot(dx, dz);
  const ang = Math.atan2(dx, -dz) - (-G.R.cam.yaw + Math.PI);
  $('#compass').innerHTML = S.done ? '🏝 馬爾地夫 ✔' : `<b style="transform:rotate(${ang}rad)">➤</b> 馬爾地夫 ${d > 1000 ? (d / 1000).toFixed(1) + ' km' : Math.round(d) + ' m'}`;
  minimap();
}
function minimap() {
  const cv = $('#mini'), dpr = Math.min(2, window.devicePixelRatio || 1), sz = cv.clientWidth || 110;
  if (cv.width !== sz * dpr) { cv.width = cv.height = sz * dpr; }
  const cx = cv.getContext('2d'), S = St(), b = S.land != null ? { x: G.RT.p.x, z: G.RT.p.z } : S.boat, sc = sz / 2 / 520;
  cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, sz, sz);
  cx.fillStyle = '#0f3a5a'; cx.fillRect(0, 0, sz, sz);
  const P = (x, z) => [sz / 2 + (x - b.x) * sc, sz / 2 + (z - b.z) * sc];
  // 圈圈邊界
  D.RINGS.forEach((r, i) => { const [x, y] = P(0, 0); cx.strokeStyle = i + 1 < S.ring ? 'rgba(124,240,208,.35)' : i + 1 === S.ring ? '#ffde59' : 'rgba(255,255,255,.3)'; cx.lineWidth = i + 1 === S.ring ? 2 : 1; cx.setLineDash([4, 3]); cx.beginPath(); cx.arc(x, y, r * sc, 0, 7); cx.stroke(); cx.setLineDash([]); });
  W.islands.forEach(isl => {
    if (!S.seen.includes(isl.id) && Math.hypot(isl.x - b.x, isl.z - b.z) > 300) return;
    const [x, y] = P(isl.x, isl.z); if (x < -20 || y < -20 || x > sz + 20 || y > sz + 20) return;
    cx.fillStyle = isl.type === 'maldives' ? '#7cf0d0' : S.seen.includes(isl.id) ? '#e8d8a0' : 'rgba(232,216,160,.45)';
    cx.fillRect(x - Math.max(2.5, isl.r * sc), y - Math.max(2.5, isl.r * sc), Math.max(5, isl.r * sc * 2), Math.max(5, isl.r * sc * 2));
    const st = S.isl[isl.id] || {};
    if (st.flag) { cx.fillStyle = '#ff4d4d'; cx.fillRect(x - 1, y - 7, 2, 7); cx.fillRect(x, y - 7, 5, 3); }
    if (S.seen.includes(isl.id) && isl.ruin && !st.lore) { cx.fillStyle = '#ffde59'; cx.font = 'bold 10px sans-serif'; cx.fillText('!', x + 3, y + 3); }
    if (S.seen.includes(isl.id) && isl.diesel && !st.dsl) { cx.font = '9px sans-serif'; cx.fillText('⛽', x - 4, y - 4); }
  });
  G.RT.sea.forEach(m => { const [x, y] = P(m.x, m.z); cx.fillStyle = '#ff5050'; cx.fillRect(x - 2, y - 2, 4, 4); });
  if (G.RT.boat.dest && S.land == null) { const [x, y] = P(G.RT.boat.dest.x, G.RT.boat.dest.z); cx.strokeStyle = '#ffde59'; cx.setLineDash([3, 3]); cx.beginPath(); cx.moveTo(sz / 2, sz / 2); cx.lineTo(x, y); cx.stroke(); cx.setLineDash([]); }
  cx.save(); cx.translate(sz / 2, sz / 2); cx.rotate(-S.boat.yaw); cx.fillStyle = '#fff';
  cx.beginPath(); cx.moveTo(0, -7); cx.lineTo(5, 6); cx.lineTo(0, 3); cx.lineTo(-5, 6); cx.closePath(); cx.fill(); cx.restore();
  cx.fillStyle = '#fff'; cx.font = 'bold 11px sans-serif'; cx.textAlign = 'center'; cx.fillText('N', sz / 2, 11); cx.textAlign = 'left';
}

// ---------------- 動作按鈕 ----------------
let actSig = '';
function actions() {
  const S = St(), RT = G.RT, el = $('#actions');
  let h = '';
  const petB = `<button class="abtn ${S.mood < 40 && RT.petCd <= 0 ? 'hot' : ''}" data-pet><b>🐕</b>${RT.petCd > 0 ? Math.ceil(RT.petCd) + ' 秒' : '摸狗'}</button>`;
  if (!S.created || RT.fish || RT.place) h = '';
  else if (S.land == null) {
    const isl = gm().canLand();
    h = `${isl ? '<button class="abtn hot" data-land><b>🏝</b>上岸</button>' : ''}
      ${RT.boat.dest ? '<button class="abtn" data-stop><b>⏹</b>停船</button>' : '<button class="abtn" data-fish><b>🎣</b>釣魚</button>'}
      ${petB}<button class="abtn" data-menu="item"><b>🎒</b>選單</button>`;
  } else {
    const st = gm().islS(S.land), ruin = gm().nearRuin();
    h = `<button class="abtn" data-sheet="build"><b>🏗</b>建造</button>
      ${st.flag ? '' : '<button class="abtn hot" data-flag><b>🚩</b>插旗</button>'}
      ${ruin ? `<button class="abtn ${st.lore ? '' : 'hot'}" data-ruin><b>🔍</b>調查</button>` : ''}
      ${petB}<button class="abtn" data-menu="item"><b>🎒</b>選單</button><button class="abtn" data-board><b>⛵</b>回船</button>`;
  }
  if (h !== actSig) { actSig = h; el.innerHTML = h; }
}
UI.fishUI = function (ph) {
  const el = $('#fishUI'), on = !!G.RT.fish; el.hidden = !on; if (!on) return;
  const h = `<div class="fmsg ${ph === 'bite' ? 'bite' : ''}">${ph === 'bite' ? '❗ 上鉤了！快收竿！' : '🎣 等魚上鉤……'}</div>
    <div class="brow"><button class="btn big ${ph === 'bite' ? 'good' : 'primary'}" data-reel>收竿</button><button class="btn" data-fishstop>停止釣魚</button></div>`;
  if (el.dataset.ph !== ph) { el.dataset.ph = ph; el.innerHTML = h; }
};
UI.placeUI = function (p) {
  const el = $('#placeUI'); el.hidden = !p; if (!p) return;
  const B = D.BUILD[p.t];
  el.innerHTML = `<div>${B.i} ${B.n}：<b>按住拖曳</b>建築換位置（或點地面）<br><b class="${p.ok === 'ok' ? 'okc' : 'noc'}">${p.ok === 'ok' ? '✔ 這裡可以蓋' : '✖ ' + p.ok}</b></div>
    <div class="brow"><button class="btn good" data-placeok ${p.ok === 'ok' ? '' : 'disabled'}>建造</button><button class="btn" data-placeno>取消</button></div>`;
};

// ---------------- 沒油了 ----------------
UI.fuel = function (force) {
  const S = St(); if (S.ring >= D.RING_COUNT || (UI.busy() && !force)) return;
  const dl = gm().dieselLeft(S.ring), c = D.DIESEL_COST(S.ring), n = S.inv.diesel || 0;
  modal(`<h2>⛽ 船沒有油了，無法前進！</h2>
    <p>這裡是第 <b>${S.ring}</b> 圈的邊界。要開往第 ${S.ring + 1} 圈，需要 <b>1 桶船柴油</b>。</p>
    <div class="fuelbox"><div>🛢 你有 <b>${n}</b> 桶船柴油</div>
      <div>🔍 這一圈藏著 <b>${dl.total}</b> 桶柴油，已經找到 ${dl.found} 桶（島上有 ⛽ 標記）</div>
      <div>🔨 或在船上工作台用材料做一桶：${costHtml(c)}</div></div>
    <div class="brow">${n > 0 ? `<button class="btn good big" data-usediesel>⛽ 加柴油，前往第 ${S.ring + 1} 圈</button>` : ''}
      ${S.land == null ? `<button class="btn primary" data-dieselcraft ${gm().has(c) ? '' : 'disabled'}>🔨 現在就做一桶</button>` : ''}
      <button class="btn" data-close>回去探索</button></div>`);
};

// ---------------- 船長任務 ----------------
UI.quest = function () {
  const S = St(), el = $('#quest');
  if (!S.created) { el.hidden = true; return; }
  if (S.tutHide) { el.hidden = false; el.className = 'mini'; el.innerHTML = '<button data-tutshow>🐱</button>'; return; }
  el.className = '';
  const tt = D.TUT[S.tut];
  const body = S.done ? `🎉 你到達了馬爾地夫！現在是自由探索：繼續蓋島、找齊隱藏故事（${S.lore.length}/${D.LORE.length}）、打海怪吧。` : `${esc(tt.t).replace(/\n/g, '<br>')}<div class="goal">▶ ${tt.goal}</div>`;
  el.hidden = false;
  el.innerHTML = `<div class="cat">🐱<small>船長</small></div><div class="qt">${body}</div><button class="qx" data-tuthide>✕</button>`;
};

// ---------------- 下方面板（建造、建築）----------------
UI.sheet = function (k) { UI.sheetK = k; $('#sheet').hidden = !k; if (k) renderSheet(true); };
let sheetSig = '';
function renderSheet(force) {
  const k = UI.sheetK; if (!k) return;
  const S = St(); let title = '', h = '';
  if (k === 'build') {
    title = '🏗 建造';
    h = '<p class="muted small">選一個建築，然後<b>按住拖曳</b>它決定位置，再按「建造」。</p>' + D.BUILD_ORDER.map(t => { const B = D.BUILD[t]; return `<div class="card"><div class="ic">${B.i}</div><div class="tx"><b>${B.n}</b><div class="muted small">${B.d}</div><div class="cost">${costHtml(B.cost)}</div></div><button class="btn primary" data-build="${t}" ${gm().has(B.cost) ? '' : 'disabled'}>選位置</button></div>`; }).join('');
  } else if (k.startsWith('bld:')) {
    const bi = +k.slice(4), b = S.land != null && gm().islS(S.land).b[bi];
    if (!b) { UI.sheet(null); return; }
    const B = D.BUILD[b.t]; title = `${B.i} ${B.n}`;
    if (b.t === 'filter') { const n = gm().filterCount(b); h = `<p>儲水：<b>${n}/${D.FILTER.cap}</b> 瓶${S.weather.k === 'rain' ? '（下雨中，兩倍快 🌧）' : ''}</p><div class="brow"><button class="btn primary big" data-bact="collect" ${n ? '' : 'disabled'}>💧 拿 ${n} 瓶淡水</button></div>`; }
    if (b.t === 'farm') {
      if (!b.crop) h = '<p>空的田地，要種什麼？</p>' + Object.entries(D.CROPS).map(([id, C]) => `<div class="card"><div class="ic">${D.ITEMS[id].i}</div><div class="tx"><b>${C.n}</b><div class="muted small">約 ${Math.round(C.grow / 60 * 10) / 10} 分鐘成熟（下雨長比較快）・種子 ×${S.inv[C.seed] || 0}</div></div><button class="btn primary" data-bact="plant" data-arg="${id}" ${S.inv[C.seed] > 0 ? '' : 'disabled'}>種下</button></div>`).join('');
      else { const st = gm().cropStage(b), C = D.CROPS[b.crop]; h = `<p>${D.ITEMS[b.crop].i} ${C.n}：${st >= 1 ? '<b class="okc">成熟了！</b>' : `成長中 ${Math.floor(st * 100)}%（還要約 ${fmtT((1 - st) * C.grow * 1000)}）`}</p><div class="pbar"><i style="width:${st * 100}%"></i></div><div class="brow"><button class="btn good big" data-bact="harvest" ${st >= 1 ? '' : 'disabled'}>🧺 收成</button></div>`; }
    }
    if (b.t === 'coop' || b.t === 'pond') {
      const e = gm().animals(b), egg = D.ITEMS[B.egg];
      h = `<p>${B.i} ×<b>${b.n}</b>（最多 ${D.ANIMAL.max}）・${egg.i}${egg.n} <b>${e}/${D.ANIMAL.eggCap}</b></p><p class="muted small">兩隻以上會慢慢繁殖。</p>
        <div class="brow"><button class="btn primary" data-bact="eggs" ${e ? '' : 'disabled'}>撿蛋</button><button class="btn" data-bact="addPet" ${b.n < D.ANIMAL.max && gm().has(D.ANIMAL.addCost) ? '' : 'disabled'}>抓一隻來養（🪵10）</button><button class="btn danger" data-bact="kill" ${b.n ? '' : 'disabled'}>宰一隻（🍖+2）</button></div>`;
    }
    if (b.t === 'house') h = `<p>生命 ${Math.ceil(S.hp)}/${gm().maxHp()}・情緒 ${Math.ceil(S.mood)}</p><p class="muted small">${gm().isNight() ? '現在是晚上，可以一覺睡到天亮。' : '休息一下就能回滿生命、心情變好。'}</p><div class="brow"><button class="btn primary big" data-bact="rest">${gm().isNight() ? '😴 睡到天亮' : '😌 休息'}</button></div>`;
    if (b.t === 'dock') h = `<p>靠在這座島時，可以在「🎒 選單 → 船隻」升級船的每個部位。</p><div class="brow"><button class="btn" data-bact="fix" ${S.ship.hp >= gm().boatMax() ? 'disabled' : ''}>🔧 免費修船</button><button class="btn primary" data-menu="ship">⚓ 船隻改造</button></div>`;
  }
  const sig = title + h;
  if (!force && sig === sheetSig) return;
  sheetSig = sig;
  $('#sheetTitle').textContent = title;
  const body = $('#sheetBody'), top = body.scrollTop; body.innerHTML = h; body.scrollTop = top;
}

// ---------------- 選單（物品／裝備／打造／船隻）：清單｜詳細｜狀態 ----------------
const TABS = [['item', 'ITEM', '物品'], ['equip', 'EQUIP', '裝備'], ['craft', 'CRAFT', '打造'], ['ship', 'SHIP', '船隻']];
UI.openMenu = function (tab) { UI.menu = tab || UI.menu || 'item'; $('#menu').hidden = false; renderMenu(); };
function closeMenu() { $('#menu').hidden = true; UI.menu = null; }
function statusPanel() {
  const S = St(), st = gm().stats(), ss = gm().shipStats();
  if (UI.menu === 'ship') return `<div class="sttl">船隻狀態</div>
    <div class="srow"><span>速度</span><b>${ss.speed}</b></div><div class="srow"><span>船 HP</span><b>${Math.ceil(S.ship.hp)} / ${ss.hp}</b></div>
    <div class="srow"><span>船防禦</span><b>${ss.def}</b></div><div class="srow"><span>船攻擊</span><b>${ss.atk}</b></div><div class="srow"><span>衝撞</span><b>${ss.ram}</b></div>
    <div class="srow"><span>船上情緒回復</span><b>${ss.mood}/分</b></div>
    <p class="muted small">${gm().atDock() ? '⚓ 在船塢旁，可以升級' : '升級要在有船塢的島靠岸；外觀隨時可換'}</p>`;
  return `<div class="sttl">${esc(S.name)}</div>${dollImg(gm().rigLook(), 120)}
    <div class="srow"><span>生命</span><b>${Math.ceil(S.hp)} / ${st.maxHp}</b></div>
    <div class="srow"><span>水／食物</span><b>${Math.ceil(S.sup)}</b></div>
    <div class="srow"><span>情緒</span><b>${Math.ceil(S.mood)} ${st.mood === 'hi' ? '😄' : st.mood === 'lo' ? '😢' : '🙂'}</b></div>
    <div class="srow"><span>攻擊</span><b>${st.atkFinal}${st.mood !== 'mid' ? ` <small>(${st.mood === 'hi' ? '開心 +15%' : '低落 -30%'})</small>` : ''}</b></div>
    <div class="srow"><span>防禦</span><b>${st.def}</b></div><div class="srow"><span>移動</span><b>+${st.spd}%</b></div>
    <div class="srow"><span>🪵🪨🔩</span><b>${S.inv.wood || 0} / ${S.inv.stone || 0} / ${S.inv.metal || 0}</b></div>`;
}
function menuList() {
  const S = St(), tab = UI.menu, sel = UI.sel[tab];
  const li = (id, html, extra = '') => `<button class="li ${sel === id ? 'on' : ''}" data-msel="${id}" ${extra}>${html}</button>`;
  if (tab === 'item') {
    const ids = Object.keys(D.ITEMS).filter(k => S.inv[k] > 0);
    const grp = [['材料', ids.filter(k => D.MATS.includes(k) || k === 'diesel')], ['吃喝・道具', ids.filter(k => !D.MATS.includes(k) && k !== 'diesel' && !k.startsWith('seed'))], ['種子', ids.filter(k => k.startsWith('seed'))]];
    return grp.filter(g => g[1].length).map(([n, l]) => `<div class="lh">${n}</div>` + l.map(k => li(k, `<span>${D.ITEMS[k].i} ${D.ITEMS[k].n}</span><em>${S.inv[k]}</em>`)).join('')).join('') || '<p class="muted">空空的</p>';
  }
  if (tab === 'equip') return D.SLOTS.map(sl => { const id = S.gear[sl], e = D.EQUIP[id]; return li(sl, `<span class="sl">${D.SLOT_N[sl]}</span><span>${e ? eqIcon(id) + ' ' + e.n : '（空）'}</span>`); }).join('');
  if (tab === 'craft') {
    const grp = D.SLOTS.map(sl => [D.SLOT_N[sl], Object.keys(D.EQUIP).filter(id => D.EQUIP[id].slot === sl && D.EQUIP[id].cost)]);
    return `<div class="lh">⛽ 柴油</div>${li('diesel', '<span>🛢️ 船柴油</span>')}<div class="lh">🧰 道具</div>${D.CRAFT_EXTRA.map(c => li('x:' + c.id, `<span>${c.i} ${c.n}</span>${c.rod && S.rod ? '<em>✔</em>' : ''}`)).join('')}`
      + grp.map(([n, l]) => `<div class="lh">${n}</div>` + l.map(id => li(id, `<span>${eqIcon(id)} ${D.EQUIP[id].n}</span>${S.own[id] ? '<em>✔</em>' : ''}`)).join('')).join('');
  }
  if (tab === 'ship') return D.SHIP_SLOTS.map(sl => { const P = D.SHIP[sl], lv = S.ship.lv[sl]; return li(sl, `<span>${P.i} ${P.n}</span><em>${lv ? 'Lv' + lv : '未裝'}</em>`); }).join('');
  return '';
}
function menuDetail() {
  const S = St(), tab = UI.menu, sel = UI.sel[tab];
  if (!sel) return '<p class="muted">從左邊選一項。</p>';
  const onBoat = S.land == null;
  if (tab === 'item') {
    const it = D.ITEMS[sel]; if (!it) return '';
    const fx = [it.sup ? `🍱 水／食物 +${it.sup}` : '', it.mood ? `💗 情緒 +${it.mood}` : '', it.heal ? `❤ 生命 +${it.heal}` : ''].filter(Boolean).join('　');
    return `<div class="dhead"><div class="dic">${it.i}</div><div><h3>${it.n}</h3><div class="muted">持有 ${S.inv[sel] || 0}</div></div></div>
      <p>${it.d || ''}</p>${fx ? `<p class="fx">${fx}</p>` : ''}
      <div class="brow">${it.sup || it.heal || it.mood ? `<button class="btn primary big" data-eat="${sel}" ${S.inv[sel] > 0 ? '' : 'disabled'}>${sel === 'snack' ? '🦴 餵狗狗' : it.sup ? '吃／喝' : '使用'}</button>` : ''}
      ${sel === 'diesel' && S.ring < D.RING_COUNT ? '<p class="muted small">開到圈圈邊界時會問你要不要加油。</p>' : ''}</div>`;
  }
  if (tab === 'equip') {
    const sl = sel, list = Object.keys(D.EQUIP).filter(id => D.EQUIP[id].slot === sl && S.own[id]);
    return `<h3>${D.SLOT_N[sl]}</h3><p class="muted small">點一下就換上（沒有的到「打造」做）。</p>
      ${list.map(id => { const e = D.EQUIP[id], on = S.gear[sl] === id; return `<button class="card eq ${on ? 'on' : ''}" data-equip="${sl}" data-id="${id}"><div class="ic">${eqIcon(id)}</div><div class="tx"><b>${e.n}</b><div class="muted small">${statTxt(e)}</div>${e.d ? `<div class="muted small">${e.d}</div>` : ''}</div>${on ? '<span class="tag">裝備中</span>' : ''}</button>`; }).join('') || '<p class="muted">還沒有這個欄位的裝備</p>'}
      ${S.gear[sl] && sl !== 'weapon' ? `<div class="brow"><button class="btn" data-equip="${sl}" data-id="">卸下</button></div>` : ''}`;
  }
  if (tab === 'craft') {
    const warn = onBoat ? '' : '<p class="noc small">⚠ 要回到船上才能打造</p>';
    if (sel === 'diesel') { const c = D.DIESEL_COST(S.ring); return `<div class="dhead"><div class="dic">🛢️</div><div><h3>船柴油</h3><div class="muted">持有 ${S.inv.diesel || 0}</div></div></div><p>${D.ITEMS.diesel.d}</p><p class="muted small">價格跟著目前的圈數變貴（第 ${S.ring} 圈）。也可以在島上找 ⛽ 柴油桶。</p><div class="cost big">${costHtml(c)}</div>${warn}<div class="brow"><button class="btn primary big" data-dieselcraft ${onBoat && gm().has(c) ? '' : 'disabled'}>🔨 打造</button></div>`; }
    if (sel.startsWith('x:')) { const c = D.CRAFT_EXTRA.find(x => x.id === sel.slice(2)); return `<div class="dhead"><div class="dic">${c.i}</div><div><h3>${c.n}</h3></div></div><p>${c.d || (c.give ? Object.keys(c.give).map(k => D.ITEMS[k].d).join('') : '')}</p><div class="cost big">${costHtml(c.cost)}</div>${warn}<div class="brow"><button class="btn primary big" data-craftx="${c.id}" ${onBoat && gm().has(c.cost) && !(c.rod && S.rod) ? '' : 'disabled'}>${c.rod && S.rod ? '已擁有' : '🔨 打造'}</button></div>`; }
    const e = D.EQUIP[sel], own = S.own[sel];
    const look = Object.assign({}, gm().rigLook()); if (e.slot === 'head') look.hw = e.hw; if (e.slot === 'weapon') look.weapon = e.look; if (e.slot === 'body') look.armor = e.look; if (e.slot === 'feet') look.boots = e.look; if (e.slot === 'acc') look.accessory = e.look;
    return `<div class="dhead">${dollImg(look, 110)}<div><h3>${e.n}</h3><div class="muted">${D.SLOT_N[e.slot]}</div><p class="fx">${statTxt(e)}</p></div></div>${e.d ? `<p>${e.d}</p>` : ''}
      ${own ? `<div class="brow"><button class="btn good big" data-equip="${e.slot}" data-id="${sel}">${S.gear[e.slot] === sel ? '✔ 裝備中' : '換上'}</button></div>` : `<div class="cost big">${costHtml(e.cost)}</div>${warn}<div class="brow"><button class="btn primary big" data-crafte="${sel}" ${onBoat && gm().has(e.cost) ? '' : 'disabled'}>🔨 打造</button></div>`}`;
  }
  if (tab === 'ship') {
    const P = D.SHIP[sel], lv = S.ship.lv[sel], nx = lv + 1, c = nx <= P.max ? D.shipCost(sel, nx) : null, dock = gm().atDock();
    const line = l => [P.hp ? `HP ${P.hp[l]}` : '', P.def ? `防禦 ${P.def[l]}` : '', P.ram && P.ram[l] ? `衝撞 ${P.ram[l]}` : '', P.speed ? `速度 ${P.speed[l]}` : '', P.mood && P.mood[l] ? `情緒 +${P.mood[l]}/分` : '', P.dmg ? `攻擊 ${P.dmg[l]}・射程 ${P.range}` : ''].filter(Boolean).join('・') || '—';
    return `<div class="dhead"><div class="dic">${P.i}</div><div><h3>${P.n} ${lv ? 'Lv' + lv : '（未安裝）'}</h3><div class="muted">${P.d}</div></div></div>
      <p>目前：${lv ? line(lv) : '—'}</p>${c ? `<p>下一級：<b>${line(nx)}</b></p><div class="cost big">${costHtml(c)}</div>` : '<p class="okc">已經是最高等級</p>'}
      ${c && !dock ? '<p class="noc small">⚠ 要在有「⚓ 船塢」的島靠岸（或在那座島上）才能升級</p>' : ''}
      <div class="brow">${c ? `<button class="btn primary big" data-shipup="${sel}" ${dock && gm().has(c) ? '' : 'disabled'}>${lv ? '⬆ 升級' : '🔧 安裝'}</button>` : ''}</div>
      <div class="lh">外觀（隨時免費換）</div><div class="styles">${D.SHIP_STYLES.map((s, i) => `<button class="sty ${S.ship.look[sel] === i ? 'on' : ''}" data-shiplook="${sel}" data-i="${i}"><i style="background:linear-gradient(135deg,${s.hull} 50%,${s.accent} 50%)"></i>${s.n}</button>`).join('')}</div>`;
  }
  return '';
}
function renderMenu() {
  const tab = UI.menu; if (!tab) return;
  if (!UI.sel[tab]) UI.sel[tab] = { item: Object.keys(D.ITEMS).find(k => St().inv[k] > 0), equip: 'weapon', craft: 'spear', ship: 'hull' }[tab];
  const tl = TABS.find(t => t[0] === tab);
  $('#menu').innerHTML = `<div class="mtop"><div class="tabs">${TABS.map(([id, en, zh]) => `<button class="${tab === id ? 'on' : ''}" data-menu="${id}"><small>${en}</small>${zh}</button>`).join('')}</div><button class="mx" data-closemenu>✕</button></div>
    <div class="mtitle">${tl[1]} <small>— ${tl[2]}</small></div>
    <div class="mcols"><div class="mlist">${menuList()}</div><div class="mdetail">${menuDetail()}</div><div class="mstat">${statusPanel()}</div></div>`;
}

// ---------------- 地圖（傳送）----------------
function mapModal() {
  const S = St(), flags = Object.keys(S.isl).filter(id => S.isl[id].flag).map(Number);
  modal(`<h2>🗺 地圖</h2><p class="muted small">${S.land == null ? '點地圖上的位置，船就會開過去。' : '在島上不能開船；可以用旗子傳送。'}虛線是每一圈的邊界（黃色＝目前能到的最外圈）。</p>
    <canvas id="bigmap"></canvas>
    <div class="lh">🚩 插過旗的島（點了直接傳送）</div>
    <div class="flags">${flags.length ? flags.map(id => { const isl = W.islands[id]; return `<button class="btn" data-tp="${id}">${isl.starter ? '新手島' : isl.type === 'maldives' ? '馬爾地夫' : `島 #${id}`}・第${isl.ring}圈${S.isl[id].b.length ? `・🏠${S.isl[id].b.length}` : ''}</button>`; }).join('') : '<p class="muted small">還沒有插旗。上岸後按「🚩 插旗」（免費）。</p>'}</div>
    <div class="brow"><button class="btn primary" data-close>關閉</button></div>`);
  drawMap();
}
function drawMap() {
  const cv = $('#bigmap'); if (!cv) return;
  const S = St(), Rm = D.MAL_DIST + 400, w = cv.clientWidth, h = w, dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.style.height = h + 'px'; cv.width = w * dpr; cv.height = h * dpr;
  const cx = cv.getContext('2d'); cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const sc = w / (Rm * 2), P = (x, z) => [w / 2 + x * sc, h / 2 + z * sc];
  cx.fillStyle = '#0f3a5a'; cx.fillRect(0, 0, w, h);
  D.RINGS.forEach((r, i) => { cx.strokeStyle = i + 1 === S.ring ? '#ffde59' : i + 1 < S.ring ? 'rgba(124,240,208,.5)' : 'rgba(255,255,255,.3)'; cx.lineWidth = i + 1 === S.ring ? 2 : 1; cx.setLineDash([5, 4]); cx.beginPath(); cx.arc(w / 2, h / 2, r * sc, 0, 7); cx.stroke(); cx.setLineDash([]);
    cx.fillStyle = 'rgba(255,255,255,.6)'; cx.font = '10px sans-serif'; cx.fillText(`${i + 1}`, w / 2 + r * sc * 0.71 - 8, h / 2 + r * sc * 0.71 - 2); });
  W.islands.forEach(isl => {
    const seen = S.seen.includes(isl.id); if (!seen && !isl.goal) return;
    const [x, y] = P(isl.x, isl.z), r = Math.max(2.5, isl.r * sc);
    cx.fillStyle = isl.type === 'maldives' ? '#7cf0d0' : '#e8d8a0'; cx.fillRect(x - r, y - r, r * 2, r * 2);
    const st = S.isl[isl.id] || {}; if (st.flag) { cx.fillStyle = '#ff4d4d'; cx.fillRect(x - 1, y - 9, 2, 9); cx.fillRect(x, y - 9, 6, 4); }
    if (isl.ruin && seen && !st.lore) { cx.fillStyle = '#ffde59'; cx.font = 'bold 11px sans-serif'; cx.fillText('!', x + 4, y + 4); }
    if (isl.diesel && seen && !st.dsl) { cx.font = '10px sans-serif'; cx.fillText('⛽', x - 5, y - 5); }
  });
  const [mx, mz] = P(W.MAL.x, W.MAL.z); cx.fillStyle = '#fff'; cx.font = 'bold 12px sans-serif'; cx.textAlign = 'center'; cx.fillText(S.seen.includes(W.MAL_ID) ? '馬爾地夫' : '馬爾地夫？', mx, mz - 10);
  const [tx, tz] = P(W.T101.x, W.T101.z); cx.fillText('101', tx, tz + 14); cx.textAlign = 'left';
  const b = S.land != null ? { x: G.RT.p.x, z: G.RT.p.z } : S.boat, [bx, bz] = P(b.x, b.z);
  cx.save(); cx.translate(bx, bz); cx.rotate(-S.boat.yaw); cx.fillStyle = '#ffde59'; cx.beginPath(); cx.moveTo(0, -8); cx.lineTo(6, 7); cx.lineTo(-6, 7); cx.closePath(); cx.fill(); cx.restore();
  cx.fillStyle = 'rgba(255,255,255,.8)'; cx.font = '11px sans-serif'; cx.fillText('N ↑', 6, 14);
  cv.onclick = e => {
    if (St().land != null) { UI.toast('在島上不能開船'); return; }
    const r = cv.getBoundingClientRect(), x = (e.clientX - r.left - w / 2) / sc, z = (e.clientY - r.top - h / 2) / sc;
    closeModal(); gm().sailTo(x, z); UI.toast('⛵ 出發！');
  };
}

// ---------------- 名字、紙娃娃、選狗、劇情 ----------------
const NAME_MAX = 20;
const WIDE = [[0x1100, 0x115f], [0x2e80, 0xa4cf], [0xac00, 0xd7a3], [0xf900, 0xfaff], [0xfe30, 0xfe4f], [0xff00, 0xff60], [0xffe0, 0xffe6], [0x20000, 0x3fffd]];
const BAD = [[0x0, 0x1f], [0x7f, 0x9f], [0x200b, 0x200f], [0x2028, 0x202e], [0x2060, 0x206f], [0xfeff, 0xfeff], [0x3c, 0x3c], [0x3e, 0x3e]];
const inR = (cp, r) => r.some(([a, b]) => cp >= a && cp <= b);
const nameW = n => Array.from(n).reduce((w, ch) => w + (inR(ch.codePointAt(0), WIDE) ? 2 : 1), 0);
const cleanName = raw => Array.from(String(raw || '').normalize('NFC')).filter(ch => !inR(ch.codePointAt(0), BAD)).join('').trim().replace(/\s+/g, ' ');
function askName() {
  modal(`<div class="story"><h2>你叫什麼名字？</h2><p class="muted">最多 10 個中文字或 20 個英文字</p>
    <input id="nameInput" class="text-input" autocomplete="off" placeholder="輸入名字" value="${esc(St().name)}">
    <div class="nrow"><small id="nameErr" class="noc"></small><small id="nameCount" class="muted">0/${NAME_MAX}</small></div>
    <div class="brow"><button class="btn primary big" data-namego>決定</button></div></div>`, true);
  setTimeout(() => { const el = $('#nameInput'); if (el) el.focus(); }, 60);
}
function submitName() {
  const n = cleanName(($('#nameInput') || {}).value), err = $('#nameErr');
  if (!n) { err.textContent = '請輸入名字'; return; }
  if (nameW(n) > NAME_MAX) { err.textContent = '名字太長了'; return; }
  St().name = n; gm().save(); closeModal(); creator('char');
}
function creator(step) {
  const first = UI.step !== step;
  UI.step = step; document.body.classList.add('creating');
  if (first) gm().creatorFocus(step);
  const S = St(), el = $('#create'); el.hidden = false;
  const sw = (k, list) => list.map(c => `<button class="sw ${S.look[k] === c ? 'on' : ''}" style="background:${c}" data-look="${k}" data-v="${c}"></button>`).join('');
  if (step === 'char') {
    el.innerHTML = `<div class="chead">${dollImg(gm().rigLook(), 96)}<div><h3>${esc(S.name)}，選擇你的樣子</h3><p class="muted small">上面可以拖曳轉動鏡頭、雙指縮放。</p></div></div>
      <div class="crow"><span>性別</span><button class="btn ${S.look.gender === 'm' ? 'on' : ''}" data-gender="m">👦 男生</button><button class="btn ${S.look.gender === 'f' ? 'on' : ''}" data-gender="f">👧 女生</button></div>
      ${S.look.gender === 'f' ? `<div class="crow"><span>髮型</span><button class="btn sm ${S.look.hairStyle !== 'short' ? 'on' : ''}" data-hs="long">長髮</button><button class="btn sm ${S.look.hairStyle === 'short' ? 'on' : ''}" data-hs="short">短髮</button></div>` : ''}
      <div class="crow"><span>膚色</span>${sw('skin', D.SKIN)}</div>
      <div class="crow"><span>髮色</span>${sw('hair', D.HAIR)}</div>
      <div class="crow"><span>頭飾</span><button class="hwb ${!S.gear.head ? 'on' : ''}" data-hw="">無</button>${D.HEADWEAR.map(k => `<button class="hwb ${S.gear.head === 'hw_' + k ? 'on' : ''}" data-hw="${k}" title="${D.HW_NAME[k]}">${hwIcon(k)}</button>`).join('')}</div>
      <p class="muted small">開場免費選一個頭飾，其他的之後可以在船上做。初始裝備：🔪 復興商工30度角美工刀、👕 舊 T 恤、🩴 藍白拖。</p>
      <div class="brow"><button class="btn primary big" data-cnext>下一步：選狗狗夥伴 ▶</button></div>`;
  } else {
    const B = D.BREEDS[S.dog.breed];
    el.innerHTML = `<h3>選一隻永久夥伴</h3><p class="muted small">狗狗會一直跟著你：陪你上岸、幫你打怪、偶爾挖到寶。<b>記得常常摸摸牠</b>，你的情緒價值就靠牠了。</p>
      <div class="crow"><span>品種</span>${Object.entries(D.BREEDS).map(([id, b]) => `<button class="btn sm ${S.dog.breed === id ? 'on' : ''}" data-breed="${id}">${b.n}</button>`).join('')}</div>
      <div class="crow"><span>花色</span>${B.coats.map((c, i) => `<button class="btn sm ${S.dog.coat === i ? 'on' : ''}" data-coat="${i}"><i class="dot" style="background:${c.a}"></i>${c.n}</button>`).join('')}</div>
      <div class="crow"><span>名字</span><input id="dogName" class="text-input sm" maxlength="10" value="${esc(S.dog.name)}"></div>
      <div class="brow"><button class="btn" data-cback>◀ 上一步</button><button class="btn primary big" data-cgo>出發！▶</button></div>`;
  }
}
function creatorDone() {
  const S = St(), dn = cleanName(($('#dogName') || {}).value).slice(0, 10);
  S.dog.name = dn || D.DOG_NAMES[S.dog.breed];
  UI.step = null; $('#create').hidden = true; document.body.classList.remove('creating');
  document.body.classList.add('intro');
  gm().creatorFocus(null);
  story(D.STORY, D.STORY_TITLE, () => { S.created = true; document.body.classList.remove('intro'); gm().save(); UI.quest(); UI.refresh(); UI.toast(`🐱 船長：歡迎上船，${S.name}！`, 'good'); });
}
function story(pages, title, done) { UI.story = { pages, title, done, i: 0 }; storyPage(); }
function storyPage() {
  const s = UI.story, S = St(), last = s.i >= s.pages.length - 1, fill = t => esc(t).replace(/\{name\}/g, esc(S.name)).replace(/\{dog\}/g, esc(S.dog.name));
  modal(`<div class="story"><div class="pg">${s.i + 1} / ${s.pages.length}</div><p class="line">${fill(s.pages[s.i])}</p>
    ${last && s.title ? `<p class="punch">${fill(s.title)}</p>` : ''}${last && s.extra ? `<p class="muted small">${s.extra}</p>` : ''}
    <div class="brow">${last ? '' : '<button class="btn" data-storyskip>跳過</button>'}<button class="btn primary" data-storynext>${last ? (s.done ? '開始' : '關閉') : '下一頁 ▶'}</button></div></div>`, true);
}
function storyEnd() { const s = UI.story; UI.story = null; closeModal(); if (s && s.done) s.done(); }
UI.ending = function () {
  const S = St();
  story(D.ENDING, D.ENDING_TITLE, () => { UI.toast('🎉 自由模式：繼續探索、建設吧！', 'good'); UI.quest(); });
  if (S.lore.length >= D.LORE.length) UI.story.extra = D.ENDING_ALL;
  storyPage();
  gm().give({ metal: 200, wood: 200, can: 10 }); gm().addMood(100);
};
UI.lore = function (k, first) {
  const L = D.LORE[k];
  modal(`<div class="story"><h2>📜 ${L.t}</h2><p class="line">${esc(L.b)}</p><p class="muted small">隱藏故事 ${St().lore.length}/${D.LORE.length}${first ? '（第一次調查：情緒 +20、還有獎勵）' : ''}</p><div class="brow"><button class="btn primary" data-close>收好</button></div></div>`);
};
function journal() {
  const S = St();
  modal(`<h2>📖 隱藏故事 ${S.lore.length}/${D.LORE.length}</h2>${D.LORE.map((L, k) => S.lore.includes(k) ? `<details class="lore"><summary>${L.t}</summary><p>${esc(L.b).replace(/\n/g, '<br>')}</p></details>` : `<div class="lore lock">？？？（第 ${Math.floor(k / 2) + 1} 圈的某座廢墟）</div>`).join('')}
    <div class="brow"><button class="btn" data-set>◀ 設定</button><button class="btn primary" data-close>關閉</button></div>`);
}

// ---------------- 存檔匯出／匯入 ----------------
const PFX = 'MALDIVES-SAVE2:', PFXZ = 'MALDIVES-SAVE2Z:';
const toB64 = u8 => { let b = ''; for (let i = 0; i < u8.length; i += 0x8000) b += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const fromB64 = b => { b = b.replace(/-/g, '+').replace(/_/g, '/'); while (b.length % 4) b += '='; const r = atob(b), u = new Uint8Array(r.length); for (let i = 0; i < r.length; i++) u[i] = r.charCodeAt(i); return u; };
const pipe = async (u8, st) => new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(st)).arrayBuffer());
async function exportSave() {
  gm().save();
  const u8 = new TextEncoder().encode(JSON.stringify(St()));
  if (window.CompressionStream) { try { return PFXZ + toB64(await pipe(u8, new CompressionStream('gzip'))); } catch (e) { /* */ } }
  return PFX + toB64(u8);
}
async function parseSave(code) {
  try {
    code = String(code || '').replace(/\s+/g, ''); let u8;
    if (code.startsWith(PFXZ)) u8 = await pipe(fromB64(code.slice(PFXZ.length)), new DecompressionStream('gzip'));
    else if (code.startsWith(PFX)) u8 = fromB64(code.slice(PFX.length));
    else return null;
    const v = JSON.parse(new TextDecoder().decode(u8));
    return v && v.v === 2 && v.ship ? v : null;
  } catch (e) { return null; }
}
UI.exportSave = exportSave; UI.parseSave = parseSave;
async function saveDownload() {
  const code = await exportSave(), d = new Date(), p = n => String(n).padStart(2, '0');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([code], { type: 'text/plain' }));
  a.download = `maldives_save_${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}.txt`;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  UI.toast('存檔已下載', 'good');
}
async function saveCopy() {
  const code = await exportSave();
  try { await navigator.clipboard.writeText(code); UI.toast('存檔代碼已複製', 'good'); }
  catch (e) { modal(`<h2>📋 複製存檔</h2><p class="muted small">請長按全選、複製下面的代碼：</p><textarea class="text-input code" readonly onclick="this.select()">${code}</textarea><div class="brow"><button class="btn" data-set>◀ 設定</button><button class="btn primary" data-close>關閉</button></div>`); }
}
function importModal() {
  UI.pending = null;
  modal(`<h2>📥 匯入存檔</h2><p class="muted small">選存檔檔案，或貼上存檔代碼。匯入會覆蓋目前的進度。</p>
    <label class="btn filebtn">📂 選檔案<input type="file" data-savefile accept=".txt,text/plain" hidden></label>
    <textarea id="saveCode" class="text-input code" placeholder="MALDIVES-SAVE2Z:…" spellcheck="false" autocomplete="off"></textarea>
    <div class="brow"><button class="btn" data-set>◀ 設定</button><button class="btn primary" data-savepaste>讀取</button></div>`);
}
async function importCheck(code) {
  const v = await parseSave(code);
  if (!v) { UI.toast('看不懂這個存檔', 'bad'); return; }
  UI.pending = v;
  modal(`<h2>確定匯入？</h2><div class="sum"><span>名字</span><b>${esc(v.name || '—')}</b><span>天數</span><b>第 ${Math.floor((v.time || 0) / 1440) + 1} 天</b><span>圈數</span><b>第 ${v.ring || 1} 圈</b><span>隱藏故事</span><b>${(v.lore || []).length}/${D.LORE.length}</b></div>
    <p class="noc small">目前的進度會被覆蓋，沒辦法復原。</p><div class="brow"><button class="btn" data-saveimp>取消</button><button class="btn danger" data-saveok>確定匯入</button></div>`);
}

// ---------------- 設定 ----------------
function settingsModal() {
  const st = G.settings, S = St(), pix = G.R.pix;
  modal(`<h2>⚙ 設定</h2>
    <div class="sgroup"><div class="slabel">🎵 背景音樂</div>
      <div class="wrow"><label class="swl"><input type="checkbox" data-bgmon ${st.bgmOn !== false ? 'checked' : ''}> 開啟</label><span>🔊</span><input id="bgmVol" type="range" min="0" max="100" value="${st.bgmVol}" ${st.bgmOn === false ? 'disabled' : ''}><b id="bgmVolN">${st.bgmVol}</b></div>
      <p class="muted small">原創曲，全部用程式即時合成。${G.BGM && G.BGM.current() ? '♪ ' + (G.BGM.SONGS.find(s => s.id === G.BGM.current()) || {}).name : ''}</p></div>
    <div class="sgroup"><div class="slabel">👾 像素顆粒</div><div class="brow left">${[[1, '細緻'], [2, '標準'], [3, '粗'], [4, '超粗']].map(([v, n]) => `<button class="btn sm ${pix === v ? 'on' : ''}" data-pix="${v}">${n}</button>`).join('')}</div></div>
    <div class="sgroup"><div class="slabel">☕ 支持作者</div><p class="muted small">喜歡這款遊戲的話，可以請作者喝杯咖啡 🙏</p>
      <a class="btn donate" href="${D.DONATE_URL}" target="_blank" rel="noopener noreferrer">💖 抖內作者（PayPal）</a></div>
    <div class="sgroup"><div class="slabel">💾 存檔</div><p class="muted small">遊戲會自動存在這台裝置。換手機／電腦時，先匯出再到新裝置匯入。</p>
      <div class="brow left"><button class="btn primary" data-savedl>⬇ 下載存檔</button><button class="btn" data-savecopy>📋 複製代碼</button><button class="btn" data-saveimp>📥 匯入</button></div></div>
    <div class="sgroup"><div class="slabel">📖 故事</div><div class="brow left"><button class="btn" data-replay>重看開場</button><button class="btn" data-journal>隱藏故事 ${S.lore.length}/${D.LORE.length}</button></div></div>
    <div class="sgroup"><div class="slabel">🔮 神秘模式</div><div class="wrow"><input id="secretCode" class="text-input sm" type="password" autocomplete="off" placeholder="輸入神秘代碼"><button class="btn primary" data-secret>確定</button></div></div>
    <div class="sgroup"><div class="slabel">🗑 重新開始</div><button class="btn danger" data-reset>清除進度，重新開始</button></div>
    <div class="sgroup"><div class="slabel">📄 關於</div><p class="muted small">原創遊戲。人物沿用作者「天空裂洞物語」的人物模組；3D 模型由程式方塊拼成、音樂為程式即時合成，皆可商用。使用 three.js（MIT 授權）。</p></div>
    <div class="brow"><button class="btn primary" data-close>關閉</button></div>`);
}

// ---------------- 刷新 ----------------
UI.refresh = function () { if (!St()) return; actions(); renderSheet(true); if (!$('#menu').hidden) renderMenu(); if (!St().created) return; hud(); UI.quest(); };
UI.slow = function () { hud(); actions(); renderSheet(false); if (!G.RT.fish) UI.fishUI(null); };

// ---------------- 事件 ----------------
document.addEventListener('click', e => {
  const b = e.target.closest('button, a.btn'); if (!b) { if (e.target.id === 'modal' && !UI.modalLock) closeModal(); return; }
  const d = b.dataset, S = St();
  if (b.id === 'pname') { modal(`<h2>☕ 支持作者</h2><p>嗨 ${esc(S.name)}！喜歡這款遊戲的話，可以請作者喝杯咖啡 🙏</p><div class="brow"><a class="btn donate" href="${D.DONATE_URL}" target="_blank" rel="noopener noreferrer">💖 抖內作者（PayPal）</a><button class="btn" data-close>關閉</button></div>`); return; }
  if (b.id === 'btnSet') { settingsModal(); return; }
  if (b.id === 'btnMap') { mapModal(); return; }
  if ('close' in d) { closeModal(); return; }
  if ('set' in d) { settingsModal(); return; }
  if ('namego' in d) { submitName(); return; }
  if ('storynext' in d) { if (UI.story.i >= UI.story.pages.length - 1) storyEnd(); else { UI.story.i++; storyPage(); } return; }
  if ('storyskip' in d) { UI.story.i = UI.story.pages.length - 1; storyPage(); return; }
  // 開場
  if (d.gender) { S.look.gender = d.gender; gm().rebuildPerson(); creator('char'); return; }
  if (d.hs) { S.look.hairStyle = d.hs; gm().rebuildPerson(); creator('char'); return; }
  if (d.look && d.v) { S.look[d.look] = d.v; gm().rebuildPerson(); creator('char'); return; }
  if ('hw' in d) { Object.keys(S.own).filter(k => k.startsWith('hw_')).forEach(k => { delete S.own[k]; }); if (d.hw) { S.own['hw_' + d.hw] = 1; S.gear.head = 'hw_' + d.hw; } else S.gear.head = null; gm().rebuildPerson(); creator('char'); return; }
  if ('cnext' in d) { creator('dog'); return; }
  if ('cback' in d) { creator('char'); return; }
  if (d.breed) { const old = S.dog.breed, inp = $('#dogName'); if (inp && (inp.value === D.DOG_NAMES[old] || !inp.value)) S.dog.name = D.DOG_NAMES[d.breed]; else if (inp) S.dog.name = inp.value; S.dog.breed = d.breed; S.dog.coat = 0; gm().rebuildDog(); creator('dog'); return; }
  if (d.coat) { const inp = $('#dogName'); if (inp) S.dog.name = inp.value; S.dog.coat = +d.coat; gm().rebuildDog(); creator('dog'); return; }
  if ('cgo' in d) { creatorDone(); return; }
  if (d.pix) { G.settings.pix = +d.pix; saveSettings(); G.R.setPix(+d.pix); settingsModal(); return; }
  // 設定（開場時也能用）
  if ('savedl' in d) { saveDownload(); return; }
  if ('savecopy' in d) { saveCopy(); return; }
  if ('saveimp' in d) { importModal(); return; }
  if ('savepaste' in d) { importCheck(($('#saveCode') || {}).value); return; }
  if ('saveok' in d) { if (UI.pending) gm().importSave(UI.pending); return; }
  if ('replay' in d) { story(D.STORY, D.STORY_TITLE, null); return; }
  if ('journal' in d) { journal(); return; }
  if ('secret' in d) {
    const inp = $('#secretCode'), code = inp ? inp.value.trim() : '';
    if (code === D.SECRET_CODE) {
      Object.keys(D.ITEMS).forEach(k => { S.inv[k] = 9999; });
      S.hp = gm().maxHp(); S.sup = 100; S.mood = 100; S.ship.hp = gm().boatMax();
      UI.toast('🔮 神秘的力量……全部資源 9999、生命／水食物／情緒全滿！', 'good'); if (inp) inp.value = ''; gm().save(); hud();
    } else UI.toast('什麼事都沒發生……', 'bad');
    return;
  }
  if ('reset' in d) { if (b.classList.contains('arm')) gm().reset(); else { b.classList.add('arm'); b.textContent = '真的要清除？再按一次'; } return; }
  // 遊戲
  if (!S.created) return;
  if ('land' in d) { gm().land(); return; }
  if ('board' in d) { G.RT.p.act = { kind: 'boat' }; G.R.selTarget = null; UI.sheet(null); return; }
  if ('stop' in d) { G.RT.boat.dest = null; UI.refresh(); return; }
  if ('fish' in d) { gm().fishStart(); return; }
  if ('reel' in d) { gm().reel(); return; }
  if ('fishstop' in d) { gm().stopFish(); return; }
  if ('pet' in d) { gm().pet(); return; }
  if ('flag' in d) { gm().plantFlag(); return; }
  if ('ruin' in d) { G.RT.p.act = { kind: 'ruin' }; return; }
  if (d.sheet) { UI.sheet(UI.sheetK === d.sheet ? null : d.sheet); return; }
  if ('closesheet' in d) { UI.sheet(null); return; }
  if (d.menu) { UI.sheet(null); UI.openMenu(d.menu); return; }
  if ('closemenu' in d) { closeMenu(); return; }
  if (d.msel) { UI.sel[UI.menu] = d.msel; renderMenu(); return; }
  if (d.eat) { gm().eat(d.eat); hud(); if (UI.menu) renderMenu(); return; }
  if ('eatbest' in d) { gm().eatBest(); hud(); return; }
  if ('petbar' in d) { gm().pet(); return; }
  if (d.equip) { gm().equip(d.equip, d.id); renderMenu(); return; }
  if (d.crafte) { gm().craftEquip(d.crafte); renderMenu(); return; }
  if (d.craftx) { gm().craftExtra(d.craftx); renderMenu(); return; }
  if ('dieselcraft' in d) { gm().craftDiesel(); if (UI.menu) renderMenu(); if (!$('#modal').hidden && $('.fuelbox')) UI.fuel(true); return; }
  if ('usediesel' in d) { closeModal(); gm().useDiesel(); return; }
  if (d.shipup) { gm().shipUp(d.shipup); renderMenu(); return; }
  if (d.shiplook) { gm().shipLook(d.shiplook, +d.i); renderMenu(); return; }
  if (d.build) { UI.sheet(null); gm().placeStart(d.build); return; }
  if ('placeok' in d) { gm().placeOk(); return; }
  if ('placeno' in d) { gm().placeCancel(); return; }
  if (d.bact) { const bi = +UI.sheetK.slice(4); gm().B_ACT[d.bact](bi, d.arg); gm().save(); renderSheet(true); return; }
  if ('tuthide' in d) { S.tutHide = true; UI.quest(); return; }
  if ('tutshow' in d) { S.tutHide = false; UI.quest(); return; }
  if (d.tp) { closeModal(); gm().teleport(+d.tp); return; }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.id === 'nameInput') submitName();
  if (e.key === 'Enter' && e.target.id === 'secretCode') { const b = document.querySelector('[data-secret]'); if (b) b.click(); }
  if (e.key === ' ' && G.RT.fish && !/INPUT|TEXTAREA/.test(e.target.tagName)) { e.preventDefault(); gm().reel(); }
  if (e.key === 'Escape' && !$('#menu').hidden) closeMenu();
});
document.addEventListener('input', e => {
  if (e.target.id === 'nameInput') { const w = nameW(cleanName(e.target.value)), c = $('#nameCount'); if (c) { c.textContent = `${w}/${NAME_MAX}`; c.classList.toggle('noc', w > NAME_MAX); } }
  if (e.target.id === 'bgmVol') { G.settings.bgmVol = +e.target.value; saveSettings(); $('#bgmVolN').textContent = e.target.value; if (G.BGM) G.BGM.update(); }
});
document.addEventListener('change', async e => {
  const d = e.target.dataset || {};
  if ('bgmon' in d) { G.settings.bgmOn = e.target.checked; saveSettings(); const v = $('#bgmVol'); if (v) v.disabled = !e.target.checked; if (G.BGM) G.BGM.update(); }
  if ('savefile' in d && e.target.files[0]) importCheck(await e.target.files[0].text());
});

// ---------------- 開始 ----------------
UI.init = function () {
  gm().init();
  if (G.BGM) G.BGM.init();
  const S = St();
  if (!S.created) { if (S.name) creator('char'); else askName(); }
  else { document.body.classList.remove('creating'); UI.quest(); UI.toast(`歡迎回來，${S.name}！`, 'good'); }
  UI.refresh();
};
window.addEventListener('DOMContentLoaded', UI.init);
})();
