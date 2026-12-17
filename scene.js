import * as T from './three.module.min.js';
export const names=['WD','DN','NS','DE','WE'], colors=['#ff5279','#499eff','#17d5b9','#b68aff','#ffae38'];
export const pairs=[[0,1],[2,3],[2,4],[0,2],[1,2],[0,3]];
export const zones=[45,30,5,'WD–NS','DN–NS','WD–DE'];
export const protectedPair=[true,false,false,true,true,true];
const pi=Math.PI, V=(x,z,h=0)=>new T.Vector3(x,h,z);
export function createScene(el){
 const renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});
 renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.6));
 el.prepend(renderer.domElement);
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-28,28,21,-21,.1,240);
 scene.background=new T.Color(0xbcd5c7);
 scene.add(new T.HemisphereLight(0xfffaff,0xb6c4df,1.78));
 const sun=new T.DirectionalLight(0xffeed2,2.1);
 sun.position.set(-32,53,18);scene.add(sun);
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
 Object.assign(sun.shadow.camera,{left:-43,right:43,bottom:-43,top:43,near:1,far:132});
 sun.shadow.bias=-.00032;sun.shadow.normalBias=.035;sun.shadow.radius=2;
 const materials=new Map(), cube=new T.BoxGeometry(),cyl=new T.CylinderGeometry(.5,.5,1,12), leaf=new T.DodecahedronGeometry(.5,0);
 function mat(c,lit=true){
  if(typeof c==='object')return c;
  const key=c+'-'+lit;
  if(!materials.has(key))materials.set(key,lit?new T.MeshStandardMaterial({color:c,roughness:.83}):new T.MeshBasicMaterial({color:c}));
  return materials.get(key);
 }
 const flat=c=>mat(c,false);
 function mesh(parent,g,c,x,y,z,w=1,h=1,d=1){
  const m=new T.Mesh(g,mat(c));m.position.set(x,y,z);m.scale.set(w,h,d);
  m.castShadow=m.receiveShadow=!m.material.isMeshBasicMaterial;parent.add(m);return m;
 }
 const box=(...a)=>mesh(a[0],cube,...a.slice(1)),pole=(...a)=>mesh(a[0],cyl,...a.slice(1));
 function group(parent=scene,x=0,y=0,z=0){const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g}
 let seed=3391;
 function rand(){seed=seed*16807%2147483647;return seed/2147483647}
 const pick=a=>a[Math.floor(rand()*a.length)];
 // The pavement, curbs, paint and sidewalks share one ground texture.
 const canvas=document.createElement('canvas');canvas.width=canvas.height=3072;
 const c=canvas.getContext('2d');c.translate(1536,1536);c.scale(24,24);
 c.fillStyle='#86b979';c.fillRect(-64,-64,128,128);
 for(let i=0;i<7200;i++){
  c.fillStyle=pick(['#7fb471','#96c17d','#a0c884','#79ac6b']);c.fillRect(rand()*112-56,rand()*112-56,.07+rand()*.16,.08);
 }
 function line(x,z,X,Z,width,color,dash=[]){
  c.beginPath();c.setLineDash(dash);c.moveTo(x,z);c.lineTo(X,Z);c.lineWidth=width;c.strokeStyle=color;c.stroke();c.setLineDash([])
 }
 for(const [w,col] of [[4.8,'#a4ac99'],[4.55,'#dedace'],[1.1,'#a8b1af'],[.82,'#e7e7db'],[.35,'#454e56'],[0,'#444f5a']]){
  line(-68,3.55,68,3.55,8+w,col);line(0,-68,0,68,8+w,col);line(-67,-67,0,0,12+w,col)
 }
 for(const side of [-1,1]){
  const paint='#d0d5cf';
  line(side*3.67,-67,side*3.67,-13,.115,paint);
  line(side*3.67,8,side*3.67,67,.115,paint);
  line(-67,3.55+side*3.67,-12.6,3.55+side*3.67,.115,paint);
  line(4.5,3.55+side*3.67,67,3.55+side*3.67,.115,paint);
  let d=side*4;
  line(-61+d,-61-d,-9+d,-9-d,.115,paint)
 }
 for(const k of [-.11,.11]){
  line(k,-67,k,-13,.10,'#edc576');line(k,8,k,67,.10,'#edc576')
 }
 for(const a of [-1.415,1.415])line(-60+a,-60-a,-10+a,-10-a,.13,'#fff6dc',a>0?[]:[1.6,1.25]);
 for(const x of [-1,1])line(x*65,3.55,x<0? -12.4:5,3.55,.13,'#ecedea',[1.65,1.3]);
 for(const [x,z,r,w] of [[-12.1,3.55,-pi/2,8],[6,3.55,pi/2,8],[0,9,0,8],[0,-13,pi,8],[-10,-10,-3*pi/4,12]]){
  c.save();c.translate(x,z);c.rotate(-r);
  for(let k=-w/2+.5;k<w/2;k+=.85)line(k,-.68,k,.68,.39,'#c9d1cf');
  c.restore()
 }
 // Stops are measured backwards along the actual trajectories.
 const routes=[
  [[-58,1.55],[-7,1.55],[-1.8,1.55,1.55,.45,1.55,-2.25],[1.55,-4.4,-1.25,-6.9,-4.35,-10],[-52,-57.65]],
  [[-55,-55],[-6,-6],[-.35,-.35,2.05,.35,2.05,-6.2],[2.05,-56]],
  [[-2,-60],[-2,60]],
  [[-57.83,-52.17],[-10.83,-5.17],[-5,.66,-2,1.55,6,1.55],[60,1.55]],
  [[-60,5.55],[60,5.55]]
 ];
 const stops=[[-15.7,1.55],[-12.7,-12.7],[-2,-16.3],[-15.53,-9.87],[-15.7,5.55]];
 const paths=routes.map((points,i)=>{
  let p=new T.CurvePath(),a=V(...points[0]);
  for(const seg of points.slice(1)){
   const b=V(...seg.slice(-2));
   p.add(seg.length===2?new T.LineCurve3(a,b):new T.CubicBezierCurve3(a,V(...seg.slice(0,2)),V(...seg.slice(2,4)),b));a=b
  }
  const stop=V(...points[0]).distanceTo(V(...stops[i])), end=p.getLength()-V(...points.at(-1)).length()+37;
  const at=t=>p.getPoint(Math.max(0,Math.min(1,t/p.getLength())));
  const ang=t=>{let b=at(t+.075).sub(at(t-.075));return Math.atan2(b.x,b.z)};
  const v=at(stop);c.save();c.translate(v.x,v.z);c.rotate(-ang(stop));line(-1.85,2.48,1.85,2.48,.29,'#f9f8eb');c.restore();
  return {at,ang,stop,end};
 });
 // Fine-grained surface under the road markings.
 const pixel=c.getImageData(0,0,3072,3072);
 for(let i=0;i<pixel.data.length;i+=4){
  const n=((Math.imul(i>>2,1717129373)>>>21)/2048-.5)*10;
  pixel.data[i]+=n;pixel.data[i+1]+=n;pixel.data[i+2]+=n
 }
 c.putImageData(pixel,0,0);
 const tx=new T.CanvasTexture(canvas);tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=8;
 const ground=mesh(scene,new T.PlaneGeometry(128,128),new T.MeshStandardMaterial({map:tx,color:0xd9d9d9}),0,0,0);
 ground.rotation.x=-pi/2;ground.castShadow=false;
 const city=group();
 function tree(x,z,h){
  const g=group(city,x,0,z);g.scale.setScalar(h);
  pole(g,0x76513a,0,.26,0,.093,.52,.093);
  const a=pick([0x4e9856,0x35916a,0x71aa3e,0x6da841,0x3e8752,0x86b847]);
  for(const [u,y,v,w] of [[0,.72,0,.64],[.18,.54,.08,.42],[-.18,.55,-.075,.46]]){
   const f=mesh(g,leaf,a,u,y,v,w,w*1.14,w);f.rotation.set(rand(),rand(),rand());
  }
 }
 function building(x,z,w,d,h,col){
  const g=group(city,x,0,z);
  box(g,0xbcbeb0,0,.09,0,w+2,.18,d+2);
  box(g,col,0,h/2,0,w,h,d);
  box(g,0xdedacc,0,h,0,w+.35,.36,d+.35);box(g,0x99a3a1,0,h+.19,0,w-.48,.08,d-.48);
  for(let k=0;k<2;k++){
   box(g,0xe7e4d7,-w*.22+k*1.7,h+.51,-1,1.3,.65,1.55);
   pole(g,0x627783,-w*.22+k*1.7,h+.85,-1,.86,.06,.86);
  }
  for(let s of [-1,1])for(let y=1.5;y<h-.5;y+=2.6){
   for(let u=-w/2+1.3;u<w/2-.65;u+=1.85)box(g,pick([0x476178,0x718c9c,0x385569]),u,y,d*s/2,1.23,1.48,.13);
   for(let u=-d/2+1.3;u<d/2-.65;u+=1.85)box(g,0x50687c,w*s/2,y,u,.13,1.48,1.23)
  }
  for(let s of [-1,1])box(g,0x65727a,0,.25,d*s/2,w,.45,.2)
 }
 const blocks=[[18,-19,10,9,7.8,0xe3ac7f],[30,-16,9,13,5.1,0xc0caca],[14,-32,11,10,10.5,0xf0d4ae],[-18,23,11,10,5.2,0xf2cc91],[-32,17,10,10,7.5,0xe7956a],[30,20,11,12,8,0xc1cfdd],[-34,-12,9,9,5.2,0xd99e78],[-14,-32,9,9,6.1,0xe1bb9d],[15,32,12,11,5.1,0xe29d6e]];
 blocks.forEach(b=>building(...b));
 // Walkways, planters and a small fountain on the south-east corner.
 for(const x of [-10.2,10.2])box(city,0xded5bb,x,.018,27,1.8,.035,36);
 box(city,0xdfd5c1,22,.031,14,24,.06,2.2);
 for(const [r,h,k] of [[7.4,.15,0xd6c6ab],[5.4,.42,0xf2ead9],[4.8,.46,0x35bbd4],[1,.8,0xe0d5bf],[2.2,1.12,0x77d6e1],[.48,1.48,0xb0f2ff]])
  pole(city,k,17.4,h*.5,14,r,h,r);
 function bench(x,z,a){
  const b=group(city,x,0,z);b.rotation.y=a;
  for(let s of [-1,1])box(b,0x344454,s*.85,.31,0,.14,.62,.65);
  for(let j=-1;j<2;j++)box(b,0xb46a32,0,.62,j*.23,2.36,.1,.2);
  box(b,0xd2874b,0,.96,.32,2.36,.45,.12);
 }
 bench(13,11,pi);bench(17,18,0);bench(-13,13,pi/2);bench(8,-10,-pi/2);
 const trees=[];
 for(let i=0;i<800;i++){
  let x=rand()*84-42,z=rand()*78-39;
  if(Math.abs(x)<7.5||Math.abs(z-3.55)<7.4||(x+z<0&&Math.abs(z-x)<13.7)||Math.hypot(x-17.4,z-14)<5.4||blocks.some(([a,b,w,d])=>Math.abs(x-a)<w/2+1.9&&Math.abs(z-b)<d/2+1.9)||trees.some(([a,b])=>Math.hypot(x-a,z-b)<3.35)||z>9&&(Math.abs(Math.abs(x)-10.2)<1.9||Math.abs(z-14)<1.5&&x>10))continue;
  trees.push([x,z]);tree(x,z,2.7+rand()*2.9)
 }
 for(let i=0;i<370;i++){
  let x=rand()*68-34,z=rand()*62-31;
  if(Math.abs(x)<6.65||Math.abs(z-3.55)<6.65||(x+z<0&&Math.abs(z-x)<12.4)||Math.hypot(x-17.4,z-14)<5||z>9&&(Math.abs(Math.abs(x)-10.2)<1.35||Math.abs(z-14)<1.4&&x>10))continue;
  const w=.38+rand()*.85;
  mesh(city,leaf,pick([0x409361,0x78a64b,0x468853]),x,.25,z,w,.73*w,w)
 }
 function lamp(x,z,a){
  let g=group(city,x,0,z);g.rotation.y=a;
  pole(g,0x3c5362,0,2.15,0,.12,4.3,.12);pole(g,0x40525c,0,.36,0,.27,.72,.27);
  box(g,0x3c5362,0,4.3,.6,.12,.13,1.32);box(g,0x485b69,0,4.25,1.33,.42,.18,.84);box(g,flat(0xffedb5),0,4.14,1.33,.35,.08,.76);
 }
 for(let s of [-1,1]){
  for(let x of [-30,-21,10,22,32])lamp(x,3.55+s*4.68,s>0?pi:0);
  for(let z of [13,25,-25])lamp(s*4.72,z,-s*pi/2);
 }
 lamp(4.74,-8,-pi/2);
 // Batch static geometry by material for inexpensive orbiting.
 city.updateMatrixWorld(true);
 const batches=new Map();
 city.traverse(o=>{if(!o.isMesh)return;let key=o.material.uuid+o.geometry.uuid;if(!batches.has(key))batches.set(key,[]);batches.get(key).push(o)});
 for(const ms of batches.values()){
  const m=new T.InstancedMesh(ms[0].geometry,ms[0].material,ms.length);
  ms.forEach((v,i)=>m.setMatrixAt(i,v.matrixWorld));m.castShadow=m.receiveShadow=true;scene.add(m)
 }
 scene.remove(city);
 const overlay=document.createElement('div');overlay.className='labels';el.append(overlay);
 const pins=[];
 function pin(pt,text,cls,col,cb){
  const p=document.createElement('button');p.className=cls;p.textContent=text;p.style.setProperty('--pin',col);p.onclick=cb;
  overlay.append(p);pins.push({pt,p});return p;
 }
 let onSelect=()=>{};
 function car(i){
  // Local +Z is the nose. Separate body panels, glass, wheel rims and lights.
  const g=group(),paint=colors[i],dark=0x182735;
  box(g,dark,0,.49,0,1.98,.37,4.1);
  box(g,paint,0,.83,0,2.1,.64,4.23);
  box(g,paint,0,1.12,1.48,2,.14,1.15);
  box(g,0x243b50,0,1.39,-.23,1.88,.59,2.49);
  let glass=box(g,0x3c5a6e,0,1.4,1.04,1.85,.13,.89);glass.rotation.x=.81;
  glass=box(g,0x354e60,0,1.39,-1.54,1.84,.12,.82);glass.rotation.x=-.96;
  box(g,paint,0,1.74,-.27,1.91,.145,2.19);
  if(i===2||i===0)box(g,0x345368,0,1.82,-.18,1.5,.04,1.14);
  box(g,0x24313d,0,.64,2.124,1.03,.22,.07);
  for(let s of [-1,1]){
   box(g,paint,.96*s,1.37,-.3,.08,.56,.11);
   box(g,paint,.95*s,1.36,-1.38,.08,.54,.12);
   box(g,dark,1.088*s,1.2,.89,.26,.17,.22);
   box(g,flat(0xfffadd),.72*s,.92,2.13,.53,.2,.08);
   box(g,flat(0xff4741),.69*s,.94,-2.14,.6,.22,.07);
   for(let z of [-1.32,1.32]){
    pole(g,0x18212e,s, .44,z,.84,.23,.84).rotation.z=pi/2;
    pole(g,0xbdc7cb,1.125*s,.44,z,.47,.035,.47).rotation.z=pi/2
   }
  }
  g.visible=false;return g;
 }
 function position(o,path,t){o.position.copy(path.at(t));o.rotation.y=path.ang(t)}
 const lanes=paths.map((path,i)=>{
  const {at,stop}=path,color=colors[i];
  const trail=group();
  let points=[];for(let t=stop-17;t<=path.end+7;t+=.25)points.push(at(t).setY(.058+i*.009));
  const lineGeo=new T.TubeGeometry(new T.CatmullRomCurve3(points),200,.105,6,false);
  const lineMat=new T.MeshBasicMaterial({color,transparent:true,opacity:.85});
  mesh(trail,lineGeo,lineMat,0,0,0);
  for(let t=stop-11;t<path.end;t+=8.7){
   const b=group(trail);position(b,path,t);
   for(let k of [-1,1])box(b,lineMat,k*.32,.2,0,.225,.06,1.02).rotation.y=-k*.78
  }
  const g=group();position(g,path,stop);
  box(g,0x162f40,0,.046,0,3.33,.07,4.71);
  const pad=new T.MeshBasicMaterial({color:0x99aabc});
  for(const s of [-1,1]){
   box(g,pad,1.49*s,.12,0,.17,.07,4.38);
   box(g,pad,0,.12,2.12*s,3.09,.07,.15);
   for(let j=-1;j<2;j++)box(g,pad,1.29*s,.12,.57*j,.34,.075,.22)
  }
  const side=[1,1,1,-1,-1][i];
  const mount=group(g,side*1.72,0,2.95);
  pole(mount,0x263344,0,1.56,0,.155,3.12,.155);
  pole(mount,0x495867,0,.33,0,.34,.66,.34);
  const head=group(scene);head.position.copy(mount.getWorldPosition(new T.Vector3()));head.position.y=3.12;
  box(head,0x142232,0,0,0,1.06,2.12,.59);
  let bulbs=[0,1].map(k=>{
   const y=k?-.47:.47;
   pole(head,0x0b1623,0,y,.31,.89,.22,.89).rotation.x=pi/2;
   let b=mesh(head,new T.SphereGeometry(.368,16,10),flat(0x364452),0,y,.45,1,1,.46);return b
  });
  const a=at(stop-4.1);a.y=1.48;
  const tag=pin(a,names[i],'laneTag',color,()=>onSelect(i));
  return {path,trail,lineMat,head,pad,bulbs,tag,car:car(i)}
 });
 // Intersect the sampled route segments in the road plane. One lane pair
 // can yield two different points, both linked to the same safety rule.
 const samples=paths.map(path=>Array.from({length:321},(_,i)=>path.at(path.stop+i/10)));
 function crossings(a,b){
  const points=[];
  for(let i=1;i<a.length;i++){
   const u=a[i-1], dx=a[i].x-u.x, dz=a[i].z-u.z;
   for(let j=1;j<b.length;j++){
    const v=b[j-1], ex=b[j].x-v.x, ez=b[j].z-v.z;
    const det=dx*ez-dz*ex;
    if(Math.abs(det)<1e-10)continue;
    const t=((v.x-u.x)*ez-(v.z-u.z)*ex)/det;
    const r=((v.x-u.x)*dz-(v.z-u.z)*dx)/det;
    if(t<0||t>1||r<0||r>1)continue;
    const pt=V(u.x+t*dx,u.z+t*dz,.32);
    if(!points.some(p=>p.distanceTo(pt)<.03))points.push(pt);
   }
  }
  return points;
 }
 const areas=pairs.flatMap(([a,b],k)=>crossings(samples[a],samples[b]).map(pt=>{
  const m=mesh(scene,new T.RingGeometry(.19,.27,24),flat(0xffffff),pt.x,.24,pt.z);
  m.rotation.x=-pi/2;
  const leader=document.createElement('span');
  leader.className='leader';
  overlay.append(leader);
  const tag=pin(pt,zones[k],k<3?'zoneTag':'zoneTag extra','#fff',()=>onSelect(5+k));
  return {k,pt,m,tag,leader};
 }));
 function layoutAreas(){
  const gap=width<530?26:34;
  const mid=V(-1,-1).project(camera);
  const cx=(1+mid.x)*width/2;
  for(const side of [-1,1]){
   const column=areas.filter(({k})=>side===-1?[1,3,4].includes(k):[0,2,5].includes(k));
   for(const a of column){
    const v=a.pt.clone().project(camera);
    a.x=(1+v.x)*width/2;
    a.y=(1-v.y)*height/2;
   }
   column.sort((a,b)=>a.y-b.y);
   const edge=side<0?Math.min(...column.map(a=>a.x)):Math.max(...column.map(a=>a.x));
   const x=cx+side*Math.max(Math.abs(edge-cx)+gap*1.25,Math.min(width*.15,95));
   let prev=-Infinity;
   for(const a of column){
    a.labelY=Math.max(prev+gap,a.y);prev=a.labelY;
   }
   const shift=(prev-column.at(-1).y)/2;
   for(const a of column){
    const y=a.labelY-shift,dx=x-a.x,dy=y-a.y;
    Object.assign(a.tag.style,{left:x+'px',top:y+'px'});
    Object.assign(a.leader.style,{left:a.x+'px',top:a.y+'px',width:Math.hypot(dx,dy)+'px',
     transform:'rotate('+Math.atan2(dy,dx)+'rad)'});
   }
  }
 }
 let az=-.24,tilt=.87,zoom=1,center=V(-2.8,-2.8),focus=-1,show=true,dirty=true;
 let width,height,scale;
 function resize(){
  width=el.clientWidth;height=el.clientHeight;
  renderer.setSize(width,height);
  scale=Math.min(width/51,height/41);dirty=true;
 }
 new ResizeObserver(resize).observe(el);resize();
 function updateCamera(){
  camera.position.copy(center).add(V(Math.sin(az)*Math.cos(tilt)*90,Math.cos(az)*Math.cos(tilt)*90,Math.sin(tilt)*90));
  camera.left=-width/(scale*zoom*2);camera.right=-camera.left;
  camera.top=height/(scale*zoom*2);camera.bottom=-camera.top;
  camera.lookAt(center);camera.updateProjectionMatrix();camera.updateMatrixWorld();
  for(let l of lanes)l.head.quaternion.copy(camera.quaternion);
  layoutAreas();
  for(let {pt,p} of pins){
   if(p.classList.contains('zoneTag'))continue;
   const v=pt.clone().project(camera);
   p.style.left=(1+v.x)*50+'%';p.style.top=(1-v.y)*50+'%'
  }
 }
 function filter(){
  lanes.forEach((l,i)=>{
   let current=focus===i||focus>=5&&pairs[focus-5].includes(i);
   l.trail.visible=show;l.lineMat.opacity=current?1:focus===-1?.79:.12;
   l.tag.classList.toggle('selected',current);
  });
  areas.forEach(({k,tag,leader})=>{
   tag.classList.toggle('selected',focus===5+k);
   leader.classList.toggle('selected',focus===5+k);
  });
  dirty=true
 }
 let drag;
 const cv=renderer.domElement;
 cv.onpointerdown=e=>{drag=[e.clientX,e.clientY,az,tilt];cv.setPointerCapture(e.pointerId)};
 cv.onpointermove=e=>{if(!drag)return;az=drag[2]-(e.clientX-drag[0])*.009;tilt=T.MathUtils.clamp(drag[3]+(e.clientY-drag[1])*.007,.4,1.568);dirty=true};
 cv.onlostpointercapture=()=>drag=null;
 function magnify(x){zoom=T.MathUtils.clamp(zoom*x,.7,1.95);dirty=true}
 cv.onwheel=e=>{e.preventDefault();magnify(Math.exp(-e.deltaY*.001))};
 return {
  set select(cb){onSelect=cb},
  focus(i){focus=i;filter()},
  paths(v){show=v;filter()},
  view(top){az=top?0:-.24;tilt=top?1.568:.87;zoom=1;dirty=true},
  magnify,
  state(f){
   lanes.forEach((l,i)=>{
    l.pad.color.set(f.sense[i]?0x4eefff:0x8c9fb0);
    l.bulbs.forEach((b,k)=>b.material=flat(f.light[i]===k?(k?0x32ff8c:0xff3635):0x374458))
   });
   areas.forEach(({k,m,tag,leader})=>{
    let risk=pairs[k].every(i=>f.light[i]);m.material=flat(risk?0xff3d24:0xe9f7fe);
    tag.classList.toggle('alarm',risk);
    leader.classList.toggle('alarm',risk);
   });dirty=true
  },
  render(cars,time){
   let changed=dirty;
   if(dirty)updateCamera();
   cars.forEach((m,i)=>{
    const l=lanes[i],p=l.path;
    if(!m){if(l.car.visible)changed=true;l.car.visible=false;return}
    const u=T.MathUtils.clamp((time-m.t)/m.duration,0,1);
    let t=m.kind==='in'?p.stop-14*(1-u)**1.55:m.kind==='go'?p.stop+(p.end-p.stop)*u**1.3:p.stop;
    if(!l.car.visible||l.car.userData.t!==t){
     l.car.visible=true;l.car.userData.t=t;position(l.car,p,t);changed=true
    }
   });
   if(changed)renderer.render(scene,camera);dirty=false
  }
 };
}

