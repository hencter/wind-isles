import * as T from 'three';
import {N,smooth,mix,noise,random} from './world.js';

const shNoise=`
uniform sampler2D field;
float n(vec2 p) {return texture2D(field, p/256.).r;}
float fbm(vec2 p) {
  float f=n(p)*.5;
  p=mat2(1.6,-1.2,1.2,1.6)*p;
  f+=.26*n(p);
  p=mat2(1.6,-1.2,1.2,1.6)*p;
  f+=.14*n(p);
  f+=.065*n(p*2.)+.035*n(p*4.);
  return f;
}
uniform float t,night,dusk,magic;
uniform vec3 horizon,solar;
`;
const skyFS=shNoise+`
varying vec3 vDir;
float cloud(vec2 q) {
  return fbm(q*1.08)+.12*n(q*5.5-.012*t);
}
void main(){
  vec3 d=normalize(vDir);
  float h=max(.0,d.y);
  vec3 top=mix(vec3(.009,.238,.69),vec3(.003,.008,.049),night);
  top=mix(top,vec3(.125,.14,.359),dusk*.8);
  vec3 sky=mix(horizon,top,smoothstep(.0,.75,pow(h,.6)));
  float halo=max(.0,dot(d,normalize(solar)));
  vec3 sunCol=mix(vec3(1.,.87,.52),vec3(.63,.83,1.),night);
  sky+=sunCol*pow(halo,14.)*.18+sunCol*pow(halo,350.)*.53;
  sky+=vec3(1.,.96,.72)*smoothstep(.99915,.99941,halo)*1.7;
  if(h>.005){
    vec2 u=d.xz/(h+.075);
    vec2 v=u*1.58+vec2(t*.014,0.);
    if(night>.01) {
      vec2 star=d.xz/(h+.75)*260.;
      vec2 id=floor(star);
      float pick=n(id+.5);
      float bright=1.-smoothstep(.0,.19,length(fract(star)-.5));
      sky+=vec3(1.,.97,.85)*bright*smoothstep(.977,.999,pick)*night*(.72+.28*sin(t*1.6+id.x))*smoothstep(.035,.3,h);
    }
    if(magic>.01){
      float wave=.43+sin(d.x*6.+d.z*4.+t*.22)*.14+sin(d.x*14.-t*.13)*.048;
      float lum=exp(-abs(h-wave)*8.)*smoothstep(wave-.08,wave+.02,h);
      vec3 aurora=mix(vec3(.01,.9,.63),vec3(.54,.16,1.),.5+.5*sin(d.x*6.+t*.36));
      sky+=aurora*magic*lum*(.17+.6*n(d.xz*178.+t*.21));
    }
    float f=cloud(v);
    float body=smoothstep(.566,.675,f)*.91+.09*smoothstep(.49,.65,f);
    float rim=cloud(v+.11);
    vec3 shade=mix(vec3(.52,.76,.946),vec3(.046,.061,.155),night);
    vec3 white=mix(vec3(1.09,1.06,.99),vec3(.14,.19,.35),night);
    white=mix(white,vec3(1.,.565,.37),dusk*.93);
    vec3 c=mix(white,shade,smoothstep(.52,.73,rim));
    c+=max(0.,f-rim)*white*.85;
    sky=mix(sky,c,body*smoothstep(.025,.18,h)*.97);
    sky+=vec3(1.,.89,.7)*.17*pow(halo,25.);
  }
  gl_FragColor=vec4(sky,1.);
  #include <colorspace_fragment>
}`;

const oceanFS=shNoise+`
uniform sampler2D heights;
varying vec3 vSea;
void main(){
  vec2 p=vSea.xz;
  vec3 eye=cameraPosition-vSea;
  float d=length(eye);
  float f=fbm(p*.084+t*.027);
  float ripple=n(p*vec2(.85,2.)+vec2(.19,.22)*t);
  float a=texture2D(heights,p/${N.toFixed(1)}+.5).r*21.-12.;
  float level=-a+(f-.5)*1.3;
  float shallows=smoothstep(.2,9.,level+f*2.);
  vec3 col=mix(vec3(.196,.876,.68),vec3(.013,.443,.636),shallows);
  col=mix(col,vec3(.019,.23,.512),smoothstep(7.,15.,level+f*4.));
  col*=.80+f*.42;
  float strip=sin((level*4.5+f*8.)-t*1.38);
  float foam=1.-smoothstep(.22,.74,level-.17*strip-(ripple-.5)*.28);
  foam+=.62*smoothstep(.94,.995,strip)*smoothstep(.4,.74,ripple)*(1.-smoothstep(1.,4.6,level));
  vec2 w=p*vec2(.4,1.35);
  float r=n(w+vec2(.24,-.4)*t)+n(w*.7+vec2(t*.33,0.));
  float crest=smoothstep(1.51,1.6,r);
  float spec=pow(max(0.,dot(reflect(normalize(-eye),normalize(vec3(.2*(f-.5),1.,.2*(r-1.)))),solar)),45.);
  float edge=pow(1.-max(.0,normalize(eye).y),4.);
  col=mix(col,horizon*.9,.35*edge);
  col=mix(col,vec3(.926,1.,.956),min(1.,foam+crest*(.56+.19*ripple)*(1.-smoothstep(40.,190.,d))));
  col=mix(col,col*vec3(.12,.16,.29),night);
  col*=vec3(1.,1.-.38*dusk,1.-.4*dusk);
  col+=vec3(1.,.92,.68)*spec*(.09+1.6*crest+.18*ripple)*(1.-.6*night);
  col=mix(col,horizon,smoothstep(125.,632.,d));
  gl_FragColor=vec4(col,1.);
  #include <colorspace_fragment>
}`;
export function createSky(scene,land){
  const field=new T.DataTexture(Uint8Array.from({length:256*256},(_,k)=>noise(k&255,k>>8)*255),256,256,T.RedFormat);
  field.wrapS=field.wrapT=T.RepeatWrapping;
  field.minFilter=field.magFilter=T.LinearFilter;
  field.needsUpdate=true;
  const horizon=new T.Color(), solar=new T.Vector3();
  const uni={field:{value:field},heights:{value:land.depth},night:{value:0},dusk:{value:0},t:{value:0},magic:{value:0},solar:{value:solar},horizon:{value:horizon}};
  const sky=new T.Mesh(new T.SphereGeometry(870,32,16),new T.ShaderMaterial({uniforms:uni,side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 vDir;
    void main(){
      vDir=position;
      gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);
      gl_Position.z=gl_Position.w;
    }`,fragmentShader:skyFS}));
  sky.renderOrder=20;sky.frustumCulled=false;
  const ocean=new T.Mesh(new T.PlaneGeometry(2050,2050,1,1).rotateX(-Math.PI/2),new T.ShaderMaterial({
    uniforms:uni,
    vertexShader:`varying vec3 vSea;
    void main(){
      vSea=position;
      gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
    }`,fragmentShader:oceanFS
  }));
  const sun=new T.DirectionalLight(0xfff1d0,2);
  sun.castShadow=true;
  sun.shadow.mapSize.set(2048,2048);
  Object.assign(sun.shadow.camera,{left:-39,right:39,top:39,bottom:-39,near:6,far:205});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias=.024;
  sun.shadow.bias=-.00016;
  sun.shadow.radius=2;
  const hemi=new T.HemisphereLight(0xd9ecff,0xead5be,1.8);
  scene.fog=new T.FogExp2(0xbee4f4,.0046);
  scene.add(sky,ocean,hemi,sun,sun.target);
  // Low mountain silhouettes sit beyond the playable archipelago.
  const rnd=random(341);
  const cliffs=new T.InstancedMesh(new T.DodecahedronGeometry(1,0),new T.MeshLambertMaterial({color:0x54769a}),145);
  const helper=new T.Object3D();
  for(let i=0;i<145;i++){
    const a=i*2.4, d=437+rnd()*136;
    helper.position.set(Math.cos(a)*d,-18,Math.sin(a)*d);
    helper.rotation.set(.12*rnd(),a,.32*rnd()-.16);
    helper.scale.set(25+36*rnd(),28+(rnd()**2)*100,32+24*rnd());
    helper.updateMatrix();cliffs.setMatrixAt(i,helper.matrix);
  }
  scene.add(cliffs);
  const tmp=new T.Color();
  function update(t,clock,focus,magic=0){
    const angle=(clock-6)*Math.PI/12;
    const h=Math.sin(angle);
    const night=1-smooth(-.25,.16,h),dusk=(1-smooth(.015,.41,Math.abs(h)))*.85;
    uni.t.value=t;uni.night.value=night;uni.dusk.value=dusk;uni.magic.value=magic;
    solar.set(-Math.cos(angle)*.95,.18+.89*Math.abs(h),.5-.79*Math.cos(angle+1.3)).normalize();
    // The main light stays high enough to retain the contact shadows at twilight.
    sun.position.copy(focus).addScaledVector(solar,106);
    sun.target.position.copy(focus);
    sun.color.set(0xffefd2).lerp(tmp.set(0xa2caff),night).lerp(tmp.set(0xffae73),dusk);
    sun.intensity=mix(2.12,.91,night)-dusk*.31;
    hemi.intensity=mix(1.94,.99,night);
    hemi.color.set(0xd2ebff).lerp(tmp.set(0x789efa),night).lerp(tmp.set(0xf4cdeb),dusk*.45);
    hemi.groundColor.set(0xfad5b9).lerp(tmp.set(0x9686c1),night);
    horizon.set(0xbbe3f2).lerp(tmp.set(0x344978),night).lerp(tmp.set(0xffb899),dusk);
    scene.fog.color.copy(horizon);scene.fog.density=.0039+night*.00075;
    return night;
  }
  return {sun,update};
}

