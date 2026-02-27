/** Box-Muller: returns gaussian sample clamped to [min, max], integer ms */
export function gaussianDelay(
  mean: number,
  stdDev: number,
  min = 0,
  max = Infinity,
): number {
  const u1 = Math.random() || 1e-10; // avoid log(0)
  const u2 = Math.random();
  const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  return Math.round(Math.min(max, Math.max(min, mean + z * stdDev)));
}

export const sleep = (ms: number): Promise<void> =>
  new Promise((r) => setTimeout(r, ms));

export function randomFromArray<T>(arr: T[]): T {
  if (arr.length === 0) throw new Error('randomFromArray: empty array');
  return arr[Math.floor(Math.random() * arr.length)];
}

export function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function randomBool(probability = 0.5): boolean {
  return Math.random() < probability;
}
