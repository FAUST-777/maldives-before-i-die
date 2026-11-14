// 數值表與文字：物品、配方、建築、怪物、狗狗品種、紙娃娃、劇情、隱藏故事、船長教學
window.G = window.G || {};
(function () {
const D = G.D = {};
D.DONATE_URL = 'https://www.paypal.com/paypalme/doge9687';
// 神秘模式：密碼 → 獎勵（各種材料）
D.SECRET = { '7777777': { wood: 300, stone: 300, fiber: 300, scrap: 300, shell: 80, hide: 80, tooth: 60, powder: 80, water: 30, can: 30 } };

// ---------------- 物品 ----------------
// food＝飽食、water＝水分、heal＝生命
D.ITEMS = {
  wood: { n: '木材', i: '🪵' }, stone: { n: '石頭', i: '🪨' }, fiber: { n: '纖維', i: '🌿' }, scrap: { n: '廢鐵', i: '🔩' },
  shell: { n: '甲殼', i: '🦀' }, hide: { n: '獸皮', i: '🟫' }, tooth: { n: '鯊魚牙', i: '🦷' }, powder: { n: '火藥', i: '🧨' },
  water: { n: '淡水', i: '💧', water: 30 },
  can: { n: '罐頭', i: '🥫', food: 35 },
  coconut: { n: '椰子', i: '🥥', food: 8, water: 20 },
  fish: { n: '小魚', i: '🐟', food: 15 },
  bigfish: { n: '大魚', i: '🐠', food: 30 },
  goldfish: { n: '金鱗魚', i: '🐡', food: 55, heal: 20 },
  squid: { n: '烏賊腳', i: '🦑', food: 25 },
  meat: { n: '生肉', i: '🍖', food: 30 },
  egg: { n: '雞蛋', i: '🥚', food: 12 },
  duckegg: { n: '鴨蛋', i: '🥚', food: 16 },
  potato: { n: '馬鈴薯', i: '🥔', food: 16 },
  corn: { n: '玉米', i: '🌽', food: 20 },
  tomato: { n: '番茄', i: '🍅', food: 10, water: 10 },
  bandage: { n: '繃帶', i: '🩹', heal: 40 },
  seed_potato: { n: '馬鈴薯種子', i: '🌰' }, seed_corn: { n: '玉米種子', i: '🌰' }, seed_tomato: { n: '番茄種子', i: '🌰' },
};
D.MATS = ['wood', 'stone', 'fiber', 'scrap', 'shell', 'hide', 'tooth', 'powder'];

// ---------------- 作物 ----------------
D.CROPS = {
  potato: { n: '馬鈴薯', seed: 'seed_potato', grow: 150, yield: [2, 4], back: [1, 2] },
  corn: { n: '玉米', seed: 'seed_corn', grow: 210, yield: [2, 3], back: [1, 2] },
  tomato: { n: '番茄', seed: 'seed_tomato', grow: 180, yield: [3, 5], back: [1, 2] },
};

// ---------------- 船上打造（武器、防具、工具、船載武器）----------------
D.CRAFT = [
  { id: 'stick', cat: 'weapon', n: '木棍', i: '🏏', dmg: 9, cost: { wood: 3 }, desc: '攻擊 9' },
  { id: 'spear', cat: 'weapon', n: '石矛', i: '🔱', dmg: 16, cost: { wood: 5, stone: 5, fiber: 3 }, desc: '攻擊 16' },
  { id: 'machete', cat: 'weapon', n: '鐵砍刀', i: '🔪', dmg: 28, cost: { scrap: 10, wood: 4 }, desc: '攻擊 28' },
  { id: 'sharkblade', cat: 'weapon', n: '鯊齒大刀', i: '🗡️', dmg: 46, cost: { scrap: 20, tooth: 6 }, desc: '攻擊 46' },
  { id: 'fibercoat', cat: 'armor', n: '纖維衣', i: '🥋', def: 0.15, hp: 20, cost: { fiber: 10 }, desc: '傷害 -15%、生命 +20' },
  { id: 'shellarmor', cat: 'armor', n: '甲殼護甲', i: '🛡️', def: 0.35, hp: 50, cost: { shell: 10, fiber: 6, hide: 4 }, desc: '傷害 -35%、生命 +50' },
  { id: 'goodrod', cat: 'tool', n: '好釣竿', i: '🎣', cost: { wood: 6, fiber: 6, scrap: 2 }, desc: '魚比較快上鉤、大魚和金鱗魚變多' },
  { id: 'bandage', cat: 'use', n: '繃帶 ×2', i: '🩹', give: { bandage: 2 }, cost: { fiber: 4 }, desc: '用掉回復 40 生命' },
  { id: 'harpoon', cat: 'boat', n: '魚叉槍', i: '🎯', dmg: 22, cd: 0.9, range: 38, cost: { wood: 12, scrap: 10 }, desc: '攻擊 22・射程 38・連射快' },
  { id: 'cannon', cat: 'boat', n: '船炮', i: '💣', dmg: 55, cd: 1.8, range: 50, cost: { scrap: 25, stone: 10, powder: 4 }, desc: '攻擊 55・射程 50' },
  { id: 'missile', cat: 'boat', n: '飛彈', i: '🚀', dmg: 180, cd: 4.5, range: 75, cost: { scrap: 45, powder: 15 }, desc: '攻擊 180・射程 75・裝填慢' },
];
D.CRAFT_CAT = { weapon: '⚔ 武器', armor: '🛡 防具', tool: '🎣 工具', use: '🩹 消耗品', boat: '⛵ 船載武器（自動攻擊海怪）' };
D.craft = id => D.CRAFT.find(c => c.id === id);

// ---------------- 船塢改造 ----------------
D.HULL = [
  { n: '破木船', hp: 200 },
  { n: '加固木船', hp: 400, cost: { wood: 40, scrap: 15 } },
  { n: '鐵皮船', hp: 800, cost: { scrap: 50, shell: 15, hide: 10 }, storm: true },
  { n: '鋼鐵戰艦', hp: 1500, cost: { scrap: 120, tooth: 15, powder: 10 }, storm: true },
];
D.ENGINE = [
  { n: '破帆', speed: 9 },
  { n: '大帆', speed: 13, cost: { wood: 30, fiber: 30 } },
  { n: '柴油引擎', speed: 18, cost: { scrap: 45, powder: 8 } },
  { n: '渦輪引擎', speed: 25, cost: { scrap: 90, powder: 20, tooth: 8 } },
];

// ---------------- 陸地建築 ----------------
D.BUILD = {
  filter: { n: '淡水過濾器', i: '🚰', r: 1.4, cost: { wood: 10, stone: 8, fiber: 5 }, desc: '每 40 秒產 1 瓶淡水（最多 10 瓶，下雨時兩倍快）' },
  farm: { n: '田地', i: '🌱', r: 1.8, cost: { wood: 6, fiber: 2 }, desc: '種馬鈴薯、玉米、番茄' },
  house: { n: '補給屋', i: '🏠', r: 2.6, cost: { wood: 20, stone: 10 }, desc: '休息：生命回滿；晚上可以一覺睡到天亮' },
  coop: { n: '雞舍', i: '🐔', r: 2.2, cost: { wood: 15, fiber: 10 }, animal: 'chicken', egg: 'egg', desc: '養 2 隻雞：會下蛋、慢慢繁殖，也可以宰來吃' },
  pond: { n: '鴨池', i: '🦆', r: 2.4, cost: { wood: 8, stone: 15 }, animal: 'duck', egg: 'duckegg', desc: '養 2 隻鴨：會下鴨蛋、慢慢繁殖，也可以宰來吃' },
  dock: { n: '船塢', i: '⚓', r: 2.8, cost: { wood: 30, stone: 20, scrap: 5 }, desc: '改造船身（耐久）、引擎（速度），在這裡修船免費' },
};
D.BUILD_ORDER = ['filter', 'farm', 'house', 'coop', 'pond', 'dock'];
D.FILTER = { period: 40000, cap: 10 };
D.ANIMAL = { eggPeriod: 60000, eggCap: 6, breed: 300000, max: 6, addCost: { fiber: 5 } };

// ---------------- 資源點 ----------------
D.NODES = {
  palm: { n: '椰子樹', act: '砍', give: { wood: 2 }, extra: [['coconut', 0.45, 1]] },
  pine: { n: '樹', act: '砍', give: { wood: 3 } },
  rock: { n: '石頭', act: '挖', give: { stone: 2 }, extra: [['scrap', 0.15, 1]] },
  bush: { n: '草叢', act: '拔', give: { fiber: 2 }, extra: [['seed_potato', 0.07, 1], ['seed_corn', 0.05, 1], ['seed_tomato', 0.05, 1]] },
  scrap: { n: '廢鐵堆', act: '翻', give: { scrap: 2 }, extra: [['powder', 0.12, 1], ['can', 0.12, 1]] },
};
D.NODE_RESPAWN = 180000;

// ---------------- 怪物 ----------------
// 陸地怪：打倒掉材料；4 分鐘後重生。等級越遠越高（血 +45%／級、攻 +30%／級）
D.MON = {
  crab: { n: '巨鉗蟹', hp: 35, dmg: 4, cd: 1.4, spd: 2.6, r: 0.9, aggro: 8, drops: { shell: [1, 2], meat: [0, 1] } },
  boar: { n: '野化山豬', hp: 70, dmg: 8, cd: 1.3, spd: 3.8, r: 0.9, aggro: 10, drops: { hide: [1, 2], meat: [1, 3] } },
  gull: { n: '變異海鷗', hp: 25, dmg: 4, cd: 1.1, spd: 5, r: 0.6, aggro: 12, fly: true, drops: { scrap: [0, 1], egg: [0, 1] } },
  golem: { n: '珊瑚巨像', hp: 260, dmg: 18, cd: 2.0, spd: 2.1, r: 1.5, aggro: 9, drops: { stone: [3, 6], powder: [1, 3], scrap: [2, 4] } },
};
// 海怪：會追船、攻擊船身；船載武器自動開火
D.SEA = {
  shark: { n: '變種鯊魚', hp: 110, dmg: 7, cd: 1.6, spd: 9, r: 1.6, drops: { tooth: [1, 3], bigfish: [0, 1] } },
  squid: { n: '巨型烏賊', hp: 380, dmg: 14, cd: 2.2, spd: 6, r: 2.6, drops: { squid: [2, 4], powder: [2, 4] } },
  serpent: { n: '深海巨蛇', hp: 1400, dmg: 26, cd: 2.4, spd: 8, r: 3.2, drops: { scrap: [20, 30], tooth: [8, 12], powder: [8, 12] } },
};
D.lvMul = lv => ({ hp: 1 + 0.45 * (lv - 1), dmg: 1 + 0.3 * (lv - 1) });
D.MON_POOL = {
  1: [['crab', 3], ['gull', 1]],
  2: [['crab', 2], ['boar', 2], ['gull', 1.5]],
  3: [['boar', 2], ['gull', 1.5], ['golem', 1], ['crab', 1]],
  4: [['golem', 2], ['boar', 2], ['gull', 1]],
  5: [['golem', 3], ['boar', 1]],
};
D.SEA_POOL = {
  1: [['shark', 1]],
  2: [['shark', 1]],
  3: [['shark', 2], ['squid', 1]],
  4: [['shark', 1], ['squid', 2]],
  5: [['squid', 2], ['serpent', 1]],
};

// ---------------- 釣魚 ----------------
D.FISH = {
  basic: [['fish', 62], ['bigfish', 22], ['can', 5], ['seed', 6], ['scrap', 4], ['goldfish', 1]],
  good: [['fish', 45], ['bigfish', 33], ['goldfish', 6], ['can', 6], ['seed', 6], ['scrap', 4]],
};

// ---------------- 角色紙娃娃 ----------------
D.LOOK = {
  skin: ['#f6d7b8', '#e8b98f', '#c68a5e', '#8a5a3b'],
  hair: ['短髮', '長髮', '馬尾', '刺蝟頭', '光頭'],
  hairCol: ['#2a1d16', '#6b4226', '#d6ae52', '#b23a2a', '#e8e4dc', '#4a6ad8'],
  shirt: ['#e94f37', '#2e86de', '#27ae60', '#f2c14e', '#8e44ad', '#f5f5f5'],
  pants: ['#2c3e50', '#7f5539', '#4a4a4a', '#3a6ea5'],
};

// ---------------- 狗狗（永久夥伴）----------------
// a＝主色、b＝肚子／臉、c＝第三色、spots＝斑點、stripe＝虎斑
D.BREEDS = {
  shiba: { n: '柴犬', ears: 'up', tail: 'curl', leg: 0.3, size: 1, coats: [{ n: '赤柴', a: '#d9822b', b: '#f5e6cf' }, { n: '黑柴', a: '#2b2622', b: '#e9d6b8' }, { n: '白柴', a: '#efe8dc', b: '#ffffff' }] },
  golden: { n: '黃金獵犬', ears: 'flop', tail: 'long', leg: 0.42, size: 1.2, coats: [{ n: '金色', a: '#e0a84a', b: '#f2cf8a' }, { n: '奶油', a: '#f0d9a8', b: '#fbeed2' }] },
  husky: { n: '哈士奇', ears: 'up', tail: 'long', leg: 0.42, size: 1.15, coats: [{ n: '灰白', a: '#6f7680', b: '#f4f4f4' }, { n: '黑白', a: '#2a2c30', b: '#f4f4f4' }, { n: '紅白', a: '#a8552a', b: '#f4f4f4' }] },
  corgi: { n: '柯基', ears: 'big', tail: 'stub', leg: 0.16, size: 1, coats: [{ n: '黃白', a: '#e08a3a', b: '#fbf3e6' }, { n: '三色', a: '#2b2622', b: '#fbf3e6', c: '#c47a3a' }] },
  tw: { n: '台灣土狗', ears: 'up', tail: 'curl', leg: 0.36, size: 1.05, coats: [{ n: '黑土狗', a: '#1e1c1b', b: '#2e2a28' }, { n: '黃土狗', a: '#c8964f', b: '#e2c08c' }, { n: '虎斑', a: '#7a552f', b: '#9b7446', stripe: '#2e2014' }] },
  dalmatian: { n: '大麥町', ears: 'flop', tail: 'long', leg: 0.45, size: 1.15, coats: [{ n: '黑斑', a: '#f7f7f2', b: '#f7f7f2', spots: '#1c1c1c' }, { n: '咖啡斑', a: '#f7f3ea', b: '#f7f3ea', spots: '#6b3f22' }] },
};
D.DOG_NAMES = { shiba: '小柴', golden: '黃金', husky: '二哈', corgi: '短短', tw: '旺財', dalmatian: '點點' };
D.DOG_DMG = 6;

// ---------------- 開場劇情 ----------------
D.STORY = [
  '2049 年，北極最後一塊冰層崩落。',
  '三年內，海平面上升了六十公尺。\n城市一座一座沉進海裡，地圖上只剩下零星的小島。',
  '你是 {name}。\n原本只是個普通的上班族，抽屜裡壓著一張從來沒用過的馬爾地夫機票。',
  '洪水來的那一晚，你抱著 {dog} 跳上一艘破漁船。\n船頭已經坐著一隻戴船長帽的橘貓——牠看著你，好像早就在等你。',
  '收音機斷斷續續傳來訊號：\n「……馬爾地夫……還有陸地……往北……」',
  '不管那是不是真的。',
];
D.STORY_TITLE = '死前，總要去一趟馬爾地夫。';
D.ENDING = [
  '暴風雨停了。\n白色的沙灘還在——不，是長高了。珊瑚礁一層一層疊上來，托著整座島浮在海面上。',
  '船長跳下船，叼著項圈上那把生鏽的鑰匙，走向碼頭。\n碼頭的門開了，裡面是一整片還活著的珊瑚海。',
  '「歡迎來到珊瑚方舟。」\n廣播裡的聲音，跟那張舊機票上印的一模一樣。',
  '你做到了，{name}。\n{dog} 在沙灘上狂奔，船長在躺椅上打呵欠。',
];
D.ENDING_TITLE = '死前，終於去了一趟馬爾地夫。';
D.ENDING_ALL = '（你蒐集了全部的隱藏故事：林博士的方舟，終於等到了第一位客人。）';

// ---------------- 隱藏故事（10 篇，越遠越深入）----------------
D.LORE = [
  { ruin: 'huts', t: '漁村廢墟・漁夫的日記', b: '水第一天漲到門口的時候，大家還在笑，說今年大潮比較兇。\n第三天，廟埕淹到膝蓋。第七天，我把阿嬤背上了屋頂。\n今天，屋頂也看不到了。', give: { wood: 10, can: 2 } },
  { ruin: 'store', t: '便利商店屋頂・交班筆記', b: '泡麵賣完了，冰塊賣完了，電池也賣完了。\n最後一個客人買了一張明信片，上面是馬爾地夫的海。\n他說：「總有一天要去。」我也是。', give: { scrap: 8, can: 3 } },
  { ruin: 'bell', t: '學校鐘樓・五年級的作文', b: '〈我的夢想〉\n我的夢想是去馬爾地夫，因為老師說那裡的海是透明的。\n老師還說，馬爾地夫會是第一個沉下去的國家。\n所以我要快一點長大。', give: { fiber: 10, seed_corn: 2 } },
  { ruin: 'lighthouse', t: '燈塔・看守人的紀錄', b: '燈還亮著，但已經沒有船回來了。\n昨晚有一艘白色的船往北開，船頭坐著一隻戴帽子的橘貓。\n貓對著燈塔叫了一聲，像在打招呼。', give: { stone: 10, powder: 3 } },
  { ruin: 'plane', t: '飛機殘骸・黑盒子', b: '「這裡是 MV-207，目的地馬累。塔台，請回答。」\n「……塔台沒有回應。下方全是海。」\n「機長廣播：各位旅客，我們會想辦法降落在任何還看得到的陸地上。」', give: { scrap: 15 } },
  { ruin: 'weather', t: '氣象站・最後一份報告', b: '北極冰層全面崩解。海平面每月上升 1.6 公尺。\n預測：所有低於海拔 60 公尺的陸地，將在三年內消失。\n附註：馬爾地夫平均海拔 1.5 公尺。但那邊的數據……一直在變高？', give: { fiber: 8, scrap: 8, powder: 3 } },
  { ruin: 'containers', t: '貨櫃船・船員的留言', b: '貨櫃裡裝的不是貨，是珊瑚苗。\n整整三百箱，每一箱都貼著同一張標籤：\n「珊瑚方舟計畫——目的地：馬爾地夫。」', give: { scrap: 20, shell: 5 } },
  { ruin: 'station', t: '海洋研究站・林博士的日誌', b: '珊瑚方舟計畫第 412 天。\n我們在馬爾地夫找到一種珊瑚，每天可以長高 3 公分——比海平面上升還快。\n只要讓它們長成一圈環礁，島就不會沉。\n我的貓又跑到碼頭去等船了。牠叫「船長」。', give: { powder: 8, tooth: 3 } },
  { ruin: 'spire', t: '沉沒的教堂・牆上的刻字', b: '如果你也在找馬爾地夫：\n往北，一直往北。\n穿過暴風帶，船要夠硬。\n——一個沒有到達的人', give: { stone: 15, scrap: 10 } },
  { ruin: 'pier', t: '方舟碼頭・林博士最後一封信', b: '親愛的船長：\n我把方舟的鑰匙掛在你的項圈上了。\n我沒辦法回去了。替我帶一個人回來吧——\n帶他看看，還活著的海。', give: { scrap: 25, powder: 10, tooth: 5 } },
];

// ---------------- 船長貓的教學 ----------------
// done(S, RT)：完成條件
D.TUT = [
  { t: '喵～我是船長。點一下海面，船就會開過去。\n拖曳畫面可以轉鏡頭，雙指（或滾輪）可以縮放。', goal: '把船開動一段距離', done: S => S.stats.sailed >= 25, give: { can: 1 } },
  { t: '肚子餓了要靠自己。船停著的時候按「🎣 釣魚」，\n浮標往下沉、出現「上鉤了」就趕快收竿！', goal: '釣到 1 條魚', done: S => S.stats.fish >= 1, give: { fish: 2 } },
  { t: '左上角是生命、飽食、口渴。\n點「🍖」吃東西、點「💧」喝水，不要讓它們歸零喔。', goal: '吃或喝一次', done: S => S.stats.ate >= 1, give: { water: 2 } },
  { t: '看到附近的小島了嗎？把船開到岸邊，按「🏝 上岸」。', goal: '登上一座島', done: S => S.stats.landed >= 1, give: { wood: 5 } },
  { t: '先插一支旗子（免費）。\n插過旗的島，以後可以從「🗺 地圖」隨時傳送回來。', goal: '在島上插旗', done: S => Object.values(S.isl).some(i => i.flag), give: { fiber: 5 } },
  { t: '點樹砍木頭、點石頭挖石頭、點草叢拿纖維。', goal: '蒐集 8 個木材', done: S => S.stats.wood >= 8, give: { stone: 5 } },
  { t: '按「🏗 建造」，蓋一台淡水過濾器。\n以後就有乾淨的水可以喝。', goal: '蓋淡水過濾器', done: S => S.stats.built.filter, give: { wood: 6, fiber: 2 } },
  { t: '再蓋一塊田，點田地種下馬鈴薯。\n作物會自己長，晚點回來收。', goal: '種下作物', done: S => S.stats.planted >= 1, give: { seed_tomato: 2 } },
  { t: '島上有怪物。回船上按「🔨 打造」，\n做一把石矛防身。', goal: '打造石矛（或更好的武器）', done: S => ['spear', 'machete', 'sharkblade'].includes(S.gear.weapon), give: { bandage: 2 } },
  { t: '上岸點怪物就會攻擊，你的狗狗也會幫忙咬！', goal: '打倒 1 隻怪物', done: S => S.stats.kills >= 1, give: { scrap: 5 } },
  { t: '做得好！馬爾地夫在很遠的北方。\n路上的廢墟藏著這個世界的故事；海怪出沒就做「船載武器」。\n馬爾地夫外圍有暴風帶——船身要在船塢升到 Lv3 才過得去。出發吧，喵！', goal: '航向馬爾地夫', done: () => false },
];

D.WEATHER = {
  sun: { n: '晴天', i: '☀️', w: 45 },
  cloud: { n: '陰天', i: '☁️', w: 25 },
  rain: { n: '雨天', i: '🌧️', w: 22 },
  snow: { n: '下雪', i: '❄️', w: 8 },
};
})();
