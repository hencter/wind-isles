// Render the 30-second gameplay cut with the game's own Web Audio instruments.
// Run with node src/wind/preview-audio.mjs. No audio device or network needed.
import {chromium} from 'playwright-core';
import {existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const target = resolve(here,'../../work/wind/demo.wav');
const cache = join(process.env.LOCALAPPDATA || '', 'ms-playwright');
const browsers = [
  process.env.CHROME_PATH,
  ...(existsSync(cache) ? readdirSync(cache).sort().reverse()
    .filter(d => d.startsWith('chromium_headless_shell-'))
    .map(d => join(cache,d,'chrome-headless-shell-win64/chrome-headless-shell.exe')) : []),
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
];
const browser = await chromium.launch({
  headless:true, executablePath:browsers.find(f => f && existsSync(f)),
  args:['--disable-background-networking','--disable-component-update','--disable-sync',
    '--ignore-gpu-blocklist','--enable-gpu','--use-angle=d3d11','--force-high-performance-gpu']
});
const rate=48000, seconds=30;
const cues=[
  [3,'chime'], [4.5,'boost'], [6,'collect'], [8.3,'ring'], [10.2,'ring'],
  [13,'pet'], [15.5,'click'], [18.7,'collect'], [25,'activate']
];
try {
  const page=await browser.newPage({offline:true});
  // Trim the two backing buses for the trailer only, before the in-game limiter.
  // Keep the score, effects, synthesis, room and all envelopes as played in-game.
  const source=readFileSync(join(here,'audio.js'),'utf8')
    .replace('fx = gain(mix, .91);','fx = gain(mix, .73);')
    .replace('air = gain(mix, 1);','air = gain(mix, .57);');
  const summary=await page.evaluate(async ({source,rate,seconds,cues})=>{
    let seed=723031;
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
    const moduleUrl=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));
    const {createAudio}=await import(moduleUrl);
    URL.revokeObjectURL(moduleUrl);
    const ctx=new OfflineAudioContext(2,rate*seconds,rate);
    window.AudioContext=function(){return ctx};
    const game=createAudio();
    game.unlock();
    const events=new Map(cues.map(([s,name])=>[Math.round(s*50),name]));
    function tick(frame){
      const t=frame/50;
      const ramp=(a,b)=>Math.min(1,Math.max(0,(t-a)/(b-a)));
      const fly=(t>=4.5&&t<11.94)||(t>=23&&t<26.98);
      const run=t>=3&&t<4.5;
      const night=ramp(19.55,23.31);
      const speed=run?9*ramp(3,3.24):
        t<4.5?0:t<12?(13+16*ramp(7.42,7.78))*(1-ramp(11.58,12)):
        t>=23?16*ramp(23,23.32)*(1-ramp(24.83,26.28)):0;
      const sea=.08+.25*ramp(7.5,9)*(1-ramp(11.51,12))
        +.82*ramp(15.22,15.68)*(1-ramp(19.33,19.74));
      game.update({time:t,dt:.02,night,speed,sea,flying:fly,grounded:run,paused:false});
      if(events.has(frame))game.play(events.get(frame));
    }
    tick(0);
    // Let the ninth bar's final high G decay without cueing the next phrase.
    for(let frame=1;frame<=1410;frame++)
      ctx.suspend(frame/50).then(()=>{tick(frame);return ctx.resume()});
    const track=await ctx.startRendering();
    const left=track.getChannelData(0),right=track.getChannelData(1);
    let peak=0,energy=0;
    for(let i=0;i<left.length;i++){
      const end=Math.max(0,Math.min(1,(29.97-i/rate)/1.68));
      const fade=.5-.5*Math.cos(Math.PI*end);
      left[i]*=fade;right[i]*=fade;
      peak=Math.max(peak,Math.abs(left[i]),Math.abs(right[i]));
      energy+=left[i]*left[i]+right[i]*right[i];
    }
    const rms=Math.sqrt(energy/(2*left.length));
    if(!(rms>.001&&peak<1))throw Error('Unexpected render level');
    const master=Math.min(.77/peak,.104/rms);
    window.chunk=second=>{
      const data=new Uint8Array(rate*6);
      let cursor=0;
      for(let i=second*rate;i<(second+1)*rate;i++){
        for(const sample of [left[i],right[i]]){
          const n=Math.round(sample*master*8388607);
          data[cursor++]=n;data[cursor++]=n>>8;data[cursor++]=n>>16;
        }
      }
      let text='';
      for(let i=0;i<data.length;i+=4096)text+=String.fromCharCode(...data.subarray(i,i+4096));
      return btoa(text);
    };
    const db=x=>(20*Math.log10(x)).toFixed(2);
    return {peakDBFS:db(peak*master),rmsDBFS:db(rms*master),rate,seconds,bits:24};
  },{source,rate,seconds,cues});
  const bytes=seconds*rate*6;
  const wav=Buffer.alloc(44+bytes);
  wav.write('RIFF',0);wav.writeUInt32LE(bytes+36,4);
  wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);
  wav.writeUInt16LE(1,20);wav.writeUInt16LE(2,22);
  wav.writeUInt32LE(rate,24);wav.writeUInt32LE(rate*6,28);
  wav.writeUInt16LE(6,32);wav.writeUInt16LE(24,34);
  wav.write('data',36);wav.writeUInt32LE(bytes,40);
  for(let s=0;s<seconds;s++){
    const part=Buffer.from(await page.evaluate(i=>window.chunk(i),s),'base64');
    if(part.length!==rate*6)throw Error('Incomplete audio transfer');
    part.copy(wav,44+s*rate*6);
  }
  mkdirSync(dirname(target),{recursive:true});
  writeFileSync(target,wav);
  console.log(target,summary);
} finally {
  await browser.close();
}
