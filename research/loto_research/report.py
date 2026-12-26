"""Assemble the analysis into a JSON object and a short Markdown summary."""
from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path

from . import ml, montecarlo, stats
from .data import Draw, validate


def build(draws: list[Draw], n_sims: int = 2000) -> dict:
    """Run every module and collect the results into one dict."""
    return {
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "data": validate(draws),
        "statistics": stats.run_all(draws),
        "monte_carlo": montecarlo.simulate(draws, n_sims=n_sims),
        "machine_learning": ml.evaluate(draws),
        "disclaimer": ("For research and education only. LOTO 7 draws are independent and "
                       "random. Nothing here predicts winning numbers or improves the odds."),
    }


def to_markdown(r: dict) -> str:
    d, st, mc, mlr = r["data"], r["statistics"], r["monte_carlo"], r["machine_learning"]
    L = [
        "# LOTO 7 research report",
        f"_Generated {r['generated_at']}_  ",
        f"Draws analysed: **{d['count']}** (#{d['first'][0]}–#{d['last'][0]}). "
        f"Data valid: **{d['ok']}**.",
        "",
        "## Is the draw random?",
        f"- Chi-square (equal numbers): p = **{st['chi_square_uniform']['p_value']}** "
        f"→ {st['chi_square_uniform']['verdict']}.",
        f"- Entropy ratio: **{st['entropy']['ratio']}** (1.0 = perfectly even).",
        f"- Runs test: **{st['runs_test']['numbers_flagged']}** of 37 numbers flagged "
        f"(≈{st['runs_test']['expected_by_chance']} expected by chance) → {st['runs_test']['verdict']}.",
        f"- Monte Carlo ({mc['n_sims']} fair histories): the most-drawn number is at the "
        f"**{mc['real_max_percentile']}th** percentile of random → {mc['note']}",
        "",
        "## Can any model beat random?",
        f"A random top-7 pick scores **{mlr['random_baseline_expected']}** hits per draw on average.",
        f"Tested on the last **{mlr['test_draws']}** draws:",
        "",
        "| Method | Mean hits | 95% CI |",
        "| --- | --- | --- |",
    ]
    for name, v in mlr["models"].items():
        L.append(f"| {name} | {v['mean_hits']} | {v['ci95'][0]}–{v['ci95'][1]} |")
    L += [
        "",
        f"**Result:** {mlr['verdict']}",
        "",
        "## The one honest edge",
        "You cannot win more often, but you can win more *money* when you do win, by",
        "choosing spread-out, less popular numbers so the prize is shared by fewer people.",
        "That is what the app's Smart Lines page already does.",
        "",
        f"> {r['disclaimer']}",
    ]
    return "\n".join(L)


def write(draws: list[Draw], out_dir: str | Path, n_sims: int = 2000) -> dict:
    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    r = build(draws, n_sims=n_sims)
    (out / "report.json").write_text(json.dumps(r, indent=2), encoding="utf-8")
    (out / "report.md").write_text(to_markdown(r), encoding="utf-8")
    return r
