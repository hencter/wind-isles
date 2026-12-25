import * as T from 'three';
import {SITES,START,random,noise,biome,dist,clamp,smooth,N,HALF} from './world.js';
const pi=Math.PI;
const up=new T.Vector3(0,1,0),p=new T.Vector3(),q=new T.Vector3();
function blocked(x,z) {
  if(Math.abs(x-2)<7&&z>80&&z<100)return true;
  return SITES.some(s=>Math.abs(x-s.x)<13&&Math.abs(z-s.z)<14);
}
function shrubGeo(seed) {
  const g=new T.IcosahedronGeometry(1,1),a=g.attributes.position;
  for(let i=0;i<a.count;i++){
    const x=a.getX(i),y=a.getY(i),z=a.getZ(i);
    const s=1.+(noise(x*3+seed,z*2+y*3)-.5)*.28;
    a.setXYZ(i,x*s,y*s,z*s);
  }
  g.computeVertexNormals();
  let c=[];
  for(let i=0;i<a.count;i++){
    const f=.68+.32*smooth(-.85,.4,a.getY(i))+.09*a.getX(i);
    c.push(f,f,.96*f);
  }
  g.setAttribute('color',new T.Float32BufferAttribute(c,3));return g;
}
function frondGeo(){
  const g=new T.BufferGeometry(),a=[];
  for(let i=0;i<8;i++){
    let f=i/8,v=(i+1)/8;
    const point=(t,x)=>[x*(Math.sin(t*pi)*.135+.012),Math.sin(t*3.55)*.32-Math.abs(x)*.055,t];
    for(let dir of [-1,1])a.push(...point(f,0),...point(v,0),...point(v-.03,dir),...point(f,0),...point(v-.03,dir),...point(f-.025,dir));
  }
  g.setAttribute('position',new T.Float32BufferAttribute(a,3));g.computeVertexNormals();return g;
}
export function createFlora(scene,land){
  const {height,grade,path}=land;
  const rng=random(19081),r=(x,y)=>x+(y-x)*rng(),choose=a=>a[Math.floor(rng()*a.length)];
  const items={},geom={
    trunk:new T.CylinderGeometry(.72,1,1,7),
    leaf:shrubGeo(2),pine:new T.ConeGeometry(1,1,9,1),
    rock:new T.DodecahedronGeometry(1,0),bush:new T.IcosahedronGeometry(1,0),palm:frondGeo()
  };
  let tmp=new T.Object3D();
  let shadowData=[],colliders=[];
  function put(k,x,y,z,sx,sy,sz,c,rx=0,ry=0,rz=0,orient=null){
    tmp.position.set(x,y,z);tmp.scale.set(sx,sy,sz);
    if(orient)tmp.quaternion.copy(orient);else tmp.rotation.set(rx,ry,rz,'YXZ');
    tmp.updateMatrix();
    (items[k]??=[]).push([tmp.matrix.clone(),new T.Color(c).multiplyScalar(r(.89,1.075))]);
  }
  const qt=new T.Quaternion();
  function stick(x,y,z,b,h,d,w,col){
    const v=p.set(b-x,h-y,d-z);let len=v.length();
    qt.setFromUnitVectors(up,v.normalize());
    put('trunk',(x+b)/2,(y+h)/2,(z+d)/2,w,len,w,col,0,0,0,qt);
  }
  function tree(x,z,h,t){
    const y=height(x,z)-.19;
    const bark=choose([0x906039,0x885b42,0x84523f]);
    const ax=x+r(-.08,.08)*h,az=z+r(-.08,.08)*h, ay=y+h*.62;
    shadowData.push([x,y+.23,z,h*.48]);
    colliders.push({x,z,r:h*.05,h:h*.67});
    if(t===1||(t!==2&&t!==3&&rng()<.29)){
      let dark=choose([0x277363,0x256d67,0x34816a,0x488952]),slim=r(.126,.236);
      stick(x,y,z,x,y+h*.84,z,h*.035,bark);
      for(let j=0;j<4;j++){
        const w=h*slim*(1-j*.142);
        put('pine',x,y+h*(.4+j*.148),z,w,h*.385,w,dark,.03,j*1.8,.05);
        if(y>29)put('pine',x,y+h*(.455+j*.148),z,w*.8,h*.305,w*.8,0xe4f8ff,0,j*1.8,.05);
      }
    }else if(t===3){
      stick(x,y,z,ax,y+h*.85,az,.036*h,0xa56e3e);
      for(let j=0;j<12;j++)put('palm',ax,y+h*.85,az,h*.41,h*.39,h*r(.39,.62),j%2?0x4f9e53:0x8cb942,r(-.4,.36),j*2.4);
    }else{
      const hue=t===2?[0xf495a8,0xffc7cd,0xf9bacb,0xf7899f]:t===4?[0xec9d43,0xe0b739,0xb8bc36,0xe98639]:t===5?[0x46aa8d,0x63c09b,0x75b1a4,0x83c5a4]:choose([[0x54993d,0x739f32,0x9cc842,0x8cba39],[0x379466,0x429655,0x75b443,0x8cbd3d]]);
      stick(x,y,z,ax,ay,az,h*.053,bark);
      let a=r(0,pi);
      for(let k=0;k<5;k++,a+=2.4){
        let d=k===4?0:r(.14,.26)*h,b=ax+Math.cos(a)*d,c=az+Math.sin(a)*d,e=ay+(k===4?.21:r(-.055,.109))*h;
        stick(ax*.78+x*.22,ay-h*.21,az*.78+z*.22,b,e,c,h*.026,bark);
        let size=r(.2,.296)*h;
        put('leaf',b,e,c,size,size*.85,size,choose(hue),r(-.26,.26),a,r(-.26,.26));
        put('bush',b+size*.55,e+size*.38,c,size*.64,size*.57,size*.6,choose(hue),0,a,.25);
      }
    }
  }
  for(let i=0;i<5100;i++){
    let x=r(-292,292),z=r(-279,303),y=height(x,z),t=biome(x,z);
    if(y<1.9||blocked(x,z)||path(x,z)>.03||grade(x,z)>.64||noise(x*.056,z*.056)<.365)continue;
    if(z>62&&z<105&&x>-22&&x<32)continue;
    tree(x,z,r(3.7,t===1?12:8.35),t);
  }
  for(let [x,z,h] of [[-12,88,7.9],[13,86,6.5],[16,83,4.8],[-17,94,6.2],[9,102,5.9],[-1,118,4.8],[-11,100,4.8]])tree(x,z,h,0);
  for(let i=0;i<11900;i++){
    const x=r(-310,306),z=r(-297,308),y=height(x,z),g=grade(x,z);
    if(y<-.54||blocked(x,z)||path(x,z)>.32|| (z>78&&z<110&&Math.abs(x-3)<10))continue;
    if(y>2.1&&g<.59&&rng()<.68){
      let c=choose(biome(x,z)===2?[0xf998ab,0x65af67,0xc56082]:[0x639c38,0x5ca04e,0x7fae42,0x418855]);
      let s=r(.31,1.14);
      for(let n=0;n<3;n++)put('bush',x+r(-s,s),y+s*r(.08,.42),z+r(-s,s),s,s*.82,s,c,0,n,.2);
    }else{
      let s=y>2&&g<.46?r(.14,.69):r(.34,2.2);
      const c=choose(y>32?[0xa4acb8,0x798898,0xcbdde3]:y<2?[0x949394,0xb6a691,0x686872]:[0x868782,0x8e8273,0x757b77]);
      put('rock',x,y-.12,z,s*1.2,s*.91,s,c,r(-.24,.24),i,r(-.4,.4));
      shadowData.push([x,y,z,s*1.65]);
      if(s>1.21)colliders.push({x,z,r:s*.87,h:s*.74});
    }
  }
  for (let i=0;i<56;i++){
    const x=3+(rng()<.5?-1:1)*r(2.25,8.2),z=r(82,99),y=height(x,z);
    let s=r(.075,.42);
    put(i%3?'bush':'rock',x,y,z,s*1.3,s*.85,s,i%3?choose([0xa1c63e,0x66a347,0x83ac22]):0xb7aa8c,.1,i,.4);
  }
  let patches=[];
  for(let [key,all] of Object.entries(items)){
    const mat=new T.MeshLambertMaterial({vertexColors:key==='leaf',side:key==='palm'?T.DoubleSide:T.FrontSide});
    let buckets={};
    for(let it of all){
      let [x,,z]=it[0].elements.slice(12);
      let id=Math.floor(x/110)+','+Math.floor(z/110);
      (buckets[id]??=[]).push(it);
    }
    for(let b of Object.values(buckets)){
      const inst=new T.InstancedMesh(geom[key],mat,b.length);
      inst.castShadow=true;inst.receiveShadow=true;
      b.forEach(([m,c],i)=>{inst.setMatrixAt(i,m);inst.setColorAt(i,c)});
      inst.computeBoundingSphere();
      scene.add(inst);patches.push(inst);
    }
  }
  for(const s of SITES)shadowData.push([s.x,s.h,s.z,8.3]);
  // Bake broad penumbras across tile seams, even where the real-time shadow ends.
  const ao=new Float32Array(N*N).fill(1);
  for(const [x,y,z,r] of shadowData) {
    for(let i=Math.floor(x-r);i<=x+r;i++)for(let j=Math.floor(z-r);j<=z+r;j++){
      const k=(j+HALF)*N+i+HALF, d=((i-x)**2+(j-z)**2)/(r*r);
      if(d>=1)continue;
      ao[k]=Math.max(.28,ao[k]*(1-.55*(1-d)**2));
    }
  }
  for(let tile of land.tiles.children){
    const {position:v,color:c}=tile.geometry.attributes;
    for(let i=0;i<v.count;i++){
      let k=(v.getZ(i)+HALF)*N+v.getX(i)+HALF;
      const shade=ao[k]*(.86+.16*noise(v.getX(i)/32,v.getZ(i)/32));
      c.setXYZ(i,c.getX(i)*shade,c.getY(i)*shade,c.getZ(i)*(.16+.84*shade));
    }
  }
  const foliage=meadow(scene,land);
  return {colliders,update(t,cam,quality,night){
    for(const o of patches)o.visible=o.boundingSphere.distanceToPoint(cam)<(quality===0?126:214);
    foliage(t,cam,quality,night);
  }};
}

function meadow(scene,land){
  const {height,path,grade,colors}=land, cells=new Map(),clock={value:0},edge={value:30};
  const mat=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true});
  // Per-vertex tint provides soft occlusion at roots. Wind strength is tied to stem height.
  mat.onBeforeCompile=s=>{
    s.uniforms.clock=clock;s.uniforms.edge=edge;
    s.vertexShader='attribute float stem;uniform float clock,edge;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      vec3 transformed=position;
      float w=sin(clock*1.8+position.z*.68+position.x*.52)+.45*sin(clock*3.2+position.z*1.5);
      transformed.x+=w*.27*stem;
      transformed.z+=stem*.11*sin(clock+position.x);
      transformed.y-=stem*smoothstep(edge*.65,edge,distance(position,cameraPosition))*1.4;
    `);
  };
  function cell(i,j){
    let ar=[],colorsV=[],stem=[],rnd=random(856774+i*889+j*112861),col=new T.Color();
    function v(x,y,z,s,c,m){ar.push(x,y,z);stem.push(s);colorsV.push(c.r*m,c.g*m,c.b*m)}
    const blossom=[0xfff1ce,0xffbc32,0xfffdfe,0xff8952,0xf7fcff,0xffac14,0x9ad5ff,0xfffcee];
    const gold=new T.Color(0xffb619);
    for(let n=0;n<2450;n++){
      let x=(i+rnd())*12,z=(j+rnd())*12,y=height(x,z),p=path(x,z);
      if(y<1.95||y>36||p>rnd()*.92||grade(x,z)>.72)continue;
      let q=noise(x*.56,z*.56);
      let h=(.10+.25*rnd())*(.53+q)*(1-p);
      let f=biome(x,z);
      if(f===4)h*=1.37;
      if(blocked(x,z)&&Math.abs(x-3)>7)h*=.44;
      if(h<.044)continue;
      col.fromArray(colors,((Math.round(z)+HALF)*N+Math.round(x)+HALF)*3);
      let a=rnd()*pi,l=Math.cos(a)*.047,d=Math.sin(a)*.047,lean=rnd()*.26-.13;
      y-=.04;
      v(x-l,y,z-d,0,col,.64);v(x+l,y,z+d,0,col,.68);v(x+lean,y+h,z+.05,h,col,1.57);
      if(rnd()<.43){
        v(x-d,y,z+l,0,col,.67);v(x+d,y,z-l,0,col,.75);v(x-lean,y+h*.85,z-.07,h*.85,col,1.45);
      }
      if((q>.53&&rnd()<.117||rnd()<.009)&&h>.13){
        col.set(blossom[(Math.floor(noise(x*.25,z*.25)*22)+(rnd()<.76?0:1))%8]);
        y+=h; x+=lean;z+=.05;
        let size=.044+.058*rnd();
        for(let m=0;m<5;m++){
          let a=m*2*pi/5, b=a+.65,c=a+1.17;
          let dx=Math.cos(a)*size,dz=Math.sin(a)*size;
          v(x,y,z,h,col,.84);v(x+dx,y+size*.38,z+dz,h,col,1.3);v(x+Math.cos(b)*size*1.11,y+size*.59,z+Math.sin(b)*size*1.11,h,col,1.22);
          v(x,y,z,h,col,.94);v(x+Math.cos(b)*size*1.11,y+size*.59,z+Math.sin(b)*size*1.11,h,col,1.22);v(x+Math.cos(c)*size,y+size*.38,z+Math.sin(c)*size,h,col,1.3);
        }
        v(x-size*.43,y+size*.26,z+size*.24,h,gold,1.2);v(x+size*.43,y+size*.26,z+size*.24,h,gold,1.2);v(x,y+size*.45,z-size*.5,h,gold,1.2);
      }
    }
    let g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(ar,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colorsV,3));
    g.setAttribute('stem',new T.Float32BufferAttribute(stem,1));
    let mesh=new T.Mesh(g,mat);mesh.visible=ar.length>0; scene.add(mesh);
    return {mesh,x:i*12+6,z:j*12+6};
  }
  return (t,cam,quality,night=0)=>{
    clock.value=t;edge.value=quality===0?17:quality===1?26:34;
    mat.color.setRGB(1-.83*night,1-.76*night,1-.56*night);
    let x=Math.floor(cam.x/12),z=Math.floor(cam.z/12),n=quality===0?2:3;
    let missing=[];
    if(cam.y-land.height(cam.x,cam.z)<edge.value+8)
      for(let a=x-n;a<=x+n;a++)for(let b=z-n;b<=z+n;b++){
        let id=a+','+b,d=Math.hypot(cam.x-a*12-6,cam.z-b*12-6);
        if(!cells.has(id)&&d<edge.value+9)missing.push({a,b,id,d});
      }
    for(let {a,b,id} of missing.sort((a,b)=>a.d-b.d).slice(0,cells.size?2:9))cells.set(id,cell(a,b));
    for(let [k,c] of cells) {
      let d=Math.hypot(c.x-cam.x,c.z-cam.z);
      c.mesh.visible=d<edge.value+9&&c.mesh.geometry.attributes.position.count>0;
      if(d>edge.value+24){scene.remove(c.mesh);c.mesh.geometry.dispose();cells.delete(k)}
    }
  };
}
