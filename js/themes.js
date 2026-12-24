export const themes = {
  valentines: {name:"Valentine’s Day", alt:"Red envelopes sealed with hearts and a satin bow", period:"February 1–14", month:2, days:14, color:"#ae103c", deep:"#48091e", light:"#f86184", paper:"#fff5f5", hue:0},
  birthday: {name:"Birthday", alt:"Colorful presents under a gold bow", period:"7 days to their birthday", days:7, color:"#1645a1", deep:"#081d51", light:"#43b9fb", paper:"#f1f8ff", hue:222},
  anniversary: {name:"Anniversary", alt:"A keepsake box filled with photographs", period:"7 days to your anniversary", days:7, color:"#84411d", deep:"#361409", light:"#e69755", paper:"#fff6e6", hue:32},
  christmas: {name:"Christmas", alt:"Snow-covered cottages with glowing windows", period:"December 1–24", month:12, days:24, color:"#006344", deep:"#032c24", light:"#39b280", paper:"#f2faf2", hue:154},
  "womens-day": {name:"International Women’s Day", alt:"Pink flowers and yellow mimosa blossoms", period:"March 1–8", month:3, days:8, color:"#962459", deep:"#490f36", light:"#ef79b0", paper:"#fff3fa", hue:335},
  "just-because": {name:"Just Because", alt:"A purple night sky with stars, planets and a crescent moon", period:"One full month", color:"#5735a4", deep:"#180f42", light:"#a588ff", paper:"#f6f3ff", hue:266},
  "new-year": {name:"New Year's Calendar", alt:"Gold fireworks and a midnight clock on a teal gift calendar", period:"December 27 – January 1", month:1, endDay:1, nextYear:true, days:6, color:"#006979", deep:"#002333", light:"#2ee2d0", paper:"#eefffb", hue:184}
}
// A full calendar month always falls in the highest price tier.
export function priceFor(days) {
  const cents = days <= 7 ? 250 : days <= 24 ? 350 : 500
  return '€' + (cents / 100).toFixed(2)
}
export const art = key => 'assets/calendars/'+key+'.webp'
export function applyTheme(key){
  const {color,deep,light,paper,hue}=themes[key]
  const style=document.documentElement.style
  style.setProperty('--accent',color)
  style.setProperty('--deep',deep)
  style.setProperty('--light',light)
  style.setProperty('--paper',paper)
  style.setProperty('--hue',hue+'deg')
  style.setProperty('--art', `url("${new URL('../assets/boards/'+key+'.webp',import.meta.url)}")`)
}
const format = new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'})
export const pretty = time => format.format(time)
export const period = times => format.formatRange(times[0],times.at(-1))
export const day = 86400000
export function today(){
  const d = new Date()
  return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())
}
export const iso = time => new Date(time).toISOString().slice(0,10)
export function dates(key,value){
  const t = themes[key]
  const [year,month,date] = value.split('-').map(Number)
  const count = t.days || new Date(Date.UTC(year,month,0)).getUTCDate()
  // The selector names the year of the last door, even when the first is in December.
  const end = t.month ? Date.UTC(year,t.month-1,t.endDay ?? count) : Date.UTC(year,month-1,date ?? count)
  return Array.from({length:count},(_,i)=>end-(count-1-i)*day)
}
