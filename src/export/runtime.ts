/** Исходники Python-runtime, вшитые в бандл как строки (общие для обоих вариантов экспорта). */
import common from './runtime/common.py?raw';
import backendOpenai from './runtime/backend_openai.py?raw';
import backendLangchain from './runtime/backend_langchain.py?raw';

export const RUNTIME = { common, backendOpenai, backendLangchain };
