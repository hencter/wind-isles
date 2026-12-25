import * as T from 'three';
import {clamp, mix, random, smooth} from './world.js';

export const SPECIES = [
  {name:'雪耳兔',note:'住在天文台附近。它会把两只耳朵转向不同的方向，一只听脚步，一只听雪。'},
  {name:'橘尾狐',note:'常在草坡和麦田边散步。它很想认识你，又总要先往后退两步。'},
  {name:'樱羽雀',note:'在绯樱茶庭的花枝间穿梭。看见新朋友时，它会在半空停一会儿。'},
  {name:'潮纹龟',note:'喜欢灯塔南岸的浅海。背上那圈金纹，像退潮后留在沙滩上的细线。'}
];

const {sin,cos,atan2,hypot,abs,PI,min,max,exp}=Math;
const tau=PI*2;
const smoothAngle=(a,b,k)=>a+atan2(sin(b-a),cos(b-a))*k;
const ink=0x282039,cream=0xfff0d3;
const sides=[-1,1];

// The rest pose is authored in metres, facing +Z. All the features of each
// animal share a single skinned draw. Moving parts have rigid joint weights.
function sculpt(){
  const joints=[],index={},positions=[],normals=[],colors=[],skin=[],weights=[],faces=[];
  const transform=new T.Object3D(),nmat=new T.Matrix3(),v=new T.Vector3(),tint=new T.Color();
  const ball=new T.SphereGeometry(1,12,8),dot=new T.SphereGeometry(1,8,5);
  const round=new T.SphereGeometry(1,16,11);
  const point=new T.ConeGeometry(1,2,9);
  function joint(name,parent,x,y,z){
    index[name]=joints.length;
    joints.push({name,parent,origin:new T.Vector3(x,y,z)});
  }
  function place(geometry,parent,color,x,y,z,w,h,d,rx=0,ry=0,rz=0) {
    transform.position.set(x,y,z);
    transform.rotation.set(rx,ry,rz,'YXZ');
    transform.scale.set(w,h,d);
    transform.updateMatrix();
    nmat.getNormalMatrix(transform.matrix);
    const {position,normal}=geometry.attributes,base=positions.length/3,k=index[parent];
    tint.set(color);
    for(let i=0;i<position.count;i++) {
      v.fromBufferAttribute(position,i).applyMatrix4(transform.matrix);
      positions.push(v.x,v.y,v.z);
      v.fromBufferAttribute(normal,i).applyNormalMatrix(nmat);
      normals.push(v.x,v.y,v.z);
      const shade=.927+.073*v.y;
      colors.push(tint.r*shade,tint.g*shade,tint.b*shade);
      skin.push(k,0,0,0);weights.push(255,0,0,0);
    }
    for(const i of geometry.index.array)faces.push(base+i);
  }
  const oval=(...args)=>place(args[5]>.16&&args[6]>.12?round:ball,...args);
  const fleck=(...args)=>place(dot,...args);
  const spike=(...args)=>place(point,...args);
  function eyes(s,x,y,z,r,side=.34) {
    // Round corneas, honey-coloured reflected ground and paired catchlights.
    const b='eye'+s,a=s*side;
    joint(b,'head',s*x,y,z);
    oval(b,ink,s*x,y,z,r,r*1.19,r*.65,0,a);
    function shine(color,u,h,d,w,l) {
      fleck(b,color,s*x+r*(u*cos(a)+d*sin(a)),y+h*r,z+r*(d*cos(a)-u*sin(a)),w*r,l*r,.11*r,0,a);
    }
    shine(0xc8763c,0,-.585,.522,.495,.191);
    shine(0xffffff,-.31,.406,.589,.255,.26);
    shine(0xffefbb,.375,-.147,.612,.11,.11);
  }
  function finish() {
    const g=new T.BufferGeometry();
    g.setIndex(faces);
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.setAttribute('skinIndex',new T.Uint8BufferAttribute(skin,4));
    g.setAttribute('skinWeight',new T.Uint8BufferAttribute(weights,4,true));
    g.computeBoundingSphere();
    return material=>{
      const skin=new T.SkinnedMesh(g,material),bones={};
      for(const {name,parent,origin} of joints){
        const b=bones[name]=new T.Bone();
        b.name=name;
        b.position.copy(origin);
        if(parent)b.position.sub(joints[index[parent]].origin);
        (bones[parent]??skin).add(b);
      }
      skin.updateMatrixWorld();
      skin.bind(new T.Skeleton(joints.map(j=>bones[j.name])));
      skin.boundingSphere=g.boundingSphere.clone();
      skin.boundingSphere.radius*=1.62;
      skin.receiveShadow=true;
      return {skin,bones};
    };
  }
  joint('body',null,0,0,0);
  return {joint,oval,fleck,spike,eyes,finish};
}

function snowHare() {
  const {joint,oval,fleck,eyes,finish}=sculpt();
  const white=0xfffafa,blue=0xe0ebf7;
  joint('head','body',0,.527,.116);
  oval('body',blue,0,.315,-.055,.228,.302,.259,-.22);
  oval('body',white,0,.311,.046,.191,.261,.218);
  oval('body',white,0,.264,-.33,.105,.111,.106);
  oval('head',white,0,.608,.159,.272,.241,.223);
  for(const s of sides){
    const ear='ear'+s,fore='fore'+s,rear='rear'+s;
    joint(ear,'head',s*.098,.765,.129);
    oval(ear,white,s*.149,.941,.109,.077,.24,.067,-.104,0,-.247*s);
    oval(ear,0xffadac,s*.154,.959,.162,.043,.178,.022,-.116,0,-.247*s);
    oval(ear,0xffd4c2,s*.144,.916,.17,.031,.119,.019,-.116,0,-.247*s);
    joint(rear,'body',s*.142,.242,-.104);
    oval(rear,blue,s*.153,.209,-.116,.134,.18,.164);
    oval(rear,white,s*.179,.062,-.02,.107,.062,.163);
    joint(fore,'body',s*.102,.319,.137);
    oval(fore,white,s*.097,.179,.188,.082,.168,.076,-.22);
    oval(fore,white,s*.097,.061,.238,.078,.061,.101);
    eyes(s,.12,.619,.357,.043,.431);
    fleck('head',0xffaba7,s*.188,.558,.306,.044,.023,.021,0,s*.745);
    fleck('head',0xfff6eb,s*.037,.549,.376,.053,.043,.034);
    fleck('head',0xbf7771,s*.026,.525,.393,.027,.008,.009,0,0,.221*s);
  }
  fleck('head',0xce7770,0,.572,.41,.029,.021,.019);
  return finish();
}

function amberFox() {
  const {joint,oval,spike,fleck,eyes,finish}=sculpt();
  const copper=0xf0641f,orange=0xff862c,tip=0x592f35;
  oval('body',copper,0,.427,-.042,.211,.213,.411);
  oval('body',cream,0,.392,.194,.19,.212,.19);
  joint('tail','body',0,.377,-.342);
  oval('tail',copper,0,.446,-.59,.145,.16,.277,.36);
  oval('tail',orange,0,.565,-.775,.176,.185,.314,.58);
  oval('tail',cream,0,.706,-.956,.146,.141,.215,.72);
  spike('tail',cream,0,.808,-1.04,.138,.149,.128,-.778);
  joint('head','body',0,.577,.261);
  oval('head',orange,0,.704,.299,.289,.236,.231);
  for(const s of sides){
    const ear='ear'+s,fore='fore'+s,rear='rear'+s;
    joint(ear,'head',s*.15,.827,.294);
    spike(ear,tip,s*.181,.934,.254,.14,.162,.098,-.155,0,-s*.253);
    spike(ear,orange,s*.177,.909,.27,.145,.132,.103,-.14,0,-s*.253);
    spike(ear,0xffb49a,s*.181,.917,.312,.078,.091,.052,-.37,0,-s*.253);
    joint(fore,'body',s*.122,.436,.199);
    joint(rear,'body',s*.122,.413,-.252);
    for(const leg of [fore,rear]){
      const z=leg===fore?.214:-.245;
      oval(leg,copper,s*.128,.286,z,.086,.177,leg===fore?.079:.118);
      fleck(leg,tip,s*.13,.139,z,.067,.12,.07);
      fleck(leg,tip,s*.13,.059,z+.042,.072,.059,.098);
    }
    oval('head',cream,s*.155,.636,.384,.147,.081,.105,.21,s*.47,.343*s);
    spike('head',cream,s*.251,.637,.322,.059,.091,.069,.04,0,-s*1.09);
    eyes(s,.126,.727,.5,.042,.39);
    fleck('head',cream,s*.135,.808,.466,.049,.016,.018,.18,.47*s,.083*s);
  }
  oval('head',cream,0,.637,.478,.129,.087,.124,.316);
  fleck('head',tip,0,.67,.593,.043,.031,.032);
  fleck('head',ink,0,.607,.591,.036,.009,.007);
  return finish();
}

function cherryFinch() {
  const {joint,oval,spike,fleck,eyes,finish}=sculpt();
  const rose=0xe84468,pink=0xff8eaa;
  oval('body',rose,0,.095,-.016,.171,.171,.217,-.239);
  oval('body',0xffe8c9,0,.063,.067,.153,.152,.161);
  joint('head','body',0,.193,.084);
  oval('head',pink,0,.265,.105,.188,.174,.179);
  oval('head',rose,0,.415,.018,.038,.123,.044,-1.03);
  oval('head',0xffcc96,0,.416,.059,.035,.093,.038,-.62);
  spike('head',0xffa436,0,.237,.297,.051,.071,.041,PI/2);
  joint('tail','body',0,.095,-.171);
  for(const s of sides){
    const wing='wing'+s;
    oval('head',cream,s*.068,.236,.226,.105,.094,.058,0,s*.427);
    eyes(s,.085,.26,.278,.032,.5);
    fleck('head',rose,s*.133,.209,.251,.025,.012,.016,0,s*.68);
    joint(wing,'body',s*.118,.139,0);
    oval(wing,rose,s*.235,.137,-.022,.153,.045,.113,0,.05*s);
    for(let j=0;j<4;j++){
      const x=.298-.021*j,z=.068-.053*j;
      oval(wing,j<2?pink:0xfb7992,s*x,.132,z,.135,.037,.045,0,s*(.11+j*.159));
      fleck(wing,cream,s*(x+.092),.129,z-.007-j*.021,.055,.027,.036,0,s*(.11+j*.159));
    }
    oval('tail',rose,s*.047,.112,-.257,.051,.025,.163,.16,-.18*s);
    fleck('tail',cream,s*.069,.135,-.385,.042,.02,.069,.16,-.18*s);
    fleck('body',0xff9a2c,s*.052,-.082,-.037,.025,.025,.051,-.44);
  }
  return finish();
}

function tideTurtle() {
  const {joint,oval,spike,fleck,eyes,finish}=sculpt();
  const mint=0x63b690,gold=0xffcb66;
  oval('body',0xe9c67c,0,.006,0,.451,.166,.496);
  oval('body',0x28605a,0,.062,0,.466,.148,.508);
  oval('body',0xf2c556,0,.095,0,.462,.103,.504);
  oval('body',0x27675a,0,.115,0,.446,.258,.484);
  spike('body',mint,0,.007,-.521,.073,.126,.074,-PI/2);
  // Raised scutes follow the arc of the shell, with a narrow gold seam.
  for(let i=0;i<7;i++){
    const a=i*PI/3,x=i?.244*sin(a):0,z=i?.274*cos(a):0;
    const r=i?.158:.177,y=i?.307:.376;
    const rx=i?.367*cos(a):0,rz=i?-.436*sin(a):0;
    oval('body',gold,x,y,z,r,.039,r*1.071,rx,0,rz);
    oval('body',i%2?0x36887d:0x2e7469,x,y+.008,z,r*.91,.049,r*.98,rx,0,rz);
    fleck('body',0x6bc09e,x,y+.054,z,.045,.012,.052,rx,0,rz);
  }
  joint('head','body',0,.061,.333);
  oval('head',mint,0,.109,.481,.13,.12,.198,-.149);
  oval('head',mint,0,.163,.64,.186,.159,.197);
  oval('head',cream,0,.102,.683,.163,.097,.17);
  fleck('head',0x25464c,0,.118,.849,.075,.009,.009);
  for(const s of sides){
    const fore='fore'+s,rear='rear'+s;
    joint(fore,'body',s*.299,.07,.214);
    joint(rear,'body',s*.248,.054,-.275);
    oval(fore,mint,s*.496,.062,.234,.292,.065,.114,0,.193*s);
    oval(rear,mint,s*.367,.039,-.344,.172,.069,.109,0,.671*s);
    for(let j=0;j<3;j++)fleck(fore,0xc1da79,s*(.551+.071*j),.116-.008*j,.236-.025*j,.027,.011,.031);
    eyes(s,.126,.186,.769,.036,.667);
    fleck('head',0xd3ed9b,s*.059,.273,.762,.021,.026,.021);
    fleck('head',0x23484e,s*.036,.171,.827,.009,.009,.01);
  }
  return finish();
}

// Surveyed clearings in the fixed archipelago. The full travel radius has
// room for a hop without crossing a tree, a large rock or a station platform.
const refuges=[
  [[-156,-106],[-171,-112],[-153,-96],[-166,-121],[-188,-141],[-139,-128],[-194,-153],[-126,-154],[-162,-91]],
  [[-6,89],[8,99],[-7,109],[14,117],[-8,125],[-24,114],[-40,62],[-43,53],[-59,30],[-61,16],[17,141],[-40,139],[41,-52],[53,-44],[150,72]],
  [[129,203],[144,192],[121,199],[140,182],[106,179],[118,213],[154,200],[176,225]],
  [[139,121],[111,50],[197,106],[10,45],[23,38],[43,36],[60,97],[1,194],[86,146],[76,-6]]
];

function footprints(scene,height,capacity) {
  const g=new T.BufferGeometry(),n=14;
  const p=new T.BufferAttribute(new Float32Array(capacity*(n+1)*3),3).setUsage(T.DynamicDrawUsage);
  const c=new T.BufferAttribute(new Float32Array(capacity*(n+1)*4),4).setUsage(T.DynamicDrawUsage);
  const idx=[];
  for(let j=0;j<capacity;j++){
    const i=j*(n+1);
    for(let k=0;k<n;k++)idx.push(i,i+1+k,i+1+(k+1)%n);
  }
  g.setAttribute('position',p);g.setAttribute('color',c);g.setIndex(idx);
  const m=new T.Mesh(g,new T.MeshBasicMaterial({
    transparent:true,depthWrite:false,vertexColors:true,polygonOffset:true,polygonOffsetFactor:-1
  }));
  m.name='Wildlife / shadows';m.visible=false;m.frustumCulled=false;
  scene.add(m);
  let count=0;
  return {
    add(x,z,yaw,k,size,lift) {
      const at=count++*(n+1),w=size*[.437,.441,.29,.81][k],h=size*[.459,.766,.327,.92][k];
      function point(i,u,v,a) {
        const X=x+u*cos(yaw)+v*sin(yaw),Z=z+v*cos(yaw)-u*sin(yaw);
        p.setXYZ(at+i,X,k===3?.015:height(X,Z)+.033,Z);
        c.setXYZW(at+i,.017,.029,.056,a);
      }
      point(0,0,0,.47/(1+lift*2.35));
      for(let i=0;i<n;i++)point(i+1,w*sin(tau*i/n),h*cos(tau*i/n),0);
    },
    commit(){
      m.visible=count>0;g.setDrawRange(0,count*n*3);
      p.needsUpdate=c.needsUpdate=true;count=0;
    }
  };
}

function animateJoints(a,t,moving,hop,look,flinch) {
  const {bones:b,k,seed}=a;
  const wobble=sin(3.5*t+seed);
  const blink=(t+seed)%(3.34+.07*seed);
  const eye=1-.96*smooth(0,.069,blink)*(1-smooth(.094,.183,blink));
  const stride=sin(t*12.4+seed)*moving;
  b.head.rotation.set(-.039*wobble-.18*look+.062*(1-moving-look),.22*sin(t*1.59+seed)*(1-look),.087*sin(t*2.13+seed)+.157*look);
  if(k===0) {
    b.body.scale.y=1+.019*wobble-.106*moving+.122*hop;
    b.head.rotation.x-=.087*hop;
  } else if(k===1) {
    b.body.position.y=-.355*(1-cos(stride*.517));
    b.tail.rotation.set(.112*wobble+.28*look,.527*sin(2.65*t+seed)+.116*look*sin(5.6*t),0);
    b.head.rotation.x+=.16*moving*(1-look);
  } else if(k===2) {
    b.tail.rotation.x=.19*sin(t*6.1+seed);
    b.head.rotation.x+=.15-.16*look;
  } else {
    b.head.position.y=.061+.112*look+.026*wobble;
    b.head.rotation.x+=.046*sin(t*1.72);
  }
  for(const s of sides){
    b['eye'+s].scale.y=eye;
    if(k<=1) {
      const ear=b['ear'+s];
      const twitch=(t+seed+.44*s)%4.8;
      ear.rotation.set(-.08*sin(t*2+s)-.266*hop,.21*s*look,s*(.043*wobble+.178*sin(twitch*16)*max(0,1-3*twitch)));
      b['fore'+s].rotation.x=k===0?-.92*hop+.11*stride:s*stride*.517-.386*hop;
      b['rear'+s].rotation.x=k===0?.58*hop:-s*stride*.518+.381*hop;
    }else if(k===2){
      const beat=t*25.1+seed;
      b['wing'+s].rotation.z=s*(.145+.723*sin(beat)+.104*sin(beat*2-.94)+.159*flinch);
    }else{
      b['fore'+s].rotation.set(.166*wobble,s*.515*sin(t*2.25+seed),s*.166*cos(t*2.25+seed));
      b['rear'+s].rotation.y=s*.29*sin(t*2.7+.28);
    }
  }
}

export function createCritters(scene,land) {
  const models=[snowHare(),amberFox(),cherryFinch(),tideTurtle()];
  const rng=random(17807),actors=[],animals=[];
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.79});
  const ambient={value:.076};
  material.onBeforeCompile=shader=>{
    shader.uniforms.wildGlow=ambient;
    shader.fragmentShader='uniform float wildGlow;\n'+shader.fragmentShader
      .replace('#include <emissivemap_fragment>',`
        totalEmissiveRadiance += diffuseColor.rgb * wildGlow;
        totalEmissiveRadiance += vec3(.079,.097,.126) * pow(1.-max(0.,dot(normal,normalize(vViewPosition))),3.);
      `);
  };
  for(const [k,homes] of refuges.entries())for(const [x,z] of homes){
    const {skin,bones}=models[k](material);
    skin.name=SPECIES[k].name;
    skin.visible=false;
    scene.add(skin);
    const animal={x,y:k===3?0:land.height(x,z),z,k};
    animals.push(animal);
    const orientation=tau*rng();
    actors.push({
      k,x,z,seed:rng()*tau,angle:orientation,yaw:orientation,size:.96+.132*rng(),
      skin,bones,animal,look:0,jump:5,away:0,ready:true,seen:false
    });
  }
  const shadow=footprints(scene,land.height,animals.length);
  function update(time,dt,night,cam,pos){
    ambient.value=.073+.15*night;
    for(const a of actors){
      const {x,z,k,angle,seed,skin,animal}=a;
      const t=time+seed, ground=k<2;
      const distance=hypot(pos.x-animal.x,pos.y-animal.y,pos.z-animal.z);
      a.look=mix(a.look,1-smooth(3.8,6.6,distance),1-exp(-5*dt));
      if(distance>3.45)a.ready=true;
      if(a.ready&&distance<2.25&&a.jump>2.1) {
        a.away=atan2(animal.x-pos.x,animal.z-pos.z);
        a.jump=0;a.ready=false;
      }
      a.jump+=dt;
      const flinch=smooth(0,.414,a.jump)*(1-smooth(.94,1.91,a.jump));
      let direction=angle,offsetX=0,offsetZ=0,moving=0,hop=0,lift=0,bank=0,pitch=0;
      if(ground) {
        // A pair of hops or a short trot, then a pause to look around.
        const phase=(time/(k===0?3.37:4.18)+seed)%2,u=phase%1,sign=phase<1?1:-1;
        const run=clamp((u-.23)/.345);
        const reach=sign*(smooth(0,1,run)*2-1)*(k===0?.62:.88);
        moving=smooth(0,.123,run)*(1-smooth(.86,1,run));
        hop=max(k===0?abs(sin(run*tau)):0,sin(PI*clamp(a.jump/.534)));
        lift=hop*(k===0?.271:.202);
        offsetX=reach*sin(angle)+.494*flinch*sin(a.away);
        offsetZ=reach*cos(angle)+.494*flinch*cos(a.away);
        direction=angle+(sign<0?PI:0);
      }else{
        const w=k===2?.77:.318,phase=w*t+seed;
        const r=k===2?1.04:1.51;
        offsetX=r*sin(phase);offsetZ=.71*r*cos(phase);
        direction=atan2(cos(phase),-.71*sin(phase));
        if(k===2) {
          lift=1.172+.41*sin(phase*1.72)+.086*sin(t*7.21)+1.08*flinch;
          bank=.187*sin(phase+.3);
          pitch=.126*cos(1.72*phase);
        } else {
          lift=.024*sin(2.38*t)-.035*flinch;
          bank=.063*sin(t*1.42);pitch=.067*cos(phase*3);
        }
      }
      animal.x=x+offsetX;animal.z=z+offsetZ;
      const h=k===3?0:land.height(animal.x,animal.z);
      animal.y=h+lift;
      const d=hypot(animal.x-cam.position.x,animal.y-cam.position.y,animal.z-cam.position.z);
      skin.visible=d<52&&d>.68;
      if(!skin.visible) {a.seen=false;continue}
      const scale=a.size*smooth(.68,1.61,d)*(1-smooth(37,52,d));
      direction=smoothAngle(direction,atan2(pos.x-animal.x,pos.z-animal.z),a.look*(k===3?.62:1));
      if(ground)direction=smoothAngle(direction,a.away,flinch);
      a.yaw=smoothAngle(a.yaw,direction,a.seen?1-exp(-dt*(ground?6.9:4.8)):1);
      a.seen=true;
      if(ground) {
        const dx=(land.height(animal.x+.38,animal.z)-land.height(animal.x-.38,animal.z))/.76;
        const dz=(land.height(animal.x,animal.z+.38)-land.height(animal.x,animal.z-.38))/.76;
        pitch=-(dx*sin(a.yaw)+dz*cos(a.yaw))*(1-hop);
        bank=(dx*cos(a.yaw)-dz*sin(a.yaw))*(1-hop);
      }
      skin.position.set(animal.x,animal.y,animal.z);
      skin.scale.setScalar(scale);
      skin.rotation.set(pitch,a.yaw,bank,'YXZ');
      skin.castShadow=d<24&&k!==3;
      animateJoints(a,t,moving,hop,a.look,flinch);
      shadow.add(animal.x,animal.z,a.yaw,k,scale,lift);
    }
    shadow.commit();
  }
  return {update,animals};
}
