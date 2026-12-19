import {startCheckout,cancelOrder,newOrder,orderStatus,giftLink,loginCalendar,loadEditor,logoutCalendar,saveDay} from './calendar-api.js'
import {present,surpriseMarkup} from './surprises.js'
import {preparePhoto} from './photo.js'
import {voiceRecorder} from './media.js'
import {$,token,prototype} from './site.js'
import {priceFor,themes,applyTheme,dates,day,today,pretty,iso,art} from './themes.js'
import {root,popup,attach,board,sample,kinds,complete} from './calendar.js'
import {save,read} from './storage.js'
const requested=new URLSearchParams(location.search).get('theme')
let draft=await read('draft')
const session=prototype&&localStorage.getItem('creator')
let current=session&&await read('gift:'+session)
let editorSession=localStorage.getItem('editorSession')
if(editorSession && !requested){
  try{
    current=await loadEditor(editorSession)
  }catch(error){
    if([401,410].includes(error.status))localStorage.removeItem('editorSession')
    else alert('Could not load your calendar. Please try again.')
  }
}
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
    if(!name||(prototype&&(name.toLowerCase()==='c1234'||await read('name:'+name.toLowerCase()))))return alert('Please choose a different calendar name.')
    if(draft&&!confirm('Replace your current draft?'))return
    if(draft?.order){
      try{await cancelOrder(draft.order)}
      catch{return alert('Please check your previous payment before starting a new calendar.')}
    }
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
    const id=prototype && (await read('name:'+name) || (demo ? token+"birthday" : null))
    if(!id){
      const button=$('#inside form button')
      const notice=$('#inside small')
      button.disabled=true
      try{
        const key=await loginCalendar(name,$('#pass').value)
        const gift=await loadEditor(key)
        if(!button.isConnected){
          await logoutCalendar(key)
          return
        }
        localStorage.setItem('editorSession',key)
        localStorage.removeItem('creator')
        editorSession=key
        gift.name=name
        $('#panel').close()
        openEditor(gift)
      }catch(error){
        notice.textContent=error.status===401?'Check your calendar name and password.':
          error.status===429?'Too many attempts. Try again later.':'Could not load your calendar. Try again.'
      }finally{button.disabled=false}
      return
    }
    if($('#pass').value!=='c1234'){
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
  $('#tools h3').textContent=data.name||''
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
    if(data.nameHash){
      localStorage.removeItem('editorSession')
      await logoutCalendar(editorSession).catch(()=>alert('Signed out here. Server session could not be revoked.'))
    }
    location.replace('create.html')
  }
}
function statusText(){
  if(!$('#status'))return
  const filled=data.items.filter(complete).length
  $('#tools progress').value=filled
  $('#status').textContent=filled+' of '+data.times.length+' days filled'+(data.nameHash?'':' · Saved on this device')
}
async function persist(){
  if(data.nameHash)return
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
async function edit(i){
  if(data.order){
    try{
      await cancelOrder(data.order)
      delete data.order
      await persist()
    }catch{return alert('Could not cancel checkout. Please check your payment.')}
  }
  const last=i===data.times.length-1
  const door=document.querySelector(`[data-day="${i}"]`)
  const original=data.items[i] ?? {kind:last?'final':'letter',text:''}
  const item=data.nameHash?{...original}:original
  if(!data.nameHash)data.items[i]=item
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
    delete item.path
    fields()
    persist()
  }
  text.oninput=()=>{
    item.text=text.value
    proof.querySelector('.message').textContent=item.text
    clearTimeout(timer)
    timer=setTimeout(persist,250)
  }
  const form=$('#inside form')
  form.onsubmit=async e=>{
    e.preventDefault()
    if(data.nameHash){
      if(!complete(item))return
      const submit=form.querySelector('button[type=submit]')
      const controls=[...form.elements,panel.querySelector('.close')].filter(el=>!el.disabled)
      for(const control of controls)control.disabled=true
      panel.oncancel=event=>event.preventDefault()
      submit.textContent='Saving…'
      try{
        const saved=await saveDay(editorSession,i,item,data.revision)
        data.items[i]=item
        data.revision=saved.revision
        statusText()
      }catch(error){
        alert(error.status===409?'Calendar changed. Reload before editing.':'Save failed. Please try again.')
        return
      }finally{
        for(const control of controls)control.disabled=false
        panel.oncancel=null
        submit.textContent='Done'
      }
    }
    panel.close()
  }
  $('#panel').addEventListener('close',()=>{
    dispose?.()
    door.classList.toggle('done',complete(data.items[i]))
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
  if(!prototype){
    popup('<h2>Checkout · '+priceFor(data.times.length)+'</h2><form><label>Calendar name<input required maxlength="60"></label><small role="status"></small><button class="btn">Stripe Secure Pay</button></form>')
    const form=$('#inside form')
    const name=form.querySelector('input')
    name.value=data.name
    form.onsubmit=async event=>{
      event.preventDefault()
      const status=form.querySelector('small')
      if(!name.value.trim())return
      const submit=form.querySelector('button')
      submit.disabled=name.disabled=$('#panel .close').disabled=true
      $('#panel').oncancel=e=>e.preventDefault()
      status.textContent='Preparing your calendar…'
      try{
        if(data.order && name.value.trim()!==data.name){
          await cancelOrder(data.order)
          delete data.order
        }
        data.name=name.value.trim()
        $('#tools h3').textContent=data.name
        data.order??=newOrder()
        await persist()
        await startCheckout(data,n=>status.textContent='Files uploaded: '+n)
      }catch(error){
        status.textContent=error.status===409?'Name reserved or payment pending. Check your email or choose another name.':
          error.status===429?'Too many attempts. Please try later.':
          error.status===400?'Check the dates and files in your calendar.':
          error.message.startsWith('Check the file')?error.message:'Checkout interrupted. Your draft is saved. Try again.'
      }finally{
        submit.disabled=name.disabled=$('#panel .close').disabled=false
        $('#panel').oncancel=null
      }
    }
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
  const url=new URL(data.nameHash?giftLink(data):'calendar.html#'+data.id,location.href)
  popup('<h2>Your calendar</h2><p>This test link works only in this browser.</p><input readonly aria-label="Calendar link"><div class="actions"><button class="link">Copy link</button><a class="btn">View calendar</a></div>')
  if(data.nameHash)$('#inside p').remove()
  $('#inside input').value=url.href
  $('#inside a').href=url.href
  $('#inside button').onclick=async e=>{
    $('#inside input').select()
    await navigator.clipboard.writeText(url.href)
    e.target.textContent='Copied'
  }
}
async function paymentReturn(payment){
  root.className='view-status'
  root.innerHTML='<p role="status">Checking your payment…</p>'
  try{
    if(payment==='cancelled'){
      await cancelOrder(draft.order)
      delete draft.order
      await save('draft',draft)
      history.replaceState(null,'','create.html')
      return openEditor(draft)
    }
    for(let attempt=0;attempt<10;attempt++){
      const result=await orderStatus(draft.order)
      if(result.paid){
        const gift=await loadEditor(result.session)
        editorSession=result.session
        localStorage.setItem('editorSession',editorSession)
        gift.name=draft.name
        await save('draft',null)
        history.replaceState(null,'','create.html')
        openEditor(gift)
        return share()
      }
      await new Promise(resolve=>setTimeout(resolve,2000))
    }
  }catch{}
  root.innerHTML='<p role="status">Payment confirmation pending. Check your email before trying again.</p><button class="btn">Check again</button><a href="create.html">Back to editor</a>'
  root.querySelector('button').onclick=()=>paymentReturn('success')
}
const payment=new URLSearchParams(location.search).get('payment')
if(draft?.order && ['success','cancelled'].includes(payment))await paymentReturn(payment)
else if(!requested&&current)openEditor(current)
else start()
