const {test,expect}=require('@playwright/test')

test.use({viewport:{width:320,height:568}})

// Wait for the sheet to settle, then check the actual tap areas, including the
// bottom of the screen where Safari's toolbar can reduce the available height.
async function fits(page,info,name,selector='body'){
  const surface=page.locator(selector)
  await expect(surface).toBeVisible()
  await surface.evaluate(el=>Promise.all(el.getAnimations().map(anim=>anim.finished)))
  const problems=await surface.evaluate(el=>{
    const issues=[]
    const {width,height}=visualViewport
    const box=el.getBoundingClientRect()
    if(box.width>width+1 || box.bottom>height+1 || box.top< -1 || el.scrollWidth>el.clientWidth+1 || el.scrollHeight>height+1)
      issues.push(['container',box.toJSON(),el.scrollWidth,el.scrollHeight])
    if(el.matches('dialog')&&!el.querySelector('.payment-success') && Math.abs(box.bottom-height)>1)
      issues.push('sheet is detached from bottom edge')
    for(const node of el.querySelectorAll('button,input,textarea,select,a')){
      const r=node.getBoundingClientRect()
      if(!r.width||!r.height||getComputedStyle(node).visibility==='hidden')continue
      const top=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)
      if(r.width<43.9||r.height<43.9||r.bottom>height+1||r.top<0||r.right>width+1||r.left<0||!node.contains(top))
        issues.push([node.outerHTML.slice(0,100),r.toJSON(),top?.tagName])
    }
    return issues
  })
  await info.attach(name,{body:await page.screenshot(),contentType:'image/png'})
  expect(problems,name).toEqual([])
}

test('small phone fits setup, sign-in, draft, recording and incomplete checkout',async ({page},info)=>{
  await page.goto('/create.html?theme=womens-day')
  await fits(page,info,'New calendar')
  await page.locator('#login').click()
  await fits(page,info,'Sign in','#panel')
  await page.locator('#panel .close').click()
  await page.locator('#name').fill('A beautiful day')
  await page.locator('.setup form button').click()
  await page.locator('#pay').click()
  await fits(page,info,'Next empty day','#panel')
  await page.locator('#inside button').click()
  await page.locator('#kind').selectOption('audio')
  await fits(page,info,'Recorder','#panel')
  await page.locator('#panel .close').click()
  await page.goto('/create.html?theme=just-because')
  await expect(page.locator('#resume')).toBeVisible()
  await fits(page,info,'Continue draft')
})

test('short screens keep payment, retry and sharing controls in reach',async ({page},info)=>{
  const headers={'access-control-allow-origin':'*','access-control-allow-headers':'apikey, content-type'}
  const gift={name:'Gift',key:'womens-day',times:Array.from({length:8},(_,i)=>Date.UTC(2031,2,i+1)),
    items:Array.from({length:8},()=>({kind:'letter',text:'Surprise!'}))}
  let paid=false
  await page.route('**/functions/v1/**',async route=>{
    if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers})
    const path=route.request().url()
    if(path.endsWith('/read'))return route.fulfill({headers,json:{...gift,id:'a'.repeat(64),nameHash:'b'.repeat(64)}})
    if(paid&&path.endsWith('/status'))return route.fulfill({headers,json:{paid:true,session:'fixture'}})
    return route.fulfill({headers,status:410,json:{}})
  })
  await page.goto('/create.html')
  await page.evaluate(async data=>(await import('./js/storage.js')).save('draft',data),gift)
  await page.reload()
  await page.locator('#resume').click()
  await page.locator('#pay').click()
  await fits(page,info,'Checkout','#panel')
  await page.locator('.checkout button').click()
  await expect(page.locator('.checkout [role=status]')).toContainText('expired')
  await fits(page,info,'Checkout error','#panel')
  await page.goto('/create.html?payment=success')
  const retry=page.getByRole('button',{name:'Check again'})
  await expect(retry).toBeVisible()
  await fits(page,info,'Payment pending')
  paid=true
  await retry.click()
  await expect(page.locator('.payment-success')).toBeVisible()
  await fits(page,info,'Payment successful','#panel')
  await page.locator('#panel .close').click()
  await page.locator('#pay').click()
  await fits(page,info,'Share calendar','#panel')
})

test('recipient loading, retry and expired screens fit without scrolling',async ({page},info)=>{
  let release
  const pause=new Promise(resolve=>{release=resolve})
  let offline=true
  await page.route('**/functions/v1/calendar-view',async route=>{
    const headers={'access-control-allow-origin':'*','access-control-allow-headers':'apikey, content-type'}
    if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers})
    await pause
    return route.fulfill({status:offline?503:410,headers})
  })
  await page.goto('/calendar.html#'+'A'.repeat(43)+'/'+'Q'.repeat(43))
  await fits(page,info,'Opening calendar')
  release()
  const retry=page.getByRole('button',{name:'Try again'})
  await expect(retry).toBeVisible()
  await fits(page,info,'Unavailable connection')
  offline=false
  await retry.click()
  await expect(page.getByRole('status')).toHaveText('This calendar is not available anymore.')
  await fits(page,info,'Closed calendar')
})

test('website navigation hands off to the creator with the selected occasion',async ({page},info)=>{
  for (const path of ['services','pricing','terms']) {
    await page.goto('/'+path+'.html')
    await expect(page.locator('header .bar .btn')).toHaveAttribute('href','create.html')
    await expect(page.locator('footer')).toContainText('All rights reserved.')
    await expect(page.locator('main h1')).toBeVisible()
    await expect(page.locator('#workspace')).toHaveCount(0)
  }
  await page.getByRole('button',{name:'Open menu'}).click()
  await page.getByRole('link',{name:'Pricing'}).click()
  await page.locator('#prices a[href$="theme=anniversary"]').click()
  await expect(page.locator('header h1')).toHaveText('Create a calendar')
  await expect(page.locator('footer,header .bar .btn')).toHaveCount(0)
  const theme=page.getByRole('combobox',{name:'Occasion'})
  await expect(theme).toHaveValue('anniversary')
  await expect(page.locator('#range strong')).toHaveText('€2.50')
  for(const [key,name,price] of [
    ['womens-day','International Women’s Day','€3.50'],
    ['birthday','Birthday','€2.50'],
    ['just-because','Just Because','€5.00']
  ]){
    await theme.selectOption(key)
    await expect(page.locator('.cover strong')).toHaveText(name)
    await expect(page.locator('#cover')).toHaveAttribute('src','assets/calendars/'+key+'.webp')
    await expect(page.locator('#range strong')).toHaveText(price)
    await fits(page,info,name)
  }
  await page.getByRole('button',{name:'Open menu'}).click()
  await fits(page,info,'Creator menu','#drawer')
  await page.getByRole('button',{name:'Close menu'}).click()
  await expect(theme).toHaveValue('just-because')
})

test('draft, sign-in and new calendar actions stay separate through rotation and resizing',async ({page},info)=>{
  await page.goto('/create.html?theme=womens-day')
  await page.locator('#name').fill('My draft')
  await page.getByRole('button',{name:'Start creating'}).click()
  await expect(page.locator('.stage')).toBeVisible()
  await page.reload()
  await expect(page.locator('#resume')).toBeVisible()
  for(const [width,height] of [[320,568],[568,320],[390,844],[390,651],[844,390],[768,1024],[1280,768]]){
    await page.setViewportSize({width,height})
    await test.step(width+'×'+height,async()=>{
      await fits(page,info,'Draft at '+width+'×'+height)
      const issues=await page.locator('main').evaluate(main=>{
        const errors=[]
        if(main.scrollHeight>main.clientHeight+1||main.scrollWidth>main.clientWidth+1)errors.push('form scrolls')
        const picker=main.querySelector('#theme')
        for(const target of main.querySelectorAll('#cover,.cover strong,.cover span span,#resume,#login,form button')){
          const rect=target.getBoundingClientRect()
          const button=target.closest('.cover')?picker:target
          for(const dx of [0.1,0.5,0.9]){
            const hit=document.elementFromPoint(rect.x+rect.width*dx,rect.y+rect.height/2)
            if(!button.contains(hit))errors.push([target.id||target.textContent,hit?.id])
          }
        }
        return errors
      })
      expect(issues).toEqual([])
    })
  }
  await page.setViewportSize({width:390,height:844})
  await page.locator('#login').click()
  await expect(page.locator('#user')).toBeVisible()
  await page.keyboard.press('Escape')
  await page.locator('#resume').click()
  await expect(page.locator('#tools h3')).toHaveText('My draft')
  await expect(page.locator('header')).toBeHidden()
  await page.locator('#preview').click()
  await expect(page.locator('header')).toBeHidden()
})
