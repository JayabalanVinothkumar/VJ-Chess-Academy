import { Chess } from 'chess.js';
import { WHITE_OPENINGS } from './openingsWhite';
import { BLACK_OPENINGS } from './openingsBlack';
import { GAMBIT_OPENINGS, GAMBIT_LINKS } from './openingsGambits';
import illustrative from './illustrative.json';
import { parseMove, type Opening, type Variation, type ModelGame, type ParsedMove } from './openingTypes';

export * from './openingTypes';
export { GAMBIT_LINKS };

// Engine-played illustrative games (scripts/build-data.py) fill openings that have no
// bundled classic game. They are clearly labelled in the UI.
const extra = illustrative as unknown as Record<string, ModelGame[]>;
export const OPENINGS: Opening[] = [...WHITE_OPENINGS, ...BLACK_OPENINGS, ...GAMBIT_OPENINGS].map((o) => ({
  ...o,
  modelGames: [...o.modelGames, ...(extra[o.id] ?? [])].slice(0, 3),
}));

export function findVariation(openingId: string, variationId: string) {
  const o = OPENINGS.find((x) => x.id === openingId);
  const v = o?.variations.find((x) => x.id === variationId);
  return o && v ? { opening: o, variation: v } : null;
}

export function allVariations() {
  return OPENINGS.flatMap((o) => o.variations.map((v) => ({ opening: o, variation: v })));
}

/** A node in the move tree: children[0] is the main line. */
export interface TreeNode extends ParsedMove {
  fen: string;
  ply: number;
  uci: string;
  children: TreeNode[];
  branchName?: string;
  weight: number;
}

export function buildTree(v: Variation): TreeNode {
  const root: TreeNode = { san: '', arrows: [], fen: new Chess().fen(), ply: 0, uci: '', children: [], weight: 1 };
  const append = (start: TreeNode, moves: string[], branchName?: string, weight = 60) => {
    let node = start;
    const chess = new Chess(start.fen);
    moves.forEach((raw, i) => {
      const pm = parseMove(raw);
      const mv = chess.move(pm.san);
      const existing = node.children.find((c) => c.san === mv.san);
      if (existing) { node = existing; return; }
      const child: TreeNode = { ...pm, san: mv.san, fen: chess.fen(), ply: node.ply + 1, uci: mv.from + mv.to + (mv.promotion ?? ''), children: [], weight, branchName: i === 0 ? branchName : undefined };
      node.children.push(child);
      node = child;
    });
  };
  append(root, v.line, undefined, v.mainWeight ?? 60);
  for (const b of v.branches) {
    let node = root;
    for (let i = 0; i < b.at; i++) node = node.children[0];
    append(node, b.moves, b.name, b.weight ?? 30);
  }
  return root;
}

/** Longest-prefix match of a SAN sequence against every variation line, for naming games. */
export function matchOpening(sans: string[]) {
  let best: { opening: Opening; variation: Variation; depth: number } | null = null;
  for (const { opening, variation } of allVariations()) {
    const lines = [variation.line, ...variation.branches.map((b) => [...variation.line.slice(0, b.at), ...b.moves])];
    for (const line of lines) {
      let d = 0;
      while (d < line.length && d < sans.length && parseMove(line[d]).san === sans[d]) d++;
      if (d >= 4 && (!best || d > best.depth)) best = { opening, variation, depth: d };
    }
  }
  return best;
}

export const ENDGAME_CONCEPTS = [
  { id: 'opposition', name: 'The opposition', fen: '8/8/8/3k4/8/3K4/3P4/8 w - - 0 1', text: 'Kings face each other with one square between. The side NOT to move has the opposition. In K+P vs K, getting the opposition in front of your pawn decides whether it promotes.' },
  { id: 'square', name: 'Rule of the square', fen: '8/8/4k3/8/P7/8/8/6K1 b - - 0 1', text: 'Draw a square from the pawn to its promotion rank. If the defending king can step into that square, it catches the pawn – no calculation needed.' },
  { id: 'lucena', name: 'Lucena position', fen: '1K1k4/1P6/8/8/8/8/r7/2R5 w - - 0 1', text: 'Rook endgame win: build a bridge. Rook to the 4th rank, walk the king out, and block checks with the rook.' },
  { id: 'philidor', name: 'Philidor position', fen: '4k3/8/r7/3PK3/8/8/8/7R b - - 0 1', text: 'Rook endgame draw: keep your rook on your third rank (the 6th here) so the king can\'t advance; once the pawn moves up, drop the rook back and check from behind.' },
  { id: 'key-squares', name: 'Key squares', fen: '8/8/8/8/3k4/8/3P4/3K4 w - - 0 1', text: 'For a pawn on the 2nd–4th rank, the key squares are two ranks in front of it. If your king reaches one, the pawn queens.' },
  { id: 'wrong-bishop', name: 'Wrong-coloured bishop', fen: '7k/8/7P/8/8/3B4/8/6K1 w - - 0 1', text: 'Bishop + rook pawn is a draw if the bishop doesn\'t control the promotion square and the defending king reaches the corner.' },
  { id: 'rook-behind', name: 'Rooks behind passed pawns', fen: '8/5k2/8/P7/8/8/8/R5K1 w - - 0 1', text: 'Tarrasch\'s rule: put rooks behind passed pawns – yours to push them, the opponent\'s to stop them.' },
  { id: 'qvp', name: 'Queen vs pawn on the 7th', fen: '8/8/8/8/8/1Q6/2p5/2k1K3 w - - 0 1', text: 'Against a centre or knight pawn, check and pin to force the king in front of the pawn, then bring your king one step closer.' },
];
