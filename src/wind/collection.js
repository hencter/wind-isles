import * as T from 'three';
import {clamp} from './world.js';
import {SPECIES} from './critters.js';
import {BELLS} from './chimes.js';

export const PAINT=[
  {name:'日光橙',col:0xff6620,glow:0x54eaff,when:()=>true,goal:'初始涂装'},
  {name:'薄荷海',col:0x18bba2,glow:0x66ffda,when:s=>s.found.size>=3,goal:'找到 3 枚星屑'},
  {name:'落樱粉',col:0xf1638e,glow:0xff9cd0,when:s=>s.found.size>=12,goal:'找到 12 枚星屑'},
  {name:'极光紫',col:0x874eea,glow:0xdd9eff,when:s=>s.synced,goal:'与星种共鸣'},
  {name:'深潮蓝',col:0x1570df,glow:0x62c5ff,when:s=>s.fish.filter(Boolean).length>=4,goal:'钓到 4 种海鱼'},
  {name:'风信黄',col:0xffb50c,glow:0xffde6e,when:s=>s.bells.size===3,goal:'演奏 3 座风铃'},
  {name:'暮光红',col:0xe31c37,glow:0xff6960,when:s=>s.best.filter(Boolean).length===3,goal:'完成 3 条航线'},
  {name:'月光银',col:0x98b2d3,glow:0xffffff,when:s=>s.seen.size===4,goal:'观察 4 种动物'},
  {name:'星辉金',col:0xfac548,glow:0xffe798,when:s=>s.found.size===42,goal:'集齐 42 枚星屑'}
];
export function journal(s){
  const habitats=['天文台东南的雪坡','初晴坡的草地','茶庭西侧的花丛','灯塔岛南边的浅水'];
  let html='<p>涂装改变两位机器人的装甲饰边和飞行尾迹。解锁涂装不会消耗星屑。</p><div class="paints">';
  PAINT.forEach((a,i)=>{
    let open=a.when(s);
    html+='<button data-act="paint-'+i+'" class="'+(i===s.paint?'picked':'')+'" '+(open?'':'disabled')+'><i style="background:#'+a.col.toString(16).padStart(6,'0')+'"></i><div><b>'+a.name+'</b><small>'+(i===s.paint?'使用中':open?'换上涂装':a.goal)+'</small></div></button>';
  });
  html+='</div><h3>岛民观察　'+s.seen.size+' / 4</h3><p>靠近野生动物按 E 观察。点击下方记录，在海图上标记它们的栖息地。</p><div class="discoveries">';
  SPECIES.forEach((a,i)=>{
    html+='<button data-act="animal-'+i+'"><b>'+(s.seen.has(i)?'✦ ':'◇ ')+a.name+'</b><small>'+(s.seen.has(i)?a.note:habitats[i])+'</small></button>';
  });
  html+='</div><h3>海上风铃　'+s.bells.size+' / 3</h3><p>选一座远岛作为目的地，在风铃下按 E 演奏。</p><div class="discoveries">';
  BELLS.forEach((a,i)=>{
    html+='<button data-act="bell-'+i+'"><b>'+(s.bells.has(i)?'✦ ':'◇ ')+a.name+'</b><small>'+(s.bells.has(i)?a.note:['西南的独岛','北方的月牙岛','东北海域'][i])+'</small></button>';
  });
  return html+'</div>';
}

export function paintwork(scene,cast){
  const pieces=[];
  for(const actor of [cast.mica,cast.kite])actor.traverse(m=>{
    if(!m.isSkinnedMesh)return;
    const a=m.geometry.attributes.color,base=a.array.slice(),indices=[];
    for(let i=0;i<a.count;i++){
      let k=i*a.itemSize;
      if(base[k]>120&&base[k+1]<48&&base[k+2]<20)indices.push(k);
    }
    pieces.push({a,base,indices});
  });
  const strips=[];
  for(let side of [-1,1]){
    const path=Array.from({length:29},()=>new T.Vector3());
    const g=new T.BufferGeometry(),p=new T.Float32BufferAttribute(new Float32Array(path.length*2*3),3);
    let tint=[],ix=[];
    for(let i=0;i<path.length;i++){
      const k=i*2;
      tint.push(1,1,1,.72*(1-i/28),1,1,1,.28*(1-i/28));
      if(i)ix.push(k-2,k-1,k,k-1,k,k+1);
    }
    g.setIndex(ix);g.setAttribute('position',p);g.setAttribute('color',new T.Float32BufferAttribute(tint,4));
    const mesh=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide,transparent:true,forceSinglePass:true,depthWrite:false,vertexColors:true,blending:T.AdditiveBlending}));
    mesh.frustumCulled=false;mesh.visible=false;scene.add(mesh);
    strips.push({side,path,mesh,p});
  }
  let current=-1;
  function paint(id){
    if(current===id)return;
    current=id;
    const c=new T.Color(PAINT[id].col);
    for(let {a,base,indices} of pieces){
      a.array.set(base);
      if(id!==0)for(let k of indices){
        const f=base[k]<180?.46:1;
        a.array[k]=Math.round(c.r*255*f);a.array[k+1]=Math.round(c.g*255*f);a.array[k+2]=Math.round(c.b*255*f);
      }
      a.needsUpdate=true;
    }
    for(const {mesh} of strips)mesh.material.color.set(PAINT[id].glow);
  }
  const pt=new T.Vector3();
  function update(s,dt){
    paint(s.paint);
    for(const {side,path,mesh,p} of strips){
      let show=s.mode!=='title'&&s.fly&&s.speed>6;
      if(!show){mesh.visible=false;continue}
      pt.set(side*.25,.55,-.31).applyQuaternion(cast.mica.quaternion).add(cast.mica.position);
      if(!mesh.visible||pt.distanceTo(path[0])>5)path.forEach(a=>a.copy(pt));
      for(let j=path.length-1;j>0;j--)path[j].lerp(path[j-1],clamp(dt*76));
      path[0].copy(pt);
      const f=clamp((s.speed-6)/16);
      for(let i=0;i<path.length;i++){
        let a=path[i],w=(1-i/28)*(.026+f*.046);
        p.setXYZ(2*i,a.x,a.y+w,a.z);
        p.setXYZ(2*i+1,a.x+side*w,a.y-w,a.z);
      }
      p.needsUpdate=true;mesh.material.opacity=.31+.69*f;mesh.visible=true;
    }
  }
  return {paint,update};
}
