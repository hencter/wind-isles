import {N,HALF,SITES,CORE,mix,clamp,smooth,noise,LIMIT} from './world.js';
import {ROUTES,lamps} from './signals.js';
import {BELLS} from './chimes.js';

export function atlas(land){
  const paper=document.createElement('canvas');paper.width=paper.height=N;
  const c=paper.getContext('2d'),img=c.createImageData(N,N);
  for(let i=0;i<N*N;i++){
    const h=land.heights[i],k=i*4,x=i%N,z=i/N|0;
    const grain=noise(x*4.6,z*3.1)*8;
    if(h<=0){
      let f=smooth(-10,1,h)+noise(x*.011,z*.011)*.15;
      if(h>-11&&(Math.abs(h+3.5)<.32||Math.abs(h+8.3)<.27))f+=.29;
      img.data[k]=23+f*47+grain;img.data[k+1]=82+f*98+grain;img.data[k+2]=106+f*77+grain;
    }else{
      let s=.98+clamp((land.heights[i+1]-land.heights[i-1]+land.heights[i+N]-land.heights[i-N])*.1,-.3,.22);
      if(h>2&&h%6<.42)s*=.89;
      for(let a=0;a<3;a++)img.data[k+a]=Math.sqrt(land.colors[i*3+a])*234*s+grain+13;
    }
    img.data[k+3]=255;
  }
  c.putImageData(img,0,0);
  c.strokeStyle='#e5f8ff1a';c.lineWidth=1;
  for(let i=HALF%64;i<N;i+=64){c.beginPath();c.moveTo(i,0);c.lineTo(i,N);c.moveTo(0,i);c.lineTo(N,i);c.stroke()}
  c.strokeStyle='#94efec66';c.setLineDash([2,4]);
  c.strokeRect(HALF-LIMIT,HALF-LIMIT,LIMIT*2,LIMIT*2);
  for(let r of ROUTES){
    c.beginPath();
    r.points.forEach(([x,y,z])=>c.lineTo(x+HALF,z+HALF));c.stroke();
  }
  c.setLineDash([]);
  function draw(canvas,state,large=false,selection=null){
    const ctx=canvas.getContext('2d'),w=canvas.width,mid=w/2;
    const radius=large?HALF:98;
    const zoom=mid/radius,ox=large?0:state.pos.x,oz=large?0:state.pos.z;
    const X=x=>mid+(x-ox)*zoom,Z=z=>mid+(z-oz)*zoom;
    ctx.fillStyle='#174e61';ctx.fillRect(0,0,w,w);
    ctx.drawImage(paper,X(-HALF),Z(-HALF),N*zoom,N*zoom);
    function dot(x,z,r,col,stroke='#163f51',sw=2){
      ctx.beginPath();ctx.arc(X(x),Z(z),r,0,Math.PI*2);ctx.fillStyle=col;ctx.fill();
      if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=sw;ctx.stroke()}
    }
    const txt=(x,z,word,col='#fffbea',size=22)=>{
      ctx.fillStyle=col;ctx.font='bold '+size+'px "Microsoft YaHei",sans-serif';
      ctx.strokeStyle='#103449cf';ctx.lineWidth=6;ctx.lineJoin='round';ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.strokeText(word,X(x),Z(z));ctx.fillText(word,X(x),Z(z));
    };
    if(large){
      const title=(x,z,name)=>txt(x,z,name,'#d4f5faad',15);
      title(-248,-261,'雾   霜   海');title(134,-301,'远   星   洋');title(-215,230,'落   日   湾');
      title(201,289,'樱   之   潮');
      ctx.fillStyle='#faffdf';ctx.beginPath();ctx.moveTo(w-58,51);ctx.lineTo(w-66,80);ctx.lineTo(w-58,74);ctx.lineTo(w-50,80);ctx.fill();
      txt((w-58-mid)/zoom,(38-mid)/zoom,'N','#fffbe1',18);
      ctx.strokeStyle='#e2ffeb';ctx.lineWidth=2;
      ctx.beginPath();ctx.moveTo(45,w-49);ctx.lineTo(45,w-44);ctx.lineTo(45+100*zoom,w-44);ctx.lineTo(45+100*zoom,w-49);ctx.stroke();
      txt((45+50*zoom-mid)/zoom,(w-62-mid)/zoom,'100 m','#f4faeb',14);
    }
    if(state.scanLeft>0||large&&selection?.tab===2)for(let a of state.gems){
      if(!state.found.has(a.i))txt(a.x,a.z,'✦','#ffda61',large?16:15);
    }
    state.props.forEach(p=>dot(p.x,p.z,large?4:4.25,'#ff9276',null));
    BELLS.forEach((a,i)=>{
      dot(a.x,a.z,large?8:6,state.bells.has(i)?'#6fffdc':'#ffc492');
      if(large&&selection?.tab===2)txt(a.x,a.z-14,a.name,'#ffe8b0',17);
    });
    ROUTES.forEach((r,i)=>{
      const [x,,z]=r.points[0];
      dot(x,z,large?9:8,'#225460','#98fff3',3);
      if(large&&selection?.tab===1){
        r.points.forEach(([u,y,v])=>dot(u,v,4,selection.id===i?'#ffce58':'#c3f4ef'));
        txt(x,z+12,r.name,'#a1fff7',18);
      }
    });
    lamps.forEach(({x,z},i)=>{
      const on=state.lit.has(i);
      dot(x,z,large?11:10,'#173c4c','#fff4d2',2);
      dot(x,z,large?6:5.6,on?'#46f1cb':'#ffd160',null);
      if(large&&selection?.tab!==1)txt(x,z-16,SITES[i].name,on?'#cdfff1':'#fff9d7',20);
    });
    if(large&&selection?.tab<=1&&selection.id>=0){
      let target=selection.tab===0?lamps[selection.id]:null;
      const [x,,z]=target?[]:ROUTES[selection.id].points[0];
      dot(target?.x??x,target?.z??z,17,'#fff4c518','#ffe481',2.5);
    }
    const p=state.pos,q=state.yaw;
    const goal=state.route>=0?ROUTES[state.route].points[state.gate]:null;
    const pin=goal?{x:goal[0],z:goal[2]}:state.pin;
    if(pin){
      let dx=pin.x-ox,dz=pin.z-oz,amp=large?1:Math.min(1,(radius-10)/Math.hypot(dx,dz));
      txt(ox+dx*amp,oz+dz*amp,'◆','#ff9968',21);
    }
    ctx.save();ctx.translate(X(p.x),Z(p.z));ctx.rotate(q);
    if(!large){
      const g=ctx.createRadialGradient(0,0,0,0,0,108);
      g.addColorStop(0,'#fffeddb0');g.addColorStop(1,'#fffedd00');
      ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,105,-2.17,-.97);ctx.closePath();ctx.fill();
    }
    let sz=large?13:16;
    ctx.beginPath();ctx.moveTo(0,-sz);ctx.lineTo(sz*.75,sz*.86);ctx.lineTo(0,sz*.5);ctx.lineTo(-sz*.75,sz*.86);ctx.closePath();
    ctx.fillStyle='#fffce1';ctx.strokeStyle='#123647';ctx.lineWidth=3;ctx.stroke();ctx.fill();
    ctx.restore();
  }
  return {draw,point:(evt,canvas)=>{
    const rect=canvas.getBoundingClientRect();
    const x=clamp((evt.clientX-rect.left)/rect.width*N-HALF,-LIMIT,LIMIT);
    const z=clamp((evt.clientY-rect.top)/rect.height*N-HALF,-LIMIT,LIMIT);
    return {x,z,y:Math.max(.22,land.height(x,z))};
  }};
}
