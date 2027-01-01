export default function({T,box,mat,layer,stone,trim,glass,strip,roofBand,roof,plaster,frame,bronze,soft,cyl,lamp,white,linen,bulb}){
 const pearl=mat(0xf5f0e6,.27,.13),brass=mat(0xb49867,.29,.7)
 // Rounded cantilevers are extruded from a continuous plan with bevelled edges.
 function slab(m,x,y,z,w,d,h,r){
  const p=new T.Shape(),a=w/2,b=d/2
  p.moveTo(-a+r,-b);p.lineTo(a-r,-b);p.absarc(a-r,-b+r,r,-Math.PI/2,0)
  p.lineTo(a,b-r);p.absarc(a-r,b-r,r,0,Math.PI/2)
  p.lineTo(-a+r,b);p.absarc(-a+r,b-r,r,Math.PI/2,Math.PI)
  p.lineTo(-a,-b+r);p.absarc(-a+r,-b+r,r,Math.PI,1.5*Math.PI)
  const bevel=Math.min(.047,h*.24)
  const geo=new T.ExtrudeGeometry(p,{depth:h-2*bevel,bevelSize:bevel,bevelThickness:bevel,bevelSegments:4,curveSegments:18})
  geo.rotateX(-Math.PI/2);geo.center()
  box(m,x,y,z,1,1,1,0,geo)
 }
 function wrap(cx,z,y,w,d,h,r,rail=false){
  const pts=[]
  for(let q=0;q<4;q++){
   const dx=(q===0||q===3?1:-1)*(w/2-r),dz=(q<2?1:-1)*(d/2-r)
   for(let j=0;j<=12;j++){
    const t=(q+j/12)*Math.PI/2
    pts.push([cx+dx+Math.cos(t)*r,z+dz+Math.sin(t)*r])
   }
  }
  pts.forEach(([x1,z1],i)=>{
   const [x2,z2]=pts[(i+1)%pts.length],u=x2-x1,v=z2-z1,len=Math.hypot(u,v),rot=-Math.atan2(v,u)
   box(glass,(x1+x2)/2,y,(z1+z2)/2,len+.006,h,.029,rot)
   box(rail?brass:trim,(x1+x2)/2,y+h/2,(z1+z2)/2,len+.01,.045,.063,rot)
   let count=Math.ceil(len/1.51)
   if(len>.7||i%4===0)for(let k=0;k<count;k++)box(rail?brass:trim,x1+u*k/count,y,z1+v*k/count,rail?.021:.055,h,.066,rot)
  })
 }
 for(let l=0;l<2;l++){
  const y=.3+3.64*l,x=l?-.95:0,w=l?15.6:17.7,d=l?7.46:8.18
  wrap(x,-.15,y+1.56,w,d,3.12,2.27)
  slab(brass,x,y+3.12,0,w+2.03,d+2.22,.1,2.82)
  slab(strip,x,y+3.19,0,w+2.13,d+2.32,.045,2.84)
  slab(l?roofBand:pearl,x,y+3.43,0,w+2.35,d+2.54,.44,2.94)
  slab(l?roof:pearl,x,y+3.651,0,w+2.09,d+2.29,.042,2.82)
  for(let side of [-1,1]){
   const px=x+side*(w/2-1.25)
   box(stone,px,y+1.56,-2.38,2.64,3.16,2.08,0,soft)
   for(let j=0;j<13;j++){
    let t=.09+j*.103
    box(brass,x+side*(w/2-2.27+2.43*Math.cos(t)),y+1.56,d/2-2.42+2.43*Math.sin(t),.072,3.13,.17,-side*t)
   }
  }
  for(let j=-5;j<=5;j++)box(lamp,j*1.11,y+3.055,d/2+.39,.087,.022,.087,0,cyl)
 }
 layer('balcony');wrap(0,0,4.48,19.05,10.12,1.01,2.65,true)
 layer('base')
 // Sculptural portico, fan of angled fins.
 for(let j=0;j<10;j++){
  const x=-5.1+j*.125
  box(stone,x,1.82,4.21,.098,3.46,.58,-.24,soft,-.37)
  box(brass,x,5.48,3.92,.074,3.43,.36,-.12,soft,.38)
 }
 layer('pool')
 for(let z of [9.02,15.13])box(strip,-1.14,.104,z,12.19,.034,.034)
 for(let x of [-7.26,4.97])box(strip,x,.104,12.08,.032,.034,6.17)
 for(let x of [-5.64,-2.45,.74,3.93]){
  box(pearl,x,.29,8.75,1.42,.53,.43,0,soft)
  box(brass,x,.56,8.93,1.05,.04,.32)
  box(glass,x,.322,9.087,.99,.47,.025)
  box(strip,x,.54,9.074,.99,.019,.028)
 }
 layer('terrace')
 box(pearl,-4.3,.58,6.31,2.12,.49,1.43,0,soft)
 box(linen,-4.3,.87,6.31,1.99,.22,1.32,0,soft)
 layer('base')
}

