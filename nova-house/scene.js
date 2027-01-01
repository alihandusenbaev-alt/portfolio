import * as T from 'three'
import {Reflector} from './Reflector.js'
import {RGBELoader} from './assets/RGBELoader.js'
import {RoundedBoxGeometry} from './assets/RoundedBoxGeometry.js'

const canvas=document.querySelector('canvas'),renderer=new T.WebGLRenderer({canvas,powerPreference:'high-performance'})
const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,.3,250),pi=Math.PI,C=x=>new T.Color(x)
let seed=147
const rand=()=> (seed=seed*16807%2147483647)/2147483647
const time={value:0},day={value:0}
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap
renderer.shadowMap.autoUpdate=false
const sun=new T.DirectionalLight(0xffd39d,3.5)
sun.position.set(-13,11,15);sun.castShadow=true
Object.assign(sun.shadow.camera,{left:-21,right:21,top:21,bottom:-21,far:55})
sun.shadow.mapSize.set(3072,3072);sun.shadow.normalBias=.015;sun.shadow.bias=-.0001;sun.shadow.radius=2.6
scene.add(sun,sun.target)
const skyLight=new T.HemisphereLight(0xffedde,0xd8ae85,.32)
scene.add(skyLight)
const mobile=!!navigator.userAgentData?.mobile || (navigator.maxTouchPoints>0 && matchMedia('(pointer:coarse)').matches)
const graphics={mobile,level:2,scale:1}
const loader=new T.TextureLoader()
const maps=new Map()
function setFiltering(level){
 const limit=renderer.capabilities.getMaxAnisotropy()
 const target=Math.min(limit,mobile?[2,4,8,12][level]:4)
 for(const t of maps.values()){
  if(t.anisotropy===target)continue
  t.anisotropy=target
  if(t.image)t.needsUpdate=true
 }
}
function texture(name,srgb=false){
 if(maps.has(name))return maps.get(name)
 const t=loader.load('assets/'+name+(name.startsWith('mobile/')?'.webp':'.jpg'))
 maps.set(name,t)
 t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4
 if(srgb)t.colorSpace=T.SRGBColorSpace
 return t
}
const envPath=mobile?'assets/mobile/':'assets/'
const skyMap=new RGBELoader().loadAsync(envPath+'sky.hdr')
const hdr=new RGBELoader().loadAsync(envPath+'garden.hdr')
const mat=(color,roughness=.8,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness})
const glowing=(color,strength)=>new T.MeshBasicMaterial({color:C(color).multiplyScalar(strength)})
function surface(id,size,tint,roughness,bump){
 const m=mat(tint,roughness)
 m.map=texture(id+'_Diffuse',true);m.normalMap=texture(id+'_nor_gl')
 m.normalScale.setScalar(bump);m.roughnessMap=mobile?texture('mobile/'+id):texture(id+'_Rough')
 m.aoMap=mobile?m.roughnessMap:texture(id+'_ao');m.aoMapIntensity=.84
 // Project metric UVs from the principal axes of each instanced face.
 m.customProgramCacheKey=()=>id+size
 m.onBeforeCompile=s=>{
 if(id==='concrete_floor_02')s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.76,.72,.65),.58);')
 s.vertexShader=s.vertexShader.replace('#include <uv_vertex>',`
 vec3 wp=(instanceMatrix*vec4(position,1.)).xyz;
 vec3 n=abs(normalize(mat3(instanceMatrix)*normal));
 vec2 uvM=(n.y>.65?wp.xz:(n.x>.65?wp.zy:wp.xy))/${size.toFixed(2)};
 vMapUv=uvM;vNormalMapUv=uvM;vRoughnessMapUv=uvM;vAoMapUv=uvM;`)
 }
 return m
}
const stone=surface('rock_wall_02',3.9,0xe4d4bf,1,.84),
 oak=surface('wood_table_001',2.6,0xb97a50,.85,.5),
 deck=surface('brown_planks_03',3,0xe1b088,.92,.6),
 cement=surface('concrete_wall_004',4,0xfff9ee,1,.32),
 tile=surface('stone_tiles_02',3.8,0xfff3de,.84,.44),
 plaster=surface('concrete_floor_02',3.4,0xfff8ed,1,.22),
 lawn=surface('grass_path_2',6,0x94ae70,1,.6)
const frame=mat(0x292725,.32,.64),bronze=mat(0xa27c50,.31,.78),linen=mat(0xf6ead6),charcoal=mat(0x413931),leather=mat(0xac643b,.42),white=mat(0xfff8ed),strip=glowing(0xffba66,4.3),lamp=glowing(0xffcf85,6)
const glass=new T.MeshPhysicalMaterial({color:0x294347,metalness:0,roughness:.045,transparent:true,opacity:.29,side:T.FrontSide,depthWrite:false,envMapIntensity:1.8,ior:1.52})
glass.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
 float edge=pow(1.-abs(dot(normal,normalize(vViewPosition))),4.);
 diffuseColor.a=.37+.52*edge;
 outgoingLight=outgoingLight*.44+reflectedLight.indirectSpecular*6.4+vec3(.014,.037,.046);
 #include <opaque_fragment>`)}
const cube=new T.BoxGeometry(),soft=new RoundedBoxGeometry(1,1,1,3,.13),sphere=new T.SphereGeometry(.5,18,12),cyl=new T.CylinderGeometry(.5,.5,1,28)
const layers=new Map(),batches=new Map();let part="base"
const obj=new T.Object3D()
const furniture=[]
let recording=null
function furnish(label,make){
 const previous=recording
 recording={label,items:[]}
 make()
 furniture.push(recording);recording=previous
}
function box(m,x,y,z,w,h,d,ry=0,geo=cube,rz=0,rx=0){
 obj.position.set(x,y,z);obj.rotation.set(rx,ry,rz);obj.scale.set(w,h,d);obj.updateMatrix()
 if(recording){recording.items.push({m,geo,matrix:obj.matrix.clone()});return}
 const layerKey=part==='base'&&y>6.6&&Math.abs(x)<11&&Math.abs(z)<6?'roofLift':part
 if(!batches.has(layerKey))batches.set(layerKey,new Map())
 const groups=batches.get(layerKey)
 if(!groups.has(m))groups.set(m,new Map())
 let list=groups.get(m);if(!list.has(geo))list.set(geo,[])
 list.get(geo).push(obj.matrix.clone())
}
function bulb(x,y,z,power,range){
 let l=new T.PointLight(0xffbf7b,power,range,2);l.position.set(x,y,z);scene.add(l)
}
function vase(x,y,z,s){
 box(white,x,y+.22*s,z,.36*s,.46*s,.36*s,0,sphere)
 box(white,x,y+.44*s,z,.15*s,.17*s,.15*s,0,cyl)
}
function sofa(x,y,z,w){
 box(charcoal,x,y+.13,z,w-.14,.2,1.02,0,soft)
 box(linen,x,y+.33,z,w,.34,1.14,0,soft)
 for(let i=-1;i<=1;i++){
 let u=x+i*(w-.35)/3
 box(linen,u,y+.53,z+.1,(w-.38)/3,.21,.92,0,soft)
 box(linen,u,y+.77,z-.39,(w-.36)/3,.69,.29,0,soft,0,-.14)
 if(i)box(i<0?leather:charcoal,u+i*.17,y+.86,z-.11,.55,.53,.19,.12*i,soft,.23*i,-.24)
 }
 for(let i of [-1,1])box(linen,x+i*(w/2-.095),y+.59,z,.2,.53,1.12,0,soft)
}
function pendant(x,y,z,drop,s){
 box(frame,x,y-drop/2,z,.012,drop,.012)
 box(bronze,x,y-drop,z,s*.38,.18,s*.38,0,cyl)
 box(lamp,x,y-drop-.13,z,s,s,s,0,sphere)
}
function curtains(x,y,z,w){
 for(let j=0;j<w*16;j++)box(linen,x+j*.063,y+1.56,z+.055*Math.cos(j*2),.099,3.1,.135,0,cyl)
}
box(lawn,0,-.21,0,145,.25,145)
box(cement,0,.03,0,20,.34,11)
box(tile,0,.24,0,20.1,.12,11.1)
part='terrace'
box(cement,0,.03,6.5,20,.34,2)
box(tile,0,.24,6.55,20.1,.12,2)
part='base'
const trim=frame.clone(),roof=frame.clone()
function finish(m){
 const copy=m.clone()
 copy.onBeforeCompile=m.onBeforeCompile;copy.customProgramCacheKey=m.customProgramCacheKey
 return copy
}
const roofBand=finish(plaster),roofTop=finish(tile),doorSkin=finish(oak)
const villa=document.body.dataset.villa
if(villa==='solis'){
for(let l=0;l<2;l++){
 let y=.3+l*3.64,x=l?-.88:0,w=l?14.6:16.4,z=l?2.97:3.65
 const left=x-w/2,right=x+w/2
 // Floating slab, dark shadow reveals and slatted timber soffits.
 box(oak,x,y+3.19,0,w+1.92,.13,9.85)
 box(frame,x,y+3.285,0,w+2,.065,9.98)
 box(l?roofBand:plaster,x,y+3.47,0,w+2,.31,10)
 box(l?roof:frame,x,y+3.64,0,w+2.03,.045,10.03)
 box(l?roofTop:tile,x,y+3.673,0,w+1.95,.026,9.92)
 for(let j=0;j<10;j++)box(frame,x,y+3.122,4.87-j*.12,w+1.65,.012,.012)
 box(strip,x,y+3.10,4.71,w+1.63,.021,.031)
 for(let j=left+.45;j<right;j+=1.5){
 box(frame,j,y+3.103,4.24,.15,.045,.15,0,cyl)
 box(lamp,j,y+3.076,4.24,.095,.01,.095,0,cyl)}
 for(let s of [-1,1]){
 let xx=x+s*w/2
 box(glass,xx,y+1.56,0,.035,3.12,7.7)
 for(let j=-4;j<4;j+=1.27)box(trim,xx,y+1.56,j,.115,3.13,.055)
 box(stone,xx,y+1.56,-2.89,.54,3.13,2.32)
 box(strip,xx+s*.4,y+3.103,0,.028,.025,8.87)
 }
 for(let zz of [z,-3.98]){
 if(l&&zz===z)part='upperFront'
 box(glass,x,y+1.56,zz,w,3.12,.038)
 for(let i=0;i<=10;i++)box(trim,left+i*w/10,y+1.56,zz,.056,3.13,.142)
 for(let yy of [.07,3.06])box(trim,x,y+yy,zz,w,.11,.13)
 part="base"
 }
 box(oak,x,y+1.56,-1.36,w-.32,3.13,.15)
 box(plaster,x-1.4,y+1.55,-1.22,3.9,3.1,.22)
 if(!l)box(frame,x-1.4,y+1.55,-1.08,2.47,1.36,.063)
 else for(let i=0;i<10;i++)box(leather,-3.43+i*.34,y+.96,-.986,.334,1.85,.21,0,soft)
 box(oak,x-1.4,y+.43,-.95,3.75,.36,.52)
 box(strip,x-1.4,y+.239,-.76,3.55,.018,.08)
 for(let j=0;j<5;j++){
 let yy=y+.38+j*.54
 box(frame,x+3.49,yy,-1.05,3.23,.046,.43)
 box(strip,x+3.49,yy-.03,-1.17,3.11,.016,.026)
 for(let i=0;i<6;i++)box([leather,linen,charcoal][i%3],x+2.12+i*.083,yy+.18,-.99,.079,.28+rand()*.12,.21)
 vase(x+4.3,yy+.03,-1,.7)
 }
 if(l)part="upperFront"
 curtains(left+.12,y,z-.28,1.25);curtains(right-1.25,y,z-.28,1.12)
 part="base"
 curtains(left+.4,y,-3.65,1.8)
 box(l?oak:doorSkin,x,y+1.57,-4.05,2.4,3.14,.17)
 box(bronze,x+.91,y+1.4,-4.11,.042,1.48,.04)
 for(let j=0;j<23;j++)box(oak,left+j*.15,y+1.56,-4.25,.079,3.12,.26)
 if(!l){
furnish('Диван',()=>{
 sofa(-1.48,y,.55,3.76)
})
furnish('Ковёр',()=>{
 box(linen,-1.48,y+.024,1.48,4.34,.038,2.65)
})
furnish('Столик',()=>{
 box(charcoal,-1.48,y+.22,1.97,1.19,.36,1.19,0,cyl)
 box(tile,-1.48,y+.43,1.97,1.43,.065,1.43,0,cyl)
 vase(-1.73,y+.47,1.97,.61)
})
furnish('Обеденный стол',()=>{
 box(oak,4.24,y+.78,1.26,3.6,.12,1.18)
 for(let i of [-1,1]){
 box(frame,4.24+i*1.35,y+.36,1.26,.1,.72,1)
 for(let j=-1;j<2;j++){
 furnish('Стул',()=>{
 box(leather,4.24+j,y+.47,1.26+i*.83,.61,.13,.58,0,soft)
 box(leather,4.24+j,y+.74,1.26+i*1.07,.59,.57,.13,0,soft)
 box(frame,4.24+j,y+.23,1.26+i*.83,.1,.46,.1,0,cyl)
 })}}
})
 }else{
furnish('Кровать',()=>{
 box(oak,-1.9,y+.21,.42,3,.37,2.48)
 box(linen,-1.9,y+.51,.42,2.96,.37,2.45,0,soft)
 box(charcoal,-1.9,y+.72,1.12,3.03,.12,.82,0,soft)
 for(let i of [-1,1])box(white,-1.9+i*.68,y+.79,-.38,1.18,.26,.59,0,soft)
})
furnish('Диван',()=>{
 sofa(3.45,y,.39,3.5)
})
 }
 for(let i=0;i<5;i++)pendant(3.75+Math.cos(i*2.5)*.82,y+3.1,1.45+Math.sin(i*2.5)*.39,.61+rand()*.61,.23+rand()*.16)
 bulb(3.8,y+2,1.52,10,5);bulb(-1.7,y+2.57,.2,9,5)
 if(l)part="upperFront"
 for(let i=0;i<24;i++)box(oak,(l?left:right-3.45)+i*.146,y+1.56,z+.31,.072,3.13,.27,-.22)
}

part='enclosed'
for(let x of [-8.18,6.42]){
 box(glass,x,5.5,3.73,.04,3.12,1.55)
 box(trim,x,5.5,4.51,.115,3.12,.085)
}
part='base'
// Parapet caps, recessed roof glazing and side balcony
for(let z of [-4.88,4.88])box(roof,-.88,7.68,z,16.45,.16,.14)
for(let x of [-9.04,7.28])box(roof,x,7.68,0,.14,.16,9.7)
box(frame,-1.3,7.72,-1.68,5.4,.23,2.31)
box(mat(0x293e48,.16,.48),-1.3,7.85,-1.68,5.29,.043,2.21)
for(let i=0;i<6;i++)box(frame,-3.96+i*1.064,7.89,-1.68,.045,.055,2.28)
part="balcony"
for(let i=0;i<6;i++)box(glass,9.03,4.52,-4.08+i*1.6,.035,1.04,1.59)
box(frame,9.03,5.05,-.08,.045,.04,9.6)
box(glass,8.16,4.52,4.72,1.74,1.04,.035)
box(frame,8.16,5.05,4.72,1.74,.04,.045)

part="base"
// Stone core, privacy screens and cantilevered balcony.
box(stone,-4.23,3.93,4.06,2.33,7.5,2.24)
box(frame,-4.23,7.71,4.06,2.4,.072,2.32)
for(let x of [-4.97,-3.49]){
 box(frame,x,2.03,5.23,.106,1.63,.09)
 box(strip,x,2.03,5.284,.043,1.52,.021)
}
bulb(-4.23,1.8,5.59,3,3.9)
box(plaster,-8.96,3.82,0,.42,7.28,9.98)
box(plaster,7.19,5.53,4.56,.4,3.16,.89)
box(stone,8.55,1.86,3.94,.81,3.14,1.85)
for(let i=0;i<29;i++)box(oak,6.93,5.51,-3.96+i*.183,.36,3.15,.087)
for(let i=0;i<20;i++)box(oak,8.71,1.86,-4+i*.174,.33,3.14,.084)
part="balcony"
for(let i=0;i<7;i++)box(glass,-2.35+i*1.423,4.53,4.78,1.41,1.06,.035)
for(let yy of [4.03,5.07])box(frame,1.92,yy,4.78,10,.036,.043)
box(glass,6.91,4.53,3.99,.04,1.06,1.62)
box(frame,6.91,5.07,3.99,.042,.036,1.62)

part="base"
box(stone,-4,3.85,-4.35,2.27,7.32,1.54)
}
part="terrace"
for(let i=0;i<3;i++){
 box(tile,0,.215-i*.106,7.76+i*.44,19,.135,.52)
 box(strip,0,.135-i*.106,7.93+i*.44,18.93,.023,.036)
}

part="base"
part="pool"
box(deck,7.65,.014,12.07,5.05,.21,6.85)
for(let x of [6.44,8.56]){
 box(frame,x,.27,12,1.47,.13,3.41)
 box(oak,x,.38,12,1.56,.14,3.46)
 box(linen,x,.565,12.51,1.42,.235,2.24,0,soft)
 box(linen,x,.91,10.87,1.42,.24,1.34,0,soft,0,.61)
 box(linen,x,1.11,10.82,.93,.18,.39,0,soft,0,.61)
 box(charcoal,x,.71,13.16,1.43,.043,.41)
}
box(bronze,7.5,.38,11.75,.43,.53,.43,0,cyl)
box(white,7.5,.66,11.75,.67,.05,.67,0,cyl)
vase(7.5,.69,11.75,.56)

part="base"
part="terrace"
sofa(1.8,.3,4.93,3.76)
box(frame,1.8,.52,6.15,1.31,.41,.79,0,soft)
box(tile,1.8,.759,6.15,1.39,.079,.87)
vase(1.46,.8,6.15,.64)

part="base"
part="pool"
if(villa==='aurora'){
 for(let x of [-7.45,5.16])box(plaster,x,.026,12.08,.32,.22,6.8)
 for(let z of [8.84,15.32])box(plaster,-1.145,.026,z,12.33,.22,.32)
}else{
for(let x of [-7.45,5.16])box(tile,x,.026,12.08,.32,.22,6.8)
for(let z of [8.84,15.32])box(tile,-1.145,.026,z,12.33,.22,.32)
}

part="base"

const water=new Reflector(new T.PlaneGeometry(12.32,6.18),{textureWidth:1024,textureHeight:640,multisample:0,clipBias:.001})
water.position.set(-1.145,.081,12.08);water.rotation.x=-pi/2;scene.add(water)
const wm=water.material
wm.uniforms.novaNight={value:0};wm.uniforms.time=time;wm.uniforms.wave={value:texture('waves')}
wm.vertexShader='varying vec3 world;\n'+wm.vertexShader.replace('vUv =','world=(modelMatrix*vec4(position,1.)).xyz; vUv =')
wm.fragmentShader='uniform float novaNight;uniform float time;uniform sampler2D wave;varying vec3 world;\n'+wm.fragmentShader.replace('vec4 base = texture2DProj( tDiffuse, vUv );',`
vec2 p=world.xz;
vec3 n=texture2D(wave,p*.115+time*.009).rgb+texture2D(wave,p.yx*.26-time*.013).rgb-1.;
vec3 eye=normalize(cameraPosition-world);
float f=.12+.82*pow(1.-max(0.,eye.y+n.x*.085),3.5);
vec2 q=vUv.xy/vUv.w;
vec4 base=texture2D(tDiffuse,q+n.xy*vec2(.014,.037));
vec2 uv=p+n.xy*.13;
vec2 grid=abs(fract(uv*5.)-.5);
float grout=smoothstep(.464,.5,max(grid.x,grid.y));
float dist=min(6.16-abs(p.x+1.145),3.09-abs(p.y-12.08));
vec3 pool=mix(vec3(.004,.065,.079),vec3(.014,.24,.287),smoothstep(0.,1.4,dist));
pool*=1.+.49*n.x+.32*n.z+pow(abs(n.x),3.)*.52-.12*grout;
float sparkle=pow(max(0.,dot(reflect(-eye,normalize(vec3(n.x*.26,1.,n.y*.26))),normalize(vec3(-13.,11.,15.)))),280.);
`).replace('blendOverlay( base.rgb, color )','mix(pool*(1.-.64*novaNight),base.rgb,f)+sparkle*4.*(1.-novaNight)')

// Broadleaf sprays, curving grasses and layered evergreen crowns.
const leafCanvas=document.createElement('canvas');leafCanvas.width=leafCanvas.height=256
const ctx=leafCanvas.getContext('2d')
for(let i=0;i<115;i++){
 let a=rand()*pi*2,r=rand()**.62*110
 ctx.fillStyle='hsl(78,32%,'+(27+rand()*42)+'%)'
 ctx.beginPath();ctx.ellipse(128+r*Math.cos(a),128+r*Math.sin(a),4+rand()*4,9+rand()*8,a+rand()*2,0,2*pi);ctx.fill()
}
let leafTexture=new T.CanvasTexture(leafCanvas);leafTexture.colorSpace=T.SRGBColorSpace
const foliage=[0x72855b,0xbbc784,0xffffbd].map(color=>new T.MeshLambertMaterial({color,map:leafTexture,side:T.DoubleSide,alphaTest:.38,alphaToCoverage:true}))
const plane=new T.PlaneGeometry(),trunk=mat(0x483726)
function bush(x,y,z,s,num=65){
 for(let j=0;j<num;j++){
 let a=rand()*2*pi,t=rand(),r=Math.sqrt(1-t*t)*(.55+rand()*.45)
 box(foliage[Math.floor(t*2.98)],x+s*r*Math.sin(a),y+s*t,z+s*r*Math.cos(a),s*.68,s*.61,1,a,plane,rand()*3,rand()*1.6-.8)
 }}
const blade=new T.PlaneGeometry(1,1,1,5),pos=blade.attributes.position
for(let i=0;i<pos.count;i++){let t=pos.getY(i)+.5;pos.setXYZ(i,pos.getX(i)*(1-t*t),t,.56*t*t)}
blade.computeVertexNormals()
const blades=[0x556229,0x848740,0x394822].map(c=>new T.MeshLambertMaterial({color:c,side:T.DoubleSide}))
function tuft(x,y,z,s){
 for(let i=0;i<32;i++)box(blades[i%3],x+rand()*.22,y,z+rand()*.19,s*.055,s*(.58+rand()*.53),s*rand()*1.6,rand()*pi*2,blade,0,rand()*.36)
}
for(let side of [-1,1]){
 part=side===1?"gardenRight":"gardenLeft"
 for(let i=0;i<44;i++){
 let x=side*(10.74+rand()*2.9),z=-8+i*.55
 bush(x,0,z,.55+rand()*1.39);tuft(side*10.29,0,z,.43+rand()*.56)
 }
 part=side===1?"treesRight":"base"
 for(let i=0;i<5;i++){
 let x=side*(14.1+rand()*2),z=i*2.65-11,h=3+rand()*2.6
 box(trunk,x,h*.45,z,.24,h,.24,0,cyl)
 for(let j=0;j<8;j++)bush(x+rand()*3-1.5,h+rand()*2-1,z+rand()*3-1.5,1.5+rand(),45)
 }
}
part="gardenLeft"
for(let i=0;i<21;i++){bush(-9.24+rand(),0,7+i*.41,.58+rand()*.5);tuft(-8.2,0,7+i*.41,.65)}
part="terrace"

part="base"
for(let x of [-7.5,-5.93,5.95,7.46]){
 box(charcoal,x,.61,5.1,.78,.62,.78,0,cyl)
 tuft(x-.1,.91,5,1.13)
}

part="base"
for(let i=0;i<44;i++)bush(-12+i*.56,0,-9-rand()*2,.76+rand()*1.12)
for(let i=0;i<38;i++){
 let x=i*1.5-28
 bush(x,0,-18-rand()*3,2+rand()*2.3,50)
}
for(let i=0;i<86;i++){
 const a=2*pi*i/86,r=49+rand()*8,h=2+rand()*4
 bush(Math.sin(a)*r,0,Math.cos(a)*r,h,34)
}

if(villa!=='solis'){
 const aurora=villa==='aurora',nordic=villa==='nordic'
 const build=(await import('./assets/'+villa+'.js')).default
 build({T,box,mat,layer:name=>part=name,stone,trim,glass,strip,roofBand,roof,plaster,frame,bronze,soft,cyl,lamp,white,linen,bulb,oak,deck,bush,tuft})
 const accent=aurora?mat(0x195458,.37):mat(0x85512d),panelWood=aurora?plaster:deck
 const rug=mat(aurora?0x9cbab7:0xcbbba0)
 for(let l=0;l<2;l++){
  let y=.3+l*3.64,w=nordic&&l?10.24:16.05
  if(nordic&&l){
   for(let j=-25;j<=25;j++){
    const height=5.51-Math.abs(j)*.137
    box(deck,j*.2,y+height/2,-1.36,.201,height,.21)
   }
  }else box(panelWood,0,y+1.61,-1.36,w,3.22,.21)
  box(l?oak:doorSkin,0,y+1.56,-4.63,2.36,3.13,.39)
  box(bronze,.79,y+1.51,-4.88,.044,1.29,.049)
  box(oak,0,y+1.57,-3.33,2.35,3.14,2.37)
  for(let j=0;j<4;j++){
   box(aurora?bronze:oak,2.98,y+.55+j*.58,-1.01,3.45,.064,.42)
   box(strip,2.98,y+.51+j*.58,-1.18,3.22,.021,.028)
   vase(3.83-j*.63,y+.585+j*.58,-.98,.78)
   for(let k=0;k<5;k++)box([accent,white,leather][k%3],2.72+.084*k,y+.76+j*.58,-.94,.08,.29+rand()*.12,.23)
  }
  if(aurora){
   for(let i=0;i<3;i++){
    const g=new T.TorusGeometry(.64+i*.19,.022,8,64)
    box(lamp,-1.62,y+2.53+i*.163,1.31,1,1,1,0,g,.11,pi/2+i*.08)
   }
  }else{
   for(let i=-1;i<=1;i++)pendant(3+i*.57,y+3.2,1.1,.97+i*.14,.36)
  }
  bulb(-1.84,y+2.56,.92,11,5);bulb(3.46,y+2.55,.88,9,5)
  if(l){
furnish('Кровать',()=>{
   box(panelWood,-1.88,y+.24,.39,3.05,.43,2.63,0,soft)
   box(linen,-1.88,y+.56,.39,2.95,.36,2.54,0,soft)
   box(accent,-1.88,y+.75,1.12,3,.104,.89,0,soft)
   for(let s of [-1,1])box(white,-1.88+s*.69,y+.84,-.39,1.25,.25,.63,0,soft)
})
   for(let i=0;i<12;i++)box(aurora?accent:oak,-3.45+i*.285,y+1.02,-1.05,.277,1.97,.27,0,soft)
furnish('Диван',()=>{
   sofa(2.87,y,.28,3.12)
})
  }else{
furnish('Ковёр',()=>{
   box(rug,-1.42,y+.026,1.33,4.53,.045,3.48,0,aurora?cyl:cube)
})
furnish('Диван',()=>{
   sofa(-1.48,y,.51,3.59)
   box(accent,-1.48,y+.46,.73,3.25,.135,1.01,0,soft)
})
furnish('Столик',()=>{
   box(aurora?bronze:oak,-1.48,y+.22,1.98,1.23,.39,.85,0,aurora?cyl:soft)
   box(panelWood,-1.48,y+.447,1.98,1.45,.08,.98,0,aurora?cyl:cube)
   vase(-1.36,y+.49,1.99,.72)
})
furnish('Обеденный стол',()=>{
   box(panelWood,4.17,y+.79,1.22,3.11,.122,1.58,0,aurora?cyl:soft)
   for(let s of [-1,1]){
    box(frame,4.17+s*.91,y+.35,1.22,.12,.74,.88)
    for(let j=-1;j<=1;j++){
     furnish("Стул",()=>{
     box(accent,4.17+j*.86,y+.49,1.22+s*.91,.67,.17,.61,0,soft)
     box(accent,4.17+j*.86,y+.81,1.22+s*1.15,.64,.66,.14,0,soft)
     box(frame,4.17+j*.86,y+.23,1.22+s*.91,.09,.48,.09,0,cyl)
     })
    }
   }
})
   if(nordic){
    box(finish(stone),-4.18,1.94,-.71,1.62,3.24,1.34)
    box(frame,-4.18,1.32,-.023,1.42,1.27,.14)
    box(oak,-4.18,2.06,.07,1.79,.13,.42)
    box(oak,-1.54,1.95,-1.08,2.85,1.5,.13)
    for(let i=0;i<17;i++)box(bronze,-2.84+i*.16,1.95,-.99,.065,.54+.7*Math.abs(Math.sin(i*.49)),.06)
    const fire=glowing(0xff6e19,5)
    for(let j=0;j<28;j++){
     let x=-4.77+j*.043,h=.15+rand()*.43
     box(fire,x,.87+h*.5,.088,.076,h,.092,0,sphere,rand()*.6-.3)
     box(lamp,x,.87+h*.21,.132,.047,h*.42,.085,0,sphere)
    }
    box(glass,-4.18,1.32,.18,1.4,1.23,.024)
    bulb(-4.18,1.32,.33,4,3.4)
   }else{
    box(frame,-1.54,1.98,-1.19,2.93,1.55,.11,0,soft)
    box(strip,-1.54,1.09,-1.09,3.7,.031,.05)
   }
  }
 }
}

// Cabinetry, integrated appliances and a waterfall island in the west bay.
const steel=mat(0x919490,.23,.83),black=mat(0x121619,.13,.31)
for(let i=0;i<6;i++){
 const x=-7.25+i*.61
 box(villa==="aurora"?white:oak,x,.76,-.83,.604,.9,.66)
 box(bronze,x,1.08,-.482,.42,.024,.03)
 box(i<2?oak:linen,x,2.81,-1.01,.602,1.12,.46)
}
box(plaster,-5.735,1.24,-.83,3.69,.085,.73)
box(tile,-5.735,1.77,-1.212,3.68,.98,.07)
box(strip,-5.735,2.238,-.815,3.6,.018,.032)
box(steel,-7.25,1.8,-.79,.65,2.94,.77)
box(frame,-7.25,1.18,-.39,.65,.026,.025)
box(steel,-6.97,1.96,-.363,.038,1.1,.047)
box(black,-6.04,.79,-.478,.58,.68,.06)
box(steel,-6.04,1,-.429,.47,.03,.04)
box(black,-6.04,1.29,-.81,.72,.022,.52)
for(let x of [-6.23,-5.85])for(let z of [-.94,-.68])box(frame,x,1.306,z,.2,.008,.2,0,cyl)
box(steel,-4.71,1.29,-.81,.7,.015,.43)
box(black,-4.71,1.3,-.81,.61,.011,.36)
box(bronze,-4.71,1.48,-1.06,.035,.4,.035,0,cyl)
box(bronze,-4.71,1.67,-.96,.035,.035,.23)
box(villa==="aurora"?frame:oak,-5.79,.76,1.42,2.63,.89,.81)
box(plaster,-5.79,1.235,1.45,2.84,.094,1.06)
for(let x of [-7.16,-4.42])box(plaster,x,.75,1.45,.1,.92,1.06)
for(let x of [-6.55,-5.79,-5.03]){
 pendant(x,3.38,1.42,.93,.24)
 furnish("Барный стул",()=>{
 box(frame,x,.66,2.23,.075,.71,.075,0,cyl)
 box(frame,x,.33,2.23,.42,.04,.42,0,cyl)
 box(villa==="aurora"?white:leather,x,1,2.23,.47,.12,.47,0,cyl)
 })
}
box(white,-6.21,1.33,1.44,.56,.12,.56,0,sphere)
const fruit=mat(0xed9724)
for(let j=0;j<7;j++)box(fruit,-6.21+.16*Math.sin(j),1.409,1.44+.16*Math.cos(j),.145,.15,.145,0,sphere)
bulb(-5.62,2.36,1.12,6,4)
for(let x of [-3.86,.06]){
 furnish("Тумба",()=>{
 box(oak,x,4.26,-.53,.72,.56,.65)
 box(bronze,x,4.7,-.53,.041,.39,.041,0,cyl)
 box(lamp,x,4.95,-.53,.32,.28,.32,0,cyl)
 })
}
furnish('Ковёр',()=>{
box(linen,-1.93,3.996,.92,4.09,.03,3.42)
})
if(villa!=='nordic')
for(let i=0;i<4;i++){
 box(oak,-7.48+i*.71,5.53,-.86,.697,3,.57)
 box(bronze,-7.22+i*.71,5.52,-.56,.025,1.12,.04)
}
part='garage'
box(tile,12.36,.04,2.46,6.42,.27,14.8)
for(let x of [9.47,15.25])box(stone,x,1.74,-.42,.53,3.24,8.95)
box(cement,12.36,1.74,-4.71,5.8,3.24,.32)
box(plaster,12.36,3.48,-.29,6.6,.32,9.62)
box(roof,12.36,3.67,-.29,6.66,.07,9.69)
box(strip,12.36,3.306,4.27,6.3,.024,.064)
for(let x of [9.47,15.25])box(strip,x,1.82,4.074,.06,1.35,.042)
const pink=mat(0xe98f9e),purple=mat(0xb88fda)
for(let side of [-1,1]){
 part=side>0?'zenRight':'zenLeft'
 box(tile,side*11.83,-.018,1,3.45,.1,19)
 for(let i=0;i<10;i++){
  let x=side*(10.9+rand()*1.4),z=-7+i*1.85
  box(stone,x,.17,z,1+rand(),.65+rand(),1.39,rand(),sphere)
  tuft(x,.05,z+.62,.72)
 }
 part=side>0?'bloomRight':'bloomLeft'
 for(let i=0;i<54;i++){
  let x=side*(10.25+rand()*.74),z=-6+i*.29
  for(let j=0;j<8;j++)box([pink,purple,white][i%3],x+rand()*.33,.6+rand()*.38,z+rand()*.3,.145,.12,.15,0,sphere)
 }
}

for(let [name,groups] of batches)for(let [m,map] of groups)for(let [g,list] of map){
 const mesh=new T.InstancedMesh(g,m,list.length)
 list.forEach((v,i)=>mesh.setMatrixAt(i,v))
 if(g===plane){mesh.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map:leafTexture,alphaTest:.42,side:T.DoubleSide})}
 mesh.castShadow=!m.transparent&&!m.isMeshBasicMaterial
 mesh.receiveShadow=true;scene.add(mesh);if(!layers.has(name))layers.set(name,[]);layers.get(name).push(mesh)
}
scene.environment=await hdr
scene.background=await skyMap
scene.background.mapping=T.EquirectangularReflectionMapping
scene.environment.mapping=T.EquirectangularReflectionMapping
scene.backgroundRotation.y=scene.environmentRotation.y=-1.76
scene.backgroundIntensity=.65;scene.environmentIntensity=.66
scene.fog=new T.Fog(0x988f81,39,114)

// Multisampled linear HDR target, depth-based ambient occlusion and filmic output.
const rt=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,samples:4,depthTexture:new T.DepthTexture(1,1)})
const post=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1)
const grade=new T.ShaderMaterial({
 uniforms:{beauty:{value:rt.texture},depthTex:{value:rt.depthTexture},res:{value:new T.Vector2()},proj:{value:camera.projectionMatrixInverse}},
 vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
 fragmentShader:`varying vec2 v;uniform sampler2D beauty,depthTex;uniform mat4 proj;uniform vec2 res;
 vec3 pointAt(vec2 p){vec4 h=proj*vec4(p*2.-1.,texture2D(depthTex,p).r*2.-1.,1.);return h.xyz/h.w;}
 void main(){
 vec3 p=pointAt(v),n=normalize(cross(dFdx(p),dFdy(p)));
 float occ=0.;
 if(p.z> -65.){
 float a=6.283*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
 for(int i=0;i<16;i++){
 a+=2.39996;
 vec2 stepUV=vec2(cos(a),sin(a))*float(i+2)*clamp(34./(-p.z),.65,3.)/res;
 vec3 d=pointAt(v+stepUV)-p;
 float len=length(d);
 occ+=max(0.,dot(n,d)/(len+.0001)-.095)*(1.-smoothstep(.04,1.24,len));
 }}
 vec3 c=texture2D(beauty,v).rgb*exp(-occ*.19);
 c*=vec3(1.036,1.,.968)*(1.-.27*dot(v-.5,v-.5));
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`})
post.add(new T.Mesh(new T.PlaneGeometry(2,2),grade))
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.04
let views=[[.33,.157,31,'Общий вид'],[-.22,.085,22,'Бассейн'],[1.04,.32,29,'Терраса'],[3.45,.23,30,'Сад']],index=0
let a=.57,b=.29,r=38,A=.33,B=.157,R=31,D=0
let outsideFov,start
function resize(){camera.clearViewOffset();camera.aspect=innerWidth/innerHeight;camera.fov=360/pi*Math.atan(Math.tan(pi/10)*Math.max(1,1.39/camera.aspect));outsideFov=camera.fov;if(!document.getElementById("panel").hidden&&innerWidth>1000){camera.setViewOffset(innerWidth,innerHeight,151,0,innerWidth,innerHeight);outsideFov*=1.09}camera.updateProjectionMatrix();
 const quality=graphics.level
 const ratio=mobile?[1,1.5,2,2.6]:[.85,1.15,1.5,2]
 const longest=mobile?[900,1350,1750,2200]:[1050,1550,2100,2900]
 const dpr=Math.min(devicePixelRatio*(quality===3?1.25:1),ratio[quality],longest[quality]/Math.max(innerWidth,innerHeight))*graphics.scale
 renderer.setDrawingBufferSize(innerWidth,innerHeight,dpr)
 canvas.style.width=innerWidth+'px';canvas.style.height=innerHeight+'px'
 renderer.getDrawingBufferSize(grade.uniforms.res.value)
 rt.setSize(...grade.uniforms.res.value.toArray())
}
onresize=resize;resize()
function hide(){document.querySelector('.hint').style.opacity=0}
function change(i){if(start)studio.focus=false;hide();index=(index+i+4)%4;let [x,y,z,t]=views[index];A+=Math.atan2(Math.sin(x-A),Math.cos(x-A));B=y;R=z;view.textContent=t;count.textContent='0'+(index+1)+' / 04'}
prev.onclick=()=>change(-1);next.onclick=()=>change(1)
full.onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
let pts=new Map(),dist=()=>{let [u,v]=pts.values();return Math.hypot(u.x-v.x,u.y-v.y)}
const zoom=n=>R=T.MathUtils.clamp(n,17,39)
canvas.onpointerdown=e=>{studio.focus=false;hide();canvas.setPointerCapture(e.pointerId);pts.set(e.pointerId,e)}
canvas.onlostpointercapture=e=>pts.delete(e.pointerId)
canvas.onpointermove=e=>{let p=pts.get(e.pointerId);if(!p)return
if(room>=0){if(!flight){yaw-=(e.x-p.x)*.005;pitch=T.MathUtils.clamp(pitch-(e.y-p.y)*.005,-1.39,1.39)}pts.set(e.pointerId,e);return}
let d=pts.size==2?dist():0;pts.set(e.pointerId,e)
if(d)zoom(R*d/dist());else{A-=(e.x-p.x)*.006;B=T.MathUtils.clamp(B+(e.y-p.y)*.004,.045,1.25)}}
canvas.onwheel=e=>{if(room>=0)return;hide();zoom(R*Math.exp(e.deltaY*.001))}

const el=id=>document.getElementById(id),panel=el('panel')
const sources={stone,oak,cement,plaster,deck,frame}
function visible(name,on){for(const mesh of layers.get(name)||[])mesh.visible=on}
function replaceSkin(original,source,tint){
 const m=finish(source)
 m.color.multiply(C(tint))
 for(const mesh of scene.children){
  if(!mesh.isInstancedMesh)continue
  mesh.userData.original??=mesh.material
  if(mesh.userData.original===original){
   if(mesh.material!==original)mesh.material.dispose()
   mesh.material=m
  }
 }
}
function setSky(){
 D=Number(el('skyMode').value)
 light.querySelector('span').textContent=el('skyMode').selectedOptions[0].text
 light.setAttribute('title',light.textContent)
}
const garageLight=new T.PointLight(0xffc589,0,6)
garageLight.position.set(12.4,2.85,4.87);scene.add(garageLight)
function configure(key){
 let hasGarage=el('garage').checked,style=el('garden').value
 for(let name of ['pool','garage','balcony','terrace'])visible(name,el(name).checked)
 water.visible=el('pool').checked
 const closed=!el('balcony').checked
 visible('enclosed',closed)
 for(const mesh of layers.get('upperFront')||[])mesh.position.z=closed?1.55:0
 visible('treesRight',!hasGarage);garageLight.intensity=hasGarage?5:0
 for(let side of ['Left','Right']){
  let ok=side==='Left'||!hasGarage
  visible('garden'+side,ok&&style!=='zen')
  visible('bloom'+side,ok&&style==='bloom')
  visible('zen'+side,ok&&style==='zen')
 }
 if(!key||key==='facade'||key==='tint')replaceSkin(stone,sources[el('facade').value],el('tint').value)
 if(!key||key==='door')replaceSkin(doorSkin,sources[el('door').value],0xffffff)
 trim.color.set(el('windowColor').value)
 roof.color.set(el('roofColor').value)
 const custom=el('roofColor').value!=='#292725'
 roofTop.color.set(custom?el('roofColor').value:0xfff3de)
 roofBand.color.set(custom?el('roofColor').value:0xfff8ed)
 roofBand.onBeforeCompile=shader=>{
  plaster.onBeforeCompile(shader)
  if(custom)shader.fragmentShader=shader.fragmentShader.replace('vec3(.76,.72,.65)','diffuseColor.rgb*2.')
 }
 roofBand.customProgramCacheKey=()=>custom?'roofCustom':'roofOriginal'
 roofBand.needsUpdate=true
 setSky()
 if(key==='door'){A=pi;B=.097;R=22}
 if(key==='roofColor'){B=.64;R=32}
 if(key==='garage'&&hasGarage){A=.49;B=.23;R=39}
 if(['pool','balcony','terrace','facade','tint','garden'].includes(key)){A=.33;B=.157;R=hasGarage?39:31}
 renderer.shadowMap.needsUpdate=true
}
function edit(open){
 if(open&&start)studio.focus=false
 panel.hidden=!open;document.body.classList.toggle('editing',open)
 if(open)hide()
 resize()
}
el('customize').onclick=()=>edit(panel.hidden)
el('closePanel').onclick=()=>edit(false)
const fields=[...panel.querySelectorAll('select,input')]
const storageKey='nova.luxury.1.'+villa
function saveVilla(){
 try{localStorage.setItem(storageKey,JSON.stringify(Object.fromEntries(fields.map(f=>[f.id,f.type==='checkbox'?f.checked:f.value]))))}
 catch{el('saveNote').textContent='Хранение недоступно'}
}
if(villa!=='solis'){
 const option=el('facade').querySelector('[value="'+(villa==='nordic'?'oak':'plaster')+'"]')
 option.defaultSelected=true
 if(villa==='nordic')el('pool').defaultChecked=false
 panel.reset()
}
try{
 const values=JSON.parse(localStorage.getItem(storageKey)||'{}')
 for(const f of fields)if(f.id in values){
  if(f.type==='checkbox')f.checked=values[f.id]
  else f.value=values[f.id]
 }
}catch{}
panel.oninput=e=>{configure(e.target.id);saveVilla()}
el('resetAll').onclick=()=>{panel.reset();configure();saveVilla();change(-index)}
light.onclick=()=>{const s=el('skyMode');s.selectedIndex=(s.selectedIndex+1)%3;setSky();saveVilla()}
configure()
day.value=D

const rooms=[
 [1.18,1.98,2.87,.88,-.21],
 [-3.57,1.98,2.84,.73,-.18],
 [.72,5.64,2.29,.87,-.2]
]
const keys=new Set(),eye=new T.Vector3(),walkButtons=[...el('walkBar').children]
let room=-1,yaw=0,pitch=0,flight=null
function go(i){
 if(flight)return
 const fromPlan=document.body.classList.contains("plan")
 studio.focus=false;studio.stop(true)
 const old=room
 if(old===i&&i<0)return
 keys.clear();hide();pts.clear()
 const startPos=camera.position.clone(),startRot=camera.quaternion.clone(),startFov=camera.fov
 const target=i===3?[1.62,1.98,2.78,-1.02,-.28]:i===4?[1.02,5.64,2.35,-.76,-.21]:rooms[i]
 if(i>2)i=i===3?0:2
 room=i
 if(i>=0){
  const [x,y,z,angle,tilt]=target
  eye.set(x,y,z);yaw=angle;pitch=tilt
 }else{a=A=.33;b=B=.157;r=R=31;change(-index)}
 walkButtons.forEach((btn,j)=>btn.classList.toggle('active',j===i))
 document.body.classList.toggle('inside',i>=0)
 edit(false)
 flight={startPos,startRot,startFov,elapsed:0,fade:fromPlan||old===2||i===2,duration:old<0||i<0?1.65:.85}
}
el('enter').onclick=()=>go(0)
walkButtons.forEach((button,i)=>button.onclick=()=>go(i===3?-1:i))
window.addEventListener('keydown',e=>{
 if(e.code==='Escape'){if(studio.escape())return;if(room>=0)go(-1);else edit(false)}
 if(room>=0)keys.add(e.code)
})
window.addEventListener('keyup',e=>keys.delete(e.code))
window.addEventListener('blur',()=>keys.clear())
function canWalk(x,z){
 const up=room===2
 if(villa==='nordic'&&up&&Math.abs(x)>4.85)return false
 if(villa==='aurora'&&Math.abs(x)>6.42&&z<.06)return false
 if(villa==='nordic'&&Math.abs(x+4.21)<.8&&z<.91)return false
 if(x< -7.73||x>(up?5.94:7.85)||z<-.49||z>(up?2.72:3.34))return false
 if(studio.blocked(x,z,up))return false
 return up||!(x< -3.74&&(z<-.12||(x< -4.13&&z>.72&&z<2.59)))
}
function updateView(dt){
 if(room>=0){
  if(!flight){
   let f=Number(keys.has('KeyW'))-Number(keys.has('KeyS')),h=Number(keys.has('KeyD'))-Number(keys.has('KeyA'))
   let speed=dt*2.45/Math.max(1,Math.hypot(f,h))
   let x=eye.x+speed*(h*Math.cos(yaw)-f*Math.sin(yaw)),z=eye.z-speed*(f*Math.cos(yaw)+h*Math.sin(yaw))
   if(canWalk(x,eye.z))eye.x=x
   if(canWalk(eye.x,z))eye.z=z
  }
  camera.position.copy(eye);camera.rotation.set(pitch,yaw,0,'YXZ')
 }
 camera.fov=room>=0?69:outsideFov
 if(flight){
  flight.elapsed+=dt
  let u=Math.min(1,flight.elapsed/flight.duration),k=u*u*(3-2*u)
  if(flight.fade){
   canvas.style.opacity=String(Math.abs(2*u-1))
   k=u<.5?0:1
  }
  camera.position.lerp(flight.startPos,1-k)
  camera.quaternion.slerp(flight.startRot,1-k)
  camera.fov=T.MathUtils.lerp(flight.startFov,camera.fov,k)
  if(u===1){flight=null;canvas.style.opacity='1'}
 }
 camera.updateProjectionMatrix()
}

if(new URLSearchParams(location.search).has("preview")){let preset=Number(new URLSearchParams(location.search).get("preview"))||0;if(preset)change(preset);a=A;b=B;r=R;intro.style.display="none"}
const studio=(await import('./assets/studio.js')).default({
 graphics,setFiltering,T,scene,renderer,camera,canvas,layers,villa,el,furniture,mat,finish,oak,steel,linen,leather,stone,frame,white,soft,cyl,sphere,cube,bronze,lamp,edit,go,resize,water,rt,grade,garageLight,time,day,renderOffer,lawn,foliage,sun,skyLight,tile,
 getRoom:()=>room,isFlying:()=>!!flight,look:(angle,tilt,dist)=>{A=angle;B=tilt;R=dist},saveVilla,keys,configure,fields
})
function renderOffer(){
 const res=grade.uniforms.res.value
 const capture=new T.PerspectiveCamera(31,1488/788,.3,250)
 const extra=el('garage').checked
 capture.position.set(extra?14:10,8,extra?35:32)
 capture.lookAt(extra?3.6:0,2.56,4)
 const image=document.createElement('canvas')
 image.width=1488;image.height=788
 try{
  renderer.setSize(1488/renderer.getPixelRatio(),788/renderer.getPixelRatio(),false)
  rt.setSize(1488,788);res.set(1488,788);grade.uniforms.proj.value=capture.projectionMatrixInverse
  renderer.setRenderTarget(rt);renderer.render(scene,capture)
  renderer.setRenderTarget(null);renderer.render(post,ortho)
  image.getContext('2d').drawImage(canvas,0,0)
 }finally{
  renderer.setRenderTarget(null);grade.uniforms.proj.value=camera.projectionMatrixInverse
  resize()
 }
 return image
}
let garageCenter=0,last
function render(t){
studio.sampleFrame(t)
start??=t;let dt=Math.min(.1,(t-(last??t))/1000);last=t
let k=1-Math.exp(-dt*(t-start<3400?1.32:8))
a+=(A-a)*k;b+=(B-b)*k;r+=(R-r)*k
garageCenter+=((el("garage").checked?3.8:0)-garageCenter)*k
let radius=r
camera.position.set(garageCenter+radius*Math.sin(a)*Math.cos(b),2.8+radius*Math.sin(b),3+radius*Math.cos(a)*Math.cos(b));camera.lookAt(garageCenter,2.8,3)
updateView(dt)
if(!time.value||Math.abs(day.value-D)>.001){
day.value+=(D-day.value)*k
const noon=Math.max(day.value,0),night=Math.max(-day.value,0)
sun.color.copy(C(0xffce93)).lerp(C(0xfff8ee),noon).lerp(C(0x7895ed),night)
sun.intensity=3.5-2.78*night;sun.position.y=11+noon*16
skyLight.intensity=.32+noon*.34-.17*night
scene.backgroundIntensity=.65+.29*noon-.586*night
scene.environmentIntensity=.66+.17*noon-.48*night
scene.fog.color.copy(C(0x988f81)).lerp(C(0x1e304b),night)
wm.uniforms.novaNight.value=night
renderer.shadowMap.needsUpdate=true}
time.value=t*.001;studio.tick(dt);renderer.setRenderTarget(rt);renderer.render(scene,camera);renderer.setRenderTarget(null);renderer.render(post,ortho)
intro.style.pointerEvents="none";intro.style.opacity=0;requestAnimationFrame(render)}
requestAnimationFrame(render)











