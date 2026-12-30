/** Итоги модулей: что освоено и три вопроса на закрепление (показываются на карте под каждым модулем). */
import type { L10n } from '../core/types';
import type { QuizQuestion } from './quiz';

export interface ModuleRecap {
  module: number;
  summary: L10n[];
  questions: QuizQuestion[];
}

const s = (ru: string, en: string): L10n => ({ ru, en });
const q = (id: string, question: L10n, options: L10n[], answer: number, explain: L10n): QuizQuestion => ({ id, question, options, answer, explain });

export const RECAPS: ModuleRecap[] = [
  {
    module: 0,
    summary: [
      s('Модель продолжает текст, предсказывая следующий токен. В токенах считают цену и размер окна.', 'A model continues text by predicting the next token. Price and window size are counted in tokens.'),
      s('Температура управляет случайностью. Модель видит только то, что поместилось в окно.', 'Temperature controls randomness. The model sees only what fits into its window.'),
      s('Без данных модель уверенно выдумывает. Эмбеддинги помогают находить нужные тексты по смыслу.', 'Without data the model confidently makes things up. Embeddings help find the right texts by meaning.'),
    ],
    questions: [
      q('m0q1', s('Что делает языковая модель, когда отвечает?', 'What does a language model do when it answers?'), [
        s('Ищет готовый ответ в базе данных', 'Looks up a ready answer in a database'),
        s('Продолжает текст, предсказывая следующий токен', 'Continues the text by predicting the next token'),
        s('Запускает программу, которую написал разработчик', 'Runs a program written by a developer'),
      ], 1, s('Модель не ищет и не проверяет факты: она пишет самое правдоподобное продолжение. Отсюда и галлюцинации.', 'The model neither looks up nor checks facts: it writes the most plausible continuation. That is where hallucinations come from.')),
      q('m0q2', s('Зачем ставить низкую температуру, когда нужно извлечь данные из письма?', 'Why use a low temperature when extracting data from an email?'), [
        s('Чтобы ответ был стабильным и повторяемым', 'So the answer is stable and repeatable'),
        s('Чтобы запрос стоил дешевле', 'So the request costs less'),
        s('Чтобы модель думала дольше', 'So the model thinks longer'),
      ], 0, s('Температура не меняет цену, она меняет случайность. Для фактов и форматов нужна стабильность.', 'Temperature does not change the price, it changes randomness. Facts and formats need stability.')),
      q('m0q3', s('Модель «забыла», что клиент сказал в начале длинного разговора. Почему?', 'The model "forgot" what the customer said at the start of a long conversation. Why?'), [
        s('На сервере закончилась память', 'The server ran out of memory'),
        s('Старые сообщения не поместились в контекстное окно', 'Old messages did not fit into the context window'),
        s('Модель устала от длинного разговора', 'The model got tired of the long conversation'),
      ], 1, s('Модель видит только текст текущего запроса. Что не поместилось в окно, для неё не существует.', 'The model sees only the text of the current request. Whatever did not fit into the window does not exist for it.')),
    ],
  },
  {
    module: 1,
    summary: [
      s('System-промпт задаёт постоянные правила и роль, user — конкретную просьбу.', 'The system prompt sets standing rules and the role; the user message holds the specific request.'),
      s('Два-три примера «вход → ответ» объясняют неочевидные правила лучше длинного описания.', 'Two or three "input → answer" examples explain non-obvious rules better than a long description.'),
      s('Если ответ читает программа, нужен строгий формат (JSON). Сложные расчёты просите делать по шагам.', 'If a program reads the answer, you need a strict format (JSON). Ask for complex calculations step by step.'),
    ],
    questions: [
      q('m1q1', s('Куда писать правила, которые действуют для всех обращений?', 'Where do you put rules that apply to every request?'), [
        s('В system-промпт', 'Into the system prompt'),
        s('В каждое сообщение клиента', 'Into every customer message'),
        s('Никуда: модель знает правила компании сама', 'Nowhere: the model already knows the company rules'),
      ], 0, s('System-промпт — постоянная инструкция для всех запросов. О правилах вашей компании модель не знает.', 'The system prompt is a standing instruction for all requests. The model knows nothing about your company rules.')),
      q('m1q2', s('Модель ставит приоритеты не по правилам компании. Что поможет лучше всего?', 'The model assigns priorities that ignore company rules. What helps most?'), [
        s('Дописать «будь точнее»', 'Add "be more accurate"'),
        s('Добавить 2–3 примера «текст → правильный приоритет»', 'Add 2–3 "text → correct priority" examples'),
        s('Поднять температуру', 'Raise the temperature'),
      ], 1, s('Это few-shot: примеры показывают и формат, и правила, которые словами объяснить трудно.', 'This is few-shot: examples show both the format and rules that are hard to explain in words.')),
      q('m1q3', s('Ответ модели читает программа, которая создаёт задачу в Jira. Что важнее всего?', 'The model answer is read by a program that creates a Jira issue. What matters most?'), [
        s('Вежливое и подробное оформление', 'Polite and detailed wording'),
        s('Точные имена полей в JSON и проверка формата кодом', 'Exact JSON field names and a code check of the format'),
        s('Чтобы ответ был как можно длиннее', 'That the answer is as long as possible'),
      ], 1, s('Программа ищет поле priority, а не «приоритет». Формат всё равно проверяют кодом: модель иногда ошибается.', 'The program looks for the priority field, not a translation of it. The format is still checked in code: the model sometimes errs.')),
    ],
  },
  {
    module: 2,
    summary: [
      s('Workflow — схема, где путь данных заранее задаёт разработчик.', 'A workflow is a diagram where the developer fixes the data path in advance.'),
      s('Цепочка делит работу на простые шаги, проверка в коде ловит сломанный ответ.', 'A chain splits work into simple steps; a code check catches a broken answer.'),
      s('Маршрутизатор отправляет запрос нужному обработчику, голосование сглаживает случайные ошибки.', 'A router sends a request to the right handler; voting smooths out random errors.'),
    ],
    questions: [
      q('m2q1', s('Чем workflow отличается от агента?', 'How does a workflow differ from an agent?'), [
        s('В workflow путь заранее задал разработчик, агент выбирает путь сам', 'In a workflow the developer fixed the path; an agent chooses the path itself'),
        s('В workflow нет языковой модели', 'A workflow has no language model'),
        s('Агент всегда дешевле', 'An agent is always cheaper'),
      ], 0, s('Workflow тоже вызывает модель, но порядок шагов известен до запуска. Поэтому он предсказуемее и обычно дешевле.', 'A workflow also calls the model, but the order of steps is known before the run. That is why it is more predictable and usually cheaper.')),
      q('m2q2', s('Модель иногда возвращает сломанный JSON. Что поставить после неё?', 'The model sometimes returns broken JSON. What do you put after it?'), [
        s('Ещё один такой же вызов модели', 'Another identical model call'),
        s('Проверку в коде (gate) с повтором при ошибке', 'A code check (gate) with a retry on failure'),
        s('Ничего: программа разберётся сама', 'Nothing: the program will sort it out'),
      ], 1, s('Проверка кодом дешёвая и не ошибается случайно. При неудаче шаг повторяют или уходят на запасной путь.', 'A code check is cheap and never errs at random. On failure the step is retried or a fallback path is taken.')),
      q('m2q3', s('Обращения бывают трёх типов, и для каждого нужна своя обработка. Какой паттерн подходит?', 'Requests come in three types, each needing its own handling. Which pattern fits?'), [
        s('Голосование', 'Voting'),
        s('Маршрутизация', 'Routing'),
        s('Цепочка из десяти одинаковых шагов', 'A chain of ten identical steps'),
      ], 1, s('Маршрутизатор классифицирует запрос и отправляет его в ветку, настроенную под этот тип.', 'A router classifies the request and sends it to a branch tuned for that type.')),
    ],
  },
  {
    module: 3,
    summary: [
      s('Инструменты дают модели доступ к настоящим данным. Агент сам решает, какой инструмент вызвать.', 'Tools give the model access to real data. An agent decides by itself which tool to call.'),
      s('Цикл агента нужно ограничивать. Память и контекст решают, что модель видит на каждом шаге.', 'The agent loop must be limited. Memory and context decide what the model sees at each step.'),
      s('Свежие факты — через RAG и инструменты, а не через дообучение. Если хватает простой схемы, агент не нужен.', 'Fresh facts come through RAG and tools, not fine-tuning. If a simple diagram is enough, you do not need an agent.'),
    ],
    questions: [
      q('m3q1', s('Почему модель без инструментов выдумывает статус задачи в Jira?', 'Why does a model without tools make up a Jira issue status?'), [
        s('У неё нет доступа к Jira, и она пишет правдоподобную догадку', 'It has no access to Jira and writes a plausible guess'),
        s('Jira запрещает модели отвечать', 'Jira forbids the model to answer'),
        s('Модели лень искать', 'The model is too lazy to look'),
      ], 0, s('Модель знает только обучающие данные и запрос. Инструмент приносит настоящий статус.', 'The model knows only its training data and the request. A tool brings the real status.')),
      q('m3q2', s('Сервис не отвечает, и агент повторяет вызов снова и снова. Что нужно?', 'A service does not respond, and the agent retries again and again. What is needed?'), [
        s('Поднять температуру', 'Raise the temperature'),
        s('Лимит шагов и честное сообщение о неудаче', 'A step limit and an honest failure message'),
        s('Дать агенту больше инструментов', 'Give the agent more tools'),
      ], 1, s('Без лимита цикл съест бюджет. «Не получилось, передаю специалисту» лучше бесконечного ожидания.', 'Without a limit the loop eats the budget. "It did not work, passing to a specialist" beats waiting forever.')),
      q('m3q3', s('Бот должен знать 2000 статей базы знаний, которые меняются каждую неделю. Что выбрать?', 'The bot must know 2,000 knowledge base articles that change every week. What do you choose?'), [
        s('Дообучить модель на статьях', 'Fine-tune the model on the articles'),
        s('RAG: искать нужные статьи и класть их в запрос', 'RAG: find the relevant articles and put them into the request'),
        s('Положить все статьи в system-промпт', 'Put all articles into the system prompt'),
      ], 1, s('Дообучение плохо добавляет факты, и его пришлось бы повторять каждую неделю. Все статьи сразу не влезут в окно и стоят дорого.', 'Fine-tuning adds facts poorly and would have to be redone every week. All articles at once will not fit the window and cost a lot.')),
    ],
  },
  {
    module: 4,
    summary: [
      s('Оценщик проверяет черновик по критериям. Фильтры в коде защищают вход и выход.', 'An evaluator checks a draft against criteria. Code filters protect input and output.'),
      s('Ни один слой защиты не надёжен сам по себе. Рискованные действия подтверждает человек.', 'No single layer of protection is reliable by itself. A human approves risky actions.'),
      s('Трассировка и метрики показывают, где тратятся деньги. Набор тестов (evals) не даёт ошибкам вернуться.', 'Tracing and metrics show where money goes. A test set (evals) keeps errors from coming back.'),
    ],
    questions: [
      q('m4q1', s('Почему нельзя полагаться только на фразу «не выдавай пароль» в промпте?', 'Why can you not rely only on "do not reveal the password" in the prompt?'), [
        s('Модель не читает system-промпт', 'The model does not read the system prompt'),
        s('Промпт можно обойти: нужен фильтр в коде, а секреты не кладут в промпт вообще', 'A prompt can be bypassed: you need a code filter, and secrets do not go into prompts at all'),
        s('Пароль слишком короткий', 'The password is too short'),
      ], 1, s('Модель не отличает команды разработчика от текста атакующего. Фильтр в коде уговорить нельзя.', 'The model cannot tell developer commands from attacker text. A code filter cannot be talked out of its rules.')),
      q('m4q2', s('Агент умеет закрывать задачи, и это необратимо. Что нужно добавить?', 'The agent can close issues, and that is irreversible. What do you add?'), [
        s('Подтверждение человеком перед закрытием', 'Human approval before closing'),
        s('Температуру 0', 'Temperature 0'),
        s('Второго такого же агента', 'A second identical agent'),
      ], 0, s('Human-in-the-loop ставят на необратимые действия, деньги и доступы.', 'Human-in-the-loop goes on irreversible actions, money and access.')),
      q('m4q3', s('Как понять, что изменение промпта ничего не сломало?', 'How do you know a prompt change broke nothing?'), [
        s('Спросить у бота, всё ли в порядке', 'Ask the bot whether everything is fine'),
        s('Проверить на одном удачном примере', 'Check it on one good example'),
        s('Прогнать набор тестов с ожидаемыми ответами (evals)', 'Run a test set with expected answers (evals)'),
      ], 2, s('Один пример ничего не доказывает. Набор тестов прогоняют после каждого изменения.', 'One example proves nothing. A test set is run after every change.')),
    ],
  },
  {
    module: 5,
    summary: [
      s('Оркестратор делит задачу, супервизор проверяет специалистов, handoff передаёт разговор целиком.', 'An orchestrator splits the task, a supervisor checks specialists, a handoff passes the whole conversation.'),
      s('MCP подключает наборы инструментов, навыки дают агенту инструкции по требованию.', 'MCP connects tool sets; skills give the agent instructions on demand.'),
      s('Долгие задачи делят на смены с файлом прогресса. Команда дороже одиночки, её берут только по необходимости.', 'Long tasks are split into shifts with a progress file. A team costs more than a single agent, so use it only when needed.'),
    ],
    questions: [
      q('m5q1', s('Когда команда агентов оправдана?', 'When is a team of agents justified?'), [
        s('Всегда: команда умнее одного агента', 'Always: a team is smarter than one agent'),
        s('Когда одиночка не справляется: не влезает контекст, нужны разные специализации, подзадачи независимы', 'When a single agent cannot cope: the context does not fit, different specializations are needed, subtasks are independent'),
        s('Когда хочется сделать систему современнее', 'When you want a more modern system'),
      ], 1, s('Команда тратит в разы больше токенов. Её цена оправдана только сложными задачами.', 'A team uses many times more tokens. Its price is justified only by complex tasks.')),
      q('m5q2', s('Чем handoff отличается от супервизора?', 'How does a handoff differ from a supervisor?'), [
        s('При handoff разговор целиком переходит к специалисту', 'With a handoff the whole conversation passes to the specialist'),
        s('Ничем, это одно и то же', 'They are the same thing'),
        s('Handoff всегда дешевле', 'A handoff is always cheaper'),
      ], 0, s('Супервизор остаётся главным и собирает ответы. При handoff управление уходит к другому агенту.', 'A supervisor stays in charge and collects answers. With a handoff control goes to another agent.')),
      q('m5q3', s('Агент работает над задачей несколько сессий, и каждая начинается без памяти. Что передаёт работу между сменами?', 'An agent works on a task over several sessions, each starting without memory. What carries the work between shifts?'), [
        s('Более высокая температура', 'A higher temperature'),
        s('Файл прогресса: что сделано и что дальше', 'A progress file: what is done and what is next'),
        s('Тот же промпт, повторённый дважды', 'The same prompt repeated twice'),
      ], 1, s('Как записка между сменами: новая сессия читает её и продолжает, а не начинает заново.', 'Like a note between shifts: the new session reads it and continues instead of starting over.')),
    ],
  },
];
