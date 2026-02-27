export interface DelayPreset {
  mean: number;
  std: number;
  min: number;
  max: number;
}

export type DelayKey =
  | 'navigation'
  | 'scroll'
  | 'keypress'
  | 'clickPre'
  | 'pageWait';

export const DELAY_PRESETS: Record<DelayKey, DelayPreset> = {
  navigation: { mean: 2000, std: 500, min: 800, max: 5000 },
  scroll: { mean: 800, std: 200, min: 300, max: 2000 },
  keypress: { mean: 85, std: 30, min: 40, max: 250 },
  clickPre: { mean: 250, std: 80, min: 100, max: 500 },
  pageWait: { mean: 8000, std: 2000, min: 4000, max: 18000 },
};
