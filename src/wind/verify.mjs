import {chromium} from 'playwright-core';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {existsSync,readdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const here=dirname(fileURLToPath(import.meta.url));
const out=resolve(here,'../../work/wind');
const cache=join(process.env.LOCALAPPDATA||'','ms-playwright');
const exe=process.env.CHROME_PATH||(existsSync(cache)&&readdirSync(cache).sort().reverse().filter(f=>f.startsWith('chromium_headless_shell-')).map(f=>join(cache,f,'chrome-headless-shell-win64','chrome-headless-shell.exe')).find(existsSync))||['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
const flags=new Set(process.argv.slice(2)),dev=flags.has('--dev'),lite=flags.has('--lite'),sw=flags.has('--software');
const url=pathToFileURL(resolve(dev?out:join(here,'../../output/WindIsles'),'index.html')).href;
const browser=await chromium.launch({headless:true,executablePath:exe||undefined,args:['--disable-background-networking','--disable-component-update','--disable-sync','--ignore-gpu-blocklist',...(sw?['--use-angle=swiftshader','--enable-unsafe-swiftshader']:['--enable-gpu','--use-angle=d3d11','--force-high-performance-gpu'])]});
const result={status:'started',dev,errors:[],warnings:[],checks:[],shots:[]};
try{
 const page=await browser.newPage({offline:true,viewport:{width:1440,height:840},locale:'zh-CN',deviceScaleFactor:1});
 page.setDefaultTimeout(20000);
 page.on('pageerror',e=>{console.log(e.stack);result.errors.push(e.stack)});
 page.on('console',msg=>{if(msg.type()==='error'){result.errors.push(msg.text());console.log(msg.text().slice(0,2200))}else if(msg.type()==='warning')result.warnings.push(msg.text())});
 page.on('request',req=>{if(req.url().startsWith('http'))result.errors.push('Remote request '+req.url())});
 const shot=async(name,wait=120)=>{
   await page.waitForTimeout(wait);
   await page.screenshot({path:join(out,name+'.jpg'),quality:93,timeout:30000});
   result.shots.push(name);console.log('shot',name);
 };
 const key=code=>page.keyboard.press(code);
 const click=a=>page.locator('[data-act="'+a+'"]:visible').first().click();
 const ev=async(f,...args)=>page.evaluate(f,...args);
 const ready=()=>page.waitForFunction(()=>window.windReady);
 const next=async(n=3)=>page.evaluate(async n=>{while(n-->0)await new Promise(requestAnimationFrame)},n);
 const check=(name,condition)=>{assert.ok(condition,name);console.log('OK',name);result.checks.push(name)};
 await page.goto(url);await ready();
 result.gpu=await ev(()=>{let ctx=document.querySelector('main canvas').getContext('webgl2');const ext=ctx.getExtension('WEBGL_debug_renderer_info');return ext?ctx.getParameter(ext.UNMASKED_RENDERER_WEBGL):'default'});
 console.log(result.gpu);
 await shot('title',1230);
 await click('enter');
 await next(5);await shot('start',335);
 await key('f');await page.keyboard.down('w');await page.keyboard.down('Space');await next(9);
 await page.keyboard.up('Space');await page.keyboard.up('w');await next(4);
 check('fly',await ev(()=>document.querySelector('#actions').innerText.includes('降落')));
 await shot('flying');
 await key('m');await shot('map');await click('tab-1');await shot('raceMenu');
 await click('startRace-0');await next(3);await shot('raceStart',540);
 await key('Escape');await shot('pause');
 await click('help');await shot('guide');await key('Escape');await click('spawn');
 await next();await key('b');await next();await shot('camp');
 await key('e');await next(2);await key('b');
 await key('j');await shot('fishbook');await key('Escape');
 if(dev&&!lite){
   const status=()=>page.evaluate(()=>{const {s,renderer}=window.playtest;return {mode:s.mode,panel:s.panel,pos:s.pos.toArray(),fly:s.fly,props:s.props.length,lit:s.lit.size,gems:s.found.size,active:s.fishing.active,fish:s.fish,route:s.route,best:s.best,near:s.nearSite,magic:s.magic,stats:renderer.info.render}});
   const jump=async(...args)=>{await ev(a=>window.playtest.teleport(...a),args);await next(3)};
   let info=await status();console.log(info);
   check('placed tent',info.props===1);
   await jump(...await ev(()=>{let a=window.playtest.s.gems[0];return [a.x,a.z]}));await next(4);check('picked star',(await status()).gems>=1);
   for(const [i,x,z] of [[0,-18,120],[1,-51,24],[2,42,-65],[3,165,54],[4,-163,-112],[5,136,198]]){
     await jump(x,z+10.25,null,false,0,.04);await key('e');await next(3);
     check('lit '+i,(await status()).lit===i+1);
     await shot('site'+i,465);
   }
   for(const [i,x,z] of [[0,-206,145],[1,-36,-216],[2,204,-162]]){
     await jump(x,z);await key('e');await next(2);
     check('chime '+i,await ev(i=>playtest.s.bells.has(i),i));
   }
   for(let i=0;i<4;i++){
     let [x,z]=await ev(i=>{const a=playtest.s.animals.find(a=>a.k===i);return [a.x,a.z]},i);
     await jump(x,z);await next(2);await key('e');await next(2);
     check('species '+i,await ev(i=>playtest.s.seen.has(i),i));
   }
   await key('n');await shot('journal');await click('paint-7');await next(2);
   check('paint',await ev(()=>playtest.s.paint===7));
   await jump(42,-52,62,true,0,.04);await key('e');await next();check('orb resonance',(await status()).magic>.01);await shot('core',440);
   await jump(84,18);await key('g');await next(4);check('casting',(await status()).active);
   await shot('fishing',400);
   await page.waitForFunction(()=>document.getElementById('wi-fish').dataset.phase==='bite');
   await key('e');await page.waitForFunction(()=>!window.playtest.s.fishing.active);
   check('catch',(await status()).fish.some(n=>n>0));
   await jump(20,73,27.2,true);await ev(()=>{let {s}=window.playtest;s.delay=0});await next(3);
   check('entered route',(await status()).route===0);
   for(let [x,y,z] of [[39,22,62],[68,16,58],[95,11,53],[120,14,43],[144,23,27],[164,30,24],[184,32,38],[183,25,65],[165,20,81]]){
     await ev(([x,y,z])=>{let {s,mc}=window.playtest;s.pos.set(x,y-.82,z);mc.snap()},[x,y,z]);await next(2);
   }
   check('finished route',(await status()).best[0]>0);
   await key('m');await click('select-0');await click('goto-0');await next(3);
   check('travel',(await status()).near===0);
   await key('p');await next(3);
   const download=page.waitForEvent('download');await key('Enter');check('photo',(await download).suggestedFilename().endsWith('.png'));await key('p');
   await key('Escape');const progress=page.waitForEvent('download');await click('export');await (await progress).saveAs(join(out,'test-save.json'));await key('Escape');
   await key('Escape');
   await page.locator('#import').setInputFiles(join(out,'test-save.json'));
   await click('restore');await next(3);check('loaded file',await ev(()=>playtest.s.bells.size===3&&playtest.s.paint===7));
   await page.reload();await ready();await key('Enter');await next();
   info=await status();
   check('saved after reload',info.lit===6&&info.props===1&&info.fish.some(n=>n>0)&&info.best[0]>0&&info.gems>=1);
 }
 if(!lite){
   await key('Escape');await click('home');await next(4);
   await page.setViewportSize({width:960,height:540});await shot('small',1100);
   await page.setViewportSize({width:390,height:844});await shot('phone',160);
 }
 check('no uncaught errors or network calls',result.errors.length===0);
 result.status='passed';
}finally{
 writeFileSync(join(out,dev?'debug-test.json':'release-test.json'),JSON.stringify(result,null,2));await browser.close();
}

