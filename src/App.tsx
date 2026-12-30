import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { LANGS } from './i18n';
import { LEVELS } from './levels';
import { RECAPS } from './levels/recaps';
import { hrefOf, useRoute } from './router';
import { useProgress } from './store/progress';
import { About } from './ui/About';
import { AUTHOR_URL } from './ui/author';
import { Cheatsheet } from './ui/Cheatsheet';
import { Glossary } from './ui/Glossary';
import { NextSteps } from './ui/NextSteps';
import { LevelView } from './ui/LevelView';
import { MapView } from './ui/MapView';
import { SandboxView } from './ui/SandboxView';

export function App() {
  const { t, i18n } = useTranslation();
  const route = useRoute();
  const lang = useProgress((s) => s.lang);
  const setLang = useProgress((s) => s.setLang);
  const levels = useProgress((s) => s.levels);
  const totalStars = Object.values(levels).reduce((a, l) => a + l.stars, 0);
  const recaps = useProgress((s) => s.recaps);
  const recapsDone = Object.values(recaps ?? {}).filter((n) => n === 3).length;

  useEffect(() => {
    if (i18n.language !== lang) void i18n.changeLanguage(lang);
    document.documentElement.lang = lang;
  }, [lang, i18n]);

  return (
    <div className="app">
      <a className="skip-link" href="#main">
        {t('app.skip')}
      </a>
      <header className="topbar">
        <a className="brand" href={hrefOf({ name: 'map' })}>
          <span aria-hidden>🤖</span> {t('app.title')} <small>{t('app.subtitle')}</small>
        </a>
        <nav className="topnav" aria-label="main">
          <a href={hrefOf({ name: 'map' })} aria-current={route.name === 'map' ? 'page' : undefined}>
            {t('app.map')}
          </a>
          <a href={hrefOf({ name: 'sandbox' })} aria-current={route.name === 'sandbox' ? 'page' : undefined}>
            {t('app.sandbox')}
          </a>
          <a href={hrefOf({ name: 'glossary' })} aria-current={route.name === 'glossary' ? 'page' : undefined}>
            {t('app.glossary')}
          </a>
          <a href={hrefOf({ name: 'cheatsheet' })} aria-current={route.name === 'cheatsheet' ? 'page' : undefined}>
            {t('app.cheatsheet')}
          </a>
          <a href={hrefOf({ name: 'next' })} aria-current={route.name === 'next' ? 'page' : undefined}>
            {t('app.next')}
          </a>
          <a href={hrefOf({ name: 'about' })} aria-current={route.name === 'about' ? 'page' : undefined}>
            {t('app.about')}
          </a>
        </nav>
        <span className="recap-total muted small" title={t('recap.totalTitle')} data-testid="recap-total">
          📌 {recapsDone}/{RECAPS.length}
        </span>
        <span className="star-total" title={t('app.stars')}>
          ★ {totalStars} / {LEVELS.length * 3}
        </span>
        <div className="lang-switch" role="group" aria-label={t('app.lang')}>
          {LANGS.map((l) => (
            <button key={l} type="button" className={l === lang ? 'active' : ''} aria-pressed={l === lang} onClick={() => setLang(l)}>
              {l.toUpperCase()}
            </button>
          ))}
        </div>
      </header>
      <main id="main" tabIndex={-1}>
        {route.name === 'map' && <MapView />}
        {route.name === 'level' && <LevelView key={route.id} id={route.id} />}
        {route.name === 'sandbox' && <SandboxView />}
        {route.name === 'about' && <About />}
        {route.name === 'glossary' && <Glossary />}
        {route.name === 'cheatsheet' && <Cheatsheet />}
        {route.name === 'next' && <NextSteps />}
      </main>
      <footer className="site-footer" data-testid="footer">
        {t('author.footer')} ·{' '}
        <a href={AUTHOR_URL} target="_blank" rel="noopener noreferrer">
          GitHub
        </a>
      </footer>
    </div>
  );
}
