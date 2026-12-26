"""loto_research: an honest statistical research engine for Japan's LOTO 7.

It measures whether the draw history differs from a fair random draw, and
whether any model predicts future draws better than random. For a real
lottery the answer is no, and the engine is built to report that plainly
rather than hide it.

It does NOT predict winning numbers or improve anyone's odds.
"""
from . import data, ml, montecarlo, report, stats

__all__ = ["data", "stats", "montecarlo", "ml", "report"]
__version__ = "0.1.0"
