// Deterministic 30 fps capture of this game's own renderer and HUD.
// Build the test bundle first. No external assets or network access are used.
import {chromium} from 'playwright-core';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {writeFileSync,existsSync,readdirSync,mkdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {ROUTES} from './signals.js';
const work=fileURLToPath(new URL('../../work/wind/',import.meta.url));
const out=fileURLToPath(new URL('../../output/WindIsles/',import.meta.url));
const cache=join(process.env.LOCALAPPDATA||'','ms-playwright');
const exe=process.env.CHROME_PATH||readdirSync(cache).sort().reverse().map(x=>join(cache,x,'chrome-headless-shell-win64','chrome-headless-shell.exe')).find(existsSync);
const dry=process.argv.includes('--proof');
const frames=join(work,dry?'proofs':'movie');mkdirSync(frames,{recursive:true});mkdirSync(out,{recursive:true});
const b=await chromium.launch({executablePath:exe,headless:true,args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist','--force-high-performance-gpu','--disable-background-networking','--disable-sync']});
const fn=i=>join(frames,String(i).padStart(4,'0')+'.jpg');
const samples=[30,110,160,219,235,291,344,371,420,459,483,562,600,670,711,745,778,859];
try{
 const page=await b.newPage({offline:true,viewport:{width:dry?960:1920,height:dry?540:1080},locale:'zh-CN'});
 page.on('pageerror',e=>console.error(e.stack));
 await page.goto(new URL('../../work/wind/index.html',import.meta.url).href);
 await page.waitForFunction(()=>window.windReady);
 await page.addStyleTag({content:'#notice,#fade{display:none!important}#title{animation:none!important}#tools{display:none!important}'});
 await page.evaluate(route=>{
   const {s,act,mc,scene,cam,cast,signals,building,renderer,teleport,simulate,ui,land}=window.playtest;
   s.manual=true;s.t=.2;s.staticTime=true;
   let seed=1945;
   Math.random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
   const dt=1/30;
   function warm(n=16){for(let j=0;j<n;j++)simulate(.015)}
   const clean=x=>{s.clean=x;ui.show()};
   const pi=Math.PI;
   window.frameAt=(i,draw)=>{
     let t=i/30;
     if(i===0)warm(28);
     if(i===90){
       act('enter');s.staticTime=true;s.yaw=-.13;s.pitch=.141;mc.snap();warm(12);s.keys.add('KeyW');
     }
     if(i===135){act('fly');s.keys.add('Space')}
     if(i===168){s.keys.delete('Space');s.keys.add('ShiftLeft')}
     if(i>145&&i<225){s.yaw+=.0037;s.pitch+=.0014}
     if(i===225){
       act('startRace-0');warm(10);s.delay=0;
     }
     if(i>=225&&i<360){
       const [x,y,z]=route[s.gate];
       let dx=x-s.pos.x,dz=z-s.pos.z,dy=y-.82-s.pos.y-s.vel.y*.12;
       const delta=Math.atan2(dx,-dz)-s.yaw;
       s.yaw+=Math.max(-.055,Math.min(.055,Math.atan2(Math.sin(delta),Math.cos(delta))));
       s.keys.clear();s.keys.add('KeyW');
       if(dy>.22)s.keys.add('Space');if(dy<-.22)s.keys.add('KeyC');
     }
     if(i===360){
       teleport(-15.4,130,19,false,pi-.39,.05);s.clock=14;clean(true);warm(61);s.yaw=.23;
     }
     if(i===385){s.pet=2.52}
     if(i===465){
       teleport(84,18,.18,false,.34,.29);s.clock=16;warm(48);clean(false);
       Math.random=()=>.5;
       act('fish');
     }
     if(i===557&&s.fishing.active)act('interact');
     if(i===585){
       clean(true);teleport(137.4,212,undefined,false,pi-.12,.12);s.clock=17.87;
       s.props=[[0,140,210,-.35],[1,138.7,214.5,0],[2,134,210,0],[3,134.5,211,0]].map(([k,x,z,angle])=>({k,x,z,y:land.height(x,z),angle}));
       building.sync(s.props);mc.sync();warm(66);s.wave=2.6;
     }
     if(i===690){
       s.clock=19.7;teleport(25,-22,58,true,.25,-.062);warm(49);
       s.keys.add('KeyW');
     }
     if(i===750){s.keys.clear();act('interact')}
     if(i===810){
       teleport(3,91,24,false,.11,.09);s.clock=22;s.aurora=90;s.magic=1;s.mode='photo';clean(true);warm(52);
       const words=document.querySelector('#titleText').cloneNode(true);
       words.querySelector('.beginWrap').remove();words.style.top='50%';document.body.append(words);
     }
     simulate(dt);
     if(i>=360&&i<465){
       let x=t-12;
       cam.position.set(-14.4-.47*x,20.34,133.74);
       cam.fov=42;cam.lookAt(-15.45,19.89,130.48);
     }
     if(i>=585&&i<690){
       const h=s.pos.y;
       cam.position.set(133.6+(t-19.5)*.64,h+2.6,219.7);
       cam.lookAt(137.3,h+1.24,211.4);cam.fov=45;
     }
     if(i>=690&&i<810){
       cam.position.set(s.pos.x+7.2-(t-23)*.75,s.pos.y+2.62,s.pos.z+10.7);
       cam.lookAt(s.pos.x+3.4,s.pos.y+3.3,s.pos.z-8);
       cam.fov=59;
     }
     if(i>=810){
       cam.position.set(-.2+(t-27)*.42,25.09,95.8);cam.fov=48;cam.lookAt(1.45,25.24,91);
     }
     cam.updateProjectionMatrix();cam.updateMatrixWorld();
     if(draw)renderer.render(scene,cam);
   };
 },ROUTES[0].points);
 await page.evaluate(()=>{document.activeElement.blur()});
 for(let i=0;i<900;i++){
   const draw=!dry||samples.includes(i);
   await page.evaluate(([i,draw])=>window.frameAt(i,draw),[i,draw]);
   if(draw)await page.screenshot({type:'jpeg',quality:95,path:fn(i)});
   if(i%90===0)console.log('frame',i);
 }
}finally{await b.close()}
if(dry){
 execFileSync('ffmpeg',['-y','-loglevel','error','-protocol_whitelist','file,pipe','-f','concat','-safe','0','-i','pipe:0','-vf','scale=400:225,tile=3x6','-frames:v','1','-q:v','2',join(work,'storyboard.jpg')],{input:samples.map(i=>"file 'file:"+fn(i).replaceAll('\\','/')+"'").join('\n')+'\n'});
}else{
 execFileSync('ffmpeg',['-y','-loglevel','error','-framerate','30','-i',join(frames,'%04d.jpg'),'-i',join(work,'demo.wav'),'-vf','fade=t=in:d=0.32,fade=t=out:st=29:d=1,format=yuv420p','-c:v','libx264','-preset','fast','-crf','17','-c:a','aac','-b:a','192k','-movflags','+faststart','-t','30',join(out,'风屿漫游-实机预览.mp4')]);
}
