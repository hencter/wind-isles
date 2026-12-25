import {chromium} from 'playwright-core';
import {join} from 'node:path';
import {writeFileSync,existsSync,readdirSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {ROUTES} from './signals.js';
const cache=join(process.env.LOCALAPPDATA||'','ms-playwright');
const exe=process.env.CHROME_PATH||readdirSync(cache).sort().reverse().map(x=>join(cache,x,'chrome-headless-shell-win64','chrome-headless-shell.exe')).find(existsSync);
const b=await chromium.launch({executablePath:exe,headless:true,args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist','--force-high-performance-gpu','--disable-background-networking','--disable-sync']});
try{
 const page=await b.newPage({offline:true,viewport:{width:1000,height:680}});
 page.on('pageerror',e=>console.log(e.stack));
 await page.goto(new URL('../../work/wind/index.html',import.meta.url).href);
 await page.waitForFunction(()=>window.windReady);
 await page.keyboard.press('Enter');
 const proof=await page.evaluate((routes)=>{
  const {s,act,simulate,land,colliders}=window.playtest,logs=[];
  act('mute');
  for(let i=0;i<routes.length;i++){
    act('startRace-'+i);
    let start=s.pos.clone(),gates=[],prev=-1,fail=null;
    const dt=.033333333;
    for(let tick=0;tick<60*30;tick++){
      let gate=s.gate;
      if(prev!==gate){gates.push([gate,+(tick*dt).toFixed(2)]);prev=gate}
      let [x,y,z]=routes[i].points[gate];
      let p=s.pos;
      const dx=x-p.x,dz=z-p.z,dy=y-p.y-.82;
      s.yaw=Math.atan2(dx,-dz);
      s.keys.clear();
      if(Math.hypot(dx,dz)>1.2)s.keys.add('KeyW');
      if(Math.abs(dy-s.vel.y*.09)>.33)s.keys.add(dy-s.vel.y*.09>0?'Space':'KeyC');
      simulate(dt);
      if(s.best[i]>0)break;
      if(tick>1100){fail={gate,target:[x,y,z],position:p.toArray(),height:land.height(x,z),flight:s.fly};break}
    }
    logs.push({name:routes[i].name,gates,time:s.best[i],fail});
  }
  return logs;
 },ROUTES);
 console.log(JSON.stringify(proof,null,1));writeFileSync(new URL('../../work/wind/flight-log.json',import.meta.url),JSON.stringify(proof,null,2));
 if(proof.some(r=>r.fail))process.exitCode=1;
}finally{await b.close()}
