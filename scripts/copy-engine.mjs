// Copies the lite single-threaded Stockfish 17.1 WASM build into public/engine
// so Vite serves it as a static worker (no COOP/COEP headers needed).
import { copyFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
const src = 'node_modules/stockfish/src';
const out = 'public/engine';
if (!existsSync(src)) { console.warn('stockfish package missing – engine features will fall back'); process.exit(0); }
mkdirSync(out, { recursive: true });
for (const f of readdirSync(src)) {
  if (/lite-single.*\.(js|wasm)$/.test(f)) {
    copyFileSync(join(src, f), join(out, f.endsWith('.js') ? 'stockfish.js' : 'stockfish.wasm'));
  }
}
console.log('engine copied to public/engine');
