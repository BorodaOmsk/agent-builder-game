import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// base './' — относительные пути к ассетам: сборка работает на любом подпути
// GitHub Pages (https://<user>.github.io/<repo>/) и при открытии через `vite preview`.
// При необходимости путь можно задать явно переменной окружения BASE_PATH.
export default defineConfig({
  base: process.env.BASE_PATH ?? './',
  plugins: [react()],
  worker: {
    format: 'es',
  },
  build: {
    chunkSizeWarningLimit: 900,
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
