import { useTranslation } from 'react-i18next';
import { analyzePrompt, noticeOf, type NoticeItem } from '../core/features';

/** Панель «что заметила модель»: прозрачно показывает, как MockLLM прочитала промпт. */
export function NoticePanel({ items, compact = false }: { items: NoticeItem[]; compact?: boolean }) {
  const { t } = useTranslation();
  const both = items.some((i) => i.id === 'examples') && items.some((i) => i.id === 'definitions');
  return (
    <div className={`notice ${compact ? 'compact' : ''}`} role="group" aria-label={t('notice.title')} data-testid="notice">
      <strong>🔍 {t('notice.title')}</strong>
      <ul>
        {items.map((it) => {
          const value = it.id === 'task' ? (it.value ? t(`skill.${it.value}`) : '') : (it.value ?? '');
          return (
            <li key={it.id} className={it.ok ? 'ok' : 'warn'}>
              <span aria-hidden>{it.ok ? '✓' : '○'}</span> {t(`notice.${it.id}.${it.ok ? 'ok' : 'no'}`, { v: value })}
            </li>
          );
        })}
      </ul>
      {!compact && both && <p className="muted small">{t('notice.eitherNote')}</p>}
      {!compact && <p className="muted small">{t('notice.hint')}</p>}
    </div>
  );
}

/** Живой разбор промпта в редакторе: пересчитывается при каждой правке. */
export function LiveNotice({ system, prompt, compact }: { system: string; prompt: string; compact?: boolean }) {
  const items = noticeOf(analyzePrompt(system, prompt.split('{{input}}').join('')));
  return <NoticePanel items={items} compact={compact} />;
}
