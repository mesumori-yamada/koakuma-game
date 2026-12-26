'use strict';
/* ゲーム画面（canvas）を描く係。sim.js の状態を読むだけで、ルールは変えない */

const View = (() => {
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const FLAP = [0, 1, 2, 1], PLUM = '#4a1038';
  let cv, ctx, atlas, floorImg, floorC, pat, W = 390, H = 760, K = 1, T = 0, fa = 1, faTo = 1, shake = 0, red = 0, sim = null, S = null, OX = 195, OY = 380;
  const spr = {}, tints = {}, texts = new Map();
  let parts = [], falls = [], rings = [], bites = [], tails = [], nums = [], says = [], stamps = [], pops = [], trail = [], order = [], booms = [], shouts = [], combo = { n: 0, t: 9, tier: 0 }, tierT = 9, gfx = 1; // gfx：重いスマホでは粒の量をへらす

  /* ---- 画像の準備 ---- */
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
  function bake() { // 表示する大きさに合わせて縮小しておく（描くのが速くなる）
    for (const n in ATLAS) {
      const [x, y, w, h, cw, ch, ay] = ATLAS[n], c = mk(cw * K, ch * K), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(atlas, x, y, w, h, 0, 0, c.width, c.height);
      spr[n] = { c, w: cw, h: ch, ax: cw / 2, ay: ch * ay };
    }
    for (const k in tints) delete tints[k]; texts.clear(); shoutQ.clear(); digits();
    const px = Math.round(256 * K); floorC = mk(px, px); const g = floorC.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(floorImg, 0, 0, px, px); pat = ctx.createPattern(floorC, 'repeat');
    const mkGlow = (n, col, r) => { const c = mk(r * 2 * K, r * 2 * K), g = c.getContext('2d'), q = g.createRadialGradient(r * K, r * K, 0, r * K, r * K, r * K); q.addColorStop(0, col + 'cc'); q.addColorStop(.45, col + '55'); q.addColorStop(1, col + '00'); g.fillStyle = q; g.fillRect(0, 0, c.width, c.height); spr[n] = { c, w: r * 2, h: r * 2, ax: r, ay: r }; };
    mkGlow('glowP', '#ff5fae', 70); mkGlow('glowG', '#ffd45e', 40); mkGlow('glowW', '#ffffff', 40);
    const k2 = K * .6, beam = (n, col) => { const w = 210, h = 700, c = mk(w * k2, h * k2), q = c.getContext('2d'); q.scale(k2, k2); for (const [a, e] of [['30', 1], ['40', .7], ['50', .42]]) { const G = q.createLinearGradient(0, 0, 0, h); G.addColorStop(0, col + a); G.addColorStop(.55, col + '1c'); G.addColorStop(1, col + '00'); q.fillStyle = G; q.beginPath(); q.moveTo(w / 2 - 7 * e, 0); q.lineTo(w / 2 + 7 * e, 0); q.lineTo(w / 2 + w / 2 * e, h); q.lineTo(w / 2 - w / 2 * e, h); q.fill(); } spr[n] = { c, w, h, ax: w / 2, ay: 0 }; };
    beam('beamP', '#ff6db8'); beam('beamV', '#b07bff'); beam('beamA', '#6fd0ff'); beam('beamG', '#ffd45e');
    const aura = (n, col, r, m) => { const c = mk(r * 2 * k2, r * 2 * k2), q = c.getContext('2d'); q.scale(k2, k2); q.translate(r, r); const G = q.createRadialGradient(0, 0, r * .12, 0, 0, r); G.addColorStop(0, col + 'e0'); G.addColorStop(.6, col + '70'); G.addColorStop(1, col + '00'); q.fillStyle = G; q.beginPath(); for (let i = 0; i < m; i++) { const a = i * TAU / m, e = a + TAU / m * .5; q.moveTo(0, 0); q.lineTo(Math.cos(a) * r, Math.sin(a) * r); q.lineTo(Math.cos(e) * r, Math.sin(e) * r); } q.fill(); spr[n] = { c, w: r * 2, h: r * 2, ax: r, ay: r }; };
    aura('rayG', '#ffd23d', 118, 14); aura('rayP', '#ff7abf', 96, 12); aura('rayW', '#ffffff', 70, 10);
    { const r = 62, c = mk(r * 2 * K, r * 2 * K), q = c.getContext('2d'); q.scale(K, K); q.translate(r, r); q.strokeStyle = '#2a0a1e'; q.lineJoin = 'round'; for (let i = 0; i < 11; i++) { let a = i * TAU / 11 + rnd(-.1, .1), d = 12; q.lineWidth = rnd(2.4, 5); q.beginPath(); q.moveTo(Math.cos(a) * d, Math.sin(a) * d); while (d < r * rnd(.7, 1)) { d += rnd(9, 16); a += rnd(-.22, .22); q.lineTo(Math.cos(a) * d, Math.sin(a) * d); } q.stroke(); } spr.crack = { c, w: r * 2, h: r * 2, ax: r, ay: r }; }
    const sh = mk(44 * K, 16 * K), q = sh.getContext('2d'); q.fillStyle = 'rgba(12,0,10,.42)'; q.beginPath(); q.ellipse(sh.width / 2, sh.height / 2, sh.width / 2, sh.height / 2, 0, 0, TAU); q.fill(); spr.shadow = { c: sh, w: 44, h: 16, ax: 22, ay: 8 };
  }
  function tint(n, col, a) {
    const k = n + col; if (tints[k]) return tints[k]; const s = spr[n], c = mk(s.c.width, s.c.height), g = c.getContext('2d'); g.drawImage(s.c, 0, 0); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = a; g.fillStyle = col; g.fillRect(0, 0, c.width, c.height);
    return tints[k] = { c, w: s.w, h: s.h, ax: s.ax, ay: s.ay };
  }
  function blit(q, x, y, r = 0, s = 1, sx = 1, a = 1, sy = 1) {
    if (a <= 0) return; if (a < 1) ctx.globalAlpha = a;
    if (r || s !== 1 || sx !== 1 || sy !== 1) { const c = Math.cos(r) * s * K, d = Math.sin(r) * s * K; ctx.setTransform(c * sx, d * sx, -d * sy, c * sy, x * K, y * K); ctx.drawImage(q.c, -q.ax, -q.ay, q.w, q.h); ctx.setTransform(K, 0, 0, K, 0, 0); }
    else ctx.drawImage(q.c, x - q.ax, y - q.ay, q.w, q.h);
    if (a < 1) ctx.globalAlpha = 1;
  }
  const put = (n, ...a) => blit(spr[n], ...a);

  /* ---- 文字 ---- */
  function words(str, { size = 15, fill = '#fff', line = PLUM, lw = 5, font = 'Mochiy Pop One', bubble = false } = {}) {
    const key = [str, size, fill, line, font, bubble].join('|'); if (texts.has(key)) return texts.get(key);
    const m = mk(4, 4).getContext('2d'); m.font = `${size}px "${font}",sans-serif`; const tw = m.measureText(str).width, pw = bubble ? 12 : lw, ph = bubble ? 8 : lw, w = tw + pw * 2 + 4, h = size * 1.25 + ph * 2 + (bubble ? 9 : 0), c = mk(w * K, h * K), g = c.getContext('2d'); g.scale(K, K); g.font = m.font; g.textBaseline = 'middle'; g.lineJoin = 'round'; const ty = ph + size * .64;
    if (bubble) {
      const bh = h - 11, r = Math.min(13, bh / 2); g.beginPath(); g.moveTo(2 + r, 2); g.arcTo(w - 2, 2, w - 2, bh, r); g.arcTo(w - 2, bh, 2, bh, r); g.lineTo(w / 2 + 9, bh); g.lineTo(w / 2 - 1, bh + 9); g.lineTo(w / 2 - 5, bh); g.arcTo(2, bh, 2, 2, r); g.arcTo(2, 2, w - 2, 2, r); g.closePath(); g.fillStyle = bubble === 'devil' ? '#2a0a1e' : '#fff'; g.fill(); g.lineWidth = 2.6; g.strokeStyle = bubble === 'devil' ? '#ff8cc8' : PLUM; g.stroke(); g.fillStyle = bubble === 'devil' ? '#ffd3ea' : PLUM; g.fillText(str, pw + 2, ty);
    } else { if (lw) { g.strokeStyle = line; g.lineWidth = lw; g.strokeText(str, pw + 2, ty); } g.fillStyle = fill; g.fillText(str, pw + 2, ty); }
    const o = { c, w, h, ax: w / 2, ay: bubble ? h : h / 2 }; texts.set(key, o); return o;
  }
  let dg = {};
  function digits() { dg = {}; for (const [k, o] of Object.entries({ n: { size: 13, fill: '#fff', lw: 3.4 }, c: { size: 19, fill: '#fff27a', line: '#c2186f', lw: 4.5 }, g: { size: 14, fill: '#fff3a8', line: '#a85a00', lw: 3.8 }, h: { size: 14, fill: '#a9ffcf', line: '#0f5a3c', lw: 3.6 }, r: { size: 17, fill: '#ff9db4', line: '#7a0025', lw: 4.4 } })) dg[k] = [...'0123456789+'].map(d => words(d, o)); }
  function number(v, x, y, k) { if (nums.length > 44) nums.shift(); nums.push({ s: String(v), x: x + rnd(-7, 7), y, t: 0, d: k === 'c' ? .75 : .55, k }); }

  const shoutQ = new Map(), TIER = ['white', 'pink', 'aqua', 'gold', 'red', 'rain'];
  function stxt(str, size, sty, font) { const k = str + size + sty + font; let o = shoutQ.get(k); if (!o) { const q = Show.txt(str, size, sty, font); o = { c: q.c, w: q.w, h: q.h, ax: q.w / 2, ay: q.h / 2, adv: q.adv }; shoutQ.set(k, o); } return o; }
  function shout(str, x, y, sty = 'red', size = 30, star = 'burstY', p = 1) { // ドカーン!! などの文字
    if (shouts.length > 5 || Math.random() > p || shouts.some(q => q.str === str && q.t < .3)) return; shouts.push({ str, q: stxt(str, size, sty, 'r'), x: x + rnd(-16, 16), y: y - rnd(14, 34), t: 0, d: .72, r: rnd(-.24, .24), star, z: size / 30 });
  }

  /* ---- 粒 ---- */
  function spray(n, x, y, c, sp, l = .5, s = 1, g = 0) { c = Math.ceil(c * (calm ? .33 : gfx)); for (let i = 0; i < c && parts.length < 240; i++) { const a = rnd(TAU), v = sp * rnd(.35, 1); parts.push({ n, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g, l: l * rnd(.7, 1.2), m: l, s: s * rnd(.6, 1.15), r: rnd(TAU), vr: rnd(-6, 6) }); } }
  const ring = (x, y, r0, r1, d, c, w) => rings.push({ x, y, r0, r1, t: 0, d, c, w });
  const quake = v => { if (!calm) shake = Math.max(shake, v); };

  /* ---- ゲームから届くお知らせ ---- */
  const on = {
    hit(e, v, crit) {
      if (nums.length < (crit ? 32 : 24)) number(Math.max(1, Math.round(v)), e.x, e.y - e.r - 6, crit ? 'c' : S.gold ? 'g' : 'n'); if (Math.random() < .6) spray(Math.random() < .5 ? 'flash' : 'spark', e.x, e.y, 1, 90, .2, .9);
      if (crit) { spray('flash', e.x, e.y, 2, 40, .22, 1.7); ring(e.x, e.y, 6, 46, .22, '#fff27a', 5); shout('ズキュン!!', e.x, e.y, 'gold', 24, 'burstP', .16); }
    },
    kill(e) {
      falls.push({ n: e.fall, x: e.x, y: e.y, t: 0, d: .6, s: (FOES[e.k].r + 5) / 21 * e.sc, w: Math.random() < .12 || e.elite }); if (falls.length > 44) falls.splice(falls.findIndex(f => !f.boss), 1); spray('g1', e.x, e.y, e.elite ? 14 : 2, 120, .45, .7, 160); if (Math.random() < .55) spray('feather', e.x, e.y, 1, 70, .8, 1, 60); if (rings.length < 26) ring(e.x, e.y, 5, 34 * e.sc, .24, ['#ff8cc8', '#fff', '#b98cff'][Math.random() * 3 | 0], 5);
      if (S.gold && Math.random() < .5) spray('coin0', e.x, e.y, 1, 130, .7, .8, 320); if (e.elite) { ring(e.x, e.y, 10, 110, .4, '#ff8cc8', 9); ring(e.x, e.y, 10, 80, .5, '#fff', 5); quake(7); pops.push({ n: 'akuma', x: e.x, y: e.y - 40, t: 0, d: 1.2 }); }
    },
    combo(n) { combo.n = n; if (n) combo.t = 0; const t = n < 30 ? 0 : n < 80 ? 1 : n < 150 ? 2 : n < 300 ? 3 : n < 500 ? 4 : 5; if (t > combo.tier) tierT = 0; combo.tier = n ? t : 0; },
    bossDown(e) { falls.push({ n: e.fall, x: e.x, y: e.y, t: 0, d: 2.9, s: 1, boss: 1 }); says = says.filter(s => s.e !== e); says.push({ x: e.x, y: e.y - 62, q: words(e.boss.end, { size: 16, bubble: 'devil' }), t: -.35, d: 2.6 }); for (let i = 0; i < 3; i++) ring(e.x, e.y, 10, 130 + i * 60, .5 + i * .18, ['#fff', '#ff8cc8', '#ff3f9d'][i], 9); spray('g1', e.x, e.y, 26, 260, 1, 1, 140); spray('kspark', e.x, e.y, 14, 200, .9, 1.2); quake(16); booms.push({ x: e.x, y: e.y, r: 150, t: 0, d: .5 }); spray('feather', e.x, e.y, 16, 260, 1.6, 1.8, 60); spray('flash', e.x, e.y, 14, 340, .6, 2); },
    bite(x, y, r) { bites.push({ x, y, s: r / 36, t: 0 }); spray('sparkp', x, y, 3, 130, .3, 1); shout('ガブッ!', x, y, 'pink', 26, 'burstP', .3); },
    kiss(R) { rings.push({ kiss: 1, r0: 12, r1: R, t: 0, d: .46 }); for (let i = 0; i < 2; i++) ring(S.x, S.y, 10, R * (1.15 + i * .2), .5 + i * .12, ['#ffe48a', '#9fe0ff'][i], 6); spray('g1', S.x, S.y, 12, 260, .6, 1.2); spray('sparkp', S.x, S.y, 6, 300, .5, 1.2); quake(3); pops = pops.filter(p => p.n !== 'chu'); pops.push({ n: 'chu', me: 1, t: 0, d: .8 }); },
    tail(s, R, dl) { tails.push({ s, R, t: -dl }); if (!dl) quake(3); shout('ペチーン!!', S.x + s * R * .8, S.y - 6, 'red', 27, 'burstY', .4); spray('flash', S.x + s * R * .8, S.y, 3, 120, .22, 1.4); },
    boom(b) {
      if (b.k === 'boot') { stamps.push({ x: b.x, y: b.y, s: b.r / 47, t: 0 }); ring(b.x, b.y + 6, 12, b.r * 1.25, .3, '#ffd3ea', 7); spray('sparkp', b.x, b.y, 7, 190, .4, 1.2); spray('d_studheart', b.x, b.y, 3, 170, .5, .5, 420); ring(b.x, b.y + 6, 8, b.r * .9, .2, '#fff', 10); quake(6.5); shout('ドスン!!', b.x, b.y, 'pink', 30, 'burstP', .38); }
      else if (b.k === 'skull') { booms.push({ x: b.x, y: b.y, r: b.r, t: 0, d: .42 }); shout('ドカーン!!', b.x, b.y, 'red', 31, 'burstY', .5); ring(b.x, b.y, 8, b.r, .28, '#fff', 14); ring(b.x, b.y, 8, b.r * 1.15, .42, '#ff3f9d', 8); spray('g1', b.x, b.y, 9, 190, .5, .9, 120); spray('spark', b.x, b.y, 6, 150, .35, 1.2); spray('flash', b.x, b.y, 4, 200, .3, 1.8); quake(7); }
      else { rings.push({ bolt: 1, x: b.x, y: b.y, t: 0, d: .3 }); ring(b.x, b.y, 8, b.r * 1.2, .3, '#ffe48a', 7); booms.push({ x: b.x, y: b.y, r: b.r * .8, t: 0, d: .3 }); shout('ピシャーン!!', b.x, b.y, 'gold', 28, 'burstB', .5); quake(8); }
    },
    heal(v, small) { if (S && v >= 1) number('+' + Math.round(v), S.x, S.y - 50, 'h'); if (!small) { spray('spark', S.x, S.y, 9, 90, .6, 1.2, -60); spray('g1', S.x, S.y, 12, 150, .9, 1.2, -140); ring(S.x, S.y, 90, 14, .4, '#a9ffcf', 8); shout('ぷはーっ♡', S.x, S.y - 34, 'aqua', 27, 'burstB'); } },
    hurt(v) { red = .22; quake(10); spray('flash', S.x, S.y, 4, 160, .25, 1.6); shout('いてっ!!', S.x, S.y - 30, 'blue', 26, 'burstB', .5); number(Math.round(v), S.x, S.y - 46, 'r'); },
    say(e, s) { says = says.filter(q => q.e !== e); says.push({ e, q: words(s, { size: 14, bubble: true }), t: 0, d: 1.7 }); },
    scold(e) { if (says.length < 5) says.push({ e, q: words(pick(['コラ！', 'めっ！', 'ダメ！']), { size: 11, bubble: true }), t: 0, d: .8 }); },
    fever() { for (let i = 0; i < 3; i++) ring(S.x, S.y, 20, 420 + i * 90, .6 + i * .16, ['#fff', '#ff8cc8', '#b98cff'][i], 18); spray('g1', S.x, S.y, 34, 380, 1, 1.4); spray('flash', S.x, S.y, 10, 340, .6, 2); quake(12); },
    gold() { for (let i = 0; i < 3; i++) ring(S.x, S.y, 20, 260 + i * 110, .6 + i * .2, ['#fff', '#ffe48a', '#ffc83d'][i], 14); spray('gstar', S.x, S.y, 34, 330, 1.1, 1.6); spray('kspark', S.x, S.y, 12, 240, .9, 1.2); quake(7); },
    buzz() { for (let i = 0; i < 3; i++) ring(S.x, S.y, 420 + i * 80, 20, .5 + i * .12, ['#7fd0ff', '#fff', '#ff8cc8'][i], 10); shout('バズった!!', S.x, S.y - 40, 'aqua', 38, 'burstB'); spray('note', S.x, S.y, 12, 260, 1, 1.3, -60); },
    cureIn(k) { const l = k === 'mino' ? ['g1', 'sparkp'] : ['gstar', 'kspark']; for (const n of l) spray(n, S.x, S.y, 26, 340, 1.1, 1.6); for (let i = 0; i < 3; i++) ring(S.x, S.y, 20, 300 + i * 90, .5 + i * .16, k === 'mino' ? ['#fff', '#ff9ad4', '#7fd0ff'][i] : ['#fff', '#ffe066', '#ff9d1f'][i], 14); quake(9); }, over() { spray('spark', S.x, S.y, 14, 160, .9, 1.3); quake(10); },
  };

  /* ---- 1コマ描く ---- */
  const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const DECO = ['d_web', 'd_wireheart2', 'd_crossB', 'd_cross2', 'd_chain', 'd_studheart', 'd_bowskull', 'd_bowpin', 'd_pin1', 'd_pxheart'];
  function floor() {
    if (fa < .995) ctx.clearRect(0, 0, W, H); ctx.globalAlpha = Math.min(1, fa); const k = floorC.width / 256, ox = ((-S.x + OX) % 256 + 256) % 256 * k, oy = ((-S.y + OY) % 256 + 256) % 256 * k;
    ctx.setTransform(1, 0, 0, 1, ox - floorC.width, oy - floorC.height); ctx.fillStyle = pat; ctx.fillRect(-ox + floorC.width, -oy + floorC.height, cv.width, cv.height); ctx.setTransform(K, 0, 0, K, 0, 0); ctx.globalAlpha = 1;
    const C = 170, x0 = Math.floor((S.x - OX - 60) / C), x1 = Math.floor((S.x + W - OX + 60) / C), y0 = Math.floor((S.y - OY - 60) / C), y1 = Math.floor((S.y + H - OY + 60) / C), al = .1 + .26 * fa;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const h = hash(x, y); if (h > .62) continue; const n = DECO[Math.floor(hash(x + 91, y) * DECO.length)]; put(n, x * C + hash(x, y + 57) * C - S.x + OX, y * C + hash(x + 13, y + 7) * C - S.y + OY, (hash(x + 5, y + 3) - .5) * 1.6, 1, 1, al); }
  }
  function lights() { // ライブ会場のライト。曲のリズムで明るくなる
    if (gfx < .9) return; const b = calm ? .5 : 1 - Snd.beat(), hot = S.fever > 0, au = S.gold || (S.rin && S.mino), bo = sim.bosses.length > 0, a = (hot ? .95 : bo ? .8 : au ? .75 : .5) * (.55 + .45 * b * b); ctx.globalCompositeOperation = 'lighter';
    const L = hot ? ['beamP', 'beamG', 'beamA', 'beamV'] : bo ? ['beamG', 'beamV', 'beamG'] : au ? ['beamG', 'beamP', 'beamA'] : ['beamP', 'beamV', 'beamA'], n = L.length;
    L.forEach((k, i) => blit(spr[k], W * (i + .5) / n, -30, Math.sin(T * (.5 + i * .13) + i * 2.1) * .42 + (.5 - (i + .5) / n) * .5, 1, 1.15, a, H / 640)); if (!calm) put('glowP', OXs, OYs, 0, 1.9 + b * .4, 1, .2 + .24 * b * b); ctx.globalCompositeOperation = 'source-over';
  }
  const seen = (x, y, m = 60) => x > -m && x < W + m && y > -m && y < H + m;
  function foe(e) {
    const x = e.x + ox, y = e.y + oy; if (!seen(x, y, e.boss ? 140 : 70)) { if (e.boss) far(x, y); return; }
    const f = e.frz > 0 ? 1 : FLAP[(T * (e.k === 'fast' ? 15 : e.boss ? 6 : 9) + e.id * .37 | 0) & 3], n = e.k + f; let s = e.sc, r = 0, dx = 0, bob = e.frz > 0 ? 0 : Math.sin(T * 5 + e.id) * 2.2;
    if (e.k === 'star') { if (e.st === 1) { dx = Math.sin(T * 70) * 2; put('bang', x + 12, y - 34); } else if (e.st === 2) r = T * 16; }
    if (e.boss) {
      if (e.st === 3) { dx = Math.sin(T * 80) * 3; const a = .28 + .2 * Math.sin(T * 30); ctx.save(); ctx.translate(x, y); ctx.rotate(e.a); ctx.fillStyle = `rgba(255,60,130,${a})`; ctx.fillRect(0, -36, 300, 72); ctx.restore(); }
      else if (e.st === 4) r = Math.cos(e.a) * .3; else if (e.st) s *= 1 + .05 * Math.sin(T * 26);
      put('shadow', x, y + 58, 0, 2.7);
    } else put('shadow', x, y + e.r * 1.35, 0, e.r / 17, 1, .9);
    const q = e.fl > 0 ? tint(n, '#ffffff', .78) : e.frz > 0 ? tint(n, '#57c7ff', .62) : e.slow > 0 && !e.boss ? tint(n, '#7fd6ff', .3) : spr[n];
    blit(q, x + dx, y + bob, r, s * (e.fl > 0 ? 1.07 : 1), e.face < 0 && !e.boss ? -1 : 1);
  }
  function far(x, y, n = 'bang') { const cx = W / 2, cy = H * .52, a = Math.atan2(y - cy, x - cx), k = Math.min((W / 2 - 26) / Math.abs(Math.cos(a) || 1e-6), (H / 2 - 96) / Math.abs(Math.sin(a) || 1e-6)), px = cx + Math.cos(a) * k, py = cy + Math.sin(a) * k; ctx.save(); ctx.translate(px, py); ctx.rotate(a); ctx.fillStyle = '#ff3f9d'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(25, 0); ctx.lineTo(12, -9); ctx.lineTo(12, 9); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); put(n, px, py, 0, n === 'jewel' ? .55 : 1); }
  function cure(p, dt) { // みのキュア・りんキュア
    const x = p.x + ox, y = p.y + oy, n = (p.i ? 'cureB' : 'cureA') + FLAP[(T * 14 + p.i * 2 | 0) & 3]; put('glowG', x, y, 0, 1.15 + .12 * Math.sin(T * 9 + p.i)); blit(spr[n], x, y + Math.sin(T * 6 + p.i * 3) * 3, clamp(p.vx / 1500, -.22, .22), 1, p.vx < 0 ? -1 : 1);
    if (!calm && parts.length < 170 && Math.random() < dt * 22) parts.push({ n: Math.random() < .6 ? 'gstar' : 'kspark', x: p.x + rnd(-12, 12), y: p.y + rnd(4, 26), vx: rnd(-16, 16), vy: rnd(8, 40), g: 30, l: .6, m: .6, s: rnd(.5, 1), r: rnd(TAU), vr: rnd(-4, 4) });
  }
  function hero() {
    const x = OXs, y = OYs, f = FLAP[(T * (S.moving ? 12 : 7) | 0) & 3], n = S.ch.id + f, bob = Math.sin(T * 4.6) * 2.6, tilt = clamp(S.vx / 900, -.16, .16);
    if (S.fever > 0) {
      put('glowP', x, y - 10, 0, 1.5 + .12 * Math.sin(T * 14)); if (!calm) { trail.push([S.x, S.y, S.face]); if (trail.length > 16) trail.shift(); for (let i = 0; i < trail.length - 3; i += 4) { const t = trail[i]; blit(tint(S.ch.id + '1', '#ff5fae', .8), t[0] + ox, t[1] + oy, 0, 1, t[2] < 0 ? -1 : 1, .1 + i * .018); } }
    } else trail.length = 0;
    put('shadow', x, y + 42, 0, 1.35, 1, .95); if (S.over) return;
    if (S.inv > 0 && S.fever <= 0 && (T * 22 | 0) % 2) return hp(x, y); blit(S.inv > .42 && red > 0 ? tint(n, '#ff2d55', .5) : spr[n], x, y + bob, tilt, 1, S.face < 0 ? -1 : 1); hp(x, y);
  }
  function hp(x, y) { const w = 50, k = clamp(S.hp / S.mhp, 0, 1); ctx.fillStyle = '#1c0a16'; ctx.fillRect(x - w / 2 - 2, y + 49, w + 4, 9); ctx.fillStyle = '#5a3048'; ctx.fillRect(x - w / 2, y + 51, w, 5); ctx.fillStyle = k < .3 ? '#ff4d5e' : '#ff7fbf'; ctx.fillRect(x - w / 2, y + 51, w * k, 5); ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(x - w / 2, y + 51, w * k, 1.6); }
  let ox = 0, oy = 0, OXs = 195, OYs = 380;
  function draw(dt, stick) {
    if (!sim || !sim.S) return; S = sim.S; T += dt; OX = W / 2; OY = H * .52; fa += (faTo - fa) * Math.min(1, dt * 4); shake = Math.max(0, shake - dt * 26); red -= dt;
    const qx = shake ? rnd(-shake, shake) * .6 : 0, qy = shake ? rnd(-shake, shake) * .6 : 0; ox = OX - S.x + qx; oy = OY - S.y + qy; OXs = OX + qx; OYs = OY + qy;
    ctx.setTransform(K, 0, 0, K, 0, 0); floor(); lights();
    if (S.gold) put('rayG', OXs, OYs, T * .9, 1.1 + .1 * Math.sin(T * 6), 1, .55); if (S.rin) { put('rayW', OXs, OYs, -T * 1.3, 1.25, 1, .34); for (let i = 0; i < 5; i++) { const a = -T * 2.1 + i * TAU / 5; put('gstar', OXs + Math.cos(a) * 46, OYs + 6 + Math.sin(a) * 38, a * 2, 1.1 + .25 * Math.sin(T * 9 + i)); } } if (S.mino) { put('rayP', OXs, OYs, T * .7, 1, 1, .45); for (let i = 0; i < 5; i++) { const a = T * 1.7 + i * TAU / 5; put('g1', OXs + Math.cos(a) * 58, OYs + 6 + Math.sin(a) * 46, 0, 1 + .3 * Math.sin(T * 8 + i * 2)); } }
    // 足もと
    if (S.we.wire) { const s = S.wR / 66 * (1 + .035 * Math.sin(T * 7)); put('wire', OXs, OYs + 4, Math.sin(T * 1.4) * .07, s, 1, .82); }
    for (const b of sim.bomb) {
      const x = b.x + ox, y = b.y + oy, k = clamp(b.t / b.d, 0, 1); if (b.k === 'boot') put('shadow', x, y + 14, 0, b.r / 20 * (.35 + .65 * k), 1, .9);
      else if (b.k === 'bolt') { ctx.fillStyle = `rgba(255,212,94,${.16 + .2 * k})`; ctx.strokeStyle = '#ffe48a'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, y, b.r, 0, TAU); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.arc(x, y, b.r * k, 0, TAU); ctx.stroke(); }
    }
    for (const g of sim.gem) { const x = g.x + ox, y = g.y + oy; if (seen(x, y, 14)) put(g.v < 3 ? 'g1' : g.v < 9 ? 'g2' : 'g3', x, y + Math.sin(T * 4 + g.x) * 1.6); }
    for (const g of sim.item) { const x = g.x + ox, y = g.y + oy; if (!seen(x, y, 24)) { if (g.k === 'jewel') far(x, y, 'jewel'); continue; } put(g.k === 'jewel' ? 'glowP' : 'glowW', x, y, 0, (g.k === 'jewel' ? .8 : .75) + .08 * Math.sin(T * 6)); put(g.k, x, y + Math.sin(T * 3.5) * 3, Math.sin(T * 2.6) * .1, 1 + (g.k === 'jewel' ? .1 : .04) * Math.sin(T * 6)); }
    // 敵と自分は、下にいるものほど手前
    for (const f of falls) if (!f.boss) fallen(f, dt); // 堕ちた天使は奥に描いて、よけたい敵を見やすく
    order.length = 0; for (const e of sim.en) order.push(e); for (const p of S.pal) order.push(p); order.push(S); order.sort((a, b) => a.y - b.y); for (const e of order) e === S ? hero() : e.pal ? cure(e, dt) : foe(e);
    for (const f of falls) if (f.boss) fallen(f, dt);
    // わざ
    for (const b of sim.sh) { const x = b.x + ox, y = b.y + oy; if (!seen(x, y)) continue; if (gfx > .5 && !calm) for (let i = 2; i > 0; i--) put(b.k, x - b.vx * .022 * i, y - b.vy * .022 * i, b.k === 'shot' ? b.a + Math.PI / 2 : b.k === 'ice' ? T * 5 : b.a, 1 - i * .16, 1, .42 - i * .13); if (b.k === 'shot') put('shot', x, y, b.a + Math.PI / 2); else if (b.k === 'ice') put('ice', x, y, T * 5); else put('fork', x, y, b.a); }
    if (S.we.guard) { ctx.strokeStyle = '#ffb0dc'; ctx.lineCap = 'round'; for (let i = 0; i < S.gN; i++) { const a = S.ga + i * TAU / S.gN; for (const [w, l, q] of [[9, .5, .22], [4, .34, .5]]) { ctx.globalAlpha = q; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(OXs, OYs, S.gR, a - l, a - .1); ctx.stroke(); } } ctx.globalAlpha = 1; }
    if (S.we.guard) for (let i = 0; i < S.gN; i++) { const a = S.ga + i * TAU / S.gN; put('gem', OXs + Math.cos(a) * S.gR, OYs + Math.sin(a) * S.gR, 0, 1, 1, 1, .78 + .26 * Math.sin(T * 17 + i)); }
    for (const b of sim.bats) put('bat' + FLAP[(T * 16 + b.i | 0) & 3], b.x + ox, b.y + oy, 0, 1, b.vx < 0 ? -1 : 1);
    for (const b of sim.bomb) { const k = clamp(b.t / b.d, 0, 1); if (b.k === 'boot') { const x = b.x + ox, y = b.y + oy - 26 - (1 - k * k) * 270; if (k > .3) { ctx.globalAlpha = .4; ctx.fillStyle = '#ffd3ea'; for (const d of [-24, 0, 24]) ctx.fillRect(x + d * b.r / 47 - 2, y - 130 * k, 4, 90 * k); ctx.globalAlpha = 1; } put('boots', x, y, 0, b.r / 47, 1, Math.min(1, k * 3)); } else if (b.k === 'skull') { const x = b.sx + (b.x - b.sx) * k, y = b.sy + (b.y - b.sy) * k - Math.sin(k * Math.PI) * 74; put('skull', x + ox, y + oy, k * 7); } }
    effects(dt);
    for (const b of sim.eb) { const x = b.x + ox, y = b.y + oy; if (seen(x, y, 14)) put('ring', x, y, 0, 1 + .12 * Math.sin(T * 14 + b.x)); }
    overlay(dt, stick);
  }
  function fallen(f, dt) {
    f.t += dt; const k = f.t / f.d, x = f.x + ox, y = f.y + oy - (f.boss ? Math.max(0, k - .55) * 340 : k * k * 54); if (k >= 1) { f.end = 1; return; } if (!seen(x, y, 140)) return;
    const pop = f.boss ? 1 + .3 * Math.exp(-f.t * 5) * Math.cos(f.t * 18) : f.t < .12 ? .55 + f.t * 5.8 : 1.25 - Math.min(.25, (f.t - .12) * 1.4), n = f.n + (((T * 9 + f.x) | 0) & 1 ? 0 : 2); blit(f.t < .07 ? tint(n, '#ffffff', .85) : spr[n], x, y, f.boss ? Math.sin(f.t * 7) * .1 : 0, f.s * pop, 1, clamp((1 - k) * (f.boss ? 4 : 2.4), 0, 1));
    if (f.w && f.t > .1) blit(words('堕ちた♡', { size: 12, fill: '#ffd3ea', line: '#c2186f', lw: 4 }), x, y - 26, 0, 1, 1, clamp((1 - k) * 3, 0, 1));
  }
  function effects(dt) {
    for (const b of booms) { b.t += dt; const k = b.t / b.d; if (k >= 1) { b.end = 1; continue; } const x = b.x + ox, y = b.y + oy, e = 1 - (1 - k) ** 3; ctx.globalAlpha = 1 - k; for (const [q, c] of [[1.1, '#ff3f9d'], [.86, '#ffb347'], [.6, '#fff27a'], [.36, '#ffffff']]) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, Math.max(1, b.r * q * e * (1 - .35 * k)), 0, TAU); ctx.fill(); } ctx.globalAlpha = 1; }
    for (const s of stamps) { s.t += dt; const k = s.t / .3; if (s.t < .7) put('crack', s.x + ox, s.y + oy + 8, s.x % 6, s.s * (.7 + .3 * Math.min(1, k * 2)), 1, Math.min(1, (.7 - s.t) * 3), .7); if (k >= 1 && s.t < .7) continue; if (k < 1) put('boots', s.x + ox, s.y + oy - 26 + 5 * s.s, 0, s.s, 1.08, 1 - Math.max(0, k - .45) * 1.8, .9); else s.end = 1; }
    for (const r of rings) {
      r.t += dt; const k = r.t / r.d; if (k >= 1) { r.end = 1; continue; } const e = 1 - (1 - k) * (1 - k);
      if (r.kiss) { const R = r.r0 + (r.r1 - r.r0) * e; ctx.globalAlpha = 1 - k * k; ctx.strokeStyle = '#ff5fae'; ctx.lineWidth = 13 * (1 - k * .6); ctx.beginPath(); ctx.arc(OXs, OYs, R, 0, TAU); ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke(); ctx.globalAlpha = 1; for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + .3; put('lips', OXs + Math.cos(a) * R, OYs + Math.sin(a) * R, Math.sin(i * 9) * .4, .8 + k * .35, 1, 1 - k * k); } }
      else if (r.bolt) { const x = r.x + ox, y = r.y + oy; ctx.globalAlpha = 1 - k; ctx.fillStyle = '#ffe48a'; ctx.fillRect(x - 19 * (1 - k), 0, 38 * (1 - k), y); ctx.fillStyle = '#fff'; ctx.fillRect(x - 9 * (1 - k), 0, 18 * (1 - k), y); ctx.globalAlpha = 1; }
      else { ctx.globalAlpha = 1 - k; ctx.strokeStyle = r.c; ctx.lineWidth = r.w * (1 - k * .7); ctx.beginPath(); ctx.arc(r.x + ox, r.y + oy, Math.max(1, r.r0 + (r.r1 - r.r0) * e), 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; }
    }
    for (const b of bites) { b.t += dt; const k = b.t / .3; if (k >= 1) { b.end = 1; continue; } const o = (k < .38 ? 1 - k / .38 : 0) * 30 * b.s, a = k > .6 ? (1 - k) / .4 : 1, x = b.x + ox, y = b.y + oy; put('fang', x, y - 13 * b.s - o, 0, b.s * .82, 1, a); put('fang', x, y + 13 * b.s + o, 0, b.s * .82, 1, a, -1); }
    for (const t of tails) { t.t += dt; if (t.t < 0) continue; const k = t.t / .24; if (k >= 1) { t.end = 1; continue; } const a = (-1.05 + 2.1 * (1 - Math.pow(1 - k, 2))) * t.s, sc = t.R / 112, bx = OXs, by = OYs + 8, c = Math.cos(a) * t.s, d = Math.sin(a) * t.s; blit(spr.tail, bx + c * t.R * .52, by + d * t.R * .52, t.s > 0 ? a : a, sc, t.s, k > .75 ? (1 - k) * 4 : 1); put('slash', bx + t.s * t.R * .72, by, 0, t.R / 96, t.s, (1 - k) * .85); }
    for (const p of parts) { p.l -= dt; if (p.l <= 0) { p.end = 1; continue; } p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt; const q = 1 - dt * 2.2; p.vx *= q; p.vy *= q; put(p.n, p.x + ox, p.y + oy, p.n[0] === 'g' || p.n[0] === 'n' || p.n[0] === 'b' ? 0 : p.r, p.s * clamp(p.l / p.m * 1.6, .2, 1), 1, clamp(p.l / p.m * 2, 0, 1)); }
    for (const n of nums) { n.t += dt; const k = n.t / n.d; if (k >= 1) { n.end = 1; continue; } let y = n.y + oy - 26 * (1 - (1 - k) * (1 - k)), x = n.x + ox, D = dg[n.k], w = 0; const s = n.k === 'c' ? 1 + .5 * Math.max(0, .2 - k) * 5 : 1; for (const c of n.s) w += (D[c === '+' ? 10 : +c].w - (n.k === 'n' ? 9.4 : 12)) * s; x -= w / 2; for (const c of n.s) { const g = D[c === '+' ? 10 : +c], cw = (g.w - (n.k === 'n' ? 9.4 : 12)) * s; blit(g, x + cw / 2, y, 0, s, 1, k > .6 ? (1 - k) / .4 : 1); x += cw; } }
    for (const p of pops) { p.t += dt; const k = p.t / p.d; if (k >= 1) { p.end = 1; continue; } const e = p.t < .12 ? p.t / .12 : 1; put(p.n, p.me ? OXs : p.x + ox, (p.me ? OYs - 66 : p.y + oy) - k * 16, Math.sin(p.t * 22) * .07 * (1 - k), e * (1 + .25 * Math.max(0, .2 - p.t) * 5), 1, k > .7 ? (1 - k) / .3 : 1); }
    for (const p of shouts) { p.t += dt; const k = p.t / p.d; if (k >= 1) { p.end = 1; continue; } const u = p.t < .1 ? 2.4 - p.t * 14 : 1 + .12 * Math.exp(-(p.t - .1) * 12) * Math.cos(p.t * 50), a = k > .72 ? (1 - k) / .28 : 1, x = clamp(p.x + ox, p.q.w * .5, W - p.q.w * .5), y = Math.max(130, p.y + oy - k * 10); put(p.star, x, y, p.r * 2, 1.15 * p.z * Math.min(1, p.t * 12), 1, a * .92, .74); blit(p.q, x, y, p.r, u, 1, a); }
    for (const s of says) { s.t += dt; if (s.t < 0) continue; const k = s.t / s.d; if (k >= 1 || (s.e && s.e.dead)) { s.end = 1; continue; } const bx = (s.e ? s.e.x : s.x) + ox, by = (s.e ? s.e.y - (s.e.boss ? 66 : 26) : s.y) + oy; if (!s.e || seen(bx, by, 90)) { const p = s.t < .14 ? s.t / .14 : 1; blit(s.q, clamp(bx, s.q.w / 2 + 6, W - s.q.w / 2 - 6), clamp(by, 128 + s.q.h, H - 10), 0, p * (1 + .08 * Math.sin(Math.min(s.t, .3) * 20)), 1, k > .85 ? (1 - k) / .15 : 1); } }
    const live = a => { let j = 0; for (let i = 0; i < a.length; i++) if (!a[i].end) a[j++] = a[i]; a.length = j; }; live(falls); live(booms); live(shouts); live(stamps); live(rings); live(bites); live(tails); live(parts); live(nums); live(says); live(pops);
  }
  function combos(dt) {
    combo.t += dt; tierT += dt; if (combo.n < 8 || combo.t > COMBO_GAP) return; const st = TIER[combo.tier], p = Math.exp(-combo.t * 12), z = (.62 + combo.tier * .07) * (1 + .22 * p), y = sim.bosses.length ? 158 : 124, a = clamp((COMBO_GAP - combo.t) * 3, 0, 1), ds = [...String(combo.n)].map(d => stxt(d, 50, st, 'd')), w = ds.reduce((q, o) => q + o.adv, 0) * z; let x = W - 18 - w;
    if (combo.tier > 2) put('rayG', W - 18 - w / 2, y, T * 2, .8, 1, .7 * a); for (const d of ds) { blit(d, x + d.adv * z / 2, y, -.06, z, 1, a); x += d.adv * z; } blit(stxt('COMBO!', 24, st, 'd'), W - 62, y + 30, -.06, .74, 1, a); ctx.globalAlpha = a; ctx.fillStyle = '#2a0a1e'; ctx.fillRect(W - 112, y + 46, 98, 7); ctx.fillStyle = '#ff8cc8'; ctx.fillRect(W - 110, y + 48, 94 * clamp(1 - combo.t / COMBO_GAP, 0, 1), 3); ctx.globalAlpha = 1;
  }
  function neon() { // デビルタイム中は、画面のふちに電飾
    const n = 56, P = 2 * (W + H), o = Math.floor(T * 9); for (let i = 0; i < n; i++) { let d = i / n * P, x, y; if (d < W) { x = d; y = 5; } else if ((d -= W) < H) { x = W - 5; y = d; } else if ((d -= H) < W) { x = W - d; y = H - 5; } else { x = 5; y = H - (d - W); } const q = (i + o) % 4; ctx.fillStyle = ['#fff27a', '#ff3f9d', '#7fd0ff', '#ffffff'][q]; ctx.beginPath(); ctx.arc(x, y, q === (o & 3) ? 5.4 : 3.8, 0, TAU); ctx.fill(); }
  }
  function overlay(dt, stick) {
    combos(dt); if (S.fever > 0) neon();
    if (S.fever > 0 && !calm && Math.random() < dt * 54 * gfx && parts.length < 200) parts.push({ n: pick(['kspark', 'g1', 'spark', 'sparkp', 'note', 'bat1']), x: S.x + rnd(-W / 2, W / 2), y: S.y + H * .5, vx: rnd(-20, 20), vy: rnd(-330, -190), g: 0, l: 1.5, m: 1.5, s: rnd(.8, 1.7), r: rnd(TAU), vr: rnd(-3, 3) });
    if (red > 0) { ctx.fillStyle = `rgba(255,30,90,${clamp(red, 0, .22) * 1.1})`; ctx.fillRect(0, 0, W, H); }
    if (stick && stick.on) { ctx.globalAlpha = .55; ctx.strokeStyle = '#ffd3ea'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(stick.x0, stick.y0, 46, 0, TAU); ctx.stroke(); ctx.globalAlpha = .9; put('dheart', stick.x0 + stick.dx * 46, stick.y0 + stick.dy * 46, 0, 1.05); ctx.globalAlpha = 1; }
  }
  function mini(c, id, t) { // キャラ選択に出す小さいすがた
    const s = spr[id + FLAP[(t * 8 | 0) & 3]]; if (!s) return; const g = c.getContext('2d'), w = c.width, h = c.height; g.clearRect(0, 0, w, h); const k = w / 116; g.drawImage(s.c, w / 2 - s.w * k / 2, h / 2 - s.h * k / 2 + Math.sin(t * 4.6) * 3 * k, s.w * k, s.h * k);
  }
  return {
    on, draw, mini, words, spr, set gfx(v) { gfx = v; },
    init(canvas, a, f) { cv = canvas; ctx = cv.getContext('2d'); atlas = a; floorImg = f; },
    size(w, h, k) { W = w; H = h; const re = Math.abs(k - K) > .001 || !spr.shadow; K = k; cv.width = Math.round(w * k); cv.height = Math.round(h * k); if (re) bake(); else pat = ctx.createPattern(floorC, 'repeat'); },
    begin(s) { sim = s; S = s.S; parts = []; falls = []; rings = []; bites = []; tails = []; nums = []; says = []; stamps = []; pops = []; trail = []; booms = []; shouts = []; combo = { n: 0, t: 9, tier: 0 }; fa = faTo = 1; shake = 0; red = 0; for (const [a, z, b] of [['ガブッ!', 26, 'pink'], ['ドスン!!', 30, 'pink'], ['ドカーン!!', 31, 'red'], ['ペチーン!!', 27, 'red'], ['ズキュン!!', 24, 'gold'], ['いてっ!!', 26, 'blue'], ['COMBO!', 24, 'white']]) stxt(a, z, b, a === 'COMBO!' ? 'd' : 'r'); for (const d of '0123456789') stxt(d, 50, 'white', 'd'); },
    set floor(v) { faTo = v; }, get counts() { return { parts: parts.length, falls: falls.length, nums: nums.length }; },
  };
})();
