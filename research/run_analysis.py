#!/usr/bin/env python3
"""Run the full LOTO 7 research engine and write a report.

Usage:
    python run_analysis.py [snapshot.json] [output_dir]

Defaults to the app's bundled data and ./out.
"""
from __future__ import annotations

import sys
from pathlib import Path

from loto_research import data, report

HERE = Path(__file__).resolve().parent
DEFAULT_SNAPSHOT = HERE.parent / "assets" / "data" / "snapshot.json"


def main() -> None:
    snapshot = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_SNAPSHOT
    out_dir = Path(sys.argv[2]) if len(sys.argv) > 2 else HERE / "out"

    draws = data.load_draws(snapshot)
    v = data.validate(draws)
    print(f"Loaded {v['count']} draws (#{v['first'][0]}-#{v['last'][0]}). Valid: {v['ok']}")
    if v["problems"] or v["missing_draw_numbers"]:
        print("  problems:", v["problems"][:5])
        print("  missing:", v["missing_draw_numbers"][:10])

    r = report.write(draws, out_dir)
    print(f"\nWrote {out_dir/'report.json'} and {out_dir/'report.md'}\n")
    print(report.to_markdown(r))


if __name__ == "__main__":
    main()
