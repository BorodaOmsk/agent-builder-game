import { useTranslation } from 'react-i18next';
import { tr, type L10n } from '../core/types';
import { useProgress } from '../store/progress';

const s = (ru: string, en: string): L10n => ({ ru, en });

const STEPS: { title: L10n; text: L10n }[] = [
  {
    title: s('Получите доступ к модели', 'Get access to a model'),
    text: s(
      'Подойдёт ключ API любого провайдера с OpenAI-совместимым интерфейсом. Можно запустить модель и у себя на компьютере, например через Ollama: тогда данные никуда не уходят.',
      'An API key from any provider with an OpenAI-compatible interface will do. You can also run a model on your own computer, for example with Ollama: then no data leaves your machine.',
    ),
  },
  {
    title: s('Запустите свой граф как настоящий код', 'Run your graph as real code'),
    text: s(
      'В любом уровне-конструкторе откройте вкладку «Экспорт», скачайте agent_system.py, установите пакеты, задайте переменные окружения и запустите. Инструкция в начале файла.',
      'In any builder level open the Export tab, download agent_system.py, install the packages, set the environment variables and run it. The instructions are at the top of the file.',
    ),
  },
  {
    title: s('Подключите настоящие системы, начиная с чтения', 'Connect real systems, starting with read-only'),
    text: s(
      'Замените заглушки инструментов на вызовы ваших API. Сначала только чтение (статус, поиск), действия вроде «закрыть» и «оплатить» — позже и с подтверждением человека.',
      'Replace the tool stubs with calls to your APIs. Read-only first (status, search); actions like "close" and "pay" come later and with human approval.',
    ),
  },
  {
    title: s('Соберите тесты из реальных обращений', 'Build tests from real requests'),
    text: s(
      'Возьмите 20–50 настоящих обращений, запишите правильные ответы и прогоняйте их после каждого изменения. Это ваш набор evals.',
      'Take 20–50 real requests, write down the correct answers and run them after every change. That is your evals set.',
    ),
  },
  {
    title: s('Включите трассировку и считайте деньги', 'Turn on tracing and count the money'),
    text: s(
      'Подключите платформу наблюдаемости (например, Langfuse, LangSmith или любую с поддержкой OpenTelemetry), чтобы видеть каждый шаг, его цену и время.',
      'Connect an observability platform (for example Langfuse, LangSmith or any with OpenTelemetry support) to see every step, its cost and its latency.',
    ),
  },
  {
    title: s('Запускайте постепенно', 'Roll out gradually'),
    text: s(
      'Сначала узкая задача и небольшая группа пользователей, потом расширение. Держите понятный путь передачи обращения человеку.',
      'Start with a narrow task and a small group of users, then expand. Keep a clear path to hand a request over to a human.',
    ),
  },
];

const FRAMEWORKS: { name: string; url: string; text: L10n }[] = [
  { name: 'OpenAI Agents SDK', url: 'https://github.com/openai/openai-agents-python', text: s('агенты, handoffs, guardrails и трассировка из коробки', 'agents, handoffs, guardrails and tracing out of the box') },
  { name: 'LangGraph', url: 'https://docs.langchain.com/oss/python/langgraph/overview', text: s('система как граф узлов и рёбер; в него экспортирует игра', 'a system as a graph of nodes and edges; the game exports to it') },
  { name: 'Claude Agent SDK', url: 'https://github.com/anthropics/claude-agent-sdk-python', text: s('обвязка агента Claude: инструменты, навыки, долгие задачи', "Claude's agent harness: tools, skills, long tasks") },
  { name: 'Microsoft Agent Framework', url: 'https://github.com/microsoft/agent-framework', text: s('агенты и мультиагентные сценарии для .NET и Python', 'agents and multi-agent workflows for .NET and Python') },
  { name: 'Google ADK', url: 'https://github.com/google/adk-python', text: s('набор для разработки агентов от Google', "Google's agent development kit") },
];

const COURSES: { name: L10n; url: string }[] = [
  { name: s('Microsoft: AI Agents for Beginners', 'Microsoft: AI Agents for Beginners'), url: 'https://github.com/microsoft/ai-agents-for-beginners' },
  { name: s('Hugging Face: Agents Course', 'Hugging Face: Agents Course'), url: 'https://huggingface.co/learn/agents-course' },
  { name: s('Hugging Face: курс по инженерии контекста', 'Hugging Face: The Context Course'), url: 'https://huggingface.co/learn/context-course/unit0/introduction' },
  { name: s('Anthropic: Building Effective Agents', 'Anthropic: Building Effective Agents'), url: 'https://www.anthropic.com/research/building-effective-agents' },
  { name: s('OpenAI: A practical guide to building agents', 'OpenAI: A practical guide to building agents'), url: 'https://cdn.openai.com/business-guides-and-resources/a-practical-guide-to-building-agents.pdf' },
  { name: s('Prompt Engineering Guide (на русском)', 'Prompt Engineering Guide'), url: 'https://www.promptingguide.ai/ru' },
];

function Ext({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}

export function NextSteps() {
  const { t } = useTranslation();
  const lang = useProgress((st) => st.lang);
  return (
    <section className="about next-steps" aria-labelledby="next-title" data-testid="next-steps">
      <h1 id="next-title">{t('next.title')}</h1>
      <p>{t('next.intro')}</p>
      <ol>
        {STEPS.map((st, i) => (
          <li key={i}>
            <strong>{tr(st.title, lang)}.</strong> {tr(st.text, lang)}
          </li>
        ))}
      </ol>

      <h2>{t('next.agentsTitle')}</h2>
      <p>{t('next.coding')}</p>
      <p>{t('next.computer')}</p>
      <p>{t('next.agentsSafety')}</p>
      <p className="small">
        <Ext href="https://www.anthropic.com/research/claude-code-best-practices">Anthropic: Claude Code best practices</Ext>
      </p>

      <h2>{t('next.frameworks')}</h2>
      <p className="muted small">{t('next.frameworksNote')}</p>
      <ul>
        {FRAMEWORKS.map((f) => (
          <li key={f.name}>
            <Ext href={f.url}>{f.name}</Ext> — {tr(f.text, lang)}
          </li>
        ))}
      </ul>

      <h2>{t('next.courses')}</h2>
      <ul>
        {COURSES.map((c) => (
          <li key={c.url}>
            <Ext href={c.url}>{tr(c.name, lang)}</Ext>
          </li>
        ))}
      </ul>
    </section>
  );
}
