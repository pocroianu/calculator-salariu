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
}
