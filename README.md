# Rook & Glass – Chess Academy

A browser-only chess trainer (React + TypeScript + Tailwind, no backend) built to take a blitz player from **1050 to 1500**. Chess.com-style board with an iOS liquid-glass theme.

| Module | What it does |
|---|---|
| **Home** | 1050 → 1500 progress ring (live Chess.com blitz rating), goal-date estimate, ~30 min daily plan, streak, weekly summary, achievements, endgame concept of the day |
| **Learn** | Openings Academy: 32 openings / 45 variations with commented move trees, branches, traps as mini-puzzles, model games with "predict the next move", and Learn / Practice / Recall (SM-2) / Sparring / Test modes, mastery rings and a repertoire wizard |
| **Puzzles** | Rated (Elo, starts at 1050), Themed, Opening puzzles, Puzzle Rush (3 min) and Review mistakes; 3-step hints, refutation arrows, confetti on 5-streaks, and a pool that never runs out |
| **Review** | Enter a Chess.com username → games load automatically (newest first, newest open). Stockfish analysis with an eval bar and graph, move classifications, coach summary and "Practice my mistakes" |
| **Coach** | "Where you lose points" (by phase, piece and time trouble), your mistake patterns ranked by points lost, each with plain rules and a 10-puzzle drill that starts with positions from your own games; plus results, openings, tendencies and Path to 1500 |

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production build in dist/
npm run preview    # serve dist/
npm test           # data legality, puzzle replay, Elo and SM-2 tests
```

Node 18+ is required. `predev` and `prebuild` copy the Stockfish WASM engine from `node_modules/stockfish` into `public/engine/`. The `dist/` folder works on any static host, including GitHub Pages, because the Vite base is relative.

## Install on your phone (home screen app)

1. One-time step: in the GitHub repo, open **Settings → Pages → Build and deployment** and set **Source** to **GitHub Actions**. Every push to `main` then builds and publishes the app to `https://jayabalanvinothkumar.github.io/VJ-Chess-Academy/ (match the repo name's capitals)`.
2. **iPhone:** open that URL in Safari, tap **Share → Add to Home Screen**. **Android:** Chrome menu → **Install app**.

The app opens full-screen with its own icon and works offline after the first visit. Only fetching Chess.com games needs a connection.

## Where the data comes from

- **Openings** (`src/data/openings*.ts`) are hand-written standard theory with comments, branches and traps. `npm test` replays every line, branch, trap and model game with chess.js. `scripts/build-data.py validate` also checks with Stockfish that each trap's first move is the engine's top choice.
- **Model games:** classic games (Anderssen's Evergreen and Immortal, Capablanca–Marshall 1918, Fischer–Spassky 1972 game 6, Réti–Tartakower, Kasparov–Topalov 1999, Byrne–Fischer 1956, Botvinnik–Capablanca 1938, Karpov–Korchnoi 1974, Morphy's Opera Game). Openings without a bundled classic game get engine-played **illustrative** games from their main line. These are labelled in the UI and are not historical.
- **Puzzles** (`public/puzzles/`) are an engine-verified set generated from Stockfish self-play by `scripts/generate-puzzles.py`. They use the Lichess CSV row shape, with themes and opening tags. To use the real **Lichess puzzle database (CC0)**, download `lichess_db_puzzle.csv.zst` from database.lichess.org, decompress it with `zstd -d`, then run:
  ```bash
  npm run import:lichess -- lichess_db_puzzle.csv 50000
  ```
  This writes chunked JSON that is lazy-loaded about 250 puzzles at a time.
- **Demo games** (`src/data/demo.json`) are 60 simulated blitz games for a fictional ~1050 player called "DemoPlayer", with pre-computed Stockfish analysis. Every screen has data before you connect, and the UI marks it as demo data. Rebuild them with `python3 scripts/build-data.py /tmp/openings.json demo` after running `npx vite-node scripts/dump-openings.ts /tmp/openings.json`.
- **Your games** come from the public Chess.com API (no key): `/pub/player/{user}/games/archives`, the monthly archives (newest first, until 100 games or 3 months) and `/pub/player/{user}/stats`.

## Pieces

The default piece set is **"cburnett"** by Colin M.L. Burnett, as used on Lichess. It is licensed **CC BY-SA 3.0**, and the files are unmodified in `public/pieces/cburnett/` with a licence note. An original "Carved" set drawn for this app (`src/components/Pieces.tsx`) can be chosen in Settings.

## Sound

`src/lib/sound.ts` synthesises every sound with the Web Audio API. There are no audio files. It covers move, capture, castle, check, game end and win, promotion, illegal and wrong moves, correct, streak and low-time sounds. Each play is randomised by ±4% pitch. There are three sound packs (Wood, Soft and Retro) and a volume slider, and on mobile you get haptics (10 ms for a move, 25 ms for a capture). Audio unlocks on the first click, and settings persist in localStorage.

## Licences of bundled components

- **Stockfish** (the chess engine used for analysis and puzzle checks) is licensed under the **GNU GPL v3.0**. The unmodified WebAssembly build from the npm package [`stockfish`](https://www.npmjs.com/package/stockfish) is copied into `public/engine/` at build time together with its `COPYING.txt`, `AUTHORS.txt` and a `NOTICE.txt`. Source: [nmrugg/stockfish.js](https://github.com/nmrugg/stockfish.js) and [official-stockfish/Stockfish](https://github.com/official-stockfish/Stockfish). The engine runs in its own Web Worker and the app only exchanges text commands with it.
- **cburnett piece set**: CC BY-SA 3.0 (see Pieces above).

## Storage & offline

Progress, puzzle rating, the SM-2 schedule, the repertoire, cached games and analyses all live in `localStorage` under the `rg:` prefix. A small service worker caches the app shell, engine and puzzle chunks, so after the first visit everything except fetching Chess.com games works offline.

## Code map

```
src/components/  Board, Pieces (original SVG set), Analysis (EvalBar, MoveList, EvalGraph), Glass UI, Confetti
src/pages/       Home, Learn (OpeningTree, modes, traps, model games), Puzzles (PuzzleView), Review (ReviewList), Stats (StatsCharts)
src/lib/         engine (Stockfish worker), games (parse + classify + accuracy), chesscom, gameStore, stats,
                 puzzles, rating (Elo + SM-2), mastery, sound, storage, settings
src/data/        opening library, illustrative games, demo games
scripts/         copy-engine, import-lichess, generate-puzzles.py, build-data.py, dump-openings.ts
```

## Extend it

- Add openings: append to `openingsWhite.ts`, `openingsBlack.ts` or `openingsGambits.ts`, then run `npm test`.
- Swap in the full Lichess puzzle set (see above).
- Tune move-classification thresholds in `src/lib/games.ts` (`classify`).
- Add weaknesses or plans in `src/lib/stats.ts` (`rankWeaknesses`).
- Use the full-strength NNUE engine: copy the multi-part `stockfish-17.1-single` build in `scripts/copy-engine.mjs`.
