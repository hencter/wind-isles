import * as T from 'three';

// Metres above grade, fronts face local +Z. Flowers and launch pads are walkable.
export const ITEMS = [
  {name:'营地帐篷',r:1.38,h:2.16},
  {name:'石圈篝火',r:.49,h:.63},
  {name:'提灯路牌',r:.19,h:2.69},
  {name:'野花丛',r:0,h:.79},
  {name:'蜜桃树',r:.29,h:4.43},
  {name:'弹跳台',r:0,h:.32}
];

const TAU = 2*Math.PI, {sin,cos} = Math;
const ivory = 0xffefd0, orange = 0xfb672d, teal = 0x177c79, navy = 0x254856;
const brass = 0xd79842, gold = 0xffc547, wood = 0xa3673d, bark = 0x78432f;
const ranges = [164,104,125,69,190,131];
const up = new T.Vector3(0,1,0);
const vec = a => new T.Vector3(...a);

// Flatten small details into vertex colours. Each model needs one opaque draw
// for the entire island, plus a second draw for the parts that emit light.
function model(build) {
  const solids = [], lights = [];
  const box = new T.BoxGeometry(), bud = new T.IcosahedronGeometry(1,0);
  const leaf = new T.IcosahedronGeometry(1,1);
  const obj = new T.Object3D(), p = new T.Vector3(), n = new T.Vector3();
  const normalMatrix = new T.Matrix3(), paint = new T.Color();
  function part(geo, color, at=[0,0,0], size=[1,1,1], rotation=[0,0,0], lit=false) {
    obj.position.set(...at);
    obj.scale.set(...size);
    if (rotation.isQuaternion) obj.quaternion.copy(rotation);
    else obj.rotation.set(...rotation,'YXZ');
    obj.updateMatrix();
    normalMatrix.getNormalMatrix(obj.matrix);
    const {position,normal} = geo.attributes;
    const indices = geo.index?.array;
    const dest = lit ? lights : solids;
    paint.set(color);
    for (let j=0; j<(indices?.length ?? position.count); j++) {
      const i = indices ? indices[j] : j;
      p.fromBufferAttribute(position,i).applyMatrix4(obj.matrix);
      n.fromBufferAttribute(normal,i).applyNormalMatrix(normalMatrix);
      const shade = lit ? 1 : (.76+.24*T.MathUtils.smoothstep(p.y,-.08,.66))
        * (1+.22*Math.min(0,n.y));
      dest.push(p.x,p.y,p.z,n.x,n.y,n.z,paint.r*shade,paint.g*shade,paint.b*shade);
    }
  }
  function mesh(data) {
    if (!data.length) return null;
    const vertices = new T.InterleavedBuffer(new Float32Array(data),9);
    const geo = new T.BufferGeometry();
    for (const [i,key] of ['position','normal','color'].entries())
      geo.setAttribute(key,new T.InterleavedBufferAttribute(vertices,3,i*3));
    geo.computeBoundingSphere();
    return geo;
  }
  function tube(a,b,r,c,top=r,sides=7,lit=false) {
    const v=vec(b).sub(vec(a)), mid=vec(a).addScaledVector(v,.5);
    const geo=new T.CylinderGeometry(top,r,v.length(),sides);
    const q=new T.Quaternion().setFromUnitVectors(up,v.normalize());
    part(geo,c,mid.toArray(),[1,1,1],q,lit);
  }
  function panel(points,depth,c,pos,rot,lit=false) {
    const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
    const geo=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false});
    part(geo,c,pos,[1,1,1],rot,lit);
  }
  function face(a,b,c,d,color) {
    const geo=new T.BufferGeometry();
    const vertices=[...a,...b,...c];
    if(d)vertices.push(...a,...c,...d);
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geo.computeVertexNormals();
    part(geo,color);
  }
  build({
    tube,panel,face,
    block:(at,size,c,rot,lit)=>part(box,c,at,size,rot,lit),
    ball:(at,size,c,rot,round=false)=>part(round?leaf:bud,c,at,size,rot),
    disc:(y,r,h,c,top=r,sides=24,lit=false)=>tube([0,y-h*.5,0],[0,y+h*.5,0],r,c,top,sides,lit)
  });
  return {body:mesh(solids),lit:mesh(lights)};
}

function tent({tube,ball,block,face,panel}) {
  // A tensioned, slightly sagging flysheet over three arched hoops.
  function rim(i,z,d=0) {
    const angle=i*TAU/40, bow=1-(z/1.34)**2;
    return [sin(angle)*(1.4-.046*bow+d), .085+cos(angle)*(2-.106*bow+d), z];
  }
  const seams=[-1.34,-1.21,-.97,-.46,0,.42,.97,1.21,1.34];
  const panels=[0xe14d26,ivory,orange,0xff7e33,0xff7e33,orange,ivory,0xe14d26];
  const door=[0,.036,-1.325];
  for (let i=-10;i<10;i++) {
    for (let j=0;j<seams.length-1;j++) {
      const a=seams[j], b=seams[j+1];
      face(rim(i,a),rim(i,b),rim(i+1,b),rim(i+1,a),
        (i===-10||i===9) ? navy : panels[j]);
    }
    for (const z of [-1.34,0,1.34])
      tube(rim(i,z,.011),rim(i+1,z,.011),.024,z===0?0xac472b:navy,.024,5);
    face(door,rim(i+1,-1.325),rim(i,-1.325),null,0xc14e2e);
    const inner=j=>[.72*rim(j,1.32)[0],.059+.74*(rim(j,1.32)[1]-.059),1.32];
    face(rim(i,1.32),inner(i),inner(i+1),rim(i+1,1.32),ivory);
    tube(inner(i),inner(i+1),.022,0xffa13c,.022,5);
  }
  block([0,.018,0],[2.75,.14,2.67],navy);
  tube([0,.96,-1.337],[0,.96,-1.303],.366,navy,.366,16);
  tube([0,.96,-1.347],[0,.96,-1.294],.312,0x7fc8cc,.312,16);
  block([0,.96,-1.318],[.032,.632,.067],navy);
  block([0,.96,-1.318],[.632,.032,.067],navy);
  block([0,.102,.43],[1.74,.035,2.3],0xf2aa52);
  for (let i=0;i<3;i++) block([0,.123,1.30+.091*i],[1.71,.008,.034],0xc56233);
  block([-.31,.171,-.16],[.97,.13,1.91],0x35847e);
  ball([-.31,.289,-.79],[.54,.13,.32],ivory,[0,.12,.04],true);
  tube([.53,.27,.24],[1.14,.27,.24],.184,0x77c6b4,.184,12);
  for (const x of [.63,1.03]) tube([x,.27,.24],[x+.047,.27,.24],.19,navy,.19,12);
  tube([-.615,1.535,1.37],[.615,1.535,1.37],.095,orange,.095,12);
  for (const x of [-.46,.38]) tube([x,1.535,1.37],[x+.078,1.535,1.37],.102,bark,.102,10);
  // A triangular woven mountain patch.
  panel([[-.195,0],[.195,0],[0,.238]],.017,teal,[0,1.68,1.325]);
  panel([[-.071,0],[.071,0],[0,.087]],.014,ivory,[0,1.812,1.344]);
  for (const side of [-1,1]) {
    block([side*1.39,.063,0],[.112,.17,2.73],navy);
    for (const z of [-1.34,1.34]) {
      const knot=rim(6*side,z), peg=[1.84*side,.073,z*1.17];
      tube(knot,peg,.013,ivory,.013,4);
      tube([1.77*side,-.16,z*1.17],[1.9*side,.202,z*1.17],.038,navy);
      ball([1.9*side,.202,z*1.17],[.077,.058,.077],gold);
      ball(knot,[.067,.067,.067],brass);
    }
  }
}

function camp({disc,ball,tube}) {
  disc(.042,.62,.154,0x4d3830,.565,15);
  disc(.128,.435,.032,0xd64a20,.409,13,true);
  for(let i=0;i<11;i++){
    const a=TAU*i/11;
    ball([.585*sin(a),.096,.585*cos(a)],
      [.226,.159+.045*cos(i*5),.17+.025*sin(i*4)],
      [0x858383,0xafa89b,0x7d8487,0x9c9694][i%4],[.22*cos(i),a,.1*i],true);
  }
  for(let i=0;i<6;i++){
    const a=TAU*i/6+.17;
    const pos=(r,h)=>[r*sin(a),h,r*cos(a)];
    tube(pos(.49,.216),pos(.105,.458),.098,bark,.068,8);
    tube(pos(.51,.204),pos(.484,.22),.079,0xf5b764,.079,8);
    tube(pos(.513,.202),pos(.508,.206),.038,wood,.037,7);
  }
}

function sign({tube,block,ball,panel}) {
  tube([0,-.25,0],[0,2.54,0],.118,wood,.087,8);
  for (const y of [.08,.26,2.07,2.45])
    tube([0,y-.057,0],[0,y+.057,0],y<1?.15:.104,navy,undefined,8);
  tube([0,2.51,0],[0,2.69,0],.148,teal,.019,8);
  block([.258,2.346,0],[1.19,.14,.124],wood);
  tube([.046,1.992,0],[.432,2.346,0],.049,bark,.049,6);
  for (const x of [-.26,.738]) block([x,2.346,0],[.091,.16,.152],brass);
  for (const [s,h,c] of [[1,1.39,teal],[-1,.982,orange]]) {
    const outline=[[-.41,-.157],[.475,-.157],[.657,0],[.475,.157],[-.41,.157]];
    const reflect=points=>points.map(([x,y])=>[x*s,y]);
    panel(reflect(outline),.092,bark,[0,h,.067]);
    panel(reflect(outline.map(([x,y])=>[x*.944,y*.83])),.021,c,[0,h,.159]);
    for (const offset of [.177,.318])
      panel(reflect([[0,-.084],[.071,-.084],[.155,0],[.071,.084],[0,.084],[.082,0]]),
        .008,ivory,[s*offset,h,.18]);
    for (const x of [-.308,.028]) ball([s*x,h,.186],[.028,.028,.017],gold);
  }
  const post=(a,b,r,c,top=r,lit=false)=>tube([.705,a,0],[.705,b,0],r,c,top,8,lit);
  post(2.073,2.31,.017,navy);
  post(2.1,2.15,.062,brass);
  post(1.978,2.11,.222,teal,.065);
  post(1.954,1.99,.226,navy);
  post(1.621,1.955,.131,0xffdb76,.157,true);
  post(1.573,1.629,.144,brass,.184);
  post(1.511,1.58,.075,navy,.136);
  for(let i=0;i<4;i++) {
    const a=TAU*(i+.5)/4;
    tube([.705+.14*sin(a),1.616,.14*cos(a)],[.705+.164*sin(a),1.959,.164*cos(a)],.014,navy);
  }
}

function flowers({ball,tube}) {
  for(let i=0;i<11;i++){
    const a=i*2.4,d=.154*Math.sqrt(i);
    const x=d*sin(a), z=d*cos(a), h=.674-.044*i+.074*sin(i*4.1);
    const px=x+.132*sin(a), pz=z+.112*cos(a);
    const s=(i<4?.094:.065)+.021*cos(i*5);
    const c=[0xffbe27,0xffecda,0xff7391,0xa494ff,0xfff8f1,0xffa237][i%6];
    tube([x,-.11,z],[px,h,pz],.019,0x529439,.012,5);
    for(let j=0;j<3;j++) {
      const r=a+2.2*j;
      ball([x+.093*sin(r),h*(.24+j*.128),z+.093*cos(r)],
        [.079,.027,.168],[0x7bb43a,0x509b43,0x98c342][j],[-.56,r,.05]);
    }
    for(let j=0;j<6;j++){
      const b=j*TAU/6+a;
      ball([px+sin(b)*s*.82,h-cos(b)*s*.36,pz+cos(b)*s*.8],
        [s*.62,s*.247,s],c,[-.35+.4*cos(b),b,.42*sin(b)]);
    }
    ball([px,h+.021,pz],[s*.596,s*.495,s*.596],i%6?0xffad19:0x984531);
  }
}

function peach({ball,tube,block,panel}) {
  const fork=[-.115,1.65,.041];
  tube([0,-.25,0],fork,.262,bark,.174,8);
  tube(fork,[.135,3.52,-.16],.18,wood,.091,8);
  for(let i=0;i<6;i++) {
    const a=i*2.4, x=sin(a),z=cos(a);
    tube([-.027,.44,0],[x*.49,-.042,z*.49],.137,bark,.068,6);
    const tip=[x*(.97+.22*cos(i)),2.68+.361*sin(i*3.5),z*.904];
    tube([-.1,1.52+.111*i,.04],tip,.111,wood,.06,7);
    const tint=[0xf69598,0xf7888b,0xfcb5b5,0xf88c9c,0xffb5a2,0xff9ca8][i];
    ball(tip,[.9,.76,.9],tint,[a,.09,a],true);
    ball([tip[0]+.233,tip[1]+.24,tip[2]+.1],[.738,.648,.712],0xffb1b1,[.3,a,.27],true);
    for (let j=0;j<2;j++) {
      const u=tip[0]+x*.56+cos(a)*(.47*j-.23), y=tip[1]-.49-.139*j, v=tip[2]+z*.58;
      ball([u,y,v],[.154,.175,.154],j?0xff814a:0xffba54,[0,a,.06],true);
      ball([u+.077,y+.162,v],[.134,.042,.068],0x74ad4d,[0,a,.45]);
    }
  }
  ball([-.27,3.32,-.104],[1.12,1.01,1.16],0xffa0a8,[0,.61,.25],true);
  ball([.46,3.4,.18],[.959,.853,1.05],0xffbfbe,[.02,.25,-.11],true);
  // A tiny nest box on the trunk.
  block([-.109,1.08,.305],[.43,.447,.334],0xe39643);
  panel([[-.215,0],[.215,0],[0,.209]],.332,0xffbc5c,[-.109,1.294,.139]);
  for(const s of [-1,1])
    block([-.109+s*.141,1.402,.316],[.445,.065,.462],teal,[0,0,-s*.703]);
  tube([-.109,1.145,.47],[-.109,1.145,.485],.095,0x472f2a,.095,12);
  tube([-.109,.974,.471],[-.109,.974,.615],.026,bark);
}

function pad({disc,block,panel}) {
  disc(.025,1.114,.15,navy,1.06,32);
  disc(.119,1.071,.089,ivory,1.011,32);
  disc(.167,.962,.074,teal,.968,32);
  disc(.201,.943,.063,0x74ffec,.936,32,true);
  disc(.245,.993,.073,navy,.955,32);
  disc(.283,.865,.043,orange,.829,32);
  disc(.307,.763,.024,0x235569,.741,32);
  for(let i=0;i<8;i++){
    const a=i*TAU/8;
    block([sin(a)*.974,.154,cos(a)*.974],[.24,.185,.16],orange,[0,a,0]);
    block([sin(a)*.91,.285,cos(a)*.91],[.161,.014,.062],ivory,[0,a,0]);
  }
  const arrow=[[-.427,-.055],[0,.169],[.427,-.055],[.427,.084],[0,.322],[-.427,.084]];
  for(const dz of [.291,-.074])
    panel(arrow,.007,0x8ffff6,[0,.319,dz],[-Math.PI/2,0,0],true);
}

function flameShape(){
  const shape=new T.SphereGeometry(1,7,6);
  const pos=shape.attributes.position, tint=new T.Color(), colors=[];
  for(let i=0;i<pos.count;i++){
    const y=(pos.getY(i)+1)*.5, r=(1.38-y*1.18);
    pos.setXYZ(i,pos.getX(i)*r+.32*sin(y*7),y,pos.getZ(i)*r+.39*y*y);
    tint.set(y<.3?0xfff3a0:y<.71?0xffac19:0xff4514);
    colors.push(tint.r,tint.g,tint.b);
  }
  shape.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  return shape;
}

// Local firelight on the stones, timber and brass. Store the directional
// falloff once per vertex so extra campfires never add scene-wide lights.
function warmth(geo,source,radius){
  const {position,normal}=geo.attributes;
  const uv=[], dir=new T.Vector3(), n=new T.Vector3();
  for(let i=0;i<position.count;i++){
    dir.fromBufferAttribute(position,i).negate().add(source);
    const falloff=1/(1+dir.lengthSq()/(radius*radius));
    const amount=(.09+.91*Math.max(0,n.fromBufferAttribute(normal,i).dot(dir.normalize())))*falloff;
    uv.push(.25+.5*amount,.5);
  }
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
}

export function createBuilding(scene) {
  const root=new T.Group(), ghost=new T.Group();
  root.name='Wind Isles / camp';
  scene.add(root);
  root.add(ghost);
  const surface=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const light=new T.MeshBasicMaterial({vertexColors:true});
  const pulse=light.clone();
  const models=[tent,camp,sign,flowers,peach,pad].map(model);
  warmth(models[1].body,new T.Vector3(0,.54,0),.49);
  warmth(models[2].body,new T.Vector3(.705,1.785,0),.43);
  const warm=surface.clone();
  const ramp=new T.DataTexture(new Uint8Array([0,0,0,255,255,255,255,255]),2,1);
  ramp.minFilter=ramp.magFilter=T.LinearFilter;
  ramp.needsUpdate=true;
  warm.emissiveMap=ramp;
  warm.emissive.set(0xff8124);
  warm.emissiveIntensity=.19;
  const max=80;
  function batch(geometry,material,capacity=max,shadow=false){
    const m=new T.InstancedMesh(geometry,material,capacity);
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    m.count=0;
    m.visible=false;
    m.castShadow=m.receiveShadow=shadow;
    root.add(m);
    return m;
  }
  function commit(m){
    m.visible=m.count>0;
    if(m.visible) {
      m.instanceMatrix.needsUpdate=true;
      m.computeBoundingSphere();
    }
  }
  const layers=models.map(({body,lit},k)=>[
    batch(body,k===1||k===2?warm:surface,max,true),
    ...(lit?[batch(lit,k===5?pulse:light)]:[])
  ]);
  const glass=new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.46,depthWrite:false,side:T.DoubleSide});
  const bad=new T.MeshBasicMaterial({color:0xff3d41,transparent:true,opacity:.45,depthWrite:false,side:T.DoubleSide});
  glass.forceSinglePass=bad.forceSinglePass=true;
  const ghosts=models.map(({body,lit})=>{
    const group=new T.Group();
    for(const g of [body,lit]) if(g) group.add(new T.Mesh(g,glass));
    ghost.add(group);
    return group;
  });
  ghost.visible=false;
  function preview(item,valid=true){
    ghost.visible=!!item;
    if(!item)return;
    ghost.position.set(item.x,item.y,item.z);
    ghost.rotation.y=item.angle;
    for(const [i,group] of ghosts.entries()){
      group.visible=i===item.k;
      if (group.visible) for(const part of group.children) part.material=valid?glass:bad;
    }
  }
  const flame=batch(flameShape(),light,max*7);
  const spark=batch(new T.IcosahedronGeometry(1,0),new T.MeshBasicMaterial({color:0xffc456}),max*9);
  const halo=batch(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{strength:{value:.3}},
    vertexShader:`
      varying vec2 vUv;
      void main(){
        vUv=uv;
        vec4 p=modelViewMatrix*instanceMatrix[3];
        p.xy+=position.xy*instanceMatrix[0][0];
        p.z+=.18;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec2 vUv;
      uniform float strength;
      void main(){
        float a=max(0.,1.-length(vUv-.5)*2.);
        gl_FragColor=vec4(1.,.51,.094,strength*a*a*a);
      }`
  }));
  const helper=new T.Object3D(), center=new T.Vector3(), lastCam=new T.Vector3();
  let placed=[], fires=[], cameraKnown=false;
  function sync(list){
    placed=list.slice(0,max).map(({k,x,y,z,angle})=>{
      const matrix=new T.Matrix4().makeRotationY(angle).setPosition(x,y,z);
      return {k,x,y,z,matrix};
    });
    rebuild(cameraKnown?lastCam:null);
  }
  function rebuild(cam){
    fires=[];
    for(const layer of layers) for(const mesh of layer) mesh.count=0;
    halo.count=0;
    for(const item of placed){
      const {x,y,z,k,matrix}=item;
      const range=ranges[k];
      const d2=cam?center.set(x,y,z).distanceToSquared(cam):0;
      if(d2>range*range)continue;
      for(const m of layers[k])m.setMatrixAt(m.count++,matrix);
      if(k===1)fires.push(item);
      if(k===1||k===2){
        if(k===1)center.set(x,y+.607,z);
        else center.set(.705,1.785,0).applyMatrix4(matrix);
        const diameter=k===1?2.46:1.43;
        helper.position.copy(center);
        helper.rotation.set(0,0,0);
        helper.scale.setScalar(diameter);
        helper.updateMatrix();
        halo.setMatrixAt(halo.count++,helper.matrix);
      }
    }
    commit(halo);
    for(const layer of layers) for(const mesh of layer)commit(mesh);
    fireMotion(0);
  }
  function fireMotion(t){
    flame.count=spark.count=0;
    for(const {x,y,z} of fires) {
      const offset=x*2.123+z*4.388;
      for(let i=0;i<7;i++){
        const a=i*TAU/6+offset, f=t*(5.8+i*.37)+a;
        const h=(i===6?.89:.556)+.121*sin(f)+.052*sin(2.4*f);
        const w=i===6?.186:.128+.024*cos(f);
        const r=i===6?0:.197;
        helper.position.set(x+r*sin(a),y+.235,z+r*cos(a));
        helper.scale.set(w,h,w);
        helper.rotation.set(.13*cos(f),a,.174*sin(f));
        helper.updateMatrix();
        flame.setMatrixAt(flame.count++,helper.matrix);
      }
      for(let i=0;i<9;i++){
        const k=offset+t*(.48+.09*(i%4))+i*.618;
        const u=k-Math.floor(k), a=i*2.4+offset+u*.728;
        const r=.22+.134*cos(i)+.189*u;
        const w=.022*(1-u*u);
        helper.position.set(x+r*sin(a)+.21*u*u,y+.5+1.37*u,z+r*cos(a));
        helper.scale.set(w,w*(1.76+cos(i)),w);
        helper.rotation.set(.16*sin(i),i,.27*cos(i));
        helper.updateMatrix();
        spark.setMatrixAt(spark.count++,helper.matrix);
      }
    }
    commit(flame);
    commit(spark);
  }
  function update(t,dt,night=0,cam){
    if(cam && (!cameraKnown||lastCam.distanceToSquared(cam)>9)){
      cameraKnown=true;
      lastCam.copy(cam);
      rebuild(lastCam);
    }
    if(fires.length)fireMotion(t);
    warm.emissiveIntensity=(.18+.39*night)*(1+.081*sin(t*8.51)+.048*sin(t*13));
    halo.material.uniforms.strength.value=(.34+.57*night)*(1+.064*sin(t*8.51));
    pulse.color.setScalar(.786+.214*sin(t*4.13));
  }
  return {sync,preview,update};
}
