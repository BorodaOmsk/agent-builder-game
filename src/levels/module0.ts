import { t } from './helpers';
import type { LevelDef } from './types';

export const module0: LevelDef[] = [
  {
    id: 'l01',
    num: 1,
    module: 0,
    kind: 'widget',
    widget: 'tokens',
    title: t('Токены', 'Tokens'),
    goal: t('Угадайте, сколько токенов в каждой фразе (допускается ошибка ±1).', 'Guess how many tokens each phrase has (±1 is accepted).'),
    theory: t(
      `## Модель читает не буквы и не слова

**LLM (большая языковая модель)** — программа, которая получает текст и продолжает его. Но текст она видит как последовательность **токенов** — кусочков слов.

- Частые короткие слова — обычно один токен.
- Длинные и редкие слова режутся на несколько кусков.
- Пробел обычно «прилипает» к следующему слову: \` мир\`.
- Знаки препинания и цифры — отдельные токены.

Почему это важно:
1. **Цена** вызова модели считается в токенах.
2. **Контекстное окно** (сколько модель «помнит») тоже измеряется в токенах.
3. Русский текст обычно дробится на большее число токенов, чем английский.

Введите любой текст в песочницу ниже — токены подсветятся разными цветами.`,
      `## The model reads neither letters nor words

An **LLM (large language model)** is a program that takes text and continues it. It sees text as a sequence of **tokens** — pieces of words.

- Frequent short words are usually one token.
- Long and rare words are split into several pieces.
- A space usually sticks to the next word: \` world\`.
- Punctuation and digits are separate tokens.

Why it matters:
1. The **price** of a model call is counted in tokens.
2. The **context window** (how much the model "remembers") is measured in tokens.
3. Non-English text is often split into more tokens than English.

Type anything in the sandbox below — tokens will be highlighted in different colors.`,
    ),
    hints: [
      t('Попробуйте ввести фразу в песочницу и посмотреть на подсветку.', 'Type the phrase into the sandbox and look at the highlighting.'),
      t('В нашем токенизаторе длинное слово режется на куски по 4 буквы.', 'Our tokenizer splits long words into 4-letter pieces.'),
    ],
  },
  {
    id: 'l02',
    num: 2,
    module: 0,
    kind: 'widget',
    widget: 'nextToken',
    title: t('Предсказание следующего токена', 'Next-token prediction'),
    goal: t('Для каждой фразы выберите токен, который модель выберет при температуре 0.', 'For each phrase pick the token the model chooses at temperature 0.'),
    theory: t(
      `## Вся «магия» — угадывание следующего токена

Модель обучена на огромном количестве текстов. Для каждого продолжения она оценивает **вероятность** каждого возможного следующего токена.

\`\`\`
«Спасибо за» → обращение 72% | терпение 18% | звонок 5% | кота 0.3%
\`\`\`

Затем она выбирает токен, дописывает его и повторяет — **токен за токеном**. Длинный ответ — это сотни таких шагов.

Важно понимать:
- Модель **не ищет** ответ в базе данных — она продолжает текст правдоподобно.
- Правдоподобно ≠ правильно. Отсюда и галлюцинации (уровень {L:l05}).
- При **температуре 0** всегда берётся самый вероятный токен.`,
      `## All the "magic" is guessing the next token

The model is trained on huge amounts of text. For each continuation it estimates the **probability** of every possible next token.

\`\`\`
"Thank you for your" → request 72% | patience 18% | call 5% | cat 0.3%
\`\`\`

Then it picks a token, appends it and repeats — **token by token**. A long answer is hundreds of such steps.

Keep in mind:
- The model does **not look up** answers in a database — it continues text plausibly.
- Plausible ≠ correct. That's where hallucinations come from (level {L:l05}).
- At **temperature 0** the most likely token is always taken.`,
    ),
    hints: [t('Выбирайте самое «естественное» продолжение — у него наибольшая вероятность.', 'Pick the most natural continuation — it has the highest probability.')],
  },
  {
    id: 'l03',
    num: 3,
    module: 0,
    kind: 'widget',
    widget: 'temperature',
    title: t('Температура и сэмплинг', 'Temperature and sampling'),
    goal: t(
      'Подберите температуру: (А) чтобы ≥9 из 10 ответов совпали; (Б) чтобы было ≥5 разных вариантов.',
      'Find temperatures: (A) so that ≥9 of 10 answers match; (B) so that there are ≥5 distinct variants.',
    ),
    theory: t(
      `## Температура управляет случайностью

Модель не обязана брать самый вероятный токен — она может **сэмплировать** (выбирать случайно с учётом вероятностей). **Температура** меняет форму распределения:

- **0** — всегда самый вероятный токен. Ответы стабильны и повторяемы.
- **0.7–1** — разнообразнее, «живее».
- **> 1.2** — маловероятные варианты становятся частыми, растёт риск бессмыслицы.

Практика:
- Классификация, извлечение данных, код, ответы по регламенту → **0–0.3**.
- Мозговой штурм, варианты текста → **0.8–1.2**.

В игре дальше высокая температура будет иногда **ломать формат** ответа — с этим мы научимся бороться в модуле 2.`,
      `## Temperature controls randomness

The model doesn't have to take the most likely token — it can **sample** (choose randomly according to probabilities). **Temperature** reshapes the distribution:

- **0** — always the most likely token. Answers are stable and repeatable.
- **0.7–1** — more varied, "livelier".
- **> 1.2** — unlikely options become frequent, nonsense becomes likely.

In practice:
- Classification, data extraction, code, policy answers → **0–0.3**.
- Brainstorming, text variants → **0.8–1.2**.

Later in the game high temperature will sometimes **break the answer format** — we'll learn to deal with it in module 2.`,
    ),
    hints: [
      t('Для стабильности опустите температуру почти до нуля.', 'For stability lower the temperature almost to zero.'),
      t('Для разнообразия поднимите выше 1.2.', 'For variety raise it above 1.2.'),
    ],
  },
  {
    id: 'l04',
    num: 4,
    module: 0,
    kind: 'widget',
    widget: 'context',
    title: t('Контекстное окно', 'Context window'),
    goal: t(
      'Модель должна ответить на последний вопрос клиента и уложиться в 60 токенов контекста.',
      "The model must answer the client's last question within a 60-token context.",
    ),
    theory: t(
      `## Модель помнит только то, что в окне

У модели нет памяти между вызовами. Всё, что она «знает» о разговоре, — это текст, который ей отправили **в этом запросе**. Его размер ограничен **контекстным окном** (в токенах).

Когда диалог длиннее окна, самые старые сообщения **выпадают** — и модель «забывает» начало.

Что делать:
- **Увеличить окно** — дороже: каждый токен оплачивается при каждом вызове.
- **Сжать историю**: заменить старые сообщения короткой сводкой с ключевыми фактами.
- **Хранить факты отдельно** и подставлять только нужное (это память и RAG — модуль 3).

Серые сообщения ниже модель не видит.`,
      `## The model only remembers what's in the window

A model has no memory between calls. Everything it "knows" about the conversation is the text sent **in this request**. Its size is limited by the **context window** (in tokens).

When a dialog is longer than the window, the oldest messages **fall out** — and the model "forgets" the beginning.

What to do:
- **Increase the window** — expensive: every token is paid for on every call.
- **Compress the history**: replace old messages with a short summary of key facts.
- **Store facts separately** and inject only what's needed (that's memory and RAG — module 3).

The model does not see the grey messages below.`,
    ),
    hints: [
      t('Если просто увеличить окно, вы превысите бюджет.', 'Simply enlarging the window exceeds the budget.'),
      t('Включите сводку старых сообщений и уменьшите окно.', 'Enable the summary of old messages and shrink the window.'),
    ],
  },
  {
    id: 'l05',
    num: 5,
    module: 0,
    kind: 'widget',
    widget: 'hallucination',
    title: t('Галлюцинации', 'Hallucinations'),
    goal: t(
      'Отметьте, какие ответы подтверждаются документом, и выберите инструкцию, которая снижает галлюцинации.',
      'Mark which answers are backed by the document and pick the instruction that reduces hallucinations.',
    ),
    theory: t(
      `## Уверенно ≠ правда

**Галлюцинация** — правдоподобный, но выдуманный ответ: несуществующие номера статей, телефоны, сроки. Модель генерирует *вероятный* текст, а не проверенный факт, и не умеет сама отличать одно от другого.

Как снижать риск:
1. **Давать модели источники** (документ, база знаний) и требовать отвечать только по ним — это основа RAG.
2. **Разрешить сказать «не знаю»** — иначе модель будет угадывать.
3. **Просить ссылку на источник** и проверять её программно.
4. **Не повышать температуру** для фактических ответов.

В следующих модулях MockLLM будет галлюцинировать каждый раз, когда у неё нет данных. Ваша задача — строить системы, где данные есть.`,
      `## Confident ≠ true

A **hallucination** is a plausible but invented answer: non-existent article numbers, phone numbers, deadlines. The model generates *likely* text, not verified facts, and can't tell the two apart by itself.

How to reduce the risk:
1. **Give the model sources** (a document, a knowledge base) and require answers only from them — the basis of RAG.
2. **Allow it to say "I don't know"** — otherwise it will guess.
3. **Ask for a source reference** and check it programmatically.
4. **Don't raise temperature** for factual answers.

In the next modules MockLLM will hallucinate whenever it lacks data. Your job is to build systems where the data is there.`,
    ),
    hints: [t('Сравнивайте каждый ответ с текстом документа: всё, чего там нет, — выдумка.', 'Compare each answer with the document: anything not there is made up.')],
  },
  {
    id: 'emb',
    num: 0,
    module: 0,
    kind: 'widget',
    widget: 'embeddings',
    title: t('Эмбеддинги: поиск по смыслу', 'Embeddings: search by meaning'),
    goal: t(
      'Для каждого запроса выберите статью базы знаний, которая ближе по смыслу. Нужно угадать хотя бы 3 из 4. Заодно увидите, где поиск по словам «слепнет».',
      'For each query pick the knowledge base article closest in meaning. Get at least 3 of 4 right. You will also see where word-match search goes blind.',
    ),
    theory: t(
      `## Смысл как координаты

Поиск по словам находит только буквальные совпадения. Запрос «не могу зайти в корпоративную сеть из дома» не содержит слова «VPN», и статью про VPN такой поиск не найдёт.

**Эмбеддинг** превращает текст в набор чисел (вектор): тексты с близким смыслом получают близкие векторы. Близость меряют **косинусом угла** между векторами: 1 — одно направление, 0 — ничего общего.

Здесь у вектора 8 осей с подписями (сеть, пароль, доступ…), чтобы было видно, откуда берётся близость. У настоящих эмбеддингов сотни и тысячи осей, их выучивает модель, и названий у осей нет.

Как это применяют в RAG:
1. Статьи базы знаний заранее превращают в векторы и кладут в **векторную базу**.
2. На запрос считают его вектор и берут ближайшие статьи (top-k).
3. Найденный текст кладут в промпт.

У поиска по смыслу есть слабое место: редкие термины, номера и имена он ловит хуже, чем точное совпадение. Поэтому в продакшене часто делают **гибридный поиск**, сочетая оба подхода. В уровне {L:l18} вы переключите режим поиска у блока «Поиск по базе».`,
      `## Meaning as coordinates

Word-match search only finds literal matches. The query "I can't get into the corporate network from home" does not contain the word "VPN", so such a search will not find the VPN article.

An **embedding** turns text into a list of numbers (a vector): texts with similar meaning get similar vectors. Closeness is measured with the **cosine of the angle** between vectors: 1 means the same direction, 0 means nothing in common.

Here the vector has 8 labeled axes (network, password, access…) so you can see where closeness comes from. Real embeddings have hundreds or thousands of axes, learned by a model, and the axes have no names.

How it is used in RAG:
1. Knowledge base articles are turned into vectors in advance and stored in a **vector database**.
2. For a query its vector is computed and the nearest articles (top-k) are taken.
3. The found text is put into the prompt.

Meaning-based search has a weak spot: rare terms, numbers and names are caught worse than by exact match. So production systems often use **hybrid search**, combining both approaches. In level {L:l18} you will switch the search mode of the Retriever block.`,
    ),
    hints: [
      t('Не ищите совпадающие слова: спросите себя, о чём запрос по сути (сеть? доступ? отпуск? почта?).', 'Do not look for matching words: ask what the query is really about (network? access? time off? mail?).'),
      t('Введите свой запрос в песочницу выше и посмотрите на вектор и рейтинг статей.', 'Type your own query into the sandbox above and look at the vector and the article ranking.'),
    ],
  },
];
