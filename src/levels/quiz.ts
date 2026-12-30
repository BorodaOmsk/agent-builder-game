import type { L10n } from '../core/types';

/** Вопрос с одним правильным ответом и объяснением (итоги модулей, уровень «Промпт, RAG или дообучение»). */
export interface QuizQuestion {
  id: string;
  question: L10n;
  options: L10n[];
  /** Индекс правильного варианта. */
  answer: number;
  explain: L10n;
}

export function scoreQuiz(questions: QuizQuestion[], answers: (number | undefined)[]): number {
  return questions.filter((q, i) => answers[i] === q.answer).length;
}
