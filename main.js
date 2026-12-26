'use strict';
/* 画面の切りかえ・操作・記録。ゲームの中身は sim.js、絵は view.js、全画面の演出は show.js、音は audio.js、ランキングの保存は rank.js */
{
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], br = s => s.replace(/([をにがはでとのて、。！])(?=[^ぁ-ん、。！…♡ー])/g, '$1\u200b'), fmt = n => n.toLocaleString('ja-JP');
  const VER = 'v0.8';
  const ICONS = ['fang', 'stomp', 'iceh', 'swarm', 'shot', 'fork', 'guard', 'kiss', 'skull', 'tail', 'wire', 'boots', 'neck', 'bow', 'fur', 'tights', 'light', 'choker', '_milk', '_fan'];
  const COPY = { ruru: '堕ちて\nみる？', modako: 'よそ見は\n禁止♡', mugi: 'ちょっぴり\n悪い子になる？', siori: 'あまいだけじゃ\n物足りないでしょ？' };
  const RANKS = [[42000, 'DEVIL IDOL'], [30000, '伝説の小悪魔'], [20000, 'カリスマ小悪魔'], [12000, '人気上昇中の小悪魔'], [6000, 'いたずら上手な小悪魔'], [2500, 'かけだし小悪魔'], [0, 'うっかり見習い小悪魔']];
  const store = { get(k, d) { try { const v = localStorage.getItem('devil_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('devil_' + k, JSON.stringify(v)); } catch (e) {} } };
  const nick = $('#nick'), stage = $('#stage'), ui = $('#ui'), hud = $('#hud'), toastBox = $('#toast');
  let state = 'title', sel = 0, sim = null, H = 760, k = 1, left = 0, top = 0, last = 0, clock = 0, scale = 1, overT = 0, lockT = 0, asked = null, ready = false, quality = 0, slowN = 0, pinch = 0, IM = {}, run = null, from = 'title', busy = false, rkId = 0;
  const stick = { on: false, id: null, x0: 0, y0: 0, dx: 0, dy: 0 }, keys = {}, shown = {};

  /* ---- 大きさ合わせ（スマホは画面いっぱい、パソコンは縦長の枠） ---- */
  function fit() {
    const bw = document.documentElement.clientWidth, bh = document.documentElement.clientHeight; if (!bw || !bh || document.activeElement === nick) return; // 名前を打っている間は、キーボードで高さが変わっても作り直さない
    let sw = bw / bh > .7 ? Math.round(bh * .6) : bw; k = sw / 390; H = bh / k; if (H < 560) { k = bh / 560; sw = 390 * k; H = 560; }
    stage.style.width = sw + 'px'; stage.style.height = bh + 'px'; ui.style.height = H + 'px'; ui.style.transform = k === 1 ? 'none' : `scale(${k})`; ui.style.setProperty('--h', H + 'px'); const r = stage.getBoundingClientRect(); left = r.left; top = r.top;
    const dpr = Math.min(devicePixelRatio || 1, [2.5, 2, 1.5, 1][quality]); if (ready) { View.size(390, H, k * dpr); Show.size(390, H, Math.max(1, Math.min(2, k * (devicePixelRatio || 1), [2, 2, 1.5, 1.2][quality]))); View.gfx = [1, .75, .5, .35][quality]; } if (sim) sim.view.h = H; if (sim && sim.S && state !== 'title' && state !== 'select') View.draw(0, null);
  }

  /* ---- 画面 ---- */
  const show = id => { for (const s of $$('.scr,.ov')) s.classList.toggle('on', s.id === id || (id === 'how' && s.id === 'title') || (id === 'entry' && s.id === 'result')); };
  function go(s) {
    state = s; stickOff();
    if (s === 'title') { sim = null; hud.classList.remove('on'); show('title'); best(); Snd.music('title'); }
    else if (s === 'select') { sim = null; hud.classList.remove('on'); show('select'); choose(sel); Snd.music('title'); }
    else if (s === 'play') show(null);
  }
  function best() { const b = store.get('best', null); $('#tBest').textContent = (b ? `ベスト ${fmt(b.s)}（${CHARS[b.c].name}）・` : '') + VER; }
  const pos = n => { const i = ICONS.indexOf(n); return `--x:${i % 5};--y:${i / 5 | 0}`; };
  function choose(i, pop = true) {
    sel = (i + 4) % 4; const c = CHARS[sel], s = $('#select'); store.set('char', sel); s.style.setProperty('--c', c.color); const b = $('.hero .bu'); b.src = `a/bust_${c.id}.webp`; if (pop) { b.classList.remove('in'); void b.offsetWidth; b.classList.add('in'); }
    $('.nm b').textContent = c.name; $('.nm span').textContent = c.jp; $('.hero p').textContent = COPY[c.id]; $('.info h3').textContent = WEAPONS[c.sig].n; $('.info p').textContent = br(c.skill);
    $$('.info .hp5').forEach((e, j) => e.style.setProperty('--n', c.bar[j])); $$('.th button').forEach((e, j) => { e.classList.toggle('me', j === sel); e.setAttribute('aria-pressed', j === sel); });
  }
  function begin() {
    sim = createSim(hooks); sim.start(sel); sim.view.w = 390; sim.view.h = H; Show.clear(); View.begin(sim); stage.className = ''; scale = 1; for (const q in shown) delete shown[q];
    hud.classList.add('on'); $('#boss').classList.remove('on'); $('#dvl').classList.remove('on'); $('#low').classList.remove('on'); $('#warn').classList.remove('on'); toastBox.textContent = ''; $('#hint').classList.remove('off'); go('play'); paint(); View.draw(0, null); Snd.music('play'); const c = CHARS[sel]; scene('go', { c: c.color, im: IM[c.id] });
  }
  function scene(name, o, after) { state = 'cut'; stickOff(); Snd.duck(true); Show.run(name, o, () => { if (state !== 'cut') return; Snd.duck(false); state = 'play'; last = performance.now(); if (sim) mood(); if (after) after(); if (document.hidden) pause(); }); } // ゲームを止めて全画面の演出を見せる
  function mood() { // 背景と曲を今の状態に合わせる
    const S = sim.S, boss = sim.bosses.some(b => !b.dead), fv = S.fever > 0; stage.classList.toggle('sky', boss); stage.classList.toggle('rain', fv); View.floor = fv ? .07 : boss ? .11 : 1; $('#dvl').classList.toggle('on', fv); $('#boss').classList.toggle('on', boss); Snd.music(fv ? 'fever' : boss ? 'boss' : S.gold || (S.rin && S.mino) ? 'cure' : 'play');
  }
  function toast(src, w, text, c = '') { toastBox.textContent = ''; let e; if (src) { e = new Image(); e.src = src; e.width = w; e.alt = text || ''; } else { e = document.createElement('p'); e.className = 'pop o2 ' + c; e.textContent = text; } toastBox.append(e); clearTimeout(toast.t); toast.t = setTimeout(() => { toastBox.textContent = ''; }, 1750); }
  function build(box) { // いま持っている わざ・アイテム
    box.textContent = ''; const S = sim.S; for (const [q, c, n] of [[S.gold, 'au', GOLD.n], [S.rin, 'rin', SILVER.rin], [S.mino, 'mino', SILVER.mino]]) if (q) { const s = document.createElement('span'); s.innerHTML = `<i class="ic ${c}"></i>`; s.title = n; box.append(s); } for (const [o, it] of [[S.we, 0], [S.pa, 1]]) for (const n in o) { const s = document.createElement('span'), i = document.createElement('i'), b = document.createElement('b'); i.className = 'ic' + (it ? ' it' : ''); i.style.cssText = pos(n); b.className = 'pop'; b.textContent = o[n]; s.append(i, b); s.title = (it ? PASSIVES : WEAPONS)[n].n; box.append(s); }
  }

  /* ---- ゲームからのお知らせ ---- */
  const V = View.on, P = (n, o) => Snd.play(n, o), PRAISE = { 30: 1, 80: 2, 150: 3, 300: 4, 500: 5 };
  const hooks = {
    sfx: P, hit(e, v, c) { V.hit(e, v, c); P(c ? 'crit' : 'hit'); }, kill(e) { V.kill(e); P('kill'); }, like() { P('like'); }, bite(...a) { V.bite(...a); P('bite'); }, kiss(r) { V.kiss(r); P('kiss'); }, tail(...a) { V.tail(...a); P('tail'); },
    boom(b) { V.boom(b); P(b.k === 'boot' ? 'boot' : b.k === 'skull' ? 'boom' : 'bolt'); }, heal(v, small) { V.heal(v, small); if (!small) P('heal'); }, hurt(v) { V.hurt(v); P('hurt'); try { navigator.vibrate && navigator.vibrate(40); } catch (e) {} },
    combo(n) { V.combo(n); const c = PRAISE[n] || (n > 500 && n % 300 === 0 ? 5 : 0); if (c) { Snd.say('c' + c, 2); P(c > 3 ? 'cheer' : 'yay', { v: .7 }); toast(null, 0, `${n}コンボ！${['', 'いいね！', 'かわいい！', 'すごすぎ！', 'もはや魔王！', 'だれか止めて！'][c]}`, 'c' + c); } },
    say(e, t) { V.say(e, t); Snd.say(e.boss.id + e.boss.say.indexOf(t), 2); }, scold(e) { V.scold(e); P('scold'); }, buzz() { V.buzz(); P('buzz'); toast(null, 0, 'バズった！いいね全回収♡', 'c2'); }, event(t) { P('event'); toast(null, 0, t, 'ev'); },
    warn(b) { const w = $('#warn'); w.querySelector('span').textContent = b.name + ' がくる！'; w.classList.add('on'); setTimeout(() => w.classList.remove('on'), 3000); P('warn'); },
    boss(e) { $('#boss b').textContent = e.boss.name; scene('boss', { n: e.boss.name, s: e.k, i: e.no % 3 + 1 }); }, bossDown(e) { V.bossDown(e); P('bossdown'); Snd.say('downed', 4); setTimeout(() => Snd.say(e.boss.id + 'e', 4), 1300); Show.over('down'); scale = .25; setTimeout(() => { scale = 1; }, 1100); setTimeout(() => { if (sim && !sim.S.over && state === 'play') mood(); }, 60); setTimeout(() => { if (state === 'play') toast('a/k_nextlv.webp', 206, 'つぎのステージへ'); }, 2700); },
    fever() { V.fever(); const c = sim.S.ch; scene('devil', { c: c.color, i: sim.S.ci, im: IM[c.id], w: COPY[c.id].split('\n') }, () => { V.fever(); toast('a/k_mission.webp', 214, '120いいね達成！'); }); },
    feverEnd() { P('feverEnd'); mood(); },
    ask(a) { // レベルアップ。金や銀のカードがあれば、先に登場の演出
      const sp = a.list.filter(o => o.sp).map(o => o.sp), au = sp.includes('gold'); stickOff(); Snd.duck(true); asked = a; deal(a, au, sp.length); if (!sp.length) return open(a, au, 0); state = 'cut'; Show.run(au ? 'goldIn' : 'silverIn', { k: sp }, () => open(a, au, sp.length));
    },
    over() { V.over(); P('over'); Snd.stop(.2); state = 'over'; overT = 0; stickOff(); Rank.list(true).catch(() => {}); $('#low').classList.remove('on'); Show.clear(); Show.over('gaan'); },
  };
  function deal(a, au, sp) { // 選ぶカードをならべる
    const L = $('#level'), box = $('#level .cards'), S = sim.S; L.className = 'ov' + (au ? ' au' : sp ? ' ag' : '') + ` n${sp}`; $('#level .lv').style.display = a.jewel ? 'none' : ''; $('#level .gj').style.display = a.jewel ? '' : 'none'; box.textContent = '';
    $('#level h2').innerHTML = au ? '奇跡の黄金カード！！' : sp ? 'レアな銀色カード！！' : a.jewel ? 'ボスを堕としたごほうび♡<br>えらぶと2レベルアップ！' : `Lv.${S.lv} どれで強くなる？`;
    a.list.forEach((o, i) => { const b = o.sp ? special(o) : plain(o); b.onclick = () => take(i); box.append(b); }); build($('#level .mine'));
  }
  function lettering(str, size, sty, font, cls = '') { const q = Show.txt(str, size, sty, font), c = document.createElement('canvas'); c.width = q.c.width; c.height = q.c.height; c.getContext('2d').drawImage(q.c, 0, 0); c.style.cssText = `width:${q.w}px;height:${q.h}px;margin:${-(q.h - size * 1.06) / 2}px ${-size * .22}px`; c.className = 'lt ' + cls; c.setAttribute('aria-hidden', 'true'); return c; }
  function special(o) { // 金・銀のカード
    const au = o.sp === 'gold', mi = o.sp === 'mino', b = document.createElement('button'), T = (...l) => { const r = document.createElement('span'); r.className = 'ln'; r.append(...l); return r; }; b.className = `card sp ${au ? 'au' : 'ag ' + o.sp}`; b.setAttribute('aria-label', au ? `黄金カード ${GOLD.n} HP×${GOLD.hp}、全てのダメージ+${GOLD.dmg}、りんとみのが悪魔の周りをとびまわる` : mi ? `銀色カード ${SILVER.mino} 今のHP×${SILVER.hp}倍` : `銀色カード ${SILVER.rin} 全てのダメージ${SILVER.dmg}倍`);
    b.innerHTML = `<span class="foil"><i class="ry"></i><i class="ho"></i></span><img class="ch" src="a/cure_${au ? 'duo' : o.sp}.webp" alt=""><span class="tx"></span>${'<i class="tw"></i>'.repeat(au ? 7 : 5)}`; const t = b.querySelector('.tx');
    if (au) { t.append(T(lettering('黄金カード', 26, 'gold', 'd', 'bob')), T(lettering('みのキュア、', 18, 'white', 'p')), T(lettering('りんキュアが', 18, 'white', 'p')), T(lettering('助けにきたよ！！', 20, 'pink', 'p')), T(lettering(`HP×${GOLD.hp}`, 34, 'red', 'd', 'thr')), T(lettering('全ての', 14, 'white', 'd'), lettering(`ダメージ+${GOLD.dmg}`, 16, 'red', 'd', 'thr'))); const p = document.createElement('span'); p.className = 'nt pop'; p.innerHTML = 'りんとみのが悪魔の周りをとびまわる'; b.append(p); }
    else t.append(T(lettering('銀色カード', 19, 'silver', 'd', 'bob')), T(lettering(mi ? 'みのキュア' : 'りんキュア', 27, mi ? 'pink' : 'gold', 'd'), lettering('カード', 14, mi ? 'pink' : 'gold', 'd')), T(lettering(mi ? '今のHP' : '全てのダメージ', mi ? 24 : 19, 'aqua', 'd')), T(lettering(mi ? `×${SILVER.hp}倍` : `${SILVER.dmg}倍`, 38, 'red', 'd', 'thr'))); return b;
  }
  function plain(o) {
    const b = document.createElement('button'), mx = o.to && o.to === o.max; b.className = 'card' + (mx ? ' max' : ''); b.innerHTML = `<span class="tile"><i class="ic${o.w ? '' : ' it'}" style="${pos(o.k)}"></i></span><span><span class="tg"></span><h3 class="pop"></h3><p></p></span>`; const t = b.querySelector('.tg');
    const tag = (s, c) => { const e = document.createElement('em'); e.className = c; e.textContent = s; t.append(e); }; tag(o.w ? 'わざ' : 'アイテム', o.w ? '' : 'it'); if (o.to) { if (mx) tag('MAX', 'mx'); else if (!o.lv) tag('NEW', 'mx'); const h = document.createElement('i'); h.className = 'hp5'; h.style.cssText = `--n:${o.to};width:${o.max * 12}px;margin:0`; t.append(h); }
    b.querySelector('h3').textContent = o.n; b.querySelector('p').textContent = br(o.d); return b;
  }
  function open(a, au, sp) { if (state === 'title' || !asked) return; state = 'level'; lockT = performance.now() + 420; show('level'); if (sp) { P('twinkle'); P('jara'); Show.over('sparkle', { au }); } else { P(a.jewel ? 'jewel' : 'lvup'); if (a.jewel) Snd.say('lv2', 2); Show.over('lvup'); } }
  function take(i) {
    if (state !== 'level' || !asked || performance.now() < lockT || !asked.list[i]) return; const o = asked.list[i], S = sim.S, hp0 = Math.ceil(S.hp); asked = null; sim.choose(o); Show.clear(); show(null);
    if (!o.sp) { P('pick'); Snd.duck(false); state = 'play'; last = performance.now(); return; }
    scene(o.sp + 'Get', { hp0, hp1: Math.ceil(S.hp) }, () => { const mi = o.sp === 'mino'; Show.over('arrive', o.sp === 'gold' ? {} : { l: mi ? ['g1', 'g2', 'sparkp', 'flash'] : ['gstar', 'kspark', 'flash'] }); P('boomL', { v: .9 }); P('twinkle'); if (o.sp === 'gold') V.gold(); else V.cureIn(o.sp); sim.blast(o.sp !== 'gold'); toast(null, 0, o.sp === 'gold' ? `HP×${GOLD.hp}！ ダメージ+${GOLD.dmg}！` : mi ? `HPが${SILVER.hp}倍になった！` : `ダメージ${SILVER.dmg}倍！`, 'c3'); });
  }
  function result() {
    const S = sim.S, sc = sim.score(), b = store.get('best', null), nw = !b || sc > b.s; if (nw) store.set('best', { s: sc, c: S.ci }); run = { s: sc, c: S.ci, t: S.t | 0, done: null }; state = 'result'; regBtn(); hud.classList.remove('on'); stage.className = '';
    $('#result .bu').src = `a/bust_${S.ch.id}.webp`; $('#result .nw').style.display = nw ? '' : 'none'; $('#result .pn').classList.toggle('new', nw); $('#result .no').style.display = 'none'; void $('#result .no').offsetWidth; $('#result .no').style.display = ''; $('#result .tt').textContent = 'いい子に戻されちゃった… 今日のあなたは'; $('#result .rk').textContent = RANKS.find(r => sc >= r[0])[1];
    $('#rK').textContent = fmt(S.kills); $('#rT').textContent = time(S.t); $('#rB').textContent = S.bossKills; $('#rC').textContent = S.maxCombo; build($('#result .mine')); show('result'); Snd.music('title'); lockT = performance.now() + 500; if (nw) { P('fanfR'); P('cheer', { v: .8 }); Show.over('record'); setTimeout(() => Snd.say('rec', 5), 700); } const t0 = performance.now(), out = $('#result .sc'), me = run; (function up() { const q = Math.min(1, (performance.now() - t0) / 900); out.textContent = fmt(Math.round(sc * (1 - (1 - q) ** 3))); if (q < 1 && run === me) requestAnimationFrame(up); })();
  }
  /* ---- ランキング。順位表・名前の登録・ランクインの演出 ---- */
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
  const face = c => { const i = el('i', 'fc' + (c < 0 ? ' no' : '')); if (c >= 0) i.style.backgroundPosition = `${c * 33.3333}% 50%`; return i; }, named = n => el('span', 'na' + (Rank.count(n) > 7 ? ' l' : ''), n);
  const seat = n => { const e = named(n), c = Rank.count(n); e.style.setProperty('--f', (c > 8 ? 13 : Math.min(15, 98 / c)) + 'px'); return e; }; // 表彰台の名前。8文字までは1行、それより長いと2行
  const place = (r, d) => { const n = store.get('name', ''), i = n ? d.scores.findIndex(o => o.name === n) : -1; return i >= 0 ? { rank: i + 1, ...d.scores[i] } : r && r.rank ? { rank: r.rank, name: r.name, score: r.best, c: run ? run.c : 0 } : null; };
  function regBtn() { // 結果画面の金色のボタン。登録する前は「いまなら何位か」も出す
    const b = $('#bReg0'), d = run && run.done; b.style.display = run && run.s > 0 ? '' : 'none'; b.querySelector('span').textContent = d ? 'ランキングを見る' : 'ランキングに登録'; b.querySelector('em').textContent = d ? `${d.rank}位！` : ''; if (d) return;
    const r = run, put = () => { if (run === r && !r.done) { const g = Rank.guess(r.s, store.get('name', '')); b.querySelector('em').textContent = g ? `いまなら${g}位！` : ''; } }; Rank.list().then(put, () => {});
  }
  function chart(d, r) { // 1〜3位は表彰台、4位からは一覧、いちばん下に自分
    const ol = $('#rank ol'), L = d.scores, me = place(r, d), is = o => o && me && o.name === me.name; podium(L, is); ol.textContent = '';
    L.slice(3).forEach((o, i) => { const l = el('li', is(o) ? 'me' : ''); l.append(el('b', 'pop', i + 4), face(o.c), named(o.name), el('span', 'sc', fmt(o.score))); ol.append(l); });
    for (let i = Math.max(4, L.length + 1); i <= 10; i++) { const l = el('li', 'no'); l.append(el('b', 'pop', i), face(-1), named('空席'), el('span', 'sc', '？？？')); ol.append(l); } // 10位までは空席も見せる
    const m = $('#rank .meb'); m.textContent = ''; if (r && !r.updated) m.append(`${me.name}さんは、前の ${fmt(r.best)} のほうが上！\n（${r.rank}位のまま）`); else if (me) m.append(el('b', 'pop o2', `${me.rank}位`), named(me.name), el('span', 'sc', fmt(me.score))); else m.append('まだ登録していないよ。\n遊んでランクインしよう！');
    const mine = ol.querySelector('.me'); ol.scrollTop = mine ? Math.max(0, mine.offsetTop - ol.offsetTop - ol.clientHeight / 2 + 24) : 0;
  }
  function podium(L, is, wait) {
    const pod = $('#rank .pod'); pod.textContent = ''; for (const n of [2, 1, 3]) {
      const o = L[n - 1], p = el('div', `pl p${n}${is(o) ? ' me' : ''}${o ? '' : ' no'}`), f = el('div', 'ff'), b = el('div', 'bl'); if (n === 1) { const w = new Image(); w.src = 'a/winghf.webp'; w.alt = ''; f.append(w); } f.append(face(o ? o.c : -1)); if (n === 1) f.append(el('i', 'cr'));
      b.append(lettering(String(n), n === 1 ? 38 : 29, ['gold', 'silver', 'red'][n - 1], 'd'), seat(o ? o.name : wait ? '…' : '空席'), el('span', 'sc', o ? fmt(o.score) : wait ? '…' : '？？？')); p.append(f, b); pod.append(p);
    }
  }
  async function openRank(f, r) { // f＝もどる先（title か result）、r＝いま登録した結果
    from = f; state = 'rank'; show('rank'); const id = ++rkId, h = $('#rank h2'); if (!h.firstChild) h.append(lettering('RANKING', 39, 'pink', 'd')); $('#rank header p').textContent = Rank.shared ? '同じ名前は、いちばん高いスコアだけ残るよ' : 'お試し中：この端末の中だけのランキング';
    const note = (t, retry) => { podium([], () => false, true); $('#rank .meb').textContent = retry ? '電波のいいところで、\nもう一回ためしてね' : 'ちょっと待ってね'; const l = el('li', 'ms'), i = new Image(); i.src = 'a/dh.webp'; i.alt = ''; l.append(i, t); if (retry) { const b = el('button', 'mini pop', 'もう一回よみこむ'); b.onclick = () => { P('ui'); openRank(f); }; l.append(b); } $('#rank ol').replaceChildren(l); };
    if (r) return chart(r, r); if (!Rank.cached) note('よみこみ中…'); try { const d = await Rank.list(); if (id === rkId && state === 'rank') chart(d); } catch (e) { if (id === rkId && state === 'rank') note('うまくつながらなかったよ', true); }
  }
  function closeRank() { rkId++; if (from === 'result' && run) { state = 'result'; show('result'); regBtn(); } else go('title'); }
  const oops = t => { $('#entry .er').textContent = t; if (t) P('quack', { v: .7 }); }, tally = () => { const n = Rank.count(Rank.clean(nick.value)), i = $('.nk i'); i.textContent = `${n}/${Rank.MAX}`; i.className = n > Rank.MAX ? 'ov1' : ''; };
  function openEntry() {
    if (!run) return; state = 'entry'; const g = Rank.guess(run.s, store.get('name', '')), f = $('.rs .fc'); f.style.backgroundPosition = `${run.c * 33.3333}% 50%`; $('.rs b').textContent = fmt(run.s); $('.rs em').textContent = g ? `いまなら${g}位！` : ''; nick.value = store.get('name', ''); tally(); oops(''); Show.clear(); show('entry'); Snd.say('nick', 4); if (!nick.value) nick.focus({ preventScroll: true });
  }
  function closeEntry() { nick.blur(); state = 'result'; show('result'); }
  const WHY = { ng_word: 'その名前は使えないみたい。別の名前にしてね', no_name: '名前を入れてね', too_long: '名前をもう少し短くしてね', busy: 'いま混んでるみたい。もう一回押してね', bad_score: 'このスコアは登録できなかったよ', offline: 'うまくつながらなかったよ。もう一回押してね' };
  async function register() {
    if (busy || state !== 'entry' || !run || run.done) return; const n = Rank.clean(nick.value), c = Rank.count(n), b = $('#bReg'), me = run; if (!n) { oops(WHY.no_name); return nick.focus({ preventScroll: true }); } if (c > Rank.MAX) return oops(`${Rank.MAX}文字までにしてね（いま${c}文字）`);
    busy = true; nick.blur(); oops(''); for (const e of [nick, b, $('#bRegX')]) e.disabled = true; b.textContent = '登録中…'; P('coin');
    try {
      const r = await Rank.submit({ name: n, score: me.s, c: me.c, t: me.t }); store.set('name', r.name || n); me.done = r; const id = CHARS[me.c].id; if (!r.updated || !r.rank) openRank('result', r);
      else { state = 'cut'; Snd.duck(true); Show.run('rankin', { n: r.rank, name: r.name || n, s: fmt(r.best), im: IM[id], c: CHARS[me.c].color }, () => { Snd.duck(false); openRank('result', r); Show.over('record', { from: 2.6 }); P('clap'); }); }
    } catch (e) { oops(WHY[e.code] || WHY.offline); } finally { busy = false; for (const e of [nick, b, $('#bRegX')]) e.disabled = false; b.textContent = '登録する'; }
  }
  const time = t => `${t / 60 | 0}:${String(t % 60 | 0).padStart(2, '0')}`;
  function pause() { if (state !== 'play') return; state = 'pause'; stickOff(); build($('#pause .mine')); show('pause'); Snd.duck(true); }
  function resume() { if (state !== 'pause') return; state = 'play'; show(null); Snd.duck(false); last = performance.now(); }

  /* ---- 上の表示。変わったときだけ書きかえる ---- */
  function set(key, v, f) { if (shown[key] !== v) { shown[key] = v; f(v); } }
  const eXp = $('#xp i'), eLv = $('#xp b'), eLk = $('#lk'), eLkB = $('#lk b'), eTm = $('#tm'), eKl = $('#kl b'), eBs = $('#boss'), eDv = $('#dvl');
  function paint() {
    const S = sim.S; set('xp', Math.round(S.xp / S.need * 200) / 200, v => { eXp.style.transform = `scaleX(${Math.min(1, v)})`; }); set('lv', S.lv, v => { eLv.textContent = 'Lv.' + v; }); set('lk', S.fever > 0 ? LIKE_GOAL : Math.min(LIKE_GOAL, S.like), v => { eLk.style.setProperty('--k', v / LIKE_GOAL); eLkB.textContent = `${v}/${LIKE_GOAL}`; });
    set('tm', S.t | 0, v => { eTm.textContent = time(v); }); set('kl', S.kills, v => { eKl.textContent = v; }); set('low', S.hp < S.mhp * .3 && !S.over, v => $('#low').classList.toggle('on', v)); const b = sim.bosses[0]; if (b) set('bs', Math.max(0, Math.round(b.hp / b.mhp * 200) / 200), v => eBs.style.setProperty('--k', v)); if (S.fever > 0) set('fv', Math.round(S.fever / FEVER_TIME * 100) / 100, v => eDv.style.setProperty('--k', v)); { const lo = S.hp < S.mhp * .3 && !S.over, n = performance.now(); if (lo && n > pinch) { if (pinch === 0 || n > pinch + 6000) { toast(null, 0, 'ピンチ！！', 'ev'); Snd.say('yaba', 2); } pinch = n + 1050; P('piri'); } } if (S.walked > 1.2) set('hint', 1, () => $('#hint').classList.add('off'));
  }

  /* ---- 操作 ---- */
  const at = e => [(e.clientX - left) / k, (e.clientY - top) / k];
  function stickOff() { stick.on = false; stick.id = null; stick.dx = stick.dy = 0; }
  stage.addEventListener('pointerdown', e => { if (state !== 'play' || e.target.closest('button') || stick.on) return; const [x, y] = at(e); stick.on = true; stick.id = e.pointerId; stick.x0 = x; stick.y0 = y; stick.dx = stick.dy = 0; try { stage.setPointerCapture(e.pointerId); } catch (_) {} });
  stage.addEventListener('pointermove', e => { if (!stick.on || e.pointerId !== stick.id) return; const [x, y] = at(e); let dx = x - stick.x0, dy = y - stick.y0; const d = Math.hypot(dx, dy); if (d > 46) { stick.x0 += dx * (1 - 46 / d); stick.y0 += dy * (1 - 46 / d); dx *= 46 / d; dy *= 46 / d; } stick.dx = dx / 46; stick.dy = dy / 46; });
  for (const t of ['pointerup', 'pointercancel']) stage.addEventListener(t, e => { if (e.pointerId === stick.id) stickOff(); });
  document.addEventListener('touchmove', e => { if (!(e.target.closest && e.target.closest('.li,#nick'))) e.preventDefault(); }, { passive: false }); for (const t of ['gesturestart', 'contextmenu', 'dblclick', 'dragstart']) document.addEventListener(t, e => { if (e.target !== nick) e.preventDefault(); });
  const KEY = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' };
  addEventListener('keydown', e => {
    if (e.target === nick) { if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); register(); } return; } if (e.code === 'Escape' && !e.repeat && !busy) { if (state === 'rank') return closeRank(); if (state === 'entry') return closeEntry(); }
    if (KEY[e.code]) { keys[KEY[e.code]] = 1; if (state === 'select' && !e.repeat) { if (KEY[e.code] === 'l') { choose(sel - 1); P('ui'); } if (KEY[e.code] === 'r') { choose(sel + 1); P('ui'); } } e.preventDefault(); }
    if (state === 'level' && /^Digit[123]$/.test(e.code)) take(+e.code[5] - 1); if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) state === 'pause' ? resume() : pause(); Snd.init();
  });
  addEventListener('keyup', e => { if (KEY[e.code]) keys[KEY[e.code]] = 0; }); addEventListener('blur', () => { for (const q in keys) keys[q] = 0; stickOff(); });
  const vec = { x: 0, y: 0 };
  function input() { let x = (keys.r || 0) - (keys.l || 0), y = (keys.d || 0) - (keys.u || 0); if (x || y) { const m = Math.hypot(x, y); vec.x = x / m; vec.y = y / m; } else { const m = Math.hypot(stick.dx, stick.dy), q = m < .14 ? 0 : Math.min(1, .35 + m * .8) / m; vec.x = stick.dx * q; vec.y = stick.dy * q; } return vec; }

  /* ---- ボタン ---- */
  for (const t of ['pointerup', 'touchend', 'click']) document.addEventListener(t, () => Snd.init(), { passive: true });
  const tap = (s, f, snd = 'ui') => { $(s).onclick = () => { if (performance.now() < lockT && state === 'result') return; P(snd); f(); }; };
  const wipe = f => { Show.over('bats'); P('whooshB'); setTimeout(f, 380); }; tap('#bStart', () => wipe(() => go('select')), 'start'); tap('#bHow', () => show('how')); tap('#bHowX', () => show('title')); tap('#select .back', () => go('title')); tap('#bGo', begin); tap('#bPause', pause); tap('#bResume', resume); tap('#bQuit', () => { Snd.duck(false); stage.className = ''; go('title'); }); tap('#bAgain', begin); tap('#bChar', () => go('select')); tap('#bHome', () => go('title'));
  tap('#bRank', () => wipe(() => openRank('title'))); tap('#rank .back', closeRank); tap('#bReg0', () => run && run.done ? openRank('result') : openEntry()); tap('#bReg', register, 'uiP'); tap('#bRegX', closeEntry);
  nick.addEventListener('input', () => { tally(); if ($('#entry .er').textContent) $('#entry .er').textContent = ''; }); nick.addEventListener('focus', () => stage.classList.add('typing')); nick.addEventListener('blur', () => { stage.classList.remove('typing'); scrollTo(0, 0); setTimeout(() => { scrollTo(0, 0); fit(); }, 350); });
  function sound(v) { Snd.on = v; store.set('snd', v); $$('.snd').forEach(b => { b.textContent = v ? '音 ON' : '音 OFF'; b.setAttribute('aria-pressed', v); }); } $$('.snd').forEach(b => { b.onclick = () => { sound(!Snd.on); P('ui'); }; });
  $('.th').innerHTML = CHARS.map((c, i) => `<button aria-label="${c.name}" style="background-position:${i * 33.333}% 50%"></button>`).join(''); $$('.th button').forEach((b, i) => { b.onclick = () => { if (i !== sel) { choose(i); P('ui'); Snd.say('k' + sel, 4); } }; });
  let sx = null; $('.hero').addEventListener('pointerdown', e => { sx = e.clientX; }); addEventListener('pointerup', e => { if (sx !== null && state === 'select' && Math.abs(e.clientX - sx) > 36) { choose(sel + (e.clientX < sx ? 1 : -1)); P('ui'); Snd.say('k' + sel, 4); } sx = null; });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); Snd.sleep(true); } else Snd.sleep(false); });

  /* ---- くり返し ---- */
  const mini = $('#mini');
  function frame(now) {
    requestAnimationFrame(frame); const raw = (now - last) / 1000, dt = Math.min(.05, Math.max(0, raw)); last = now; clock += dt;
    if (state === 'play') {
      sim.step(dt * scale, input()); View.draw(dt * scale, stick); if (sim) paint();
      if (raw > .024 && raw < .3) slowN++; else if (slowN > 0) slowN -= .5; if (slowN > 70 && quality < 3) { quality++; slowN = 0; fit(); } // 重いスマホでは少し粗くして軽くする
    } else if (state === 'over') { overT += dt; View.draw(dt * .5, null); if (overT > 2.7) result(); }
    else if (state === 'select') View.mini(mini, CHARS[sel].id, clock);
  }

  /* ---- 読みこみ ---- */
  const load = src => new Promise(r => { let n = 0; (function go() { const i = new Image(); i.onload = () => r(i); i.onerror = () => { ++n < 4 ? setTimeout(go, 700 * n) : r(null); }; i.src = src; })(); });
  async function boot(d) {
    sel = Number.isInteger(d && d.c) ? d.c : store.get('char', 0) % 4 || 0; sound(store.get('snd', true)); fit(); best();
    const urls = ['a/atlas.webp', 'a/floor.webp', 'a/icons.webp', 'a/faces.webp', 'a/winghf.webp', ...CHARS.map(c => `a/bust_${c.id}.webp`), 'a/cure_duo.webp', 'a/cure_mino.webp', 'a/cure_rin.webp', 'a/frame.webp', 'a/frame_au.webp', 'a/frame_ag.webp', 'a/cure_icon.webp', 'a/k_levelup.webp', 'a/k_mission.webp', 'a/k_goodjob.webp', 'a/k_notover.webp', 'a/k_newach.webp', 'a/k_pause.webp', 'a/sky.gif', 'a/rainbow.gif']; let n = 0; const b = $('#bStart');
    const fonts = document.fonts ? Promise.race([Promise.all(['15px "Mochiy Pop One"', '700 15px "Zen Maru Gothic"', '700 15px "Kaisei Decol"', '15px "Lobster"', '15px "Dela Gothic One"', '15px "Reggae One"'].map(f => document.fonts.load(f, '堕ちAa0').catch(() => 0))), new Promise(r => setTimeout(r, 5000))]) : 0;
    const im = await Promise.all(urls.map(u => load(u).then(i => { b.textContent = `よみこみ中 ${Math.round(++n / urls.length * 100)}%`; return i; }))); await fonts; if (!im[0] || !im[1]) { b.textContent = 'もう一度ひらいてね'; return; }
    urls.forEach((u, i) => { IM[u.slice(2, -5)] = im[i]; }); CHARS.forEach(c => { IM[c.id] = IM['bust_' + c.id]; }); View.init($('#cv'), im[0], im[1]); Show.init($('#fx'), { duo: IM.cure_duo, mino: IM.cure_mino, rin: IM.cure_rin, frame: IM.frame, frameAu: IM.frame_au, frameAg: IM.frame_ag }); ready = true; fit(); choose(sel, false); b.textContent = 'あそぶ'; b.disabled = false; Snd.music('title'); requestAnimationFrame(t => { last = t; frame(t); }); setTimeout(() => Show.bake(), 600); Snd.song('title'); Snd.load().then(() => ['play', 'fever', 'boss', 'cure'].reduce((p, n) => p.then(() => Snd.song(n)), Promise.resolve()));
    if (window.__DEV) window.__dev = { get sim() { return sim; }, get state() { return state; }, set state(v) { state = v; if (v === 'play') { show(null); asked = null; } }, mood, paint, begin(i) { if (i !== undefined) sel = i; begin(); }, IM, open, go, pause, take, result, hooks, fit, openRank, openEntry, register, get run() { return run; }, set run(v) { run = v; }, get q() { return quality; } };
  }
  addEventListener('resize', () => requestAnimationFrame(fit)); if (window.visualViewport) visualViewport.addEventListener('resize', () => requestAnimationFrame(fit));
  const hot = window.claude && window.claude.hot; if (hot && hot.snapshot) hot.snapshot(() => ({ c: sel })); if (hot && hot.ready) hot.ready(boot); else boot(hot && hot.data || {});
}
