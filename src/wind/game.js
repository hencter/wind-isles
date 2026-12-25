import * as T from 'three';
import {loadGLB} from './loader.js';
import {createCast} from './cast.js';
import {createLand,SITES,START,CORE,dist,clamp,mix,LIMIT} from './world.js';
import {createSky} from './sky.js';
import {createFlora} from './flora.js';
import {createLandmarks} from './landmarks.js';
import {createLife} from './life.js';
import {createCritters,SPECIES} from './critters.js';
import {createChimes,BELLS} from './chimes.js';
import {paintwork,PAINT} from './collection.js';
import {createSignals,lamps,ROUTES,total} from './signals.js';
import {createBuilding,ITEMS} from './building.js';
import {createFishing,FISH} from './fishing.js';
import {createAudio} from './audio.js';
import {createUI,$,hours} from './ui.js';
import {controls} from './controls.js';
import {atlas} from './atlas.js';
import {motion} from './motion.js';
import {readSave,writeSave,encode,decode,download} from './save.js';
const step=(text,n)=>{
  $('loadText').textContent=text;$('progress').style.width=n+'%';
  return new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));
};
const {sin,cos,PI,hypot}=Math;

async function run(){
  await step('正在唤醒 MICA-07',12);
  const renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});
  const canvas=renderer.domElement;
  canvas.setAttribute('aria-label','风屿漫游 3D 世界');
  $('viewport').appendChild(canvas);
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(55,innerWidth/innerHeight,.055,1350);
  const sound=createAudio(),cast=await createCast(scene,loadGLB);
  const s={
    mode:'title',panel:'',pos:new T.Vector3(START.x,24,START.z),vel:new T.Vector3(),t:0,dt:0,
    keys:new Set(),stick:{x:0,z:0},fly:false,water:false,grounded:true,
    yaw:0,pitch:.207,zoom:6.1,clock:10,staticTime:false,night:0,
    quality:1,muted:false,saveFail:false,saved:false,clean:false,
    found:new Set(),lit:new Set(),props:[],fish:FISH.map(()=>0),best:ROUTES.map(()=>0),synced:false,magic:0,
    seen:new Set(),bells:new Set(),paint:0,nearBell:-1,nearCritter:-1,nearSite:-1,
    route:-1,gate:0,timer:0,delay:0,pin:null,scanLeft:0,aurora:0,sel:0,rotate:0,speed:0,walked:0,pet:0,wave:0,
    buildItem:null,valid:false,prompt:'',jump:false
  };
  let panels=[],clearKeys=()=>{},incoming=null,origZoom=6,origPitch=.2,lastSave=0,boundary=0;
  let sessionSave=readSave();const old=sessionSave;
  if(old){s.quality=old.quality;s.muted=old.muted;s.saved=true}
  sound.mute(s.muted);
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  function resize(){
    cam.aspect=innerWidth/innerHeight;
    cam.updateProjectionMatrix();
    let scale=[.72,1,1.45][s.quality];
    let budget=[1040000,2200000,4450000][s.quality];
    renderer.setPixelRatio(Math.min(scale*Math.min(devicePixelRatio,1.2),Math.sqrt(budget/(innerWidth*innerHeight))));
    renderer.setSize(innerWidth,innerHeight);
    renderer.shadowMap.enabled=s.quality>0;
    scene.traverse(o=>{if(o.material)o.material.needsUpdate=true});
  }
  resize();
  await step('海潮正在漫过沙滩',31);
  const land=createLand(scene),sky=createSky(scene,land),map=atlas(land);
  await step('风吹过六座驿站',52);
  const flora=createFlora(scene,land),sites=createLandmarks(scene,SITES,land.height),life=createLife(scene,land);
  const colliders=[...flora.colliders,...sites.colliders];
  const chimes=createChimes(scene,land,colliders);
  colliders.push(...chimes.colliders);
  const critters=createCritters(scene,land),paint=paintwork(scene,cast);
  s.animals=critters.animals;
  const signals=await createSignals(scene,land,colliders),building=createBuilding(scene);
  s.gems=signals.gems;s.fishing=createFishing(scene,land);
  const ui=createUI(s,map,act);
  const mc=motion(s,land,cast,scene,cam,colliders,sound);
  const p=s.pos;
  function save(){
    if(s.mode==='title')return;
    sessionSave=decode(encode(s));s.saveFail=!writeSave(s);s.saved=true;lastSave=s.t;
  }
  function sync(){building.sync(s.props);mc.sync()}
  function load(a){
    if(a){
      const {pos,...props}=a;
      Object.assign(s,props);p.copy(pos);
      s.fish=FISH.map((_,i)=>a.fish[i]||0);
      p.y=Math.max(p.y,land.height(p.x,p.z),.18);
    }else{p.set(START.x,24,START.z);s.yaw=0;s.fly=false}
    if(!PAINT[s.paint]?.when(s))s.paint=0;
    s.pitch=.207;s.zoom=6.1;s.mode='play';s.clean=false;s.route=-1;s.pin=null;
    s.scanLeft=0;s.magic=0;s.delay=1;s.aurora=0;
    sync();sound.mute(s.muted);resize();mc.snap();ui.show();
    clearKeys();ui.fade();save();sound.play('chime');
  }
  function panel(kind){
    clearKeys();if(document.pointerLockElement)document.exitPointerLock();
    if(s.panel&&kind&&s.panel!==kind)panels.push(s.panel);
    if(!kind)panels=[];
    if(kind)save();
    ui.panel(kind);sound.update({paused:!!kind});
    sound.play(kind?'open':'close');
  }
  function leaveBuild(){
    if(s.mode==='build'){s.mode='play';building.preview(null);s.buildItem=null;s.prompt='';ui.show()}
  }
  function cancelRace(){s.route=-1;s.timer=0;s.gate=0;s.delay=2.1}
  function teleport(x,z,y,fly=false,yaw=0,pitch=.215){
    if(s.mode==='photo')photo();
    $('notice').classList.remove('on');
    s.fishing.cancel();cancelRace();leaveBuild();panel('');
    s.pin=null;s.scanLeft=0;s.fly=fly;s.pitch=pitch;s.yaw=yaw;s.zoom=6.1;
    p.set(x,Math.max(y??0,land.height(x,z),.18),z);
    mc.snap();ui.fade();sound.play('teleport');signals.burst(p,35);save();
  }
  function photo(){
    if(s.mode==='photo'){
      s.mode='play';s.zoom=origZoom;s.pitch=origPitch;
    }else{
      s.fishing.cancel();leaveBuild();origZoom=s.zoom;origPitch=s.pitch;s.mode='photo';
    }
    s.clean=false;clearKeys();ui.show();sound.play('click');
  }
  function time(){
    const times=[5.97,10,17.85,22];
    s.clock=times.find(a=>a>s.clock+.22)??times[0];
    s.aurora=0;
    sound.play('chime');
    if(!s.panel)ui.notify(['晨曦','晴昼','晚霞','星夜'][times.indexOf(s.clock)]+'　'+hours(s.clock),'',1600);
    save();
  }
  function preview(){
    const x=p.x+sin(s.yaw)*3.7,z=p.z-cos(s.yaw)*3.7,k=s.sel,y=land.height(x,z);
    const item=s.buildItem={k,x,y,z,angle:-s.yaw+s.rotate};
    const rad=Math.max(ITEMS[k].r,[1.5,.62,.31,.3,.49,1.11][k]);
    const reason=s.props.length>=80?'营地已满，按 X 收起物件':
      Math.abs(x)>LIMIT||Math.abs(z)>LIMIT?'已到海图边缘':
      y<.32?'请选择陆地':
      p.y-y>5.5?'请靠近地面':
      land.grade(x,z)>(k===3?.8:.32)?'请选择平地':
      s.props.some(a=>dist(a,item)<rad+Math.max(.39,ITEMS[a.k].r))||
      colliders.some(a=>Math.abs(a.x-x)<rad+a.r&&dist(a,item)<rad+a.r)||
      lamps.some(a=>dist(a,item)<rad+1.7)?'这里已经有物件':'';
    s.valid=!reason;s.prompt=reason||'放置 '+ITEMS[k].name;
    building.preview(item,s.valid);
  }
  function interact(){
    if(s.fishing.active){s.fishing.press();return}
    if(s.mode==='build'){
      preview();
      if(s.valid){
        s.props.push({...s.buildItem});sync();sound.play('place');signals.burst(s.buildItem,9);
        ui.notify('已放置 · '+ITEMS[s.sel].name,'',1400);save();preview();
      }else ui.notify(s.prompt,'',1300);
      return;
    }
    if(s.nearSite>=0){
      let i=s.nearSite,a=SITES[i];
      if(!s.lit.has(i)){
        s.lit.add(i);signals.burst(lamps[i],68);sound.play('activate');
        ui.notify(s.lit.size===6?'六座驿站全部点亮':'已点亮 · '+a.name,a.note,5300);
        if(s.lit.size===6){s.aurora=75;s.clock=21.5}
        save();
      }else panel('map');
    }else if(s.nearCore){
      s.clock=21.65;s.aurora=92;s.synced=true;signals.burst(p,135);sound.play('finish');
      ui.notify('星种共鸣','褶皱里珍藏的星光，正在回到这片天空。',4400);save();
    }else if(s.nearBell>=0){
      const i=s.nearBell;
      s.bells.add(i);chimes.strike(i);sound.play('bell'+i);s.wave=1.64;
      signals.burst(p,46);save();
      ui.notify(BELLS[i].name+'　·　'+s.bells.size+' / 3',BELLS[i].note,4300);
    }else if(s.nearCritter>=0){
      const i=s.nearCritter;
      s.seen.add(i);s.wave=1.84;sound.play('chime');save();
      ui.notify('观察 · '+SPECIES[i].name,SPECIES[i].note,3900);
    }else if(s.nearCamp){
      time();
    }else if(s.grounded&&!s.water){
      s.pet=2.52;s.wave=0;sound.play('pet');
      ui.notify('Mochi　·　呼噜噜……','',1700);
    }
  }
  function act(a,data){
    if(a==='save'){save();return}
    if(a==='away'){save();if(s.mode!=='title'&&!s.panel)panel('pause');return}
    if(a==='enter'&&s.mode==='title'){
      const prior=s.saveFail?sessionSave:readSave()||sessionSave;
      if(prior)prior.muted=s.muted;
      load(prior);
      if(!prior)ui.notify('初晴坡　·　沿风出发',matchMedia('(pointer:coarse)').matches?'左侧摇杆移动，右侧拖动视角，点小地图选择目的地。':'按 F 自由飞行，空格上升，C 下降。按 M 查看海图。',5500);
      else ui.notify('欢迎回来','旅程已从上次停留的地方继续。',2350);
      return;
    }
    if(a==='back'){
      if(s.panel){const back=panels.pop()||'';ui.panel(back);sound.update({paused:!!back});clearKeys();return}
      if(s.clean){s.clean=false;ui.show();return}
      if(s.fishing.active){s.fishing.cancel();return}
      if(s.mode==='photo'){photo();return}
      if(s.mode==='build'){leaveBuild();return}
      if(s.mode!=='title')panel('pause');return;
    }
    if(['help','map','pause','fishbook','journal'].includes(a)){
      if(s.mode==='title'&&a!=='help')return;
      panel(a);return;
    }
    if(a.startsWith('paint-')){
      const id=+a.split('-')[1];
      if(PAINT[id]?.when(s)){
        s.paint=id;paint.paint(id);panel('');save();sound.play('chime');ui.notify('换上了 · '+PAINT[id].name);
      }
      return;
    }
    if(a.startsWith('animal-')||a.startsWith('bell-')){
      const id=+a.split('-')[1],animal=a.startsWith('animal-');
      const spot=animal?s.animals.find(q=>q.k===id):BELLS[id];
      if(spot)act('pin',{x:spot.x,z:spot.z,y:Math.max(land.height(spot.x,spot.z),0),name:animal?SPECIES[id].name+' 栖息地':spot.name});
      return;
    }
    if(a==='mute'){
      s.muted=!s.muted;sound.mute(s.muted);
      if(!s.muted)sound.play('click');ui.tools();
      if(s.panel)ui.panel(s.panel,true);
      save();return;
    }
    if(a==='full'){
      const job=document.fullscreenElement?document.exitFullscreen?.():document.documentElement.requestFullscreen?.();
      job?.catch(()=>ui.notify('此窗口无法全屏'));return;
    }
    if(a==='home'){
      $('notice').classList.remove('on');
      if(s.mode==='photo')photo();
      save();leaveBuild();s.fishing.cancel();panel('');cancelRace();
      s.mode='title';s.clean=false;s.aurora=0;s.magic=0;s.pin=null;s.scanLeft=0;
      p.set(START.x,24,START.z);s.fly=false;mc.snap();building.sync([]);ui.show();ui.fade();return;
    }
    if(a==='quality'){s.quality=(s.quality+1)%3;resize();ui.panel(s.panel,true);save();return}
    if(a==='freeze'){s.staticTime=!s.staticTime;save();ui.panel(s.panel,true);return}
    if(a==='time'){time();if(s.panel)ui.panel(s.panel,true);return}
    if(a==='export'){
      download(new Blob([encode(s)],{type:'application/json'}),'WindIsles-'+new Date().toISOString().slice(0,10)+'.json');return;
    }
    if(a==='import'){$('import').click();return}
    if(a==='restore'&&incoming){
      panel('');leaveBuild();s.fishing.cancel();load(incoming);incoming=null;
      ui.notify('已恢复旅程');return;
    }
    if(a==='spawn'){teleport(START.x,START.z);return}
    if(a.startsWith('goto-')){
      const i=+a.split('-')[1],l=lamps[i];if(!s.lit.has(i))return;
      teleport(l.x,l.z+2.9);ui.notify(SITES[i].name,SITES[i].note,3900);return;
    }
    if(a.startsWith('startRace-')){
      let i=+a.split('-')[1],[[x,y,z],[b,h,d]]=ROUTES[i].points;
      const yaw=Math.atan2(b-x,z-d);
      teleport(x-sin(yaw)*12,z+cos(yaw)*12,y-.8,true,yaw,.079);
      s.delay=.16;
      ui.notify(ROUTES[i].name,'向前飞过第一个环，开始计时。按 X 退出。',2600);return;
    }
    if(['core','pin','unpin','nearest'].includes(a)){
      if(a==='core')s.pin={...CORE,name:'星种'};
      else if(a==='nearest'){
        let item=s.gems.filter(g=>!s.found.has(g.i)).sort((a,b)=>p.distanceTo(a)-p.distanceTo(b))[0];
        if(item)s.pin={x:item.x,y:item.y,z:item.z,name:'星屑'};
      }else s.pin=data||null;
      panel('');
      if(s.pin)ui.notify('已标记 · '+s.pin.name,'',1400);
      return;
    }
    if(a==='photo'){photo();return}
    if(a==='shutter'){
      renderer.render(scene,cam);
      canvas.toBlob(b=>{if(b)download(b,'WindIsles-'+Date.now()+'.png')});
      sound.play('shutter');ui.fade();return;
    }
    if(a==='clean'){s.clean=!s.clean;ui.show();return}
    if(a==='lock'){
      if(document.pointerLockElement)document.exitPointerLock();else canvas.requestPointerLock?.()?.catch(()=>{});
      return;
    }
    if(a==='wave'){
      if(s.mode==='build'){s.rotate+=PI/4;preview();return}
      s.wave=2.6;s.pet=0;sound.play('wave');return;
    }
    if(s.mode==='photo'||s.mode==='title')return;
    if(a==='interact'){interact();return}
    if(a==='fish'){
      if(s.fishing.active){s.fishing.cancel();return}
      if(!s.water){ui.notify('在海面降落后按 G 抛竿');return}
      leaveBuild();cancelRace();s.pet=s.wave=0;
      if(!s.fishing.start(p,s.yaw,s.clock))ui.notify('向开阔水面再走几步');
      else {s.clean=false;s.yaw=s.fishing.yaw;s.pitch=.31;s.zoom=6.25;ui.show();sound.play('click')}
      return;
    }
    if(s.fishing.active)return;
    if(a==='fly'){
      leaveBuild();s.pet=0;s.fly=!s.fly;
      if(s.fly){s.vel.y=7.8;s.grounded=false;s.water=false;sound.play('boost')}
      else{s.vel.y=Math.min(0,s.vel.y);sound.play('click')}
    }
    if(a==='scan'){
      s.scanLeft=5;signals.scan.position.copy(p);signals.scan.position.y+=.28;sound.play('scan');
    }
    if(a==='build'){
      if(s.mode==='build')leaveBuild();
      else{
        $('notice').classList.remove('on');
        cancelRace();s.mode='build';s.rotate=0;s.clean=false;s.pitch=Math.max(.31,s.pitch);s.scanLeft=0;
        ui.show();preview();sound.play('open');
      }
    }
    if(a.startsWith('item-')){s.sel=+a.slice(-1);preview();sound.play('click')}
    if(a==='remove'){
      if(s.route>=0){cancelRace();ui.notify('已退出航线','',1350);return}
      if(s.mode!=='build')return;
      let best=-1,r=4.8;
      s.props.forEach((a,i)=>{
        let d=dist(a,s.buildItem);
        if(d<r&&dist(a,p)<6.4){best=i;r=d}
      });
      if(best<0){ui.notify('面向想收起的物件靠近些','',1800);return}
      let [old]=s.props.splice(best,1);sync();save();sound.play('place');
      ui.notify('已收起 · '+ITEMS[old.k].name,'',1400);
    }
  }
  $('import').onchange=async e=>{
    let file=e.target.files[0];if(!file)return;
    e.target.value='';
    try{if(file.size>1000000)throw Error();incoming=decode(await file.text());panel('confirm')}
    catch{incoming=null;panel('');ui.notify('无法读取存档','请选取从风屿漫游导出的 JSON 文件。')}
  };
  function race(dt){
    s.delay=Math.max(0,s.delay-dt);
    const range=([x,y,z])=>hypot(p.x-x,p.y+.82-y,p.z-z);
    if(s.route<0){
      if(!s.fly||s.delay>0)return;
      let i=ROUTES.findIndex(r=>range(r.points[0])<4.27);if(i<0)return;
      s.route=i;s.timer=0;s.gate=1;s.pin=null;
      signals.burst(p,24);sound.play('ring');ui.notify('计时开始 · '+ROUTES[i].name,'',1400);
    }else{
      s.timer+=dt;
      const track=ROUTES[s.route],d=range(track.points[s.gate]);
      if(d>145){cancelRace();ui.notify('已离开航线','',1600);return}
      if(d<4.27){
        signals.burst(p,28);sound.play('ring');s.gate++;
        if(s.gate===track.points.length){
          const best=!s.best[s.route]||s.timer<s.best[s.route];
          if(best)s.best[s.route]=s.timer;
          ui.notify(track.name+'　'+s.timer.toFixed(2)+' 秒',best?'新的个人纪录！':'个人最佳 '+s.best[s.route].toFixed(2)+' 秒',4400);
          sound.play('finish');signals.burst(p,99);cancelRace();save();
        }
      }
    }
  }
  function check(dt){
    if(s.mode==='title'||s.mode==='photo')return;
    if(!s.staticTime)s.clock=(s.clock+dt/48)%24;
    s.scanLeft=Math.max(0,s.scanLeft-dt);
    s.aurora=Math.max(0,s.aurora-dt);
    if(s.t-lastSave>5)save();
    if(s.mode==='build'){preview();return}
    const which=s.fishing.update(s.t,dt,p);
    if(Number.isInteger(which)){
      s.fish[which]++;save();sound.play('collect');
      ui.notify('钓到了 · '+FISH[which].name,FISH[which].note+'　按 J 翻开图鉴。',4200);
    }
    if(s.fishing.active){s.prompt='';return}
    race(dt);
    if(s.pin&&p.distanceTo(s.pin)<4.5)s.pin=null;
    let edge=Math.max(Math.abs(p.x),Math.abs(p.z));
    if(edge>LIMIT-5&&boundary<s.t){boundary=s.t+6;ui.notify('海图边缘','风向变了，往群岛的方向飞吧。')}
    for(const g of s.gems){
      if(s.found.has(g.i)||hypot(p.x-g.x,p.y+.97-g.y,p.z-g.z)>2.22)continue;
      s.found.add(g.i);signals.burst(p,29);sound.play('collect');save();
      if(s.found.size===total){ui.notify('星屑已集齐','每一道星光都有了归处。',5300);s.aurora=84;s.clock=21.5;sound.play('finish')}
      else ui.notify('✦　星屑 +1　　'+s.found.size+' / '+total,[3,12].includes(s.found.size)?'已解锁新涂装，按 N 查看。':'',2000);
    }
    s.nearSite=lamps.findIndex(a=>dist(a,p)<4.7&&Math.abs(a.y-p.y)<4);
    s.nearBell=BELLS.findIndex(a=>dist(a,p)<5.6&&Math.abs(land.height(a.x,a.z)-p.y)<5);
    let closest=6.5;s.nearCritter=-1;
    for(const a of s.animals){
      const d=p.distanceTo(a);
      if(d<closest){s.nearCritter=a.k;closest=d}
    }
    s.nearCore=p.distanceTo(CORE)<28;
    s.nearCamp=s.props.some(a=>a.k<2&&dist(a,p)<3.1&&Math.abs(a.y-p.y)<3);
    if(s.nearCore&&s.pin?.name==='星种')s.pin=null;
    s.prompt=s.nearSite>=0?(s.lit.has(s.nearSite)?'查看海图':'点亮 · '+SITES[s.nearSite].name):
      s.nearCore?'与星种共鸣':s.nearBell>=0?'演奏 · '+BELLS[s.nearBell].name:
      s.nearCritter>=0?'观察 · '+SPECIES[s.nearCritter].name:s.nearCamp?'在营地小憩':
      s.grounded&&!s.water&&s.speed<.32&&s.pet<=0&&s.t>4?'摸摸 Mochi':'';
  }
  let last=0;
  function simulate(dt){
    if(s.panel||document.hidden)return;
    s.t+=dt;
    if(s.mode!=='title'){
      const n=Math.ceil(dt/.01666)||1;
      for(let i=0;i<n;i++)mc.move(dt/n);
      check(dt);
    }
    s.magic=mix(s.magic,s.aurora>0?1:0,1-Math.exp(-dt*1.8));
    s.night=sky.update(s.t,s.mode==='title'?10:s.clock,p,s.magic);
    mc.showCast(dt);mc.camera(dt);
    paint.update(s,dt);
    chimes.update(s.t,dt,s.night,cam);
    critters.update(s.t,dt,s.night,cam,p);
    signals.contacts(cast.mica,cast.kite,cast.mochi);
    sites.update(s.t,dt,s.night);
    flora.update(s.t,cam.position,s.quality,s.night);
    signals.update(s.t,dt,s,cam.position,s.mode==='title'||s.mode==='photo');
    building.update(s.t,dt,s.night,cam.position);
    life.update(s.t,dt,s.night,cam);
    sound.update({time:s.t,dt,night:s.night,sea:clamp(1-p.y/6),speed:s.speed,grounded:s.grounded&&!s.water,flying:s.fly,paused:false});
    ui.update(cam);
  }
  function frame(ms){
    const dt=last?clamp((ms-last)/1000,.001,.092):.016;last=ms;
    if((!TEST||!s.manual)&&!s.panel&&!document.hidden){
      simulate(dt);
      renderer.render(scene,cam);
    }
    requestAnimationFrame(frame);
  }
  window.addEventListener('resize',()=>{resize();mc.camera(0);renderer.render(scene,cam)});
  canvas.addEventListener('webglcontextlost',ev=>{ev.preventDefault();save();$('loading').hidden=false;$('loadText').textContent='正在恢复图形设备…'});
  canvas.addEventListener('webglcontextrestored',()=>location.reload());
  await step('星种就位，准备启程',85);
  mc.snap();
  simulate(.016);
  renderer.render(scene,cam);
  $('loading').hidden=true;
  ui.show();
  clearKeys=controls(s,act,canvas,()=>sound.unlock());
  if(TEST)window.playtest={s,mc,land,colliders,signals,simulate,renderer,scene,cam,act,teleport,ui,cast,building,critters};
  window.windReady=true;
  requestAnimationFrame(frame);
}
run().catch(e=>{
  console.error(e);
  $('loading').hidden=false;
  $('loadText').textContent='载入失败。请使用已开启硬件加速的新版 Edge 或 Chrome。'+(e.message||e);
});
