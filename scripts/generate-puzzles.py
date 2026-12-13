#!/usr/bin/env python3
"""Generate engine-verified puzzles from Stockfish self-play.

Output rows use the Lichess CSV convention so imported data is drop-in:
  [id, fen, "uci uci ...", rating, "themes", "openingTag"]
moves[0] is the opponent's move; the solver plays moves[1], [3], ...

Usage: pip install chess && python3 scripts/generate-puzzles.py [count]
"""
import json, os, random, sys, time, hashlib
from multiprocessing import Process, Queue
import chess, chess.engine

ENGINE = os.environ.get("STOCKFISH", "/usr/games/stockfish")
OUT = os.path.join(os.path.dirname(__file__), "..", "public", "puzzles")
VAL = {chess.PAWN: 1, chess.KNIGHT: 3, chess.BISHOP: 3, chess.ROOK: 5, chess.QUEEN: 9, chess.KING: 100}
LINES = {
  "italian": "e4 e5 Nf3 Nc6 Bc4 Bc5", "ruy-lopez": "e4 e5 Nf3 Nc6 Bb5 a6", "scotch": "e4 e5 Nf3 Nc6 d4 exd4",
  "vienna": "e4 e5 Nc3 Nf6 f4", "kings-gambit": "e4 e5 f4 exf4", "queens-gambit": "d4 d5 c4 e6", "london": "d4 d5 Bf4 Nf6",
  "catalan": "d4 Nf6 c4 e6 g3", "english": "c4 e5 Nc3 Nf6", "sicilian": "e4 c5 Nf3 d6 d4 cxd4", "french": "e4 e6 d4 d5",
  "caro-kann": "e4 c6 d4 d5", "scandinavian": "e4 d5 exd5 Qxd5", "pirc": "e4 d6 d4 Nf6 Nc3 g6", "kings-indian": "d4 Nf6 c4 g6 Nc3 Bg7",
  "nimzo-indian": "d4 Nf6 c4 e6 Nc3 Bb4", "slav": "d4 d5 c4 c6", "dutch": "d4 f5", "grunfeld": "d4 Nf6 c4 g6 Nc3 d5",
  "benoni": "d4 Nf6 c4 c5 d5 e6", "budapest": "d4 Nf6 c4 e5", "danish": "e4 e5 d4 exd4 c3", "smith-morra": "e4 c5 d4 cxd4 c3",
  "englund": "d4 e5", "fried-liver": "e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5", "stafford": "e4 e5 Nf3 Nf6 Nxe5 Nc6",
}

def cp(score, turn):
    s = score.pov(turn)
    if s.is_mate():
        return 10000 - s.mate() * 10 if s.mate() > 0 else -10000 - s.mate() * 10
    return s.score()

def analyse(eng, board, depth, multipv=2):
    return eng.analyse(board, chess.engine.Limit(depth=depth), multipv=multipv)

def hanging(board, sq):
    p = board.piece_at(sq)
    att = board.attackers(not p.color, sq)
    if not att: return False
    if not board.attackers(p.color, sq): return True
    return min(VAL[board.piece_at(a).piece_type] for a in att) < VAL[p.piece_type]

def themes_for(start, line, mate):
    """start: position with the solver to move; line: solver-first move list."""
    t, b, me = [], start.copy(), start.turn
    first = line[0]
    victim = b.piece_at(first.to_square)
    if mate:
        n = (len(line) + 1) // 2
        t += ["mate", f"mateIn{min(n,5)}"]
        end = start.copy()
        for m in line: end.push(m)
        k = end.king(not me)
        if chess.square_rank(k) == (7 if me == chess.WHITE else 0):
            chk = [s for s in end.checkers() if end.piece_at(s).piece_type in (chess.ROOK, chess.QUEEN) and chess.square_rank(s) == chess.square_rank(k)]
            if chk: t.append("backRankMate")
    if victim and hanging(start, first.to_square): t.append("hangingPiece")
    for i in range(0, len(line), 2):
        mv = line[i]
        before = b.copy(); b.push(mv)
        piece = b.piece_at(mv.to_square)
        hit = [s for s in b.attacks(mv.to_square) if b.piece_at(s) and b.piece_at(s).color != me
               and (b.piece_at(s).piece_type == chess.KING or VAL[b.piece_at(s).piece_type] > VAL[piece.piece_type] or (not b.attackers(not me, s) and VAL[b.piece_at(s).piece_type] >= 3))]
        if len(hit) >= 2: t.append("fork")
        # discovered attack: a friendly slider gains a new target once the mover leaves
        for s in chess.SquareSet(b.occupied_co[me]):
            if s == mv.to_square or b.piece_at(s).piece_type not in (chess.BISHOP, chess.ROOK, chess.QUEEN): continue
            for x in b.attacks(s) - before.attacks(s):
                q = b.piece_at(x)
                if q and q.color != me and (q.piece_type == chess.KING or VAL[q.piece_type] >= 5): t.append("discoveredAttack")
        if piece.piece_type in (chess.BISHOP, chess.ROOK, chess.QUEEN):
            for x in b.attacks(mv.to_square):
                q = b.piece_at(x)
                if not q or q.color == me: continue
                ray = chess.SquareSet.ray(mv.to_square, x)
                behind = [y for y in ray if b.piece_at(y) and x in chess.SquareSet.between(mv.to_square, y) and len(chess.SquareSet.between(x, y) & chess.SquareSet(b.occupied)) == 0]
                for y in behind:
                    r = b.piece_at(y)
                    if r.color == me: continue
                    if VAL[r.piece_type] > VAL[q.piece_type] and VAL[r.piece_type] >= 5: t.append("pin")
                    elif VAL[q.piece_type] > VAL[r.piece_type] >= 3: t.append("skewer")
        if i + 1 < len(line):
            reply = line[i+1]
            dragged = b.piece_at(reply.from_square)
            guarded = chess.SquareSet(b.attacks(reply.from_square)) & chess.SquareSet(b.occupied_co[not me])
            if i + 2 < len(line) and b.is_capture(reply) and reply.to_square == mv.to_square and line[i+2].to_square in guarded and dragged:
                t.append("deflection")
            b.push(reply)
    if len(chess.SquareSet(start.occupied)) - len(start.pieces(chess.PAWN, True)) - len(start.pieces(chess.PAWN, False)) <= 6: t.append("endgame")
    if any(m.promotion for m in line): t.append("promotion")
    if not mate and not t: t.append("advantage")
    return sorted(set(t))

def rating_for(start, line, themes, shallow_found):
    n = (len(line) + 1) // 2
    r = 700 + (n - 1) * 260
    first = line[0]
    if not start.is_capture(first): r += 150
    if not start.gives_check(first) and not start.is_capture(first): r += 200
    if not shallow_found: r += 350
    if "hangingPiece" in themes: r -= 200
    if "mateIn1" in themes: r = 600
    moved = start.piece_at(first.from_square)
    after = start.copy(); after.push(first)
    if after.attackers(after.turn, first.to_square) and VAL[moved.piece_type] >= 3 and not start.piece_at(first.to_square): r += 250
    return max(450, min(2300, r + random.randint(-70, 70)))

def extract(eng, prev, move):
    board = prev.copy(); board.push(move)
    if board.is_game_over(): return None
    me = board.turn
    info = analyse(eng, board, 12)
    best = cp(info[0]["score"], me)
    if best < 180: return None
    second = cp(info[1]["score"], me) if len(info) > 1 else -20000
    if best - second < 200 or (second > 350 and best < 9000): return None
    before = analyse(eng, prev, 8, 1)[0]
    if cp(before["score"], me) > best - 150: return None  # opponent's move must be the mistake
    line, b, mate = [], board.copy(), best > 9000
    while len(line) < (9 if mate else 7):
        inf = analyse(eng, b, 12)
        s1 = cp(inf[0]["score"], me)
        s2 = cp(inf[1]["score"], me) if len(inf) > 1 else -20000
        if line and not mate and (s1 - s2 < 180 or not (b.is_capture(inf[0]["pv"][0]) or b.gives_check(inf[0]["pv"][0]) or s1 - s2 > 300)): break
        if line and mate and s2 > 9000 and len(line) < 8:
            pass  # several mates: keep the engine's fastest
        m = inf[0]["pv"][0]; line.append(m); b.push(m)
        if b.is_game_over(): break
        rep = analyse(eng, b, 10, 1)[0]["pv"][0]
        line.append(rep); b.push(rep)
        if b.is_game_over(): break
    if len(line) % 2 == 0: line = line[:-1]
    if not line: return None
    if mate:
        end = board.copy()
        for m in line: end.push(m)
        if not end.is_checkmate(): return None
    shallow = analyse(eng, board, 2, 1)[0]["pv"][0] == line[0]
    th = themes_for(board, line, mate)
    return board, line, th, rating_for(board, line, th, shallow)

def worker(seed, q):
    random.seed(seed)
    eng = chess.engine.SimpleEngine.popen_uci(ENGINE)
    eng.configure({"Hash": 64, "Threads": 1})
    ids = list(LINES)
    while True:
        tag = random.choice(ids + [""] * 4)
        board = chess.Board()
        for san in LINES.get(tag, "").split(): board.push_san(san)
        last_found = -10
        for ply in range(120):
            if board.is_game_over(): break
            infos = analyse(eng, board, random.choice([4, 6, 8]), 4)
            r = random.random()
            if r < 0.10: mv = random.choice(list(board.legal_moves))  # deliberate blunders create tactics
            elif r < 0.45: mv = random.choice(infos)["pv"][0]
            else: mv = infos[0]["pv"][0]
            prev = board.copy(); board.push(mv)
            if abs(cp(infos[0]["score"], chess.WHITE)) > 1500 and random.random() < 0.15: break
            if ply - last_found < 4: continue
            got = extract(eng, prev, mv)
            if got:
                pos, line, th, rating = got
                last_found = ply
                uci = " ".join([mv.uci()] + [m.uci() for m in line])
                pid = "G" + hashlib.sha1((prev.fen() + uci).encode()).hexdigest()[:7]
                q.put([pid, prev.fen(), uci, rating, " ".join(th), tag if ply < 30 else ""])

def save(rows):
    os.makedirs(OUT, exist_ok=True)
    rows = sorted(rows, key=lambda r: r[3])
    size = 250
    shuffled = rows[:]; random.Random(1).shuffle(shuffled)
    chunks = [shuffled[i:i+size] for i in range(0, len(shuffled), size)]
    for f in os.listdir(OUT):
        if f.startswith("chunk-"): os.remove(os.path.join(OUT, f))
    index = {"source": "generated", "total": len(rows), "chunks": []}
    for i, c in enumerate(chunks):
        name = f"chunk-{i:03}.json"
        json.dump(c, open(os.path.join(OUT, name), "w"), separators=(",", ":"))
        index["chunks"].append({"file": name, "count": len(c)})
    json.dump(index, open(os.path.join(OUT, "index.json"), "w"))

if __name__ == "__main__":
    target = int(sys.argv[1]) if len(sys.argv) > 1 else 3000
    minutes = float(sys.argv[2]) if len(sys.argv) > 2 else 90
    q = Queue()
    procs = [Process(target=worker, args=(s, q), daemon=True) for s in range(max(1, os.cpu_count()))]
    for p in procs: p.start()
    rows, seen, t0, last = [], set(), time.time(), 0
    while len(rows) < target and time.time() - t0 < minutes * 60:
        try: r = q.get(timeout=30)
        except Exception: continue
        key = r[1].split()[0] + r[2].split()[1]
        if key in seen: continue
        seen.add(key); rows.append(r)
        if len(rows) - last >= 100:
            last = len(rows); save(rows); print(len(rows), int(time.time() - t0), flush=True)
    save(rows); print("done", len(rows))
