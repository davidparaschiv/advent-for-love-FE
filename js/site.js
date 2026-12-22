export const $ = s=>document.querySelector(s)
if(location.hash.startsWith('#/view/')) location.replace('calendar.html#'+location.hash.slice(7))
const logo='<span class="logo" role="img" aria-label="Advent for Love"></span>'
if($('header')){
 const navigation=$('header nav')
 const heading=$('header h1')
 const actions=heading
   ? `${heading.outerHTML}<a href="./" aria-label="Advent for Love"><img src="assets/brand/favicon-180.png" alt="" width="34" height="34"></a>`
   : `<a href="./">${logo}</a><a class="btn" href="create.html">Create<span> a calendar</span></a>`
 $('header').innerHTML=`<div class="wrap bar"><button class="menu" aria-label="Open menu" aria-haspopup="dialog" aria-controls="drawer"><i></i></button>${actions}</div>
 <dialog id="drawer" aria-label="Menu"><button class="close" aria-label="Close menu">×</button>${logo}</dialog>`
 $('#drawer').append(navigation)
 $('#drawer').onclick=e=>{if(e.target===$('#drawer')||e.target.closest('.close')) $('#drawer').close()}
 $('.menu').onclick=()=>$('#drawer').showModal()
 if($('footer'))$('footer').textContent=`© ${new Date().getFullYear()} Advent for Love. All rights reserved.`
}
