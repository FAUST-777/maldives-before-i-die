// 數值表與文字：物品、裝備、配方、船隻部件、建築、怪物、狗狗、劇情、隱藏故事、船長教學
window.G = window.G || {};
(function () {
const D = G.D = {};
D.DONATE_URL = 'https://www.paypal.com/paypalme/doge9687';
D.SECRET_CODE = '7777777';   // 神秘模式：全部資源 9999、生命／補給／情緒補滿（ui.js 處理）

// ---------------- 遊戲推進：以起點為圓心的圈圈 ----------------
// RINGS = 每一圈的外緣半徑（最後一圈＝馬爾地夫所在的圈，沒有外緣）。要加圈就在這裡加數字。
D.RINGS = [600, 1200, 1800, 2400];
D.RING_COUNT = D.RINGS.length + 1;
D.MAL_DIST = D.RINGS[D.RINGS.length - 1] + 700;   // 馬爾地夫在正北，最後一圈裡面
D.ringAt = d => { let r = 1; while (r <= D.RINGS.length && d > D.RINGS[r - 1]) r++; return r; };
D.DIESEL_COST = r => ({ wood: 40 * r, stone: 20 * r, metal: 30 * r });   // 第 r 圈 → 第 r+1 圈的柴油
D.DIESEL_PER_RING = 2;   // 每一圈藏幾桶柴油

// ---------------- 物品 ----------------
// 材料只有三種：木頭（植物）、石頭（石頭類）、金屬（礦物／雜物）
// sup＝補給（水／食物）、mood＝情緒、heal＝生命
D.ITEMS = {
  wood: { n: '木頭', i: '🪵', d: '樹、草叢、漂流木都能拿到。蓋房子、做船都要用。' },
  stone: { n: '石頭', i: '🪨', d: '敲石頭、打珊瑚怪拿到。蓋地基、做石器。' },
  metal: { n: '金屬', i: '🔩', d: '廢鐵堆、沉船殘骸、怪物身上的零件。做武器、改船、做柴油。' },
  gold: { n: '金幣', i: '🪙', d: '在交易所炒股、賣材料賺來的。可以跟神秘商人買高級裝備。' },
  diesel: { n: '船柴油', i: '🛢️', d: '船開到這一圈的邊界就會沒油，加一桶才能往下一圈前進。' },
  water: { n: '淡水', i: '💧', sup: 20, d: '乾淨的水。淡水過濾器會一直產。' },
  can: { n: '罐頭', i: '🥫', sup: 30, d: '末日前的罐頭，還能吃。' },
  coconut: { n: '椰子', i: '🥥', sup: 22, d: '有水又有肉。' },
  fish: { n: '小魚', i: '🐟', sup: 14 },
  bigfish: { n: '大魚', i: '🐠', sup: 28 },
  goldfish: { n: '金鱗魚', i: '🐡', sup: 45, mood: 15, heal: 20, d: '閃閃發亮的稀有魚，吃了心情很好。' },
  squid: { n: '烏賊腳', i: '🦑', sup: 24 },
  meat: { n: '生肉', i: '🍖', sup: 28 },
  egg: { n: '雞蛋', i: '🥚', sup: 12 },
  duckegg: { n: '鴨蛋', i: '🥚', sup: 15 },
  potato: { n: '馬鈴薯', i: '🥔', sup: 16 },
  corn: { n: '玉米', i: '🌽', sup: 18 },
  tomato: { n: '番茄', i: '🍅', sup: 14, mood: 2 },
  bandage: { n: '繃帶', i: '🩹', heal: 40, d: '回復 40 生命。' },
  snack: { n: '狗狗零食', i: '🦴', mood: 25, d: '餵狗狗吃，狗狗開心你也開心（情緒 +25）。' },
  // 第 18 輪：拿掉種子（農場自己長作物）
};
D.MATS = ['wood', 'stone', 'metal'];
D.MAT_N = { wood: '木頭', stone: '石頭', metal: '金屬' };

// ---------------- 作物 ----------------
D.CROPS = {
  potato: { n: '馬鈴薯', grow: 150, yield: [3, 5] },
  corn: { n: '玉米', grow: 210, yield: [3, 4] },
  tomato: { n: '番茄', grow: 180, yield: [4, 6] },
};

// ---------------- 角色外觀（沿用天空裂洞物語的人物模組）----------------
D.HAIR = ['#5a3a22', '#3b2a1e', '#222831', '#d9a066', '#f5e6a8', '#9c7be0', '#c0392b', '#e8e4dc'];
D.SKIN = ['#f6dcc4', '#f1c9a0', '#f3d2b3', '#e0b895', '#d9a47a', '#a8754f'];
D.HEADWEAR = ['cat', 'horns', 'knight', 'shades', 'dino', 'bunny', 'halo', 'ox', 'ram', 'cone', 'fox'];
D.HW_NAME = { cat: '貓耳', horns: '惡魔角', knight: '騎士頭盔', shades: '墨鏡', dino: '暴龍頭套', bunny: '兔耳', halo: '天使光環', ox: '牛角', ram: '羊角', cone: '三角錐', fox: '狐狸耳' };

// ---------------- 裝備（五個欄位）----------------
// look：給人物模組畫的外觀；atk/def/hp/spd(移動%)/moodRes(情緒下降減少%)/pet(摸狗加成%)
D.SLOTS = ['head', 'weapon', 'body', 'feet', 'acc'];
D.SLOT_N = { head: '頭飾', weapon: '武器', body: '衣服', feet: '鞋子', acc: '飾品' };
D.EQUIP = {
  cutter: { slot: 'weapon', n: '復興商工30度角美工刀', i: '🔪', atk: 8, look: { type: 'cutter', color: '#f2c14e' }, d: '開學必備。刀片推出來剛好 30 度角，什麼都割得開——除了海。' },
  club: { slot: 'weapon', n: '漂流木棒', i: '🏏', atk: 13, look: { type: 'club', color: '#8a6a3a' }, cost: { wood: 20 } },
  spear: { slot: 'weapon', n: '石矛', i: '🔱', atk: 19, look: { type: 'spear', color: '#9aa0a6' }, cost: { wood: 25, stone: 20 } },
  machete: { slot: 'weapon', n: '鐵砍刀', i: '🗡️', atk: 30, look: { type: 'machete', color: '#c8ccd2' }, cost: { metal: 40, wood: 15 } },
  anchor: { slot: 'weapon', n: '船錨大鎚', i: '⚓', atk: 44, look: { type: 'anchor', color: '#6f7a86' }, cost: { metal: 90, stone: 40 } },
  sharkblade: { slot: 'weapon', n: '鯊齒大刀', i: '🦈', atk: 62, look: { type: 'sharkblade', color: '#dfe6ee' }, cost: { metal: 160, wood: 60 } },
  tee: { slot: 'body', n: '舊 T 恤', i: '👕', def: 0, look: { v: 0, color: '#3f7fd0' }, d: '洪水那天穿的。' },
  raincoat: { slot: 'body', n: '黃色雨衣', i: '🧥', def: 3, hp: 15, look: { v: 0, color: '#e8b520' }, cost: { wood: 30 } },
  wetsuit: { slot: 'body', n: '防寒衣', i: '🤿', def: 6, hp: 30, spd: 5, look: { v: 0, color: '#2c3e50' }, cost: { wood: 30, metal: 25 } },
  scrapmail: { slot: 'body', n: '廢鐵鎖甲', i: '⛓️', def: 12, hp: 50, look: { v: 1, color: '#7a5a3a' }, cost: { metal: 70, stone: 20 } },
  hullplate: { slot: 'body', n: '船板重甲', i: '🛡️', def: 20, hp: 90, look: { v: 2, color: '#3f628f' }, cost: { metal: 150, wood: 60, stone: 40 } },
  slippers: { slot: 'feet', n: '藍白拖', i: '🩴', spd: 0, look: { v: 0, color: '#3f7fd0' }, d: '台灣人的戰鬥鞋。' },
  rainboots: { slot: 'feet', n: '雨鞋', i: '🥾', spd: 8, look: { v: 0, color: '#e8b520' }, cost: { wood: 15, stone: 10 } },
  ironboots: { slot: 'feet', n: '鐵靴', i: '🦿', def: 6, spd: 4, look: { v: 1, color: '#9097a0' }, cost: { metal: 50 } },
  shellneck: { slot: 'acc', n: '貝殼項鍊', i: '🐚', moodRes: 25, look: { color: '#f2d0b0' }, cost: { stone: 20 } },
  compass: { slot: 'acc', n: '指南針墜子', i: '🧭', spd: 12, look: { color: '#e0a030' }, cost: { metal: 30, wood: 10 } },
  amulet: { slot: 'acc', n: '平安符', i: '🧧', hp: 40, look: { color: '#c0392b' }, cost: { wood: 20, stone: 20, metal: 20 } },
  // 第 3 輪：五把新武器（可以打造，也會從 BOSS 身上掉、神秘商人也有賣）
  venomblades: { slot: 'weapon', n: '毒狗龍雙刀', i: '🐍', atk: 52, look: { type: 'dualsword', color: '#7ad04a' }, cost: { metal: 220, wood: 80 }, gold: 300, d: '雙手各一把，刀刃泛著毒綠色。' },
  chainsword: { slot: 'weapon', n: '帝國鏈鋸劍', i: '⛓️', atk: 70, look: { type: 'chainsword', color: '#c0392b' }, cost: { metal: 320, stone: 120 }, gold: 480, d: '刀刃是一圈轉動的鋸齒，發動時轟轟作響。' },
  moonlight: { slot: 'weapon', n: '月光大劍', i: '🌙', atk: 85, look: { type: 'moonsword', color: '#7fd8ff' }, cost: { metal: 420, stone: 200 }, gold: 650, d: '劍身透著淡藍月光，夜晚特別亮。' },
  dantesword: { slot: 'weapon', n: '惡魔獵人但丁劍', i: '💀', atk: 100, look: { type: 'demonsword', color: '#c8ccd2' }, cost: { metal: 520, stone: 220, wood: 120 }, gold: 820, d: '巨大的闊劍，護手有骷髏，刃緣帶綠色鋸齒。' },
  tachi: { slot: 'weapon', n: '2B的武士大太刀', i: '⚔️', atk: 115, look: { type: 'tachi', color: '#ed263e' }, cost: { metal: 650, stone: 260 }, gold: 1000, d: '細長的白柄紅刃大太刀，刀身帶一線亮紅刃紋。' },
  // BOSS 掉落／神秘商人專賣
  wolfcoat: { slot: 'body', n: '狼人毛皮大衣', i: '🐺', def: 14, hp: 70, spd: 6, look: { v: 0, color: '#6b5a4a' }, gold: 260, boss: true },
  bonearmor: { slot: 'body', n: '死靈骨甲', i: '🦴', def: 30, hp: 150, look: { v: 2, color: '#4a4458' }, gold: 700, boss: true },
  whalecoat: { slot: 'body', n: '白鯨皮衣', i: '🐋', def: 20, hp: 100, spd: 10, look: { v: 1, color: '#dfe6ee' }, gold: 520, boss: true },
  hydraboots: { slot: 'feet', n: '海蛇鱗靴', i: '🐉', def: 10, spd: 16, look: { v: 1, color: '#2e7d4f' }, gold: 420, boss: true },
  cycloeye: { slot: 'acc', n: '獨眼巨人之眼', i: '👁️', atk: 12, hp: 40, look: { color: '#40e0d0' }, gold: 380, boss: true },
  pearl: { slot: 'acc', n: '鸚鵡螺珍珠', i: '⚪', moodRes: 40, pet: 40, look: { color: '#f4f0ff' }, gold: 450, boss: true },
  queencompass: { slot: 'acc', n: '海盜女王羅盤', i: '🧭', dr: 15, hp: 100, atk: 25, look: { color: '#aa64d7' }, gold: 900 },
  kingring: { slot: 'acc', n: '海盜王戒指', i: '💍', atk: 20, def: 10, hp: 60, look: { color: '#f2c14e' }, gold: 900, boss: true },
  // 第 6 輪：新衣服（華爾街西裝 → 死靈術師骨甲 → 帝國灰騎士重甲）＋對應的鞋子、獵人之證
  wallsuit: { slot: 'body', n: '華爾街西裝', i: '👔', def: 26, hp: 120, spd: 5, look: { v: 0, color: '#252b3d' }, cost: { metal: 200, wood: 100, stone: 60 }, gold: 360, d: '剪裁俐落的深色西裝。穿上它，好像又回到那個每天加班的世界。' },
  necroarmor: { slot: 'body', n: '死靈術師骨甲', i: '☠️', def: 36, hp: 180, look: { v: 2, color: '#d6ccb0' }, cost: { metal: 300, stone: 200, wood: 80 }, gold: 560, d: '用海底撈上來的巨骨拼成的鎧甲，摸起來冷冰冰的。' },
  greyknight: { slot: 'body', n: '帝國灰騎士重甲', i: '⚜️', def: 50, hp: 260, look: { v: 2, color: '#8b95a3' }, cost: { metal: 480, stone: 260, wood: 120 }, gold: 850, d: '銀灰色的厚重板甲，刻滿看不懂的經文。' },
  wallshoes: { slot: 'feet', n: '華爾街皮鞋', i: '👞', def: 8, spd: 10, look: { v: 0, color: '#2a1a12' }, cost: { metal: 80, wood: 40 }, gold: 200, d: '擦得發亮的牛津鞋，走在甲板上喀喀作響。' },
  necroboots: { slot: 'feet', n: '死靈術師骨靴', i: '🦴', def: 13, hp: 30, spd: 8, look: { v: 1, color: '#cfc6aa' }, cost: { metal: 140, stone: 80 }, gold: 320, d: '腳背上釘著一排小骨頭。' },
  greyboots: { slot: 'feet', n: '帝國灰騎士重靴', i: '🥾', def: 20, hp: 50, spd: 6, look: { v: 1, color: '#7f8a98' }, cost: { metal: 230, stone: 120 }, gold: 480, d: '跟重甲成套的鐵靴，踩下去地板都會震。' },
  huntermark: { slot: 'acc', n: '獵人之證', i: '🎖️', dr: 15, bossDmg: 15, look: { color: '#c9a227' }, cost: { metal: 200, stone: 120, wood: 80 }, gold: 600, d: '只頒給打倒過巨大魔物的獵人。被傷害 -15%，對 BOSS 傷害 +15%。' },
  // 第 16 輪：復興商工紅外套（中等、偏移動速度）、黃爸爸's黑皮夾克（最強、材料很多；特效 GPU算力：生命每秒 +1）
  fxjacket: { slot: 'body', n: '復興商工紅外套', i: '🧥', def: 22, hp: 100, spd: 20, look: { v: 0, color: '#c62828' }, cost: { metal: 150, wood: 100, stone: 60 }, gold: 420, d: '背後印著校名的紅外套。穿上它走路特別快——趕作業、趕公車、趕比稿練出來的腳程。' },
  blackjacket: { slot: 'body', n: '黃爸爸’s黑皮夾克', i: '🖤', def: 65, hp: 340, spd: 10, regen: 1, look: { v: 0, color: '#141414' }, cost: { metal: 1800, stone: 1000, wood: 800, diesel: 3, goldfish: 5 }, d: '傳說中把整個世界的算力穿在身上的黑皮夾克。穿著它，傷口會被 GPU 一點一點算回來。' },
  dogtag: { slot: 'acc', n: '狗牌', i: '🏷️', pet: 60, look: { color: '#c8ccd2' }, cost: { metal: 25 }, d: '刻著狗狗的名字。摸狗的情緒加成 +60%。' },
};
// 頭飾也是裝備：開場可以免費選一個，其他的在船上做
D.HEADWEAR.forEach(k => {
  const gold = 150;
  // 頭飾純外觀，沒有能力值（第 6 輪）
  D.EQUIP['hw_' + k] = { slot: 'head', n: D.HW_NAME[k], i: '🎩', hw: k, cost: { wood: 15, stone: 10, metal: 10 }, gold };
});
D.START_GEAR = { weapon: 'cutter', body: 'tee', feet: 'slippers' };

// 船上工作台：裝備＋消耗品＋柴油
D.CRAFT_EXTRA = [
  { id: 'bandage', n: '繃帶 ×3', i: '🩹', give: { bandage: 3 }, cost: { wood: 8 } },
  { id: 'snack', n: '狗狗零食 ×2', i: '🦴', give: { snack: 2 }, cost: { wood: 6, stone: 4 } },
  { id: 'goodrod', n: '好釣竿', i: '🎣', rod: true, cost: { wood: 20, metal: 10 }, d: '魚比較快上鉤，大魚和金鱗魚變多。' },
];

// ---------------- 船隻部件（參考天空裂洞物語的飛空艇紙娃娃）----------------
// 每個部位：等級（能力值）＋外觀（5 款風格隨意換）。lv 0＝還沒裝（只有武器會是 0）
D.SHIP_WEAPONS = ['harpoon', 'cannon', 'missile', 'missile2'];
D.SHIP_SLOTS = ['hull', 'bow', 'engine', 'cabin', 'cannon', 'harpoon', 'missile', 'missile2'];
D.SHIP = {
  hull: { n: '船體', i: '🛶', max: 5, hp: [0, 200, 340, 520, 760, 1050], def: [0, 0, 2, 4, 6, 9], d: '船的耐久（HP）與一點防禦' },
  bow: { n: '船首', i: '🔺', max: 5, def: [0, 2, 4, 7, 10, 14], ram: [0, 0, 10, 20, 32, 46], d: '防禦；撞到海怪時的衝撞傷害' },
  engine: { n: '引擎', i: '⚙️', max: 5, speed: [0, 10, 13, 16, 20, 25], d: '航行速度' },
  cabin: { n: '甲板房屋', i: '🏠', max: 5, hp: [0, 40, 90, 150, 220, 300], mood: [0, 0, 1, 2, 3, 4], repair: [0, 1, 2, 3, 4, 5], d: '提高船的 HP；在船上回復情緒，航行時持續修船。' },
  cannon: { n: '火砲', i: '💣', max: 5, weapon: true, dmg: [0, 40, 60, 85, 115, 150], cd: 1.8, range: 50, d: '射程中等、威力大' },
  harpoon: { n: '魚叉', i: '🎯', max: 5, weapon: true, dmg: [0, 18, 26, 36, 48, 62], cd: 0.9 / 1.3, range: 38, d: '射程短、連射快' },
  missile: { n: '飛彈', i: '🚀', max: 5, weapon: true, dmg: [0, 140, 200, 270, 350, 450], cd: 4.5, range: 75, d: '遠程連發四顆飛彈' },
  missile2: { n: '飛彈第二組', i: '🚀', max: 5, weapon: true, dmg: [0, 160, 230, 300, 390, 500], cd: 6, range: 85, d: '垂直發射一枚母彈，在空中分裂成五枚追蹤飛彈' },
};
// 升到 lv 要的材料
D.shipCost = (slot, lv) => {
  const w = D.SHIP[slot].weapon, k = lv * lv;
  if (slot === 'missile2') return { metal: 85 * k, stone: 30 * k };
  if (slot === 'missile') return { metal: 60 * k, stone: 20 * k };
  if (w) return { metal: 30 * k, wood: 15 * k };
  if (slot === 'engine') return { metal: 35 * k, wood: 10 * k };
  if (slot === 'bow') return { wood: 20 * k, metal: 20 * k };
  return { wood: 30 * k, stone: 15 * k, metal: 15 * k };
};
D.SHIP_STYLES = [
  { n: '漁船', hull: '#7a5230', trim: '#5a3a20', deck: '#c89a5e', cabin: '#e9e1cc', roof: '#9b3b2b', metal: '#4a4f57', accent: '#f2c14e', glow: '#ffd27a' },
  { n: '蒸氣龐克', hull: '#6b3f22', trim: '#c8963b', deck: '#a07a4a', cabin: '#b5703a', roof: '#5a3a20', metal: '#c8963b', accent: '#e0b04a', glow: '#ff9a3a' },
  { n: '白色科技', hull: '#e8edf2', trim: '#3fc8e8', deck: '#cfd6dd', cabin: '#ffffff', roof: '#9aa6b2', metal: '#b8c2cc', accent: '#3fc8e8', glow: '#7fe8ff' },
  { n: '鬼盜船', hull: '#2a2430', trim: '#6b3a7a', deck: '#4a3e44', cabin: '#3a3040', roof: '#1e1a22', metal: '#5a5560', accent: '#9dff9d', glow: '#9dff9d' },
  { n: '神秘銀河', hull: '#1d1a4a', trim: '#8a4fd0', deck: '#2c2866', cabin: '#3a2f7a', roof: '#16123a', metal: '#6b5fc0', accent: '#f06ccb', glow: '#c99bff' },
];

// ---------------- 陸地建築 ----------------
D.BUILD = {
  filter: { n: '淡水過濾器', i: '🚰', r: 1.4, cost: { wood: 20, stone: 15 }, d: '每 40 秒產 1 瓶淡水（最多 10 瓶，下雨時兩倍快）' },   // 第 18 輪：不能再蓋（舊的還能用），併進水耕農場
  farm: { n: '水耕農場', i: '🌱', r: 1.9, cost: { wood: 30, stone: 15 }, d: '田地＋淡水過濾器：每 40 秒產 1 瓶淡水（最多 10 瓶，下雨兩倍快），作物（馬鈴薯／玉米／番茄）自己長，成熟就能收成' },
  house: { n: '補給屋', i: '🏠', r: 2.6, cost: { wood: 40, stone: 20 }, d: '休息：生命回滿、情緒 +20；晚上可以睡到天亮' },
  coop: { n: '雞舍', i: '🐔', r: 2.2, cost: { wood: 30 }, animal: 'chicken', egg: 'egg', d: '養 2 隻雞：下蛋、繁殖，也可以宰來吃' },
  pond: { n: '鴨池', i: '🦆', r: 2.4, cost: { wood: 15, stone: 25 }, animal: 'duck', egg: 'duckegg', d: '養 2 隻鴨：下鴨蛋、繁殖，也可以宰來吃' },
  dock: { n: '船塢', i: '⚓', r: 2.8, cost: { wood: 60, stone: 30, metal: 20 }, d: '在這座島可以升級船隻部件、免費修船' },
};
D.BUILD_ORDER = ['farm', 'house', 'coop', 'pond', 'dock'];
D.FILTER = { period: 40000, cap: 10 };
D.ANIMAL = { eggPeriod: 60000, eggCap: 6, breed: 300000, max: 6, addCost: { wood: 10 } };

// ---------------- 資源點（一次拿多一點，不浪費時間）----------------
D.NODES = {
  palm: { n: '椰子樹', give: { wood: [6, 9] }, extra: [['coconut', 0.5, 1]] },
  pine: { n: '樹', give: { wood: [7, 10] } },
  bush: { n: '草叢', give: { wood: [3, 5] }, extra: [['coconut', 0.12, 1]] },
  rock: { n: '石頭', give: { stone: [6, 9] }, extra: [['metal', 0.25, 2]] },
  scrap: { n: '廢鐵堆', give: { metal: [5, 8] }, extra: [['can', 0.2, 1], ['stone', 0.3, 3]] },
};
D.NODE_RESPAWN = 150000;
D.GATHER_TIME = 0.6;
D.GATHER_MULT = 2;   // 第 9 輪：採集材料 ×2

// ---------------- 怪物 ----------------
D.MON = {
  crab: { n: '巨鉗蟹', hp: 35, dmg: 4, cd: 1.4, spd: 2.6, r: 0.9, aggro: 8, drops: { stone: [3, 6], meat: [0, 1] } },
  boar: { n: '野化山豬', hp: 70, dmg: 8, cd: 1.3, spd: 3.8, r: 0.9, aggro: 10, drops: { meat: [1, 3], wood: [2, 5] } },
  gull: { n: '變異海鷗', hp: 25, dmg: 4, cd: 1.1, spd: 5, r: 0.6, aggro: 12, fly: true, drops: { metal: [2, 4], egg: [0, 1] } },
  golem: { n: '珊瑚巨像', hp: 260, dmg: 18, cd: 2.0, spd: 2.1, r: 1.5, aggro: 9, drops: { stone: [10, 18], metal: [6, 12] } },
};
D.SEA = {
  shark: { n: '變種鯊魚', hp: 110, dmg: 9, cd: 1.6, spd: 9, r: 1.6, drops: { metal: [6, 12], bigfish: [0, 1] } },
  squid: { n: '巨型烏賊', hp: 380, dmg: 16, cd: 2.2, spd: 6, r: 2.6, drops: { squid: [2, 4], metal: [10, 20], diesel: [0, 1] } },
  serpent: { n: '深海巨蛇', hp: 1400, dmg: 28, cd: 2.4, spd: 8, r: 3.2, drops: { metal: [40, 70], stone: [20, 40], diesel: [1, 1] } },
};
D.lvMul = lv => ({ hp: 1 + 0.5 * (lv - 1), dmg: 1 + 0.35 * (lv - 1) });
D.MON_POOL = {
  1: [['crab', 3], ['gull', 1]],
  2: [['crab', 2], ['boar', 2], ['gull', 1.5]],
  3: [['boar', 2], ['gull', 1.5], ['golem', 1], ['crab', 1]],
  4: [['golem', 2], ['boar', 2], ['gull', 1]],
  5: [['golem', 3], ['boar', 1]],
};
D.SEA_POOL = { 1: [['shark', 1]], 2: [['shark', 1]], 3: [['shark', 2], ['squid', 1]], 4: [['shark', 1], ['squid', 2]], 5: [['squid', 2], ['serpent', 1]] };

// ---------------- 釣魚 ----------------
D.FISH = {
  basic: [['fish', 60], ['bigfish', 22], ['can', 5], ['coconut', 6], ['metal', 6], ['goldfish', 1]],
  good: [['fish', 42], ['bigfish', 33], ['goldfish', 6], ['can', 6], ['coconut', 6], ['metal', 7]],
};

// ---------------- 生存 ----------------
// 補給（水／食物）約 20 分鐘見底；情緒約 25 分鐘見底，摸狗最快補
D.SUP_RATE = 100 / 1200;
D.MOOD_RATE = 100 / 1500;
D.PET = { mood: 18, cd: 20 };
D.MOOD_HI = 70; D.MOOD_LO = 25;

// ---------------- 狗狗（永久夥伴）----------------
D.BREEDS = {
  shiba: { n: '柴犬', ears: 'up', tail: 'curl', leg: 0.8, size: 1, snout: 1, coats: [{ n: '赤柴', a: '#d9822b', b: '#f5e6cf' }, { n: '黑柴', a: '#2b2622', b: '#e9d6b8' }, { n: '白柴', a: '#efe8dc', b: '#ffffff' }] },
  golden: { n: '黃金獵犬', ears: 'flop', tail: 'long', leg: 1, size: 1.2, snout: 1.2, coats: [{ n: '金色', a: '#e0a84a', b: '#f2cf8a' }, { n: '奶油', a: '#f0d9a8', b: '#fbeed2' }] },
  husky: { n: '哈士奇', ears: 'up', tail: 'long', leg: 1, size: 1.15, snout: 1.1, mask: true, coats: [{ n: '灰白', a: '#6f7680', b: '#f4f4f4' }, { n: '黑白', a: '#2a2c30', b: '#f4f4f4' }, { n: '紅白', a: '#a8552a', b: '#f4f4f4' }] },
  corgi: { n: '柯基', ears: 'big', tail: 'stub', leg: 0.5, size: 1, snout: 1, coats: [{ n: '黃白', a: '#e08a3a', b: '#fbf3e6' }, { n: '三色', a: '#2b2622', b: '#fbf3e6', c: '#c47a3a' }] },
  tw: { n: '台灣土狗', ears: 'up', tail: 'curl', leg: 0.95, size: 1.05, snout: 1.1, coats: [{ n: '黑土狗', a: '#1e1c1b', b: '#2e2a28' }, { n: '黃土狗', a: '#c8964f', b: '#e2c08c' }, { n: '虎斑', a: '#7a552f', b: '#9b7446', stripe: '#2e2014' }] },
  dalmatian: { n: '大麥町', ears: 'flop', tail: 'long', leg: 1.05, size: 1.15, snout: 1.1, coats: [{ n: '黑斑', a: '#f7f7f2', b: '#f7f7f2', spots: '#1c1c1c' }, { n: '咖啡斑', a: '#f7f3ea', b: '#f7f3ea', spots: '#6b3f22' }] },
};
D.DOG_NAMES = { shiba: '小柴', golden: '黃金', husky: '二哈', corgi: '短短', tw: '旺財', dalmatian: '點點' };
D.DOG_DMG = 6;

// ---------------- 開場劇情 ----------------
D.STORY = [
  '2049 年，北極最後一塊冰層崩落。',
  '三年內，海平面上升了五百公尺。\n台北盆地變成一片海，只剩 101 的頂樓還露在水面上。',
  '你是 {name}。\n原本只是個普通的上班族，抽屜裡壓著一張從來沒用過的馬爾地夫機票。\n口袋裡只剩一把高職時代的復興商工 30 度角美工刀。',
  '你和 {dog} 在 101 頂樓等了三天。\n第四天早上，一艘破漁船靠了過來——船頭坐著一隻戴船長帽的橘貓，好像早就在等你。',
  '收音機斷斷續續傳來訊號：\n「……馬爾地夫……還有陸地……往北……」\n可是船上的油，只夠開到附近的海域。',
  '一圈一圈找油、一圈一圈往外開。\n不管那是不是真的——',
];
D.STORY_TITLE = '死前，總要去一趟馬爾地夫。';
D.ENDING = [
  '最後一桶柴油燒完的時候，你看見了。\n白色的沙灘還在——不，是長高了。珊瑚礁一層一層疊上來，托著整座島浮在海面上。',
  '船長跳下船，叼著項圈上那把生鏽的鑰匙，走向碼頭。\n碼頭的門開了，裡面是一整片還活著的珊瑚海。',
  '「歡迎來到珊瑚方舟。」\n廣播裡的聲音，跟那張舊機票上印的一模一樣。',
  '你做到了，{name}。\n{dog} 在沙灘上狂奔，船長在躺椅上打呵欠。',
];
D.ENDING_TITLE = '死前，終於去了一趟馬爾地夫。';
D.ENDING_ALL = '（你蒐集了全部的隱藏故事：林博士的方舟，終於等到了第一位客人。）';

// ---------------- 隱藏故事（10 篇，每圈 2 篇）----------------
D.LORE = [
  { ruin: 'huts', t: '漁村廢墟・漁夫的日記', b: '水第一天漲到門口的時候，大家還在笑，說今年大潮比較兇。\n第三天，廟埕淹到膝蓋。第七天，我把阿嬤背上了屋頂。\n今天，屋頂也看不到了。', give: { wood: 30, can: 2 } },
  { ruin: 'store', t: '便利商店屋頂・交班筆記', b: '泡麵賣完了，冰塊賣完了，電池也賣完了。\n最後一個客人買了一張明信片，上面是馬爾地夫的海。\n他說：「總有一天要去。」我也是。', give: { metal: 25, can: 3 } },
  { ruin: 'bell', t: '學校鐘樓・五年級的作文', b: '〈我的夢想〉\n我的夢想是去馬爾地夫，因為老師說那裡的海是透明的。\n老師還說，馬爾地夫會是第一個沉下去的國家。\n所以我要快一點長大。', give: { wood: 30, corn: 2 } },
  { ruin: 'lighthouse', t: '燈塔・看守人的紀錄', b: '燈還亮著，但已經沒有船回來了。\n昨晚有一艘白色的船往北開，船頭坐著一隻戴帽子的橘貓。\n貓對著燈塔叫了一聲，像在打招呼。', give: { stone: 40, diesel: 1 } },
  { ruin: 'plane', t: '飛機殘骸・黑盒子', b: '「這裡是 MV-207，目的地馬累。塔台，請回答。」\n「……塔台沒有回應。下方全是海。」\n「機長廣播：各位旅客，我們會想辦法降落在任何還看得到的陸地上。」', give: { metal: 60 } },
  { ruin: 'weather', t: '氣象站・最後一份報告', b: '北極冰層全面崩解。海平面每月上升十幾公尺。\n預測：所有低於海拔五百公尺的陸地，將在三年內消失。\n附註：馬爾地夫平均海拔 1.5 公尺。但那邊的數據……一直在變高？', give: { metal: 40, stone: 40 } },
  { ruin: 'containers', t: '貨櫃船・船員的留言', b: '貨櫃裡裝的不是貨，是珊瑚苗。\n整整三百箱，每一箱都貼著同一張標籤：\n「珊瑚方舟計畫——目的地：馬爾地夫。」', give: { metal: 80, diesel: 1 } },
  { ruin: 'station', t: '海洋研究站・林博士的日誌', b: '珊瑚方舟計畫第 412 天。\n我們在馬爾地夫找到一種珊瑚，每天可以長高 3 公分——比海平面上升還快。\n只要讓它們長成一圈環礁，島就不會沉。\n我的貓又跑到碼頭去等船了。牠叫「船長」。', give: { metal: 60, stone: 40 } },
  { ruin: 'spire', t: '沉沒的教堂・牆上的刻字', b: '如果你也在找馬爾地夫：\n往北，一直往北。\n每一圈海都會讓你的油見底——別放棄，油總是找得到的。\n——一個沒有到達的人', give: { stone: 80, diesel: 1 } },
  { ruin: 'pier', t: '方舟碼頭・林博士最後一封信', b: '親愛的船長：\n我把方舟的鑰匙掛在你的項圈上了。\n我沒辦法回去了。替我帶一個人回來吧——\n帶他看看，還活著的海。', give: { metal: 120, wood: 60 } },
];

// 第 12 輪：其他遊戲的隱藏故事（每系列 3 篇，散落在第 1~4 圈隨機島上的建築物裡；每篇第一次發現最大生命 +5）
D.LORE_SERIES = { main: '珊瑚方舟', sky: '天空裂洞物語', pet: '喵汪星人吸貓擼狗店', zom: '殭屍王逆襲', me: '主角的故事' };
D.LORE_HP = 5;
D.LORE.push(
  { series: 'sky', ruin: 'skyshrine', hp: 5, t: '浮空石塔・裂洞觀測紀錄', b: '海平面上升的第二年，北方的天空裂開了一道縫。\n裂縫很安靜，只是一直在吸——吸雲、吸雨、吸海水。\n我們算過：如果沒有它，海會比現在再高三百公尺。', give: {stone: 50, metal: 30} },
  { series: 'sky', ruin: 'skyshrine', hp: 5, t: '浮空石塔・攀塔者的手札', b: '聽說裂洞的另一頭有一座只會往上長的塔。\n我爬到第 173 層，從窗戶往下看——只有一片海。\n海上有一艘破漁船，船頭坐著一隻戴船長帽的橘貓。', give: {stone: 60, wood: 40} },
  { series: 'sky', ruin: 'skyshrine', hp: 5, t: '浮空石塔・裂洞之心的刻文', b: '塔頂刻著一行字：\n「掛機的人不會老，往上爬的人不會沉。」\n下面有人用美工刀補了一句：「可是我想先去一趟馬爾地夫。」', give: {metal: 80, diesel: 1} },
  { series: 'pet', ruin: 'petshop', hp: 5, t: '吸貓擼狗店・店長的開店日誌', b: '今天「喵汪星人吸貓擼狗店」正式開幕！\n第一天只來了三個客人，其中一個哭著說好久沒摸到毛了。\n我決定：就算世界末日，店也要開下去。', give: {wood: 50, can: 3} },
  { series: 'pet', ruin: 'petshop', hp: 5, t: '吸貓擼狗店・世界分店地圖', b: '那霸、首爾、曼谷、雪梨……十七家分店，全都插上了小旗子。\n後來小旗子一支一支被劃掉，旁邊寫著「淹水，暫停營業」。\n只有地圖最北邊那一家，旁邊畫了一個問號：「馬爾地夫？」', give: {metal: 50, stone: 30} },
  { series: 'pet', ruin: 'petshop', hp: 5, t: '吸貓擼狗店・員工名冊最後一頁', b: '員工編號 016：橘貓，暱稱「船長」。\n專長：結帳很快、會抓老鼠、會看海圖。\n離職原因：「要去碼頭等一艘船，船上會有一個人跟一隻狗。」', give: {can: 5, metal: 40} },
  { series: 'zom', ruin: 'crypt', hp: 5, t: '殭屍王陵墓・逆襲戰報', b: '第 7 次進攻人類據點：大勝。血肉 +320。\n第 8 次進攻：據點被水淹了，人類都搬到屋頂上去了。\n殭屍不會游泳也不會爬樓梯。戰報到此中斷。', give: {stone: 50, metal: 40} },
  { series: 'zom', ruin: 'crypt', hp: 5, t: '殭屍王陵墓・守墓人的日記', b: '墓地每三分鐘就會爬出一隻行屍，十年來沒有斷過。\n今天爬出來的那隻，一出土就被海浪捲走了。\n牠在水裡揮了揮手，看起來……好像很開心？', give: {wood: 40, can: 2} },
  { series: 'zom', ruin: 'crypt', hp: 5, t: '殭屍王陵墓・殭屍王的最後命令', b: '「全軍聽令：我們不用呼吸。」\n「所以，全部到海底去——種珊瑚。」\n信封背面有一行娟秀的字：「謝謝你們。——林博士」', give: {metal: 90, diesel: 1} },
  { series: 'me', ruin: 'oldhome', hp: 5, t: '淹水的公寓・抽屜裡的機票', b: '台北 → 馬累，經濟艙，2044 年 7 月。\n機票沒有撕過。旁邊壓著一張便利貼：「等這個案子結束就去。」\n便利貼背面還有四張便利貼，寫的都是同一句話。', give: {wood: 40, stone: 40} },
  { series: 'me', ruin: 'oldhome', hp: 5, t: '淹水的公寓・高職畢業紀念冊', b: '「{name}：美工刀永遠斜 30 度角，人生也是。」\n「{name}：畢業後要一起去看海喔！」\n最後一頁是自己寫的：「夢想：養一隻狗，去最藍的海。」', give: {metal: 40, can: 3} },
  { series: 'me', ruin: 'oldhome', hp: 5, t: '淹水的公寓・給未來的自己', b: '十七歲的我寫給未來的我：\n「如果有一天世界末日了，不要再加班了。\n帶著你的狗，去一趟馬爾地夫。」\n——現在，{dog} 正在船上等你。', give: {metal: 60, diesel: 1} }
);

// ---------------- 船長貓的教學 ----------------
D.TUT = [
  { t: '喵～我是船長。點一下海面，船就會開過去。\n拖曳畫面可以轉鏡頭，雙指（或滾輪）可以縮放。', goal: '把船開動一段距離', done: S => S.stats.sailed >= 25, give: { can: 1 } },
  { t: '肚子餓了要靠自己。船停著的時候按「🎣 釣魚」，\n浮標往下沉、出現「上鉤了」就趕快收竿！', goal: '釣到 1 條魚', done: S => S.stats.fish >= 1, give: { fish: 2 } },
  { t: '左上的「🍱 水／食物」不要讓它歸零。\n點它就會自動吃東西或喝水。', goal: '吃或喝一次', done: S => S.stats.ate >= 1, give: { water: 3 } },
  { t: '還有「💗 情緒價值」也很重要。\n心情不好會打不動、走不快——最好的方法就是摸摸狗狗！\n按「🐕 摸狗」或點左上的💗。', goal: '摸摸狗狗', done: S => S.stats.pets >= 1, give: { snack: 2 } },
  { t: '看到旁邊的小島了嗎？把船開到岸邊，按「🏝 上岸」。', goal: '登上一座島', done: S => S.stats.landed >= 1, give: { wood: 20 } },
  { t: '一上岸就會自動插上你的旗子！\n插過旗的島，可以從「🗺 地圖」選好再傳送回來。旗子樣式可以點左上角的名字修改。', goal: '在島上插旗', done: S => Object.values(S.isl).some(i => i.flag), give: { stone: 15 } },
  { t: '點樹、石頭、廢鐵堆就會去採集，\n材料只有三種：🪵木頭、🪨石頭、🔩金屬。', goal: '蒐集 20 個木頭', done: S => S.stats.wood >= 20, give: { metal: 10 } },
  { t: '按「🏗 建造」蓋一座水耕農場。\n它會自己產淡水、自己長作物。選好建築後，可以直接拖曳它決定位置。', goal: '蓋水耕農場', done: S => S.stats.built.farm || S.stats.built.filter, give: { wood: 15 } },
  { t: '點水耕農場，拿淡水、收成熟的作物。\n作物收完會自己再長，晚點回來收。', goal: '在農場收成一次', done: S => S.stats.planted >= 1 || S.stats.harvested >= 1, give: { water: 3 } },
  { t: '美工刀太弱了。回船上打開「🎒 選單 → 打造」，\n做一把石矛（或更好的武器）然後裝備起來。', goal: '裝備比美工刀更強的武器', done: S => S.gear.weapon && S.gear.weapon !== 'cutter', give: { bandage: 3 } },
  { t: '上岸點怪物就會攻擊，你的狗狗也會幫忙咬！', goal: '打倒 1 隻怪物', done: S => S.stats.kills >= 1, give: { metal: 15 } },
  { t: '船上的油只夠開到這一圈的邊界。\n在這一圈的島上找「🛢 柴油桶」，或用材料在工作台做「船柴油」，\n加了油就能往下一圈前進。', goal: '開到第 2 圈', done: S => S.ring >= 2, give: { metal: 30 } },
  { t: '做得好！馬爾地夫在最外圈的北方。\n路上的廢墟藏著這個世界的故事；海怪出沒就改造「火砲、魚叉、飛彈」，每一圈都有 BOSS。\n記得常常摸摸狗狗，出發吧，喵！', goal: '航向馬爾地夫', done: () => false },
];

D.WEATHER = {
  sun: { n: '晴天', i: '☀️', w: 45 },
  cloud: { n: '陰天', i: '☁️', w: 25 },
  rain: { n: '雨天', i: '🌧️', w: 22 },
  snow: { n: '下雪', i: '❄️', w: 12 },
  blossom: { n: '櫻花飄', i: '🌸', w: 14 },
  aurora: { n: '紫色極光', i: '🌌', w: 12, night: true },
};
})();

// ======================= 第 3 輪新增 =======================
(function () {
const D = G.D;
// ---------------- 主角等級 ----------------
D.LV = { need: lv => Math.round(40 * Math.pow(lv, 1.5)), hp: 8, atk: 1, max: 60 };
D.XP = { gather: 1, kill: 6, sea: 12, boss: 180, seaBoss: 240, lore: 60, diesel: 40, build: 12, fish: 2 };

// ---------------- 技能（木頭人修煉場學）----------------
D.SKILLS = {
  dodge: { n: '閃身步', i: '💨', passive: true, max: 4, val: [0, 5, 10, 15, 20], d: '被動：被攻擊時有機率閃開（{v}%）' },
  spin: { n: '順劈斬', i: '🌀', max: 4, mult: [0, 1.5, 2, 2.5, 3], cd: 10, r: 4.5, d: '主動：轉一圈飛斬，攻擊周圍所有敵人（{v}% 傷害）・冷卻 10 秒' },
  wave: { n: '褪色者劍氣', i: '🌙', max: 4, mult: [0, 1.2, 1.6, 2.0, 2.5], cd: 10, range: 16, d: '主動：斬出遠程劍氣打單一敵人（{v}% 傷害、射程 16）・冷卻 10 秒' },
};
D.skillCost = lv => ({ wood: 60 * lv, stone: 40 * lv, metal: 50 * lv });

// ---------------- 新怪物＋BOSS ----------------
Object.assign(D.MON, {
  clamspider: { n: '蚌殼蜘蛛怪', hp: 55, dmg: 6, cd: 1.3, spd: 3.2, r: 1.0, aggro: 9, drops: { stone: [4, 8], metal: [1, 3] } },
  runbird: { n: '陸行鳥', hp: 60, dmg: 7, cd: 1.0, spd: 6, r: 0.9, aggro: 12, drops: { meat: [1, 2], wood: [3, 6] } },
  starfish: { n: '變態海星', hp: 45, dmg: 5, cd: 1.2, spd: 2.2, r: 0.9, aggro: 8, drops: { stone: [3, 6] } },
  octo: { n: '憂鬱章魚哥', hp: 90, dmg: 9, cd: 1.6, spd: 2.4, r: 1.0, aggro: 8, drops: { squid: [1, 2], metal: [2, 4] } },
  skelpirate: { n: '骷髏海盜', hp: 110, dmg: 12, cd: 1.3, spd: 3.2, r: 0.8, aggro: 11, drops: { metal: [4, 8], gold: [1, 4] } },
  mutant: { n: '異變人類', hp: 150, dmg: 15, cd: 1.4, spd: 3.4, r: 0.9, aggro: 11, drops: { metal: [4, 9], can: [0, 1] } },
  // 陸地 BOSS（每圈一座 BOSS 島，越外圈越多）
  werewolf: { n: '狼人', boss: true, hp: 700, dmg: 16, cd: 1.1, spd: 4.6, r: 1.7, aggro: 14, scale: 1.9, drops: { wood: [60, 90], metal: [30, 50], gold: [20, 40] }, loot: ['wolfcoat', 'venomblades', 'hw_fox'] },
  cyclops: { n: '獨眼巨人', boss: true, hp: 1800, dmg: 30, cd: 2.0, spd: 2.6, r: 2.6, aggro: 14, scale: 2.2, drops: { stone: [120, 180], metal: [60, 90], gold: [40, 70] }, loot: ['cycloeye', 'chainsword', 'hw_ox'] },
  deathknight: { n: '死靈騎士', boss: true, hp: 3400, dmg: 45, cd: 1.5, spd: 3.4, r: 1.9, aggro: 15, scale: 2.0, drops: { metal: [150, 220], gold: [70, 110] }, loot: ['bonearmor', 'moonlight', 'hw_knight'] },
  lavagolem: { n: '熔岩巨像', boss: true, hp: 5600, dmg: 60, cd: 2.2, spd: 2.2, r: 2.8, aggro: 14, scale: 2.4, drops: { stone: [300, 420], metal: [200, 280], gold: [100, 160] }, loot: ['dantesword', 'hw_horns', 'kingring'] },
  pirateking: { n: '深淵海盜王', boss: true, hp: 9000, dmg: 80, cd: 1.4, spd: 3.6, r: 2.0, aggro: 16, scale: 2.2, drops: { metal: [400, 600], gold: [180, 260] }, loot: ['tachi', 'kingring', 'hw_halo'] },
});
D.MON_POOL = {
  1: [['crab', 3], ['gull', 1], ['starfish', 2], ['clamspider', 1]],
  2: [['crab', 1], ['boar', 2], ['gull', 1.5], ['runbird', 2], ['clamspider', 2], ['starfish', 1]],
  3: [['boar', 1], ['runbird', 1.5], ['octo', 2], ['skelpirate', 2], ['golem', 1]],
  4: [['golem', 2], ['skelpirate', 2], ['octo', 1], ['mutant', 2]],
  5: [['golem', 2], ['mutant', 3], ['skelpirate', 2]],
};
D.BOSS_LAND = { 1: ['werewolf'], 2: ['cyclops'], 3: ['deathknight'], 4: ['lavagolem', 'deathknight'], 5: ['pirateking', 'lavagolem', 'cyclops'] };
Object.assign(D.SEA, {
  whitewhale: { n: '白鯨', boss: true, hp: 2600, dmg: 26, cd: 2.4, spd: 7, r: 4.5, drops: { metal: [120, 180], bigfish: [3, 5], gold: [50, 80] }, loot: ['whalecoat', 'pearl'] },
  nautilus: { n: '巨大鸚鵡螺', boss: true, hp: 4600, dmg: 38, cd: 2.4, spd: 5, r: 4.5, drops: { metal: [200, 300], stone: [100, 160], gold: [80, 120] }, loot: ['pearl', 'moonlight'] },
  hydra: { n: '九頭海蛇', boss: true, hp: 8200, dmg: 55, cd: 2.0, spd: 7, r: 5.5, drops: { metal: [350, 500], gold: [140, 220], diesel: [1, 1] }, loot: ['hydraboots', 'dantesword', 'tachi'] },
});
Object.assign(D.SEA, {
  kraken: { n: '克拉肯', boss: true, hp: 10400, dmg: 64, cd: 2, spd: 6, r: 8, drops: { metal: [390, 540], gold: [160, 240] }, loot: ['pearl', 'dantesword'] },
  nessie: { n: '尼斯湖水怪', boss: true, hp: 6100, dmg: 44, cd: 2.3, spd: 6.5, r: 7, drops: { metal: [250, 380], gold: [110, 160] }, loot: ['hydraboots', 'whalecoat'] },
  piratequeen: { n: '海盜女王虛影', boss: true, hp: 13200, dmg: 76, cd: 1.8, spd: 8, r: 8, drops: { metal: [450, 680], gold: [200, 330] }, firstLoot: 'queencompass', loot: ['kingring', 'moonlight', 'tachi'] },
});
D.EXTRA_SEA_BOSSES = { 3: 'nessie', 4: 'kraken', 5: 'piratequeen' };
// 第五圈保留兩艘巡航船、海蛇與女王；把重複的兩隻移出，保留存檔 ID。
D.SEA_BOSS_RELOCATIONS = { 5: 2, 6: 3 };
D.SEA_BOSS_ADDITIONS = {
  1: ['whitewhale', 'nautilus', 'whitewhale', 'nessie'],
  2: ['whitewhale', 'nessie'],
  3: ['whitewhale'],
  4: ['nessie'],
};
D.SEA_BOSS_SCALE = 1.7;
// 貼圖尺寸（寬、高）、水中貼圖中心偏移；陸上貼圖以腳底為基準。
D.BOSS_ART = {
  werewolf: [5.4, 5], cyclops: [7.3, 7], deathknight: [5.9, 5.2], lavagolem: [10.5, 10.3], pirateking: [6.4, 5.9],
  whitewhale: [9.1, 4.94, -3.45], nautilus: [9, 5.47, 3.2], hydra: [11, 6.76, 3.8],
  pirate: [12, 9.41, 6.7], kraken: [16, 8, 4], nessie: [14, 7.06, 3.7], piratequeen: [16, 13.24, 9.5],
};
D.BOSS_SEA = { 2: ['whitewhale'], 3: ['nautilus'], 4: ['hydra', 'whitewhale'], 5: ['hydra', 'nautilus', 'hydra'] };
D.BOSS_RESPAWN = 900000;   // 15 分鐘
// 第 13 輪：最後一圈的遊蕩海盜船（繞著馬爾地夫巡航，會用砲、魚叉、飛彈遠距離攻擊）
D.SEA.pirate = { n: '海盜船・黑潮號', boss: true, hp: 15000, dmg: 0, cd: 1, spd: 9, r: 6, drops: { metal: [500, 800], gold: [250, 400], diesel: [1, 2] }, loot: ['tachi', 'moonlight', 'kingring'] };
D.PIRATE = {
  orbit: 640, period: 480,      // 繞馬爾地夫的半徑、繞一圈幾秒（安全區 380 以內不會進來）
  keep: 30,                     // 開戰後保持的距離（繞著你打）
  wpn: {                        // 射程、冷卻（秒）、傷害（會被船的防禦減免）；砲彈／飛彈會預判你的位置，轉向可以閃
    cannon: { range: 48, cd: 3.0, dmg: 42, aoe: 4 },
    harpoon: { range: 32, cd: 2.4, dmg: 26, aoe: 3, slow: 0.25 },   // 魚叉命中：船速剩 25%
    missile: { range: 80, cd: 7.5, dmg: 80, aoe: 7 },
  },
};
D.SEA_CAP = ring => (1 + ring) * 2;   // 越外圈海怪越多（第 38 輪：×2）

// ---------------- 摸狗連打 ----------------
D.PET_SPAM = { taps: 15, mood: 35, cd: 36, say: '好啦～給你摸摸啦 ♥' };

// ---------------- 釣魚：也能釣到裝備、頭飾、材料 ----------------
D.FISH.basic.push(['mat', 8], ['equip', 1.2], ['hw', 0.8]);
D.FISH.good.push(['mat', 9], ['equip', 2], ['hw', 1.4]);

// ---------------- 新建築 ----------------
Object.assign(D.BUILD, {
  radar: { n: '雷達站', i: '📡', r: 1.6, cost: { wood: 40, stone: 30, metal: 40 }, d: '偵測特殊地點（廢墟、柴油、BOSS、神秘商人）並標在地圖上；每升一級多偵測一圈' },
  dojo: { n: '木頭人修煉場', i: '🥋', r: 2.4, cost: { wood: 60, stone: 25 }, d: '學技能：閃身步、順劈斬、褪色者劍氣' },
  exchange: { n: '那斯達克期貨交易所', i: '📈', r: 2.6, cost: { wood: 50, stone: 50, metal: 50 }, d: '轉換材料、買賣股票期貨賺金幣（每天早上 9 點開盤）' },
});
D.BUILD_ORDER = ['farm', 'house', 'coop', 'pond', 'dock', 'radar', 'dojo', 'exchange'];   // 第 18 輪：淡水過濾器併進水耕農場
D.RADAR = { max: 5, cost: lv => ({ wood: 40 * lv, stone: 30 * lv, metal: 50 * lv }) };

// ---------------- 交易所 ----------------
D.CONVERT = [   // 材料互換＋賣成金幣＋金幣買材料
  { from: { wood: 10 }, to: { stone: 7 } }, { from: { stone: 10 }, to: { metal: 6 } }, { from: { metal: 10 }, to: { wood: 14 } },
  { from: { wood: 20 }, to: { gold: 3 } }, { from: { stone: 20 }, to: { gold: 4 } }, { from: { metal: 20 }, to: { gold: 6 } },
  { from: { gold: 5 }, to: { metal: 20 } },
];
D.STOCKS = [
  { id: 'COCO', n: '椰子科技', p: 20, vol: 0.07, drift: 0.012 },
  { id: 'T101', n: '101 地產', p: 50, vol: 0.05, drift: 0.008 },
  { id: 'DSL', n: '柴油能源', p: 30, vol: 0.11, drift: 0.01 },
  { id: 'SHRK', n: '鯊魚生技', p: 12, vol: 0.18, drift: 0.015 },
  { id: 'OIL', n: '原油期貨', p: 80, vol: 0.25, drift: 0.005, fut: true },
];
D.MARKET_OPEN = 9;   // 每天早上 9 點開盤（價格變動）

// ---------------- 神秘商人（特殊的島，用金幣買）----------------
D.MERCHANT_N = 6;   // 每天上架幾樣
D.MERCHANT_PER_RING = 2;   // 第 38 輪：每圈幾個神秘商人
D.SHOP_REFRESH = n => 40 + n * 20;   // 第 38 輪：刷新商品的金幣（同一天越刷越貴：40、60、80…）
D.SEA_ESCORT_RING = 3;   // 第 38 輪：第 3 圈起，海上 BOSS 身邊跟一隻小怪

// ---------------- 旗子樣式 ----------------
D.FLAG = {
  bg: ['#c0392b', '#1e88e5', '#2a9d5a', '#0f2236', '#8e44ad', '#e67e22', '#f4f4f4', '#d4a017', '#16a085', '#7a1f3d'],
  fg: ['#ffffff', '#111111', '#f2c14e', '#ff6b5a', '#7cf0d0', '#c0392b'],
  mat: [['cloth', '布'], ['silk', '絲綢'], ['leather', '皮革'], ['metal', '金屬'], ['rag', '破布']],
  border: [['none', '無'], ['thin', '細框'], ['thick', '粗框'], ['double', '雙框'], ['zigzag', '鋸齒'], ['gold', '金邊']],
  pat: [['none', '無'], ['hstripe', '橫條'], ['vstripe', '直條'], ['cross', '十字'], ['diag', '斜紋'], ['checker', '棋盤'], ['dots', '星點']],
  sym: [['none', '無'], ['anchor', '錨'], ['skull', '骷髏'], ['star', '星星'], ['heart', '愛心'], ['paw', '狗掌'], ['cat', '貓臉'], ['sun', '太陽'], ['wave', '海浪'], ['palm', '椰子樹'], ['t101', '101']],
  crest: [['none', '無'], ['shield', '盾徽'], ['circle', '圓徽'], ['laurel', '月桂'], ['crown', '王冠'], ['swords', '雙劍']],
};
D.FLAG_DEFAULT = { bg: '#c0392b', fg: '#ffffff', mat: 'cloth', border: 'thin', pat: 'none', sym: 'anchor', crest: 'none' };
})();

// ======================= 第 4 輪新增 =======================
(function () {
const D = G.D;
D.MOOD_RATE *= 0.85;   // 情緒下降速度 -15%
D.MOOD_GAIN = { craft: 6, kill: 1, boss: 15, buy: 8, profitMax: 15 };   // 做東西、殺怪、打王、買東西、股票賺錢都會加情緒
D.SECRET_FLAGS = '666666';   // 全部島嶼插旗、開全部傳送
// 新的普通海怪
Object.assign(D.SEA, {
  jelly: { n: '大水母', hp: 90, dmg: 8, cd: 1.4, spd: 4, r: 1.8, drops: { metal: [3, 6], squid: [0, 1] } },
  angler: { n: '安康魚', hp: 180, dmg: 13, cd: 1.6, spd: 7, r: 1.8, drops: { bigfish: [1, 2], metal: [6, 12] } },
  isopod: { n: '大王具足蟲', hp: 320, dmg: 15, cd: 2.0, spd: 5, r: 2.2, drops: { stone: [10, 20], metal: [10, 18] } },
});
D.SEA_POOL = { 1: [['shark', 2], ['jelly', 2]], 2: [['shark', 2], ['jelly', 2], ['angler', 1]], 3: [['shark', 1], ['squid', 1], ['angler', 2], ['isopod', 1]], 4: [['squid', 2], ['angler', 1], ['isopod', 2]], 5: [['squid', 2], ['isopod', 2], ['serpent', 1]] };
// 沿途海上的沉沒地標
D.LANDMARKS = [
  { id: 'liberty', n: '沉沒的自由女神像', r: 9 },
  { id: 'sphinx', n: '沉沒的人面獅身像', r: 14 },
  { id: 'eiffel', n: '沉沒的巴黎鐵塔', r: 12 },
  { id: 'pisa', n: '沉沒的比薩斜塔', r: 8 },
];
// 額外地標使用獨立配置，避免改變舊世界的亂數順序。
D.EXTRA_LANDMARKS = [
  { id: 'torii', n: '沉沒的嚴島神社大鳥居', r: 15, ring: 2 },
  { id: 'moai', n: '沉沒的復活節島摩艾石像', r: 18, ring: 3 },
  { id: 'opera', n: '沉沒的雪梨歌劇院', r: 22, ring: 4 },
  { id: 'giza', n: '沉沒的吉薩金字塔', r: 25, ring: 2 },
  { id: 'burj', n: '沉沒的杜拜帆船飯店', r: 15, ring: 3 },
  { id: 'kyoto', n: '沉沒的京都清水寺', r: 21, ring: 2 },
  { id: 'grand', n: '沉沒的台北圓山大飯店', r: 23, ring: 2 },
  { id: 'tokyo', n: '沉沒的東京鐵塔', r: 16, ring: 3 },
  { id: 'wall', n: '沉沒的萬里長城', r: 41, ring: 4 },
  { id: 'angkor', n: '沉沒的吳哥窟', r: 25, ring: 4 },
  { id: 'rome', n: '沉沒的羅馬競技場', r: 24, ring: 3 },
  { id: 'forbidden', n: '沉沒的紫禁城', r: 27, ring: 4 },
  { id: 'taj', n: '沉沒的泰姬瑪哈陵', r: 25, ring: 3 },
  { id: 'aztec', n: '沉沒的阿茲提克大神廟', r: 21, ring: 4 },
  { id: 'ckm', n: '沉沒的台灣中正紀念堂', r: 20, ring: 2 },
  { id: 'taichung', n: '沉沒的台中國家歌劇院', r: 19, ring: 3 },
  { id: 'president', n: '沉沒的台灣總統府', r: 25, ring: 2 },
  { id: 'sky85', n: '沉沒的高雄85大樓', r: 17, ring: 3 },
  { id: 'danjiang', n: '沉沒的淡江大橋', r: 39, ring: 2 },
  { id: 'notredame', n: '沉沒的巴黎聖母院', r: 22, ring: 3 },
  { id: 'stpeter', n: '沉沒的聖伯多祿大殿', r: 27, ring: 4 },
  { id: 'sagrada', n: '沉沒的聖家堂', r: 23, ring: 4 },
  { id: 'cologne', n: '沉沒的科隆大教堂', r: 21, ring: 4 },
  { id: 'florence', n: '沉沒的佛羅倫斯聖母百花大教堂', r: 25, ring: 4 },
  { id: 'basil', n: '沉沒的聖瓦西里大教堂', r: 22, ring: 4 },
];
// 馬爾地夫 NPC：艾路貓與獵人
// 新手島 NPC：旅行者與派拉蒙（原創角色）
// 第 16 輪：神秘 NPC 復興美工科老師（隨機出現在第 1~4 圈某座島上）
D.TEACHER_TALK = [
  ['復興美工科老師', '……你看得到我？好久沒有學生來找我了。'],
  ['復興美工科老師', '以前，人類有一種學習的道路，叫做「文組」。我教的是其中的美術設計。'],
  ['復興美工科老師', '孩子們每天畫到半夜，素描、色彩、排版、海報……每一雙眼睛都是亮的。'],
  ['復興美工科老師', '可是出了社會，市場對美術的需求很低，薪水很少，工作又辛苦。'],
  ['復興美工科老師', '很多復興商工的學生畢業後就改行了，不再畫畫，也不再設計。'],
  ['復興美工科老師', '這個世界最殘酷的事情，就是那些有天賦的人，學的都是世界上「沒用」的技能。'],
  ['復興美工科老師', '……現在世界變成這樣，連那些「有用」的東西，也都泡在海裡了。'],
  ['復興美工科老師', '如果你還記得怎麼畫畫，到了馬爾地夫，替我畫一張那裡的海吧。'],
];
D.TRAVELER_TALK = [
  ['旅行者', '你好！你也是坐船漂到這座島的嗎？歡迎來到這邊冒險！'],
  ['派拉蒙', '派拉蒙是旅行者最可靠的嚮導！這片海，派拉蒙熟得很喔！'],
  ['旅行者', '往北一圈一圈開，找柴油、插旗子。島上的建築裡，還藏著不少故事。'],
  ['旅行者', '對了，肚子餓的話——派拉蒙是應急糧食，可以一起吃喔！'],
  ['派拉蒙', '欸欸欸？！派拉蒙才不是應急糧食啦！要吃就去吃烤魚！'],
  ['旅行者', '（小聲）……開玩笑的啦。這幾個罐頭給你，祝你早日到達馬爾地夫！'],
];
D.TRAVELER_GIFT = { can: 3 };   // 第一次聊完送的
D.NPC_TALK = [
  ['獵人', '你也是從「古代世界」漂過來的嗎？'],
  ['艾路貓', '喵！古代世界的人類每天都要去一個叫「上班」的地方，好辛苦的喵。'],
  ['獵人', '早上擠捷運、晚上加班。一個月領的薪水，只夠付房租。'],
  ['艾路貓', '房子貴到要不吃不喝四十年才買得起一間喵！我們一晚就能蓋好一間茅草屋喵。'],
  ['獵人', '好不容易買了車，結果停車位比房子還難找。'],
  ['艾路貓', '而且每天都在塞車喵！一條路塞成停車場，喇叭聲比海怪吼還大聲。'],
  ['獵人', '現在想想……海平面上升之後，至少不用通勤了。'],
  ['艾路貓', '在這裡曬太陽、釣魚、摸摸狗，才是真正的人生喵～'],
];
})();

// ======================= 第 18 輪：伴侶、0727 =======================
(function () {
const D = G.D;
D.SECRET_ALL = '0727';   // 全部人物裝備＋頭飾、船的每個部位升到最高
// 補給屋招募伴侶：可自訂外型、穿脫裝備（用自己包包裡的裝備），能力＝主人的 70%
D.COMP_COST = { wood: 80, stone: 60, metal: 60 };
D.COMP_K = 0.7;          // 伴侶的生命、攻擊、防禦＝主人公式算出來的 70%
D.COMP_REVIVE = 20;      // 倒下幾秒後在主人身邊復活
D.COMP_NAME = '伴侶';
})();

