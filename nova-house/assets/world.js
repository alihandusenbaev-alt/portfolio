export function environment({T,scene,el,time,day,lawn,foliage,renderer,mat,frame,sun,skyLight,tile},prefs,save){
 const mode=el('weather')
 mode.selectedIndex=prefs.weather||0
 const count=9600,coords=new Float32Array(count*3)
 for(let j=0;j<coords.length;j++)coords[j]=Math.random()
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.BufferAttribute(coords,3))
 const snow={value:0},wind={value:1}
 const precip=new T.Points(g,new T.ShaderMaterial({
  uniforms:{time,snow,wind},transparent:true,depthWrite:false,
  vertexShader:`uniform float time,snow,wind;varying float alpha;
  void main(){
   vec3 p=position;
   p.y=fract(p.y-time*mix(.75,.078,snow)) * 22.;
   p.x=fract(p.x+time*.037*wind)*66.-33.+snow*sin(time*1.4+p.y*.54);
   p.z=p.z*66.-30.;
   vec4 mv=modelViewMatrix*vec4(p,1.);
   gl_Position=projectionMatrix*mv;
   gl_PointSize=clamp(mix(200.,68.,snow)/(-mv.z),1.6,32.);
   alpha=clamp(-mv.z*.42,0.,1.)*mix(.57,.88,snow);
   if(abs(p.x)<9.45 && abs(p.z)<5. && p.y<7.7) alpha=0.;
   if(p.x>9. && p.x<15.7 && abs(p.z)<4.6 && p.y<3.8)alpha=0.;
  }`,
  fragmentShader:`uniform float snow; varying float alpha;
  void main(){
    vec2 p=gl_PointCoord-.5;
    float line=1.-smoothstep(.016,.099,abs(p.x-p.y*.19));
    float flake=1.-smoothstep(.12,.49,length(p));
    gl_FragColor=vec4(.76,.88,1.,alpha*mix(line*(1.-abs(p.y)),flake,snow));
  }`
 }))
 precip.frustumCulled=false;scene.add(precip)
 for(let m of foliage){
  m.onBeforeCompile=s=>{
   s.uniforms.windTime=time;s.uniforms.wind=wind
   s.vertexShader='uniform float windTime,wind;\n'+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    vec3 origin=instanceMatrix[3].xyz;
    transformed.x+=wind*.048*sin(windTime*1.58+origin.x*.61+origin.z*.34+position.y)*min(origin.y,3.);
   `)
  }
  m.needsUpdate=true
 }
 const birds=[]
 for(let j=0;j<7;j++){
  const b=new T.Group()
  for(let d of [-1,1]){
   const wing=new T.Mesh(new T.ConeGeometry(.085,.77,6),frame)
   wing.geometry.rotateZ(-d*Math.PI/2);wing.geometry.translate(.36*d,0,0)
   wing.scale.z=1.64;b.add(wing)
  }
  scene.add(b);birds.push(b)
 }
 const oldLawn=lawn.color.clone(),oldTile=tile.roughness
 const patch=lawn.onBeforeCompile
 lawn.onBeforeCompile=s=>{
  patch(s)
  s.uniforms.snowCover=snow
  s.fragmentShader='uniform float snowCover;\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.79,.87,.98)*(.81+.19*texture2D(map,vMapUv).g),snowCover);`)
 }
 lawn.customProgramCacheKey=()=>'lawnSnow'
 let weather=-1
 function change(){
  weather=mode.selectedIndex;prefs.weather=weather;save()
  snow.value=weather===2?1:0;wind.value=weather===1?2.6:1
  precip.visible=weather===1||weather===2
  scene.fog.near=weather===3?6:precip.visible?21:39
  scene.fog.far=weather===3?53:precip.visible?76:114
  lawn.normalScale.setScalar(weather===2?.14:.6)
  lawn.color.copy(oldLawn)
  if(weather===2)lawn.color.set(0xe1edf5)
  if(weather===1)lawn.color.multiplyScalar(.49)
  lawn.roughness=weather===1?.31:1
  tile.roughness=weather===1?.22:oldTile
 }
 mode.onchange=change;change()
 return (dt,plan)=>{
  precip.visible=!plan&&(weather===1||weather===2)
  scene.fog.near=weather===3?6:precip.visible?21:39;scene.fog.far=weather===3?53:precip.visible?76:114
  const t=time.value,d=day.value,n=Math.max(-d,0),f=weather===0?1:weather===3?.34:.54
  scene.backgroundIntensity=(.65+.29*Math.max(d,0)-.586*n)*f
  sun.intensity=(3.5-2.78*n)*f
  scene.fog.color.set(weather===0?0x988f81:weather===1?0x788796:0xc2cbd2).lerp(new T.Color(0x111b31),n)
  precip.geometry.setDrawRange(0,[2100,4500,8200,9600][el('quality').selectedIndex])
  birds.forEach((b,i)=>{
   b.visible=!plan&&n<.5&&weather===0
   let a=t*.109+i*.023
   b.position.set(Math.sin(a)*35-i*.94,10+i*.54+Math.sin(t*.48+i),-Math.cos(a)*31+i*1.05)
   b.rotation.y=a+Math.PI/2
   b.children[0].rotation.z=Math.sin(t*5+i)*.48;b.children[1].rotation.z=-b.children[0].rotation.z
  })
 }
}

export function garage({T,scene,el,mat,soft,cube,cyl,frame,oak,steel,bronze,white,lamp,look,garageLight,renderer},prefs,save){
 const bay=new T.Group(),car=new T.Group()
 scene.add(bay);bay.position.set(12.36,.175,0);bay.add(car)
 car.position.set(0,0,.69)
 const enamel=new T.MeshPhysicalMaterial({color:0x536b78,metalness:.68,roughness:.19,clearcoat:1})
 const rubber=mat(0x121519,.73),pane=mat(0x172630,.095,.52),rim=mat(0xd8dadb,.23,.89)
 function mesh(parent,m,g,x,y,z,w,h,d){
  const a=new T.Mesh(g,m);a.position.set(x,y,z);a.scale.set(w,h,d)
  a.castShadow=true;a.receiveShadow=true;parent.add(a);return a
 }
 // Loft the body along longitudinal sections, rounding shoulders and wheel arches.
 function body(material,sections){
  const v=[],idx=[]
  for(let j=0;j<sections.length;j++){
   const [z,w,base,top,taper]=sections[j]
   const ring=[[-.93,0],[-1,.19],[-1,.67],[-.97,.83],[-taper,.97],[0,1],[taper,.97],[.97,.83],[1,.67],[1,.19],[.93,0],[0,0]]
   ring.forEach(([x,y],i)=>{
    v.push(w*x,base+y*(top-base),z)
    if(j){const a=(j-1)*12+i,b=(j-1)*12+(i+1)%12;idx.push(a,b,a+12,b,b+12,a+12)}
   })
  }
  const k=(sections.length-1)*12
  for(let i=1;i<11;i++)idx.push(0,i,i+1,k,k+i+1,k+i)
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(v,3));geo.setIndex(idx)
  geo.computeVertexNormals();material.side=T.DoubleSide
  mesh(car,material,geo,0,0,0,1,1,1)
 }
 body(enamel,[[-2.36,.76,.32,.91,.73],[-2.21,.98,.21,1.03,.81],[-1.54,1.02,.19,1.09,.76],[-.45,.97,.16,.97,.83],[.83,.99,.16,.95,.78],[1.52,1.028,.18,.97,.84],[2.19,.97,.18,.78,.77],[2.38,.8,.24,.66,.85]])
 body(pane,[[-1.88,.79,.94,1.05,.88],[-.91,.823,.94,1.49,.81],[-.44,.83,.91,1.55,.81],[.31,.83,.9,1.49,.81],[1.21,.88,.87,.98,.85]])
 mesh(car,enamel,soft,-.01,1.515,-.31,1.43,.088,1.28)
 mesh(car,rubber,soft,0,.437,2.352,1.53,.34,.098)
 for(let i=0;i<13;i++)mesh(car,steel,cube,(i-6)*.098,.44,2.411,.014,.242,.013)
 mesh(car,frame,soft,0,.225,2.29,1.89,.083,.29)
 mesh(car,white,soft,0,.314,2.427,.51,.122,.024)
 for(let d of [-1,1]){
  mesh(car,pane,soft,.688*d,.712,2.245,.507,.125,.124).rotation.y=.37*d
  mesh(car,lamp,soft,.69*d,.744,2.297,.462,.028,.051).rotation.y=.37*d
  mesh(car,enamel,soft,d*.968,1.057,.692,.264,.125,.19)
  mesh(car,enamel,soft,d*.81,1.204,-.24,.073,.58,.091)
  for(let z of [-1.49,1.51]){
   const wheel=new T.Group();wheel.position.set(.974*d,.372,z);car.add(wheel)
   mesh(wheel,rubber,cyl,0,0,0,.758,.228,.758).rotation.z=Math.PI/2
   mesh(wheel,frame,cyl,d*.117,0,0,.548,.028,.548).rotation.z=Math.PI/2
   for(let j=0;j<10;j++){
    let a=j*Math.PI/5
    mesh(wheel,rim,soft,.141*d,.13*Math.cos(a),.13*Math.sin(a),.034,.259,.035).rotation.x=a
   }
   mesh(wheel,rim,cyl,d*.154,0,0,.145,.043,.145).rotation.z=Math.PI/2
  }
 }
 const panels=[],gateWood=mat(0x623c28,.48)
 for(let i=0;i<16;i++)panels.push(mesh(bay,i===12?pane:gateWood,cube,0,0,0,5.34,.186,.12))
 const interior=new T.PointLight(0xffe4bf,0,9);interior.position.set(0,2.86,1.63);bay.add(interior)
 const bars=[-1.58,1.58].map(x=>mesh(bay,lamp,cube,x,3.04,0,.13,.042,5.7))
 const enabled=el('garage'),open=el('gateBtn'),light=el('garageLamp')
 let amount=prefs.open?1:0
 function focus(){
  if(!enabled.checked)enabled.click()
  look(.09,.048,14)
  prefs.focus=true
  if(innerWidth<=800)el("work").hidden=true
 }
 function sync(){
  open.textContent=prefs.open?'Закрыть ворота':'Открыть ворота'
  light.textContent=prefs.lit?'Выключить свет':'Включить свет'
  interior.intensity=prefs.lit?49:0
  bars.forEach(b=>b.visible=!!prefs.lit)
 }
 el('carView').onclick=()=>{focus();prefs.open=true;prefs.lit=true;sync();save()}
 open.onclick=()=>{focus();prefs.open=!prefs.open;sync();save()}
 light.onclick=()=>{focus();prefs.lit=!prefs.lit;sync();save()}
 sync()
 const tick=dt=>{
  bay.visible=enabled.checked
  if(!enabled.checked)prefs.focus=false
  if(!bay.visible)return
  const next=T.MathUtils.damp(amount,prefs.open?1:0,2.25,dt)
  if(Math.abs(amount-next)>.0001)renderer.shadowMap.needsUpdate=true
  amount=next
  panels.forEach((p,i)=>{
   const h=.1+i*.196+amount*3.58
   const r=.38,a=T.MathUtils.clamp((h-2.61)/r,0,Math.PI/2)
   p.position.y=Math.min(2.61,h)+Math.sin(a)*r
   p.position.z=3.74-r*(1-Math.cos(a))-Math.max(0,h-2.61-Math.PI*r/2)
   p.rotation.x=-a
  })
 }
 tick.sync=sync
 return tick
}

