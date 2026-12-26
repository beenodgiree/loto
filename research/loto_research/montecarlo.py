"""Monte Carlo baseline: simulate many fair random histories.

The point is to show the real history sits inside the range a fair draw
produces. If the real numbers are ordinary next to thousands of random
histories, then no pattern is really there to find.
"""
from __future__ import annotations

import numpy as np

from .data import EXPECTED_PER_DRAW, N_NUMBERS, N_PICK, Draw


def _random_history(n_draws: int, rng: np.random.Generator) -> np.ndarray:
    """One fair history: each draw is 7 distinct numbers from 1..37."""
    m = np.zeros((n_draws, N_NUMBERS), dtype=int)
    for i in range(n_draws):
        pick = rng.choice(N_NUMBERS, size=N_PICK, replace=False)
        m[i, pick] = 1
    return m


def simulate(draws: list[Draw], n_sims: int = 2000, seed: int = 0) -> dict:
    """Compare the real history's spread of number counts to random histories.

    max_count is how often the most-drawn number came up. If the real max sits
    near the middle of the random maxes (percentile near 50), it is unremarkable.
    """
    rng = np.random.default_rng(seed)
    n = len(draws)

    real = np.zeros((n, N_NUMBERS), dtype=int)
    for i, d in enumerate(draws):
        for num in d.mains:
            real[i, num - 1] = 1
    real_counts = real.sum(axis=0)
    real_max, real_spread = int(real_counts.max()), float(real_counts.std())

    sim_max = np.empty(n_sims)
    sim_spread = np.empty(n_sims)
    for s in range(n_sims):
        c = _random_history(n, rng).sum(axis=0)
        sim_max[s] = c.max()
        sim_spread[s] = c.std()

    return {
        "n_sims": n_sims,
        "real_max_count": real_max,
        "random_max_count_mean": round(float(sim_max.mean()), 1),
        "real_max_percentile": round(float((sim_max < real_max).mean() * 100), 1),
        "real_spread": round(real_spread, 2),
        "random_spread_mean": round(float(sim_spread.mean()), 2),
        "real_spread_percentile": round(float((sim_spread < real_spread).mean() * 100), 1),
        "note": "Percentiles near 50 mean the real history looks like a fair random one.",
        "expected_per_number": round(n * EXPECTED_PER_DRAW, 1),
    }
