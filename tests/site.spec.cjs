const {test, expect} = require('@playwright/test')

const origin = 'https://advent-for-love.com'
const publicPages = ['/', '/services.html', '/pricing.html', '/terms.html']
const pageErrors = new WeakMap()

test.beforeEach(({page}) => {
  const errors = []
  pageErrors.set(page, errors)
  page.on('pageerror', error => errors.push(error.message))
})

test.afterEach(({page}) => {
  expect(pageErrors.get(page), 'Uncaught JavaScript errors').toEqual([])
})

test('public pages expose metadata in the initial HTML', async ({request}) => {
  for (const path of publicPages) {
    await test.step(path, async () => {
      const response = await request.get(path)
      expect(response.ok()).toBe(true)
      const html = await response.text()
      expect(html).toContain(`rel="canonical" href="${origin + path}"`)
      expect(html).toContain('name="description"')
      expect(html).toContain('property="og:image"')
      const json = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]
      const graph = JSON.parse(json)['@graph']
      expect(graph.find(item => item['@type'] === 'WebPage').url).toBe(origin + path)
      expect(graph.find(item => item['@type'] === 'Organization').legalName).toBe('DA AGENTIA SRL')
    })
  }
})

test('crawler files list public pages and private screens signal noindex', async ({request}) => {
  for (const file of ['robots.txt', 'sitemap.xml', 'llms.txt']) {
    const response = await request.get('/' + file)
    expect(response.ok()).toBe(true)
    const body = await response.text()
    if (file === 'robots.txt') {
      expect(body).toContain('User-agent: OAI-SearchBot')
      expect(body).toContain('Sitemap: ' + origin + '/sitemap.xml')
    }
    if (file === 'sitemap.xml') {
      for (const path of publicPages) expect(body).toContain(`<loc>${origin + path}</loc>`)
      expect(body).not.toMatch(/create\.html|calendar\.html/)
    }
    if (file === 'llms.txt') expect(body).toContain(origin + '/pricing.html')
  }
  for (const path of ['/create.html', '/calendar.html']) {
    const response = await request.get(path)
    expect(await response.text()).toContain('name="robots" content="noindex, follow"')
  }
})

test('navigation reaches Terms and the support email', async ({page}) => {
  await page.goto('/')
  await page.getByRole('button', {name: 'Open menu'}).click()
  await page.getByRole('link', {name: 'Terms & Conditions'}).click()
  await expect(page.getByRole('heading', {name: 'Terms & Conditions'})).toBeVisible()
  await expect(page.getByText('DA AGENTIA SRL')).toBeVisible()
  await expect(page.getByRole('link', {name: 'support@dasite.agency'}))
    .toHaveAttribute('href', 'mailto:support@dasite.agency')
})

test('catalog, prices and artwork render at the configured viewport', async ({page}) => {
  await page.goto('/')
  await expect(page.locator('#catalog a')).toHaveCount(6)
  await expect(page.locator('.hero-gift')).toHaveJSProperty('complete', true)
  expect(await page.locator('.hero-gift').evaluate(image => image.naturalWidth)).toBeGreaterThan(0)
  for (const path of ['/services.html', '/pricing.html']) {
    await page.goto(path)
    await expect(page.locator('h1')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width)
  }
  await expect(page.locator('#prices strong')).toHaveText(['€2.50','€2.50','€3.50','€3.50','€3.50','€5.00'])
})

async function startDraft(page, theme) {
  await page.goto('/create.html?theme=' + theme)
  await page.getByLabel('Calendar name').fill('Playwright gift')
  await page.getByRole('button', {name: 'Start creating'}).click()
}

test('each occasion creates the right number of days and shows Checkout Now', async ({page}) => {
  const calendars = {
    birthday: 7, anniversary: 7, valentines: 14,
    'womens-day': 8, christmas: 24, 'just-because': 29,
  }
  for (const [theme,days] of Object.entries(calendars)) {
    await test.step(theme, async () => {
      if (theme !== 'birthday') page.once('dialog', dialog => dialog.accept())
      await page.goto('/create.html?theme=' + theme)
      if(theme === 'just-because') {
        const year = Math.ceil((new Date().getFullYear() + 1) / 4) * 4
        await page.locator('#date').fill(`${year}-02`)
      }
      await page.getByLabel('Calendar name').fill('Playwright gift')
      await page.getByRole('button', {name: 'Start creating'}).click()
      await expect(page.locator('.door')).toHaveCount(days)
      await expect(page.locator('.finale')).toHaveAttribute('data-day', String(days - 1))
      await expect(page.getByRole('button', {name: 'Checkout Now', exact:true})).toBeVisible()
    })
  }
})

test('draft survives reload and the recipient preview opens and closes', async ({page}) => {
  await startDraft(page, 'birthday')
  await page.locator('[data-day="0"]').click()
  await page.locator('textarea').fill('See you under the stars.')
  await expect(page.locator('.proof .message')).toHaveText('See you under the stars.')
  await page.getByRole('button', {name:'Preview', exact:true}).click()
  await expect(page.locator('.studio')).toBeHidden()
  await expect(page.locator('#inside > .surprise .message')).toHaveText('See you under the stars.')
  await page.keyboard.press('Escape')
  await expect(page.locator('#try')).toBeFocused()
  await page.locator('#try').click()
  await page.locator('#panel').click({position:{x:4,y:4}})
  await expect(page.locator('textarea')).toHaveValue('See you under the stars.')
  await page.getByRole('button', {name:'Done'}).click()
  await expect(page.locator('[data-day="0"]')).toHaveClass(/done/)
  await expect(page.locator('#status')).toContainText('1 of 7')
  await page.reload()
  await page.getByRole('button', {name:'Continue draft'}).click()
  await page.getByRole('button', {name:'Preview calendar'}).click()
  await page.locator('[data-day="0"]').click()
  await expect(page.locator('#panel .message')).toHaveText('See you under the stars.')
  await page.locator('#panel').click({position:{x:4,y:4}})
  await expect(page.locator('#panel')).toBeHidden()
  await page.getByRole('button', {name:'Back to editor'}).click()
  await page.getByRole('button', {name:'Checkout Now',exact:true}).click()
  await expect(page.getByText('Fill every day before checkout.')).toBeVisible()
})

test('editor attaches an image and reveals a scratch strip using the keyboard', async ({page}) => {
  await startDraft(page, 'birthday')
  await page.locator('[data-day="0"]').click()
  await page.getByRole('combobox', {name:'Surprise'}).selectOption('photo')
  await page.getByLabel('Photograph').setInputFiles('assets/brand/logo-ribbon.webp')
  await expect(page.locator('.proof .photo')).toHaveJSProperty('complete', true)
  await page.locator('#try').click()
  await expect.poll(() => page.locator('#inside > .surprise .photo').evaluate(img=>img.naturalWidth)).toBeGreaterThan(0)
  await page.locator('#panel .close').click()
  await expect.poll(() => page.locator('.proof .photo').evaluate(img=>img.naturalWidth)).toBeGreaterThan(0)
  await page.getByRole('button', {name:'Done'}).click()
  await page.locator('[data-day="1"]').click()
  await page.getByRole('combobox', {name:'Surprise'}).selectOption('scratch')
  await page.locator('textarea').fill('Breakfast together.')
  const foil = page.locator('.proof canvas')
  await foil.press('Space')
  const alpha = await foil.evaluate(canvas => {
    const ctx = canvas.getContext('2d')
    return [ctx.getImageData(canvas.width / 2, 4, 1, 1).data[3], ctx.getImageData(canvas.width / 2, canvas.height - 4, 1, 1).data[3]]
  })
  expect(alpha).toEqual([0,255])
})

test('recipient sees the available date, future lock and expired state with API fixtures', async ({page}) => {
  const today = Date.UTC(2026,11,19)
  const day = 86400000
  const times = Array.from({length:7}, (_, index) => today + (index - 3) * day)
  let expired = false
  await page.route('**/functions/v1/calendar-view', async route => {
    const headers = {'access-control-allow-origin':'*','access-control-allow-headers':'apikey, content-type'}
    if (route.request().method() === 'OPTIONS') return route.fulfill({status:204,headers})
    const input = route.request().postDataJSON()
    if (expired) return route.fulfill({status:410,headers})
    await route.fulfill({headers,json: input.index === undefined ? {
      key:'birthday', times, today:new Date(today).toISOString(),
      now:new Date(today).toISOString(), nextDayAt:new Date(today+day).toISOString(),
    } : {kind:'letter',text:'Surprise from a test fixture.'}})
  })
  await page.goto('/calendar.html#'+'A'.repeat(43)+'/'+'Q'.repeat(43))
  await expect(page.locator('.door')).toHaveCount(7)
  await expect(page.locator('[data-day="4"]')).toBeDisabled()
  await page.locator('[data-day="3"]').click()
  await expect(page.locator('#panel .message')).toHaveText('Surprise from a test fixture.')
  expired = true
  await page.reload()
  await expect(page.getByRole('status')).toHaveText('This calendar is not available anymore.')
})

async function openBirthdayCheckout(page) {
  await startDraft(page, 'birthday')
  for (let day = 0; day < 7; day++) {
    await page.locator(`[data-day="${day}"]`).click()
    await page.locator('textarea').fill('A surprise for you.')
    await page.getByRole('button',{name:'Done'}).click()
    await expect(page.locator('#panel')).toBeHidden()
  }
  await page.getByRole('button',{name:'Checkout Now',exact:true}).click()
}

test('checkout handles empty 409 responses without losing the order', async ({page}) => {
  const calls = []
  const orders = []
  await page.route('**/functions/v1/calendar-checkout/**', async route => {
    const headers = {'access-control-allow-origin':'*','access-control-allow-headers':'apikey, content-type'}
    if (route.request().method() === 'OPTIONS') return route.fulfill({status:204,headers})
    const action = new URL(route.request().url()).pathname.split('/').pop()
    calls.push(action)
    orders.push(route.request().postDataJSON().order)
    if (action === 'prepare' && calls.length > 1) return route.fulfill({headers,json:{uploads:[]}})
    return route.fulfill({status:409,headers,body:''})
  })
  await openBirthdayCheckout(page)
  const submit = page.getByRole('button',{name:'Continue to Stripe'})
  const status = page.locator('.checkout [role=status]')
  await submit.click()
  await expect(status).toContainText('This name or order is unavailable')
  await submit.click()
  await expect(status).toContainText('Check your payment before trying again')
  await page.locator('.checkout input').fill('Another calendar')
  await submit.click()
  await expect(status).toContainText('Could not cancel the previous checkout')
  await expect(submit).toBeEnabled()
  expect(calls).toEqual(['prepare','prepare','pay','cancel'])
  expect(new Set(orders).size).toBe(1)
})

test('checkout uses the backend flow from any host', async ({page}) => {
  const calls = []
  const orders = []
  let paymentAvailable = false
  await page.route('**/functions/v1/calendar-checkout/**', async route => {
    const headers = {'access-control-allow-origin':'*','access-control-allow-headers':'apikey, content-type'}
    const method = route.request().method()
    if (method === 'OPTIONS') return route.fulfill({status:204,headers})
    const action = new URL(route.request().url()).pathname.split('/').pop()
    calls.push(action)
    const input = route.request().postDataJSON()
    orders.push(input.order)
    if (action === 'prepare') {
      expect(input.items).toHaveLength(7)
      expect(input.theme).toBe('birthday')
      return route.fulfill({headers,json:{uploads:[]}})
    }
    expect(action).toBe('pay')
    if (!paymentAvailable) return route.fulfill({status:503,headers,json:{error:'Checkout unavailable'}})
    return route.fulfill({headers,json:{url:new URL('/pricing.html?checkout-fixture',page.url()).href}})
  })
  await openBirthdayCheckout(page)
  await expect(page.getByRole('heading',{name:'Review your order'})).toBeVisible()
  await expect(page.locator('.checkout-total dd')).toHaveText('€2.50')
  const stripe = page.getByRole('img',{name:'Stripe',exact:true})
  await expect.poll(() => stripe.evaluate(img => img.naturalWidth)).toBeGreaterThan(0)
  expect(await page.locator('.checkout').evaluate(el => el.scrollWidth)).toBeLessThanOrEqual(
    await page.locator('.checkout').evaluate(el => el.clientWidth))
  await page.getByRole('button',{name:'Continue to Stripe'}).click()
  await expect(page.getByText('Could not open Stripe Checkout. Your draft is saved. Try again.')).toBeVisible()
  await expect(page.getByRole('button',{name:'Continue to Stripe'})).toBeEnabled()
  paymentAvailable = true
  await page.getByRole('button',{name:'Continue to Stripe'}).click()
  await expect(page).toHaveURL(/pricing\.html\?checkout-fixture$/)
  expect(calls).toEqual(['prepare','pay','prepare','pay'])
  expect(new Set(orders).size).toBe(1)
})
