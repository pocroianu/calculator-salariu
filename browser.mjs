import { chromium, firefox, webkit } from '@playwright/test';
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';

const base = 'https://localhost/calculator-salariu/';
async function open(browser, options) {
  const page = await browser.newPage(options);
  page.errors = [];
  page.on('pageerror', e => page.errors.push(e.message));
  page.setDefaultTimeout(8000);
  await page.route('**/*', route => {
    const url = route.request().url();
    if (!url.startsWith(base)) return route.abort();
    const path = 'dist/' + (url.slice(base.length) || 'index.html');
    return existsSync(path) ? route.fulfill({ path }) : route.abort();
  });
  await page.goto(base);
  return page;
}
// Reads the engraving on the frame after a key press.
const engraving = page => page.evaluate(() => new Promise(done => requestAnimationFrame(() => {
  const panel = document.querySelector('.pui-result');
  const { rotate } = getComputedStyle(panel, '::after');
  done({ rotate, expected: Number(panel.style.getPropertyValue('--pui-share')) * 60 });
})));
for (const name of (process.env.BROWSERS || 'chrome').split(',')) {
  test(name + ' salary input, slider and mobile layout', async () => {
    const browser = await (name === 'chrome' ? chromium.launch({ channel: 'chrome' }) : { firefox, webkit }[name].launch());
    try {
      const page = await open(browser, { reducedMotion: 'reduce' });
      const field = page.locator('#salary');
      const slider = page.locator('.salary-range input[type=range]');
      const result = page.getByTestId('net-salary-result');
      const initial = await result.innerText();
      await field.fill('12000');
      await field.blur();
      await page.waitForFunction(() => Number(document.querySelector('.salary-range input[type=range]').value) === 12000);
      assert.notEqual(await result.innerText(), initial);
      const changed = await result.innerText();
      await slider.fill('8000');
      await page.waitForFunction(() => document.getElementById('salary').value.replace(/[^0-9]/g, '').startsWith('8000'));
      assert.notEqual(await result.innerText(), changed);
      for (const width of [320, 390, 1280]) {
        await page.setViewportSize({ width, height: 800 });
        assert.ok(await page.evaluate(() => document.body.scrollWidth <= innerWidth), 'Overflow at ' + width);
      }
      assert.equal((await engraving(page)).rotate, 'none');
      assert.deepEqual(page.errors, []);
    } finally {
      await browser.close();
    }
  });
  test(name + ' results follow the slider and taps keep details open', async () => {
    const browser = await (name === 'chrome' ? chromium.launch({ channel: 'chrome' }) : { firefox, webkit }[name].launch());
    try {
      for (const colorScheme of ['light', 'dark']) {
        const page = await open(browser, { colorScheme, hasTouch: true, viewport: { width: 390, height: 800 } });
        const slider = page.locator('.salary-range input[type=range]');
        await slider.focus();
        for (const key of ['End', 'Home']) {
          await page.keyboard.press(key);
          const { rotate, expected } = await engraving(page);
          assert.ok(Math.abs((parseFloat(rotate) || 0) - expected) < 0.1, 'Engraving lags at ' + rotate);
        }
        await page.locator('#salary').fill('9000');
        await page.locator('#salary').blur();
        const slice = page.locator('.pui-legend').nth(1);
        for (const pressed of ['true', 'false']) {
          await slice.tap();
          await page.waitForTimeout(100);
          assert.equal(await slice.getAttribute('aria-pressed'), pressed);
        }
        const help = page.locator('.pui-tip-trigger').first();
        for (const count of [1, 0]) {
          await help.tap();
          await page.waitForTimeout(100);
          assert.equal(await page.getByRole('tooltip').count(), count);
        }
        assert.deepEqual(page.errors, []);
        await page.close();
      }
    } finally {
      await browser.close();
    }
  });
  test(name + ' yearly limit, employer cost, years and damaged history', async () => {
    const browser = await (name === 'chrome' ? chromium.launch({ channel: 'chrome' }) : { firefox, webkit }[name].launch());
    try {
      const page = await open(browser, { reducedMotion: 'reduce' });
      const digits = async locator => (await locator.innerText()).replace(/[^0-9,]/g, '');
      const result = page.getByTestId('net-salary-result');
      await page.evaluate(() => localStorage.setItem('salary_history', 'null'));
      await page.reload();
      const field = page.locator('#salary');
      await field.fill('4325');
      await page.getByRole('switch').first().click();
      await page.getByTestId('tax-free-amount').waitFor();
      assert.equal(await digits(result), '2699,63');
      await field.fill('100000');
      await field.blur();
      await page.getByText('Anual', { exact: true }).click();
      assert.equal(await page.getByRole('alert').count(), 0);
      assert.equal(await digits(result), '702000');
      await page.getByText('Lunar', { exact: true }).click();
      await field.fill('5000');
      await page.locator('#tickets').fill('500');
      await page.getByTestId('toggle-employer-cost').click();
      assert.equal(await digits(page.getByTestId('total-employer-cost')), '5612,50');
      assert.match((await page.locator('.pui-result').innerText()).replace(/\s+/g, ' '), /5\.612,50/);
      const next = String(new Date().getFullYear() + 2);
      await page.locator('select').nth(1).selectOption(next);
      await page.getByTestId('view-annual-summary-btn').click();
      assert.equal(await page.locator('.report select').inputValue(), next);
      assert.deepEqual(page.errors, []);
    } finally {
      await browser.close();
    }
  });
}
