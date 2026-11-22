// 普通怪物動畫板：每張橫向 8 格，0~3 移動、4~7 攻擊。
window.G = window.G || {};
G.MONSTER_SHEETS = {
  crab:       { src: 'assets/monsters/crab.png',       w: 3.2, h: 1.55, y: 0.78 },
  boar:       { src: 'assets/monsters/boar.png',       w: 3.2, h: 1.65, y: 0.83 },
  gull:       { src: 'assets/monsters/gull.png',       w: 2.8, h: 1.9,  y: 0.95 },
  golem:      { src: 'assets/monsters/golem.png',      w: 4.4, h: 4.4,  y: 2.2 },
  clamspider: { src: 'assets/monsters/clamspider.png', w: 3.0, h: 1.65, y: 0.83 },
  runbird:    { src: 'assets/monsters/runbird.png',    w: 2.8, h: 2.8,  y: 1.4 },
  starfish:   { src: 'assets/monsters/starfish.png',   w: 2.6, h: 2.25, y: 1.13 },
  octo:       { src: 'assets/monsters/octo.png',       w: 2.8, h: 2.15, y: 1.08 },
  skelpirate: { src: 'assets/monsters/skelpirate.png', w: 2.6, h: 2.45, y: 1.23 },
  mutant:     { src: 'assets/monsters/mutant.png',     w: 2.7, h: 2.55, y: 1.28 },
  shark:      { src: 'assets/monsters/shark.png',      w: 5.0, h: 2.1,  y: 1.05, sea: true },
  squid:      { src: 'assets/monsters/squid.png',      w: 5.6, h: 3.0,  y: 1.5,  sea: true },
  serpent:    { src: 'assets/monsters/serpent.png',    w: 6.0, h: 3.0,  y: 1.5,  sea: true },
  jelly:      { src: 'assets/monsters/jelly.png',      w: 4.2, h: 3.2,  y: 1.6,  sea: true },
  angler:     { src: 'assets/monsters/angler.png',     w: 4.6, h: 2.4,  y: 1.2,  sea: true },
  isopod:     { src: 'assets/monsters/isopod.png',     w: 4.5, h: 2.15, y: 1.08, sea: true }
};
