import type { Worker } from 'tesseract.js';
import type { CaseFile } from '../types';

export async function extract(
  file: File,
  progress: (s: string) => void,
  signal: AbortSignal,
): Promise<CaseFile> {
  let worker: Worker | undefined;
  const stop = () => {
    void worker?.terminate();
  };
  signal.addEventListener('abort', stop);
  const warnings: string[] = [];
  async function readImage(image: File | HTMLCanvasElement, page: number) {
    progress('Reading image on page ' + page + '…');
    if (!worker) {
      const { createWorker } = await import('tesseract.js');
      worker = await createWorker('eng', 1, {
        workerPath: '/readers/worker.min.js',
        corePath: '/readers/core.js',
        langPath: '/readers',
        workerBlobURL: false,
      });
    }
    signal.throwIfAborted();
    const { data } = await worker.recognize(image);
    warnings.push('Page ' + page + (data.confidence < 75 ? ' • low confidence OCR' : ' • OCR'));
    return data.text.trim();
  }
  let content = '';
  let type = 'Text File';
  try {
    if (/\.pdf$/i.test(file.name)) {
      type = 'PDF Evidence';
      const pdfjs = await import('pdfjs-dist');
      pdfjs.GlobalWorkerOptions.workerSrc = '/readers/pdf.worker.min.js';
      const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false })
        .promise;
      const pages: string[] = [];
      try {
        for (let n = 1; n <= pdf.numPages; n++) {
          signal.throwIfAborted();
          progress('Reading page ' + n + ' of ' + pdf.numPages);
          const page = await pdf.getPage(n);
          const raw = await page.getTextContent();
          let text = raw.items
            .map((item) => ('str' in item ? item.str : ''))
            .join(' ')
            .trim();
          if (text.replace(/\s/g, '').length < 40) {
            const canvas = document.createElement('canvas');
            const unit = page.getViewport({ scale: 1 });
            const viewport = page.getViewport({
              scale: Math.min(2.5, 2500 / Math.max(unit.height, unit.width)),
            });
            canvas.width = viewport.width;
            canvas.height = viewport.height;
            await page.render({ canvasContext: canvas.getContext('2d')!, viewport }).promise;
            const scanned = await readImage(canvas, n);
            if (scanned.length > text.length) text = scanned;
            canvas.width = canvas.height = 0;
          }
          page.cleanup();
          if (!/[\p{L}\p{N}]/u.test(text)) warnings.push('Unreadable page ' + n);
          pages.push(text);
        }
      } finally {
        await pdf.destroy();
      }
      if (pages.some((p) => /[\p{L}\p{N}]/u.test(p)))
        content = pages.map((p, i) => '--- Page ' + (i + 1) + ' ---\n' + p).join('\n\n');
    } else if (/\.(png|jpe?g|webp)$/i.test(file.name)) {
      type = 'Image evidence';
      content = await readImage(file, 1);
    } else if (/\.docx$/i.test(file.name)) {
      const mammoth = await import('mammoth');
      const result = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
      content = result.value.trim();
      type = 'Word Document';
      if (result.messages.length) warnings.push('Word reported extraction warnings');
    } else if (/\.(txt|md|json|csv)$/i.test(file.name)) content = (await file.text()).trim();
    else throw new Error('Unsupported document format.');
    signal.throwIfAborted();
    if (!/[\p{L}\p{N}]/u.test(content)) throw new Error('No readable text. Please upload a clearer copy.');
    return {
      id: crypto.randomUUID(),
      name: file.name,
      content,
      dateAdded: Date.now(),
      type,
      origin: 'upload',
      warning: warnings.length ? 'Check text against original. ' + warnings.join(', ') : undefined,
    };
  } finally {
    signal.removeEventListener('abort', stop);
    stop();
  }
}
