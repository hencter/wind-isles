import * as T from 'three';

export const BELLS = [
  { x:-206, z:145, name:'潮汐琴塔', note:'摆渡人用十二支铜管记下潮汐。第十三声，是海鸥在学。' },
  { x:-36, z:-216, name:'断月回廊', note:'石匠把缺掉的半轮月亮留给了天空。今晚，风替它补上一小节。' },
  { x:204, z:-162, name:'鲸歌风洞', note:'小鲸第一次学唱歌时只会一个音。岛上的风至今还记得。' }
];

const { sin,cos,PI,hypot } = Math, TAU = 2*PI;
const V=(x,y,z)=>new T.Vector3(x,y,z), Y=V(0,1,0);
const polar=(a,y,r)=>[sin(a)*r,y,cos(a)*r];
const porcelain=0xfff6d9, stone=0xd6c8a7, slate=0x3e5e69, ink=0x21394a;
const gold=0xffc657, bronze=0xb97336, teal=0x17787c, mint=0x81debd, vermilion=0xdf573b;
const themes=[0xffd569,0x96edff,0x7bffca];
const facings=[1.87,0.236,-0.817];
const axis=(a,b)=>new T.Quaternion().setFromUnitVectors(Y,V(...b).sub(V(...a)).normalize());

// Paint directly on indexed geometry, so each monument has one static draw call.
function forge() {
  const p=[],n=[],rgb=[],idx=[];
  function piece(g,c,pos=[0,0,0],rot=[0,0,0],size=[1,1,1]) {
    const offset=p.length/3, color=new T.Color(c);
    const q=rot.isQuaternion?rot:new T.Quaternion().setFromEuler(new T.Euler(...rot));
    const m=new T.Matrix4().compose(V(...pos),q,V(...size)), nm=new T.Matrix3().getNormalMatrix(m);
    const v=V(), norm=V(), { position,normal }=g.attributes;
    for(let i=0;i<position.count;i++) {
      v.fromBufferAttribute(position,i).applyMatrix4(m);
      norm.fromBufferAttribute(normal,i).applyNormalMatrix(nm);
      const k=1+Math.min(0,norm.y)*0.197;
      p.push(v.x,v.y,v.z);
      n.push(norm.x,norm.y,norm.z);
      rgb.push(k*color.r,k*color.g,k*color.b);
    }
    const indices=g.index?.array;
    for(let i=0;i<(indices?.length??position.count);i++)idx.push(offset+(indices?indices[i]:i));
  }
  function pole(a,b,r,c,end=r,segments=10) {
    const center=V(...a).lerp(V(...b),0.5);
    piece(new T.CylinderGeometry(end,r,V(...a).distanceTo(V(...b)),segments),c,center.toArray(),axis(a,b));
  }
  function disk(x,y,z,r,h,c,end=r,count=16) {
    piece(new T.CylinderGeometry(end,r,h,count),c,[x,y,z]);
  }
  function ring(pos,r,w,c,rot=[PI/2,0,0],count=24) {
    piece(new T.TorusGeometry(r,w,5,count),c,pos,rot);
  }
  function stonework(pos,scale,c,angle=0) {
    piece(new T.DodecahedronGeometry(1,0),c,pos,[0.11*sin(angle),angle,0.13*cos(angle)],scale);
  }
  function slab(points,z,depth,c,bevel=0.036) {
    const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
    const g=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:bevel>0,
      bevelThickness:bevel,bevelSize:bevel,bevelSegments:1});
    piece(g,c,[0,0,z-depth/2]);
  }
  function finish() {
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(n,3));
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    g.setIndex(idx);
    return g;
  }
  return { piece,pole,disk,ring,stonework,slab,finish };
}

// Local origin at the top hinge. The cord, hollow metal sleeve and clapper move together.
function pendant(id, distant=false) {
  const f=forge();
  if(distant) {
    f.disk(0,-0.706,0,0.05,1.412,ink,0.05,4);
    f.disk(0,-2.58,0,0.336,2.937,id===1?porcelain:gold,0.298,6);
    f.disk(0,-4.037,0,0.412,0.23,teal,0.293,6);
    f.piece(new T.OctahedronGeometry(),mint,[0,-4.68,0],[0,0,0],[0.248,0.411,0.248]);
    return f.finish();
  }
  f.disk(0,-0.475,0,0.034,0.97,ink,0.034,7);
  f.disk(0,-0.841,0,0.101,0.31,bronze,0.077,8);
  f.disk(0,-1.115,0,0.341,0.323,porcelain,0.114,12);
  f.disk(0,-1.283,0,0.36,0.123,gold,0.356,12);
  f.disk(0,-1.425,0,0.299,0.194,teal,0.332,12);
  if(id===1) {
    f.disk(0,-2.522,0,0.31,2.103,porcelain,0.232,12);
    f.disk(0,-3.681,0,0.437,0.33,teal,0.285,12);
    for(let i=0;i<3;i++)f.disk(0,-1.742-i*0.268,0,0.28,0.094,gold,0.28,12);
  }else {
    f.disk(0,-2.676,0,0.249,2.387,gold,0.277,12);
    f.disk(0,-3.655,0,0.26,0.149,porcelain,0.26,12);
    if(id===2) {
      f.disk(0,-2.191,0,0.381,1.379,teal,0.241,10);
      f.disk(0,-2.981,0,0.263,0.319,mint,0.381,10);
      f.disk(0,-2.826,0,0.393,0.128,porcelain,0.398,10);
    }
  }
  f.disk(0,-3.928,0,0.36,0.217,bronze,0.255,12);
  f.disk(0,-4.07,0,0.393,0.126,gold,0.385,12);
  f.disk(0,-4.143,0,0.285,0.034,ink,0.285,12);
  f.disk(0,-4.36,0,0.037,0.482,ink,0.037,6);
  f.piece(new T.OctahedronGeometry(),mint,[0,-4.765,0],[0,0,0],[0.213,0.364,0.213]);
  return f.finish();
}

function tower(f) {
  // Three ceramic buttresses curve into a red umbrella roof. Twelve tuned pipes hang
  // from the gallery, each terminated by a little sea-glass weight.
  const roof=16.82;
  for(let i=0;i<3;i++) {
    const a=PI+i*TAU/3, [x,,z]=polar(a,0,5.21);
    const y=f.foot(x,z,1.39,14.82);
    f.pole([x,y,z],[x,4.59,z],1.08,teal,0.791,12);
    f.disk(x,4.626,z,0.914,0.396,gold);
    f.pole([x,4.743,z],polar(a,12.63,5.01),0.771,porcelain,0.519,12);
    f.pole(polar(a,12.62,5.01),polar(a,roof,3.16),0.519,porcelain,0.365,12);
    f.pole(polar(a,12.353,5.01),polar(a,12.83,4.92),0.668,teal);
    f.pole(polar(a,9.77,5.23),polar(a,roof,4.81),0.213,bronze,0.147);
    for(const sign of [-1,1]) {
      const edge=polar(a+sign*0.57,roof,4.79);
      f.pole(polar(a,11.584,5.01),edge,0.146,gold);
      f.pole(polar(a,13.138,4.866),edge,0.106,teal);
    }
    f.disk(x,12.65,z,0.737,0.111,gold);
    f.disk(x,3.13,z,0.939,0.163,bronze);
  }
  f.disk(0,16.86,0,5.13,0.326,teal,5.281,36);
  f.disk(0,17.073,0,5.497,0.223,gold,5.489,36);
  f.disk(0,17.67,0,5.59,1.096,vermilion,3.252,36);
  f.disk(0,18.88,0,3.25,1.382,vermilion,1.461,36);
  f.disk(0,20.482,0,1.493,1.863,vermilion,0.384,24);
  f.disk(0,19.61,0,1.57,0.223,gold,1.452,24);
  f.disk(0,21.441,0,0.561,0.248,gold,0.471,12);
  f.disk(0,22.331,0,0.099,2.44,bronze,0.074,8);
  for(let i=0;i<12;i++) {
    const a=i*TAU/12;
    f.pole(polar(a,17.153,5.64),polar(a,18.238,3.239),0.067,gold);
    f.pole(polar(a,18.238,3.239),polar(a,19.56,1.483),0.052,gold);
    const [x,,z]=polar(a,0,3.673);
    f.hang(x,16.73,z,6.69+1.43*cos(a*3)+0.52*cos(a*5),1.22);
  }
  f.ring([0,16.604,0],3.673,0.134,bronze);
  f.ring([0,16.601,0],4.614,0.064,porcelain);
  f.hang(0,16.58,0,10.78,2.15);
  // Wind vane in the shape of a flying fish.
  f.slab([[-1.64,22.801],[-0.34,23.57],[0.877,23.392],[2.109,22.815],[0.714,22.378],
    [-0.164,22.254]],0,0.14,teal);
  f.slab([[-1.297,22.821],[-2.791,23.633],[-2.32,22.82],[-2.791,22.071]],0,0.163,gold);
  f.pole([0.866,22.936,-0.169],[0.866,22.936,0.169],0.172,gold);
}

function crescent(f) {
  const arch=(a,r)=>[cos(a)*r-0.69,10.048+sin(a)*r];
  const span=0.211;
  // An interrupted stone vault. Some outer segments are missing their engraved face.
  for(let i=0;i<17;i++) {
    const a=0.504 + i*span, lo=a-span*0.454, hi=a+span*0.454;
    const r=7.087+0.183*cos(i*3.04), outer=9.06+0.32*cos(i*1.69);
    const shape=(inner,edge)=>[arch(lo,inner),arch(lo,edge),arch(hi,edge),arch(hi,inner)];
    f.slab(shape(r,outer),0,1.72,[stone,porcelain,0xe7d8b9,0xb2bba2][i%4],0.068);
    f.slab(shape(r-0.33,r-0.027),0,1.43,i%3?bronze:teal);
    if (i%4!==0) {
      const [x,y]=arch(a,7.931);
      f.pole([x,y,-1.026],[x,y,1.026],0.518,i%3?teal:slate,0.506,6);
      f.pole([x,y,-1.101],[x,y,1.101],0.273,gold,0.273,6);
    }
    if(i>0&&i<10) {
      const [x,y]=arch(a,r-0.266);
      f.hang(x,y,0,4.13+1.46*sin(a)+0.76*sin(4*a),0.984);
    }
    if(i%3===0){
      const [x,y]=arch(a,outer+0.03);
      f.stonework([x,y,0],[1.09,0.514,0.976],0x5e9368,i*0.431);
    }
  }
  for(const sign of [-1,1]) {
    f.piece(new T.TorusGeometry(6.378,0.079,5,44,3.495),gold,[-0.69,10.048,sign*0.59],[0,0,0.353]);
  }
  const west=f.foot(-6.57,0,1.69,7.8);
  f.pole([-6.57,west,0],[-6.31,4.85,0],1.32,slate,0.998);
  f.disk(-6.57,2.011,0,1.464,0.399,gold);
  f.stonework([-6.97,4.487,0],[1.961,1.334,1.327],stone,0.451);
  for(const [x,z,h] of [[-5.1,4.15,5.76],[5.32,-2.7,7.414],[5.497,2.121,3.649],[-4.195,-5.161,2.357]]) {
    const y=f.foot(x,z,1.079,h);
    f.pole([x,y,z],[x,h,z],0.818,stone,0.702,8);
    f.disk(x,h-0.612,z,0.81,0.142,teal);
    f.disk(x,h-0.366,z,0.791,0.232,gold);
    f.stonework([x+0.113,h+0.032,z-0.11],[0.867,0.469,0.747],0x5d9060,h);
    f.stonework([x-0.318,h+0.234,z+0.17],[0.619,0.41,0.585],0x94b748,h*2);
  }
  // Give the right-hand tip a separate, suspended counterweight.
  const [x,y]=arch(0.446,8.13);
  f.hang(x,y,0,5.371,1.612);
  f.ring([x,y-2.96,0],1.19,0.098,gold,[0,0,0]);
}

function whalebone(f) {
  const vertebrae=[];
  for(let i=0;i<5;i++) {
    const z=(i-2)*3.52;
    const r=4.848+1.128*sin(i*0.827), h=12.7+3.382*sin(i*0.887);
    vertebrae.push([0,h,z]);
    for(const side of [-1,1]) {
      const a=[side*r,f.foot(side*r,z,1.242,h*0.634),z];
      const b=[side*r*1.132,h*0.427,z-0.838];
      const c=[side*r*0.817,h*0.789,z-0.64];
      const d=[side*0.731,h*0.981,z];
      f.pole(a,b,0.786,porcelain,0.569,12);
      f.pole(b,c,0.569,porcelain,0.418,12);
      f.pole(c,d,0.418,porcelain,0.34,12);
      for(const [point,width] of [[b,0.709],[c,0.55]]) {
        f.piece(new T.IcosahedronGeometry(1,1),gold,point,[0,0,0],[width,width,width]);
      }
      const collar=k=>V(...a).lerp(V(...b),k).toArray();
      f.pole(a,collar(0.333),0.867,teal,0.779);
      f.pole(collar(0.333),collar(0.414),0.784,gold,0.764);
      const e=[side*r*0.483,h*0.871,z-0.22];
      f.hang(e[0],e[1],e[2],4.45+1.494*sin(i*1.146+side*0.61),1.07);
    }
    f.piece(new T.IcosahedronGeometry(1,1),teal,[0,h,z],[1.247,0.859,1.143]);
    f.disk(0,h+0.628,z,0.652,0.294,gold,0.538);
    if(i<4)f.pole([0,h+0.759,z],[0,h+2.54-0.257*i,z-0.75],0.438,vermilion,0.058);
    if(i>0)f.pole(vertebrae[i-1],vertebrae[i],0.297,bronze);
  }
  const [x,h,z]=vertebrae[4];
  f.slab([[-0.236,h+0.416],[-2.073,h+3.74],[-5.196,h+4.29],[-3.896,h+1.982]],z,0.237,teal,0.081);
  f.slab([[0.236,h+0.416],[2.073,h+3.74],[5.196,h+4.29],[3.896,h+1.982]],z,0.237,teal,0.081);
  f.pole([x,h+0.4,z],[-5.046,h+4.23,z],0.183,gold,0.066);
  f.pole([x,h+0.4,z],[5.046,h+4.23,z],0.183,gold,0.066);
  f.hang(0,vertebrae[2][1],0,8.891,1.75);
}

function resonance(parent, theme, terrain) {
  const signal = new T.MeshBasicMaterial({color:theme});
  // The inlay follows the actual surface, with a clear walking circle at its centre.
  const ground = forge();
  for(let i=0;i<12;i++) {
    const a=TAU*i/12;
    const pts=[];
    for(let j=0;j<=6;j++) {
      const [x,,z]=polar(a+0.072*j,0,2.31);
      pts.push(V(x,terrain(x,z)+0.094,z));
    }
    ground.piece(new T.TubeGeometry(new T.CatmullRomCurve3(pts),8,0.044,4),0xffffff);
    const [x,,z]=polar(a-0.046,0,2.31);
    ground.piece(new T.OctahedronGeometry(1),0xffffff,[x,terrain(x,z)+0.172,z],
      [0,a,0],[0.118,i%3===0?0.287:0.152,0.127]);
  }
  parent.add(new T.Mesh(ground.finish(), signal));
  const ripples=[];
  for(let i=0;i<3;i++) {
    const m = new T.Mesh(new T.TorusGeometry(1,0.011,4,64),new T.MeshBasicMaterial({
      color:i===1?0xfff1b6:theme, transparent:true, depthWrite:false
    }));
    m.rotation.x=PI/2;
    parent.add(m);
    ripples.push(m);
  }
  const motes=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial(),66);
  const dummy=new T.Object3D();
  for(let i=0;i<motes.count;i++)motes.setColorAt(i,new T.Color(i%2?theme:0xfff4cc));
  motes.instanceMatrix.setUsage(T.DynamicDrawUsage);
  motes.frustumCulled=false;
  parent.add(motes);
  return (time,age,night) => {
    const energy=Math.max(0,1-age/5.9);
    signal.color.setHex(theme).multiplyScalar(0.843+night*0.183+energy*1.01+0.137*sin(time*1.83));
    for(let i=0;i<3;i++) {
      const u=(age-0.281*i)/3.42;
      const m=ripples[i];
      m.visible=u>0&&u<1;
      if(!m.visible)continue;
      m.position.y=0.38+u*6.43;
      m.scale.setScalar(2.27+u*10.61);
      m.material.opacity=(1-u)**1.7;
    }
    motes.visible=energy>0;
    if(!motes.visible)return;
    for(let i=0;i<motes.count;i++) {
      const u=Math.max(0,Math.min(1,(age-(i%13)*0.119)/4.432));
      const a=i*2.396+3.59*sin(u*1.789);
      const r=2.3+(2.893+1.116*sin(i*2.49))*sin(u*PI*0.77);
      const size=(0.084+0.066*cos(i*1.626))*sin(PI*u);
      dummy.position.set(sin(a)*r,0.308+u*(17.36+4.09*cos(i*2.12)),cos(a)*r);
      dummy.scale.set(size,size*2.147,size);
      dummy.rotation.set(0.224*sin(a),u*12.72,0.151*cos(a));
      dummy.updateMatrix();
      motes.setMatrixAt(i,dummy.matrix);
    }
    motes.instanceMatrix.needsUpdate=true;
  };
}

export function createChimes(scene, land, colliders=[]) {
  const added=[];
  const metal=new T.MeshStandardMaterial({vertexColors:true,roughness:0.66,metalness:0.054});
  const chime=new T.MeshStandardMaterial({vertexColors:true,roughness:0.359,metalness:0.136});
  const temp=new T.Object3D(), tint=new T.Color();
  const sites=BELLS.map(({x,z,name},id)=>{
    const center=land.height(x,z), phi=facings[id], c=cos(phi), s=sin(phi);
    const world=(u,v)=>[x+c*u+s*v,z-s*u+c*v];
    const terrain=(u,v)=>land.height(...world(u,v))-center;
    const occupied=colliders.filter(col=>hypot(col.x-x,col.z-z)<14+col.r);
    const group=new T.Group();
    group.position.set(x,center,z);
    group.name=name;
    group.rotation.y=phi;
    scene.add(group);
    const f=forge(), pipes=[];
    f.hang=(u,y,v,len,size)=>pipes.push({u,y,v,len,size});
    f.foot=(u,v,r,h)=>{
      const [X,Z]=world(u,v), base=terrain(u,v);
      added.push({x:X,z:Z,r,h:Math.max(1.278,h-base)});
      f.disk(u,base+0.117,v,r,1.172,slate,r*0.89,10);
      f.disk(u,base+0.762,v,r*0.911,0.202,gold,r*0.889,10);
      f.disk(u,base+1.04,v,r*0.864,0.416,stone,r*0.773,10);
      const dir=Math.atan2(-u,-v);
      for(const a of [dir,dir+PI]) {
        const pt=(rr,y)=>[u+sin(a)*rr*r,base+y,v+cos(a)*rr*r];
        f.pole(pt(0.78,0.92),pt(0.943,0.92),0.345,teal,0.328,8);
        f.pole(pt(0.943,0.92),pt(0.997,0.92),0.246,gold,0.209,8);
        f.pole(pt(0.997,0.92),pt(1.031,0.92),0.138,themes[id],0.112,4);
      }
      for(let j=0;j<5;j++) {
        const a=j*TAU/5+u, Xr=u+cos(a)*r, Zr=v+sin(a)*r;
        if(hypot(Xr,Zr)<3.43)continue;
        const [xx,zz]=world(Xr,Zr);
        if(occupied.some(col=>hypot(xx-col.x,zz-col.z)<col.r+0.73))continue;
        f.stonework([Xr,terrain(Xr,Zr)+0.093,Zr],[0.581,0.367,0.639],
          [0x7b9b4a,0x59824c,0x96ac56,0xb5b395,0xa1a780][j],a);
      }
      return base+1.121;
    };
    [tower,crescent,whalebone][id](f);
    const shell=new T.Mesh(f.finish(),metal);
    shell.castShadow=shell.receiveShadow=true;
    const body=pendant(id), simple=pendant(id,true);
    const assembly=new T.InstancedMesh(body,chime,pipes.length);
    assembly.instanceMatrix.setUsage(T.DynamicDrawUsage);
    assembly.castShadow=assembly.receiveShadow=true;
    assembly.boundingSphere=new T.Sphere(V(0,11,0),16);
    group.add(shell,assembly);
    const effect=resonance(group,themes[id],terrain);
    let age=Infinity;
    return {
      play(){age=0},
      update(time,dt,night,cam) {
        age+=dt;
        const eye=cam?.position??cam;
        const range=eye?hypot(eye.x-x,eye.z-z):0;
        group.visible=range<296;
        if(!group.visible)return;
        assembly.geometry=range>94?simple:body;
        for(let i=0;i<pipes.length;i++) {
          const {u,y,v,len,size}=pipes[i];
          const t=time*(1.4+0.29*sin(i*2.1))+i*1.716;
          const lag=age-i*0.076;
          const amp=lag>0&&lag<6.2?Math.exp(-lag*0.655):0;
          const swing=amp?amp*sin(lag*(6.21-len*0.229)):0;
          temp.position.set(u,y,v);
          temp.rotation.set(0.043*sin(t)+0.351*swing,0,0.06*cos(0.71*t)+0.372*swing*(i%2?1:-1));
          temp.scale.set(size,len/5.11,size);
          temp.updateMatrix();
          assembly.setMatrixAt(i,temp.matrix);
          tint.setRGB(1+1.67*amp,1+1.503*amp,1+1.106*amp);
          assembly.setColorAt(i,tint);
        }
        assembly.instanceMatrix.needsUpdate=true;
        assembly.instanceColor.needsUpdate=true;
        effect(time,age,night);
      }
    };
  });
  function update(time,dt,night=0,cam) {
    for(const site of sites)site.update(time,dt,night,cam);
  }
  update(0,0);
  return { update, strike(i){sites[i]?.play()}, colliders:added };
}
