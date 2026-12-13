#!/usr/bin/env python3
"""Validate the opening library and build bundled demo data with Stockfish.

  npx vite-node scripts/dump-openings.ts /tmp/openings.json
  python3 scripts/build-data.py /tmp/openings.json [validate|illustrative|demo|all]

- validate: every line, branch, trap and model game must be legal; each trap's first
  solution move must be (near) engine-best and winning.
- illustrative: engine-vs-engine games from each opening's main line, for openings
  without enough classic games (written to src/data/illustrative.json, labelled).
- demo: ~60 simulated blitz games for a fictional ~1050 player, with per-move engine
  analysis, so every screen has data before a Chess.com username is entered.
"""
import json, os, random, sys, datetime
import chess, chess.engine, chess.pgn

ENGINE = os.environ.get("STOCKFISH", "/usr/games/stockfish")
ROOT = os.path.join(os.path.dirname(__file__), "..")


def wcp(score):
    s = score.white()
    if s.is_mate():
        m = s.mate()
        return 10000 - m * 10 if m > 0 else -10000 - m * 10
    return s.score()


def play_line(moves, board=None):
    b = board or chess.Board()
    for san in moves:
        b.push_san(san)
    return b


def validate(data, eng):
    bad = 0
    for o in data:
        for v in o["variations"]:
            try:
                play_line(v["line"])
            except Exception as e:
                print("LINE", o["id"], v["id"], e); bad += 1
            for br in v["branches"]:
                try:
                    play_line(v["line"][: br["at"]] + br["moves"])
                except Exception as e:
                    print("BRANCH", o["id"], v["id"], br["name"], e); bad += 1
            for t in v["traps"]:
                try:
                    b = play_line(t["setup"].split())
                    me = b.turn
                    sol = t["solution"].split()
                    first = b.parse_san(sol[0])
                    info = eng.analyse(b, chess.engine.Limit(depth=16), multipv=3)
                    best = info[0]["pv"][0]
                    best_cp = info[0]["score"].pov(me)
                    mine = next((i for i in info if i["pv"][0] == first), None)
                    if mine is None:
                        bb = b.copy(); bb.push(first)
                        mine_cp = eng.analyse(bb, chess.engine.Limit(depth=14))["score"].pov(me)
                    else:
                        mine_cp = mine["score"].pov(me)
                    sc = lambda s: s.score(mate_score=10000)
                    end = play_line(sol, b.copy())
                    ok = sc(mine_cp) >= 150 and sc(best_cp) - sc(mine_cp) <= 120
                    print(("OK  " if ok else "WARN"), o["id"], t["name"], "first", sol[0], sc(mine_cp), "best", b.san(best), sc(best_cp))
                    if not ok: bad += 1
                except Exception as e:
                    print("TRAP", o["id"], t["name"], e); bad += 1
        for g in o["modelGames"]:
            try:
                play_line(g["moves"].split())
            except Exception as e:
                print("GAME", o["id"], g["id"], e); bad += 1
    print("validation problems:", bad)
    return bad


def engine_game(eng, start, plies, depth=9, noise=0.25):
    b = play_line(start)
    for _ in range(plies):
        if b.is_game_over():
            break
        info = eng.analyse(b, chess.engine.Limit(depth=depth), multipv=3)
        # mostly best move, sometimes the 2nd choice when it is close – keeps games natural
        choice = info[0]
        if len(info) > 1 and random.random() < noise:
            if info[0]["score"].relative.score(mate_score=10000) - info[1]["score"].relative.score(mate_score=10000) < 40:
                choice = info[1]
        b.push(choice["pv"][0])
    return b


def illustrative(data, eng):
    out = {}
    random.seed(7)
    for o in data:
        need = max(0, 2 - o["classics"])
        games = []
        vs = o["variations"]
        for i in range(need):
            v = vs[i % len(vs)]
            line = v["line"] if i < len(vs) else v["line"][: v["branches"][0]["at"]] + v["branches"][0]["moves"] if v["branches"] else v["line"]
            b = engine_game(eng, line, 50)
            sans, bb = [], chess.Board()
            for m in b.move_stack:
                sans.append(bb.san(m)); bb.push(m)
            res = b.result(claim_draw=True)
            if res == "*":
                ev = wcp(eng.analyse(b, chess.engine.Limit(depth=14))["score"])
                res = "1-0" if ev > 250 else "0-1" if ev < -250 else "1/2-1/2"
            games.append({
                "id": f"{o['id']}-illustrative-{i+1}", "white": "Stockfish (illustrative)", "black": "Stockfish (illustrative)",
                "event": "Engine-played illustrative game from the main line", "year": "—", "result": res,
                "moves": " ".join(sans), "notes": {str(len(line)): "End of the book line – the engine continues from here."},
                "illustrative": True,
            })
            print("illustrative", o["id"], len(sans), res, flush=True)
        if games:
            out[o["id"]] = games
    json.dump(out, open(os.path.join(ROOT, "src/data/illustrative.json"), "w"), indent=0)


# ---------- demo games ----------
NAMES = ["KnightOwl77", "pawnstorm_ana", "TheRookery", "e4isbest", "BlitzBaron", "QueenSac_Q", "mateinfour", "sicilian_sam",
         "OpenFileOscar", "CastleLong", "zugzwang_zoe", "Bishop_Pair", "endgame_eli", "tempo_tom", "ForkFinder", "gambit_greg"]


def weak_move(eng, b, skill):
    """A ~1000-rated blitz move: usually reasonable, sometimes a slip or a blunder."""
    r = random.random()
    if r < 0.035 * (1.6 - skill):  # outright blunder
        return random.choice(list(b.legal_moves))
    info = eng.analyse(b, chess.engine.Limit(depth=random.choice([2, 3, 4, 6])), multipv=4)
    weights = [0.55 + 0.25 * skill, 0.25, 0.12, 0.08][: len(info)]
    return random.choices(info, weights=weights)[0]["pv"][0]


def demo(data, eng):
    random.seed(42)
    me = "DemoPlayer"
    white_book = [v for o in data for v in o["variations"] if v["side"] == "w" and o["id"] in ("italian", "london", "queens-gambit", "scotch", "vienna")]
    black_book = [v for o in data for v in o["variations"] if v["side"] == "b" and o["id"] in ("caro-kann", "sicilian", "french", "kings-indian", "slav", "scandinavian")]
    games, analyses = [], {}
    rating = 1003
    now = datetime.datetime(2026, 12, 12, 20, 0, tzinfo=datetime.timezone.utc)
    n = 60
    for gi in range(n):
        white = gi % 2 == 0
        opp = random.choice(NAMES)
        opp_rating = rating + random.randint(-60, 60)
        book = random.choice(white_book if white else black_book)
        line = book["line"]
        if book["branches"] and random.random() < 0.4:
            br = random.choice(book["branches"]); line = line[: br["at"]] + br["moves"]
        line = line[: random.randint(6, min(len(line), 14))]
        b = play_line(line)
        base = random.choice([180, 300])
        clocks = {chess.WHITE: float(base), chess.BLACK: float(base)}
        clk = []
        b2 = chess.Board()
        for m in b.move_stack:
            t = b2.turn
            clocks[t] -= random.uniform(0.3, 1.5)
            clk.append(clocks[t]); b2.push(m)
        my_skill = min(1.0, max(0.0, (rating - 900) / 400 + 0.08 + gi * 0.002))  # slowly improving
        result = None
        bad_streak = 0
        while not b.is_game_over() and len(b.move_stack) < 160:
            mine = (b.turn == chess.WHITE) == white
            skill = my_skill if mine else min(1.0, max(0.0, (opp_rating - 900) / 400))
            mv = weak_move(eng, b, skill)
            t = b.turn
            spent = random.uniform(0.3, 1.1) * base / 40 * (1.5 if 10 < len(b.move_stack) < 60 else 0.7)
            clocks[t] = max(0.0, clocks[t] - spent)
            b.push(mv); clk.append(round(clocks[t], 1))
            if clocks[t] <= 0:
                result = "timeout_" + ("w" if t == chess.WHITE else "b"); break
            if len(b.move_stack) % 6 == 0:
                ev = wcp(eng.analyse(b, chess.engine.Limit(depth=8))["score"])
                bad_streak = bad_streak + 1 if abs(ev) > 700 else 0
                if bad_streak >= 2 and random.random() < 0.6:
                    result = "resign_" + ("b" if ev > 0 else "w"); break
        if result is None:
            r = b.result(claim_draw=True)
            if r == "*":
                ev = wcp(eng.analyse(b, chess.engine.Limit(depth=10))["score"])
                r = "1-0" if ev > 300 else "0-1" if ev < -300 else "1/2-1/2"
            winner = {"1-0": "w", "0-1": "b"}.get(r)
            how_w = "checkmated" if b.is_checkmate() else "resigned"
        else:
            loser = result[-1]
            winner = "b" if loser == "w" else "w"
            how_w = "timeout" if result.startswith("timeout") else "resigned"
        res_str = "1-0" if winner == "w" else "0-1" if winner == "b" else "1/2-1/2"
        my_res = "win" if winner == ("w" if white else "b") else "draw" if winner is None else how_w
        opp_res = "win" if winner and my_res != "win" else "agreed" if winner is None else how_w
        end = now - datetime.timedelta(hours=(n - 1 - gi) * 36 + random.randint(0, 20))  # gi 0 = oldest
        delta = 8 if my_res == "win" else 0 if winner is None else -8
        my_r = rating
        rating += delta + random.randint(-2, 3)
        g = chess.pgn.Game()
        wname, bname = (me, opp) if white else (opp, me)
        wr, br_ = (my_r, opp_rating) if white else (opp_rating, my_r)
        g.headers.update({"Event": "Live Chess", "Site": "Chess.com (demo)", "Date": end.strftime("%Y.%m.%d"), "White": wname, "Black": bname,
                          "Result": res_str, "WhiteElo": str(wr), "BlackElo": str(br_), "TimeControl": str(base), "Termination": f"{'demo'}"})
        node = g
        for m, c in zip(b.move_stack, clk):
            node = node.add_variation(m)
            node.set_clock(max(c, 0))
        pgn = str(g)
        gid = f"demo-{n - 1 - gi:03d}"
        games.append({
            "id": gid, "url": "", "pgn": pgn, "time_class": "blitz", "time_control": str(base), "rules": "chess",
            "end_time": int(end.timestamp()),
            "white": {"username": wname, "rating": wr, "result": my_res if white else opp_res},
            "black": {"username": bname, "rating": br_, "result": opp_res if white else my_res},
        })
        # full analysis (depth 11, MultiPV 2) – same shape the browser produces
        ab = chess.Board()
        evals, best, second, lines = [], [], [], []
        positions = [chess.Board()]
        for m in b.move_stack:
            ab.push(m); positions.append(ab.copy())
        for p in positions:
            if p.is_game_over():
                evals.append(10000 if p.is_checkmate() and p.turn == chess.BLACK else -10000 if p.is_checkmate() else 0)
                best.append(""); second.append(None); lines.append(""); continue
            info = eng.analyse(p, chess.engine.Limit(depth=11), multipv=2)
            evals.append(wcp(info[0]["score"]))
            best.append(info[0]["pv"][0].uci())
            lines.append(" ".join(x.uci() for x in info[0]["pv"][:6]))
            second.append(wcp(info[1]["score"]) if len(info) > 1 else None)
        analyses[gid] = {"depth": 11, "evals": evals, "best": best, "second": second, "lines": lines}
        print("demo", gi, res_str, my_res, len(b.move_stack), rating, flush=True)
    json.dump({"username": me, "rating": rating, "games": games, "analyses": analyses},
              open(os.path.join(ROOT, "src/data/demo.json"), "w"), separators=(",", ":"))


if __name__ == "__main__":
    data = json.load(open(sys.argv[1]))
    what = sys.argv[2] if len(sys.argv) > 2 else "all"
    eng = chess.engine.SimpleEngine.popen_uci(ENGINE)
    eng.configure({"Hash": 64, "Threads": 1})
    if what in ("validate", "all"):
        validate(data, eng)
    if what in ("illustrative", "all"):
        illustrative(data, eng)
    if what in ("demo", "all"):
        demo(data, eng)
    eng.quit()
