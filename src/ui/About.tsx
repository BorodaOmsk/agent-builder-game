import { useTranslation } from 'react-i18next';
import { Markdown } from './Markdown';
import { API_DOC } from './apiDoc';
import { AUTHOR_URL } from './author';
import { useProgress } from '../store/progress';

export function About() {
  const { t } = useTranslation();
  const lang = useProgress((s) => s.lang);
  return (
    <div className="page narrow">
      <h1>{t('about.title')}</h1>
      <p>{t('about.text')}</p>
      <section className="author" aria-labelledby="author-title" data-testid="author">
        <h2 id="author-title">{t('author.title')}</h2>
        <p>
          <strong>{t('author.byline')}</strong>{' '}
          <a href={AUTHOR_URL} target="_blank" rel="noopener noreferrer">
            {t('author.github')}
          </a>
        </p>
        <Markdown text={t('author.story')} />
      </section>
      <h2>{t('code.api')}</h2>
      <Markdown text={API_DOC[lang]} />
    </div>
  );
}
