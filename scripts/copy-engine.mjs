// Copies the lite single-threaded Stockfish 17.1 WASM build into public/engine
// so Vite serves it as a static worker (no COOP/COEP headers needed).
import { copyFileSync, mkdirSync, existsSync, readdirSync, writeFileSync } from 'node:fs';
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
// Stockfish is GPL-3.0. Ship its licence text, authors list and a source pointer
// next to the engine files so the notice travels with every deployed copy.
const pkg = 'node_modules/stockfish';
for (const [from, to] of [['Copying.txt', 'COPYING.txt'], ['AUTHORS', 'AUTHORS.txt']]) {
  if (existsSync(join(pkg, from))) copyFileSync(join(pkg, from), join(out, to));
}
writeFileSync(join(out, 'NOTICE.txt'),
`Stockfish chess engine (WebAssembly build) - GNU General Public License v3.0

The files stockfish.js and stockfish.wasm in this folder are the unmodified
"lite single-threaded" build from the npm package "stockfish" 17.1
(https://www.npmjs.com/package/stockfish), a port by Nathan Rugg
(https://github.com/nmrugg/stockfish.js) of Stockfish
(https://github.com/official-stockfish/Stockfish).

They are licensed under the GPL-3.0; the licence text is in COPYING.txt and the
Stockfish authors are listed in AUTHORS.txt. Source code: the two repositories
above. The rest of this app is a separate program that talks to the engine
only through a Web Worker message channel.
`);
console.log('engine copied to public/engine');
