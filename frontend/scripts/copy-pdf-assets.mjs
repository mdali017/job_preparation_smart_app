// Scanned PDFs need pdf.js's image decoders at a plain URL, so they are copied to public/.
import { cp, mkdir } from 'node:fs/promises';

const target = new URL('../public/pdfjs/', import.meta.url);
await mkdir(target, { recursive: true });
await cp(new URL('../node_modules/pdfjs-dist/wasm/', import.meta.url), target, { recursive: true });
