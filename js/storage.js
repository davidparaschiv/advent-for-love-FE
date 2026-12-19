const db = new Promise((resolve,reject)=>{
  const req=indexedDB.open('advent-for-love',1)
  req.onupgradeneeded=()=>req.result.createObjectStore('calendars')
  req.onsuccess=()=>resolve(req.result)
  req.onerror=()=>reject(req.error)
})
export async function read(key){
  const database=await db
  return new Promise((resolve,reject)=>{
    const req=database.transaction('calendars').objectStore('calendars').get(key)
    req.onsuccess=()=>resolve(req.result)
    req.onerror=()=>reject(req.error)
  })
}
export async function save(key,value){
  const database=await db
  return new Promise((resolve,reject)=>{
    const tx=database.transaction('calendars','readwrite')
    const store=tx.objectStore('calendars')
    if(value) store.put(value,key)
    else store.delete(key)
    tx.oncomplete=resolve
    tx.onabort=()=>reject(tx.error)
  })
}
