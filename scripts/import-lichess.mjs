// Import the Lichess puzzle database (CC0) into public/puzzles as chunked JSON.
//
//   1. Download https://database.lichess.org/lichess_db_puzzle.csv.zst
//   2. Decompress:  zstd -d lichess_db_puzzle.csv.zst
//   3. npm run import:lichess -- lichess_db_puzzle.csv [maxPuzzles=50000]
//
// Rows keep Lichess' convention: moves[0] is the opponent's move, the solver plays
// moves[1], [3], ... Opening tags are mapped to the Academy's opening ids.
import { createReadStream, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';

const [file, maxArg] = process.argv.slice(2);
if (!file) { console.error('usage: npm run import:lichess -- <lichess_db_puzzle.csv> [max]'); process.exit(1); }
const MAX = Number(maxArg ?? 50000);
const OUT = 'public/puzzles';

const TAGS = {
  Italian_Game: 'italian', Ruy_Lopez: 'ruy-lopez', Scotch_Game: 'scotch', Vienna_Game: 'vienna', Kings_Gambit: 'kings-gambit',
  Kings_Gambit_Accepted: 'kings-gambit', Kings_Gambit_Declined: 'kings-gambit', Queens_Gambit: 'queens-gambit', Queens_Gambit_Accepted: 'queens-gambit',
  Queens_Gambit_Declined: 'queens-gambit', London_System: 'london', Catalan_Opening: 'catalan', English_Opening: 'english', Sicilian_Defense: 'sicilian',
  French_Defense: 'french', Caro_Kann_Defense: 'caro-kann', Scandinavian_Defense: 'scandinavian', Pirc_Defense: 'pirc', Kings_Indian_Defense: 'kings-indian',
  Nimzo_Indian_Defense: 'nimzo-indian', Slav_Defense: 'slav', Semi_Slav_Defense: 'slav', Dutch_Defense: 'dutch', Grunfeld_Defense: 'grunfeld',
  Benoni_Defense: 'benoni', Modern_Benoni: 'benoni', Indian_Defense: '', Danish_Gambit: 'danish', Englund_Gambit: 'englund', Two_Knights_Defense: 'fried-liver',
  Russian_Game: 'stafford',
};

const rows = [];
let seen = 0;
const rl = createInterface({ input: createReadStream(file) });
for await (const line of rl) {
  if (!line || line.startsWith('PuzzleId')) continue;
  const [id, fen, moves, rating, , popularity, , themes, , openingTags = ''] = line.split(',');
  if (+popularity < 50 || +rating < 400 || +rating > 2400) continue;
  seen++;
  const tag = openingTags.split(' ').map((t) => TAGS[t]).find(Boolean) ?? '';
  const row = [id, fen, moves, +rating, themes, tag];
  // reservoir sampling keeps a uniform sample of MAX puzzles
  if (rows.length < MAX) rows.push(row);
  else { const j = Math.floor(Math.random() * seen); if (j < MAX) rows[j] = row; }
}

mkdirSync(OUT, { recursive: true });
for (const f of readdirSync(OUT)) if (f.startsWith('chunk-')) rmSync(`${OUT}/${f}`);
rows.sort(() => Math.random() - 0.5);
const size = 250, chunks = [];
for (let i = 0; i < rows.length; i += size) {
  const name = `chunk-${String(chunks.length).padStart(3, '0')}.json`;
  writeFileSync(`${OUT}/${name}`, JSON.stringify(rows.slice(i, i + size)));
  chunks.push({ file: name, count: Math.min(size, rows.length - i) });
}
writeFileSync(`${OUT}/index.json`, JSON.stringify({ source: 'Lichess puzzle database (CC0)', total: rows.length, chunks }));
console.log(`wrote ${rows.length} puzzles in ${chunks.length} chunks`);
