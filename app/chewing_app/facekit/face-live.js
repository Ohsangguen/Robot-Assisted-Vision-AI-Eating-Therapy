// 측정 앱용 실시간 재생기.  kit/src/face-engine.js(얼굴 엔진)는 고치지 않고 그대로 쓴다.
// kit 의 FacePlayer 는 데모용이라 실제 식사에 붙이면 네 가지가 걸렸다(2026-11-21 코드에서 확인) → 여기서 고쳤다:
//   1. 전환 1초 동안 상황에 적힌 예시 횟수(3/8)가 보였다         → 전환 장면에도 실제 횟수를 넣는다(횟수가 바뀌면 남은 전환을 다시 만든다)
//   2. 전환 중에 상황이 또 바뀌면 처음부터 다시 시작해 튀었다     → 진행 중인 전환은 끝까지 가고, 가장 최근 요청 하나만 이어서 전환한다
//   3. 씹는 입이 초당 1회 고정 반복이었다                         → 실제 저작이 들어온 순간에 한 번 벌렸다 닫는다
//   4. 한 번 재생 상황이 끝 장면에서 멈췄다                       → '순간 상황'(투입·칭찬 등)은 끝나면 바탕 상황으로 돌아간다
(function (root) {
  const FONT = "'Noto Sans KR','Apple SD Gothic Neo','Malgun Gothic',sans-serif";
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const CHEW_MS = 420;                                    // 저작 한 번에 입이 벌어졌다 닫히는 시간

  function toSvg(fr) {
    const tx = fr.texts.map(t => `<text x="${t.x}" y="${t.y + t.size * .85}" font-family="${FONT}" font-weight="700" font-size="${t.size}" fill="${t.color}" opacity="${t.op ?? 1}" text-anchor="${t.anchor}" transform="rotate(${-(t.rot || 0)} ${t.x} ${t.y + t.size * .5})">${esc(t.s)}</text>`).join('');
    return fr.svg.replace('<svg ', '<svg style="display:block;width:100%;height:100%" preserveAspectRatio="xMidYMid meet" ').replace('</svg>', tx + '</svg>');
  }

  class LivePlayer {
    constructor(el, opts = {}) {
      this.el = el; this.M = opts.engine || root.MA; this.style = opts.style || 's4'; this.fps = opts.fps || 24;
      this.cur = '대기'; this.base = '대기'; this.t0 = performance.now();
      this.trans = null;              // {from, to, tA0, start, frames}
      this.pending = null;            // 전환이 끝난 뒤 갈 상황(가장 최근 요청 하나)
      this.event = null;              // 재생 중인 순간 상황 이름
      this.live = null;               // {n, tot, mode, changedAt}
      this.lastChew = -1e9; this._last = 0; this.bg = null; this.pageBg = opts.pageBg !== false;      // 화면 여백을 얼굴 바탕색으로 칠할지
      // 입이 오물거리는 반복 상황: 시간 대신 실제 저작으로 움직인다
      this.chewStates = new Set(this.M.ALL.filter(s => s.loop && (() => { try { return s.p(0.1, 0, this.M.STY.s2).m === 'mog'; } catch (e) { return false; } })()).map(s => s.n));
      const loop = now => { requestAnimationFrame(loop); if (now - this._last < 1000 / this.fps - 1) return; this._last = now; this.draw(now); };
      requestAnimationFrame(loop);
    }
    get dur() { return this.M.N / this.fps * 1000; }
    stateT(now, name = this.cur) {
      const st = this.M.BY[name];
      if (this.chewStates.has(name)) return 0.5 * Math.min(1, (now - this.lastChew) / CHEW_MS);       // 엔진의 씹기 한 번 = t 0 → 0.5 (0.5 에서 입이 닫혀 있다)
      const el = (now - this.t0) / this.dur;
      return st.loop ? el % 1 : Math.min(1, el);
    }
    // 실제 횟수를 넣은 상황(전환을 만들 때 쓴다). 전환 장면 안에서는 오르는 애니메이션 없이 지금 값 그대로
    withCount(st) {
      if (!this.live) return st;
      const live = { ...this.live, changedAt: -1e9 }, M = this.M;
      return { ...st, p: (t, i, S) => M.liveCount(st.p(t, i, S), live, 0) };
    }
    build(from, to, tA0) { const M = this.M; return M.transition(this.style, this.withCount(M.BY[from]), this.withCount(M.BY[to]), M.TN, tA0); }
    start(to, now) {
      if (!this.M.BY[to] || to === this.cur) return;
      const tA0 = this.stateT(now);
      this.trans = { from: this.cur, to, tA0, start: now, frames: this.build(this.cur, to, tA0) };
    }
    // 전환이 진행 중이면 끝까지 가되, 기다리는 상황이 있으니 남은 부분을 빨리 넘긴다(순간 상황 3배, 그 밖 2배).
    // 처음엔 그대로 1초를 다 채워서 투입 표시가 2.5초 늦게 나왔다(대창 영상, 2026-11-21).
    go(name, urgent = false) {
      const now = performance.now();
      if (!this.trans) { this.start(name, now); return; }
      this.pending = name; const k = urgent ? 3 : 2;
      if ((this.trans.rate || 1) < k) { const i = (now - this.trans.start) * (this.trans.rate || 1) / (1000 / this.fps); this.trans.rate = k; this.trans.start = now - i * (1000 / this.fps) / k; }
    }
    // ---- 앱이 부르는 것 ----
    setBase(name) { if (!this.M.BY[name]) return; this.base = name; if (!this.event) this.go(name); }
    fire(name) { if (!this.M.BY[name]) return; this.event = name; this.go(name, true); }            // 순간 상황: 끝나면 바탕 상황으로
    chew() { this.lastChew = performance.now(); }
    setStyle(s) { if (s !== this.style && this.M.STY[s]) { this.style = s; this.trans = null; this.pending = null; } }
    setCount(n, tot, mode) {
      const p = this.live; if (p && p.n === n && p.tot === tot && p.mode === mode) return;
      this.live = { n, tot, mode, changedAt: performance.now() };
      if (this.trans) this.trans.frames = this.build(this.trans.from, this.trans.to, this.trans.tA0);        // 남은 전환 장면에 새 횟수
    }
    draw(now) {
      const M = this.M; let fr;
      if (this.trans) {
        const i = Math.floor((now - this.trans.start) * (this.trans.rate || 1) / (1000 / this.fps));
        if (i < this.trans.frames.length) fr = this.trans.frames[i];
        else {
          this.cur = this.trans.to; this.trans = null; this.t0 = now;
          const next = this.pending; this.pending = null;
          if (next && next !== this.cur) { if (this.event && next !== this.event) this.event = null; this.start(next, now); if (this.trans) fr = this.trans.frames[0]; }
        }
      }
      if (!fr) {
        const t = this.stateT(now), st = M.BY[this.cur];
        if (this.event === this.cur && !st.loop && now - this.t0 >= this.dur + 250) { this.event = null; this.go(this.base); }      // 순간 상황이 끝났다
        else if (this.event && this.event !== this.cur && !this.trans && !this.pending) this.event = null;
        fr = M.renderAt(this.style, this.cur, t, this.live ? (P => M.liveCount(P, this.live, now)) : null);
      }
      const m = /id="배경"[^>]*fill="(#[0-9A-Fa-f]{6})"/.exec(fr.svg);                 // 화면 여백도 얼굴 바탕과 같은 색으로
      if (this.pageBg && m && m[1] !== this.bg) { this.bg = m[1]; document.body.style.background = this.bg; document.documentElement.style.background = this.bg; }
      this.el.innerHTML = toSvg(fr);
    }
  }
  root.LivePlayer = LivePlayer;
})(window);
