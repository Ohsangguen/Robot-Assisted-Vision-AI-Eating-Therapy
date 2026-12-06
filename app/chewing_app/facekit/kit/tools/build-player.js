// 전환기 페이지(한 파일 HTML) 만들기: node tools/build-player.js → dist/식사_로봇_표정_전환기.html
const fs=require('fs'),path=require('path');const root=path.join(__dirname,'..');fs.mkdirSync(path.join(root,'dist'),{recursive:true});
const html=fs.readFileSync(path.join(__dirname,'player-template.html'),'utf8').replace('/*ANIM*/',()=>fs.readFileSync(path.join(root,'src/face-engine.js'),'utf8'));
fs.writeFileSync(path.join(root,'dist/식사_로봇_표정_전환기.html'),html);console.log('dist/식사_로봇_표정_전환기.html');
