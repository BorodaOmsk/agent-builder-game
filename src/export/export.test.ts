/**
 * Проверка экспорта в реальный код: все эталонные графы × 2 варианта × 2 языка комментариев
 * разбираются настоящим Python (ast.parse), а затем запускаются с поддельным провайдером модели.
 * Тесты пропускаются, если Python (или langgraph для второго варианта) не установлен.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve as resolvePath } from 'node:path';
import { describe, expect, it } from 'vitest';
import { LEVELS } from '../levels';
import { resolve } from '../levels/types';
import { EXPORT_TARGETS, exportCode, type ExportTarget } from './index';

function findPython(candidates: string[]): string | null {
  for (const c of candidates) {
    if (c.includes('\\') || c.includes('/') ? !existsSync(c) : false) continue;
    const r = spawnSync(c, ['--version'], { encoding: 'utf8' });
    if (r.status === 0) return c;
  }
  return null;
}

const PYTHON = findPython(['python', 'python3']);
const VENV = resolvePath(process.cwd(), '.venv-export', 'Scripts', 'python.exe');
const VENV_POSIX = resolvePath(process.cwd(), '.venv-export', 'bin', 'python');
const LG_PYTHON = findPython([VENV, VENV_POSIX, 'python', 'python3'].filter(Boolean) as string[]);
const hasLangGraph = !!LG_PYTHON && spawnSync(LG_PYTHON, ['-c', 'import langgraph, langchain_openai'], { encoding: 'utf8' }).status === 0;

const graphLevels = LEVELS.filter((l) => l.kind === 'graph');
const dir = mkdtempSync(join(tmpdir(), 'agent-export-'));
const files: { path: string; target: ExportTarget; id: string }[] = [];

for (const lang of ['ru', 'en'] as const) {
  for (const target of EXPORT_TARGETS) {
    for (const level of graphLevels) {
      const code = exportCode(resolve(level.reference!.graph!, lang), target, lang);
      const path = join(dir, `${level.id}_${target}_${lang}.py`);
      writeFileSync(path, code, 'utf8');
      files.push({ path, target, id: `${level.id}/${target}/${lang}` });
    }
  }
}

describe('экспорт кода', () => {
  it('текст экспорта содержит инструкции и solve()', () => {
    for (const target of EXPORT_TARGETS) {
      const code = exportCode(resolve(graphLevels[0].reference!.graph!, 'en'), target, 'en');
      expect(code).toContain('def solve(input):');
      expect(code).toContain('MODEL_LARGE');
      expect(code).not.toMatch(/gpt-\d|claude-\d/i); // имена моделей только из окружения
    }
  });

  it.skipIf(!PYTHON)('весь сгенерированный код — валидный Python', () => {
    const script = 'import ast, sys\nbad = []\nfor p in sys.argv[1:]:\n    try:\n        ast.parse(open(p, encoding="utf-8").read())\n    except SyntaxError as e:\n        bad.append("%s: %s" % (p, e))\nprint("\\n".join(bad))\n';
    const r = spawnSync(PYTHON!, ['-c', script, ...files.map((f) => f.path)], { encoding: 'utf8' });
    expect(r.stdout.trim()).toBe('');
    expect(r.status).toBe(0);
  }, 90_000);

  /** Поддельные openai и langchain_openai: модель всегда отвечает «OK», сети нет. */
  function writeFakes(): string {
    const fakes = join(dir, 'fakes');
    mkdirSync(fakes, { recursive: true });
    writeFileSync(
      join(fakes, 'openai.py'),
      [
        'class _Obj:',
        '    def __init__(self, **kw):',
        '        self.__dict__.update(kw)',
        'class OpenAI:',
        '    def __init__(self):',
        '        self.chat = _Obj(completions=_Obj(create=self._create))',
        '        self.embeddings = _Obj(create=self._embed)',
        '    def _create(self, **kw):',
        '        return _Obj(choices=[_Obj(message=_Obj(content="OK", tool_calls=None))])',
        '    def _embed(self, model, input):',
        '        return _Obj(data=[_Obj(embedding=[float(len(t) % 7 + 1), 1.0, 0.5]) for t in input])',
        '',
      ].join('\n'),
    );
    writeFileSync(
      join(fakes, 'langchain_openai.py'),
      [
        'from langchain_core.messages import AIMessage',
        'class ChatOpenAI:',
        '    def __init__(self, model, temperature=0):',
        '        pass',
        '    def bind_tools(self, tools):',
        '        return self',
        '    def invoke(self, messages):',
        '        return AIMessage(content="OK")',
        'class OpenAIEmbeddings:',
        '    def __init__(self, model):',
        '        pass',
        '    def embed_documents(self, texts):',
        '        return [[float(len(t) % 7 + 1), 1.0, 0.5] for t in texts]',
        '',
      ].join('\n'),
    );
    writeFileSync(
      join(fakes, 'run_all.py'),
      [
        'import importlib.util, json, os, sys',
        'os.environ.update(MODEL_LARGE="m-large", MODEL_SMALL="m-small", OPENAI_API_KEY="x")',
        'target = sys.argv[1]',
        'report = {}',
        'for path in sys.argv[2:]:',
        '    spec = importlib.util.spec_from_file_location("exported", path)',
        '    mod = importlib.util.module_from_spec(spec)',
        '    try:',
        '        spec.loader.exec_module(mod)',
        '        out = mod.solve("SUP-101: where is my issue? Email me at a@b.ru")',
        '        report[os.path.basename(path)] = out if isinstance(out, str) else "bad type: %r" % (out,)',
        '    except Exception as e:  # noqa',
        '        report[os.path.basename(path)] = "%s: %s" % (type(e).__name__, e)',
        'print(json.dumps(report))',
        '',
      ].join('\n'),
    );
    return fakes;
  }

  function run(python: string, target: ExportTarget) {
    const fakes = writeFakes();
    const list = files.filter((f) => f.target === target && f.id.endsWith('/en'));
    const r = spawnSync(python, [join(fakes, 'run_all.py'), target, ...list.map((f) => f.path)], {
      encoding: 'utf8',
      env: { ...process.env, PYTHONPATH: fakes, PYTHONIOENCODING: 'utf-8' },
      timeout: 120_000,
    });
    expect(r.stderr.split('\n').filter((l) => /Traceback/.test(l))).toEqual([]);
    const report = JSON.parse(r.stdout.trim().split('\n').pop()!) as Record<string, string>;
    return report;
  }

  it.skipIf(!PYTHON)('вариант OpenAI SDK запускается с поддельным провайдером', () => {
    const bad = Object.entries(run(PYTHON!, 'openai')).filter(([, v]) => /^\w+Error|Exception|bad type/.test(v));
    expect(bad).toEqual([]);
  }, 150_000);

  it.skipIf(!hasLangGraph)('вариант LangGraph запускается с поддельным провайдером', () => {
    const bad = Object.entries(run(LG_PYTHON!, 'langgraph')).filter(([, v]) => /^\w+Error|Exception|bad type/.test(v));
    expect(bad).toEqual([]);
  }, 150_000);

  it.skipIf(!hasLangGraph)('LangGraph и OpenAI-вариант дают одинаковый результат на одной и той же поддельной модели', () => {
    const a = run(PYTHON!, 'openai');
    const b = run(LG_PYTHON!, 'langgraph');
    const norm = (r: Record<string, string>) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k.replace(/_(openai|langgraph)_/, '_'), v]));
    expect(norm(b)).toEqual(norm(a));
  }, 300_000);
});

