import {priceFor,themes,art} from './themes.js'
export const $ = s=>document.querySelector(s)
if(location.hash.startsWith('#/view/')) location.replace('calendar.html#'+location.hash.slice(7))
const logo='<span class="logo" role="img" aria-label="Advent for Love"></span>'
const links='<a href="./">Home</a><a href="services.html">Services</a><a href="pricing.html">Pricing</a><a href="terms.html">Terms & Conditions</a>'
if($('header')){
 const heading=$('header h1')
 const actions=heading
   ? `${heading.outerHTML}<a href="./" aria-label="Advent for Love"><img src="assets/brand/favicon-180.png" alt="" width="34" height="34"></a>`
   : `<a href="./">${logo}</a><a class="btn" href="create.html">Create<span> a calendar</span></a>`
 $('header').innerHTML=`<div class="wrap bar"><button class="menu" aria-label="Open menu" aria-haspopup="dialog" aria-controls="drawer"><i></i></button>${actions}</div>
 <dialog id="drawer" aria-label="Menu"><button class="close" aria-label="Close menu">×</button>${logo}<nav>${links}<a href="create.html">Create calendar</a></nav></dialog>`
 $('#drawer').onclick=e=>{if(e.target===$('#drawer')||e.target.closest('.close')) $('#drawer').close()}
 $('.menu').onclick=()=>$('#drawer').showModal()
 if($('footer'))$('footer').textContent=`© ${new Date().getFullYear()} Advent for Love. All rights reserved.`
}
if($('#catalog')){
 $('#catalog').innerHTML=Object.entries(themes).map(([key,t])=>`<a href="create.html?theme=${key}"><img width="1000" height="1000" src="${art(key)}" alt=""><h3>${t.name}</h3><span>${t.period}</span></a>`).join('')
}
if($('#prices')) $('#prices').innerHTML=Object.entries(themes)
  .sort(([,a],[,b])=>(a.days??31)-(b.days??31))
  .map(([key,t])=>`<a href="create.html?theme=${key}"><img src="${art(key)}" alt=""><span>${t.name}<small>${t.days??'28–31'} days</small></span><strong>${priceFor(t.days??31)}</strong></a>`).join('')
