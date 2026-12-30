/** Уровень «Промпт, RAG или дообучение»: для каждой ситуации выбрать подходящий способ улучшить систему. */
import type { L10n } from '../core/types';
import type { QuizQuestion } from './quiz';

const s = (ru: string, en: string): L10n => ({ ru, en });

export const TUNING_OPTIONS: L10n[] = [
  s('✍️ Улучшить промпт', '✍️ Improve the prompt'),
  s('📚 RAG: находить документы и класть в запрос', '📚 RAG: find documents and put them into the request'),
  s('🛠️ Инструмент: вызвать систему или код', '🛠️ Tool: call a system or code'),
  s('🎓 Дообучение (fine-tuning)', '🎓 Fine-tuning'),
];

const q = (id: string, ru: string, en: string, answer: number, explainRu: string, explainEn: string): QuizQuestion => ({
  id,
  question: s(ru, en),
  options: TUNING_OPTIONS,
  answer,
  explain: s(explainRu, explainEn),
});

export const TUNING_QUESTIONS: QuizQuestion[] = [
  q(
    't1',
    'Бот отвечает слишком длинно и забывает поздороваться.',
    'The bot answers at great length and forgets to greet.',
    0,
    'Это вопрос формы ответа. Начинают с самого дешёвого: роль, правила и пример в промпте.',
    'This is about the shape of the answer. Start with the cheapest fix: role, rules and an example in the prompt.',
  ),
  q(
    't2',
    'Бот должен отвечать по регламентам компании, а их обновляют каждую неделю.',
    'The bot must answer from company policies, which are updated every week.',
    1,
    'Свежие и меняющиеся факты дают через поиск по базе. Дообучение пришлось бы повторять каждую неделю.',
    'Fresh, changing facts come through search over a knowledge base. Fine-tuning would have to be redone every week.',
  ),
  q(
    't3',
    'Клиент спрашивает текущий статус своей задачи в Jira.',
    "A customer asks for their issue's current status in Jira.",
    2,
    'Текущее состояние живёт в системе, его нужно запросить в момент вопроса. Ни промпт, ни обучение его не знают.',
    'The current state lives in the system and must be fetched at question time. Neither the prompt nor training knows it.',
  ),
  q(
    't4',
    'Тысячи однотипных писем в день нужно писать в строгом фирменном стиле. Промпт с примерами стал огромным и дорогим, а стиль всё равно гуляет.',
    'Thousands of similar emails a day must follow a strict house style. The prompt with examples has grown huge and expensive, and the style still drifts.',
    3,
    'Дообучение хорошо закрепляет форму, стиль и поведение на повторяющихся задачах. Его берут, когда промпт уже не справляется.',
    'Fine-tuning is good at locking in form, style and behavior on repetitive tasks. You use it when the prompt can no longer cope.',
  ),
  q(
    't5',
    'Нужно, чтобы бот знал содержание 2000 статей базы знаний.',
    'The bot needs to know the contents of 2,000 knowledge base articles.',
    1,
    'Факты дообучением добавляются плохо, и модель всё равно будет путать детали. Поиск находит нужную статью и даёт ссылку на источник.',
    'Fine-tuning adds facts poorly, and the model would still mix up details. Search finds the right article and gives a source to cite.',
  ),
  q(
    't6',
    'Нужно точно посчитать, сколько рабочих часов осталось до срока SLA.',
    'You need an exact count of working hours left until the SLA deadline.',
    2,
    'Точную арифметику и календарь надёжнее поручить коду. Модель решает, что посчитать, а инструмент считает.',
    'Exact arithmetic and calendars are safer in code. The model decides what to compute, and the tool computes it.',
  ),
];

/** 6 из 6 — 3 звезды, 5 — 2, 4 — 1; меньше — уровень не пройден. */
export function tuningStars(correct: number): number {
  return correct >= 6 ? 3 : correct === 5 ? 2 : correct === 4 ? 1 : 0;
}
