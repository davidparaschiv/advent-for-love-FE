import {scratch} from './scratch.js'

const titles = {
  letter:'Love letter', photo:'A memory of us', audio:'A moment in my voice',
  scratch:'Scratch card', voucher:'Date voucher', final:'Final surprise'
}

const seal='<div class="seal" aria-hidden="true">♥</div>'
const ornament='<div class="ornament" aria-hidden="true">✦ ♥ ✦</div>'
const decorations={
  letter:seal,
  photo:'<div class="bow" aria-hidden="true"><i></i></div>',
  audio:'<div class="turntable" aria-hidden="true"><div class="record"><i>♥</i></div></div>',
  scratch:'<div class="stars" aria-hidden="true">✦ ★ ✦</div>',
  voucher:'<img class="voucher-bow" src="assets/brand/voucher-bow.webp" alt="">',
  final:''
}

const foil='<canvas tabindex="0" aria-label="Scratch with your finger or mouse, or press Space to uncover a strip"></canvas>'

export function surpriseMarkup(kind,last) {
  return `<article class="surprise ${kind}-card ${last?'grand':''}">
    ${decorations[kind]}
    ${last?'<img class="crown" src="assets/brand/finale.svg" alt="">':''}
    <h2>${kind==='voucher'?'<span>Gift</span> Voucher':titles[kind]}</h2>
    <div id="media"></div>
    <div class="${kind==='scratch'?'scratch':'note'}"><p class="message"></p>${kind==='scratch'?foil:''}</div>
    ${kind==='scratch'?'<small>Scratch to reveal</small>':kind==='voucher'?'':ornament}
  </article>`
}

export function present(panel,item,last,animate=true) {
  const card=panel.querySelector('.surprise')
  card.querySelector('.message').textContent=item.text
  if(item.kind==='scratch')scratch(card.querySelector('canvas'))
  if(item.kind==='photo' && card.querySelector('.photo')){
    const photo=card.querySelector('.photo')
    const frame=document.createElement('div')
    frame.className='star-frame'
    photo.replaceWith(frame)
    frame.append(photo)
    for(const [x,y,delay] of [[4,24,0],[98,77,.55],[78,3,1.1],[2,84,1.65],[97,29,2.2],[32,97,2.75]]){
      const stars=document.createElement('span')
      stars.className='photo-stars'
      stars.setAttribute('aria-hidden','true')
      stars.innerHTML='<i></i><i></i><i></i>'
      stars.style.cssText=`left:${x}%;top:${y}%;--drift:${x<50?-16:16}px;animation-delay:${delay+.75}s`
      frame.append(stars)
    }
  }
  const audio=card.querySelector('audio')
  if(audio){
    audio.onplay=()=>card.classList.add('spinning')
    audio.onpause=()=>card.classList.remove('spinning')
  }
  if(!animate||matchMedia('(prefers-reduced-motion: reduce)').matches)return
  card.classList.add('reveal')
  if(item.kind==='letter'){
    const mail=document.createElement('div')
    mail.className='mail'
    mail.setAttribute('aria-hidden','true')
    mail.innerHTML=`<div class="envelope">
      <div class="stationery"></div><div class="pocket"></div>
      <div class="flap">${seal}</div>
    </div>`
    card.after(mail)
    mail.addEventListener('animationend',event=>{
      if(event.target===mail)mail.remove()
    })
  }
  if(!last)return
  const scene=document.createElement('div')
  scene.className='unwrapping'
  scene.setAttribute('aria-hidden','true')
  scene.innerHTML='<div class="present"><div class="lid"><div class="bow"><i></i></div></div></div>'
  card.after(scene)
  // Keep the burst inside the dialog top layer. Closing it clears every particle.
  for(let i=0;i<36;i++){
    const spark=document.createElement('i')
    spark.className='spark'
    spark.textContent=i%3?'✦':'✧'
    spark.style.color=['#ffdc90','var(--light)','var(--paper)'][i%3]
    const angle=Math.random()*Math.PI*2
    const radius=24+Math.random()*48
    const x=Math.cos(angle)*radius, y=Math.sin(angle)*radius
    scene.append(spark)
    spark.animate([
      {transform:'scale(0)',opacity:0},
      {transform:`translate(${x*.65}vmin,${y*.65}vmin) rotate(90deg)`,opacity:1,offset:.24},
      {transform:`translate(${x}vmin,${y+35}vmin) rotate(340deg) scale(.5)`,opacity:0}
    ],{duration:1100+Math.random()*1100,delay:890+Math.random()*240,fill:'both',easing:'ease-out'})
  }
  scene.animate([{opacity:1},{opacity:0}],{delay:2150,duration:240}).onfinish=()=>scene.remove()
}
