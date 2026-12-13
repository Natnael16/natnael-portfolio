/**
 * Shekla episode format, version 0.1.
 *
 * An episode is data, not video. Writers and directors edit this JSON (later
 * through Shekla Studio); the player turns it into a 3D clay film in real time.
 * The full contract, with field-by-field notes, is in /schema/episode.schema.json.
 */

/**
 * A moment in the episode. Either seconds, or a reference to a narration line
 * so that animation stays locked to the voice when the narration is re-recorded:
 *   "L3"        start of line L3
 *   "L3.end"    end of line L3
 *   "L3+2.1"    2.1 s after line L3 starts
 *   "L3.end-.5" half a second before line L3 ends
 *   "end"       the end of the episode
 */
export type TimeRef = number | string;

/** Easing between two keys. Default is a soft ease-in-out. */
export type Interp = 'ease' | 'lin' | 'step';

export type NumKey = [TimeRef, number, Interp?];
export type Vec3 = [number, number, number];

export interface Localized { en: string; am: string }

export interface Source {
  id: string;
  title: string;
  /** Where exactly the story comes from: book, chapter, page. */
  ref: string;
  /** Copyright status. Nothing ships without a "cleared" or "public-domain" status. */
  rights: 'public-domain' | 'cleared' | 'pending' | 'oral-tradition';
  note?: string;
}

export interface Line {
  id: string;
  t0: number;
  t1: number;
  am: string;
  en: string;
  /** The source id this sentence is based on. Every line must have one. */
  source: string;
}

export interface CastMember {
  /** Short id used inside this episode, e.g. "yared". */
  id: string;
  /** Character id from /content/characters.json (the shared character bank). */
  character: string;
}

export interface ClipCue {
  at: TimeRef;
  /** A clip name from /content/actions.json, e.g. "walk", "sit_down", "pray". */
  clip: string;
}

export interface Blocking {
  /** Where the actor stands: [time, x, z, facing in radians]. */
  path?: [TimeRef, number, number, number, Interp?][];
  /** Which body animation plays from when. Clips blend into each other. */
  clips?: ClipCue[];
  /** Facial expression weights from /content/actions.json "face". */
  face?: [TimeRef, Record<string, number>, Interp?][];
  /** Where the eyes and head look: [time, sideways -1..1, up -1..1]. */
  look?: [TimeRef, number, number, Interp?][];
  /** Extra numeric controls a rig exposes (e.g. the caterpillar's climb height). */
  params?: Record<string, NumKey[]>;
}

export interface Shot {
  from: TimeRef;
  to: TimeRef;
  /** Camera position at the start and end of the shot. */
  pos: [Vec3, Vec3];
  /** What the camera looks at, start and end. */
  look: [Vec3, Vec3];
  /** Keep this actor in frame vertically (e.g. a climbing caterpillar). */
  follow?: string;
  lens?: number;
}

export interface Interaction {
  at: TimeRef;
  type: 'predict' | 'question' | 'feeling';
  /** Who asks. The story buddy never speaks inside holy scenes. */
  buddy: string;
  prompt: Localized;
  choices?: Localized[];
}

export interface Episode {
  format: 'shekla.episode/0.1';
  id: string;
  title: Localized;
  status: 'prototype' | 'draft' | 'in-review' | 'approved';
  /** Who approved the script and the theology. Required before release. */
  approvals: { script: string | null; church: string | null };
  sources: Source[];
  narration: { src: string; voice: string; lines: Line[] };
  set: string;
  cast: CastMember[];
  blocking: Record<string, Blocking>;
  /** Tracks on named set pieces, e.g. "fruit.scale". */
  setTracks?: Record<string, NumKey[]>;
  camera: Shot[];
  interactions?: Interaction[];
  titleCard?: { at: TimeRef; text: Localized };
  end: TimeRef;
}

export interface CharacterDef {
  id: string;
  name: Localized;
  rig: 'humanoid' | 'caterpillar' | 'quadruped';
  /** Path to the artist's .glb. Null until delivered: the player draws a clay stand-in. */
  model: string | null;
  /** Clips this character's model actually contains. */
  clips: string[];
  face: string[];
  /** Colours for the clay stand-in. */
  standIn?: Record<string, string>;
  approved?: { by: string; date: string } | null;
}
