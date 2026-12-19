import {present,surpriseMarkup} from './surprises.js'
import {layout} from './layout.js'
import {$} from './site.js'
import {applyTheme,themes,pretty,today,day,dates,iso} from './themes.js'
export const kinds={letter:'Love letter',photo:'Photo',audio:'Voice note',scratch:'Scratch card',voucher:'Date voucher',final:'Final surprise'}
export const root=$('#workspace')
const panel=$('#panel')
let objectURL
function release(){
  panel.querySelector('audio')?.pause()
  if(objectURL) URL.revokeObjectURL(objectURL)
}
panel.onclose=()=>{release();$('#inside').replaceChildren()}
$('#panel .close').onclick=()=>panel.close()
panel.addEventListener('click',event=>{
  if(panel.querySelector('.studio'))return
  const card=panel.querySelector('.surprise')
  if(card && !card.contains(event.target))panel.close()
})
export function popup(html){
  release()
  $('#inside').innerHTML=html
  if(!panel.open)panel.showModal()
}
export function attach(item){
  release()
  const media=$('#media')
  media.replaceChildren()
  if(!item.file) return
  const el=document.createElement(item.kind==='audio'?'audio':'img')
  if(item.kind==='audio'){
    el.controls=true
    el.onerror=()=>{if(media.contains(el))media.textContent='Audio unavailable. Try an MP3 recording.'}
  }
  else {el.className='photo';el.alt='A photo for you'}
  // ArrayBuffers also work in WebKit contexts that reject IndexedDB Blob writes.
  const file=item.file.bytes instanceof ArrayBuffer ? new Blob([item.file.bytes],{type:item.file.type}) : item.file
  el.src=typeof file==='string'?file:(objectURL=URL.createObjectURL(file))
  media.append(el)
}
function show(item,last){
  popup(surpriseMarkup(item.kind,last))
  attach(item)
  present(panel,item,last)
}
export function sample(key='birthday'){
  const t=themes[key], now=iso(today()), year=now.slice(0,4)
  const value=t.month?year:t.days?now:now.slice(0,7)
  const times=dates(key,value)
  const local=['localhost','127.0.0.1'].includes(location.hostname)
  const options=[
    {kind:'letter',text:'I still smile when I think of our first walk home.'},
    {kind:'scratch',text:'Tonight, we dance in the kitchen.'},
    {kind:'voucher',text:'Breakfast in bed for two'},
    {kind:'letter',text:'My favorite place is right next to you.'}
  ]
  if(local) options.splice(0,0,...['land.jpg','port.jpg','r.m4a'].map((f,i)=>({kind:i===2?'audio':'photo',file:'assets/local-test/'+f,text:''})))
  return {key,times,name:'c1234',items:times.map((_,i)=>i===times.length-1?{kind:'final',text:'Pack a bag. We leave on Friday!'}:{...options[i%options.length]})}
}
export const complete=item=>!!item&&(['photo','audio'].includes(item.kind)?!!item.file:!!item.text.trim())
export function board(data,edit,preview=false,viewer){
  const {key,times,items}=data
  applyTheme(key)
  const now=viewer?.today ?? today()
  if(!preview&&!edit&&now>times.at(-1)+day){
    root.className=''
    panel.close()
    root.innerHTML='<h2>This calendar is not available anymore.</h2>'
    return
  }
  const {slots,columns,rows}=layout(times.length)
  root.className=edit?'stage editing':preview?'stage previewing':'stage'
  root.innerHTML=`<section class="summary"><h1>${themes[key].name}</h1>
    <p>${pretty(times[0])} – ${pretty(times.at(-1))}</p><div id="tools"></div></section>
    <div class="gift"><div class="board"></div></div><div id="bottom"></div>`
  const gift=$('.gift')
  gift.style.setProperty('--cols',columns)
  gift.style.setProperty('--rows',rows)
  gift.classList.toggle('original',rows===3)
  gift.classList.toggle('tall',rows>columns)
  const grid=$('.board')
  slots.forEach((i,slot)=>{
    const blank=i===null
    const last=i===times.length-1
    const b=document.createElement(blank?'div':'button')
    const n=last ? 4 : [0,1,2,5,8,7,6,3][(slot+Math.floor(slot/columns)*2)%8]
    b.className=blank?'spacer':last?'door finale':'door'
    b.style.setProperty('--x',['15%','50%','85%'][n%3])
    b.style.setProperty('--y',['23%','57%','92%'][Math.floor(n/3)])
    grid.append(b)
    if(blank){
      b.setAttribute('aria-hidden','true')
      return
    }
    const time=times[i]
    b.dataset.day=i
    const id='opened:'+data.id+':'+time
    b.innerHTML='<span>'+new Date(time).getUTCDate()+'</span>'
    b.disabled=!edit&&!preview&&time>now
    b.setAttribute('aria-label',pretty(time)+(edit&&complete(items[i])?' complete':''))
    b.title=pretty(time)
    if(last)b.setAttribute('aria-label',pretty(time)+' · Final surprise')
    if(time===now&&!preview&&!edit)b.classList.add('today')
    if(edit&&complete(items[i])) b.classList.add('done')
    if(!edit&&!preview&&localStorage.getItem(id)) b.classList.add('open')
    b.onclick=async()=>{
      if(edit)return edit(i)
      if(viewer){
        popup('<p role="status" aria-busy="true"><span class="view-spinner" aria-hidden="true"></span>Opening your surprise…</p>')
        const pending=$('#inside').firstElementChild
        try{
          const item=await viewer.open(i)
          if(!panel.open || !pending.isConnected)return
          if(!item){panel.close();await viewer.refresh();return}
          show(item,last)
        }catch{
          if(panel.open && pending.isConnected){
            pending.removeAttribute('aria-busy')
            pending.textContent='Could not open this surprise. Close and try again.'
          }
          return
        }
      }else{
        if(!preview&&(time>today()||today()>times.at(-1)+day))return board(data)
        show(complete(items[i])?items[i]:{kind:'letter',text:'This day is still empty.'},last)
      }
      if(!preview)localStorage.setItem(id,'1')
      b.classList.add('open')
    }

  })
}
