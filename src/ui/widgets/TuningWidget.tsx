import { useTranslation } from 'react-i18next';
import { TUNING_QUESTIONS, tuningStars } from '../../levels/tuningQuiz';
import { Quiz } from '../Quiz';
import type { WidgetProps } from './WidgetHost';

/** «Промпт, RAG или дообучение»: выбор способа улучшения для каждой ситуации. */
export function TuningWidget({ lang, onComplete }: WidgetProps) {
  const { t } = useTranslation();
  return (
    <div className="widget">
      <p className="muted small">{t('tuning.intro')}</p>
      <Quiz
        questions={TUNING_QUESTIONS}
        lang={lang}
        name="tuning"
        onChecked={(n) => {
          const stars = tuningStars(n);
          if (stars) onComplete(stars);
        }}
      />
    </div>
  );
}
