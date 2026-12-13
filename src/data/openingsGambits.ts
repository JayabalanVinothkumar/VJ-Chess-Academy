import type { Opening } from './openingTypes';

// Gambits not already covered inside a parent opening (Evans, King's and Marshall live
// in Italian, King's Gambit and Ruy Lopez; the Gambits tab links to them too).
export const GAMBIT_OPENINGS: Opening[] = [
  {
    id: 'danish', name: 'Danish Gambit', eco: 'C21', side: 'w', group: 'gambit', puzzleTag: 'danish',
    summary: 'Two pawns for two raking bishops aimed at the black king.',
    variations: [
      {
        id: 'danish-main', name: 'Accepted, Schlechter Defence', eco: 'C21', side: 'w', difficulty: 'Intermediate', eloFit: 'Great for 800–1400 blitz', gambit: true,
        idea: 'Sacrifice c- and b-pawns for Bc4 and Bb2 hitting f7 and g7.',
        plans: { white: 'Fast development, Qb3/Bxf7 tactics, attack before Black castles.', black: 'Return material with ...d5 to blunt the bishops and reach a safe endgame.' },
        structure: 'Wide-open board; White development lead.',
        keySquares: ['f7', 'g7', 'd5'],
        line: ['e4|', 'e5|', 'd4|', 'exd4|', 'c3|The Danish.', 'dxc3|', 'Bc4|Second pawn offered.|c4f7', 'cxb2|', 'Bxb2|Two bishops aimed at the king.|b2g7',
          'd5|Return material – the best defence.', 'Bxd5|', 'Nf6|', 'Bxf7+|', 'Kxf7|', 'Qxd8|', 'Bb4+|', 'Qd2|', 'Bxd2+|', 'Nxd2|Material is level; White has a nice endgame.'],
        branches: [
          { name: 'Declined 3...d5', at: 5, weight: 30, moves: ['d5|Declined.', 'exd5|', 'Qxd5|', 'cxd4|', 'Nc6|', 'Nf3|'] },
        ],
        traps: [],
      },
    ],
    modelGames: [],
  },
  {
    id: 'smith-morra', name: 'Smith-Morra Gambit', eco: 'B21', side: 'w', group: 'gambit', puzzleTag: 'smith-morra',
    summary: 'A pawn against the Sicilian for open c- and d-files and quick development.',
    variations: [
      {
        id: 'morra-main', name: 'Accepted, main line', eco: 'B21', side: 'w', difficulty: 'Intermediate', eloFit: 'Great for 900–1600 blitz', gambit: true,
        idea: 'Nxc3, Bc4, O-O, Qe2 and Rd1: pressure on the d6 pawn and the d-file.',
        plans: { white: 'Rd1, Nd5 jumps and e5 breaks.', black: 'Develop carefully and return the pawn with ...e5 or ...d5 when safe.' },
        structure: 'Open c- and d-files; backward d6 pawn.',
        keySquares: ['d5', 'd6', 'e5'],
        line: ['e4|', 'c5|', 'd4|', 'cxd4|', 'c3|The Morra.', 'dxc3|', 'Nxc3|', 'Nc6|', 'Nf3|', 'd6|', 'Bc4|', 'e6|', 'O-O|', 'Nf6|', 'Qe2|', 'Be7|', 'Rd1|Pressure down the d-file.', 'e5|'],
        branches: [
          { name: 'Declined 3...Nf6', at: 5, weight: 25, moves: ['Nf6|', 'e5|', 'Nd5|', 'cxd4|', 'd6|'] },
        ],
        traps: [
          { name: 'Siberian trap (watch out!)', setup: 'e4 c5 d4 cxd4 c3 dxc3 Nxc3 Nc6 Nf3 e6 Bc4 Qc7 O-O Nf6 Qe2 Ng4 h3', solution: 'Nd4', explain: 'A famous Morra pitfall: after ...Ng4, h3?? allows ...Nd4! hitting the queen with ...Qh2# threatened.' },
        ],
      },
    ],
    modelGames: [],
  },
  {
    id: 'benko', name: 'Benko Gambit', eco: 'A57–A59', side: 'b', group: 'gambit', puzzleTag: '',
    summary: 'Black gives a queenside pawn for long-term pressure on the a- and b-files.',
    variations: [
      {
        id: 'benko-main', name: 'Fully Accepted', eco: 'A59', side: 'b', difficulty: 'Intermediate', eloFit: 'Great for 1100–1700 blitz', gambit: true,
        idea: 'Open a- and b-files for the rooks; the g7 bishop adds pressure on the long diagonal.',
        plans: { white: 'Keep the extra pawn, consolidate with Kg2, Re1/e4–e5.', black: '...Qa5, ...Rfb8, ...Nb6 and pressure on a2/b2.' },
        structure: 'Black half-open a- and b-files.',
        keySquares: ['a2', 'b2', 'a5'],
        line: ['d4|', 'Nf6|', 'c4|', 'c5|', 'd5|', 'b5|The Benko.', 'cxb5|', 'a6|', 'bxa6|', 'g6|', 'Nc3|', 'Bxa6|', 'e4|', 'Bxf1|', 'Kxf1|', 'd6|', 'Nf3|', 'Bg7|', 'g3|', 'O-O|', 'Kg2|', 'Nbd7|'],
        branches: [],
        traps: [],
      },
    ],
    modelGames: [],
  },
  {
    id: 'latvian', name: 'Latvian Gambit', eco: 'C40', side: 'b', group: 'gambit', puzzleTag: '',
    summary: '2...f5!? – a very risky counter-gambit. Fun in blitz, but White has good answers.',
    variations: [
      {
        id: 'latvian-main', name: '3.Nxe5 Qf6', eco: 'C40', side: 'b', difficulty: 'Advanced', eloFit: 'Fun for 900–1300 blitz (objectively dubious)', gambit: true,
        idea: 'Black attacks e4 and the e5 knight, hoping for quick tactics.',
        plans: { white: 'd4, Nc4 and Nc3: return to safety with a big lead.', black: 'Open the f-file and use the queen actively.' },
        structure: 'Weakened e8–h5 diagonal for Black.',
        keySquares: ['e4', 'f5', 'h5'],
        line: ['e4|', 'e5|', 'Nf3|', 'f5|The Latvian.', 'Nxe5|', 'Qf6|', 'd4|', 'd6|', 'Nc4|', 'fxe4|', 'Nc3|', 'Qg6|'],
        branches: [],
        traps: [],
      },
    ],
    modelGames: [],
  },
  {
    id: 'bdg', name: 'Blackmar-Diemer Gambit', eco: 'D00', side: 'w', group: 'gambit', puzzleTag: '',
    summary: '1.d4 d5 2.e4: White gives a pawn for an open f-file and attacking chances.',
    variations: [
      {
        id: 'bdg-teichmann', name: 'Teichmann Defence', eco: 'D00', side: 'w', difficulty: 'Intermediate', eloFit: 'Great for 900–1500 blitz', gambit: true,
        idea: 'f3 opens the f-file; the knights and bishops come out fast.',
        plans: { white: 'O-O, Qf3/Qg3 and the half-open f-file.', black: 'Trade attackers with ...Bg4xf3 and stay solid with ...c6/...e6.' },
        structure: 'Half-open f-file for White.',
        keySquares: ['f7', 'f-file', 'e5'],
        line: ['d4|', 'd5|', 'e4|The BDG.', 'dxe4|', 'Nc3|', 'Nf6|', 'f3|', 'exf3|', 'Nxf3|', 'Bg4|The Teichmann.', 'h3|', 'Bxf3|', 'Qxf3|', 'c6|', 'Be3|', 'e6|', 'Bd3|'],
        branches: [],
        traps: [],
      },
    ],
    modelGames: [],
  },
  {
    id: 'englund', name: 'Englund Gambit', eco: 'A40', side: 'b', group: 'gambit', puzzleTag: 'englund',
    summary: '1...e5?! against 1.d4: a trappy blitz weapon.',
    variations: [
      {
        id: 'englund-main', name: 'Main line', eco: 'A40', side: 'b', difficulty: 'Beginner', eloFit: 'Fun for 800–1200 blitz', gambit: true,
        idea: 'Lure White into ...Qb4+ and ...Qxb2 with mating tricks on c1.',
        plans: { white: 'Simple development: Nc3, e3; don\'t fall for Bc3.', black: 'Quick ...Qe7, ...Qb4+ and tricks against b2.' },
        structure: 'Open centre; Black is a pawn down.',
        keySquares: ['b2', 'c1', 'e5'],
        line: ['d4|', 'e5|The Englund.', 'dxe5|', 'Nc6|', 'Nf3|', 'Qe7|Hits e5.', 'Bf4|', 'Qb4+|', 'Bd2|', 'Qxb2|', 'Nc3|The correct defence.', 'Bb4|', 'Rb1|', 'Qa3|'],
        branches: [],
        traps: [
          { name: 'Englund trap', setup: 'd4 e5 dxe5 Nc6 Nf3 Qe7 Bf4 Qb4+ Bd2 Qxb2 Bc3', solution: 'Bb4 Qd2 Bxc3 Qxc3 Qc1#', explain: 'The famous Englund trap: Bc3?? looks natural, but ...Bb4! wins the queen or mates on c1.' },
        ],
      },
    ],
    modelGames: [],
  },
  {
    id: 'fried-liver', name: 'Fried Liver Attack', eco: 'C57', side: 'w', group: 'gambit', puzzleTag: 'fried-liver',
    summary: 'Two Knights with 4.Ng5: attack f7. Learn both the attack and the defence.',
    variations: [
      {
        id: 'fried-liver-attack', name: 'Attack (6.Nxf7)', eco: 'C57', side: 'w', difficulty: 'Beginner', eloFit: 'Great for 800–1300 blitz', gambit: true,
        idea: 'Sacrifice the knight on f7 to drag the king into the open.',
        plans: { white: 'Qf3+, Nc3, d4 and keep checking the exposed king.', black: 'Run to e6/d6, keep the d5 knight defended and counter-sacrifice material.' },
        structure: 'Black king stuck in the centre.',
        keySquares: ['f7', 'd5', 'e6'],
        line: ['e4|', 'e5|', 'Nf3|', 'Nc6|', 'Bc4|', 'Nf6|Two Knights.', 'Ng5|Attack f7.|g5f7', 'd5|', 'exd5|', 'Nxd5|Natural but risky.', 'Nxf7|The Fried Liver.', 'Kxf7|', 'Qf3+|', 'Ke6|Protects d5.', 'Nc3|More pressure on d5.', 'Ncb4|'],
        branches: [],
        traps: [
          { name: 'Fried Liver sacrifice', setup: 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5', solution: 'Nxf7 Kxf7 Qf3+ Ke6 Nc3', explain: 'After 5...Nxd5 the knight sacrifice on f7 drags the king out; Nc3 piles on the pinned d5 knight.' },
        ],
      },
      {
        id: 'fried-liver-defence', name: 'Defence (5...Na5)', eco: 'C58', side: 'b', difficulty: 'Intermediate', eloFit: 'Great for 900–1500 blitz',
        idea: 'Don\'t recapture on d5 with the knight; play 5...Na5 and gain time on the bishop.',
        plans: { white: 'Keep the extra pawn and untangle.', black: 'Rapid development, ...e4 and ...Bd6 for good compensation.' },
        structure: 'Black is a pawn down but much more active.',
        keySquares: ['e4', 'c4', 'f7'],
        line: ['e4|', 'e5|', 'Nf3|', 'Nc6|', 'Bc4|', 'Nf6|', 'Ng5|', 'd5|The best way to defend f7.', 'exd5|', 'Na5|Hit the bishop instead.', 'Bb5+|', 'c6|', 'dxc6|', 'bxc6|', 'Be2|', 'h6|Kick the knight.', 'Nf3|', 'e4|Gain space with tempo.', 'Ne5|', 'Bd6|'],
        branches: [
          { name: 'Traxler 4...Bc5', at: 7, weight: 30, moves: ['Bc5|The Traxler counter-attack.', 'Nxf7|', 'Bxf2+|', 'Kxf2|', 'Nxe4+|'] },
        ],
        traps: [
          { name: 'Traxler counter-blow', setup: 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 Bc5 Nxf7', solution: 'Bxf2+', explain: 'Fight fire with fire: ...Bxf2+ drags the white king out before the fork matters. Objectively risky, but in blitz White must find accurate moves.' },
        ],
      },
    ],
    modelGames: [],
  },
  {
    id: 'stafford', name: 'Stafford Gambit', eco: 'C42', side: 'b', group: 'gambit', puzzleTag: 'stafford',
    summary: 'A trappy Petroff gambit: ...Nc6 and ...dxc6 for open lines and tricks.',
    variations: [
      {
        id: 'stafford-main', name: 'Main line', eco: 'C42', side: 'b', difficulty: 'Beginner', eloFit: 'Fun for 800–1300 blitz', gambit: true,
        idea: 'Give a pawn for fast bishop development and threats on f2.',
        plans: { white: 'Calm moves like d3, Be2, Nc3 and O-O refute it.', black: '...Bc5, ...h5–Ng4 and ...Qd4/...Qh4 tricks.' },
        structure: 'Black pawn down with open lines.',
        keySquares: ['f2', 'g4', 'e4'],
        line: ['e4|', 'e5|', 'Nf3|', 'Nf6|', 'Nxe5|', 'Nc6|The Stafford.', 'Nxc6|', 'dxc6|', 'd3|Calm and correct.', 'Bc5|', 'Be2|', 'h5|Ideas of ...Ng4.'],
        branches: [
          { name: '5.Nc3', at: 8, weight: 35, moves: ['Nc3|', 'Bc5|', 'Bc4|', 'Ng4|', 'O-O|', 'Qh4|', 'h3|'] },
        ],
        traps: [
          { name: 'Stafford Bg5?? trap', setup: 'e4 e5 Nf3 Nf6 Nxe5 Nc6 Nxc6 dxc6 d3 Bc5 Bg5', solution: 'Nxe4 Bxd8 Bxf2+ Ke2 Bg4#', explain: 'Pinning with Bg5 fails: ...Nxe4! gives the queen and mates with ...Bg4#.' },
        ],
      },
    ],
    modelGames: [],
  },
];

/** Variations from other openings that also appear in the Gambits tab. */
export const GAMBIT_LINKS = [
  { opening: 'italian', variation: 'evans-gambit' },
  { opening: 'kings-gambit', variation: 'kga' },
  { opening: 'ruy-lopez', variation: 'marshall' },
  { opening: 'budapest', variation: 'budapest-main' },
  { opening: 'albin', variation: 'albin-main' },
];
