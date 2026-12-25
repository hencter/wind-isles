import * as T from 'three';
import {SITES,CORE,random,dist,clamp,smooth} from './world.js';
import {loadGLB} from './loader.js';
const TAU=Math.PI*2;
export const ROUTES=[
 {name:'逐浪航线',points:[[20,28,73],[39,22,62],[68,16,58],[95,11,53],[120,14,43],[144,23,27],[164,30,24],[184,32,38],[183,25,65],[165,20,81]]},
 {name:'云顶航线',points:[[-65,24,-1],[-82,24,-22],[-97,27,-39],[-110,35,-58],[-129,44,-68],[-147,57,-80],[-163,65,-89],[-188,76,-114],[-208,88,-143],[-177,87,-158],[-150,72,-142],[-148,62,-114]]},
 {name:'绕星航线',points:[[42,44,-26],[67,53,-39],[78,67,-62],[72,78,-85],[53,89,-95],[30,90,-91],[14,79,-76],[11,69,-55],[21,57,-42],[43,53,-40],[62,67,-51],[56,87,-61],[42,94,-72]]}
];
export const lamps=SITES.map(s=>({x:s.x,z:s.z+8,y:s.h}));
const gemCoords=[
  [1,81],[-9,108],[-26,122],[-1,138],[34,121],[-44,157],
  [-31,65],[-41,39],[-70,20],[-94,44],[-63,-6],[-152,49],
  [32,16],[15,-40],[45,-80],[69,-90],[9,-95],[42,-72,84],
  [74,51],[126,85],[161,68],[181,31],[204,62],[165,54,38],
  [-143,-89],[-179,-121],[-158,-64],[-194,-145],[-117,-159],[-221,-76],
  [67,140],[104,189],[122,225],[151,199],[174,225],[133,175],
  [208,-152],[178,-184],[-46,-225],[-197,154],[-102,242],[270,136]
];
export const total=gemCoords.length;
function haloTexture(){
  const can=document.createElement('canvas');can.width=can.height=128;
  const c=can.getContext('2d'),grad=c.createRadialGradient(64,64,0,64,64,64);
  for(let [v,a] of [[0,1],[.15,.74],[.32,.4],[.6,.12],[1,0]]) grad.addColorStop(v,'rgba(255,255,255,'+a+')');
  c.fillStyle=grad;c.fillRect(0,0,128,128);
  return new T.CanvasTexture(can);
}
const gold=0xffc641,mint=0x5bffe6;

export async function createSignals(scene,land,colliders) {
  const {height}=land;
  const halo=haloTexture(),orb=await loadGLB('bead'),globe=new T.Group();
  scene.add(globe);globe.add(orb);globe.position.set(CORE.x,CORE.y,CORE.z);
  orb.scale.setScalar(6.25);
  const enamel=new T.MeshStandardMaterial({vertexColors:true,color:0x73fafa,emissive:0x126e88,emissiveIntensity:.55,roughness:.62,side:T.DoubleSide});
  orb.traverse(m=>{if(m.isMesh)m.material=enamel});
  const shiny=new T.MeshBasicMaterial({color:0xffed91}),aqua=new T.MeshBasicMaterial({color:mint});
  const metal=new T.MeshStandardMaterial({color:0xba823b,metalness:.23,roughness:.47});
  const slate=new T.MeshStandardMaterial({color:0x29485a,roughness:.66});
  const disc=new T.MeshStandardMaterial({color:0xfff0be});
  const orange=new T.MeshBasicMaterial({color:0xffac2e});
  function add(g,geo,mat,y=0){
    let m=new T.Mesh(geo,mat);g.add(m);m.position.y=y;return m;
  }
  function glow(obj,color,size,y=0,opacity=.67){
    let spr=new T.Sprite(new T.SpriteMaterial({color,map:halo,opacity,blending:T.AdditiveBlending,transparent:true,depthWrite:false}));
    spr.scale.setScalar(size);spr.position.y=y;obj.add(spr);return spr;
  }
  const radiant=glow(globe,0x54e5ff,66,0,.8);
  let orbits=[];
  const bands=[shiny.clone(),aqua.clone(),disc.clone()];
  for(const m of bands){m.transparent=true;m.depthWrite=false}
  for(let i=0;i<3;i++){
    const spin=new T.Group();globe.add(spin);let r=18+2.36*i;
    const band=add(spin,new T.TorusGeometry(r,i===0?.24:.11,6,124),bands[i===2?1:0]);
    band.rotation.x=0;
    for(let j=0;j<=6;j++){
      let b=add(spin,new T.OctahedronGeometry(j===0?1.48:.49),bands[j===0?2:0]);
      b.position.set(Math.cos(j*TAU/7)*r,Math.sin(j*TAU/7)*r,0);
      if(j===0)glow(b,0xffef9c,6);
    }
    spin.rotation.set(1.18+i*.16,0,.32+i*.6,'ZXY');orbits.push(spin);
  }
  const pedestal=new T.CylinderGeometry(.68,.87,.21,12);
  const stations=lamps.map((s,i)=>{
    const g=new T.Group();scene.add(g);g.position.set(s.x,s.y,s.z);
    const bottom=add(g,pedestal,slate,.09);bottom.castShadow=true;
    add(g,new T.CylinderGeometry(.46,.6,.28,12),metal,.31);
    add(g,new T.CylinderGeometry(.48,.32,.46,12),disc,.64);
    const rim=add(g,new T.TorusGeometry(.44,.047,6,28),shiny,.87);rim.rotation.x=Math.PI/2;
    const cube=add(g,new T.OctahedronGeometry(.4),shiny,1.54);
    cube.scale.y=1.37;
    const line=add(g,new T.TorusGeometry(.71,.026,6,36),shiny,1.54);
    const light=glow(g,gold,3.7,1.55);
    const outer=add(g,new T.RingGeometry(1.05,1.11,44),shiny,.045);
    outer.rotation.x=-Math.PI/2;
    return {g,rim,cube,line,light,outer};
  });
  const diamond=new T.OctahedronGeometry(.282),orbit=new T.TorusGeometry(.427,.026,5,32);
  const gems=gemCoords.map(([a,b,h],i)=>{
    let x=a,z=b;
    for(let k=0;k<60&&!h;k++){
      if(!colliders.some(c=>Math.abs(c.x-x)<c.r+1&&Math.abs(c.z-z)<c.r+1)&&land.grade(x,z)<.62)break;
      x=a+Math.cos(k*2.4)*(.55+k*.18);z=b+Math.sin(k*2.4)*(.55+k*.18);
    }
    let y=h||Math.max(.24,height(x,z))+1.38;
    const root=new T.Group();scene.add(root);
    root.position.set(x,y,z);
    const star=add(root,diamond,shiny);star.scale.set(1,1.68,1);
    const ring=add(root,orbit,orange);ring.rotation.x=.45;
    glow(root,0xffd743,2.23);
    return {x,y,z,root,i};
  });
  const hoop=new T.TorusGeometry(4.35,.138,8,64),hoopIn=new T.TorusGeometry(4.02,.038,5,64);
  const lime=new T.MeshBasicMaterial({color:0xcdffed}),amber=new T.MeshBasicMaterial({color:0xffbf43});
  const courses=ROUTES.map(({points})=>points.map(([x,y,z],i)=>{
    const g=new T.Group();scene.add(g);g.position.set(x,y,z);
    let next=points[i+1],prev=points[i-1];
    let dir=next?new T.Vector3(...next).sub(g.position):g.position.clone().sub(new T.Vector3(...prev));
    dir.y*=.64;g.lookAt(dir.add(g.position));
    const ring=add(g,hoop,lime),rim=add(g,hoopIn,aqua);
    const tab=new T.OctahedronGeometry(.32);
    for(let j=0;j<4;j++){
      let v=add(g,tab,metal);
      v.position.set(Math.cos(j*TAU/4)*4.35,Math.sin(j*TAU/4)*4.35,0);
      v.scale.z=2.7;
    }
    return {g,ring,rim};
  }));
  const beacon=new T.Group();scene.add(beacon);
  const beam=add(beacon,new T.CylinderGeometry(.19,.12,56,8),new T.MeshBasicMaterial({color:0xffcf58,transparent:true,opacity:.44,depthWrite:false}),28);
  const point=add(beacon,new T.OctahedronGeometry(.77),shiny,3);point.scale.y=1.42;
  glow(point,gold,5);
  const scan=add(scene,new T.RingGeometry(.978,1,128),new T.MeshBasicMaterial({color:0x9affff,transparent:true,depthWrite:false,side:T.DoubleSide}),0);
  scan.rotation.x=-Math.PI/2;scan.visible=false;
  const waves=[],rng=random(55);
  const geo=new T.OctahedronGeometry(.095);
  const pieces=new T.InstancedMesh(geo,shiny,160);pieces.frustumCulled=false;
  scene.add(pieces);let obj=new T.Object3D();
  function burst(p,n=22){
    for(let i=0;i<n;i++){
      let a=rng()*TAU,b=1+rng()*4;
      waves.push({x:p.x,y:p.y+1,z:p.z,vx:Math.cos(a)*b,vy:rng()*7,vz:Math.sin(a)*b,l:.44+rng()*.85});
    }
    if(waves.length>160)waves.splice(0,waves.length-160);
  }
  const shadowTex=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  const shadows=[1.94,1.24,1.06].map(size=>{
    let m=add(scene,shadowTex,new T.MeshBasicMaterial({transparent:true,map:halo,color:0x342436,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));
    m.scale.set(size,1,size*.83);
    return m;
  });
  function contacts(...objs){
    objs.forEach((o,i)=>{
      const p=o.position,y=Math.max(.14,height(p.x,p.z)),d=p.y-y;
      let sh=shadows[i];sh.visible=o.visible&&d<5;
      sh.position.set(p.x,y+.035,p.z);
      sh.material.opacity=(i===1?.38:.7)*(1-smooth(0,4.8,d));
      sh.rotation.set(Math.atan(height(p.x,p.z-.5)-height(p.x,p.z+.5)),0,Math.atan(height(p.x+.5,p.z)-height(p.x-.5,p.z)));
    });
  }
  function update(t,dt,state,cam,title=false){
    const {found,lit,route,gate,pin,scanLeft,magic}=state;
    orb.rotation.set(t*.027,t*.105,.42);
    globe.position.y=CORE.y+Math.sin(t*.54)*.62;
    radiant.material.opacity=.78+.14*Math.sin(t*.9);
    enamel.emissiveIntensity=.4+.27*Math.sin(t*.8)+lit.size*.08+magic*.85;
    const fade=.12+.88*smooth(25,41,globe.position.distanceTo(cam));
    for(const m of bands)m.opacity=fade;
    orbits.forEach((o,i)=>{o.rotation.y=t*.047*(i===0?-.55:1)+i*2.2;o.rotation.z=t*.088*(i%2?1:-1)+i*1.6+.36});
    stations.forEach(({g,rim,cube,line,light,outer},i)=>{
      const on=lit.has(i);
      cube.rotation.y=t*1.36;
      cube.position.y=line.position.y=1.66+.14*Math.sin(t*2.5+i);
      line.rotation.y=t*.73;
      line.rotation.z=t*1.7;
      cube.material=rim.material=line.material=outer.material=on?aqua:shiny;
      light.material.color.set(on?mint:gold);
      outer.scale.setScalar(1+.06*Math.sin(t*2));
      g.visible=g.position.distanceToSquared(cam)<44000;
    });
    for(let {i,x,y,z,root} of gems) {
      root.visible=!title&&!found.has(i)&&root.position.distanceToSquared(cam)<15876;
      if(!root.visible)continue;
      root.rotation.y=t*1.72+i;
      root.position.y=y+Math.sin(i+t*2.1)*.14;
    }
    courses.forEach((rings,k)=>rings.forEach(({g,ring,rim},i)=>{
      g.visible=!title&&(route<0?i===0:k===route&&i>=gate&&i<=gate+3);
      if(!g.visible)return;
      ring.material=route===k&&i===gate?amber:lime;
      rim.material=route===k&&i===gate?shiny:aqua;
      g.rotateZ(dt*.58);
      rim.scale.setScalar(.981+Math.sin(t*3.3)*.023);
    }));
    beacon.visible=!!pin&&!title;
    if(pin){beacon.position.set(pin.x,pin.y,pin.z);point.rotation.y=t*1.7;point.position.y=3+.37*Math.sin(t*2)}
    scan.visible=scanLeft>3.5;
    if(scan.visible){
      let a=(5-scanLeft)/1.5;scan.scale.setScalar(.5+a*73);scan.material.opacity=.88*(1-a);
    }
    let j=0;
    for(let i=waves.length-1;i>=0;i--){
      let w=waves[i];w.l-=dt;
      if(w.l<=0){waves.splice(i,1);continue}
      w.x+=w.vx*dt;w.y+=w.vy*dt;w.z+=w.vz*dt;w.vy-=9.8*dt;
      obj.position.set(w.x,w.y,w.z);obj.rotation.set(t*2+i,0,i+t*3);obj.scale.set(w.l,w.l*1.66,w.l);obj.updateMatrix();
      pieces.setMatrixAt(j++,obj.matrix);
    }
    pieces.count=j;pieces.instanceMatrix.needsUpdate=true;
  }
  return {update,gems,contacts,burst,scan};
}
