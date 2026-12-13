import * as THREE from 'three';
import { ease, makeResolver, sampleNum, sampleVec, sampleWeights, type Keys } from './time';
import type { ActorState } from './actors';
import type { Episode, Interaction, Line } from './types';

const BLEND = 0.3; // seconds to cross-fade from one clip to the next

interface CompiledActor {
  path: Keys<number[]>;
  clips: { at: number; name: string }[];
  face: Keys<Record<string, number>>;
  look: Keys<number[]>;
  params: Record<string, Keys<number>>;
}

export interface CompiledShot {
  from: number; to: number;
  p0: THREE.Vector3; p1: THREE.Vector3; l0: THREE.Vector3; l1: THREE.Vector3;
  follow?: string; lens?: number;
}

export interface Caption { from: number; to: number; text: string }

/**
 * Turns the episode JSON into functions of time. Everything is a pure
 * function of t: the same t always gives the same frame. That is what lets
 * us scrub, pause for questions, and render frame-exact video for TikTok.
 */
export class Director {
  readonly end: number;
  readonly lines: Line[];
  readonly shots: CompiledShot[];
  readonly captions: Caption[];
  readonly interactions: (Interaction & { t: number })[];
  readonly titleAt: number;
  readonly setTracks: Record<string, Keys<number>>;
  private actors: Record<string, CompiledActor> = {};

  constructor(readonly ep: Episode) {
    const R = makeResolver(ep.narration.lines, ep.end);
    this.end = R(ep.end);
    this.lines = ep.narration.lines;
    const keys = <T>(rows: [unknown, T, unknown?][] | undefined, f: (r: [unknown, T, unknown?]) => T = (r) => r[1]): Keys<T> =>
      (rows ?? []).map((r) => ({ t: R(r[0] as number | string), v: f(r), i: (r[2] as 'ease' | 'lin' | 'step') ?? 'ease' })).sort((a, b) => a.t - b.t);

    for (const [id, b] of Object.entries(ep.blocking)) {
      this.actors[id] = {
        path: (b.path ?? []).map((r) => ({ t: R(r[0]), v: [r[1], r[2], r[3]], i: r[4] ?? 'ease' })).sort((a, z) => a.t - z.t),
        clips: (b.clips ?? []).map((c) => ({ at: R(c.at), name: c.clip })).sort((a, z) => a.at - z.at),
        face: keys(b.face as [unknown, Record<string, number>, unknown?][]),
        look: (b.look ?? []).map((r) => ({ t: R(r[0]), v: [r[1], r[2]], i: r[3] ?? 'ease' })).sort((a, z) => a.t - z.t),
        params: Object.fromEntries(Object.entries(b.params ?? {}).map(([k, rows]) => [k, keys(rows as [unknown, number, unknown?][])])),
      };
    }
    this.setTracks = Object.fromEntries(Object.entries(ep.setTracks ?? {}).map(([k, rows]) => [k, keys(rows as [unknown, number, unknown?][])]));

    const V = (a: number[]) => new THREE.Vector3(a[0], a[1], a[2]);
    this.shots = ep.camera.map((s) => ({ from: R(s.from), to: R(s.to), p0: V(s.pos[0]), p1: V(s.pos[1]), l0: V(s.look[0]), l1: V(s.look[1]), follow: s.follow, lens: s.lens })).sort((a, b) => a.from - b.from);
    this.interactions = (ep.interactions ?? []).map((i) => ({ ...i, t: R(i.at) })).sort((a, b) => a.t - b.t);
    this.titleAt = ep.titleCard ? R(ep.titleCard.at) : Infinity;
    this.captions = Director.chunk(this.lines);
  }

  /** Bold 2–3 word captions, timed by word count inside each narration line. */
  static chunk(lines: Line[]): Caption[] {
    const out: Caption[] = [];
    for (const l of lines) {
      const w = l.en.split(/\s+/).filter(Boolean);
      const groups: string[] = [];
      for (let i = 0; i < w.length;) { const n = w.length - i === 4 ? 2 : Math.min(3, w.length - i); groups.push(w.slice(i, i + n).join(' ')); i += n; }
      let acc = 0;
      for (const g of groups) {
        const n = g.split(' ').length, a = l.t0 + ((l.t1 - l.t0) * acc) / w.length;
        acc += n;
        out.push({ from: a, to: l.t0 + ((l.t1 - l.t0) * acc) / w.length + 0.15, text: g });
      }
    }
    return out;
  }

  actorIds() { return Object.keys(this.actors); }

  actorState(id: string, t: number): ActorState {
    const a = this.actors[id];
    const p = a.path.length ? sampleVec(a.path, t) : [0, 0, 0];
    let cur: ActorState['cur'] = null, prev: ActorState['prev'] = null, w = 1;
    for (let i = a.clips.length - 1; i >= 0; i--) {
      if (a.clips[i].at <= t) {
        cur = { name: a.clips[i].name, time: t - a.clips[i].at };
        if (i > 0) { prev = { name: a.clips[i - 1].name, time: t - a.clips[i - 1].at }; w = ease((t - a.clips[i].at) / BLEND); }
        break;
      }
    }
    if (w >= 1) prev = null;
    const params: Record<string, number> = {};
    for (const [k, keys] of Object.entries(a.params)) {
      params[k] = sampleNum(keys, t);
      params[k + '_rate'] = sampleNum(keys, t + 0.08) - sampleNum(keys, t - 0.08);
    }
    const lk = a.look.length ? sampleVec(a.look, t) : [0, 0];
    return { t, x: p[0], z: p[1], facing: p[2], prev, cur, w, face: sampleWeights(a.face, t), look: [lk[0], lk[1]], params };
  }

  /** The clips active at t, for the production overlay. */
  activeClips(t: number): Record<string, string> {
    const out: Record<string, string> = {};
    for (const id of this.actorIds()) { const s = this.actorState(id, t); if (s.cur) out[id] = s.cur.name; }
    return out;
  }

  shotAt(t: number) { return this.shots.find((s) => t >= s.from && t < s.to) ?? this.shots[this.shots.length - 1]; }
  captionAt(t: number) { return this.captions.find((c) => t >= c.from && t < c.to)?.text ?? ''; }
  lineAt(t: number) { return this.lines.find((l) => t >= l.t0 - 0.1 && t < l.t1 + 0.3) ?? null; }
}
