import {createScene,names,colors,pairs,zones,protectedPair} from './scene.js';
const online=document.documentElement.hasAttribute('data-wasm');
let nextBatch;
const $=id=>document.getElementById(id);
let view,id='',seed=1,pid=0,frames=[],idx=-1,playing=false,time=0,busy=false,gen=0,focus=-1,ready=false;
const origin='new2_traffic3_45_30_5.pml', descriptions=['Запад → диагональ','Диагональ → север','Север → юг','Диагональ → восток','Запад → восток'];
function error(e){
 playing=false;ready=false;$('problem').hidden=false;
 $('problem').querySelector('p').textContent=e.message||String(e);
 $('status').textContent='Нет связи';$('status').classList.add('paused');
 $('play').disabled=true;
}
function select(i){
 focus=i===focus?-1:i;view.focus(focus);
 document.querySelectorAll('.flow[data-i],.area').forEach(b=>b.classList.toggle('chosen',+b.dataset.i===focus));
}
$('lanes').innerHTML=names.map((l,i)=>'<button data-i="'+i+'" title="'+descriptions[i]+'" class="flow"><b class="route" style="--c:'+colors[i]+'">'+l+'</b><span></span><span></span><span class="count"></span></button>').join('');
$('zones').innerHTML=pairs.map(([a,b],k)=>'<button data-i="'+(k+5)+'" class="area"><strong>'+(k<3?zones[k]:'◆')+'</strong><span>'+names[a]+' · '+names[b]+'</span><em></em></button>').join('');
document.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>select(+b.dataset.i));
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
function banner(){
 if(!ready)return;
 $('status').textContent=playing?'SPIN · Симуляция':'SPIN · Пауза';
 $('status').title=online?'SPIN 6.5.3 · WebAssembly':'spin.exe  ·  PID '+pid;
 $('status').classList.toggle('paused',!playing);
 $('play').textContent=playing?'Ⅱ':'▶';
 $('play').setAttribute('aria-label',playing?'Пауза':'Продолжить');
}
function setPlaying(v){playing=ready&&v;banner()}
function makeFrame(f,p){
 const i=f.lane, cmd=f.cmd;
 const prev=p?.cars[i];
 f.t=p?p.t+p.hold:0;f.hold=.093;
 f.count=p?[...p.count]:[0,0,0,0,0];f.cars=p?[...p.cars]:Array(5).fill(null);
 f.risk=zones.filter((_,k)=>pairs[k].every(a=>f.light[a]));
 f.fresh=f.risk.some(k=>!p?.risk.includes(k));
 if(f.fresh)f.hold=.67;
 if(i<0){f.msg='Запущены 10 процессов';return f}
 if(cmd.includes('LIGHT[lane]==RED')){
  f.cars[i]={kind:'in',t:f.t,duration:.84};f.msg='Подъезд к датчику'
 }else if(cmd.startsWith('SENSE[lane] =')){
  if(prev)f.t=Math.max(f.t,prev.t+prev.duration);
  if(f.sense[i]){
   f.cars[i]={kind:'wait',t:f.t,duration:1};f.msg='Сработал датчик'
  }else{
   f.cars[i]=null;f.count[i]++;f.msg='Проезд завершён'
  }
 }else if(cmd.includes('passing:')){
  f.cars[i]={kind:'go',t:f.t,duration:2.45};f.msg='Начало проезда'
 }else if(cmd.startsWith('LIGHT[lane] =')){
  f.msg=f.light[i]?'Включён зелёный':'Включён красный';f.hold=f.fresh ? .78 : .23
 }else if(cmd.startsWith('ZONE45_LOCK ='))f.msg=f.owner>=0?'Зона 45 занята':'Зона 45 свободна';
 else if(cmd.startsWith('WD_RESERVED ='))f.msg=f.reserved?'WD резервирует путь':'Резерв WD снят';
 else if(cmd.includes('WD_RESERVED'))f.msg='Проверены ограничения';
 else if(cmd.startsWith('TURN45 ='))f.msg='Приоритет передан '+names[f.turn];
 else if(cmd.startsWith('passage_parity'))f.msg='passage_parity = '+f.parity;
 else if(cmd.includes('CONFLICT')||cmd.includes('LIGHT[3]'))f.msg='Проверены сигналы';
 else if(cmd.includes('ZONE45_LOCK'))f.msg='Проверены замок и очередь';
 else if(cmd.includes('==GREEN'))f.msg='Получен зелёный';
 else if(cmd.includes('!'))f.msg='Контроллер видит сброс';
 else if(cmd.startsWith('printf'))f.msg=cmd.includes('green:')?'Сигнал green в журнале':'Сигнал red в журнале';
 else f.msg='Переход процесса';
 return f
}
function refresh(){
 const f=frames[idx];if(!f)return;
 view.state(f);$('num').textContent=f.step;$('back').disabled=idx<=0;
 $('total').textContent='Всего '+f.count.reduce((a,b)=>a+b);
 Array.from($('lanes').children).forEach((row,i)=>{
  const [,light,sensor,count]=row.children;
  light.className='sig'+(f.light[i]?' go':'');light.textContent=f.light[i]?'Зелёный':'Красный';
  sensor.className='det'+(f.sense[i]?' on':'');sensor.textContent=f.sense[i];
  count.textContent=f.count[i];
 });
 Array.from($('zones').children).forEach((row,i)=>{
  const risk=f.risk.includes(zones[i]);row.classList.toggle('risk',risk);
  row.lastChild.textContent=risk?'Конфликт':protectedPair[i]?'Защищена':'Нет конфликта'
 });
 $('reserve').textContent=f.reserved?'Да':'Нет';
 $('reserve').classList.toggle('ok',!!f.reserved);
 $('turn').textContent=names[f.turn];$('lock').textContent=names[f.owner]||'Свободен';
 $('warn').hidden=!f.risk.length;
 $('warn').textContent='Одновременный зелёный · '+f.risk.map(k=>typeof k==='number'?'№ '+k:k).join(' и ');
 $('events').innerHTML=frames.slice(Math.max(0,idx-5),idx+1).reverse().map(v=>'<div class="row"><code>'+v.step+'</code><b style="color:'+(colors[v.lane]||'#fff')+'">'+(names[v.lane]||'init')+'</b>'+v.msg+'</div>').join('');
}
async function request(path,data){
 if(online){
  if(path==='start'){
   const token=gen;
   const {simulate}=await import('./wasm.js');
   const batch=await simulate(data.seed);
   if(token!==gen)return {};
   nextBatch=batch;
  }
  if(path!=='start'&&path!=='read')return {};
  return {model:origin,id:'',pid:0,frames:nextBatch()};
 }
 const r=await fetch('/'+path,{method:'POST',body:JSON.stringify(data),headers:{'Content-Type':'application/json'}});
 const v=await r.json();if(!r.ok)throw Error(v.error||'Ошибка запуска SPIN');return v
}
async function fetchFrames(start=false){
 const token=gen;busy=true;
 try{
  const v=await request(start?'start':'read',{id,seed});
  if(token!==gen){if(start)request('stop',{id:v.id}).catch(()=>{});return}
  id=v.id;pid=v.pid;
  if(v.model!==origin||v.frames.some(f=>f.reserved===undefined)){
   throw Error('Открыт старый сервер. Запустите «Запустить 3D.cmd» и перейдите по адресу из нового окна.');
  }
  for(let f of v.frames){
   const p=frames.at(-1);
   if(p&&f.step!==p.step+1)throw Error('Разрыв в трассе SPIN на шаге '+f.step);
   frames.push(makeFrame(f,p))
  }
  if(frames.length>4000&&idx>2000){frames.splice(0,1000);idx-=1000}
 }catch(e){if(token===gen)error(e)}
 finally{if(token===gen)busy=false}
}
async function start(s,auto){
 const token=++gen;ready=false;playing=false;seed=s;idx=-1;frames=[];time=0;
 $('status').textContent='Запуск SPIN';$('play').disabled=true;$('problem').hidden=true;$('seed').textContent='Seed '+seed;
 await fetchFrames(true);
 if(token!==gen||!frames.length)return;
 idx=0;ready=true;$('play').disabled=false;
 setPlaying(auto);refresh()
}
let last=0;
function tick(now){
 const delta=Math.min(.145,(now-last)/1000);last=now;
 if(ready){
  if(frames.length-idx<12&&!busy)fetchFrames();
  if(playing&&!document.hidden){
   time+=delta*Number($('speed').value);
   let redraw=false;
   while(idx+1<frames.length&&time>=frames[idx+1].t){
    const f=frames[++idx];redraw=true;
    if(f.fresh&&$('halt').checked){time=f.t;setPlaying(false);break}
   }
   if(idx===frames.length-1)time=Math.min(time,frames[idx].t+frames[idx].hold);
   if(redraw)refresh()
  }
  view.render(frames[idx].cars,time)
 }
 requestAnimationFrame(tick)
}
function step(n){
 if(!ready)return;setPlaying(false);
 idx=Math.max(0,Math.min(idx+n,frames.length-1));time=frames[idx].t;refresh()
}
$('back').onclick=()=>step(-1);$('next').onclick=()=>step(1);
$('play').onclick=()=>setPlaying(!playing);$('reset').onclick=()=>start(seed,false);
$('retry').onclick=()=>location.reload();
for(const id of ['orbit','top','home'])$(id).onclick=()=>{
 const top=id==='top';view.view(top);$('top').classList.toggle('active',top);$('orbit').classList.toggle('active',!top)
};
$('paths').onclick=()=>view.paths($('paths').classList.toggle('active'));
$('plus').onclick=()=>view.magnify(1.15);$('minus').onclick=()=>view.magnify(.87);
function modal(html){
 setPlaying(false);$('body').innerHTML=html;$('modal').showModal()
}
$('help').onclick=()=>modal('<h2>Как читать сцену</h2><p>SPIN запускает '+origin+'. На экране показаны последовательные шаги после init. '+(online?'SPIN 6.5.3 выполняет модель прямо в браузере через WebAssembly.':'События читаются из потока spin.exe -p -g.')+' Для плавности используется небольшой буфер.</p><p>Голубая рамка — активный датчик. На зелёный машина ждёт сообщения passing, после которого проезжает перекрёсток. Счётчик увеличивается при сбросе датчика. Координаты и длительность движения условны.</p><p>Нажмите на маршрут или номер зоны, чтобы выделить пути. Красная зона означает одновременный зелёный для заданной пары, а не физическое столкновение. Замок защищает WD и DN друг от друга и от NS. Резерв WD дополнительно блокирует новый зелёный DE. Две метки WD–NS относятся к одной паре.</p><p>Вращайте сцену мышью, меняйте масштаб колесом. Пробел — пауза, стрелки — по одному шагу SPIN. Seed задаёт последовательность симуляции. Кнопка ↻ возвращает к концу init.</p>');
$('show').onclick=()=>{
 if(!ready)return;const f=frames[idx];
 modal('<h2>Шаг '+f.step+' · '+f.proc+'</h2><p>'+(online?'SPIN 6.5.3 · WebAssembly · Seed ':'spin.exe -p -g -n')+seed+' '+origin+(online?'<br>Браузер':'<br>PID '+pid)+(f.line?' · строка '+f.line:'')+'</p><pre>'+esc(f.cmd)+'</pre><pre>     LIGHT   SENSE    Проездов\n'+names.map((l,i)=>l+'   '+(f.light[i]?'GREEN':'RED  ')+'     '+f.sense[i]+'         '+f.count[i]).join('\n')+'\n\nZONE45_LOCK = '+Number(f.owner>=0)+'\nWD_RESERVED = '+f.reserved+'\nTURN45 = '+f.turn+' ('+names[f.turn]+')\npassage_parity = '+f.parity+'</pre><p>Шаги читаются из трассы текущей симуляции. Счётчик проездов вычисляется по переходам SENSE из 1 в 0.</p>')
};
$('seed').onclick=()=>{
 modal('<h2>Новый запуск SPIN</h2><p>Одинаковое начальное число (seed) воспроизводит тот же сценарий при той же модели и версии SPIN.</p><form id="choose"><input id="value" aria-label="Seed" type="number" min="1" max="2147483646" required value="'+seed+'"><button class="primary">Запустить</button> <button type="button" id="random">Случайное число</button></form>');
 $('random').onclick=()=>{$('value').value=1+Math.floor(Math.random()*999999)};
 $('choose').onsubmit=e=>{e.preventDefault();$('modal').close();start(Number($('value').value),true)}
};
window.addEventListener('keydown',e=>{
 if($('modal').open)return;
 if(e.code==='Space'){e.preventDefault();setPlaying(!playing)}
 if(e.code==='ArrowRight'||e.code==='ArrowLeft'){e.preventDefault();step(e.code==='ArrowRight'?1:-1)}
});
setInterval(()=>{if(ready&&id){const old=id;request('ping',{id}).catch(e=>{if(id===old)error(e)})}},20000);
window.addEventListener('pagehide',()=>{if(id)navigator.sendBeacon('/stop',JSON.stringify({id}))});
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
try{view=createScene($('world'));view.select=select;requestAnimationFrame(tick);start(1,true)}
catch(e){error(Error('Не удалось открыть 3D-сцену. Включите WebGL 2 в браузере. '+e.message));console.error(e)}
