export interface ScreenProfile {
  width: number;
  height: number;
  deviceScaleFactor: number;
}

export const SCREEN_PROFILES: ScreenProfile[] = [
  { width: 1920, height: 1080, deviceScaleFactor: 1 },
  { width: 1366, height: 768, deviceScaleFactor: 1 },
  { width: 1440, height: 900, deviceScaleFactor: 2 },
  { width: 1280, height: 800, deviceScaleFactor: 1 },
  { width: 1600, height: 900, deviceScaleFactor: 1 },
  { width: 2560, height: 1440, deviceScaleFactor: 2 },
];

export const MOBILE_SCREEN_PROFILES: ScreenProfile[] = [
  { width: 375, height: 667, deviceScaleFactor: 2 },     // iPhone SE
  { width: 390, height: 844, deviceScaleFactor: 3 },     // iPhone 14
  { width: 393, height: 852, deviceScaleFactor: 3 },     // iPhone 15
  { width: 412, height: 915, deviceScaleFactor: 2.625 }, // Pixel 7
  { width: 360, height: 800, deviceScaleFactor: 3 },     // Samsung Galaxy
  { width: 414, height: 896, deviceScaleFactor: 2 },     // iPhone XR
];
