import type { Interp, Line, TimeRef } from './types';

export const ease = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

const REF = /^(L\d+)(\.end)?\s*([+-]\s*\d*\.?\d+)?$/;

/** Builds a function that turns "L3+2.1" style references into seconds. */
export function makeResolver(lines: Line[], endRef?: TimeRef) {
  const byId = new Map(lines.map((l) => [l.id, l]));
  let end = Infinity;
  const resolve = (r: TimeRef): number => {
    if (typeof r === 'number') return r;
    const s = r.trim();
    if (s === 'end') return end;
    if (/^-?\d*\.?\d+$/.test(s)) return parseFloat(s);
    const m = REF.exec(s);
    if (!m) throw new Error(`Unknown time "${r}". Use seconds, "L3", "L3.end", "L3+1.5" or "end".`);
    const line = byId.get(m[1]);
    if (!line) throw new Error(`Time "${r}" names line ${m[1]}, which is not in the narration.`);
    const base = m[2] ? line.t1 : line.t0;
    return base + (m[3] ? parseFloat(m[3].replace(/\s/g, '')) : 0);
  };
  if (endRef !== undefined) end = resolve(endRef);
  return resolve;
}

export type Keys<T> = { t: number; v: T; i: Interp }[];

function locate<T>(keys: Keys<T>, t: number): [number, number] {
  // returns index of segment start and eased progress 0..1
  if (t <= keys[0].t) return [0, 0];
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1], b = keys[i];
    if (t <= b.t) {
      const x = (t - a.t) / Math.max(1e-6, b.t - a.t);
      const k = b.i === 'lin' ? x : b.i === 'step' ? 0 : ease(x);
      return [i - 1, k];
    }
  }
  return [keys.length - 1, 0];
}

export function sampleNum(keys: Keys<number>, t: number): number {
  if (!keys.length) return 0;
  const [i, k] = locate(keys, t);
  const a = keys[i].v, b = (keys[i + 1] ?? keys[i]).v;
  return a + (b - a) * k;
}

export function sampleVec(keys: Keys<number[]>, t: number): number[] {
  if (!keys.length) return [];
  const [i, k] = locate(keys, t);
  const a = keys[i].v, b = (keys[i + 1] ?? keys[i]).v;
  return a.map((x, j) => x + (b[j] - x) * k);
}

/** Expression keys: a missing weight counts as 0, so faces relax back to neutral. */
export function sampleWeights(keys: Keys<Record<string, number>>, t: number): Record<string, number> {
  if (!keys.length) return {};
  const [i, k] = locate(keys, t);
  const a = keys[i].v, b = (keys[i + 1] ?? keys[i]).v;
  const out: Record<string, number> = {};
  for (const n of new Set([...Object.keys(a), ...Object.keys(b)])) out[n] = (a[n] ?? 0) + ((b[n] ?? 0) - (a[n] ?? 0)) * k;
  return out;
}
