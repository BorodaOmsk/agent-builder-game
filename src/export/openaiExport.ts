/** Экспорт графа в самостоятельный Python-файл на OpenAI SDK. */
import { generateCode } from '../codegen/codegen';
import type { Lang } from '../core/types';
import type { Graph } from '../engine/types';
import { RUNTIME } from './runtime';

export function exportOpenAI(graph: Graph, ui: Lang = 'ru'): string {
  const ru = ui === 'ru';
  const header = [
    ru ? '# Агентная система, собранная в игре Agent Builder. Один файл, запускается как есть.' : '# An agent system built in the Agent Builder game. A single file, runs as is.',
    '#',
    ru ? '# Установка:   pip install openai' : '# Install:      pip install openai',
    ru ? '# Настройка:   OPENAI_API_KEY, MODEL_LARGE (и по желанию MODEL_SMALL, EMBEDDING_MODEL)' : '# Configure:    OPENAI_API_KEY, MODEL_LARGE (optionally MODEL_SMALL, EMBEDDING_MODEL)',
    ru ? '#              Для совместимых серверов добавьте OPENAI_BASE_URL.' : '#               For compatible servers also set OPENAI_BASE_URL.',
    ru ? '# Запуск:       python agent_system.py "Где задача SUP-101?"' : '# Run:          python agent_system.py "Where is issue SUP-101?"',
    '#',
    ru
      ? '# Инструменты и база знаний ниже — демо-заглушки (см. TODO). Подключите свои системы.'
      : '# The tools and the knowledge base below are demo stubs (see TODO). Connect your own systems.',
    '',
  ].join('\n');
  const solve = generateCode(graph, 'python', ui).split('\n').slice(1).join('\n');
  const main = ['', 'if __name__ == "__main__":', '    question = " ".join(sys.argv[1:]) or input("Question: ")', '    print(solve(question))', ''].join('\n');
  return [header, RUNTIME.backendOpenai.trimEnd(), '', '', RUNTIME.common.trimEnd(), '', '', '# ===== ' + (ru ? 'Ваша система (сгенерировано из графа)' : 'Your system (generated from the graph)') + ' =====', solve.trimEnd(), main].join('\n');
}
