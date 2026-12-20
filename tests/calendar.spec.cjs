const {test, expect} = require('@playwright/test')

const occasions={birthday:7,anniversary:7,'womens-day':8,valentines:14,christmas:24,'just-because':31}
const views=[[320,568],[390,844],[390,651],[568,320],[844,390],[768,1024],[1366,768]]
const viewer='/calendar.html#'+'A'.repeat(43)+'/'+'Q'.repeat(43)

async function recipientFixture(page,calendar){
  await page.route('**/functions/v1/calendar-view',async route=>{
    const headers={'access-control-allow-origin':'*','access-control-allow-headers':'apikey, content-type'}
    if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers})
    const {index}=route.request().postDataJSON()
    const {key,items}=calendar
    const times=Array.from({length:occasions[key]},(_,i)=>Date.UTC(2031,0,i+1))
    const today=new Date(times.at(-1)).toISOString()
    return route.fulfill({headers,json:index===undefined ?
      {key,times,today,now:today,nextDayAt:new Date(times.at(-1)+86400000).toISOString()} : items[index]})
  })
}

async function checkStage(page,width,height){
  await page.setViewportSize({width,height})
  const issues=await page.locator('#workspace.stage').evaluate(root=>{
    const problems=[]
    const {width,height}=visualViewport
    const bounds=root.getBoundingClientRect()
    const board=root.querySelector('.board').getBoundingClientRect()
    if(Math.abs(bounds.width-width)>1||Math.abs(bounds.height-height)>1||bounds.top!==0||bounds.left!==0)
      problems.push(['viewport',width,height,bounds.toJSON()])
    if(document.documentElement.scrollWidth>innerWidth+1 || document.documentElement.scrollHeight>innerHeight+1)
      problems.push('page scrolls')
    const main=root.closest('main')
    if(main.scrollWidth>main.clientWidth+1||main.scrollHeight>main.clientHeight+1)
      problems.push(['oversized calendar container',main.scrollWidth,main.scrollHeight])
    if(board.width<width*.87||board.height<height*.60)problems.push(['undersized',board.toJSON()])
    for(const door of root.querySelectorAll('.door')){
      const r=door.getBoundingClientRect()
      const badge=door.querySelector('span').getBoundingClientRect()
      if(r.width<43.9||r.height<43.9||r.top<0||r.bottom>height+1||r.left<0||r.right>width+1)
        problems.push(['door',r.toJSON()])
      if(badge.left<r.left-1||badge.right>r.right+1||badge.top<r.top-1||badge.bottom>r.bottom+1)
        problems.push(['badge',badge.toJSON()])
      const x=r.left+r.width/2,y=r.top+r.height/2
      if(!door.contains(document.elementFromPoint(x,y)))problems.push(['blocked door',door.dataset.day])
      if(door.classList.contains('finale')&&(Math.abs(x-board.x-board.width/2)>1||Math.abs(y-board.y-board.height/2)>1))
        problems.push('last day off center')
    }
    return problems
  })
  expect(issues,`Calendar at ${width}×${height}`).toEqual([])
}

test('recipient boards fill the screen across all themes, rotation and browser bar changes',async ({page},info)=>{
  test.setTimeout(60000)
  const calendar={}
  await recipientFixture(page,calendar)
  const colors=new Set()
  for(const [key,days] of Object.entries(occasions))await test.step(key,async()=>{
    calendar.key=key
    // An identical URL with a fragment may only navigate within the current page.
    if(page.url()==='about:blank')await page.goto(viewer)
    else await page.reload()
    await expect(page.locator('.door')).toHaveCount(days)
    await expect(page.locator('.finale')).toHaveAttribute('data-day',String(days-1))
    colors.add(await page.locator('.stage').evaluate(el=>getComputedStyle(el).getPropertyValue('--accent')))
    await expect(page.locator('.door .tile-art').first()).toHaveCSS('animation-name','panelLight')
    await expect(page.locator('.ribbon')).toHaveCSS('animation-name','removeWrap')
    for(const [width,height] of views)await checkStage(page,width,height)
    await page.setViewportSize({width:390,height:844})
    await page.locator('.tile-art').evaluateAll(nodes=>Promise.all(nodes.flatMap(el=>el.getAnimations().map(anim=>anim.finished))))
    await expect(page.locator('.ribbon')).toBeHidden()
    await info.attach(key,{body:await page.screenshot(),contentType:'image/png'})
  })
  expect(colors.size).toBe(6)
})

test('Preview switch keeps all doors in place and cannot edit a draft',async ({page})=>{
  await page.goto('/create.html?theme=just-because')
  await page.getByLabel('Calendar name').fill('Always')
  await page.locator('#date').fill('2031-01')
  await page.getByRole('button',{name:'Start creating'}).click()
  const toggle=page.getByRole('switch',{name:'Preview'})
  await expect(toggle).not.toBeChecked()
  const order=()=>page.locator('.door').evaluateAll(nodes=>nodes.map(el=>el.dataset.day))
  const original=await order()
  expect(original.length).toBe(31)
  for(const [width,height] of views)await checkStage(page,width,height)
  await page.setViewportSize({width:390,height:844})
  const door=page.locator('[data-day="2"]')
  await door.click()
  await page.locator('textarea').fill('Your letter')
  await page.getByRole('button',{name:'Done'}).click()
  await expect(door).toHaveClass(/done/)
  await expect(door).toHaveAccessibleDescription('Complete')
  await toggle.press('Space')
  await expect(toggle).toBeChecked()
  await expect(door).toHaveAccessibleDescription('')
  await expect(page.locator('#bottom')).toBeHidden()
  expect(await order()).toEqual(original)
  for(const [width,height] of views)await checkStage(page,width,height)
  await door.click()
  await expect(page.locator('#panel .message')).toHaveText('Your letter')
  await expect(page.locator('#panel form')).toHaveCount(0)
  await page.locator('#panel .close').click()
  await page.locator('.finale').click()
  await expect(page.locator('#panel .message')).toHaveText('This day is still empty.')
  await page.keyboard.press('Escape')
  await toggle.click()
  await expect(toggle).not.toBeChecked()
  expect(await order()).toEqual(original)
  await expect(page.locator('#status')).toHaveText('1 of 31 filled')
  await door.click()
  await expect(page.locator('textarea')).toHaveValue('Your letter')
})

// Half a second of silent mono PCM, long enough for the native player to seek.
function audioSample(){
  const pcm=Buffer.alloc(44100)
  const header=Buffer.from('RIFF0000WAVEfmt ','ascii')
  header.writeUInt32LE(pcm.length+36,4)
  const format=Buffer.from('100000000100010044ac000088580100020010006461746100000000','hex')
  format.writeUInt32LE(pcm.length,24)
  return 'data:audio/wav;base64,'+Buffer.concat([header,format,pcm]).toString('base64')
}

test('each recipient surprise animates in its palette and reopens cleanly',async ({page},info)=>{
  test.setTimeout(45000)
  const items=[
    {kind:'letter',text:'Always yours.'},
    {kind:'photo',text:'Our day together',file:'assets/brand/gift-velvet.webp'},
    {kind:'audio',text:'Press play',file:audioSample()},
    {kind:'voucher',text:'A day at the beach'},
    {kind:'scratch',text:'A picnic for two'},
    {kind:'letter',text:'Another day.'},
    {kind:'final',text:'See you soon.'}
  ]
  await recipientFixture(page,{key:'birthday',items})
  await page.goto(viewer)
  const sequences=[
    [0,'.flap','openFlap'],[1,'.photo','develop'],[2,'.turntable','rollIn'],
    [3,'.voucher-bow','tieBow'],[4,'.scratch-card','foilTilt'],[6,'.present','unwrap'],[0,'.flap','openFlap']
  ]
  for(const [i,selector,animation] of sequences)await test.step(animation,async()=>{
    await page.locator(`[data-day="${i}"]`).click()
    await expect(page.locator(selector)).toHaveCSS('animation-name',animation)
    const card=page.locator('.surprise')
    await expect(card).toHaveClass(/reveal/)
    expect(await card.evaluate(el=>getComputedStyle(el).getPropertyValue('--accent'))).toBe('#1645a1')
    await card.evaluate(el=>Promise.all(el.getAnimations().map(anim=>anim.finished)))
    await expect(card.locator('.message')).toHaveText(items[i].text)
    if(items[i].kind==='audio'){
      const player=card.locator('audio')
      await expect(player).toBeVisible()
      await player.evaluate(audio=>audio.play())
      await expect(player).toHaveJSProperty('duration',.5)
    }
    await expect(card).toHaveCSS('opacity','1')
    await info.attach(items[i].kind,{body:await page.screenshot(),contentType:'image/png'})
    await page.locator('#panel .close').click()
    await expect(page.locator('#panel')).toBeHidden()
    await expect(page.locator(`[data-day="${i}"]`)).toHaveClass(/open/)
  })
})

test('reduced motion shows the final letter directly with no overlay',async ({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.goto('/create.html?theme=anniversary')
  await page.getByLabel('Calendar name').fill('Us')
  await page.getByRole('button',{name:'Start creating'}).click()
  await page.locator('.finale').click()
  await page.locator('#kind').selectOption('letter')
  await page.locator('textarea').fill('Remember this?')
  await page.locator('#try').click()
  await expect(page.locator('.grand .message')).toHaveText('Remember this?')
  await expect(page.locator('.mail,.unwrapping')).toHaveCount(0)
  await expect(page.locator('.grand')).toHaveCSS('animation-name','none')
})

test('editor and read-only previews use the same themed letter and ribbon',async ({page})=>{
  test.setTimeout(50000)
  const palettes=new Set()
  for (const key of Object.keys(occasions))await test.step(key,async()=>{
    await page.goto('/create.html?theme='+key)
    await page.getByLabel('Calendar name').fill('Your day')
    await page.locator('.setup form button').click()
    const door=page.locator('[data-day="0"]')
    await door.click()
    await page.locator('textarea').fill('Thinking of you.')
    await page.locator('#try').click()
    const color=()=>page.locator('.letter-card h2').evaluate(el=>getComputedStyle(el).color)
    const ink=await color()
    palettes.add(ink)
    await expect(page.locator('.mail .stationery')).toHaveCSS('animation-name','slideNote')
    await page.locator('#panel .close').click()
    await page.getByRole('button',{name:'Done'}).click()
    await page.getByRole('switch',{name:'Preview'}).click()
    await expect(page.locator('.ribbon')).toHaveCSS('animation-name','removeWrap')
    await door.click()
    await expect(page.locator('.mail .flap')).toHaveCSS('animation-name','openFlap')
    expect(await color()).toBe(ink)
    await expect(page.locator('#panel form')).toHaveCount(0)
    await page.locator('#panel .close').click()
  })
  expect(palettes.size).toBe(6)
})
