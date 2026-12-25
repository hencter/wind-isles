import * as T from 'three';

const { sin, cos, PI } = Math;
const TAU = 2 * PI;
const clamp = x => Math.max(0, Math.min(1, x));

// Each habitat has two resident species. Illustration colours are shared with the 3D fish.
export const FISH = [
  {
    name: '奶橘豆鲷', note: '睡觉时，伙伴们会排成一串橘子瓣。',
    habitat: '浅海 · 白昼', color: '#ff8a39', fin: '#ed5337', trim: '#fff8dc',
    size: [0.31, 0.188, 0.121], pattern: 'bars',
    body: 'M24 31Q37 12 62 16Q83 19 88 33Q83 46 60 48Q37 49 24 34Z',
    tail: 'M27 29Q10 16 5 21L8 32L5 43Q14 46 27 36Z',
    crest: 'M30 28Q38 6 55 9L66 19M36 42Q39 56 55 50L62 43',
    marks: 'M35 22Q41 32 35 42L42 45Q49 31 42 19ZM58 16Q66 31 57 48L64 47Q73 32 65 17Z'
  },
  {
    name: '纸鸢燕鱼', note: '一对长鳍随水飘荡，像断了线的纸鸢。',
    habitat: '浅海 · 白昼', color: '#fff1a7', fin: '#ffb22f', trim: '#215969',
    size: [0.29, 0.225, 0.074], pattern: 'kite',
    body: 'M25 30Q45 12 55 12L72 20L89 33L64 48Q54 56 43 43L25 35Z',
    tail: 'M28 30L10 17L14 34L8 46L29 35Z',
    crest: 'M35 24Q42 10 34 2Q56 4 65 21M34 40Q41 56 30 62Q53 60 64 44',
    marks: 'M41 19L54 13Q48 31 55 51L43 43Q39 30 41 19M66 18L73 21L69 45L61 50Z'
  },
  {
    name: '薄荷针梭', note: '浪尖上的薄荷绿细线，是它游过的笔迹。',
    habitat: '深海 · 白昼', color: '#51d4b4', fin: '#258d9c', trim: '#fff5a0',
    size: [0.452, 0.114, 0.095], pattern: 'line',
    body: 'M19 31Q43 19 70 23L95 31L77 36Q51 46 19 34Z',
    tail: 'M23 31L2 17L9 32L1 45L23 35Z',
    crest: 'M34 28L40 12L56 24M32 36L37 49L53 38',
    marks: 'M22 32Q55 26 71 30L70 32L22 34Z'
  },
  {
    name: '日轮鳐', note: '它把阳光藏在宽大的翅膀底下。',
    habitat: '深海 · 白昼', color: '#ffd05c', fin: '#f1862f', trim: '#fff6ca',
    size: [0.314, 0.118, 0.218], pattern: 'ray',
    body: 'M26 32Q42 19 40 3Q52 3 72 19Q82 21 88 32Q82 43 72 45Q52 61 40 61Q42 45 26 32Z',
    tail: 'M35 27Q24 36 4 25Q14 40 36 36Z',
    crest: 'M32 31Q32 11 40 3L58 26M32 33Q32 53 40 61L58 38',
    marks: 'M43 32Q58 14 75 32Q58 50 43 32M50 32Q58 40 67 32Q58 24 50 32'
  },
  {
    name: '桃灯泡泡鱼', note: '一打喷嚏，就会冒出一串粉红泡泡。',
    habitat: '浅海 · 夜晚', color: '#ff8ba6', fin: '#e45483', trim: '#fff0d5',
    size: [0.298, 0.256, 0.232], pattern: 'spots',
    body: 'M23 31Q27 8 55 8Q81 8 88 34Q82 56 55 56Q31 55 23 31',
    tail: 'M27 30Q6 16 7 31Q6 46 27 35Z',
    crest: 'M36 16L37 5L47 11L55 2L61 12L73 8L72 19M40 47L44 59L52 51L62 60L68 46',
    marks: 'M27 35Q49 39 86 35Q73 61 45 53Q34 50 27 35'
  },
  {
    name: '星砂蝶鱼', note: '每转一次弯，就抖落一小把星星。',
    habitat: '浅海 · 夜晚', color: '#8479df', fin: '#b7c9ff', trim: '#ffe8a1',
    size: [0.298, 0.219, 0.091], pattern: 'stars',
    body: 'M22 32Q50 -3 72 17L89 34L71 46Q48 58 22 32',
    tail: 'M28 32Q6 11 5 23L10 32L4 43Q9 53 28 32',
    crest: 'M28 29Q27 5 58 6L72 17M30 39Q34 57 63 53L76 43',
    marks: 'M47 18L50 26L57 29L50 32L47 41L44 32L36 29L44 26ZM63 34L65 38L69 40L65 41L63 45L62 41L58 40L62 38Z'
  },
  {
    name: '月钩鲭', note: '顺着水里的月影游，直到月亮下班。',
    habitat: '深海 · 夜晚', color: '#579cdd', fin: '#b4e8ff', trim: '#ebfcff',
    size: [0.431, 0.164, 0.129], pattern: 'crescent',
    body: 'M22 32Q49 5 78 23L92 33Q59 57 22 32',
    tail: 'M25 32Q12 25 6 7Q1 23 10 32Q1 41 6 56Q12 40 25 34Z',
    crest: 'M34 26Q39 20 35 8L59 20M31 37Q38 41 34 53L55 43',
    marks: 'M37 36Q66 42 91 32Q71 49 47 41ZM50 20Q42 29 55 32Q33 31 50 20'
  },
  {
    name: '流萤须鮟', note: '额前的小灯，专给迷路的虾米照路。',
    habitat: '深海 · 夜晚', color: '#9a76bd', fin: '#64dbd9', trim: '#ffe387',
    size: [0.337, 0.218, 0.183], pattern: 'glow',
    body: 'M23 33Q47 7 70 20Q81 23 86 36Q83 54 59 55Q34 52 23 33',
    tail: 'M26 30L10 16L5 25L9 32L6 43L11 49L26 36Z',
    crest: 'M32 32L29 15L58 22M40 43L32 55L51 51',
    marks: 'M47 45Q70 50 86 37Q83 57 56 54Z'
  }
];

function illustration(f, known) {
  const [body, fin, trim, eye] = known
    ? [f.color, f.fin, f.trim, '#183344'] : ['#55717b','#496670','#6e8990','#294955'];
  const spots = ['spots','stars','glow'].includes(f.pattern)
    ? [[32,31],[42,20],[57,16],[60,27],[48,39],[33,27]].map(([x,y],i) =>
        '<circle cx="' + x + '" cy="' + (f.pattern==='glow'?y+6:y) + '" r="' + (1+i%3*.68) + '" fill="' + trim + '"/>').join('') : '';
  const light = f.pattern === 'glow'
    ? '<path stroke="' + fin + '" stroke-width="2" d="M60 21 Q69 -4 83 10" fill="none"/><circle cx="84" cy="11" r="5" fill="' + trim + '"/>' : '';
  return '<svg viewBox="0 0 96 64" aria-hidden="true"><g stroke="none">' +
    '<path fill="' + fin + '" d="' + f.tail + ' ' + f.crest + '"/>' +
    '<path fill="' + body + '" d="' + f.body + '"/>' +
    '<path fill="' + trim + '" d="' + f.marks + '" fill-rule="evenodd"/>' +
    spots + light +
    '<path fill="' + fin + '" d="M61 34Q51 31 47 40Q54 43 61 34Z"/>' +
    '<circle cx="74" cy="29" r="4.6" fill="' + (known?'#fffbe9':trim) + '"/>' +
    '<circle cx="75" cy="29" r="3.2" fill="' + eye + '"/>' +
    '<circle cx="76" cy="28" r="1.2" fill="' + trim + '"/></g></svg>';
}

function html(counts = []) {
  const n = FISH.map((_, i) => Math.max(0,Math.floor(Number(counts?.[i])) || 0));
  return '<div class="stats"><span>已记录 ' + n.filter(Boolean).length + ' / ' + FISH.length +
    ' 种</span><span>累计钓获 ' + n.reduce((a,b)=>a+b,0) + ' 尾</span></div>' +
    '<p>在水面按 <b>G</b> 抛漂，指针进入亮色区时按 <b>E</b> 或点按收线。水深达到 5 米就是深海，早 6 点和晚 6 点各换一批鱼。</p>' +
    '<div class="wi-folio">' + FISH.map((f,i) =>
      '<article class="' + (n[i]?'known':'') + '">' + illustration(f, !!n[i]) +
      '<div><small>' + f.habitat + '</small><strong>' + f.name +
      '</strong><span>' + (n[i] ? '钓获 ' + n[i] + ' 尾' : '尚未记录') + '</span></div>' +
      (n[i] ? '<p>' + f.note + '</p>' : '') + '</article>'
    ).join('') + '</div>';
}

const css = `
.wi-folio{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:10px}
.wi-folio article{display:grid;grid-template-columns:35% 1fr;align-items:center;column-gap:15px;padding:11px 15px;background:#f7ffe905;border:1px solid #cee6dd2b;border-radius:15px}
.wi-folio article.known{background:linear-gradient(125deg,#43bfb222,#faefcf09);border-color:#95ebd952}
.wi-folio svg{width:100%;height:auto}
.wi-folio .known svg{filter:drop-shadow(0 4px 4px #0c2b3ea1)}
.wi-folio strong,.wi-folio small,.wi-folio span{display:block;line-height:1.6}
.wi-folio strong{font-size:16px;color:#d5e5e6}
.wi-folio .known strong{color:var(--gold)}
.wi-folio small{font-size:12px;color:#a6dcd7;letter-spacing:.07em}
.wi-folio span{font-size:12px;opacity:.85}
.wi-folio article p{grid-column:1/-1;font-size:12px;margin:5px 0 0;line-height:1.5}
#wi-fish{position:absolute;bottom:max(13%,91px);left:50%;transform:translateX(-50%);width:min(92%,370px);display:flex;gap:9px;align-items:center;pointer-events:none}
#wi-fish button{pointer-events:auto;background:linear-gradient(120deg,#15394bdf,#103744f5);color:var(--ivory);border:1px solid #fff7d796;box-shadow:0 4px 16px #14334f4c;backdrop-filter:blur(9px);border-radius:20px}
#wi-fish .reel{flex-direction:column;align-items:stretch;gap:11px;flex:1;padding:12px 19px 16px;min-width:0}
#wi-fish .reel>span{display:flex;gap:8px;align-items:center;justify-content:space-between;white-space:nowrap}
#wi-fish small{display:flex;flex-direction:column;font-size:11px;gap:1px;text-align:left;color:#bfe7e7}
#wi-fish strong{font-size:15px;letter-spacing:.03em}
#wi-fish .reel kbd{margin-left:4px}
#wi-fish .reel .rail{display:block;height:7px;position:relative;border-radius:10px;background:#587586}
#wi-fish .rail i{position:absolute;left:var(--from);width:var(--span);top:-2px;height:11px;border-radius:7px;background:#64e1ca;box-shadow:inset 0 0 0 1px #dff9ea9e}
#wi-fish .rail b{position:absolute;left:var(--x);top:50%;width:15px;height:15px;border-radius:3px;transform:translate(-50%,-50%) rotate(45deg);background:var(--gold);border:2px solid var(--ivory);box-shadow:0 2px 5px #11273499}
#wi-fish .stop{height:61px;width:54px;flex-direction:column;gap:4px;font-size:12px;border-radius:15px}
#wi-fish[data-phase=bite] .reel{background:linear-gradient(120deg,#146b74ee,#11444fee);border-color:#a6fff3;box-shadow:0 0 0 3px #72ebe766,0 7px 30px #17626d66}
#wi-fish[data-phase=bite] .rail i{background:#8fffea;box-shadow:0 0 10px #56ffe8}
#wi-fish[data-phase=bite] strong,#wi-fish[data-phase=caught] strong{color:var(--gold)}
#wi-fish[data-phase=caught] .reel{border-color:var(--gold)}
#wi-fish[data-phase=caught] .stop{visibility:hidden}
@media(max-height:550px){#wi-fish{bottom:16px;width:min(52%,372px)}#wi-fish .reel{padding:8px 14px 12px;gap:7px}#wi-fish .stop{height:46px}}
@media(max-width:460px){#wi-fish{bottom:28%}#wi-fish .reel{padding:11px 14px 14px}#wi-fish strong{font-size:13px}}
`;

function interfaceFor(press, cancel) {
  if (typeof document === 'undefined') return null;
  const style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);
  const ui = document.createElement('section');
  ui.id = 'wi-fish';
  ui.hidden = true;
  ui.innerHTML = '<button class="reel" type="button"><span><small></small><strong aria-live="polite"></strong><kbd>E</kbd></span>' +
    '<span class="rail"><i></i><b></b></span></button><button class="stop" type="button"><kbd>G</kbd>收竿</button>';
  (document.getElementById('hud') || document.body).appendChild(ui);
  for (const [target, action] of [['.reel', press], ['.stop', cancel]]) {
    ui.querySelector(target).addEventListener('click', e => {
      e.stopPropagation();
      e.currentTarget.blur();
      action();
    });
  }
  return { el: ui, label: ui.querySelector('strong'), habitat: ui.querySelector('small') };
}

const V = (x,y,z) => new T.Vector3(x,y,z);
function mesh(parent, geometry, material, x=0, y=0, z=0) {
  const m = new T.Mesh(geometry, material);
  m.position.set(x,y,z);
  parent.add(m);
  return m;
}
function sphere(parent, material, x,y,z, sx,sy=sx,sz=sx) {
  const m = mesh(parent, new T.SphereGeometry(1,14,9), material, x,y,z);
  m.scale.set(sx,sy,sz);
  return m;
}
function detail(color, lit=false) {
  return lit ? new T.MeshBasicMaterial({ color }) :
    new T.MeshStandardMaterial({ color, roughness:0.54, emissive:color, emissiveIntensity:0.103 });
}
function fin(parent, material, coords) {
  const shape = new T.Shape(coords.map(([x,y])=>new T.Vector2(x,y)));
  return mesh(parent, new T.ShapeGeometry(shape), material);
}

function makeFish(f) {
  const root = new T.Group(), tail = new T.Group();
  const [a,b,w] = f.size, type = f.pattern;
  const back = new T.Color(f.color), belly = new T.Color('#fff3d3'), trim = new T.Color(f.trim);
  const skin = new T.SphereGeometry(1,64,32);
  const v = skin.attributes.position, colors = [];
  const color = new T.Color();
  for (let i=0;i<v.count;i++) {
    const x=v.getX(i), y=v.getY(i), z=v.getZ(i);
    const taper = 1 - Math.max(0,-x) * (type==='spots'?0.08:0.57);
    v.setXYZ(i, a*x, b*y*taper, w*z*taper);
    color.copy(back).lerp(belly, clamp(-y*1.15-0.15));
    const stripe = type==='line' ? Math.abs(y-0.041)-0.137 :
      type==='bars' ? Math.min(Math.abs(x+0.52+y*0.06),Math.abs(x-0.156+y*0.059))-0.129 :
      type==='kite' ? Math.min(Math.abs(x+0.33-y*0.166)-0.167,Math.abs(x-0.38-y*0.08)-0.109) :
      type==='crescent' ? Math.abs(y - 0.166 + x*0.212)-0.107 : 1;
    color.lerp(trim,clamp(0.5-9.1*stripe));
    colors.push(color.r,color.g,color.b);
  }
  skin.setAttribute('color', new T.Float32BufferAttribute(colors,3));
  skin.computeVertexNormals();
  mesh(root,skin,new T.MeshStandardMaterial({
    vertexColors:true,roughness:0.39,emissive:back,emissiveIntensity:0.124
  }));
  const fins = detail(f.fin), mark = detail(f.trim,true);
  fins.side = T.DoubleSide;
  const pearl = detail(0xfff6d2), pupil = detail(0x152e40);
  const flap = [];
  for (const d of [-1,1]) {
    sphere(root,pearl,a*0.614,b*0.178,d*w*0.746,0.053);
    sphere(root,pupil,a*0.634,b*0.177,d*(w*0.746+0.026),0.038);
    sphere(root,mark,a*0.659,b*0.225,d*(w*0.746+0.056),0.012);
    const smile=new T.CatmullRomCurve3([[0.884,-0.139],[0.917,-0.209],[0.950,-0.202],[0.981,-0.134]]
      .map(([x,y])=>V(a*x,b*y,d*w*Math.sqrt(1-x*x-y*y))));
    mesh(root,new T.TubeGeometry(smile,9,0.007,5),pupil);
    if (['glow','spots','stars'].includes(type)) {
      for (let i=0;i<5;i++) {
        const x=-0.624+0.207*i, y=0.09+0.219*cos(i*2.391), z=Math.sqrt(1-x*x-y*y);
        const taper=1-Math.max(0,-x)*(type==='spots'?0.08:0.57);
        sphere(root,mark,a*x,b*y*taper,d*w*z*taper,0.012+0.005*(i%2));
      }
    }
    const wing = type==='ray' ?
      fin(root,fins,[[a*0.7,0],[-a*0.47,0.53],[-a*0.4,0.23],[-a*0.84,0]]) :
      fin(root,fins,[[0,0],[-a*0.21,0.039],[-a*0.49,0.037],[-a*0.593,-0.031],[-a*0.433,-0.084],[-a*0.201,-0.057]]);
    wing.position.set(type==='ray'?0:a*0.29, -b*0.188, d*w*(type==='ray'?0.24:0.93));
    flap.push(wing);
  }
  for (const d of [-1,1]) {
    const rise = type==='kite' ? b*1.89 : b*1.31;
    fin(root,fins,type==='kite' ?
      [[-a*0.73,d*b*0.31],[-a*0.54,d*rise*0.723],[-a*0.711,d*rise],[-a*0.27,d*rise*0.85],[a*0.207,d*b*0.88]] :
      [[-a*0.73,d*b*0.31],[-a*0.679,d*rise*0.74],[-a*0.492,d*rise],[-a*0.156,d*rise*0.944],[a*0.225,d*b*0.88]]);
  }
  if (type==='glow') {
    const arc=new T.QuadraticBezierCurve3(V(0,b,0),V(a*0.58,b*2,0),V(a,b*1.28,0));
    mesh(root,new T.TubeGeometry(arc,12,0.012,5),fins);
    sphere(root,mark,a,b*1.28,0,0.062);
  }
  tail.position.x=-a*0.86;
  root.add(tail);
  const h = type==='crescent'?b*1.54:b;
  fin(tail,fins,type==='ray' ? [[0,0.045],[-a*1.426,-0.057],[0,-0.046]] :
    [[0.028,0],[-a*0.41,h*0.79],[-a*0.689,h],[-a*0.6,h*0.4],[-a*0.42,0],[-a*0.6,-h*0.4],[-a*0.689,-h],[-a*0.41,-h*0.79]]);
  return {
    root, swim(t) {
      tail.rotation.y=0.424*sin(18*t);
      flap[0].rotation.x = type==='ray' ? -1.079+0.461*cos(t*13) : 0.456+0.229*cos(t*15);
      flap[1].rotation.x = -flap[0].rotation.x;
    }
  };
}

function tackle(parent) {
  const ivory=detail(0xfff4cf), coral=detail(0xff5537), ink=detail(0x183c4b), gold=detail(0xfbb248);
  const led=detail(0xffd74d,true);
  const bob=new T.Group(), rod=new T.Group();
  parent.add(bob,rod);
  sphere(bob,ivory,0,0,0,0.165,0.222,0.165);
  sphere(bob,coral,0,0.089,0,0.166,0.163,0.166);
  mesh(bob,new T.CylinderGeometry(0.171,0.169,0.041,24),gold,0,0.046);
  mesh(bob,new T.CylinderGeometry(0.025,0.037,0.254,10),ink,0,0.301);
  sphere(bob,led,0,0.438,0,0.066);
  const hoop = mesh(bob,new T.TorusGeometry(0.192,0.017,6,26),led,0,0.078);
  hoop.rotation.x=PI/2;
  const tip = V(0.52,1.172,-1.498);
  const path = new T.CatmullRomCurve3([V(-0.054,-0.138,0.151), V(0.108,0.437,-0.401), V(0.33,0.923,-0.975),tip]);
  mesh(rod,new T.TubeGeometry(path,18,0.024,8), ink);
  mesh(rod,new T.TubeGeometry(new T.LineCurve3(path.getPoint(0),path.getPoint(0.237)),4,0.047,8), coral);
  for (const k of [0.03,0.241,0.567,0.863,1]) {
    const p=path.getPoint(k);
    sphere(rod,gold,p.x,p.y,p.z,k<0.3?0.055:0.036);
  }
  mesh(rod,new T.CylinderGeometry(0.111,0.111,0.073,18),gold,0.074,0.231,-0.132).rotation.z=PI/2;
  mesh(rod,new T.CylinderGeometry(0.073,0.073,0.109,18),ink,0.074,0.231,-0.132).rotation.z=PI/2;
  const geo = new T.BufferGeometry(), coords = new T.Float32BufferAttribute(new Float32Array(15*3),3);
  coords.setUsage(T.DynamicDrawUsage);
  geo.setAttribute('position',coords);
  const line = new T.Line(geo,new T.LineBasicMaterial({color:0xfff6c7, transparent:true, opacity:0.92}));
  line.frustumCulled=false;
  parent.add(line);
  const a=V(),b=V();
  function string(sag) {
    rod.updateMatrix();
    a.copy(tip).applyMatrix4(rod.matrix);
    b.set(0,0.441,0).applyQuaternion(bob.quaternion).add(bob.position);
    for (let i=0;i<coords.count;i++) {
      const u=i/(coords.count-1);
      coords.setXYZ(i,a.x+(b.x-a.x)*u, a.y+(b.y-a.y)*u-4*sag*u*(1-u), a.z+(b.z-a.z)*u);
    }
    coords.needsUpdate=true;
  }
  return { bob, rod, led, string };
}

function waterEffects(parent) {
  const ripples = Array.from({length:3},(_,i)=>{
    const m=mesh(parent,new T.RingGeometry(0.964,1,52),new T.MeshBasicMaterial({
      color:i===0?0x9bffeb:0xfffbe7,transparent:true,depthWrite:false
    }));
    m.rotation.x=-PI/2;
    return m;
  });
  const drops = new T.InstancedMesh(new T.IcosahedronGeometry(1,0),detail(0xb5fffa,true),22);
  drops.instanceMatrix.setUsage(T.DynamicDrawUsage);
  drops.frustumCulled=false;
  parent.add(drops);
  const style = new T.MeshBasicMaterial({color:0x073e59, transparent:true, depthWrite:false, side:T.DoubleSide});
  const silhouette=fin(parent,style,[[-0.637,0.128],[-0.281,0.049],[-0.084,0.148],[0.158,0.147],
    [0.389,0.054],[0.42,0],[0.389,-0.054],[0.158,-0.147],[-0.084,-0.148],[-0.281,-0.049],[-0.637,-0.128],[-0.559,0]]);
  silhouette.rotation.x=-PI/2;
  const dummy=new T.Object3D();
  return (t,x,z,wet,anticipation,biting,jump) => {
    const leap=jump>=0;
    for(let i=0;i<3;i++){
      const u = (wet*0.759+i/3)%1;
      const ring=ripples[i];
      ring.visible=wet>0;
      ring.position.set(x,0.033+i*0.003,z);
      ring.scale.setScalar(0.197+u*(biting||leap?1.39:0.935));
      ring.material.opacity=(1-u)*(biting?0.97:0.68);
    }
    silhouette.visible=wet>0 && !leap && anticipation>0;
    if (silhouette.visible) {
      const r=1.97*(1-anticipation)+0.243;
      style.opacity=0.53*anticipation;
      silhouette.position.set(x-r,0.022,z+sin(t*4.2)*r*0.258);
      silhouette.rotation.z=0.243*cos(t*7);
    }
    const age = leap ? jump : wet;
    drops.visible=age>=0&&age<0.73;
    if (drops.visible) {
      for (let i=0;i<drops.count;i++) {
        const angle=i*2.399, speed=0.67+0.445*sin(i*0.91);
        const y=(leap?4.45:2.411)*(0.75+0.25*cos(i*0.731))*age-6.26*age*age;
        const r=0.12+speed*age*2;
        dummy.position.set(x+cos(angle)*r,Math.max(0,y),z+sin(angle)*r);
        const size=y>0?0.039+0.021*sin(i*3.22):0;
        dummy.scale.set(size,size*1.622,size);
        dummy.rotation.set(sin(angle)*age*2,0,-cos(angle)*age*2);
        dummy.updateMatrix();
        drops.setMatrixAt(i,dummy.matrix);
      }
      drops.instanceMatrix.needsUpdate=true;
    }
  };
}

export function createFishing(scene, land) {
  const group = new T.Group();
  group.name = 'Wind / fishing';
  group.visible = false;
  scene.add(group);
  const { bob, rod, led, string } = tackle(group);
  const water = waterEffects(group);
  const ui = interfaceFor(press, cancel);
  const models = new Map(), last = new Map();
  let phase='off', yaw=0, depth=0, habitat=0, radius=0, angle=0;
  let elapsed=0, cycle=0, period=0, from=0, until=0, early=0;
  let jump=-1, catchId=-1, fish=null;

  function setPhase(next, message) {
    phase = next;
    if (ui) {
      if (ui.el.dataset.phase !== next) ui.el.dataset.phase = next;
      if (ui.label.textContent !== message) ui.label.textContent = message;
    }
  }
  function round() {
    cycle=0;
    period=4.51 + Math.random()*0.893;
    from=0.361 + Math.random()*0.154;
    until=from + 0.299 + Math.random()*0.076;
    if (ui) {
      ui.el.style.setProperty('--from', 100*from+'%');
      ui.el.style.setProperty('--span', 100*(until-from)+'%');
    }
  }
  function start(pos, direction=0, clock=12) {
    if (phase!=='off' || !pos || pos.y>0.609) return false;
    depth=-land.height(pos.x,pos.z);
    if (!Number.isFinite(depth) || depth < -0.211) return false;
    // Pivot toward clear water when the camera faces a beach. Casting is still possible
    // on the shoreline, and turning the camera afterwards won't drag the float.
    angle = typeof innerWidth!=='undefined' && innerWidth<innerHeight ? 0.356 : 0.773;
    let found = false;
    search: for (const r of [4.703,3.542,2.51]) {
      for (const turn of [0,-1.55,0.567,-2.13,1.18,-2.74,1.78,-3.38,2.38]) {
        const a = direction+turn+angle;
        const x=sin(a)*r, z=-cos(a)*r;
        if (land.height(pos.x+x,pos.z+z) >= -0.068) continue;
        if (land.height(pos.x+x*0.51,pos.z+z*0.51)>0.317) continue;
        yaw=direction+turn;
        radius=r;
        found=true;
        break search;
      }
    }
    if (!found) return false;
    const hour = ((clock%24)+24)%24;
    habitat=(depth>=5?2:0)+(hour>=6&&hour<18?0:4);
    group.position.set(pos.x,0,pos.z);
    group.rotation.y=-yaw;
    group.visible=true;
    elapsed=early=0;
    jump=catchId=-1;
    round();
    setPhase('cast','抛出浮漂');
    if (ui) {
      ui.el.hidden=false;
      ui.habitat.innerHTML=FISH[habitat].habitat + '<span>水深 '+Math.max(0,depth).toFixed(1)+' 米</span>';
    }
    update(0,0,pos);
    return true;
  }
  function cancel() {
    if (fish) fish.root.visible=false;
    fish=null;
    phase='off';
    group.visible=false;
    if (ui) ui.el.hidden=true;
  }
  function press() {
    if (phase!=='bite') {
      if (phase==='drift') early=0.697;
      return false;
    }
    const prev=last.get(habitat);
    catchId=prev==null ? habitat+(Math.random()<0.5?0:1) : habitat+(prev===habitat?1:0);
    if (!models.has(catchId)) {
      const model=makeFish(FISH[catchId]);
      group.add(model.root);
      models.set(catchId,model);
    }
    fish=models.get(catchId);
    fish.root.visible=true;
    jump=0;
    setPhase('caught',FISH[catchId].name+'！');
    return true;
  }
  function update(time, dt, pos) {
    if (phase==='off') return null;
    elapsed+=dt;
    early=Math.max(0,early-dt);
    const wet=elapsed-0.554;
    if (jump>=0) {
      jump+=dt;
      if (jump>=1.248) {
        last.set(habitat,catchId);
        cancel();
        return catchId;
      }
    } else if (wet>=0) {
      cycle+=Math.min(dt,wet);
      if (cycle>=period) round();
      const u=cycle/period;
      if (u>=from && u<=until) setPhase('bite','咬钩了，快收线！');
      else if (u>until) setPhase('miss','鱼游远了，再等等');
      else setPhase('drift',early>0?'稍早了，等亮色区':'进入亮色区再收线');
    }
    const progress=clamp(cycle/period);
    if (ui) ui.el.style.setProperty('--x',progress*100+'%');
    const biting=phase==='bite', pull=jump>=0, flight=clamp(elapsed/0.554);
    const u=clamp(jump/1.248);
    const anticipation = progress>until ? clamp(1-(progress-until)*13) : clamp(1-(from-progress)*4.3);
    const x=radius*sin(angle), z=-radius*cos(angle);
    const wobble = 0.031*sin(time*3.18);
    rod.position.set(0.514, pos.y+0.428+0.056*sin(time*3), -0.164);
    rod.rotation.set(0.46*(1-flight)+0.021*cos(time*3.06)+0.512*sin(u*PI)-(biting?0.077:0),
      -angle*0.397,0);
    const reel=1-0.941*u;
    bob.position.set(
      0.834+(x-0.834)*flight*reel + 0.054*sin(time*2.01),
      0.064+wobble+(1-flight)*1.86+3.62*flight*(1-flight) -
        (biting?0.243+0.063*sin(time*16.47):0) + 1.227*u,
      -0.93+(z+0.93)*flight*reel+0.036*cos(time*2.27)
    );
    bob.rotation.set(-0.174+0.202*sin(time*3.842),time*0.47,biting?0.614+sin(time*14.2)*0.36:0.136);
    led.color.setHex(biting?0x6affd7:0xffd365);
    string(biting||pull?0.016:0.183);
    water(time,x,z,wet,anticipation,biting,jump);
    if (pull) {
      // Ballistic leap, tangential tilt and independently beating fins.
      fish.root.position.set(x-0.367+u*1.362,-0.311+9.798*u*(1-u),z+u*1.052);
      fish.root.rotation.set(0.269*sin(u*TAU),-0.374+0.343*sin(u*TAU),
        0.745*Math.atan2(8.3*(1-2*u),2.03));
      fish.swim(jump);
    }
    return null;
  }
  return {
    start, press, update, cancel, html,
    get active() { return phase !== 'off'; },
    get yaw() { return yaw; }
  };
}
