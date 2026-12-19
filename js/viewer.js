import {token} from './site.js'
import {read} from './storage.js'
import {root,sample,board} from './calendar.js'
import {today} from './themes.js'
const link=location.hash.slice(1)
const id=link===token ? (await read('name:c1234') || token+'birthday') : link
const data=await read('gift:'+id) || (link===token ? {...sample(),id} : null)
if(data?.demo) data.times=sample(data.key).times
if(!data) root.textContent='This calendar is not available anymore.'
else {
  let date=today()
  board(data)
  function refresh(){
    if(date!==today()){date=today();board(data)}
  }
  setInterval(refresh,10000)
  document.addEventListener('visibilitychange',refresh)
}
