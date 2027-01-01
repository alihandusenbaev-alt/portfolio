import {environment,garage} from './world.js'
export default function studio(ctx){
const {T,scene,renderer,camera,canvas,layers,villa,el,furniture,mat,finish,oak,steel,linen,leather,stone,frame,white,soft,cyl,sphere,cube,bronze,lamp,edit,go,resize,getRoom,isFlying,look,keys}=ctx
const work=el('work'),bar=el('furnBar'),labels=el('labels'),floorBar=el('floorBar')
const storage='nova.studio.2.'+villa
let timer
function message(text){
 clearTimeout(timer);el('saveMsg').hidden=false;el('saveMsg').textContent=text
 timer=setTimeout(()=>el('saveMsg').hidden=true,2400)
}
function read(key,fallback){try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}}
function write(key,value){try{localStorage.setItem(key,JSON.stringify(value));return true}catch{message('Браузер не разрешает сохранение');return false}}
let plan=0,design=false,blend=0,cut=10,selected=null,drag=null
const history=[],items=new Map(),ray=new T.Raycaster(),pointer=new T.Vector2()
const highlight=new T.Box3Helper(new T.Box3(),0xffc36c)
highlight.material.depthTest=false;highlight.renderOrder=99;highlight.visible=false;scene.add(highlight)
const fabric=[null,linen,leather,oak,steel,stone]
const defaults=furniture.map(({items,label},id)=>{
 const b=new T.Box3()
 for(const {geo,matrix} of items){
  geo.computeBoundingBox();b.union(geo.boundingBox.clone().applyMatrix4(matrix))
 }
 const c=b.getCenter(new T.Vector3()),base=b.min.y>3?3.98:.3
 for(const item of items)item.matrix.premultiply(new T.Matrix4().makeTranslation(-c.x,-base,-c.z))
 return {id,x:c.x,z:c.z,y:base,angle:0,label}
})
let state=read(storage,defaults.map(o=>({...o})))
function save(){write(storage,state)}
function snapshot(){history.push(JSON.stringify(state));if(history.length>35)history.shift()}
const leaf=mat(0x497442),clay=mat(0xb0664b)
function model(type){
 const list=[]
 function add(m,x,y,z,w,h,d,geo=soft,rz=0){
  const o=new T.Object3D();o.position.set(x,y,z);o.rotation.z=rz;o.scale.set(w,h,d);o.updateMatrix()
  list.push({m,geo,matrix:o.matrix})
 }
 if(type==='Растение'){
  add(clay,0,.27,0,.52,.54,.52,cyl)
  for(let i=0;i<15;i++){
   const a=i*2.4
   add(leaf,.22*Math.cos(a),.81+.19*Math.sin(i),.22*Math.sin(a),.19,.91,.19,sphere,-.55*Math.cos(a))
  }
 }else if(type==='Торшер'){
  add(bronze,0,.04,0,.48,.08,.48,cyl);add(bronze,0,.8,0,.036,1.6,.036,cyl)
  add(lamp,0,1.6,0,.53,.45,.53,cyl)
 }else if(type==='Ваза'){
  add(white,0,.38,0,.55,.76,.55,sphere);add(white,0,.75,0,.25,.31,.25,cyl)
 }else if(type==='Столик'){
  add(bronze,0,.24,0,.54,.48,.54,cyl);add(oak,0,.5,0,1.48,.105,1.48,cyl)
 }else if(type==='Кровать'){
  add(oak,0,.2,0,2.18,.39,2.29);add(linen,0,.52,0,2.12,.32,2.23)
  add(leather,0,.71,.63,2.15,.12,.75)
  for(let x of [-.52,.52])add(white,x,.78,-.69,.89,.23,.52)
 }else{
  let w=type==='Диван'?2.8:type==='Кресло'?1.04:1.65
  for(let x of [-1,1])for(let z of [-1,1])add(bronze,x*(w/2-.12),.13,z*.32,.069,.26,.069,cyl)
  add(leather,0,.4,0,w,.36,.94)
  if(type!=='Банкетка'){
   add(leather,0,.76,-.37,w,.68,.24)
   for(let x of [-1,1])add(leather,x*(w/2-.08),.63,0,.17,.39,.9)
  }
 }
 return list
}
function dispose(id){
 const g=items.get(id);if(!g)return
 scene.remove(g)
 for(let m of g.children){m.dispose();if(m.userData.custom)m.material.dispose()}
 items.delete(id)
}
function create(s){
 dispose(s.id)
 const group=new T.Group()
 const list=s.type?model(s.type):furniture[s.id].items
 const batches=new Map()
 for(const {m,geo,matrix} of list){
  if(!batches.has(m))batches.set(m,new Map())
  let map=batches.get(m)
  if(!map.has(geo))map.set(geo,[])
  map.get(geo).push(matrix)
 }
 for(const [m,map] of batches)for(const [g,matrices] of map){
  const custom=(s.color||s.fabric)&&m!==lamp
  const material=custom?finish(fabric[s.fabric]||m):m
  if(custom&&s.color)material.color.set(s.color)
  const mesh=new T.InstancedMesh(g,material,matrices.length)
  matrices.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix))
  mesh.castShadow=true;mesh.receiveShadow=true;mesh.userData={custom,id:s.id}
  group.add(mesh)
 }
 scene.add(group);items.set(s.id,group)
 group.userData.bounds=new T.Box3().setFromObject(group)
 position(s)
}
function position(s){
 const group=items.get(s.id);group.position.set(s.x,s.y,s.z);group.rotation.y=s.angle
 group.updateMatrixWorld(true)
 if(s===selected)highlight.box.setFromObject(group)
 renderer.shadowMap.needsUpdate=true
}
function rebuild(){
 for(let id of items.keys())dispose(id)
 state.forEach(create);select(null)
}
function select(s){
 selected=s;highlight.visible=!!s
 if(s)highlight.box.setFromObject(items.get(s.id))
 el('chosen').textContent=s?(s.type||s.label):'Выберите предмет'
 el('fabric').selectedIndex=s?.fabric||0;el('paint').value=s?.color||'#dbc5ab'
 for(const id of ['rotateObj','swap','fabric','paint','deleteObj'])el(id).disabled=!s
 el('undoObj').disabled=!history.length
}
rebuild()
function mutate(patch){
 if(!selected)return
 snapshot();Object.assign(selected,patch);create(selected);select(selected);save()
}
el('rotateObj').onclick=()=>mutate({angle:selected.angle+Math.PI/6})
el('fabric').onchange=e=>mutate({fabric:e.target.selectedIndex})
el('paint').onchange=e=>mutate({color:e.target.value})
el('swap').onchange=e=>{
 const value=e.target.value;e.target.selectedIndex=0;if(!value)return
 mutate(value==='Оригинал'?{type:defaults[selected.id]?null:selected.label,color:null,fabric:0}:{type:value})
}
el('deleteObj').onclick=()=>{
 snapshot();dispose(selected.id);state=state.filter(o=>o!==selected);select(null);save();renderer.shadowMap.needsUpdate=true
}
el('undoObj').onclick=()=>{if(history.length){state=JSON.parse(history.pop());rebuild();save()}}
const floor=()=>plan|| (getRoom()===2?2:1)
el('addItem').onchange=e=>{
 const type=e.target.value;e.target.selectedIndex=0;if(!type)return
 snapshot()
 const p=camera.getWorldDirection(new T.Vector3()).multiplyScalar(1.6).add(camera.position)
 const s={id:Date.now(),label:type,type,angle:0,x:plan?0:T.MathUtils.clamp(p.x,-6,5),z:plan?2.7:T.MathUtils.clamp(p.z,-.4,2.8),y:floor()===1?.3:3.98}
 state.push(s);create(s);select(s);save()
}
function setRay(e){
 pointer.set(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2)
 ray.setFromCamera(pointer,camera)
}
function ground(y){
 return ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),-y),new T.Vector3())
}
canvas.addEventListener('pointerdown',e=>{
 if(!design&&!plan)return
 setRay(e)
 if(design){
  const choices=state.filter(s=>(s.y>3?2:1)===floor()).map(s=>items.get(s.id))
  const hit=ray.intersectObjects(choices,true)[0]
  select(hit?state.find(s=>s.id===hit.object.userData.id):null)
  if(selected){
   const start=ground(selected.y)
   if(start)drag={start,x:selected.x,z:selected.z,id:e.pointerId}
   if(e.isTrusted)canvas.setPointerCapture(e.pointerId)
  }
 }
 if(plan||selected)e.stopImmediatePropagation()
},true)
canvas.addEventListener('pointermove',e=>{
 if(!drag||drag.id!==e.pointerId||!selected)return
 setRay(e);const p=ground(selected.y);if(!p)return
 if(!drag.changed){if(p.distanceTo(drag.start)<.025)return;snapshot();drag.changed=true}
 const limit=selected.y>3?(villa==='nordic'?4.7:5.9):7.61
 selected.x=T.MathUtils.clamp(drag.x+p.x-drag.start.x,-limit,limit)
 selected.z=T.MathUtils.clamp(drag.z+p.z-drag.start.z,-.8,selected.y>3?2.6:3.3)
 position(selected);e.stopImmediatePropagation()
},true)
canvas.addEventListener('lostpointercapture',()=>{if(drag){drag=null;select(selected);save()}})
canvas.addEventListener('wheel',e=>{if(plan)e.stopImmediatePropagation()},true)
function designing(on){
 design=on;bar.hidden=!on;document.body.classList.toggle('design',on);el('arrange').classList.toggle('on',on)
 labels.hidden=on||!plan;select(null)
 if(on)message('Нажмите на предмет и перетащите его')
}
function stop(instant=false){
 renderer.shadowMap.needsUpdate=true
 if(instant===true)blend=0
 plan=0;designing(false);floorBar.hidden=true;work.hidden=true
 document.body.classList.remove('plan')
}
function showPlan(n,editing=false){
 if(isFlying())return
 work.hidden=true;edit(false);plan=n;floorBar.hidden=false;document.body.classList.add('plan')
 el('level1').classList.toggle('on',n===1);el('level2').classList.toggle('on',n===2)
 labels.replaceChildren()
 const areas={solis:[32,18,28,19],aurora:[37,21,31,22],nordic:[26,14,23,15]}[villa]
 const zones=n===1?[['Кухня',-5.65,1,1],['Гостиная',-1.59,0,0],['Столовая',4.33,3,3]]:[['Спальня',-1.93,2,2],['Лаунж',2.94,4,3]]
 for(let [name,x,i,j] of zones){
  const b=document.createElement('button')
  b.innerHTML=name+'<span>≈ '+areas[j]+' м²</span>'
  b.dataset.x=x;b.onclick=()=>go(i);labels.append(b)
 }
 designing(editing)
}
el('level1').onclick=()=>showPlan(1,design)
el('level2').onclick=()=>showPlan(2,design)
el('leavePlan').onclick=stop
el('arrange').onclick=()=>designing(!design)
el('walkEdit').onclick=()=>designing(true)
el('endEdit').onclick=()=>designing(false)
el('more').onclick=()=>{edit(false);work.hidden=!work.hidden}
el('planBtn').onclick=()=>showPlan(1)
el('studioBtn').onclick=()=>showPlan(1,true)
document.addEventListener('pointerdown',e=>{if(!work.contains(e.target)&&!el('more').contains(e.target))work.hidden=true})
const clip=new T.Plane(new T.Vector3(0,-1,0),10),planes=[clip],empty=[]
const topPosition=new T.Vector3(),topRotation=new T.Quaternion().setFromEuler(new T.Euler(-Math.PI/2,0,0))
function planFrame(dt){
 blend=T.MathUtils.damp(blend,plan?1:0,5,dt)
 if(!plan&&blend<.001)blend=0
 if(plan&&blend>.999)blend=1
 cut=T.MathUtils.damp(cut,blend<.4?11:plan===1?2.62:plan===2?6.05:11,8,dt)
 clip.constant=cut
 renderer.clippingPlanes=blend?planes:empty
 for(let m of layers.get('roofLift')||[])m.position.y=blend*6
 if(!blend)return
 scene.fog.near=140;scene.fog.far=205
 const fov=43
 const height=Math.max(19,26/camera.aspect)
 camera.position.lerp(topPosition.set(0,height+2,.7),blend)
 camera.quaternion.slerp(topRotation,blend)
 camera.fov=T.MathUtils.lerp(camera.fov,fov,blend);camera.updateProjectionMatrix();camera.updateMatrixWorld()
 labels.style.opacity=String(Math.max(0,blend*5-4))
 for(let b of labels.children){
  let p=new T.Vector3(Number(b.dataset.x),plan===1?.38:4.1,-.44).project(camera)
  b.style.left=(p.x+1)*50+'%';b.style.top=(1-p.y)*50+'%'
 }
}
function blocked(x,z,up){
 for(const s of state){
  if((s.y>3)!==up||(s.type||s.label)==='Ковёр')continue
  const b=items.get(s.id).userData.bounds,dx=x-s.x,dz=z-s.z
  const c=Math.cos(s.angle),sn=Math.sin(s.angle)
  if(Math.abs(c*dx-sn*dz)<b.max.x+.13&&Math.abs(sn*dx+c*dz)<b.max.z+.13)return true
 }
 return false
}
function escape(){if(design){designing(false);return true}if(plan||!work.hidden){stop();return true}return false}
const stick=el('stick')
function release(){for(let k of ['KeyW','KeyS','KeyA','KeyD'])keys.delete(k)}
function steer(e){
 release()
 const r=stick.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2
 if(Math.abs(x)>10)keys.add(x<0?'KeyA':'KeyD')
 if(Math.abs(y)>10)keys.add(y<0?'KeyW':'KeyS')
}
stick.onpointerdown=e=>{stick.setPointerCapture(e.pointerId);steer(e)}
stick.onpointermove=e=>{if(stick.hasPointerCapture(e.pointerId))steer(e)}
stick.onlostpointercapture=release
const prefs=read(storage+'.world',{})
const saveWorld=()=>{const {focus,...data}=prefs;write(storage+'.world',data)}
const weatherTick=environment(ctx,prefs,saveWorld),garageTick=garage(ctx,prefs,saveWorld)
const q=el('quality')
const {graphics}=ctx,{mobile}=graphics
const cores=navigator.hardwareConcurrency||6,ram=navigator.deviceMemory||6
const initial=cores<=4||ram<=3?0:cores>=8&&ram>=6?2:1
const auto=4
const saved=read('nova.quality',mobile?auto:2)
q.selectedIndex=Number.isInteger(saved)&&saved>=0&&saved<=auto?saved:mobile?auto:2
function quality(level){
 graphics.level=level
 graphics.scale=1
 q.dataset.level=level
 ctx.setFiltering(level)
 const samplesAA=(mobile?[0,0,2,4]:[0,2,4,4])[level]
 ctx.rt.samples=Math.min(renderer.capabilities.maxSamples,samplesAA);ctx.rt.dispose()
 const size=Math.min(renderer.capabilities.maxTextureSize,(mobile?[1024,1536,2048,3072]:[768,1536,3072,4096])[level])
 const shadow=ctx.sun.shadow
 shadow.mapSize.set(size,size);shadow.map?.dispose();shadow.map=null
 renderer.shadowMap.needsUpdate=true
 const reflection=ctx.water.getRenderTarget(),w=(mobile?[384,768,1024,1280]:[384,640,1024,1536])[level]
 reflection.setSize(w,w*.625)
 if(!ctx.grade.userData.source)ctx.grade.userData.source=ctx.grade.fragmentShader
 const samples=(mobile?[4,8,12,16]:[1,8,16,24])[level]
 const strength=(mobile?[.48,.34,.25,.19]:[0,.34,.19,.135])[level]
 ctx.grade.fragmentShader=ctx.grade.userData.source.replace('i<16','i<'+samples).replace('occ*.19','occ*'+strength.toFixed(3))
 ctx.grade.needsUpdate=true;resize()
}
// Count complete frames only after shader compilation. Recover more slowly than we downshift.
let since=0,frames=0,fast=0,slow=0
function resetWindow(){since=frames=fast=slow=0}
document.addEventListener('visibilitychange',resetWindow)
function sampleFrame(now){
 if(q.selectedIndex!==auto||document.hidden)return
 if(!since)since=now+3000
 if(now<since)return
 frames++
 if(now-since<2000)return
 const fps=frames*1000/(now-since)
 since=now;frames=0
 slow=fps<29?slow+1:0
 fast=fps>48?fast+1:0
 const level=graphics.level
 if(slow>=2){
  if(level>0)quality(level-1)
  else if(graphics.scale===1){graphics.scale=.8;resize()}
  else return
 }else if(fast>=4){
  if(graphics.scale<1){graphics.scale=1;resize()}
  else if(level<2)quality(level+1)
  else return
 }else return
 resetWindow()
}
function applyChoice(){
 resetWindow()
 quality(q.selectedIndex===auto?initial:q.selectedIndex)
}
q.onchange=()=>{applyChoice();write('nova.quality',q.selectedIndex)}
applyChoice()
const snapshotKey=storage+'.saved',external='nova.luxury.1.'+villa
el('storeBtn').onclick=()=>{
 ctx.saveVilla();save();saveWorld()
 if(write(snapshotKey,{exterior:read(external,{}),furniture:state,world:read(storage+'.world',{})})){
  message('Вариант сохранён в этом браузере')
  el('loadBtn').disabled=false
 }
}
el('loadBtn').disabled=!read(snapshotKey,null)
el('loadBtn').onclick=()=>{
 const saved=read(snapshotKey,null);if(!saved)return
 for(const f of ctx.fields)if(f.id in saved.exterior){
  if(f.type==='checkbox')f.checked=saved.exterior[f.id]
  else f.value=saved.exterior[f.id]
 }
 prefs.focus=false;prefs.open=false;prefs.lit=false;Object.assign(prefs,saved.world)
 el('weather').selectedIndex=prefs.weather||0;el('weather').onchange()
 garageTick.sync()
 ctx.configure();ctx.saveVilla()
 state=saved.furniture;history.length=0;rebuild();save()
 renderer.shadowMap.needsUpdate=true
 work.hidden=true;message('Сохранённый вариант восстановлен')
}
el('pdfBtn').onclick=async()=>{
 work.hidden=true
 try{
  const {sheet,download}=await import('./offer.js')
  const names=[...new Set(state.filter(s=>s.fabric).map(s=>el('fabric').options[s.fabric].textContent))]
  el('interiorInfo').textContent=state.length+' предм. · '+(names.join(', ')||'Авторская отделка')
  const offer=sheet(ctx.renderOffer(),el)
  download(offer,document.querySelector('h1').textContent)
 }catch(err){console.error(err);message('Не удалось подготовить PDF')}
}
return {sampleFrame,stop,escape,blocked,get focus(){return prefs.focus},set focus(v){prefs.focus=v},tick(dt){weatherTick(dt,!!plan);garageTick(dt);planFrame(dt)}}
}
