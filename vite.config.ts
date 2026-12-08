import fs from 'node:fs';
import path from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

/** Dev 模式專用插件：允許後台編輯器將專案直接寫入 src/data/starterProject.json */
function saveStarterProjectPlugin(): Plugin {
  return {
    name: 'mm3-save-starter-project',
    configureServer(server) {
      server.middlewares.use('/__dev/save-starter-project', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end('Method Not Allowed');
          return;
        }

        const chunks: Buffer[] = [];
        req.on('data', (chunk: Buffer) => chunks.push(chunk));
        req.on('end', () => {
          try {
            const raw = Buffer.concat(chunks).toString('utf-8');
            const parsed: unknown = JSON.parse(raw);
            const targetPath = path.resolve(
              process.cwd(),
              'src/data/starterProject.json',
            );
            fs.writeFileSync(
              targetPath,
              `${JSON.stringify(parsed, null, 2)}\n`,
              'utf-8',
            );
            res.setHeader('Content-Type', 'application/json');
            res.statusCode = 200;
            res.end(JSON.stringify({ ok: true, path: 'src/data/starterProject.json' }));
          } catch (err) {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                ok: false,
                error: err instanceof Error ? err.message : '寫入失敗',
              }),
            );
          }
        });
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  base: process.env.VITE_BASE_PATH ?? './',
  plugins: [react(), saveStarterProjectPlugin()],
  build: {
    chunkSizeWarningLimit: 700,
    rolldownOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three')) return 'three';
          if (id.includes('node_modules/lucide-react')) return 'icons';
          if (
            id.includes('node_modules/react') ||
            id.includes('node_modules/zustand') ||
            id.includes('node_modules/zod')
          ) {
            return 'vendor';
          }
          return undefined;
        },
      },
    },
  },
});
