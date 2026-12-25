import {clamp} from './world.js';
const binds={
  KeyF:'fly',KeyE:'interact',KeyB:'build',KeyG:'fish',KeyQ:'scan',KeyM:'map',KeyJ:'fishbook',
  KeyV:'mute',KeyP:'photo',KeyR:'wave',KeyX:'remove',KeyT:'time',KeyH:'clean',KeyN:'journal',Escape:'back',
  F1:'help',KeyL:'lock',Enter:'enter'
};
export function controls(s,act,canvas,unlock){
  const analog=s.stick;
  let drag=-1,lastX=0,lastY=0;
  const clear=()=>{s.keys.clear();drag=-1;analog.x=analog.z=0;stick.firstElementChild.style.transform='';s.jump=false};
  const stick=document.getElementById('stick');
  function moveStick(e){
    let b=stick.getBoundingClientRect(),x=(e.clientX-b.left-b.width/2)/37,z=-(e.clientY-b.top-b.height/2)/37;
    let d=Math.max(1,Math.hypot(x,z));analog.x=x/d;analog.z=z/d;
    stick.firstElementChild.style.transform='translate('+analog.x*36+'px,'+(-analog.z*36)+'px)';
  }
  stick.onpointerdown=e=>{stick.setPointerCapture(e.pointerId);moveStick(e)};
  stick.onpointermove=e=>{if(stick.hasPointerCapture(e.pointerId))moveStick(e)};
  stick.onlostpointercapture=()=>{analog.x=analog.z=0;stick.firstElementChild.style.transform=''};
  document.addEventListener('pointerdown',unlock,{passive:true});
  document.addEventListener('keydown',e=>{
    if(e.metaKey||e.altKey||e.ctrlKey)return;
    const code=e.code;
    if(e.target.closest('button')&&e.target.matches(':focus-visible')&&['Enter','Space'].includes(code))return;
    if(binds[code]||code==='Space'||code.startsWith('Arrow')||code==='Tab'&&s.mode==='play'&&!s.panel)e.preventDefault();
    if(e.repeat)return;
    unlock();
    if(s.panel){
      if(code==='Escape'||(s.panel==='map'&&code==='KeyM')||(s.panel==='journal'&&code==='KeyN')||(s.panel==='fishbook'&&code==='KeyJ')||(s.panel==='help'&&code==='F1'))act('back');
      return;
    }
    if(s.mode==='title'){
      if(['Enter','Space'].includes(code))act('enter');
      if(code==='F1')act('help');
      if(code==='KeyV')act('mute');
      return;
    }
    s.keys.add(code);
    if(code==='Space')s.jump=true;
    if(code==='Enter'&&s.mode==='photo'){act('shutter');return}
    if(/^Digit[1-6]$/.test(code)&&s.mode==='build')act('item-'+(+code.slice(-1)-1));
    if(binds[code]&&code!=='Enter')act(binds[code]);
  });
  window.addEventListener('keyup',e=>s.keys.delete(e.code));
  window.addEventListener('blur',clear);
  document.addEventListener('visibilitychange',()=>{clear();if(document.hidden)act('away')});
  window.addEventListener('pagehide',()=>act('save'));
  canvas.onpointerdown=e=>{
    if(s.mode==='title'||s.panel)return;
    if(e.button===2&&s.mode==='build'){act('remove');return}
    if(e.button===0&&s.mode==='build'&&document.pointerLockElement===canvas){act('interact');return}
    drag=e.pointerId;lastX=e.clientX;lastY=e.clientY;canvas.setPointerCapture(drag);
  };
  canvas.onlostpointercapture=()=>drag=-1;
  canvas.oncontextmenu=e=>e.preventDefault();
  document.addEventListener('mousemove',e=>{
    if(document.pointerLockElement===canvas&&!s.panel){s.yaw+=e.movementX*.0032;s.pitch=clamp(s.pitch+e.movementY*.0032,-1.02,1.33)}
  });
  canvas.onpointermove=e=>{
    if(s.panel||e.pointerId!==drag||document.pointerLockElement===canvas)return;
    s.yaw+=(e.clientX-lastX)*.005;
    s.pitch=clamp(s.pitch+(e.clientY-lastY)*.004,-1.02,1.33);
    lastX=e.clientX;lastY=e.clientY;
  };
  canvas.addEventListener('wheel',e=>{
    if(!s.panel&&s.mode!=='title'){
      s.zoom=clamp(s.zoom+Math.sign(e.deltaY)*.56,s.mode==='photo'?2.25:3.2,s.mode==='photo'?23:13);
      e.preventDefault();
    }
  },{passive:false});
  document.addEventListener('pointerdown',e=>{
    let o=e.target.closest('button');
    if(!o)return;
    if(o.dataset.hold){
      o.setPointerCapture(e.pointerId);s.keys.add(o.dataset.hold);
      if(o.dataset.hold==='Space')s.jump=true;
      o.onlostpointercapture=()=>s.keys.delete(o.dataset.hold);
    }
    e.preventDefault();
  });
  return clear;
}
