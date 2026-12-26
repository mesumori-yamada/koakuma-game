'use strict';
/* ランキングの係。config.js の RANK_URL に Apps Script の「ウェブアプリURL」が入っていれば、みんなのランキング。
   空っぽなら、この端末の中だけに保存する「お試しランキング」になる。画面のほうは main.js */
const Rank = (() => {
  const URL_ = String(window.RANK_URL || '').trim(), MAX = 10, TOP = 50, KEY = 'devil_rank', WAIT = 15000;
  let cache = null, at = 0;

  /* ---- 名前 ---- */
  const HIDE = /[\u0000-\u001f\u007f-\u009f\u00ad\u061c\u115f\u1160\u180e\u200b\u200c\u200e\u200f\u2028-\u202e\u2060-\u206f\u3164\ufeff\uffa0\ufff9-\ufffb]/g; // 見えない文字
  const clean = s => { const n = String(s == null ? '' : s).normalize('NFC').replace(HIDE, '').replace(/[\s\u3000]+/g, ' ').trim(); return n.replace(/[\u200d\ufe0e\ufe0f\s]/g, '') ? n : ''; };
  const seg = window.Intl && Intl.Segmenter ? new Intl.Segmenter('ja', { granularity: 'grapheme' }) : null;
  const count = s => seg ? [...seg.segment(s)].length : [...s].length; // 絵文字も1文字と数える

  /* ---- 保存する場所（端末の中） ---- */
  let mem = null; // 保存できないブラウザでも、開いている間は覚えておく
  const read = () => { if (!mem) { try { const v = JSON.parse(localStorage.getItem(KEY)); mem = Array.isArray(v) ? v.filter(o => o && o.name && o.score > 0) : []; } catch (e) { mem = []; } } return mem; };
  const write = v => { mem = v; try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} };
  const sort = l => l.sort((a, b) => b.score - a.score || (a.at || 0) - (b.at || 0));
  const local = {
    async list() { const l = sort(read()); return { scores: l.slice(0, TOP), total: l.length }; },
    async submit(r) { // 同じ名前は、いちばん高いスコアだけ残す
      const l = read(), o = l.find(x => x.name === r.name), up = !o || r.score > o.score; if (!o) l.push({ ...r, at: Date.now() }); else if (up) Object.assign(o, r, { at: Date.now() }); sort(l); write(l.slice(0, 300)); const i = l.findIndex(x => x.name === r.name);
      return { rank: i + 1, total: l.length, best: l[i].score, updated: up, name: r.name, scores: l.slice(0, TOP) };
    },
  };

  /* ---- 保存する場所（みんなのスプレッドシート） ---- */
  const fail = c => { const e = new Error(c); e.code = c; return e; };
  async function call(url, opt = {}) {
    const ab = new AbortController(), tm = setTimeout(() => ab.abort(), WAIT); let j;
    try { const r = await fetch(url, { ...opt, signal: ab.signal, redirect: 'follow', cache: 'no-store' }); j = JSON.parse(await r.text()); } catch (e) { throw fail('offline'); } finally { clearTimeout(tm); }
    if (!j || !j.ok) throw fail(j && j.error || 'offline'); j.scores = (Array.isArray(j.scores) ? j.scores : []).map(o => ({ name: String(o.name), score: +o.score || 0, c: (o.c | 0) & 3 })); j.total = +j.total || j.scores.length; return j;
  }
  const remote = {
    list: () => call(URL_),
    submit: r => call(URL_, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'submit', ...r }) }),
  };

  /* ---- 画面から使うもの ---- */
  const S = URL_ ? remote : local, keep = j => { cache = { scores: j.scores, total: j.total }; at = Date.now(); return j; };
  return {
    shared: !!URL_, MAX, clean, count,
    async list(fresh) { return !fresh && cache && Date.now() - at < 20000 ? cache : (keep(await S.list()), cache); },
    async submit(r) { return keep(await S.submit(r)); },
    guess(score, name) { // いま登録したら何位くらいか。わからないときや、前の記録のほうが上のときは 0
      if (!cache || !(score > 0)) return 0; const l = cache.scores, me = name && l.find(o => o.name === name); if (me && me.score >= score) return 0; const n = l.filter(o => o !== me && o.score >= score).length; return n < l.length || cache.total <= l.length ? n + 1 : 0;
    },
    get cached() { return cache; },
  };
})();
