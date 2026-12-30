/** Выгружает Python-код всех эталонных графов в scripts/py/ для проверки синтаксиса: python scripts/check_py.py */
import { mkdirSync, writeFileSync } from 'node:fs';
import { generateCode } from '../src/codegen/codegen';
import { PYTHON_PRELUDE } from '../src/engine/api';
import { LEVELS } from '../src/levels';
import { resolve } from '../src/levels/types';

mkdirSync('scripts/py', { recursive: true });
writeFileSync('scripts/py/_prelude.py', PYTHON_PRELUDE, 'utf8');
for (const l of LEVELS.filter((x) => x.kind === 'graph')) {
  for (const lang of ['ru', 'en'] as const) writeFileSync(`scripts/py/${l.id}_${lang}.py`, generateCode(resolve(l.reference!.graph!, lang), 'python', lang), 'utf8');
}
console.log('ok');
