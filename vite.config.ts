import { localOpenRouter } from './server/openrouter';
import fs from 'node:fs';
import path from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const ocrFiles = new Map(
  [
    ['eng.traineddata.gz', '@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz'],
    ['worker.min.js', 'tesseract.js/dist/worker.min.js'],
    ['core.js', 'tesseract.js-core/tesseract-core-lstm.wasm.js'],
    ['pdf.worker.min.js', 'pdfjs-dist/build/pdf.worker.min.js'],
  ].map(([name, source]) => ['/readers/' + name, path.resolve('node_modules', source)]),
);

export default defineConfig({
  server: {
    port: 3000,
    host: '127.0.0.1',
  },
  plugins: [
    localOpenRouter(),
    react(),
    tailwindcss(),
    {
      name: 'local-document-readers',
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          const source = ocrFiles.get(req.url?.split('?')[0] ?? '');
          if (!source) return next();
          res.setHeader(
            'Content-Type',
            source.endsWith('.js') ? 'application/javascript' : 'application/gzip',
          );
          fs.createReadStream(source).on('error', next).pipe(res);
        });
      },
      generateBundle() {
        for (const [url, source] of ocrFiles) {
          this.emitFile({ type: 'asset', fileName: url.slice(1), source: fs.readFileSync(source) });
        }
      },
    },
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
    },
  },
});
