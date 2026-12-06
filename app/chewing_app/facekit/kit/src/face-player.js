// FacePlayer: 앱 화면에서 얼굴을 실제로 재생하는 작은 런타임
// - setState(이름)  : 지금 상황에서 새 상황으로 1초 전환 후 재생
// - setCount(n,tot,mode) : 실시간 씹은 횟수. 바뀌는 순간 숫자가 자연스럽게 오름
// - setStyle('s2'|'s4') : 초안 2(밥알 눈·흰 바탕) / 초안 4(머리형)
// 의존: face-engine.js (window.MA 또는 생성자 옵션 engine)
(function (root) {
  const FONT = "'Noto Sans KR','Apple SD Gothic Neo','Malgun Gothic',sans-serif";
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

  // 엔진 출력(svg + texts)을 SVG 하나로 합침. 글자 기준선은 Figma 텍스트 노드와 같은 위치(0.85em)
  function toSvg(fr) {
    const tx = fr.texts.map(t => `<text x="${t.x}" y="${t.y + t.size * .85}" font-family="${FONT}" font-weight="700" font-size="${t.size}" fill="${t.color}" opacity="${t.op ?? 1}" text-anchor="${t.anchor}" transform="rotate(${-(t.rot || 0)} ${t.x} ${t.y + t.size * .5})">${esc(t.s)}</text>`).join('');
    return fr.svg.replace('<svg ', '<svg style="display:block;width:100%;height:100%" preserveAspectRatio="xMidYMid meet" ').replace('</svg>', tx + '</svg>');
  }

  class FacePlayer {
    constructor(el, opts = {}) {
      this.el = el;
      this.M = opts.engine || root.MA;
      if (!this.M) throw new Error('face-engine.js를 먼저 불러오세요');
      this.style = opts.style || 's2';
      this.fps = opts.fps || 24;
      this.onStateEnd = opts.onStateEnd || null;   // 한 번만 재생하는 상황이 끝났을 때 호출 (name) => void
      this.cur = opts.initial || '대기';
      this.t0 = performance.now();                  // 현재 상황 시작 시각
      this.trans = null;                            // {frames, i, to}
      this.live = null;                             // {n, tot, mode, changedAt}
      this._last = 0; this._raf = null; this._ended = false;
      this.play();
    }
    // 상황 길이: 48프레임 / 24fps = 2초
    get dur() { return this.M.N / this.fps * 1000; }
    stateT(now) {
      const st = this.M.BY[this.cur], el = (now - this.t0) / this.dur;
      return st.loop ? el % 1 : Math.min(1, el);
    }
    setStyle(s) { this.style = s; this.trans = null; this.t0 = performance.now(); }
    setCount(n, tot, mode) {
      const prev = this.live;
      const changed = !prev || prev.n !== n || prev.tot !== tot || prev.mode !== mode;
      this.live = { n, tot, mode, changedAt: changed ? performance.now() : prev.changedAt };
    }
    clearCount() { this.live = null; }
    setState(name, { instant = false } = {}) {
      const M = this.M;
      if (!M.BY[name]) throw new Error('없는 상황: ' + name);
      if (name === this.cur && !this.trans) return;
      const from = this.trans ? this.trans.to : this.cur;
      if (instant || from === name) { this.cur = name; this.trans = null; this.t0 = performance.now(); this._ended = false; return; }
      // 지금 보이는 시점에서 전환을 시작해야 움직임이 끊기지 않음
      const tA0 = this.trans ? 0 : this.stateT(performance.now());
      this.trans = { frames: M.transition(this.style, M.BY[from], M.BY[name], M.TN, tA0), i: 0, to: name };
    }
    frame(now) {
      const M = this.M;
      if (this.trans) {
        const fr = this.trans.frames[this.trans.i++];
        if (this.trans.i >= this.trans.frames.length) { this.cur = this.trans.to; this.trans = null; this.t0 = now; this._ended = false; }
        return fr;
      }
      const t = this.stateT(now), st = M.BY[this.cur];
      if (!st.loop && t >= 1 && !this._ended) { this._ended = true; this.onStateEnd && this.onStateEnd(this.cur); }
      return M.renderAt(this.style, this.cur, t, this.live ? (P => M.liveCount(P, this.live, now)) : null);
    }
    play() {
      const step = 1000 / this.fps;
      const loop = now => {
        this._raf = requestAnimationFrame(loop);
        if (now - this._last < step - 1) return;
        this._last = now;
        this.el.innerHTML = toSvg(this.frame(now));
      };
      if (!this._raf) this._raf = requestAnimationFrame(loop);
    }
    pause() { cancelAnimationFrame(this._raf); this._raf = null; }
    destroy() { this.pause(); this.el.innerHTML = ''; }
  }
  FacePlayer.toSvg = toSvg;
  if (typeof module !== 'undefined' && module.exports) module.exports = FacePlayer; else root.FacePlayer = FacePlayer;
})(typeof window !== 'undefined' ? window : globalThis);
