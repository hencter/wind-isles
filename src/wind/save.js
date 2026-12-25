import {LIMIT,START,clamp,SITES} from './world.js';
import {total,ROUTES} from './signals.js';
import {ITEMS} from './building.js';
const SLOT='WindIsles_v1';
const value=(x,def,lo,hi)=>typeof x==='number'&&Number.isFinite(x)?clamp(x,lo,hi):def;
const list=(x,n)=>new Set((Array.isArray(x)?x:[]).filter(i=>Number.isInteger(i)&&i>=0&&i<n));
export function decode(data){
  const a=JSON.parse(data);
  if(!a||a.format!=='WindIsles.1'||!Array.isArray(a.props)||!a.pos)throw new Error('文件格式不适用');
  const props=a.props.slice(0,80).filter(p=>p&&Number.isInteger(p.k)&&ITEMS[p.k]&&[p.x,p.y,p.z,p.angle].every(Number.isFinite)&&Math.abs(p.x)<=LIMIT&&Math.abs(p.z)<=LIMIT&&Math.abs(p.y)<150).map(({x,y,z,k,angle})=>({x,y,z,k,angle}));
  const pos={x:value(a.pos.x,START.x,-LIMIT,LIMIT),z:value(a.pos.z,START.z,-LIMIT,LIMIT),y:value(a.pos.y,24,0,149)};
  return {pos,lit:list(a.lit,SITES.length),found:list(a.found,total),props,clock:value(a.clock,10,0,24),
    bells:list(a.bells,3),seen:list(a.seen,4),paint:Math.round(value(a.paint,0,0,8)),
    yaw:value(a.yaw,0,-10000,10000),fly:!!a.fly,staticTime:!!a.staticTime,muted:!!a.muted,quality:Math.round(value(a.quality,1,0,2)),
    fish:(Array.isArray(a.fish)?a.fish:[]).slice(0,64).map(n=>Math.round(value(n,0,0,1e6))),
    best:ROUTES.map((v,i)=>value(a.best?.[i],0,0,100000)),synced:!!a.synced,walked:value(a.walked,0,0,1e10)};
}
export function encode(s){
  return JSON.stringify({format:'WindIsles.1',pos:s.pos,clock:s.clock,lit:[...s.lit],found:[...s.found],best:s.best,fish:s.fish,
    bells:[...s.bells],seen:[...s.seen],paint:s.paint,
    yaw:s.yaw,fly:s.fly,props:s.props,muted:s.muted,quality:s.quality,staticTime:s.staticTime,synced:s.synced,walked:s.walked});
}
export function readSave(){
  try {const raw=localStorage.getItem(SLOT);return raw?decode(raw):null}catch{return null}
}
export function writeSave(s){
  try{localStorage.setItem(SLOT,encode(s));return true}catch{return false}
}
export function download(contents,fileName){
  let a=document.createElement('a');
  a.download=fileName;a.href=URL.createObjectURL(contents);
  document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),5000);
}
