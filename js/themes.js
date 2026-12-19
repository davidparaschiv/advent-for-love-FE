export const themes = {
  valentines: {name:"Valentine’s Day", period:"February 1–14", month:2, days:14, color:"#b60631"},
  birthday: {name:"Birthday", period:"7 days to their birthday", days:7, color:"#144ac1"},
  anniversary: {name:"Anniversary", period:"7 days to your anniversary", days:7, color:"#81311b"},
  christmas: {name:"Christmas", period:"December 1–24", month:12, days:24, color:"#006044"},
  "womens-day": {name:"International Women’s Day", period:"March 1–8", month:3, days:8, color:"#007660"},
  "just-because": {name:"Just Because", period:"One full month", color:"#43249e"}
}
// A full calendar month always falls in the highest price tier.
export function priceFor(days) {
  const cents = days <= 7 ? 250 : days <= 24 ? 350 : 500
  return '€' + (cents / 100).toFixed(2)
}
export const art = key => 'assets/calendars/'+key+'.webp'
export function applyTheme(key){
  document.documentElement.style.setProperty('--accent',themes[key].color)
  document.documentElement.style.setProperty('--art', `url("../assets/boards/${key}.webp")`)
}
const format = new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'})
export const pretty = time => format.format(time)
export const day = 86400000
export function today(){
  const d = new Date()
  return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())
}
export const iso = time => new Date(time).toISOString().slice(0,10)
export function dates(key,value){
  const t = themes[key]
  const [year,month,date] = value.split('-').map(Number)
  const start = t.month ? Date.UTC(year,t.month-1,1) : date ? Date.UTC(year,month-1,date-6) : Date.UTC(year,month-1,1)
  const count = t.days || new Date(Date.UTC(year,month,0)).getUTCDate()
  return Array.from({length:count},(_,i)=>start+i*day)
}
