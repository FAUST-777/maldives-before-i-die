// 介面：抬頭顯示、動作按鈕、面板（背包／打造／建造／建築）、地圖、設定、存檔、開場（取名→紙娃娃→選狗→劇情）
window.G = window.G || {};
(function () {
const G = window.G, D = G.D, W = G.W;
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const UI = G.UI = { step: null, sheetK: null };
const gm = () => G.game, St = () => G.game.S;

// ---------------- 設定（跟存檔分開）----------------
const SET_KEY = 'maldives-settings';
G.settings = { bgmOn: true, bgmVol: 50 };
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
UI.busy = () => !$('#modal').hidden;
const costHtml = cost => Object.entries(cost || {}).map(([k, n]) => { const h = St().inv[k] || 0; return `<span class="${h >= n ? 'ok' : 'no'}">${D.ITEMS[k].i}${D.ITEMS[k].n} ${h}/${n}</span>`; }).join(' ');
const fmtT = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

// ---------------- 抬頭顯示 ----------------
function hud() {
  const S = St(), mh = gm().maxHp(), h = gm().hour(), day = Math.floor(S.time / 1440) + 1, w = D.WEATHER[S.weather.k];
  const set = (sel, v, max, txt) => { const el = $(sel); el.querySelector('i').style.width = Math.max(0, Math.min(100, v / max * 100)) + '%'; el.querySelector('span').textContent = txt; el.classList.toggle('low', v / max < 0.25); };
  set('#bHp', S.hp, mh, `❤ ${Math.ceil(S.hp)}/${mh}`);
  set('#bFood', S.food, 100, `🍖 ${Math.ceil(S.food)}`);
  set('#bWater', S.water, 100, `💧 ${Math.ceil(S.water)}`);
  set('#bBoat', S.boat.hp, gm().boatMax(), `⛵ ${Math.ceil(S.boat.hp)}/${gm().boatMax()}`);
  $('#clock').textContent = `第 ${day} 天 ${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor(h % 1 * 60)).padStart(2, '0')} ${gm().isNight() ? '🌙' : w.i}${w.n}`;
  const pn = $('#pname'); if (pn.textContent !== S.name) pn.textContent = S.name;
  // 指南針：馬爾地夫方向
  const b = S.land != null ? { x: G.RT.p.x, z: G.RT.p.z } : S.boat, dx = W.MAL.x - b.x, dz = W.MAL.z - b.z, d = Math.hypot(dx, dz);
  const ang = Math.atan2(dx, -dz) - (-G.R.cam.yaw + Math.PI);   // 相對鏡頭方向
  $('#compass').innerHTML = S.done ? '🏝 馬爾地夫 ✔' : `<b style="transform:rotate(${ang}rad)">➤</b> 馬爾地夫 ${d > 1000 ? (d / 1000).toFixed(1) + ' km' : Math.round(d) + ' m'}`;
  minimap();
}
function minimap() {
  const cv = $('#mini'), dpr = Math.min(2, window.devicePixelRatio || 1), sz = cv.clientWidth || 110;
  if (cv.width !== sz * dpr) { cv.width = cv.height = sz * dpr; }
  const cx = cv.getContext('2d'), S = St(), b = S.land != null ? { x: G.RT.p.x, z: G.RT.p.z } : S.boat, sc = sz / 2 / 520;
  cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, sz, sz);
  cx.save(); cx.beginPath(); cx.arc(sz / 2, sz / 2, sz / 2 - 1, 0, Math.PI * 2); cx.clip();
  cx.fillStyle = 'rgba(10,50,90,.75)'; cx.fillRect(0, 0, sz, sz);
  const P = (x, z) => [sz / 2 + (x - b.x) * sc, sz / 2 + (z - b.z) * sc];
  W.islands.forEach(isl => {
    if (!S.seen.includes(isl.id) && Math.hypot(isl.x - b.x, isl.z - b.z) > 300) return;
    const [x, y] = P(isl.x, isl.z); if (x < -20 || y < -20 || x > sz + 20 || y > sz + 20) return;
    cx.fillStyle = isl.type === 'maldives' ? '#7cf0d0' : S.seen.includes(isl.id) ? '#e8d8a0' : 'rgba(232,216,160,.45)';
    cx.beginPath(); cx.arc(x, y, Math.max(2.5, isl.r * sc), 0, Math.PI * 2); cx.fill();
    const st = S.isl[isl.id];
    if (st && st.flag) { cx.fillStyle = '#ff4d4d'; cx.fillRect(x - 1, y - 7, 2, 7); cx.fillRect(x, y - 7, 5, 3); }
    if (isl.ruin && !(st && st.lore) && S.seen.includes(isl.id)) { cx.fillStyle = '#ffde59'; cx.font = 'bold 10px sans-serif'; cx.fillText('!', x + 3, y + 3); }
  });
  G.RT.sea.forEach(m => { const [x, y] = P(m.x, m.z); cx.fillStyle = '#ff5050'; cx.beginPath(); cx.arc(x, y, 2.5, 0, 7); cx.fill(); });
  if (G.RT.boat.dest && S.land == null) { const [x, y] = P(G.RT.boat.dest.x, G.RT.boat.dest.z); cx.strokeStyle = '#ffde59'; cx.setLineDash([3, 3]); cx.beginPath(); cx.moveTo(sz / 2, sz / 2); cx.lineTo(x, y); cx.stroke(); cx.setLineDash([]); }
  cx.restore();
  cx.save(); cx.translate(sz / 2, sz / 2); cx.rotate(-S.boat.yaw); cx.fillStyle = '#fff';
  cx.beginPath(); cx.moveTo(0, -7); cx.lineTo(5, 6); cx.lineTo(0, 3); cx.lineTo(-5, 6); cx.closePath(); cx.fill(); cx.restore();
  cx.fillStyle = '#fff'; cx.font = 'bold 11px sans-serif'; cx.textAlign = 'center'; cx.fillText('N', sz / 2, 11);
}

// ---------------- 動作按鈕 ----------------
let actSig = '';
function actions() {
  const S = St(), RT = G.RT, el = $('#actions');
  let h = '';
  if (!S.created || RT.fish || RT.place) h = '';
  else if (S.land == null) {
    const isl = gm().canLand();
    h = `${isl ? `<button class="abtn hot" data-land><b>🏝</b>上岸</button>` : ''}
      ${RT.boat.dest ? `<button class="abtn" data-stop><b>⏹</b>停船</button>` : `<button class="abtn" data-fish><b>🎣</b>釣魚</button>`}
      <button class="abtn" data-sheet="craft"><b>🔨</b>打造</button><button class="abtn" data-sheet="bag"><b>🎒</b>背包</button>`;
  } else {
    const st = gm().islS(S.land), ruin = gm().nearRuin();
    h = `<button class="abtn" data-sheet="build"><b>🏗</b>建造</button>
      ${st.flag ? '' : `<button class="abtn hot" data-flag><b>🚩</b>插旗</button>`}
      ${ruin ? `<button class="abtn ${st.lore ? '' : 'hot'}" data-ruin><b>🔍</b>調查</button>` : ''}
      <button class="abtn" data-sheet="bag"><b>🎒</b>背包</button><button class="abtn" data-board><b>⛵</b>回船</button>`;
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
  el.innerHTML = `<div>${B.i} ${B.n}：點地面換位置　<b class="${p.ok === 'ok' ? 'okc' : 'noc'}">${p.ok === 'ok' ? '✔ 可以蓋' : '✖ ' + p.ok}</b></div>
    <div class="brow"><button class="btn good" data-placeok ${p.ok === 'ok' ? '' : 'disabled'}>建造</button><button class="btn" data-placeno>取消</button></div>`;
};

// ---------------- 船長任務 ----------------
UI.quest = function () {
  const S = St(), el = $('#quest');
  if (!S.created) { el.hidden = true; return; }
  if (S.tutHide) { el.hidden = false; el.className = 'mini'; el.innerHTML = `<button data-tutshow>🐱</button>`; return; }
  el.className = '';
  const tt = D.TUT[S.tut];
  const body = S.done ? `🎉 你到達了馬爾地夫！現在是自由探索：繼續蓋島、找齊隱藏故事（${S.lore.length}/${D.LORE.length}）、打海怪吧。` : `${esc(tt.t).replace(/\n/g, '<br>')}<div class="goal">目標：${tt.goal}</div>`;
  el.hidden = false;
  el.innerHTML = `<div class="cat">🐱<small>船長</small></div><div class="qt">${body}</div><button class="qx" data-tuthide>✕</button>`;
};

// ---------------- 面板 ----------------
UI.sheet = function (k) {
  UI.sheetK = k; $('#sheet').hidden = !k;
  if (k) renderSheet(true);
};
let sheetSig = '';
function renderSheet(force) {
  const k = UI.sheetK; if (!k) return;
  const S = St(); let title = '', h = '';
  if (k === 'bag') {
    title = '🎒 背包';
    const items = Object.keys(D.ITEMS).filter(id => S.inv[id] > 0);
    const food = items.filter(id => D.ITEMS[id].food || D.ITEMS[id].water || D.ITEMS[id].heal), rest = items.filter(id => !food.includes(id));
    h = `<div class="sec">可以吃喝／使用</div><div class="grid">${food.map(id => { const it = D.ITEMS[id]; return `<button class="slot use" data-eat="${id}"><b>${it.i}</b><span>${it.n}</span><em>×${S.inv[id]}</em><small>${[it.food ? '🍖' + it.food : '', it.water ? '💧' + it.water : '', it.heal ? '❤' + it.heal : ''].join(' ')}</small></button>`; }).join('') || '<p class="muted">沒有吃的</p>'}</div>
      <div class="sec">材料</div><div class="grid">${rest.map(id => { const it = D.ITEMS[id]; return `<div class="slot"><b>${it.i}</b><span>${it.n}</span><em>×${S.inv[id]}</em></div>`; }).join('') || '<p class="muted">空空的</p>'}</div>
      <div class="sec">裝備</div><p class="muted">武器：${S.gear.weapon ? D.craft(S.gear.weapon).n : '空手（攻擊 5）'}　防具：${S.gear.armor ? D.craft(S.gear.armor).n : '無'}　釣竿：${S.gear.rod ? '好釣竿' : '普通釣竿'}</p>`;
  } else if (k === 'craft') {
    title = '🔨 船上工作台';
    const b = S.boat, HU = D.HULL[b.hull - 1], EN = D.ENGINE[b.engine - 1];
    h = `<div class="boatinfo">⛵ ${HU.n}（耐久 ${Math.ceil(b.hp)}/${HU.hp}）・${EN.n}（速度 ${EN.speed}）<br><small class="muted">船身、引擎要在島上的「⚓ 船塢」改造</small></div>
      <div class="card"><div class="ic">🔧</div><div class="tx"><b>修船</b><div class="muted small">耐久 +60</div><div class="cost">${costHtml({ wood: 5 })}</div></div><button class="btn" data-repair ${b.hp >= HU.hp || !gm().has({ wood: 5 }) ? 'disabled' : ''}>修理</button></div>`;
    Object.keys(D.CRAFT_CAT).forEach(cat => {
      h += `<div class="sec">${D.CRAFT_CAT[cat]}</div>`;
      D.CRAFT.filter(c => c.cat === cat).forEach(c => {
        const made = cat === 'boat' ? S.boat.weap[c.id] : S.made[c.id], on = S.gear.weapon === c.id || S.gear.armor === c.id || (c.id === 'goodrod' && S.gear.rod);
        let btn;
        if (cat === 'boat' && made) btn = '<button class="btn" disabled>已安裝</button>';
        else if (made && cat !== 'use') btn = cat === 'tool' ? '<button class="btn" disabled>使用中</button>' : `<button class="btn ${on ? 'good' : ''}" data-craft="${c.id}">${on ? '✔ 裝備中' : '裝備'}</button>`;
        else btn = `<button class="btn primary" data-craft="${c.id}" ${gm().has(c.cost) ? '' : 'disabled'}>打造</button>`;
        h += `<div class="card"><div class="ic">${c.i}</div><div class="tx"><b>${c.n}</b><div class="muted small">${c.desc}</div>${made && cat !== 'use' ? '' : `<div class="cost">${costHtml(c.cost)}</div>`}</div>${btn}</div>`;
      });
    });
  } else if (k === 'build') {
    title = '🏗 建造';
    h = `<p class="muted small">選一個建築，再點島上的地面決定位置。</p>` + D.BUILD_ORDER.map(t => { const B = D.BUILD[t]; return `<div class="card"><div class="ic">${B.i}</div><div class="tx"><b>${B.n}</b><div class="muted small">${B.desc}</div><div class="cost">${costHtml(B.cost)}</div></div><button class="btn primary" data-build="${t}" ${gm().has(B.cost) ? '' : 'disabled'}>選位置</button></div>`; }).join('');
  } else if (k.startsWith('bld:')) {
    const bi = +k.slice(4), b = S.land != null && gm().islS(S.land).b[bi];
    if (!b) { UI.sheet(null); return; }
    const B = D.BUILD[b.t]; title = `${B.i} ${B.n}`;
    if (b.t === 'filter') { const n = gm().filterCount(b); h = `<p>儲水：<b>${n}/${D.FILTER.cap}</b> 瓶${S.weather.k === 'rain' ? '（下雨中，兩倍快 🌧）' : ''}</p><div class="brow"><button class="btn primary big" data-bact="collect" ${n ? '' : 'disabled'}>💧 拿 ${n} 瓶淡水</button></div>`; }
    if (b.t === 'farm') {
      if (!b.crop) h = `<p>空的田地，要種什麼？</p>` + Object.entries(D.CROPS).map(([id, C]) => `<div class="card"><div class="ic">${D.ITEMS[id].i}</div><div class="tx"><b>${C.n}</b><div class="muted small">約 ${Math.round(C.grow / 60 * 10) / 10} 分鐘成熟（下雨長比較快）・種子 ×${S.inv[C.seed] || 0}</div></div><button class="btn primary" data-bact="plant" data-arg="${id}" ${S.inv[C.seed] > 0 ? '' : 'disabled'}>種下</button></div>`).join('');
      else { const st = gm().cropStage(b), C = D.CROPS[b.crop]; h = `<p>${D.ITEMS[b.crop].i} ${C.n}：${st >= 1 ? '<b class="okc">成熟了！</b>' : `成長中 ${Math.floor(st * 100)}%（還要約 ${fmtT((1 - st) * C.grow * 1000)}）`}</p><div class="pbar"><i style="width:${st * 100}%"></i></div><div class="brow"><button class="btn good big" data-bact="harvest" ${st >= 1 ? '' : 'disabled'}>🧺 收成</button></div>`; }
    }
    if (b.t === 'coop' || b.t === 'pond') {
      const e = gm().animals(b), egg = D.ITEMS[B.egg];
      h = `<p>${B.i} ×<b>${b.n}</b>（最多 ${D.ANIMAL.max}）・${egg.i}${egg.n} <b>${e}/${D.ANIMAL.eggCap}</b></p><p class="muted small">兩隻以上會慢慢繁殖。</p>
        <div class="brow"><button class="btn primary" data-bact="eggs" ${e ? '' : 'disabled'}>撿蛋</button><button class="btn" data-bact="addPet" ${b.n < D.ANIMAL.max && gm().has(D.ANIMAL.addCost) ? '' : 'disabled'}>抓一隻來養（🌿5）</button><button class="btn danger" data-bact="kill" ${b.n ? '' : 'disabled'}>宰一隻（🍖+2）</button></div>`;
    }
    if (b.t === 'house') h = `<p>生命 ${Math.ceil(S.hp)}/${gm().maxHp()}</p><p class="muted small">${gm().isNight() ? '現在是晚上，可以一覺睡到天亮（會消耗一點飽食、水分）。' : '休息一下就能回滿生命。'}</p><div class="brow"><button class="btn primary big" data-bact="rest">${gm().isNight() ? '😴 睡到天亮' : '😌 休息'}</button></div>`;
    if (b.t === 'dock') {
      const bt = S.boat, nh = D.HULL[bt.hull], ne = D.ENGINE[bt.engine];
      h = `<div class="boatinfo">⛵ ${D.HULL[bt.hull - 1].n}（耐久 ${Math.ceil(bt.hp)}/${gm().boatMax()}）・${D.ENGINE[bt.engine - 1].n}（速度 ${D.ENGINE[bt.engine - 1].speed}）</div>
        <div class="card"><div class="ic">🔧</div><div class="tx"><b>免費修船</b></div><button class="btn" data-bact="fix" ${bt.hp >= gm().boatMax() ? 'disabled' : ''}>修好</button></div>
        <div class="card"><div class="ic">🛡</div><div class="tx"><b>船身 Lv${bt.hull + 1}${nh ? '：' + nh.n : ''}</b><div class="muted small">${nh ? `耐久 ${nh.hp}${nh.storm ? '・<b>可以穿過暴風帶</b>' : ''}` : '已經是最高級'}</div>${nh ? `<div class="cost">${costHtml(nh.cost)}</div>` : ''}</div>${nh ? `<button class="btn primary" data-bact="hull" ${gm().has(nh.cost) ? '' : 'disabled'}>改造</button>` : ''}</div>
        <div class="card"><div class="ic">⚙</div><div class="tx"><b>引擎 Lv${bt.engine + 1}${ne ? '：' + ne.n : ''}</b><div class="muted small">${ne ? `速度 ${ne.speed}` : '已經是最高級'}</div>${ne ? `<div class="cost">${costHtml(ne.cost)}</div>` : ''}</div>${ne ? `<button class="btn primary" data-bact="engine" ${gm().has(ne.cost) ? '' : 'disabled'}>改造</button>` : ''}</div>`;
    }
  }
  const sig = title + h;
  if (!force && sig === sheetSig) return;
  sheetSig = sig;
  $('#sheetTitle').textContent = title;
  const body = $('#sheetBody'), top = body.scrollTop; body.innerHTML = h; body.scrollTop = top;
}

// ---------------- 地圖（傳送）----------------
const MAPB = { x0: -1750, x1: 1750, z0: -3500, z1: 800 };
function mapModal() {
  const S = St(), flags = Object.keys(S.isl).filter(id => S.isl[id].flag).map(Number);
  modal(`<h2>🗺 地圖</h2><p class="muted small">${S.land == null ? '點地圖上的位置，船就會開過去。' : '在島上不能開船；可以用旗子傳送。'}</p>
    <canvas id="bigmap"></canvas>
    <div class="sec">🚩 插過旗的島（點了直接傳送）</div>
    <div class="flags">${flags.length ? flags.map(id => { const isl = W.islands[id]; return `<button class="btn" data-tp="${id}">${isl.starter ? '新手島' : isl.type === 'maldives' ? '馬爾地夫' : `島 #${id}`}・Lv${isl.lv}${S.isl[id].b.length ? `・🏠${S.isl[id].b.length}` : ''}</button>`; }).join('') : '<p class="muted small">還沒有插旗。上岸後按「🚩 插旗」（免費）。</p>'}</div>
    <div class="brow"><button class="btn primary" data-close>關閉</button></div>`);
  drawMap();
}
function drawMap() {
  const cv = $('#bigmap'); if (!cv) return;
  const S = St(), w = cv.clientWidth, h = Math.round(w * (MAPB.z1 - MAPB.z0) / (MAPB.x1 - MAPB.x0)), dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.style.height = h + 'px'; cv.width = w * dpr; cv.height = h * dpr;
  const cx = cv.getContext('2d'); cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const sc = w / (MAPB.x1 - MAPB.x0), P = (x, z) => [(x - MAPB.x0) * sc, (z - MAPB.z0) * sc];
  cx.fillStyle = '#0f4c75'; cx.fillRect(0, 0, w, h);
  const [mx, mz] = P(W.MAL.x, W.MAL.z);
  cx.strokeStyle = 'rgba(200,200,220,.6)'; cx.setLineDash([4, 4]); cx.beginPath(); cx.arc(mx, mz, W.STORM_R * sc, 0, 7); cx.stroke(); cx.setLineDash([]);
  W.islands.forEach(isl => {
    const seen = S.seen.includes(isl.id); if (!seen && !isl.goal) return;
    const [x, y] = P(isl.x, isl.z);
    cx.fillStyle = isl.type === 'maldives' ? '#7cf0d0' : '#e8d8a0'; cx.beginPath(); cx.arc(x, y, Math.max(2.5, isl.r * sc), 0, 7); cx.fill();
    const st = S.isl[isl.id]; if (st && st.flag) { cx.fillStyle = '#ff4d4d'; cx.fillRect(x - 1, y - 9, 2, 9); cx.fillRect(x, y - 9, 6, 4); }
    if (isl.ruin && seen && !(st && st.lore)) { cx.fillStyle = '#ffde59'; cx.font = 'bold 11px sans-serif'; cx.fillText('!', x + 4, y + 4); }
  });
  cx.fillStyle = '#fff'; cx.font = 'bold 12px sans-serif'; cx.textAlign = 'center'; cx.fillText(S.seen.includes(W.MAL_ID) ? '馬爾地夫' : '馬爾地夫？', mx, mz - W.STORM_R * sc - 6);
  const b = S.land != null ? { x: G.RT.p.x, z: G.RT.p.z } : S.boat, [bx, bz] = P(b.x, b.z);
  cx.save(); cx.translate(bx, bz); cx.rotate(-S.boat.yaw); cx.fillStyle = '#ffde59'; cx.beginPath(); cx.moveTo(0, -8); cx.lineTo(6, 7); cx.lineTo(-6, 7); cx.closePath(); cx.fill(); cx.restore();
  cx.fillStyle = 'rgba(255,255,255,.8)'; cx.font = '11px sans-serif'; cx.textAlign = 'left'; cx.fillText('N ↑', 6, 14);
  cv.onclick = e => {
    if (St().land != null) { UI.toast('在島上不能開船'); return; }
    const r = cv.getBoundingClientRect(), x = MAPB.x0 + (e.clientX - r.left) / sc, z = MAPB.z0 + (e.clientY - r.top) / sc;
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
  UI.step = step; document.body.classList.add('creating');
  const S = St(), L = D.LOOK, el = $('#create'); el.hidden = false;
  const sw = (k, list) => list.map((c, i) => `<button class="sw ${S.look[k] === i ? 'on' : ''}" style="background:${c}" data-look="${k}:${i}"></button>`).join('');
  if (step === 'char') {
    el.innerHTML = `<h3>${esc(S.name)}，選擇你的樣子</h3>
      <div class="crow"><span>性別</span><button class="btn ${S.gender === 'm' ? 'on' : ''}" data-gender="m">👦 男生</button><button class="btn ${S.gender === 'f' ? 'on' : ''}" data-gender="f">👧 女生</button></div>
      <div class="crow"><span>膚色</span>${sw('skin', L.skin)}</div>
      <div class="crow"><span>髮型</span>${L.hair.map((n, i) => `<button class="btn sm ${S.look.hair === i ? 'on' : ''}" data-look="hair:${i}">${n}</button>`).join('')}</div>
      <div class="crow"><span>髮色</span>${sw('hairCol', L.hairCol)}</div>
      <div class="crow"><span>上衣</span>${sw('shirt', L.shirt)}</div>
      <div class="crow"><span>${S.gender === 'f' ? '裙子' : '褲子'}</span>${sw('pants', L.pants)}</div>
      <div class="brow"><button class="btn primary big" data-cnext>下一步：選狗狗夥伴 ▶</button></div>`;
  } else {
    const B = D.BREEDS[S.dog.breed];
    el.innerHTML = `<h3>選一隻永久夥伴</h3><p class="muted small">狗狗會一直跟著你：陪你上岸、幫你打怪、偶爾挖到寶。</p>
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
  Object.assign(G.R.cam, { dist: 30, pitch: 0.62, yaw: 0.5 });
  story(D.STORY, D.STORY_TITLE, () => { S.created = true; document.body.classList.remove('intro'); gm().save(); UI.quest(); UI.refresh(); UI.toast(`🐱 船長：歡迎上船，${S.name}！`, 'good'); });
}
function story(pages, title, done) {
  UI.story = { pages, title, done, i: 0 };
  storyPage();
}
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
  gm().give({ scrap: 50, powder: 20, can: 10 });
};
UI.lore = function (k, first) {
  const L = D.LORE[k];
  modal(`<div class="story"><h2>📜 ${L.t}</h2><p class="line">${esc(L.b)}</p><p class="muted small">隱藏故事 ${St().lore.length}/${D.LORE.length}${first ? '（第一次調查有獎勵）' : ''}</p><div class="brow"><button class="btn primary" data-close>收好</button></div></div>`);
};
function journal() {
  const S = St();
  modal(`<h2>📖 隱藏故事 ${S.lore.length}/${D.LORE.length}</h2>${D.LORE.map((L, k) => S.lore.includes(k) ? `<details class="lore"><summary>${L.t}</summary><p>${esc(L.b).replace(/\n/g, '<br>')}</p></details>` : `<div class="lore lock">？？？（還沒找到的廢墟）</div>`).join('')}
    <div class="brow"><button class="btn" data-set>◀ 設定</button><button class="btn primary" data-close>關閉</button></div>`);
}

// ---------------- 存檔匯出／匯入 ----------------
const PFX = 'MALDIVES-SAVE1:', PFXZ = 'MALDIVES-SAVE1Z:';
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
    return v && v.v === 1 && v.boat ? v : null;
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
    <textarea id="saveCode" class="text-input code" placeholder="MALDIVES-SAVE1Z:…" spellcheck="false" autocomplete="off"></textarea>
    <div class="brow"><button class="btn" data-set>◀ 設定</button><button class="btn primary" data-savepaste>讀取</button></div>`);
}
async function importCheck(code) {
  const v = await parseSave(code);
  if (!v) { UI.toast('看不懂這個存檔', 'bad'); return; }
  UI.pending = v;
  modal(`<h2>確定匯入？</h2><div class="sum"><span>名字</span><b>${esc(v.name || '—')}</b><span>天數</span><b>第 ${Math.floor((v.time || 0) / 1440) + 1} 天</b><span>插旗</span><b>${Object.values(v.isl || {}).filter(i => i.flag).length} 座島</b><span>隱藏故事</span><b>${(v.lore || []).length}/${D.LORE.length}</b></div>
    <p class="noc small">目前的進度會被覆蓋，沒辦法復原。</p><div class="brow"><button class="btn" data-saveimp>取消</button><button class="btn danger" data-saveok>確定匯入</button></div>`);
}

// ---------------- 設定 ----------------
function settingsModal() {
  const st = G.settings, S = St();
  modal(`<h2>⚙ 設定</h2>
    <div class="sgroup"><div class="slabel">🎵 背景音樂</div>
      <div class="wrow"><label class="swl"><input type="checkbox" data-bgmon ${st.bgmOn !== false ? 'checked' : ''}> 開啟</label><span>🔊</span><input id="bgmVol" type="range" min="0" max="100" value="${st.bgmVol}" ${st.bgmOn === false ? 'disabled' : ''}><b id="bgmVolN">${st.bgmVol}</b></div>
      <p class="muted small">原創曲，全部用程式即時合成。${G.BGM && G.BGM.current() ? '♪ ' + (G.BGM.SONGS.find(s => s.id === G.BGM.current()) || {}).name : ''}</p></div>
    <div class="sgroup"><div class="slabel">☕ 支持作者</div><p class="muted small">喜歡這款遊戲的話，可以請作者喝杯咖啡 🙏</p>
      <a class="btn donate" href="${D.DONATE_URL}" target="_blank" rel="noopener noreferrer">💖 抖內作者（PayPal）</a></div>
    <div class="sgroup"><div class="slabel">💾 存檔</div><p class="muted small">遊戲會自動存在這台裝置。換手機／電腦時，先匯出再到新裝置匯入。</p>
      <div class="brow"><button class="btn primary" data-savedl>⬇ 下載存檔</button><button class="btn" data-savecopy>📋 複製代碼</button><button class="btn" data-saveimp>📥 匯入</button></div></div>
    <div class="sgroup"><div class="slabel">📖 故事</div><div class="brow"><button class="btn" data-replay>重看開場</button><button class="btn" data-journal>隱藏故事 ${S.lore.length}/${D.LORE.length}</button></div></div>
    <div class="sgroup"><div class="slabel">🔮 神秘模式</div><div class="wrow"><input id="secretCode" class="text-input sm" type="password" autocomplete="off" placeholder="輸入神秘代碼"><button class="btn primary" data-secret>確定</button></div></div>
    <div class="sgroup"><div class="slabel">🗑 重新開始</div><button class="btn danger" data-reset>清除進度，重新開始</button></div>
    <div class="sgroup"><div class="slabel">📄 關於</div><p class="muted small">原創遊戲。3D 模型由程式方塊拼成、音樂為程式即時合成，皆可商用。使用 three.js（MIT 授權）。</p></div>
    <div class="brow"><button class="btn primary" data-close>關閉</button></div>`);
}

// ---------------- 刷新 ----------------
UI.refresh = function () { if (!St()) return; actions(); renderSheet(true); if (!St().created) return; hud(); UI.quest(); };
UI.slow = function () { hud(); actions(); renderSheet(false); if (!G.RT.fish) UI.fishUI(null); };

// ---------------- 事件 ----------------
document.addEventListener('click', e => {
  const b = e.target.closest('button, [data-donatebox], a.btn'); if (!b) { if (e.target.id === 'modal' && !UI.modalLock) closeModal(); return; }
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
  if (d.gender) { const was = S.gender; S.gender = d.gender; if (S.look.hair === (was === 'f' ? 1 : 0)) S.look.hair = d.gender === 'f' ? 1 : 0; gm().rebuildPerson(); creator('char'); return; }
  if (d.look) { const [k, v] = d.look.split(':'); S.look[k] = +v; gm().rebuildPerson(); creator('char'); return; }
  if ('cnext' in d) { creator('dog'); return; }
  if ('cback' in d) { creator('char'); return; }
  if (d.breed) { const old = S.dog.breed, inp = $('#dogName'); if (inp && (inp.value === D.DOG_NAMES[old] || !inp.value)) S.dog.name = D.DOG_NAMES[d.breed]; else if (inp) S.dog.name = inp.value; S.dog.breed = d.breed; S.dog.coat = 0; gm().rebuildDog(); creator('dog'); return; }
  if (d.coat) { const inp = $('#dogName'); if (inp) S.dog.name = inp.value; S.dog.coat = +d.coat; gm().rebuildDog(); creator('dog'); return; }
  if ('cgo' in d) { creatorDone(); return; }
  // 遊戲
  if (!S.created) return;
  if ('land' in d) { gm().land(); return; }
  if ('board' in d) { G.RT.p.act = { kind: 'boat' }; UI.sheet(null); return; }
  if ('stop' in d) { G.RT.boat.dest = null; UI.refresh(); return; }
  if ('fish' in d) { gm().fishStart(); return; }
  if ('reel' in d) { gm().reel(); return; }
  if ('fishstop' in d) { gm().stopFish(); return; }
  if ('flag' in d) { gm().plantFlag(); return; }
  if ('ruin' in d) { G.RT.p.act = { kind: 'ruin' }; return; }
  if (d.sheet) { UI.sheet(UI.sheetK === d.sheet ? null : d.sheet); return; }
  if ('closesheet' in d) { UI.sheet(null); return; }
  if (d.eat) { gm().eat(d.eat); renderSheet(true); hud(); return; }
  if ('eatbest' in d) { gm().eatBest(); hud(); return; }
  if ('drinkbest' in d) { gm().drinkBest(); hud(); return; }
  if (d.craft) { gm().craft(d.craft); renderSheet(true); return; }
  if ('repair' in d) { if (gm().has({ wood: 5 })) { gm().pay({ wood: 5 }); S.boat.hp = Math.min(gm().boatMax(), S.boat.hp + 60); UI.toast('🔧 修好一點了', 'good'); } renderSheet(true); return; }
  if (d.build) { UI.sheet(null); gm().placeStart(d.build); return; }
  if ('placeok' in d) { gm().placeOk(); return; }
  if ('placeno' in d) { gm().placeCancel(); return; }
  if (d.bact) { const bi = +UI.sheetK.slice(4); gm().B_ACT[d.bact](bi, d.arg); gm().save(); renderSheet(true); return; }
  if ('tuthide' in d) { S.tutHide = true; UI.quest(); return; }
  if ('tutshow' in d) { S.tutHide = false; UI.quest(); return; }
  if (d.tp) { closeModal(); gm().teleport(+d.tp); return; }
  // 設定
  if ('savedl' in d) { saveDownload(); return; }
  if ('savecopy' in d) { saveCopy(); return; }
  if ('saveimp' in d) { importModal(); return; }
  if ('savepaste' in d) { importCheck(($('#saveCode') || {}).value); return; }
  if ('saveok' in d) { if (UI.pending) gm().importSave(UI.pending); return; }
  if ('replay' in d) { story(D.STORY, D.STORY_TITLE, null); return; }
  if ('journal' in d) { journal(); return; }
  if ('secret' in d) {
    const inp = $('#secretCode'), code = inp ? inp.value.trim() : '', f = D.SECRET[code];
    if (f) { gm().give(f, null, true); UI.toast('🔮 神秘的力量……背包變滿了！', 'good'); if (inp) inp.value = ''; gm().save(); }
    else UI.toast('什麼事都沒發生……', 'bad');
    return;
  }
  if ('reset' in d) { if (b.classList.contains('arm')) gm().reset(); else { b.classList.add('arm'); b.textContent = '真的要清除？再按一次'; } return; }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.id === 'nameInput') submitName();
  if (e.key === 'Enter' && e.target.id === 'secretCode') { const b = document.querySelector('[data-secret]'); if (b) b.click(); }
  if (e.key === ' ' && G.RT.fish && !/INPUT|TEXTAREA/.test(e.target.tagName)) { e.preventDefault(); gm().reel(); }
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
