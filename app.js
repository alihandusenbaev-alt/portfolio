const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)]
const canvas=$('canvas'), scene=$('.scene'), tabs=all('nav button'), pages=all('section')
const motion=matchMedia('(prefers-reduced-motion: reduce)')
if(location.protocol==='file:'){
 $('.nova a').onclick=event=>{
  event.preventDefault()
  $('.local-help').hidden=false
 }
}
const weak=navigator.hardwareConcurrency<=4||navigator.deviceMemory<=4
let count=weak?520:innerWidth<800?780:1100, ratio=Math.min(devicePixelRatio,weak?1.15:1.8)
let current=0,paused=motion.matches,time=0,start=0,duration=paused?0:1.65
const T=THREE, V=T.Vector3, rand=Math.random, tau=Math.PI*2
const world=new T.Scene(), camera=new T.OrthographicCamera(-1,1,1,-1,.1,15)
camera.position.z=5
const options={alpha:true,antialias:!weak}
const gl=canvas.getContext('webgl2',options)||canvas.getContext('webgl',options)
const renderer=gl?new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true}):null
const ctx=gl?null:canvas.getContext('2d')
const vertices=[],edges=[]
function face(a,b,c){vertices.push(...a,...b,...c);edges.push(1,0,0,0,1,0,0,0,1)}
const ring=Array.from({length:5},(_,i)=>[Math.cos(i*tau/5),.2*Math.sin(i*4),Math.sin(i*tau/5)])
ring.forEach((p,i)=>{
 const q=ring[(i+1)%5]
 face(p,[.27,2.15,-.18],q)
 face(q,[-.22,-1.45,.26],p)
})
const geo=new T.BufferGeometry()
geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
geo.setAttribute('edge',new T.Float32BufferAttribute(edges,3))
geo.computeVertexNormals()
const mat=new T.ShaderMaterial({
 transparent:true,side:T.DoubleSide,forceSinglePass:true,
 vertexShader:`
 attribute vec3 edge;
 varying vec3 n,e,pos;
 void main(){
 vec4 p=instanceMatrix*vec4(position,1.);
 pos=p.xyz;
 n=normalize(mat3(instanceMatrix)*normal);
 e=edge;
 gl_Position=projectionMatrix*modelViewMatrix*p;
 }`,
 fragmentShader:`
 varying vec3 n,e,pos;
 void main(){
 vec3 N=normalize(n);
 vec3 R=reflect(vec3(0.,0.,-1.),N);
 vec3 L=refract(vec3(0.,0.,-1.),faceforward(N,vec3(0.,0.,-1.),N),.65);
 float band=abs(dot(R,normalize(vec3(.5,.86,.3))));
 float shine=smoothstep(.70,.76,band)+.82*(1.-smoothstep(.035,.11,band));
 float rim=1.-smoothstep(.0,.048,min(min(e.x,e.y),e.z));
 float t=smoothstep(-.42,.48,pos.x-pos.y*.61+L.x*.48);
 vec3 ice=mix(vec3(.22,.65,1.),vec3(.65,.39,1.),t);
 float depth=smoothstep(-.7,.56,pos.z);
 vec3 color=ice*(.28+.72*abs(L.y)+.3*R.z)+vec3(.84,.92,1.)*(shine+rim*.62+pow(1.-abs(N.z),4.)*.6);
 color*=.52+.68*depth;
 gl_FragColor=vec4(color,.68+.25*depth);
 }`
})
const mesh=new T.InstancedMesh(geo,mat,1200)
mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
mesh.frustumCulled=false
world.add(mesh)
function shapes(i){
 const a=rand()*tau,b=rand()*tau,c=Math.cos(a),s=Math.sin(a)
 const r=.615*(i%5? .91+rand()*.12:Math.cbrt(rand()))
 const sphere=new V().randomDirection().multiplyScalar(r)
 const infinity=new V(.68*c,.68*s*c,.16*s).addScaledVector(new V().randomDirection(),.105*rand())
 const cube=new V(rand()*2-1,rand()*2-1,rand()*2-1)
 cube.setComponent(i%3,i%6<3?1:-1).multiplyScalar(.44)
 if(i%5<2)cube.setComponent((i+1)%3,rand()<.5?-.44:.44)
 const radius=.55+.111*Math.cos(b)
 const circle=new V(radius*c,radius*s,.111*Math.sin(b))
 const k=Math.floor(rand()*8),u=rand()
 const point=j=>new V(Math.cos(j*tau/8),0,Math.sin(j*tau/8))
 const diamond=point(k).lerp(point(k+1),u)
 const h=rand(),top=i%3===0
 diamond.multiplyScalar(.66*(top?1-.44*h:Math.sqrt(h)))
 diamond.y=top?.2+.24*h:-.66+.86*Math.sqrt(h)
 if(i%9===0){diamond.multiplyScalar(rand());diamond.y=.44}
 return [sphere,infinity,cube,circle,diamond]
}
const items=Array.from({length:1200},(_,i)=>{
 const from=new V().randomDirection().multiplyScalar(1.1+rand()*1.7)
 return {from,p:from.clone(),targets:shapes(i),a:rand()*tau,b:rand()*tau,speed:rand()*1.4-.7,size:.009+.028*rand()**2,stretch:.68+rand()*.9}
})
const dummy=new T.Object3D(),rotation=new T.Euler(),goal=new V(),mouse=new T.Vector2(),cursor=new T.Vector2()
const stars=new T.BufferGeometry(),dust=[]
for(let i=0;i<560;i++){
 const a=rand()*tau,r=rand()*.98
 dust.push(r*Math.sin(a),r*Math.cos(a),rand()*1.6-.8)
}
stars.setAttribute('position',new T.Float32BufferAttribute(dust,3))
const sky=new T.Points(stars,new T.PointsMaterial({size:.0038,color:0xb3d6ff,transparent:true,opacity:.58}))
world.add(sky)
// Moving highlights follow a subset of the actual shard centers.
const lights=new T.BufferGeometry()
const coords=new T.BufferAttribute(new Float32Array(36*3),3)
lights.setAttribute('position',coords)
const glints=new T.Points(lights,new T.ShaderMaterial({
 uniforms:{clock:{value:0},pixels:{value:0}},
 transparent:true,depthWrite:false,depthTest:false,blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,
 vertexShader:`
 uniform float clock,pixels;
 varying float power;
 void main(){
 power=pow(.5+.5*sin(clock*2.+position.x*32.+position.y*15.),6.);
 gl_PointSize=pixels*(.05+.087*power);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`,
 fragmentShader:`
 varying float power;
 void main(){
 vec2 d=abs(gl_PointCoord-.5)*2.;
 float r=length(d);
 float rays=exp(-min(d.x,d.y)*47.)*max(0.,1.-r);
 vec3 tint=mix(vec3(.26,.55,1.),vec3(.67,.33,1.),step(.5,fract(gl_FragCoord.x*.001)));
 gl_FragColor=vec4(tint*exp(-5.*r)+vec3(rays+exp(-22.*r)),power);
 }`
}))
glints.frustumCulled=false
glints.renderOrder=2
world.add(glints)
function resize(){
 const size=Math.round(scene.clientWidth*ratio)
 if(gl)renderer.setSize(size,size,false)
 else {canvas.width=canvas.height=size;ctx.setTransform(size/2,0,0,-size/2,size/2,size/2)}
 draw()
}
const orientation=new T.Quaternion()
let sizeFrom=1,sizeNow=1
function draw(){
 const f=duration?Math.min(1,(time-start)/duration):1
 const blend=f*f*(3-2*f),wave=Math.sin(Math.PI*f)
 const y=time*.115
 rotation.set([.13,.04,.37,.76,.22][current]+cursor.y*.18,
 [y,.23*Math.sin(y),.62+.43*Math.sin(y),.38*Math.sin(y),y][current]+cursor.x*.25,
 current===3?-.55:.04*Math.sin(y))
 orientation.setFromEuler(rotation)
 sizeNow=T.MathUtils.lerp(sizeFrom,current===4?1.12:current===2?.75:1,blend)
 mesh.count=count
 if(ctx)ctx.clearRect(-1,-1,2,2)
 const scale=Math.sqrt(1000/count)
 for(let i=0;i<count;i++){
 const {from,p,targets,a,b,speed,size,stretch}=items[i]
 goal.copy(targets[current]).applyQuaternion(orientation)
 p.lerpVectors(from,goal,blend)
 p.x+=wave*.11*Math.cos(a)+blend*.009*Math.sin(time+a)
 p.y+=wave*.11*Math.sin(a)+blend*.009*Math.cos(time+b)
 const dx=p.x-cursor.x,dy=p.y-cursor.y
 const push=active?Math.max(0,1-(dx*dx+dy*dy)*17)**2:.0
 dummy.position.copy(p)
 dummy.position.x+=push*dx
 dummy.position.y+=push*dy
 dummy.rotation.set(a+time*speed,b+time*.52,a+b+time*speed+push)
 const w=size*scale*sizeNow
 dummy.scale.set(w,w*stretch,w)
 if(gl){
 if(i<coords.count)coords.setXYZ(i,dummy.position.x,dummy.position.y,p.z)
 dummy.updateMatrix()
 mesh.setMatrixAt(i,dummy.matrix)
 }else{
 ctx.save();ctx.translate(dummy.position.x,dummy.position.y);ctx.rotate(dummy.rotation.z)
 ctx.globalAlpha=.65+p.z*.34
 ctx.fillStyle=p.x>p.y?'#ae99ff':'#7fcfff'
 ctx.beginPath();ctx.moveTo(0,w*2);ctx.lineTo(-w,0);ctx.lineTo(0,-w*1.4);ctx.lineTo(w,0);ctx.fill()
 ctx.fillStyle='#f6fbff';ctx.beginPath();ctx.moveTo(0,w*2);ctx.lineTo(w,0);ctx.lineTo(0,-w);ctx.fill();ctx.restore()
 }
 }
 if(gl){
 coords.needsUpdate=true
 glints.material.uniforms.clock.value=time
 glints.material.uniforms.pixels.value=canvas.width
 mesh.instanceMatrix.needsUpdate=true
 sky.rotation.z=time*.025
 renderer.render(world,camera)
 }
}
let active=false,frame,last=0,elapsed=0,samples=0
function animate(now){
 const dt=last?now-last:0
 last=now
 time+=Math.min(dt,65)/1000
 cursor.lerp(mouse,.075)
 draw()
 if(time>2&&dt>0&&time-start>=duration){
 elapsed+=dt;samples++
 if(elapsed>2400){
 const fps=samples*1000/elapsed
 if(fps<34&&(count>400||ratio>1)){
 count=Math.max(400,count-150);ratio=Math.max(1,ratio-.25);resize()
 }else if(fps>56&&count<1200)count=Math.min(1200,count+50)
 elapsed=samples=0
 }
 }
 frame=requestAnimationFrame(animate)
}
function run(){
 cancelAnimationFrame(frame)
 last=0
 $('.play').classList.toggle('paused',paused)
 $('.play').setAttribute('aria-label',paused?'Включить анимацию':'Приостановить анимацию')
 if(document.hidden)return
 if(paused)draw()
 else frame=requestAnimationFrame(animate)
}
function show(index,initial=false){
 if(!initial&&index===current)return
 current=index
 if(!initial){
 sizeFrom=sizeNow
 items.forEach(o=>o.from.copy(o.p))
 start=time;duration=paused?0:1.25
 }
 pages.forEach((p,i)=>{
 p.hidden=i!==index
 if(p.hidden)tabs[i].removeAttribute('aria-current')
 else tabs[i].setAttribute('aria-current','page')
 })
 $('footer b').textContent='0'+(index+1)
 $('.track div').style.width=(index+1)*20+'%'
 if(!paused){
 gsap.fromTo(pages[index].children,{opacity:0,y:20,filter:'blur(7px)'},{opacity:1,y:0,filter:'blur(0px)',duration:.64,stagger:.065,ease:'power3.out',overwrite:true,clearProps:'transform,filter,opacity'})
 if(initial)gsap.from('header,footer,.scene',{opacity:0,duration:.72})
 }else draw()
}
tabs.forEach((el,i)=>el.onclick=()=>show(i))
all('[data-go]').forEach(el=>el.onclick=()=>show(+el.dataset.go))
$('.prev').onclick=()=>show((current+4)%5)
$('.next').onclick=()=>show((current+1)%5)
$('.play').onclick=()=>{paused=!paused;run()}
motion.onchange=()=>{paused=motion.matches;if(paused)duration=0;run()}
document.addEventListener('visibilitychange',run)
window.addEventListener('resize',resize)
window.addEventListener('pointermove',e=>{
 const rect=scene.getBoundingClientRect()
 mouse.set((e.clientX-rect.left)*2/rect.width-1,1-(e.clientY-rect.top)*2/rect.height)
 active=mouse.length()<1.2
 mouse.clampScalar(-1,1)
})
document.documentElement.onpointerleave=()=>{mouse.set(0,0);active=false}
all('.glass,.cta').forEach(el=>{
 el.onpointermove=e=>{
 if(paused||e.pointerType!=='mouse')return
 const r=el.getBoundingClientRect()
 gsap.to(el,{x:(e.clientX-r.left-r.width/2)*.14,y:(e.clientY-r.top-r.height/2)*.24,duration:.3,overwrite:'auto'})
 }
 el.onpointerleave=()=>gsap.to(el,{x:0,y:0,duration:.35})
})
resize();show(0,true);run()

