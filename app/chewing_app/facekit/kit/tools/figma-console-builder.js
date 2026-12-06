// Figma 편집 화면의 브라우저 콘솔(또는 Claude in Chrome의 javascript 실행)에서 쓰는 프레임 생성기
// 순서: 1) src/face-engine.js 내용을 콘솔에 붙여 넣기(마지막 줄 때문에 window.MA가 생김)
//       2) 이 파일을 붙여 넣기
//       3) await FB.statePage('새 탭 이름','s2')  /  await FB.transPage('새 탭 이름','s4')
// 한 번 실행이 45초를 넘으면 연결이 끊길 수 있어서, 시간 예산(budget ms)만큼 만들고 멈춤. 같은 줄을 다시 실행하면 이어서 만듦.
// Figma MCP는 무료 요금제에서 호출 한도가 있어 이 방식(window.figma 플러그인 API)을 씀
window.FB = {
  SC: .3, GAP: 10, RH: 390 * .3 + 90, Y0: 1500, cursor: {},
  async page(name) {
    let p = figma.root.children.find(x => x.name === name);
    if (!p) { p = figma.createPage(); p.name = name; p.backgrounds = [{ type: 'SOLID', color: figma.util.rgb('#F4F4F4') }]; }
    await figma.loadFontAsync({ family: 'Noto Sans KR', style: 'Bold' });
    await figma.setCurrentPageAsync(p); return p;
  },
  text(par, s, x, y, size, color, anchor = 'start', op = 1, rot = 0) {
    const t = figma.createText(); t.fontName = { family: 'Noto Sans KR', style: 'Bold' }; t.fontSize = size; t.characters = s;
    t.fills = [{ type: 'SOLID', color: figma.util.rgb(color) }]; if (op < 1) t.opacity = op; par.appendChild(t);
    t.x = x - (anchor === 'middle' ? t.width / 2 : anchor === 'end' ? t.width : 0); t.y = y; if (rot) t.rotation = rot; return t;
  },
  // 프레임 1장 = SVG 그림 + 글자 노드(편집 가능). 844×390으로 만든 뒤 SC배로 축소
  frame(par, name, fr, x, y) {
    const F = figma.createFrame(); F.name = name; F.resize(844, 390); F.clipsContent = true; F.fills = []; par.appendChild(F);
    const v = figma.createNodeFromSvg(fr.svg); v.name = '그림'; F.appendChild(v);
    for (const t of fr.texts) this.text(F, t.s, t.x, t.y, t.size, t.color, t.anchor, t.op ?? 1, t.rot || 0);
    F.rescale(this.SC); F.x = x; F.y = y; return F;
  },
  async statePage(name, key, budget = 28000) {
    const p = await this.page(name), t0 = Date.now(), c = this.cursor[name] = this.cursor[name] || 0; let i = c;
    for (; i < MA.ALL.length && Date.now() - t0 < budget; i++) {
      const st = MA.ALL[i], y = this.Y0 + i * this.RH, fr = MA.frames(key, st);
      this.text(p, `${st.g} · ${st.n} ${st.loop ? '(반복)' : '(한 번)'} · ${MA.N}프레임`, 0, y, 26, '#1540B4');
      fr.forEach((f, j) => this.frame(p, `${st.n}/${String(j + 1).padStart(2, '0')}`, f, j * (844 * this.SC + this.GAP), y + 50));
    }
    this.cursor[name] = i; return `${i}/${MA.ALL.length}`;
  },
  async transPage(name, key, budget = 28000) {
    const p = await this.page(name), t0 = Date.now(); let i = this.cursor[name] || 0;
    for (; i < MA.E.length && Date.now() - t0 < budget; i++) {
      const [a, b] = MA.E[i], A = MA.BY[a], B = MA.BY[b], y = this.Y0 + i * this.RH, W = 844 * this.SC + this.GAP, nm = `${a} → ${b}`;
      const tr = MA.transition(key, A, B), fa = MA.frames(key, A), fb = MA.frames(key, B);
      this.text(p, `${a}  →  ${b}`, 0, y, 26, '#1540B4');
      this.frame(p, `${nm}/A 끝`, fa[fa.length - 1], 0, y + 50).opacity = .45;
      tr.forEach((f, j) => this.frame(p, `${nm}/전환 ${String(j + 1).padStart(2, '0')}`, f, (j + 1) * W + 20, y + 50));
      this.frame(p, `${nm}/B 시작`, fb[0], (tr.length + 1) * W + 40, y + 50).opacity = .45;
    }
    this.cursor[name] = i; return `${i}/${MA.E.length}`;
  },
};
