"""Our own infinity sign for the 3D pin: a lemniscate of Bernoulli drawn with a round pen. No Apple shapes."""
import json, math, sys
SRC, OUTS = sys.argv[1], sys.argv[2:]
d = json.load(open(SRC)); old = d["shapes"]["infinity"]
def points(c):
    x, y, p = c[0], c[1], [(c[0], c[1])]
    for i in range(2, len(c), 2): x += c[i]; y += c[i + 1]; p.append((x, y))
    return p[::3]
def area(p): return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(p, p[1:] + p[:1])) / 2
o = [points(c) for c in old]; xs = [p[0] for p in o[0]]; ys = [p[1] for p in o[0]]
print("size before", min(xs), max(xs), min(ys), max(ys), "areas", [round(area(p)) for p in o])
C, H, TALL = 384 * 32, 34 * 32, 1.32                     # the middle, half the pen, and how round the loops are
A = (max(xs) - min(xs)) / 2 - H                          # as wide as the pin was made for
def mid(t): s, c = math.sin(t), math.cos(t); k = A / (1 + s * s); return k * c, k * s * c * TALL
def side(t, h, e=1e-5):
    (x, y), (a, b), (p, q) = mid(t), mid(t - e), mid(t + e); u, v = p - a, q - b; n = math.hypot(u, v); return x + v / n * h, y - u / n * h
def root(f, lo, hi):
    s = f(lo) > 0
    for _ in range(80):
        m = (lo + hi) / 2
        if (f(m) > 0) == s: lo = m
        else: hi = m
    return lo
def run(f, a, b, n):                                     # n cubic pieces through a smooth curve
    e = (b - a) * 1e-5; w = (b - a) / n; out = []
    for i in range(n):
        s, t = a + i * w, a + (i + 1) * w; P, Q = f(s), f(t); e1, e2 = f(s + e), f(t - e)
        k = w / 3 / e; out.append(((P[0] + (e1[0] - P[0]) * k, P[1] + (e1[1] - P[1]) * k), (Q[0] + (e2[0] - Q[0]) * k, Q[1] + (e2[1] - Q[1]) * k), Q))
    return f(a), out
outer = lambda t: side(t, H); inner = lambda t: side(t, -H)
if outer(0)[0] < inner(0)[0]: outer, inner = inner, outer
t1 = root(lambda t: outer(t)[0], 0, math.pi / 2 - 1e-3 if outer(math.pi / 2 - 1e-3)[0] < 0 else math.pi / 2 + .6)
t2 = root(lambda t: inner(t)[1], .2, math.pi / 2)
flip = lambda p: (-p[0], -p[1])
start, right = run(outer, -t1, t1, 16); left = [tuple(flip(p) for p in piece) for piece in right]
hs, hole = run(inner, -t2, t2, 14); shut = lambda s, pcs: pcs[:-1] + [(pcs[-1][0], pcs[-1][1], s)]
new = [(start, shut(start, right + left)), (flip(hs), shut(flip(hs), [tuple(flip(p) for p in q) for q in hole])), (hs, shut(hs, hole))]
def pack(s, pieces, want):
    if (area([s] + [p[2] for p in pieces]) > 0) != want:  # the same way round as before
        ends = [s] + [p[2] for p in pieces]; pieces = [(pieces[i][1], pieces[i][0], ends[i]) for i in range(len(pieces) - 1, -1, -1)]; s = ends[-1]
    at = [round(C + s[0]), round(C + s[1])]; out = at[:]
    for piece in pieces:
        for p in piece: q = [round(C + p[0]), round(C + p[1])]; out += [q[0] - at[0], q[1] - at[1]]; at = q
    return out
shape = [pack(s, p, area(o[i]) > 0) for i, (s, p) in enumerate(new)]
print("notch y", round(outer(t1)[1] / 32), "hole tip x", round(inner(t2)[0] / 32), "areas", [round(area(points(c))) for c in shape])
d["about"] = d["about"].replace("the app's pins", "Klera's own infinity sign and bulb"); d["shapes"] = {"infinity": shape, "bulb": d["shapes"]["bulb"]}
for f in OUTS: json.dump(d, open(f, "w"), separators=(",", ":"))
