// 사용: node tools/render-frames.js <출력폴더> <배율 1|1.5|2> <spec.json>
// spec.json 예: {"cols":2,"labels":["초안 2","초안 4"],"tracks":[{"key":"s2","names":["씹기 양쪽","목표 도달 순간"]},{"key":"s4","names":["씹기 양쪽","목표 도달 순간"]}]}
// names 사이에는 자동으로 24프레임 전환이 들어감. 프레임은 f0000.png부터 저장
const fs=require('fs');const MA=require('../src/face-engine.js');const {chromium}=require('playwright');
const tx=x=>x.svg.replace('<svg ','<svg style="display:block;width:100%;height:100%" ').replace('</svg>',x.texts.map(t=>`<text x="${t.x}" y="${t.y+t.size*.85}" font-family="Noto Sans CJK KR" font-weight="700" font-size="${t.size}" fill="${t.color}" opacity="${t.op??1}" text-anchor="${t.anchor}" transform="rotate(${-(t.rot||0)} ${t.x} ${t.y+t.size*.5})">${t.s}</text>`).join('')+'</svg>');
function seqFrames(key,names){const out=[];for(let i=0;i<names.length;i++){const S=MA.BY[names[i]];out.push(...MA.frames(key,S));if(i<names.length-1)out.push(...MA.transition(key,S,MA.BY[names[i+1]]))}return out}
(async()=>{const [dir,scale,specf]=process.argv.slice(2);const spec=JSON.parse(fs.readFileSync(specf,'utf8'));fs.mkdirSync(dir,{recursive:true});
 const cols=spec.cols||1,rows=Math.ceil(spec.tracks.length/cols);const tracks=spec.tracks.map(tr=>seqFrames(tr.key,tr.names));const n=Math.max(...tracks.map(t=>t.length));
 const b=await chromium.launch();const p=await b.newPage({viewport:{width:844*cols,height:390*rows},deviceScaleFactor:+scale});
 await p.setContent(`<style>body{margin:0;background:#fff}#g{display:grid;}#g>div{position:relative}.lb{position:absolute;left:10px;top:8px;font:700 18px 'Noto Sans CJK KR';background:rgba(20,33,61,.82);color:#fff;padding:3px 10px;border-radius:6px}#g{grid-template-columns:repeat(${cols},844px);grid-auto-rows:390px}</style><div id=g></div>`);
 for(let i=0;i<n;i++){const html=tracks.map((t,j)=>`<div>${tx(t[Math.min(i,t.length-1)])}${spec.labels?`<span class=lb>${spec.labels[j]}</span>`:''}</div>`).join('');await p.evaluate(h=>document.getElementById('g').innerHTML=h,html);await p.screenshot({path:`${dir}/f${String(i).padStart(4,'0')}.png`})}
 await b.close();console.log(n)})();
