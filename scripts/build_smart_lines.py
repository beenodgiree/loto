"""Refresh the number-popularity scores used by the Smart Lines page and re-check its data.

Popularity: how many more or fewer 4-match winners there were when each number was drawn,
after allowing for ticket sales. It says what people pick, never what will be drawn.

Usage: python scripts/build_smart_lines.py <Lotto_7 CSV with winner counts> assets/data/smart-lines.json
Needs numpy. Without a CSV argument (only the JSON path) it just checks the file.
"""
import csv
import json
import sys
from itertools import combinations
from math import comb

import numpy as np

P4 = comb(7, 4) * comb(30, 3) / comb(37, 7)


def popularity(path):
    rows = sorted(list(csv.reader(open(path, encoding='utf-8-sig')))[1:], key=lambda r: int(r[0]))
    n = len(rows)
    drawn = np.zeros((n, 37))
    for i, r in enumerate(rows):
        drawn[i, [int(x) - 1 for x in r[2:9]]] = 1
    wins = np.array([[float(r[20 + 2 * k] or 0) for k in range(6)] for r in rows])
    yen = np.array([[float(r[21 + 2 * k] or 0) for k in range(6)] for r in rows])
    # Prizes 3 and 4 get a fixed share of sales within each rule period (changes at draws 251 and 613).
    base = (wins * yen)[:, 2:4].sum(1)
    period = np.digitize(np.arange(1, n + 1), [251, 613])
    y = np.log(wins[:, 4] / (base * P4))
    design = np.hstack([drawn - 7 / 37, np.eye(3)[period]])
    ridge = np.diag([3.0] * 37 + [1e-6] * 3)
    b = np.linalg.solve(design.T @ design + ridge, design.T @ y)[:37]
    return [round(float(v), 4) for v in b - b.mean()], n


def exact_chance(lines):
    """Share of all 10,295,472 draws where at least one line matches 4 or more."""
    draws = np.array(list(combinations(range(37), 7)), dtype=np.uint8)
    hit = np.zeros(len(draws), bool)
    for line in lines:
        member = np.zeros(37, np.uint8)
        member[[n - 1 for n in line]] = 1
        hit |= member[draws].sum(1) >= 4
    return hit.mean()


def main():
    target = sys.argv[-1]
    data = json.load(open(target, encoding='utf-8'))
    if len(sys.argv) == 3:
        data['popularity'], last = popularity(sys.argv[1])
        data['learnedFrom'] = [1, last]
    assert len(data['popularity']) == 37
    for count, designs in data['designs'].items():
        for d in designs:
            assert len(d['lines']) == int(count) and all(len(set(x)) == 7 and 1 <= min(x) and max(x) <= 37 for x in d['lines'])
            assert abs(exact_chance(d['lines']) - d['exact']) < 1e-5, (count, d['exact'])
    json.dump(data, open(target, 'w', encoding='utf-8'), separators=(',', ':'))
    print('Smart Lines data checked:', {k: len(v) for k, v in data['designs'].items()}, 'patterns; popularity from draws', data['learnedFrom'])


if __name__ == '__main__':
    main()
