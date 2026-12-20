const {test, expect} = require('@playwright/test')

const sizes = [
  {width:320,height:568},
  {width:390,height:844},
  {width:640,height:360},
  {width:768,height:900},
  {width:850,height:650},
  {width:1280,height:800},
]

async function fit(page, parent, children) {
  const issues = await page.locator(parent).evaluate((container, selectors) => {
    const bounds = container.getBoundingClientRect()
    return selectors.flatMap(selector => Array.from(container.querySelectorAll(selector), el => {
      const rect = el.getBoundingClientRect()
      if (!rect.width || !rect.height) return `${selector} is collapsed`
      if (rect.left < bounds.left - 2 || rect.right > bounds.right + 2) {
        return `${selector} spans ${Math.round(rect.left)}–${Math.round(rect.right)}px inside ${Math.round(bounds.left)}–${Math.round(bounds.right)}px`
      }
      return null
    })).filter(Boolean)
  }, children)
  expect(issues, `Horizontal fit within ${parent}`).toEqual([])
}

async function waitForEntrance(locator) {
  await locator.evaluate(async element => {
    const finite = element.getAnimations().filter(animation =>
      Number.isFinite(animation.effect?.getComputedTiming().endTime))
    await Promise.allSettled(finite.map(animation => animation.finished))
  })
}

async function screenshot(page, info, state) {
  await info.attach(state, {body: await page.screenshot(), contentType:'image/png'})
}

for (const viewport of sizes) {
  const size = `${viewport.width}×${viewport.height}`
  test.describe(size, () => {
    test.use({viewport})

    test('catalog and navigation fit without clipping', async ({page},info) => {
      await page.goto('/')
      await expect(page.locator('#intro')).toBeHidden()
      await expect(page.locator('#catalog a')).toHaveCount(6)
      await fit(page, 'body', ['header .bar','main','.hero h1','.hero-gift','#catalog a','footer'])
      await fit(page, 'header .bar', ['.menu','.logo','.btn'])
      await screenshot(page,info,'Home')
      await page.getByRole('button',{name:'Open menu'}).click()
      for (const link of await page.getByRole('navigation').getByRole('link').all()) {
        await expect(link).toBeVisible()
      }
      await fit(page, '#drawer', ['.close','nav a'])
      await page.getByRole('link',{name:'Pricing'}).click()
      await expect(page.locator('#prices strong')).toHaveCount(6)
      await fit(page, '#prices', ['a','a span','a img','a strong'])
    })

    test('long calendar and editor controls stay within their containers', async ({page},info) => {
      await page.goto('/create.html?theme=just-because')
      await page.getByLabel('Calendar name').fill('LongCalendarName'.repeat(4))
      await fit(page, '.setup', ['.cover','.details','input','select','form button'])
      await page.getByRole('button',{name:'Start creating'}).click()
      await expect(page.locator('.finale')).toBeVisible()
      await fit(page, '#workspace', ['.summary','.gift','#bottom'])
      await fit(page, '.summary', ['#tools h3','#preview'])
      await fit(page,'#bottom',['#exit','#status','#pay'])
      await fit(page, '.gift', ['.board','.door'])
      await page.locator('.finale').click()
      await expect(page.locator('.studio')).toBeVisible()
      await fit(page, '.studio', ['.controls','textarea','#try','button[type=submit]'])
      await page.locator('textarea').fill('Surprise! '.repeat(145))
      if(viewport.width>=850){
        await fit(page, '.proof', ['.surprise','.message'])
        const controls = await page.locator('.controls').boundingBox()
        const proof = await page.locator('.proof').boundingBox()
        expect(controls.x + controls.width).toBeLessThanOrEqual(proof.x + 1)
      }else await expect(page.locator('.proof')).toBeHidden()
      await page.getByRole('button',{name:'Preview',exact:true}).click()
      await expect(page.locator('#inside > .unwrapping')).toBeAttached()
      await expect(page.locator('.studio')).toBeHidden()
      const card = page.locator('#inside > .surprise')
      await waitForEntrance(card)
      expect(await page.locator('#panel').boundingBox()).toEqual({x:0,y:0,...viewport})
      await fit(page,'#panel',['.surprise','.message','.close'])
      const previewBounds = await card.boundingBox()
      await screenshot(page,info,'Full-screen final surprise')
      await page.locator('#panel .close').click()
      await expect(page.locator('textarea')).toHaveValue('Surprise! '.repeat(145))
      await page.getByRole('button',{name:'Done'}).click()
      await expect(page.locator('#panel')).toBeHidden()
      await page.getByRole('switch',{name:'Preview'}).click()
      await page.locator('.finale').click()
      await expect(page.locator('#panel .surprise')).toBeVisible()
      await waitForEntrance(page.locator('#panel .surprise'))
      await fit(page, '#panel', ['.surprise','.close'])
      expect(await card.boundingBox()).toEqual(previewBounds)
    })

    test('voucher stays readable and fully inside the modal with long content', async ({page},info) => {
      await page.goto('/create.html?theme=birthday')
      await page.getByLabel('Calendar name').fill('Voucher layout')
      await page.getByRole('button',{name:'Start creating'}).click()
      await page.locator('[data-day="0"]').click()
      await page.getByRole('combobox',{name:'Surprise'}).selectOption('voucher')
      await page.locator('textarea').fill('A day out together. '.repeat(65))
      if(viewport.width>=850){
        await expect(page.locator('.proof .voucher-bow')).toHaveJSProperty('complete',true)
        await fit(page,'.proof',['.voucher-card'])
      }
      await page.locator('#try').click()
      await expect(page.locator('#panel .voucher-bow')).toHaveJSProperty('complete',true)
      await page.locator('#panel .close').click()
      await page.getByRole('button',{name:'Done'}).click()
      await page.getByRole('switch',{name:'Preview'}).click()
      await page.locator('[data-day="0"]').click()
      await waitForEntrance(page.locator('#panel .voucher-card'))
      await fit(page,'#panel',['.voucher-card','.close'])
      await fit(page,'.voucher-card',['h2','.message','.voucher-bow'])
      const endIsReachable = await page.locator('#panel').evaluate(panel => {
        panel.scrollTop = panel.scrollHeight
        const card = panel.querySelector('.voucher-card').getBoundingClientRect()
        return card.bottom <= panel.getBoundingClientRect().bottom + 2
      })
      expect(endIsReachable, 'The entire voucher can be reached by scrolling').toBe(true)
      await screenshot(page,info,'Voucher reveal')
      await page.getByRole('button',{name:'Close',exact:true}).click()
      await expect(page.locator('#panel')).toBeHidden()
    })
  })
}

test('Home intro covers every viewport edge throughout resize and rotation', async ({page},info) => {
  await page.emulateMedia({reducedMotion:'no-preference'})
  await page.setViewportSize({width:390,height:640})
  await page.goto('/', {waitUntil:'domcontentloaded'})
  const canvas = page.locator('#intro.playing')
  await expect(canvas).toBeVisible()
  await canvas.evaluate(el=>{
    window.introGaps=[]
    function inspect(){
      if(!el.isConnected)return
      const {top,left,right,bottom}=el.getBoundingClientRect()
      const width=Math.max(innerWidth,visualViewport.width)
      const height=Math.max(innerHeight,visualViewport.height)
      if(top>0 || left>0 || right<width || bottom<height){
        window.introGaps.push({top,left,right,bottom,width,height})
      }
      requestAnimationFrame(inspect)
    }
    inspect()
  })
  for(const viewport of [{width:390,height:640},{width:390,height:844},{width:844,height:390}]){
    await page.setViewportSize(viewport)
    const result=await canvas.evaluate(async el=>{
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
      const rect=el.getBoundingClientRect()
      const ctx=el.getContext('2d')
      const points=[]
      for(let i=0;i<=4;i++){
        const x=Math.round((innerWidth-1)*i/4),y=Math.round((innerHeight-1)*i/4)
        points.push([x,0],[x,innerHeight-1],[0,y],[innerWidth-1,y])
      }
      return points.filter(([x,y])=>{
        const px=Math.floor((x-rect.left)*el.width/rect.width)
        const py=Math.floor((y-rect.top)*el.height/rect.height)
        return document.elementFromPoint(x,y)!==el || ctx.getImageData(px,py,1,1).data[3]!==255
      })
    })
    expect(result,'Uncovered Home intro edges').toEqual([])
  }
  await screenshot(page,info,'Home intro after rotation')
  await expect(canvas).toBeHidden({timeout:6500})
  expect(await page.evaluate(()=>window.introGaps)).toEqual([])
  await expect(page.getByRole('link',{name:'Choose a calendar'})).toBeVisible()
})

for (const viewport of [sizes[0],sizes[2],sizes[5]]) {
  test.describe(`form and surprise containers at ${viewport.width}px`, () => {
    test.use({viewport})
    test('login, checkout and media editor controls stay reachable', async ({page},info) => {
      await page.goto('/create.html?theme=birthday')
      await page.getByRole('button',{name:'Open an existing calendar'}).click()
      await waitForEntrance(page.locator('#panel'))
      await fit(page,'#panel',['form','input','button'])
      await page.getByRole('button',{name:'Close',exact:true}).click()
      await expect(page.locator('#panel #user')).toHaveCount(0)
      await page.locator('.setup').getByLabel('Calendar name').fill('Layout check')
      await page.getByRole('button',{name:'Start creating'}).click()
      await page.locator('[data-day="0"]').click()
      const type = page.getByRole('combobox',{name:'Surprise'})
      for (const kind of ['letter','photo','audio','scratch']) {
        await test.step(kind,async () => {
          await type.selectOption(kind)
          await fit(page,'.studio',['.controls','textarea'])
          if(viewport.width>=850)await fit(page,'.proof',['.surprise'])
          if (kind === 'photo') {
            await page.getByLabel('Photograph').setInputFiles('assets/brand/logo-ribbon.webp')
            await page.locator('#try').click()
            await expect(page.locator('#inside img.photo')).toBeVisible()
            await waitForEntrance(page.locator('.surprise'))
            await waitForEntrance(page.locator('img.photo'))
            await fit(page,'.surprise',['.photo'])
            await page.locator('#panel .close').click()
          }
          if (kind === 'audio') {
            await expect(page.locator('.mic')).toBeVisible()
            await fit(page,'.studio',['.voice','.mic','.voice-meter i'])
          }
          if (kind === 'scratch') {
            await page.locator('textarea').fill('Your hidden gift')
            await page.locator('#try').click()
            await waitForEntrance(page.locator('.surprise'))
            await fit(page,'.scratch',['canvas'])
          }
        })
      }
      await screenshot(page,info,'Scratch-card preview')
      await page.locator('#panel .close').click()
      await page.getByRole('button',{name:'Close',exact:true}).click()
      await page.getByRole('button',{name:'Checkout Now',exact:true}).click()
      await waitForEntrance(page.locator('#panel'))
      await fit(page,'#panel',['h2','p','.btn'])
    })
  })
}
