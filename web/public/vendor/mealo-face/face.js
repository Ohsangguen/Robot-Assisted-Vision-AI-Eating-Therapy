// Mealo 식사 로봇 얼굴 엔진 (v2.1)
// - 상황 72개(54 + 많은 횟수 표시 18) · 상황당 48프레임(24fps 기준 2초) · 상황 사이 전환 24프레임(1초)
// - 브라우저: <script src="face-engine.js"> → window.MA / Node: require('./face-engine.js')
// - 출력: {svg: 844×390 SVG 문자열, texts: [{s,x,y,size,color,anchor,rot,op}]}  글자는 SVG 밖에서 따로 그림(Figma 텍스트 노드와 맞추기 위해)
// 자세한 설명: README.md, docs/engine-api.md
// v2: 48프레임 · 상황 54개 · 상황 사이 전환(A→B) 자동 생성
{const W=844,H=390,CX=422,N=48,TN=24;const f=v=>(+v).toFixed(1);const PI=Math.PI;
const sn=(t,k=1)=>Math.sin(2*PI*k*t),cs=(t,k=1)=>Math.cos(2*PI*k*t),cl=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const ease=t=>{t=cl(t);return t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2};const seg=(t,a,b)=>ease((t-a)/(b-a));const lerp=(a,b,u)=>a+(b-a)*u;
const back=t=>{t=cl(t);const c=1.7;return 1+(c+1)*Math.pow(t-1,3)+c*Math.pow(t-1,2)};
const tri=u=>1-Math.abs(1-2*cl(u));
const oval=(w,h)=>{const a=w/2,b=h/2;return `M0 ${f(-b)}C${f(a*.78)} ${f(-b)} ${f(a)} ${f(-b*.5)} ${f(a)} ${f(b*.04)}C${f(a)} ${f(b*.56)} ${f(a*.74)} ${f(b)} 0 ${f(b)}C${f(-a*.74)} ${f(b)} ${f(-a)} ${f(b*.56)} ${f(-a)} ${f(b*.04)}C${f(-a)} ${f(-b*.5)} ${f(-a*.78)} ${f(-b)} 0 ${f(-b)}Z`};
const halfd=(w,h)=>`M${f(-w/2)} ${f(-h/2)}H${f(w/2)}C${f(w/2)} ${f(h*.25)} ${f(w*.28)} ${f(h/2)} 0 ${f(h/2)}C${f(-w*.28)} ${f(h/2)} ${f(-w/2)} ${f(h*.25)} ${f(-w/2)} ${f(-h/2)}Z`;
const sl=(c,w)=>`stroke="${c}" stroke-width="${f(w)}" stroke-linecap="round" stroke-linejoin="round" fill="none"`;
const grain=z=>oval(z*.64,z);const TILT=[14,-10,20,-16,6,-22,12,-6,16,-12,9];
const sq=(x,y,k)=>k>0.001?[`<g transform="translate(${f(x)} ${f(y)}) scale(1 ${f(Math.max(.06,1-k))}) translate(${f(-x)} ${f(-y)})">`,'</g>']:['',''];
// ---- 눈 ----
const NF=['n','low','small','wide','uneven'];
function emul(kind,side,P,S){if(P.em)return P.em[side<0?0:1];if(kind==='wide'&&S&&S.wideK)return [S.wideK,S.wideK];if(kind==='low')return [1,.74];if(kind==='small')return [.86,.86];if(kind==='wide')return [1.14,1.14];
 if(kind==='uneven'){const k=(1+(P.ub??-1)*side)/2;return [lerp(.84,1.1,k),lerp(.8,1.1,k)]}return [1,1]}
function eyes(S,t,P){let s='';const k=S.ek,kind=P.e||'n',es=P.es??1,bl=cl(P.bl??0),sw=S.sw;
 for(const side of [-1,1]){const x=side*S.ex+(P.edx||0),y=S.ey+(P.edy||0),nm=side<0?'눈 왼쪽':'눈 오른쪽',c=t.ink,a=38*k,b=30*k;
  const [o1,o2]=sq(x,y,P.esq||0);s+=o1;
  const tr=(r=0,yy=y)=>`transform="translate(${f(x)} ${f(yy)}) rotate(${f(r)})"`;
  if(NF.includes(kind)){const [wm,hm]=emul(kind,side,P,S);let w=S.ew*es*wm,h=S.eh*es*hm;
   h*=(1-bl);if(h<S.eh*.16){s+=`<path id="${nm}" d="M${f(-a)} ${f(-b*.2)}Q0 ${f(b*.7)} ${f(a)} ${f(-b*.2)}" ${tr()} ${sl(c,sw)}/>`+o2;continue}
   s+=`<path id="${nm}" d="${oval(w,h)}" ${tr(-side*S.tilt)} fill="${c}"/>`;if(S.glint&&bl<.5)s+=`<ellipse id="눈빛" cx="${f(x-w*.17)}" cy="${f(y-h*.2)}" rx="${f(w*.2)}" ry="${f(Math.min(w*.24,h*.22))}" fill="${t.gl}"/>`;s+=o2;continue}
  if(kind==='blink'){s+=`<path id="${nm}" d="M${f(-a)} ${f(-b*.4)}Q0 ${f(b*1.15)} ${f(a)} ${f(-b*.4)}" ${tr()} ${sl(c,sw)}/>`+o2;continue}
  if(kind==='happy'){const hh=P.hh??1;s+=`<path id="${nm}" d="M${f(-a)} ${f(b*.5)}Q0 ${f(-b*1.3*hh)} ${f(a)} ${f(b*.5)}" ${tr()} ${sl(c,sw)}/>`+o2;continue}
  if(kind==='squint'){s+=`<path id="${nm}" d="M${f(side*-a*.8)} ${f(-b*.9)}L${f(side*a*.7)} 0L${f(side*-a*.8)} ${f(b*.9)}" ${tr()} ${sl(c,sw*1.1)}/>`+o2;continue}
  {const r=kind==='half'?0:kind==='angry'?-side*17:side*15;const w=S.ew*1.12,h=S.eh*(P.hl??.56);s+=`<path id="${nm}" d="${halfd(w,h)}" ${tr(r,y+h*.2)} fill="${c}" stroke="${c}" stroke-width="${f(sw*.5)}" stroke-linejoin="round"/>`+o2}}
 return s}
// ---- 입 ----
function openPath(w,h){return `M${f(-w/2)} 0Q0 ${f(-h*.08)} ${f(w/2)} 0C${f(w/2)} ${f(h*.72)} ${f(w*.26)} ${f(h)} 0 ${f(h)}C${f(-w*.26)} ${f(h)} ${f(-w/2)} ${f(h*.72)} ${f(-w/2)} 0Z`}
function mouth(S,t,P){const m=S.mk,c=t.ink,sw=S.msw,y=S.my+(P.jy||0)*m,kind=P.m||'line',x=(P.mx||0)*m,rot=P.mrot||0;
 const [o1,o2]=sq(x,y,P.msq||0);const W_=s=>o1+s+o2;
 const line=(w,cv,s=sw)=>W_(`<path id="입" d="M${f(-w*m/2)} 0Q0 ${f(cv*m)} ${f(w*m/2)} 0" transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)})" ${sl(c,s)}/>`);
 if(kind==='line')return line(P.mw??70,P.mcv??0);
 if(kind==='clench')return line(P.mw??84,0,sw*1.25);
 if(kind==='open'){const w=(P.mw??62)*m,h=(P.mh??30)*m;if(h<5*m)return line(P.mw??62,P.mcv??0);
  const st=t.inner?`fill="${t.inner}" stroke="${c}" stroke-width="${f(sw*.8)}"`:`fill="${c}" stroke="${c}" stroke-width="6"`;
  return W_(`<path id="입 벌림" d="${openPath(w,h)}" transform="translate(${f(x)} ${f(y-(P.mlift??.35)*h)}) rotate(${f(rot)})" ${st} stroke-linejoin="round"/>`)}
 if(kind==='mog'){const a=(P.ma??13)*m;return W_(`<path id="입 오물오물" d="M${f(-30*m)} 0Q${f(-15*m)} ${f(a)} 0 0Q${f(15*m)} ${f(a)} ${f(30*m)} 0" transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)})" ${sl(c,sw)}/>`)}
 if(kind==='wa'){const a=(P.wa??15)*m;return W_(`<path id="입 우물쭈물" d="M${f(-42*m)} 0C${f(-28*m)} ${f(-a)} ${f(-14*m)} ${f(-a)} 0 0C${f(14*m)} ${f(a)} ${f(28*m)} ${f(a)} ${f(42*m)} 0" transform="translate(${f(x)} ${f(y)})" ${sl(c,sw)}/>`)}
 if(kind==='o'){const r=(P.mr??12)*m;return W_(`<ellipse id="입 작게" cx="${f(x)}" cy="${f(y+4*m)}" rx="${f(r)}" ry="${f(r*1.16)}" fill="${c}"/>`)}
 return ''}
// ---- 볼 ----
function cheeks(S,t,P){let s='';for(const [side,a] of [[-1,P.ckL||0],[1,P.ckR||0]]){if(a<.05)continue;
 if(S.head){const bx=side*(236+14*(1-a));s+=`<g id="볼 부풂" opacity="${f(cl(a/.25))}"><ellipse cx="${f(bx)}" cy="50" rx="${f(44*a)}" ry="${f(46+16*a)}" fill="${t.hd}" stroke="${t.ln}" stroke-width="8"/><ellipse cx="${f(bx-side*16*a)}" cy="50" rx="${f(44*a)}" ry="${f(40+16*a)}" fill="${t.hd}"/></g>`}
 else s+=`<ellipse id="볼 부풂" cx="${f(side*S.ex*.74)}" cy="${f(S.my-2)}" rx="${f(S.ex*.38*(.6+.4*a))}" ry="${f(S.ex*.3*(.6+.4*a))}" fill="${t.puff}" opacity="${f(cl(a*1.4))}"/>`}
 if(P.ap>.03){const r=P.ap;s+=S.head?`<ellipse id="볼 화남" cx="-150" cy="14" rx="${f(32*r)}" ry="${f(20*r)}" fill="${t.bl2||t.bl}"/><ellipse cx="150" cy="14" rx="${f(32*r)}" ry="${f(20*r)}" fill="${t.bl2||t.bl}"/>`:`<ellipse id="볼 화남" cx="-100" cy="${S.my}" rx="${f(50*r)}" ry="${f(36*r)}" fill="${t.off}"/><ellipse cx="100" cy="${S.my}" rx="${f(50*r)}" ry="${f(36*r)}" fill="${t.off}"/>`}
 return s}
const drop=(c,x,y,z=30,op=1)=>`<path id="땀" d="M0 ${-z*.62}C${z*.14} ${-z*.3} ${z*.42} ${-z*.05} ${z*.42} ${z*.2}C${z*.42} ${z*.44} ${z*.22} ${z*.56} 0 ${z*.56}C${-z*.22} ${z*.56} ${-z*.42} ${z*.44} ${-z*.42} ${z*.2}C${-z*.42} ${-z*.05} ${-z*.14} ${-z*.3} 0 ${-z*.62}Z" transform="translate(${f(x)} ${f(y)})" fill="${c}" opacity="${f(op)}"/>`;
// ---- 소품 ----
function grains(t,n,total,pop,vis,pulse,gu){const y=344,span=total>8?440:400,z=38;vis=vis??total;let s='<g id="밥알 횟수">';
 for(let i=0;i<Math.min(vis,total);i++){const x=Math.round(CX+(i/(total-1)-.5)*span);
  const growing=gu!==undefined&&i===n-1&&gu<1;
  const empty=()=>{const k=pulse===undefined?0:Math.max(0,Math.sin(2*PI*(pulse*2-(i-n)*.15)));return `<path d="${grain(z-4)}" transform="translate(${x} ${y}) rotate(${TILT[i]}) scale(${f(1+.32*k)})" stroke="${k>.45?(t.g||t.ink):t.off}" stroke-width="${f(4+2*k)}"/>`};
  if(growing){const g=gu,sc=g<=0?0:back(g),rot=TILT[i]+18*(1-ease(g));s+=empty();
   if(g>0)s+=`<path d="${grain(z)}" transform="translate(${x} ${f(y-10*Math.sin(PI*cl(g*1.2)))}) rotate(${f(rot)}) scale(${f(sc)})" fill="${t.g||t.ink}" opacity="${f(cl(g*3))}"/>`;
   if(g>.05)s+=`<circle id="채움 물결" cx="${x}" cy="${y}" r="${f(18+30*ease(g))}" stroke="${t.g||t.ink}" stroke-width="${f(4*(1-g))}" opacity="${f(.7*(1-g))}"/>`;continue}
  s+=i<n?`<path d="${grain(z)}" transform="translate(${x} ${y}) rotate(${TILT[i]}) scale(${pop===i?1.35:1})" fill="${t.g||t.ink}"/>`:empty()}return s+'</g>'}
function waitDots(t,n,fr){const y=344;let s='<g id="다음 한 입 타이밍">';for(let i=0;i<3;i++){const x=CX+(i-1)*70;s+=`<circle cx="${x}" cy="${y}" r="18" stroke="${t.off}" stroke-width="4"/>`;const a=i<n?1:i===n?fr:0;if(a>.02)s+=`<circle cx="${x}" cy="${y}" r="${f(20*a)}" fill="${t.g||t.ink}"/>`}return s+'</g>'}
function burst(t,p,dense){const B=[[70,92,36,20],[150,190,28,-30],[62,300,32,40],[774,92,36,-24],[696,190,28,30],[784,300,32,-50]].concat(dense?[[236,48,28,70],[612,44,28,-40],[140,352,28,16],[716,352,28,-20],[440,28,24,80]]:[]);if(p<.02)return'';
 return '<g id="밥알 튀김">'+B.map(([x,y,z,r])=>{const px=lerp(CX+(x-CX)*.55,x,p),py=lerp(200+(y-200)*.55,y,p)+30*p*p;return `<path d="${grain(z*(.5+.5*p))}" transform="translate(${f(px)} ${f(py)}) rotate(${f(r+90*p)})" fill="${t.bu||t.ink}" opacity="${f(cl(1.6-p))}"/>`}).join('')+'</g>'}
function ellFill(cx,cy,rx,ry,v){if(v<=.005)return '';const Y=cy+ry-2*ry*cl(v);const pts=[];for(let i=0;i<=72;i++){const a=PI*2*i/72;pts.push([cx+rx*Math.cos(a),cy+ry*Math.sin(a)])}
 const o=[];for(let i=0;i<pts.length-1;i++){const P=pts[i],Q=pts[i+1],pi=P[1]>=Y,qi=Q[1]>=Y;if(pi)o.push(P);if(pi!==qi){const u=(Y-P[1])/(Q[1]-P[1]);o.push([P[0]+u*(Q[0]-P[0]),Y])}}
 return o.length>2?'M'+o.map(p=>f(p[0])+' '+f(p[1])).join('L')+'Z':''}
// ---- 많은 횟수용 표시 (ct = {mode, n, tot, u}) : 지금 값 v = n-1+u ----
function counter(t,ct){const {mode,n,tot}=ct,u=cl(ct.u??1),v=n-1+ease(u),ink=t.g||t.ink,y=344;let s=`<g id="횟수 표시 (${mode})">`;
 const ripple=(x,yy,r0=16)=>u>.03&&u<1?`<circle cx="${f(x)}" cy="${f(yy)}" r="${f(r0+26*ease(u))}" stroke="${ink}" stroke-width="${f(4*(1-u))}" opacity="${f(.7*(1-u))}"/>`:'';
 if(mode==='bar'){const x0=212,x1=568,w=x1-x0,h=26,fw=w*v/tot;s+=`<rect x="${x0}" y="${y-h/2}" width="${w}" height="${h}" rx="${h/2}" stroke="${t.off}" stroke-width="4"/>`;
  if(fw>1)s+=`<rect x="${x0}" y="${y-h/2}" width="${f(Math.max(h,fw))}" height="${h}" rx="${h/2}" fill="${ink}"/>`;
  for(let k=5;k<tot;k+=5){const x=x0+w*k/tot;s+=`<rect x="${f(x-1.5)}" y="${y+h/2+6}" width="3" height="${k%10?8:14}" rx="1.5" fill="${t.off}"/>`}
  s+=ripple(x0+Math.max(h/2,fw-h/2),y,12)}
 if(mode==='spoon'){const bx=470,rx=66,ry=32;s+=`<rect x="250" y="${y-8}" width="160" height="16" rx="8" fill="${t.off}"/>`;s+=`<path d="${ellFill(bx,y,rx,ry,v/tot)}" fill="${ink}"/>`;
  s+=`<ellipse cx="${bx}" cy="${y}" rx="${rx}" ry="${ry}" stroke="${ink}" stroke-width="6"/>`;const ly=y+ry-2*ry*(v/tot);if(u>.03&&u<1)s+=`<ellipse cx="${bx}" cy="${f(ly)}" rx="${f(20+30*ease(u))}" ry="${f(6+6*ease(u))}" stroke="${t.bg}" stroke-width="${f(4*(1-u))}" opacity="${f(.8*(1-u))}"/>`}
 if(mode==='five'){const k=Math.ceil(tot/5),gap=Math.min(52,400/(k-1)),x0=CX-gap*(k-1)/2-80,z=38;
  for(let i=0;i<k;i++){const cap=Math.min(5,tot-5*i),fr=cl((v-5*i)/cap),x=x0+i*gap,rot=TILT[i%TILT.length];
   s+=`<g transform="translate(${f(x)} ${y}) rotate(${rot})"><path d="${ellFill(0,0,z*.32,z*.5,fr)}" fill="${ink}"/><path d="${grain(z)}" stroke="${fr>=1?ink:t.off}" stroke-width="4"/></g>`;
   if(fr>0&&fr<1)s+=`<g transform="translate(${f(x)} ${y}) rotate(${rot})">${[...Array(4)].map((_,j)=>`<rect x="-7" y="${f(z*.5-z*(j+1)/5-1)}" width="14" height="2" fill="${t.bg}" opacity=".7"/>`).join('')}</g>`}
  const ci=Math.floor((n-1)/5);s+=ripple(x0+ci*gap,y,14)}
 if(mode==='lr'||mode==='rl'){const dir=mode==='lr'?1:-1,hit=CX+dir*230,sp=56,left=tot-(n-1);s+=`<rect x="${CX-250}" y="${y-2}" width="500" height="4" rx="2" fill="${t.off}" opacity=".6"/>`;
  s+=`<circle id="맞추는 곳" cx="${hit}" cy="${y}" r="26" stroke="${ink}" stroke-width="5"/>`;
  for(let j=0;j<Math.min(left,10);j++){const x=hit-dir*(j+1-ease(u))*sp;if(dir*(hit-x)>470)continue;let sc=1,op=1;if(j===0&&u>.6){sc=1+.6*(u-.6)/.4;op=1-(u-.6)/.4}
   if(op>.02)s+=`<path d="${grain(34)}" transform="translate(${f(x)} ${y}) rotate(${dir*90}) scale(${f(sc)})" fill="${ink}" opacity="${f(op)}"/>`}
  s+=ripple(hit,y,26)}
 return s+'</g>'}
const pstk=t=>t.ps?`stroke="${t.ps}" stroke-width="${t.psw||6}" stroke-linejoin="round"`:'';
// sp = [x, y, rot, big, full, inMouth, flip]
function spoon(t,x,y,rot=-4,big=false,full=true,inMouth=false,flip=false){const T=`translate(${f(x)} ${f(y)})${flip?' scale(-1 1)':''} rotate(${f(rot)})`;
 if(inMouth)return `<g id="숟가락 (입 안)" transform="${T}"><path d="M-30 -6H-640V14H-30Z" fill="${t.pf}" ${pstk(t)}/></g>`;let gs=full?[[-26,-30,24],[2,-38,-10],[28,-28,-30]]:[];if(big)gs=gs.concat([[-46,-22,40],[48,-20,-40],[-14,-58,10],[16,-62,-20],[-34,-48,30],[38,-48,-30],[0,-82,0]]);
 return `<g id="숟가락" transform="${T}"><path d="M-44 -6H-640V14H-44Z" fill="${t.pf}" ${pstk(t)}/><path d="M-60 -10H60C60 26 30 42 0 42C-30 42 -60 26 -60 -10Z" fill="${t.pf}" ${t.ps?pstk(t):`stroke="${t.pf}" stroke-width="6" stroke-linejoin="round"`}/>`+gs.map(([a,b,r])=>`<path d="${grain(30)}" transform="translate(${a} ${b}) rotate(${r})" fill="${t.rice||t.pf}" ${pstk(t)}/>`).join('')+'</g>'}
function hand(t,x,y,rot){const c=t.pf;if(t.ps)return `<g id="손바닥" transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)})"><path d="M-42 300V110C-86 96 -100 44 -80 14C-96 -10 -70 -34 -52 -14C-46 -60 -14 -66 -4 -36C8 -66 44 -60 44 -24C70 -38 94 -14 82 14C104 60 80 104 42 112V300Z" fill="${c}" ${pstk(t)}/></g>`;
 return `<g id="손바닥" transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)})">`+[[-72,-74,38,120],[-30,-106,40,150],[14,-100,40,146],[58,-70,36,116]].map(([a,b,w,h])=>`<rect x="${a}" y="${b}" width="${w}" height="${h}" rx="${w/2}" fill="${c}"/>`).join('')+`<rect x="-72" y="0" width="166" height="160" rx="52" fill="${c}"/><rect x="-36" y="120" width="96" height="300" fill="${c}"/><rect x="-92" y="26" width="40" height="112" rx="20" transform="rotate(-32 -72 130)" fill="${c}"/></g>`}
function cup(t,x,y,rot,lv){const top=-70,bot=70,h=bot-top,wy=bot-h*lv;return `<g id="물컵" transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)})"><path d="M${f(-44+(wy-top)/h*12)} ${f(wy)}H${f(44-(wy-top)/h*12)}L32 66Q31 72 24 72H-24Q-31 72 -32 66Z" fill="${t.water}"/><path d="M-44 -70H44L32 66Q31 72 24 72H-24Q-31 72 -32 66Z" ${sl(t.cupc||t.ps||t.pf,t.ps?7:9)}/></g>`}
const hasB=P=>!!(P.txt||P.gr||P.ct||P.wd!==undefined);
function mpos(S,P){const sc=(P.s||1)*S.z,sx=P.sx||1,sy=P.sy||1,fy=(P.fy||0)+(hasB(P)?S.up:S.idle);let yl=S.my+(P.jy||0)*S.mk;if(P.m==='open'&&(P.mh??30)>=5)yl+=.15*(P.mh??30)*S.mk;return {x:CX+(P.fx||0)+(P.mx||0)*S.mk*sc*sx,y:195+fy+yl*sc*sy}}
function cupAt(t,ax,ay,rot,lv,flow=0){const r=rot*PI/180,co=Math.cos(r),si=Math.sin(r);const K=.72;const tw=([x,y])=>{x=(x+44)*K;y=(y+70)*K;return [ax+x*co-y*si,ay+x*si+y*co]};
 const poly=[[-44,-70],[44,-70],[32,70],[-32,70]].map(tw);const area=pg=>{let a=0;for(let i=0;i<pg.length;i++){const [x1,y1]=pg[i],[x2,y2]=pg[(i+1)%pg.length];a+=x1*y2-x2*y1}return Math.abs(a)/2};
 const clip=Y=>{const o=[];for(let i=0;i<poly.length;i++){const P=poly[i],Q=poly[(i+1)%poly.length],pi=P[1]>=Y,qi=Q[1]>=Y;if(pi)o.push(P);if(pi!==qi){const u=(Y-P[1])/(Q[1]-P[1]);o.push([P[0]+u*(Q[0]-P[0]),Y])}}return o};
 const full=area(poly),ys=poly.map(p=>p[1]);let lo=Math.min(...ys),hi=Math.max(...ys);for(let k=0;k<30;k++){const m=(lo+hi)/2;if(area(clip(m))>lv*full)lo=m;else hi=m}
 const wp=clip(Math.max((lo+hi)/2,ay+1));let s='';if(wp.length>2&&lv>.01)s+=`<path id="물" d="M${wp.map(p=>f(p[0])+' '+f(p[1])).join('L')}Z" fill="${t.water}"/>`;
 if(flow>.05){const k=flow;s+=`<path id="물 흐름" d="M${f(ax+2)} ${f(ay-4-6*k)}Q${f(ax+22*k)} ${f(ay-2)} ${f(ax+30*k)} ${f(ay+14*k)}L${f(ax+8)} ${f(ay+10)}Q${f(ax-4)} ${f(ay+6)} ${f(ax+2)} ${f(ay-4-6*k)}Z" fill="${t.water}"/><ellipse id="입술에 닿은 물" cx="${f(ax+2)}" cy="${f(ay+2)}" rx="${f(9+5*k)}" ry="${f(6+4*k)}" fill="${t.water}"/>`}
 s+=`<g id="물컵" transform="translate(${f(ax)} ${f(ay)}) rotate(${f(rot)}) scale(.72) translate(44 70)"><path d="M-44 -70H44L32 66Q31 72 24 72H-24Q-31 72 -32 66Z" ${sl(t.cupc||t.ps||t.pf,t.ps?7:9)}/></g>`;return s}
// ---- 스타일 ----
const PA='#FBF8EE',CO='#1540B4';
const mk=o=>({ek:1,mk:1,z:1,tilt:5,fs:58,ty:278,up:-40,idle:4,...o});
const STY={};
STY.s2=mk({ex:128,ey:-37,ew:56,eh:78,sw:16,msw:13,my:31,z:1.25,
 th:{normal:{bg:PA,ink:CO,off:'#5D78D2',pf:CO,water:'#3E6AD6',text:CO,puff:'#D5DEF6'},angry:{bg:'#D23A45',ink:PA,off:'#F2A6AB',pf:PA,water:'#FFD7DA',text:PA,puff:'#F2A6AB'},done:{bg:CO,ink:PA,off:'#9CB0EE',pf:PA,water:'#9CC0FF',text:PA,puff:'#3F64CC'},alert:{bg:'#FFC83D',ink:'#14213D',off:'#8A6A12',pf:'#14213D',water:'#3E6AD6',text:'#14213D',puff:'#F5D37A'}}});
const s4t=(bg,hd,bl)=>({bg,hd,ln:'#3A2E2B',ink:'#2B2321',gl:'#FFFFFF',bl,bl2:'#FF9AA6',inner:'#E86F80',off:'#8C7D6E',g:'#2B2321',pf:'#FFFFFF',ps:'#3A2E2B',psw:6,water:'#3D8BDB',text:'#2B2321',bu:bg==='#FFE79A'?'#E8A33D':'#FFFFFF',mo:'#3A2E2B'});
STY.s4=mk({head:1,ex:104,ey:-34,ew:54,eh:68,sw:11,msw:9,my:24,z:1.2,num:650,sx:566,lfs:32,tilt:0,glint:true,ek:.72,mk:.72,fs:56,ty:266,up:-30,idle:6,
 th:{normal:s4t('#CFE6FF','#FFFDF5','#FFD9E0'),angry:s4t('#FF8F8A','#FFF1EC','#FFB3BA'),done:s4t('#FFE79A','#FFFDF5','#FFD0D9'),alert:s4t('#FFC83D','#FFFDF5','#FFD9E0')}});
// 초안 5: 검은 화면 + 푸른 밥알 눈, 입 없음, 빛 번짐 (로봇 머리용)
const s5t=(ink,txt)=>({bg:'#04060B',ink,off:'#1E3A66',pf:ink,water:'#3E9BFF',text:txt||ink,puff:'#0E2240',g:ink,bu:ink});
STY.s5=mk({ex:132,ey:-6,ew:84.4,eh:118.6,wideK:1,sw:18,msw:13,my:31,z:1.25,nomouth:1,glow:9,tilt:4,
 th:{normal:s5t('#4FC8FF','#8FDBFF'),done:s5t('#7FE0FF','#C2EEFF'),alert:s5t('#FFC24A'),angry:s5t('#FF6B7A'),water:s5t('#4FC8FF')}});
// ---- 색 섞기 ----
const hx=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16));const toh=a=>'#'+a.map(v=>Math.round(v).toString(16).padStart(2,'0')).join('').toUpperCase();
const cmix=(a,b,u)=>(typeof a==='string'&&typeof b==='string'&&a[0]==='#'&&b[0]==='#'&&a.length===7&&b.length===7)?toh(hx(a).map((v,i)=>lerp(v,hx(b)[i],u))):(u<.5?a:b);
function thmix(A,B,u){if(A===B||u<=0)return A;if(u>=1)return B;const o={};for(const k of new Set([...Object.keys(A),...Object.keys(B)]))o[k]=(A[k]!==undefined&&B[k]!==undefined)?cmix(A[k],B[k],u):(A[k]??B[k]);return o}
// ---- 표정 섞기 (상황 안의 급한 바뀜, 상황 사이 전환에 함께 씀) ----
const DEF={fx:0,fy:0,rot:0,s:1,sx:1,sy:1,edx:0,edy:0,es:1,bl:0,hl:.56,hh:1,jy:0,mx:0,mrot:0,mw:70,mh:0,mcv:0,ma:0,wa:0,mr:12,mlift:.35,ckL:0,ckR:0,ap:0,ub:-1};
const FACEK=Object.keys(DEF);
let CURS=null; // 지금 그리는 스타일 (상황 함수 안의 blend가 스타일별 눈 배율을 알 수 있게)
function mixP(A,B,u){const P={};const k=ease(u);
 for(const key of FACEK){const a=A[key]??DEF[key],b=B[key]??DEF[key];P[key]=lerp(a,b,k)}
 const ea=A.e||'n',eb=B.e||'n';
 if(ea===eb){P.e=ea;if(ea==='uneven')P.ub=lerp(A.ub??-1,B.ub??-1,k)}
 else if(NF.includes(ea)&&NF.includes(eb)){P.e='n';P.em=[-1,1].map(sd=>{const x=emul(ea,sd,A,CURS),y=emul(eb,sd,B,CURS);return [lerp(x[0],y[0],k),lerp(x[1],y[1],k)]})}
 else{P.e=u<.5?ea:eb;P.esq=.94*tri(u);if(u<.5){P.hl=A.hl??.56;P.hh=A.hh??1;P.ub=A.ub??-1}else{P.hl=B.hl??.56;P.hh=B.hh??1;P.ub=B.ub??-1}}
 const ma=A.m||'line',mb=B.m||'line';
 if(ma===mb)P.m=ma;
 else{P.m=u<.5?ma:mb;P.msq=.9*tri(u);const src=u<.5?A:B;for(const key of ['mw','mh','mcv','ma','wa','mr'])if(src[key]!==undefined)P[key]=lerp(P[key],src[key],.6)}
 P.up=lerp(A.up??(hasB(A)?1:0),B.up??(hasB(B)?1:0),k);
 return P}
// 상황 안의 급한 바뀜을 부드럽게: P1 → P2 를 u로 섞되, 소품·글자는 u<.5면 P1 쪽
function blend(P1,P2,u){if(u<=0)return P1;if(u>=1)return P2;const F=mixP(P1,P2,u);const base=u<.5?P1:P2;const o={...base};for(const k of [...FACEK,'e','em','esq','m','msq','up','ub'])if(F[k]!==undefined)o[k]=F[k];return o}
// ---- 씹기 ----
function chew(t,side,o={}){const c=(t*2)%1,ja=Math.sin(PI*c);const both=side===0;
 const pL=both?.8+.2*cs(c):side<0?.75+.25*cs(c):0,pR=both?.8-.2*cs(c):side>0?.75+.25*cs(c):0;
 return {m:'mog',mx:both?0:side*12,mrot:both?0:-side*8,jy:7*ja,ma:13+8*ja,ckL:pL,ckR:pR,sy:1-.025*ja,edy:-3*ja,...o}}
const popAt=(t)=>t>=.5&&t<.6;
const blkAt=(t,c,w=.12)=>{const u=(t-c)/w;return u<0||u>1?0:Math.sin(PI*u)};const blk=t=>blkAt(t,.7);
// ---- 상황 ----
const spoonIn=(t,S)=>{
  if(t<.42){const u=seg(t,0,.3),P={fx:70,e:'wide',edx:-16*(1-seg(t,.25,.4)),m:'open',mw:lerp(62,98,u),mh:lerp(10,82,u)};const m=mpos(S,P);const v=seg(t,.28,.42);
   P.sp=[lerp(lerp(-240,m.x-150,u),m.x,v),m.y-16,lerp(-10,-4,u)];P.mtop=t>=.36;return P}
  if(t<.56){const v=seg(t,.42,.54);const a={fx:70,e:'wide',m:'open',mw:lerp(98,56,v),mh:lerp(82,0,v),mcv:6,ckL:.7*v,ckR:.7*v},b={...a,e:'blink'};const P=blend(a,b,seg(t,.47,.53));const m=mpos(S,P);P.sp=[m.x,m.y-16,-4,false,true,v>.6];P.mtop=true;return P}
  if(t<.76){const v=seg(t,.56,.74);const a={fx:70,e:'blink',m:'line',mw:50,mcv:6,ckL:.75,ckR:.75},b={...a,e:'happy'};const P=blend(a,b,seg(t,.56,.64));const m=mpos(S,P);P.sp=[lerp(m.x,m.x-320,v),m.y-16+10*v,-4-6*v,false,false,v<.15];return P}
  // 감았던 눈은 놀란 눈 크기(1.14배)로 다시 뜬 뒤 천천히 보통 크기로 돌아옴 → 깜빡임 직후 크기가 툭 줄어드는 느낌 제거
  {const P=blend({fx:70,e:'happy',m:'line',mw:50,mcv:6,ckL:.75,ckR:.75},chew((t-.76)/.24*.5,0,{fx:70,nyam:0}),seg(t,.76,.84));P.es=lerp(S.wideK||1.14,1,ease(seg(t,.8,1)));return P}};
const water=(t,S)=>{const a=seg(t,0,.25),b=seg(t,.25,.62),c=seg(t,.72,1);const bk=c;
  const P1={fx:-40,rot:-4*b*(1-bk),edx:12*(1-seg(t,.15,.25)),mr:lerp(8,13,a),mw:52,mcv:12};
  const eyeK=t<.47?blend({...P1,e:'n',m:'o'},{...P1,e:'blink',m:'o'},seg(t,.17,.27)):blend({...P1,e:'blink',m:'o'},{...P1,e:'happy',m:'line'},seg(t,.68,.78));
  const P=eyeK;P.gul=t>.4&&t<.75?seg(t,.42,.72):undefined;
  const m=mpos(S,P);const ax=lerp(m.x+260,m.x+4,a)+lerp(0,260,bk),ay=lerp(m.y+50,m.y-4,a)+lerp(0,60,bk);
  const rot=lerp(0,-40,a)+lerp(0,-62,b);P.ca=[ax,ay,bk>0?lerp(-102,0,bk):rot,lerp(.62,.22,seg(t,.3,.68)),t>.3&&t<.7?Math.sin(PI*seg(t,.3,.7)):0];return P};
const approach=(t,side)=>({fx:96*side,m:'open',mw:62,mh:lerp(8,30,seg(t,.3,1)),edx:-14*side*seg(t,0,.7),sp:side>0?[lerp(-260,170,ease(t)),lerp(306,292,t),lerp(-10,-4,t)]:[W-lerp(-260,170,ease(t)),lerp(306,292,t),lerp(-10,-4,t),false,true,false,true]});
const cnt=(t,n0,tot,a=.46,b=.66)=>{const u=seg(t,a,b);return {gr:[n0+1,tot],gu:u,num:`${n0+1}/${tot}`,numPrev:`${n0}/${tot}`,nr:u}};
const A=[
['평소',[
 {n:'대기',loop:1,p:(t,i,S)=>({fy:3*sn(t),sy:1+(S&&S.nomouth?0:.012)*sn(t+.25),bl:blk(t)})},
 {n:'깜빡임',p:(t)=>({bl:blkAt(t,.12,.16)+blkAt(t,.5,.16),fy:2*sn(t)})},
 {n:'둘러보기',loop:1,p:(t)=>({fx:-140*sn(t),rot:-5*sn(t),edx:-14*sn(t),mw:48,bl:Math.abs(sn(t))<.12?.7*(1-Math.abs(sn(t))/.12):0})},
 {n:'졸림',loop:1,p:(t)=>({e:'half',hl:.56-.26*(1-cs(t))/2,m:'o',mr:10+3*(1-cs(t))/2,fy:6+10*(1-cs(t))/2,rot:3*sn(t),zz:t})},
 {n:'얼굴 놓침',loop:1,p:(t)=>({e:'small',m:'o',fx:150+50*sn(t),fy:-26,rot:6*sn(t),edx:16*sn(t),bl:blk(t),left:'어디 있어요?'})}]],
['식사 시작과 끝',[
 {n:'식사 시작',p:(t)=>({e:'happy',m:'line',mw:56,mcv:14,fy:-16*Math.abs(sn(t)),sy:1+.04*Math.abs(sn(t)),txt:'맛있게 먹어요',ts:t<.3?lerp(.5,1.12,ease(t/.3)):t<.45?lerp(1.12,1,ease((t-.3)/.15)):1})},
 {n:'식사 끝',th:'done',p:(t)=>({e:'happy',m:'line',mw:56,mcv:14,bu:ease(t),fy:-12*Math.abs(sn(t)),txt:'다 먹었어요',ts:back(t*2.5)})}]],
['다음 한 입',[
 {n:'다음 한 입 기다림',p:(t)=>({m:'line',mw:56,mcv:14,wd:0,wf:t,fy:2*sn(t),txt:'기다려요'})},
 {n:'다음 한 입 거의',p:(t)=>({m:'line',mw:56,mcv:14,wd:1,wf:t,fy:2*sn(t),txt:'기다려요'})},
 {n:'한 입 먹어요',p:(t)=>{const a={m:'line',mw:56,mcv:14,wd:2,wf:seg(t,0,.35),txt:'기다려요'},b={e:'happy',m:'open',mw:70,mcv:14,mh:30*seg(t,.35,.6),wd:3,wf:1,fy:-14*Math.abs(sn(t-.35,1.5)),txt:'한 입 먹어요',ts:back((t-.35)*4)};return blend(a,b,seg(t,.3,.42))}}]],
['한 입 넣기',[
 {n:'식판 보기',p:(t)=>({e:'low',m:'line',mw:48,edy:10*seg(t,0,.15),edx:16*sn(t),gr:[0,8],gv:Math.round(8*seg(t,0,.8))})},
 {n:'입 조금 벌림',p:(t)=>({m:'open',mw:62,mh:30*seg(t,.1,.7),edy:-8*seg(t,.1,.7),sy:1+.02*seg(t,.1,.7)})},
 {n:'아~ 따라 하기',p:(t)=>({m:'open',mw:lerp(62,104,seg(t,0,.6)),mh:lerp(30,96,seg(t,0,.6)),edy:lerp(-8,-22,seg(t,0,.6)),sy:1+.04*seg(t,0,.6),side:'아~',ss:t<.4?0:back((t-.4)*3)})},
 {n:'숟가락 다가옴 (왼쪽)',p:(t)=>approach(t,1)},
 {n:'숟가락 다가옴 (오른쪽)',p:(t)=>approach(t,-1)},
 {n:'숟가락 입 안으로',p:(t,i,S)=>spoonIn(t,S)},
 {n:'한 입이 커요',loop:1,p:(t)=>({fx:120,fy:-10,e:'wide',m:'o',bl:blkAt(t,.3),sp:[230,280+5*sn(t,2),-4+3*sn(t,2),1],sw:18*t,left2:'조금만',lr:4*sn(t,2)})}]],
['씹기',[
 {n:'씹기 왼쪽',loop:1,p:(t)=>chew(t,-1,{...cnt(t,3,8),nyam:-1})},
 {n:'씹기 오른쪽',loop:1,p:(t)=>chew(t,1,{...cnt(t,3,8),nyam:1})},
 {n:'씹기 양쪽',loop:1,p:(t)=>chew(t,0,{...cnt(t,3,8),nyam:0})},
 {n:'잘 씹는 중',loop:1,p:(t)=>chew(t,-1,{e:'happy',...cnt(t,5,8),nyam:-1})},
 {n:'꼭꼭',loop:1,p:(t)=>({e:'squint',m:'clench',fx:3*sn(t,4),sy:1-.03*Math.abs(sn(t,2)),sx:1+.03*Math.abs(sn(t,2)),txt:'꼭꼭!',ts:1+.08*Math.abs(sn(t,2))})},
 {n:'단단한 음식',p:(t)=>{const a={e:'wide',m:'line',mw:48,gr:[3,11],gv:8+Math.round(3*seg(t,0,.3)),num:'+3',ns:back(t*3)};return t<.3?a:blend(a,chew((t-.34)*1.5,1,{e:'low',gr:[3,11],num:'+3',nyam:1}),seg(t,.3,.42))}},
 {n:'우물쭈물',loop:1,p:(t)=>({e:'uneven',ub:-cs(t),m:'wa',wa:15*sn(t,2),fx:6*sn(t),sw:18*t,txt:'씹어 볼까요?'})},
 {n:'입 다물고',p:(t)=>blend({m:'open',mw:62,mh:30*(1-seg(t,.2,.6)),txt:'입 다물고'},{m:'clench',mw:84,txt:'입 다물고',sx:1+.03*Math.abs(sn(t-.6,2.5))},seg(t,.55,.65))},
 {n:'반대쪽으로',p:(t)=>{const u=seg(t,.15,.85);return {m:'mog',mx:lerp(-12,12,u),mrot:lerp(8,-8,u),ckL:1-u,ckR:u,edx:lerp(-10,10,u),fx:lerp(-20,40,u),txt:'반대쪽도'}}}]],
['안내와 경고',[
 {n:'천천히',loop:1,p:(t)=>({e:'half',m:'line',mw:56,mcv:14,fy:6*sn(t),rot:2*sn(t),txt:'천천히',ts:1+.04*sn(t)})},
 {n:'멈춰',p:(t)=>{const u=seg(t,0,.5);return {fx:-150*u,fy:-36*u,s:lerp(1,.86,u),m:'line',mw:48,hd:[646,lerp(460,190,back(t*2)),8+6*sn(cl(t-.5)*2,1)],l3:t>.35?'잠깐!':'',ts:back((t-.35)*3)}}},
 {n:'걱정 (화남 대체안)',loop:1,p:(t)=>({e:'worry',m:'line',mw:46,mcv:-20,rot:3*sn(t),fy:3*sn(t,2),sw:18*t,txt:'멈춰요'})},
 {n:'화남 (비교용)',th:'angry',loop:1,p:(t)=>({e:'angry',m:'line',mw:40,mcv:-18,ap:1+.15*Math.abs(sn(t,2)),fx:4*sn(t,3),sx:1.04,txt:'멈춰요'})},
 {n:'아직이에요',loop:1,p:(t)=>({e:'wide',m:'o',fx:22*sn(t,2),rot:4*sn(t,2),sw:18*t,txt:'아직이에요'})},
 {n:'선생님 불러요',th:'alert',loop:1,p:(t)=>({e:'worry',m:'line',mw:46,mcv:-20,fy:-10*Math.abs(sn(t,2)),txt:'선생님!',ts:1+.1*Math.abs(sn(t,2))})}]],
['삼키기',[
 {n:'충분히 씹었어요',th:'done',p:(t)=>({e:'happy',m:'line',mw:56,mcv:14,bu:ease(t),fy:-12*Math.abs(sn(t)),txt:'충분히 씹었어요',ts:back(t*2.5)})},
 {n:'꿀꺽',th:'done',p:(t)=>{const g=seg(t,.1,.8);return blend({e:'happy',m:'line',mw:56,mcv:14},{e:'blink',m:'line',mw:48,gul:g,sy:1-.04*Math.sin(PI*g),side:t>.3?'꿀꺽':'',ss:back((t-.3)*3)},seg(t,0,.1))}},
 {n:'입 안 확인',p:(t)=>({m:'open',mw:84,mh:56*seg(t,0,.4),edy:-6*seg(t,0,.4),txt:'아~ 보여 줘요'})},
 {n:'조금 남았어요',loop:1,p:(t)=>({e:'worry',m:'wa',wa:15*sn(t,2),rot:2*sn(t),txt:'조금 남았어요'})},
 {n:'칭찬',th:'done',p:(t)=>({e:'happy',hh:1.1,m:'open',mw:96,mh:62,rot:-6*Math.abs(sn(t)),fy:10*Math.abs(sn(t,2))-4,bu:ease(t),dense:1,txt:'잘했어요',ts:back(t*2.5)})}]],
['물',[
 {n:'물 한 모금',loop:1,p:(t)=>({fx:-110,fy:-6,m:'line',mw:56,mcv:14,edx:16+6*sn(t),bl:blk(t),cp:[680,200+6*sn(t),8+5*sn(t),.6],l4:'물 한 모금'})},
 {n:'물 마시는 중',p:(t,i,S)=>water(t,S)}]],
['교정 유도',[
 {n:'1단계 몸짓 단서',p:(t)=>{const u=seg(t,.25,.5);return blend({m:'mog',ma:13,gr:[3,8],num:'3/8'},{m:'o',mr:9,rot:12*u,edx:14*u,bl:blkAt(t,.62,.14),gr:[3,8],num:'3/8'},seg(t,.2,.32))}},
 {n:'2단계 화면 단서',loop:1,p:(t)=>({rot:8,edy:12,m:'line',mw:48,gr:[3,8],pl:t,num:'3/8',ns:1+.18*Math.abs(sn(t,2))})},
 {n:'3단계 말 단서',p:(t)=>blend({m:'open',mw:56,mh:18*Math.abs(sn(t,3)),txt:'조금 더 씹어요',ts:t<.3?back(t/.3):1,gr:[3,8],pl:t*.5},{m:'line',mw:56,mcv:10,txt:'조금 더 씹어요',gr:[3,8],pl:t*.5},seg(t,.7,.82))},
 {n:'4단계 시범 보이기',loop:1,p:(t)=>{const c=chew(t,0,{txt:'같이 꼭꼭',...cnt(t,3,8),num:undefined,nyam:0});c.jy*=1.6;c.ma+=5;return c}},
 {n:'5단계 선생님 부르기',th:'alert',loop:1,p:(t)=>({e:'worry',m:'line',mw:46,mcv:-20,fy:-10*Math.abs(sn(t,2)),txt:'선생님 도와주세요',ts:1+.06*Math.abs(sn(t,2))})},
 {n:'박자 맞춰 씹기',p:(t)=>{const b=Math.min(2,Math.floor(t*3)),u=t*3-b,ja=Math.sin(PI*u);return {m:'mog',jy:7*ja,ma:13+8*ja,ckL:.8,ckR:.8,sy:1-.025*ja,side:['하나','둘','셋'][b],ss:back(u*3),...cnt(u,4+b,8,.45,.7)}}},
 {n:'중간 칭찬 (절반)',p:(t)=>blend(chew(Math.min(t,.3)/.3*.5,0,{...cnt(t,3,8,.22,.4)}),{e:'happy',m:'line',mw:56,mcv:14,fy:-10*Math.abs(sn(t-.3,1.4)),bu:seg(t,.36,1),...cnt(t,3,8,.22,.4),txt:'절반 왔어요!',ts:back((t-.34)*3)},seg(t,.26,.38))},
 {n:'목표 도달 순간',p:(t)=>blend(chew(Math.min(t,.4)/.4*.5,0,{...cnt(t,7,8,.32,.5)}),{e:'happy',m:'open',mw:80,mh:40,fy:-12*Math.abs(sn(t-.4,1.3)),bu:seg(t,.46,1),dense:1,...cnt(t,7,8,.32,.5),txt:'충분히 씹었어요',ts:back((t-.44)*3)},seg(t,.36,.48))},
 {n:'덜 씹고 삼켰을 때',p:(t)=>blend({e:'wide',m:'o',mr:10,gul:seg(t,0,.3),sw:20*Math.min(t,.38),gr:[3,8]},{e:'happy',hh:.7,m:'line',mw:52,mcv:10,rot:-4*Math.sin(PI*seg(t,.38,.9)),gr:[3,8],txt:'괜찮아요',ts:back((t-.38)*3)},seg(t,.34,.46))},
 {n:'다음 목표 다시',p:(t)=>({m:'line',mw:56,mcv:14,fy:-6*Math.abs(sn(t,1.5)),gr:[0,8],gv:Math.round(8*seg(t,0,.6)),txt:'이번엔 8번',ts:1+.14*Math.sin(PI*seg(t,.6,.85))})},
 {n:'다 씹고 다음 한 입',p:(t)=>{const x=t<.4?lerp(-260,230,ease(t/.4)):t<.72?230+6*sn(t,4):lerp(230,-60,seg(t,.72,1));return chew(t,0,{fx:150,edx:-14,sp:[x,282,-4],left2:t>.35?'다 씹고 먹어요':''})}},
 {n:'안내 줄이기 1 처음',loop:1,p:(t)=>chew(t,0,{txt:'꼭꼭 씹어요',...cnt(t,3,8),nyam:0})},
 {n:'안내 줄이기 2 익숙해지면',loop:1,p:(t)=>chew(t,0,{...cnt(t,3,8),num:undefined})},
 {n:'안내 줄이기 3 스스로',loop:1,p:(t)=>({m:'line',mw:56,mcv:8,fy:3*sn(t),bl:blk(t),rot:3*Math.sin(PI*seg(t,.2,.45))})},
 {n:'오늘의 꼭꼭 기록',th:'done',p:(t)=>({e:'happy',m:'line',mw:56,mcv:14,fy:-8*Math.abs(sn(t)),gr:[8,10],gv:Math.round(10*seg(t,0,.6)),txt:'오늘 8번 꼭꼭',ts:1+.14*Math.sin(PI*seg(t,.6,.85))})}]],
['많은 횟수 표시',[
 {n:'게이지 바 · 씹는 중 22→23',loop:1,p:(t)=>chew(t,0,{ct:{mode:'bar',n:23,tot:44,u:seg(t,.46,.66)},nyam:0})},
 {n:'게이지 바 · 거의 다 42→43',loop:1,p:(t)=>chew(t,0,{ct:{mode:'bar',n:43,tot:44,u:seg(t,.46,.66)},nyam:0})},
 {n:'게이지 바 · 목표 도달 43→44',p:(t)=>blend(chew(Math.min(t,.4)/.4*.5,0,{ct:{mode:'bar',n:44,tot:44,u:seg(t,.3,.5)}}),{e:'happy',m:'open',mw:80,mh:40,fy:-12*Math.abs(sn(t-.4,1.3)),bu:seg(t,.46,1),dense:1,ct:{mode:'bar',n:44,tot:44,u:seg(t,.3,.5)},txt:'충분히 씹었어요',ts:back((t-.44)*3)},seg(t,.36,.48))},
 {n:'숟가락 게이지 · 씹는 중 22→23',loop:1,p:(t)=>chew(t,0,{ct:{mode:'spoon',n:23,tot:44,u:seg(t,.46,.66)},nyam:0})},
 {n:'숟가락 게이지 · 거의 다 42→43',loop:1,p:(t)=>chew(t,0,{ct:{mode:'spoon',n:43,tot:44,u:seg(t,.46,.66)},nyam:0})},
 {n:'숟가락 게이지 · 목표 도달 43→44',p:(t)=>blend(chew(Math.min(t,.4)/.4*.5,0,{ct:{mode:'spoon',n:44,tot:44,u:seg(t,.3,.5)}}),{e:'happy',m:'open',mw:80,mh:40,fy:-12*Math.abs(sn(t-.4,1.3)),bu:seg(t,.46,1),dense:1,ct:{mode:'spoon',n:44,tot:44,u:seg(t,.3,.5)},txt:'충분히 씹었어요',ts:back((t-.44)*3)},seg(t,.36,.48))},
 {n:'밥알 1개=5번 · 씹는 중 22→23',loop:1,p:(t)=>chew(t,0,{ct:{mode:'five',n:23,tot:44,u:seg(t,.46,.66)},nyam:0})},
 {n:'밥알 1개=5번 · 거의 다 42→43',loop:1,p:(t)=>chew(t,0,{ct:{mode:'five',n:43,tot:44,u:seg(t,.46,.66)},nyam:0})},
 {n:'밥알 1개=5번 · 목표 도달 43→44',p:(t)=>blend(chew(Math.min(t,.4)/.4*.5,0,{ct:{mode:'five',n:44,tot:44,u:seg(t,.3,.5)}}),{e:'happy',m:'open',mw:80,mh:40,fy:-12*Math.abs(sn(t-.4,1.3)),bu:seg(t,.46,1),dense:1,ct:{mode:'five',n:44,tot:44,u:seg(t,.3,.5)},txt:'충분히 씹었어요',ts:back((t-.44)*3)},seg(t,.36,.48))},
 {n:'리듬 왼→오 · 씹는 중 22→23',loop:1,p:(t)=>chew(t,0,{ct:{mode:'lr',n:23,tot:44,u:seg(t,.46,.66)},nyam:0})},
 {n:'리듬 왼→오 · 거의 다 42→43',loop:1,p:(t)=>chew(t,0,{ct:{mode:'lr',n:43,tot:44,u:seg(t,.46,.66)},nyam:0})},
 {n:'리듬 왼→오 · 목표 도달 43→44',p:(t)=>blend(chew(Math.min(t,.4)/.4*.5,0,{ct:{mode:'lr',n:44,tot:44,u:seg(t,.3,.5)}}),{e:'happy',m:'open',mw:80,mh:40,fy:-12*Math.abs(sn(t-.4,1.3)),bu:seg(t,.46,1),dense:1,ct:{mode:'lr',n:44,tot:44,u:seg(t,.3,.5)},txt:'충분히 씹었어요',ts:back((t-.44)*3)},seg(t,.36,.48))},
 {n:'리듬 오→왼 · 씹는 중 22→23',loop:1,p:(t)=>chew(t,0,{ct:{mode:'rl',n:23,tot:44,u:seg(t,.46,.66)},nyam:0})},
 {n:'리듬 오→왼 · 거의 다 42→43',loop:1,p:(t)=>chew(t,0,{ct:{mode:'rl',n:43,tot:44,u:seg(t,.46,.66)},nyam:0})},
 {n:'리듬 오→왼 · 목표 도달 43→44',p:(t)=>blend(chew(Math.min(t,.4)/.4*.5,0,{ct:{mode:'rl',n:44,tot:44,u:seg(t,.3,.5)}}),{e:'happy',m:'open',mw:80,mh:40,fy:-12*Math.abs(sn(t-.4,1.3)),bu:seg(t,.46,1),dense:1,ct:{mode:'rl',n:44,tot:44,u:seg(t,.3,.5)},txt:'충분히 씹었어요',ts:back((t-.44)*3)},seg(t,.36,.48))},
 {n:'숫자만 · 씹는 중 22→23',loop:1,p:(t)=>chew(t,0,{ct:{mode:'num',n:23,tot:44,u:seg(t,.46,.66)},nyam:0})},
 {n:'숫자만 · 거의 다 42→43',loop:1,p:(t)=>chew(t,0,{ct:{mode:'num',n:43,tot:44,u:seg(t,.46,.66)},nyam:0})},
 {n:'숫자만 · 목표 도달 43→44',p:(t)=>blend(chew(Math.min(t,.4)/.4*.5,0,{ct:{mode:'num',n:44,tot:44,u:seg(t,.3,.5)}}),{e:'happy',m:'open',mw:80,mh:40,fy:-12*Math.abs(sn(t-.4,1.3)),bu:seg(t,.46,1),dense:1,ct:{mode:'num',n:44,tot:44,u:seg(t,.3,.5)},txt:'충분히 씹었어요',ts:back((t-.44)*3)},seg(t,.36,.48))}]]];
const ALL=[];for(const [g,l] of A)for(const s of l){s.g=g;ALL.push(s)}const BY={};for(const s of ALL)BY[s.n]=s;
// ---- 그리기: 얼굴 · 소품 · 글자를 따로 ----
function faceSvg(S,t,P,gulOp=1,swOp=1){const up=P.up??(hasB(P)?1:0);
 const fx=P.fx||0,fy=(P.fy||0)+lerp(S.idle,S.up,up),rot=P.rot||0,sc=(P.s||1)*S.z,sx=P.sx||1,sy=P.sy||1;
 let inner=S.head?`<g id="머리"><path d="M-242 340C-262 90 -262 -40 -210 -96C-158 -150 -60 -160 4 -156C86 -152 170 -140 216 -86C262 -32 258 92 240 340Z" fill="${t.hd}" stroke="${t.ln}" stroke-width="8" stroke-linejoin="round"/></g>`:'';
 inner+=S.nomouth?eyes(S,t,P):cheeks(S,t,P)+eyes(S,t,P)+mouth(S,t,P);
 if(S.head)inner+=`<g id="볼"><ellipse cx="-150" cy="12" rx="24" ry="13" fill="${t.bl}"/><ellipse cx="150" cy="12" rx="24" ry="13" fill="${t.bl}"/></g>`;
 if(P.gul!==undefined&&gulOp>.02){const g=P.gul,y0=S.my+30*S.mk;inner+=`<g opacity="${f(gulOp)}"><ellipse id="넘어가는 밥" cx="0" cy="${f(y0+70*g*S.mk)}" rx="${f(15*S.mk*(1-.4*g))}" ry="${f(19*S.mk*(1-.4*g))}" fill="${t.ink}" opacity="${f(cl(1.4-g))}"/>`;
  const cy=y0+40*S.mk+70*g*S.mk,w=S.msw*.55;inner+=`<g id="동작선 삼키기"><path d="M-14 ${f(cy)}L0 ${f(cy+12)}L14 ${f(cy)}M-14 ${f(cy+18)}L0 ${f(cy+30)}L14 ${f(cy+18)}" ${sl(t.mo||t.ink,w)} opacity="${f(cl(1.2-g))}"/></g></g>`}
 if(P.sw!==undefined&&swOp>.02)inner+=drop(P._swc||t.water,S.ex+S.ew*.6+14,S.ey-S.eh*.45+P.sw,30,swOp);
 const tf=`translate(${f(CX+fx)} ${f(195+fy)}) rotate(${f(rot)}) scale(${f(sc*sx)} ${f(sc*sy)})`;
 return {face:`<g id="얼굴" transform="${tf}">${inner}</g>`,mtop:P.mtop&&!S.nomouth?`<g id="입 (숟가락 위)" transform="${tf}">${mouth(S,t,P)}</g>`:''}}
const PROPS=['sp','ca','hd','cp','gr','ct','wd','bu'];
function propSvg(S,t,P,k){if(k==='sp')return P.sp?spoon(t,P.sp[0],P.sp[1],P.sp[2],P.sp[3],P.sp[4]??true,P.sp[5],P.sp[6]):'';if(k==='ca')return P.ca?cupAt(t,...P.ca):'';if(k==='hd')return P.hd?hand(t,...P.hd):'';if(k==='cp')return P.cp?cup(t,...P.cp):'';
 if(k==='gr')return P.gr?grains(t,P.gr[0],P.gr[1],P.pop,P.gv,P.pl,P.gu):'';if(k==='ct')return P.ct&&P.ct.mode!=='num'?counter(t,P.ct):'';if(k==='wd')return P.wd!==undefined?waitDots(t,P.wd,P.wf):'';if(k==='bu')return P.bu!==undefined?burst(t,P.bu,P.dense):'';return ''}
function textList(S,t,P){const L=[];const add=(slot,s,x,y,size,anchor='middle',r=0)=>{if(s&&size>2)L.push({slot,s,x,y,size,color:t.text,anchor,rot:r,op:1})};
 const ty2=(P.wd!==undefined||((P.gr||P.ct)&&P.txt))?S.ty-30:S.ty;
 if(P.txt)add('txt',P.txt,CX,ty2+(1-(P.ts??1))*S.fs*.5,S.fs*(P.ts??1));
 const roll=(slot,a,b,x,y,sz,anc,r)=>{if(r===undefined||r>=1||a===b){add(slot,b,x,y,sz,anc);return}
  if(r<.45){const q=ease(r/.45);add(slot+'0',a,x,y-sz*.35*q,sz*(1-.2*q),anc);if(L.length)L[L.length-1].op=1-q}
  else{const q=cl((r-.45)/.55),sc=back(q);add(slot,b,x,y+sz*.3*(1-q)+sz*(1-sc)*.4,sz*Math.max(.3,sc),anc);if(L.length)L[L.length-1].op=cl(q*2.5)}};
 if(P.num){const x=(S.num||664)+(P.gr&&P.gr[1]>8?14:0),sz=(S.num?36:42)*(P.ns??1);roll('num',P.numPrev,P.num,x,316,sz,'start',P.numPrev?P.nr:undefined)}
 if(P.ct){const c=P.ct,r=cl(c.u??1),roll0=roll,roll1=(slot,a,b,x,y,sz,anc)=>roll0(slot,a,b,x,y,sz,anc,r);
  const big=c.mode==='num',X=c.mode==='rl'?CX-300:c.mode==='lr'?CX+300:592,Y=big?300:322,SZ=big?(S.head?62:68):(S.num?34:40),anc=big?'middle':c.mode==='rl'?'end':c.mode==='lr'?'start':'start';
  if(c.mode==='lr'||c.mode==='rl'){if(!P.txt)roll1('ctn',`${c.tot-c.n+1}번 남음`,`${c.tot-c.n}번 남음`,c.mode==='lr'?CX-250:CX+250,Y-46,S.head?26:30,c.mode==='lr'?'start':'end')}
  else roll1('ctn',`${c.n-1}`,`${c.n}`,big?CX-18:X,big?Y:Y,SZ,big?'end':'start');
  if(big)add('ctt',`/ ${c.tot}`,CX-6,Y+SZ*.38,SZ*.5,'start');else if(c.mode!=='lr'&&c.mode!=='rl')add('ctt',`/${c.tot}`,X+SZ*(String(c.n).length*.62)+4,Y+SZ*.38,SZ*.55,'start');
  if(c.mode==='five'&&!P.txt)add('ctl','밥알 1개 = 5번',CX-260,Y-40,S.head?22:26,'start')}
 if(P.side)add('side',P.side,S.sx||668,226,S.fs*(P.ss??1),'start');
 if(P.left)add('left',P.left,S.lfs?30:44,S.lfs?318:300,S.lfs||40,'start');if(P.left2)add('left2',P.left2,44,40,S.fs,'start',P.lr||0);
 if(P.l3)add('l3',P.l3,272,S.ty+2,S.fs*(P.ts??1));if(P.l4)add('l4',P.l4,270,300,46);
 if(P.zz!==undefined){const z=P.zz;add('z1','z',S.sx||668,lerp(250,190,z),lerp(30,56,z),'start',-10);add('z2','Z',(S.sx||668)+44,lerp(200,140,z),lerp(40,70,z),'start',-10)}
 if(P.nyam!==undefined){const k=P.nyam,j=6*sn((P.jy||0)/7);if(k===0){add('ny1','냠',S.head?66:110,104,S.head?40:52,'middle',14+j);add('ny2','냠',S.head?778:734,104,S.head?40:52,'middle',-14-j)}else add(k<0?'ny1':'ny2','냠냠',k<0?(S.head?66:110):(S.head?778:734),104,S.head?40:52,'middle',k<0?14+j:-14-j)}
 return L}
const svgWrap=(bg,body)=>`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" fill="none"><rect id="배경" width="${W}" height="${H}" fill="${bg}"/>${body}</svg>`;
function render(S,st,P){const t=S.th[st.th||'normal'];P={...P,_swc:st.th?t.ink:t.water};const F=faceSvg(S,t,P);
 const sp=propSvg(S,t,P,'sp');let c=F.face+sp+F.mtop;for(const k of PROPS)if(k!=='sp')c+=propSvg(S,t,P,k);
 if(S.glow)c=`<defs><filter id="빛번짐" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${S.glow}" result="b"/><feGaussianBlur in="SourceGraphic" stdDeviation="${S.glow*.35}" result="b2"/><feMerge><feMergeNode in="b"/><feMergeNode in="b2"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs><g filter="url(#빛번짐)">${c}</g>`;
 return {svg:svgWrap(t.bg,c),texts:textList(S,t,P)}}
function stateP(S,st,t){CURS=S;return st.p(t,0,S)}
function frames(key,st,n=N){const S=STY[key];const out=[];for(let i=0;i<n;i++){const t=st.loop?i/n:i/(n-1);out.push(render(S,st,stateP(S,st,t)))}return out}
// ---- 전환 A → B ----
const near=(a,b)=>a&&b&&a.length===b.length;
function transition(key,stA,stB,n=TN,tA0=0){const S=STY[key];CURS=S;const tA=S.th[stA.th||'normal'],tB=S.th[stB.th||'normal'];const lum=c=>{const [r,g,b]=hx(c);return .3*r+.59*g+.11*b};const flip=Math.sign(lum(tA.bg)-lum(tA.ink))!==Math.sign(lum(tB.bg)-lum(tB.ink));
 const wrap=x=>((x%1)+1)%1,dt=n/N;
 // 앞 상황은 전환 동안에도 계속 움직이다 멈추고, 뒤 상황은 미리 움직이기 시작해 전환 끝에서 시작 프레임과 정확히 이어짐
 const atA=u=>({...stateP(S,stA,stA.loop?wrap(tA0+u*dt):1),_swc:stA.th?tA.ink:tA.water}),atB=u=>({...stateP(S,stB,stB.loop?wrap(-(1-u)*dt):0),_swc:stB.th?tB.ink:tB.water});const out=[];
 for(let i=0;i<n;i++){const u=(i+1)/(n+1),k=ease(u);const t=thmix(tA,tB,k);const PA=atA(u),PB=atB(u);
  const P=mixP(PA,PB,u);let bgSvg=null,tt=t;
  // 예비 동작: 살짝 웅크렸다가 다음 표정으로 가볍게 올라감
  const dip=Math.sin(PI*seg(u,0,.42)),lift=Math.sin(PI*seg(u,.45,.95));P.fy=(P.fy||0)+7*dip-8*lift;const sqk=S.nomouth?0:1;P.sy=(P.sy||1)*(1-sqk*(.035*dip-.03*lift));P.sx=(P.sx||1)*(1+sqk*(.02*dip-.015*lift)); // 초안 5는 눈 크기를 고정해서 들썩임만 남김
  if(flip){const r=880*ease(seg(u,.18,.82));tt=r>475?tB:tA;bgSvg=`<rect width="${W}" height="${H}" fill="${tA.bg}"/>`+(r>1?`<circle cx="${CX}" cy="-300" r="${f(r)}" fill="${tB.bg}"/>`:'');P.esq=Math.max(P.esq||0,.94*tri(seg(u,.2,.8)));P.msq=Math.max(P.msq||0,.85*tri(seg(u,.2,.8)))}
  // 얼굴 안의 부속(땀, 삼킴)은 서서히 사라지거나 나타남
  if(PA.sw!==undefined||PB.sw!==undefined){P.sw=PB.sw!==undefined&&PA.sw!==undefined?lerp(PA.sw,PB.sw,k):(PA.sw??PB.sw);P._swc=u<.5?PA._swc:PB._swc}
  const swOp=PA.sw!==undefined&&PB.sw!==undefined?1:PA.sw!==undefined?1-seg(u,0,.5):seg(u,.5,1);
  if(PA.gul!==undefined||PB.gul!==undefined)P.gul=PA.gul??PB.gul;const gulOp=PA.gul!==undefined&&PB.gul!==undefined?1:PA.gul!==undefined?1-seg(u,0,.4):seg(u,.6,1);
  const F=faceSvg(S,tt,P,gulOp,swOp);let body=F.face;
  for(const kk of PROPS){const a=propSvg(S,tt,PA,kk),b=propSvg(S,tt,PB,kk);if(!a&&!b)continue;
   let shared=null;
   if(kk==='gr'&&PA.gr&&PB.gr&&PA.gr[1]===PB.gr[1])shared={...PB,gr:[u<.5?PA.gr[0]:PB.gr[0],PB.gr[1]],gv:Math.round(lerp(PA.gv??PA.gr[1],PB.gv??PB.gr[1],k)),pop:-1,pl:undefined};
   if(kk==='sp'&&PA.sp&&PB.sp&&!!PA.sp[6]===!!PB.sp[6])shared={sp:PA.sp.map((v,j)=>typeof v==='number'&&typeof PB.sp[j]==='number'?lerp(v,PB.sp[j],k):(u<.5?v:PB.sp[j]))};
   if(kk==='cp'&&PA.cp&&PB.cp)shared={cp:PA.cp.map((v,j)=>lerp(v,PB.cp[j],k))};
   if(kk==='hd'&&PA.hd&&PB.hd)shared={hd:PA.hd.map((v,j)=>lerp(v,PB.hd[j],k))};
   if(kk==='wd'&&PA.wd!==undefined&&PB.wd!==undefined)shared={wd:u<.5?PA.wd:PB.wd,wf:u<.5?PA.wf:PB.wf};
   if(shared){body+=propSvg(S,tt,shared,kk);continue}
   const oa=1-seg(u,0,.6),ob=seg(u,.35,1);
   // 소품은 들어온 방향으로 살짝 밀려 나가고, 새 소품은 살짝 밀려 들어옴
   if(a&&oa>.02)body+=`<g opacity="${f(oa)}" transform="translate(0 ${f(18*k)})">${a}</g>`;if(b&&ob>.02)body+=`<g opacity="${f(ob)}" transform="translate(0 ${f(18*(1-k))})">${b}</g>`}
  const LA=textList(S,tt,{...PA,up:0}),LB=textList(S,tt,{...PB,up:0});const texts=[];
  for(const x of LA){const y=LB.find(z=>z.slot===x.slot&&z.s===x.s);if(y){texts.push({...y,x:lerp(x.x,y.x,k),y:lerp(x.y,y.y,k),size:lerp(x.size,y.size,k),rot:lerp(x.rot,y.rot,k),color:tt.text})}
   else{const o=1-seg(u,0,.55);if(o>.02)texts.push({...x,op:o,size:x.size*(1-.15*k),y:x.y-x.size*.3*k,color:tt.text})}}
  for(const y of LB){if(LA.find(z=>z.slot===y.slot&&z.s===y.s))continue;const o=seg(u,.4,1);if(o>.02)texts.push({...y,op:o,size:y.size*(.85+.15*o),y:y.y+y.size*.3*(1-o),color:tt.text})}
  out.push({svg:bgSvg?svgWrap(tA.bg,bgSvg.replace(/^<rect[^>]*\/>/,'')+body):svgWrap(t.bg,body),texts})}
 return out}
// ---- 전환 목록 (실제 식사 흐름에서 일어나는 것) ----
const E=`대기>깜빡임|깜빡임>대기|대기>둘러보기|둘러보기>대기|대기>졸림|졸림>대기|대기>얼굴 놓침|얼굴 놓침>대기|둘러보기>얼굴 놓침|대기>식사 시작|식사 시작>식판 보기|
식판 보기>입 조금 벌림|입 조금 벌림>아~ 따라 하기|아~ 따라 하기>숟가락 다가옴 (왼쪽)|아~ 따라 하기>숟가락 다가옴 (오른쪽)|입 조금 벌림>숟가락 다가옴 (왼쪽)|입 조금 벌림>숟가락 다가옴 (오른쪽)|
숟가락 다가옴 (왼쪽)>숟가락 입 안으로|숟가락 다가옴 (오른쪽)>숟가락 입 안으로|숟가락 다가옴 (왼쪽)>한 입이 커요|숟가락 다가옴 (오른쪽)>한 입이 커요|한 입이 커요>숟가락 다가옴 (왼쪽)|한 입이 커요>대기|
숟가락 입 안으로>씹기 양쪽|숟가락 입 안으로>씹기 왼쪽|숟가락 입 안으로>씹기 오른쪽|숟가락 입 안으로>단단한 음식|숟가락 입 안으로>입 다물고|
씹기 왼쪽>반대쪽으로|반대쪽으로>씹기 오른쪽|씹기 오른쪽>씹기 왼쪽|씹기 왼쪽>씹기 양쪽|씹기 양쪽>씹기 왼쪽|씹기 오른쪽>씹기 양쪽|씹기 양쪽>씹기 오른쪽|
씹기 왼쪽>잘 씹는 중|씹기 오른쪽>잘 씹는 중|씹기 양쪽>잘 씹는 중|잘 씹는 중>충분히 씹었어요|잘 씹는 중>중간 칭찬 (절반)|씹기 양쪽>중간 칭찬 (절반)|중간 칭찬 (절반)>씹기 양쪽|
단단한 음식>꼭꼭|꼭꼭>씹기 양쪽|단단한 음식>씹기 오른쪽|씹기 양쪽>입 다물고|입 다물고>씹기 양쪽|
씹기 양쪽>우물쭈물|우물쭈물>씹기 양쪽|우물쭈물>1단계 몸짓 단서|씹기 왼쪽>1단계 몸짓 단서|1단계 몸짓 단서>2단계 화면 단서|2단계 화면 단서>3단계 말 단서|3단계 말 단서>4단계 시범 보이기|4단계 시범 보이기>5단계 선생님 부르기|
1단계 몸짓 단서>씹기 양쪽|2단계 화면 단서>씹기 양쪽|3단계 말 단서>씹기 양쪽|4단계 시범 보이기>박자 맞춰 씹기|박자 맞춰 씹기>씹기 양쪽|박자 맞춰 씹기>목표 도달 순간|5단계 선생님 부르기>대기|
씹기 양쪽>천천히|천천히>씹기 양쪽|천천히>다음 한 입 기다림|
씹기 양쪽>아직이에요|아직이에요>씹기 양쪽|아직이에요>멈춰|멈춰>걱정 (화남 대체안)|멈춰>화남 (비교용)|걱정 (화남 대체안)>씹기 양쪽|화남 (비교용)>씹기 양쪽|걱정 (화남 대체안)>선생님 불러요|화남 (비교용)>선생님 불러요|선생님 불러요>대기|
씹기 양쪽>목표 도달 순간|목표 도달 순간>충분히 씹었어요|충분히 씹었어요>꿀꺽|꿀꺽>입 안 확인|입 안 확인>조금 남았어요|조금 남았어요>씹기 양쪽|입 안 확인>칭찬|꿀꺽>칭찬|칭찬>다음 한 입 기다림|
씹기 양쪽>덜 씹고 삼켰을 때|덜 씹고 삼켰을 때>다음 목표 다시|다음 목표 다시>다음 한 입 기다림|
다음 한 입 기다림>다음 한 입 거의|다음 한 입 거의>한 입 먹어요|한 입 먹어요>식판 보기|한 입 먹어요>입 조금 벌림|한 입 먹어요>숟가락 다가옴 (왼쪽)|
씹기 양쪽>다 씹고 다음 한 입|다 씹고 다음 한 입>씹기 양쪽|다 씹고 다음 한 입>다음 한 입 기다림|
칭찬>물 한 모금|다음 한 입 기다림>물 한 모금|물 한 모금>물 마시는 중|물 마시는 중>다음 한 입 기다림|물 마시는 중>대기|
숟가락 입 안으로>안내 줄이기 1 처음|숟가락 입 안으로>안내 줄이기 2 익숙해지면|숟가락 입 안으로>안내 줄이기 3 스스로|안내 줄이기 1 처음>충분히 씹었어요|안내 줄이기 2 익숙해지면>충분히 씹었어요|안내 줄이기 3 스스로>충분히 씹었어요|
칭찬>식사 끝|다음 한 입 기다림>식사 끝|식사 끝>오늘의 꼭꼭 기록|오늘의 꼭꼭 기록>대기|식사 끝>대기|씹기 양쪽>얼굴 놓침|얼굴 놓침>씹기 양쪽`.split('|').map(x=>x.trim()).filter(Boolean).map(x=>x.split('>'));
// 앱에서 쓰기: 아무 시점 t의 한 장면을 그림. patch(P)로 횟수 등 실시간 값을 덮어씀
function renderAt(key,stName,t,patch){const S=STY[key],st=BY[stName];if(!st)throw new Error('없는 상황: '+stName);let P=stateP(S,st,t);if(patch)P=patch(P)||P;return render(S,st,P)}
// 실시간 횟수: live={n,tot,mode,changedAt(ms)}, now(ms). mode: 'grains'(8개 이하 밥알) | 'bar' | 'spoon' | 'five' | 'lr' | 'rl' | 'num'
function liveCount(P,live,now,dur=350){if(!live||!(P.gr||P.ct||P.num))return P;if(P.gr&&P.gv!==undefined)return P;const u=cl((now-(live.changedAt??-1e9))/dur),n=live.n,tot=live.tot;
 const mode=live.mode||(tot<=10?'grains':'bar');const o={...P};delete o.pop;
 if(mode==='grains'){o.ct=undefined;o.gr=[n,tot];o.gu=n>0?u:undefined;if(P.num!==undefined||P.gr){o.num=`${n}/${tot}`;o.numPrev=n>0?`${n-1}/${tot}`:undefined;o.nr=u}}
 else{o.gr=undefined;o.gu=undefined;o.num=undefined;o.numPrev=undefined;o.ct={mode,n,tot,u}}
 return o}
const MA={N,TN,A,ALL,BY,E,STY,frames,transition,renderAt,liveCount,groups:()=>A.map(([g,l])=>[g,l.map(s=>s.n)])};
if(typeof module!=='undefined'&&module)module.exports=MA;else window.MA=MA;}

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
