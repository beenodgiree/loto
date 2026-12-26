"""Load and validate LOTO 7 draw history.

A draw is [draw_number, "YYYY-MM-DD", [7 main numbers], [2 bonus numbers]].
The numbers are 1..37. Seven are drawn; two bonus numbers follow.
"""
from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path

N_NUMBERS = 37          # the pool is 1..37
N_PICK = 7              # seven main numbers per draw
EXPECTED_PER_DRAW = N_PICK / N_NUMBERS  # 7/37, chance a given number appears


@dataclass(frozen=True)
class Draw:
    number: int
    date: str
    mains: tuple[int, ...]
    bonus: tuple[int, ...]


def load_draws(snapshot_path: str | Path) -> list[Draw]:
    """Read draws from the app's snapshot.json, sorted oldest first."""
    raw = json.loads(Path(snapshot_path).read_text(encoding="utf-8"))["draws"]
    draws = [Draw(int(d[0]), str(d[1]), tuple(sorted(int(x) for x in d[2])), tuple(int(x) for x in d[3])) for d in raw]
    draws.sort(key=lambda d: d.number)
    return draws


def validate(draws: list[Draw]) -> dict:
    """Check the records and report problems, instead of trusting the file blindly."""
    problems: list[str] = []
    seen: set[int] = set()
    for d in draws:
        if d.number in seen:
            problems.append(f"duplicate draw #{d.number}")
        seen.add(d.number)
        if len(set(d.mains)) != N_PICK:
            problems.append(f"draw #{d.number}: not 7 unique main numbers")
        if any(not 1 <= n <= N_NUMBERS for n in d.mains + d.bonus):
            problems.append(f"draw #{d.number}: a number is outside 1..37")
    numbers = [d.number for d in draws]
    missing = sorted(set(range(numbers[0], numbers[-1] + 1)) - set(numbers)) if numbers else []
    return {
        "count": len(draws),
        "first": (draws[0].number, draws[0].date) if draws else None,
        "last": (draws[-1].number, draws[-1].date) if draws else None,
        "missing_draw_numbers": missing,
        "problems": problems,
        "ok": not problems and not missing,
    }
