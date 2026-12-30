/** Замер стоимости архитектур на одних и тех же задачах (для подбора тестов и порогов звёзд). */
import { runAgent, type AgentCfg } from '../src/engine/agent';
import { createEnv, metricsOf } from '../src/engine/env';
import { supervise } from '../src/engine/multi';

const single = ['Выдай доступ Петрову к Confluence', 'Заведи баг: не открывается отчёт по продажам', 'Какой статус задачи SUP-105?'];
const compound = [
  'Выдай доступ Петрову к Confluence а также заведи баг: не открывается отчёт по продажам',
  'Какой статус SUP-105 а также как выгружать 1С по месяцам?',
  'Оформи доступ Сидорову к VPN а также какой статус SUP-101?',
];

const configs: Record<string, (task: string) => number> = {
  'agent 3 direct tools': (task) => cost((env) => runAgent(env, { tools: ['idm_request_access', 'jira_create_bug', 'jira_get_issue'], maxSteps: 6 }, task)),
  'agent 3 MCP servers': (task) => cost((env) => runAgent(env, { mcp: ['jira', 'idm', 'kb'], maxSteps: 8 }, task)),
  'supervisor+3 specialists': (task) =>
    cost((env) =>
      supervise(
        env,
        {
          workers: [
            { kind: 'agent', name: 'access', agent: { name: 'access', specialty: 'access', tools: ['idm_request_access'] } as AgentCfg },
            { kind: 'agent', name: 'bug', agent: { name: 'bug', specialty: 'bug', tools: ['jira_create_bug'] } as AgentCfg },
            { kind: 'agent', name: 'question', agent: { name: 'question', specialty: 'question', tools: ['jira_get_issue', 'kb_search'] } as AgentCfg },
          ],
        },
        task,
      ),
    ),
};

function cost(fn: (env: ReturnType<typeof createEnv>) => unknown): number {
  const env = createEnv('ru', 1);
  fn(env);
  return metricsOf(env.trace).cost;
}

const lines: string[] = [];
for (const [name, fn] of Object.entries(configs)) {
  const s = single.map(fn);
  const c = compound.map(fn);
  lines.push(`${name}: single=${s.map((x) => x.toFixed(1)).join(',')} sum=${s.reduce((a, b) => a + b, 0).toFixed(1)} | compound=${c.map((x) => x.toFixed(1)).join(',')} sum=${c.reduce((a, b) => a + b, 0).toFixed(1)}`);
}
import { writeFileSync } from 'node:fs';
writeFileSync('scripts/measure.txt', lines.join('\n'), 'utf8');
