# LOTO 7 research engine

An honest statistical research engine for Japan's LOTO 7. It measures whether
the draw history differs from a fair random draw, and whether any model can
predict future draws better than random.

**It does not predict winning numbers and does not improve anyone's odds.** It
is built to report "no edge" plainly, because that is the truth for an
independent random draw. It is separate from the mobile app and changes nothing
in it.

## What it does

- **Statistics** (`loto_research/stats.py`): number frequency, hot/cold, pairs,
  odd/even, high/low, consecutive, sum spread, gaps, chi-square uniformity test,
  entropy, Wald–Wolfowitz runs test.
- **Monte Carlo** (`montecarlo.py`): thousands of fair random histories, to show
  the real history sits inside the normal random range.
- **Machine learning** (`ml.py`): Random Forest and Logistic Regression, each
  judged against a random top-7 pick (expected 1.324 hits per draw), with a
  chronological train/test split and no data leakage.
- **Report** (`report.py`): one `report.json` for apps and one `report.md` for people.

## Run it (Windows, Python 3.11+)

```bat
cd research
py -3.11 -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
python run_analysis.py
```

On macOS or Linux use `python3 -m venv .venv` and `source .venv/bin/activate`.

By default it reads the app's data at `../assets/data/snapshot.json` and writes
to `research/out/`. You can pass your own file and output folder:

```bat
python run_analysis.py path\to\snapshot.json my_output_folder
```

## Latest result (707 draws, #1–#707)

- Chi-square p = 0.80 — the 37 numbers come up equally often.
- Entropy ratio 0.999 — the spread is as even as random.
- Runs test: 1 of 37 numbers flagged (about 2 expected by chance) — no streaks.
- Monte Carlo: the most-drawn number sits at the 54th percentile of random.
- No model beat a random pick by a meaningful margin.

**Conclusion:** the draw behaves like a fair random draw, and no method predicts
it. The only honest edge is choosing less popular numbers so a win is shared by
fewer people — which the app's Smart Lines page already does.

## Notes

- CPU-only; runs in seconds on a normal laptop with 16 GB RAM.
- No API keys, no paid services, no network calls, no database changes.
- Heavy frameworks (AutoGluon, AutoGen, LangGraph, PyTorch, XGBoost, LightGBM)
  are intentionally not used: on a random draw they reach the same conclusion
  as the lightweight models here. They can be added later for learning if wanted.
