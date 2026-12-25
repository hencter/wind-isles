import * as THREE from 'three';

const {min,max,sin,cos,hypot,acos,atan2,PI} = Math;
const clamp = (v, lo=0, hi=1) => min(hi,max(lo,v));
const smooth = (a,b,s) => THREE.MathUtils.smoothstep(s,a,b);
const mix = (x,y,k) => x + k*(y-x);
const damp = (x,y,rate,dt) => mix(x,y,1-Math.exp(-rate*dt));
const blink = t => smooth(.0,.09,t)*(1-smooth(.12,.235,t));

// One draw per skinned character. The original enamel, glass, metal, lit
// screens and fur share the shader, with their response packed in TEXCOORD_0.
function finish() {
  const material = new THREE.MeshStandardMaterial({vertexColors:true});
  material.onBeforeCompile = shader => {
    const vary = 'varying vec2 vSurface;\n';
    shader.vertexShader = vary + shader.vertexShader.replace('#include <uv_vertex>', `
      #include <uv_vertex>
      vSurface = uv;
    `);
    shader.fragmentShader = vary + shader.fragmentShader
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = max(.28,vSurface.x);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurface.y > .5 ? .025 : vSurface.y * .96;')
      .replace('#include <emissivemap_fragment>', `
        float el = max(0.,vSurface.y - .5) * 3.8;
        float edge = pow(1. - max(0.,dot(normal,normalize(vViewPosition))), 3.);
        totalEmissiveRadiance += diffuseColor.rgb * (el + .044) +
          vec3(.095, .17, .22) * edge * (1. - .55*vSurface.x);
      `);
  };
  return material;
}

function place(scene,model,scale,material) {
  const pivot = new THREE.Group(), bones = {};
  pivot.add(model);
  scene.add(pivot);
  model.scale.setScalar(scale);
  model.traverse(obj => {
    if (obj.isBone) bones[obj.name] = obj;
    if (obj.isSkinnedMesh) {
      obj.material = material;
      obj.castShadow = obj.receiveShadow = true;
      obj.geometry.computeBoundingSphere();
      obj.boundingSphere = obj.geometry.boundingSphere.clone();
      obj.boundingSphere.radius *= 1.44;
    }
  });
  return {pivot,bones};
}

// Flared, tapered jets. Both coloured shells and the white-hot centre are
// actual sections of a revolved surface, so they read even from underneath.
function makeJets(pack) {
  const pos=[],rgba=[],indices=[];
  const rings = [
    [[0,.14,0xf0ffff,1],[.12,.13,0xbcffff,1],[.33,.079,0x63f6ff,.98],[1,.002,0x35aeff,0]],
    [[0,.155,0x72efff,.8],[.18,.21,0x4cdfff,.56],[.47,.133,0x00b5ff,.39],[1.14,.001,0x49faff,0]],
    [[0,.1,0xffffff,1],[.1,.119,0xffffff,.96],[.52,.016,0xcfffff,.8],[.73,.001,0x62efff,0]]
  ];
  const sides=14;
  for (const shell of rings) {
    for (let k=0; k<shell.length; ++k) {
      const [d,r,rgb,alpha]=shell[k], c=new THREE.Color(rgb);
      const start=pos.length/3;
      for (let i=0;i<sides;++i) {
        const a=2*PI*i/sides;
        pos.push(r*cos(a),-d,r*sin(a));
        rgba.push(c.r,c.g,c.b,alpha);
        if (k>0) {
          const p=start+i, q=start+(i+1)%sides;
          indices.push(p-sides,q-sides,p,q-sides,q,p);
        }
      }
    }
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  shape.setAttribute('color',new THREE.Float32BufferAttribute(rgba,4));
  shape.setIndex(indices);
  const mat = new THREE.MeshBasicMaterial({
    vertexColors:true, transparent:true, depthWrite:false, toneMapped:false,
    side:THREE.DoubleSide, forceSinglePass:true
  });
  return [-1,1].map(s => {
    const jet = new THREE.Mesh(shape,mat);
    jet.position.set(s*.539-.03,.40,-.736);
    jet.visible=false;
    pack.add(jet);
    return jet;
  });
}

function legRig(b,side) {
  const hip=b['Hip'+side], knee=b['Knee'+side], ankle=b['Ankle'+side];
  const u=knee.position, v=ankle.position, A=u.length(), B=v.length();
  const restA=atan2(u.z,-u.y), restB=atan2(v.z,-v.y);
  const homeZ=u.z+v.z, homeY=-u.y-v.y;
  // Solve a planted ankle from the distance to the hip. The boot cancels
  // both rotations except for the requested heel strike and toe-off angles.
  return (lift,reach,pitch,bodyY) => {
    const y=homeY+bodyY-lift, z=homeZ+reach;
    const d=clamp(hypot(y,z),.33,A+B-.0001);
    const direction=atan2(z,y);
    const a=acos(clamp((A*A + d*d - B*B)/(2*A*d),-1,1));
    const c=acos(clamp((B*B + d*d - A*A)/(2*B*d),-1,1));
    hip.rotation.x=restA-direction-a;
    knee.rotation.x=restB-direction+c-hip.rotation.x;
    ankle.rotation.x=pitch-hip.rotation.x-knee.rotation.x;
  };
}

function micaRig(b) {
  const jets=makeJets(b.Waist), legs=[legRig(b,'R'),legRig(b,'L')];
  let phase=0, run=0, soar=0, air=0, hello=0, touch=0, bank=0, fan=0, previousGround=true, bounce=0;
  return ({time:t=0,dt=0,speed=0,grounded=true,flying=false,vy=0,turn=0,wave=false,pet=false}) => {
    const pace=clamp(speed/8), boost=clamp(speed/17);
    const steps=min(4.8,1.55+speed*.39);
    if (grounded && !flying && speed>.12) phase=(phase+dt*PI*steps)%(PI*2);
    run=damp(run,grounded&&!flying?smooth(.08,1.55,speed):0,13,dt);
    soar=damp(soar,+flying,8,dt);
    air=damp(air,+(!grounded&&!flying),12,dt);
    hello=damp(hello,+wave,9,dt);
    touch=damp(touch,+pet*(1-pace),6,dt);
    bank=damp(bank,clamp(turn,-1,1),8,dt);
    if (grounded && !previousGround) bounce=.116*(1-soar);
    previousGround=grounded;
    bounce=damp(bounce,0,12,dt);
    const stride=cos(phase), breath=sin(t*2.4), sway=sin(t*1.62);
    const bodyY=run*(-.094-.057*cos(phase*2))-.074*touch-bounce;
    b.Body.position.y=bodyY;
    b.Waist.rotation.set(
      run*(.13+.125*pace) + soar*(.17+.37*boost) + air*.08 + touch*.415 + bounce + .009*breath,
      -.044 + stride*.105*run + .054*sway*(1-run) + bank*.095,
      -.046*run*sin(phase)-bank*(.06 + .18*soar + .085*pace)-.062*hello
    );
    b.Waist.position.y=1.217+.016*breath+.025*soar*sin(t*4);
    b.Head.rotation.set(
      -.058 + .036*breath - run*(.074+.046*pace) - soar*(.083+.173*boost) + .20*touch - .03*clamp(vy/5,-1,1),
      .11*sin(t*.94)*(1-run) + .092*hello - run*stride*.076 + .18*bank,
      .034*sin(t*1.87) + .1*hello - .09*touch
    ,'YXZ');
    b.Antenna.rotation.x=-.19+.03*sin(t*4.9)-.089*run*cos(phase*2)-.195*soar;
    b.Antenna.rotation.z=.154+.046*sin(t*3.3)+.118*bank;
    b.Look.position.x=.046*sin(t*.94)+.051*bank;
    b.Look.position.y=.031+.012*breath-.034*touch;
    const eyes=1-.926*max(blink(t%4.33-2.21),blink(t%10.8-6.99));
    b.EyeL.scale.y=eyes;
    b.EyeR.scale.y=eyes*(1-.88*hello*blink(t%2.78-.69));
    b.Smile.scale.set(1+hello*.25+touch*.16,1+.079*breath+hello*.23,1);
    fan=(fan+dt*(4+speed*1.75+18*soar))%(PI*2);
    b.Fan.rotation.z=fan;
    for (let i=0;i<2;++i) {
      const s=i*2-1, side=s>0?'L':'R', a=phase+i*PI;
      const foot=cos(a), swing=max(0,-sin(a));
      const idlePitch=-.011*breath;
      const stridePitch=.26*max(0,-foot)**3-.128*max(0,foot)**3;
      const clearance=max(.84*sin(stridePitch),-.49*sin(stridePitch))-.49*(1-cos(stridePitch));
      const jumpBend=clamp(vy/7,-1,1);
      legs[i](
        run*(clearance+.257*swing)+air*(.162+.078*s*jumpBend)+soar*(.422+.045*s+.026*sin(t*3+s)),
        run*foot*(.282+.113*pace)+air*(s*.23-.07)+soar*(-.357+.088*s),
        run*stridePitch+air*(.11-.156*s)+soar*(.39+.12*boost),
        bodyY
      );
      const wave=s===1?hello:0, stroke=run*foot;
      const shoulder=b['Shoulder'+side], elbow=b['Elbow'+side], wrist=b['Wrist'+side];
      const petArm=s<0?touch:0;
      shoulder.rotation.set(
        mix(-.162+idlePitch+stroke*.686+run*.399+soar*.34+air*.15,-.05,wave)-petArm*1.095,
        .044-s*.033+petArm*.29,
        s*mix(.234+.022*breath+run*.11+soar*.78+air*.72+.05*s*bank,1.67,wave)
      ,'ZXY');
      elbow.rotation.set(
        mix(-.306-.595*run-.208*stroke-.083*breath-.148*air,-.148,wave)-petArm*.196,0,
        s*mix(-.154-.037*breath-.036*run+.285*soar,1.17+.231*sin(t*10.45),wave)
      );
      wrist.rotation.set(
        -.064-.09*run*cos(a+.24)+petArm*.16*sin(t*7),
        s*mix(-.78-.1*run,-.023,wave),s*mix(-.08,.169+.339*sin(t*10.45-.53),wave)
      );
      const jet=jets[i];
      jet.visible=soar>.03;
      if (jet.visible) {
        jet.rotation.set(.43+.257*boost-.076*clamp(vy/5,-1,1),0,.135*s);
        const diameter=(.82+.14*boost+.082*sin(t*33+s))*soar;
        jet.scale.set(diameter,(1.44+1.39*boost+.206*sin(t*27+s))*soar,diameter);
      }
    }
  };
}

function kiteRig(b) {
  let rotate=0, wave=0, bank=0;
  return ({time:t=0,dt=0,turn=0,speed=0,pet=false,wave:hi=false}) => {
    const pace=clamp(speed/13);
    wave=damp(wave,+(pet||hi),8,dt);
    bank=damp(bank,clamp(turn,-1,1),6,dt);
    rotate=(rotate+dt*(31+pace*16))%(PI*2);
    b.Body.rotation.set(.038*sin(t*2.3)+pace*.198+.126*wave,.131*sin(t*1.84),.052*sin(t*2.94)-.216*bank);
    b.Body.position.y=.06*sin(t*3.1)+.097*wave;
    b.Eye.scale.y=1-.89*blink(t%3.89-1.73);
    b.Smile.scale.y=.94+.146*sin(t*3.64)+.325*wave;
    b.Antenna.rotation.z=.036+.112*sin(t*4.87)+bank*.169;
    b.Fan.rotation.z=rotate;
    for (let i=0;i<4;++i) b['Rotor'+i].rotation.y=rotate*(i%2?1:-1);
    b.ShoulderL.rotation.x=-.55+.207*sin(t*2.95)-.91*wave;
    b.ShoulderR.rotation.x=-.55-.207*sin(t*2.95);
    b.ElbowL.rotation.x=-1.358+.093*sin(t*3.97)+.381*wave*sin(t*10);
    b.ElbowR.rotation.x=-1.358-.093*sin(t*3.97);
  };
}

function mochiRig(model) {
  const mixer=new THREE.AnimationMixer(model);
  const play=name => mixer.clipAction(THREE.AnimationClip.findByName(model.animations,name)).play();
  const idle=play('Idle'), walk=play('Walk'), rub=play('Pet');
  rub.setLoop(THREE.LoopOnce,1);
  rub.clampWhenFinished=true;
  rub.paused=true;
  let moving=0, lastPet=false, elapsed=Infinity;
  return ({dt=0,catSpeed=0,pet=false}) => {
    if (pet&&!lastPet) {
      elapsed=0;
      rub.reset().play();
    }
    lastPet=pet;
    elapsed+=dt;
    moving=damp(moving,smooth(.04,.47,catSpeed),11,dt);
    const p=smooth(0,.125,elapsed)*(1-smooth(2.11,2.49,elapsed))*(1-moving);
    rub.weight=p;
    walk.weight=moving;
    walk.timeScale=clamp(catSpeed*1.95,.86,3.16);
    idle.weight=1-moving-p;
    mixer.update(dt);
  };
}

export async function createCast(scene,loadGLB) {
  const [hero,drone,cat]=await Promise.all(['mica','kite','mochi'].map(name=>loadGLB(name)));
  const material=finish();
  const robot=place(scene,hero,.42,material);
  const partner=place(scene,drone,.50,material);
  const kitten=place(scene,cat,.317,material);
  const pilot=micaRig(robot.bones), assist=kiteRig(partner.bones), companion=mochiRig(cat);
  return {
    mica:robot.pivot, kite:partner.pivot, mochi:kitten.pivot,
    animate(state) {
      pilot(state);
      assist(state);
      companion(state);
    }
  };
}
