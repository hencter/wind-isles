import * as T from 'three';

export const SITES = [
  {x:-18,z:120,h:19,kind:'home',name:'栖风小屋',sub:'WINDWARD',note:'窗台上摆着三只杯子。最小的那只，到了晚上总会自己装满牛奶。'},
  {x:-51,z:24,h:15,kind:'mill',name:'麦浪风车',sub:'AMBER FIELDS',note:'转一圈是一封信。听说风大时，连对岸的人都能闻见面包出炉的香气。'},
  {x:42,z:-65,h:20,kind:'ruin',name:'星种之环',sub:'THE ORRERY',note:'星种的褶皱里藏着一片缩小的海。贴近它飞一圈，能听到很远以前的潮声。'},
  {x:165,z:54,h:12,kind:'light',name:'白帆灯塔',sub:'WHITE CAPE',note:'这座灯塔每晚多亮三分钟，等最后一只贪玩的海鸥回家。'},
  {x:-163,z:-112,h:50,kind:'dish',name:'听雪天文台',sub:'FROST PEAK',note:'昨夜收到一串有规律的脉冲。MICA 译出来的第一句话是「再睡五分钟」。'},
  {x:136,z:198,h:16,kind:'garden',name:'绯樱茶庭',sub:'PETAL GARDEN',note:'给小猫留一块松软的坐垫，给风留一个开着的窗。午后的茶就备齐了。'}
];
export const START = {x:3,z:91};
export const CORE = {x:42,z:-72,y:63};
export const LIMIT = 345;
export const HALF = 368;
export const N = HALF*2+1;
export const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export const mix=(a,b,t)=>a+(b-a)*t;
export const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function random(seed) {
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296};
}
const rand=random(41113);
const LUT=Float32Array.from({length:65536},rand);
export function noise(x,z){
  let i=Math.floor(x),j=Math.floor(z),fx=x-i,fz=z-j;
  fx*=fx*(3-2*fx); fz*=fz*(3-2*fz);
  const b=(i&255), e=(i+1)&255, a=(j&255)*256, c=((j+1)&255)*256;
  return mix(mix(LUT[b+a],LUT[e+a],fx),mix(LUT[b+c],LUT[e+c],fx),fz);
}
const masses=[
  // centre x/z, east-west and north-south radii, plateau height and shelf width
  [-17,113,81,69,21,.80],[-65,133,54,38,9,.66],[9,155,47,38,8,.59],
  [-47,44,54,76,14,.64],[-56,19,69,50,17,.67],[-103,45,34,36,25,.36],[-72,-13,40,31,10,.55],
  [47,-67,70,65,22,.61],[77,-104,47,47,28,.47],[14,-93,27,35,33,.56],[1,-41,38,23,7,.49],
  [162,61,55,66,13,.67],[185,17,33,53,6,.54],[135,87,36,34,5,.58],[202,74,40,26,8,.55],
  [-156,-115,82,72,49,.63],[-195,-146,64,57,69,.27],[-133,-161,32,49,60,.33],[-173,-55,41,46,21,.54],
  [-208,-77,56,43,31,.52],[-101,-93,48,37,13,.53],
  [138,196,72,65,17,.66],[175,224,47,36,23,.38],[113,232,39,46,10,.52],
  [-196,151,55,53,18,.41],[-172,169,39,31,12,.59],[-233,120,28,36,32,.46],
  [203,-149,52,76,24,.46],[239,-116,39,44,17,.47],[171,-193,54,39,19,.44],
  [-34,-223,61,44,15,.52],[-53,-242,35,38,34,.36],
  [-99,243,63,29,10,.51],[-145,256,32,31,14,.57],[10,282,43,29,12,.41],
  [32,16,19,18,4,.48],[74,53,17,20,4,.60],[67,140,19,14,4,.55],[-28,-119,16,20,5,.4],
  [-151,53,22,25,6,.50],[270,138,32,43,21,.39],[-264,11,33,38,15,.48],
  [111,-245,19,18,7,.49],[-257,-215,36,27,8,.5],[272,-22,22,22,6,.59]
];
const flats=[...SITES, {...START,h:24}, {x:-7,z:113,h:19}];
const paths=[
  [[-18,127],[-6,121],[1,106],[3,91],[-14,83],[-35,65],[-38,47],[-51,31]],
  [[-37,62],[-22,54],[-12,32],[-7,15]],
  [[-51,31],[-70,22],[-79,1],[-75,-25]],
  [[-6,121],[14,124],[27,134],[48,130]],
  [[42,-58],[38,-42],[49,-32],[73,-24]],
  [[165,61],[153,74],[135,75],[115,68]],
  [[-163,-105],[-145,-93],[-149,-74],[-163,-53]],
  [[136,205],[114,199],[103,183],[107,165],[103,151]]
];
const trails=paths.flatMap(pts=>pts.slice(1).map(([x,z],i)=>{
  let [a,b]=pts[i],u=x-a,v=z-b;return {a,b,u,v,inv:1/(u*u+v*v)}
}));
function trail(x,z){
  let m=28;
  for(const {a,b,u,v,inv} of trails) {
    if(Math.abs(x-a)>34 || Math.abs(z-b)>34)continue;
    let t=clamp(((x-a)*u+(z-b)*v)*inv),dx=x-a-u*t,dz=z-b-v*t;
    m=Math.min(m,dx*dx+dz*dz);
  }
  return Math.sqrt(m);
}
function land(x,z) {
  const X=x+(noise(x/32,z/32)-.5)*11+(noise(x/9,z/9)-.5)*2.6;
  const Z=z+(noise(z/28+2,x/28)-.5)*10+(noise(z/10,x/10)-.5)*2.4;
  let y=-12;
  for(let k=0;k<masses.length;k++){
    const m=masses[k];
    if(Math.abs(X-m[0])>m[2]*1.25 || Math.abs(Z-m[1])>m[3]*1.25)continue;
    const u=(X-m[0])/m[2],v=(Z-m[1])/m[3],r=Math.sqrt(u*u+v*v);
    const h=m[4]*(1-smooth(m[5]*.65,1.03,r)) - smooth(.9,1.25,r)*12;
    const f=Math.max(0,3.2-Math.abs(y-h));
    y=Math.max(h,y)+f*f*.078125;
  }
  if(y < -9) return y;
  y+=((noise(x/21,z/21)-.5)*4.7+(noise(x/7,z/7)-.5)*1.15+(noise(x/3,z/3)-.5)*.26)*(.36+smooth(0,9,y));
  for(let i=0;i<flats.length;i++){
    const a=flats[i];
    if(Math.abs(a.x-x)>24||Math.abs(a.z-z)>24)continue;
    y=mix(a.h,y,smooth(i>=6?5:10,23,Math.hypot(a.x-x,a.z-z)));
  }
  y-=smooth(87,69,z)*smooth(42,65,z)*(1-smooth(12,36,Math.abs(x-5)))*11;
  return y;
}
export function biome(x,z){
  if (z<-50&&x<-77)return 1;
  if (x>62&&z>135)return 2;
  if (x>95&&z>=-45&&z<135)return 3;
  if (x<0&&z>=-45&&z<65)return 4;
  if (x>10&&z<-18)return 5;
  return 0;
}
const palette = [
 ['#56a755','#9fc94e','#e9dc85'],['#569590','#8bb898','#e6ebc4'],
 ['#68af72','#c2d875','#f8c3ad'],['#5cbd75','#c0d458','#ffdd89'],
 ['#a4ba43','#d9cf50','#f6da67'],['#488e77','#82c48b','#c5df9b']
].map(a=>a.map(c=>new T.Color(c)));
const sand=new T.Color('#ffdf9d'),wet=new T.Color('#e9b984'),soil=new T.Color('#d8ac67'),
snow=new T.Color('#e8f6ff'),stone=new T.Color('#817f7a'),basalt=new T.Color('#515873');
export function createLand(scene) {
  const heights=new Float32Array(N*N),paths=new Uint8Array(N*N),colors=new Float32Array(N*N*3);
  const tex=new Uint8Array(N*N);
  for(let j=0,k=0;j<N;j++)for(let i=0;i<N;i++,k++){
    const x=i-HALF,z=j-HALF,y=land(x,z);
    heights[k]=y;
    tex[k]=clamp((y+12)/21)*255;
    if(y>-.5)paths[k]=Math.round((1-smooth(1.1,2.5,trail(x+noise(x*.2,z*.15)-.5,z)+noise(x,z)*.42))*255);
  }
  function sample(arr,x,z) {
    let a=clamp(x+HALF,0,N-1.01), b=clamp(z+HALF,0,N-1.01),i=a|0,j=b|0,k=j*N+i;
    return mix(mix(arr[k],arr[k+1],a-i),mix(arr[k+N],arr[k+N+1],a-i),b-j);
  }
  const height=(x,z)=>sample(heights,x,z);
  const path=(x,z)=>sample(paths,x,z)/255;
  const grade=(x,z)=>.5*Math.hypot(height(x+1,z)-height(x-1,z),height(x,z+1)-height(x,z-1));
  const color=new T.Color();
  for(let j=1;j<N-1;j++)for(let i=1;i<N-1;i++){
    const x=i-HALF,z=j-HALF,k=j*N+i,y=heights[k];
    if(y<-3)continue;
    let t=biome(x,z),g=grade(x,z),q= noise(x/14,z/14)*.75+ noise(x/5,z/5)*.25;
    let [a,b,c]=palette[t];
    color.copy(a).lerp(b,smooth(.12,.75,q)).lerp(c,smooth(.69,1,q)*.7);
    color.lerp(soil,paths[k]/255*.89);
    if(t===1)color.lerp(snow,smooth(30,42,y+q*7));
    color.lerp(basalt,smooth(.37,.94,g)).lerp(stone,smooth(.78,1.5,g)*(.5+.37*Math.sin(y*.66+q)));
    color.lerp(sand,1-smooth(1.1,2.6,y+q-.35)).lerp(wet,1-smooth(.22,.84,y));
    color.multiplyScalar(.88+noise(x/3,z/3)*.14+noise(x*2,z*2)*.055);
    color.toArray(colors,k*3);
  }
  const mat=new T.MeshLambertMaterial({vertexColors:true});
  mat.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 vGround;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvGround=position;');
    s.fragmentShader='varying vec3 vGround;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec2 coord=vGround.xz*vec2(6.,7.)+vGround.y*4.;
      float grain=fract(sin(dot(floor(coord),vec2(13.24,73.31)))*3455.);
      diffuseColor.rgb*=1.+.066*(grain-.5)*(1.-smoothstep(4.,32.,distance(vGround,cameraPosition)));
    `);
  };
  const tiles = new T.Group();
  scene.add(tiles);
  for(let j=0;j<N-1;j+=46)for(let i=0;i<N-1;i+=46){
    let pos=[],rgb=[],nor=[],idx=[];
    for(let v=0;v<=46;v++)for(let u=0;u<=46;u++){
      const k=(j+v)*N+i+u,y=heights[k],x=i+u-HALF,z=j+v-HALF;
      let nx=(heights[k-1]-heights[k+1])||0,nz=(heights[k-N]-heights[k+N])||0;
      const sc=1/Math.sqrt(4+nx*nx+nz*nz);
      nor.push(nx*sc,2*sc,nz*sc);
      pos.push(x,y,z);rgb.push(colors[k*3],colors[k*3+1],colors[k*3+2]);
      if(u===46||v===46||Math.max(y,heights[k+1],heights[k+N],heights[k+N+1])<-.7)continue;
      let a=v*47+u;
      idx.push(a,a+47,a+1,a+1,a+47,a+48);
    }
    if(!idx.length)continue;
    const g=new T.BufferGeometry();
    for (let [name,data] of [['position',pos],['color',rgb],['normal',nor]])g.setAttribute(name,new T.Float32BufferAttribute(data,3));
    g.setIndex(idx);
    let tile=new T.Mesh(g,mat);
    tile.receiveShadow=true;
    tiles.add(tile);
  }
  const depth=new T.DataTexture(tex,N,N,T.RedFormat);
  depth.minFilter=depth.magFilter=T.LinearFilter;depth.needsUpdate=true;
  return {height,grade,path,depth,colors,heights,tiles};
}
