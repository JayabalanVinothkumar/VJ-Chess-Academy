import { describe, it, expect } from 'vitest';
import { Chess } from 'chess.js';
import { readFileSync, readdirSync } from 'node:fs';
import { OPENINGS, buildTree, matchOpening, ENDGAME_CONCEPTS } from './openings';
import { parseMove } from './openingTypes';
import { sm2, newCard, eloUpdate } from '../lib/rating';

describe('opening library', () => {
  it('every line, branch, trap and model game is legal', () => {
    for (const o of OPENINGS) {
      for (const v of o.variations) {
        expect(() => buildTree(v)).not.toThrow();
        for (const t of v.traps) {
          const c = new Chess();
          for (const m of [...t.setup.split(' '), ...t.solution.split(' ')]) expect(c.move(m), `${o.id} ${t.name} ${m}`).toBeTruthy();
        }
      }
      for (const g of o.modelGames) {
        const c = new Chess();
        for (const m of g.moves.split(' ')) expect(c.move(m), `${g.id} ${m}`).toBeTruthy();
      }
    }
  });
  it('covers every requested opening', () => {
    const ids = OPENINGS.map((o) => o.id);
    for (const id of ['italian', 'ruy-lopez', 'queens-gambit', 'london', 'scotch', 'vienna', 'kings-gambit', 'catalan', 'english', 'sicilian', 'french', 'caro-kann', 'scandinavian', 'pirc', 'kings-indian', 'nimzo-indian', 'slav', 'semi-slav', 'dutch', 'grunfeld', 'benoni', 'budapest', 'albin', 'danish', 'smith-morra', 'benko', 'latvian', 'bdg', 'englund', 'fried-liver', 'stafford'])
      expect(ids).toContain(id);
  });
  it('names a game by its moves', () => {
    const m = matchOpening(['e4', 'c6', 'd4', 'd5', 'Nc3', 'dxe4', 'Nxe4', 'Bf5', 'Ng3']);
    expect(m?.opening.id).toBe('caro-kann');
  });
  it('endgame FENs are valid', () => {
    for (const e of ENDGAME_CONCEPTS) expect(() => new Chess(e.fen)).not.toThrow();
  });
  it('comments parse', () => {
    expect(parseMove('Nf3|Develop.|g1f3 r:f3e5').arrows).toHaveLength(2);
  });
});

describe('puzzles', () => {
  it('bundled puzzle rows replay legally', () => {
    const dir = 'public/puzzles';
    const files = readdirSync(dir).filter((f) => f.startsWith('chunk-')).slice(0, 3);
    for (const f of files) {
      for (const [id, fen, moves] of JSON.parse(readFileSync(`${dir}/${f}`, 'utf8'))) {
        const c = new Chess(fen);
        for (const u of (moves as string).split(' ')) expect(c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }), `${id}`).toBeTruthy();
      }
    }
  });
});

describe('rating & SM-2', () => {
  it('Elo moves toward the result', () => {
    expect(eloUpdate(1050, 1050, true)).toBe(1066);
    expect(eloUpdate(1050, 1050, false, true)).toBe(1042);
  });
  it('three perfect recalls mark a line learned', () => {
    let c = newCard();
    for (let i = 0; i < 3; i++) c = sm2(c, 5);
    expect(c.learned).toBe(true);
    expect(sm2(c, 1).streak).toBe(0);
  });
});
