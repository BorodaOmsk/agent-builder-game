import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { tr, type Lang } from '../core/types';
import { fillRefs } from '../levels';
import { scoreQuiz, type QuizQuestion } from '../levels/quiz';

interface Props {
  questions: QuizQuestion[];
  lang: Lang;
  /** Префикс для data-testid и имён радиокнопок (на странице может быть несколько тестов). */
  name: string;
  onChecked?: (correct: number) => void;
}

/** Тест с одним правильным ответом на вопрос; после проверки показывает объяснения. */
export function Quiz({ questions, lang, name, onChecked }: Props) {
  const { t } = useTranslation();
  const [answers, setAnswers] = useState<(number | undefined)[]>(questions.map(() => undefined));
  const [checked, setChecked] = useState(false);
  const correct = scoreQuiz(questions, answers);

  const check = () => {
    setChecked(true);
    onChecked?.(correct);
  };

  return (
    <div className="quiz-block" data-testid={`${name}-quiz`}>
      <ol className="quiz">
        {questions.map((q, i) => {
          const state = checked ? (answers[i] === q.answer ? 'ok' : 'bad') : '';
          return (
            <li key={q.id} className={state}>
              <p>
                <strong>{fillRefs(tr(q.question, lang))}</strong>
              </p>
              {q.options.map((o, j) => (
                <label key={j} className={`choice ${checked && j === q.answer ? 'ok' : ''}`}>
                  <input
                    type="radio"
                    name={`${name}-${q.id}`}
                    checked={answers[i] === j}
                    onChange={() => {
                      setAnswers(answers.map((a, k) => (k === i ? j : a)));
                      setChecked(false);
                    }}
                    data-testid={`${name}-${q.id}-${j}`}
                  />{' '}
                  {fillRefs(tr(o, lang))}
                </label>
              ))}
              {checked && <p className="muted small">{fillRefs(tr(q.explain, lang))}</p>}
            </li>
          );
        })}
      </ol>
      <button type="button" className="primary" onClick={check} disabled={answers.some((a) => a === undefined)} data-testid={`${name}-check`}>
        {t('widgets.check')}
      </button>
      {checked && (
        <p className="small" role="status" data-testid={`${name}-score`}>
          {t('quiz.score', { n: correct, total: questions.length })}
        </p>
      )}
    </div>
  );
}
