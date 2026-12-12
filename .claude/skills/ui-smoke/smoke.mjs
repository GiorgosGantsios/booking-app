// Visits key routes in real Chrome, reports console errors, page errors and failed requests.
import { chromium } from 'playwright-core';
const base = process.env.BASE_URL || 'http://localhost:3000';
const routes = (process.env.ROUTES || '/,/login,/account,/business-owner').split(',');
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage();
let problems = [];
let current = '';
page.on('console', m => m.type() === 'error' && problems.push(`[${current}] console: ${m.text()}`));
page.on('pageerror', e => problems.push(`[${current}] crash: ${e.message}`));
page.on('response', r => r.status() >= 400 && problems.push(`[${current}] HTTP ${r.status()} ${r.url()}`));
for (const r of routes) {
  current = r;
  await page.goto(base + r, { waitUntil: 'networkidle' });
  const blank = (await page.locator('#root').innerText()).trim() === '';
  if (blank) problems.push(`[${r}] blank page`);
  await page.screenshot({ path: `${process.env.OUT || '.'}/shot${r.replace(/\W+/g, '_')}.png` });
}
await browser.close();
console.log(problems.length ? problems.join('\n') : 'OK: no errors');
process.exit(problems.length ? 1 : 0);
