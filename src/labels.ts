// Japanese for the fixed research labels that come with the data.
// Method names themselves are technical model identifiers and stay as the research system named them.

const GROUP_JA: Record<string, string> = {
  'Consistency study': '一貫性の検証',
  'Error transfer study': '誤差の引き継ぎ検証',
  'Frozen benchmark': '凍結ベンチマーク',
  'Locked forecast': '登録済み予測',
  Registered: '登録済み',
  'Registered optimization': '登録済み最適化',
  'Registered shadow': '登録済みシャドー',
  'Sequential research': '逐次研究',
  'V2 extended comparisons': 'V2拡張比較',
  'Venue study': '会場の検証',
  'Version 1 · development': 'バージョン1 · 開発',
  'Version 1 · historical': 'バージョン1 · 過去データ',
  'Version 2 · historical': 'バージョン2 · 過去データ',
  'Version 3 · historical': 'バージョン3 · 過去データ',
  'Version 4 · development': 'バージョン4 · 開発',
  'Version 4 · historical': 'バージョン4 · 過去データ',
  'Weather study': '天気の検証',
};

const STATUS_JA: Record<string, string> = {
  Archived: '保管済み',
  Benchmark: 'ベンチマーク',
  Control: '対照',
  Experimental: '実験中',
  Rejected: '不採用',
  Scored: '採点済み',
};

export const groupLabel = (g: string | null | undefined, lang: 'en' | 'ja') =>
  !g ? '' : lang === 'ja' ? GROUP_JA[g] ?? g : g;

export const statusLabel = (s: string, lang: 'en' | 'ja') => (lang === 'ja' ? STATUS_JA[s] ?? s : s);
