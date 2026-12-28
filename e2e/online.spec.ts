import { expect, test, type Page } from '@playwright/test'
import { pilot, riderId } from '../src/game/riders'

async function browse(page: Page, name: string) {
  await page.addInitScript(
    id => {
      localStorage.setItem('driftshot.rider', String(id))
      localStorage.setItem('slopbound.items', JSON.stringify(['teleport']))
    },
    riderId({ ...pilot, mobile: 'Flare' }),
  )
  await page.goto('/')
  await page.getByRole('button', { name: 'Multiplayer' }).click()
  await page.getByLabel('Display name').fill(name)
}

test('plays a public duel, reconnects, and alternates the opener for a ring-out rematch', async ({
  page: host,
  browser,
  request,
}) => {
  test.setTimeout(100_000)
  const guest = await browser.newPage({ viewport: { width: 864, height: 486 } })
  try {
    await Promise.all([browse(host, 'Sun'), browse(guest, 'Moon')])
    await host.click('#create-room')
    await host.click('.create-room [type=submit]')
    await expect(host.locator('#invite')).toBeEnabled()
    await guest.click('#refresh')
    await expect(guest.locator('.listing').filter({ hasText: 'Sun’s room' })).toBeVisible({ timeout: 10_000 })
    await guest.click('#quick-join')
    await guest.click('#ready')
    await expect(host.locator('#ready')).toBeEnabled()
    await host.click('#lobby-map')
    await host.getByRole('button', { name: 'Shell Shoals' }).click()
    await expect(guest.locator('#ready')).toHaveText('Ready')
    await expect(host.locator('#ready')).toBeDisabled()
    await guest.click('#ready')
    await host.click('#ready')
    await Promise.all([host, guest].map(p => expect(p.locator('#battle-map')).toHaveText('Shell Shoals')))
    await expect(host.locator('.team span')).toHaveText(['You', 'Rival'])
    await expect(guest.locator('.team span')).toHaveText(['Rival', 'You'])
    const code = await host.locator('#invite-code').textContent()
    await expect
      .poll(async () => (await request.get('/api/rooms')).json())
      .toContainEqual(expect.objectContaining({ code, map: 'shoals', status: 'playing' }))
    await expect(host.locator('#feedback')).toHaveText(/Your turn|Moon is aiming/)
    const [first, second] =
      (await host.locator('#feedback').innerText()) === 'Your turn' ? [host, guest] : [guest, host]
    await expect(first.locator('#fire')).toBeEnabled()
    await expect(second.locator('#fire')).toBeDisabled()
    await expect(second.locator('#degrees')).toBeHidden()
    await first.keyboard.press('w')
    await first.keyboard.press('1')
    await first.keyboard.press('5')
    await expect(first.locator('#armed-item svg')).toHaveCount(1)
    await first.keyboard.down('Space')
    await expect(first.locator('#angle')).toHaveText('49°')
    await expect(second.locator('#armed-item svg')).toHaveCount(0)
    await expect(second.locator('#power-value')).toHaveText('0%')
    await expect(second.locator('#angle')).toHaveText('48°')
    await first.keyboard.up('Space')
    await expect(second.locator('#armed-item svg')).toHaveCount(1)
    await expect(second.locator('#fire')).toBeEnabled({ timeout: 12_000 })
    await second.keyboard.down('d')
    await expect(first.locator('#fuel-value')).not.toHaveText('240 / 240')
    await second.keyboard.up('d')
    await second.reload()
    await expect(second.locator('#feedback')).toHaveText('Your turn', { timeout: 15_000 })
    await expect(second.locator('#fuel-value')).not.toHaveText('240 / 240')
    await second.click('[data-action=menu]')
    await second.getByRole('button', { name: 'Surrender' }).click()
    await expect(host.locator('#online-status')).toHaveText((first === host ? 'Sun' : 'Moon') + ' wins · Surrender')
    await guest.click('#ready')
    await host.click('#ready')
    await expect(second.locator('#feedback')).toBeVisible()
    await expect(second.locator('#feedback')).toHaveText('Your turn')
    await expect(second.locator('#fire')).toBeEnabled()
    const towardGap = second === host ? 'd' : 'a'
    await second.keyboard.down(towardGap)
    await expect(first.locator('#online-status')).toContainText('Ring out', { timeout: 18_000 })
    await second.keyboard.up(towardGap)
    await expect(second.locator('#lobby')).toBeVisible()
    await host.click('#leave-room')
    await expect(guest.locator('.seat').first()).toContainText('Moon (You)Room Master')
    await guest.click('#leave-room')
  } finally {
    await guest.close()
  }
})

test('keeps a private room out of discovery and accepts its copied invite', async ({ page, browser, request }) => {
  test.setTimeout(60_000)
  await browse(page, 'Harbor')
  await page.click('#create-room')
  await page.getByLabel('Private room', { exact: true }).check()
  await page.click('.create-room [type=submit]')
  await expect(page.locator('#lobby')).toBeVisible()
  await page.evaluate(() => {
    navigator.clipboard.writeText = async value => {
      document.body.dataset.invite = value
    }
  })
  await page.click('#invite')
  const invite = await page.evaluate(() => document.body.dataset.invite!)
  expect(invite).toBe(page.url())
  const code = await page.locator('#invite-code').innerText()
  expect(invite).toContain('#room=' + code)
  expect(await (await request.get('/api/rooms')).text()).not.toContain(code)
  const guest = await browser.newPage({ viewport: { width: 390, height: 844 } })
  try {
    await guest.goto(invite)
    await guest.locator('#loading[hidden]').waitFor({ state: 'attached' })
    await expect(guest.locator('#room-code')).toHaveValue(code)
    await guest.getByLabel('Display name').fill('Sky')
    await guest.getByRole('button', { name: 'Join room' }).click()
    await expect(page.locator('.guest')).toContainText('Sky')
    await guest.click('#lobby [data-action=roster]')
    await guest.getByRole('button', { name: 'Female' }).click()
    await guest.getByRole('button', { name: 'Pip', exact: true }).click()
    await guest.getByRole('button', { name: 'Collections' }).click()
    await guest.getByRole('button', { name: 'Frost Lord' }).click()
    await guest.getByRole('button', { name: 'Effects', exact: true }).click()
    await guest.getByRole('button', { name: 'Backdrops' }).click()
    await guest.getByRole('button', { name: 'Winter Night' }).click()
    await guest.getByRole('button', { name: 'Names', exact: true }).click()
    await guest.getByRole('button', { name: 'Gold shimmer' }).click()
    await guest.getByRole('button', { name: 'Equip look' }).click()
    await expect(page.locator('.guest .chassis')).toHaveText('Pip')
    await expect(page.locator('.guest strong')).toHaveAttribute('data-shine', '1')
    await guest.click('#leave-room')
    await page.click('#leave-room')
  } finally {
    await guest.close()
  }
})
