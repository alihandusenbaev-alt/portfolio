export default function({T,box,mat,layer,stone,trim,glass,strip,roof,oak,deck,frame,plaster,linen,soft,lamp,bulb,tuft,bush}){
 const pine=mat(0xc59662),slate=mat(0x383633),rock=mat(0x736959)
 function gable(x,z,width,depth,eave,rise,main){
  const half=width*.5,slope=Math.atan2(rise,half),ridge=eave+rise,span=half+.38
  for(let side of [-1,1]){
   const mid=x+side*span/2,y=ridge-span*Math.tan(slope)/2,len=span/Math.cos(slope)
   const angle=-side*slope
   box(roof,mid,y,z,len+.08,.25,depth+.98,0,undefined,angle)
   for(let i=0;i<=22;i++)box(roof,mid,y+.139,z+(i/22-.5)*(depth+.91),len,.053,.038,0,undefined,angle)
   for(let end of [-1,1]){
    box(oak,mid,y-.14,z+end*(depth/2+.45),len,.19,.13,0,undefined,angle)
    box(strip,mid,y-.243,z+end*(depth/2+.38),len,.026,.028,0,undefined,angle)
   }
   if(main)box(stone,x+side*(half-.1),4.86,z,.24,2.2,depth)
   if(!main&&side*x>0)box(stone,x+side*(half-.1),1.89,z,.24,3.18,depth)
  }
  for(let end of [-1,1]){
   const zz=z+end*depth*.5
   for(let i=0;i<14;i++){
    let pos=(i+.5)/14*width-half,H=ridge-Math.abs(pos)*Math.tan(slope)-.52
    box(end===1&&(main||Math.abs(pos)<1.4)?glass:stone,x+pos,.3+H/2,zz,width/14+.009,H,.067)
    box(trim,x+pos-width/28,.3+H/2,zz+end*.065,.062,H+.3,.142)
   }
   for(let s of [-1,1]){
    box(oak,x+s*(half-.12),eave/2+.1,zz+end*.15,.28,eave,.29)
   }
  }
 }
 gable(0,-.34,10.6,8.6,5.96,3.7,true)
 for(let s of [-1,1]){
  const x=s*7.03
  gable(x,-.51,3.74,7.75,3.51,1.45,false)
  box(glass,x,1.81,3.473,2.71,2.96,.06)
  for(let j=-1;j<=1;j++)box(trim,x+j*1.36,1.81,3.55,.079,2.95,.122)
  for(let j=0;j<23;j++)box(pine,x-1.73+j*.157,4.11-Math.abs(j-11)*.057,3.458,.064,Math.max(.14,1.26-Math.abs(j-11)*.112),.088)
  for(let j=0;j<42;j++)box(oak,s*8.94,1.84,-4.16+j*.18,.13,3.1,.119)
 }
 box(deck,0,3.76,-.22,10.61,.4,8.99)
 box(oak,0,3.74,4.29,10.69,.42,.25)
 for(let x of [-4.4,-2.89,2.89,4.4])box(oak,x,3.24,4.14,.18,5.96,.27)
 for(let y of [3.46,5.88])box(trim,0,y,4.061,10.55,.104,.12)
 for(let x of [-3.7,3.7])for(let j=0;j<11;j++)box(stone,x-.69+j*.138,1.86,4.19,.114,3.12,.26)
 box(rock,-4.21,4.19,-.71,1.19,8.2,1.27)
 box(slate,-4.21,8.36,-.71,1.4,.17,1.49)
 layer('balcony')
 box(deck,0,3.85,4.85,6.07,.23,1.47)
 for(let j=-14;j<=14;j++)box(oak,j*.21,4.47,5.54,.074,1.05,.096)
 box(oak,0,5.02,5.54,6.14,.095,.166)
 for(let x of [-3,3]){
  box(oak,x,4.47,4.86,.075,1.05,1.4)
  box(oak,x,1.96,5.28,.21,3.65,.24)
 }
 layer('base')
 for(let s of [-1,1]){
  layer(s>0?'gardenRight':'gardenLeft')
  for(let j=0;j<12;j++){
   bush(s*(10.55+Math.sin(j)),0,6+j*.59,.68+Math.sin(j)*.23)
   tuft(s*9.75,0,7.65+j*.55,.93)
   if(j%3===0){
    box(frame,s*9.77,.29,7.83+j*.55,.145,.68,.145)
    box(lamp,s*9.77,.59,7.83+j*.55,.154,.132,.154)
   }
  }
 }
 layer('base')
}



