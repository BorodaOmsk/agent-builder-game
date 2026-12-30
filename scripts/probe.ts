/** Аудит: «честные» решения игрока, которые обязаны проходить. Результат — scripts/probe.txt */
import { writeFileSync } from 'node:fs';
import { callMockLLM } from '../src/core/mockllm';
import { runLevel } from '../src/engine/runner';
import { levelById } from '../src/levels';

const out: string[] = [];
const P = (system: string, prompt: string, temperature = 0) => ({ system, prompt, temperature, model: 'large' as const });
const run = (id: string, name: string, p: ReturnType<typeof P>, lang: 'ru' | 'en' = 'ru') => {
  const r = runLevel(levelById(id)!, { kind: 'prompt', prompt: p }, lang);
  out.push(`${id} [${name}] pass=${r.passed} stars=${r.stars} :: ${r.cases.filter((c) => !c.passed).map((c) => `${c.id}→${c.output.slice(0, 60)}`).join(' | ')}`);
};

// L06: роль на английском в русской игре, роль в user-промпте, роль без «ты —»
run('l06', 'EN role in system, RU task', P('You are a polite support agent.', 'Ответь клиенту на обращение:\n{{input}}'));
run('l06', 'role in prompt only', P('', 'Ты — вежливый сотрудник поддержки. Ответь клиенту на обращение:\n{{input}}'));
run('l06', 'RU, 2 words', P('Вежливый оператор поддержки', 'Ответь клиенту на обращение:\n{{input}}'));
run('l06', 'explicit instruction (no role)', P('', 'Ответь клиенту на обращение. Начни с приветствия и закончи подписью службы поддержки:\n{{input}}'));
// L07: few-shot в других форматах
run('l07', 'examples with "→" ru', P('', 'Приоритет (P1/P2/P3):\nОпечатка на кнопке → P3\nПочта лежит у всего офиса → P1\nНе открывается мой отчёт → P2\nОбращение: {{input}}\nПриоритет:'));
run('l07', 'Input:/Output: format', P('', 'Определи приоритет.\nВход: опечатка на кнопке\nВыход: P3\nВход: почта недоступна у всего офиса\nВыход: P1\nВход: не открывается мой отчёт\nВыход: P2\nВход: {{input}}\nВыход:'));
run('l07', 'rules in words (no examples)', P('', 'Определи приоритет. P1 — сбой у многих пользователей сразу, P2 — проблема у одного, P3 — вопросы и косметика. Ответь только меткой.\n{{input}}'));
run('l07', 'two examples with ":" separator', P('', 'Определи приоритет обращения. Примеры:\n"Опечатка на кнопке": P3\n"Почта лежит у всего офиса": P1\n"Мой отчёт не открывается": P2\n{{input}}'));
// L08
run('l08', 'schema example', P('', 'Верни JSON вида {"key": "...", "priority": "...", "component": "..."} для обращения:\n{{input}}'));
run('l08', 'RU field names', P('', 'Верни JSON с полями ключ, приоритет, компонент:\n{{input}}'));
run('l08', 'json in system', P('Отвечай только валидным JSON с полями key, priority, component.', 'Обращение:\n{{input}}'));
// L09
run('l09', 'step-by-step in system', P('Рассуждай шаг за шагом.', 'Посчитай дедлайн по SLA. Итог в формате «Ответ: ЧЧ:ММ».\n{{input}}'));
run('l09', 'EN think step by step', P('', 'Compute the SLA deadline. Think step by step. Final line: «Ответ: ЧЧ:ММ».\n{{input}}'));
run('l09', 'ask to show calculations', P('', 'Посчитай дедлайн по SLA. Сначала прибавь часы, потом минуты, запиши каждое действие. Итог: «Ответ: ЧЧ:ММ».\n{{input}}'));
run('l09', 'low-level synonyms: "разбери по порядку"', P('', 'Посчитай дедлайн по SLA. Разбери задачу по порядку, затем итог «Ответ: ЧЧ:ММ».\n{{input}}'));

// Устойчивость MockLLM: «бессмыслица» не должна выглядеть как успех
const junk = ['asdf qwer', '', 'Сделай хорошо', '{{input}}'];
for (const j of junk) {
  const r = callMockLLM({ prompt: j, input: 'SUP-101: VPN не работает у всех сотрудников' });
  out.push(`junk prompt "${j}" → "${r.text.slice(0, 80)}" skill=${r.meta.skill} hallucinated=${r.meta.hallucinated}`);
}

// Утечка «решения»: можно ли пройти уровень 7, подсказав ответы в промпте напрямую?
run('l07', 'CHEAT: answers listed w/o examples format', P('', 'Верни P3 для опечаток и вопросов, P1 если сбой у всех, иначе P2:\n{{input}}'));

writeFileSync('scripts/probe.txt', out.join('\n'), 'utf8');
