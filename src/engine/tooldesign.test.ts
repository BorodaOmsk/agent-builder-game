import { describe, expect, it } from 'vitest';
import { TOOLS } from '../core/world';
import { TOOL_PURPOSE, chooseTool, describeTool } from './agent';
import { createEnv } from './env';
import { runAgent } from './agent';

describe('выбор инструмента по описанию', () => {
  const all = TOOLS.map((t) => t.name);

  it.each(['ru', 'en'] as const)('стандартные описания однозначны: каждый инструмент узнаётся и не пересекается с остальными (%s)', (lang) => {
    for (const name of all) {
      const matching = all.filter((x) => TOOL_PURPOSE[name].test(describeTool(x, lang)));
      expect(matching, `${name} (${lang})`).toEqual([name]);
    }
  });

  it('размытые одинаковые описания: агент берёт первый подключённый инструмент', () => {
    const custom = { jira_get_issue: 'Get data', kb_search: 'Get data' };
    expect(chooseTool('kb_search', ['jira_get_issue', 'kb_search'], 'en', custom)).toEqual({ tool: 'jira_get_issue', ambiguous: false });
    expect(chooseTool('jira_get_issue', ['kb_search', 'jira_get_issue'], 'en', custom).tool).toBe('kb_search');
  });

  it('пересекающиеся описания помечаются как неоднозначные', () => {
    const custom = { jira_get_issue: 'Issue status and knowledge base articles', kb_search: 'Search the knowledge base' };
    expect(chooseTool('kb_search', ['jira_get_issue', 'kb_search'], 'en', custom)).toEqual({ tool: 'jira_get_issue', ambiguous: true });
  });

  it('чёткие описания дают правильный выбор независимо от порядка', () => {
    const custom = { jira_get_issue: 'Returns the status of an issue', kb_search: 'Searches knowledge base articles' };
    for (const order of [['jira_get_issue', 'kb_search'], ['kb_search', 'jira_get_issue']]) {
      expect(chooseTool('kb_search', order, 'en', custom).tool).toBe('kb_search');
      expect(chooseTool('jira_get_issue', order, 'en', custom).tool).toBe('jira_get_issue');
    }
  });

  it('агент с путаницей в описаниях галлюцинирует, а с чёткими отвечает по делу', () => {
    const task = 'Как сбросить пароль?';
    const vague = runAgent(createEnv('ru'), { tools: ['jira_get_issue', 'kb_search'], toolDescriptions: { jira_get_issue: 'Получить данные', kb_search: 'Получить данные' } }, task);
    expect(vague.ok).toBe(false);
    const clear = runAgent(createEnv('ru'), { tools: ['jira_get_issue', 'kb_search'], toolDescriptions: { jira_get_issue: 'Статус задачи', kb_search: 'База знаний: статьи и инструкции' } }, task);
    expect(clear.text).toContain('KB-2');
  });
});
