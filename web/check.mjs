// Anonymous smoke test. Pass the production URL or omit it to serve dist locally.
import {createServer} from 'node:http';
import {readFileSync,existsSync,readdirSync} from 'node:fs';
import {createRequire} from 'node:module';
import {join} from 'node:path';
import {strict as assert} from 'node:assert';
import {fileURLToPath} from 'node:url';
const {chromium}=createRequire(new URL('../src/wind/package.json',import.meta.url))('playwright-core');
const base=fileURLToPath(new URL('../dist/',import.meta.url));
const cache=join(process.env.LOCALAPPDATA||'','ms-playwright');
const exe=process.env.CHROME_PATH||(existsSync(cache)&&readdirSync(cache).sort().reverse()
  .map(d=>join(cache,d,'chrome-headless-shell-win64','chrome-headless-shell.exe')).find(existsSync))||
  ['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
const mime={'/':['index.html','text/html; charset=utf-8'],'/cover.jpg':['cover.jpg','image/jpeg'],'/icon.svg':['icon.svg','image/svg+xml'],'/Three-LICENSE.txt':['Three-LICENSE.txt','text/plain']};
let url=process.argv[2],srv,browser;
try{
  if(!url){
    srv=createServer((req,res)=>{
      const a=mime[req.url];
      if(!a){res.writeHead(404);res.end();return}
      res.writeHead(200,{'Content-Type':a[1]});res.end(readFileSync(join(base,a[0])));
    });
    await new Promise(resolve=>srv.listen(0,'127.0.0.1',resolve));
    url='http://127.0.0.1:'+srv.address().port+'/';
  }
  console.log('Testing',url);
  browser=await chromium.launch({headless:true,executablePath:exe||undefined,args:['--disable-background-networking','--disable-sync','--enable-gpu','--ignore-gpu-blocklist',...(process.platform==='win32'?['--use-angle=d3d11','--force-high-performance-gpu']:['--enable-unsafe-swiftshader'])]});
  const page=await browser.newPage({locale:'zh-CN',viewport:{width:1280,height:720}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400)errors.push([r.status(),new URL(r.url()).pathname])});
  const response=await page.goto(url,{timeout:60000,waitUntil:'domcontentloaded'});
  assert.equal(response.status(),200);
  assert.equal(new URL(page.url()).origin,new URL(url).origin);
  assert.equal(await page.title(),'风屿漫游 · WIND ISLES');
  await page.waitForFunction(()=>window.windReady===true,undefined,{timeout:35000});
  assert.equal(await page.evaluate(()=>typeof window.playtest),'undefined');
  const thumb=await page.locator('meta[property="og:image"]').getAttribute('content');
  const cover=new URL(thumb,url);assert.equal(cover.origin,new URL(url).origin);
  const imageSize=await page.evaluate(async src=>{const i=new Image();i.src=src;await i.decode();return [i.width,i.height]},cover.href);
  assert.deepEqual(imageSize,[1440,840]);
  await page.locator('#enter').click();
  await page.keyboard.press('f');await page.keyboard.down('Space');
  await page.waitForFunction(()=>document.querySelector('#actions').textContent.includes('降落'));
  await page.waitForTimeout(450);await page.keyboard.up('Space');
  await page.keyboard.press('m');await page.locator('#chart').waitFor({state:'visible'});
  await page.keyboard.press('Escape');
  await page.reload({waitUntil:'domcontentloaded',timeout:45000});
  await page.waitForFunction(()=>window.windReady===true);
  assert.equal((await page.locator('#enter').innerText()).trim(),'继续漫游');
  assert.deepEqual(errors,[]);
  console.log('PASS   anonymous launch, cover, flight, chart, save and reload');
} finally {
  await browser?.close();srv?.close();
}
