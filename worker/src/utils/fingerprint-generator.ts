import { randomFromArray } from './random-utils';
import {
  UA_POOL,
  UA_PLATFORM_MAP,
  MOBILE_UA_POOL,
  MOBILE_UA_PLATFORM_MAP,
} from '../constants/user-agents.constant';
import {
  SCREEN_PROFILES,
  MOBILE_SCREEN_PROFILES,
} from '../constants/screen-profiles.constant';

export interface FingerprintProfile {
  ua: string;
  viewport: {
    width: number;
    height: number;
    deviceScaleFactor: number;
    isMobile?: boolean;
    hasTouch?: boolean;
  };
  timezone: string;
  language: string;
  platform: string;
  deviceMemory: number;
  hardwareConcurrency: number;
  isMobile?: boolean;
}

const TIMEZONES = [
  'America/New_York',
  'America/Chicago',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Paris',
  'Asia/Tokyo',
];

const LANGUAGES = [
  'en-US,en;q=0.9',
  'en-GB,en;q=0.9',
  'en-US,en;q=0.8,fr;q=0.7',
];

export function generateFingerprint(deviceType?: string): FingerprintProfile {
  if (deviceType === 'MOBILE') {
    return generateMobileFingerprint();
  }
  return generateDesktopFingerprint();
}

function generateDesktopFingerprint(): FingerprintProfile {
  const ua = randomFromArray(UA_POOL);
  const screen = randomFromArray(SCREEN_PROFILES);
  const platform = UA_PLATFORM_MAP[ua] ?? 'Win32';

  return {
    ua,
    viewport: screen,
    timezone: randomFromArray(TIMEZONES),
    language: randomFromArray(LANGUAGES),
    platform,
    deviceMemory: randomFromArray([4, 8]),
    hardwareConcurrency: randomFromArray([2, 4, 8, 12]),
  };
}

function generateMobileFingerprint(): FingerprintProfile {
  const ua = randomFromArray(MOBILE_UA_POOL);
  const screen = randomFromArray(MOBILE_SCREEN_PROFILES);
  const platform = MOBILE_UA_PLATFORM_MAP[ua] ?? 'Linux armv81';

  return {
    ua,
    viewport: { ...screen, isMobile: true, hasTouch: true },
    timezone: randomFromArray(TIMEZONES),
    language: randomFromArray(LANGUAGES),
    platform,
    deviceMemory: randomFromArray([3, 4, 6, 8]),
    hardwareConcurrency: randomFromArray([4, 8]),
    isMobile: true,
  };
}
