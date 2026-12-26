"""Frozen LOTO 7 candidate for the independent evaluator.

Self-contained: no files, no network, no subprocess. Only numpy.
Interface:
    predict = build(train_rows)         # train_rows: first 500 draws
    numbers = predict(history)          # history: completed draws only -> 7 ints

Honest note: this ranks numbers from simple history features. On an independent
random draw it scores about 1.3 correct out of 7 (same as random). It does not
and cannot reach 4/7. It is submitted as the best validated configuration, not
as a way to win.
"""
import numpy as np

N, PICK = 37, 7
WEIGHTS = np.array([0.0, 0.470868, 0.0, 0.240262, -0.265136, -1.135581, 0.0, 0.0, -0.877796, 1.001472, 0.0, 0.0, 0.0])


def _rows_to_matrix(rows):
    m = np.zeros((len(rows), N), dtype=float)
    for i, r in enumerate(rows):
        nums = [r[k] for k in ("n1", "n2", "n3", "n4", "n5", "n6", "n7")] if isinstance(r, dict) \
            else list(r[2]) if len(r) > 2 and hasattr(r[2], "__len__") else list(r[2:9])
        for x in nums:
            m[i, int(x) - 1] = 1.0
    return m


def _z(v):
    s = v.std()
    return (v - v.mean()) / s if s > 1e-9 else v - v.mean()


def _features(H):
    t = len(H)
    cols = [H[-w:].sum(axis=0) for w in (t, 200, 100, 50, 30, 20, 10)]
    for a in (0.95, 0.98, 0.99):
        wts = a ** np.arange(t)[::-1]
        cols.append((H * wts[:, None]).sum(axis=0))
    gap = np.full(N, t, dtype=float)
    for j in range(N):
        last = np.flatnonzero(H[:, j])
        if len(last):
            gap[j] = t - last[-1]
    cols.append(gap)
    last_nums = np.flatnonzero(H[-1]) if t else np.array([], dtype=int)
    mk = np.zeros(N)
    for i in range(t):
        if H[i][last_nums].any():
            mk += H[i]
    cols.append(mk)
    cols.append(H[-20:].mean(axis=0) - H.mean(axis=0))
    return np.stack([_z(c) for c in cols], axis=1)


def build(train_rows):
    def predict(history):
        H = _rows_to_matrix(history)
        if len(H) < 10:
            return list(range(1, 8))  # not enough history yet
        score = _features(H) @ WEIGHTS
        top = np.argpartition(score, -PICK)[-PICK:]
        return sorted(int(i + 1) for i in top)
    return predict
