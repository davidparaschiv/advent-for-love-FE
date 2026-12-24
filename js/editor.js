import {startCheckout,cancelOrder,newOrder,orderStatus,giftLink,loginCalendar,loadEditor,logoutCalendar,saveDay} from './calendar-api.js'
import {present,surpriseMarkup} from './surprises.js'
import {preparePhoto} from './photo.js'
import {voiceRecorder} from './media.js'
import {$} from './site.js'
import {priceFor,themes,applyTheme,dates,day,today,pretty,period,iso,art} from './themes.js'
import {root,popup,attach,showSurprise,board,kinds,complete,markComplete} from './calendar.js'
import {save,read} from './storage.js'
const requested=new URLSearchParams(location.search).get('theme')
let draft=await read('draft')
// Suppress browser validation bubbles while preserving required fields and keyboard focus.
document.addEventListener('invalid',event=>{
  event.preventDefault()
  const field=event.target
  if(field.form?.querySelector(':invalid')===field)field.focus()
},true)
let loadFailed=false
let current
let editorSession=localStorage.getItem('editorSession')
if(editorSession && !requested){
  try{
    current=await loadEditor(editorSession)
  }catch(error){
    if([401,410].includes(error.status))localStorage.removeItem('editorSession')
    else loadFailed=true
  }
}
let data, timer
const options=Object.entries(themes).map(([k,t])=>`<option value="${k}">${t.name}</option>`).join('')
function start(){
  root.className='setup'
  root.innerHTML=`<label class="cover">
    <img alt="" id="cover" width="1000" height="1000">
    <span aria-hidden="true"><small>Occasion</small><strong></strong><span>Change</span></span>
    <select id="theme" form="new-calendar" aria-label="Occasion">${options}</select>
  </label>
  <div class="details">
    <form id="new-calendar">
      <label>Calendar name<input id="name" autocapitalize="off" spellcheck="false" required maxlength="60" pattern=".*\\S.*" autocomplete="off"></label>
      <label id="when"></label>
      <div id="range" aria-live="polite"><span></span><strong></strong></div>
      <button class="btn">${draft?'Replace draft and start':'Start creating'}</button>
      <small id="startStatus" role="status"></small>
    </form>
    <div class="entry">
      ${draft?'<button id="resume">Continue draft</button>':''}
      ${current?'<button id="resumePaid">Edit saved calendar</button>':'<button id="login">Open an existing calendar</button>'}
    </div>
  </div>`
  if(loadFailed)$('#login').textContent='Reconnect to your calendar'
  if(draft) $('#resume').onclick=()=>openEditor(draft)
  if(current) $('#resumePaid').onclick=()=>openEditor(current)
  else $('#login').onclick=login
  const select=$('#theme')
  if(Object.hasOwn(themes,requested)) select.value=requested
  function update(){
    const t=themes[select.value],now=today(),year=Number(iso(now).slice(0,4))
    applyTheme(select.value)
    $('#cover').src=art(select.value)
    $('.cover strong').textContent=t.name
    const skipCurrentYear=t.nextYear || (t.month && dates(select.value,String(year)).at(-1)<now)
    const first=skipCurrentYear ? year+1 : year
    $('#when').innerHTML=t.month?'Year<select id="date">'+[first,first+1,first+2].map(n=>'<option>'+n+'</option>').join('')+'</select>':
      t.days?`Event date<input required id="date" type="date" min="${iso(now)}" value="${iso(now+6*day)}">`:
      `Month<input required id="date" type="month" pattern="[0-9]{4}-(0[1-9]|1[012])" min="${iso(now).slice(0,7)}" value="${iso(now).slice(0,7)}">`
    $('#date').oninput=()=>{
      const el=$('#date')
      if(!el.value||!el.validity.valid)return
      const times=dates(select.value,el.value)
      $('#range span').textContent=period(times)
      $('#range strong').textContent=priceFor(times.length)
    }
    $('#date').oninput()
  }
  select.onchange=update
  update()
  $('#new-calendar').onsubmit=async e=>{
    e.preventDefault()
    const name=$('#name').value.trim()
    if(!name)return
    const form=e.currentTarget
    const status=$('#startStatus')
    const times=dates(select.value,$('#date').value)
    const fresh={name,key:select.value,times,items:times.map(()=>null)}
    const controls=root.querySelectorAll('button,input,select')
    controls.forEach(control=>control.disabled=true)
    try{
      if(draft?.order){
        status.textContent='Closing the previous checkout…'
        try{await cancelOrder(draft.order)}
        catch(error){
          if(error.code==='checkout_busy' && name.normalize('NFC').toLowerCase()===draft.name.normalize('NFC').toLowerCase()){
            fresh.order=draft.order
            fresh.needsCancel=true
          }else if(!['checkout_busy','payment_complete'].includes(error.code)){
            status.textContent=checkoutNotice(error)
            return
          }
        }
      }
      try{await save('draft',fresh)}
      catch{
        status.textContent='Could not save your new calendar. Check your browser storage.'
        return
      }
      openEditor(fresh)
    }finally{
      if(form.isConnected)controls.forEach(control=>control.disabled=false)
    }
  }
}
function login(){
  popup(`<h2>Open your calendar</h2><form><label>Calendar name<input id="user" autocapitalize="off" autocomplete="username" required></label><label>Password<input type="password" id="pass" autocomplete="current-password" required></label>
  <small role="alert"></small><button class="btn">Open calendar</button></form>`)
  $('#inside form').onsubmit=async e=>{
    e.preventDefault()
    const name=$('#user').value.trim().toLowerCase()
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
      editorSession=key
      gift.name=name
      $('#panel').close()
      openEditor(gift)
    }catch(error){
      notice.textContent=error.status===401?'Check your calendar name and password.':
        error.status===429?'Too many attempts. Try again later.':'Could not load your calendar. Try again.'
    }finally{button.disabled=false}
  }
}
function openEditor(gift){
  data=gift
  board(data,edit)
  $('#tools').innerHTML=`<h3><span></span></h3>
    <button id="preview" type="button" role="switch" aria-checked="false">Preview<i aria-hidden="true"></i></button>`
  $('#tools h3 span').textContent=data.name||''
  $('#bottom').innerHTML=`<button id="exit" class="link">Exit calendar</button>
    <div class="completion"><small id="status" role="status"></small>
      <progress max="${data.times.length}" value="0" aria-label="Filled days"></progress></div>
    <button id="pay" class="btn">${data.id?'View calendar':'Checkout Now'}</button>`
  statusText()
  const toggle=$('#preview')
  toggle.onclick=()=>{
    const preview=root.classList.toggle('previewing')
    root.classList.toggle('editing',!preview)
    toggle.setAttribute('aria-checked',String(preview))
    for(const door of root.querySelectorAll('.door')){
      if(preview)door.removeAttribute('aria-description')
      else{
        door.classList.remove('open')
        markComplete(door,data.items[door.dataset.day])
      }
    }
  }
  $('#pay').onclick=()=>data.id?share():checkout()
  $('#exit').onclick=async()=>{
    if(!await persist())return
    if(data.nameHash){
      localStorage.removeItem('editorSession')
      try{await logoutCalendar(editorSession)}
      catch{
        $('#status').textContent='Signed out on this device. Could not end the server session.'
        $('#exit').onclick=()=>location.replace('create.html')
        return
      }
    }
    location.replace('create.html')
  }
}
function statusText(){
  if(!$('#status'))return
  const filled=data.items.filter(complete).length
  $('#bottom progress').value=filled
  $('#status').textContent=filled+' of '+data.times.length+' filled'
}
async function persist(){
  if(data.nameHash)return true
  clearTimeout(timer)
  try{
    await save('draft',data)
    statusText()
    return true
  }catch{
    $('#status').textContent='Could not save. Check your browser storage.'
    return false
  }
}
function checkPayment(){
  location.replace('create.html?payment=success')
}
function checkoutNotice(error){
  if(error.status===409)return 'Your draft is safe. If you haven’t paid, try again in two minutes. If you paid, check your email for the calendar.'
  return 'We couldn’t close checkout. Your draft is safe. Please try again later.'
}
async function edit(i){
  if(data.order && !data.needsCancel){
    try{
      await cancelOrder(data.order)
      delete data.order
      await persist()
    }catch(error){
      if(error.code==='payment_complete')return checkPayment()
      // Keep local editing available. Close the old checkout before paying for changes.
      data.needsCancel=true
      await persist()
    }
  }
  if(!root.classList.contains('editing'))return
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
  const desktop=matchMedia('(min-width:850px)')
  desktop.addEventListener('change',render)
  function render(){
    if(!studio.isConnected)return
    proof.querySelector('audio')?.pause()
    if(!desktop.matches){
      proof.replaceChildren()
      return
    }
    proof.innerHTML=surpriseMarkup(item.kind,last)
    attach(item)
    present(proof,item,last,false)
    if(!item.file && item.kind==='photo'){
      $('#media').innerHTML='<img class="placeholder" alt="" src="'+art(data.key)+'">'
    }
    proof.scrollTop=0
  }
  $('#try').onclick=()=>{
    if(!complete(item)){
      if(!panel.querySelector('form').checkValidity())return
      if(item.kind==='audio')$('.mic')?.focus()
      else text.focus()
      return
    }
    const scrollTop=panel.scrollTop
    showSurprise(item,last,()=>{
      $('#inside').replaceChildren(studio)
      render()
      panel.scrollTop=scrollTop
      $('#try').focus({preventScroll:true})
    })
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
      upload.innerHTML=`<label class="picker">
        <input aria-label="Photograph" type="file" accept="image/*,.heic,.heif">
        <img alt="" hidden>
        <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
          <rect x="2.5" y="3" width="19" height="18" rx="4"/>
          <circle cx="8" cy="8.5" r="1.6"/>
          <path d="M3 17l5-4 3 2 5-6 5 6"/>
        </svg><span></span>
      </label><small role="status"></small>`
      const file=upload.querySelector('input')
      const status=upload.querySelector('small')
      const submit=$('#inside button[type=submit]')
      const thumb=upload.querySelector('img')
      let thumbUrl
      dispose=()=>{if(thumbUrl)URL.revokeObjectURL(thumbUrl)}
      function updatePicker(){
        file.required=!item.file
        upload.querySelector('span').textContent=item.file?'Change photo':'Choose photo'
        if(!item.file)return
        dispose()
        const image=item.file.bytes ? new Blob([item.file.bytes],{type:item.file.type}) : item.file
        thumb.src=typeof image==='string' ? image : (thumbUrl=URL.createObjectURL(image))
        thumb.hidden=false
      }
      updatePicker()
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
          updatePicker()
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
    const message=proof.querySelector('.message')
    if(message)message.textContent=item.text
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
        submit.textContent=error.status===409?'Reload to edit':'Retry save'
        if(error.status===409)form.onsubmit=event=>{
          event.preventDefault()
          location.reload()
        }
        return
      }finally{
        for(const control of controls)control.disabled=false
        panel.oncancel=null
        if(submit.textContent==='Saving…')submit.textContent='Done'
      }
    }
    panel.close()
  }
  $('#panel').addEventListener('close',()=>{
    desktop.removeEventListener('change',render)
    dispose?.()
    markComplete(door,data.items[i])
    persist()
  },{once:true})
}
window.addEventListener('pagehide',()=>{if(data&&$('#status'))persist()})
function checkout(){
  const empty=data.items.findIndex(item=>!complete(item))
  if(empty>=0){
    popup(`<section class="next-day"><h2>One more step</h2><p>Fill every day before checkout.</p><button class="btn">Fill ${pretty(data.times[empty])}</button></section>`)
    $('#inside button').onclick=()=>edit(empty)
    return
  }
  const days=data.times.length
  popup(`<section class="checkout">
    <h2>Review your order</h2>
    <div class="checkout-item">
      <img src="${art(data.key)}" width="56" height="56" alt="">
      <div><strong>${themes[data.key].name}</strong><small>${days} days</small></div>
    </div>
    <dl class="checkout-total"><dt>One-time payment</dt><dd>${priceFor(days)}</dd></dl>
    <form>
      <label>Calendar name<input required maxlength="60" autocomplete="off"></label>
      <button class="btn">Continue to Stripe</button>
      <small role="status"></small>
    </form>
    <div class="checkout-provider">
      <span>Payments processed by</span>
      <img src="assets/brand/stripe-slate.svg" alt="Stripe">
    </div>
  </section>`)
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
    submit.textContent='Preparing checkout…'
    status.textContent=''
    try{
      if(data.order && (data.needsCancel || name.value.trim()!==data.name)){
        await cancelOrder(data.order)
        delete data.order
        delete data.needsCancel
      }
      data.name=name.value.trim()
      $('#tools h3 span').textContent=data.name
      data.order??=newOrder()
      if(!await persist()){
        status.textContent='Could not save your draft. Check browser storage.'
        return
      }
      await startCheckout(data,n=>status.textContent='Files uploaded: '+n)
    }catch(error){
      if(error.code==='payment_complete')return checkPayment()
      if(error.code==='checkout_busy'){
        status.textContent='Checkout is still starting. Your draft is saved. Try again shortly.'
        return
      }
      if(error.route)console.warn('Checkout request failed',error.route,error.status??'Missing payment URL')
      status.textContent=error.route==='calendar-checkout/pay' && (error.status>=500 || !error.status)
        ? 'Could not open Stripe Checkout. Your draft is saved. Try again.'
        : error.route==='calendar-checkout/prepare' && error.status>=500
        ? 'Could not prepare your calendar for payment. Your draft is saved. Try again.'
        : error.status===422?'Some files are missing. Try checkout again to finish uploading.':
        error.status===410?'These calendar dates have expired. Start a new calendar.':
        error.status===409 && error.route==='calendar-checkout/prepare'
        ? 'This name or order is unavailable. If you haven’t paid, try a different calendar name.':
        error.route==='calendar-checkout/cancel' ? checkoutNotice(error):
        error.status===409?'This checkout is no longer available or already in progress. Check your payment before trying again.':
        error.status===429?'Too many attempts. Please try later.':
        error.status===400?'Check the dates and files in your calendar.':
        error.message.startsWith('Check the file')?error.message:'Checkout interrupted. Your draft is saved. Try again.'
    }finally{
      submit.textContent='Continue to Stripe'
      submit.disabled=name.disabled=$('#panel .close').disabled=false
      $('#panel').oncancel=null
    }
  }
}
function share(paymentSuccess=false){
  const url=giftLink(data)
  if(paymentSuccess){
    popup(`<section class="payment-success" tabindex="-1" autofocus aria-labelledby="paid-title">
      <img src="assets/brand/payment-success.svg" width="145" height="102" alt="">
      <h2 id="paid-title">Payment successful</h2>
      <p>An email has been sent to you with your calendar.</p>
      <a class="btn">View calendar</a>
      <button><svg aria-hidden="true" width="17" height="18" fill="none" stroke="currentColor" stroke-width="1.5">
        <rect x="2" y="5" width="10" height="11" rx="2"/><path d="M5 5V3Q5 1 7 1H13Q15 1 15 3V11Q15 13 12 13"/>
      </svg>Copy link</button>
    </section>`)
  }else popup(`<section class="sharing">
    <h2>Your calendar</h2>
    <label>Calendar link<input readonly aria-label="Calendar link"></label>
    <div class="actions"><button class="link">Copy link</button><a class="btn">View calendar</a></div>
  </section>`)
  const input=$('#inside input')
  if(input)input.value=url
  $('#inside a').href=url
  const copy=$('#inside button')
  copy.onclick=async()=>{
    input?.select()
    try{
      await navigator.clipboard.writeText(url)
      copy.textContent='Copied'
    }catch{
      if(!copy.isConnected)return
      if(!input)share()
      $('#inside input').select()
    }
  }
}
async function paymentReturn(payment){
  root.className='view-status'
  root.innerHTML='<p role="status"><span class="view-spinner" aria-hidden="true"></span>Checking your payment…</p>'
  try{
    if(payment==='cancelled'){
      await cancelOrder(draft.order)
      delete draft.order
      delete draft.needsCancel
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
        return share(true)
      }
      await new Promise(resolve=>setTimeout(resolve,2000))
    }
  }catch{}
  root.innerHTML='<h1>Payment pending</h1><p role="status">Check your email before trying again.</p><button class="btn">Check again</button><a href="create.html">Back to editor</a>'
  root.querySelector('button').onclick=()=>paymentReturn('success')
}
const payment=new URLSearchParams(location.search).get('payment')
if(draft?.order && ['success','cancelled'].includes(payment))await paymentReturn(payment)
else if(!requested&&current)openEditor(current)
else start()
