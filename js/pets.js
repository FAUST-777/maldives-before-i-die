// 狗狗、船長貓的像素 sprite（側面、面向右），畫法跟人物模組一樣：Canvas 畫好再加一圈深色描邊
window.G = window.G || {};
(function () {
const A = G.ART, shade = A.shade, D = G.D;
const P = G.PETS = {};

// 共用：把一格的圖加描邊
function outline(fig, W, H, S) {
  const sil = A.canvas(W, H), s = sil.getContext('2d');
  s.drawImage(fig, 0, 0); s.globalCompositeOperation = 'source-in'; s.fillStyle = '#1a1020'; s.fillRect(0, 0, W, H);
  const out = A.canvas(W, H), o = out.getContext('2d'), d = 0.55 * S + 0.5;
  [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([x, y]) => o.drawImage(sil, x * d, y * d));
  o.drawImage(fig, 0, 0);
  return out;
}
// 共用：做 sprite sheet。anims = { 名稱: { n 格, dur 秒, loop } }，draw(ctx, 動作, t)
P.makeSheet = function (anims, FW, FH, S, draw) {
  const total = Object.values(anims).reduce((a, x) => a + x.n, 0), W = FW * S, H = FH * S;
  const c = A.canvas(W * total, H), ctx = c.getContext('2d'), frames = {};
  let i = 0;
  Object.entries(anims).forEach(([anim, an]) => {
    frames[anim] = [];
    for (let k = 0; k < an.n; k++) {
      const t = an.loop ? k / an.n : (an.n === 1 ? 1 : k / (an.n - 1));
      const fig = A.canvas(W, H), f = fig.getContext('2d');
      f.scale(S, S); draw(f, anim, t);
      ctx.drawImage(outline(fig, W, H, S), i * W, 0);
      frames[anim].push(i); i++;
    }
  });
  return { canvas: c, frames, total, fw: W, fh: H, anims };
};

// ---------------- 狗狗 ----------------
P.DOG_ANIMS = { idle: { n: 4, dur: 1.2, loop: true }, walk: { n: 6, dur: 0.5, loop: true }, happy: { n: 4, dur: 0.5, loop: true }, attack: { n: 3, dur: 0.3, loop: false } };
P.DOG_FW = 56; P.DOG_FH = 44; P.DOG_FOOT = 40;
P.dogSheet = function (dog) {
  const B = D.BREEDS[dog.breed] || D.BREEDS.shiba, C = B.coats[dog.coat] || B.coats[0];
  return P.makeSheet(P.DOG_ANIMS, P.DOG_FW, P.DOG_FH, 2, (ctx, anim, t) => drawDog(ctx, B, C, anim, t, dog.breed));
};
function drawDog(ctx, B, C, anim, t, breed) {
  const TAU = Math.PI * 2, s = B.size * 0.92, L = 8 * B.leg;
  let swing = 0, bob = 0, wag = Math.sin(t * TAU) * 0.4, jump = 0, lunge = 0, mouth = 0;
  if (anim === 'walk') { swing = Math.sin(t * TAU) * 0.6; bob = -Math.abs(Math.cos(t * TAU)) * 1.2; wag = Math.sin(t * TAU * 2) * 0.5; }
  if (anim === 'happy') { jump = -Math.abs(Math.sin(t * TAU)) * 5; wag = Math.sin(t * TAU * 3) * 0.9; mouth = 1; swing = Math.sin(t * TAU) * 0.3; }
  if (anim === 'attack') { lunge = Math.sin(t * Math.PI) * 5; mouth = 1; }
  if (anim === 'idle') bob = Math.sin(t * TAU) * 0.5;
  ctx.save(); ctx.translate(26 + lunge, P.DOG_FOOT + jump); ctx.scale(s, s);
  const a = C.a, b = C.b, aD = shade(a, -35);
  const leg = (x, ang, far) => {
    ctx.save(); ctx.translate(x, -L - 2 + bob); ctx.rotate(ang);
    ctx.fillStyle = far ? shade(C.c || a, -30) : C.c || a; ctx.fillRect(-1.7, 0, 3.4, L + 2);
    ctx.fillStyle = far ? shade(b, -30) : b; ctx.fillRect(-1.9, L, 4, 2);
    ctx.restore();
  };
  leg(-8, -swing, true); leg(9, swing, true);
  // 尾巴
  ctx.save(); ctx.translate(-12, -L - 7 + bob); ctx.rotate(-0.6 + wag * 0.6);
  ctx.strokeStyle = a; ctx.lineCap = 'round';
  if (B.tail === 'curl') { ctx.lineWidth = 3.2; ctx.beginPath(); ctx.arc(-2, -4, 4, Math.PI * 0.4, Math.PI * 1.9); ctx.stroke(); ctx.strokeStyle = b; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(-2, -4, 4, Math.PI * 1.3, Math.PI * 1.8); ctx.stroke(); }
  else if (B.tail === 'long') { ctx.lineWidth = 2.8; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-6, -2, -9, -7); ctx.stroke(); }
  else { ctx.fillStyle = a; ctx.fillRect(-3, -2, 3.5, 3.5); }
  ctx.restore();
  // 身體
  ctx.fillStyle = a; A.rr(ctx, -13, -L - 11 + bob, 26, 11, 5); ctx.fill();
  ctx.fillStyle = aD; A.rr(ctx, -13, -L - 4 + bob, 26, 4, 2); ctx.fill();
  ctx.fillStyle = b; A.rr(ctx, -9, -L - 3 + bob, 18, 3.5, 1.6); ctx.fill();
  if (C.spots) { ctx.fillStyle = C.spots; [[-8, -L - 8], [-2, -L - 9.5], [4, -L - 7], [-5, -L - 5], [8, -L - 9]].forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x, y + bob, 1.4, 0, TAU); ctx.fill(); }); }
  if (C.stripe) { ctx.fillStyle = C.stripe; for (let x = -9; x < 9; x += 4) ctx.fillRect(x, -L - 10.5 + bob, 1.4, 6); }
  leg(-9, swing, false); leg(8, -swing, false);
  // 頭
  ctx.save(); ctx.translate(12, -L - 12 + bob - lunge * 0.2); ctx.rotate(anim === 'happy' ? -0.12 : 0);
  ctx.fillStyle = a; A.rr(ctx, -5, -6, 12, 11, 4); ctx.fill();
  if (B.mask) { ctx.fillStyle = b; A.rr(ctx, 1, -3, 6, 8, 2.5); ctx.fill(); }
  const sn = 5.5 * B.snout;
  ctx.fillStyle = b; A.rr(ctx, 4, -0.5, sn, 5, 2); ctx.fill();
  if (C.c) { ctx.fillStyle = C.c; ctx.fillRect(-1, 1, 3, 3); }
  ctx.fillStyle = '#1a1020'; ctx.fillRect(3 + sn, -0.4, 2, 2);                       // 鼻子
  ctx.fillRect(3, -2.4, 1.8, 2);                                                     // 眼睛
  if (mouth) { ctx.fillStyle = '#e86a7a'; ctx.fillRect(5, 3.5, 3, 3); }              // 舌頭
  ctx.fillStyle = a;
  if (B.ears === 'up') { ctx.beginPath(); ctx.moveTo(-4, -4); ctx.lineTo(-2.5, -11); ctx.lineTo(1.5, -5); ctx.fill(); ctx.fillStyle = shade(b, -10); ctx.beginPath(); ctx.moveTo(-2.8, -5); ctx.lineTo(-2.3, -9); ctx.lineTo(0, -5.4); ctx.fill(); }
  if (B.ears === 'big') { ctx.beginPath(); ctx.moveTo(-5, -3); ctx.lineTo(-3.5, -13); ctx.lineTo(2, -5); ctx.fill(); ctx.fillStyle = '#f2b8a8'; ctx.beginPath(); ctx.moveTo(-3.6, -4.4); ctx.lineTo(-3, -10.5); ctx.lineTo(0.2, -5.4); ctx.fill(); }
  if (B.ears === 'flop') { ctx.fillStyle = aD; A.rr(ctx, -4.5, -5, 4.5, 10, 2); ctx.fill(); }
  ctx.restore();
  // 項圈
  ctx.fillStyle = '#c0392b'; ctx.fillRect(9, -L - 9 + bob, 2.4, 6); ctx.fillStyle = '#f2c14e'; ctx.fillRect(9.4, -L - 3.6 + bob, 1.6, 1.6);
  ctx.restore();
}

// ---------------- 船長貓（坐著、戴船長帽）----------------
P.CAT_ANIMS = { idle: { n: 6, dur: 2.4, loop: true } };
P.CAT_FW = 36; P.CAT_FH = 40; P.CAT_FOOT = 37;
P.catSheet = () => P.makeSheet(P.CAT_ANIMS, P.CAT_FW, P.CAT_FH, 2, (ctx, anim, t) => {
  const O = '#e88a2e', OD = '#b85e18', W = '#fff6e6', TAU = Math.PI * 2, sw = Math.sin(t * TAU);
  ctx.save(); ctx.translate(17, P.CAT_FOOT);
  // 尾巴
  ctx.strokeStyle = O; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-6, -2); ctx.quadraticCurveTo(-14, -4 + sw * 2, -12 + sw * 2, -13); ctx.stroke();
  // 身體（坐姿）
  ctx.fillStyle = O; ctx.beginPath(); ctx.ellipse(-1, -8, 8, 9, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = OD; [[-5, -12], [-6, -8], [-5, -4]].forEach(([x, y]) => ctx.fillRect(x, y, 4, 1.4));
  ctx.fillStyle = W; ctx.beginPath(); ctx.ellipse(4, -7, 3.6, 6, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = W; ctx.fillRect(2, -2, 3, 2); ctx.fillRect(6, -2, 3, 2);           // 前腳
  // 頭
  ctx.save(); ctx.translate(3, -20);
  ctx.fillStyle = O; ctx.beginPath(); ctx.ellipse(0, 0, 7, 6, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-5, -3); ctx.lineTo(-4, -9); ctx.lineTo(-1, -5); ctx.fill();
  ctx.beginPath(); ctx.moveTo(2, -5); ctx.lineTo(5, -9); ctx.lineTo(6, -3); ctx.fill();
  ctx.fillStyle = W; ctx.beginPath(); ctx.ellipse(4, 2, 3.4, 2.6, 0, 0, TAU); ctx.fill();
  const blink = t > 0.8 && t < 0.95;
  ctx.fillStyle = '#2a6a2a'; ctx.fillRect(1.6, blink ? -0.6 : -1.6, 1.8, blink ? 0.6 : 2.2); ctx.fillRect(5.2, blink ? -0.6 : -1.6, 1.4, blink ? 0.6 : 2.2);
  ctx.fillStyle = '#e86a7a'; ctx.fillRect(6.4, 0.8, 1.2, 1);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 0.5; ctx.beginPath(); ctx.moveTo(6, 2); ctx.lineTo(10, 1.4); ctx.moveTo(6, 2.6); ctx.lineTo(10, 3); ctx.stroke();
  // 船長帽
  ctx.fillStyle = '#1d2b4a'; A.rr(ctx, -7, -8.4, 15, 2.6, 1); ctx.fill();
  ctx.fillStyle = '#f4f4f4'; A.rr(ctx, -5.6, -12.6, 12, 4.6, 1.6); ctx.fill();
  ctx.fillStyle = '#1d2b4a'; ctx.fillRect(4, -7.4, 6, 1.6);
  ctx.fillStyle = '#f2c14e'; ctx.fillRect(0, -11.4, 2.4, 2.4);
  ctx.restore();
  ctx.restore();
});
})();
