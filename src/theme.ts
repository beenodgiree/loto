import { Platform } from 'react-native';
// Colours follow the Loto Intelligence website (dark theme).
// Official results use solid mint; experimental predictions use dashed amber,
// so the two never look alike even without colour (shape + label differ too).
export const C = {
  bg: '#0a1423',
  panel: '#101e30',
  surface: '#17283c',
  border: '#2a4058',
  control: '#576e86',
  text: '#f0f5fb',
  muted: '#aabbd0',
  green: '#69e4b9',
  greenFill: '#62e4b6',
  greenInk: '#08251d',
  tint: '#153c35',
  amber: '#ffc890',
  amberBg: '#3d2923',
  red: '#ff9a9a',
  redBg: '#3a1f27',
};

export const mono = {
  fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'ui-monospace, Menlo, Consolas, monospace' }),
  fontVariant: ['tabular-nums' as const],
};
