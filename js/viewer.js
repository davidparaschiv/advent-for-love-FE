import {token,prototype} from './site.js'
import {read} from './storage.js'
import {root,sample,board} from './calendar.js'
import {readCalendar,readSurprise,parseLink} from './calendar-api.js'

const link=location.hash.slice(1)
const remote=parseLink(link)
const photos=new Map()
const loading=root.innerHTML
let refreshTimer,refreshAt,refreshing

function status(message,retry=false){
  root.className='view-status'
  root.removeAttribute('aria-busy')
  root.innerHTML='<p role="status"></p>'
  root.firstElementChild.textContent=message
  if(retry){
    const button=document.createElement('button')
    button.className='btn'
    button.textContent='Try again'
    button.onclick=()=>{
      root.setAttribute('aria-busy','true')
      root.innerHTML=loading
      refresh()
    }
    root.append(button)
  }
}

function unavailable(){
  document.querySelector('#panel').close()
  status('This calendar is not available anymore.')
}

function readDay(index){
  if(photos.has(index))return photos.get(index)
  const pending=readSurprise(remote,index).then(item=>{
    if(item?.kind!=='photo')photos.delete(index)
    return item
  }).catch(error=>{
    photos.delete(index)
    throw error
  })
  photos.set(index,pending)
  return pending
}

async function loadArt(key){
  const image=new Image()
  image.src='assets/boards/'+key+'.webp'
  await image.decode()
}

async function remoteBoard(){
  const data=await readCalendar(remote)
  if(!data)return unavailable()
  await loadArt(data.key)
  const date=Date.parse(data.today)
  const next=Date.parse(data.nextDayAt)
  const now=Date.parse(data.now)
  refreshAt=Date.now()+Math.max(1000,next-now)
  const todayIndex=data.times.indexOf(date)
  data.id=remote.nameHash
  board(data,null,false,{
    today:date,
    open:index=>Date.now()>=refreshAt ? null : readDay(index),
    refresh,
  })
  root.removeAttribute('aria-busy')
  if(data.todayPhoto && todayIndex!==-1){
    requestAnimationFrame(()=>setTimeout(()=>readDay(todayIndex).catch(()=>{}),0))
  }
}

async function localBoard(){
  if(!prototype)return unavailable()
  const id=link===token ? (await read('name:c1234') || token+'birthday') : link
  const data=await read('gift:'+id) || (link===token ? {...sample(),id} : null)
  if(!data)return unavailable()
  if(data.demo)data.times=sample(data.key).times
  await loadArt(data.key)
  board(data)
  root.removeAttribute('aria-busy')
  refreshAt=new Date().setHours(24,0,0,0)
}

function refresh(){
  if(refreshing)return refreshing
  photos.clear()
  if(remote)document.querySelector("#panel").close()
  clearTimeout(refreshTimer)
  refreshAt=undefined
  refreshing=(remote?remoteBoard():localBoard())
    .catch(()=>status('Could not load your calendar.',true))
    .finally(()=>{
      refreshing=null
      if(refreshAt)refreshTimer=setTimeout(refresh,Math.max(1000,refreshAt-Date.now()))
    })
  return refreshing
}

window.addEventListener('hashchange',()=>location.reload())
document.addEventListener('visibilitychange',()=>{
  if(!document.hidden && refreshAt && Date.now()>=refreshAt)refresh()
})
refresh()
