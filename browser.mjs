import { chromium, firefox, webkit } from '@playwright/test';
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';

const base = 'https://localhost/calculator-salariu/';
for (const name of (process.env.BROWSERS || 'chrome').split(',')) {
  test(name + ' salary input, slider and mobile layout', async () => {
    const browser = await (name === 'chrome' ? chromium.launch({ channel: 'chrome' }) : { firefox, webkit }[name].launch());
    try {
      const page = await browser.newPage({ reducedMotion: 'reduce' });
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      page.setDefaultTimeout(8000);
      await page.route('**/*', route => {
        const url = route.request().url();
        if (!url.startsWith(base)) return route.abort();
        const path = 'dist/' + (url.slice(base.length) || 'index.html');
        return existsSync(path) ? route.fulfill({ path }) : route.abort();
      });
      await page.goto(base);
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
      assert.deepEqual(errors, []);
    } finally {
      await browser.close();
    }
  });
}
