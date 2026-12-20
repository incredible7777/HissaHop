import { test, expect } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { connect } from '@hissahop/backend/config/db.js'
import { createApp } from '@hissahop/backend/app.js'

test.use({ channel: process.env.BROWSER_CHANNEL || 'chrome' })
for (const width of [1440, 390]) {
  test('complete shared trip at width ' + width, async ({ page }) => {
    const db = await connect('hissahop_ui_' + randomUUID().replaceAll('-', ''))
    const server = createApp(db).listen(0, '127.0.0.1')
    try {
      await once(server, 'listening')
      await db.models.User.insertMany([
        { _id: 'atulya', name: 'Atulya' },
        { _id: 'kabir', name: 'Kabir Mehta' },
        { _id: 'riya', name: 'Riya Nair' },
      ])
      const errors = []
      page.on('pageerror', (error) => errors.push(error.message))
      await page.setViewportSize({ width, height: width < 600 ? 844 : 900 })
      await page.goto('http://127.0.0.1:' + server.address().port)
      await expect(page).toHaveTitle(/HissaHop/)
      await expect(page.getByText('HissaHop', { exact: true })).toBeVisible()
      const click = (name) => page.getByRole('button', { name, exact: true }).click()
      const submit = (name) => page.getByRole('dialog').getByRole('button', { name }).click()
      const fits = async () =>
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        ).toBeTruthy()
      if (process.env.DEMO_PASSWORD)
        await page.getByLabel('Demo password').fill(process.env.DEMO_PASSWORD)
      await click('Continue as Atulya')
      await click('Create group')
      await page.getByLabel('Group name').fill('Three friends')
      await submit('Create group')
      await expect(page.getByRole('alert')).toContainText('Select at least')
      await page.getByLabel('Kabir Mehta').check()
      await page.getByLabel('Riya Nair').check()
      await submit('Create group')
      await expect(page.getByRole('heading', { name: 'Three friends' })).toBeVisible()
      await click('Edit group')
      await page.getByLabel('Group name').fill('Goa weekend')
      await page.getByRole('radio', { name: 'city' }).check({ force: true })
      await submit('Save changes')
      await expect(page.getByRole('heading', { name: 'Goa weekend' })).toBeVisible()
      await expect(page.locator('.groupHeader img')).toHaveAttribute('src', '/city.svg')
      await click('Add expense')
      await page.getByLabel('Description').fill('Dinner')
      await page.getByLabel('Amount').fill('100')
      await expect(page.getByRole('dialog')).toContainText('₹33.34')
      await submit('Add expense')
      await expect(page.getByText('+₹66.66')).toBeVisible()
      await page.getByText('Dinner', { exact: true }).click()
      await click('Edit expense')
      await page.getByLabel('Description').fill('Lunch')
      await page.getByLabel('Amount').fill('300')
      await page.getByLabel('Paid by').selectOption('kabir')
      await submit('Save changes')
      await expect(page.getByText('+₹200.00')).toBeVisible()
      await page.reload()
      await expect(page.getByRole('heading', { name: 'Goa weekend' })).toBeVisible()
      await page.getByText('Lunch', { exact: true }).click()
      await click('Delete')
      await click('Cancel')
      await expect(page.getByText('Lunch', { exact: true })).toBeVisible()
      await click('Delete')
      await submit('Delete expense')
      await expect(page.getByText('Lunch', { exact: true })).toHaveCount(0)
      await expect(page.getByText('Everyone is settled up.')).toBeVisible()
      await click('Add expense')
      await page.getByLabel('Description').fill('Dinner')
      await page.getByLabel('Amount').fill('100')
      await submit('Add expense')
      await expect(page.getByText('+₹66.66')).toBeVisible()
      await fits()
      await click('Settle up')
      await page.getByLabel('Amount').fill('10.01')
      await submit('Record payment')
      await expect(page.getByText('+₹56.65')).toBeVisible()
      await page.reload()
      await expect(page.getByText('+₹56.65')).toBeVisible()
      await click('Settle up')
      await submit('Record payment')
      await expect(page.getByText('+₹23.32')).toBeVisible()
      await click('Settle up')
      await submit('Record payment')
      await expect(page.getByText('Everyone is settled up.')).toBeVisible()
      await expect(page.getByRole('button', { name: 'Settle up', exact: true })).toBeDisabled()
      await click('Payments')
      await expect(page.getByText('Dinner')).toHaveCount(0)
      await page.getByRole('link', { name: 'Activity' }).click()
      await page.getByLabel('Search activity').fill('Dinner')
      await expect(page.getByText('Dinner')).toBeVisible()
      await fits()
      await click('Profile menu')
      await click('Sign out')
      await expect(page.getByText('Welcome back')).toBeVisible()
      expect(errors).toEqual([])
    } finally {
      server.close()
      try {
        await db.dropDatabase()
      } finally {
        await db.close()
      }
    }
  })
}
