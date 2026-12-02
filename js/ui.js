// 介面：抬頭顯示、動作按鈕、選單（物品／裝備／打造／船隻）、建築面板（雷達、修煉場、交易所…）、神秘商人、地圖、
//   個人檔案（等級、改外觀、旗子樣式、抖內）、設定（語言）、存檔、開場（取名→紙娃娃→選狗→劇情）
//   所有文字都經過 G.t()（多語系）
window.G = window.G || {};
(function () {
const G = window.G, D = G.D, W = G.W, M = G.M;
const t = (s, p) => G.t(s, p);
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const UI = G.UI = { step: null, sheetK: null, menu: null, sel: {}, edit: false, mapSel: null, eqSlot: 'weapon' };
const gm = () => G.game, St = () => G.game.S;

// ---------------- 設定（跟存檔分開）----------------
const SET_KEY = 'maldives-settings';
G.settings = { bgmOn: true, bgmVol: 50, pix: 0, lang: G.lang };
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
UI.busy = () => !$('#modal').hidden || (!$('#menu').hidden && UI.menu !== 'ship');
const iname = k => t(D.ITEMS[k].n);
const costHtml = cost => Object.entries(cost || {}).map(([k, n]) => { const h = St().inv[k] || 0; return `<span class="${h >= n ? 'ok' : 'no'}">${D.ITEMS[k].i}${iname(k)} ${h}/${n}</span>`; }).join(' ');
const fmtT = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const statTxt = e => [e.atk ? t('攻擊 +{n}', { n: e.atk }) : '', e.def ? t('防禦 +{n}', { n: e.def }) : '', e.hp ? t('生命 +{n}', { n: e.hp }) : '', e.spd ? t('移動 +{n}%', { n: e.spd }) : '', e.moodRes ? t('情緒下降 -{n}%', { n: e.moodRes }) : '', e.pet ? t('摸狗加成 +{n}%', { n: e.pet }) : '', e.dr ? t('被傷害 -{n}%', { n: e.dr }) : '', e.bossDmg ? t('對 BOSS 傷害 +{n}%', { n: e.bossDmg }) : '', e.regen ? t('🖥️ GPU算力：生命每秒 +{n}', { n: e.regen }) : ''].filter(Boolean).join('・') || t('外觀');
const dollC = new Map();
function dollImg(look, h) { try { const k = JSON.stringify(look); if (!dollC.has(k)) { if (dollC.size > 30) dollC.delete(dollC.keys().next().value); dollC.set(k, G.RIG.doll(look).toDataURL()); } return `<img class="doll" style="height:${h}px" src="${dollC.get(k)}" alt="">`; } catch (e) { return ''; } }
const hwIcon = k => { try { return `<img class="pxi" src="${G.RIG.hwIcon(k)}" alt="">`; } catch (e) { return '🎩'; } };
// 裝備圖示：頭飾畫頭、武器畫武器本體，其他用圖示字
function eqIcon(id) {
  const e = D.EQUIP[id]; if (!e) return '';
  if (e.hw) return hwIcon(e.hw);
  if (e.slot === 'weapon') { try { return `<img class="pxi" src="${G.RIG.weaponIcon(e.look)}" alt="">`; } catch (x) { /* */ } }
  return `<span class="emo">${e.i}</span>`;
}
const GEAR_SVG = '<svg viewBox="0 0 24 24" width="24" height="24"><path fill="#fff" d="M10 2h4l.6 2.6 1.9.8 2.3-1.4 2.8 2.8-1.4 2.3.8 1.9L23 10v4l-2.6.6-.8 1.9 1.4 2.3-2.8 2.8-2.3-1.4-1.9.8L14 22h-4l-.6-2.6-1.9-.8-2.3 1.4-2.8-2.8 1.4-2.3-.8-1.9L1 14v-4l2.6-.6.8-1.9-1.4-2.3 2.8-2.8 2.3 1.4 1.9-.8z"/><circle cx="12" cy="12" r="3.6" fill="#0f2236"/></svg>';

// ---------------- 抬頭顯示 ----------------
function hud() {
  const S = St(), st = gm().stats(), h = gm().hour(), day = Math.floor(S.time / 1440) + 1, w = D.WEATHER[S.weather.k], bm = gm().boatMax();
  const set = (sel, v, max, txt) => { const el = $(sel); el.querySelector('i').style.width = Math.max(0, Math.min(100, v / max * 100)) + '%'; el.querySelector('span').textContent = txt; el.classList.toggle('low', v / max < 0.25); };
  set('#bHp', S.hp, st.maxHp, `❤ ${Math.ceil(S.hp)}/${st.maxHp}`);
  set('#bSup', S.sup, 100, `🍱 ${t('水／食物')} ${Math.ceil(S.sup)}`);
  set('#bMood', S.mood, 100, `💗 ${t('情緒')} ${Math.ceil(S.mood)}${st.mood === 'hi' ? ' ' + t('開心') : st.mood === 'lo' ? ' ' + t('低落') : ''}`);
  set('#bBoat', S.ship.hp, bm, `⛵ ${Math.ceil(S.ship.hp)}/${bm}`);
  $('#clock').textContent = `${t('第 {n} 天', { n: day })} ${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor(h % 1 * 60)).padStart(2, '0')} ${gm().isNight() ? '🌙' : w.i}${t(w.n)}・${t('第 {r}/{n} 圈', { r: S.ring, n: D.RING_COUNT })}・⛽${S.inv.diesel || 0}・🪙${S.inv.gold || 0}`;
  const need = D.LV.need(S.lv), pn = $('#pname'), html = `<b>Lv.${S.lv}</b> ${esc(S.name)}<i style="width:${Math.min(100, S.xp / need * 100)}%"></i>`;
  if (pn.dataset.h !== html) { pn.dataset.h = html; pn.innerHTML = html; }
  const b = S.land != null ? { x: G.RT.p.x, z: G.RT.p.z } : S.boat, dx = W.MAL.x - b.x, dz = W.MAL.z - b.z, d = Math.hypot(dx, dz);
  const ang = Math.atan2(dx, -dz) - (-G.R.cam.yaw + Math.PI);
  $('#compass').innerHTML = S.done ? t('🏝 馬爾地夫 ✔') : `<b style="transform:rotate(${ang}rad)">➤</b> ${t('馬爾地夫')} ${d > 1000 ? (d / 1000).toFixed(1) + ' km' : Math.round(d) + ' m'}`;
  minimap();
}
// 雷達／看過才標：廢墟、柴油、BOSS、神秘商人
const known = isl => St().isl[isl.id]?.flag || St().seen.includes(isl.id) || isl.ring <= gm().radarLv();
const bossRespawning = isl => St().bossT['L' + isl.id] > gm().now();
function marks(cx, x, y, isl, sz) {
  const st = St().isl[isl.id] || {};
  if (st.flag) { cx.fillStyle = '#ff4d4d'; cx.fillRect(x - 1, y - 8, 2, 8); cx.fillRect(x, y - 8, 5, 3); }
  if (!known(isl)) return;
  cx.font = `${sz}px sans-serif`;
  if (isl.ruin && !st.lore) { cx.fillStyle = '#ffde59'; cx.fillText('!', x + 3, y + 3); }
  if (isl.diesel && !st.dsl) cx.fillText('⛽', x - sz * 0.5, y - 4);
  if (isl.boss) {
    const respawning = bossRespawning(isl);
    if (!respawning || st.flag) {
      cx.save();
      if (respawning) cx.globalAlpha *= 0.45;
      cx.fillText('👑', x + 5, y - 5);
      cx.restore();
    }
  }
  if (isl.merchant) cx.fillText('🪙', x + 2, y + sz);
}
function minimap() {
  const cv = $('#mini'), sz = cv.clientWidth;
  if (!sz) return;
  const pixels = Math.round(sz * Math.min(2, window.devicePixelRatio || 1));
  if (cv.width !== pixels || cv.height !== pixels) cv.width = cv.height = pixels;
  const scale = pixels / sz;
  const cx = cv.getContext('2d'), S = St(), b = S.land != null ? { x: G.RT.p.x, z: G.RT.p.z } : S.boat, sc = sz / 2 / 520;
  cx.setTransform(scale, 0, 0, scale, 0, 0); cx.clearRect(0, 0, sz, sz);
  cx.fillStyle = '#0b2a40'; cx.fillRect(0, 0, sz, sz);
  const P = (x, z) => [sz / 2 + (x - b.x) * sc, sz / 2 + (z - b.z) * sc];
  D.RINGS.forEach((r, i) => { const [x, y] = P(0, 0); cx.strokeStyle = i + 1 < S.ring ? 'rgba(124,240,208,.35)' : i + 1 === S.ring ? '#ff9a5a' : 'rgba(255,255,255,.3)'; cx.lineWidth = i + 1 === S.ring ? 2 : 1; cx.setLineDash([4, 3]); cx.beginPath(); cx.arc(x, y, r * sc, 0, 7); cx.stroke(); cx.setLineDash([]); });
  W.landmarks.forEach(l => { if (!(S.found || {})[l.id] && Math.hypot(l.x - b.x, l.z - b.z) > 250) return; const [x, y] = P(l.x, l.z); cx.font = '10px sans-serif'; cx.fillText('🗿', x - 5, y + 4); });
  W.seaBoss.forEach(sb => { if (sb.ring > gm().radarLv() && Math.hypot(sb.x - b.x, sb.z - b.z) > 250) return; const [x, y] = P(sb.x, sb.z); cx.font = '10px sans-serif'; cx.fillText('☠', x - 5, y + 4); });
  W.islands.forEach(isl => {
    if (!known(isl) && Math.hypot(isl.x - b.x, isl.z - b.z) > 300) return;
    const [x, y] = P(isl.x, isl.z); if (x < -20 || y < -20 || x > sz + 20 || y > sz + 20) return;
    const r = Math.max(3, Math.round(isl.r * sc));
    cx.fillStyle = isl.type === 'maldives' ? '#7cf0d0' : S.seen.includes(isl.id) ? '#e8d8a0' : 'rgba(232,216,160,.45)';
    cx.fillRect(Math.round(x) - r, Math.round(y) - r, r * 2, r * 2);
    marks(cx, x, y, isl, 9);
  });
  G.RT.sea.forEach(m => { const [x, y] = P(m.x, m.z); cx.fillStyle = m.boss ? '#ff2d6a' : '#ff5050'; cx.fillRect(x - (m.boss ? 4 : 2), y - (m.boss ? 4 : 2), m.boss ? 8 : 4, m.boss ? 8 : 4); });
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
  const petB = `<button class="abtn ${S.mood < 40 && RT.petCd <= 0 ? 'hot' : ''}" data-pet><b>🐕</b>${RT.petCd > 0 ? Math.ceil(RT.petCd) + 's' : t('摸狗')}</button>`;
  const menuB = `<button class="abtn" data-menu="item"><b>🎒</b>${t('選單')}</button>`;
  if (!S.created || RT.fish || RT.place || UI.step) h = '';
  else if (S.land == null) {
    const isl = gm().canLand();
    h = `${isl ? `<button class="abtn hot" data-land><b>🏝</b>${t('上岸')}</button>` : ''}
      ${RT.boat.dest ? `<button class="abtn" data-stop><b>⏹</b>${t('停船')}</button>` : `<button class="abtn" data-fish><b>🎣</b>${t('釣魚')}</button>`}${petB}${menuB}`;
  } else {
    const st = gm().islS(S.land), ruin = gm().nearRuin();
    const sk = ['spin', 'wave'].filter(k => S.skills[k] > 0).map(k => { const cd = RT.sk[k]; return `<button class="abtn sk ${cd > 0 ? 'cd' : ''}" data-skill="${k}"><b>${D.SKILLS[k].i}</b>${cd > 0 ? Math.ceil(cd) + 's' : t(D.SKILLS[k].n)}</button>`; }).join('');
    h = `${sk ? sk + '<i class="abr"></i>' : ''}<button class="abtn" data-sheet="build"><b>🏗</b>${t('建造')}</button>
      ${ruin ? `<button class="abtn ${st.lore ? '' : 'hot'}" data-ruin><b>🔍</b>${t('調查')}</button>` : ''}
      ${petB}${menuB}<button class="abtn" data-board><b>⛵</b>${t('回船')}</button>`;
  }
  if (h !== actSig) { actSig = h; el.innerHTML = h; }
}
UI.fishUI = function (ph) {
  const el = $('#fishUI'), on = !!G.RT.fish; el.hidden = !on; if (!on) return;
  const h = `<div class="fmsg ${ph === 'bite' ? 'bite' : ''}">${ph === 'bite' ? t('❗ 上鉤了！快收竿！') : t('🎣 等魚上鉤……')}</div>
    <div class="brow"><button class="btn big ${ph === 'bite' ? 'good' : 'primary'}" data-reel>${t('收竿')}</button><button class="btn" data-fishstop>${t('停止釣魚')}</button></div>`;
  if (el.dataset.ph !== ph + G.lang) { el.dataset.ph = ph + G.lang; el.innerHTML = h; }
};
UI.placeUI = function (p) {
  const el = $('#placeUI'); el.hidden = !p; if (!p) return;
  const B = D.BUILD[p.t];
  el.innerHTML = `<div>${B.i} ${t(B.n)}：${t('按住拖曳建築換位置（或點地面）')}<br><b class="${p.ok === 'ok' ? 'okc' : 'noc'}">${p.ok === 'ok' ? t('✔ 這裡可以蓋') : '✖ ' + t(p.ok)}</b></div>
    <div class="brow"><button class="btn good" data-placeok ${p.ok === 'ok' ? '' : 'disabled'}>${t('建造')}</button><button class="btn" data-placeno>${t('取消')}</button></div>`;
};

// ---------------- 沒油了 ----------------
UI.fuel = function (force) {
  const S = St(); if (S.ring >= D.RING_COUNT || (UI.busy() && !force)) return;
  const dl = gm().dieselLeft(S.ring), c = D.DIESEL_COST(S.ring), n = S.inv.diesel || 0;
  modal(`<h2>⛽ ${t('船沒有油了，無法前進！')}</h2>
    <p>${t('這裡是第 {r} 圈的邊界。要開往第 {n} 圈，需要 1 桶船柴油。', { r: S.ring, n: S.ring + 1 })}</p>
    <div class="fuelbox"><div>🛢 ${t('你有 {n} 桶船柴油', { n })}</div>
      <div>🔍 ${t('這一圈藏著 {a} 桶柴油，已經找到 {b} 桶（島上有 ⛽ 標記）', { a: dl.total, b: dl.found })}</div>
      <div>🔨 ${t('或用材料做一桶：')}${costHtml(c)}</div></div>
    <div class="brow">${n > 0 ? `<button class="btn good big" data-usediesel>⛽ ${t('加柴油，前往第 {n} 圈', { n: S.ring + 1 })}</button>` : ''}
      <button class="btn primary" data-dieselcraft ${gm().has(c) ? '' : 'disabled'}>🔨 ${t('現在就做一桶')}</button>
      <button class="btn" data-close>${t('回去探索')}</button></div>`);
};

// ---------------- 船長提示（縮成一行，點了才展開；不擋右上角）----------------
let questOpenT = 0;
UI.quest = function (pop) {
  const S = St(), el = $('#quest');
  if (!S.created) { el.hidden = true; return; }
  if (pop) questOpenT = Date.now() + 7000;
  const open = !S.tutHide && Date.now() < questOpenT;
  const tt = D.TUT[S.tut], goal = S.done ? t('自由探索中（隱藏故事 {a}/{b}）', { a: S.lore.length, b: D.LORE.length }) : t(tt.goal);
  el.hidden = false; el.className = open ? 'open' : '';
  el.innerHTML = open ? `<div class="cat">🐱</div><div class="qt">${S.done ? t('🎉 你到達了馬爾地夫！現在是自由探索：繼續蓋島、找齊隱藏故事、打 BOSS 吧。') : esc(t(tt.t)).replace(/\n/g, '<br>')}<div class="goal">▶ ${goal}</div></div><button class="qx" data-tutfold>▲</button>`
    : `<button class="qchip" data-tutopen>🐱 ▶ ${goal}</button>`;
};

// ---------------- 下方面板（建造、建築）----------------
UI.sheet = function (k) { UI.sheetK = k; $('#sheet').hidden = !k; if (k) renderSheet(true); };
let sheetSig = '';
function spark(h) {
  const mn = Math.min(...h), mx = Math.max(...h), w = 90, ht = 26, pts = h.map((v, i) => `${(i / Math.max(1, h.length - 1) * w).toFixed(1)},${(ht - (v - mn) / Math.max(0.01, mx - mn) * ht).toFixed(1)}`).join(' ');
  const up = h[h.length - 1] >= h[0];
  return `<svg class="spark" viewBox="0 0 ${w} ${ht}" width="${w}" height="${ht}"><polyline points="${pts}" fill="none" stroke="${up ? '#40e070' : '#ff5a5a'}" stroke-width="2"/></svg>`;
}
// 第 18 輪：補給屋的伴侶（招募／外觀／裝備）
function compPanel(S) {
  if (!S.comp) return `<hr class="sep"><h4>🤝 ${t('招募伴侶')}</h4><p class="muted small">${t('伴侶會一直跟在你身邊，你打誰他就打誰，有怪物打你他也會反擊（不會自己去找怪）。你學會的技能他也會用。生命和各項能力＝你的 70%。')}</p><div class="cost">${costHtml(D.COMP_COST)}</div><div class="brow"><button class="btn primary big" data-bact="recruit" ${gm().has(D.COMP_COST) ? '' : 'disabled'}>🤝 ${t('招募伴侶')}</button></div>`;
  const C = S.comp, cs = gm().compStats(), RT0 = gm().RT, tab = UI.compTab || 'look';
  const sw = (k, list) => list.map(c => `<button class="sw ${C.look[k] === c ? 'on' : ''}" style="background:${c}" data-cmp="${k}" data-v="${c}"></button>`).join('');
  let body = '';
  if (tab === 'look') body = `<div class="crow"><span>${t('名字')}</span><input id="compName" class="text-input sm" maxlength="20" value="${esc(C.name)}"><button class="btn sm" data-cmpname>${t('改名')}</button></div>
    <div class="crow"><span>${t('性別')}</span><button class="btn ${C.look.gender === 'm' ? 'on' : ''}" data-cmp="gender" data-v="m">👦 ${t('男生')}</button><button class="btn ${C.look.gender === 'f' ? 'on' : ''}" data-cmp="gender" data-v="f">👧 ${t('女生')}</button></div>
    ${C.look.gender === 'f' ? `<div class="crow"><span>${t('髮型')}</span><button class="btn sm ${C.look.hairStyle !== 'short' ? 'on' : ''}" data-cmp="hairStyle" data-v="long">${t('長髮')}</button><button class="btn sm ${C.look.hairStyle === 'short' ? 'on' : ''}" data-cmp="hairStyle" data-v="short">${t('短髮')}</button></div>` : ''}
    <div class="crow"><span>${t('膚色')}</span>${sw('skin', D.SKIN)}</div><div class="crow"><span>${t('髮色')}</span>${sw('hair', D.HAIR)}</div>`;
  else body = D.SLOTS.map(sl => { const ids = Object.keys(D.EQUIP).filter(id => D.EQUIP[id].slot === sl && S.own[id]); return `<div class="crow wrap"><span>${t(D.SLOT_N[sl])}</span><button class="btn sm ${!C.gear[sl] ? 'on' : ''}" data-cmpeq="${sl}" data-v="">${t('無')}</button>${ids.map(id => `<button class="btn sm ${C.gear[sl] === id ? 'on' : ''}" data-cmpeq="${sl}" data-v="${id}" title="${esc(t(D.EQUIP[id].n))}">${sl === 'head' && D.EQUIP[id].hw ? hwIcon(D.EQUIP[id].hw) : D.EQUIP[id].i} ${sl === 'head' ? '' : esc(t(D.EQUIP[id].n))}</button>`).join('')}</div>`; }).join('') + `<p class="muted small">${t('裝備用你自己包包裡的（跟你共用）。')}</p>`;
  return `<hr class="sep"><div class="chead">${dollImg(gm().rigLook(C), 84)}<div><h4>🤝 ${esc(C.name)}</h4><p class="small">❤ ${Math.ceil(RT0.comp.down > 0 ? 0 : Math.min(RT0.comp.hp || cs.maxHp, cs.maxHp))}/${cs.maxHp}　⚔ ${cs.atkFinal}　🛡 ${cs.def}</p><p class="muted small">${RT0.comp.down > 0 ? t('倒下了，{s} 秒後回來', { s: Math.ceil(RT0.comp.down) }) : t('能力＝你的 70%，會用你學會的技能')}</p></div></div>
    <div class="brow"><button class="btn ${tab === 'look' ? 'on' : ''}" data-comptab="look">🎨 ${t('外觀')}</button><button class="btn ${tab === 'gear' ? 'on' : ''}" data-comptab="gear">🎒 ${t('裝備')}</button></div>${body}`;
}
function renderSheet(force) {
  const k = UI.sheetK; if (!k) return;
  const S = St(); let title = '', h = '';
  if (k === 'build') {
    title = '🏗 ' + t('建造');
    h = `<p class="muted small">${t('選一個建築，然後按住拖曳它決定位置，再按「建造」。')}</p>` + D.BUILD_ORDER.map(tp => { const B = D.BUILD[tp]; return `<div class="card"><div class="ic">${B.i}</div><div class="tx"><b>${t(B.n)}</b><div class="muted small">${t(B.d)}</div><div class="cost">${costHtml(B.cost)}</div></div><button class="btn primary" data-build="${tp}" ${gm().has(B.cost) ? '' : 'disabled'}>${t('選位置')}</button></div>`; }).join('');
  } else if (k.startsWith('bld:')) {
    const bi = +k.slice(4), b = S.land != null && gm().islS(S.land).b[bi];
    if (!b) { UI.sheet(null); return; }
    const B = D.BUILD[b.t]; title = `${B.i} ${t(B.n)}`;
    if (b.t === 'filter') { const n = gm().filterCount(b); h = `<p>${t('儲水：{a}/{b} 瓶', { a: n, b: D.FILTER.cap })}${S.weather.k === 'rain' ? t('（下雨中，兩倍快 🌧）') : ''}</p><div class="brow"><button class="btn primary big" data-bact="collect" ${n ? '' : 'disabled'}>💧 ${t('拿 {n} 瓶淡水', { n })}</button></div>`; }
    if (b.t === 'farm') {
      // 第 18 輪：水耕農場＝淡水＋自己長的作物
      const n = gm().filterCount(b), wtr = `<p>💧 ${t('儲水：{a}/{b} 瓶', { a: n, b: D.FILTER.cap })}${S.weather.k === 'rain' ? t('（下雨中，兩倍快 🌧）') : ''}</p><div class="brow"><button class="btn primary" data-bact="collect" ${n ? '' : 'disabled'}>💧 ${t('拿 {n} 瓶淡水', { n })}</button></div><hr class="sep">`;
      { const st = gm().cropStage(b), C = D.CROPS[b.crop]; h = wtr + `<p>${D.ITEMS[b.crop].i} ${t(C.n)}：${st >= 1 ? `<b class="okc">${t('成熟了！')}</b>` : t('成長中 {p}%（還要約 {t}）', { p: Math.floor(st * 100), t: fmtT((1 - st) * C.grow * 1000) })}</p><div class="pbar"><i style="width:${st * 100}%"></i></div><div class="brow"><button class="btn good big" data-bact="harvest" ${st >= 1 ? '' : 'disabled'}>🧺 ${t('收成')}</button></div><p class="muted small">${t('作物會自己長，收完會自動再長新的。')}</p>`; }
    }
    if (b.t === 'coop' || b.t === 'pond') {
      const e = gm().animals(b), egg = D.ITEMS[B.egg];
      h = `<p>${B.i} ×<b>${b.n}</b>（${t('最多 {n}', { n: D.ANIMAL.max })}）・${egg.i}${t(egg.n)} <b>${e}/${D.ANIMAL.eggCap}</b></p><p class="muted small">${t('兩隻以上會慢慢繁殖。')}</p>
        <div class="brow"><button class="btn primary" data-bact="eggs" ${e ? '' : 'disabled'}>${t('撿蛋')}</button><button class="btn" data-bact="addPet" ${b.n < D.ANIMAL.max && gm().has(D.ANIMAL.addCost) ? '' : 'disabled'}>${t('抓一隻來養（🪵10）')}</button><button class="btn danger" data-bact="kill" ${b.n ? '' : 'disabled'}>${t('宰一隻（🍖+2）')}</button></div>`;
    }
    if (b.t === 'house') h = `<p>${t('生命 {a}/{b}・情緒 {c}', { a: Math.ceil(S.hp), b: gm().maxHp(), c: Math.ceil(S.mood) })}</p><p class="muted small">${gm().isNight() ? t('現在是晚上，可以一覺睡到天亮。') : t('休息一下就能回滿生命、心情變好。')}</p><div class="brow"><button class="btn primary big" data-bact="rest">${gm().isNight() ? t('😴 睡到天亮') : t('😌 休息')}</button></div><div class="brow"><button class="btn" data-flagedit="house">🚩 ${t('更改旗子')}</button></div>` + compPanel(S);
    if (b.t === 'dock') h = `<p>${t('靠在這座島時，可以在「🎒 選單 → 船隻」升級船的每個部位。')}</p><div class="brow"><button class="btn" data-bact="fix" ${S.ship.hp >= gm().boatMax() ? 'disabled' : ''}>🔧 ${t('免費修船')}</button><button class="btn primary" data-menu="ship">⚓ ${t('船隻改造')}</button></div>`;
    if (b.t === 'radar') {
      const lv = b.lv || 1, nx = lv < D.RADAR.max ? D.RADAR.cost(lv + 1) : null;
      h = `<p>${t('雷達站 Lv{n}：偵測第 1～{n} 圈的特殊地點（廢墟、柴油、BOSS、海上 BOSS、神秘商人），會標在地圖上。', { n: lv })}</p>
        ${nx ? `<p>${t('升到 Lv{n}：多偵測一圈', { n: lv + 1 })}</p><div class="cost">${costHtml(nx)}</div><div class="brow"><button class="btn primary" data-bact="radarUp" ${gm().has(nx) ? '' : 'disabled'}>📡 ${t('升級')}</button></div>` : `<p class="okc">${t('已經是最高等級')}</p>`}`;
    }
    if (b.t === 'dojo') {
      h = `<p class="muted small">${t('對著木頭人練功，學會的主動技能會出現在下方按鈕。')}</p>` + Object.entries(D.SKILLS).map(([id, Sk]) => {
        const lv = S.skills[id] || 0, nx = lv + 1, can = nx <= Sk.max, c = can ? D.skillCost(nx) : null;   // 第 9 輪：不限主角等級
        const v = l => Sk.passive ? Sk.val[l] : Math.round(Sk.mult[l] * 100);
        return `<div class="card"><div class="ic">${Sk.i}</div><div class="tx"><b>${t(Sk.n)} ${lv ? 'Lv' + lv : ''}</b><div class="muted small">${t(Sk.d, { v: v(Math.max(1, lv)) })}</div>
          ${can ? `<div class="small">${t('下一級：{v}', { v: v(nx) + '%' })}</div><div class="cost">${costHtml(c)}</div>` : `<div class="okc small">${t('已經練到最高級')}</div>`}</div>
          ${can ? `<button class="btn primary" data-bact="learn" data-arg="${id}" ${gm().has(c) ? '' : 'disabled'}>${lv ? t('升級') : t('學習')}</button>` : ''}</div>`;
      }).join('');
    }
    if (b.t === 'exchange') {
      gm().marketInit();
      const mk = S.mkt;
      h = `<p class="muted small">${t('每天早上 9 點開盤，價格會變。低買高賣賺金幣，金幣可以跟神秘商人買高級裝備。')}　🪙 <b>${S.inv.gold || 0}</b></p>
        <div class="lh">📈 ${t('股票・期貨')}</div>` + D.STOCKS.map(s => {
        const px = mk.px[s.id], hist = mk.hist[s.id], prev = hist[hist.length - 2] || px, ch = (px - prev) / prev * 100, hd = mk.hold[s.id] || { n: 0, cost: 0 };
        const pl = hd.n ? Math.round(px * hd.n - hd.cost) : 0, avg = hd.n ? hd.cost / hd.n : 0;
        return `<div class="card stock"><div class="tx"><b>${s.id}</b> <span class="muted small">${t(s.n)}${s.fut ? '・' + t('期貨') : ''}</span><div><b>${px}</b> <span class="${ch >= 0 ? 'okc' : 'noc'}">${ch >= 0 ? '▲' : '▼'}${Math.abs(ch).toFixed(1)}%</span></div>
          <div class="small">${t('持有 {n}', { n: hd.n })}${hd.n ? `・<span class="${pl >= 0 ? 'okc' : 'noc'}">${pl >= 0 ? t('賺') : t('賠')} ${Math.abs(pl)}</span>` : ''}</div>
          ${hd.n ? `<div class="small hold">${t('持有成本 {c}（均價 {a}）', { c: Math.round(hd.cost), a: avg.toFixed(1) })}・${px > avg ? `<span class="okc">${t('現在賣會賺')}</span>` : px < avg ? `<span class="noc">${t('漲過 {a} 再賣才會賺', { a: avg.toFixed(1) })}</span>` : t('打平')}</div>` : ''}</div>${spark(hist)}
          <div class="bcol"><button class="btn sm primary" data-bact="buy" data-arg="${s.id}" data-n="1" ${(S.inv.gold || 0) >= px ? '' : 'disabled'}>${t('買 1')}</button><button class="btn sm primary" data-bact="buy" data-arg="${s.id}" data-n="10" ${(S.inv.gold || 0) >= px * 10 ? '' : 'disabled'}>${t('買 10')}</button><button class="btn sm" data-bact="sell" data-arg="${s.id}" data-n="999" ${hd.n ? '' : 'disabled'}>${t('全賣')}</button></div></div>`;
      }).join('') + `<div class="lh">🔄 ${t('材料轉換')}</div>` + D.CONVERT.map((c, i) => `<div class="card conv"><div class="tx">${costHtml(c.from)} → ${Object.entries(c.to).map(([k, n]) => `${D.ITEMS[k].i}${iname(k)} ${n}`).join(' ')}</div><button class="btn sm primary" data-bact="convert" data-arg="${i}" ${gm().has(c.from) ? '' : 'disabled'}>${t('換')}</button></div>`).join('');
    }
  }
  const sig = title + h;
  if (!force && sig === sheetSig) return;
  sheetSig = sig;
  $('#sheetTitle').textContent = title;
  const body = $('#sheetBody'), top = body.scrollTop; body.innerHTML = h; body.scrollTop = top;
}

// ---------------- 神秘商人 ----------------
UI.shop = function () {
  const S = St(), items = gm().shopStock();
  modal(`<h2>🪙 ${t('神秘商人')}</h2><p class="muted small">${t('「嘿嘿……好東西只賣給有金幣的人。每天換一批貨。」')}　🪙 <b>${S.inv.gold || 0}</b></p>
    <div class="shopref"><span class="muted small">${t('不喜歡這批貨？可以花金幣叫商人換一批（同一天越換越貴）。')}</span><button class="btn" data-shopref ${(S.inv.gold || 0) < D.SHOP_REFRESH(S.shop.ref || 0) ? 'disabled' : ''}>🔄 ${t('刷新')} 🪙${D.SHOP_REFRESH(S.shop.ref || 0)}</button></div>
    ${items.map(id => { const e = D.EQUIP[id], own = S.own[id]; return `<div class="card"><div class="ic">${eqIcon(id)}</div><div class="tx"><b>${t(e.n)}</b><div class="muted small">${t(D.SLOT_N[e.slot])}・${statTxt(e)}</div></div><button class="btn primary" data-shopbuy="${id}" ${own || (S.inv.gold || 0) < e.gold ? 'disabled' : ''}>${own ? t('已擁有') : `🪙${e.gold}`}</button></div>`; }).join('')}
    <div class="brow"><button class="btn primary" data-close>${t('離開')}</button></div>`);
};

// ---------------- 馬爾地夫 NPC：艾路貓與獵人 ----------------
const NPC_ICON = { '艾路貓': '🐱', '獵人': '🗡️', '旅行者': '🧭', '派拉蒙': '✨', '復興美工科老師': '🎨' };
UI.npcTalk = function (i = 0, k) {
  if (k) UI.npcK = k;
  const trav = UI.npcK === 'traveler', tch = UI.npcK === 'teacher', L = trav ? D.TRAVELER_TALK : tch ? D.TEACHER_TALK : D.NPC_TALK, [who, line] = L[i], last = i >= L.length - 1;
  modal(`<div class="story"><div class="pg">${NPC_ICON[who] || '💬'} <b>${t(who)}</b>　${i + 1}/${L.length}</div><p class="line">${esc(t(line))}</p>
    <div class="brow">${last ? `<button class="btn primary" data-close>${t(trav ? '謝謝，一路順風' : tch ? '老師，我會的' : '謝謝你們')}</button>` : `<button class="btn" data-close>${t('離開')}</button><button class="btn primary" data-npcnext="${i + 1}">${t('下一句 ▶')}</button>`}</div></div>`);
  if (last) { gm().addMood(5); const S = St(); if (trav && !S.travGift) { S.travGift = true; gm().give(D.TRAVELER_GIFT); gm().save(); } }
};

// ---------------- 選單（物品／裝備／打造／船隻）----------------
const TABS = [['item', 'ITEM', '物品'], ['equip', 'EQUIP', '裝備'], ['craft', 'CRAFT', '打造'], ['ship', 'SHIP', '船隻']];
UI.openMenu = function (tab) { UI.menu = tab || UI.menu || 'item'; $('#menu').hidden = false; renderMenu(); };
function closeMenu() { $('#menu').hidden = true; UI.menu = null; $('#menu').className = ''; document.body.classList.remove('shipmenu'); }
function statusPanel() {
  const S = St(), st = gm().stats(), ss = gm().shipStats();
  if (UI.menu === 'ship') return `<div class="sttl">${t('船隻狀態')}</div>
    <div class="srow"><span>${t('速度')}</span><b>${ss.speed}</b></div><div class="srow"><span>${t('船 HP')}</span><b>${Math.ceil(S.ship.hp)} / ${ss.hp}</b></div>
    <div class="srow"><span>${t('航行維修')}</span><b>${t('每秒 +{n} 船 HP', { n: ss.repair })}</b></div>
    <div class="srow"><span>${t('船防禦')}</span><b>${ss.def}</b></div><div class="srow"><span>${t('船攻擊')}</span><b>${ss.atk}</b></div><div class="srow"><span>${t('衝撞')}</span><b>${ss.ram}</b></div>
    <p class="muted small pad">${gm().atDock() ? t('⚓ 在船塢旁，可以升級') : t('升級要在有船塢的島靠岸；外觀隨時可換')}</p>`;
  return `<div class="sttl">Lv.${S.lv} ${esc(S.name)}</div>
    <div class="srow"><span>XP</span><b>${S.xp} / ${D.LV.need(S.lv)}</b></div>
    <div class="srow"><span>${t('生命')}</span><b>${Math.ceil(S.hp)} / ${st.maxHp}</b></div>
    <div class="srow"><span>${t('水／食物')}</span><b>${Math.ceil(S.sup)}</b></div>
    <div class="srow"><span>${t('情緒')}</span><b>${Math.ceil(S.mood)} ${st.mood === 'hi' ? '😄' : st.mood === 'lo' ? '😢' : '🙂'}</b></div>
    <div class="srow"><span>${t('攻擊')}</span><b>${st.atkFinal}</b></div>
    <div class="srow"><span>${t('防禦')}</span><b>${st.def}</b></div><div class="srow"><span>${t('移動')}</span><b>+${st.spd}%</b></div><div class="srow"><span>${t('閃避')}</span><b>${st.dodge}%</b></div>
    ${st.dr ? `<div class="srow"><span>${t('被傷害')}</span><b>-${st.dr}%</b></div>` : ''}${st.bossDmg ? `<div class="srow"><span>${t('對 BOSS 傷害')}</span><b>+${st.bossDmg}%</b></div>` : ''}${st.regen ? `<div class="srow"><span>🖥️ ${t('每秒回血')}</span><b>+${st.regen}</b></div>` : ''}
    <div class="srow"><span>🪵🪨🔩🪙</span><b>${S.inv.wood || 0}/${S.inv.stone || 0}/${S.inv.metal || 0}/${S.inv.gold || 0}</b></div>`;
}
const li = (tab, id, html) => `<button class="li ${UI.sel[tab] === id ? 'on' : ''}" data-msel="${id}">${html}</button>`;
function menuList() {
  const S = St(), tab = UI.menu;
  if (tab === 'item') {
    const ids = Object.keys(D.ITEMS).filter(k => S.inv[k] > 0);
    const grp = [['材料', ids.filter(k => D.MATS.includes(k) || k === 'diesel' || k === 'gold')], ['吃喝・道具', ids.filter(k => !D.MATS.includes(k) && k !== 'diesel' && k !== 'gold' && !k.startsWith('seed'))], ['種子', ids.filter(k => k.startsWith('seed'))]];
    return grp.filter(g => g[1].length).map(([n, l]) => `<div class="lh">${t(n)}</div>` + l.map(k => li(tab, k, `<span>${D.ITEMS[k].i} ${iname(k)}</span><em>${S.inv[k]}</em>`)).join('')).join('') || `<p class="muted">${t('空空的')}</p>`;
  }
  if (tab === 'craft') {
    const grp = D.SLOTS.map(sl => [D.SLOT_N[sl], Object.keys(D.EQUIP).filter(id => D.EQUIP[id].slot === sl && D.EQUIP[id].cost)]);
    return `<div class="lh">⛽ ${t('柴油')}</div>${li(tab, 'diesel', `<span>🛢️ ${t('船柴油')}</span>`)}<div class="lh">🧰 ${t('道具')}</div>${D.CRAFT_EXTRA.map(c => li(tab, 'x:' + c.id, `<span>${c.i} ${t(c.n)}</span>${c.rod && S.rod ? '<em>✔</em>' : ''}`)).join('')}`
      + grp.map(([n, l]) => `<div class="lh">${t(n)}</div>` + l.map(id => li(tab, id, `<span class="lic">${eqIcon(id)} ${t(D.EQUIP[id].n)}</span>${S.own[id] ? '<em>✔</em>' : ''}`)).join('')).join('');
  }
  if (tab === 'ship') return D.SHIP_SLOTS.map(sl => { const P = D.SHIP[sl], lv = S.ship.lv[sl]; return li(tab, sl, `<span>${P.i} ${t(P.n)}</span><em>${lv ? 'Lv' + lv : t('未裝')}</em>`); }).join('');
  return '';
}
function menuDetail() {
  const S = St(), tab = UI.menu, sel = UI.sel[tab];
  if (!sel) return `<p class="muted">${t('從清單選一項。')}</p>`;
  if (tab === 'item') {
    const it = D.ITEMS[sel]; if (!it) return '';
    const fx = [it.sup ? t('🍱 水／食物 +{n}', { n: it.sup }) : '', it.mood ? t('💗 情緒 +{n}', { n: it.mood }) : '', it.heal ? t('❤ 生命 +{n}', { n: it.heal }) : ''].filter(Boolean).join('　');
    return `<div class="dhead"><div class="dic">${it.i}</div><div><h3>${iname(sel)}</h3><div class="muted">${t('持有 {n}', { n: S.inv[sel] || 0 })}</div></div></div>
      <p>${it.d ? t(it.d) : ''}</p>${fx ? `<p class="fx">${fx}</p>` : ''}
      <div class="brow">${it.sup || it.heal || it.mood ? `<button class="btn primary big" data-eat="${sel}" ${S.inv[sel] > 0 ? '' : 'disabled'}>${sel === 'snack' ? t('🦴 餵狗狗') : it.sup ? t('吃／喝') : t('使用')}</button>` : ''}</div>`;
  }
  if (tab === 'craft') {
    if (sel === 'diesel') { const c = D.DIESEL_COST(S.ring); return `<div class="dhead"><div class="dic">🛢️</div><div><h3>${t('船柴油')}</h3><div class="muted">${t('持有 {n}', { n: S.inv.diesel || 0 })}</div></div></div><p>${t(D.ITEMS.diesel.d)}</p><p class="muted small">${t('價格跟著目前的圈數變貴（第 {r} 圈）。也可以在島上找 ⛽ 柴油桶。', { r: S.ring })}</p><div class="cost big">${costHtml(c)}</div><div class="brow"><button class="btn primary big" data-dieselcraft ${gm().has(c) ? '' : 'disabled'}>🔨 ${t('打造')}</button></div>`; }
    if (sel.startsWith('x:')) { const c = D.CRAFT_EXTRA.find(x => x.id === sel.slice(2)); return `<div class="dhead"><div class="dic">${c.i}</div><div><h3>${t(c.n)}</h3></div></div><p>${c.d ? t(c.d) : c.give ? Object.keys(c.give).map(k => t(D.ITEMS[k].d || '')).join('') : ''}</p><div class="cost big">${costHtml(c.cost)}</div><div class="brow"><button class="btn primary big" data-craftx="${c.id}" ${gm().has(c.cost) && !(c.rod && S.rod) ? '' : 'disabled'}>${c.rod && S.rod ? t('已擁有') : '🔨 ' + t('打造')}</button></div>`; }
    const e = D.EQUIP[sel], own = S.own[sel];
    const look = Object.assign({}, gm().rigLook()); if (e.slot === 'head') look.hw = e.hw; if (e.slot === 'weapon') look.weapon = e.look; if (e.slot === 'body') look.armor = e.look; if (e.slot === 'feet') look.boots = e.look; if (e.slot === 'acc') look.accessory = e.look;
    return `<div class="dhead">${dollImg(look, 110)}<div><h3>${t(e.n)}</h3><div class="muted">${t(D.SLOT_N[e.slot])}</div><p class="fx">${statTxt(e)}</p></div></div>${e.d ? `<p>${t(e.d)}</p>` : ''}
      ${own ? `<div class="brow"><button class="btn good big" data-equip="${e.slot}" data-id="${sel}">${S.gear[e.slot] === sel ? t('✔ 裝備中') : t('換上')}</button></div>` : `<div class="cost big">${costHtml(e.cost)}</div><div class="brow"><button class="btn primary big" data-crafte="${sel}" ${gm().has(e.cost) ? '' : 'disabled'}>🔨 ${t('打造')}</button></div>`}`;
  }
  if (tab === 'ship') {
    const P = D.SHIP[sel], lv = S.ship.lv[sel], nx = lv + 1, c = nx <= P.max ? D.shipCost(sel, nx) : null, dock = gm().atDock();
    const line = l => [P.hp ? `HP ${P.hp[l]}` : '', P.def ? `${t('防禦')} ${P.def[l]}` : '', P.ram && P.ram[l] ? `${t('衝撞')} ${P.ram[l]}` : '', P.speed ? `${t('速度')} ${P.speed[l]}` : '', P.mood && P.mood[l] ? t('情緒 +{n}/分', { n: P.mood[l] }) : '', P.repair && P.repair[l] ? t('航行維修：每秒 +{n} 船 HP', { n: P.repair[l] }) : '', P.dmg ? `${t('攻擊')} ${P.dmg[l]}・${t('射程')} ${P.range}` : ''].filter(Boolean).join('・') || '—';
    const ss = gm().shipStats();
    return `<p class="shipline small">⚡${t('速度')} ${ss.speed}・❤${t('船 HP')} ${Math.ceil(S.ship.hp)}/${ss.hp}・🛡${t('船防禦')} ${ss.def}・⚔${t('船攻擊')} ${ss.atk}</p><div class="dhead"><div class="dic">${P.i}</div><div><h3>${t(P.n)} ${lv ? 'Lv' + lv : t('（未安裝）')}</h3><div class="muted">${t(P.d)}</div></div></div>
      <div class="lh">${t('外觀（隨時免費換，上面直接看到）')}</div><div class="styles">${D.SHIP_STYLES.map((s, i) => `<button class="sty ${S.ship.look[sel] === i ? 'on' : ''}" data-shiplook="${sel}" data-i="${i}"><i style="background:linear-gradient(135deg,${s.hull} 50%,${s.accent} 50%)"></i>${t(s.n)}</button>`).join('')}</div>
      <p>${t('目前：')}${lv ? line(lv) : '—'}</p>${c ? `<p>${t('下一級：')}<b>${line(nx)}</b></p><div class="cost big">${costHtml(c)}</div>` : `<p class="okc">${t('已經是最高等級')}</p>`}
      ${c && !dock ? `<p class="noc small">${t('⚠ 要在有「⚓ 船塢」的島靠岸（或在那座島上）才能升級')}</p>` : ''}
      <div class="brow">${c ? `<button class="btn primary big" data-shipup="${sel}" ${dock && gm().has(c) ? '' : 'disabled'}>${lv ? t('⬆ 升級') : t('🔧 安裝')}</button>` : ''}</div>`;
  }
  return '';
}
// 裝備（暗黑破壞神式）：人物在中間、五個裝備格圍一圈，點格子換裝
function equipView() {
  const S = St(), sl = UI.eqSlot;
  const box = s => { const id = S.gear[s]; return `<button class="eqbox ${s} ${sl === s ? 'on' : ''}" data-eqslot="${s}">${id ? eqIcon(id) : '<span class="emp">＋</span>'}<small>${t(D.SLOT_N[s])}</small></button>`; };
  const list = Object.keys(D.EQUIP).filter(id => D.EQUIP[id].slot === sl && S.own[id]);
  const cur = D.EQUIP[S.gear[sl]];
  return `<div class="eqwrap"><div class="eqgrid">${box('head')}${box('weapon')}<div class="eqdoll">${dollImg(gm().rigLook(), 200)}</div>${box('body')}${box('acc')}${box('feet')}</div>
    <div class="eqside"><div class="lh">${t(D.SLOT_N[sl])}${cur ? '：' + t(cur.n) : ''}</div>${cur ? `<p class="fx small">${statTxt(cur)}</p>` : ''}
      <div class="eqinv">${list.map(id => `<button class="eqitem ${S.gear[sl] === id ? 'on' : ''}" data-equip="${sl}" data-id="${id}" title="${esc(t(D.EQUIP[id].n))}">${eqIcon(id)}<small>${esc(t(D.EQUIP[id].n))}</small></button>`).join('') || `<p class="muted small">${t('還沒有這個欄位的裝備（到「打造」做、打 BOSS、釣魚、神秘商人）')}</p>`}</div>
      ${S.gear[sl] && sl !== 'weapon' ? `<div class="brow left"><button class="btn sm" data-equip="${sl}" data-id="">${t('卸下')}</button></div>` : ''}
      ${statusPanel()}</div></div>`;
}
function renderMenu() {
  const tab = UI.menu; if (!tab) return;
  if (!UI.sel[tab]) UI.sel[tab] = { item: Object.keys(D.ITEMS).find(k => St().inv[k] > 0), craft: 'spear', ship: 'hull' }[tab];
  const tl = TABS.find(x => x[0] === tab), m = $('#menu');
  m.className = tab === 'ship' ? 'side' : ''; document.body.classList.toggle('shipmenu', tab === 'ship');
  const body = tab === 'equip' ? equipView() : `<div class="mcols"><div class="mlist">${menuList()}</div><div class="mdetail">${menuDetail()}</div>${tab === 'ship' ? '' : `<div class="mstat">${statusPanel()}</div>`}</div>`;
  const sc = m.querySelector('.mlist') ? m.querySelector('.mlist').scrollTop : 0;
  m.innerHTML = `<div class="mtop"><div class="tabs">${TABS.map(([id, en, zh]) => `<button class="${tab === id ? 'on' : ''}" data-menu="${id}"><small>${en}</small>${t(zh)}</button>`).join('')}</div><button class="mx" data-closemenu>✕</button></div>
    <div class="mtitle">${tl[1]} <small>— ${t(tl[2])}</small></div>${body}${tab === 'ship' ? `<div class="mstat inline">${statusPanel()}</div>` : ''}`;
  const l = m.querySelector('.mlist'); if (l) l.scrollTop = sc;
}

// ---------------- 地圖：先選島（標在地圖上）再按確認傳送 ----------------
function mapModal() {
  const S = St(), flags = Object.keys(S.isl).filter(id => S.isl[id].flag).map(Number), sel = UI.mapSel;
  /* 第 38 輪：地圖下方分成「島嶼／地標」兩個分頁；去過的地標也能傳送 */
  const tab = UI.mapTab || 'isl', selL = UI.mapSelL, lms = W.landmarks.filter(l => (S.found || {})[l.id]);
  const nm = isl => isl.starter ? t('新手島') : isl.type === 'maldives' ? t('馬爾地夫') : isl.merchant ? t('神秘商人之島') : t('島 #{n}', { n: isl.id });
  // 第 14 輪：有隱藏故事的島在傳送清單標註（未調查／已讀＋系列名）
  const loreTag = isl => (isl.teacher ? `・🎨${t('復興商工')}` : '') + loreTag0(isl);
  const bossTag = isl => !isl.boss ? '' : `・<span class="${bossRespawning(isl) ? 'muted' : ''}">👑 ${esc(t(D.MON[isl.boss.t].n))}</span>`;
  const loreTag0 = isl => { if (!isl.ruin) return ''; const L = D.LORE[isl.ruin.lore], rd = (S.isl[isl.id] || {}).lore; return `・📜${t(D.LORE_SERIES[L.series || 'main'])}${rd ? '✔' : t('（未調查）')}`; };
  modal(`<h2>🗺 ${t('地圖')}</h2><p class="muted small">${S.land == null ? t('點地圖上的位置，船就會開過去。＋／－（滾輪、雙指）縮放，放大後可拖曳。') : t('在島上不能開船；可以用旗子傳送。')}${t('虛線是每一圈的邊界。')}${gm().radarLv() ? t('📡 雷達偵測到第 {n} 圈。', { n: gm().radarLv() }) : ''}</p>
    <div class="mapwrap"><canvas id="bigmap"></canvas><div class="mapzoom"><button data-mapz="1" title="${t('放大')}">＋</button><button data-mapz="-1" title="${t('縮小')}">－</button><button data-mapz="0" title="${t('回到船的位置')}">⌖</button></div></div>
    <div class="tabs maptabs">${[['isl', '🏝 ' + t('島嶼') + ` ${flags.length}`], ['lm', '🗿 ' + t('地標') + ` ${lms.length}`]].map(([k, n]) => `<button class="btn sm ${tab === k ? 'on' : ''}" data-maptab="${k}">${n}</button>`).join('')}</div>
    ${tab === 'lm' ? `<div class="lh">🗿 ${t('去過的地標（先選，再按傳送）')}</div><div class="flags">${lms.length ? lms.map(l => `<button class="btn sm ${selL === l.id ? 'on' : ''}" data-mapsell="${l.id}">${t(l.n)}・${t('第{n}圈', { n: D.ringAt(Math.hypot(l.x, l.z)) })}</button>`).join('') : `<p class="muted small">${t('還沒有發現地標。開船經過沉沒地標附近就會記錄下來。')}</p>`}</div>` : `
    <div class="lh">🚩 ${t('去過的島（先選，再按傳送）')}</div>
    <div class="flags">${flags.length ? flags.map(id => { const isl = W.islands[id]; return `<button class="btn sm ${sel === id ? 'on' : ''}" data-mapsel="${id}">${nm(isl)}・${t('第{n}圈', { n: isl.ring })}${bossTag(isl)}${loreTag(isl)}${S.isl[id].b.length ? `・🏠${S.isl[id].b.length}` : ''}</button>`; }).join('') : `<p class="muted small">${t('還沒有插旗。上岸就會自動插旗。')}</p>`}</div>`}
    <div class="brow tpbar">${tab === 'isl' && sel != null ? `<button class="btn good big" data-tp="${sel}">🌀 ${t('傳送到「{n}」', { n: nm(W.islands[sel]) + loreTag(W.islands[sel]) })}</button>` : ''}${tab === 'lm' && selL ? `<button class="btn good big" data-tplm="${selL}">🌀 ${t('傳送到「{n}」', { n: t((W.landmarks.find(l => l.id === selL) || {}).n || '') })}</button>` : ''}<button class="btn" data-close>${t('關閉')}</button></div>`);
  drawMap();
}
// 第 10 輪：展開地圖可縮放（＋／－、滾輪、雙指）＋拖曳移動
const MAPZ = UI.mapZ = { z: 1, x: 0, zc: 0 }, MAPZ_MAX = 8;
function mapZoom(f, ax, az) {   // ax/az：縮放中心（世界座標），沒給就用目前畫面中心
  const z0 = MAPZ.z, z1 = Math.max(1, Math.min(MAPZ_MAX, z0 * f)); if (z1 === z0) return;
  if (ax != null) { MAPZ.x = ax - (ax - MAPZ.x) * z0 / z1; MAPZ.zc = az - (az - MAPZ.zc) * z0 / z1; }
  MAPZ.z = z1; if (z1 === 1) { MAPZ.x = 0; MAPZ.zc = 0; } drawMap();
}
function mapFocusBoat() { const S = St(), b = S.land != null ? { x: G.RT.p.x, z: G.RT.p.z } : S.boat; MAPZ.z = Math.max(MAPZ.z, 4); MAPZ.x = b.x; MAPZ.zc = b.z; drawMap(); }
function bindMap(cv) {
  if (cv._bound) return; cv._bound = true;
  const pts = new Map(); let moved = 0, pinch0 = 0;
  const w2 = (cx, cy) => { const r = cv.getBoundingClientRect(), sc = r.width / ((D.MAL_DIST + 400) * 2) * MAPZ.z; return [MAPZ.x + (cx - r.left - r.width / 2) / sc, MAPZ.zc + (cy - r.top - r.height / 2) / sc, sc]; };
  cv.addEventListener('wheel', e => { e.preventDefault(); const [x, z] = w2(e.clientX, e.clientY); mapZoom(e.deltaY < 0 ? 1.25 : 0.8, x, z); }, { passive: false });
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 1) moved = 0; if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch0 = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
  cv.addEventListener('pointermove', e => {
    const p = pts.get(e.pointerId); if (!p) return;
    if (pts.size === 2) { pts.set(e.pointerId, [e.clientX, e.clientY]); const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch0 && Math.abs(d / pinch0 - 1) > 0.04) { const [x, z] = w2((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); mapZoom(d / pinch0, x, z); pinch0 = d; } moved = 99; return; }
    const dx = e.clientX - p[0], dy = e.clientY - p[1]; moved += Math.abs(dx) + Math.abs(dy); pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (moved > 6 && MAPZ.z > 1) { const sc = w2(0, 0)[2]; MAPZ.x -= dx / sc; MAPZ.zc -= dy / sc; drawMap(); }
  });
  const up = e => { pts.delete(e.pointerId); if (pts.size < 2) pinch0 = 0; };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('click', e => {
    if (moved > 6) { moved = 0; return; }   // 剛剛是拖曳／雙指，不算點擊
    if (St().land != null) { UI.toast(t('在島上不能開船')); return; }
    const [x, z] = w2(e.clientX, e.clientY);
    closeModal(); gm().sailTo(x, z, true); UI.toast(t('⛵ 出發！'));
  });
}
function drawMap() {
  const cv = $('#bigmap'); if (!cv) return; bindMap(cv);
  const S = St(), Rm = D.MAL_DIST + 400, w = cv.clientWidth, h = w, dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.style.height = h + 'px'; cv.width = w * dpr; cv.height = h * dpr;
  const cx = cv.getContext('2d'); cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const sc = w / (Rm * 2) * MAPZ.z, P = (x, z) => [w / 2 + (x - MAPZ.x) * sc, h / 2 + (z - MAPZ.zc) * sc], [ox, oy] = P(0, 0);
  cx.fillStyle = '#0b2a40'; cx.fillRect(0, 0, w, h);
  D.RINGS.forEach((r, i) => { cx.strokeStyle = i + 1 === S.ring ? '#ff9a5a' : i + 1 < S.ring ? 'rgba(124,240,208,.5)' : 'rgba(255,255,255,.3)'; cx.lineWidth = i + 1 === S.ring ? 2 : 1; cx.setLineDash([5, 4]); cx.beginPath(); cx.arc(ox, oy, r * sc, 0, 7); cx.stroke(); cx.setLineDash([]);
    cx.fillStyle = 'rgba(255,255,255,.6)'; cx.font = '10px sans-serif'; cx.fillText(`${i + 1}`, ox + r * sc * 0.71 - 8, oy + r * sc * 0.71 - 2); });
  W.seaBoss.forEach(sb => { if (sb.ring > gm().radarLv()) return; const [x, y] = P(sb.x, sb.z); cx.fillStyle = '#ff5a8a'; cx.font = '12px sans-serif'; cx.fillText('☠', x - 6, y + 4); });
  W.landmarks.forEach(l => { if (!(S.found || {})[l.id] && D.ringAt(Math.hypot(l.x, l.z)) > gm().radarLv()) return; const [x, y] = P(l.x, l.z); cx.font = '12px sans-serif'; cx.fillText('🗿', x - 6, y + 4); });
  W.islands.forEach(isl => {
    if (!known(isl) && !isl.goal) return;
    const [x, y] = P(isl.x, isl.z), r = Math.max(2.5, isl.r * sc);
    cx.fillStyle = isl.type === 'maldives' ? '#7cf0d0' : S.seen.includes(isl.id) ? '#e8d8a0' : 'rgba(232,216,160,.5)'; cx.fillRect(x - r, y - r, r * 2, r * 2);
    marks(cx, x, y, isl, 10);
  });
  if (UI.mapSelL) { const l = W.landmarks.find(q => q.id === UI.mapSelL); if (l) { const [x, y] = P(l.x, l.z); cx.strokeStyle = '#7cf0d0'; cx.lineWidth = 2.5; cx.beginPath(); cx.arc(x, y, 10, 0, 7); cx.stroke(); } }
  if (UI.mapSel != null) { const isl = W.islands[UI.mapSel], [x, y] = P(isl.x, isl.z); cx.strokeStyle = '#7cf0d0'; cx.lineWidth = 2.5; cx.beginPath(); cx.arc(x, y, 9, 0, 7); cx.stroke(); cx.beginPath(); cx.moveTo(x, y - 20); cx.lineTo(x, y - 11); cx.moveTo(x - 4, y - 15); cx.lineTo(x, y - 11); cx.lineTo(x + 4, y - 15); cx.stroke(); }
  const [mx, mz] = P(W.MAL.x, W.MAL.z); cx.fillStyle = '#fff'; cx.font = 'bold 12px sans-serif'; cx.textAlign = 'center'; cx.fillText(S.seen.includes(W.MAL_ID) ? t('馬爾地夫') : t('馬爾地夫？'), mx, mz - 10);
  const [tx, tz] = P(W.T101.x, W.T101.z); cx.fillText('101', tx, tz + 14); cx.textAlign = 'left';
  const b = S.land != null ? { x: G.RT.p.x, z: G.RT.p.z } : S.boat, [bx, bz] = P(b.x, b.z);
  cx.save(); cx.translate(bx, bz); cx.rotate(-S.boat.yaw); cx.fillStyle = '#ffde59'; cx.beginPath(); cx.moveTo(0, -8); cx.lineTo(6, 7); cx.lineTo(-6, 7); cx.closePath(); cx.fill(); cx.restore();
  cx.fillStyle = 'rgba(255,255,255,.8)'; cx.font = '11px sans-serif'; cx.fillText('N ↑', 6, 14);
  if (MAPZ.z > 1) { cx.textAlign = 'right'; cx.fillText(`${Math.round(MAPZ.z * 10) / 10}×`, w - 6, 14); cx.textAlign = 'left'; }
}

// 作者其他遊戲（個人檔案的支持作者區＋設定）
const otherGames = () => `<div class="ogames"><div class="oglabel">🎮 ${t('作者其他遊戲')}</div><div class="oglist"><a class="oglink" href="https://meowoof-knights.vercel.app" target="_blank" rel="noopener noreferrer">🛡️ ${t('貓狗裝盔甲')}</a><a class="oglink" href="https://meowoof-shop-2.vercel.app" target="_blank" rel="noopener noreferrer">🐱 ${t('喵汪星人吸貓擼狗店')}</a><a class="oglink" href="https://star-freight-game.vercel.app" target="_blank" rel="noopener noreferrer">🚀 ${t('星際貨運')}</a><a class="oglink" href="https://zombie-king.vercel.app" target="_blank" rel="noopener noreferrer">🧟 ${t('殭屍之王')}</a><a class="oglink" href="https://sky-rift-idle.vercel.app" target="_blank" rel="noopener noreferrer">☁️ ${t('天空裂洞物語')}</a><a class="oglink" href="https://floating-kingdom.vercel.app" target="_blank" rel="noopener noreferrer">🚢 ${t('浮空國度')}</a></div></div>`;
// ---------------- 個人檔案：等級、改外觀、旗子、抖內 ----------------
function profile() {
  const S = St(), st = gm().stats(), need = D.LV.need(S.lv);
  modal(`<div class="prof">${dollImg(gm().rigLook(), 130)}<div><h2>Lv.${S.lv} ${esc(S.name)}</h2>
    <div class="xpbar"><i style="width:${Math.min(100, S.xp / need * 100)}%"></i><span>XP ${S.xp}/${need}</span></div>
    <p class="small">${t('攻擊')} ${st.atkFinal}・${t('防禦')} ${st.def}・${t('生命')} ${st.maxHp}・${t('閃避')} ${st.dodge}%</p>
    <p class="muted small">${t('擊倒 {a}・BOSS {b}・海怪 {c}・摸狗 {d} 次', { a: S.stats.kills, b: S.stats.bosses || 0, c: S.stats.seaKills, d: S.stats.pets })}</p></div></div>
    <div class="brow"><button class="btn primary" data-editchar>🎨 ${t('修改主角外觀')}</button><button class="btn primary" data-editdog>🐕 ${t('修改狗狗外觀')}</button><button class="btn primary" data-flagedit>🚩 ${t('旗子樣式')}</button></div>
    <div class="sgroup"><div class="slabel">☕ ${t('支持作者')}</div><p class="muted small">${t('喜歡這款遊戲的話，可以請作者喝杯咖啡 🙏')}</p><a class="btn donate" href="${D.DONATE_URL}" target="_blank" rel="noopener noreferrer">💖 ${t('抖內作者（PayPal）')}</a>${otherGames()}</div>
    <div class="brow"><button class="btn" data-close>${t('關閉')}</button></div>`);
}
// 旗子設計
function flagEditor() {
  const st = UI.flagDraft || (UI.flagDraft = Object.assign({}, St().flagSt)), F = D.FLAG;
  const opt = (k, list) => list.map(([v, n]) => `<button class="btn sm ${st[k] === v ? 'on' : ''}" data-flag="${k}" data-v="${v}">${t(n)}</button>`).join('');
  const sw = (k, list) => list.map(c => `<button class="sw ${st[k] === c ? 'on' : ''}" style="background:${c}" data-flag="${k}" data-v="${c}"></button>`).join('');
  modal(`<h2>🚩 ${t('旗子樣式')}</h2><div class="flagprev"><img class="pxi" src="${M.flagURL(st, 192)}" alt=""></div>
    <div class="crow"><span>${t('底色')}</span>${sw('bg', F.bg)}</div>
    <div class="crow"><span>${t('圖案色')}</span>${sw('fg', F.fg)}</div>
    <div class="crow"><span>${t('材質')}</span>${opt('mat', F.mat)}</div>
    <div class="crow"><span>${t('邊框')}</span>${opt('border', F.border)}</div>
    <div class="crow"><span>${t('底圖')}</span>${opt('pat', F.pat)}</div>
    <div class="crow"><span>${t('符號')}</span>${opt('sym', F.sym)}</div>
    <div class="crow"><span>${t('家徽')}</span>${opt('crest', F.crest)}</div>
    <div class="brow"><button class="btn" data-flagcancel>${t('取消')}</button><button class="btn good big" data-flagsave>✔ ${t('套用到所有旗子')}</button></div>`);
}

// ---------------- 名字、紙娃娃、選狗、劇情 ----------------
const NAME_MAX = 20;
const WIDE = [[0x1100, 0x115f], [0x2e80, 0xa4cf], [0xac00, 0xd7a3], [0xf900, 0xfaff], [0xfe30, 0xfe4f], [0xff00, 0xff60], [0xffe0, 0xffe6], [0x20000, 0x3fffd]];
const BAD = [[0x0, 0x1f], [0x7f, 0x9f], [0x200b, 0x200f], [0x2028, 0x202e], [0x2060, 0x206f], [0xfeff, 0xfeff], [0x3c, 0x3c], [0x3e, 0x3e]];
const inR = (cp, r) => r.some(([a, b]) => cp >= a && cp <= b);
const nameW = n => Array.from(n).reduce((w, ch) => w + (inR(ch.codePointAt(0), WIDE) ? 2 : 1), 0);
const cleanName = raw => Array.from(String(raw || '').normalize('NFC')).filter(ch => !inR(ch.codePointAt(0), BAD)).join('').trim().replace(/\s+/g, ' ');
function askName(focus = true) {
  modal(`<div class="story"><h2>${t('你叫什麼名字？')}</h2><p class="muted">${t('最多 10 個中文字或 20 個英文字')}</p>
    <input id="nameInput" class="text-input" autocomplete="off" placeholder="${esc(t('輸入名字'))}" value="${esc(St().name)}">
    <div class="nrow"><small id="nameErr" class="noc"></small><small id="nameCount" class="muted">0/${NAME_MAX}</small></div>
    ${languageSelect()}
    <div class="brow"><button class="btn primary big" data-namego>${t('決定')}</button></div></div>`, true);
  if (focus) setTimeout(() => { const el = $('#nameInput'); if (el) el.focus(); }, 60);
}
function submitName() {
  const n = cleanName(($('#nameInput') || {}).value), err = $('#nameErr');
  if (!n) { err.textContent = t('請輸入名字'); return; }
  if (nameW(n) > NAME_MAX) { err.textContent = t('名字太長了'); return; }
  St().name = n; gm().save(); closeModal(); creator('char');
}
function creator(step) {
  const first = UI.step !== step;
  UI.step = step; document.body.classList.add('creating');
  if (first) gm().creatorFocus(step);
  const S = St(), el = $('#create'), edit = S.created; el.hidden = false;
  const sw = (k, list) => list.map(c => `<button class="sw ${S.look[k] === c ? 'on' : ''}" style="background:${c}" data-look="${k}" data-v="${c}"></button>`).join('');
  if (step === 'char') {
    el.innerHTML = `<div class="chead">${dollImg(gm().rigLook(), 96)}<div><h3>${edit ? t('修改主角外觀') : t('{n}，選擇你的樣子', { n: esc(S.name) })}</h3><p class="muted small">${t('上面可以拖曳轉動鏡頭、雙指縮放。')}</p></div></div>
      <div class="crow"><span>${t('名字')}</span><input id="charName" class="text-input sm" maxlength="20" value="${esc(S.name)}"></div>
      <div class="crow"><span>${t('性別')}</span><button class="btn ${S.look.gender === 'm' ? 'on' : ''}" data-gender="m">👦 ${t('男生')}</button><button class="btn ${S.look.gender === 'f' ? 'on' : ''}" data-gender="f">👧 ${t('女生')}</button></div>
      ${S.look.gender === 'f' ? `<div class="crow"><span>${t('髮型')}</span><button class="btn sm ${S.look.hairStyle !== 'short' ? 'on' : ''}" data-hs="long">${t('長髮')}</button><button class="btn sm ${S.look.hairStyle === 'short' ? 'on' : ''}" data-hs="short">${t('短髮')}</button></div>` : ''}
      <div class="crow"><span>${t('膚色')}</span>${sw('skin', D.SKIN)}</div>
      <div class="crow"><span>${t('髮色')}</span>${sw('hair', D.HAIR)}</div>
      <div class="crow"><span>${t('頭飾')}</span><button class="hwb ${!S.gear.head ? 'on' : ''}" data-hw="">${t('無')}</button>${D.HEADWEAR.filter(k => !edit || S.own['hw_' + k]).map(k => `<button class="hwb ${S.gear.head === 'hw_' + k ? 'on' : ''}" data-hw="${k}" title="${t(D.HW_NAME[k])}">${hwIcon(k)}</button>`).join('')}</div>
      <p class="muted small">${edit ? t('只能選已經擁有的頭飾。') : t('開場免費選一個頭飾，其他的之後可以做。初始裝備：🔪 復興商工30度角美工刀、👕 舊 T 恤、🩴 藍白拖。')}</p>
      <div class="brow">${edit ? `<button class="btn good big" data-editdone>✔ ${t('完成')}</button>` : `<button class="btn primary big" data-cnext>${t('下一步：選狗狗夥伴 ▶')}</button>`}</div>`;
  } else {
    const B = D.BREEDS[S.dog.breed];
    el.innerHTML = `<h3>${edit ? t('修改狗狗外觀') : t('選一隻永久夥伴')}</h3><p class="muted small">${t('狗狗會一直跟著你：陪你上岸、幫你打怪、偶爾挖到寶。記得常常摸摸牠，你的情緒價值就靠牠了。')}</p>
      <div class="crow"><span>${t('品種')}</span>${Object.entries(D.BREEDS).map(([id, b]) => `<button class="btn sm ${S.dog.breed === id ? 'on' : ''}" data-breed="${id}">${t(b.n)}</button>`).join('')}</div>
      <div class="crow"><span>${t('花色')}</span>${B.coats.map((c, i) => `<button class="btn sm ${S.dog.coat === i ? 'on' : ''}" data-coat="${i}"><i class="dot" style="background:${c.a}"></i>${t(c.n)}</button>`).join('')}</div>
      <div class="crow"><span>${t('名字')}</span><input id="dogName" class="text-input sm" maxlength="10" value="${esc(S.dog.name)}"></div>
      <div class="brow">${edit ? `<button class="btn good big" data-editdone>✔ ${t('完成')}</button>` : `<button class="btn" data-cback>◀ ${t('上一步')}</button><button class="btn primary big" data-cgo>${t('出發！▶')}</button>`}</div>`;
  }
}
function readNames() {
  const S = St(), dn = $('#dogName'), cn = $('#charName');
  if (dn) { const v = cleanName(dn.value).slice(0, 10); S.dog.name = v || t(D.DOG_NAMES[S.dog.breed]); }
  if (cn) { const v = cleanName(cn.value); if (v && nameW(v) <= NAME_MAX) S.name = v; }
}
function editDone() {
  readNames(); UI.step = null; $('#create').hidden = true; document.body.classList.remove('creating');
  gm().creatorFocus(null); gm().save(); UI.refresh();
}
function creatorDone() {
  const S = St(); readNames();
  UI.step = null; $('#create').hidden = true; document.body.classList.remove('creating');
  document.body.classList.add('intro');
  gm().creatorFocus(null);
  story(D.STORY, D.STORY_TITLE, () => { S.created = true; document.body.classList.remove('intro'); gm().save(); UI.quest(true); UI.refresh(); UI.toast(t('🐱 船長：歡迎上船，{n}！', { n: S.name }), 'good'); });
}
function story(pages, title, done) { UI.story = { pages, title, done, i: 0 }; storyPage(); }
function storyPage() {
  const s = UI.story, S = St(), last = s.i >= s.pages.length - 1, fill = x => esc(t(x)).replace(/\{name\}/g, esc(S.name)).replace(/\{dog\}/g, esc(S.dog.name));
  modal(`<div class="story"><div class="pg">${s.i + 1} / ${s.pages.length}</div><p class="line">${fill(s.pages[s.i])}</p>
    ${last && s.title ? `<p class="punch">${fill(s.title)}</p>` : ''}${last && s.extra ? `<p class="muted small">${t(s.extra)}</p>` : ''}
    <div class="brow">${last ? '' : `<button class="btn" data-storyskip>${t('跳過')}</button>`}<button class="btn primary" data-storynext>${last ? (s.done ? t('開始') : t('關閉')) : t('下一頁 ▶')}</button></div></div>`, true);
}
function storyEnd() { const s = UI.story; UI.story = null; closeModal(); if (s && s.done) s.done(); }
UI.ending = function () {
  const S = St();
  story(D.ENDING, D.ENDING_TITLE, () => { UI.toast(t('🎉 自由模式：繼續探索、建設吧！'), 'good'); UI.quest(true); });
  if (D.LORE.every((L, k) => L.series || S.lore.includes(k))) UI.story.extra = D.ENDING_ALL;   // 珊瑚方舟系列全收
  storyPage();
  gm().give({ metal: 200, wood: 200, can: 10 }); gm().addMood(100);
};
const loreTxt = s => t(s, { name: St().name, dog: (St().dog || {}).name || '' });
UI.lore = function (k, first) {
  const L = D.LORE[k];
  modal(`<div class="story"><h2>📜 ${loreTxt(L.t)}</h2><p class="line">${esc(loreTxt(L.b))}</p><p class="muted small">${L.series ? '〔' + t(D.LORE_SERIES[L.series]) + '〕' : ''}${t('隱藏故事 {a}/{b}', { a: St().lore.length, b: D.LORE.length })}${first ? (L.hp ? t('（第一次發現：最大生命 +{n}、情緒 +20、還有獎勵）', { n: L.hp }) : t('（第一次調查：情緒 +20、還有獎勵）')) : ''}</p><div class="brow"><button class="btn primary" data-close>${t('收好')}</button></div></div>`);
};
function journal() {
  const S = St(), groups = {};
  D.LORE.forEach((L, k) => (groups[L.series || 'main'] = groups[L.series || 'main'] || []).push(k));
  const body = Object.entries(groups).map(([sr, ks]) => `<div class="lh">📚 ${t(D.LORE_SERIES[sr])}（${ks.filter(k => S.lore.includes(k)).length}/${ks.length}）</div>` + ks.map(k => { const L = D.LORE[k];
    return S.lore.includes(k) ? `<details class="lore"><summary>${loreTxt(L.t)}</summary><p>${esc(loreTxt(L.b)).replace(/\n/g, '<br>')}</p></details>` : `<div class="lore lock">${L.series ? t('？？？（某座島上的建築物裡）') : t('？？？（第 {n} 圈的某座廢墟）', { n: Math.floor(k / 2) + 1 })}</div>`; }).join('')).join('');
  modal(`<h2>📖 ${t('隱藏故事 {a}/{b}', { a: S.lore.length, b: D.LORE.length })}</h2>${body}
    <div class="brow"><button class="btn" data-set>◀ ${t('設定')}</button><button class="btn primary" data-close>${t('關閉')}</button></div>`);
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
  UI.toast(t('存檔已下載'), 'good');
}
async function saveCopy() {
  const code = await exportSave();
  try { await navigator.clipboard.writeText(code); UI.toast(t('存檔代碼已複製'), 'good'); }
  catch (e) { modal(`<h2>📋 ${t('複製存檔')}</h2><p class="muted small">${t('請長按全選、複製下面的代碼：')}</p><textarea class="text-input code" readonly onclick="this.select()">${code}</textarea><div class="brow"><button class="btn" data-set>◀ ${t('設定')}</button><button class="btn primary" data-close>${t('關閉')}</button></div>`); }
}
function importModal() {
  UI.pending = null;
  modal(`<h2>📥 ${t('匯入存檔')}</h2><p class="muted small">${t('選存檔檔案，或貼上存檔代碼。匯入會覆蓋目前的進度。')}</p>
    <label class="btn filebtn">📂 ${t('選檔案')}<input type="file" data-savefile accept=".txt,text/plain" hidden></label>
    <textarea id="saveCode" class="text-input code" placeholder="MALDIVES-SAVE2Z:…" spellcheck="false" autocomplete="off"></textarea>
    <div class="brow"><button class="btn" data-set>◀ ${t('設定')}</button><button class="btn primary" data-savepaste>${t('讀取')}</button></div>`);
}
async function importCheck(code) {
  const v = await parseSave(code);
  if (!v) { UI.toast(t('看不懂這個存檔'), 'bad'); return; }
  UI.pending = v;
  modal(`<h2>${t('確定匯入？')}</h2><div class="sum"><span>${t('名字')}</span><b>${esc(v.name || '—')}</b><span>${t('等級')}</span><b>Lv.${v.lv || 1}</b><span>${t('圈數')}</span><b>${t('第 {n} 圈', { n: v.ring || 1 })}</b><span>${t('隱藏故事')}</span><b>${(v.lore || []).length}/${D.LORE.length}</b></div>
    <p class="noc small">${t('目前的進度會被覆蓋，沒辦法復原。')}</p><div class="brow"><button class="btn" data-saveimp>${t('取消')}</button><button class="btn danger" data-saveok>${t('確定匯入')}</button></div>`);
}

// ---------------- 設定 ----------------
function settingsModal() {
  const st = G.settings, S = St(), pix = G.R.pix;
  modal(`<h2>⚙ ${t('設定')}</h2>
    <div class="sgroup">${languageSelect()}</div>
    <div class="sgroup"><div class="slabel">🎵 ${t('背景音樂')}</div>
      <div class="wrow"><label class="swl"><input type="checkbox" data-bgmon ${st.bgmOn !== false ? 'checked' : ''}> ${t('開啟')}</label><span>🔊</span><input id="bgmVol" type="range" min="0" max="100" value="${st.bgmVol}" ${st.bgmOn === false ? 'disabled' : ''}><b id="bgmVolN">${st.bgmVol}</b></div>
      <p class="muted small">${t('原創曲，全部用程式即時合成。')}${G.BGM && G.BGM.current() ? '♪ ' + t((G.BGM.SONGS.find(s => s.id === G.BGM.current()) || {}).name || '') : ''}</p></div>
    <div class="sgroup"><div class="slabel">👾 ${t('像素顆粒')}</div><div class="brow left">${[[1, '細緻'], [2, '標準'], [3, '粗'], [4, '超粗']].map(([v, n]) => `<button class="btn sm ${pix === v ? 'on' : ''}" data-pix="${v}">${t(n)}</button>`).join('')}</div></div>
    <div class="sgroup"><div class="slabel">☕ ${t('支持作者')}</div><p class="muted small">${t('喜歡這款遊戲的話，可以請作者喝杯咖啡 🙏')}</p>
      <a class="btn donate" href="${D.DONATE_URL}" target="_blank" rel="noopener noreferrer">💖 ${t('抖內作者（PayPal）')}</a>${otherGames()}</div>
    <div class="sgroup"><div class="slabel">💾 ${t('存檔')}</div><p class="muted small">${t('遊戲會自動存在這台裝置。換手機／電腦時，先匯出再到新裝置匯入。')}</p>
      <div class="brow left"><button class="btn primary" data-savedl>⬇ ${t('下載存檔')}</button><button class="btn" data-savecopy>📋 ${t('複製代碼')}</button><button class="btn" data-saveimp>📥 ${t('匯入')}</button></div></div>
    <div class="sgroup"><div class="slabel">🛟 ${t('卡點')}</div><p class="muted small">${t('船卡在岸邊或卡住動不了時，按這裡把船移到附近空曠的海面。')}</p><button class="btn primary" data-unstuck>🛟 ${t('重置船的位置')}</button></div>
    <div class="sgroup"><div class="slabel">📖 ${t('故事')}</div><div class="brow left"><button class="btn" data-replay>${t('重看開場')}</button><button class="btn" data-journal>${t('隱藏故事 {a}/{b}', { a: S.lore.length, b: D.LORE.length })}</button></div></div>
    <div class="sgroup"><div class="slabel">🔮 ${t('神秘模式')}</div><div class="wrow"><input id="secretCode" class="text-input sm" type="password" autocomplete="off" placeholder="${esc(t('輸入神秘代碼'))}"><button class="btn primary" data-secret>${t('確定')}</button></div></div>
    <div class="sgroup"><div class="slabel">🗑 ${t('重新開始')}</div><button class="btn danger" data-reset>${t('清除進度，重新開始')}</button></div>
    <div class="sgroup"><div class="slabel">📄 ${t('關於')}</div><p class="muted small">${t('原創遊戲。人物沿用作者「天空裂洞物語」的人物模組；3D 模型由程式方塊拼成、音樂為程式即時合成，皆可商用。使用 three.js（MIT 授權）。')}</p></div>
    <div class="brow"><button class="btn primary" data-close>${t('關閉')}</button></div>`);
}
function languageSelect() {
  return `<label class="slabel" for="languageSelect">🌐 ${t('語言')}</label>
    <select class="text-input language-select" id="languageSelect">${G.LANGS.map(l =>
      `<option value="${l.id}" lang="${l.id}"${G.lang === l.id ? ' selected' : ''}>${l.n}</option>`).join('')}</select>`;
}
function localizeChrome() {
  document.title = t('死前去一趟馬爾地夫');
  const splashTitle = $('#splashTitle b');
  if (splashTitle) splashTitle.textContent = document.title;
  $('#pname').title = t('支持作者');
  $('#btnSet').title = t('設定');
  $('#btnMap').title = $('#miniBtn').title = t('地圖');
}
function setLang(id) {
  if (!G.LANGS.some(l => l.id === id)) return;
  G.lang = id; G.settings.lang = id; saveSettings();
  document.documentElement.lang = id;
  localizeChrome();
  if (UI.step) creator(UI.step);
  actSig = ''; sheetSig = ''; $('#pname').dataset.h = '';
  UI.refresh(); UI.quest();
}

// ---------------- 刷新 ----------------
UI.refresh = function () { if (!St()) return; actions(); renderSheet(true); if (!$('#menu').hidden) renderMenu(); if (!St().created) return; hud(); UI.quest(); };
UI.slow = function () { hud(); actions(); renderSheet(false); if (!G.RT.fish) UI.fishUI(null); if (Date.now() > questOpenT && $('#quest').classList.contains('open')) UI.quest(); };

// ---------------- 事件 ----------------
document.addEventListener('click', e => {
  const b = e.target.closest('button, a.btn'); if (!b) { if (e.target.id === 'modal' && !UI.modalLock) closeModal(); return; }
  const d = b.dataset, S = St();
  if (b.id === 'pname') { if (S.created) profile(); return; }
  if (b.id === 'btnSet') { settingsModal(); return; }
  if (d.mapz != null) { if (+d.mapz === 0) mapFocusBoat(); else mapZoom(+d.mapz > 0 ? 1.5 : 1 / 1.5); return; }
  if (b.id === 'btnMap' || b.id === 'miniBtn') { UI.mapSel = null; mapModal(); return; }
  if ('close' in d) { closeModal(); return; }
  if ('set' in d) { settingsModal(); return; }
  if ('namego' in d) { submitName(); return; }
  if (('storynext' in d || 'storyskip' in d) && !UI.story) { closeModal(); return; }
  if ('storynext' in d) { if (UI.story.i >= UI.story.pages.length - 1) storyEnd(); else { UI.story.i++; storyPage(); } return; }
  if ('storyskip' in d) { UI.story.i = UI.story.pages.length - 1; storyPage(); return; }
  // 開場／修改外觀
  if (d.gender) { readNames(); S.look.gender = d.gender; gm().rebuildPerson(); creator('char'); return; }
  if (d.hs) { readNames(); S.look.hairStyle = d.hs; gm().rebuildPerson(); creator('char'); return; }
  if (d.look && d.v) { readNames(); S.look[d.look] = d.v; gm().rebuildPerson(); creator('char'); return; }
  if ('hw' in d) { readNames(); if (!S.created) { Object.keys(S.own).filter(k => k.startsWith('hw_')).forEach(k => { delete S.own[k]; }); if (d.hw) S.own['hw_' + d.hw] = 1; } S.gear.head = d.hw ? 'hw_' + d.hw : null; gm().rebuildPerson(); creator('char'); return; }
  if ('cnext' in d) { readNames(); creator('dog'); return; }
  if ('cback' in d) { readNames(); creator('char'); return; }
  if (d.breed) { const old = S.dog.breed, inp = $('#dogName'); if (inp && (inp.value === t(D.DOG_NAMES[old]) || inp.value === D.DOG_NAMES[old] || !inp.value)) S.dog.name = t(D.DOG_NAMES[d.breed]); else if (inp) S.dog.name = inp.value; S.dog.breed = d.breed; S.dog.coat = 0; gm().rebuildDog(); creator('dog'); return; }
  if (d.coat) { const inp = $('#dogName'); if (inp) S.dog.name = inp.value; S.dog.coat = +d.coat; gm().rebuildDog(); creator('dog'); return; }
  if ('cgo' in d) { creatorDone(); return; }
  if ('editdone' in d) { editDone(); return; }
  if (d.pix) { G.settings.pix = +d.pix; saveSettings(); G.R.setPix(+d.pix); settingsModal(); return; }
  if ('savedl' in d) { saveDownload(); return; }
  if ('savecopy' in d) { saveCopy(); return; }
  if ('saveimp' in d) { importModal(); return; }
  if ('savepaste' in d) { importCheck(($('#saveCode') || {}).value); return; }
  if ('saveok' in d) { if (UI.pending) gm().importSave(UI.pending); return; }
  if ('unstuck' in d) { closeModal(); gm().unstuck(); return; }
  if ('replay' in d) { story(D.STORY, D.STORY_TITLE, null); return; }
  if ('journal' in d) { journal(); return; }
  if ('secret' in d) {
    const inp = $('#secretCode'), code = inp ? inp.value.trim() : '';
    if (code === D.SECRET_FLAGS) { gm().flagAll(); UI.toast(t('🔮 神秘的力量……所有島嶼都插上旗子、所有地標都解鎖了，可以傳送到任何地方！'), 'good'); if (inp) inp.value = ''; return; }
    if (code === D.SECRET_ALL) {   // 第 18 輪：全部人物裝備＋頭飾、船的每個部位升到最高
      Object.keys(D.EQUIP).forEach(id => { S.own[id] = 1; });
      D.SHIP_SLOTS.forEach(k => { S.ship.lv[k] = D.SHIP[k].max; }); S.ship.hp = gm().boatMax(); gm().rebuildBoat();
      UI.toast(t('🔮 神秘的力量……拿到全部人物裝備和頭飾，船的每個部位都升到最高了！'), 'good'); if (inp) inp.value = ''; gm().save(); hud(); return;
    }
    if (code === D.SECRET_CODE) {
      Object.keys(D.ITEMS).forEach(k => { S.inv[k] = 9999; });
      S.hp = gm().maxHp(); S.sup = 100; S.mood = 100; S.ship.hp = gm().boatMax();
      UI.toast(t('🔮 神秘的力量……全部資源 9999、生命／水食物／情緒全滿！'), 'good'); if (inp) inp.value = ''; gm().save(); hud();
    } else UI.toast(t('什麼事都沒發生……'), 'bad');
    return;
  }
  if ('reset' in d) { if (b.classList.contains('arm')) gm().reset(); else { b.classList.add('arm'); b.textContent = t('真的要清除？再按一次'); } return; }
  // 遊戲
  if (!S.created) return;
  if ('editchar' in d) { closeModal(); closeMenu(); creator('char'); return; }
  if ('editdog' in d) { closeModal(); closeMenu(); creator('dog'); return; }
  if ('flagedit' in d) { UI.flagFrom = d.flagedit || 'profile'; UI.flagDraft = null; flagEditor(); return; }
  if (d.flag) { UI.flagDraft[d.flag] = d.v; flagEditor(); return; }
  if ('flagsave' in d) { gm().setFlagStyle(UI.flagDraft); UI.flagDraft = null; UI.toast(t('🚩 旗子樣式更新了！'), 'good'); if (UI.flagFrom === 'house') closeModal(); else profile(); return; }
  if ('flagcancel' in d) { UI.flagDraft = null; if (UI.flagFrom === 'house') closeModal(); else profile(); return; }
  if ('land' in d) { gm().land(); return; }
  if ('board' in d) { G.RT.p.act = { kind: 'boat' }; G.R.selTarget = null; UI.sheet(null); return; }
  if ('stop' in d) { G.RT.boat.dest = null; UI.refresh(); return; }
  if ('fish' in d) { gm().fishStart(); return; }
  if ('reel' in d) { gm().reel(); return; }
  if ('fishstop' in d) { gm().stopFish(); return; }
  if ('pet' in d || 'petbar' in d) { gm().pet(); return; }
  if (d.skill) { gm().skill(d.skill); return; }
  if ('ruin' in d) { G.RT.p.act = { kind: 'ruin' }; return; }
  if (d.sheet) { UI.sheet(UI.sheetK === d.sheet ? null : d.sheet); return; }
  if ('closesheet' in d) { UI.sheet(null); return; }
  if (d.menu) { UI.sheet(null); UI.openMenu(d.menu); return; }
  if ('closemenu' in d) { closeMenu(); return; }
  if (d.msel) { UI.sel[UI.menu] = d.msel; renderMenu(); return; }
  if (d.eqslot) { UI.eqSlot = d.eqslot; renderMenu(); return; }
  if (d.eat) { gm().eat(d.eat); hud(); if (UI.menu) renderMenu(); return; }
  if ('eatbest' in d) { gm().eatBest(); hud(); return; }
  if ('equip' in d && d.equip) { gm().equip(d.equip, d.id); renderMenu(); return; }
  if (d.crafte) { gm().craftEquip(d.crafte); renderMenu(); return; }
  if (d.craftx) { gm().craftExtra(d.craftx); renderMenu(); return; }
  if ('dieselcraft' in d) { gm().craftDiesel(); if (UI.menu) renderMenu(); if (!$('#modal').hidden && $('.fuelbox')) UI.fuel(true); return; }
  if ('usediesel' in d) { closeModal(); gm().useDiesel(); return; }
  if (d.shipup) { gm().shipUp(d.shipup); renderMenu(); return; }
  if (d.shiplook) { gm().shipLook(d.shiplook, +d.i); renderMenu(); return; }
  if (d.npcnext) { UI.npcTalk(+d.npcnext); return; }
  if (d.shopbuy) { gm().shopBuy(d.shopbuy); UI.shop(); return; }
  if ('shopref' in d) { gm().shopRefresh(); UI.shop(); return; }
  if (d.build) { UI.sheet(null); gm().placeStart(d.build); return; }
  if ('placeok' in d) { gm().placeOk(); return; }
  if ('placeno' in d) { gm().placeCancel(); return; }
  if (d.comptab) { UI.compTab = d.comptab; renderSheet(true); return; }
  if (d.cmp) { gm().compSet({ look: { [d.cmp]: d.v } }); renderSheet(true); return; }
  if (d.cmpeq) { gm().compSet({ slot: d.cmpeq, id: d.v }); renderSheet(true); return; }
  if ('cmpname' in d) { const el = $('#compName'); gm().compSet({ name: el ? el.value.trim() : '' }); renderSheet(true); return; }
  if (d.bact) { const bi = +UI.sheetK.slice(4); gm().B_ACT[d.bact](bi, d.arg, d.n); gm().save(); renderSheet(true); return; }
  if ('tutopen' in d) { S.tutHide = false; UI.quest(true); return; }
  if ('tutfold' in d) { questOpenT = 0; UI.quest(); return; }
  if (d.mapsel) { UI.mapSel = +d.mapsel; UI.mapSelL = null; mapModal(); return; }
  if (d.maptab) { UI.mapTab = d.maptab; mapModal(); return; }
  if (d.mapsell) { UI.mapSelL = d.mapsell; UI.mapSel = null; mapModal(); return; }
  if (d.tplm) { closeModal(); UI.mapSelL = null; gm().teleportLm(d.tplm); return; }
  if (d.tp) { closeModal(); UI.mapSel = null; gm().teleport(+d.tp); return; }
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
  if (e.target.id === 'languageSelect') {
    const name = $('#nameInput');
    setLang(e.target.value);
    if (name) {
      askName(false);
      const input = $('#nameInput');
      input.value = name.value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    } else settingsModal();
    $('#languageSelect').focus();
    return;
  }
  const d = e.target.dataset || {};
  if ('bgmon' in d) { G.settings.bgmOn = e.target.checked; saveSettings(); const v = $('#bgmVol'); if (v) v.disabled = !e.target.checked; if (G.BGM) G.BGM.update(); }
  if ('savefile' in d && e.target.files[0]) importCheck(await e.target.files[0].text());
});

// ---------------- 開始 ----------------
UI.init = function () {
  localizeChrome();
  $('#btnSet').innerHTML = GEAR_SVG;
  gm().init();
  if (G.BGM) G.BGM.init();
  const S = St();
  if (!S.created) { if (S.name) creator('char'); else askName(); }
  else { document.body.classList.remove('creating'); UI.quest(); UI.toast(t('歡迎回來，{n}！', { n: S.name }), 'good'); }
  UI.refresh();
};
window.addEventListener('DOMContentLoaded', UI.init);
})();
