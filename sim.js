'use strict';
/* 小悪魔サバイバー：ゲームの中身（動き・当たり判定・強化・敵の出かた）
   画面や音のことは知らず、起きたことを hooks に知らせるだけ。数字の調整はこのファイルの上のほうで。 */

const TAU = Math.PI * 2;
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const pick = a => a[Math.random() * a.length | 0];

const LIKE_GOAL = 120;      // 120いいねでデビルタイム
const FEVER_TIME = 8;
const BOSS_EVERY = 90;      // 秒ごとにボス
const POWER = { atk: 1.15, cd: .9, hp: 10 };   // 小悪魔側の強さ：攻撃力の倍率、攻撃の間隔（小さいほど速い）、体力の上のせ
// カードの出る確率。CARD_PER が 'play' なら1回のプレイごと、'level' ならレベルアップ1回ごとの確率
const CARD_PER = 'play';
// 黄金カード：HP何倍、全ダメージに足す数、出る確率（3%）、当たりのとき何レベルで出るか、飛ぶ2人の体当たり、飛びまわる広さ
const GOLD = { hp: 3, dmg: 300, rate: .03, lv: [3, 6], touch: 20, r: 100, n: 'みのキュア、りんキュアが助けにきたよ！！' };
// 銀色カード：りんキュア＝全ダメージ何倍、みのキュア＝今のHP何倍、どちらかが出る確率（20%）、何レベルで出るか
const SILVER = { dmg: 1.5, hp: 2, rate: .2, lv: [2, 5], rin: 'りんキュアカード', mino: 'みのキュアカード' };
const COMBO_GAP = 1.5;      // 何秒いないに次を堕とせばコンボが続くか
const MAX_WEAPONS = 5, MAX_LV = 5, MAX_PLV = 4;

const CHARS = [
  { id: 'ruru', name: 'Ruru', jp: 'るるたん', color: '#ff5fae', hp: 100, spd: 116, sig: 'fang', bar: [3, 3, 4],
    copy: '堕ちてみる？', skill: '近くの天使にかみついて、HPを回復する' },
  { id: 'modako', name: 'Modako', jp: 'たこぽん', color: '#ff4d83', hp: 120, spd: 108, sig: 'stomp', bar: [5, 2, 5],
    copy: 'よそ見は禁止♡', skill: '厚底ブーツを落として、まとめてふみつける' },
  { id: 'mugi', name: 'Mugi', jp: 'むぎたん', color: '#58c4ff', hp: 95, spd: 118, sig: 'iceh', bar: [3, 4, 3],
    copy: 'ちょっぴり悪い子になる？', skill: '氷のハートで、天使をのろのろにする' },
  { id: 'siori', name: 'Siori', jp: 'しおりん', color: '#a56bff', hp: 95, spd: 132, sig: 'swarm', bar: [4, 5, 2],
    copy: 'あまいだけじゃ物足りないでしょ？', skill: 'コウモリのむれが、天使を追いかける' },
];

const WEAPONS = {
  fang: { n: '吸血ファング', sig: 1, cd: [.95, .9, .85, .8, .7], num: [1, 1, 2, 2, 3], dmg: [18, 25, 28, 36, 46], r: [36, 38, 40, 42, 48], heal: [.7, .9, .9, 1.3, 1.5],
    d: ['近くの天使にかみついて、HPを少し回復する', 'かみつく力がアップ', 'いっぺんに2体かみつく', 'かみつく力と回復がアップ', '3体まとめてガブッ！'] },
  stomp: { n: '厚底スタンプ', sig: 1, cd: [1.5, 1.4, 1.35, 1.25, 1.05], num: [1, 1, 2, 2, 3], dmg: [35, 48, 50, 66, 82], r: [46, 50, 52, 60, 68],
    d: ['厚底ブーツを落として、まわりごとふみつける', 'ふみつける力がアップ', 'ブーツが2つ落ちてくる', 'ふみつける範囲が広がる', '巨大ブーツが3連発！'] },
  iceh: { n: 'つめたいハート', sig: 1, cd: [.9, .85, .8, .74, .62], num: [3, 3, 4, 5, 7], dmg: [9, 12, 14, 17, 21], pierce: [0, 1, 1, 2, 3], frz: [0, 0, .12, .16, .24],
    d: ['氷のハートを3つ投げて、天使をのろのろにする', '氷が天使を1体つらぬく', 'ハートが4つに。たまにカチコチに凍る', 'ハートが5つになる', '7つの氷で凍らせまくる！'] },
  swarm: { n: 'コウモリのむれ', sig: 1, num: [3, 3, 4, 5, 7], dmg: [11, 16, 17, 21, 26], spd: [240, 250, 262, 288, 312],
    d: ['コウモリ3匹が天使を追いかける', 'かみつく力がアップ', 'コウモリが4匹になる', 'コウモリが5匹に。スピードもアップ', '7匹の大群になる！'] },
  shot: { n: 'ハートショット', cd: [.75, .7, .62, .56, .46], num: [1, 2, 2, 3, 4], dmg: [13, 13, 19, 20, 24], pierce: [0, 0, 1, 1, 2],
    d: ['いちばん近い天使にハートを撃つ', '2発になる', '威力アップ。天使を1体つらぬく', '3発になる', '4発を超連射！'] },
  fork: { n: 'デビルフォーク', cd: [1.7, 1.6, 1.45, 1.3, 1.15], num: [1, 2, 2, 3, 6], dmg: [24, 26, 38, 40, 46],
    d: ['進む方向に、全部つらぬくフォークを投げる', '2本になる', 'つらぬく力がアップ', '3本になる', '6方向に投げまくる！'] },
  guard: { n: 'まもりジュエル', num: [2, 3, 3, 4, 6], dmg: [10, 12, 17, 20, 25], r: [58, 60, 66, 70, 78], spd: [2.7, 2.8, 3, 3.2, 3.5],
    d: ['羽つきジュエル2つが、まわりを回って守る', '3つになる', 'ぶつかる力がアップ', '4つになる', '6つで完全ガード！'] },
  kiss: { n: '投げキッス', cd: [3.1, 2.9, 2.7, 2.4, 2], dmg: [18, 24, 34, 42, 56], r: [92, 106, 116, 130, 152],
    d: ['チュッ♡の波で、まわりの天使をはじく', '波が大きくなる', '威力がアップ', '波が大きく、回数も増える', '画面いっぱいのチュッ♡'] },
  skull: { n: 'ドクロボム', cd: [2.5, 2.35, 2.2, 2, 1.7], num: [1, 1, 2, 2, 4], dmg: [36, 46, 50, 68, 80], r: [56, 64, 66, 74, 84],
    d: ['天使の群れにドクロの爆弾を投げる', '爆発が大きくなる', '2個投げる', '威力がアップ', '4個同時に大爆発！'] },
  tail: { n: 'しっぽビンタ', cd: [1.45, 1.35, 1.3, 1.2, 1], dmg: [22, 30, 32, 44, 56], r: [98, 104, 110, 124, 142], both: [0, 0, 1, 1, 1],
    d: ['向いている方向を、しっぽでビンタ！', 'ビンタの力がアップ', '左右どっちもビンタ！', 'しっぽが長くのびる', '超ロングしっぽで連続ビンタ！'] },
  wire: { n: 'トゲトゲハート', dmg: [5, 7, 10, 12, 16], r: [58, 66, 72, 84, 100],
    d: ['トゲのハートで、近づいた天使をチクチクする', 'ハートが大きくなる', 'チクチクの力がアップ', 'もっと大きくなる', '巨大トゲトゲハート！'] },
};
const PASSIVES = {
  boots: { n: '厚底ブーツ', d: n => `歩くスピード +${8 * n}%` },
  neck: { n: 'レイヤードネックレス', d: n => `攻撃力 +${10 * n}%` },
  bow: { n: 'ドクロリボン', d: n => `攻撃の間隔 −${7 * n}%` },
  fur: { n: 'もこもこファー', d: n => `最大HP +${20 * n}、受けるダメージ −${6 * n}%` },
  tights: { n: '十字架タイツ', d: () => 'HPが少しずつ回復する' },
  light: { n: '映えライト', d: n => `いいねを集める範囲 +${30 * n}%` },
  choker: { n: 'トゲトゲチョーカー', d: n => `クリティカル率 +${7 * n}%` },
};

const FOES = {
  ten: { hp: 14, spd: 40, dmg: 8, r: 14, xp: 1, fall: 'fallp', from: 0, w: 10 },
  fast: { hp: 9, spd: 72, dmg: 7, r: 12, xp: 1, fall: 'fallb', from: 25, w: 5 },
  preach: { hp: 24, spd: 36, dmg: 8, r: 15, xp: 2, fall: 'fally', from: 48, w: 2.2 },
  tank: { hp: 72, spd: 25, dmg: 14, r: 23, xp: 4, fall: 'fallv', from: 72, w: 2.2 },
  star: { hp: 26, spd: 52, dmg: 13, r: 15, xp: 2, fall: 'fally', from: 105, w: 2.4 },
};
const BOSSES = [
  { id: 'b1', name: 'いい子委員長', hp: 1, spd: 36, dmg: 15, r: 42, fall: 'f1',
    say: ['夜ふかし禁止です！', '廊下は走らない！', '校則違反です！', 'いい子に戻りなさい！'], end: '夜ふかしって…最高♡' },
  { id: 'b2', name: '大天使おかん', hp: 1, spd: 40, dmg: 18, r: 44, fall: 'f2',
    say: ['あんた！はよ寝なさい！', '野菜も食べなさい！', '部屋かたづけたの！？', 'スマホばっかり見て！'], end: '今夜はピザでええわ♡' },
  { id: 'b3', name: '神さま', hp: 1.1, spd: 38, dmg: 22, r: 46, fall: 'f3',
    say: ['天罰じゃ〜！', 'バチあたりめ！', 'いい子にしておるか？', 'わしも昔はワルでのう…'], end: 'もう定時じゃ♡' },
];

const late = t => Math.max(0, t - 270) / 150;           // 4分半からぐっと強くなる
const doom = (t, k) => t > 480 ? Math.pow(k, (t - 480) / 60) : 1;   // 8分をすぎたら1分ごとに k 倍（カードがそろっても、いつか終わるように）
const hpScale = t => (1 + t / 80 + Math.pow(t / 150, 2.3) + late(t) * late(t) * 4) * doom(t, 1.45);
const dmgScale = t => (1 + t / 260 + late(t) * late(t) * .75) * doom(t, 1.4);
const spawnRate = t => 1.9 + t * .021;
const aliveCap = t => Math.min(190, 34 + t * .42);
const xpNeed = lv => Math.floor(3 + lv * 2.3 + Math.pow(lv, 1.64));
const bossHp = t => 470 * Math.pow(t / 90, 2);

function createSim(H) {
  const hook = (n, ...a) => { const f = H[n]; if (f) f(...a); };
  let S = null, en, sh, eb, gem, item, bomb, bosses, bats, id = 1;
  const view = { w: 390, h: 760 };

  /* ---- 近くの敵をすばやく探すためのマス目 ---- */
  const GW = 28, GH = 40, CS = 40, head = new Int32Array(GW * GH);
  let nxt = new Int32Array(512), ox = 0, oy = 0;
  function build() {
    head.fill(-1); ox = S.x - GW * CS / 2; oy = S.y - GH * CS / 2;
    if (nxt.length < en.length) nxt = new Int32Array(en.length * 2);
    for (let i = 0; i < en.length; i++) {
      const e = en[i]; if (e.boss || e.dead) continue;
      const cx = (e.x - ox) / CS | 0, cy = (e.y - oy) / CS | 0;
      if (cx < 0 || cy < 0 || cx >= GW || cy >= GH) continue;
      const c = cy * GW + cx; nxt[i] = head[c]; head[c] = i;
    }
  }
  function each(x, y, r, f) {
    const R = r + 32, x0 = clamp((x - R - ox) / CS | 0, 0, GW - 1), x1 = clamp((x + R - ox) / CS | 0, 0, GW - 1), y0 = clamp((y - R - oy) / CS | 0, 0, GH - 1), y1 = clamp((y + R - oy) / CS | 0, 0, GH - 1);
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++)
      for (let i = head[cy * GW + cx]; i >= 0; i = nxt[i]) {
        const e = en[i]; if (!e || e.dead) continue;
        const dx = e.x - x, dy = e.y - y, q = r + e.r;
        if (dx * dx + dy * dy < q * q && f(e, dx, dy) === false) return;
      }
    for (const e of bosses) {
      if (e.dead) continue; const dx = e.x - x, dy = e.y - y, q = r + e.r;
      if (dx * dx + dy * dy < q * q && f(e, dx, dy) === false) return;
    }
  }
  function targets(range, n) { // 近い順に n 体
    const l = [];
    each(S.x, S.y, range, (e, dx, dy) => { l.push([dx * dx + dy * dy - e.r * e.r, e]); });
    l.sort((a, b) => a[0] - b[0]); return l.slice(0, n).map(a => a[1]);
  }
  function crowd(range, tries = 7) { // 敵がかたまっている所
    const l = targets(range, 60); if (!l.length) return null;
    let best = l[0], bs = -1;
    for (let i = 0; i < tries; i++) {
      const e = pick(l); let s = e.boss ? 6 : 0; each(e.x, e.y, 34, () => { s++; });
      if (s > bs) { bs = s; best = e; }
    }
    return best;
  }

  /* ---- ダメージ ---- */
  function hurtFoe(e, base, kb = 0, fx = S.x, fy = S.y) {
    if (e.dead) return;
    const crit = Math.random() < S.crit; let v = base * S.atk * (crit ? 2 : 1) * (S.fever > 0 ? 1.5 : 1) * rnd(.9, 1.1);
    v = (v + (S.gold ? GOLD.dmg : 0)) * (S.rin ? SILVER.dmg : 1); // 黄金カードの+300のあとに、りんキュアの1.5倍
    e.hp -= v; e.fl = .1; S.dealt += v;
    if (kb && !e.boss) { const dx = e.x - fx, dy = e.y - fy, d = Math.hypot(dx, dy) || 1, k = kb / (e.r > 20 ? 2.2 : 1); e.kx += dx / d * k; e.ky += dy / d * k; }
    hook('hit', e, v, crit);
    if (e.hp <= 0) kill(e);
  }
  function area(x, y, r, dmg, kb, f) { let n = 0; each(x, y, r, e => { n++; if (f) f(e); hurtFoe(e, dmg, kb, x, y); }); return n; }
  function drop(x, y, v) {
    if (gem.length > 230) { const g = gem[Math.random() * gem.length | 0]; g.v += v; return; }
    gem.push({ x: x + rnd(-6, 6), y: y + rnd(-6, 6), v, a: 0, m: 0 });
  }
  function kill(e) {
    e.dead = true; S.kills++; S.killGap = 0; S.combo = S.t - S.lastK < COMBO_GAP ? S.combo + 1 : 1; S.lastK = S.t; if (S.combo > S.maxCombo) S.maxCombo = S.combo; hook('combo', S.combo);
    if (e.boss) { bossDown(e); return; }
    hook('kill', e);
    const p = clamp(1.12 - S.t / 420, .5, 1);
    if (Math.random() < p) drop(e.x, e.y, Math.round(e.xp / p));
    S.milk += e.elite ? 1 : .0125 + (S.hp < S.mhp * .4 ? .008 : 0); S.phone += .0038;
    if (Math.random() < S.milk) { S.milk = -.25; item.push({ k: 'milk', x: e.x, y: e.y, a: 0 }); }
    else if (Math.random() < S.phone) { S.phone = -.3; item.push({ k: 'phone', x: e.x, y: e.y, a: 0 }); }
  }
  function bossDown(e) {
    S.bossKills++; hook('bossDown', e);
    for (let i = 0; i < 26; i++) { const a = rnd(TAU), d = rnd(14, 90); gem.push({ x: e.x + Math.cos(a) * d, y: e.y + Math.sin(a) * d, v: 2 + S.bossNo, a: 0, m: 0 }); }
    item.push({ k: 'jewel', x: e.x, y: e.y, a: 0 }); item.push({ k: 'milk', x: e.x + 34, y: e.y + 10, a: 0 });
    eb.length = 0;
    for (const o of en) if (!o.boss && !o.dead && Math.hypot(o.x - S.x, o.y - S.y) < 460) { o.hp = 0; kill(o); }
    bosses = bosses.filter(b => !b.dead);
  }
  function hurt(d) {
    if (S.inv > 0 || S.fever > 0 || S.over) return;
    d *= dmgScale(S.t) * (1 - .06 * (S.pa.fur || 0)); S.hp -= d; S.inv = .55; hook('hurt', d);
    if (S.hp <= 0) { S.hp = 0; S.over = true; hook('over'); }
  }
  function heal(v) { const b = S.hp; S.hp = Math.min(S.mhp, S.hp + v); return S.hp - b; }

  /* ---- わざ ---- */
  const cdOf = (w, l) => w.cd[l] * S.cd * (S.fever > 0 ? .55 : 1);
  const FIRE = {
    fang(w, l) {
      const t = targets(128, w.num[l]); if (!t.length) return false; let h = 0;
      for (const e of t) { hook('bite', e.x, e.y, w.r[l]); if (area(e.x, e.y, w.r[l] * .62, w.dmg[l], 40)) h += w.heal[l]; }
      const got = heal(h); if (got > .5) hook('heal', got, true);
    },
    stomp(w, l) {
      const c = crowd(185); if (!c) return false;
      for (let i = 0; i < w.num[l]; i++) { const e = i ? crowd(200, 3) || c : c; bomb.push({ k: 'boot', x: e.x + (i ? rnd(-14, 14) : 0), y: e.y + (i ? rnd(-14, 14) : 0), t: 0, d: .26 + i * .16, r: w.r[l], dmg: w.dmg[l], kb: 150 }); }
    },
    iceh(w, l) {
      const [e] = targets(230, 1); const a0 = e ? Math.atan2(e.y - S.y, e.x - S.x) : S.dir; if (!e) return false; const n = w.num[l];
      for (let i = 0; i < n; i++) { const a = a0 + (i - (n - 1) / 2) * (n > 5 ? .2 : .24); sh.push({ k: 'ice', x: S.x, y: S.y, vx: Math.cos(a) * 255, vy: Math.sin(a) * 255, r: 11, dmg: w.dmg[l], p: w.pierce[l], life: 1.05, a, h: null, frz: w.frz[l] }); }
      hook('sfx', 'ice');
    },
    shot(w, l) {
      const n = w.num[l], t = targets(260, n); if (!t.length) return false;
      for (let i = 0; i < n; i++) { const e = t[i % t.length], a = Math.atan2(e.y - S.y, e.x - S.x) + (i >= t.length ? rnd(-.22, .22) : 0); sh.push({ k: 'shot', x: S.x, y: S.y, vx: Math.cos(a) * 300, vy: Math.sin(a) * 300, r: 10, dmg: w.dmg[l], p: w.pierce[l], life: 1.1, a, h: null }); }
      hook('sfx', 'shot');
    },
    fork(w, l) {
      const n = w.num[l], six = l === 4;
      for (let i = 0; i < n; i++) { const a = S.dir + (six ? i * TAU / 6 : (i - (n - 1) / 2) * .26); sh.push({ k: 'fork', x: S.x, y: S.y, vx: Math.cos(a) * 340, vy: Math.sin(a) * 340, r: 17, dmg: w.dmg[l], p: 999, life: .95, a, h: null }); }
      hook('sfx', 'fork');
    },
    kiss(w, l) { hook('kiss', w.r[l]); area(S.x, S.y, w.r[l], w.dmg[l], 210); },
    skull(w, l) {
      const c = crowd(205); if (!c) return false;
      for (let i = 0; i < w.num[l]; i++) { const e = i ? crowd(215, 3) || c : c; bomb.push({ k: 'skull', sx: S.x, sy: S.y, x: e.x + rnd(-12, 12), y: e.y + rnd(-12, 12), t: 0, d: .5 + i * .09, r: w.r[l], dmg: w.dmg[l], kb: 90 }); }
      hook('sfx', 'toss');
    },
    tail(w, l) {
      const R = w.r[l], sides = w.both[l] ? [S.face, -S.face] : [S.face];
      sides.forEach((s, i) => { hook('tail', s, R, i * .12); each(S.x + s * R * .5, S.y, R * .62, (e, dx, dy) => { if (Math.abs(e.y - S.y) < 40 + e.r && (e.x - S.x) * s > -12) hurtFoe(e, w.dmg[l], 130); }); });
    },
  };

  /* ---- 強化 ---- */
  function recalc() {
    const p = S.pa; S.atk = POWER.atk + .1 * (p.neck || 0); S.cd = POWER.cd * Math.pow(.93, p.bow || 0); S.spd = S.ch.spd * (1 + .08 * (p.boots || 0));
    S.crit = .04 + .07 * (p.choker || 0); S.regen = .4 * (p.tights || 0); S.mag = 54 * (1 + .3 * (p.light || 0));
    const m = (S.ch.hp + POWER.hp + 20 * (p.fur || 0)) * (S.gold ? GOLD.hp : 1) * (S.mino ? SILVER.hp : 1); if (m > S.mhp) S.hp += m - S.mhp; S.mhp = m;
  }
  function choices(plus) {
    const own = Object.keys(S.we), pool = [];
    for (const k in WEAPONS) {
      const l = S.we[k] || 0;
      if (l >= MAX_LV || (!l && (WEAPONS[k].sig || own.length >= MAX_WEAPONS))) continue;
      pool.push({ k, w: 1, lv: l, w8: l ? 1.25 : own.length < 3 ? 1.5 : 1 });
    }
    for (const k in PASSIVES) { const l = S.pa[k] || 0; if (l < MAX_PLV) pool.push({ k, w: 0, lv: l, w8: l ? .95 : .8 }); }
    const out = []; let needW = true;
    while (out.length < 3 && pool.length) {
      const c = needW && pool.some(o => o.w) ? pool.filter(o => o.w) : pool; needW = false;
      let r = Math.random() * c.reduce((a, o) => a + o.w8, 0), i = 0; while ((r -= c[i].w8) > 0 && i < c.length - 1) i++;
      out.push(c[i]); pool.splice(pool.indexOf(c[i]), 1);
    }
    while (out.length < 3) out.push(out.some(o => o.k === '_milk') ? { k: '_fan', lv: 0 } : { k: '_milk', lv: 0 });
    for (const o of out) {
      const mx = o.w ? MAX_LV : MAX_PLV; o.to = o.k[0] === '_' ? 0 : Math.min(mx, o.lv + (plus ? 2 : 1)); o.max = mx;
      if (o.k === '_milk') { o.n = 'いちごミルク'; o.d = 'HPを半分回復する'; } else if (o.k === '_fan') { o.n = 'ファンサービス'; o.d = 'スコア +500'; }
      else if (o.w) { o.n = WEAPONS[o.k].n; o.d = WEAPONS[o.k].d[o.lv ? o.to - 1 : 0]; } else { o.n = PASSIVES[o.k].n; o.d = PASSIVES[o.k].d(o.to - o.lv); }
    }
    out.sort(() => Math.random() - .5);
    if (plus) return out; // ボスのごほうびには出ない
    const sp = [], L = S.luck, help = S.hp < S.mhp * .5, put = (k, n) => sp.push({ k: '_' + k, sp: k, w: 0, lv: 0, to: 0, n }); // 金と銀のカード。当たりはスタートのときに決まっている。HPが半分を切ったら、予定のレベルを待たずに助けにくる
    if (CARD_PER === 'level') { if (!L.gold && Math.random() < GOLD.rate) L.gold = S.lv; if (!(L.silver && !S[L.kind]) && Math.random() < SILVER.rate) { L.silver = S.lv; L.kind = S[L.kind] ? (L.kind === 'rin' ? 'mino' : 'rin') : L.kind; } }
    if (!S.gold && L.gold && (help || S.lv >= L.gold)) put('gold', GOLD.n); for (const k of ['rin', 'mino']) if (!S[k] && L.silver && L.kind === k && (help || S.lv >= L.silver)) put(k, SILVER[k]);
    out.splice(3 - sp.length); out.unshift(...sp);
    return out;
  }
  function choose(o) {
    if (o.sp === 'gold') { S.gold = 1; S.pal = [0, 1].map(i => ({ pal: 1, i, x: S.x, y: S.y, vx: 0 })); }
    else if (o.sp === 'rin') S.rin = 1; else if (o.sp === 'mino') { S.mino = 1; S.hp *= SILVER.hp; S.mhp *= SILVER.hp; } // 今のHPも、HPの上限も2倍
    else if (o.k === '_milk') heal(S.mhp * .5); else if (o.k === '_fan') S.bonus += 500;
    else if (o.w) { S.we[o.k] = o.to; S.cdT[o.k] = S.cdT[o.k] || .25; } else S.pa[o.k] = o.to;
    recalc(); S.ask = null; S.inv = Math.max(S.inv, .8);
  }

  function blast(push) { // カードの2人がかけつけた衝撃波。push なら、はじくだけ
    for (const o of en.slice()) { if (o.dead) continue; const dx = o.x - S.x, dy = o.y - S.y, d = Math.hypot(dx, dy) || 1; if (d > 480) continue; if (o.boss) { if (!push) hurtFoe(o, 60); } else if (push) { o.kx += dx / d * 620; o.ky += dy / d * 620; } else { o.hp = 0; kill(o); } } eb.length = 0; S.inv = Math.max(S.inv, 1.5);
  }

  /* ---- 敵を出す ---- */
  function edge(m = 34) { // 画面のすぐ外。進む方向から少し多めに
    const hw = view.w / 2 + m, hh = view.h / 2 + m; let a = rnd(TAU); if (S.moving && Math.random() < .35) a = S.dir + rnd(-.9, .9);
    const c = Math.cos(a), s = Math.sin(a), k = Math.min(hw / Math.abs(c || 1e-6), hh / Math.abs(s || 1e-6)); return [S.x + c * k, S.y + s * k];
  }
  function spawn(k, x, y, elite) {
    const f = FOES[k]; if (x === undefined) [x, y] = edge(); const m = hpScale(S.t);
    const e = { id: id++, k, x, y, hp: f.hp * m * (elite ? 5 : 1), r: f.r * (elite ? 1.45 : 1), spd: f.spd * rnd(.88, 1.14) * (1 + Math.min(.45, S.t / 900)), dmg: f.dmg * (elite ? 1.4 : 1), xp: f.xp * (elite ? 8 : 1), kx: 0, ky: 0, slow: 0, frz: 0, fl: 0, g: 0, wi: 0, pl: 0, t: rnd(9), st: 0, stT: rnd(1, 2.4), face: 1, sc: elite ? 1.45 : 1, elite: !!elite, fall: f.fall };
    e.mhp = e.hp; en.push(e); return e;
  }
  function spawnBoss() {
    const n = S.bossNo++, b = BOSSES[n % 3], loop = Math.floor(n / 3), [x, y] = [S.x + rnd(-60, 60), S.y - view.h / 2 - 70];
    const hp = b.hp * bossHp(Math.max(90, S.t));
    const e = { id: id++, k: b.id, boss: b, x, y, hp, mhp: hp, r: b.r, spd: b.spd + loop * 5, dmg: b.dmg, kx: 0, ky: 0, slow: 0, frz: 0, fl: 0, g: 0, wi: 0, pl: 0, t: 0, st: 0, stT: 2.2, face: 1, sc: 1, no: n, q: 0, fall: b.fall };
    en.push(e); bosses.push(e); hook('boss', e);
  }
  function shootE(x, y, a, sp, d) { if (eb.length < 170) eb.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 6.5, d, life: 6 }); }
  function bossAI(e, dt, dx, dy, d) {
    e.stT -= dt;
    if (e.st === 0) { // 追いかける
      const k = d > 90 ? 1 : .35; e.x += dx / d * e.spd * k * dt; e.y += dy / d * e.spd * k * dt;
      if (e.stT <= 0) {
        hook('say', e, pick(e.boss.say)); const kind = e.no % 3, r = (e.q++) % 4;
        if (r === 0) { e.st = 1; e.stT = .55; } // 輪っか
        else if (r === 1) { e.st = kind === 2 ? 5 : 3; e.stT = .75; e.a = Math.atan2(dy, dx); e.n = 0; if (kind !== 2) hook('aim', e); }
        else if (r === 2) { e.st = 2; e.stT = .5; }
        else { e.st = kind === 0 ? 1 : 6; e.stT = .5; e.n = 0; e.a = rnd(TAU); }
      }
    } else if (e.st === 1 && e.stT <= 0) {
      const n = 8 + e.no * 3, o = rnd(TAU); for (let i = 0; i < Math.min(26, n); i++) shootE(e.x, e.y, o + i * TAU / Math.min(26, n), 88 + e.no * 5, 10); hook('sfx', 'ring'); e.st = 0; e.stT = 2.1;
    } else if (e.st === 2 && e.stT <= 0) { // なかまを呼ぶ
      const k = ['fast', 'tank', 'star'][e.no % 3], n = k === 'fast' ? 9 : k === 'tank' ? 4 : 6;
      for (let i = 0; i < n; i++) { const a = i * TAU / n; spawn(k, e.x + Math.cos(a) * 62, e.y + Math.sin(a) * 62); } hook('sfx', 'call'); e.st = 0; e.stT = 2.4;
    } else if (e.st === 3) { if (e.stT <= 0) { e.st = 4; e.stT = .7; hook('sfx', 'dash'); } } // ため → 突進
    else if (e.st === 4) { e.x += Math.cos(e.a) * 330 * dt; e.y += Math.sin(e.a) * 330 * dt; if (e.stT <= 0) { e.st = 0; e.stT = 1.7; } }
    else if (e.st === 5) { // かみなり（足もとに予告）
      if (e.stT <= 0) { bomb.push({ k: 'bolt', x: S.x + S.vx * .35 + rnd(-12, 12), y: S.y + S.vy * .35 + rnd(-12, 12), t: 0, d: .85, r: 44, dmg: 16 }); hook('sfx', 'bolt0'); e.stT = .32; if (++e.n >= 5 + Math.floor(e.no / 3) * 2) { e.st = 0; e.stT = 1.9; } }
    } else if (e.st === 6) { // うずまき／3方向
      if (e.stT <= 0) {
        if (e.no % 3 === 1) { const a = Math.atan2(dy, dx); for (let i = -1; i < 2; i++) shootE(e.x, e.y, a + i * .3, 128, 10); e.stT = .34; if (++e.n >= 5) { e.st = 0; e.stT = 1.9; } }
        else { for (let i = 0; i < 3; i++) shootE(e.x, e.y, e.a + i * TAU / 3, 96, 10); e.a += .33; e.stT = .11; if (++e.n >= 20) { e.st = 0; e.stT = 2; } }
        hook('sfx', 'throw');
      }
    }
  }
  function director(dt) {
    S.nextBoss -= dt; if (S.nextBoss < 3 && !S.warned) { S.warned = true; hook('warn', BOSSES[S.bossNo % 3]); }
    if (S.nextBoss <= 0) { S.nextBoss = BOSS_EVERY; S.warned = false; spawnBoss(); }
    const alive = en.length, slow = bosses.length ? .36 : 1; S.sp += spawnRate(S.t) * slow * dt;
    while (S.sp >= 1) {
      S.sp--; if (alive >= aliveCap(S.t)) continue; const l = Object.keys(FOES).filter(k => S.t >= FOES[k].from); let r = Math.random() * l.reduce((a, k) => a + FOES[k].w, 0), k = l[0]; for (const q of l) { k = q; if ((r -= FOES[q].w) <= 0) break; } spawn(k);
    }
    S.ev -= dt;
    if (S.ev <= 0 && !bosses.length && S.nextBoss > 6) { // ときどきイベント
      S.ev = rnd(20, 27); const r = Math.random();
      if (r < .4) { const n = Math.min(26, 14 + S.t / 22 | 0), hw = view.w / 2 + 26, hh = view.h / 2 + 10; for (let i = 0; i < n; i++) { const a = i * TAU / n; spawn('ten', S.x + Math.cos(a) * hw * 1.05, S.y + Math.sin(a) * hh * .92); } hook('event', 'かこまれた！'); }
      else if (r < .75) { const s = Math.random() < .5 ? 1 : -1, n = Math.min(20, 9 + S.t / 26 | 0); for (let i = 0; i < n; i++) spawn('fast', S.x + s * (view.w / 2 + 30 + (i % 3) * 26), S.y + (i - n / 2) * 24); hook('event', 'いそぎ天使の行列！'); }
      else { for (let i = 0; i < 1 + (S.t > 170); i++) spawn('tank', undefined, undefined, true); hook('event', 'でっかい天使がきた！'); }
    }
  }

  /* ---- 1コマ進める ---- */
  function step(dt, inp) {
    if (S.over || S.ask) return;
    S.t += dt; S.inv -= dt; S.killGap += dt; if (S.combo && S.t - S.lastK > COMBO_GAP) { S.combo = 0; hook('combo', 0); }
    if (S.fever > 0) { S.fever -= dt; if (S.fever <= 0) { S.inv = 1; hook('feverEnd'); } }
    if (S.regen) heal(S.regen * dt);
    // 移動
    const m = Math.hypot(inp.x, inp.y), sp = S.spd * (S.fever > 0 ? 1.22 : 1), k = Math.min(1, dt * 13); S.moving = m > .12;
    S.vx += (inp.x * sp - S.vx) * k; S.vy += (inp.y * sp - S.vy) * k; S.x += S.vx * dt; S.y += S.vy * dt;
    if (S.moving) { S.dir = Math.atan2(inp.y, inp.x); if (Math.abs(inp.x) > .15) S.face = inp.x > 0 ? 1 : -1; S.walked += m * dt; }
    build(); director(dt);
    // わざ
    for (const w in S.we) {
      const l = S.we[w] - 1, W = WEAPONS[w]; if (!FIRE[w]) continue;
      if ((S.cdT[w] -= dt) <= 0) S.cdT[w] = FIRE[w](W, l) === false ? .12 : cdOf(W, l);
    }
    if (S.we.guard) {
      const l = S.we.guard - 1, W = WEAPONS.guard, n = W.num[l], R = W.r[l]; S.ga += W.spd[l] * dt * (S.fever > 0 ? 1.6 : 1); S.gR = R; S.gN = n;
      for (let i = 0; i < n; i++) { const a = S.ga + i * TAU / n; each(S.x + Math.cos(a) * R, S.y + Math.sin(a) * R, 13, e => { if (e.g <= 0) { e.g = .42; hurtFoe(e, W.dmg[l], 90); } }); }
    }
    if (S.we.wire) { const l = S.we.wire - 1, W = WEAPONS.wire; S.wR = W.r[l]; each(S.x, S.y, W.r[l], e => { if (e.wi <= 0) { e.wi = .42 * S.cd; hurtFoe(e, W.dmg[l], 12); } }); }
    if (S.gold) { // みのキュアとりんキュアが飛びまわる。ぶつかった天使にもダメージ
      S.pa2 += dt * (S.fever > 0 ? 3.6 : 2.5);
      for (const c of S.pal) {
        const a = S.pa2 + c.i * Math.PI, R = GOLD.r + 14 * Math.sin(S.t * 1.9 + c.i * 2.2), q = Math.min(1, dt * 11), px = c.x; c.x += (S.x + Math.cos(a) * R - c.x) * q; c.y += (S.y - 8 + Math.sin(a) * R * .84 - c.y) * q; c.vx = (c.x - px) / dt;
        each(c.x, c.y, 20, e => { if (e.pl <= 0) { e.pl = .45; hurtFoe(e, GOLD.touch, 120, c.x, c.y); } });
      }
    }
    if (S.we.swarm) {
      const l = S.we.swarm - 1, W = WEAPONS.swarm; while (bats.length < W.num[l]) bats.push({ x: S.x, y: S.y, vx: 0, vy: 0, tg: null, c: 0, t: rnd(9), i: bats.length });
      const v = W.spd[l] * (S.fever > 0 ? 1.5 : 1) / Math.sqrt(S.cd);
      for (const b of bats) {
        b.t += dt; b.c -= dt; if (b.tg && (b.tg.dead || Math.hypot(b.tg.x - S.x, b.tg.y - S.y) > 300)) b.tg = null;
        if (!b.tg && b.c <= 0) { const t = targets(215, 10); if (t.length) b.tg = pick(t); }
        let gx, gy; if (b.tg) { gx = b.tg.x; gy = b.tg.y; } else { const a = b.t * 2.4 + b.i * TAU / bats.length; gx = S.x + Math.cos(a) * 46; gy = S.y + Math.sin(a) * 40; }
        const dx = gx - b.x, dy = gy - b.y, d = Math.hypot(dx, dy) || 1, q = Math.min(1, dt * 9), vv = b.tg ? v : Math.min(v, d * 5); b.vx += (dx / d * vv - b.vx) * q; b.vy += (dy / d * vv - b.vy) * q; b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.tg && d < b.tg.r + 11) { hurtFoe(b.tg, W.dmg[l], 60, b.x, b.y); hook('sfx', 'bat'); b.tg = null; b.c = .1; }
      }
    }
    for (const b of bomb) { // 落ちてくるもの
      b.t += dt; if (b.t < b.d) continue; b.dead = true; hook('boom', b);
      if (b.k === 'bolt') { if (Math.hypot(S.x - b.x, S.y - b.y) < b.r + 4) hurt(b.dmg); } else area(b.x, b.y, b.r, b.dmg, b.kb);
    }
    for (const b of sh) {
      b.x += b.vx * dt; b.y += b.vy * dt; if ((b.life -= dt) <= 0) { b.dead = true; continue; }
      each(b.x, b.y, b.r, e => {
        if (b.h && b.h.includes(e.id)) return; if (b.k === 'ice') { if (Math.random() < b.frz && !e.boss) e.frz = 1.3; e.slow = 1.7; }
        hurtFoe(e, b.dmg, b.k === 'fork' ? 60 : 45, b.x - b.vx, b.y - b.vy); (b.h = b.h || []).push(e.id); if (b.p-- <= 0) { b.dead = true; return false; }
      });
    }
    // 敵
    const hw = view.w / 2 + 170, hh = view.h / 2 + 170;
    for (let i = 0; i < en.length; i++) {
      const e = en[i]; if (e.dead) continue; e.t += dt; e.fl -= dt; e.g -= dt; e.wi -= dt; e.pl -= dt; if (e.slow > 0) e.slow -= dt; if (e.frz > 0) e.frz -= dt;
      let dx = S.x - e.x, dy = S.y - e.y; const d = Math.hypot(dx, dy) || 1; if (Math.abs(dx) > 4) e.face = dx > 0 ? 1 : -1;
      if (e.boss) bossAI(e, dt, dx, dy, d);
      else {
        if (Math.abs(dx) > hw || Math.abs(dy) > hh) { [e.x, e.y] = edge(); continue; }
        const v = e.frz > 0 ? 0 : e.spd * (e.slow > 0 ? .5 : 1); let mx = dx / d, my = dy / d;
        if (e.k === 'preach') {
          if (d < 128) { mx = -mx; my = -my; } else if (d < 172) { const q = mx; mx = -my * .6; my = q * .6; }
          if (e.frz <= 0 && (e.stT -= dt) <= 0 && d < 260) { e.stT = rnd(2.6, 3.6); shootE(e.x, e.y, Math.atan2(dy, dx), 96, 9); hook('scold', e); }
        } else if (e.k === 'star') {
          e.stT -= dt; if (e.st === 0 && d < 185 && e.stT <= 0) { e.st = 1; e.stT = .6; e.a = Math.atan2(dy, dx); }
          else if (e.st === 1) { mx = my = 0; if (e.stT <= 0) { e.st = 2; e.stT = .75; } }
          else if (e.st === 2) { mx = Math.cos(e.a) * 4.6; my = Math.sin(e.a) * 4.6; if (e.stT <= 0) { e.st = 0; e.stT = 1.5; } }
        } else if (e.k === 'fast') { const w = Math.sin(e.t * 5) * .5, q = mx; mx -= my * w; my += q * w; }
        e.x += (mx * v + e.kx) * dt; e.y += (my * v + e.ky) * dt; const f = Math.pow(.004, dt); e.kx *= f; e.ky *= f;
        for (let j = nxt[i], c = 0; j >= 0 && c < 4 && i < nxt.length; j = nxt[j], c++) { const o = en[j]; if (!o || o.dead) continue; const ax = e.x - o.x, ay = e.y - o.y, q = (e.r + o.r) * .82, D = ax * ax + ay * ay; if (D < q * q && D > .01) { const s = Math.sqrt(D), u = (q - s) / s * .28; e.x += ax * u; e.y += ay * u; o.x -= ax * u; o.y -= ay * u; } }
      }
      if (d < e.r * .78 + 10) { if (S.fever > 0) { if (e.g <= 0) { e.g = .3; hurtFoe(e, 40, 160); } } else if (e.frz <= 0) hurt(e.dmg); }
    }
    for (const b of eb) { b.x += b.vx * dt; b.y += b.vy * dt; const d = Math.hypot(b.x - S.x, b.y - S.y); if ((b.life -= dt) <= 0 || d > 620) b.dead = true; else if (d < b.r + 9) { if (S.fever <= 0) hurt(b.d); b.dead = true; } }
    // ひろう
    for (const g of gem) {
      g.a += dt; const dx = S.x - g.x, dy = S.y - g.y, d = Math.hypot(dx, dy); if (!g.m && d < S.mag * (S.fever > 0 ? 2 : 1)) g.m = 1;
      if (g.m) { g.m += dt * 9; const v = 130 + g.m * 85; if (d < 14 + v * dt) { g.dead = true; getLike(g.v); } else { g.x += dx / d * v * dt; g.y += dy / d * v * dt; } }
    }
    for (const g of item) {
      g.a += dt; const d = Math.hypot(S.x - g.x, S.y - g.y); if (d > 26 || g.a < .35) continue; g.dead = true;
      if (g.k === 'milk') { const h = heal(S.mhp * .3); hook('heal', h, false); } else if (g.k === 'phone') { for (const q of gem) q.m = q.m || 1; hook('buzz'); } else { S.jewel++; hook('sfx', 'jewel'); }
    }
    sweep(en); sweep(sh); sweep(eb); sweep(gem); sweep(item); sweep(bomb);
    if (S.over) return;
    if (S.like >= LIKE_GOAL && S.fever <= 0) { S.like = 0; S.fever = FEVER_TIME; S.fevers++; hook('fever'); return; }
    if (S.jewel > 0) { S.jewel--; S.ask = { list: choices(true), jewel: true }; hook('ask', S.ask); }
    else if (S.xp >= S.need) { S.xp -= S.need; S.lv++; S.need = xpNeed(S.lv); S.ask = { list: choices(false) }; hook('ask', S.ask); }
  }
  function getLike(v) { S.xp += v; S.likes++; if (S.fever <= 0) S.like++; hook('like', v); }
  function sweep(a) { let j = 0; for (let i = 0; i < a.length; i++) if (!a[i].dead) a[j++] = a[i]; a.length = j; }
  const score = () => Math.floor(S.t) * 10 + S.kills * 10 + S.bossKills * 1000 + S.bonus;

  function start(ci) {
    const ch = CHARS[ci]; en = []; sh = []; eb = []; gem = []; item = []; bomb = []; bosses = []; bats = [];
    const roll = c => CARD_PER === 'play' && Math.random() < c.rate ? Math.floor(rnd(c.lv[0], c.lv[1] + 1)) : 0; // 当たりなら、何レベルで出るか
    S = { ch, ci, luck: { gold: roll(GOLD), silver: roll(SILVER), kind: pick(['rin', 'mino']) }, gold: 0, rin: 0, mino: 0, pal: [], pa2: 0, combo: 0, maxCombo: 0, lastK: -9, t: 0, x: 0, y: 0, vx: 0, vy: 0, dir: 0, face: 1, moving: false, walked: 0, hp: ch.hp, mhp: ch.hp, inv: 0, we: { [ch.sig]: 1 }, pa: {}, cdT: { [ch.sig]: .5 }, xp: 0, lv: 1, need: xpNeed(1), like: 0, likes: 0, fever: 0, fevers: 0, kills: 0, bossKills: 0, bonus: 0, dealt: 0, killGap: 9, sp: 0, ev: 22, nextBoss: BOSS_EVERY, bossNo: 0, warned: false, milk: 0, phone: 0, jewel: 0, ga: 0, gR: 0, gN: 0, wR: 0, over: false, ask: null };
    recalc(); for (let i = 0; i < 5; i++) spawn('ten'); return S;
  }
  return { start, step, choose, score, view, blast, get S() { return S; }, get en() { return en; }, get sh() { return sh; }, get eb() { return eb; }, get gem() { return gem; }, get item() { return item; }, get bomb() { return bomb; }, get bosses() { return bosses; }, get bats() { return bats; }, spawnBoss: () => spawnBoss() };
}
