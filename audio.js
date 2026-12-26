'use strict';
/* 音の係。効果音と声は a/se.mp3・a/voice.mp3 の中から切り出して鳴らし、曲は a/m_*.mp3 をつなぎ目なしでくり返す。
   場所の表は sprite.js。ファイルが読めないときは、下の SYN（その場で合成する簡単な音）で代わりをする */

const Snd = (() => {
  let ac, master, out, bgm, sfx, vox, noise, on = true, want = null, cur = null, chain = 0, chainT = 0, talk = null, cryT = 0, ducked = false, loading = null;
  const last = {}, bank = {}, songs = {}, live = new Set(), PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28];
  const hz = m => 440 * Math.pow(2, (m - 69) / 12), VOL = { bgm: .4, low: .15, sfx: .9, vox: 1.45 };

  /* ---- 読みこみ ---- */
  const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const get = async u => { for (let n = 0; n < 3; n++) { try { const r = await fetch(u); if (r.ok) return await r.arrayBuffer(); } catch (e) {} await new Promise(r => setTimeout(r, 600 * (n + 1))); } return null; };
  const dec = b => new Promise(r => { if (!b || !OC) return r(null); try { const c = new OC(2, 1, 44100), p = c.decodeAudioData(b, r, () => r(null)); if (p && p.catch) p.catch(() => r(null)); } catch (e) { r(null); } });
  function load() { // 効果音と声。はじめのカチッという目印の位置から、再生ソフトごとのズレを測る
    return loading = loading || Promise.all(['se', 'voice'].map(async n => { const b = await dec(await get(`a/${n}.mp3`)); if (!b) return; const d = b.getChannelData(0), m = Math.min(d.length, b.sampleRate * .3 | 0); let p = 0; for (let i = 1; i < m; i++) if (Math.abs(d[i]) > Math.abs(d[p])) p = i; bank[n] = { b, o: Math.abs(d[p]) > .2 ? p / b.sampleRate - .05 : 0 }; }));
  }
  const song = n => songs[n] = songs[n] || get(`a/m_${n}.mp3`).then(dec);

  /* ---- 鳴らす ---- */
  function clip(n, { v = 1, r = 1, at = 0, out } = {}) {
    for (const k in SPRITE) {
      const c = SPRITE[k][n], b = bank[k]; if (!c || !b) continue; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b.b; s.playbackRate.value = r; g.gain.value = v; s.connect(g); g.connect(out || (k === 'voice' ? vox : sfx)); s.start(ac.currentTime + at, Math.max(0, b.o + c[0]), c[1] + .03);
      const o = { s, g, end: ac.currentTime + at + c[1] / r, long: c[1] > .7 }; live.add(o); s.onended = () => { live.delete(o); if (talk && talk.o === o) talk = null; }; return o;
    } return null;
  }
  const fade = (o, t = .06) => { try { o.g.gain.setTargetAtTime(0, ac.currentTime, t / 3); o.s.stop(ac.currentTime + t * 1.6); } catch (e) {} };
  const ok = () => ac && on && ac.state === 'running';
  function say(id, p = 1, o) { // アナウンス。大事なセリフ（p が大きい）が優先
    if (!ok() || (talk && talk.p > p && talk.o.end > ac.currentTime + .1)) return false; if (talk) fade(talk.o); const c = clip(id, o); talk = c && { o: c, p }; if (c) dip(c.end - ac.currentTime, p); return !!c;
  }
  function dip(d, p) { // しゃべる間は曲を小さく。大事なセリフのときは効果音も少しさげて、声を聞こえやすく
    const t = ac.currentTime, low = (g, a, b) => { g.cancelScheduledValues(t); g.setTargetAtTime(a, t, .03); g.setTargetAtTime(b, t + d, .12); }; if (!ducked) low(bgm.gain, VOL.bgm * .5, VOL.bgm); if (p > 2) low(sfx.gain, VOL.sfx * .5, VOL.sfx);
  }
  function cry(v = .5) { const t = performance.now(); if (!ok() || t < cryT || (talk && talk.p > 1)) return; cryT = t + 620 + Math.random() * 900; clip('a' + (1 + Math.random() * 8 | 0), { v, r: .92 + Math.random() * .22 }); }
  function hush() { for (const o of live) if (o.long) fade(o, .12); talk = null; if (ac) { sfx.gain.cancelScheduledValues(ac.currentTime); sfx.gain.setTargetAtTime(VOL.sfx, ac.currentTime + .1, .05); } }

  /* ---- ゲームのできごと → 音 ---- */
  const C = (n, v, r = 1, at = 0) => clip(n, { v, r, at }), J = (a = .92, b = 1.1) => a + Math.random() * (b - a), one = (...a) => a[Math.random() * a.length | 0];
  const FX = {
    hit() { C(one('bonk1', 'bonk2', 'bonk3'), .42, J(.85, 1.3)); }, crit() { C('crit', .62, J(.95, 1.15)); }, kill() { C(one('pop', 'pop2', 'pop3', 'squeak2'), .5, J(.85, 1.35)); if (Math.random() < .14) cry(.55); },
    shot() { C('pew', .4, J()); }, ice() { C('ice', .6, J()); }, fork() { C('fling', .62, J()); }, bat() { C('chirp', .45, J()); }, bite() { C('munch', .75, J(.9, 1.15)); }, boot() { C('punch', .85, J(.8, .95)); C(one('squeak', 'squeak', 'boing'), .55, J(.85, 1.2), .03); }, boom() { C('boomS', .8, J(.9, 1.1)); },
    toss() { C('toss', .5, J()); }, kiss() { C('smooch', .85, J(.95, 1.08)); }, tail() { C('slap', .8, J(.92, 1.12)); }, hurt() { C('hurt', .85); if (Math.random() < .3) C('quack', .6, 1.1, .1); }, heal() { C('jara', .6); say('milk', 1); }, buzz() { C('jara', .8, 1.1); C('coins', .8); C('yay', .6, 1, .1); say('buzz', 2); },
    jewel() { C('twinkle', .8); C('chin', .8); }, lvup() { C('fanfL', .9); C('yay', .4, 1, .3); say(one('lv1', 'lv1', 'lv2', 'lv3'), 2); }, pick() { C(one('ok1s', 'ok2s', 'ok3s'), .9); C('coin', .5, 1, .06); say(one('ok1', 'ok2', 'ok3', 'ok4'), 1); }, ui() { C('uiP', .8, J(.95, 1.08)); }, start() { C('kyuin', .7); C('coin', .6, 1, .05); C('jara', .5, 1, .1); say('title', 3, { at: .12 }); },
    warn() { C('siren', .6); say('warn', 3, { at: .2 }); }, bossdown() { C('boomL', 1); C('crash', .7); C('fall', .7, 1, .35); C('cheer', .85, 1, .5); C('horn', .5, 1, .9); }, feverEnd() { C('slideD', .7); },
    over() { C('slideD', .9); C('don', .9, 1, .62); C('rin', .9, 1, .95); C('aww', .6, 1, .7); C('crow', .75, 1, 1.75); say('over', 5, { at: .5 }); }, ring() { C('bing', .6, J()); }, throw() { C('toss', .3, J(1.2, 1.5)); }, call() { C('quack', .7); C('boing', .5, 1.2, .1); }, dash() { C('dash', .8); }, bolt0() { C('zap0', .6); }, bolt() { C('thunder', .55, J(1, 1.3)); },
    scold() { clip(one('s1', 's2', 's3'), { v: .5, r: J(1, 1.15) }); }, event() { C('pikon', .8); C('zawa', .8, 1, .1); }, piri() { C('heart', .7); },
  };
  const GAP = { like: 32, hit: 75, crit: 130, kill: 48, shot: 90, ice: 120, bat: 95, bite: 80, boot: 70, boom: 80, throw: 80, tail: 80, scold: 420, ring: 90, kiss: 120, bolt: 110, bolt0: 60, hurt: 90, fwBang: 150, squeak: 60, piri: 700 };

  /* ---- その場で合成する音（いいねの音階と、ファイルがないときの代わり） ---- */
  function osc(t, { type = 'square', f, f1, d = .1, v = .1, a = .004, lp }) { const o = ac.createOscillator(), g = ac.createGain(); t += ac.currentTime; o.type = type; o.frequency.setValueAtTime(f, t); if (f1) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0008, t + Math.max(d, a + .01)); let n = o; if (lp) { const q = ac.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = lp; o.connect(q); n = q; } n.connect(g); g.connect(sfx); o.start(t); o.stop(t + d + .03); }
  function hiss(t, { f = 2000, q = .8, d = .06, v = .2 }) { if (!noise) { noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const n = noise.getChannelData(0); for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1; } const s = ac.createBufferSource(), g = ac.createGain(), b = ac.createBiquadFilter(); t += ac.currentTime; s.buffer = noise; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + d); s.connect(b); b.connect(g); g.connect(sfx); s.start(t, Math.random() * .5); s.stop(t + d + .02); }
  const arp = (l, d = .16, v = .1, s = .06, type = 'square') => l.forEach((m, i) => osc(i * s, { type, f: hz(m), d, v, lp: 4600 })), thud = (v = .5) => { osc(0, { type: 'sine', f: 170, f1: 40, d: .24, v }); hiss(0, { f: 900, d: .12, v: v * .6 }); };
  const SYN = {
    like() { const now = ac.currentTime; chain = now - chainT < .7 ? Math.min(chain + 1, 12) : 0; chainT = now; const f = hz(76 + PENTA[chain]); osc(0, { type: 'triangle', f, f1: f * 1.02, d: .09, v: .17 }); osc(0, { type: 'sine', f: f * 2, d: .07, v: .08 }); },
    hit() { hiss(0, { f: 2600, d: .035, v: .1 }); }, kill() { osc(0, { type: 'sine', f: 520, f1: 1500, d: .08, v: .17 }); }, shot() { osc(0, { f: 1500, f1: 620, d: .07, v: .05, lp: 4000 }); }, bite() { hiss(0, { f: 1200, d: .05, v: .3 }); }, boot() { thud(.6); }, boom() { thud(.6); }, tail() { hiss(0, { f: 2600, d: .06, v: .4 }); }, kiss() { osc(0, { type: 'sine', f: 780, f1: 2100, d: .1, v: .3 }); }, hurt() { osc(0, { f: 620, f1: 170, d: .2, v: .26, lp: 2600 }); },
    heal() { arp([72, 76, 79, 84], .3, .12, .055, 'sine'); }, buzz() { arp([79, 81, 83, 86, 88, 91], .3, .1, .045, 'sine'); }, jewel() { arp([84, 88, 91, 96, 100], .5, .1, .06, 'sine'); }, lvup() { arp([69, 72, 76, 81, 84, 88]); }, pick() { arp([81, 88], .2, .13, .07); }, ui() { osc(0, { type: 'triangle', f: 1100, f1: 1500, d: .06, v: .2 }); }, warn() { arp([81, 75, 81, 75, 81, 75], .2, .13, .23); }, bossdown() { thud(.7); arp([69, 73, 76, 81, 85, 88, 93]); }, feverEnd() { arp([84, 80, 76, 72], .12, .14, .07); }, over() { arp([62, 61, 60, 59], .5, .2, .32, 'sawtooth'); },
    fanfG() { arp([72, 76, 79, 84, 88, 91, 96], .5, .12, .06); }, fanfS() { arp([76, 80, 83, 88], .4, .12, .06); }, boomL() { thud(.8); }, slam() { thud(.6); }, don() { thud(.6); }, orch() { thud(.5); arp([57, 60, 64, 69], .5, .1, 0, 'sawtooth'); },
  };
  function play(n, o) {
    if (!ok()) return; const t = performance.now(); if (t - (last[n] || 0) < (GAP[n] || 0) || (live.size > 26 && GAP[n])) return; last[n] = t;
    try { if (n === 'like' || !bank.se) { if (SYN[n]) SYN[n](); if (n !== 'like' && FX[n] && bank.voice) FX[n](); } else if (FX[n]) FX[n](); else clip(n, o); } catch (e) {}
  }

  /* ---- 曲 ---- */
  function init() {
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    if (!ac) { ac = new A(); master = ac.createDynamicsCompressor(); master.threshold.value = -9; master.ratio.value = 8; master.attack.value = .003; master.release.value = .16; out = ac.createGain(); out.gain.value = .8; master.connect(out); out.connect(ac.destination); const mk = v => { const g = ac.createGain(); g.gain.value = v; g.connect(master); return g; }; bgm = mk(VOL.bgm); sfx = mk(VOL.sfx); vox = mk(VOL.vox); }
    if (ac.state !== 'running') ac.resume().catch(() => {}); if (want && !cur) music(want);
  }
  async function music(name) {
    want = name; if (!ac || !on) return; const b = await song(name); if (want !== name || !b || !on || (cur && cur.n === name)) return; stop(.18); const L = SONGS[name], t = ac.currentTime + .02, s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.loop = true; s.loopStart = .2; s.loopEnd = .2 + L[0]; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + .05); s.connect(g); g.connect(bgm); s.start(t, .2); cur = { s, g, n: name, t };
  }
  function stop(f = .3) { if (!cur) return; const c = cur; cur = null; const t = ac.currentTime; c.g.gain.cancelScheduledValues(t); c.g.gain.setValueAtTime(c.g.gain.value, t); c.g.gain.linearRampToValueAtTime(0, t + f); c.s.stop(t + f + .05); }
  function duck(v) { ducked = v; if (!bgm) return; const g = bgm.gain, t = ac.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(v ? VOL.low : VOL.bgm, t, .06); }
  const beat = () => { if (!cur || !ac) return (performance.now() / 480) % 1; return ((ac.currentTime - cur.t) * SONGS[cur.n][1] / 60 % 1 + 1) % 1; }; // 拍のどこにいるか（0〜1）。画面をリズムに合わせる
  return { init, load, song, play, say, cry, hush, music, duck, stop, beat, get ready() { return !!bank.se; }, get bank() { return bank; }, get node() { return { ac, master: out }; },
    get on() { return on; }, set on(v) { on = v; if (!v) { hush(); if (cur) stop(.05); } else if (want) { init(); music(want); } },
    sleep(v) { if (!ac) return; if (v) ac.suspend().catch(() => {}); else if (on) ac.resume().catch(() => {}); } };
})();
