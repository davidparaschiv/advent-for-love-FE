// Run npm run seo after changing themes or prices. GitHub Pages serves the
// checked-in HTML directly. No runtime, remote data or build step is required.
import {readFileSync, writeFileSync} from 'node:fs'
import {art, priceFor, themes} from '../js/themes.js'

const base = 'https://' + readFileSync('CNAME','utf8').trim() + '/'
const brand = 'Advent for Love'
const hero = 'assets/brand/gift-velvet.webp'
const heroAlt = 'A gift wrapped in linen with a red velvet ribbon and a gold tag'
const organization = {
  '@type':'Organization', '@id':base+'#organization', name:brand, legalName:'DA AGENTIA SRL',
  url:base, email:'support@dasite.agency', logo:base+'assets/brand/logo-ribbon.webp'
}
const website = {
  '@type':'WebSite', '@id':base+'#website', name:brand, url:base, inLanguage:'en',
  publisher:{'@id':organization['@id']}
}
const pages = [
  {path:'', label:'Home', title:'Personalized Digital Advent Calendars',
    description:'Create a digital Advent calendar with personal photos, letters and voice notes. Share a link so someone you love can open a new surprise each day.'},
  {path:'services.html', label:'Services', title:'Gift Calendars for Birthdays, Christmas & More',
    description:'Choose a digital gift calendar for a birthday, anniversary, Valentine’s Day, Christmas, New Year, International Women’s Day or a whole month just because.'},
  {path:'pricing.html', label:'Pricing', title:'Digital Gift Calendar Pricing',
    description:`Pay once for a personalized gift calendar. 6–7 days cost ${priceFor(7)}, 8–24 days cost ${priceFor(24)} and a full month costs ${priceFor(31)}. No subscription.`},
  {path:'terms.html', label:'Terms & Conditions', title:'Terms & Conditions',
    description:'Read the Advent for Love terms for payments, saved drafts, personal content and calendar access. Find company information and contact support.'}
]
const escape = text => text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const occasions = Object.entries(themes).map(([key,t])=>({
  key, ...t, image:art(key), price:priceFor(t.days??31), duration:(t.days??'28–31')+' days'
}))
const byPrice = [...occasions].sort((a,b)=>(a.days??31)-(b.days??31))
const service = t => ({
  '@type':'Service', '@id':base+'services.html#'+t.key, name:t.name.endsWith('Calendar') ? t.name : t.name+' gift calendar',
  image:base+t.image, provider:{'@id':organization['@id']}
})

function metadata({path,title,description}) {
  const url = base+path
  const page = {
    '@type':'WebPage', '@id':url+'#webpage', name:title, url, description,
    inLanguage:'en', isPartOf:{'@id':website['@id']}
  }
  if(!path){
    page.primaryImageOfPage = {'@type':'ImageObject',url:base+hero,width:1774,height:887}
    page.mainEntity = {
      '@type':'Service', '@id':base+'#gift-calendars', name:title, description,
      provider:{'@id':organization['@id']}, termsOfService:base+'terms.html',
      hasOfferCatalog:{'@id':base+'pricing.html#prices'}
    }
  }
  if(path==='services.html'){
    page.mainEntity = {
      '@type':'ItemList', name:'Gift calendars', numberOfItems:occasions.length,
      itemListElement:occasions.map((t,i)=>({
        '@type':'ListItem', position:i+1, item:{...service(t),description:t.period}
      }))
    }
  }
  if(path==='pricing.html'){
    page.mainEntity = {
      '@type':'OfferCatalog', '@id':url+'#prices', name:title, numberOfItems:byPrice.length,
      itemListElement:byPrice.map(t=>({
        '@type':'Offer', url:url+'#'+t.key, priceCurrency:'EUR', price:t.price.slice(1),
        itemOffered:{...service(t),description:t.duration}
      }))
    }
  }
  if(path==='terms.html')page.about = {'@id':organization['@id']}
  const graph = {'@context':'https://schema.org','@graph':[organization,website,page]}
  const heading = escape(title+' · '+brand)
  const summary = escape(description)
  return `<title>${heading}</title>
<meta name="description" content="${summary}">
<meta name="robots" content="index, follow, max-image-preview:large">
<link rel="canonical" href="${url}">
<link rel="describedby" href="llms.txt" type="text/plain">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${brand}">
<meta property="og:title" content="${heading}">
<meta property="og:description" content="${summary}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${base+hero}">
<meta property="og:image:type" content="image/webp">
<meta property="og:image:width" content="1774">
<meta property="og:image:height" content="887">
<meta property="og:image:alt" content="${heroAlt}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${heading}">
<meta name="twitter:description" content="${summary}">
<meta name="twitter:image" content="${base+hero}">
<meta name="twitter:image:alt" content="${heroAlt}">
<script type="application/ld+json">
${JSON.stringify(graph,null,2).replaceAll('<','\\u003c')}
</script>`
}

const menu = [...pages,{path:'create.html',label:'Create calendar'}].map(({path,label})=>
  `  <a href="${path||'./'}">${escape(label)}</a>`).join('\n')
const catalog = heading => occasions.map(t=>
  `  <a id="${t.key}" href="create.html?theme=${t.key}"><img width="1000" height="1000" src="${t.image}" alt="${escape(t.alt)}"><${heading}>${escape(t.name)}</${heading}><span>${escape(t.period)}</span></a>`).join('\n')
const prices = byPrice.map(t=>
  `  <a id="${t.key}" href="create.html?theme=${t.key}"><img src="${t.image}" width="1000" height="1000" alt=""><span>${escape(t.name)}<small>${t.duration}</small></span><strong>${t.price}</strong></a>`).join('\n')

// Only replace the marked sections so page content remains editable in HTML.
function section(html,name,content) {
  const start = '<!-- seo:'+name+' -->'
  const end = '<!-- /seo:'+name+' -->'
  const a = html.indexOf(start), b = html.indexOf(end)
  if(a<0 || b<a) throw new Error('Missing SEO section '+name)
  return html.slice(0,a+start.length)+'\n'+content+'\n'+html.slice(b)
}
for(const page of [...pages,{path:'create.html'}]){
  const filename = page.path||'index.html'
  let html = readFileSync(filename,'utf8')
  if(page.path!=='create.html')html = section(html,'metadata',metadata(page))
  html = section(html,'menu',menu)
  if(!page.path || page.path==='services.html')html = section(html,'catalog',catalog(page.path?'h2':'h3'))
  if(page.path==='pricing.html')html = section(html,'prices',prices)
  writeFileSync(filename,html)
}

const entries = pages.map(({path})=>{
  const images = !path ? [hero] : path==='services.html' ? occasions.map(t=>t.image) : []
  return ['  <url>',`    <loc>${base+path}</loc>`,...images.map(src=>
    `    <image:image><image:loc>${base+src}</image:loc></image:image>`),'  </url>'].join('\n')
})
writeFileSync('sitemap.xml',`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${entries.join('\n')}
</urlset>
`)

writeFileSync('llms.txt',`# ${brand}

> Create a personalized digital Advent calendar with photos, letters, voice notes, scratch cards and vouchers. The recipient opens one surprise each day through a shared link.

The creator can preview every day before paying once in EUR through Stripe. There is no subscription. The recipient needs no account or app. Past days can be reopened until the calendar closes at midnight after the last day in the calendar’s time zone.

## Public pages

- [Home](${base}): Digital gift calendars and occasion previews.
- [Gift calendars](${base}services.html): Available occasions and dates.
- [Pricing](${base}pricing.html): One-time prices per calendar.
- [Terms & Conditions](${base}terms.html): Payments, content, access and support from ${organization.legalName} at ${organization.email}.

## Calendars and prices

${byPrice.map(t=>`- [${t.name}](${base}services.html#${t.key}): ${t.period}${t.month||!t.days?' ('+t.duration+')':''}, ${t.price}.`).join('\n')}
`)
