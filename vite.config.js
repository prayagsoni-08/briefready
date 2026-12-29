import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';
import handler from './api/extract.js';

// Serves /api/extract during `npm run dev` so no Vercel CLI is needed.
const localApi = {
  name: 'local-api',
  configureServer(server) {
    server.middlewares.use('/api/extract', (req, res) => {
      let raw = '';
      req.on('data', (c) => (raw += c));
      req.on('end', () => {
        try { req.body = JSON.parse(raw || '{}'); } catch { req.body = {}; }
        res.status = (code) => ((res.statusCode = code), res);
        res.json = (d) => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(d)); };
        handler(req, res);
      });
    });
  },
};

export default defineConfig(({ mode }) => {
  Object.assign(process.env, loadEnv(mode, process.cwd(), 'GEMINI'));
  return { plugins: [react(), tailwind(), localApi] };
});
