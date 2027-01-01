const catalog={
 solis:['Solis','420','4','385 000 000','Камень и стекло'],
 aurora:['Aurora','510','5','548 000 000','Плавные линии'],
 nordic:['Nordic','310','3','298 000 000','Северный минимализм']
}
const params=new URLSearchParams(location.search),id=params.get('villa')
const $=s=>document.querySelector(s)
if(Object.hasOwn(catalog,id)){
 const [name,size,beds,price]=catalog[id]
 document.body.dataset.villa=id;document.body.dataset.price=price
 document.title='Villa '+name+' · NOVA HOUSE'
 $('h1').textContent='Villa '+name
 $('.spec').textContent=size+' м²　 ·　 2 этажа　 ·　 '+beds+(beds==='5'?' спален':' спальни')
 $('.tag').textContent='Демо · '+price+' ₸'
 $('#intro b').innerHTML='NOVA HOUSE<span>Villa '+name+'</span>'
 const ids=Object.keys(catalog),nextId=ids[(ids.indexOf(id)+1)%ids.length]
 const jump=document.createElement('a')
 jump.className='switchVilla';jump.href='?villa='+nextId
 jump.title='Перейти к Villa '+catalog[nextId][0];jump.setAttribute('aria-label',jump.title)
 jump.textContent='→';$('.tag').append(jump)
 if(params.has('still'))document.body.classList.add('still')
 import('../scene.js').catch(error=>{
  console.error(error)
  $('#intro').innerHTML='<a href="./">Не удалось открыть виллу · К коллекции</a>'
  $('#intro').style.pointerEvents='auto'
 })
}else{
 document.body.classList.add('gallery')
 $('#collection').hidden=false
 $('#cards').innerHTML=Object.entries(catalog).map(([key,[name,size,beds,price,style]],i)=>
 '<a class="card" href="?villa='+key+'"><img src="assets/'+key+'.jpg" alt=""><div class="stamp">0'+(i+1)+'　 /　 '+style+'</div><div class="caption"><div class="cardTitle">Villa '+name+'</div><div class="meta">'+size+' м²　·　'+beds+(beds==='5'?' спален':' спальни')+'</div><div class="cardBottom">'+price+' ₸ <span>↗</span></div></div></a>').join('')
}
document.addEventListener('click',e=>{
 const a=e.target.closest('a')
 if(!a||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return
 e.preventDefault()
 document.body.classList.add('leaving')
 setTimeout(()=>location.assign(a.href),420)
})
window.addEventListener('pageshow',()=>document.body.classList.remove('leaving'))



const compare=$('#comparison')
function compareNow(){
 const rows=[
 ['Площадь',v=>v[1]+' м²'],['Спальни',v=>v[2]],['Архитектура',v=>v[4]],
 ['Фасад',(v,k,s)=>({stone:'Камень',oak:'Дуб',cement:'Бетон',plaster:'Штукатурка'})[s.facade||({solis:'stone',aurora:'plaster',nordic:'oak'})[k]]],
 ['Бассейн',(v,k,s)=>(s.pool??(k!=='nordic'))?'Есть':'Нет'],
 ['Гараж',(v,k,s)=>s.garage?'Есть':'Нет'],
 ['Балкон',(v,k,s)=>s.balcony===false?'Нет':'Есть'],
 ['Терраса',(v,k,s)=>s.terrace===false?'Нет':'Есть'],
 ['Демо-цена',v=>v[3]+' ₸']]
 const cells=fn=>Object.entries(catalog).map(([k,v])=>{
  let saved={}
  try{saved=JSON.parse(localStorage.getItem('nova.luxury.1.'+k)||'{}')}catch{}
  return '<td>'+fn(v,k,saved)+'</td>'
 }).join('')
 $('#compareData').innerHTML='<table><tr><th></th>'+cells((v,k)=>'<a href="?villa='+k+'"><img alt="" src="assets/'+k+'.jpg">Villa '+v[0]+' ↗</a>')+'</tr>'+
 rows.map(([title,fn])=>'<tr><th>'+title+'</th>'+cells(fn)+'</tr>').join('')+'</table>'
 compare.showModal()
}
$('#compareBtn').onclick=$('#compareHome').onclick=compareNow
$('#dismiss').onclick=()=>compare.close()


