import * as T from 'three';
import {biome, noise, random, smooth} from './world.js';

const {sin,cos,PI,atan2,hypot,abs,floor,min,max}=Math;
const TAU=2*PI;
const matrix=new T.Object3D();
function instance(mesh,i,x,y,z,size,yaw,pitch=0,roll=0) {
  matrix.position.set(x,y,z);
  matrix.scale.setScalar(size);
  matrix.rotation.set(pitch,yaw,roll,'YXZ');
  matrix.updateMatrix();
  mesh.setMatrixAt(i,matrix.matrix);
}
function commit(mesh,count) {
  mesh.visible=count>0;
  mesh.count=count;
  mesh.instanceMatrix.needsUpdate=true;
  if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
  const bend=mesh.geometry.attributes.bend;
  if(bend)bend.needsUpdate=true;
}

// Assemble small, faceted models in a single vertex-coloured buffer each.
function sculpt() {
  const pos=[],tints=[],wings=[],color=new T.Color();
  function tri(a,b,c,tint,wing=0) {
    color.set(tint);
    for(const v of [a,b,c]) {
      pos.push(...v);
      tints.push(color.r,color.g,color.b);
      wings.push(wing);
    }
  }
  function quad(a,b,c,d,tint,wing) {
    tri(a,b,c,tint,wing);tri(a,c,d,tint,wing);
  }
  function oval(x,y,z,w,h,l,tint) {
    // Longitudinal sections sweep from tail to nose.
    const ring=(a,b)=>[x+cos(a)*cos(b)*w,y+sin(a)*cos(b)*h,z+sin(b)*l];
    for(let j=0;j<4;j++)for(let k=0;k<7;k++){
      const a=k*TAU/7,b=(j-2)*PI/4,c=a+TAU/7,d=b+PI/4;
      if(j>0)tri(ring(a,b),ring(c,b),ring(c,d),tint);
      if(j<3)tri(ring(a,b),ring(c,d),ring(a,d),tint);
    }
  }
  function build() {
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('color',new T.Float32BufferAttribute(tints,3));
    if(wings.some(Boolean))g.setAttribute('wing',new T.Float32BufferAttribute(wings,1));
    g.computeVertexNormals();
    return g;
  }
  return {tri,quad,oval,build};
}

function batch(scene,g,count,name,material) {
  const mat=material??new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const obj=new T.InstancedMesh(g,mat,count);
  obj.name=name;
  obj.visible=false;
  obj.frustumCulled=false;
  obj.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(obj);
  return obj;
}

function winged(scene,g,count,name) {
  const mesh=batch(scene,g,count,name);
  const phase=new T.InstancedBufferAttribute(new Float32Array(2*count),2);
  g.setAttribute('bend',phase.setUsage(T.DynamicDrawUsage));
  mesh.material.onBeforeCompile=s=>{
    // Secondary feathers lag the shoulder. The insect uses a single hinge.
    s.vertexShader='attribute vec2 bend; attribute float wing;\n'+s.vertexShader
      .replace('#include <beginnormal_vertex>',`
        #include <beginnormal_vertex>
        float theta = sign(position.x)*step(.01,wing)*(bend.x + bend.y*wing);
        float a = cos(theta), b = sin(theta);
        mat2 turnWing = mat2(a,b,-b,a);
        objectNormal.xy = turnWing * objectNormal.xy;
      `)
      .replace('#include <begin_vertex>',`
        #include <begin_vertex>
        transformed.xy = turnWing * transformed.xy;
      `);
  };
  return mesh;
}

function gull() {
  const {tri,quad,oval,build}=sculpt();
  oval(0,0,.025,.109,.103,.313,0xfffefa);
  oval(0,.071,.261,.087,.093,.114,0xfffcf2);
  for(const side of [-1,1]){
    const p=(x,y,z)=>[x*side,y,z];
    oval(side*.074,.094,.295,.017,.018,.017,0x253347);
    tri(p(0,.05,.487),p(.041,.072,.336),p(0,.018,.329),0xff9228);
    tri(p(0,.05,.487),p(.041,.072,.336),p(0,.103,.341),0xffc745);
    // The swept wing has a low trailing edge, raised wrist and dark outer quills.
    const rib=[
      [.038,.035,-.181,.135],[.285,.145,-.174,.148],[.512,.178,-.134,.139],
      [.707,.137,-.128,.052],[.884,.067,-.168,-.042],[1.07,-.019,-.202,-.185]
    ];
    const tint=[0xfdfdf8,0xfefdf2,0xe2ecf5,0xc8dfec,0x445b7e];
    for(let j=0;j<rib.length-1;j++){
      const [x,y,z,f]=rib[j], [u,v,q,r]=rib[j+1];
      const a=p(x,y,z),b=p(u,v,q),c=p(u,v+.059*(1-u*.8),q*.38+r*.62),d=p(x,y+.059*(1-x*.8),z*.38+f*.62);
      // Apply the bend per vertex so the adjacent panels cannot separate.
      quad(a,b,c,d,tint[j],1);
      quad(d,c,p(u,v,r),p(x,y,f),j<4?0xfffdf4:0x657d99,1);
    }
    quad(p(0,-.028,-.146),p(.056,.01,-.198),p(.148,.058,-.48),p(0,.047,-.438),0xeef4ff);
  }
  const g=build(),w=g.attributes.wing,p=g.attributes.position;
  for(let k=0;k<w.count;k++)if(w.getX(k))w.setX(k,.02+.98*smooth(.24,1.06,abs(p.getX(k))));
  return g;
}

function seabirds(scene,land) {
  const rng=random(70523), flights=[];
  // Each loose group circles a separate thermal. Wing beats alternate with
  // longer glides, while climb, bank and heading follow the flight path.
  for(const [x,z,y,r,n,start] of [
    [-26,18,38,16,5,-.43],[34,44,14,12,4,1.78],[129,40,27,27,4,0],
    [115,159,29,30,4,1.1],[-140,-118,74,42,4,.77],[-153,125,29,41,3,1],
    [67,-103,48,48,4,.27],[177,-133,38,49,3,.33],[-42,-214,42,36,3,.26]
  ]){
    const spin=(x<0?1:-1)*min(.21,5.7/r);
    for(let j=0;j<n;j++){
      const offset=(j-(n-1)*.5)*3.78;
      const rx=r+offset,rz=.91*r+offset*.52,a=start-.127*abs(offset)+.09*rng();
      let altitude=y+(j%2?1.83:-1.14)+rng()*1.6;
      for(let k=0;k<72;k++){
        const angle=k*TAU/72;
        altitude=max(altitude,land.height(x+rx*cos(angle),z+rz*sin(angle))+9);
      }
      flights.push({x,z,altitude,rx,rz,a,spin,seed:rng()*TAU,size:.88+rng()*.31});
    }
  }
  const mesh=winged(scene,gull(),flights.length,'Gulls');
  const phase=mesh.geometry.attributes.bend;
  return (t,night,cam)=>{
    let count=0;
    for(const bird of flights){
      const {rx,rz,spin,seed}=bird;
      const a=t*spin+bird.a+.068*sin(t*.43+seed);
      const x=bird.x+rx*cos(a),z=bird.z+rz*sin(a);
      const y=bird.altitude+1.08*sin(a*2+seed)+.264*sin(t*1.09+seed);
      const d=hypot(x-cam.x,y-cam.y,z-cam.z);
      if(d>235||d<1.3)continue;
      const glide=smooth(-.1,.65,sin(t*.95+seed));
      const flutter=t*(10.8+.64*sin(seed))+seed;
      const size=bird.size*smooth(1.34,3.88,d)*(1-smooth(168,234,d));
      const yaw=atan2(-rx*sin(a)*spin,rz*cos(a)*spin);
      const pitch=-.109*spin*cos(2*a+seed)-.048*cos(t*1.09+seed);
      const bank=spin*.69+.089*sin(t*.97+seed);
      instance(mesh,count,x,y,z,size,yaw,pitch,bank);
      phase.setXY(count++,.106+.035*sin(t*2.75+seed)+.51*glide*sin(flutter),
        -.045+.167*glide*sin(flutter-1.4));
    }
    commit(mesh,count);
  };
}

function butterfly() {
  const {tri,oval,build}=sculpt();
  oval(0,0,.001,.0056,.006,.034,0x382448);
  for(const s of [-1,1]){
    const p=(x,y,z)=>[s*x,y,z];
    tri(p(0,.002,.025),p(.005,.003,.028),p(.019,.018,.051),0x2a2530);
    for(const outline of [
      [[.001,.016],[.037,.052],[.069,.061],[.089,.044],[.076,.008],[.04,-.01],[.002,-.01]],
      [[.003,-.009],[.043,-.007],[.064,-.021],[.057,-.045],[.031,-.057],[.014,-.038]]
    ]){
      const center=p(.029,.006,outline.length===7?.015:-.022);
      for(let j=0;j<outline.length;j++){
        const a=outline[j], b=outline[(j+1)%outline.length];
        const A=p(a[0],0,a[1]),B=p(b[0],0,b[1]);
        const edge=(v,k)=>v.map((x,i)=>x+(center[i]-x)*k);
        const C=edge(A,.131),D=edge(B,.131);
        tri(A,B,D,0x49385a,1);tri(A,D,C,0x503855,1);
        tri(C,D,center,j%2?0xfffbf3:0xf5efff,1);
      }
    }
  }
  return build();
}

function meadowLife(scene,land) {
  const wings=winged(scene,butterfly(),64,'Butterflies');
  const bend=wings.geometry.attributes.bend;
  const colors=[0xffaa39,0x50c9fc,0xfff4e3,0xf58091,0xffcb32];
  const tint=new T.Color();
  const petal=sculpt();
  const rim=[[0,0,-.48],[.33,.08,-.16],[.34,.14,.23],[.12,.22,.47],[0,.16,.35],[-.13,.14,.49],[-.32,.09,.19],[-.29,.05,-.18]];
  rim.forEach((a,i)=>petal.tri(a,rim[(i+1)%rim.length],[0,-.07,.02],i%2?0xffffff:0xffefec));
  const petals=batch(scene,petal.build(),121,'Petals');
  const glow=fireflies(scene,121);
  return (t,night,cam)=>{
    let n=0,p=0,f=0;
    // Stable world cells keep nearby animals in place when the player turns.
    // Geometry fades with distance before cells roll out of the active window.
    if(night<.91)for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){
      const X=floor(cam.x/7)+i,Z=floor(cam.z/7)+j;
      const seed=noise(X,Z)*TAU, a=seed+t*(.69+.28*cos(seed));
      const x=(X+.16+.68*noise(Z+62,X))*7+1.18*cos(a)+.52*sin(1.9*a);
      const z=(Z+.17+.66*noise(X+43,Z))*7+1.07*sin(a*1.13)+.43*cos(1.94*a);
      const ground=land.height(x,z);
      if(ground<1.14||ground>38)continue;
      const y=ground+.89+.324*sin(a*1.74)+.117*sin(5.1*a);
      const d=hypot(x-cam.x,y-cam.y,z-cam.z);
      if(d>19||d<1.24)continue;
      const scale=smooth(1.24,3.48,d)*(1-smooth(13,19,d))*(1-smooth(.44,.91,night))*smooth(1.14,2,ground);
      const yaw=atan2(-1.18*sin(a)+.988*cos(1.9*a),1.209*cos(a*1.13)-.834*sin(1.94*a));
      instance(wings,n,x,y,z,scale*(.94+.23*cos(seed)),yaw,.31*sin(a*1.97),.34*cos(a));
      bend.setXY(n,.68+.684*sin(t*(27+4*cos(seed))+seed*9),0);
      wings.setColorAt(n++,tint.set(colors[floor(seed*2)%colors.length]));
    }
    for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++){
      const X=floor(cam.x/3.7)+i,Z=floor(cam.z/3.7)+j;
      const seed=noise(X+87,Z+28),a=TAU*seed;
      const x=(X+noise(Z,X+94))*3.7,z=(Z+noise(X-43,Z))*3.7;
      const h=land.height(x,z),kind=biome(x,z);
      if(h<.56||abs(h-cam.y)>21)continue;
      const d=hypot(x-cam.x,h-cam.y,z-cam.z);
      if(d>17.5)continue;
      const amount=smooth(1.78,4.9,d)*(1-smooth(11,17.5,d))*smooth(.56,1.9,h);
      if(night>.11) {
        const pulse=.54+.39*sin(t*(1.63+seed)+10*a)+.07*sin(t*4);
        const fy=h+1.38+.65*cos(t*.698+a)+.22*sin(t*1.11+2*a);
        glow.position.setXYZ(f,x+.67*sin(t*.78+a),fy,z+.73*cos(t*.461+3*a));
        glow.power.setX(f++,amount*pulse*smooth(.11,.89,night));
      }
      if(seed>(kind===2?.98:h>34?.78:.46))continue;
      const u=(t*(.075+.06*seed)+noise(Z+67,X))%1;
      const k=amount*smooth(0,.16,u)*(1-smooth(.8,1,u))*(1-.58*night);
      const px=x+(u-.5)*3.53+.31*sin(t*1.36+a),pz=z+.61*cos(t*.72+a);
      const py=h+.31+(1-u)*4.8+.18*cos(t*1.79+a);
      const fade=smooth(1.8,3.3,hypot(px-cam.x,py-cam.y,pz-cam.z));
      if(fade<=0)continue;
      instance(petals,p,px,py,pz,(.042+.034*sin(a*.66))*k*fade,t*1.42+a,.95*sin(t*2.3+a),t*1.11+a);
      petals.setColorAt(p++,tint.set(kind===2?(seed<.65?0xffa1bf:0xffecf6):h>34?0xeefdff:seed<.2?0xffca57:0xfff6cc));
    }
    commit(wings,n);commit(petals,p);
    glow.commit(f);
  };
}

function fireflies(scene,count) {
  const g=new T.BufferGeometry();
  const position=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage);
  const power=new T.BufferAttribute(new Float32Array(count),1).setUsage(T.DynamicDrawUsage);
  g.setAttribute('position',position);g.setAttribute('power',power);
  const mat=new T.ShaderMaterial({
    blending:T.AdditiveBlending,transparent:true,depthWrite:false,
    vertexShader:`
      attribute float power;
      varying float gain;
      void main(){
        vec4 v=modelViewMatrix*vec4(position,1.);
        gain=power*smoothstep(1.2,3.0,-v.z);
        gl_Position=projectionMatrix*v;
        gl_PointSize=clamp(116.*projectionMatrix[1][1]/max(1.,-v.z),4.,54.);
      }`,
    fragmentShader:`
      varying float gain;
      void main(){
        float r=length(gl_PointCoord-.5);
        float lum=exp(-r*r*19.)*.38 + (1.-smoothstep(.023,.102,r))*1.29;
        gl_FragColor=vec4(1.,.91,.24,gain*lum);
        #include <colorspace_fragment>
      }`
  });
  const flies=new T.Points(g,mat);
  flies.name='Fireflies';
  flies.frustumCulled=false;flies.visible=false;
  scene.add(flies);
  return {position,power,commit(n){
    flies.visible=n>0;
    g.setDrawRange(0,n);
    position.needsUpdate=power.needsUpdate=true;
  }};
}

function sailboat() {
  const {tri,quad,oval,build}=sculpt();
  function line(a,b,width,col) {
    const p=new T.Vector3(...a),q=new T.Vector3(...b),axis=new T.Vector3().subVectors(q,p).normalize();
    const side=new T.Vector3().crossVectors(axis,new T.Vector3(1,0,0)).normalize();
    for(let i=0;i<3;i++){
      const offset=(v,j)=>v.clone().addScaledVector(side.clone().applyAxisAngle(axis,j*TAU/3),width).toArray();
      quad(offset(p,i),offset(p,i+1),offset(q,i+1),offset(q,i),col);
    }
  }
  // Tapered wooden hull, cream gunwale, marine stripe and teak deck.
  const stations=[[-2.22,.51,.23],[-1.44,.91,.06],[-.1,1,.0],[1.08,.79,.07],[1.88,.39,.186],[2.44,.015,.344]];
  for(const side of [-1,1]){
    let prior;
    for(const [z,w,lift] of stations) {
      const p=(width,y)=>[side*w*width,y+lift,z];
      const row=[p(.31,-.71),p(.87,.195),p(.93,.289),p(.984,.538),p(1,.632),p(0,.632)];
      if(prior) {
        const colors=[0x194359,0xf3ac32,0xfff3cf,0x924a29,0xd59250];
        for(let n=0;n<5;n++)quad(prior[n],row[n],row[n+1],prior[n+1],colors[n]);
      }else quad(row[0],row[4],row[5],p(0,-.71),0x264c58);
      prior=row;
    }
    // Narrow toe rails around the foredeck.
    line([side*.73,.716,1.08],[side*.357,.822,1.88],.031,0x925e35);
    line([side*.357,.822,1.88],[0,.98,2.426],.031,0x925e35);
  }
  line([0,.61,.21],[0,5.16,.21],.058,0x774527);
  line([0,5.04,.21],[0,.883,-2.165],.01,0x594537);
  line([0,5.04,.21],[0,1,2.41],.01,0x594537);
  oval(0,.774,-.787,.47,.212,.508,0xffdeb1);
  oval(0,.915,-.787,.375,.138,.455,0x196885);
  oval(0,5.161,.21,.085,.088,.085,0xffb023);
  tri([0,5.087,.2],[.14,4.963,-.756],[.04,4.793,.21],0xff5731);
  for(const jib of [false,true]) {
    // Two separately cambered triangular sails, each cut into coloured panels.
    const top=jib?4.258:4.757,foot=jib?1.02:1.132;
    const width=jib?1.824:-2.04;
    function cloth(v,u) {
      const s=(1-v)*u;
      return [s*(jib?.36:.51)+.263*(1-v)*sin(PI*u),foot+(top-foot)*v+.136*s,(jib?.241:.181)+width*s];
    }
    line([0,foot,.21],cloth(0,1),jib?.016:.039,0x83542d);
    line(cloth(0,1),[0,jib?.93:.84,jib?2.28:-1.99],.012,0x684634);
    for(let r=0;r<10;r++)for(let k=0;k<5;k++){
      const u=k*.2,v=r*.1;
      const color=r===0?0x178ba0:r===7||!jib&&r===8?0xff8a39:k%2?0xffecd0:0xfffbed;
      const a=cloth(v,u),b=cloth(v,u+.2),c=cloth(v+.1,u),d=cloth(v+.1,u+.2);
      tri(a,b,c,color);
      if(r<9)tri(b,d,c,color);
    }
  }
  return build();
}

function wake() {
  const p=[],rgba=[],indices=[];
  function vertex(x,z,a) {
    p.push(x,.032,z);
    rgba.push(.79,1,.99,a);
  }
  for(const side of [-1,1]){
    for(let j=0;j<=12;j++){
      const t=j/12,x=side*(.248+1.744*t+.8*sin(PI*t)),z=2.23-t*7.73;
      const a=(1-t)**2,w=side*(.096+.711*t);
      const i=p.length/3;
      vertex(x-w,z,0);vertex(x,z,.86*a);vertex(x+w,z,0);
      if(j>0)for(let k=i;k<i+2;k++)indices.push(k-3,k-2,k,k,k-2,k+1);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgba,4));
  g.setIndex(indices);
  return g;
}

function sailing(scene) {
  // Closed channels surveyed against the heightfield with 3.3 m hull clearance.
  const courses=[
    [[16,45],[34,43],[53,37],[65,22],[89,17],[99,26],[96,59],[88,81],[69,78],[48,57],[20,56]],
    [[142,-19],[136,-65],[130,-125],[151,-87],[183,-58],[221,-53],[230,-25],[213,-40],[184,-46],[157,-44]],
    [[45,201],[26,221],[-23,237],[-54,208],[-87,204],[-117,205],[-126,190],[-99,180],[-55,188],[-5,199]],
    [[-154,0],[-113,-25],[-134,2],[-183,29],[-187,70],[-208,78],[-230,64],[-222,15],[-214,-22],[-190,0]],
    [[-110,-231],[-131,-274],[-97,-285],[-54,-294],[28,-279],[65,-243],[48,-203],[6,-177],[-79,-175],[-99,-184]],
    [[201,139],[220,155],[233,203],[224,258],[196,279],[152,293],[200,303],[263,258],[268,208],[235,167],[224,135],[215,113],[191,125]]
  ].map(points=>new T.CatmullRomCurve3(points.map(([x,z])=>new T.Vector3(x,0,z)),true));
  const boats=batch(scene,sailboat(),courses.length,'Sloops');
  const foam=batch(scene,wake(),courses.length,'Keel wake',new T.MeshBasicMaterial({
    side:T.DoubleSide,forceSinglePass:true,transparent:true,depthWrite:false,vertexColors:true
  }));
  const p=new T.Vector3(),v=new T.Vector3();
  return (t,night,cam)=>{
    let n=0;
    for(let i=0;i<courses.length;i++){
      const loop=courses[i],u=(t*(1.38+.046*i)/loop.getLength()+i*.371)%1;
      loop.getPointAt(u,p);
      const d=cam.distanceTo(p);
      if(d>295)continue;
      loop.getPointAt((u+.001)%1,v).sub(p);
      const yaw=atan2(v.x,v.z);
      const phase=t*1.53+i*2.4;
      const scale=(1-smooth(228,294,d))*(.86+.19*sin(i*3.339));
      instance(boats,n,p.x,.064*sin(phase),p.z,scale,yaw,.041*cos(phase),-.093+.039*sin(phase*.701));
      instance(foam,n++,p.x,0,p.z,scale,yaw);
    }
    foam.material.opacity=1-.78*night;
    commit(boats,n);commit(foam,n);
  };
}

export function createLife(scene,land) {
  const birds=seabirds(scene,land),meadow=meadowLife(scene,land),boats=sailing(scene);
  return {update(time,dt,night,cam) {
    const p=cam.position;
    birds(time,night,p);
    meadow(time,night,p);
    boats(time,night,p);
  }};
}
