import type { Opening } from './openingTypes';

// Black repertoire against 1.e4 and 1.d4.
export const BLACK_OPENINGS: Opening[] = [
  {
    id: 'sicilian', name: 'Sicilian Defence', eco: 'B20–B99', side: 'b', group: 'vsE4', puzzleTag: 'sicilian',
    summary: 'Answer 1.e4 with 1...c5: an unbalanced fight where Black gets the half-open c-file.',
    variations: [
      {
        id: 'najdorf', name: 'Najdorf', eco: 'B90–B99', side: 'b', difficulty: 'Advanced', eloFit: 'Best for 1400+ players',
        idea: '5...a6 keeps every option: ...e5 or ...e6, and ...b5 queenside expansion.',
        plans: {
          white: 'English Attack: Be3, f3, Qd2, O-O-O and a g4–g5 pawn storm.',
          black: 'Take d5 control with ...e5/...Be6, then race with ...b5–b4 and the c-file.',
        },
        structure: 'After ...e5: a backward d6 pawn but strong control of d5 and the dark squares.',
        keySquares: ['d5', 'b4', 'c4'],
        line: [
          'e4|', 'c5|The Sicilian.', 'Nf3|', 'd6|', 'd4|', 'cxd4|Trade a wing pawn for a centre pawn.',
          'Nxd4|', 'Nf6|Hits e4 with tempo.', 'Nc3|', 'a6|The Najdorf: controls b5 and prepares ...e5.',
          'Be3|The English Attack.', 'e5|Kick the knight and claim d4.',
          'Nb3|', 'Be6|Control d5.', 'f3|', 'Be7|', 'Qd2|', 'O-O|', 'O-O-O|Opposite castling: a pawn race.',
          'Nbd7|Heading to b6 or c5 only later; first ...b5.', 'g4|', 'b5|Black\'s storm starts.',
        ],
        branches: [
          { name: '6.Bg5', at: 10, weight: 30, moves: ['Bg5|', 'e6|', 'f4|', 'Be7|', 'Qf3|', 'Qc7|', 'O-O-O|', 'Nbd7|'] },
          { name: '6.Be2 (Opočenský)', at: 10, weight: 25, moves: ['Be2|', 'e5|', 'Nb3|', 'Be7|', 'O-O|', 'O-O|'] },
        ],
        traps: [],
      },
      {
        id: 'dragon', name: 'Dragon', eco: 'B70–B79', side: 'b', difficulty: 'Advanced', eloFit: 'Great for 1200–1800 blitz',
        idea: 'Fianchetto on g7: the Dragon bishop fires down the long diagonal at White\'s queenside.',
        plans: {
          white: 'Yugoslav Attack: Be3, f3, Qd2, Bc4, O-O-O, then h4–h5 to open the h-file.',
          black: 'Rc8, ...Ne5–c4, exchange sacrifices on c3 and ...h5 to slow the storm.',
        },
        structure: 'Half-open c-file for Black; g7 bishop against a White king on c1.',
        keySquares: ['c4', 'c3', 'h5', 'd5'],
        line: [
          'e4|', 'c5|', 'Nf3|', 'd6|', 'd4|', 'cxd4|', 'Nxd4|', 'Nf6|', 'Nc3|',
          'g6|The Dragon.', 'Be3|', 'Bg7|The Dragon bishop.|g7b2',
          'f3|Yugoslav Attack: stop ...Ng4.', 'O-O|', 'Qd2|', 'Nc6|', 'Bc4|Pins down d5 and f7.',
          'Bd7|', 'O-O-O|', 'Rc8|The c-file is Black\'s highway.', 'Bb3|', 'Ne5|Heading for c4.|e5c4', 'h4|', 'h5|The Soltis: stop h4–h5.',
        ],
        branches: [
          { name: '9.O-O-O', at: 16, weight: 30, moves: ['O-O-O|', 'd5|The thematic break.', 'exd5|', 'Nxd5|', 'Nxc6|', 'bxc6|', 'Bd4|'] },
          { name: 'Classical 6.Be2', at: 10, weight: 25, moves: ['Be2|', 'Bg7|', 'O-O|', 'O-O|', 'Be3|', 'Nc6|', 'Nb3|'] },
        ],
        traps: [],
      },
      {
        id: 'classical-sicilian', name: 'Classical (Richter-Rauzer)', eco: 'B56–B69', side: 'b', difficulty: 'Intermediate', eloFit: 'Great for 1100–1700 blitz',
        idea: 'Natural development with ...Nc6 and ...d6, keeping the structure flexible.',
        plans: {
          white: 'Bg5, Qd2 and O-O-O, then f4 and e5 or a kingside storm.',
          black: 'Queenside play with ...a6, ...b5 and ...Bd7, keeping the king flexible.',
        },
        structure: 'Scheveningen-style small centre e6/d6.',
        keySquares: ['d5', 'b5', 'e5'],
        line: [
          'e4|', 'c5|', 'Nf3|', 'd6|', 'd4|', 'cxd4|', 'Nxd4|', 'Nf6|', 'Nc3|',
          'Nc6|The Classical.', 'Bg5|Richter-Rauzer: pin the knight.', 'e6|', 'Qd2|', 'a6|',
          'O-O-O|', 'Bd7|', 'f4|', 'Be7|', 'Nf3|', 'b5|Queenside counterplay.',
        ],
        branches: [
          { name: '6.Bc4 Sozin', at: 10, weight: 30, moves: ['Bc4|', 'Qb6|Hits d4 and b2.', 'Nb3|', 'e6|', 'O-O|', 'Be7|'] },
        ],
        traps: [],
      },
      {
        id: 'sveshnikov', name: 'Sveshnikov', eco: 'B33', side: 'b', difficulty: 'Advanced', eloFit: 'Best for 1400+ players',
        idea: '...e5 hits the knight early; Black accepts a d5 hole for activity and the bishop pair.',
        plans: {
          white: 'Fight for d5 with Nd5, c3 and Nc2–e3; the a3 knight returns via c2.',
          black: 'Play ...f5 to open lines, ...Bg7 and kingside activity with the bishop pair.',
        },
        structure: 'Black doubled f-pawns after Bxf6, but a mobile centre and two bishops.',
        keySquares: ['d5', 'f5', 'b5'],
        line: [
          'e4|', 'c5|', 'Nf3|', 'Nc6|', 'd4|', 'cxd4|', 'Nxd4|', 'Nf6|', 'Nc3|',
          'e5|The Sveshnikov.', 'Ndb5|Heading for d6 and d5.', 'd6|Stops Nd6+.',
          'Bg5|', 'a6|', 'Na3|', 'b5|Shut the a3 knight out.',
          'Bxf6|', 'gxf6|Recapture with the pawn – the dynamic main line.', 'Nd5|', 'f5|Hit e4 at once.',
          'Bd3|', 'Be6|',
        ],
        branches: [
          { name: '9.Nd5', at: 16, weight: 35, moves: ['Nd5|', 'Be7|', 'Bxf6|', 'Bxf6|', 'c3|'] },
        ],
        traps: [],
      },
      {
        id: 'alapin', name: 'vs Alapin (2.c3)', eco: 'B22', side: 'b', difficulty: 'Beginner', eloFit: 'Great for 900–1500 blitz',
        idea: 'Meet 2.c3 with ...Nf6 hitting e4; after e5 the knight lands on d5.',
        plans: {
          white: 'Build d4 with the c3 support and develop with Bc4, Nf3.',
          black: 'Exchange on d4, develop with ...Nc6, ...d6 and target the e5 pawn.',
        },
        structure: 'IQP positions for White are common after the exchanges.',
        keySquares: ['d5', 'e5', 'd4'],
        line: [
          'e4|', 'c5|', 'c3|The Alapin: prepares d4.', 'Nf6|Attack e4 immediately.',
          'e5|', 'Nd5|A strong central knight.', 'd4|', 'cxd4|', 'Nf3|', 'Nc6|', 'cxd4|', 'd6|Hit the e5 head.',
          'Bc4|', 'Nb6|', 'Bb5|', 'dxe5|', 'Nxe5|', 'Bd7|',
        ],
        branches: [
          { name: '2...d5', at: 3, weight: 35, moves: ['d5|', 'exd5|', 'Qxd5|', 'd4|', 'Nf6|', 'Nf3|', 'Bg4|'] },
        ],
        traps: [],
      },
    ],
    modelGames: [
      {
        id: 'karpov-korchnoi-1974', white: 'Anatoly Karpov', black: 'Viktor Korchnoi', event: 'Candidates Final, Moscow (game 2)', year: 1974, result: '1-0',
        moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7 f3 Nc6 Qd2 O-O Bc4 Bd7 h4 Rc8 Bb3 Ne5 O-O-O Nc4 Bxc4 Rxc4 h5 Nxh5 g4 Nf6 Nde2 Qa5 Bh6 Bxh6 Qxh6 Rfc8 Rd3 R4c5 g5 Rxg5 Rd5 Rxd5 Nxd5 Re8 Nef4 Bc6 e5 Bxd5 exf6 exf6 Qxh7+ Kf8 Qh8+',
        notes: { 10: 'The Dragon.', 25: 'h5!: the Yugoslav Attack plan in action.', 53: 'Qxh7+ – the h-file was decisive. A lesson for Dragon players.' },
      },
    ],
  },
  {
    id: 'french', name: 'French Defence', eco: 'C00–C19', side: 'b', group: 'vsE4', puzzleTag: 'french',
    summary: '1...e6 and ...d5: a solid pawn chain, counterattacking with ...c5 and ...f6.',
    variations: [
      {
        id: 'winawer', name: 'Winawer', eco: 'C15–C19', side: 'b', difficulty: 'Advanced', eloFit: 'Best for 1400+ players',
        idea: 'Pin with ...Bb4, give up the bishop to wreck White\'s queenside, then counter with ...c5.',
        plans: {
          white: 'Use the bishop pair and attack g7 with Qg4.',
          black: 'Pressure c3/d4, castle long sometimes, and use the doubled c-pawns as targets.',
        },
        structure: 'Locked centre e5/d5; White doubled c-pawns after Bxc3+.',
        keySquares: ['c3', 'g7', 'd4'],
        line: [
          'e4|', 'e6|The French.', 'd4|', 'd5|', 'Nc3|', 'Bb4|The Winawer pin.',
          'e5|', 'c5|Hit the chain at its base.', 'a3|', 'Bxc3+|', 'bxc3|', 'Ne7|Covers g6 and f5.',
          'Qg4|Attack g7.', 'Qc7|The Poisoned Pawn: counterattack on c3.', 'Qxg7|', 'Rg8|', 'Qxh7|',
          'cxd4|', 'Ne2|', 'Nbc6|', 'f4|', 'dxc3|Black has a strong c3 pawn and open files.',
        ],
        branches: [
          { name: '7.Nf3 positional', at: 12, weight: 40, moves: ['Nf3|', 'Nbc6|', 'a4|', 'Qa5|', 'Qd2|'] },
        ],
        traps: [],
      },
      {
        id: 'french-advance', name: 'Advance Variation', eco: 'C02', side: 'b', difficulty: 'Beginner', eloFit: 'Great for 800–1500 blitz',
        idea: 'White grabs space with e5; Black attacks the base of the chain with ...c5, ...Nc6 and ...Qb6.',
        plans: {
          white: 'Defend d4 with c3, Nf3, Be2/Bd3; later kingside play.',
          black: 'Pile up on d4 (...Qb6, ...Nc6, ...Nge7–f5) and play ...c4 or ...f6.',
        },
        structure: 'Pawn chain e5–d4–c3 vs e6–d5–c5.',
        keySquares: ['d4', 'f5', 'c4'],
        line: [
          'e4|', 'e6|', 'd4|', 'd5|', 'e5|Advance: space.', 'c5|Hit the base.',
          'c3|', 'Nc6|', 'Nf3|', 'Qb6|Max pressure on d4 and b2.|b6d4',
          'a3|Prepares b4.', 'c4|Close the queenside.', 'Nbd2|', 'Na5|Eyes b3.', 'Rb1|', 'Bd7|', 'Be2|', 'Ne7|Heading for f5 or c6.',
        ],
        branches: [
          { name: '6.Bd3 (Milner-Barry)', at: 10, weight: 30, moves: ['Bd3|', 'cxd4|', 'cxd4|', 'Bd7|Don\'t grab d4 yet.', 'O-O|'] },
        ],
        traps: [
          { name: 'Grabbing d4 too early', setup: 'e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6 Bd3 cxd4 cxd4 Nxd4 Nxd4 Qxd4', solution: 'Bb5+', explain: 'A classic French trap: Bb5+ checks and uncovers the d1 queen against d4 – Black\'s queen falls.' },
        ],
      },
      {
        id: 'tarrasch', name: 'Tarrasch (3.Nd2 c5)', eco: 'C03–C09', side: 'b', difficulty: 'Intermediate', eloFit: 'Great for 1100–1700 blitz',
        idea: '3...c5 gives Black active pieces and an isolated d-pawn or quick ...cxd4 activity.',
        plans: {
          white: 'Blockade on d4, play against the IQP, use Nb3 and Bc4.',
          black: 'Develop quickly, use the open lines and the queen on d6/c7.',
        },
        structure: 'Open position, often with an isolated pawn for one side.',
        keySquares: ['d4', 'd5', 'b3'],
        line: [
          'e4|', 'e6|', 'd4|', 'd5|', 'Nd2|The Tarrasch.', 'c5|',
          'exd5|', 'Qxd5|The queen recaptures.', 'Ngf3|', 'cxd4|', 'Bc4|Tempo on the queen.', 'Qd6|',
          'O-O|', 'Nf6|', 'Nb3|', 'Nc6|', 'Nbxd4|', 'Nxd4|', 'Nxd4|', 'a6|Prepares ...b5 and ...Bb7.',
        ],
        branches: [
          { name: '3...Nf6', at: 5, weight: 30, moves: ['Nf6|', 'e5|', 'Nfd7|', 'Bd3|', 'c5|', 'c3|', 'Nc6|', 'Ne2|'] },
        ],
        traps: [],
      },
    ],
    modelGames: [],
  },
  {
    id: 'caro-kann', name: 'Caro-Kann Defence', eco: 'B10–B19', side: 'b', group: 'vsE4', puzzleTag: 'caro-kann',
    summary: '1...c6 and ...d5: the solid alternative to the French that frees the light bishop.',
    variations: [
      {
        id: 'caro-classical', name: 'Classical (4...Bf5)', eco: 'B18–B19', side: 'b', difficulty: 'Beginner', eloFit: 'Great for 900–1600 blitz',
        idea: 'Develop the light bishop outside the chain, then play ...e6, ...Nd7 and ...Ngf6.',
        plans: {
          white: 'Gain space with h4–h5, castle long and push in the centre.',
          black: 'Trade the bishop on d3, castle (often long) and use the very solid structure.',
        },
        structure: 'Small centre c6/e6 for Black; White d4 with more space.',
        keySquares: ['e4', 'f5', 'd5'],
        line: [
          'e4|', 'c6|The Caro-Kann.', 'd4|', 'd5|', 'Nc3|', 'dxe4|', 'Nxe4|',
          'Bf5|Classical: bishop outside the chain.', 'Ng3|Tempo on the bishop.', 'Bg6|',
          'h4|Threatens h5.', 'h6|Gives the bishop h7.', 'Nf3|', 'Nd7|', 'h5|', 'Bh7|',
          'Bd3|', 'Bxd3|', 'Qxd3|', 'e6|', 'Bf4|', 'Ngf6|', 'O-O-O|', 'Be7|',
        ],
        branches: [],
        traps: [
          { name: 'Smothered mate trap (4...Nd7)', setup: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nd7 Qe2 Ngf6', solution: 'Nd6#', explain: 'If you play 4...Nd7 against Qe2, don\'t develop the g8 knight yet: Nd6 is smothered mate because e7 is pinned.' },
          { name: 'Réti–Tartakower finish', setup: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nf6 Qd3 e5 dxe5 Qa5+ Bd2 Qxe5 O-O-O Nxe4', solution: 'Qd8+ Kxd8 Bg5+ Kc7 Bd8#', explain: 'Greed on e4 lets White sacrifice the queen: double check and mate with the bishop.' },
        ],
      },
      {
        id: 'caro-advance', name: 'Advance Variation', eco: 'B12', side: 'b', difficulty: 'Intermediate', eloFit: 'Great for 1000–1600 blitz',
        idea: '3...Bf5 develops the bishop before ...e6; later hit the chain with ...c5.',
        plans: {
          white: 'Short System (Nf3, Be2, O-O, c4) or the Bayonet with g4.',
          black: 'Play ...e6, ...c5, ...Nc6 and ...Ne7 to pressure d4.',
        },
        structure: 'French-like chain but with the light bishop outside.',
        keySquares: ['d4', 'c5', 'f5'],
        line: [
          'e4|', 'c6|', 'd4|', 'd5|', 'e5|Advance.', 'Bf5|Bishop out first.',
          'Nf3|', 'e6|', 'Be2|', 'c5|Hit the chain.', 'Be3|', 'Nd7|', 'O-O|', 'Ne7|', 'c4|White opens the centre.',
        ],
        branches: [
          { name: '4.Nc3 e6 5.g4 (Bayonet)', at: 6, weight: 30, moves: ['Nc3|', 'e6|', 'g4|', 'Bg6|', 'Nge2|', 'c5|'] },
        ],
        traps: [],
      },
      {
        id: 'caro-exchange', name: 'Exchange Variation', eco: 'B13', side: 'b', difficulty: 'Beginner', eloFit: 'Great for 800–1500 blitz',
        idea: 'Symmetrical structure; Black develops the bishop to g4/f5 and gets easy equality.',
        plans: {
          white: 'Bd3, c3, Bf4, Qb3 against b7; a minority attack is rare.',
          black: 'Develop with ...Nc6, ...Bg4, ...e6 and ...Bd6; minority attack with ...b5–b4.',
        },
        structure: 'Carlsbad structure reversed.',
        keySquares: ['e4', 'b7', 'e5'],
        line: [
          'e4|', 'c6|', 'd4|', 'd5|', 'exd5|', 'cxd5|', 'Bd3|', 'Nc6|', 'c3|', 'Nf6|',
          'Bf4|', 'Bg4|Active development.', 'Qb3|Hits b7.', 'Qd7|', 'Nd2|', 'e6|', 'Ngf3|', 'Bd6|', 'Bxd6|', 'Qxd6|',
        ],
        branches: [
          { name: 'Panov 4.c4', at: 6, weight: 35, moves: ['c4|The Panov-Botvinnik.', 'Nf6|', 'Nc3|', 'e6|', 'Nf3|', 'Be7|'] },
        ],
        traps: [],
      },
    ],
    modelGames: [
      {
        id: 'reti-tartakower-1910', white: 'Richard Réti', black: 'Savielly Tartakower', event: 'Vienna', year: 1910, result: '1-0',
        moves: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nf6 Qd3 e5 dxe5 Qa5+ Bd2 Qxe5 O-O-O Nxe4 Qd8+ Kxd8 Bg5+ Kc7 Bd8#',
        notes: { 16: 'Black grabs the knight...', 17: 'Qd8+!! – a queen sacrifice.', 19: 'Double check.', 21: 'Mate with the bishop.' },
      },
    ],
  },
  {
    id: 'scandinavian', name: 'Scandinavian Defence', eco: 'B01', side: 'b', group: 'vsE4', puzzleTag: 'scandinavian',
    summary: '1...d5 hits e4 immediately: simple, forcing and easy to learn.',
    variations: [
      {
        id: 'scandi-qa5', name: 'Main line 3...Qa5', eco: 'B01', side: 'b', difficulty: 'Beginner', eloFit: 'Great for 800–1400 blitz',
        idea: 'Recapture with the queen, retreat to a5 and develop like a Caro-Kann with ...c6, ...Bf5, ...e6.',
        plans: {
          white: 'Gain time on the queen and use the central lead with Bd2, Nd5 tricks.',
          black: 'Solid development, ...Bf5/...Bg4 and ...e6, ...Nbd7; avoid queen traps.',
        },
        structure: 'Caro-Kann-like: c6/e6 for Black vs a lone d4 for White.',
        keySquares: ['d5', 'b4', 'f5'],
        line: [
          'e4|', 'd5|The Scandinavian.', 'exd5|', 'Qxd5|', 'Nc3|Tempo on the queen.', 'Qa5|Safe and pins c3 against e1.',
          'd4|', 'Nf6|', 'Nf3|', 'c6|Gives the queen d8/c7 retreats.', 'Bc4|', 'Bf5|',
          'Bd2|Threatens Nd5 tricks.', 'e6|', 'Qe2|', 'Bb4|Pins and develops.',
        ],
        branches: [
          { name: 'Modern 3...Qd6', at: 5, weight: 35, moves: ['Qd6|', 'd4|', 'Nf6|', 'Nf3|', 'a6|', 'g3|', 'Bg4|'] },
          { name: '2...Nf6 (Marshall gambit-style)', at: 3, weight: 25, moves: ['Nf6|', 'd4|', 'Nxd5|', 'Nf3|', 'g6|', 'c4|', 'Nb6|', 'Nc3|', 'Bg7|'] },
        ],
        traps: [],
      },
    ],
    modelGames: [],
  },
  {
    id: 'pirc', name: 'Pirc Defence', eco: 'B07–B09', side: 'b', group: 'vsE4', puzzleTag: 'pirc',
    summary: 'Let White build a centre, then attack it with ...e5 or ...c5 from a fianchetto.',
    variations: [
      {
        id: 'pirc-150', name: 'vs 150 Attack (Be3/Qd2)', eco: 'B07', side: 'b', difficulty: 'Intermediate', eloFit: 'Great for 1100–1700 blitz',
        idea: 'Meet White\'s Be3–Qd2–Bh6 plan with ...c6 and ...b5 queenside expansion.',
        plans: {
          white: 'Bh6 to trade the dark bishop, castle long and storm with h4–h5.',
          black: 'Delay castling, expand with ...b5, and break with ...e5 or ...c5.',
        },
        structure: 'Hippo-like flexible set-up; Black waits for the right break.',
        keySquares: ['h6', 'b5', 'e5'],
        line: [
          'e4|', 'd6|The Pirc.', 'd4|', 'Nf6|', 'Nc3|', 'g6|', 'Be3|', 'Bg7|', 'Qd2|Plan: Bh6.', 'c6|',
          'f3|', 'b5|Space on the queenside.', 'Nge2|', 'Nbd7|', 'Bh6|', 'Bxh6|', 'Qxh6|', 'Bb7|',
        ],
        branches: [
          { name: 'Austrian 4.f4', at: 6, weight: 35, moves: ['f4|The Austrian Attack.', 'Bg7|', 'Nf3|', 'O-O|', 'Bd3|', 'Na6|Prepares ...c5.'] },
          { name: 'Classical 4.Nf3', at: 6, weight: 30, moves: ['Nf3|', 'Bg7|', 'Be2|', 'O-O|', 'O-O|', 'c6|'] },
        ],
        traps: [],
      },
    ],
    modelGames: [
      {
        id: 'kasparov-topalov-1999', white: 'Garry Kasparov', black: 'Veselin Topalov', event: 'Wijk aan Zee', year: 1999, result: '1-0',
        moves: 'e4 d6 d4 Nf6 Nc3 g6 Be3 Bg7 Qd2 c6 f3 b5 Nge2 Nbd7 Bh6 Bxh6 Qxh6 Bb7 a3 e5 O-O-O Qe7 Kb1 a6 Nc1 O-O-O Nb3 exd4 Rxd4 c5 Rd1 Nb6 g3 Kb8 Na5 Ba8 Bh3 d5 Qf4+ Ka7 Rhe1 d4 Nd5 Nbxd5 exd5 Qd6 Rxd4 cxd4 Re7+ Kb6 Qxd4+ Kxa5 b4+ Ka4 Qc3 Qxd5 Ra7 Bb7 Rxb7 Qc4 Qxf6 Kxa3 Qxa6+ Kxb4 c3+ Kxc3 Qa1+ Kd2 Qb2+ Kd1 Bf1 Rd2 Rd7 Rxd7 Bxc4 bxc4 Qxh8 Rd3 Qa8 c3 Qa4+ Ke1 f4 f5 Kc1 Rd2 Qa7',
        notes: { 12: '...b5: the Pirc queenside plan.', 47: 'Rxd4!! – Kasparov\'s immortal.', 51: 'The black king is hunted across the board.' },
      },
    ],
  },
  {
    id: 'philidor', name: 'Philidor Defence (bonus)', eco: 'C41', side: 'b', group: 'vsE4', puzzleTag: '',
    summary: '2...d6: solid but passive. Learn it mainly for its classic traps and Morphy\'s Opera Game.',
    variations: [
      {
        id: 'philidor-main', name: 'Main line', eco: 'C41', side: 'b', difficulty: 'Beginner', eloFit: 'Good for 800–1200 blitz',
        idea: 'Support e5 with ...d6 and ...Nbd7 (Hanham set-up), keeping a compact position.',
        plans: { white: 'Fast development, pressure on f7 and the centre.', black: 'Hold e5 with ...Nbd7, ...Be7, ...c6 and castle.' },
        structure: 'Black keeps the e5 strongpoint.',
        keySquares: ['e5', 'f7'],
        line: ['e4|', 'e5|', 'Nf3|', 'd6|Philidor.', 'd4|', 'Nf6|Counterattack e4.', 'Nc3|', 'Nbd7|Hanham: hold e5.', 'Bc4|', 'Be7|', 'O-O|', 'O-O|'],
        branches: [],
        traps: [
          { name: 'Légal\'s mate', setup: 'e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6', solution: 'Nxe5 Bxd1 Bxf7+ Ke7 Nd5#', explain: 'Avoid early ...Bg4 pins when the knight can break them.' },
        ],
      },
    ],
    modelGames: [
      {
        id: 'opera-game', white: 'Paul Morphy', black: 'Duke Karl / Count Isouard', event: 'Paris Opera', year: 1858, result: '1-0',
        moves: 'e4 e5 Nf3 d6 d4 Bg4 dxe5 Bxf3 Qxf3 dxe5 Bc4 Nf6 Qb3 Qe7 Nc3 c6 Bg5 b5 Nxb5 cxb5 Bxb5+ Nbd7 O-O-O Rd8 Rxd7 Rxd7 Rd1 Qe6 Bxd7+ Nxd7 Qb8+ Nxb8 Rd8#',
        notes: { 13: 'Qb3: double attack on f7 and b7.', 19: 'Nxb5!: development over material.', 31: 'Qb8+!! and Rd8#: the Opera Game.' },
      },
    ],
  },
  {
    id: 'kings-indian', name: "King's Indian Defence", eco: 'E60–E99', side: 'b', group: 'vsD4', puzzleTag: 'kings-indian',
    summary: 'Let White take the centre, then hit back with ...e5 and a kingside pawn storm.',
    variations: [
      {
        id: 'kid-classical', name: 'Classical (Mar del Plata)', eco: 'E97–E99', side: 'b', difficulty: 'Advanced', eloFit: 'Great for 1200–1800 blitz',
        idea: 'Closed centre after d5: White attacks on the queenside, Black storms with ...f5–f4–g5.',
        plans: {
          white: 'c5 break, Nd3/Nb5 and invade on c7.',
          black: '...f5, ...f4, ...g5–g4 and sacrifices on the kingside.',
        },
        structure: 'Locked centre d5/e4 vs d6/e5.',
        keySquares: ['f4', 'g4', 'c7'],
        line: [
          'd4|', 'Nf6|', 'c4|', 'g6|', 'Nc3|', 'Bg7|', 'e4|', 'd6|', 'Nf3|', 'O-O|', 'Be2|',
          'e5|The KID break.', 'O-O|', 'Nc6|', 'd5|', 'Ne7|Knight heads to the kingside.', 'Ne1|Prepares f3 and c5.',
          'Nd7|Prepares ...f5.', 'Be3|', 'f5|', 'f3|', 'f4|Gain space.', 'Bf2|', 'g5|The storm.',
        ],
        branches: [
          { name: 'Petrosian 7.d5', at: 12, weight: 25, moves: ['d5|', 'a5|', 'Bg5|', 'h6|', 'Bh4|', 'Na6|'] },
          { name: 'Sämisch 5.f3', at: 8, weight: 30, moves: ['f3|', 'O-O|', 'Be3|', 'e5|', 'd5|', 'c6|'] },
        ],
        traps: [],
      },
    ],
    modelGames: [],
  },
  {
    id: 'nimzo-indian', name: 'Nimzo-Indian Defence', eco: 'E20–E59', side: 'b', group: 'vsD4', puzzleTag: 'nimzo-indian',
    summary: '3...Bb4 pins and fights for e4, often giving the bishop for doubled c-pawns.',
    variations: [
      {
        id: 'nimzo-rubinstein', name: 'Rubinstein (4.e3)', eco: 'E40–E59', side: 'b', difficulty: 'Intermediate', eloFit: 'Great for 1100–1800 blitz',
        idea: 'Develop solidly with ...O-O, ...d5 and ...c5; pressure the c4 and d4 squares.',
        plans: {
          white: 'Bishop pair and centre: play for e4 after a3 and bxc3.',
          black: 'Blockade c4/e4, play against doubled c-pawns.',
        },
        structure: 'Often doubled c-pawns for White after ...Bxc3.',
        keySquares: ['e4', 'c4', 'c3'],
        line: [
          'd4|', 'Nf6|', 'c4|', 'e6|', 'Nc3|', 'Bb4|The Nimzo pin.', 'e3|', 'O-O|', 'Bd3|', 'd5|',
          'Nf3|', 'c5|', 'O-O|', 'Nc6|', 'a3|', 'Bxc3|', 'bxc3|', 'dxc4|', 'Bxc4|', 'Qc7|Prepares ...e5.',
        ],
        branches: [
          { name: 'Classical 4.Qc2', at: 6, weight: 35, moves: ['Qc2|Avoid doubled pawns.', 'O-O|', 'a3|', 'Bxc3+|', 'Qxc3|', 'b6|', 'Bg5|', 'Bb7|'] },
        ],
        traps: [],
      },
    ],
    modelGames: [
      {
        id: 'botvinnik-capablanca-1938', white: 'Mikhail Botvinnik', black: 'José Raúl Capablanca', event: 'AVRO, Netherlands', year: 1938, result: '1-0',
        moves: 'd4 e6 c4 Nf6 Nc3 Bb4 e3 d5 a3 Bxc3+ bxc3 c5 cxd5 exd5 Bd3 O-O Ne2 b6 O-O Ba6 Bxa6 Nxa6 Bb2 Qd7 a4 Rfe8 Qd3 c4 Qc2 Nb8 Rae1 Nc6 Ng3 Na5 f3 Nb3 e4 Qxa4 e5 Nd7 Qf2 g6 f4 f5 exf6 Nxf6 f5 Rxe1 Rxe1 Re8 Re6 Rxe6 fxe6 Kg7 Qf4 Qe8 Qe5 Qe7 Ba3 Qxa3 Nh5+ gxh5 Qg5+ Kf8 Qxf6+ Kg8 e7 Qc1+ Kf2 Qc2+ Kg3 Qd3+ Kh4 Qe4+ Kxh5 Qe2+ Kh4 Qe4+ g4 Qe1+ Kh5',
        notes: { 10: 'Bxc3+: the Nimzo trade.', 37: 'e4! – the central break the bishop pair needed.', 59: 'Ba3!! – a famous combination.' },
      },
    ],
  },
  {
    id: 'slav', name: 'Slav Defence', eco: 'D10–D19', side: 'b', group: 'vsD4', puzzleTag: 'slav',
    summary: '2...c6 supports d5 without blocking the light-squared bishop.',
    variations: [
      {
        id: 'slav-main', name: 'Main line (4...dxc4 5.a4 Bf5)', eco: 'D15–D19', side: 'b', difficulty: 'Intermediate', eloFit: 'Great for 1000–1700 blitz',
        idea: 'Take on c4, develop the bishop to f5, then return the pawn for free development.',
        plans: { white: 'Regain c4 and play e4.', black: '...e6, ...Bb4, ...Nbd7 and ...O-O; solid and active.' },
        structure: 'Pawns c6/e6 with the bishop outside.',
        keySquares: ['e4', 'b4', 'f5'],
        line: [
          'd4|', 'd5|', 'c4|', 'c6|The Slav.', 'Nf3|', 'Nf6|', 'Nc3|', 'dxc4|', 'a4|Stop ...b5.', 'Bf5|',
          'e3|', 'e6|', 'Bxc4|', 'Bb4|', 'O-O|', 'O-O|', 'Qe2|', 'Nbd7|',
        ],
        branches: [
          { name: '4.e3 Bf5', at: 6, weight: 30, moves: ['e3|', 'Bf5|', 'Nc3|', 'e6|', 'Nh4|Chases the bishop.', 'Bg6|'] },
          { name: 'Exchange 3.cxd5', at: 4, weight: 25, moves: ['cxd5|', 'cxd5|', 'Nc3|', 'Nf6|', 'Bf4|', 'Nc6|'] },
        ],
        traps: [],
      },
    ],
    modelGames: [],
  },
  {
    id: 'semi-slav', name: 'Semi-Slav Defence', eco: 'D43–D49', side: 'b', group: 'vsD4', puzzleTag: 'slav',
    summary: '...c6 and ...e6 together: very solid, but with sharp Meran and Botvinnik lines.',
    variations: [
      {
        id: 'meran', name: 'Meran', eco: 'D47–D49', side: 'b', difficulty: 'Advanced', eloFit: 'Best for 1400+ players',
        idea: 'Take on c4, expand with ...b5 and ...Bb7, then free with ...c5.',
        plans: { white: 'e4–e5 central push.', black: '...b5, ...Bb7, ...c5 and queenside majority.' },
        structure: 'Dynamic: Black queenside majority vs White centre.',
        keySquares: ['c5', 'e5', 'd5'],
        line: [
          'd4|', 'd5|', 'c4|', 'c6|', 'Nf3|', 'Nf6|', 'Nc3|', 'e6|The Semi-Slav.', 'e3|', 'Nbd7|', 'Bd3|',
          'dxc4|', 'Bxc4|', 'b5|The Meran.', 'Bd3|', 'Bb7|', 'O-O|', 'a6|', 'e4|', 'c5|', 'd5|',
        ],
        branches: [
          { name: 'Moscow 5.Bg5 h6', at: 8, weight: 30, moves: ['Bg5|', 'h6|', 'Bxf6|', 'Qxf6|', 'e3|', 'Nd7|'] },
        ],
        traps: [],
      },
    ],
    modelGames: [],
  },
  {
    id: 'dutch', name: 'Dutch Defence', eco: 'A80–A99', side: 'b', group: 'vsD4', puzzleTag: 'dutch',
    summary: '1...f5 fights for e4 and prepares a kingside attack.',
    variations: [
      {
        id: 'stonewall', name: 'Stonewall', eco: 'A90–A95', side: 'b', difficulty: 'Intermediate', eloFit: 'Great for 1000–1600 blitz',
        idea: 'Pawns on c6–d5–e6–f5 lock e4; Black attacks with ...Qe8–h5 and ...Ne4.',
        plans: { white: 'Trade dark bishops (b3/Ba3), occupy e5.', black: '...Ne4, ...Qe8–h5, ...g5 kingside attack.' },
        structure: 'The Stonewall: hole on e5 but iron grip on e4.',
        keySquares: ['e4', 'e5', 'h5'],
        line: ['d4|', 'f5|The Dutch.', 'c4|', 'Nf6|', 'g3|', 'e6|', 'Bg2|', 'd5|Stonewall.', 'Nf3|', 'c6|', 'O-O|', 'Bd6|', 'b3|Plans Ba3 to trade dark bishops.', 'Qe7|Stops Ba3.', 'Bb2|', 'O-O|'],
        branches: [
          { name: 'Leningrad 3...g6', at: 5, weight: 40, moves: ['g6|The Leningrad.', 'Bg2|', 'Bg7|', 'Nf3|', 'O-O|', 'O-O|', 'd6|', 'Nc3|', 'Qe8|', 'd5|', 'a5|'] },
        ],
        traps: [
          { name: 'Early ...g5 disaster', setup: 'd4 f5 Bg5 h6 Bh4 g5 Bg3 f4 e3 h5 Bd3 Rh6', solution: 'Qxh5+ Rxh5 Bg6#', explain: 'Weakening e8–h5 with ...f5 and ...g5 lets White sacrifice the queen: Bg6 mates.' },
        ],
      },
    ],
    modelGames: [],
  },
  {
    id: 'grunfeld', name: 'Grünfeld Defence', eco: 'D70–D99', side: 'b', group: 'vsD4', puzzleTag: 'grunfeld',
    summary: 'Give White a big centre, then attack it with ...c5 and the g7 bishop.',
    variations: [
      {
        id: 'grunfeld-exchange', name: 'Exchange Variation', eco: 'D85–D89', side: 'b', difficulty: 'Advanced', eloFit: 'Best for 1300+ players',
        idea: 'After cxd5 and e4 White has a huge centre; Black pressures d4 with ...c5, ...Nc6, ...Bg4.',
        plans: { white: 'Keep d4/e4 strong and push d5.', black: 'Pile up on d4; ...Na5–c4, queenside majority.' },
        structure: 'White c3–d4–e4 centre vs Black pieces.',
        keySquares: ['d4', 'c4', 'g7'],
        line: [
          'd4|', 'Nf6|', 'c4|', 'g6|', 'Nc3|', 'd5|The Grünfeld.', 'cxd5|', 'Nxd5|', 'e4|', 'Nxc3|', 'bxc3|', 'Bg7|',
          'Bc4|', 'c5|', 'Ne2|', 'Nc6|', 'Be3|', 'O-O|', 'O-O|', 'Bg4|', 'f3|', 'Na5|',
        ],
        branches: [
          { name: '7.Nf3 Rb1', at: 12, weight: 35, moves: ['Nf3|', 'c5|', 'Rb1|', 'O-O|', 'Be2|', 'cxd4|', 'cxd4|', 'Qa5+|'] },
          { name: '4.Bf4', at: 6, weight: 25, moves: ['Bf4|', 'Bg7|', 'e3|', 'O-O|'] },
        ],
        traps: [],
      },
    ],
    modelGames: [
      {
        id: 'byrne-fischer-1956', white: 'Donald Byrne', black: 'Robert J. Fischer', event: 'Rosenwald Memorial, New York', year: 1956, result: '0-1',
        moves: 'Nf3 Nf6 c4 g6 Nc3 Bg7 d4 O-O Bf4 d5 Qb3 dxc4 Qxc4 c6 e4 Nbd7 Rd1 Nb6 Qc5 Bg4 Bg5 Na4 Qa3 Nxc3 bxc3 Nxe4 Bxe7 Qb6 Bc4 Nxc3 Bc5 Rfe8+ Kf1 Be6 Bxb6 Bxc4+ Kg1 Ne2+ Kf1 Nxd4+ Kg1 Ne2+ Kf1 Nc3+ Kg1 axb6 Qb4 Ra4 Qxb6 Nxd1 h3 Rxa2 Kh2 Nxf2 Re1 Rxe1 Qd8+ Bf8 Nxe1 Bd5 Nf3 Ne4 Qb8 b5 h4 h5 Ne5 Kg7 Kg1 Bc5+ Kf1 Ng3+ Ke1 Bb4+ Kd1 Bb3+ Kc1 Ne2+ Kb1 Nc3+ Kc1 Rc2#',
        notes: { 10: 'A Grünfeld by transposition.', 22: '...Na4!: the start of the fireworks.', 34: '...Be6!! – Fischer gives his queen.', 82: 'The Game of the Century ends in mate.' },
      },
    ],
  },
  {
    id: 'benoni', name: 'Modern Benoni', eco: 'A60–A79', side: 'b', group: 'vsD4', puzzleTag: 'benoni',
    summary: 'An unbalanced structure: Black\'s queenside majority vs White\'s central majority.',
    variations: [
      {
        id: 'benoni-classical', name: 'Classical', eco: 'A70–A79', side: 'b', difficulty: 'Advanced', eloFit: 'Best for 1400+ players',
        idea: 'Fianchetto, ...Re8 against e4, then ...b5 queenside expansion.',
        plans: { white: 'e4–e5 break, Nd2–c4 pressure on d6.', black: '...a6, ...b5, ...Re8, ...Nbd7–e5.' },
        structure: 'd5 vs d6: White central majority, Black queenside majority.',
        keySquares: ['e5', 'b5', 'c4'],
        line: ['d4|', 'Nf6|', 'c4|', 'c5|', 'd5|', 'e6|', 'Nc3|', 'exd5|', 'cxd5|', 'd6|', 'e4|', 'g6|', 'Nf3|', 'Bg7|', 'Be2|', 'O-O|', 'O-O|', 'Re8|Hit e4.', 'Nd2|', 'Na6|Heads for c7 to support ...b5.'],
        branches: [
          { name: 'Taimanov 7.f4', at: 12, weight: 30, moves: ['f4|', 'Bg7|', 'Bb5+|Dangerous check.', 'Nfd7|Correct.', 'a4|'] },
        ],
        traps: [
          { name: 'Taimanov: the wrong block', setup: 'd4 Nf6 c4 c5 d5 e6 Nc3 exd5 cxd5 d6 e4 g6 f4 Bg7 Bb5+ Nbd7', solution: 'e5', explain: 'After 8.Bb5+ only ...Nfd7 is right. ...Nbd7? lets e5 break through: the pinned knight can\'t hold.' },
        ],
      },
    ],
    modelGames: [],
  },
  {
    id: 'budapest', name: 'Budapest Gambit', eco: 'A51–A52', side: 'b', group: 'vsD4', puzzleTag: 'budapest',
    summary: '2...e5!? gambits a pawn for rapid development and tricks against White\'s queenside.',
    variations: [
      {
        id: 'budapest-main', name: 'Main line 3...Ng4', eco: 'A52', side: 'b', difficulty: 'Intermediate', eloFit: 'Great for 900–1500 blitz', gambit: true,
        idea: 'Win back e5 with ...Ng4, ...Nc6 and ...Bb4+, then use the active pieces.',
        plans: { white: 'Keep the pawn with Bf4 and Nf3, or return it for development.', black: '...Bb4+, ...Qe7 and ...Ngxe5; rook lift ...Ra6.' },
        structure: 'Open centre; Black piece activity vs White extra space.',
        keySquares: ['e5', 'd3', 'b4'],
        line: ['d4|', 'Nf6|', 'c4|', 'e5|The Budapest.', 'dxe5|', 'Ng4|Attack e5.', 'Bf4|', 'Nc6|', 'Nf3|', 'Bb4+|', 'Nbd2|', 'Qe7|', 'e3|', 'Ngxe5|Pawn regained.', 'Nxe5|', 'Nxe5|', 'Be2|', 'O-O|'],
        branches: [
          { name: 'Fajarowicz 3...Ne4', at: 5, weight: 25, moves: ['Ne4|', 'Nf3|', 'Bb4+|', 'Nbd2|', 'Nc6|', 'a3|'] },
        ],
        traps: [
          { name: 'Kieninger trap', setup: 'd4 Nf6 c4 e5 dxe5 Ng4 Nf3 Nc6 Bf4 Bb4+ Nbd2 Qe7 a3 Ngxe5 axb4', solution: 'Nd3#', explain: 'Taking the bishop with axb4?? allows a smothered-style ...Nd3# – e2 is blocked and the queen covers e-file.' },
        ],
      },
    ],
    modelGames: [],
  },
  {
    id: 'albin', name: 'Albin Counter-Gambit', eco: 'D08–D09', side: 'b', group: 'vsD4', puzzleTag: '',
    summary: '2...e5 hits back at the Queen\'s Gambit; the d4 pawn becomes a bone in White\'s throat.',
    variations: [
      {
        id: 'albin-main', name: 'Main line 4.Nf3 Nc6', eco: 'D09', side: 'b', difficulty: 'Intermediate', eloFit: 'Great for 900–1500 blitz', gambit: true,
        idea: 'The d4 pawn cramps White; Black castles long and attacks.',
        plans: { white: 'Fianchetto, Nbd2–b3 and win d4.', black: '...Be6, ...Qd7, ...O-O-O and ...h5–h4.' },
        structure: 'Black wedge on d4; opposite-side castling.',
        keySquares: ['d4', 'e5', 'h4'],
        line: ['d4|', 'd5|', 'c4|', 'e5|The Albin.', 'dxe5|', 'd4|Cramping pawn.', 'Nf3|', 'Nc6|', 'g3|', 'Be6|', 'Nbd2|', 'Qd7|', 'Bg2|', 'O-O-O|', 'O-O|'],
        branches: [],
        traps: [
          { name: 'Lasker trap', setup: 'd4 d5 c4 e5 dxe5 d4 e3 Bb4+ Bd2 dxe3 Bxb4', solution: 'exf2+ Ke2 fxg1=N+', explain: 'Underpromotion! ...fxg1=N+ with check wins material because ...fxg1=Q would allow Rxg1.' },
        ],
      },
    ],
    modelGames: [],
  },
];
