"""Descriptive statistics and randomness tests on the draw history.

Every test here asks one question: does the history look different from a fair,
uniform random draw? For a real lottery the honest answer is "no".
"""
from __future__ import annotations

from collections import Counter
from itertools import combinations
from math import log2

import numpy as np
from scipy import stats

from .data import EXPECTED_PER_DRAW, N_NUMBERS, N_PICK, Draw


def _matrix(draws: list[Draw]) -> np.ndarray:
    """Rows = draws, columns = numbers 1..37, 1 if the number was drawn."""
    m = np.zeros((len(draws), N_NUMBERS), dtype=int)
    for i, d in enumerate(draws):
        for n in d.mains:
            m[i, n - 1] = 1
    return m


def frequency(draws: list[Draw]) -> dict:
    """How often each number was drawn, with hot and cold lists."""
    counts = _matrix(draws).sum(axis=0)
    order = np.argsort(-counts)
    return {
        "counts": {int(i + 1): int(counts[i]) for i in range(N_NUMBERS)},
        "hot": [int(i + 1) for i in order[:7]],
        "cold": [int(i + 1) for i in order[-7:]],
        "expected_per_number": round(len(draws) * EXPECTED_PER_DRAW, 1),
    }


def chi_square_uniform(draws: list[Draw]) -> dict:
    """Chi-square test: are all 37 numbers drawn equally often?

    A small p-value would mean some numbers really are favoured. For a fair
    draw p should be unremarkable (not tiny).
    """
    counts = _matrix(draws).sum(axis=0)
    expected = np.full(N_NUMBERS, len(draws) * EXPECTED_PER_DRAW)
    chi2, p = stats.chisquare(counts, expected)
    return {"chi2": round(float(chi2), 2), "dof": N_NUMBERS - 1, "p_value": round(float(p), 4),
            "verdict": "looks uniform" if p > 0.05 else "some numbers favoured"}


def entropy(draws: list[Draw]) -> dict:
    """Shannon entropy of the number frequencies vs the maximum possible.

    A perfectly even draw reaches the maximum (ratio 1.0).
    """
    counts = _matrix(draws).sum(axis=0).astype(float)
    p = counts / counts.sum()
    h = -sum(x * log2(x) for x in p if x > 0)
    hmax = log2(N_NUMBERS)
    return {"entropy_bits": round(h, 4), "max_bits": round(hmax, 4), "ratio": round(h / hmax, 4)}


def runs_test(draws: list[Draw]) -> dict:
    """Wald-Wolfowitz runs test on each number's appear/not series.

    Tests whether a number clusters in time ("hot streaks") instead of
    appearing independently. Counts how many of the 37 numbers look non-random;
    by chance alone about 5% (~2 numbers) will.
    """
    m = _matrix(draws)
    flagged = 0
    for j in range(N_NUMBERS):
        seq = m[:, j]
        n1, n0 = int(seq.sum()), int(len(seq) - seq.sum())
        if n1 < 2 or n0 < 2:
            continue
        runs = 1 + int((seq[1:] != seq[:-1]).sum())
        mu = 1 + 2 * n1 * n0 / (n1 + n0)
        var = 2 * n1 * n0 * (2 * n1 * n0 - n1 - n0) / ((n1 + n0) ** 2 * (n1 + n0 - 1))
        if var > 0 and abs((runs - mu) / var**0.5) > 1.96:
            flagged += 1
    return {"numbers_flagged": flagged, "expected_by_chance": round(0.05 * N_NUMBERS, 1),
            "verdict": "no streak effect" if flagged <= 0.1 * N_NUMBERS else "possible streaks"}


def distributions(draws: list[Draw]) -> dict:
    """Odd/even, high/low, consecutive pairs and sum of the seven numbers."""
    odd, high, consec, sums = [], [], [], []
    for d in draws:
        odd.append(sum(1 for n in d.mains if n % 2))
        high.append(sum(1 for n in d.mains if n > N_NUMBERS / 2))
        consec.append(sum(1 for a, b in zip(d.mains, d.mains[1:]) if b - a == 1))
        sums.append(sum(d.mains))
    return {
        "odd_count_mean": round(float(np.mean(odd)), 2),
        "high_count_mean": round(float(np.mean(high)), 2),
        "has_consecutive_pct": round(100 * float(np.mean([c > 0 for c in consec])), 1),
        "sum_mean": round(float(np.mean(sums)), 1),
        "sum_sd": round(float(np.std(sums)), 1),
        "sum_5_95_pct": [int(np.percentile(sums, 5)), int(np.percentile(sums, 95))],
    }


def top_pairs(draws: list[Draw], k: int = 10) -> dict:
    """Most frequent number pairs, with the count a fair draw would expect.

    Every pair is expected about the same amount; a "hot pair" is luck.
    """
    c: Counter = Counter()
    for d in draws:
        c.update(combinations(d.mains, 2))
    n_pairs = N_NUMBERS * (N_NUMBERS - 1) / 2
    expected = len(draws) * (N_PICK * (N_PICK - 1) / 2) / n_pairs
    return {"expected_per_pair": round(expected, 2),
            "top": [{"pair": list(p), "count": n} for p, n in c.most_common(k)]}


def gaps(draws: list[Draw]) -> dict:
    """Average gap (draws) between appearances of a number vs the expected 37/7."""
    m = _matrix(draws)
    all_gaps = []
    for j in range(N_NUMBERS):
        idx = np.flatnonzero(m[:, j])
        if len(idx) > 1:
            all_gaps.extend(np.diff(idx).tolist())
    return {"mean_gap": round(float(np.mean(all_gaps)), 2), "expected_gap": round(N_NUMBERS / N_PICK, 2)}


def run_all(draws: list[Draw]) -> dict:
    return {
        "frequency": frequency(draws),
        "chi_square_uniform": chi_square_uniform(draws),
        "entropy": entropy(draws),
        "runs_test": runs_test(draws),
        "distributions": distributions(draws),
        "top_pairs": top_pairs(draws),
        "gaps": gaps(draws),
    }
