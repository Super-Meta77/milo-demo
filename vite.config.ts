import { Readable } from 'node:stream';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

/**
 * Serves POST /api/assist ("Ask Milo") while developing, like the Vercel
 * function in api/assist.ts does once deployed. The key comes from
 * ANTHROPIC_API_KEY (in .env.local or the shell) or an `ant auth login` sign-in.
 */
function assistApi(): Plugin {
  return {
    name: 'milo-assist-api',
    apply: 'serve',
    configureServer(server) {
      const env = loadEnv(server.config.mode, server.config.root, '');
      if (env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_API_KEY) process.env.ANTHROPIC_API_KEY = env.ANTHROPIC_API_KEY;
      server.middlewares.use('/api/assist', async (req, res) => {
        try {
          const chunks: Buffer[] = [];
          for await (const c of req) chunks.push(c as Buffer);
          const abort = new AbortController();
          res.on('close', () => !res.writableFinished && abort.abort());
          const request = new Request(`http://localhost${req.originalUrl ?? '/api/assist'}`, {
            method: req.method,
            headers: { 'content-type': req.headers['content-type'] ?? 'application/json' },
            body: req.method === 'POST' ? Buffer.concat(chunks) : undefined,
            signal: abort.signal,
          });
          const { handleAssist } = await server.ssrLoadModule('/src/support/assistCore.ts');
          const response: Response = await handleAssist(request);
          res.statusCode = response.status;
          response.headers.forEach((v, k) => res.setHeader(k, v));
          if (response.body) Readable.fromWeb(response.body as import('node:stream/web').ReadableStream).pipe(res);
          else res.end();
        } catch (err) {
          server.config.logger.error(`[assist] ${String(err)}`);
          res.statusCode = 500;
          res.setHeader('content-type', 'application/x-ndjson; charset=utf-8');
          res.end(`${JSON.stringify({ type: 'error', code: 'failed' })}\n`);
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [
    assistApi(),
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      includeAssets: ['brand/*.png', 'icons/*.png'],
      manifest: {
        name: 'Milo · Smart kitchen labels',
        short_name: 'Milo',
        description: 'Print a correct prep label in two taps.',
        theme_color: '#0A0C0B',
        background_color: '#0A0C0B',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,woff2}'],
        // The assistant's API is never answered from the offline cache.
        navigateFallbackDenylist: [/^\/api\//],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
      },
    }),
  ],
  server: { host: true },
  build: { chunkSizeWarningLimit: 800 },
});
