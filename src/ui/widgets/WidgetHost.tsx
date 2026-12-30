import type { Lang } from '../../core/types';
import type { LevelDef } from '../../levels/types';
import { ContextWidget } from './ContextWidget';
import { EmbeddingsWidget } from './EmbeddingsWidget';
import { EvalsWidget } from './EvalsWidget';
import { HallucinationWidget } from './HallucinationWidget';
import { InjectionWidget } from './InjectionWidget';
import { NextTokenWidget } from './NextTokenWidget';
import { TemperatureWidget } from './TemperatureWidget';
import { TokensWidget } from './TokensWidget';

export interface WidgetProps {
  lang: Lang;
  onComplete: (stars: number) => void;
}

export function WidgetHost({ level, lang, onComplete }: { level: LevelDef } & WidgetProps) {
  const props = { lang, onComplete };
  switch (level.widget) {
    case 'tokens':
      return <TokensWidget {...props} />;
    case 'nextToken':
      return <NextTokenWidget {...props} />;
    case 'temperature':
      return <TemperatureWidget {...props} />;
    case 'context':
      return <ContextWidget {...props} />;
    case 'hallucination':
      return <HallucinationWidget {...props} />;
    case 'injection':
      return <InjectionWidget {...props} />;
    case 'embeddings':
      return <EmbeddingsWidget {...props} />;
    case 'evals':
      return <EvalsWidget {...props} />;
    default:
      return null;
  }
}
