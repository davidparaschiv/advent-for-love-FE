export function scratch(canvas) {
  const ctx=canvas.getContext('2d')
  const width=canvas.clientWidth, height=canvas.clientHeight
  const factor=Math.min(devicePixelRatio,2,4096/height)
  canvas.width=width*factor
  canvas.height=height*factor
  ctx.scale(canvas.width/width,canvas.height/height)
  const foil=ctx.createLinearGradient(0,0,width,height*.4)
  const colors=['#99560b','#efb943','#ffecac','#c68720','#ffe89b','#dc9824','#ffedb9','#ae6514']
  colors.forEach((color,i)=>foil.addColorStop(i/(colors.length-1),color))
  ctx.fillStyle=foil
  ctx.fillRect(0,0,width,height)
  for(let i=0;i<width*height/4;i++){
    const x=Math.random()*width,y=Math.random()*height
    ctx.fillStyle=i%3?'#fffbd694':'#97530c70'
    ctx.fillRect(x,y,Math.random()*1.7,1)
    if(i%450===0){
      ctx.fillStyle='#fffef1'
      ctx.fillRect(x-4,y,9,1)
      ctx.fillRect(x,y-4,1,9)
    }
  }
  ctx.globalCompositeOperation='destination-out'
  ctx.lineWidth=32
  ctx.lineCap='round'
  function erase(from,to) {
    ctx.beginPath()
    ctx.moveTo(...from)
    ctx.lineTo(...to)
    ctx.stroke()
  }
  let previous
  function rub(e) {
    if(!canvas.hasPointerCapture(e.pointerId))return
    const box=canvas.getBoundingClientRect()
    const point=[(e.clientX-box.left)*width/box.width,(e.clientY-box.top)*height/box.height]
    erase(previous||point,point)
    previous=point
  }
  canvas.onpointerdown=e=>{
    if(!e.isPrimary || e.button!==0)return
    previous=null
    canvas.setPointerCapture(e.pointerId)
    rub(e)
  }
  canvas.onpointermove=rub
  let row=14
  canvas.onkeydown=e=>{
    if(e.key!==' ' && e.key!=='Enter')return
    e.preventDefault()
    if(e.repeat || row>height+14)return
    erase([0,row],[width,row])
    row+=28
  }
}
