import * as T from 'three';
import {journal} from './collection.js';
import {SITES,START,CORE,dist,clamp} from './world.js';
import {ROUTES,lamps,total} from './signals.js';
import {ITEMS} from './building.js';
export const $=id=>document.getElementById(id);
const svg=(id)=>'<svg aria-hidden="true"><use href="#i-'+id+'"/></svg>';
const key=(id)=>'<kbd>'+id+'</kbd>';
const button=(a,t,c='soft',extra='')=>'<button class="'+c+'" data-act="'+a+'" '+extra+'>'+t+'</button>';
const icon=(a,k,t)=>button(a,svg(k),'iconBtn','title="'+t+'" aria-label="'+t+'"');
const label=(h,en)=>'<header><div><div class="eyebrow">'+en+'</div><h2>'+h+'</h2></div>'+icon('back','close','关闭')+'</header>';
const line=(...arr)=>'<div class="row">'+arr.join('')+'</div>';
const write=(id,s)=>{let o=$(id);if(o._last!==s){o._last=s;o.innerHTML=s}};
const fmt=n=>String(n).padStart(2,'0');
export const hours=t=>fmt(Math.floor(t)%24)+':'+fmt(Math.floor(t*60)%60);
const sec=v=>v?v.toFixed(2)+' 秒':'尚未完成';
const v=new T.Vector3();
export function createUI(s,atlas,dispatch){
  let timer=0,nextMap=0,selection={tab:0,id:0};
  const touch=matchMedia('(pointer:coarse)').matches;
  const spot=(i)=>{const [x,y,z]=ROUTES[i].points[0];return {x,y,z,name:ROUTES[i].name}};
  function notify(head,details='',delay=3200){
    clearTimeout(timer);
    $('notice').innerHTML=head+(details?'<small>'+details+'</small>':'');
    $('notice').classList.add('on');
    timer=setTimeout(()=>$('notice').classList.remove('on'),delay);
  }
  function fade(){
    const o=$('fade');o.style.transition='none';o.style.opacity=.93;void o.offsetWidth;
    o.style.transition='';o.style.opacity=0;
  }
  function tools(){
    const title=s.mode==='title';
    write('tools',(title?'':icon('photo','photo','拍照 P'))+icon('mute',s.muted?'mute':'sound',s.muted?'打开声音 V':'静音 V')+icon('full','expand','切换全屏')+(title?'':icon('pause','pause','暂停 Esc')));
    $('tools').hidden=s.mode==='photo'||s.clean;
  }
  function show(){
    $('title').hidden=s.mode!=='title';$('hud').hidden=s.mode==='title'||s.mode==='photo'||s.clean;
    $('photo').hidden=s.mode!=='photo'||s.clean;
    tools();$('enter').querySelector('span').textContent=s.saved?'继续漫游':'启程';
    write('photoBar','<span class="desktop">拖动环绕 · 滚轮变焦 · H 隐藏界面</span>'+button('wave','挥手','link')+button('time',svg('sun')+'换光','link')+button('shutter',svg('photo')+' 拍照','golden')+icon('photo','close','退出拍照 P'));
    nextMap=0;
  }
  function help(){
    return label('旅行手册','FIELD GUIDE')+
    '<p>群岛没有固定的旅行顺序。你可以在海面滑行、沿花径散步，或从第一秒就起飞。小猫和 KITE 会跟在你身边。</p><div class="helpGrid">'+
    [['W A S D','移动'],['鼠标拖动','环绕镜头'],['方向键','转动 / 俯仰'],['滚轮','拉近或拉远'],['L','锁定 / 释放鼠标'],['Enter','拍照时保存图片'],['空格','跳跃 / 飞行上升'],['F','起飞 / 收起喷气'],['C','飞行下降'],['Shift','奔跑 / 飞行加速'],['Q','扫描附近星屑'],['E','互动 / 放置 / 收线'],['G','海面钓鱼或退出'],['B','自由布置营地'],['M','海图 / 传送'],['J','海鱼图鉴'],['N','收藏与涂装'],['F1','旅行手册'],['P','拍照模式'],['H','显示或隐藏界面'],['R','挥手 / 旋转物件'],['T','切换时段'],['V','声音开关'],['Esc','返回 / 暂停']].map(([a,b])=>'<p><b>'+a+'</b>'+b+'</p>').join('')+'</div>'+
    '<h3>把星星还给大海</h3><p>靠近建筑前的金色菱晶按 E 点亮驿站，之后可在海图中自由往返。飞到空中的蓝色星种旁按 E，召来一场极光。靠近散落各处的星屑即可收集。</p>'+
    '<h3>旅行收藏</h3><p>按 N 给 MICA 与 KITE 换上新配色，还能标记动物和风铃的位置。在附近按 E 观察动物或演奏风铃。</p><h3>随时换个玩法</h3><p>飞进薄荷色圆环开始计时，依次穿过金色环，按 X 就能退赛。海面上按 G 垂钓。按 B 进入布置模式，1 至 6 选物件，R 旋转，E 放置，X 收起近处物件。踏上弹跳台可以弹射起飞。</p>'+
    '<p>在暂停菜单可调整画质、冻结时光、返回出生地或导出存档。移动设备可用左侧摇杆、右侧拖动和屏幕按键横屏体验。</p>';
  }
  function pause(){
    return label('停一停','TAKE A BREAK')+
    '<div class="stats"><span>星屑 '+s.found.size+' / '+total+'</span><span>驿站 '+s.lit.size+' / 6</span><span>旅程 '+(s.walked/1000).toFixed(2)+' km</span><span>'+hours(s.clock)+'</span></div>'+
    line(button('back',svg('play')+'继续','golden'),button('help','旅行手册'),button('map','海图'),button('journal','旅行收藏'),button('fishbook','海鱼图鉴'))+
    '<h3>画面与声音</h3>'+line(button('quality','画质 · '+['轻盈','均衡','精细'][s.quality]),button('mute',s.muted?'打开声音':'关闭声音'),button('full','全屏切换'))+
    line(button('time','调整时段'),button('freeze',s.staticTime?'恢复昼夜流转':'停在此时'),button('spawn','回到出发地'))+
    '<hr><p>'+(s.saveFail?'浏览器限制了自动存档，请导出进度文件。':'进度保存在当前浏览器。换设备或移动游戏文件前，请先导出存档。')+'</p>'+
    line(button('export','导出存档'),button('import','导入存档'),button('home','返回标题'));
  }
  function mapMenu(){
    let {tab,id}=selection;
    const list=tab===0?SITES:tab===1?ROUTES:[];
    let html=label('群岛海图','ARCHIPELAGO')+
      '<div class="atlas"><div class="mapBox"><canvas width="1024" height="1024" id="chart"></canvas><div class="legend"><span>● 金色驿站待点亮　○ 飞行环</span><span>点击海图标记位置</span></div></div><div>'+
      '<div class="tabs">'+['驿站','航线','发现'].map((a,i)=>button('tab-'+i,a,i===tab?'sel':'')).join('')+'</div><div class="list">';
    list.forEach((a,i)=>{
      let on=tab?s.best[i]:s.lit.has(i);
      const d=Math.round(dist(s.pos,tab?spot(i):lamps[i]));
      html+=button('select-'+i,svg(tab?'air':'place')+a.name+'<small>'+(tab?sec(s.best[i]):(on?'可传送':'未点亮')+' · '+d+' m')+'</small>',(i===id?'active ':'')+(on?'':'dim'));
    });
    html+='</div>';
    if(tab===0){
      const a=SITES[id];let on=s.lit.has(id);
      html+='<div class="infoBox"><h3>'+a.name+'</h3><p>'+(on?a.note:'靠近这里的金色菱晶，按 E 点亮驿站，即可解锁传送和一张旅行札记。')+'</p>'+
      line(button('target','标记方向'),on?button('goto-'+id,'传送到此','golden'):'')+'</div>';
    }else if(tab===1){
      html+='<div class="infoBox"><h3>'+ROUTES[id].name+'</h3><p>从薄荷色圆环出发，按顺序穿过 '+ROUTES[id].points.length+' 个光环。按 X 随时退出，离开航线太远也会自动结束。</p>'+
        line(button('target','标记起点'),button('startRace-'+id,'前往起点','golden'))+'</div>';
    }else{
      html+='<h3>星屑　'+s.found.size+' / '+total+'</h3><p>海图上的金色星芒是尚未收集的星屑。按 Q 可以看到附近星屑的方向和距离。</p>'+
        '<h3>星种　'+(s.synced?'已共鸣':'等待共鸣')+'</h3><p>空中漂浮的蓝色星种，留着每一场流星雨的记忆。靠近它，按 E 点亮夜空。</p>'+
        line(button('core','标记星种'),button('nearest','最近的星屑','soft',s.found.size===total?'disabled':''))+
        '<h3>旅途记录</h3><p>旅程 '+(s.walked/1000).toFixed(2)+' km　营地物件 '+s.props.length+' 件<br>驿站 '+s.lit.size+' / 6　航线 '+s.best.filter(Boolean).length+' / 3</p>'+
        line(button('journal','旅行收藏'),button('fishbook','海鱼图鉴'),button('spawn','出发地'));
    }
    if(s.pin)html+=line(button('unpin','移除当前标记'));
    return html+'</div></div>';
  }
  function panel(kind,refresh=false){
    if(!kind){$('overlay').hidden=true;s.panel='';return}
    if(!refresh&&kind==='map'){
      const near=lamps.map(a=>dist(s.pos,a));
      selection={tab:0,id:near.indexOf(Math.min(...near))};
    }
    s.panel=kind;$('panel').className=kind==='map'?'large':'';
    $('panel').innerHTML=kind==='map'?mapMenu():kind==='help'?help():kind==='journal'?label('旅行收藏','TRAVEL NOTES')+journal(s):kind==='fishbook'?label('海鱼图鉴','THE TIDE POOL')+s.fishing.html(s.fish):kind==='confirm'?label('导入存档','RESTORE')+'<p>导入后，当前进度将被选中文件中的旅程替换。可先备份当前存档。</p>'+line(button('export','导出当前进度'),button('back','取消'),button('restore','确认导入','golden')):pause();
    if(kind==='map')atlas.draw($('chart'),s,true,selection);
    if(!refresh)$('panel').scrollTop=0;
    $('overlay').hidden=false;
  }
  document.addEventListener('click',e=>{
    const btn=e.target.closest('[data-act]');
    if(e.target===$('overlay'))return dispatch('back');
    if(e.target===$('chart')){
      let p=atlas.point(e,$('chart'));
      let i=lamps.findIndex(a=>dist(a,p)<13);
      if(i>=0){selection={tab:0,id:i};panel('map',true);return}
      return dispatch('pin',{...p,name:'我的标记'});
    }
    if(!btn)return;
    const a=btn.dataset.act;
    if(a.startsWith('tab-')||a.startsWith('select-')){
      const [op,n]=a.split('-');
      if(op==='tab')selection={tab:+n,id:0};else selection.id=+n;
      panel('map',true);return;
    }
    if(a==='target'){
      const {tab,id}=selection;
      return dispatch('pin',tab?spot(id):{...lamps[id],name:SITES[id].name});
    }
    dispatch(a);
  });
  function guide(cam){
    let marks='';
    function tag(p,text,type,offset,keep=false){
      v.set(p.x,p.y+offset,p.z).project(cam);
      let x=v.x,y=v.y,b=v.z>1;
      const edge=b||Math.abs(x)>.89||Math.abs(y)>.7;
      if(edge&&!keep)return;
      if(edge){
        const a=Math.atan2(p.x-s.pos.x,s.pos.z-p.z)-s.yaw;
        x=Math.sin(a);y=Math.cos(a);
        const len=Math.max(Math.abs(x)/.86,Math.abs(y)/.64);x/=len;y/=len;
      }
      marks+='<div class="mark" style="left:'+((x+1)*50).toFixed(2)+'%;top:'+((1-y)*50).toFixed(2)+'%">'+
      (edge?'<b style="transform:rotate('+Math.atan2(x,y)+'rad)">↑</b>':svg(type))+'<span>'+text+' · '+Math.round(Math.hypot(p.x-s.pos.x,p.y-s.pos.y,p.z-s.pos.z))+' m</span></div>';
    }
    if(s.route>=0){
      let [x,y,z]=ROUTES[s.route].points[s.gate];
      tag({x,y,z},'下一环','air',5.6,true);
    }else if(s.pin)tag(s.pin,s.pin.name,'place',4,true);
    if(s.scanLeft>0){
      for(let a of s.gems.filter(g=>!s.found.has(g.i)&&dist(g,s.pos)<94).sort((a,b)=>dist(a,s.pos)-dist(b,s.pos)).slice(0,6))tag(a,'星屑','star',1.4);
      lamps.forEach((a,i)=>{if(dist(a,s.pos)<185)tag(a,SITES[i].name,'place',3.8)});
    }
    write('guide',marks);
  }
  function update(cam){
    if(s.mode==='title'||s.mode==='photo'||s.clean||s.panel)return;
    const f=s.fly,b=s.mode==='build',water=s.water,fish=s.fishing.active;
    let distances=SITES.map(a=>dist(a,s.pos)),i=distances.indexOf(Math.min(...distances));
    let name=SITES[i].name,sub=SITES[i].sub;
    if(dist(s.pos,START)<22){name='初晴坡';sub='FIRST LIGHT'}
    else if(distances[i]>87||water&&distances[i]>46){name=s.pos.z<0?'远星洋':'落日湾';sub=s.pos.z<0?'ASTRAL SEA':'SUNSET BAY'}
    write('region',name);write('subregion',sub);
    write('hour',svg(s.night>.5?'moon':'sun')+hours(s.clock));
    write('stars',s.found.size+' / '+total);write('lit',s.lit.size+' / 6');
    if(s.t>=nextMap){atlas.draw($('radar'),s);nextMap=s.t+.08}
    const action=(a,I,k,txt,active=false)=>button(a,'<span class="circle">'+svg(I)+'</span>'+key(k)+txt,active?'active':'');
    $('actions').hidden=fish;
    write('actions',(b?'':action('scan','radar','Q','扫描')+(water&&!f?action('fish','ruby','G','钓鱼'):''))+action('build','camp','B',b?'完成':'布置',b)+(b?'':action('fly','wing','F',f?'降落':'起飞',f)));
    $('buildbar').hidden=!b;$('hud').classList.toggle('building',b);
    if(b)write('buildbar',ITEMS.map((a,i)=>button('item-'+i,key(i+1)+a.name,s.sel===i?'sel':'')).join('')+
      '<div>'+(touch?button('wave','旋转','link')+'　'+button('remove','收起','link'):'R 旋转　 X 收起附近物件')+'　 · 　'+s.props.length+' / 80</div>');
    $('hintBar').hidden=b||fish;
    write('hintBar',[['WASD','移动'],['Shift','加速'],['空格',f?'上升':'跳跃'],f?['C','下降']:['拖动','视角']].map(([k,t])=>'<span>'+key(k)+t+'</span>').join(''));
    $('touch').hidden=fish||b;
    if(touch)write('touch',(f?'<button data-hold="KeyC">下降</button>':'')+'<button data-hold="ShiftLeft">加速</button><button data-hold="Space">'+(f?'上升':'跳跃')+'</button>');
    $('readout').hidden=!f||b||fish||innerWidth<1130;
    write('readout',Math.round(s.pos.y)+' m　 · 　'+Math.round(s.speed*3.6)+' km/h');
    $('prompt').hidden=!s.prompt||fish;
    if(s.prompt)write('prompt',key('E')+s.prompt);
    $('race').hidden=s.route<0;
    if(s.route>=0)write('raceTime',ROUTES[s.route].name+'　'+s.gate+' / '+ROUTES[s.route].points.length+'　'+s.timer.toFixed(2)+' s');
    guide(cam);
  }
  return {notify,fade,tools,show,panel,update};
}

