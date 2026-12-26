'use strict';
/* 画面いっぱいのド派手演出の係。黄金カード・銀色カード・デビルタイム・ボス登場など。
   Show.run(名前, 材料, 終わったら) … 画面を止めて見せる演出（タップでとばせる）
   Show.over(名前, 材料)          … ゲームの上に重ねて流す演出
   場面は下の SC に1つずつ書いてある。秒数を変えれば長さも変わる */

const Show = (() => {
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let cv, g, W = 390, H = 760, K = 2, on = false, last = 0, T = 0, cur = null, subs = [], parts = [], works = [], bolts = [], shards = [], lines = [], lineT = -1, shake = 0, fl = { a: 0, c: '#fff', t: -9 }, IM = {};
  const S = (n, o) => Snd.play(n, o), say = (n, p = 6) => Snd.say(n, p), spr = n => View.spr[n], cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, mixN = (a, b, u) => a + (b - a) * u;
  const out3 = u => 1 - (1 - cl(u)) ** 3, out5 = u => 1 - (1 - cl(u)) ** 5, in3 = u => cl(u) ** 3, back = u => { u = cl(u) - 1; return 1 + 2.7 * u * u * u + 1.7 * u * u; }, pulse = (t, a, k = 7) => t < a ? 0 : Math.exp(-(t - a) * k);

  /* ---- 文字（ふちどり・金属っぽいグラデーション・立体の影つき） ---- */
  const STY = {
    gold: { f: ['#fffef2', '#ffe65a', '#ffc21a', '#a85a00', '#ffb400', '#fff3a0'], s: ['#3a1400', '#fff', '#8a3b00'], d: '#7a3300' },
    silver: { f: ['#ffffff', '#e4ecff', '#b9c8ee', '#4d5c8f', '#a9b9e6', '#ffffff'], s: ['#0f1538', '#fff', '#37457c'], d: '#2a3566' },
    pink: { f: ['#fff', '#ffc2e2', '#ff7abf', '#e0217f', '#ff5fae', '#ffd8ec'], s: ['#3d0626', '#fff', '#a30d5c'], d: '#8a0a4c' },
    aqua: { f: ['#fff', '#c9f4ff', '#7fdcff', '#2b8fe0', '#6fd0ff', '#e8fbff'], s: ['#0b2350', '#fff', '#1f5fae'], d: '#17509a' },
    red: { f: ['#fff7c0', '#ffd23d', '#ff7a1a', '#d4001a', '#ff3b1f', '#ffe066'], s: ['#2a0006', '#fff', '#8a0010'], d: '#7a0010' },
    rain: { f: ['#ff5f9e', '#ffb13d', '#fff04a', '#4be38a', '#4bb8ff', '#c06bff'], s: ['#2a0a3a', '#fff', '#5a1a7a'], d: '#40105e', flat: 1 },
    white: { f: ['#fff', '#fff', '#fff', '#ffe3f1', '#fff', '#fff'], s: ['#2a0a1e', '#fff', '#d4156f'], d: '#a30d5c' },
    blue: { f: ['#dfe6ff', '#9fb0e6', '#6f80c4', '#3a4688', '#5566a8', '#aab8ea'], s: ['#0a0d26', '#cfd8ff', '#1b2350'], d: '#141a40' },
  };
  const FONT = { d: '"Dela Gothic One"', r: '"Reggae One"', p: '"Mochiy Pop One"' }, texts = new Map();
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
  function txt(str, size, sty = 'gold', font = 'd', part = 0) { // part：0=ぜんぶ、1=外のふちだけ、2=中身だけ
    const key = str + size + sty + font + part; if (texts.has(key)) return texts.get(key); const y = STY[sty], m = mk(4, 4).getContext('2d'), ff = `${size}px ${FONT[font]},"Mochiy Pop One",sans-serif`; m.font = ff; const tw = m.measureText(str).width, p = size * .24 + 4, dep = Math.round(size * .075), w = tw + p * 2, h = size * 1.12 + p * 2 + dep, c = mk(w * K, h * K), q = c.getContext('2d');
    q.scale(K, K); q.font = ff; q.textBaseline = 'middle'; q.lineJoin = 'round'; const X = p, Y = p + size * .57, st = (col, lw, oy = 0) => { q.strokeStyle = col; q.lineWidth = lw; q.strokeText(str, X, Y + oy); };
    if (part < 2) { for (let i = dep; i >= 0; i -= 2) st(y.s[0], size * .34, i); st(y.s[1], size * .21); }
    if (part !== 1) { for (let i = Math.round(dep * .7); i > 0; i -= 2) st(y.d, size * .09, i); const G = q.createLinearGradient(0, Y - size * .5, 0, Y + size * .5); [0, .3, y.flat ? .42 : .5, y.flat ? .58 : .52, .72, 1].forEach((a, i) => G.addColorStop(a, y.f[i])); st(y.s[2], size * .09); q.fillStyle = G; q.fillText(str, X, Y); }
    const o = { c, w, h, adv: tw }; texts.set(key, o); if (texts.size > 150) texts.delete(texts.keys().next().value); return o;
  }
  function at(o, x, y, r = 0, s = 1, a = 1, sx = 1) { if (a <= 0 || s <= 0) return; g.save(); g.globalAlpha *= cl(a); g.translate(x, y); if (r) g.rotate(r); g.scale(s * sx, s); g.drawImage(o.c, -o.w / 2, -o.h / 2, o.w, o.h); g.restore(); }
  function slam(o, x, y, t, { from = 3.4, d = .15, r = 0, s = 1, j = 1 } = {}) { // 遠くから飛んできてドン！
    if (t < 0) return; if (t < d) { const u = t / d; return at(o, x, y, r + (1 - u) * .22, mixN(from, 1, u * u) * s, .25 + .75 * u); } const u = t - d, w = calm ? 0 : Math.exp(-u * 9); at(o, x + j * w * rnd(-5, 5), y + j * w * rnd(-5, 5), r, s * (1 + .2 * w * Math.cos(u * 40)) * (1 + .018 * Math.sin(u * 16)));
  }
  function chars(str, size, sty, x, y, t, { gap = .07, r = 0, font = 'd', from = 3, wave = 1, ls = .97 } = {}) { // 1文字ずつドンドンドン
    const l = [...str], w = l.reduce((a, c) => a + txt(c, size, sty, font, 1).adv * ls, 0); g.save(); g.translate(x, y); g.rotate(r); for (const part of [1, 2]) { let px = -w / 2; l.forEach((c, i) => { const o = txt(c, size, sty, font, part), u = t - i * gap; slam(o, px + o.adv * ls / 2, u > .3 && !calm ? Math.sin((t - i * .09) * 7) * 3.5 * wave : 0, u, { from, d: .13, j: 0 }); px += o.adv * ls; }); } g.restore();
  }

  /* ---- 背景 ---- */
  const veil = (c, a) => { g.globalAlpha = cl(a); g.fillStyle = c; g.fillRect(-60, -60, W + 120, H + 120); g.globalAlpha = 1; };
  function fillG(c0, c1, c2) { const G = g.createRadialGradient(W / 2, H * .46, 10, W / 2, H * .46, H * .72); G.addColorStop(0, c0); G.addColorStop(.5, c1); G.addColorStop(1, c2); g.fillStyle = G; g.fillRect(-60, -60, W + 120, H + 120); }
  function rays(x, y, n, rot, col, a = 1, w = .5, R = 1100) { g.globalAlpha = cl(a); g.fillStyle = col; g.beginPath(); for (let i = 0; i < n; i++) { const q = rot + i * TAU / n, e = q + TAU / n * w; g.moveTo(x, y); g.lineTo(x + Math.cos(q) * R, y + Math.sin(q) * R); g.lineTo(x + Math.cos(e) * R, y + Math.sin(e) * R); } g.fill(); g.globalAlpha = 1; }
  function rainbow(x, y, n, rot, a, sp = 160) { g.globalAlpha = cl(a); for (let i = 0; i < n; i++) { const q = rot + i * TAU / n, e = q + TAU / n * .56; g.fillStyle = `hsl(${(i * 720 / n + T * sp) % 360},96%,62%)`; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(q) * 1100, y + Math.sin(q) * 1100); g.lineTo(x + Math.cos(e) * 1100, y + Math.sin(e) * 1100); g.fill(); } g.globalAlpha = 1; }
  function glow(x, y, r, c, a = 1) { const G = g.createRadialGradient(x, y, 0, x, y, r); G.addColorStop(0, c); G.addColorStop(.35, c + 'aa'); G.addColorStop(1, c + '00'); g.globalAlpha = cl(a); g.fillStyle = G; g.fillRect(x - r, y - r, r * 2, r * 2); g.globalAlpha = 1; }
  function speed(x, y, c, a = .85, r0 = 190, n = 62) { if (T - lineT > (calm ? 1e9 : .09) || !lines.length) { lines = Array.from({ length: n }, () => [rnd(TAU), rnd(.006, .034), rnd(.8, 1.5)]); lineT = T; } g.globalAlpha = cl(a); g.fillStyle = c; g.beginPath(); for (const [q, w, l] of lines) { const r = r0 * l; g.moveTo(x + Math.cos(q) * r * .8, y + Math.sin(q) * r * 1.25); g.lineTo(x + Math.cos(q - w) * 1000, y + Math.sin(q - w) * 1000); g.lineTo(x + Math.cos(q + w) * 1000, y + Math.sin(q + w) * 1000); } g.fill(); g.globalAlpha = 1; }
  function stripes(c, a, sp = 90, w = 34) { g.save(); g.globalAlpha = a; g.fillStyle = c; g.translate(W / 2, H / 2); g.rotate(-.5); const o = (T * sp) % (w * 2); for (let x = -900; x < 900; x += w * 2) g.fillRect(x + o, -900, w, 1800); g.restore(); }
  function tiles(n, a, sz, sp = 40) { const s = spr(n), o = (T * sp) % sz; g.globalAlpha = a; for (let j = -1; j * sz < H + sz; j++) for (let i = -1; i * sz < W + sz; i++) g.drawImage(s.c, i * sz + (j & 1 ? sz / 2 : 0) + o, j * sz + o, s.w * 2.1, s.h * 2.1); g.globalAlpha = 1; }
  const flash = (c = '#fff', a = .9) => { if (calm || T - fl.t < .34) return; fl = { a, c, t: T }; }, jolt = v => { if (!calm) shake = Math.max(shake, v); }; // 光は1秒に3回まで（目にやさしく）
  function ringAt(x, y, r, c, w, a) { if (a <= 0 || r <= 0) return; g.globalAlpha = cl(a); g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); g.globalAlpha = 1; }
  const shock = (x, y, t, c = '#fff', R = 520, d = .55) => { if (t > 0 && t < d) { const u = t / d; ringAt(x, y, R * out3(u), c, 34 * (1 - u) + 2, 1 - u); ringAt(x, y, R * .72 * out3(u), '#fff', 12 * (1 - u) + 1, 1 - u); } };
  function img(o, x, y, h, { r = 0, a = 1, ax = .5, ay = .5, sx = 1 } = {}) { if (!o || a <= 0) return; const w = h * o.width / o.height; g.save(); g.globalAlpha *= cl(a); g.translate(x, y); if (r) g.rotate(r); if (sx !== 1) g.scale(sx, 1); g.drawImage(o, -w * ax, -h * ay, w, h); g.restore(); }
  const sp1 = (n, x, y, s = 1, r = 0, a = 1, sx = 1) => { const q = spr(n); if (!q || a <= 0) return; g.save(); g.globalAlpha *= cl(a); g.translate(x, y); if (r) g.rotate(r); g.scale(s * sx, s); g.drawImage(q.c, -q.w / 2, -q.h / 2, q.w, q.h); g.restore(); };

  /* ---- 粒・花火・かみなり・かけら ---- */
  const CONF = ['#ff3f9d', '#ffd23d', '#4bb8ff', '#a56bff', '#4be38a', '#fff', '#ff8cc8'], amt = n => calm ? Math.ceil(n / 4) : n;
  const add = (n, x, y, vx, vy, o = {}) => { if (parts.length < 460) parts.push({ n, x, y, vx, vy, z: Math.random() < .05, g: 0, l: 1, s: 1, r: rnd(TAU), vr: rnd(-5, 5), f: 1.2, p: rnd(TAU), c: n === 'cf' ? pick(CONF) : 0, ...o, m: o.l || 1 }); };
  function burst(l, x, y, n, sp, o = {}) { for (let i = 0; i < amt(n); i++) { const a = o.a !== undefined ? o.a + rnd(-1, 1) * (o.w || .5) : rnd(TAU), v = sp * rnd(.25, 1); add(pick(l), x, y, Math.cos(a) * v, Math.sin(a) * v, { ...o, a: undefined, w: undefined, l: (o.l || 1.2) * rnd(.7, 1.15), s: (o.s || 1) * rnd(.6, 1.25) }); } }
  const rate = (dt, n) => { let k = amt(n) * dt; return (k | 0) + (Math.random() < k % 1 ? 1 : 0); };
  function rain(l, dt, n, o = {}) { for (let i = rate(dt, n); i--;) add(pick(l), rnd(-10, W + 10), -24, rnd(-50, 50), rnd(140, 330), { g: 160, l: 3.4, f: .3, ...o, s: (o.s || 1) * rnd(.7, 1.3) }); }
  function jet(l, x, y, dt, n, a, v, o = {}) { for (let i = rate(dt, n); i--;) { const q = a + rnd(-.24, .24), w = v * rnd(.65, 1.1); add(pick(l), x, y, Math.cos(q) * w, Math.sin(q) * w, { g: 900, l: 2, f: .25, ...o, s: (o.s || 1) * rnd(.75, 1.25) }); } }
  const COIN = ['coin0'], GOLDS = ['coin0', 'coin0', 'gstar', 'kspark', 'flash'];
  function work(x, y, c, n = 44, v = 330) { S('fwBang', { v: .5, r: rnd(.85, 1.2) }); works.push({ x, y, c, t: 0, d: 1.35, p: Array.from({ length: amt(n) }, (_, i) => { const a = i * TAU / amt(n) + rnd(-.05, .05), q = v * (i % 2 ? .62 : 1) * rnd(.9, 1.05); return [Math.cos(a) * q, Math.sin(a) * q]; }) }); }
  function rocket(dt, n) { if (Math.random() < dt * n * (calm ? .3 : 1)) work(rnd(30, W - 30), rnd(60, H * .5), pick(['#ffd23d', '#ff5fae', '#6fd0ff', '#fff', '#b98cff', '#7dffb0']), 40, rnd(230, 380)); }
  function zap(x, y, c = '#fff6b0') { const p = []; let px = x + rnd(-90, 90), n = 11; for (let i = 0; i <= n; i++) p.push([mixN(px, x, i / n) + (i && i < n ? rnd(-34, 34) : 0), mixN(-20, y, i / n)]); bolts.push({ p, t: 0, d: .34, c }); }
  function physics(dt) {
    for (const p of parts) { p.l -= dt; p.vy += p.g * dt; const q = Math.max(0, 1 - p.f * dt); p.vx *= q; p.vy *= q; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt; p.p += dt * 13; } parts = parts.filter(p => p.l > 0 && p.y < H + 60 && p.y > -300);
    for (const w of works) w.t += dt; works = works.filter(w => w.t < w.d); for (const b of bolts) b.t += dt; bolts = bolts.filter(b => b.t < b.d); for (const s of shards) { s.t += dt; s.vy += 500 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.r += s.vr * dt; } shards = shards.filter(s => s.t < 1.3);
  }
  let done = false; const mid = () => { drawWorks(); drawBolts(); drawParts(false); done = true; }; // 場面の中で呼ぶと、そこに粒と花火を描く
  function drawParts(z) { for (const p of parts) { if (z !== undefined && p.z !== z) continue; const a = cl(p.l / p.m * 3); if (p.n === 'cf') { g.save(); g.globalAlpha = a; g.translate(p.x, p.y); g.rotate(p.r); g.scale(1, Math.cos(p.p)); g.fillStyle = p.c; g.fillRect(-4.5 * p.s, -7 * p.s, 9 * p.s, 14 * p.s); g.restore(); } else if (p.n === 'coin0') sp1('coin' + ((p.p | 0) & 3), p.x, p.y, p.s * 1.35, 0, a); else sp1(p.n, p.x, p.y, p.s * 1.5, p.r, a); } }
  function drawWorks() { for (const w of works) { const u = w.t, a = cl((w.d - w.t) / .7), k = 2.4, e = q => (1 - Math.exp(-k * q)) / k; g.strokeStyle = w.c; g.lineCap = 'round'; for (const [q0, lw, al] of [[.13, 2.2, .6], [.05, 4, 1]]) { g.globalAlpha = a * al; g.lineWidth = lw; g.beginPath(); for (const [vx, vy] of w.p) { const t0 = Math.max(0, u - q0); g.moveTo(w.x + vx * e(t0), w.y + vy * e(t0) + 90 * t0 * t0); g.lineTo(w.x + vx * e(u), w.y + vy * e(u) + 90 * u * u); } g.stroke(); } if (u < .16) glow(w.x, w.y, 150, w.c.length === 7 ? w.c : '#ffffff', 1 - u / .16); } g.globalAlpha = 1; }
  function drawBolts() { for (const b of bolts) { const a = 1 - b.t / b.d; g.lineJoin = 'miter'; for (const [c, w, q] of [[b.c, 22, .35], [b.c, 10, .8], ['#fff', 4.5, 1]]) { g.globalAlpha = a * q; g.strokeStyle = c; g.lineWidth = w; g.beginPath(); b.p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); } } g.globalAlpha = 1; }
  function drawShards() { for (const s of shards) { g.save(); g.globalAlpha = cl(2.4 - s.t * 2); g.translate(s.x, s.y); g.rotate(s.r); g.scale(Math.cos(s.t * s.q), 1); g.drawImage(s.o.c, s.sx, s.sy, s.sw, s.sh, -s.w / 2, -s.h / 2, s.w, s.h); g.restore(); } }
  function smash(o, x, y, s = 1) { const nx = 5, ny = 7; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const w = o.w * s / nx, h = o.h * s / ny, dx = (i + .5) * w - o.w * s / 2, dy = (j + .5) * h - o.h * s / 2, d = Math.hypot(dx, dy) || 1, v = rnd(380, 980); shards.push({ o, x: x + dx, y: y + dy, w, h, sx: i * o.c.width / nx, sy: j * o.c.height / ny, sw: o.c.width / nx, sh: o.c.height / ny, vx: dx / d * v + rnd(-120, 120), vy: dy / d * v - 180, r: 0, vr: rnd(-12, 12), q: rnd(5, 14), t: 0 }); } }

  /* ---- カードの絵 ---- */
  const cards = {};
  function card(k) {
    if (cards[k]) return cards[k]; const w = 232, h = 324, c = mk(w * K, h * K), q = c.getContext('2d'); q.scale(K, K); const au = k === 'gold', C = { gold: ['#fffbe0', '#ffc93d', '#d98a00'], mino: ['#ffffff', '#ffb0dc', '#7fbfe8'], rin: ['#ffffff', '#ffe58a', '#e8b040'], back: ['#5a2a48', '#2a0a1e', '#120410'] }[k];
    const rr = (x, y, w, h, r) => { q.beginPath(); q.moveTo(x + r, y); q.arcTo(x + w, y, x + w, y + h, r); q.arcTo(x + w, y + h, x, y + h, r); q.arcTo(x, y + h, x, y, r); q.arcTo(x, y, x + w, y, r); q.closePath(); };
    q.save(); rr(9, 9, w - 18, h - 18, 12); const G = q.createRadialGradient(w / 2, h * .42, 10, w / 2, h * .42, h * .62); C.forEach((x, i) => G.addColorStop(i * .5, x)); q.fillStyle = G; q.fill(); q.clip(); q.fillStyle = 'rgba(255,255,255,.55)'; if (k !== 'back') for (let i = 0; i < 16; i++) { const a = i * TAU / 16; q.beginPath(); q.moveTo(w / 2, h * .42); q.lineTo(w / 2 + Math.cos(a) * 400, h * .42 + Math.sin(a) * 400); q.lineTo(w / 2 + Math.cos(a + .2) * 400, h * .42 + Math.sin(a + .2) * 400); q.fill(); }
    if (k === 'back') { q.fillStyle = 'rgba(255,140,200,.16)'; for (let i = -10; i < 20; i++) { q.save(); q.translate(i * 30, 0); q.rotate(.6); q.fillRect(0, -200, 9, 900); q.restore(); } const s = spr('dheart'); q.drawImage(s.c, w / 2 - 62, h / 2 - 62, 124, 124); }
    else { const im = IM[au ? 'duo' : k], iw = au ? w - 20 : 196, ih = iw * im.height / im.width; q.drawImage(im, w / 2 - iw / 2, au ? 20 : 14, iw, ih); const B = q.createLinearGradient(0, h - 118, 0, h); B.addColorStop(0, 'rgba(40,0,30,0)'); B.addColorStop(.5, au ? 'rgba(110,50,0,.78)' : 'rgba(30,30,80,.72)'); q.fillStyle = B; q.fillRect(0, h - 118, w, 118); }
    q.restore(); if (k !== 'back') { const a = txt(au ? '黄金カード' : k === 'mino' ? 'みのキュア' : 'りんキュア', au ? 31 : 31, au ? 'gold' : 'silver'), b = txt(au ? 'HP×3 攻撃+300' : k === 'mino' ? '今のHP×2倍' : '全ダメージ×1.5倍', k === 'rin' ? 18 : 19, au ? 'red' : k === 'mino' ? 'pink' : 'gold'); q.drawImage(a.c, w / 2 - a.w / 2, h - 84, a.w, a.h); q.drawImage(b.c, w / 2 - b.w / 2, h - 47, b.w, b.h); }
    const F = IM[k === 'back' ? 'frame' : au ? 'frameAu' : 'frameAg'], n = 15, m = 21, dx = (w - w / n) / (n - 1), sz = w / n, dy = (h - sz) / (m - 1); if (F) for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) if (i === 0 || j === 0 || i === n - 1 || j === m - 1) q.drawImage(F, 0, 0, 70, 70, i * dx, j * dy, sz + .4, sz + .4);
    return cards[k] = { c, w, h };
  }
  function flip(k, x, y, a, s = 1, r = 0) { const c = Math.cos(a), o = card(c < 0 ? 'back' : k); at(o, x, y, r, s, 1, Math.max(.03, Math.abs(c))); if (Math.abs(c) < .4 && k !== 'back') { g.globalAlpha = .55 * (1 - Math.abs(c) / .4); g.fillStyle = '#fff'; g.save(); g.translate(x, y); g.rotate(r); const w = o.w * s * Math.max(.03, Math.abs(c)); g.fillRect(-w / 2, -o.h * s / 2, w, o.h * s); g.restore(); g.globalAlpha = 1; } }
  function wings(x, y, s, f, c = 'gold') { for (const d of [-1, 1]) { g.save(); g.translate(x + d * 92 * s, y - 20 * s); g.scale(d * s, s); g.rotate(-.12 + .3 * f); const G = g.createLinearGradient(0, -120, 0, 90); (c === 'gold' ? ['#fffbe0', '#ffc93d', '#c98a1a'] : ['#ffffff', '#dfe6f7', '#8ea0d0']).forEach((q, i) => G.addColorStop(i / 2, q)); g.fillStyle = G; g.strokeStyle = c === 'gold' ? '#6b3500' : '#2a3566'; g.lineWidth = 5; g.lineJoin = 'round'; for (let i = 3; i >= 0; i--) { g.beginPath(); const L = 190 - i * 34, t = -1.02 + i * .4; g.moveTo(0, 10 + i * 9); g.quadraticCurveTo(L * .45 * Math.cos(t - .5), L * .55 * Math.sin(t - .5), L * Math.cos(t), L * Math.sin(t)); g.quadraticCurveTo(L * .7 * Math.cos(t + .34), L * .7 * Math.sin(t + .34) + 14, 0, 34 + i * 10); g.closePath(); g.fill(); g.stroke(); } g.restore(); } }

  /* ---- 数字のぐるぐる ---- */
  const roll = (a, b, u) => Math.round(mixN(a, b, out3(u)));
  function spike(x, y, R, rot, c1, c2, n = 16) { if (R <= 0) return; for (const [k, c] of [[1.14, '#ffffff'], [1.05, '#2a0a1e'], [.97, 0]]) { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = rot + i * Math.PI / n, r = R * k * (i % 2 ? .62 : i % 4 ? .86 : 1); i ? g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r * .86) : g.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r * .86); } g.closePath(); if (c) g.fillStyle = c; else { const G = g.createRadialGradient(x, y, 0, x, y, R); G.addColorStop(0, '#ffffff'); G.addColorStop(.5, c1); G.addColorStop(1, c2); g.fillStyle = G; } g.fill(); } }
  function big(str, sub, sty, x, y, t, size = 118) { const C = { pink: ['#ffd0e8', '#ff3f9d'], aqua: ['#d4f4ff', '#3f9df0'], red: ['#fff27a', '#ff6a00'], gold: ['#fff9c4', '#ffa800'] }[sty]; if (t > 0) spike(x, y, 236 * back(t / .22) * (1 + .03 * Math.sin(t * 17)), t * .5, ...C); slam(txt(str, size, sty), x, y, t, { from: 5, d: .17, r: -.07 }); if (sub) slam(txt(sub, 37, 'white'), x, y - size * .8, t - .1, { from: 2.4, r: -.07 }); }
  function cutin(k, t, dt, dir, d = 1.6) { // みのキュア／りんキュアの全画面カットイン
    const mi = k === 'mino', cx = W / 2, C = mi ? ['#ffd0e8', '#ff7ac0', '#3fa4ea'] : ['#fff3b0', '#ffd23d', '#ff7a1a']; fillG(...C); stripes('#fff', .2, 260 * dir); rays(cx, H * .45, 18, t * .9 * dir, '#fff', .45); tiles(mi ? 'g1' : 'gstar', .4, 66, 70 * dir); speed(cx, H * .42, mi ? '#ff2d8c' : '#ff7a00', .55, 215);
    const e = out5(t / .3), x = mixN(cx + dir * 520, cx, e) - dir * t * 9, z = H * 1.02 * (1 + t * .035); glow(cx, H * .36, 350, mi ? '#ff3f9d' : '#ff9100', .85); mid(); img(IM[k], x, H * 1.06, z, { ay: 1, r: dir * .03 * (1 - e) }); const L = mi ? ['g1', 'g2', 'sparkp', 'cf'] : ['gstar', 'kspark', 'spark', 'cf']; jet(L, cx - 210, H * .95, dt, 34, -1.05, 980, { s: 1.6 }); jet(L, cx + 210, H * .95, dt, 34, -2.09, 980, { s: 1.6 });
    chars(mi ? 'みの' : 'りん', 104, mi ? 'pink' : 'gold', cx - dir * 70, H * .7, t - .2, { gap: .08, r: -.09 }); chars('キュア!!', 82, mi ? 'aqua' : 'red', cx + 4, H * .845, t - .36, { gap: .07, r: -.09, ls: .9 });
  }

  /* ---- 場面 ---- */
  const cue = (t, f) => { if (cur.t >= t && !cur.q.has(t)) { cur.q.add(t); f(); } };
  const BOOM = (c = '#fff', v = 22) => { flash(c); jolt(v); };
  const SC = {
    /* 黄金カードがレベルアップに出てきた！ */
    goldIn: [3.9, (t, dt) => {
      const cx = W / 2, cy = H * .47; if (t < 1.7) {
        veil('#0d0008', t * 4); cue(.02, () => S('heart')); cue(.5, () => S('heart')); const h = pulse(t, .02) + pulse(t, .22) * .7 + pulse(t, .5) + pulse(t, .7) * .7; glow(cx, cy, 200 + 240 * h, '#ff1f3a', .2 + .6 * h); cue(.12, () => S('pikon'));
        if (t < .95) slam(txt('！？', 150, 'red', 'r'), cx, cy, t - .12, { from: .2, d: .1 });
        else { cue(.95, () => { S('thunder'); S('kyuinL'); S('roll'); say('geki'); BOOM('#ffd98a', 18); zap(cx - 90, cy + 60); zap(cx + 100, cy); zap(cx, cy + 160); }); cue(1.25, () => { zap(cx - 130, cy - 40); zap(cx + 140, cy + 90); jolt(12); }); const u = t - .95; rays(cx, cy, 20, u * 2.2, '#e8120a', 1); rays(cx, cy, 20, u * 2.2 + .165, '#ffc400', 1, .2); glow(cx, cy, 260, '#ffef9a', .75); speed(cx, cy, '#fff2a8', .8); mid(); jet(['gstar', 'flash'], cx, H + 10, dt, 50, -1.57, 900, { s: 1.4 }); slam(txt('激アツ!!', 88, 'red'), cx, cy, u, { from: 5, r: -.1 }); }
      } else {
        const u = t - 1.7; cue(1.7, () => { S('boomL'); S('fanfG'); S('glass'); BOOM('#fff', 26); burst(['cf'], cx, cy, 90, 900, { g: 500, l: 2.2 }); burst(GOLDS, cx, cy, 80, 760, { g: 420, l: 2, s: 1.3 }); }); cue(1.95, () => say('gold')); cue(2.3, () => { S('cheer'); S('coins'); });
        fillG('#fffde8', '#ffc93d', '#8a4300'); rainbow(cx, cy, 24, u * .8, .5); rays(cx, cy, 14, -u * .6, '#fffbe0', .6, .4); glow(cx, cy, 330 + 30 * Math.sin(u * 18), '#ffffff', .85); shock(cx, cy, u, '#fff6b0'); shock(cx, cy, u - .16, '#ff8cc8', 620);
        jet(COIN, 0, H, dt, 46, -1.05, 1150, { s: 1.2 }); jet(COIN, W, H, dt, 46, -2.09, 1150, { s: 1.2 }); rain(['cf', 'cf', 'gstar'], dt, 60); rocket(dt, 3.2); mid(); wings(cx, cy, .98 * back((u - .2) / .4), Math.sin(u * 9)); glow(cx, cy, 210, '#ffffff', .7); const sp = u < .8 ? (1 - out3(u / .8)) * 15 : Math.sin(u * 3) * .16; flip('gold', cx, cy + Math.sin(u * 5) * 5, sp, .98 * back(u / .3), Math.sin(u * 4) * .04);
        chars('黄金カード', 66, 'gold', cx, H * .13, u - .18, { r: -.04, ls: .95 }); chars('降臨!!', 104, 'red', cx, H * .86, u - .6, { r: -.05, gap: .1, ls: .92 });
      }
    }],
    /* 黄金カードをえらんだ！ */
    goldGet: [11.6, (t, dt, o) => {
      const cx = W / 2, cy = H * .46;
      if (t < 1.5) charge('gold', t, dt, '#ffb400', '#fff0a0');
      else if (t < 3.15) { cue(1.5, () => { bang('gold', cx, cy); say('mino', 7); }); cue(1.7, () => S('orch')); cutin('mino', t - 1.5, dt, 1); }
      else if (t < 4.8) { cue(3.15, () => { S('whoosh'); S('kyuin'); BOOM('#fff9d0', 18); parts.length = 0; say('rin', 7); }); cue(3.35, () => S('orch')); cutin('rin', t - 3.15, dt, -1); }
      else if (t < 7.3) { // ふたりそろって
        const u = t - 4.8; cue(4.8, () => { S('fanfG'); S('crash'); BOOM('#fff', 24); parts.length = 0; burst(['cf', 'gstar', 'g1'], cx, cy, 120, 980, { g: 420, l: 2.4 }); say('help', 7); }); cue(5.2, () => { S('cheer'); S('horn', { v: .5 }); }); cue(6.2, () => S('hey')); cue(6.5, () => S('hey')); cue(6.8, () => S('fuu'));
        fillG('#ffffff', '#ffd23d', '#ff5f9e'); rainbow(cx, cy, 28, u * 1.1, .72, 260); rays(cx, cy, 14, -u * .9, '#ffffff', .55, .35); glow(cx, cy, 360, '#ffffff', .8); shock(cx, cy, u, '#ffd23d', 640); rain(['cf', 'gstar', 'g1', 'coin0'], dt, 90); rocket(dt, 6); mid(); const b = back(u / .36); img(IM.duo, cx - 12, H * 1.03 + Math.abs(Math.sin(u * 8)) * -12, H * .665 * b, { ay: 1, r: Math.sin(u * 5) * .025 });
        chars('助けに', 92, 'pink', cx - 34, H * .115, u - .2, { r: -.06, gap: .08 }); chars('きたよ!!', 86, 'gold', cx + 8, H * .245, u - .46, { r: -.06, gap: .08, ls: .92 });
      } else if (t < 9.05) { const u = t - 7.3; cue(7.3, () => { S('slam'); S('jara'); BOOM('#d8ffe8', 24); parts.length = 0; burst(['g1', 'g2', 'sparkp'], cx, H * .4, 70, 800, { g: 300, l: 1.8, s: 1.4 }); say('hp3', 7); }); cue(7.6, () => S('kyuinL')); stat('#ffd6ec', '#ff5fae', '#8a0a4c', 'mino', u, dt); mid(); big('HP×3', '2人のパワーで', 'pink', cx, H * .36, u, 100); hpRoll(o.hp0, o.hp1, cx, H * .7, u - .35); }
      else { const u = t - 9.05; cue(9.05, () => { S('boomL'); S('slam'); BOOM('#fff3c0', 28); parts.length = 0; burst(GOLDS, cx, H * .42, 90, 900, { g: 300, l: 2, s: 1.4 }); say('d300', 7); }); cue(9.35, () => { S('coins'); S('kyuinL'); }); cue(10.2, () => { S('cheer'); S('chin'); }); stat('#fff6c4', '#ffb400', '#8a2a00', 'rin', u, dt); jet(COIN, 0, H, dt, 60, -1.05, 1150, { s: 1.25 }); jet(COIN, W, H, dt, 60, -2.09, 1150, { s: 1.25 }); if (Math.random() < dt * 5) zap(rnd(30, W - 30), rnd(H * .3, H * .6)); mid(); big('+300', '全てのダメージ', 'red', cx, H * .4, u, 104); chars('もう負けない!!', 42, 'white', cx, H * .72, u - .7, { gap: .05 }); }
      if (t > 11.3) veil('#fff', (t - 11.3) / .3);
    }],
    /* 銀色カードが出てきた！ */
    silverIn: [2.5, (t, dt, o) => {
      const cx = W / 2, cy = H * .47, l = o.k, u = t - .5; if (u < 0) { veil('#050816', t * 5); cue(.02, () => { S('twinkle'); S('whooshB'); }); cue(.2, () => S('pikon')); glow(cx, cy, 90 + 420 * in3(t / .5), '#cfe0ff', .3 + t); for (let i = rate(dt, 120); i--;) { const a = rnd(TAU), d = rnd(180, 330); add('flash', cx + Math.cos(a) * d, cy + Math.sin(a) * d, -Math.cos(a) * d * 2.6, -Math.sin(a) * d * 2.6, { l: .36, f: 0, s: .7 }); } return; }
      cue(.5, () => { S('fanfS'); S('glass'); BOOM('#eef4ff', 18); burst(['flash', 'kspark', 'cf'], cx, cy, 90, 820, { g: 320, l: 1.8, s: 1.1 }); }); cue(.68, () => say('silver')); cue(1.1, () => S('yay'));
      fillG('#ffffff', '#b9c9f2', '#26305e'); rays(cx, cy, 18, u * .8, '#ffffff', .7); rainbow(cx, cy, 18, -u * .6, .26); glow(cx, cy, 300, '#ffffff', .9); shock(cx, cy, u, '#cfe0ff'); rain(['flash', 'kspark', 'cf'], dt, 60, { s: .9 }); rocket(dt, 2.2); mid();
      wings(cx, cy, (l.length > 1 ? 1.25 : 1) * back((u - .15) / .35), Math.sin(u * 9), 'silver');
      l.forEach((k, i) => { const x = cx + (i - (l.length - 1) / 2) * 172, w = u - i * .12; flip(k, x, cy + Math.sin(u * 5 + i * 2) * 5, w < .65 ? (1 - out3(w / .65)) * 13 : Math.sin(u * 3 + i) * .15, (l.length > 1 ? .72 : .95) * back(w / .3), (i - (l.length - 1) / 2) * .08); });
      chars('銀色カード', 64, 'silver', cx, H * .14, u - .15, { r: -.04, ls: .95 }); chars('出現!!', 92, 'aqua', cx, H * .85, u - .5, { r: -.05, gap: .1, ls: .92 });
    }],
    /* みのキュアカードをえらんだ！ */
    minoGet: [6.3, (t, dt, o) => {
      const cx = W / 2; if (t < 1.25) charge('mino', t * 1.2, dt, '#ff7abf', '#dff6ff'); else if (t < 3.6) { cue(1.25, () => { bang('mino', cx, H * .46); say('minos', 7); }); cue(1.45, () => S('orch')); cue(2.3, () => S('yay')); cutin('mino', t - 1.25, dt, 1); }
      else { const u = t - 3.6; cue(3.6, () => { S('boomL'); S('slam'); S('jara'); BOOM('#ffe6f4', 26); parts.length = 0; burst(['g1', 'g2', 'g3', 'sparkp', 'cf'], cx, H * .38, 100, 860, { g: 300, l: 2, s: 1.4 }); say('hp2', 7); }); cue(3.9, () => S('kyuinL')); cue(4.6, () => { S('cheer'); S('milk', { v: 1 }); }); stat('#fff', '#ff8cc8', '#2b7fc8', 'mino', u, dt); jet(['g1', 'g2', 'milk'], 0, H, dt, 34, -1.05, 1000, { s: 1.3 }); jet(['g1', 'g2', 'milk'], W, H, dt, 34, -2.09, 1000, { s: 1.3 }); rocket(dt, 3); mid(); big('HP×2', '今のHPが', 'pink', cx, H * .37, u, 100); hpRoll(o.hp0, o.hp1, cx, H * .7, u - .3); }
      if (t > 6) veil('#fff', (t - 6) / .3);
    }],
    /* りんキュアカードをえらんだ！ */
    rinGet: [6.5, (t, dt) => {
      const cx = W / 2; if (t < 1.25) charge('rin', t * 1.2, dt, '#ffc93d', '#ffffff'); else if (t < 3.6) { cue(1.25, () => { bang('rin', cx, H * .46); say('rins', 7); }); cue(1.45, () => S('orch')); cue(2.4, () => S('yay')); cutin('rin', t - 1.25, dt, -1); }
      else { const u = t - 3.6; cue(3.6, () => { S('boomL'); S('slam'); S('thunder', { v: .6 }); BOOM('#fff3c0', 28); parts.length = 0; burst(['gstar', 'kspark', 'flash', 'cf'], cx, H * .4, 100, 900, { g: 300, l: 2, s: 1.4 }); say('d15', 7); }); cue(3.9, () => S('kyuinL')); cue(4.8, () => S('cheer')); stat('#fff', '#ffd23d', '#c84a00', 'rin', u, dt); if (Math.random() < dt * 6) zap(rnd(30, W - 30), rnd(H * .3, H * .7)); jet(['gstar', 'kspark'], 0, H, dt, 40, -1.05, 1050, { s: 1.5 }); jet(['gstar', 'kspark'], W, H, dt, 40, -2.09, 1050, { s: 1.5 }); mid(); big('×1.5', '全てのダメージ', 'red', cx, H * .39, u, 116); gauge(cx, H * .7, u - .3); }
      if (t > 6.2) veil('#fff', (t - 6.2) / .3);
    }],
    /* デビルタイム */
    devil: [2.5, (t, dt, o) => {
      const cx = W / 2, cy = H * .45; if (t < .42) { veil('#10000c', t * 6); cue(.01, () => { S('heart'); S('evil'); }); glow(cx, cy, 120 + 300 * pulse(t, .02, 5), o.c, .8); speed(cx, cy, '#ff2d8c', t * 1.6, 120); return; }
      const u = t - .42; cue(.42, () => { S('boomL'); S('crash'); BOOM(o.c, 22); say('fever'); burst(['bat0', 'bat1', 'g1'], cx, cy, 60, 900, { l: 1.6, s: 1.1, g: -60 }); }); cue(1, () => S('cheer')); cue(1.72, () => say('nm' + o.i, 6));
      fillG('#ffffff', o.c, '#22001a'); rays(cx, cy, 16, u * 1.4, '#14000e', .5); rainbow(cx, cy, 16, -u, .3, 300); speed(cx, cy, '#fff', .5); jet(['bat0', 'bat2'], -20, H * .8, dt, 26, -.6, 900, { g: -200, vr: 0, r: 0, s: 1 }); jet(['g1', 'sparkp', 'note'], cx, H + 20, dt, 70, -1.57, 1050, { s: 1.4 }); if (Math.random() < dt * 5) zap(rnd(20, W - 20), rnd(H * .4, H * .7), '#ffb0e0');
      mid(); const e = out5(u / .3); img(o.im, mixN(cx + 480, cx, e) - u * 12, H * 1.03, H * .84 * (1 + u * .03), { ay: 1 }); chars('デビルタイム!!', 60, 'pink', cx, H * .795, u - .18, { r: -.06, gap: .06, ls: .86 }); slam(txt('8秒間むてき！', 38, 'gold'), cx, H * .905, u - .75, { r: -.06 }); const z = q => Math.min(36, 300 / q.length); slam(txt(o.w[0], z(o.w[0]), 'white', 'p'), cx - 50, H * .075, u - .35, { from: 2, r: -.06 }); slam(txt(o.w[1], z(o.w[1]), 'white', 'p'), cx + 34, H * .145, u - .5, { from: 2, r: -.06 });
    }],
    /* ボス登場 */
    boss: [2.15, (t, dt, o) => {
      const cx = W / 2, cy = H * .43; cue(.01, () => { S('holy'); S('whooshB'); }); cue(.36, () => say('n' + o.i, 6)); cue(.62, () => { S('boomL'); S('gong'); BOOM('#fffbe0', 24); burst(['feather', 'gstar', 'flash'], cx, cy, 80, 760, { g: 160, l: 1.8, s: 1.4 }); });
      if (t < .62) { veil('#14042a', t * 6); const G = g.createLinearGradient(0, 0, 0, H); G.addColorStop(0, '#fff6c8'); G.addColorStop(1, '#fff6c800'); g.globalAlpha = cl(t * 2.4) * .8; g.fillStyle = G; const w = 40 + t * 190; g.beginPath(); g.moveTo(cx - w * .5, -10); g.lineTo(cx + w * .5, -10); g.lineTo(cx + w * 1.5, H); g.lineTo(cx - w * 1.5, H); g.fill(); g.globalAlpha = 1; }
      else { fillG('#ffffff', '#ffe49a', '#7a3fc0'); rays(cx, cy, 18, t * .9, '#ffffff', .55); rays(cx, cy, 9, -t * .7, '#ff9ad4', .35, .3); glow(cx, cy, 300, '#ffffff', .9); }
      rain(['feather'], dt, 30, { g: 10, s: 1.5 }); mid(); const u = cl(t / .62), y = mixN(-160, cy, in3(u)), s = 1.95 * (1 + .3 * pulse(t, .62, 6) * Math.cos((t - .62) * 30)); sp1(o.s + ((T * 6 | 0) & 1), cx, y + Math.sin(t * 5) * 6, s); shock(cx, cy, t - .62, '#ffe48a', 560);
      chars(o.n, o.n.length > 5 ? 58 : 68, 'gold', cx, H * .72, t - .7, { gap: .06, ls: .95 }); chars('登場!!', 66, 'red', cx, H * .84, t - 1.05, { gap: .08, ls: .92 }); if (t > 1.95) veil('#fff', (t - 1.95) / .2 * .8);
    }],
    /* ゲームスタート */
    go: [1.9, (t, dt, o) => {
      const cx = W / 2; cue(.01, () => { S('whoosh'); S('horn', { v: .55 }); S('crash'); BOOM(o.c, 14); say('go', 6); }); cue(.5, () => S('cheer')); fillG('#ffffff', o.c, '#22001a'); stripes('#fff', .16, 240); rays(cx, H * .45, 16, t, '#fff', .4); speed(cx, H * .42, '#fff', .6); jet(['cf'], 0, H, dt, 70, -1.05, 1100); jet(['cf'], W, H, dt, 70, -2.09, 1100); jet(['g1', 'note', 'sparkp'], cx, H + 10, dt, 40, -1.57, 1000, { s: 1.4 });
      mid(); const e = out5(t / .28); img(o.im, mixN(cx - 480, cx, e), H * 1.04, H * .84 * (1 + t * .04), { ay: 1 }); chars('LIVE', 92, 'pink', cx - 34, H * .775, t - .16, { r: -.07, gap: .06 }); chars('START!!', 74, 'gold', cx + 6, H * .9, t - .36, { r: -.07, gap: .05, ls: .92 }); if (t > 1.7) veil('#fff', (t - 1.7) / .2);
    }],
    /* ランキングに名前がのった！ 1位だけは特別に長くて金ピカ */
    rankin: [5.2, (t, dt, o) => {
      const cx = W / 2, cy = H * .37, top = o.n === 1, z = o.n > 99 ? 104 : 136, u = t - 1.22;
      if (u < 0) { // ドラムロールで数字がぐるぐる
        cue(.01, () => { S('roll'); S('whooshB'); say('rkh', 6); }); veil('#12000c', t * 7); rays(cx, cy, 14, t * 3.4, '#ff3f9d', .5); rays(cx, cy, 9, -t * 4.6, '#ffd23d', .3, .25); glow(cx, cy, 150 + 90 * Math.abs(Math.sin(t * 19)), '#ff8cc8', .8);
        for (let i = rate(dt, 130); i--;) { const a = rnd(TAU), d = rnd(230, 460); add(pick(['flash', 'gstar']), cx + Math.cos(a) * d, cy + Math.sin(a) * d, -Math.cos(a) * d * 2.2, -Math.sin(a) * d * 2.2, { l: .42, f: 0, s: .9 }); } mid(); const j = calm ? 0 : 3 + t * 6, q = 1 + ((T * 24 | 0) * 37 % 98); at(txt('あなたの順位は…', 33, 'white', 'p'), cx, H * .13, -.04, back(t / .25)); at(txt(q + '位', z, 'white'), cx + rnd(-j, j), cy + rnd(-j, j), -.05, 1 + t * .12); return;
      }
      cue(1.22, () => { S('boomL'); S('slam'); S(top ? 'fanfG' : 'fanfR'); if (top) S('thunder', { v: .7 }); BOOM('#fff', 28); parts.length = 0; burst(['cf', 'cf', 'gstar', 'g1'], cx, cy, 130, 1000, { g: 420, l: 2.4, s: 1.2 }); say(top ? 'rk1' : 'rki', 7); }); cue(1.75, () => S('cheer')); cue(2.3, () => { S('clap'); S('coins'); }); cue(3, () => S('hey')); cue(3.3, () => S('hey')); cue(3.6, () => S('horn', { v: .5 }));
      if (top) { fillG('#fffde8', '#ffc93d', '#b8480a'); rainbow(cx, cy, 26, u * .9, .55, 240); } else { fillG('#ffffff', o.c || '#ff5fae', '#3a0830'); rainbow(cx, cy, 20, u * .7, .28, 200); } rays(cx, cy, 16, -u * .8, '#fff', .55, .4); speed(cx, cy, '#fff', .5, 235); glow(cx, cy, 300, '#ffffff', .75); shock(cx, cy, u, top ? '#ffd23d' : '#ff8cc8', 660); shock(cx, cy, u - .16, '#fff', 720);
      const L = top ? COIN.concat('gstar', 'cf') : ['cf', 'g1', 'gstar']; jet(L, 0, H, dt, 48, -1.05, 1120, { s: 1.2 }); jet(L, W, H, dt, 48, -2.09, 1120, { s: 1.2 }); rain(['cf'], dt, 46); rocket(dt, top ? 5.5 : 3); if (top && Math.random() < dt * 3) zap(rnd(20, W - 20), rnd(H * .3, H * .6)); mid();
      const e = back((u - .12) / .4); img(o.im, cx, H * 1.03 + (1 - e) * H * .5, H * .56, { ay: 1 }); big(o.n + '位', '', top ? 'gold' : 'pink', cx, cy - H * .06, u, z); chars('ランクイン!!', 62, top ? 'red' : 'gold', cx, H * .1, u - .22, { r: -.05, gap: .06, ls: .9 });
      const n = [...o.name].length, f = Math.min(46, 330 / Math.max(4, n)); slam(txt(o.name, f, 'white', 'p'), cx, H * .83, u - .5, { from: 2.4, r: -.04 }); slam(txt(o.s, 50, top ? 'gold' : 'aqua'), cx, H * .92, u - .68, { from: 2.2, r: -.04 }); if (t > 4.95) veil('#fff', (t - 4.95) / .25);
    }],
  };
  function charge(k, t, dt, c1, c2) { // カードがぐるぐる回って光をためる
    const cx = W / 2, cy = H * .46, u = cl(t / 1.5); cue(.01, () => { S('spin'); S('rumble'); }); cue(.12, () => S('riser', { r: 1.05 })); veil('#0a0010', .5 + t * 3); glow(cx, cy, 120 + 420 * u * u, c1, .5 + .5 * u); rays(cx, cy, 14, t * 3, c1, u * .7); rays(cx, cy, 9, -t * 4, c2, in3(u), .25); speed(cx, cy, c2, u * .6, 170);
    for (let i = rate(dt, 150); i--;) { const a = rnd(TAU), d = rnd(230, 460); add(pick(['flash', 'gstar']), cx + Math.cos(a) * d, cy + Math.sin(a) * d, -Math.cos(a) * d * 2.2, -Math.sin(a) * d * 2.2, { l: .42, f: 0, s: .9 }); } mid(); const j = calm ? 0 : u * 7; flip(k, cx + rnd(-j, j), cy + rnd(-j, j), 2 * t + 13 * u * u * u, mixN(.8, 1.12, u)); glow(cx, cy, 260 * in3(u), '#ffffff', in3(u)); jolt(u * 8);
  }
  function bang(k, x, y) { S('boomL'); S('glass'); S('kyuin'); BOOM('#fff', 28); parts.length = 0; smash(card(k), x, y, 1.1); burst(['cf', 'gstar', 'flash'], x, y, 70, 1000, { g: 400, l: 1.6, s: 1.2 }); }
  function stat(c0, c1, c2, k, u, dt) { const cx = W / 2; fillG(c0, c1, c2); rays(cx, H * .4, 18, u * 1.1, '#fff', .5); rainbow(cx, H * .4, 18, -u * .8, .3, 240); speed(cx, H * .4, '#fff', .55, 230); img(IM[k], k === 'mino' ? W * .86 : W * .14, H * 1.12, H * .66, { ay: 1, a: .5 }); rain(['cf', 'gstar'], dt, 46); }
  function hpRoll(a, b, x, y, t) { if (t < 0) return; const u = cl(t / .9), v = roll(a, b, u); g.save(); g.translate(x, y); g.scale(back(t / .2), back(t / .2)); g.fillStyle = '#1c0a16'; g.fillRect(-152, 34, 304, 30); g.fillStyle = '#fff'; g.fillRect(-148, 38, 296, 22); g.fillStyle = '#5a3048'; g.fillRect(-146, 40, 292, 18); const G = g.createLinearGradient(-146, 0, 146, 0); ['#ff3f9d', '#ff9fd2', '#8fe0ff'].forEach((c, i) => G.addColorStop(i / 2, c)); g.fillStyle = G; const w = 292 * mixN(a / b, 1, out3(u)); g.fillRect(-146, 40, w, 18); g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(-146, 42, w, 5); g.restore(); at(txt(`HP ${v}`, 54, 'white'), x, y - 4, 0, back(t / .2) * (u < 1 ? 1 + .05 * Math.sin(t * 60) : 1)); }
  function gauge(x, y, t) { if (t < 0) return; const u = out3(t / .8); g.save(); g.translate(x, y); g.scale(back(t / .2), 1); g.fillStyle = '#2a0a00'; g.fillRect(-156, -20, 312, 40); g.fillStyle = '#fff'; g.fillRect(-151, -15, 302, 30); const n = 15; for (let i = 0; i < n; i++) { g.fillStyle = i < n * u * 1.02 ? `hsl(${50 - i * 3.6},100%,${54 + 8 * Math.sin(t * 20 - i)}%)` : '#6a4a3a'; g.fillRect(-148 + i * 19.8, -12, 17, 24); } g.restore(); slam(txt(u > .98 ? '限界突破!!' : '攻撃力UP中…', 38, u > .98 ? 'red' : 'white'), x, y + 54, t - (u > .98 ? .8 : 0), { from: 1.8 }); }

  /* ---- ゲームの上に重ねる演出 ---- */
  const OV = {
    lvup: [1.5, (t, dt, o) => { if (!o.i) { o.i = 1; for (const [x, a] of [[-6, -1.05], [W + 6, -2.09]]) burst(['cf', 'cf', 'g1', 'gstar'], x, H * .5, 24, 900, { a, w: .3, g: 900, l: 1.2, f: .8 }); } shock(W / 2, H * .2, t, '#ff8cc8', 460); }],
    sparkle: [1e9, (t, dt, o) => { rain(o.au ? ['coin0', 'gstar', 'cf'] : ['flash', 'kspark', 'cf'], dt, 9, { s: .8 }); }],
    down: [2.6, (t, dt, o) => { if (!o.i) { o.i = 1; BOOM('#fff', 0); burst(['cf', 'g1', 'feather'], W / 2, H * .42, 90, 900, { g: 420, l: 2.2, s: 1.2 }); } rocket(dt, 5 * (t < 1.7)); shock(W / 2, H * .45, t, '#ff8cc8', 640); const a = cl((2.6 - t) / .3); g.globalAlpha = a; chars('堕とした!!', 74, 'pink', W / 2, H * .3, t - .15, { r: -.05, ls: .92 }); g.globalAlpha = 1; }],
    gaan: [1.75, (t, dt, o) => { // ゲームオーバーはマンガっぽく「ガーン」
      veil('#0a1030', Math.min(.55, t * 2)); g.globalAlpha = Math.min(.8, t * 3); g.strokeStyle = '#aab8ff'; g.lineWidth = 3; g.beginPath(); for (let i = 0; i < 26; i++) { const x = i * 16 + 4; g.moveTo(x, -10); g.lineTo(x, H * (.16 + .2 * hashN(i))); } g.stroke(); g.globalAlpha = 1; chars('ガーン!!', 92, 'blue', W / 2, H * .3, t - .3, { font: 'r', gap: .1, r: -.05, ls: .9 }); if (t > .9) { const x = mixN(-60, W + 80, (t - .9) / .85); sp1('bat' + ((T * 9 | 0) % 3), x, H * .14 + Math.sin(t * 9) * 8, 1.3); slam(txt('カァ〜', 26, 'blue', 'r'), x - 62, H * .14, t - .95, { from: 1.4 }); } }],
    record: [6.5, (t, dt, o) => { if (!o.i) { o.i = 1; BOOM('#fff', 0); } if (t < 4.5 && Math.random() < dt * 3.2) work(rnd(30, W - 30), rnd(50, H * .3), pick(['#ffd23d', '#ff5fae', '#6fd0ff', '#fff', '#b98cff']), 36, rnd(170, 240)); rain(['cf'], dt, t < 4 ? 26 : 0); }],
    bats: [.9, (t, dt, o) => { const y = mixN(H + 260, -420, t / .9); g.fillStyle = '#170a13'; for (let i = 0; i < 44; i++) { const x = (i * 97 % 430) - 20, q = y + (i * 53 % 330); sp1('bat' + ((T * 16 + i | 0) % 3), x + Math.sin(t * 9 + i) * 12, q, 1.7 + (i % 4) * .5, 0, 1); } }],
    arrive: [1.1, (t, dt, o) => { if (!o.i) { o.i = 1; BOOM('#fff7d0', 0); burst(o.l || GOLDS, W / 2, H * .52, 90, 900, { g: 200, l: 1.5, s: 1.3 }); } for (let i = 0; i < 3; i++) shock(W / 2, H * .52, t - i * .12, ['#fff', '#ffd23d', '#ff8cc8'][i], 760, .6); }],
  };
  /* 文字は作るのに少し時間がかかるので、出番の前の暗い時間に少しずつ用意しておく */
  const WARM = { rankin: [['あなたの順位は…', 33, 'white', 'p'], ['ランクイン!!', 62, 'gold', 'd', 1]], goldIn: [['激アツ!!', 88, 'red'], ['黄金カード', 66, 'gold', 'd', 1], ['降臨!!', 104, 'red', 'd', 1]], silverIn: [['銀色カード', 64, 'silver', 'd', 1], ['出現!!', 92, 'aqua', 'd', 1]], goldGet: [['みの', 104, 'pink', 'd', 1], ['キュア!!', 82, 'aqua', 'd', 1], ['りん', 104, 'gold', 'd', 1], ['キュア!!', 82, 'red', 'd', 1], ['助けに', 92, 'pink', 'd', 1], ['きたよ!!', 86, 'gold', 'd', 1]], minoGet: [['みの', 104, 'pink', 'd', 1], ['キュア!!', 82, 'aqua', 'd', 1], ['HP×2', 100, 'pink']], rinGet: [['りん', 104, 'gold', 'd', 1], ['キュア!!', 82, 'red', 'd', 1], ['×1.5', 116, 'red']], boss: [['登場!!', 66, 'red', 'd', 1]] };
  let queue = []; const warm = n => { queue = []; for (const [s, z, y, f = 'd', c] of WARM[n] || []) if (c) for (const q of new Set(s)) queue.push([q, z, y, f, 1], [q, z, y, f, 2]); else queue.push([s, z, y, f, 0]); };
  const hashN = i => (Math.sin(i * 127.1) * 43758.5 % 1 + 1) % 1;

  /* ---- 進める ---- */
  function frame(now) {
    if (!on) return; requestAnimationFrame(frame); const dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now; tick(dt);
  }
  function tick(dt) {
    T += dt; for (let i = 0; i < 2 && queue.length; i++) txt(...queue.shift()); shake = Math.max(0, shake - dt * 42); physics(dt); g.setTransform(K, 0, 0, K, 0, 0); g.clearRect(0, 0, W, H); g.save(); if (shake > .3) g.translate(rnd(-shake, shake), rnd(-shake, shake));
    if (cur) { const c = cur; c.t += dt; if (c.t >= c.d) { g.restore(); return end(); } done = false; SC[c.n][1](c.t, dt, c.o); g.globalAlpha = 1; }
    for (const s of subs) { s.t += dt; if (s.t < s.d) OV[s.n][1](s.t, dt, s.o); g.globalAlpha = 1; } subs = subs.filter(s => s.t < s.d);
    if (cur && done) drawParts(true); else { drawWorks(); drawBolts(); drawParts(); } drawShards(); g.restore(); if (fl.a > 0) { veil(fl.c, fl.a); fl.a -= dt * 3.2; }
    if (!cur && !subs.length && !parts.length && !works.length && !shards.length && fl.a <= 0) sleep();
  }
  function wake() { if (on) return; on = true; cv.style.display = 'block'; last = performance.now(); requestAnimationFrame(frame); }
  function sleep() { on = false; cv.style.display = 'none'; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); }
  function end(skip) { const c = cur; if (!c) return; cur = null; cv.style.pointerEvents = 'none'; shake = 0; if (skip) { Snd.hush(); parts.length = works.length = shards.length = bolts.length = 0; fl.a = 0; } parts.forEach(p => { p.l = Math.min(p.l, .7); }); c.done && c.done(); }
  return {
    init(canvas, images) { cv = canvas; g = cv.getContext('2d'); IM = images; cv.addEventListener('pointerdown', e => { e.preventDefault(); if (cur && cur.t > .45) end(true); }); },
    size(w, h, k) { W = w; H = h; if (Math.abs(K - k) > .01) { texts.clear(); for (const c in cards) delete cards[c]; } K = k; cv.width = Math.round(w * k); cv.height = Math.round(h * k); },
    run(n, o, done) { subs = []; parts = []; works = []; shards = []; bolts = []; warm(n); cur = { n, o: o || {}, t: 0, d: SC[n][0], q: new Set(), done }; cv.style.pointerEvents = 'auto'; wake(); },
    over(n, o) { subs.push({ n, o: { ...o }, t: o && o.from || 0, d: OV[n][0] }); wake(); }, clear() { subs = []; if (!cur) { parts = []; works = []; } },
    bake() { ['back', 'gold', 'mino', 'rin'].forEach((k, i) => setTimeout(() => card(k), i * 120)); }, tick, get cur() { return cur; }, get on() { return on; }, set manual(v) { if (v) on = false; }, txt, get count() { return parts.length; },
  };
})();
