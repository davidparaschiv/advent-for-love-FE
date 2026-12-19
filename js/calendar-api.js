const base='https://jrmiblvqrvrivhlapfor.supabase.co/functions/v1/'
const publishableKey='sb_publishable_3641SVj0ffplvY8Kbc5WrQ__rRelXu0'

async function hash(value){
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))
  return Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('')
}

function encode(hex){
  const bytes=hex.match(/../g).map(pair=>parseInt(pair,16))
  return btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
}

export function giftLink(data){
  return new URL('./#/view/'+encode(data.nameHash)+'/'+encode(data.id),location.href).href
}

export function parseLink(link){
  if(!/^[A-Za-z0-9_-]{43}\/[A-Za-z0-9_-]{43}$/.test(link))return null
  const parts=link.split('/')
  const values=parts.map(part=>{
    const bytes=atob(part.replaceAll('-','+').replaceAll('_','/')+'=')
    return Array.from(bytes,c=>c.charCodeAt(0).toString(16).padStart(2,'0')).join('')
  })
  if(values.some((value,i)=>encode(value)!==parts[i]))return null
  return {nameHash:values[0],token:values[1]}
}

async function request(route,payload){
  const response=await fetch(base+route,{
    method:'POST',
    headers:{apikey:publishableKey,'Content-Type':'application/json'},
    body:JSON.stringify(payload),
    signal:AbortSignal.timeout(15000),
  })
  if(route==='calendar-view' && [404,410,423].includes(response.status))return null
  if(!response.ok){
    const details=response.status===409?await response.json().catch(()=>null):null
    throw Object.assign(Error('Calendar request failed'),{route,status:response.status,code:details?.code})
  }
  return response.json()
}

export const readCalendar=access=>request('calendar-view',access)

export async function readSurprise(access,index){
  const item=await request('calendar-view',{...access,index})
  if(item?.kind==='photo'){
    const response=await fetch(item.file,{signal:AbortSignal.timeout(15000)})
    if(!response.ok)throw Error('Could not download photo')
    item.file=await response.blob()
  }
  return item
}

export async function loginCalendar(name,password){
  const nameHash=await hash(name.trim().normalize('NFC').toLowerCase())
  const passwordHash=await hash(password)
  const {session}=await request('calendar-edit/login',{nameHash,passwordHash})
  return session
}

export const loadEditor=session=>request('calendar-edit/read',{session})
export const logoutCalendar=session=>request('calendar-edit/logout',{session})

export async function saveDay(session,index,item,revision){
  let path=item.path
  if(item.file?.bytes){
    const type=item.file.type.split(';')[0]
    const upload=await request('calendar-edit/upload',{session,index,type})
    const response=await fetch(upload.url,{
      method:'PUT',headers:{'Content-Type':type},body:item.file.bytes,signal:AbortSignal.timeout(60000),
    })
    if(!response.ok)throw Error('Upload failed')
    path=upload.path
  }
  return request('calendar-edit/save',{session,index,revision,kind:item.kind,text:item.text,path})
}

export function newOrder(){
  return Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('')
}

export const orderStatus=order=>request('calendar-checkout/status',{order})
export async function cancelOrder(order){
  try{await request('calendar-checkout/cancel',{order})}
  catch(error){if(error.status!==404)throw error}
}

export async function startCheckout(data,progress,retry=true){
  const files=[]
  const items=[]
  for(const [index,item] of data.items.entries()){
    const entry={kind:item.kind,text:item.text}
    if(item.file){
      const file=item.file.bytes ? new Blob([item.file.bytes],{type:item.file.type}) : item.file
      if(!(file instanceof Blob)||!file.size||file.size>6*1024*1024)throw Error('Check the file on day '+(index+1)+'. Maximum size is 6 MB.')
      files[index]=file
      entry.type=file.type.split(';')[0]
    }
    items.push(entry)
  }
  const order=data.order
  const nameHash=await hash(data.name.trim().normalize('NFC').toLowerCase())
  const {uploads}=await request('calendar-checkout/prepare',{
    order,nameHash,items,theme:data.key,zone:Intl.DateTimeFormat().resolvedOptions().timeZone,
    end:new Date(data.times.at(-1)).toISOString().slice(0,10),
  })
  let done=0
  async function upload(){
    while(uploads.length){
      const {url,index}=uploads.shift()
      const response=await fetch(url,{method:'PUT',headers:{'Content-Type':items[index].type},
        body:files[index],signal:AbortSignal.timeout(60000)})
      if(!response.ok)throw Error('Upload interrupted. Please try again.')
      progress(++done)
    }
  }
  const workers=await Promise.allSettled([upload(),upload(),upload()])
  const failure=workers.find(result=>result.status==='rejected')
  if(failure)throw failure.reason
  let checkout
  try{
    checkout=await request('calendar-checkout/pay',{order})
  }catch(error){
    // Expiration cleanup can remove an unpaid reservation between prepare and pay.
    if(retry && error.status===404)return startCheckout(data,progress,false)
    throw error
  }
  if(typeof checkout?.url!=='string'||!checkout.url.trim()){
    throw Object.assign(Error('Missing payment URL'),{route:'calendar-checkout/pay'})
  }
  location.assign(checkout.url)
}
