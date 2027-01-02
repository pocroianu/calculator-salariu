import { chromium, firefox, webkit } from '@playwright/test';
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';

const base = 'https://localhost/calculator-salariu/';
async function open(browser, options) {
  const { date, ...pageOptions } = options;
  const page = await browser.newPage(pageOptions);
  page.errors = [];
  page.on('pageerror', e => page.errors.push(e.message));
  page.setDefaultTimeout(8000);
  await page.route('**/*', route => {
    const url = route.request().url();
    if (!url.startsWith(base)) return route.abort();
    const path = 'dist/' + (url.slice(base.length) || 'index.html');
    return existsSync(path) ? route.fulfill({ path }) : route.abort();
  });
  await page.clock.setFixedTime(date ?? '2027-01-15T12:00:00Z');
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
      const pinBtn = page.locator('.pui-result-head button');
      const beforePinHeight = await page.locator('.pui-result').evaluate(el => Math.round(el.getBoundingClientRect().height));
      await pinBtn.click();
      await field.fill('10000');
      await field.blur();
      await page.waitForFunction(() => document.querySelector('.pui-result-delta')?.textContent?.includes('+'));
      const afterPinHeight = await page.locator('.pui-result').evaluate(el => Math.round(el.getBoundingClientRect().height));
      assert.ok(Math.abs(afterPinHeight - beforePinHeight) <= 2, 'ResultPanel shifted height: ' + beforePinHeight + ' -> ' + afterPinHeight);
      await pinBtn.click();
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
      const next = '2029';
      await page.locator('select').nth(1).selectOption(next);
      await page.getByTestId('view-annual-summary-btn').click();
      assert.equal(await page.locator('.report select').inputValue(), next);
      assert.deepEqual(page.errors, []);
    } finally {
      await browser.close();
    }
  });
  test(name + ' shows a warning when official figures run out', async () => {
    const browser = await (name === 'chrome' ? chromium.launch({ channel: 'chrome' }) : { firefox, webkit }[name].launch());
    try {
      for (const [date, warning] of [
        ['2027-03-31T12:00:00Z', null],
        ['2027-04-01T12:00:00Z', /31 martie 2027/],
        ['2027-07-01T12:00:00Z', /30 iunie 2027/],
      ]) {
        const page = await open(browser, { date });
        const note = page.getByTestId('outdated-rules');
        assert.equal(await note.count(), warning ? 1 : 0, date);
        if (warning) assert.match(await note.innerText(), warning);
        assert.deepEqual(page.errors, []);
        await page.close();
      }
    } finally {
      await browser.close();
    }
  });
  test(name + ' saves a month with its own rules and applies extra deductions', async () => {
    const browser = await (name === 'chrome' ? chromium.launch({ channel: 'chrome' }) : { firefox, webkit }[name].launch());
    try {
      const page = await open(browser, { reducedMotion: 'reduce', viewport: { width: 390, height: 800 } });
      const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('salary_history')));
      const month = page.locator('select').nth(0);
      const year = page.locator('select').nth(1);
      const save = page.getByTestId('save-entry-btn');
      const note = page.getByTestId('month-rules');
      await page.locator('#salary').fill('4325');
      await page.locator('#tickets').fill('990');
      assert.equal(await note.innerText(), '');
      await month.selectOption('4');
      await year.selectOption('2026');
      assert.match(await note.innerText(), /3\.360,3[78]/);
      await save.click();
      const [entry] = await saved();
      assert.ok(Math.abs(entry.netSalary - 3360.375) < 0.001, 'Net ' + entry.netSalary);
      assert.equal(entry.personalDeduction, 283.5);
      await year.selectOption('2025');
      await month.selectOption('9');
      assert.match(await note.innerText(), /30 septembrie 2025/);
      assert.ok(!(await year.locator('option').allInnerTexts()).includes('2024'));
      await page.locator('#tickets').fill('0');
      await page.getByRole('switch').nth(1).click();
      await page.getByRole('button', { name: 'Adaugă un copil' }).click();
      assert.equal((await page.getByTestId('extra-deduction').innerText()).replace(/[^0-9,]/g, ''), '748,75');
      assert.ok(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
      assert.deepEqual(page.errors, []);
    } finally {
      await browser.close();
    }
  });
}
