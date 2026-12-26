import { defineConfig, Plugin } from 'vite';
import react from '@vitejs/plugin-react';
// @ts-ignore: fonte de texto com os icones em base64, ver scripts/pwa-icons.mjs
import { PWA_ICON_FILES } from './scripts/pwa-icons.mjs';

function embeddedIconsPlugin(): Plugin {
  const files = PWA_ICON_FILES as Record<string, string>;
  return {
    name: 'selos-embedded-icons',
    generateBundle() {
      for (const [fileName, base64] of Object.entries(files)) {
        this.emitFile({ type: 'asset', fileName, source: Buffer.from(base64, 'base64') });
      }
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = (req.url || '').split('?')[0].replace(/^\//, '');
        const base64 = files[path];
        if (!base64) return next();
        res.setHeader('Content-Type', path.endsWith('.ico') ? 'image/x-icon' : 'image/png');
        res.end(Buffer.from(base64, 'base64'));
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), embeddedIconsPlugin()],
  server: { port: 3000, host: '0.0.0.0' },
});
