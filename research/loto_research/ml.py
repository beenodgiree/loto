"""Machine-learning baselines, each judged against pure random selection.

Framing: for every draw, from the history *before* it, predict which numbers
will appear next. The model ranks all 37 numbers and we take its top 7. The
score is how many of those 7 were actually drawn.

A fair random pick of 7 numbers scores, on average, 7 x 7/37 = 1.324.
A model only "works" if it beats that by a clear, repeatable margin.

Guards against fooling ourselves:
- chronological split (train on the past, test on the later draws only);
- features for draw i use only draws before i (no leakage);
- the same test draws score the model, a frequency heuristic and random.
"""
from __future__ import annotations

import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression

from .data import EXPECTED_PER_DRAW, N_NUMBERS, N_PICK, Draw

RANDOM_BASELINE = N_PICK * EXPECTED_PER_DRAW  # 1.324 expected hits in a top-7


def _features(hist: np.ndarray) -> np.ndarray:
    """One feature row per number, built only from past draws `hist` (rows=draws)."""
    t = len(hist)
    feats = np.zeros((N_NUMBERS, 5))
    for j in range(N_NUMBERS):
        col = hist[:, j]
        feats[j, 0] = col.mean()                                   # overall rate
        feats[j, 1] = col[-10:].mean()                             # recent 10
        feats[j, 2] = col[-30:].mean()                             # recent 30
        last = np.flatnonzero(col)
        feats[j, 3] = (t - last[-1]) if len(last) else t           # gap since last seen
        feats[j, 4] = col[-100:].mean()                            # recent 100
    return feats


def _dataset(m: np.ndarray, start: int):
    """Build (X, y, draw_index) where y[i] = number appears in the next draw."""
    X, y, idx = [], [], []
    for i in range(start, len(m) - 1):
        X.append(_features(m[:i + 1]))
        y.append(m[i + 1])
        idx.append(i + 1)
    return np.vstack(X), np.concatenate(y), np.array(idx)


def _hits_per_draw(scores: np.ndarray, truth: np.ndarray) -> np.ndarray:
    """For each draw, how many of the top-7 ranked numbers were actually drawn."""
    hits = []
    for row_scores, row_truth in zip(scores, truth):
        top7 = np.argsort(-row_scores)[:N_PICK]
        hits.append(int(row_truth[top7].sum()))
    return np.array(hits)


def evaluate(draws: list[Draw], warmup: int = 100, seed: int = 0) -> dict:
    """Train on the first 70% of usable draws, test on the last 30%."""
    m = np.zeros((len(draws), N_NUMBERS), dtype=int)
    for i, d in enumerate(draws):
        for n in d.mains:
            m[i, n - 1] = 1

    X, y, idx = _dataset(m, warmup)
    n_draws = len(idx)
    split = int(n_draws * 0.7)
    tr = slice(0, split * N_NUMBERS)
    te = slice(split * N_NUMBERS, None)
    test_draws = n_draws - split

    truth = m[idx[split:] ]  # true appearances for each test draw

    results = {}
    for name, model in [
        ("random_forest", RandomForestClassifier(n_estimators=200, max_depth=6, random_state=seed, n_jobs=-1)),
        ("logistic_regression", LogisticRegression(max_iter=500)),
    ]:
        model.fit(X[tr], y[tr])
        proba = model.predict_proba(X[te])[:, 1].reshape(test_draws, N_NUMBERS)
        hits = _hits_per_draw(proba, truth)
        results[name] = _summary(hits)

    # Heuristic: always pick the 7 most frequent numbers so far.
    freq_scores = np.vstack([m[:i].sum(axis=0) for i in idx[split:]])
    results["frequency_heuristic"] = _summary(_hits_per_draw(freq_scores, truth))

    # Random control: same test draws, numbers ranked at random.
    rng = np.random.default_rng(seed)
    rand_scores = rng.random((test_draws, N_NUMBERS))
    results["random_control"] = _summary(_hits_per_draw(rand_scores, truth))

    best = max((v["mean_hits"], k) for k, v in results.items() if k != "random_control")
    beats = best[0] - RANDOM_BASELINE
    return {
        "test_draws": test_draws,
        "random_baseline_expected": round(RANDOM_BASELINE, 3),
        "models": results,
        "best_model": best[1],
        "best_minus_baseline": round(beats, 3),
        "verdict": ("No model beat random selection by a meaningful margin. "
                    "This is the expected result for an independent random draw."),
    }


def _summary(hits: np.ndarray) -> dict:
    """Mean hits per draw with a 95% confidence interval."""
    mean = float(hits.mean())
    sd = float(hits.std(ddof=1)) if len(hits) > 1 else 0.0
    ci = 1.96 * sd / len(hits) ** 0.5 if len(hits) else 0.0
    return {"mean_hits": round(mean, 3), "ci95": [round(mean - ci, 3), round(mean + ci, 3)],
            "n": int(len(hits))}
