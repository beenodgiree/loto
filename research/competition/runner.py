#!/usr/bin/env python3
"""Autonomous LOTO 7 research competition runner (honest edition).

Rules it follows:
- Only the supplied history is used; features for predicting draw i use ONLY
  draws before i (no future data, no leakage).
- Draws 1-350 are the research/training region, 351-500 is validation (the ONLY
  thing model selection is allowed to look at), 501+ are held out and scored once
  at the end as an independent check.
- Every method is compared to the random baseline of 7 x 7/37 = 1.324324 hits.
- At most 5000 candidate configurations, a few minutes of CPU, 16 GB RAM.
- Successes and failures are both recorded. Nothing is fabricated.

It writes candidate.py (the frozen best, self-contained) and report.json.
"""
from __future__ import annotations

import json
import time
from pathlib import Path

import numpy as np
from scipy import stats

HERE = Path(__file__).resolve().parent
SNAPSHOT = HERE.parent.parent / "assets" / "data" / "snapshot.json"
N, PICK = 37, 7
BASELINE = PICK * PICK / N  # 1.324324...
MAX_CONFIGS = 5000
TIME_BUDGET_S = 300
VAL = range(350, 500)   # draws 351..500 (0-based index of the predicted draw)
EVAL_START = 500        # draws 501..end, held out

FEATURES = ["freq_all", "freq_200", "freq_100", "freq_50", "freq_30", "freq_20",
            "freq_10", "decay_95", "decay_98", "decay_99", "gap", "markov", "momentum"]


def load_matrix() -> np.ndarray:
    draws = sorted(json.loads(SNAPSHOT.read_text())["draws"], key=lambda d: d[0])
    m = np.zeros((len(draws), N), dtype=float)
    for i, d in enumerate(draws):
        for x in d[2]:
            m[i, int(x) - 1] = 1.0
    return m


def zscore(v: np.ndarray) -> np.ndarray:
    s = v.std()
    return (v - v.mean()) / s if s > 1e-9 else v - v.mean()


def feature_vectors(H: np.ndarray) -> np.ndarray:
    """13 z-scored feature columns over the 37 numbers, from history H only."""
    t = len(H)
    cols = []
    for w in (t, 200, 100, 50, 30, 20, 10):
        cols.append(H[-w:].sum(axis=0))
    for a in (0.95, 0.98, 0.99):
        wts = a ** np.arange(t)[::-1]
        cols.append((H * wts[:, None]).sum(axis=0))
    # gap: draws since last seen (bigger = more "overdue")
    gap = np.full(N, t)
    for j in range(N):
        last = np.flatnonzero(H[:, j])
        if len(last):
            gap[j] = t - last[-1]
    cols.append(gap.astype(float))
    # markov: co-occurrence of each number with the most recent draw's numbers
    last_nums = np.flatnonzero(H[-1]) if t else np.array([], dtype=int)
    mk = np.zeros(N)
    for i in range(t):
        row = H[i]
        if row[last_nums].any():
            mk += row
    cols.append(mk)
    # momentum: recent rate minus overall rate
    cols.append(H[-20:].mean(axis=0) - H.mean(axis=0))
    return np.stack([zscore(c) for c in cols], axis=1)  # (37, 13)


def top7_hits(score: np.ndarray, truth: np.ndarray) -> int:
    return int(truth[np.argpartition(score, -PICK)[-PICK:]].sum())


def main() -> None:
    t0 = time.time()
    M = load_matrix()
    n_draws = len(M)
    eval_idx = range(EVAL_START, n_draws)

    # Precompute feature tensors once (this is the costly part, done respecting no-leakage).
    print("Building features (no future data)...")
    idxs = list(VAL) + list(eval_idx)
    Feat = {i: feature_vectors(M[:i]) for i in idxs}
    val_F = np.stack([Feat[i] for i in VAL])            # (nv, 37, 13)
    val_T = np.stack([M[i] for i in VAL])
    eval_F = np.stack([Feat[i] for i in eval_idx])
    eval_T = np.stack([M[i] for i in eval_idx])

    def score_set(F, T, w):
        combined = np.einsum("dij,j->di", F, w)
        order = np.argpartition(combined, -PICK, axis=1)[:, -PICK:]
        hits = np.take_along_axis(T, order, axis=1).sum(axis=1)
        return hits

    rng = np.random.default_rng(0)
    configs = []
    # single features, both signs
    for k in range(len(FEATURES)):
        for sign in (1.0, -1.0):
            w = np.zeros(len(FEATURES)); w[k] = sign
            configs.append(w)
    # random weight blends up to the budget
    while len(configs) < MAX_CONFIGS:
        w = rng.normal(size=len(FEATURES))
        w[rng.random(len(FEATURES)) < 0.4] = 0.0  # sparsify
        if w.any():
            configs.append(w)

    print(f"Testing {len(configs)} candidates on validation (draws 351-500)...")
    results = []
    for w in configs:
        if time.time() - t0 > TIME_BUDGET_S:
            print("  time budget reached, stopping search"); break
        mean_hits = float(score_set(val_F, val_T, w).mean())
        results.append((mean_hits, w))

    results.sort(key=lambda r: -r[0])
    best_val, best_w = results[0]
    n_beat = sum(1 for h, _ in results if h > BASELINE)

    # Frozen. Now the independent, one-time check on held-out draws 501+.
    eval_hits = score_set(eval_F, eval_T, best_w)
    rand_hits = score_set(eval_F, eval_T, rng.normal(size=len(FEATURES)) * 0 + 0)  # placeholder
    # proper random control: random scores per draw
    rc = []
    for _ in range(200):
        rs = rng.random((len(eval_T), N))
        order = np.argpartition(rs, -PICK, axis=1)[:, -PICK:]
        rc.append(np.take_along_axis(eval_T, order, axis=1).sum(axis=1).mean())
    rc = np.array(rc)
    t_stat, p_val = stats.ttest_1samp(eval_hits, BASELINE)

    report = {
        "baseline_random": round(BASELINE, 6),
        "target": 4.0,
        "n_candidates_tested": len(results),
        "candidates_beating_baseline_on_val": n_beat,
        "best_config": {"weights": {FEATURES[k]: round(float(best_w[k]), 3)
                                     for k in range(len(FEATURES)) if abs(best_w[k]) > 1e-9},
                        "validation_mean_hits": round(best_val, 4)},
        "held_out_eval": {
            "draws": f"501-{n_draws}",
            "n": int(len(eval_hits)),
            "mean_hits": round(float(eval_hits.mean()), 4),
            "random_control_mean": round(float(rc.mean()), 4),
            "four_or_more_rate": round(float((eval_hits >= 4).mean()), 4),
            "t_vs_baseline": round(float(t_stat), 3),
            "p_vs_baseline": round(float(p_val), 4),
        },
        "elapsed_s": round(time.time() - t0, 1),
        "verdict": "",
    }
    hv = report["held_out_eval"]
    if hv["mean_hits"] >= 4.0 and hv["p_vs_baseline"] < 0.01:
        report["verdict"] = "Target reached (surprising — re-check for leakage before trusting)."
    elif hv["p_vs_baseline"] < 0.05 and hv["mean_hits"] > BASELINE:
        report["verdict"] = (f"Best method scored {hv['mean_hits']} vs random {BASELINE:.3f}: a tiny "
                             "edge, far below the 4/7 target. Likely luck; not usable to win.")
    else:
        report["verdict"] = (f"No method beat random. Best held-out score {hv['mean_hits']} vs "
                             f"random {BASELINE:.3f}. The 4/7 target is NOT achievable — LOTO 7 is "
                             "an independent random draw.")

    (HERE / "report.json").write_text(json.dumps(report, indent=2))
    write_candidate(best_w)
    print(json.dumps(report, indent=2))


def write_candidate(w: np.ndarray) -> None:
    """Emit a self-contained candidate.py with the frozen weights baked in."""
    weights = ", ".join(repr(round(float(x), 6)) for x in w)
    code = CANDIDATE_TEMPLATE.replace("__WEIGHTS__", weights)
    (HERE / "candidate.py").write_text(code)


CANDIDATE_TEMPLATE = '''"""Frozen LOTO 7 candidate for the independent evaluator.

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
WEIGHTS = np.array([__WEIGHTS__])


def _rows_to_matrix(rows):
    m = np.zeros((len(rows), N), dtype=float)
    for i, r in enumerate(rows):
        nums = [r[k] for k in ("n1", "n2", "n3", "n4", "n5", "n6", "n7")] if isinstance(r, dict) \\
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
'''


if __name__ == "__main__":
    main()
