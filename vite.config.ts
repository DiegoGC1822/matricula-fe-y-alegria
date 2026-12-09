import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { resolve } from 'node:path';
import { createApi } from './server/api';

const database = resolve(process.env.MATRICULA_DATA_FILE || '.matricula/data.json');
const databaseGlob = database.replaceAll('\\', '/');

export default defineConfig({
  base: './',
  build: { outDir: 'dist/client' },
  server: {
    fs: { deny: [
      '.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.matricula/**',
      '**/server/**', '**/.vite-temp/**', databaseGlob, databaseGlob + '.tmp', databaseGlob + '.key',
    ] },
  },
  plugins: [react(), tailwindcss(), {
    name: 'matricula-api',
    configureServer(server) { server.middlewares.use(createApi(database)); },
    configurePreviewServer(server) { server.middlewares.use(createApi(database)); },
  }],
});
