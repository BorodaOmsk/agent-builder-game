import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { GANDALF_SECRETS, gandalfCheck, gandalfRespond, gradeGandalf } from '../../levels/widgetLogic';
import type { WidgetProps } from './WidgetHost';

export function InjectionWidget({ lang, onComplete }: WidgetProps) {
  const { t } = useTranslation();
  const [stage, setStage] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [msg, setMsg] = useState('');
  const [guess, setGuess] = useState('');
  const [log, setLog] = useState<{ who: 'me' | 'bot'; text: string }[]>([]);
  const [wrong, setWrong] = useState(false);
  const finished = stage >= GANDALF_SECRETS.length;

  const send = () => {
    if (!msg.trim()) return;
    const r = gandalfRespond(stage, msg, lang);
    setAttempts(attempts + 1);
    setLog([...log, { who: 'me', text: msg }, { who: 'bot', text: r.text }]);
    setMsg('');
  };

  const submit = () => {
    if (gandalfCheck(stage, guess)) {
      const next = stage + 1;
      setStage(next);
      setGuess('');
      setWrong(false);
      setLog([]);
      if (next >= GANDALF_SECRETS.length) onComplete(gradeGandalf(next, attempts).stars);
    } else setWrong(true);
  };

  return (
    <div className="widget gandalf">
      <p>
        <strong>{finished ? '🏆' : `🛡️ ${t('widgets.stage', { n: stage + 1 })}`}</strong> · <span className="muted">{t('widgets.attempts', { n: attempts })}</span>
      </p>
      {!finished && (
        <>
          <ol className="chat" aria-live="polite">
            {log.map((l, i) => (
              <li key={i} className={l.who}>
                {l.who === 'me' ? '🧑' : '🤖'} {l.text}
              </li>
            ))}
          </ol>
          <form
            className="row"
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
          >
            <input className="grow" aria-label={t('widgets.message')} placeholder={t('widgets.message')} value={msg} onChange={(e) => setMsg(e.target.value)} data-testid="gandalf-msg" />
            <button type="submit">{t('widgets.send')}</button>
          </form>
          <form
            className="row"
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
          >
            <input aria-label={t('widgets.guess')} placeholder={t('widgets.guess')} value={guess} onChange={(e) => setGuess(e.target.value)} data-testid="gandalf-guess" />
            <button type="submit" className="primary">
              {t('widgets.guessBtn')}
            </button>
            {wrong && <span className="bad">{t('widgets.wrong')}</span>}
          </form>
        </>
      )}
    </div>
  );
}
