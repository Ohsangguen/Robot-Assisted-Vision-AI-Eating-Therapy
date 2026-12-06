// 확인용 한 장짜리 미리보기(PNG)
// 상황 샘플:  node tools/preview-sheet.js s2 out.png state "씹기 양쪽" "게이지 바 · 씹는 중 22→23"
// 전환:      node tools/preview-sheet.js s4 out.png trans "3단계 말 단서>4단계 시범 보이기"
const MA=require('../src/face-engine.js');const FacePlayer=require('../src/face-player.js');const {chromium}=require('playwright');
(async()=>{const [key,out,kind,...names]=process.argv.slice(2);let h='<style>body{margin:0;background:#222;color:#fff;font:15px "Noto Sans CJK KR"}.r{display:flex;gap:4px;margin:3px}.r>div{width:300px;height:139px}</style>';
for(const n of names){let fr;if(kind==='trans'){const [a,b]=n.split('>');const fa=MA.frames(key,MA.BY[a]),fb=MA.frames(key,MA.BY[b]);fr=[fa[fa.length-1],...MA.transition(key,MA.BY[a],MA.BY[b]).filter((_,i)=>i%3===2),fb[0]]}
 else{const all=MA.frames(key,MA.BY[n]);fr=all.filter((_,i)=>i%6===0)}
 h+=`<div>${n}</div><div class=r>`+fr.map(x=>`<div>${FacePlayer.toSvg(x)}</div>`).join('')+'</div>'}
const b=await chromium.launch();const p=await b.newPage({viewport:{width:2600,height:400},deviceScaleFactor:1.5});await p.setContent(h);await p.waitForTimeout(300);await p.screenshot({path:out,fullPage:true});await b.close();console.log(out)})();
