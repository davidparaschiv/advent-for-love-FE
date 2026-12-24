// Rejection sampling keeps all indices equally likely.
function pick(count) {
  const value = new Uint32Array(1)
  const limit = 2 ** 32 - (2 ** 32 % count)
  do { crypto.getRandomValues(value) } while (value[0] >= limit)
  return value[0] % count
}

export function layout(count) {
  const columns = count <= 15 ? 3 : 5
  const rows = Math.ceil(count / columns) | 1
  const capacity = columns * rows
  const middle = Math.floor(capacity / 2)
  const days = Array.from({length:count - 1}, (_,i)=>i)
  for (let i=days.length-1; i>0; i--) {
    const j = pick(i+1)
    ;[days[i],days[j]] = [days[j],days[i]]
  }
  const corners = [0,capacity-1,columns-1,capacity-columns,1,capacity-2,columns-2]
  const blanks = new Set(corners.slice(0,capacity-count))
  const slots = Array.from({length:capacity}, (_,i)=>{
    if (i===middle) return count-1
    return blanks.has(i) ? null : days.pop()
  })
  return {slots,columns,rows}
}
