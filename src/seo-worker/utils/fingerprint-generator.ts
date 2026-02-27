import { randomFromArray } from './random-utils';
import { UA_POOL, UA_PLATFORM_MAP } from '../constants/user-agents.constant';
import { SCREEN_PROFILES } from '../constants/screen-profiles.constant';

export interface FingerprintProfile {
  ua: string;
  viewport: { width: number; height: number; deviceScaleFactor: number };
  timezone: string;
  language: string;
  platform: string;
  deviceMemory: number;
  hardwareConcurrency: number;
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
const MEMORY_OPTIONS = [4, 8] as const;
const CONCURRENCY_OPTIONS = [2, 4, 8, 12] as const;

export function generateFingerprint(): FingerprintProfile {
  const ua = randomFromArray(UA_POOL);
  const screen = randomFromArray(SCREEN_PROFILES);
  const platform = UA_PLATFORM_MAP[ua] ?? 'Win32';

  return {
    ua,
    viewport: screen,
    timezone: randomFromArray(TIMEZONES),
    language: randomFromArray(LANGUAGES),
    platform,
    deviceMemory: randomFromArray([...MEMORY_OPTIONS]),
    hardwareConcurrency: randomFromArray([...CONCURRENCY_OPTIONS]),
  };
}
