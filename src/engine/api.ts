/**
 * API, доступное коду игрока (JS/TS и Python). Это тонкая обёртка над теми же примитивами,
 * что использует интерпретатор графа, — поэтому граф и код ведут себя одинаково.
 */
import type { Criterion } from '../core/mockllm';
import { runAgent, type AgentCfg } from './agent';
import { emit } from './env';
import { orchestrate, supervise, type WorkerCfg } from './multi';
import * as P from './primitives';
import type { Env } from './types';

export interface GameApi {
  llm(cfg: P.LlmCfg): string;
  tool(name: string, args?: Record<string, string> | string): string;
  retrieve(query: string, k?: number, mode?: P.RetrieveMode): string;
  guard(mode: P.GuardMode, text: string): { ok: boolean; text: string };
  check(kind: P.CheckKind, text: string, arg?: string): boolean;
  route(text: string, cfg: { labels: string[]; model?: 'small' | 'large'; temperature?: number }): string;
  vote(values: string[]): string;
  concat(values: string[]): string;
  board(entries: { name: string; text: string }[]): string;
  evaluate(draft: string, cfg: { criteria: string[] | string; model?: 'small' | 'large' }): { pass: boolean; feedback: string };
  agent(task: string, cfg: AgentCfg): string;
  orchestrate(task: string, cfg: { workers: WorkerCfg[]; model?: 'small' | 'large' }): string;
  supervise(task: string, cfg: { workers: WorkerCfg[]; model?: 'small' | 'large' }): string;
  log(...args: unknown[]): void;
}

export const API_NAMES = ['llm', 'tool', 'retrieve', 'guard', 'check', 'route', 'vote', 'concat', 'board', 'evaluate', 'agent', 'orchestrate', 'supervise', 'log'] as const;

const str = (v: unknown) => (typeof v === 'string' ? v : v === undefined || v === null ? '' : String(v));

export function makeApi(getEnv: () => Env): GameApi {
  return {
    llm: (cfg) => {
      if (!cfg || typeof cfg !== 'object') throw new Error('llm({ prompt, input, system, temperature, model })');
      return P.llm(getEnv(), { ...cfg, prompt: str(cfg.prompt), input: cfg.input === undefined || cfg.input === null ? undefined : str(cfg.input) });
    },
    tool: (name, args) => P.tool(getEnv(), str(name), args ?? ''),
    retrieve: (query, k = 1, mode = 'keyword') => P.retrieve(getEnv(), str(query), Number(k) || 1, mode === 'semantic' ? 'semantic' : 'keyword'),
    guard: (mode, text) => P.guard(getEnv(), mode, str(text)),
    check: (kind, text, arg = '') => P.check(getEnv(), kind, str(text), str(arg)),
    route: (text, cfg) => P.route(getEnv(), { labels: cfg?.labels ?? [], model: cfg?.model, temperature: cfg?.temperature }, str(text)),
    vote: (values) => P.vote(getEnv(), (values ?? []).map(str)),
    concat: (values) => P.concat(getEnv(), (values ?? []).map(str)),
    board: (entries) => P.board(getEnv(), (entries ?? []).map((e) => ({ name: str(e.name), text: str(e.text) }))),
    evaluate: (draft, cfg) => P.evaluate(getEnv(), { criteria: (cfg?.criteria ?? []) as Criterion[] | string, model: cfg?.model }, str(draft)),
    agent: (task, cfg) => runAgent(getEnv(), cfg ?? {}, str(task)).text,
    orchestrate: (task, cfg) => orchestrate(getEnv(), { model: cfg?.model, workers: cfg?.workers ?? [] }, str(task)),
    supervise: (task, cfg) => supervise(getEnv(), { model: cfg?.model, workers: cfg?.workers ?? [] }, str(task)),
    log: (...args) => emit(getEnv(), { kind: 'info', text: `🖨 ${args.map((a) => (typeof a === 'string' ? a : JSON.stringify(a))).join(' ')}` }),
  };
}

/** Мост для Python: вызов по имени с JSON-аргументами (именованными, как в Python). */
export function callByName(api: GameApi, name: string, kw: Record<string, any>): unknown {
  switch (name) {
    case 'llm':
      return api.llm({ prompt: kw.prompt, input: kw.input ?? undefined, system: kw.system, temperature: kw.temperature, model: kw.model });
    case 'tool':
      return api.tool(kw.name, kw.args ?? '');
    case 'retrieve':
      return api.retrieve(kw.query, kw.k, kw.mode);
    case 'guard':
      return api.guard(kw.mode, kw.text);
    case 'check':
      return api.check(kw.kind, kw.text, kw.arg);
    case 'route':
      return api.route(kw.text, { labels: kw.labels, model: kw.model, temperature: kw.temperature });
    case 'vote':
      return api.vote(kw.values);
    case 'concat':
      return api.concat(kw.values);
    case 'board':
      return api.board(kw.entries);
    case 'evaluate':
      return api.evaluate(kw.draft, { criteria: kw.criteria, model: kw.model });
    case 'agent':
      return api.agent(kw.task, kw.cfg);
    case 'orchestrate':
      return api.orchestrate(kw.task, { workers: kw.workers, model: kw.model });
    case 'supervise':
      return api.supervise(kw.task, { workers: kw.workers, model: kw.model });
    case 'log':
      return api.log(...(kw.args ?? []));
    default:
      throw new Error(`Unknown API function: ${name}`);
  }
}

/** Компиляция JS-кода игрока в функцию solve(input). Глобальные объекты браузера затенены. */
export function compileJs(code: string, api: GameApi): (input: string) => string {
  const shadow = ['self', 'globalThis', 'window', 'document', 'fetch', 'XMLHttpRequest', 'WebSocket', 'importScripts', 'postMessage', 'indexedDB', 'caches', 'localStorage', 'Worker'];
  const factory = new Function(
    ...API_NAMES,
    ...shadow,
    `"use strict";\n${code}\n;if (typeof solve !== 'function') throw new Error('Определите функцию solve(input) / Define function solve(input)');\nreturn solve;`,
  );
  const fns = API_NAMES.map((n) => (api as any)[n]);
  return factory(...fns, ...shadow.map(() => undefined)) as (input: string) => string;
}

export const PYTHON_PRELUDE = `
import json as _json
import agent_api as _api

def _c(name, **kw):
    return _json.loads(_api.call(name, _json.dumps(kw, ensure_ascii=False)))

def llm(prompt, input=None, system="", temperature=0.0, model="large"):
    return _c("llm", prompt=prompt, input=input, system=system, temperature=temperature, model=model)

def tool(name, args=None):
    return _c("tool", name=name, args=args if args is not None else "")

def retrieve(query, k=1, mode="keyword"):
    return _c("retrieve", query=query, k=k, mode=mode)

def guard(mode, text):
    return _c("guard", mode=mode, text=text)

def check(kind, text, arg=""):
    return _c("check", kind=kind, text=text, arg=arg)

def route(text, labels, model="large", temperature=0.0):
    return _c("route", text=text, labels=list(labels), model=model, temperature=temperature)

def vote(values):
    return _c("vote", values=list(values))

def concat(values):
    return _c("concat", values=list(values))

def board(entries):
    return _c("board", entries=[e if isinstance(e, dict) else {"name": e[0], "text": e[1]} for e in entries])

def evaluate(draft, criteria, model="large"):
    return _c("evaluate", draft=draft, criteria=criteria, model=model)

def agent(task, **cfg):
    return _c("agent", task=task, cfg=_cfg(cfg))

def orchestrate(task, workers, model="large"):
    return _c("orchestrate", task=task, workers=workers, model=model)

def supervise(task, workers, model="large"):
    return _c("supervise", task=task, workers=workers, model=model)

def _cfg(cfg):
    # Python-стиль (max_steps) → поля конфигурации агента (maxSteps)
    out = dict(cfg)
    if "max_steps" in out:
        out["maxSteps"] = out.pop("max_steps")
    return out

def log(*args):
    _c("log", args=[str(a) for a in args])
`;
