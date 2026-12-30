import { useTranslation } from 'react-i18next';
import { tr, type L10n, type Lang } from '../core/types';
import { CATALOG } from '../engine/catalog';
import type { NodeType } from '../engine/types';
import { useProgress } from '../store/progress';
import { TERMS } from './terms';

interface Row {
  type: NodeType;
  real: L10n;
  code: string;
}

/** Блок игры → что это в настоящих агентных системах и как выглядит в экспортированном коде. */
const ROWS: Row[] = [
  { type: 'input', real: { ru: 'Запрос пользователя или событие, с которого начинается работа.', en: 'The user request or event that starts the run.' }, code: 'solve(input)' },
  { type: 'output', real: { ru: 'Итоговый ответ системы.', en: 'The final answer of the system.' }, code: 'return …' },
  { type: 'llm', real: { ru: 'Один вызов языковой модели: system-промпт, промпт, температура, выбор модели.', en: 'A single language model call: system prompt, prompt, temperature, model choice.' }, code: 'llm(prompt, input=…)  →  chat.completions.create / ChatOpenAI.invoke' },
  { type: 'gate', real: { ru: 'Детерминированная проверка ответа модели (формат, поля, обязательный текст). Основа повторов.', en: 'A deterministic check of the model answer (format, fields, required text). The basis of retries.' }, code: 'check(kind, text, arg)' },
  { type: 'router', real: { ru: 'Классификация запроса и выбор ветки: паттерн routing.', en: 'Classifying the request and picking a branch: the routing pattern.' }, code: 'route(text, labels)  →  add_conditional_edges' },
  { type: 'parallel', real: { ru: 'Параллелизация: один вход отправляется в несколько веток.', en: 'Parallelization: one input goes to several branches.' }, code: 'fan-out  →  несколько add_edge из одного узла / several add_edge from one node' },
  { type: 'merge', real: { ru: 'Объединение результатов веток: голосование или склейка.', en: 'Combining branch results: voting or concatenation.' }, code: 'vote([…]) / concat([…])  →  add_edge([a, b], merge)' },
  { type: 'tool', real: { ru: 'Функция или API, которую можно вызвать: Jira, база знаний, калькулятор.', en: 'A function or API that can be called: Jira, a knowledge base, a calculator.' }, code: 'tool(name, args)  →  function calling' },
  { type: 'mcp', real: { ru: 'Набор инструментов по протоколу Model Context Protocol: одно подключение, много функций.', en: 'A set of tools over the Model Context Protocol: one connection, many functions.' }, code: 'MCP_SERVERS  →  MCP SDK' },
  { type: 'agent', real: { ru: 'Модель в цикле ReAct: думает, вызывает инструменты, наблюдает результат, отвечает.', en: 'A model in a ReAct loop: thinks, calls tools, observes the result, answers.' }, code: 'agent(task, tools=[…], maxSteps=…)' },
  { type: 'memory', real: { ru: 'Память разговора: последние реплики или краткая сводка фактов.', en: 'Conversation memory: recent turns or a short summary of facts.' }, code: 'memory={"mode": "window" | "summary"}' },
  { type: 'retriever', real: { ru: 'RAG: поиск статей базы знаний (по словам или по смыслу через эмбеддинги) и добавление в контекст.', en: 'RAG: searching knowledge base articles (by words or by meaning via embeddings) and adding them to the context.' }, code: 'retrieve(query, k, mode)' },
  { type: 'evaluator', real: { ru: 'Паттерн evaluator-optimizer: одна модель пишет, другая оценивает и возвращает замечания.', en: 'The evaluator-optimizer pattern: one model writes, another reviews and sends feedback.' }, code: 'evaluate(draft, criteria)' },
  { type: 'guardrail', real: { ru: 'Фильтр на входе и выходе: персональные данные, prompt injection, секреты.', en: 'A filter on input and output: personal data, prompt injection, secrets.' }, code: 'guard(mode, text)' },
  { type: 'human', real: { ru: 'Человек в контуре: подтверждает рискованные действия агента.', en: 'Human in the loop: approves risky agent actions.' }, code: 'human=True  →  input("Approve? [y/N]")' },
  { type: 'orchestrator', real: { ru: 'Паттерн orchestrator-workers: модель сама делит задачу и раздаёт исполнителям.', en: 'The orchestrator-workers pattern: the model splits the task and hands it to workers.' }, code: 'orchestrate(task, workers)' },
  { type: 'supervisor', real: { ru: 'Супервизор: подзадачи уходят специалистам по профилю, при пустом ответе пробуется следующий.', en: 'Supervisor: subtasks go to specialists by profile, the next one is tried on an empty answer.' }, code: 'supervise(task, workers)' },
  { type: 'blackboard', real: { ru: 'Общая доска: записи всех агентов собираются в единый контекст.', en: 'A shared blackboard: notes of all agents are collected into one context.' }, code: 'board([{name, text}, …])' },
];

export function Glossary() {
  const { t } = useTranslation();
  const lang = useProgress((s) => s.lang) as Lang;
  return (
    <section className="about glossary" aria-labelledby="glossary-title">
      <h1 id="glossary-title">{t('glossary.title')}</h1>
      <p>{t('glossary.intro')}</p>
      <div className="table-scroll">
      <table className="glossary-table">
        <thead>
          <tr>
            <th scope="col">{t('glossary.block')}</th>
            <th scope="col">{t('glossary.real')}</th>
            <th scope="col">{t('glossary.code')}</th>
          </tr>
        </thead>
        <tbody>
          {ROWS.map((r) => {
            const def = CATALOG[r.type];
            return (
              <tr key={r.type} data-testid={`glossary-${r.type}`}>
                <th scope="row">
                  <span aria-hidden>{def.icon}</span> {tr(def.label, lang)}
                </th>
                <td>{tr(r.real, lang)}</td>
                <td>
                  <code>{r.code}</code>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      </div>
      <p className="muted small">{t('glossary.note')}</p>
      <h2 id="terms">{t('glossary.terms')}</h2>
      <dl className="terms" data-testid="terms">
        {TERMS.map((x) => (
          <div key={x.term.en}>
            <dt>{tr(x.term, lang)}</dt>
            <dd>{tr(x.text, lang)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
