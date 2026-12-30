import { test } from '@playwright/test';

async function openSolution(page: import('@playwright/test').Page) {
  for (let i = 0; i < 3; i++) await page.getByTestId('run').click();
  await page.getByTestId('show-solution').click();
}

/** Скриншоты для README/ревью: SHOTS=1 npx playwright test screens */
test('скриншоты', async ({ page }, testInfo) => {
  test.skip(!process.env.SHOTS || testInfo.project.name !== 'chromium', 'только по запросу, в Chromium');
  test.setTimeout(180_000);
  page.on('dialog', (d) => d.accept());
  await page.goto('./');
  await page.evaluate(() => localStorage.setItem('agent-builder-progress', JSON.stringify({ state: { lang: 'ru', levels: { l01: { completed: true, stars: 3 }, l02: { completed: true, stars: 2 } }, solutions: {}, unlockAll: true }, version: 1 })));
  await page.reload();
  await page.screenshot({ path: 'docs/screens/map.png', fullPage: false });
  await page.goto('./#/level/l03');
  await page.screenshot({ path: 'docs/screens/temperature.png' });
  await page.goto('./#/level/l12');
  await openSolution(page);
  await page.getByTestId('run').click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'docs/screens/routing.png', fullPage: true });
  await page.goto('./#/level/l29');
  await openSolution(page);
  await page.getByTestId('run').click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'docs/screens/final.png', fullPage: true });
  await page.getByTestId('tab-export').click();
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'docs/screens/export.png' });
  await page.goto('./#/glossary');
  await page.screenshot({ path: 'docs/screens/glossary.png', fullPage: true });
  await page.goto('./#/level/l29');
  await page.getByTestId('tab-code').click();
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'docs/screens/code.png' });
});
