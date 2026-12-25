import * as T from 'three';
import {clamp,mix,dist,CORE,LIMIT,START,smooth} from './world.js';
import {ITEMS} from './building.js';
const {sin,cos,hypot,atan2,PI}=Math;
const exp=(n,dt)=>1-Math.exp(-n*dt);
const delta=(a,b)=>atan2(sin(b-a),cos(b-a));
export function motion(s,land,cast,scene,cam,staticCols,sound) {
  const {mica,kite,mochi}=cast;
  const p=s.pos,vel=s.vel,stick=s.stick;
  const {height}=land;
  const buckets=new Map(),floor=(x,z)=>Math.max(.18,height(x,z));
  function bucket(x,z){return (Math.floor(x/16)+32)*80+Math.floor(z/16)+32}
  const near=(x,z)=>buckets.get(bucket(x,z))||[];
  let top=0,face=PI,roll=0,warp=true,leap=0,catHover=0,lastSurface=24;
  let heading=0,pitch=.205,zoom=6.1,followY=24;
  const focus=new T.Vector3(),tmp=new T.Vector3(),offset=new T.Vector3();
  const core=new T.Vector3(CORE.x,CORE.y,CORE.z);
  function sync(){
    buckets.clear();
    for(const c of [...staticCols,...s.props.map(p=>({...p,...ITEMS[p.k]}))]){
      if(!c.r)continue;
      const col={...c,base:c.y??height(c.x,c.z)};
      col.top=col.base+c.h;
      let n=16*(1+Math.floor(col.r/16));
      for(let dx=-n;dx<=n;dx+=16)for(let dz=-n;dz<=n;dz+=16){
        let key=bucket(col.x+dx,col.z+dz);
        if(!buckets.has(key))buckets.set(key,[]);
        buckets.get(key).push(col);
      }
    }
  }
  sync();
  const pad=new T.Group();
  const edge=new T.MeshBasicMaterial({color:0x71fffc});
  const deck=new T.Mesh(new T.CylinderGeometry(.54,.42,.118,24),new T.MeshStandardMaterial({color:0xffcd73}));
  const glow=new T.Mesh(new T.TorusGeometry(.52,.032,6,36),edge);
  glow.rotation.x=PI*.5;pad.add(deck,glow);scene.add(pad);
  const wake=[];
  for(let i=0;i<4;i++){
    const m=new T.Mesh(new T.RingGeometry(.92,1,32),new T.MeshBasicMaterial({color:0xbfffff,transparent:true,opacity:.5,side:T.DoubleSide,depthWrite:false}));
    m.rotation.x=-PI/2;scene.add(m);wake.push(m);
  }
  function snap(){
    face=PI-s.yaw;heading=s.yaw;pitch=s.pitch;zoom=s.zoom;
    followY=p.y;vel.set(0,0,0);warp=true;lastSurface=floor(p.x,p.z);s.grounded=!s.fly&&p.y<=lastSurface+.13;s.water=p.y<.5&&lastSurface<=.21;
    s.speed=s.pet=s.wave=leap=0;s.jump=false;
  }
  function move(dt){
    if(s.mode==='photo'){s.wave=Math.max(0,s.wave-dt);return}
    let keys=s.keys, frozen=s.fishing.active;
    const key=k=>keys.has(k)&&!frozen;
    let dx=frozen?0:stick.x+(+key('KeyD'))-(+key('KeyA'));
    let dz=frozen?0:stick.z+(+key('KeyW'))-(+key('KeyS'));
    let mag=Math.max(1,hypot(dx,dz));dx/=mag;dz/=mag;
    const boost=key('ShiftLeft')||key('ShiftRight');
    const pace=s.mode==='build'?4:s.fly?(boost?32:14):s.water?(boost?21:11):boost?10.5:5.8;
    const fw=sin(s.yaw),fz=-cos(s.yaw);
    const vx=(fw*dz-fz*dx)*pace,vz=(fz*dz+fw*dx)*pace;
    const factor=exp(s.fly?6.2:14,dt);
    vel.x=mix(vel.x,vx,factor);vel.z=mix(vel.z,vz,factor);
    if(frozen)vel.x=vel.z=0;
    s.speed=hypot(vel.x,vel.z);
    s.pet=Math.max(0,s.pet-dt);s.wave=Math.max(0,s.wave-dt);leap=Math.max(0,leap-dt);
    if(s.speed>.6)s.pet=0;
    if(s.jump&&s.grounded&&!s.fly&&!frozen){
      vel.y=9.4;s.grounded=false;sound.play('jump');
    }
    s.jump=false;
    if(s.fly){
      s.grounded=false;
      const axis=+key('Space')-+key('KeyC');
      vel.y=mix(vel.y,axis*(boost?21:10),exp(8,dt));
    }else vel.y=Math.max(-32,vel.y-24*dt);
    let oldx=p.x,oldz=p.z,prev=p.y;
    p.x=clamp(p.x+vel.x*dt,-LIMIT,LIMIT);
    p.z=clamp(p.z+vel.z*dt,-LIMIT,LIMIT);
    p.y+=vel.y*dt;
    if(p.y>148){p.y=148;vel.y=Math.min(vel.y,0)}
    const d=p.distanceTo(core);
    if(d<14.9)p.copy(tmp.copy(p).sub(core).normalize().multiplyScalar(14.92).add(core));
    top=-1000;
    for(const c of near(p.x,p.z)){
      let r=c.r+.37;
      if(Math.abs(c.x-p.x)>r||Math.abs(c.z-p.z)>r||p.y>c.top+2||p.y+1.75<c.base)continue;
      let dis=hypot(c.x-p.x,c.z-p.z);
      if(dis>=r)continue;
      if(prev>=c.top-.12&&p.y>c.top-1.2){top=Math.max(top,c.top);continue}
      if(dis<.0001){p.x=c.x+r;continue}
      p.x=c.x+(p.x-c.x)*r/dis;
      p.z=c.z+(p.z-c.z)*r/dis;
    }
    const ground=Math.max(floor(p.x,p.z),top);
    const rise=ground-lastSurface;
    lastSurface=ground;
    if(!s.fly){
      let reach=s.grounded?clamp(-rise+.1,.15,.48):0;
      if(p.y<=ground+reach&&vel.y<=0||p.y<ground){
        if(!s.grounded&&vel.y<-4)sound.play('land');
        p.y=ground;vel.y=0;s.grounded=true;
      }else s.grounded=false;
    }else if(p.y<=ground+.21){
      if(vel.y<-.01&&key('KeyC')){
        s.fly=false;s.grounded=true;p.y=ground;vel.y=0;sound.play('land');
      }else{p.y=ground+.21;vel.y=Math.max(vel.y,0)}
    }
    if(s.grounded&&leap<=0&&s.mode==='play'&&!frozen){
      if(s.props.some(a=>a.k===5&&dist(a,p)<1.13&&Math.abs(p.y-a.y)<.7)){
        vel.y=24;leap=1;s.grounded=false;sound.play('boost');
      }
    }
    s.water=ground<=.21&&p.y<.6&&!s.fly;
    s.walked+=hypot(p.x-oldx,p.z-oldz);
    const aim=s.speed>.14?atan2(vel.x,vel.z):face;
    roll=mix(roll,clamp(delta(face,aim),-1,1),exp(5,dt));
    if(s.speed>.13)face+=delta(face,aim)*exp(s.fly?7:13,dt);
    else if(s.pet>0)face+=delta(face,.62-s.yaw)*exp(9,dt);
    else if(s.wave>0)face+=delta(face,-s.yaw)*exp(7,dt);
    if(frozen)face=PI-s.fishing.yaw;
  }
  function showCast(dt){
    const t=s.t,title=s.mode==='title',n=warp?1:exp(6.1,dt);
    const forwardX=sin(s.yaw),forwardZ=-cos(s.yaw);
    const hover=s.water||s.fly;
    mica.position.copy(p);mica.rotation.y=face;
    let pet=s.pet>0,wave=s.wave>0,catSpeed=0;
    if(title){
      mica.position.set(START.x,24,START.z);mica.rotation.y=-.51;
      kite.position.set(cam.aspect<1?2.03:1.87,25.37+.078*sin(t*2.17),90.5);
      kite.rotation.y=-.61+.21*sin(t*.7);
      mochi.position.set(3.89,24,91.27);mochi.rotation.y=-.52+.08*sin(t*.9);
      wave=t%11>4.4&&t%11<6.32;
      pad.visible=false;
    }else{
      mica.position.y+=hover?.056*Math.sin(t*3):0;
      let side=1.46+Math.min(.6,s.speed*.024);
      const bx=p.x+forwardZ*side+forwardX*.37,bz=p.z-forwardX*side+forwardZ*.37;
      tmp.set(bx,Math.max(p.y+1.76+.13*sin(t*2.7),floor(bx,bz)+.94),bz);
      kite.position.lerp(tmp,n);
      kite.rotation.y+=delta(kite.rotation.y,(s.speed>.9?face:atan2(p.x-kite.position.x,p.z-kite.position.z))+.12*sin(t*2))*n;
      let x=p.x-forwardZ*1.29-forwardX*.19,z=p.z+forwardX*1.29-forwardZ*.19;
      if(pet){x=p.x-.425*cos(face)+.815*sin(face);z=p.z+.425*sin(face)+.815*cos(face)}
      let h=floor(x,z),travel=hover||s.speed>7.4||h<.19||Math.abs(p.y-h)>1.8;
      catHover=mix(catHover,travel?1:0,warp?1:exp(8,dt));
      tmp.set(x,Math.max(h,mix(h,p.y+.52+.065*sin(t*3.1),catHover)),z);
      catSpeed=mochi.position.distanceTo(tmp)*5;
      mochi.position.lerp(tmp,warp?1:exp(pet?9:5.3,dt));
      mochi.position.y=Math.max(mochi.position.y,floor(mochi.position.x,mochi.position.z));
      let angle=pet?atan2(p.x-mochi.position.x,p.z-mochi.position.z):s.speed>.4?face:atan2(p.x-mochi.position.x,p.z-mochi.position.z);
      mochi.rotation.y+=delta(mochi.rotation.y,angle)*n;
      pad.visible=catHover>.25;
      pad.position.copy(mochi.position);pad.position.y-=.062;
      pad.scale.setScalar(catHover);
      if(travel||pet)catSpeed=0;
    }
    for(let i=0;i<wake.length;i++){
      const rim=wake[i],a=(t*.79+i*.25)%1;
      rim.visible=!title&&s.water;
      if(rim.visible){rim.position.set(p.x-vel.x*a*.27,.052,p.z-vel.z*a*.27);rim.scale.setScalar(.39+a*1.41);rim.material.opacity=(1-a)*.55}
    }
    cast.animate({time:t,dt,speed:title?0:s.speed,grounded:title||s.grounded,flying:!title&&hover&&!s.fishing.active,vy:vel.y,turn:roll,catSpeed,pet,wave});
    warp=false;
  }
  function camera(dt){
    const aspect=cam.aspect;
    const t=s.t;
    if(s.mode==='title'){
      let shift=clamp((aspect-1)/.62),d=aspect>=1?4.28:4.6/aspect**.65;
      const side=shift*1.31;
      let orb=.215+.018*Math.sin(t*.23);
      cam.position.set(START.x-side-orb*d,25.2+.06*sin(t*.42),START.z+d);
      cam.fov=aspect>1?43:48;
      cam.lookAt(START.x-side,25.12+(1-shift)*.35,START.z);
    }else{
      const photo=s.mode==='photo';
      let k=s.keys;
      s.yaw+=((+k.has('ArrowRight'))-(+k.has('ArrowLeft')))*dt*1.92;
      s.pitch=clamp(s.pitch+((+k.has('ArrowDown'))-(+k.has('ArrowUp')))*dt*1.26,-1.02,1.33);
      heading+=delta(heading,s.yaw)*exp(28,dt);pitch=mix(pitch,s.pitch,exp(28,dt));
      zoom=mix(zoom,s.zoom,exp(11,dt));
      followY=mix(followY,p.y,exp(s.grounded?16:23,dt));
      focus.set(p.x,Math.max(followY,p.y-.49)+(photo?1:1.32),p.z);
      offset.set(-sin(heading)*cos(pitch),sin(pitch),cos(heading)*cos(pitch));
      let wanted=zoom+(photo?0:s.fly?1.42:s.mode==='build'?2.3:0);
      let allowed=wanted;
      for(let d=.44;d<=wanted+.18;d+=.22){
        tmp.copy(focus).addScaledVector(offset,d);
        if(tmp.y<floor(tmp.x,tmp.z)+.22||tmp.distanceTo(core)<14.3||near(tmp.x,tmp.z).some(c=>tmp.y<c.top+.24&&tmp.y>c.base&&Math.abs(c.x-tmp.x)<c.r+.17&&dist(c,tmp)<c.r+.17)){
          allowed=Math.max(.68,d-.29);break;
        }
      }
      cam.position.copy(focus).addScaledVector(offset,allowed);
      cam.position.y=Math.max(cam.position.y,floor(cam.position.x,cam.position.z)+.34);
      cam.fov=photo?43:55+smooth(11,33,s.speed)*8;
      cam.lookAt(focus);
    }
    cam.updateProjectionMatrix();cam.updateMatrixWorld();
  }
  return {snap,move,sync,showCast,camera};
}
