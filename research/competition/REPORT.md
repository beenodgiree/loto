# LOTO 7 research competition — report

**Question asked:** can an automated search find a method that averages 4 correct
main numbers out of 7? **Answer: no.** The draw is independent and random.

## Method

- Data: the app's draw history. Features for predicting any draw use only the
  draws **before** it (no future data, no leakage).
- Split: draws 1–350 training, 351–500 validation (used for selection), 501–707
  held out and scored once at the end.
- Search: 5,000 candidate configurations, each a weighted blend of 13 history
  features (frequency over several windows, decay-weighted frequency, gap/"overdue",
  a Markov co-occurrence score, and momentum). Pure numpy/scipy, ~1 second, well
  under the 5-minute and 16 GB limits.
- Baseline: a random top-7 pick averages 7 × 7/37 = **1.3243** correct.

Established frameworks were considered. The search loop is implemented directly
on numpy/scipy/scikit-learn (all audited and already installed); exotic or
unverified packages (OpenEvolve, AutoResearch, Evaloop) were not installed.

## Result

| Stage | Best method | Mean correct / 7 |
| --- | --- | --- |
| Validation (351–500) | tuned blend | **1.59** (looks good) |
| Held-out (501–707) | same frozen method | **1.29** |
| Random control (held-out) | — | 1.32 |
| Target | — | 4.00 |

- 2,120 of 5,000 candidates "beat" random **on validation** — all luck.
- The frozen best scored **1.29** on the held-out draws, **below** random (1.32).
- 4-or-more matches happened on **1.9%** of held-out draws (random does the same).
- Significance vs random: t = −0.45, **p = 0.66** — no real difference.

## Why this is the honest outcome

The gap between validation (1.59) and held-out (1.29) is **overfitting**: with 5,000
tries, some configuration always looks good on past data by chance, then fails on
new draws. This is exactly why the held-out test exists. The 4/7 target is not
achievable, because each LOTO 7 draw is independent — past numbers carry no
information about future ones.

The only real edge remains unchanged: you cannot win more often, but picking
less popular numbers means a win is shared by fewer people. That is what the
app's Smart Lines page already does.

## Files

- `runner.py` — the search (reproducible, seed fixed).
- `candidate.py` — the frozen best, self-contained, `build()/predict()` interface.
- `report.json` — machine-readable results.

_Research and education only. No betting, no guaranteed numbers, no improved odds._
