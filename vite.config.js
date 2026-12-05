import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' — относительные пути: сайт работает на GitHub Pages по любому адресу
// (https://USER.github.io/REPO/) без правки конфига. Роутинг — через #hash.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { target: 'es2019', chunkSizeWarningLimit: 600 },
});
