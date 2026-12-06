/*! Mealo 3D 목업 v0.4 (확정 디자인: 낮고 넓적한 몸통 + 납작 경첩형 목) — 사이트에 넣어 쓰는 모듈
 * 먼저 불러올 것: three.js r128, OrbitControls, RoomEnvironment, face-engine.js, face-player.js
 * 사용: const m = Mealo3D.create(document.getElementById('robot'), { phone:'ip14', state:'대기' });
 *       m.setState('칭찬'); m.setNeck(20,-10); m.setCount(3,8); m.detachPhone(); m.dispose();
 * 이 파일은 make_module2.py가 만든다. 직접 고치지 말 것.
 */
(function(root){
const UI="\n    <div class=\"box\"><h3>휴대폰</h3>\n      <select id=\"phone\"></select>\n      <label class=\"ck\"><input type=\"checkbox\" id=\"body\" checked> 로봇 몸체 함께 보기</label>\n      <div class=\"row\" style=\"margin-top:8px\" hidden>몸통 형태</div>\n      <select id=\"shape\" hidden><option value=\"wide\">낮고 넓적한 형 (150 × 96 × 74)</option><option value=\"round\">이전 원통형 (122 × 82 × 78)</option></select>\n      <div class=\"row\" style=\"margin-top:8px\" hidden>목 형태</div>\n      <select id=\"neck\" hidden></select>\n      <div id=\"neckinfo\" style=\"font-size:12px;color:var(--mute);margin-top:4px\"></div>\n    </div>\n    <div class=\"box\"><h3>목 (좌우 + 위아래)</h3>\n      <div class=\"row\">좌우 <input type=\"range\" id=\"pan\" min=\"-60\" max=\"60\" value=\"0\"><span id=\"panv\" style=\"min-width:38px;text-align:right\">0°</span></div>\n      <div class=\"row\">위아래 <input type=\"range\" id=\"tilt\" min=\"-25\" max=\"25\" value=\"0\"><span id=\"tiltv\" style=\"min-width:38px;text-align:right\">0°</span></div>\n      <label class=\"ck\"><input type=\"checkbox\" id=\"motion\" checked> 표정에 맞춰 움직이기</label>\n      <div class=\"btns\" style=\"margin-top:8px\"><button id=\"center\">가운데로</button><button id=\"attach\">휴대폰 떼기</button></div>\n      <label class=\"ck\"><input type=\"checkbox\" id=\"inside\"> 내부 보기 (배터리·보드·서보)</label>\n    </div>\n    <div class=\"box\"><h3>보는 각도</h3>\n      <div class=\"btns\" id=\"views\"></div>\n      <label class=\"ck\"><input type=\"checkbox\" id=\"spin\"> 천천히 돌기</label>\n    </div>\n    <div class=\"box\"><h3>표정</h3>\n      <select id=\"state\"></select>\n      <div class=\"btns\" style=\"margin-top:8px\" id=\"quick\"></div>\n      <label class=\"ck\"><input type=\"checkbox\" id=\"auto\"> 식사 흐름 자동 재생</label>\n    </div>\n    <div class=\"box\"><h3>화면</h3>\n      <div class=\"btns\" id=\"styles\"></div>\n      <div class=\"row\" style=\"margin-top:8px\">밝기 <input type=\"range\" id=\"bri\" min=\"40\" max=\"160\" value=\"100\"></div>\n      <div class=\"row\">배경 <div class=\"btns\" id=\"bgs\"></div></div>\n    </div>\n  ";
function create(el,options){
const opt=Object.assign({phone:'ip14',body:true,motion:true,spin:false,background:'dark',state:'대기',style:'s5',view:'예시 각도',brightness:1,engine:root.MA,Player:root.FacePlayer,THREE:root.THREE},options||{});
const THREE=opt.THREE,MA=opt.engine,FacePlayer=opt.Player;
if(!THREE||!THREE.OrbitControls||!THREE.RoomEnvironment) throw new Error('three.js r128, OrbitControls, RoomEnvironment를 먼저 불러오세요');
if(!MA||!FacePlayer) throw new Error('face-engine.js와 face-player.js를 먼저 불러오세요');

const ui=document.createElement('div');ui.innerHTML=UI;const specEl=document.createElement('div');
const $=id=>id==='stage'?el:(id==='spec'?specEl:ui.querySelector('#'+id));
// ---- 휴대폰 규격 (mm, 제조사 공개 사양 기준) ----
// disp: 화면 크기(px)와 ppi로 계산한 실제 표시 영역. cut: 노치/다이내믹 아일랜드/펀치홀
const PHONES={
 ip14:{name:'iPhone 14 (844×390)',w:146.7,h:71.5,d:7.8,r:10.3,px:[2532,1170],ppi:460,pt:[844,390],dr:8.6,cut:{type:'notch',w:34.8,h:5.4},cam:'ip2',frame:'#B9C0CC',back:'#1C2230'},
 ip15:{name:'iPhone 15 (852×393)',w:147.6,h:71.6,d:7.8,r:10.3,px:[2556,1179],ppi:460,pt:[852,393],dr:8.6,cut:{type:'island',w:19.8,h:6.0,off:1.9},cam:'ip2',frame:'#C3C8D0',back:'#202733'},
 ip16:{name:'iPhone 16 (852×393)',w:147.6,h:71.6,d:7.8,r:10.3,px:[2556,1179],ppi:460,pt:[852,393],dr:8.6,cut:{type:'island',w:19.8,h:6.0,off:1.9},cam:'ip16',frame:'#AEB4BE',back:'#161B25'},
 s24:{name:'Galaxy S24 (780×360)',w:147.0,h:70.6,d:7.6,r:8.2,px:[2340,1080],ppi:416,pt:[780,360],dr:4.2,cut:{type:'hole',d:3.6,off:2.6},cam:'s3',frame:'#9EA5B2',back:'#141821'}
};
const P0=new FacePlayer(document.createElement('div'),{engine:MA,style:opt.style,initial:opt.state});P0.pause();
// ---- three.js ----
const stage=$('stage');
const R=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
R.setPixelRatio(Math.min(devicePixelRatio,2));R.outputEncoding=THREE.sRGBEncoding;R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=1.05;
stage.prepend(R.domElement);
const scene=new THREE.Scene();
const pm=new THREE.PMREMGenerator(R);scene.environment=pm.fromScene(new THREE.RoomEnvironment(),.04).texture;
const cam=new THREE.PerspectiveCamera(30,4/3,20,4000);
const ctl=new THREE.OrbitControls(cam,R.domElement);ctl.enableDamping=true;ctl.minDistance=140;ctl.maxDistance=1400;
const key=new THREE.DirectionalLight(0xffffff,1.1);key.position.set(250,400,500);scene.add(key);
const rim=new THREE.DirectionalLight(0x9fc4ff,.9);rim.position.set(-400,200,-400);scene.add(rim);
scene.add(new THREE.AmbientLight(0xffffff,.25));
const BG={dark:0x05070b,gray:0x2a2f3a,light:0xeef1f6};let bgKey='dark';
function setBg(k){bgKey=k;scene.background=new THREE.Color(BG[k]);ui.querySelectorAll('#bgs button').forEach(b=>b.classList.toggle('on',b.dataset.k===k))}
// 둥근 사각형
function rr(w,h,r){const s=new THREE.Shape(),x=-w/2,y=-h/2;s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.quadraticCurveTo(x+w,y,x+w,y+r);s.lineTo(x+w,y+h-r);s.quadraticCurveTo(x+w,y+h,x+w-r,y+h);s.lineTo(x+r,y+h);s.quadraticCurveTo(x,y+h,x,y+h-r);s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);return s}
// 연속 곡률에 가까운 모서리(애플 스퀘어클 근사)
function sq(w,h,r){const s=new THREE.Shape(),x=-w/2,y=-h/2,k=.62;s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.bezierCurveTo(x+w-r*(1-k),y,x+w,y+r*(1-k),x+w,y+r);s.lineTo(x+w,y+h-r);s.bezierCurveTo(x+w,y+h-r*(1-k),x+w-r*(1-k),y+h,x+w-r,y+h);s.lineTo(x+r,y+h);s.bezierCurveTo(x+r*(1-k),y+h,x,y+h-r*(1-k),x,y+h-r);s.lineTo(x,y+r);s.bezierCurveTo(x,y+r*(1-k),x+r*(1-k),y,x+r,y);return s}
function planeUV(g,w,h){const p=g.attributes.position,uv=g.attributes.uv;for(let i=0;i<p.count;i++)uv.setXY(i,(p.getX(i)+w/2)/w,(p.getY(i)+h/2)/h);uv.needsUpdate=true;return g}
// 화면 텍스처
const cvs=document.createElement('canvas'),cx=cvs.getContext('2d');
const tex=new THREE.CanvasTexture(cvs);tex.encoding=THREE.sRGBEncoding;tex.anisotropy=8;
const scrMat=new THREE.MeshBasicMaterial({map:tex,toneMapped:false});
const phoneG=new THREE.Group(),robotG=new THREE.Group(),head=new THREE.Group(),panG=new THREE.Group(),tiltG=new THREE.Group(),clawG=new THREE.Group();
// 틸트 축 위치(팬 원판 위 기준): 높이 HY, 앞뒤 HZ. 휴대폰 중심은 축에서 위로 PCY, 앞으로 PCZ

scene.add(robotG);
let PH=null;
function M(c,o={}){return new THREE.MeshPhysicalMaterial({color:new THREE.Color(c).convertSRGBToLinear(),roughness:.35,metalness:0,clearcoat:.5,clearcoatRoughness:.25,envMapIntensity:o.metalness?.9:.22,...o})}
function buildPhone(k){
 PH=PHONES[k];phoneG.clear();const {w,h,d,r}=PH;
 const dw=PH.px[0]/PH.ppi*25.4,dh=PH.px[1]/PH.ppi*25.4;PH.dw=dw;PH.dh=dh;
 // 프레임(옆면 금속) + 뒷면 유리
 const bev=Math.min(1.1,d*.14);
 const body=new THREE.Mesh(new THREE.ExtrudeGeometry(sq(w-bev*2,h-bev*2,r-bev),{depth:d-bev*2,bevelEnabled:true,bevelThickness:bev,bevelSize:bev,bevelSegments:6,curveSegments:24}),
  [M(PH.frame,{metalness:1,roughness:.22,clearcoat:0}),M(PH.frame,{metalness:1,roughness:.22,clearcoat:0})]);
 body.position.z=-d/2+bev;phoneG.add(body);
 const back=new THREE.Mesh(new THREE.ShapeGeometry(sq(w-1.6,h-1.6,r-.8),24),M(PH.back,{roughness:.5}));back.position.z=-d/2-.02;back.rotation.y=Math.PI;phoneG.add(back);
 // 앞면 유리(검정) + 표시 영역
 const glass=new THREE.Mesh(new THREE.ShapeGeometry(sq(w-1.2,h-1.2,r-.6),24),M(0x020304,{roughness:.05,clearcoat:1}));glass.position.z=d/2+.05;phoneG.add(glass);
 const scr=new THREE.Mesh(planeUV(new THREE.ShapeGeometry(sq(dw,dh,PH.dr),32),dw,dh),scrMat);scr.position.z=d/2+.25;phoneG.add(scr);
 // 화면 가림 요소 (가로로 놓았으므로 왼쪽 끝)
 const blk=new THREE.MeshBasicMaterial({color:0x000000}),c=PH.cut;let cut;
 if(c.type==='notch'){cut=new THREE.Mesh(new THREE.ShapeGeometry(rr(c.h+3,c.w,2.6),12),blk);cut.position.set(-dw/2+(c.h-3)/2,0,d/2+.4)}
 if(c.type==='island'){cut=new THREE.Mesh(new THREE.ShapeGeometry(rr(c.h,c.w,c.h/2-.01),16),blk);cut.position.set(-dw/2+c.off+c.h/2,0,d/2+.4)}
 if(c.type==='hole'){cut=new THREE.Mesh(new THREE.CircleGeometry(c.d/2,32),blk);cut.position.set(-dw/2+c.off+c.d/2,0,d/2+.4)}
 phoneG.add(cut);
 // 옆 버튼
 const btn=(x,len,side)=>{const g=new THREE.Mesh(new THREE.BoxGeometry(len,1.2,d*.42),M(PH.frame,{metalness:1,roughness:.25,clearcoat:0}));g.position.set(x,side*(h/2+.35),0);phoneG.add(g)};
 btn(-w/2+38,7,1);btn(-w/2+52,12,1);btn(-w/2+66,12,1);btn(-w/2+54,16,-1);
 // 뒷면 카메라
 const cam=new THREE.Group(),lens=(x,y,rd)=>{const ring=new THREE.Mesh(new THREE.CylinderGeometry(rd,rd,1.4,40),M(PH.frame,{metalness:1,roughness:.2,clearcoat:0}));ring.rotation.x=Math.PI/2;ring.position.set(x,y,-.7);cam.add(ring);
  const gl=new THREE.Mesh(new THREE.CircleGeometry(rd*.72,40),M(0x05070c,{roughness:.02,clearcoat:1}));gl.position.set(x,y,-1.42);gl.rotation.y=Math.PI;cam.add(gl)};
 if(PH.cam==='s3'){[0,12.5,25].forEach(y=>lens(0,y-12.5,5))}
 else{const isl=new THREE.Mesh(new THREE.ExtrudeGeometry(sq(30,30,7),{depth:1,bevelEnabled:true,bevelThickness:.4,bevelSize:.4,bevelSegments:3}),M(PH.back,{roughness:.25}));isl.position.z=-1;cam.add(isl);
  if(PH.cam==='ip16'){lens(0,6.8,5.4);lens(0,-6.8,5.4)}else{lens(-6.8,6.8,5.4);lens(6.8,-6.8,5.4)}}
 cam.position.set(PH.cam==='s3'?-w/2+16:-w/2+19,PH.cam==='s3'?6:h/2-19,-d/2);phoneG.add(cam);
 cvs.width=PH.pt[0]*2;cvs.height=PH.pt[1]*2;
 $('spec').innerHTML=`${PH.name}<br>본체 ${w} × ${h} × ${d} mm<br>표시 영역 ${dw.toFixed(1)} × ${dh.toFixed(1)} mm`;
}
// ---- 로봇 몸체 (예시 사진 비율 참고) ----
// 겉 부품 재질은 '내부 보기'에서 한꺼번에 반투명으로 바꾸려고 모아 둠
const SHELLS=[];function SH(c,o){const m=M(c,o);SHELLS.push(m);return m}
const SHELL=SH(0x17191e,{roughness:.62,clearcoat:.12,clearcoatRoughness:.6,envMapIntensity:.16});
const IN={servo:M(0x3d5f9e,{roughness:.5,clearcoat:.2,envMapIntensity:.5}),steel:M(0xc4ccd8,{metalness:1,roughness:.3,clearcoat:0}),mag:M(0x4fc8ff,{roughness:.4,envMapIntensity:.6}),mech:M(0xffb84a,{roughness:.5,envMapIntensity:.5}),pcb:M(0x2e9c63,{roughness:.6,envMapIntensity:.4})};
const box=(w,h,d,mat,x,y,z,par)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);par.add(m);return m};
const cylY=(r,h,mat,x,y,z,par,seg=48)=>{const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,seg),mat);m.position.set(x,y,z);par.add(m);return m};
const tubeY=(ro,ri,h,mat,x,y,z,par)=>{const sh=new THREE.Shape();sh.absarc(0,0,ro,0,Math.PI*2,false);const ho=new THREE.Path();ho.absarc(0,0,ri,0,Math.PI*2,true);sh.holes.push(ho);const m=new THREE.Mesh(new THREE.ExtrudeGeometry(sh,{depth:h,bevelEnabled:false,curveSegments:48}),mat);m.rotation.x=-Math.PI/2;m.position.set(x,y-h/2,z);par.add(m);return m};
let BASE='hidden',SHAPE='wide',bodyG=null;   // SHAPE: wide 낮고 넓적한 형 / round 이전 원통형   // 받침 방식: now 지금 / skid 받침을 길게 / four 바퀴 4개
function buildRobot(){if(bodyG)robotG.remove(bodyG);
 // 재질: 몸통은 은은한 무광, 타이어는 더 거친 무광, 틈은 가장 어둡게
 const shell=SHELL,tireM=M(0x0d0e11,{roughness:.85,clearcoat:0}),capM=M(0x15171b,{roughness:.42,clearcoat:.3}),dark=M(0x050506,{roughness:.9,clearcoat:0});
 const W_=SHAPE==='wide', BL=W_?150:122,BA=W_?48:41,BB=W_?37:39,NN=W_?3.4:2.7,WR=W_?42:47,WT=30,GAP=5;   // wide: 낮고 넓적한 몸통(150×96×74), 바퀴 Ø84
 //   // 몸통 길이, 앞뒤 반지름, 위아래 반지름, 단면 둥글기, 바퀴 반지름·폭, 몸통-바퀴 틈
 const body=new THREE.Group();body.position.y=WR;robotG.add(body);bodyG=body;
 // 몸통 단면: 원보다 살짝 각진 모양(초타원). z가 앞뒤, y가 위아래
 const se=a=>{const c=Math.cos(a),sn=Math.sin(a);return [Math.sign(c)*BA*Math.pow(Math.abs(c),2/NN),Math.sign(sn)*BB*Math.pow(Math.abs(sn),2/NN)]};
 const surfZ=y=>BA*Math.pow(1-Math.pow(Math.abs(y)/BB,NN),1/NN), surfY=z=>BB*Math.pow(1-Math.pow(Math.abs(z)/BA,NN),1/NN);
 // 고리를 x 방향으로 쌓아 직접 만든 매끈한 면. 양 끝은 반지름 8mm로 둥글게 말림
 {const RS=128,FR=8,xs=[];for(let k=0;k<=12;k++){const a=k/12*Math.PI/2;xs.push([-BL/2+FR-FR*Math.cos(a),FR-FR*Math.sin(a)])}   // [x, 안쪽으로 줄어드는 양]
  const rings=[[-BL/2,BA],...xs.slice(1),...Array.from({length:9},(_,k)=>[-BL/2+FR+(BL-2*FR)*(k+1)/10,0]),...xs.slice().reverse().map(([x,ins])=>[-x,ins])];rings.push([BL/2,BA]);
  const pos=[],idx=[];rings.forEach(([x,ins])=>{for(let k=0;k<RS;k++){const [z,y]=se(k/RS*Math.PI*2);const e=ins>=BA;pos.push(x,e?0:y*(BB-ins)/BB,e?0:z*(BA-ins)/BA)}});
  for(let r=0;r<rings.length-1;r++)for(let k=0;k<RS;k++){const a=r*RS+k,b=r*RS+(k+1)%RS,c=a+RS,d=b+RS;idx.push(a,c,b,b,c,d)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
  body.add(new THREE.Mesh(g,shell))}
 // 앞뒤 가로 이음선 + 윗면 덮개 이음선
 const tube=(pts,r,closed)=>new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts,closed),pts.length*3,r,6,closed),dark);
 const SY=-5;[1,-1].forEach(sg=>{body.add(tube([-BL/2+9,-BL/4,0,BL/4,BL/2-9].map(x=>new THREE.Vector3(x,SY,sg*(surfZ(SY)+.05))),.32,false))});
 {const hw=46,hz=22,rc=10,pts=[];for(let k=0;k<64;k++){const a=k/64*Math.PI*2,cx=Math.cos(a),cz=Math.sin(a);const px=Math.sign(cx)*Math.min(hw,Math.abs(cx)*hw*1.5),pz=Math.sign(cz)*Math.min(hz,Math.abs(cz)*hz*1.5);
   // 모서리 둥글게
   let x=px,z=pz;if(Math.abs(px)>hw-rc&&Math.abs(pz)>hz-rc){const ax=Math.atan2(Math.abs(pz)-(hz-rc),Math.abs(px)-(hw-rc));x=Math.sign(px)*(hw-rc+rc*Math.cos(ax));z=Math.sign(pz)*(hz-rc+rc*Math.sin(ax))}
   pts.push(new THREE.Vector3(x,surfY(z)+.05,z))}
  body.add(tube(pts,.3,true))}
 // 빛 띠(파랑 → 보라)와 그 아래 긴 홈
 const lt=(()=>{const c=document.createElement('canvas');c.width=256;c.height=8;const g=c.getContext('2d'),gr=g.createLinearGradient(0,0,256,0);gr.addColorStop(0,'#2F9BFF');gr.addColorStop(.55,'#8E8BFF');gr.addColorStop(1,'#F07BFF');g.fillStyle=gr;g.fillRect(0,0,256,8);const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;return t})();
 const pill=(len,r,mat)=>{const g=new THREE.Group(),c=new THREE.Mesh(new THREE.CylinderGeometry(r,r,len-2*r,20,1,true),mat);c.rotation.z=Math.PI/2;g.add(c);[-1,1].forEach(q=>{const e=new THREE.Mesh(new THREE.SphereGeometry(r,20,12),mat);e.position.x=q*(len/2-r);g.add(e)});return g};
 const LB=pill(58,2.5,new THREE.MeshBasicMaterial({map:lt,toneMapped:false}));
 // 띠 길이 방향으로 색이 흐르도록 UV를 x 위치로 다시 매김
 LB.traverse(o=>{if(o.isMesh){o.updateMatrix();const g=o.geometry,p=g.attributes.position,uv=g.attributes.uv,v=new THREE.Vector3();for(let k=0;k<p.count;k++){v.fromBufferAttribute(p,k).applyMatrix4(o.matrix);uv.setXY(k,(v.x+29)/58,.5)}uv.needsUpdate=true}});
 LB.position.set(-24,SY,surfZ(SY)-.9);body.add(LB);
 const glow=new THREE.Mesh(new THREE.PlaneGeometry(92,22),new THREE.MeshBasicMaterial({map:radial('#6f9dff'),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:.4}));glow.position.set(-24,SY,surfZ(SY)+2);body.add(glow);
 const slot=pill(34,2,dark);slot.scale.z=.5;slot.position.set(-18,-17,surfZ(-17)-.5);body.add(slot);
 // 바퀴: 어두운 축 틈 → 둥근 어깨의 타이어 → 평평한 큰 휠캡
 const lathe=(pts,mat)=>{const m=new THREE.Mesh(new THREE.LatheGeometry(pts.map(([x,r])=>new THREE.Vector2(r,x)),96),mat);m.rotation.z=-Math.PI/2;return m};
 const arc=(cx,cr,r,a0,a1,n=10)=>Array.from({length:n+1},(_,k)=>{const a=(a0+(a1-a0)*k/n)*Math.PI/180;return [cx+r*Math.cos(a),cr+r*Math.sin(a)]});
 const WS=BASE==='four'?.68:1, WZ=BASE==='four'?[-45,45]:[0];   // 바퀴 4개일 때는 지름 64짜리를 앞뒤 90 간격으로
 [-1,1].forEach(sd=>WZ.forEach(wz=>{const w=new THREE.Group();w.position.set(sd*(BL/2+GAP),-WR*(1-WS),wz);w.scale.set(sd,WS,WS);body.add(w);   // w의 +x가 바깥쪽
  w.add(lathe([[-GAP-2,0],[-GAP-2,27],[1,27],[1,0]],dark));                                     // 축 틈
  const SR=10;w.add(lathe([[0,30],...arc(SR,WR-SR,SR,180,90),...arc(WT-SR,WR-SR,SR,90,0),[WT,35.5],[WT-2.2,35.5],[WT-2.2,0]],tireM));   // 타이어
  w.add(lathe([[0,30],[-1.2,30],[-1.2,0]],dark));
  w.add(lathe([[WT-2.4,0],[WT+.6,0],[WT+.6,33.2],...arc(WT-.6,33.2,1.2,0,-90,6).map(([x,r])=>[x,r+1.2]),[WT-2.4,34.4]],capM));   // 휠캡(가장자리 살짝 둥글게)
  const gr=new THREE.Mesh(new THREE.TorusGeometry(31.2,.28,6,96),dark);gr.rotation.y=Math.PI/2;gr.position.x=WT+.62;w.add(gr);   // 휠캡 안쪽 홈선
  const mk=new THREE.Mesh(new THREE.TorusGeometry(2.6,.28,6,32),dark);mk.rotation.y=Math.PI/2;mk.position.set(WT+.62,-22,8);w.add(mk)}));   // 작은 동그라미 표시
 // ---- 몸통 안 부품 (내부 보기에서 보임). 좌표는 바퀴 축이 y=0 ----
 [-1,1].forEach(sd=>{box(26,10,12,IN.servo,sd*(BL/2-16),0,0,body);box(6,10,12,IN.pcb,sd*(BL/2-32),0,0,body);                 // 주행 모터 + 엔코더
  const sh=cylY(1.5,14,IN.steel,sd*(BL/2+2),0,0,body,12);sh.rotation.z=Math.PI/2;
  const b=tubeY(13.5,10,4,IN.steel,0,0,0,body);b.rotation.set(0,0,Math.PI/2);b.position.set(sd*(BL/2-1),0,0)});   // 바퀴 받침 베어링
 if(W_){ [-45.3,-23.5,23.5,45.3].forEach(x=>{const c=cylY(10.8,72,IN.mag,x,-17.7,0,body,24);c.rotation.x=Math.PI/2});   // 넓적한 몸통: 21700 셀 4개가 앞뒤로 누움
  box(36,8,3.2,IN.pcb,0,-17,-38,body);box(114,2,82.6,IN.mech,0,-5.5,0,body) }   // 보호 보드, 배터리 덮개판
 else box(70,11,51,IN.mag,0,-25.1,0,body);   // 납작한 2S 배터리 팩
 if(!W_){box(69,25.5,1.6,IN.pcb,0,0.2,-33,body);box(18,25.5,3.2,IN.steel,-24,0.2,-30.6,body);                                 // 제어 보드
 box(18,20,8.8,IN.pcb,-25,9.6,30,body);box(13,20,3,IN.pcb,-2,9.6,32,body);box(30,18,5,IN.pcb,29,8.5,31.5,body);         // 5V 강압, 모터 드라이버, 충전·보호
 }
 else { box(25.5,1.6,69,IN.pcb,-25.85,-3.2,6,body);box(18,3.2,18,IN.steel,-25.85,-1,32,body);                                 // 제어 보드(덮개판 위, 안테나가 앞)
  box(17.8,8.8,20.3,IN.pcb,23.9,.4,24.2,body);box(17.8,8,17.8,IN.pcb,23.9,0,.9,body);box(20.3,3,12.7,IN.pcb,25.2,-2.5,-20.2,body);   // 5V 강압 1, 강압 2(무선 충전), 모터 드라이버
  box(26,6,46,IN.pcb,49,11,-18,body);box(30,5,18,IN.pcb,-51,10.5,0,body);box(14,2,18,IN.mech,-53,15.5,0,body) }   // USB-C 충전 보드, 전원 분배 기판, IMU

 if(BASE==='now') [-34,34].forEach(z=>{const s2=new THREE.Mesh(new THREE.SphereGeometry(4.75,20,14),IN.steel);s2.position.set(0,-WR+5.2,z);body.add(s2);cylY(7,14,SHELL,0,-WR+11,z,body,20)});   // 받침 볼
 if(BASE==='skid') [-1,1].forEach(sz=>{   // 받침을 앞뒤로 길게: 몸통 아래에서 뻗은 낮은 다리 끝(±55)에 볼
  box(44,5,34,SHELL,0,-WR+13.5,sz*40,body);{const e=cylY(22,5,SHELL,0,-WR+13.5,sz*57,body,32);e.scale.z=.45}
  cylY(7,10,SHELL,0,-WR+9,sz*55,body,20);const s2=new THREE.Mesh(new THREE.SphereGeometry(4.75,20,14),IN.steel);s2.position.set(0,-WR+5.2,sz*55);body.add(s2)});
 if(W_) [-40,40].forEach(z=>{const s2=new THREE.Mesh(new THREE.SphereGeometry(4.75,20,14),IN.steel);s2.position.set(0,-WR+4.75,z);body.add(s2);cylY(6.5,6,shell,0,-WR+9.5,z,body,20)});   // 넓적한 몸통: 받침 볼이 바닥에 거의 묻힘
 if(BASE==='hidden'&&!W_){   // 받침 숨김: 몸통 아래를 납작하고 넓게 내려서 볼을 그 안에 묻음. 옆에서는 바퀴에 가려짐
  const sk=new THREE.Mesh(new THREE.ExtrudeGeometry(sq(92-8,41-8,9),{depth:BL-10,bevelEnabled:true,bevelThickness:4,bevelSize:4,bevelSegments:6,curveSegments:20}),shell);sk.rotation.y=Math.PI/2;sk.position.set(-(BL-10)/2,-WR+4+20.5,0);body.add(sk);
  [-44,44].forEach(z=>{const s2=new THREE.Mesh(new THREE.SphereGeometry(4.75,20,14),IN.steel);s2.position.set(0,-WR+4.75,z*.95);body.add(s2)})}
 if(BASE==='four'){box(BL-4,20,112,SHELL,0,-WR+26,0,body);[-45,45].forEach(z=>{const ax=cylY(4,BL+8,dark,0,-WR+WR*WS,z,body,16);ax.rotation.z=Math.PI/2})}   // 낮은 차대 + 앞뒤 축
 (W_?[[-62,27.5],[62,27.5],[-62,-27.5],[62,-27.5]]:[[-43,21],[43,21],[-43,-21],[43,-21]]).forEach(([x,z])=>box(W_?18:13,3,W_?13:18,IN.mech,x,W_?-28:-25.3,z,body));                     // 낭떠러지 센서 4개
 if(W_){ box(9,3.3,7.6,IN.steel,49,10,-44.8,body);box(9,5,7,dark,-57.5,10.5,-45,body) }   // USB-C 충전구(뒤 오른쪽), 전원 스위치(뒤 왼쪽)
 else {box(9,3.5,7,IN.steel,42,-8.7,-37,body);box(9,5,7,IN.mech,52.5,-8.5,-37,body);[-10,10].forEach(x=>{const c=cylY(3,3,IN.steel,x,-20,-37.5,body,16);c.rotation.x=Math.PI/2});                                      // USB-C 충전구, 전원 스위치
 }
 TOPY=WR+BB;
}
// ---- 목: 실제로 만들 수 있는 2축(좌우 팬 + 위아래 틸트). 세 가지 형태 ----
// std 기본: 볼이 기둥 위에 올라옴 / low 낮은 목: 볼이 몸통에 반쯤 묻힘 / slim 가는 목: 서보 둘 다 몸통 안, 밀대로 끄덕임
let TOPY=0,NECK='flat';const neckG=new THREE.Group();robotG.add(neckG);
const NECKS={std:{name:'기본 (볼이 위로)',lift:24,h:54,tgt:122},low:{name:'낮은 목 (볼이 몸통에 묻힘)',lift:24,h:30,tgt:104},slim:{name:'가는 목 (서보는 몸통 안)',lift:12,h:42,tgt:112},
 flat:{name:'납작 경첩형',lift:19.5,h:27.5,tgt:100},box:{name:'상자형',lift:16,h:36,tgt:106},yoke:{name:'Y자 받침형',center:1,h:17,tgt:100}};
const colM=SH(0x17191e,{roughness:.62,clearcoat:.12,clearcoatRoughness:.6,envMapIntensity:.16}),ballM=SH(0x08090b,{roughness:.8,clearcoat:0,envMapIntensity:.1}),cupM=SH(0x17191e,{roughness:.62,clearcoat:.12,clearcoatRoughness:.6,envMapIntensity:.16,side:THREE.DoubleSide});
function buildNeck(v){NECK=v;const top=TOPY,shell=SHELL;neckG.clear();[...panG.children].forEach(c=>{if(c!==tiltG)panG.remove(c)});[...tiltG.children].forEach(c=>{if(c!==head)tiltG.remove(c)});
 const lyp=(pts,mat,par,y=0)=>{const m=new THREE.Mesh(new THREE.LatheGeometry(pts.map(([r,h])=>new THREE.Vector2(r,h)),72),mat);m.position.y=y;par.add(m);return m};
 neckG.add(panG);panG.add(tiltG);
 const cup=()=>{const R1=26.5,rim=-12*Math.PI/180,pts=[];for(let k=0;k<=14;k++){const a=rim+(Math.asin(20/R1)-rim)*k/14;pts.push([R1*Math.cos(a),R1*Math.sin(a)])}
  pts.push([15.5,20.8],[0,20.8]);pts.unshift([23.5,R1*Math.sin(rim)]);lyp(pts,cupM,tiltG);
  [16.2,-20.5].forEach(x=>{const a=cylY(5,6.5,IN.steel,x+(x>0?3.5:0),0,0,tiltG,24);a.rotation.z=Math.PI/2})};
 const ballServo=PYL=>{const lb=new THREE.Mesh(new THREE.SphereGeometry(22,48,32,0,Math.PI*2,0,Math.PI*.8),ballM);lb.position.y=PYL;panG.add(lb);
  box(26,34,20,IN.servo,0,PYL-7,0,panG);const h=cylY(8,3,IN.steel,14.5,PYL,0,panG,24);h.rotation.z=Math.PI/2;const b=tubeY(5.5,2.5,5,IN.steel,0,0,0,panG);b.rotation.set(0,0,Math.PI/2);b.position.set(-18,PYL,0);
  tiltG.position.set(0,PYL,0)};
 if(v==='std'){
  const base=new THREE.Mesh(new THREE.ExtrudeGeometry(sq(56-6,50-6,13),{depth:3,bevelEnabled:true,bevelThickness:3,bevelSize:3,bevelSegments:6,curveSegments:24}),shell);base.rotation.x=-Math.PI/2;base.position.y=top-4;neckG.add(base);
  tubeY(18.5,12.5,7,IN.steel,0,top-3,0,neckG);                                    // 6805 베어링
  box(20,26,34,IN.servo,0,top-24,7,neckG);cylY(8,3,IN.steel,0,top-9.5,0,neckG,24);  // 팬 서보 + 혼
  panG.position.set(0,top+5,0);cylY(12.4,12,IN.steel,0,-6.5,0,panG);              // 허브
  lyp([[0,0],[21,0],[21,8],[18,11],[12.5,11]],colM,panG);ballServo(25);cup()}
 if(v==='low'){
  // 몸통 윗면에 낮은 테두리만 올라오고, 볼과 틸트 서보는 그 안으로 내려감
  lyp([[27.6,-8],[31,-8],[31,0],[30,1.6],[28.4,1.6],[27.6,.6]],shell,neckG,top);
  lyp([[27.6,.6],[27.6,-8],[23,-14],[0,-14]],ballM,neckG,top).material.side=THREE.DoubleSide;   // 안쪽 어두운 그릇
  panG.position.set(0,top-19,0);
  tubeY(18.5,12.5,7,IN.steel,0,top-25,0,neckG);cylY(12.4,12,IN.steel,0,-6.5,0,panG);   // 6805 + 허브
  box(20,26,34,IN.servo,0,top-47,7,neckG);cylY(8,3,IN.steel,0,top-32.5,0,neckG,24);    // 팬 서보 + 혼
  ballServo(25);cup()}
 if(v==='slim'){
  // 팬: 속이 빈 축을 옆의 서보가 기어로 돌림. 틸트: 축 한가운데를 지나는 밀대가 위아래로 움직여 경첩을 밂
  lyp([[13.5,-3],[19,-3],[19,2],[18,3],[13.5,3]],shell,neckG,top);
  panG.position.set(0,top+3,0);
  lyp([[0,0],[12,0],[12,20],[10.5,22],[0,22]],colM,panG);                          // 기둥 Ø24
  tubeY(8.5,6,22,IN.steel,0,-11,0,panG);cylY(12,4,IN.mech,0,-18,0,panG);             // 속 빈 축 Ø17 + 기어
  tubeY(13,8.5,5,IN.steel,0,top-3,0,neckG);tubeY(13,8.5,5,IN.steel,0,top-12,0,neckG); // 베어링 6803 2개
  box(20,26,34,IN.servo,24,top-30,7,neckG);cylY(12,4,IN.mech,24,top-15,0,neckG);     // 팬 서보(옆) + 기어
  box(26,34,20,IN.servo,-6,top-48,-2,neckG);box(3,3,16,IN.steel,0,top-36,-4,neckG);  // 틸트 서보(몸통 안) + 팔
  cylY(1.5,62,IN.steel,0,top-9,0,neckG,12);                                          // 밀대 Ø3
  const kn=cylY(7,14,colM,0,27,0,panG,32);kn.rotation.z=Math.PI/2;                   // 가운데 경첩
  tiltG.position.set(0,27,0);
  [-12,12].forEach(x=>{const k=cylY(7,9,SHELL,x,0,0,tiltG,32);k.rotation.z=Math.PI/2});
  box(34,7,12,SHELL,0,6.5,-4,tiltG);box(3,3,9,IN.steel,0,-1,-6,tiltG)}                // 경첩 받침 + 크랭크
 const rbox=(w,h,d,r,mat,x,y,z,par)=>{const m=new THREE.Mesh(new THREE.ExtrudeGeometry(sq(w-4,d-4,Math.max(1,r-2)),{depth:h-4,bevelEnabled:true,bevelThickness:2,bevelSize:2,bevelSegments:4,curveSegments:16}),mat);m.rotation.x=-Math.PI/2;m.position.set(x,y-h/2+2,z);par.add(m);return m};
 const panBase=(R,drum)=>{   // 몸통 윗면의 낮은 회전판 + 그 아래 베어링과 팬 서보
  lyp([[R+.6,-3],[R+3,-3],[R+3,.6],[R+2,1.4],[R+.6,1.4]],shell,neckG,top);
  panG.position.set(0,top,0);lyp([[0,-2],[R,-2],[R,2],[R-1.2,3],[0,3]],colM,panG);
  if(drum){tubeY(20,17,19,colM,0,-11.5,0,panG);cylY(20,2,colM,0,-22,0,panG);tubeY(26,20,7,IN.steel,0,top-8,0,neckG)}   // 회전 통 Ø40 + 베어링 6808
  else{cylY(12.4,12,IN.steel,0,-8,0,panG);tubeY(18.5,12.5,7,IN.steel,0,top-8,0,neckG)}};
 if(v==='flat'){
  // 회전판 위에 가로 경첩 하나만. 틸트 서보는 회전판 아래(몸통 안)에 누워서 같이 돎
  panBase(30,1);const AXY=8;
  box(26,34,20,IN.servo,0,AXY-7,0,panG);{const h=cylY(8,3,IN.steel,14.5,AXY,0,panG,24);h.rotation.z=Math.PI/2}
  box(20,26,34,IN.servo,0,top-35.5,-7,neckG);cylY(8,3,IN.steel,0,top-21,0,neckG,24);   // 팬 서보: 통 바로 아래, 긴 쪽이 뒤로
  {const c=new THREE.Mesh(new THREE.CylinderGeometry(15.8,15.8,29.2,48,1,false,0,Math.PI*2),colM);c.rotation.z=Math.PI/2;c.position.y=AXY;panG.add(c)}   // 축을 중심으로 둥근 경첩 덮개
  tiltG.position.set(0,AXY,0);
  [-19,19].forEach(x=>{const e=cylY(7.5,6,SHELL,x,0,0,tiltG,32);e.rotation.z=Math.PI/2;box(6,6.5,28.5,SHELL,x,10.75,-8.25,tiltG);box(6,8,15,SHELL,x,4,0,tiltG)});
  box(44,6,5.5,SHELL,0,11,-19.75,tiltG)}                                               // 귀 2개 + 덮개 뒤로 도는 가로대
 if(v==='box'){
  // 낮은 회전판 위에 둥근 모서리 상자. 틸트 서보가 눕혀서 들어감(긴 쪽이 앞뒤)
  panBase(22);const AXY=18;
  rbox(30,27,42,7,colM,0,3+13.5,-7,panG);box(26,20,34,IN.servo,0,AXY-1,-7,panG);{const h=cylY(8,3,IN.steel,14.5,AXY,0,panG,24);h.rotation.z=Math.PI/2}
  box(20,26,34,IN.servo,0,top-29,7,neckG);cylY(8,3,IN.steel,0,top-14.5,0,neckG,24);
  tiltG.position.set(0,AXY,0);
  [-18.5,18.5].forEach(x=>{rbox(5,24,18,5,SHELL,x,4,0,tiltG)});box(42,5,16,SHELL,0,14,-3,tiltG)}
 if(v==='yoke'){
  // 두 갈래 받침. 틸트 축이 휴대폰 한가운데를 지나서 서보 힘이 거의 안 듦
  panBase(26);const AXY=53,AZ=-3.5;
  box(20,26,34,IN.servo,0,top-29,7,neckG);cylY(8,3,IN.steel,0,top-14.5,0,neckG,24);
  rbox(120,7,22,6,colM,0,6,AZ-14,panG);                                               // 아래 가로대(휴대폰이 도는 원 뒤쪽)
  rbox(30,AXY+10,24,7,colM,56,(AXY+10)/2+2,AZ-14,panG);rbox(12,AXY+10,20,5,colM,-52,(AXY+10)/2+2,AZ-14,panG);   // 서보가 든 굵은 팔, 가는 팔
  box(26,34,20,IN.servo,55,AXY-7,AZ-14,panG);
  tiltG.position.set(0,AXY,AZ);
  box(96,10,8,SHELL,0,0,-17,tiltG);[-45,42].forEach(x=>{const a=cylY(5,8,IN.steel,x,0,-12,tiltG,24);a.rotation.z=Math.PI/2})}
}



function radial(col){const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d'),r=g.createRadialGradient(64,64,0,64,64,64);r.addColorStop(0,col);r.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=r;g.fillRect(0,0,128,128);const t=new THREE.CanvasTexture(c);return t}
buildRobot();
head.add(phoneG);tiltG.add(head);
// 거치부: 자석 고리(탁 붙음) + 아래 턱(무게 받침) + 위 집게(스프링이 잡고 서보는 풀 때만)
const mount=new THREE.Group();head.add(mount);
const PLW=76,PLH=56,PLT=9,OPEN=18;let CLAWY=0;const RAIL=M(0x101114,{roughness:.7,clearcoat:0});
function buildMount(){mount.clear();clawG.clear();const d=PH.d,zf=-d/2-.6,hh=PH.h/2;   // zf: 판 앞면
 const plate=new THREE.Mesh(new THREE.ExtrudeGeometry(sq(PLW-3,PLH-3,10),{depth:PLT-3,bevelEnabled:true,bevelThickness:1.5,bevelSize:1.5,bevelSegments:4,curveSegments:20}),SHELL);plate.position.set(0,0,zf-PLT+1.5);mount.add(plate);
 // 자석 고리: 바깥 56 / 안 46 / 두께 1.5 (MagSafe 규격), 판 앞면 0.5mm 아래에 묻음
 const ring=new THREE.Shape();ring.absarc(0,0,28,0,Math.PI*2,false);const hole=new THREE.Path();hole.absarc(0,0,23,0,Math.PI*2,true);ring.holes.push(hole);
 const mg=new THREE.Mesh(new THREE.ExtrudeGeometry(ring,{depth:1.5,bevelEnabled:false,curveSegments:64}),IN.mag);mg.position.set(0,0,zf-2.2);mount.add(mg);
 {const co=cylY(22,3.4,IN.pcb,0,0,zf-3.6,mount,48);co.rotation.x=Math.PI/2} box(28,22,4,IN.pcb,-6,17,zf-PLT-5,mount);   // 무선 충전 코일(자석 고리 안쪽)과 회로
 box(6,12,1.5,IN.mag,0,-36+8,zf-1.45,mount);                                        // 방향 맞춤 자석 자리(세로 놓임 기준 아래쪽 → 가로에서는 옆). 참고 표시
 // 등 덮개: 집게 서보와 랙을 숨김. 서보는 눕혀서(두께 12.2) 축이 가로를 향함
 const SPD=16,spine=new THREE.Mesh(new THREE.ExtrudeGeometry(sq(48-4,PLH+4-4,9),{depth:SPD-4,bevelEnabled:true,bevelThickness:2,bevelSize:2,bevelSegments:4,curveSegments:16}),SHELL);spine.position.set(0,0,zf-PLT-SPD+2);mount.add(spine);
 box(29,23,12.2,IN.servo,-5,-10,zf-PLT-9,mount);                                    // 집게 서보(9g급)
 cylY(6,4,IN.mech,13,-10,zf-PLT-9,mount,24).rotation.z=Math.PI/2;                    // 피니언 Ø12
 box(10,3,6,IN.pcb,-14,14,zf-PLT-4,mount);                                          // 휴대폰 감지 센서 자리
 // 컵과 잇는 목 받침 + 아래 턱 2개
 const stemH=hh-PLH/2+4+3;box(34,stemH,PLT+11,SHELL,0,-hh-4+stemH/2,zf-(PLT+11)/2,mount);
 [-22,22].forEach(x=>{box(13,3,d+PLT+4,SHELL,x,-hh-1.6,zf-PLT+(d+PLT+4)/2,mount);box(13,5.5,2,SHELL,x,-hh+1.2,d/2+1.6,mount)});
 box(57,3,PLT,SHELL,0,-hh-1.6,zf-PLT/2,mount);
 // 위 집게: 세로로 미끄러지는 막대(랙) + 휴대폰 위 모서리를 덮는 갈고리
 box(5,PLH/2+OPEN+12,2.5,IN.mech,13,-(PLH/2+OPEN+12)/2+2,zf-PLT-1.75,clawG);box(16,OPEN+6,5,RAIL,13,-(OPEN+6)/2+1,zf-PLT-2.5,clawG);                 // 랙
 box(30,4,d+PLT+5,SHELL,0,2,zf-PLT+(d+PLT+5)/2-1,clawG);box(30,5.5,2,SHELL,0,-.7,d/2+1.6,clawG);
 CLAWY=hh;clawG.position.y=CLAWY;mount.add(clawG);
}
function place(){const on=$('body').checked,N=NECKS[NECK];robotG.visible=on;buildMount();mount.visible=on;if(on){tiltG.add(head);head.position.set(0,N.center?0:N.lift+PH.h/2,N.center?PH.d/2+4:PH.d/2+1.2)}else{scene.add(head);head.position.set(0,0,0)}
 ctl.target.set(0,on?N.tgt:0,0);$('neckinfo').textContent=`몸통 윗면에서 휴대폰 아래까지 ${N.h} mm`}
// ---- 각도 ----
const VIEWS={'정면':[0,0],'예시 각도':[-28,12],'45° 왼쪽':[-45,6],'45° 오른쪽':[45,6],'옆면':[88,2],'위에서':[0,52],'아래에서':[10,-30],'뒷면':[180,8]};
let anim=null;
function goView(n){const [az,el]=VIEWS[n]||n;const on=$('body').checked,dist=on?(SHAPE==='wide'?600:560):330,t=ctl.target;
 const a=az*Math.PI/180,e=el*Math.PI/180,end=new THREE.Vector3(t.x+dist*Math.sin(a)*Math.cos(e),t.y+dist*Math.sin(e),t.z+dist*Math.cos(a)*Math.cos(e));
 anim={from:cam.position.clone(),to:end,t0:performance.now()};ui.querySelectorAll('#views button').forEach(b=>b.classList.toggle('on',b.textContent===n))}
// ---- 화면 그리기 ----
let busy=false,bri=1;
function drawFace(now){if(busy)return;busy=true;
 const fr=P0.frame(now),svg=FacePlayer.toSvg(fr).replace(' width="844" height="390"',` width="${cvs.width}" height="${cvs.height}"`);
 const img=new Image();img.onload=()=>{cx.fillStyle='#000';cx.fillRect(0,0,cvs.width,cvs.height);
  // 844×390 원본을 기기 화면 비율에 맞춰 가운데 배치 (남는 곳은 검정)
  const s=Math.min(cvs.width/844,cvs.height/390),dw=844*s,dh=390*s;cx.filter=bri===1?'none':`brightness(${bri})`;cx.drawImage(img,(cvs.width-dw)/2,(cvs.height-dh)/2,dw,dh);cx.filter='none';
  tex.needsUpdate=true;busy=false};img.onerror=()=>{busy=false};
 img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)}
// ---- UI ----
$('phone').innerHTML=Object.entries(PHONES).map(([k,v])=>`<option value="${k}">${v.name}</option>`).join('');
$('phone').onchange=e=>{buildPhone(e.target.value);place()};
$('neck').innerHTML=Object.entries(NECKS).map(([k,v])=>`<option value="${k}"${k===NECK?' selected':''}>${v.name}</option>`).join('');
$('shape').onchange=e=>{SHAPE=e.target.value;buildRobot();buildNeck(NECK);place();$('inside').onchange({target:$('inside')});goView('예시 각도')};
$('neck').onchange=e=>{buildNeck(e.target.value);place();goView('예시 각도')};
$('state').innerHTML=MA.A.map(([g,l])=>`<optgroup label="${g}">`+l.map(s=>`<option>${s.n}</option>`).join('')+'</optgroup>').join('');
$('state').onchange=e=>P0.setState(e.target.value);
const Q=['대기','둘러보기','숟가락 다가옴 (왼쪽)','씹기 양쪽','1단계 몸짓 단서','칭찬','졸려요'];
$('quick').innerHTML=Q.filter(n=>MA.BY[n]).map(n=>`<button>${n}</button>`).join('');
$('quick').onclick=e=>{const b=e.target.closest('button');if(!b)return;P0.setState(b.textContent);$('state').value=b.textContent};
$('views').innerHTML=Object.keys(VIEWS).map(n=>`<button>${n}</button>`).join('');
$('views').onclick=e=>{const b=e.target.closest('button');if(b)goView(b.textContent)};
const ST={s5:'검정 + 푸른 눈',s2:'초안 2',s4:'초안 4'};
$('styles').innerHTML=Object.entries(ST).map(([k,v])=>`<button data-k="${k}">${v}</button>`).join('');
$('styles').onclick=e=>{const b=e.target.closest('button');if(!b)return;P0.setStyle(b.dataset.k);ui.querySelectorAll('#styles button').forEach(x=>x.classList.toggle('on',x===b))};
ui.querySelector('#styles button').classList.add('on');
$('bgs').innerHTML=[['dark','검정'],['gray','회색'],['light','흰색']].map(([k,v])=>`<button data-k="${k}">${v}</button>`).join('');
$('bgs').onclick=e=>{const b=e.target.closest('button');if(b)setBg(b.dataset.k)};
$('bri').oninput=e=>bri=e.target.value/100;
$('body').onchange=()=>{place();goView('예시 각도')};
let flowT=null;$('auto').onchange=e=>{clearTimeout(flowT);if(!e.target.checked)return;
 const F=['식판 보기','입 조금 벌림','숟가락 다가옴 (왼쪽)','숟가락 입 안으로','씹기 양쪽','1단계 몸짓 단서','씹기 양쪽','목표 도달 순간','꿀꺽','칭찬','다음 한 입 기다림'].filter(n=>MA.BY[n]);let i=0;
 const step=()=>{const n=F[i++%F.length];P0.setState(n);$('state').value=n;if(n==='씹기 양쪽'){let c=0;const tick=()=>{if(!$('auto').checked||P0.cur!=='씹기 양쪽'&&P0.trans?.to!=='씹기 양쪽')return;P0.setCount(++c,8);if(c<8)setTimeout(tick,600)};setTimeout(tick,900)}else P0.clearCount();flowT=setTimeout(step,n==='씹기 양쪽'?5600:2600)};step()};
// ---- 크기 ----
function size(){const w=stage.clientWidth||640,h=stage.clientHeight||480;R.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()}
const ro=new ResizeObserver(size);ro.observe(stage);
buildPhone('ip14');setBg('dark');buildNeck(NECK);place();
{const t=ctl.target,on=$('body').checked;cam.position.set(t.x-280,t.y+130,t.z+540)}goView('예시 각도');
// ---- 목 움직임 ----
// 표정마다 목 자세: [좌우°, 위아래°] (위아래는 +가 고개 듦). 함수면 시간에 따라 움직임
const POSE={
 '둘러보기':t=>[34*Math.sin(t*Math.PI*2),4],
 '얼굴 놓침':t=>[30*Math.sin(t*Math.PI*2),6],
 '식판 보기':()=>[0,-20],'식사 시작':t=>[0,6*Math.abs(Math.sin(t*Math.PI*2))],
 '숟가락 다가옴 (왼쪽)':()=>[18,-6],'숟가락 다가옴 (오른쪽)':()=>[-18,-6],
 '칭찬':t=>[0,8*Math.abs(Math.sin(t*Math.PI*4))],'목표 도달 순간':t=>[0,7*Math.abs(Math.sin(t*Math.PI*4))],
 '중간 칭찬 (절반)':t=>[0,6*Math.abs(Math.sin(t*Math.PI*4))],
 '1단계 몸짓 단서':t=>[0,-8*Math.abs(Math.sin(t*Math.PI*4))],'4단계 시범 보이기':t=>[0,-5*Math.abs(Math.sin(t*Math.PI*6))],
 '졸려요':()=>[0,-14],'천천히':t=>[10*Math.sin(t*Math.PI*2),0],'우물쭈물':t=>[8*Math.sin(t*Math.PI*2),-4],'다음 한 입 기다림':t=>[6*Math.sin(t*Math.PI*2),0],'아직이에요':t=>[10*Math.sin(t*Math.PI*4),0]
};
let panNow=0,tiltNow=0,manual=false,lastT=0,att=1,attGoal=1;
const PAN_MAX=60,TILT_MAX=25,SPEED=240;   // 가동 범위(°)와 최대 속도(°/초). 서보 무부하 속도보다 낮게 잡음
function poseFor(now){const name=P0.trans?P0.trans.to:P0.cur,f=POSE[name];if(!f)return [0,0];const t=((now-P0.t0)/P0.dur)%1;return typeof f==='function'?f(t):f}
function moveNeck(now){const dt=Math.min(.05,(now-lastT)/1000||0);lastT=now;let tp=+$('pan').value,tt=+$('tilt').value;
 if($('motion').checked&&!manual){[tp,tt]=poseFor(now)}
 tp=Math.max(-PAN_MAX,Math.min(PAN_MAX,tp));tt=Math.max(-TILT_MAX,Math.min(TILT_MAX,tt));
 const step=(cur,goal)=>{const want=(goal-cur)*Math.min(1,dt*9),lim=SPEED*dt;return cur+Math.max(-lim,Math.min(lim,want))};
 panNow=step(panNow,tp);tiltNow=step(tiltNow,tt);
 panG.rotation.y=panNow*Math.PI/180;tiltG.rotation.x=-tiltNow*Math.PI/180;
 $('panv').textContent=Math.round(panNow)+'°';$('tiltv').textContent=Math.round(tiltNow)+'°';
 // 휴대폰 붙이기/떼기: 다가옴 → 자석에 탁 → 집게 닫힘
 att+=Math.max(-dt/1.1,Math.min(dt/1.1,attGoal-att));const on=$('body').checked,a=on?att:1;
 const mv=Math.min(1,a/.6),e=1-Math.pow(1-mv,3),snap=mv>.86?1:e*.93;
 phoneG.position.set(0,(1-snap)*26,(1-snap)*70);phoneG.rotation.x=(1-snap)*-.25;
 const cl=Math.max(0,Math.min(1,(a-.68)/.25));clawG.position.y=CLAWY+OPEN*(1-cl*cl*(3-2*cl))}
$('pan').oninput=$('tilt').oninput=()=>{manual=true};
$('motion').onchange=()=>{manual=false};
$('center').onclick=()=>{$('pan').value=0;$('tilt').value=0;manual=true};
$('attach').onclick=()=>{attGoal=attGoal?0:1;$('attach').textContent=attGoal?'휴대폰 떼기':'휴대폰 붙이기'};
$('inside').onchange=e=>{const on=e.target.checked;SHELLS.forEach(m=>{m.transparent=on;m.opacity=on?.18:1;m.depthWrite=!on;m.needsUpdate=true})};
let raf=0,alive=true;
function loop(now){if(!alive)return;raf=requestAnimationFrame(loop);moveNeck(now);
 if(anim){const u=Math.min(1,(now-anim.t0)/700),e=u<.5?2*u*u:1-Math.pow(-2*u+2,2)/2;cam.position.lerpVectors(anim.from,anim.to,e);if(u>=1)anim=null}
 ctl.autoRotate=$('spin').checked;ctl.autoRotateSpeed=1.2;ctl.update();
 drawFace(now);R.render(scene,cam)}
raf=requestAnimationFrame(loop);


R.domElement.style.cssText='display:block;width:100%;height:100%;touch-action:none';
// ---- 밖에서 쓰는 기능 ----
const fire=(id,ev)=>{const e=$(id),h=e['on'+ev];if(h)h.call(e,{target:e,currentTarget:e})};
const check=(id,on)=>{$(id).checked=!!on;fire(id,'change')};
const api={
 /** 표정 바꾸기. 이름은 engine.BY의 키 (예: '대기', '씹기 양쪽', '칭찬') */
 setState(name){P0.setState(name);$('state').value=name;return api},
 /** 화면 스타일: 's5' 검정+푸른 눈, 's2' 초안 2, 's4' 초안 4 */
 setStyle(k){P0.setStyle(k);return api},
 /** 씹은 횟수 표시 (n/tot). mode는 face-player와 같음 */
 setCount(n,tot,mode){P0.setCount(n,tot,mode);return api}, clearCount(){P0.clearCount();return api},
 /** 목 각도를 직접 지정(도). 좌우 ±60, 위아래 ±25로 제한됨. 표정 연동은 꺼짐 */
 setNeck(panDeg,tiltDeg){$('pan').value=panDeg;$('tilt').value=tiltDeg;fire('pan','input');return api},
 /** 표정에 맞춰 목이 저절로 움직이게 */
 setAutoNeck(on){check('motion',on!==false);return api},
 getNeck(){return {pan:panNow,tilt:tiltNow}},
 /** 휴대폰 종류: phones 목록의 키 */
 setPhone(k){$('phone').value=k;fire('phone','change');return api},
 attachPhone(){attGoal=1;return api}, detachPhone(){attGoal=0;return api},
 /** 로봇 몸체 보이기/숨기기 (false면 휴대폰만) */
 showBody(on){check('body',on!==false);return api},
 /** 겉을 반투명하게 해서 배터리·보드·서보 보기 */
 showInside(on){check('inside',on);return api},
 /** 보는 각도: views 목록의 이름 또는 [방위각, 높이각] */
 setView(v){goView(v);return api},
 setSpin(on){$('spin').checked=!!on;return api},
 /** 배경: 'dark' | 'gray' | 'light' 또는 0x112233 같은 색 */
 setBackground(k){if(BG[k]!==undefined)setBg(k);else scene.background=new THREE.Color(k);return api},
 setBrightness(x){bri=x;return api},
 /** 식사 한 사이클을 자동 재생. stop()으로 멈춤 */
 playMealFlow(){check('auto',true);return api},
 stop(){check('auto',false);return api},
 /** 현재 화면을 PNG 주소로 */
 snapshot(){R.render(scene,cam);return R.domElement.toDataURL('image/png')},
 /** 정리: 그리기 중지, 캔버스 제거, GPU 자원 해제 */
 dispose(){alive=false;cancelAnimationFrame(raf);clearTimeout(flowT);ro.disconnect();ctl.dispose();scene.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>{if(m.map)m.map.dispose();m.dispose()})}});R.dispose();if(R.domElement.parentNode)R.domElement.parentNode.removeChild(R.domElement)},
 states:MA.ALL.map(s=>s.n), phones:Object.keys(PHONES), views:Object.keys(VIEWS), three:{scene,camera:cam,renderer:R,controls:ctl}
};
if(opt.phone!=='ip14')api.setPhone(opt.phone); if(!opt.body)api.showBody(false); if(!opt.motion)api.setAutoNeck(false); if(opt.spin)api.setSpin(true);
if(opt.background!=='dark')api.setBackground(opt.background); if(opt.brightness!==1)api.setBrightness(opt.brightness); if(opt.view!=='예시 각도')api.setView(opt.view);
return api;
}
const Mealo3D={create,version:'0.4'};
if(typeof module!=='undefined'&&module.exports) module.exports=Mealo3D; else root.Mealo3D=Mealo3D;
})(typeof window!=='undefined'?window:globalThis);
