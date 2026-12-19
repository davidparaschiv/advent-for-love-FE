import {present,surpriseMarkup} from './surprises.js'
import {preparePhoto} from './photo.js'
import {voiceRecorder} from './media.js'
import {$,token} from './site.js'
import {priceFor,themes,applyTheme,dates,day,today,pretty,iso,art} from './themes.js'
import {root,popup,attach,board,sample,kinds,complete} from './calendar.js'
import {save,read} from './storage.js'
const requested=new URLSearchParams(location.search).get('theme')
const draft=await read('draft')
const session=localStorage.getItem('creator')
const current=session&&await read('gift:'+session)
let data, timer
const options=Object.entries(themes).map(([k,t])=>`<option value="${k}">${t.name}</option>`).join('')
function start(){
  root.className='setup'
  root.innerHTML=`<div class="cover"><img alt="" id="cover"></div><section class="details"><h1>Create a calendar</h1>
  <div class="actions entry">${draft?'<button id="resume" class="btn">Continue draft</button>':''}
  ${current?'<button id="resumePaid" class="link">Edit saved calendar</button>':'<button id="login" class="link">Open an existing calendar</button>'}</div>
  <form><label>Occasion<select id="theme">${options}</select></label>
  <label>Calendar name<input id="name" required maxlength="60" pattern=".*\\S.*" autocomplete="off"></label>
  <label id="when"></label><small id="range"></small>
  <button class="btn">Start creating</button></form></section>`
  if(draft) $('#resume').onclick=()=>openEditor(draft)
  if(current) $('#resumePaid').onclick=()=>openEditor(current)
  else $('#login').onclick=login
  const select=$('#theme')
  if(Object.hasOwn(themes,requested)) select.value=requested
  function update(){
    const t=themes[select.value],now=today(),year=Number(iso(now).slice(0,4))
    applyTheme(select.value)
    $('#cover').src=art(select.value)
    const first=year+(t.month&&dates(select.value,String(year)).at(-1)<now?1:0)
    $('#when').innerHTML=t.month?'Year<select id="date">'+[first,first+1,first+2].map(n=>'<option>'+n+'</option>').join('')+'</select>':
      t.days?`Event date<input required id="date" type="date" min="${iso(now)}" value="${iso(now+6*day)}">`:
      `Month<input required id="date" type="month" pattern="[0-9]{4}-(0[1-9]|1[012])" min="${iso(now).slice(0,7)}" value="${iso(now).slice(0,7)}">`
    $('#date').oninput=()=>{
      const el=$('#date')
      if(!el.value||!el.validity.valid)return
      const times=dates(select.value,el.value)
      $('#range').textContent=pretty(times[0])+' – '+pretty(times.at(-1))+' · '+priceFor(times.length)
    }
    $('#date').oninput()
  }
  select.onchange=update
  update()
  $('form').onsubmit=async e=>{
    e.preventDefault()
    const name=$('#name').value.trim()
    if(!name||name.toLowerCase()==='c1234'||await read('name:'+name.toLowerCase()))return alert('Please choose a different calendar name.')
    if(draft&&!confirm('Replace your current draft?'))return
    const times=dates(select.value,$('#date').value)
    const fresh={name,key:select.value,times,items:times.map(()=>null)}
    await save('draft',fresh)
    openEditor(fresh)
  }
}
function login(){
  popup(`<h2>Open your calendar</h2><form><label>Calendar name<input id="user" required></label><label>Password<input type="password" id="pass" required></label>
  <small role="alert"></small><button class="btn">Open calendar</button></form>`)
  $('#inside form').onsubmit=async e=>{
    e.preventDefault()
    const name=$('#user').value.trim().toLowerCase()
    const demo=name==='c1234'
    const id=await read('name:'+name) || (demo ? token+"birthday" : null)
    if(!id||$('#pass').value!=='c1234'){
      $('#inside small').textContent='Check your calendar name and password.'
      return
    }
    const gift=await read('gift:'+id)||{...sample(),id,demo:true}
    if(gift.demo)gift.times=sample(gift.key).times
    await save('gift:'+id,gift)
    localStorage.setItem('creator',id)
    $('#panel').close()
    openEditor(gift)
  }
}
function openEditor(gift){
  data=gift
  if(data.demo){
    data.times=sample(data.key).times
    data.name="c1234"
    save("name:c1234",data.id)
  }
  board(data,edit)
  const heading=document.createElement("img")
  heading.src=art(data.key)
  heading.alt=""
  $(".summary").prepend(heading)
  $('#tools').innerHTML=`<h3></h3><div class="actions"><progress max="${data.times.length}" value="0" aria-label="Filled days"></progress><button id="preview" class="link">Preview calendar</button><button id="pay" class="btn">${data.id?'View calendar':'Checkout · '+priceFor(data.times.length)}</button></div><small id="status" role="status"></small>`
  $('#tools h3').textContent=data.name
  statusText()
  $('#preview').onclick=()=>{
    board(data,null,true)
    const back=document.createElement('button')
    back.className='back'
    back.textContent='Back to editor'
    root.prepend(back)
    back.onclick=()=>{openEditor(data);$('#preview').focus()}
    back.focus()
    window.scrollTo({top:0,behavior:'instant'})
  }
  $('#pay').onclick=()=>data.id?share():checkout()
  $('#bottom').innerHTML='<button class="link">Exit calendar</button>'
  $('#bottom button').onclick=async()=>{
    await persist()
    localStorage.removeItem('creator')
    location.replace('create.html')
  }
}
function statusText(){
  if(!$('#status'))return
  const filled=data.items.filter(complete).length
  $('#tools progress').value=filled
  $('#status').textContent=filled+' of '+data.times.length+' days filled · Saved on this device'
}
async function persist(){
  clearTimeout(timer)
  try{
    await save(data.id?'gift:'+data.id:'draft',data)
    statusText()
  }catch(error){
    $('#status').textContent='Could not save. Check your browser storage.'
    alert('Could not save your calendar. Check your browser storage.')
    throw error
  }
}
function edit(i){
  const last=i===data.times.length-1
  const door=document.querySelector(`[data-day="${i}"]`)
  const item=data.items[i] ??= {kind:last?'final':'letter',text:''}
  const panel=$('#panel')
  popup(`<div class="studio">
    <section class="controls">
      <div class="occasion"><img src="${art(data.key)}" alt=""><div><small>${themes[data.key].name}</small><h2>${pretty(data.times[i])}</h2></div></div>
      <form>
        <label>Surprise<select id="kind">${Object.entries(kinds).filter(([k])=>last||k!=='final').map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></label>
        <div id="upload"></div>
        <label><span id="prompt"></span><textarea maxlength="1500"></textarea></label>
        <div class="studio-actions"><button type="button" class="btn" id="try">Preview</button><button type="submit" class="btn">Done</button></div>
      </form>
    </section>
    <div class="proof"></div>

  </div>`)
  const studio=$('.studio'),proof=$('.proof')
  const prompts={letter:'Your letter',voucher:'Your gift',photo:'Caption (optional)',audio:'Message (optional)',scratch:'Hidden message',final:'Your final surprise'}
  function render(replay=false){
    proof.querySelector('audio')?.pause()
    proof.innerHTML=surpriseMarkup(item.kind,last)
    attach(item)
    studio.classList.toggle('replaying',replay)
    present(proof,item,last,replay)
    if(!item.file && item.kind==='photo'){
      $('#media').innerHTML='<img class="placeholder" alt="" src="'+art(data.key)+'">'
    }
    proof.scrollTop=0
  }
  $('#try').onclick=()=>{
    if(!complete(item)){
      if(!panel.querySelector('form').reportValidity())return
      if(item.kind==='audio')$('.mic')?.focus()
      else text.focus()
      return
    }
    render(true)
    proof.scrollIntoView({block:'nearest',behavior:'instant'})
  }
  const kind=$('#kind'),upload=$('#upload'),text=$('textarea')
  kind.value=item.kind;text.value=item.text
  let dispose
  function fields(){
    $('#prompt').textContent=prompts[item.kind]
    dispose?.()
    dispose=null
    upload.replaceChildren()
    const audio=item.kind==='audio',photo=item.kind==='photo'
    upload.hidden=!audio&&!photo
    $('#inside button[type=submit]').disabled=false
    text.required=!audio&&!photo
    if(audio){
      dispose=voiceRecorder(upload,item,recording=>{
        item.file=recording
        render()
        persist()
      })
    }else if(photo){
      upload.innerHTML='<label>Photograph<input type="file" accept="image/*,.heic,.heif"><small role="status"></small></label>'
      const file=upload.querySelector('input')
      const status=upload.querySelector('small')
      const submit=$('#inside button[type=submit]')
      file.required=!item.file
      file.onchange=async()=>{
        const selected=file.files[0]
        if(!selected)return
        file.disabled=submit.disabled=true
        status.textContent='Preparing photo…'
        try{
          const photo=await preparePhoto(selected)
          const bytes=await photo.arrayBuffer()
          if(!file.isConnected)return
          item.file={bytes,type:photo.type}
          file.required=false
          status.textContent=''
          render()
          persist()
        }catch{
          file.value=''
          status.textContent='Cannot open this photo. Try a JPEG or PNG.'
        }finally{
          file.disabled=false
          if(file.isConnected)submit.disabled=false
        }
      }
    }
    render()
  }
  fields()
  kind.onchange=()=>{
    item.kind=kind.value
    delete item.file
    fields()
    persist()
  }
  text.oninput=()=>{
    item.text=text.value
    proof.querySelector('.message').textContent=item.text
    clearTimeout(timer)
    timer=setTimeout(persist,250)
  }
  $('#inside form').onsubmit=e=>{e.preventDefault();door.classList.toggle('done',complete(item));$('#panel').close()}
  $('#panel').addEventListener('close',()=>{
    dispose?.()
    door.classList.toggle('done',complete(item))
    persist()
  },{once:true})
}
window.addEventListener('pagehide',()=>{if(data&&$('#status'))persist()})
function checkout(){
  const empty=data.items.findIndex(item=>!complete(item))
  if(empty>=0){
    popup(`<h2>One more step</h2><p>Fill every day before checkout.</p><button class="btn">Fill ${pretty(data.times[empty])}</button>`)
    $('#inside button').onclick=()=>edit(empty)
    return
  }
  popup(`<h2>Checkout · ${priceFor(data.times.length)}</h2><p>Test checkout only. No charge or email will be sent.</p><form><label>Email<input type="email" required></label><button class="btn">Simulate payment</button></form>`)
  $('#inside form').onsubmit=async e=>{
    e.preventDefault()
    $('#inside button').disabled=true
    const id=Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join('')
    const gift={...data,id}
    await save('gift:'+id,gift)
    await save('name:'+data.name.toLowerCase(),id)
    await save('draft',null)
    localStorage.setItem('creator',id)
    openEditor(gift)
    share()
  }
}
function share(){
  const url=new URL('calendar.html#'+data.id,location.href)
  popup('<h2>Your calendar</h2><p>This test link works only in this browser.</p><input readonly aria-label="Calendar link"><div class="actions"><button class="link">Copy link</button><a class="btn">View calendar</a></div>')
  $('#inside input').value=url.href
  $('#inside a').href=url.href
  $('#inside button').onclick=async e=>{
    $('#inside input').select()
    await navigator.clipboard.writeText(url.href)
    e.target.textContent='Copied'
  }
}
if(!requested&&current)openEditor(current)
else start()
