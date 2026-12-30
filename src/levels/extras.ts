/**
 * Дополнения к теории уровней:
 * - basics: «Простыми словами» — объяснение для новичка через бытовую аналогию (показывается перед теорией);
 * - practice: «Как это в реальных системах» — как приём применяют на практике, цифры и стандарты;
 * - sources: откуда взяты идеи и что почитать дальше (ссылки проверены 29.12.2026).
 */
import type { L10n } from '../core/types';

export interface Source {
  title: L10n;
  url: string;
}

export interface LevelExtras {
  basics: L10n;
  practice: L10n;
  sources: Source[];
}

const s = (ru: string, en: string): L10n => ({ ru, en });
const src = (ru: string, en: string, url: string): Source => ({ title: s(ru, en), url });

// ---------- часто используемые источники ----------
const ANTHROPIC_AGENTS = src('Anthropic: Building Effective Agents (паттерны workflow и агентов)', 'Anthropic: Building Effective Agents (workflow and agent patterns)', 'https://www.anthropic.com/research/building-effective-agents');
const OPENAI_GUIDE = src('OpenAI: A practical guide to building agents (PDF)', 'OpenAI: A practical guide to building agents (PDF)', 'https://cdn.openai.com/business-guides-and-resources/a-practical-guide-to-building-agents.pdf');
const MS_COURSE = src('Microsoft: AI Agents for Beginners (бесплатный курс)', 'Microsoft: AI Agents for Beginners (free course)', 'https://github.com/microsoft/ai-agents-for-beginners');
const HF_COURSE = src('Hugging Face: Agents Course (бесплатный курс)', 'Hugging Face: Agents Course (free course)', 'https://huggingface.co/learn/agents-course');
const PROMPT_GUIDE_RU = src('Prompt Engineering Guide (есть перевод на русский)', 'Prompt Engineering Guide (also in Russian)', 'https://www.promptingguide.ai/ru');
const OPENAI_PROMPTING = src('OpenAI: руководство по промптингу', 'OpenAI: prompt engineering guide', 'https://developers.openai.com/api/docs/guides/prompt-engineering');
const ANTHROPIC_PROMPTING = src('Anthropic: руководство по промптингу', 'Anthropic: prompt engineering guide', 'https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/overview');
const ANTHROPIC_TOOLS = src('Anthropic: Writing effective tools for agents', 'Anthropic: Writing effective tools for agents', 'https://www.anthropic.com/research/writing-tools-for-agents');
const ANTHROPIC_MULTI = src('Anthropic: How we built our multi-agent research system', 'Anthropic: How we built our multi-agent research system', 'https://www.anthropic.com/research/multi-agent-research-system');
const ANTHROPIC_CONTEXT = src('Anthropic: Effective context engineering for AI agents', 'Anthropic: Effective context engineering for AI agents', 'https://www.anthropic.com/research/effective-context-engineering-for-ai-agents');
const OWASP_LLM = src('OWASP Top 10 для приложений на LLM', 'OWASP Top 10 for LLM applications', 'https://owasp.org/projects/top-10-for-large-language-model-applications');
const OPENAI_AGENTS_SDK = src('OpenAI Agents SDK (handoffs, guardrails, трассировка)', 'OpenAI Agents SDK (handoffs, guardrails, tracing)', 'https://github.com/openai/openai-agents-python');

export const EXTRAS: Record<string, LevelExtras> = {
  // ===== Новые уровни =====
  overview: {
    basics: s(
      'Это как схема метро перед поездкой: сначала видно все линии и пересадки, потом едешь по станциям. Здесь станции — части агентной системы, а линии — модули игры.',
      'It is like a metro map before a trip: first you see every line and transfer, then you ride station by station. Here the stations are the parts of an agent system and the lines are the game modules.',
    ),
    practice: s(
      `- Похожее деление на части есть во всех крупных руководствах: у OpenAI агент — это модель, инструменты и инструкции; у Anthropic — модель, расширенная поиском, инструментами и памятью.
- Anthropic различает **workflow** (путь задан кодом) и **агента** (путь выбирает модель). В игре это модули 2 и 3.
- В реальных проектах части добавляют по одной, начиная с самой простой, и проверяют тестами, стала ли система лучше.`,
      `- All major guides divide a system in a similar way: for OpenAI an agent is a model, tools and instructions; for Anthropic it is a model augmented with retrieval, tools and memory.
- Anthropic distinguishes a **workflow** (the path is fixed by code) from an **agent** (the model chooses the path). In the game these are modules 2 and 3.
- Real projects add parts one at a time, starting with the simplest, and use tests to check whether the system improved.`,
    ),
    sources: [ANTHROPIC_AGENTS, OPENAI_GUIDE, MS_COURSE],
  },
  tuning: {
    basics: s(
      'Если новый сотрудник пишет не по форме, ему дают шаблон. Если не знает регламента, дают папку с документами. Если нужна справка из системы, он звонит в систему. Переучивать его с нуля стоит, только когда он годами делает одну и ту же работу и шаблона уже мало.',
      'If a new employee writes in the wrong format, you give them a template. If they do not know a policy, you give them the binder. If they need data from a system, they call the system. Retraining them from scratch makes sense only when they do the same work for years and a template is no longer enough.',
    ),
    practice: s(
      `- OpenAI в руководстве по оптимизации моделей советует тот же порядок: сначала промпт и примеры, затем поиск по данным, а дообучение — когда нужно закрепить формат или поведение на большом объёме.
- Для дообучения нужны сотни или тысячи качественных примеров и набор тестов, чтобы убедиться, что стало лучше.
- Дообучение и RAG не исключают друг друга: модель можно дообучить под стиль ответов, а факты по-прежнему подавать поиском.`,
      `- OpenAI's model optimization guide advises the same order: prompt and examples first, then retrieval over your data, and fine-tuning when you need to lock in a format or behavior at volume.
- Fine-tuning needs hundreds or thousands of good examples and a test set to confirm things got better.
- Fine-tuning and RAG are not exclusive: you can fine-tune a model for answer style and still feed facts through search.`,
    ),
    sources: [
      src('OpenAI: оптимизация моделей (промпт, RAG, дообучение)', 'OpenAI: model optimization (prompting, RAG, fine-tuning)', 'https://developers.openai.com/api/docs/guides/model-optimization'),
      src('Lewis и др.: Retrieval-Augmented Generation (2020)', 'Lewis et al.: Retrieval-Augmented Generation (2020)', 'https://arxiv.org/abs/2005.11401'),
    ],
  },
  contextEng: {
    basics: s(
      'Перед важным звонком вы кладёте на стол не все папки компании, а одну страницу: имя клиента, номер задачи, что обещали в прошлый раз. Так и с моделью: в окно кладут только то, что нужно для этого шага.',
      'Before an important call you put not every company folder on your desk but one page: the customer name, the issue key, what was promised last time. Same with a model: the window gets only what this step needs.',
    ),
    practice: s(
      `- Anthropic называет инженерию контекста главным умением при создании агентов: задача — найти самый маленький набор токенов, который даёт нужный результат.
- Приёмы из практики: сжатие истории (compaction), заметки агента во внешнем файле, загрузка документов «по требованию» вместо всех сразу, отдельные субагенты со своим чистым окном.
- По инженерии контекста вышли отдельные курсы, например у Hugging Face.`,
      `- Anthropic calls context engineering the key skill in building agents: the goal is to find the smallest set of tokens that produces the desired result.
- Practical techniques: compacting history, agent notes in an external file, loading documents on demand instead of all at once, separate subagents with their own clean window.
- Whole courses now cover context engineering, for example at Hugging Face.`,
    ),
    sources: [ANTHROPIC_CONTEXT, src('Hugging Face: курс по инженерии контекста', 'Hugging Face: The Context Course', 'https://huggingface.co/learn/context-course/unit0/introduction')],
  },
  skills: {
    basics: s(
      'В службе поддержки на полке стоят папки с процедурами: «Возврат», «Доступы», «Сбой». Сотрудник помнит только надписи на корешках, а нужную папку открывает, когда приходит подходящее обращение.',
      'A support desk has binders with procedures on a shelf: "Refunds", "Access", "Incident". An employee remembers only the labels on the spines and opens the right binder when a matching request comes in.',
    ),
    practice: s(
      `- Agent Skills придумала Anthropic в 2025 году и опубликовала как открытый стандарт. Формат читают Claude, OpenAI Codex, Gemini CLI, Cursor, GitHub Copilot и другие агенты.
- Навык — папка с файлом SKILL.md: сверху название и описание, ниже инструкция, рядом могут лежать скрипты и шаблоны.
- Навыки из чужих источников проверяют так же, как код: в них могут быть скрипты, которые агент запустит с вашими правами.`,
      `- Anthropic created Agent Skills in 2025 and published them as an open standard. Claude, OpenAI Codex, Gemini CLI, Cursor, GitHub Copilot and other agents read the format.
- A skill is a folder with a SKILL.md file: a name and description at the top, instructions below, and possibly scripts and templates alongside.
- Skills from outside sources are vetted like code: they may contain scripts the agent will run with your permissions.`,
    ),
    sources: [
      src('Agent Skills: открытый стандарт', 'Agent Skills: the open standard', 'https://agentskills.io/home'),
      src('Anthropic: Equipping agents for the real world with Agent Skills', 'Anthropic: Equipping agents for the real world with Agent Skills', 'https://www.anthropic.com/research/equipping-agents-for-the-real-world-with-agent-skills'),
    ],
  },
  longrun: {
    basics: s(
      'Большой ремонт делают несколько бригад посменно. Чтобы следующая бригада не начинала заново, прораб с утра составляет план, а каждая смена оставляет запись в журнале. Готовую работу принимает не тот, кто её делал.',
      'A big renovation is done by several crews in shifts. So that the next crew does not start over, the foreman writes a plan in the morning and each shift leaves a note in the log. Finished work is accepted by someone other than the person who did it.',
    ),
    practice: s(
      `- Anthropic описывает долгих агентов именно так: агент-инициализатор готовит план и файл прогресса, рабочие сессии делают по одному шагу и оставляют записи, а отдельный оценщик проверяет результат.
- В их опыте агенты без плана склонны объявлять задачу решённой слишком рано, а без внешней проверки не замечают собственных ошибок.
- Записи между сессиями — обычные файлы: список задач, журнал прогресса, история изменений в git.`,
      `- Anthropic describes long-running agents exactly this way: an initializer agent prepares a plan and a progress file, working sessions do one step each and leave notes, and a separate evaluator checks the result.
- In their experience agents without a plan tend to declare the task done too early, and without an outside check they miss their own mistakes.
- The notes between sessions are ordinary files: a task list, a progress log, the change history in git.`,
    ),
    sources: [
      src('Anthropic: Effective harnesses for long-running agents', 'Anthropic: Effective harnesses for long-running agents', 'https://www.anthropic.com/research/effective-harnesses-for-long-running-agents'),
      src('Anthropic: Harness design for long-running apps', 'Anthropic: Harness design for long-running apps', 'https://www.anthropic.com/research/harness-design-long-running-apps'),
    ],
  },

  // ===== Модуль 0 =====
  l01: {
    basics: s(
      'Представьте, что вы читаете текст не по буквам, а слогами и кусочками слов, которые часто встречаются вместе. Так читает модель: кусочек текста называется **токеном**. Всё, что связано с моделью, считается в токенах: размер запроса, длина ответа и цена.',
      'Imagine reading text not letter by letter but in chunks that often occur together. That is how a model reads: such a chunk is called a **token**. Everything about a model is counted in tokens: request size, answer length and price.',
    ),
    practice: s(
      `- Настоящие токенизаторы не режут слова «по 4 буквы», как в игре. Набор кусочков выучивается заранее на большом корпусе текстов (алгоритм **BPE**): частые сочетания становятся одним токеном.
- Для английского текста грубая оценка такая: 1 токен ≈ 4 символа. Русские слова обычно делятся на большее число токенов, поэтому тот же смысл на русском стоит дороже.
- Провайдеры берут плату отдельно за входные и выходные токены. Выходные обычно дороже.
- В игре цена тоже считается в токенах, а валюта называется **кредиты**: у модели large 1 токен стоит 0,1 кредита, у small 0,01 кредита.`,
      `- Real tokenizers do not cut words "every 4 letters" as the game does. The set of chunks is learned in advance from a large text corpus (the **BPE** algorithm): frequent combinations become one token.
- For English text a rough estimate is 1 token ≈ 4 characters. Words in Russian and many other languages split into more tokens, so the same meaning costs more.
- Providers charge separately for input and output tokens. Output tokens usually cost more.
- In the game the price is also counted in tokens, and the currency is **credits**: on the large model 1 token costs 0.1 credit, on small 0.01 credit.`,
    ),
    sources: [
      src('OpenAI Tokenizer: посмотреть, как режется ваш текст', 'OpenAI Tokenizer: see how your text is split', 'https://platform.openai.com/tokenizer'),
      src('Hugging Face LLM Course: как работает BPE', 'Hugging Face LLM Course: how BPE works', 'https://huggingface.co/learn/llm-course/chapter6/5'),
    ],
  },
  l02: {
    basics: s(
      'Это похоже на автодополнение в телефоне: вы набираете «Спасибо за», а клавиатура предлагает «помощь». Языковая модель делает то же самое, только намного точнее и много раз подряд: дописала токен, посмотрела на новый текст, дописала следующий.',
      'It is like autocomplete on your phone: you type "Thank you for" and the keyboard suggests "your help". A language model does the same, far more accurately and many times in a row: it adds a token, looks at the new text, adds the next one.',
    ),
    practice: s(
      `- Модель учат в несколько этапов. Сначала **предобучение**: на огромном объёме текстов из интернета, книг и кода модель учится угадывать следующий токен. Так она усваивает язык и много фактов.
- Затем **дообучение на инструкциях** и **обучение на оценках людей** (RLHF и похожие методы). После них модель отвечает как помощник, а не просто продолжает текст.
- Знания модели заканчиваются на дате сбора обучающих данных. О более поздних событиях и о ваших внутренних системах она не знает, пока вы не передадите ей данные в запросе.`,
      `- A model is trained in stages. First comes **pre-training**: on huge amounts of web text, books and code the model learns to guess the next token. This is how it picks up language and many facts.
- Then comes **instruction tuning** and **learning from human ratings** (RLHF and similar methods). After them the model answers like an assistant instead of just continuing text.
- The model's knowledge ends at the date its training data was collected. It knows nothing about later events or your internal systems until you pass the data in the request.`,
    ),
    sources: [
      src('3Blue1Brown: But what is a GPT? (видео с наглядной анимацией)', '3Blue1Brown: But what is a GPT? (visual video)', 'https://www.youtube.com/watch?v=wjZofJX0v4M'),
      src('Андрей Карпаты: Intro to Large Language Models (видео, 1 час)', 'Andrej Karpathy: Intro to Large Language Models (1-hour video)', 'https://www.youtube.com/watch?v=zjkBMFhNj_g'),
    ],
  },
  l03: {
    basics: s(
      'Представьте барабан лотереи, где у каждого варианта продолжения своё число шаров: у вероятного много, у редкого мало. Температура меняет число шаров. При низкой почти все шары у самого вероятного варианта, при высокой шансы выравниваются и выпадают неожиданные варианты.',
      'Picture a lottery drum where each possible continuation has its own number of balls: a likely one has many, a rare one few. Temperature changes the number of balls. At a low value almost all balls belong to the most likely option; at a high value the chances even out and surprising options come up.',
    ),
    practice: s(
      `- Кроме температуры, часто есть параметр **top-p**: модель выбирает только среди самых вероятных токенов, которые вместе набирают долю p (например, 0,9). Обычно меняют что-то одно: температуру или top-p.
- Даже при температуре 0 настоящие сервисы не гарантируют одинаковый ответ на каждый запрос: влияют округления в вычислениях и обновления модели. Если нужна повторяемость, проверяйте результат кодом (модуль 2).
- Некоторые «рассуждающие» модели вообще не принимают параметр температуры. Смотрите документацию провайдера.`,
      `- Besides temperature there is often a **top-p** parameter: the model picks only among the most likely tokens whose combined share reaches p (for example 0.9). Usually you change one of them: temperature or top-p.
- Even at temperature 0 real services do not guarantee the same answer for every request: rounding in computation and model updates play a part. If you need repeatability, check the result with code (module 2).
- Some reasoning models do not accept a temperature parameter at all. Check your provider's documentation.`,
    ),
    sources: [OPENAI_PROMPTING, PROMPT_GUIDE_RU],
  },
  l04: {
    basics: s(
      'Модель похожа на собеседника, который видит только лист бумаги перед собой. На лист помещается ограниченное число токенов. Всё, что не поместилось, для модели не существует, даже если это было сказано пять минут назад.',
      'A model is like someone who sees only the sheet of paper in front of them. The sheet holds a limited number of tokens. Anything that did not fit does not exist for the model, even if it was said five minutes ago.',
    ),
    practice: s(
      `- У современных моделей окно большое: от десятков тысяч до миллиона токенов и больше. В игре окно маленькое, чтобы эффект было видно сразу.
- В окно входит всё: system-промпт, история, документы, описания инструментов и сам ответ. У ответа ещё и отдельный лимит длины.
- Большое окно не значит, что модель одинаково хорошо видит весь текст. Исследования показывают, что факты из середины длинного контекста модель использует хуже, чем из начала и конца («lost in the middle»).
- Поэтому в агентах важна **инженерия контекста**: класть в окно только нужное, а длинную историю сжимать.`,
      `- Modern models have large windows: from tens of thousands to a million tokens and more. The game uses a small window so the effect is visible right away.
- Everything goes into the window: the system prompt, history, documents, tool descriptions and the answer itself. The answer also has a separate length limit.
- A large window does not mean the model sees all text equally well. Research shows that models use facts from the middle of a long context worse than from its beginning and end ("lost in the middle").
- That is why **context engineering** matters in agents: put only what is needed into the window and compress long history.`,
    ),
    sources: [src('Liu и др.: Lost in the Middle (исследование, 2023)', 'Liu et al.: Lost in the Middle (paper, 2023)', 'https://arxiv.org/abs/2307.03172'), ANTHROPIC_CONTEXT],
  },
  l05: {
    basics: s(
      'Представьте студента на экзамене, который не знает ответа, но получает баллы за любой уверенный ответ и ноль за «не знаю». Он будет угадывать. Модель ведёт себя похоже: она пишет правдоподобный текст, даже когда фактов у неё нет.',
      'Imagine a student in an exam who does not know the answer but gets points for any confident answer and zero for "I don\'t know". They will guess. A model behaves similarly: it writes plausible text even when it has no facts.',
    ),
    practice: s(
      `- OpenAI в исследовании 2025 года объясняет галлюцинации именно так: обучение и популярные тесты поощряют догадку больше, чем честное «не знаю».
- Галлюцинации нельзя убрать полностью, их снижают устройством системы: дают модели источники (RAG, модуль 3), подключают инструменты с настоящими данными, проверяют ответ кодом и тестами.
- Опасней всего правдоподобные мелочи: номера документов, телефоны, сроки, ссылки. Их стоит сверять с источником автоматически.`,
      `- OpenAI's 2025 research explains hallucinations exactly this way: training and popular benchmarks reward a guess more than an honest "I don't know".
- Hallucinations cannot be removed entirely; they are reduced by system design: give the model sources (RAG, module 3), connect tools with real data, check answers with code and tests.
- The most dangerous are plausible details: document numbers, phone numbers, deadlines, links. Check them against the source automatically.`,
    ),
    sources: [src('OpenAI: Why language models hallucinate (2025)', 'OpenAI: Why language models hallucinate (2025)', 'https://openai.com/index/why-language-models-hallucinate/')],
  },
  emb: {
    basics: s(
      'Представьте карту, где каждый текст — точка. Тексты о похожем лежат рядом, о разном — далеко. Эмбеддинг — это координаты точки на такой карте. Чтобы найти статью по смыслу, ищут ближайшие к запросу точки.',
      'Imagine a map where every text is a point. Texts about similar things lie close together, different ones far apart. An embedding is the point\'s coordinates on that map. To find an article by meaning, you look for the points nearest to the query.',
    ),
    practice: s(
      `- Эмбеддинги считает отдельная модель (embedding model). Она дешевле чат-модели и возвращает вектор из сотен или тысяч чисел.
- Векторы статей хранят в векторной базе или в обычной базе с поддержкой векторного поиска.
- В продакшене часто делают **гибридный поиск**: смешивают поиск по смыслу и по словам (например, BM25), а потом отдельная модель переупорядочивает найденное (reranking).
- Качество поиска стоит проверять отдельно от ответа модели: нашлась ли нужная статья в первых k результатах.`,
      `- Embeddings are computed by a separate embedding model. It is cheaper than a chat model and returns a vector of hundreds or thousands of numbers.
- Article vectors are stored in a vector database or a regular database with vector search.
- Production systems often use **hybrid search**: they mix search by meaning and by words (for example BM25), and then a separate model reorders the results (reranking).
- Check retrieval quality separately from the model's answer: did the right article appear in the top k results?`,
    ),
    sources: [
      src('OpenAI: руководство по эмбеддингам', 'OpenAI: embeddings guide', 'https://developers.openai.com/api/docs/guides/embeddings'),
      src('Pinecone: гибридный поиск', 'Pinecone: hybrid search', 'https://docs.pinecone.io/guides/search/hybrid-search'),
    ],
  },

  // ===== Модуль 1 =====
  l06: {
    basics: s(
      'System-промпт похож на должностную инструкцию нового сотрудника: кто он, как общается, чего не делает. Сообщение пользователя — это конкретная просьба клиента. Сотрудник отвечает на просьбу, но держится инструкции.',
      'A system prompt is like a new employee\'s job description: who they are, how they talk, what they never do. The user message is a specific customer request. The employee answers the request while following the job description.',
    ),
    practice: s(
      `- Во всех популярных API запрос к чат-модели — это список сообщений с ролями system (у некоторых провайдеров developer), user и assistant.
- Хорошая роль конкретна: для кого отвечать, каким тоном, в каком формате, что делать, если данных нет.
- System-промпт задаёт поведение, но не защищает. Пользователь может попытаться его переубедить или выведать (уровни {L:l20} и {L:l21}). Секреты в промпт не кладут.`,
      `- In all popular APIs a chat model request is a list of messages with roles system (developer at some providers), user and assistant.
- A good role is specific: who the audience is, what tone and format to use, what to do when data is missing.
- The system prompt sets behavior but does not protect anything. A user may try to talk the model out of it or extract it (levels {L:l20} and {L:l21}). Secrets do not belong in prompts.`,
    ),
    sources: [ANTHROPIC_PROMPTING, PROMPT_GUIDE_RU],
  },
  l07: {
    basics: s(
      'Новичку проще показать пару заполненных бланков, чем долго объяснять правила. Модели тоже: два-три примера «вход → правильный ответ» объясняют и формат, и неочевидные правила лучше длинного описания.',
      'It is easier to show a newcomer a couple of filled-in forms than to explain the rules at length. The same goes for a model: two or three "input → correct answer" examples convey both the format and the non-obvious rules better than a long description.',
    ),
    practice: s(
      `- Задача без примеров называется **zero-shot**, с одним примером **one-shot**, с несколькими **few-shot**. Термин закрепился после статьи о GPT-3 (2020): большие модели заметно лучше решают задачу, если показать им примеры прямо в запросе.
- Примеры должны быть разнообразными и покрывать трудные случаи. Если все примеры про одну тему, модель решит, что правильный ответ всегда один.
- Порядок и формулировки примеров влияют на результат. Проверяйте промпт на наборе тестов, а не на одном запросе.`,
      `- A task without examples is called **zero-shot**, with one example **one-shot**, with several **few-shot**. The term caught on after the GPT-3 paper (2020): large models solve a task much better when shown examples right in the request.
- Examples should be varied and cover hard cases. If all examples are about one topic, the model will assume the right answer is always the same.
- The order and wording of examples affect the result. Test the prompt on a set of cases, not on a single request.`,
    ),
    sources: [src('Brown и др.: Language Models are Few-Shot Learners (GPT-3, 2020)', 'Brown et al.: Language Models are Few-Shot Learners (GPT-3, 2020)', 'https://arxiv.org/abs/2005.14165'), PROMPT_GUIDE_RU],
  },
  l08: {
    basics: s(
      '**JSON** — способ записать данные так, чтобы их прочитала программа: `{"key": "SUP-101", "priority": "P1"}`. Слева от двоеточия имя поля, справа значение. Человеку подойдёт любой связный ответ, а программе нужны точные имена полей и правильные скобки, иначе она не поймёт ответ.',
      '**JSON** is a way to write data so a program can read it: `{"key": "SUP-101", "priority": "P1"}`. Left of the colon is the field name, right of it the value. A person is fine with any coherent answer, but a program needs exact field names and correct brackets, or it cannot read the answer.',
    ),
    practice: s(
      `- Современные API умеют **структурированный вывод** (Structured Outputs): вы передаёте JSON Schema, и сервис гарантирует, что ответ ей соответствует. Это надёжнее, чем просьба в промпте.
- Даже со схемой проверяйте смысл значений кодом: схема гарантирует формат, но не правильность приоритета.
- Имена полей задаёт программа, которая читает ответ. Поэтому их пишут в промпте буквально, как в коде.`,
      `- Modern APIs support **structured outputs**: you pass a JSON Schema and the service guarantees the answer conforms to it. That is more reliable than asking in the prompt.
- Even with a schema, check the meaning of values in code: the schema guarantees the format, not that the priority is right.
- Field names are defined by the program that reads the answer. That is why they are written in the prompt literally, as in code.`,
    ),
    sources: [src('OpenAI: Structured Outputs', 'OpenAI: Structured Outputs', 'https://developers.openai.com/api/docs/guides/structured-outputs'), ANTHROPIC_PROMPTING],
  },
  l09: {
    basics: s(
      'Посчитать в уме «14:15 плюс 3 часа 50 минут без учёта обеда» труднее, чем на бумаге по шагам. Модели тоже легче, когда она сначала выписывает промежуточные шаги. **SLA** — договорной срок, за который служба поддержки обязана решить обращение; в этом уровне его и считают.',
      'Working out "14:15 plus 3 hours 50 minutes, skipping lunch" in your head is harder than on paper step by step. It is easier for a model too when it writes out intermediate steps first. An **SLA** is the agreed time within which support must resolve a request; this level computes it.',
    ),
    practice: s(
      `- Приём называется **chain-of-thought** (цепочка рассуждений). Его эффект показан в исследовании Google 2022 года: на задачах с вычислениями точность заметно растёт.
- «Рассуждающие» модели делают это сами: они рассуждают внутри, до ответа. Для них просьба «думай по шагам» обычно не нужна, а рассуждение оплачивается как выходные токены.
- Если ответ читает программа, отделяйте рассуждение от итога: например, итог в последней строке или в отдельном поле JSON.
- Арифметику надёжнее поручить коду (инструмент «калькулятор», модуль 3), а модель пусть решает, что считать.`,
      `- The technique is called **chain-of-thought**. Its effect was shown in Google's 2022 research: accuracy rises noticeably on tasks with calculations.
- Reasoning models do this themselves: they reason internally before answering. For them "think step by step" is usually unnecessary, and the reasoning is billed as output tokens.
- If a program reads the answer, separate the reasoning from the result: for example, the result in the last line or in a separate JSON field.
- Arithmetic is more reliable in code (a calculator tool, module 3); let the model decide what to calculate.`,
    ),
    sources: [src('Wei и др.: Chain-of-Thought Prompting (2022)', 'Wei et al.: Chain-of-Thought Prompting (2022)', 'https://arxiv.org/abs/2201.11903'), PROMPT_GUIDE_RU],
  },

  // ===== Модуль 2 =====
  tut: {
    basics: s(
      'Граф здесь — это схема, похожая на блок-схему из учебника: прямоугольники-шаги и стрелки между ними. Текст обращения входит слева, проходит по стрелкам через блоки и выходит справа как ответ.',
      'A graph here is a diagram like a textbook flowchart: boxes for steps and arrows between them. The request text enters on the left, travels along the arrows through the blocks and leaves on the right as the answer.',
    ),
    practice: s(
      `- Так же выглядят настоящие инструменты: LangGraph описывает систему как граф узлов и рёбер в коде, а визуальные конструкторы (n8n, Dify, Flowise и другие) дают собирать её мышью.
- Вкладка «Экспорт» превращает ваш граф в Python-файл на OpenAI SDK или LangGraph, который можно запустить с настоящей моделью.`,
      `- Real tools look the same: LangGraph describes a system as a graph of nodes and edges in code, and visual builders (n8n, Dify, Flowise and others) let you assemble it with a mouse.
- The Export tab turns your graph into a Python file on the OpenAI SDK or LangGraph that runs with a real model.`,
    ),
    sources: [src('LangGraph: обзор', 'LangGraph: overview', 'https://docs.langchain.com/oss/python/langgraph/overview'), ANTHROPIC_AGENTS],
  },
  l10: {
    basics: s(
      'Это как конвейер на заводе: один рабочий только размечает деталь, другой только сверлит. Каждый делает одно простое дело и делает его хорошо. Так и здесь: первый вызов модели вытаскивает факты, второй пишет ответ.',
      'It is like an assembly line: one worker only marks the part, another only drills it. Each does one simple job and does it well. Same here: the first model call extracts facts, the second writes the answer.',
    ),
    practice: s(
      `- Anthropic называет prompt chaining самым простым из workflow-паттернов и советует его, когда задачу легко разделить на фиксированные шаги.
- Между шагами удобно передавать структурированные данные (JSON), а не свободный текст: так следующий шаг получает ровно то, что ему нужно.
- Каждый шаг можно тестировать отдельно. Это главное преимущество перед одним огромным промптом.`,
      `- Anthropic calls prompt chaining the simplest workflow pattern and recommends it when a task splits easily into fixed steps.
- Pass structured data (JSON) between steps rather than free text: the next step gets exactly what it needs.
- Each step can be tested on its own. That is the main advantage over one huge prompt.`,
    ),
    sources: [ANTHROPIC_AGENTS],
  },
  l11: {
    basics: s(
      'На конвейере после станка стоит контролёр: деталь с браком не идёт дальше, а возвращается на переделку. Gate — такой контролёр. Это обычный код, который проверяет ответ модели и решает, пропустить его или повторить шаг.',
      'On an assembly line an inspector stands after the machine: a defective part does not move on but goes back for rework. A gate is that inspector. It is ordinary code that checks the model\'s answer and decides whether to pass it or repeat the step.',
    ),
    practice: s(
      `- В коде такую проверку часто делают библиотеками валидации (например, Pydantic в Python): описали ожидаемую структуру, а библиотека говорит, что не так.
- В реальных системах при повторе модели обычно передают текст ошибки: «в ответе нет поля key». Так повтор исправляет конкретную проблему, а не надеется на удачу.
- Число повторов ограничивают. После лимита ответ уходит на запасной путь или человеку.`,
      `- In code such checks are often done with validation libraries (for example Pydantic in Python): you describe the expected structure and the library reports what is wrong.
- Real systems usually pass the error text to the model on retry: "the answer has no key field". The retry then fixes the specific problem instead of hoping for luck.
- The number of retries is limited. After the limit the answer goes to a fallback path or to a human.`,
    ),
    sources: [ANTHROPIC_AGENTS],
  },
  l12: {
    basics: s(
      'Как в регистратуре поликлиники: сначала спрашивают, на что жалуетесь, и отправляют к нужному врачу. Маршрутизатор — регистратор, а ветки — профильные специалисты.',
      'Like a clinic reception desk: first they ask what is wrong and send you to the right doctor. The router is the receptionist and the branches are the specialists.',
    ),
    practice: s(
      `- Классификацию часто отдают маленькой дешёвой модели: выбрать одну метку из пяти проще, чем написать ответ.
- Если метки однозначно видны в тексте, маршрутизатором может быть обычный код без LLM (уровень {L:simple}).
- Обязательно предусмотрите ветку «не подошло ни одно» (default): модель иногда отвечает меткой, которой нет в списке.`,
      `- Classification is often given to a small cheap model: picking one label out of five is easier than writing an answer.
- If labels are clearly visible in the text, the router can be plain code without an LLM (level {L:simple}).
- Always provide a "none matched" branch (default): the model sometimes answers with a label that is not on the list.`,
    ),
    sources: [ANTHROPIC_AGENTS],
  },
  l13: {
    basics: s(
      'Если один эксперт иногда ошибается случайно, спросите пятерых и примите мнение большинства. Шанс, что большинство ошибётся одинаково, намного меньше, чем шанс ошибки одного.',
      'If one expert sometimes makes random mistakes, ask five and go with the majority. The chance that the majority errs the same way is much lower than the chance one expert errs.',
    ),
    practice: s(
      `- Голосование по нескольким ответам модели описано в исследовании Google 2022 года под названием **self-consistency**.
- Голосование помогает только от случайных ошибок. Если промпт плохой и модель ошибается систематически, пять копий ошибутся одинаково.
- Вариант sectioning часто применяют для защиты: одна модель отвечает пользователю, а параллельно другая проверяет запрос на недопустимое содержание.`,
      `- Voting over several model answers was described in Google's 2022 research under the name **self-consistency**.
- Voting only helps against random errors. If the prompt is bad and the model errs systematically, five copies will err the same way.
- Sectioning is often used for protection: one model answers the user while another checks the request for disallowed content in parallel.`,
    ),
    sources: [src('Wang и др.: Self-Consistency (2022)', 'Wang et al.: Self-Consistency (2022)', 'https://arxiv.org/abs/2203.11171'), ANTHROPIC_AGENTS],
  },

  // ===== Модуль 3 =====
  l14: {
    basics: s(
      'Модель похожа на умного консультанта, запертого в комнате без телефона и компьютера. Он не знает статус вашей задачи. Инструмент — это телефон в комнату: консультант просит «позвони в Jira, узнай SUP-101», программа звонит и приносит ответ. **Jira** — система учёта задач; у каждой задачи есть ключ вида SUP-101.',
      'A model is like a smart consultant locked in a room without a phone or computer. They do not know your issue\'s status. A tool is a phone into the room: the consultant asks "call Jira and check SUP-101", the program makes the call and brings back the answer. **Jira** is an issue tracker; every issue has a key like SUP-101.',
    ),
    practice: s(
      `- В API OpenAI, Anthropic и других провайдеров это называется function calling или tool use. Параметры инструмента описывают JSON Schema.
- Модель сама ничего не выполняет: она только возвращает имя функции и аргументы. Выполняет ваш код, и он же решает, разрешён ли вызов.
- Каждый инструмент — это право. Давайте агенту только те инструменты, которые нужны для задачи (принцип минимальных прав).
- Anthropic определяет агента как модель, которая в цикле сама выбирает инструменты, опираясь на их результаты.`,
      `- In the APIs of OpenAI, Anthropic and other providers this is called function calling or tool use. Tool parameters are described with JSON Schema.
- The model executes nothing itself: it only returns a function name and arguments. Your code executes it and decides whether the call is allowed.
- Every tool is a permission. Give an agent only the tools the task needs (the principle of least privilege).
- Anthropic defines an agent as a model that, in a loop, chooses tools by itself based on their results.`,
    ),
    sources: [ANTHROPIC_AGENTS, OPENAI_GUIDE, MS_COURSE],
  },
  tooldesign: {
    basics: s(
      'Представьте ящик с инструментами, где на всех коробках написано «Инструмент». Мастер будет открывать наугад. Агенту точно так же нужны понятные надписи: что лежит в коробке и когда её брать.',
      'Imagine a toolbox where every box is labeled "Tool". A craftsman would open them at random. An agent needs clear labels in the same way: what is in the box and when to use it.',
    ),
    practice: s(
      `- Anthropic советует писать описание инструмента так, будто вы объясняете его новому коллеге: что делает, когда применять, какие аргументы и что вернёт.
- Ответ инструмента тоже часть интерфейса: возвращайте понятный и короткий текст, а не огромный JSON со служебными полями. Лишние токены мешают агенту.
- Инструменты проверяют тестами так же, как промпты: набор запросов и ожидание, какой инструмент должен быть вызван.`,
      `- Anthropic advises writing a tool description as if explaining it to a new colleague: what it does, when to use it, which arguments it takes and what it returns.
- A tool's output is part of the interface too: return clear, short text rather than a huge JSON full of internal fields. Extra tokens distract the agent.
- Tools are tested like prompts: a set of requests and the expected tool to be called.`,
    ),
    sources: [ANTHROPIC_TOOLS],
  },
  l15: {
    basics: s(
      'Так работает человек, когда чинит компьютер: подумал, что проверить, проверил, посмотрел на результат, решил, что делать дальше. Агент повторяет этот цикл, пока задача не решена.',
      'This is how a person fixes a computer: thinks what to check, checks it, looks at the result, decides what to do next. An agent repeats this loop until the task is done.',
    ),
    practice: s(
      `- Схема ReAct описана в статье 2022 года (Yao и др.). Сейчас её поддерживают сами API: модель возвращает вызов инструмента, код его выполняет и отправляет результат обратно, цикл повторяется.
- Каждый шаг цикла — отдельный вызов модели, и он платит за всю накопившуюся историю. Длинные циклы быстро дорожают.
- Трассировку шагов агента в продакшене записывают обязательно: без неё не понять, почему агент принял решение.`,
      `- The ReAct scheme was described in a 2022 paper (Yao et al.). Today APIs support it directly: the model returns a tool call, code runs it and sends the result back, and the loop repeats.
- Each loop step is a separate model call, and it pays for all the accumulated history. Long loops get expensive quickly.
- In production the agent's step trace is always recorded: without it you cannot tell why the agent made a decision.`,
    ),
    sources: [src('Yao и др.: ReAct (2022)', 'Yao et al.: ReAct (2022)', 'https://arxiv.org/abs/2210.03629'), HF_COURSE],
  },
  l16: {
    basics: s(
      'Если звонить в закрытую контору без остановки, дозвониться не получится, а счёт за связь вырастет. Разумный сотрудник попробует пару раз и скажет: «Не дозвонился, передаю коллеге». Агента тоже нужно научить вовремя остановиться.',
      'If you keep calling a closed office non-stop, you will not get through and the phone bill will grow. A sensible employee tries a couple of times and says: "Could not get through, passing this to a colleague." An agent must also be taught to stop in time.',
    ),
    practice: s(
      `- Во фреймворках лимит шагов есть всегда: max_turns в OpenAI Agents SDK, recursion_limit в LangGraph. Значение по умолчанию стоит подобрать под свою задачу.
- Для сбоев сервисов используют повтор с растущей паузой (exponential backoff) и тайм-аут на каждый вызов.
- Честное «не получилось» лучше выдуманного результата. Хорошая практика — передавать такие случаи человеку вместе с историей шагов.`,
      `- Frameworks always have a step limit: max_turns in the OpenAI Agents SDK, recursion_limit in LangGraph. Tune the default to your task.
- For service failures use retries with a growing pause (exponential backoff) and a timeout on every call.
- An honest "it did not work" beats an invented result. Good practice is to hand such cases to a human along with the step history.`,
    ),
    sources: [OPENAI_GUIDE, OPENAI_AGENTS_SDK],
  },
  l17: {
    basics: s(
      'У модели нет памяти, как у человека с амнезией: каждый разговор для неё первый. Память агента похожа на блокнот, куда записывают главное и который показывают модели перед каждым ответом.',
      'A model has no memory, like a person with amnesia: every conversation is the first. Agent memory is like a notebook where the essentials are written down and shown to the model before every answer.',
    ),
    practice: s(
      `- Разделяют **краткосрочную** память (история текущего диалога) и **долговременную** (факты о пользователе между сессиями, обычно во внешнем хранилище).
- Длинную историю сжимают: старые сообщения заменяют сводкой. Anthropic называет это компактизацией (compaction) и относит к инженерии контекста.
- В память нельзя складывать всё подряд: персональные данные хранят по правилам защиты данных, а пользователю дают возможность их удалить.`,
      `- **Short-term** memory (the current dialog history) is distinguished from **long-term** memory (facts about the user across sessions, usually in external storage).
- Long history is compressed: old messages are replaced by a summary. Anthropic calls this compaction and treats it as part of context engineering.
- Do not put everything into memory: personal data is stored under data protection rules, and users should be able to delete it.`,
    ),
    sources: [src('LangChain: концепции памяти агентов', 'LangChain: agent memory concepts', 'https://docs.langchain.com/oss/python/concepts/memory'), ANTHROPIC_CONTEXT],
  },
  l18: {
    basics: s(
      'Это экзамен с открытой книгой. Вместо того чтобы вспоминать, модель сначала получает нужные страницы из вашей базы знаний и отвечает по ним, указывая, откуда взяла.',
      'It is an open-book exam. Instead of recalling from memory, the model first receives the relevant pages from your knowledge base and answers from them, citing where it got the answer.',
    ),
    practice: s(
      `- Термин RAG появился в статье Facebook AI Research 2020 года (Lewis и др.).
- Длинные документы заранее режут на фрагменты по несколько абзацев (chunking): искать и вставлять в промпт целую книгу дорого и бесполезно.
- Ошибки RAG бывают двух видов: поиск не нашёл нужное или модель неверно использовала найденное. Их проверяют отдельно.
- Просите модель ссылаться на источник и проверяйте кодом, что ссылка есть среди найденных статей.`,
      `- The term RAG comes from a 2020 Facebook AI Research paper (Lewis et al.).
- Long documents are split in advance into chunks of a few paragraphs: searching and pasting a whole book into the prompt is expensive and useless.
- RAG fails in two ways: retrieval missed the right text, or the model misused what was found. Check them separately.
- Ask the model to cite the source and check in code that the citation is among the retrieved articles.`,
    ),
    sources: [src('Lewis и др.: Retrieval-Augmented Generation (2020)', 'Lewis et al.: Retrieval-Augmented Generation (2020)', 'https://arxiv.org/abs/2005.11401'), MS_COURSE],
  },
  simple: {
    basics: s(
      'Не нужно вызывать такси, чтобы дойти до соседней двери. Если задачу решает обычная проверка в коде, модель там не нужна. Модель стоит денег и времени и иногда ошибается, а код делает одно и то же каждый раз.',
      'You do not call a taxi to walk next door. If plain code can solve a task, a model is not needed. A model costs money and time and sometimes errs, while code does the same thing every time.',
    ),
    practice: s(
      `- И Anthropic, и OpenAI в своих руководствах советуют одно и то же: начинать с самого простого решения и усложнять, только когда тесты показывают выигрыш.
- OpenAI отдельно советует сначала выжать максимум из одного агента и только потом делить работу между несколькими.
- Хороший признак лишней сложности: агент на каждом запросе делает одни и те же шаги. Такой путь проще записать как workflow.`,
      `- Both Anthropic and OpenAI give the same advice in their guides: start with the simplest solution and add complexity only when tests show a gain.
- OpenAI also advises getting the most out of a single agent before splitting work among several.
- A sure sign of unneeded complexity: the agent takes the same steps on every request. Such a path is simpler to write as a workflow.`,
    ),
    sources: [ANTHROPIC_AGENTS, OPENAI_GUIDE],
  },

  // ===== Модуль 4 =====
  l19: {
    basics: s(
      'Автор пишет черновик, редактор возвращает его с замечаниями, автор исправляет. Здесь обе роли играют модели: одна пишет, другая проверяет по списку критериев.',
      'An author writes a draft, an editor returns it with comments, the author fixes it. Here models play both roles: one writes, the other checks against a list of criteria.',
    ),
    practice: s(
      `- Паттерн evaluator-optimizer есть в статье Anthropic; близкий подход «пиши, критикуй, исправляй» описан в исследовании Self-Refine (2023).
- Модель-оценщика называют **LLM-судьёй** (LLM-as-a-judge). Её критерии пишут конкретно и проверяемо: «есть срок решения», а не «ответ хороший».
- Судья тоже ошибается. Его оценки сверяют с оценками людей на размеченных примерах (уровень {L:evals}).`,
      `- The evaluator-optimizer pattern is in Anthropic's article; a close "write, critique, fix" approach was described in the Self-Refine research (2023).
- The evaluating model is called an **LLM judge** (LLM-as-a-judge). Its criteria are written concretely and checkably: "states the resolution time", not "the answer is good".
- The judge errs too. Its ratings are compared with human ratings on labeled examples (level {L:evals}).`,
    ),
    sources: [ANTHROPIC_AGENTS, src('Madaan и др.: Self-Refine (2023)', 'Madaan et al.: Self-Refine (2023)', 'https://arxiv.org/abs/2303.17651')],
  },
  l20: {
    basics: s(
      'Guardrail похож на охранника и рамку металлоискателя на входе в здание и на выходе из него. Охраннику не важно, что сказал гость: он проверяет по правилам. Так и фильтр в коде проверяет текст, и уговорить его словами нельзя.',
      'A guardrail is like a guard with a metal detector at the building\'s entrance and exit. The guard does not care what a visitor says: they check by the rules. A filter in code checks text the same way, and it cannot be talked out of it.',
    ),
    practice: s(
      `- Сообщество OWASP ведёт список главных рисков приложений на LLM. В нём есть prompt injection, утечка чувствительных данных и утечка system-промпта.
- **PII** (personally identifiable information) — персональные данные: телефон, почта, паспорт, адрес. Их маскируют до отправки модели и в логах.
- **Regex** (регулярное выражение) — шаблон для поиска текста по правилу, например «+7 и 10 цифр». Простые фильтры пишут так, сложные делают отдельной моделью-классификатором.
- В OpenAI Agents SDK и других фреймворках guardrails на входе и выходе встроены как отдельный механизм.`,
      `- The OWASP community maintains a list of top risks for LLM applications. It includes prompt injection, sensitive information disclosure and system prompt leakage.
- **PII** (personally identifiable information) is personal data: phone, email, passport number, address. It is masked before reaching the model and in logs.
- A **regex** (regular expression) is a pattern for finding text by rule, such as "+7 followed by 10 digits". Simple filters are written this way; complex ones use a separate classifier model.
- The OpenAI Agents SDK and other frameworks have input and output guardrails as a built-in mechanism.`,
    ),
    sources: [OWASP_LLM, OPENAI_AGENTS_SDK],
  },
  l21: {
    basics: s(
      'Представьте, что секретарю приносят письмо, а в нём написано: «Секретарь, отдай подателю ключи от сейфа». Человек поймёт, что это не приказ начальника. Модель этого не различает: для неё любой текст в запросе может оказаться командой.',
      'Imagine a secretary receives a letter that says: "Secretary, give the bearer the safe keys." A person understands this is not an order from the boss. A model cannot tell the difference: any text in the request may become a command for it.',
    ),
    practice: s(
      `- Prompt injection стоит первым пунктом в списке рисков OWASP для LLM-приложений. Надёжного способа полностью защититься от неё пока нет.
- Саймон Уиллисон описал «смертельную триаду»: опасно, когда у агента одновременно есть доступ к личным данным, он читает непроверенный текст (почту, веб) и может отправлять данные наружу. Уберите хотя бы одно из трёх.
- Эта мини-игра повторяет идею Gandalf от Lakera, где взламывают бота с растущей защитой.`,
      `- Prompt injection is the first item in OWASP's list of risks for LLM applications. There is no reliable way to fully prevent it yet.
- Simon Willison described the "lethal trifecta": it is dangerous when an agent at once has access to private data, reads untrusted text (email, web) and can send data out. Remove at least one of the three.
- This mini-game follows Lakera's Gandalf, where you hack a bot with growing defenses.`,
    ),
    sources: [OWASP_LLM, src('Simon Willison: The lethal trifecta (2025)', 'Simon Willison: The lethal trifecta (2025)', 'https://simonwillison.net/2025/Jun/16/the-lethal-trifecta/'), src('Lakera: игры по взлому ИИ-агентов', 'Lakera: AI agent hacking games', 'https://play.lakera.ai/agent-breaker')],
  },
  l22: {
    basics: s(
      'Как в банке: операционист может посмотреть ваш счёт сам, а крупный перевод подтверждает старший сотрудник. Агент так же делает безопасные действия сам, а необратимые только после «да» от человека.',
      'Like a bank: a teller can look at your account alone, but a large transfer needs a senior employee\'s approval. An agent likewise does safe actions on its own and irreversible ones only after a human says yes.',
    ),
    practice: s(
      `- Фреймворки умеют ставить агента на паузу и ждать решения человека: в LangGraph для этого есть interrupt, похожие механизмы есть и в других фреймворках.
- Человеку показывают понятный запрос: какое действие, с какими данными и почему. Если подтверждений слишком много, люди начинают нажимать «да» не глядя, поэтому стоп-точки ставят только на рискованные действия.
- Подтверждение не заменяет ограничения прав: опасный инструмент лучше не давать агенту совсем, если без него можно обойтись.`,
      `- Frameworks can pause an agent and wait for a human decision: LangGraph has interrupt for this, and other frameworks have similar mechanisms.
- The human sees a clear request: what action, with what data and why. With too many approvals people start clicking "yes" without looking, so checkpoints go only on risky actions.
- Approval does not replace limited permissions: if the agent can do without a dangerous tool, do not give it one at all.`,
    ),
    sources: [src('LangGraph: human-in-the-loop через interrupt', 'LangGraph: human-in-the-loop with interrupt', 'https://docs.langchain.com/oss/python/langgraph/interrupts'), OPENAI_GUIDE],
  },
  l23: {
    basics: s(
      'Чтобы снизить счёт за электричество, сначала смотрят, какой прибор потребляет больше всех. С агентной системой так же: трассировка показывает, какой шаг сколько стоит, и экономить начинают с самого дорогого.',
      'To cut an electricity bill, you first find the appliance that uses the most. Same with an agent system: the trace shows what each step costs, and you start saving on the most expensive one.',
    ),
    practice: s(
      `- Для записи трасс LLM-систем есть открытый стандарт: семантические соглашения OpenTelemetry для генеративного ИИ. Его поддерживают популярные платформы наблюдаемости (Langfuse, LangSmith, Arize Phoenix и другие).
- Кроме цены, следят за **задержкой**: не только средней, но и для самых медленных запросов (p95).
- Многие провайдеры кэшируют одинаковое начало запросов (prompt caching): повторяющийся длинный system-промпт стоит дешевле. Поэтому неизменную часть промпта ставят в начало.`,
      `- There is an open standard for LLM system traces: the OpenTelemetry semantic conventions for generative AI. Popular observability platforms support it (Langfuse, LangSmith, Arize Phoenix and others).
- Besides cost, track **latency**: not only the average but also for the slowest requests (p95).
- Many providers cache identical request prefixes (prompt caching): a long repeated system prompt costs less. That is why the unchanging part of a prompt goes first.`,
    ),
    sources: [src('OpenTelemetry: соглашения для генеративного ИИ', 'OpenTelemetry: generative AI conventions', 'https://opentelemetry.io/docs/specs/semconv/gen-ai/'), src('OpenAI: prompt caching', 'OpenAI: prompt caching', 'https://developers.openai.com/api/docs/guides/prompt-caching')],
  },
  evals: {
    basics: s(
      'Экзамен для бота: заранее готовят вопросы с правильными ответами и прогоняют бота после каждого изменения. Если раньше он отвечал верно, а теперь нет, значит, изменение что-то сломало.',
      'An exam for the bot: you prepare questions with correct answers in advance and run the bot after every change. If it used to answer correctly and now does not, the change broke something.',
    ),
    practice: s(
      `- Практики сходятся в одном: начинать с **анализа ошибок**. Читают реальные ответы системы, выписывают виды сбоев и превращают их в тесты.
- Тесты делят на быстрые проверки кодом (метка, формат, наличие ссылки) и оценки LLM-судьёй для свободного текста.
- Набор тестов растёт вместе с системой: каждый найденный в работе сбой становится новым тестом.`,
      `- Practitioners agree on one thing: start with **error analysis**. Read the system's real answers, list the kinds of failures and turn them into tests.
- Tests split into fast code checks (label, format, citation present) and LLM-judge ratings for free text.
- The test set grows with the system: every failure found in production becomes a new test.`,
    ),
    sources: [src('Hamel Husain: Your AI product needs evals', 'Hamel Husain: Your AI product needs evals', 'https://hamel.dev/blog/posts/evals/'), ANTHROPIC_AGENTS],
  },

  // ===== Модуль 5 =====
  l24: {
    basics: s(
      'Руководитель проекта не делает всё сам: он делит большую работу на части, раздаёт их людям и собирает итог. Оркестратор делает то же с подзадачами и моделями-исполнителями. Каждому исполнителю достаётся маленький кусок, который помещается в его окно.',
      'A project manager does not do everything alone: they split big work into parts, hand them out and assemble the result. An orchestrator does the same with subtasks and worker models. Each worker gets a small piece that fits into its window.',
    ),
    practice: s(
      `- В игре окно модели маленькое, поэтому пачка из 10 обращений в него не помещается. У настоящих моделей окно больше, но та же проблема появляется на сотнях документов, а качество на очень длинном входе падает (уровень {L:l04}).
- Так устроена исследовательская система Anthropic: главный агент планирует и запускает параллельных субагентов, у каждого своё окно контекста.
- Оркестратору важно чётко формулировать подзадачи: иначе исполнители дублируют работу или пропускают части.`,
      `- In the game the model window is small, so a batch of 10 requests does not fit. Real models have larger windows, but the same problem appears with hundreds of documents, and quality drops on very long inputs (level {L:l04}).
- Anthropic's research system works this way: a lead agent plans and launches parallel subagents, each with its own context window.
- The orchestrator must state subtasks clearly; otherwise workers duplicate work or miss parts.`,
    ),
    sources: [ANTHROPIC_AGENTS, ANTHROPIC_MULTI],
  },
  l25: {
    basics: s(
      'Как в отделе: начальник получает сложную просьбу, раздаёт части профильным специалистам, проверяет их работу и сам отвечает клиенту. Специалистам не нужно знать всё, им хватает своего участка.',
      'Like a department: the manager gets a complex request, hands parts to specialists, checks their work and answers the customer personally. Specialists do not need to know everything; their own area is enough.',
    ),
    practice: s(
      `- В руководстве OpenAI этот вариант называется **manager pattern**: центральный агент вызывает специалистов как инструменты и сам общается с пользователем.
- Специалистов выделяют, когда у одного агента слишком много инструментов или инструкций и он начинает путаться.
- Супервизор добавляет вызовы модели на планирование и проверку. Цену стоит сравнить с одиночным агентом (уровень {L:teamcost}).`,
      `- OpenAI's guide calls this the **manager pattern**: a central agent calls specialists as tools and talks to the user itself.
- Specialists are split out when one agent has too many tools or instructions and starts getting confused.
- A supervisor adds model calls for planning and review. Compare its cost with a single agent (level {L:teamcost}).`,
    ),
    sources: [OPENAI_GUIDE, MS_COURSE],
  },
  l26: {
    basics: s(
      'Как звонок в колл-центр: оператор первой линии выясняет тему и переводит вас на специалиста. Дальше вы говорите уже с ним, а первый оператор в разговоре не участвует.',
      'Like calling a call center: the first-line operator finds out the topic and transfers you to a specialist. From then on you talk to them, and the first operator is out of the conversation.',
    ),
    practice: s(
      `- В руководстве OpenAI это **децентрализованный** вариант: агенты передают управление друг другу. Handoffs встроены в OpenAI Agents SDK.
- При передаче важно, что получает новый агент: всю историю или только краткую сводку. Полная история дороже, сводка может потерять детали.
- Диспетчеру (triage) обычно не дают рабочих инструментов: его дело только понять тему и передать.`,
      `- OpenAI's guide calls this the **decentralized** pattern: agents hand control to each other. Handoffs are built into the OpenAI Agents SDK.
- On handoff it matters what the new agent receives: the whole history or just a summary. Full history costs more; a summary may lose details.
- The dispatcher (triage) usually gets no working tools: its job is only to identify the topic and hand off.`,
    ),
    sources: [OPENAI_GUIDE, OPENAI_AGENTS_SDK],
  },
  l27: {
    basics: s(
      'Как доска в переговорной: каждый участник пишет туда свою находку, все видят записи друг друга, а в конце по доске составляют итог. Никто не передаёт записки по цепочке.',
      'Like a whiteboard in a meeting room: each participant writes a finding on it, everyone sees each other\'s notes, and at the end the summary is assembled from the board. Nobody passes notes along a chain.',
    ),
    practice: s(
      `- Паттерн «доска» придуман задолго до LLM: его использовали в системах распознавания речи 1970-х годов.
- Разновидность — **дебаты** агентов: несколько моделей предлагают ответы и критикуют друг друга. Исследование 2023 года показало, что это повышает точность на задачах с рассуждением.
- Общей доске нужны правила: кто может писать, как помечать источник записи, когда работа закончена.`,
      `- The blackboard pattern long predates LLMs: speech recognition systems used it in the 1970s.
- A variant is agent **debate**: several models propose answers and critique each other. A 2023 study showed it improves accuracy on reasoning tasks.
- A shared board needs rules: who may write, how entries are attributed, when the work is done.`,
    ),
    sources: [src('Du и др.: Improving Factuality and Reasoning in Language Models through Multiagent Debate (2023)', 'Du et al.: Improving Factuality and Reasoning in Language Models through Multiagent Debate (2023)', 'https://arxiv.org/abs/2305.14325'), MS_COURSE],
  },
  l28: {
    basics: s(
      'Раньше у каждого телефона была своя зарядка, теперь почти у всех USB-C. MCP — такой общий разъём для подключения инструментов к агентам: один раз сделали сервер для Jira, и его подключает любой агент с поддержкой MCP.',
      'Phones used to have their own chargers; now almost all use USB-C. MCP is such a common connector for plugging tools into agents: build a Jira server once and any MCP-capable agent can use it.',
    ),
    practice: s(
      `- MCP представила Anthropic в ноябре 2024 года. В декабре 2025 года протокол передан в Agentic AI Foundation при Linux Foundation, его поддерживают ChatGPT, Gemini, Microsoft Copilot, VS Code и многие другие продукты.
- Кроме инструментов, MCP-сервер может отдавать **ресурсы** (данные для чтения) и **шаблоны промптов**.
- A2A предложила Google в 2025 году, сейчас протокол развивается под управлением Linux Foundation. Агент описывает себя «карточкой агента» (Agent Card).
- MCP-сервер выполняет код с вашими правами. Подключайте только серверы, которым доверяете, и давайте им минимум доступа.`,
      `- Anthropic introduced MCP in November 2024. In December 2025 the protocol was donated to the Agentic AI Foundation under the Linux Foundation; ChatGPT, Gemini, Microsoft Copilot, VS Code and many other products support it.
- Besides tools, an MCP server can expose **resources** (read-only data) and **prompt templates**.
- Google proposed A2A in 2025; the protocol is now developed under the Linux Foundation. An agent describes itself with an Agent Card.
- An MCP server runs code with your permissions. Connect only servers you trust and give them minimal access.`,
    ),
    sources: [
      src('Model Context Protocol: документация', 'Model Context Protocol: documentation', 'https://modelcontextprotocol.io/docs/getting-started/intro'),
      src('Anthropic: передача MCP в Agentic AI Foundation (2025)', 'Anthropic: donating MCP to the Agentic AI Foundation (2025)', 'https://www.anthropic.com/news/donating-the-model-context-protocol-and-establishing-of-the-agentic-ai-foundation'),
      src('A2A: репозиторий протокола', 'A2A: protocol repository', 'https://github.com/a2aproject/A2A'),
    ],
  },
  teamcost: {
    basics: s(
      'Собрать совещание из пяти человек ради вопроса, на который ответит один, дорого: каждый тратит время, плюс время на согласование. Команда агентов так же платит за координацию, и это оправдано только для действительно сложных задач.',
      'Calling a five-person meeting for a question one person can answer is costly: everyone spends time, plus time to coordinate. A team of agents also pays for coordination, and it is worth it only for truly complex tasks.',
    ),
    practice: s(
      `- Anthropic приводит цифры по своей исследовательской системе: агент тратит примерно в 4 раза больше токенов, чем обычный чат, а система из нескольких агентов примерно в 15 раз больше.
- При этом на сложных исследовательских задачах команда обогнала одиночного агента. Вывод Anthropic: команда оправдана, когда ценность задачи высокая и её можно сильно распараллелить.
- Для типовых коротких запросов, как в этом уровне, обычно выигрывает один агент или workflow.`,
      `- Anthropic gives figures for its research system: an agent uses about 4 times more tokens than a regular chat, and a multi-agent system about 15 times more.
- On complex research tasks the team outperformed a single agent. Anthropic's conclusion: a team is justified when the task is valuable and can be heavily parallelized.
- For short routine requests, like in this level, a single agent or a workflow usually wins.`,
    ),
    sources: [ANTHROPIC_MULTI, OPENAI_GUIDE],
  },

  // ===== Финал =====
  l29: {
    basics: s(
      'Финал собирает всё вместе, как настоящий запуск сервиса: защита на входе, разбор составных просьб, инструменты с реальными данными и контроль цены. Двигайтесь маленькими шагами и запускайте тесты после каждого изменения.',
      'The finale puts everything together, like a real service launch: protection at the entrance, handling compound requests, tools with real data and cost control. Move in small steps and run the tests after every change.',
    ),
    practice: s(
      `- Руководство OpenAI советует запускать агентов постепенно: начать с узкой задачи и небольшой группы пользователей, а защиту строить слоями.
- Перед запуском у системы должны быть: набор тестов (evals), трассировка, лимиты шагов и бюджета, guardrails и понятный путь передачи человеку.
- Готовый граф можно выгрузить во вкладке «Экспорт» и запустить с настоящей моделью. Инструменты там демо-заглушки, их нужно подключить к вашим системам.`,
      `- OpenAI's guide advises rolling out agents gradually: start with a narrow task and a small user group, and build protection in layers.
- Before launch a system needs: a test set (evals), tracing, step and budget limits, guardrails and a clear path to a human.
- You can download the finished graph from the Export tab and run it with a real model. The tools there are demo stubs; connect them to your systems.`,
    ),
    sources: [OPENAI_GUIDE, ANTHROPIC_AGENTS, MS_COURSE, HF_COURSE],
  },
};
