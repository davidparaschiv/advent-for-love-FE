import {present,surpriseMarkup} from './surprises.js'
import {layout} from './layout.js'
import {$} from './site.js'
import {applyTheme,themes,pretty,period,today} from './themes.js'
export const kinds={letter:'Love letter',photo:'Photo',audio:'Voice note',scratch:'Scratch card',voucher:'Date voucher',final:'Final surprise'}
export const root=$('#workspace')
const panel=$('#panel')
let objectURL
function release(){
  panel.querySelector('audio')?.pause()
  if(objectURL) URL.revokeObjectURL(objectURL)
}
let returnToEditor
function dismiss(){
  if(!returnToEditor)return panel.close()
  const restore=returnToEditor
  returnToEditor=null
  release()
  restore()
}
panel.onclose=()=>{returnToEditor=null;release();$('#inside').replaceChildren()}
$('#panel .close').onclick=dismiss
panel.addEventListener('cancel',event=>{
  if(returnToEditor){
    event.preventDefault()
    dismiss()
  }
})
panel.addEventListener('click',event=>{
  if(!panel.contains(event.target) || panel.querySelector('.studio'))return
  const card=panel.querySelector('.surprise')
  if(card && !card.contains(event.target))dismiss()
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
    el.onerror=()=>{if(media.contains(el))media.textContent='Audio unavailable. Try again.'}
  }
  else {el.className='photo';el.alt='A photo for you'}
  // ArrayBuffers also work in WebKit contexts that reject IndexedDB Blob writes.
  const file=item.file.bytes instanceof ArrayBuffer ? new Blob([item.file.bytes],{type:item.file.type}) : item.file
  el.src=typeof file==='string'?file:(objectURL=URL.createObjectURL(file))
  media.append(el)
}
export function showSurprise(item,last,onDismiss){
  returnToEditor=onDismiss
  popup(surpriseMarkup(item.kind,last))
  attach(item)
  panel.scrollTop=0
  panel.querySelector('.close').focus({preventScroll:true})
  present(panel,item,last)
}
export const complete=item=>!!item&&(['photo','audio'].includes(item.kind)?!!item.file:!!item.text.trim())
export function markComplete(door,item){
  const done=complete(item)
  door.classList.toggle('done',done)
  if(done)door.setAttribute('aria-description','Complete')
  else door.removeAttribute('aria-description')
}
export function board(data,edit,viewer){
  const {key,times,items}=data
  applyTheme(key)
  const now=viewer?.today ?? today()
  const {slots,columns,rows}=layout(times.length)
  root.className=edit?'stage editing':'stage receiving'
  root.innerHTML=`<section class="summary"><h1>${themes[key].name}</h1>
    <p>${period(times)}</p><div id="tools"></div></section>
    <div class="gift">
      <div class="board"></div>
      <div class="ribbon" aria-hidden="true"><i></i><b>♥</b></div>
    </div><div id="bottom"></div>`
  const gift=$('.gift')
  gift.style.setProperty('--cols',columns)
  gift.style.setProperty('--rows',rows)
  const grid=$('.board')
  let artwork=0
  slots.forEach((i,slot)=>{
    const blank=i===null
    const last=i===times.length-1
    const b=document.createElement(blank?'div':'button')
    const n=last ? 4 : [0,1,2,3,5,6,7,8][artwork++%8]
    b.className=blank?'spacer':last?'door finale':'door'
    b.style.setProperty('--x',['16.5%','50%','83.5%'][n%3])
    b.style.setProperty('--y',['23%','55%','88%'][Math.floor(n/3)])
    const diagonal=slot%columns+Math.floor(slot/columns)
    b.style.setProperty('--delay',diagonal*44+'ms')
    b.innerHTML='<i class="tile-art" aria-hidden="true"></i>'
    grid.append(b)
    if(blank){
      b.setAttribute('aria-hidden','true')
      return
    }
    const time=times[i]
    b.dataset.day=i
    const id='opened:'+data.id+':'+time
    b.insertAdjacentHTML('beforeend','<span>'+new Date(time).getUTCDate()+'</span>')
    b.disabled=!!viewer && time>now
    b.setAttribute('aria-label',pretty(time))
    if(last)b.setAttribute('aria-label',pretty(time)+' · Final surprise')
    if(viewer && time===now){
      b.classList.add('today')
      b.setAttribute('aria-current','date')
    }
    if(edit)markComplete(b,items[i])
    if(viewer && localStorage.getItem(id)) b.classList.add('open')
    b.onclick=async()=>{
      if(edit && root.classList.contains('editing'))return edit(i)
      if(viewer){
        popup('<p role="status" aria-busy="true"><span class="view-spinner" aria-hidden="true"></span>Opening your surprise…</p>')
        const pending=$('#inside').firstElementChild
        try{
          const item=await viewer.open(i)
          if(!panel.open || !pending.isConnected)return
          if(!item){panel.close();await viewer.refresh();return}
          showSurprise(item,last)
        }catch{
          if(panel.open && pending.isConnected){
            pending.removeAttribute('aria-busy')
            pending.textContent='Could not open this surprise. Close and try again.'
          }
          return
        }
      }else{
        showSurprise(complete(items[i])?items[i]:{kind:'letter',text:'This day is still empty.'},last)
      }
      if(viewer)localStorage.setItem(id,'1')
      b.classList.add('open')
    }

  })
}
