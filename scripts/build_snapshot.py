"""Convert the Loto Intelligence website data folder into the app's snapshot.

Read-only: it never edits the research system, its ledgers or locked forecasts.
It refuses to write a snapshot that fails the same checks the website build uses.

Usage:
  python build_snapshot.py <website data folder> <output snapshot.json>
e.g.
  python build_snapshot.py work/loto7-intelligence/dist/data assets/data/snapshot.json
"""
import json
import sys
from datetime import datetime
from pathlib import Path

SCHEMA = 1


def load(folder, name):
    return json.loads((folder / name).read_text(encoding='utf-8'))


def check_draw(number, mains, bonuses):
    values = list(mains) + list(bonuses)
    if len(mains) != 7 or len(bonuses) != 2 or len(set(values)) != 9 or not all(1 <= n <= 37 for n in values):
        raise ValueError(f'Invalid verified result for draw {number}')


def check_line(name, line):
    if len(line) != 7 or len(set(line)) != 7 or not all(1 <= n <= 37 for n in line):
        raise ValueError(f'Invalid prediction line for {name}')


def when(value):
    return datetime.fromisoformat(value.replace('Z', '+00:00'))


def build(folder):
    summary = load(folder, 'summary.json')
    history = load(folder, 'history.json')
    methods = load(folder, 'methods.json')
    reverse = load(folder, 'reverse-lab.json')

    numbers = [row[0] for row in history]
    if numbers != list(range(1, len(history) + 1)):
        raise ValueError('Draw archive must be complete and chronological')
    for number, _, mains, bonuses in history:
        check_draw(number, mains, bonuses)
    if summary['latest'][0] != history[-1][0]:
        raise ValueError('Latest result does not match the archive')

    nxt = summary['next']
    if nxt['draw'] != history[-1][0] + 1:
        raise ValueError('Next draw must follow the latest verified draw')
    cutoff = when(nxt['cutoff'])
    predictions = []
    for p in nxt['predictions']:
        check_line(p['name'], p['line'])
        registered = when(p['registered'])
        predictions.append({
            'name': p['name'], 'nameJa': p.get('nameJa', p['name']), 'line': sorted(p['line']),
            'registered': p['registered'],
            # Recorded as a fact for display; the app never edits or re-creates a line.
            'lockedBeforeCutoff': registered < cutoff,
        })

    by_draw = {row[0]: row for row in history}
    rev_draws = []
    for row in reverse['draws']:
        actual = by_draw[row['draw']]
        if sorted(row['order']) != list(range(1, 38)) or sorted(row['fair']) != list(range(1, 38)):
            raise ValueError(f"Reverse Lab ranking incomplete for draw {row['draw']}")
        if row['through'] >= row['draw']:
            raise ValueError(f"Reverse Lab ranking for draw {row['draw']} used later results")
        rev_draws.append([row['draw'], row['through'], row['order'], row['fair']])
        if actual[1] != row['date']:
            raise ValueError(f"Reverse Lab date mismatch for draw {row['draw']}")
    up = reverse['upcoming']
    if up['draw'] != nxt['draw'] or up['through'] != history[-1][0]:
        raise ValueError('Reverse Lab upcoming ranking does not match the next draw')

    keep_method = ('group', 'name', 'nameJa', 'status', 'histogram', 'first', 'last', 'draws', 'mean')
    return {
        'schema': SCHEMA,
        'game': 'loto7',
        'publishedAt': summary['publishedAt'],
        'draws': history,
        'latestPrizes': summary.get('prizes'),
        'next': {'draw': nxt['draw'], 'cutoff': nxt['cutoff'], 'predictions': predictions},
        'latestScores': [{k: s.get(k) for k in ('name', 'nameJa', 'group', 'status', 'line', 'matches', 'correct', 'bonus')}
                         for s in summary.get('latestScores', [])],
        'prospective': [{k: m.get(k) for k in keep_method} for m in summary.get('prospectiveMethods', [])],
        'replay': [{k: m.get(k) for k in keep_method} for m in methods],
        'studies': [{'id': s['id'], 'methods': [{k: m.get(k) for k in keep_method} for m in s['methods']]}
                    for s in summary.get('studies', [])],
        'reverse': {
            'model': reverse['model'],
            'stages': reverse['stages'],
            'fairStages': reverse['fairStages'],
            'draws': rev_draws,
            'upcoming': {k: up[k] for k in ('draw', 'date', 'through', 'order', 'absence', 'streak', 'interval') if k in up},
        },
    }


def main():
    source, target = Path(sys.argv[1]), Path(sys.argv[2])
    snapshot = build(source)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(snapshot, ensure_ascii=False, separators=(',', ':'), allow_nan=False), encoding='utf-8')
    print(f"Wrote {target} · draws 1–{snapshot['draws'][-1][0]} · next #{snapshot['next']['draw']} · "
          f"{len(snapshot['next']['predictions'])} locked lines · {target.stat().st_size // 1024} KB")


if __name__ == '__main__':
    main()
