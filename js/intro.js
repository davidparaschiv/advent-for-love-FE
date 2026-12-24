(() => {
  const canvas = document.querySelector('#intro')
  const screenLayer = canvas.parentElement
  const ctx = canvas.getContext('2d')
  if (!ctx || matchMedia('(prefers-reduced-motion: reduce)').matches || location.hash) {
    screenLayer.remove()
    return
  }
  document.documentElement.classList.add('showing-intro')
  setTimeout(stop, 5600)
  screenLayer.classList.add('active')
  canvas.classList.add('playing')
  let width, height, size, scale
  function resize() {
    const bounds = canvas.getBoundingClientRect()
    if (bounds.width === width && bounds.height === height) return
    width = bounds.width
    height = bounds.height
    size = Math.min(width * .32, height * .24, 186)
    scale = Math.min(devicePixelRatio, 2)
    canvas.width = Math.ceil(width * scale)
    canvas.height = Math.ceil(height * scale)
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, canvas.width / 2, canvas.height / 2)
  }
  resize()
  function stop() {
    document.documentElement.classList.remove('showing-intro')
    screenLayer.remove()
    window.removeEventListener('keydown', stop)
  }
  window.addEventListener('keydown', stop)
  screenLayer.onclick = stop

  const heart = new Path2D('M0 .92 C-.22 .7 -1 .22 -1 -.29 C-1 -.94 -.32 -1.08 0 -.58 C.32 -1.08 1 -.94 1 -.29 C1 .22 .22 .7 0 .92Z')
  const random = Math.random
  const clamp = x => Math.max(0, Math.min(1, x))
  const sprites = ['#970021','#e20028','#ff3446','#be0025','#fa1237'].map(color => {
    const tile = document.createElement('canvas')
    tile.width = tile.height = 80
    const c = tile.getContext('2d')
    const shade = c.createLinearGradient(8, 10, 65, 75)
    shade.addColorStop(0, '#ffadb1')
    shade.addColorStop(.32, color)
    shade.addColorStop(1, '#730016')
    c.fillStyle = shade
    c.fill(new Path2D('M7 9 Q35 22 51 9 C93 15 69 70 34 74 Q0 54 7 9'))
    return tile
  })
  // Sample the silhouette in local coordinates so it stays centered on rotation.
  ctx.save()
  ctx.resetTransform()
  const petals = Array.from({length: 760}, (_, i) => {
    let x,y
    do { x = random()*2-1; y = random()*2-1 } while (!ctx.isPointInPath(heart,x,y))
    return {x,y,angle:Math.atan2(y,x), depth:random(), spin:random()*6, sprite:sprites[i%sprites.length]}
  })
  ctx.restore()
  let start, release
  function frame(time) {
    if (!canvas.isConnected) return
    // Changing the canvas dimensions clears it. Repaint in the same frame.
    resize()
    start ??= time
    const t = (time-start)/1000
    if (t>1.45 && (document.readyState==='complete' || t>3.9)) release ??= time
    const burst = release ? clamp((time-release)/910) : 0
    if (burst===1) return stop()
    if (burst && !screenLayer.classList.contains('revealing')) {
      document.documentElement.classList.remove('showing-intro')
      screenLayer.classList.add('revealing')
    }
    canvas.style.opacity = 1 - clamp((burst - .72) / .28)
    const pulse = 1+.115*Math.pow(Math.max(0,Math.cos((t-1.04)*16)),4)*clamp(t*2-1)
    const radius = Math.hypot(width,height)
    ctx.clearRect(-width/2,-height/2,width,height)
    ctx.fillStyle = 'white'
    ctx.fillRect(-width/2,-height/2,width,height)
    ctx.save()
    const zoom = size*pulse+radius*burst**2*2.7
    ctx.scale(zoom, zoom)
    ctx.globalAlpha = clamp((t-.52)*3)
    ctx.fillStyle = '#bf0024'
    if (burst) ctx.globalCompositeOperation = 'destination-out'
    ctx.fill(heart)
    ctx.restore()
    for (const p of petals) {
      const travel = (1-clamp((t-p.depth*.23)/.78))**2
      const angle = p.angle + travel*2.2 + burst*.45
      const distance = radius*(travel*(.22+p.depth*.7)+burst**1.5*(.32+p.depth))
      const x = p.x*size*pulse + Math.cos(angle)*distance
      const y = p.y*size*pulse + Math.sin(angle)*distance
      const w = size*(.085+p.depth*.11)*(1+travel*2+burst*3)
      if (Math.abs(x)>width/2+w || Math.abs(y)>height/2+w) continue
      ctx.save()
      ctx.translate(x,y)
      ctx.rotate(p.spin+travel*6+burst*9)
      ctx.scale(1,.72+.28*Math.sin(t*5+p.spin))
      ctx.globalAlpha = clamp(1.7-burst*1.7)
      ctx.drawImage(p.sprite,-w/2,-w/2,w,w)
      ctx.restore()
    }
    requestAnimationFrame(frame)
  }
  frame(performance.now())
})()
