// Dumps the opening library to JSON for the Python data builder (run with vite-node).
import { writeFileSync } from 'node:fs';
import { WHITE_OPENINGS } from '../src/data/openingsWhite';
import { BLACK_OPENINGS } from '../src/data/openingsBlack';
import { GAMBIT_OPENINGS } from '../src/data/openingsGambits';
import { parseMove } from '../src/data/openingTypes';
const all = [...WHITE_OPENINGS, ...BLACK_OPENINGS, ...GAMBIT_OPENINGS].map((o) => ({
  id: o.id, name: o.name, side: o.side, classics: o.modelGames.length,
  modelGames: o.modelGames.map((g) => ({ id: g.id, moves: g.moves })),
  variations: o.variations.map((v) => ({
    id: v.id, side: v.side,
    line: v.line.map((m) => parseMove(m).san),
    branches: v.branches.map((b) => ({ name: b.name, at: b.at, moves: b.moves.map((m) => parseMove(m).san) })),
    traps: v.traps,
  })),
}));
writeFileSync(process.argv[2] ?? '/tmp/openings.json', JSON.stringify(all));
console.log('dumped', all.length);
