// A single high-resolution JPEG page keeps Cyrillic and the tenge glyph
// identical across PDF readers without a remote font dependency.
export function makePDF(jpeg,width,height){
 const parts=[],offsets=[0],enc=new TextEncoder()
 let length=0
 function push(value){
  const bytes=typeof value==='string'?enc.encode(value):value
  parts.push(bytes);length+=bytes.byteLength
 }
 function object(n,data){offsets[n]=length;push(n+' 0 obj\n'+data+'\nendobj\n')}
 push('%PDF-1.4\n%âãÏÓ\n')
 object(1,'<< /Type /Catalog /Pages 2 0 R >>')
 object(2,'<< /Type /Pages /Kids [3 0 R] /Count 1 >>')
 object(3,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Art 4 0 R >> >> /Contents 5 0 R >>')
 offsets[4]=length
 push('4 0 obj\n<< /Type /XObject /Subtype /Image /Width '+width+' /Height '+height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpeg.byteLength+' >>\nstream\n')
 push(jpeg);push('\nendstream\nendobj\n')
 const code='q 595 0 0 842 0 0 cm /Art Do Q\n'
 object(5,'<< /Length '+code.length+' >>\nstream\n'+code+'endstream')
 const xref=length
 push('xref\n0 6\n0000000000 65535 f \n')
 for(let n of offsets.slice(1))push(String(n).padStart(10,'0')+' 00000 n \n')
 push('trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n')
 return new Blob(parts,{type:'application/pdf'})
}
export function sheet(source,el){
 const c=document.createElement('canvas');c.width=1488;c.height=2105
 const g=c.getContext('2d'),ink='#142723',gold='#b8996c',cream='#f6f2ea'
 function rect(x,y,w,h,color){g.fillStyle=color;g.fillRect(x,y,w,h)}
 function text(s,x,y,font,color=ink,align='left'){
  g.font=font;g.textAlign=align;g.fillStyle=color;g.fillText(s,x,y)
 }
 const select=id=>el(id).selectedOptions[0].textContent
 const name=document.querySelector('h1').textContent
 const price=document.body.dataset.price
 rect(0,0,c.width,c.height,cream)
 rect(0,0,1488,167,ink)
 text('N O V A   H O U S E',80,101,'bold 33px Arial',cream)
 text('Luxury Collection',1408,105,'italic 45px Georgia',cream,'right')
 const ratio=Math.min(1488/source.width,788/source.height)
 const w=source.width*ratio,h=source.height*ratio
 rect(0,167,1488,788,ink)
 g.drawImage(source,(1488-w)/2,167+(788-h)/2,w,h)
 text(name,80,1090,'96px Georgia')
 text(price+' ₸',1408,1089,'bold 57px Arial',ink,'right')
 text(document.querySelector('.spec').textContent,82,1159,'31px Arial')
 text('Демонстрационная стоимость',1408,1159,'30px Arial',ink,'right')
 rect(80,1216,1328,2,gold)
 text('Выбранная комплектация',80,1316,'55px Georgia')
 const options=[['Фасад',select('facade'),'tint'],['Входная дверь',select('door')],['Крыша',el('roofColor').value.toUpperCase(),'roofColor'],['Оконные рамы',el('windowColor').value.toUpperCase(),'windowColor'],['Сад',select('garden')],['Освещение',select('skyMode')]]
 options.forEach(([key,value,color],i)=>{
  const x=80+(i%2)*692,y=1416+Math.floor(i/2)*102
  text(key,x,y,'31px Arial','#646c62')
  text(value,x+628,y,'bold 31px Arial',ink,'right')
  if(color)rect(x+628-g.measureText(value).width-56,y-27,34,34,el(color).value)
  rect(x,y+32,628,1,'#c9c6bb')
 })
 const extras=['pool','garage','balcony','terrace'].filter(id=>el(id).checked).map(id=>el(id).parentElement.textContent.trim())
 text(extras.join('    ·    ')||'Без дополнительных объектов',80,1771,'38px Georgia')
 text('Мебель и отделка',80,1860,'31px Arial','#646c62')
 text(el('interiorInfo').textContent,1408,1860,'31px Arial',ink,'right')
 rect(0,1954,1488,151,ink)
 text('NOVA HOUSE   /   Индивидуальная конфигурация',80,2044,'30px Arial',cream)
 text(new Date().toLocaleDateString('ru-RU'),1408,2044,'29px Arial',cream,'right')
 return c
}
export function download(page,name){
 page.toBlob(async blob=>{
  const pdf=makePDF(new Uint8Array(await blob.arrayBuffer()),page.width,page.height)
  const a=document.createElement('a');a.download=name+' — NOVA HOUSE.pdf'
  a.href=URL.createObjectURL(pdf);document.body.append(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(a.href),60000)
 },'image/jpeg',.95)
}
