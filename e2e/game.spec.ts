import { expect, test, type Page } from '@playwright/test';
import { countTokens } from '../src/core/tokenizer';
import { LEVELS } from '../src/levels';
import { TOKEN_PHRASES } from '../src/levels/widgetLogic';

async function fresh(page: Page, lang: 'ru' | 'en' = 'ru') {
  await page.goto('./');
  await page.evaluate((l) => {
    localStorage.clear();
    localStorage.setItem('agent-builder-progress', JSON.stringify({ state: { lang: l, levels: {}, solutions: {}, unlockAll: false }, version: 1 }));
  }, lang);
  await page.reload();
}

/** Решение открывается после 3 неудачных запусков. */
async function unlockSolution(page: Page) {
  await expect(page.getByTestId('show-solution')).toBeDisabled();
  for (let i = 0; i < 3; i++) await page.getByTestId('run').click();
  await expect(page.getByTestId('show-solution')).toBeEnabled();
}

test.beforeEach(async ({ page }) => {
  page.on('dialog', (d) => d.accept());
});

test('карта и переключение языка', async ({ page }) => {
  await fresh(page);
  await expect(page.getByText('Что такое LLM')).toBeVisible();
  await page.getByRole('button', { name: 'EN' }).click();
  await expect(page.getByText('What is an LLM')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  // Второй уровень закрыт, пока не пройден первый
  await expect(page.getByTestId('level-l02')).toHaveAttribute('aria-disabled', 'true');
});

test('уровень 1: токены → прохождение и разблокировка следующего', async ({ page }) => {
  await fresh(page);
  await page.getByTestId('level-l01').click();
  for (let i = 0; i < TOKEN_PHRASES.length; i++) await page.getByTestId(`tok-${i}`).fill(String(countTokens(TOKEN_PHRASES[i].ru)));
  await page.getByTestId('check').click();
  await expect(page.getByTestId('complete-banner')).toBeVisible();
  await page.goto('./#/');
  await expect(page.getByTestId('level-l02')).not.toHaveAttribute('aria-disabled', 'true');
  // Прогресс переживает перезагрузку
  await page.reload();
  await expect(page.getByTestId('level-l02')).not.toHaveAttribute('aria-disabled', 'true');
});

test('уровень 6: роль в system-промпте', async ({ page }) => {
  await fresh(page);
  await page.getByText('Открыть все уровни').click();
  await page.getByTestId('level-l06').click();
  await page.getByTestId('run').click();
  await expect(page.getByTestId('result-summary')).toContainText('не пройдены');
  await page.getByTestId('system').fill('Ты — вежливый сотрудник службы поддержки.');
  await page.getByTestId('run').click();
  await expect(page.getByTestId('result-summary')).toContainText('Все тесты пройдены');
  await expect(page.getByTestId('complete-banner')).toBeVisible();
});

test('уровень 10: граф — эталон проходит, видна трассировка', async ({ page }) => {
  await fresh(page);
  await page.getByText('Открыть все уровни').click();
  await page.getByTestId('level-l10').click();
  await page.getByTestId('run').click();
  await expect(page.getByTestId('result-summary')).toContainText('не пройдены');
  await page.getByTestId('run').click();
  await page.getByTestId('run').click();
  await expect(page.getByTestId('show-solution')).toBeEnabled();
  await page.getByTestId('show-solution').click();
  await expect(page.getByTestId('node-ex')).toBeVisible();
  await page.getByTestId('run').click();
  await expect(page.getByTestId('result-summary')).toContainText('Все тесты пройдены');
  await expect(page.getByTestId('trace')).toContainText('SUP-');
});

test('добавление блока из палитры и подключение инструмента', async ({ page }) => {
  await fresh(page, 'en');
  await page.getByText('Unlock all levels').click();
  await page.getByTestId('level-l14').click();
  await page.getByTestId('palette-tool').click();
  await expect(page.getByTestId('inspector')).toContainText('Tool');
  // Перетаскиваем «верхний» выход инструмента на «нижний» вход агента
  const tool = page.locator('.gnode-tool').last();
  await tool.locator('.h-attach').dragTo(page.getByTestId('node-agent').locator('.h-tools'));
  await page.getByTestId('run').click();
  await expect(page.getByTestId('result-summary')).toContainText('All tests passed');
});

test('режим кода: TypeScript в Web Worker и защита от бесконечного цикла', async ({ page }) => {
  await fresh(page);
  await page.getByText('Открыть все уровни').click();
  await page.getByTestId('level-l15').click();
  await page.getByTestId('tab-code').click();
  const editor = page.locator('.cm-content');
  await editor.click();
  await page.keyboard.press('Control+A');
  await page.keyboard.insertText("function solve(input: string): string {\n  return agent(input, { tools: ['get_oncall', 'assign_issue'], maxSteps: 4 });\n}\n");
  await page.getByTestId('run-code').click();
  await expect(page.getByTestId('result-summary')).toContainText('Все тесты пройдены', { timeout: 20_000 });

  await editor.click();
  await page.keyboard.press('Control+A');
  await page.keyboard.insertText('function solve(input) { while (true) {} }\n');
  await page.getByTestId('run-code').click();
  await expect(page.getByTestId('code-error')).toContainText('Время вышло', { timeout: 20_000 });
});

test('генерация кода из графа', async ({ page }) => {
  await fresh(page);
  await page.getByText('Открыть все уровни').click();
  await page.getByTestId('level-l13').click();
  await unlockSolution(page);
  await page.getByTestId('show-solution').click();
  await page.getByTestId('tab-code').click();
  await page.getByTestId('from-graph').click();
  await expect(page.locator('.cm-content')).toContainText('vote([');
  await page.getByTestId('code-language').selectOption('python');
  await expect(page.locator('.cm-content')).toContainText('def solve(input):');
});

test('песочница: экспорт и импорт', async ({ page }, testInfo) => {
  await fresh(page);
  await page.goto('./#/sandbox');
  const download = page.waitForEvent('download');
  await page.getByTestId('export').click();
  const file = testInfo.outputPath('sandbox.json');
  await (await download).saveAs(file);
  await page.getByTestId('import-file').setInputFiles(file);
  await expect(page.getByTestId('node-llm')).toBeVisible();
  await page.getByTestId('run').click();
  await expect(page.getByTestId('result-summary')).toBeVisible();
});

test('Python (Pyodide) решает уровень 15', async ({ page }) => {
  test.skip(!process.env.E2E_PYTHON, 'нужен доступ к CDN jsDelivr: запуск с E2E_PYTHON=1');
  test.setTimeout(180_000);
  await fresh(page);
  await page.getByText('Открыть все уровни').click();
  await page.getByTestId('level-l15').click();
  await page.getByTestId('tab-code').click();
  await page.getByTestId('code-language').selectOption('python');
  const editor = page.locator('.cm-content');
  await editor.click();
  await page.keyboard.press('Control+A');
  await page.keyboard.insertText('def solve(input):\n    print("task:", input)\n    return agent(input, tools=["get_oncall", "assign_issue"], max_steps=4)\n');
  await page.getByTestId('run-code').click();
  await expect(page.getByTestId('result-summary')).toContainText('Все тесты пройдены', { timeout: 150_000 });
});

test('экспорт: вкладка «Экспорт» даёт OpenAI SDK и LangGraph', async ({ page }) => {
  await fresh(page, 'en');
  await page.getByText('Unlock all levels').click();
  await page.getByTestId('level-l13').click();
  await unlockSolution(page);
  await page.getByTestId('show-solution').click();
  await page.getByTestId('tab-export').click();
  await expect(page.locator('.cm-content')).toContainText('openai');
  await expect(page.getByTestId('export-download')).toBeVisible();
  await page.getByTestId('export-target').selectOption('langgraph');
  await expect(page.locator('.cm-content')).toContainText('langgraph');
  const download = page.waitForEvent('download');
  await page.getByTestId('export-download').click();
  expect((await download).suggestedFilename()).toBe('agent_system.py');
});

test('словарь: блок игры → настоящая система', async ({ page }) => {
  await fresh(page);
  await page.goto('./#/glossary');
  await expect(page.getByTestId('glossary-agent')).toBeVisible();
  await expect(page.getByTestId('glossary-llm')).toContainText('llm(');
  await expect(page.getByTestId('terms')).toContainText('Кредиты');
});

test('сюжет и эталонные метрики', async ({ page }) => {
  await fresh(page);
  await expect(page.locator('.module-story').first()).toBeVisible();
  await page.getByText('Открыть все уровни').click();
  await page.getByTestId('level-l29').click();
  await expect(page.getByTestId('story')).toBeVisible();
  await expect(page.getByTestId('par')).toContainText('Эталон');
  await expect(page.getByTestId('basics')).toContainText('Простыми словами');
  await page.getByTestId('sources').locator('summary').click();
  await expect(page.getByTestId('sources').locator('a').first()).toHaveAttribute('href', /^https:\/\//);
});

test('анимация потока: пройденные рёбра подсвечиваются при просмотре трассировки', async ({ page }) => {
  await fresh(page);
  await page.getByText('Открыть все уровни').click();
  await page.getByTestId('level-l10').click();
  await unlockSolution(page);
  await page.getByTestId('show-solution').click();
  await page.getByTestId('run').click();
  await expect(page.getByTestId('trace')).toBeVisible();
  await page.locator('[data-testid="trace"] li').last().click();
  await expect(page.locator('.react-flow__edge.edge-travelled').first()).toBeAttached();
});

test('экран завершения появляется после прохождения всех уровней', async ({ page }) => {
  await fresh(page);
  await page.evaluate((ids) => {
    const levels = Object.fromEntries(ids.map((id) => [id, { completed: true, stars: 3 }]));
    localStorage.setItem('agent-builder-progress', JSON.stringify({ state: { lang: 'ru', levels, solutions: {}, unlockAll: false }, version: 1 }));
  }, LEVELS.map((l) => l.id));
  await page.reload();
  await expect(page.getByTestId('finale')).toBeVisible();
  await expect(page.getByTestId('finale-author')).toContainText('мандарин');
  await expect(page.getByTestId('footer')).toContainText('Владимир Лебедьков');
  await page.goto('./#/about');
  await expect(page.getByTestId('author')).toContainText('1 января');
  await expect(page.getByTestId('author').locator('a')).toHaveAttribute('href', 'https://github.com/BorodaOmsk');
  await page.getByRole('button', { name: 'EN' }).click();
  await expect(page.getByTestId('author')).toContainText('Author: Vladimir Lebedkov. Built during the New Year holidays');
});

test('песочница кода не видит сеть (fetch удалён даже через Function)', async ({ page }) => {
  await fresh(page);
  await page.getByText('Открыть все уровни').click();
  await page.getByTestId('level-l15').click();
  await page.getByTestId('tab-code').click();
  const editor = page.locator('.cm-content');
  await editor.click();
  await page.keyboard.press('Control+A');
  await page.keyboard.insertText("function solve(input) {\n  return 'fetch=' + typeof (function () {}).constructor('return globalThis')().fetch;\n}\n");
  await page.getByTestId('run-code').click();
  await expect(page.getByTestId('case-output').first()).toContainText('fetch=undefined', { timeout: 20_000 });
});

test('обучающий уровень: чек-лист и меню «Соединения»', async ({ page }) => {
  await fresh(page);
  await page.getByText('Открыть все уровни').click();
  await page.getByTestId('level-tut').click();
  await expect(page.getByTestId('tutorial')).toBeVisible();
  await page.getByTestId('palette-llm').click();
  await expect(page.getByTestId('links')).toBeVisible();
  await expect(page.getByTestId('link-handle')).toBeVisible();
});
