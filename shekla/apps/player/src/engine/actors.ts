import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clay, claymatte, lumpy, mesh, sph } from './clay';
import { ease } from './time';
import type { BuiltSet } from './sets';
import type { CharacterDef } from './types';

/** Everything an actor needs to know to pose itself at one moment. */
export interface ActorState {
  t: number;
  x: number; z: number; facing: number;
  /** The clip fading out and the clip fading in; w is the weight of `cur`. */
  prev: { name: string; time: number } | null;
  cur: { name: string; time: number } | null;
  w: number;
  face: Record<string, number>;
  look: [number, number];
  params: Record<string, number>;
}

export interface Actor {
  root: THREE.Object3D;
  /** True when a real artist model is in use, false for a clay stand-in. */
  real: boolean;
  apply(s: ActorState): void;
  /** Height the camera should keep in frame when following this actor. */
  focusY(): number;
}

/** Clips that repeat until the next cue; all others play once and hold. */
export const LOOPING = new Set(['idle', 'walk', 'sit_idle', 'pray', 'talk_gesture', 'sing']);

/* ------------------------------------------------------------------ */
/* Clay stand-in for humanoids                                          */
/* The same clip and face names as the artist's rig, so an episode     */
/* written against the stand-in plays unchanged on the real model.     */
/* ------------------------------------------------------------------ */

interface Pose {
  y: number; lean: number; head: number; sway: number;
  legX: [number, number]; armX: [number, number]; armOut: [number, number];
}
const P = (o: Partial<Pose>): Pose => ({ y: 0, lean: 0, head: 0, sway: 0, legX: [0, 0], armX: [0, 0], armOut: [0.08, 0.08], ...o });
const breath = (lt: number) => Math.sin(lt * 2) * 0.006;
const SIT = (k: number, lt = 0) => P({ y: -0.42 * k + breath(lt) * k, legX: [-Math.PI / 2 * k, -Math.PI / 2 * k], armX: [-0.7 * k, -0.7 * k], armOut: [0.08 + 0.1 * k, 0.08 + 0.1 * k] });

// index 0 = the character's right side, 1 = left
const STAND_IN_CLIPS: Record<string, (lt: number) => Pose> = {
  idle: (lt) => P({ y: breath(lt), sway: Math.sin(lt * 0.8) * 0.02 }),
  walk: (lt) => {
    const ph = lt * 7.5;
    return P({ y: Math.abs(Math.sin(ph)) * 0.04, legX: [Math.sin(ph) * 0.55, Math.sin(ph + Math.PI) * 0.55], armX: [Math.sin(ph + Math.PI) * 0.45, Math.sin(ph) * 0.45] });
  },
  sit_down: (lt) => SIT(ease(lt / 1.1)),
  sit_idle: (lt) => SIT(1, lt),
  stand_up: (lt) => SIT(1 - ease(lt / 0.9)),
  look_up: (lt) => P({ head: -0.45 * ease(lt / 0.8) }),
  wave: (lt) => { const k = ease(lt / 0.35) * (1 - ease((lt - 1.7) / 0.3)); return P({ armOut: [0.08 + k * (2.5 + Math.sin(lt * 9) * 0.25), 0.08] }); },
  point: (lt) => { const k = ease(lt / 0.4); return P({ armX: [-1.5 * k, 0], armOut: [0.1, 0.08], lean: 0.05 * k }); },
  pray: (lt) => { const k = ease(lt / 0.6); return P({ armX: [-1.25 * k, -1.25 * k], armOut: [0.08 - 0.53 * k, 0.08 - 0.53 * k], head: 0.25 * k, y: breath(lt) }); },
  kneel: (lt) => { const k = ease(lt / 1.2); return P({ y: -0.3 * k, legX: [-0.7 * k, 0.6 * k], lean: 0.1 * k }); },
  bow: (lt) => { const k = ease(lt / 0.7) * (1 - ease((lt - 1.4) / 0.6)); return P({ lean: 0.45 * k, head: 0.2 * k, armX: [-0.2 * k, -0.2 * k] }); },
  bless: (lt) => { const k = ease(lt / 0.5) * (1 - ease((lt - 1.6) / 0.4)); return P({ armX: [-1.9 * k, 0], armOut: [0.15 + Math.sin(lt * 3) * 0.15 * k, 0.08] }); },
  talk_gesture: (lt) => P({ armX: [-0.5 + Math.sin(lt * 2.2) * 0.15, -0.5 + Math.sin(lt * 2.2 + 1.3) * 0.15], armOut: [0.3, 0.3], y: breath(lt) }),
  sing: (lt) => P({ head: -0.25, sway: Math.sin(lt * 2) * 0.06, armX: [-0.4, -0.4], y: breath(lt) }),
};

function mixPose(a: Pose, b: Pose, w: number): Pose {
  const m = (x: number, y: number) => x + (y - x) * w;
  return {
    y: m(a.y, b.y), lean: m(a.lean, b.lean), head: m(a.head, b.head), sway: m(a.sway, b.sway),
    legX: [m(a.legX[0], b.legX[0]), m(a.legX[1], b.legX[1])],
    armX: [m(a.armX[0], b.armX[0]), m(a.armX[1], b.armX[1])],
    armOut: [m(a.armOut[0], b.armOut[0]), m(a.armOut[1], b.armOut[1])],
  };
}

export class ClayHuman implements Actor {
  root = new THREE.Group();
  real = false;
  private upper = new THREE.Group();
  private legs: THREE.Group[];
  private arms: THREE.Group[];
  private head = new THREE.Group();
  private eyes: { g: THREE.Group; p: THREE.Mesh }[];
  private brows: THREE.Mesh[];
  private smile: THREE.Mesh; private frown: THREE.Mesh; private mouth: THREE.Mesh;
  private missing = new Set<string>();

  constructor(def: CharacterDef) {
    const c = def.standIn ?? {};
    const skin = clay(c.skin ?? '#8a5232'), robe = clay(c.robe ?? '#f1ead8'), pants = clay(c.pants ?? '#d8c9a8');
    const hairM = clay(c.hair ?? '#24160c'), dark = clay('#1a0f08'), white = clay('#ffffff'), lip = clay('#4a1a12');
    const HIP = 0.56;
    this.upper.position.y = HIP;
    this.root.add(this.upper);
    const body = mesh(lumpy(new THREE.LatheGeometry([[0, 0], [0.3, 0], [0.33, 0.14], [0.3, 0.42], [0.17, 0.62], [0.06, 0.67]].map((p) => new THREE.Vector2(p[0], p[1])), 32), 0.012, 2), robe);
    body.position.y = 0.55 - HIP; this.upper.add(body);
    const band = mesh(new THREE.TorusGeometry(0.31, 0.03, 12, 40), clay(c.trim ?? '#b8322a'));
    band.rotation.x = Math.PI / 2; band.position.y = 0.86 - HIP; this.upper.add(band);
    const gold = mesh(new THREE.TorusGeometry(0.322, 0.014, 10, 40), clay(c.trim2 ?? '#d8a83a'));
    gold.rotation.x = Math.PI / 2; gold.position.y = 0.82 - HIP; this.upper.add(gold);
    this.legs = [-1, 1].map((sx) => {
      const g = new THREE.Group(); g.position.set(sx * 0.11, HIP, 0);
      const l = mesh(new THREE.CapsuleGeometry(0.075, 0.36, 6, 14), pants); l.position.y = -0.27; g.add(l);
      const f = mesh(sph(0.075, 20), dark); f.scale.set(1, 0.6, 1.5); f.position.set(0, -0.53, 0.05); g.add(f);
      this.root.add(g); return g;
    });
    this.arms = [-1, 1].map((sx) => {
      const g = new THREE.Group(); g.position.set(sx * 0.25, 1.08 - HIP, 0);
      const a = mesh(new THREE.CapsuleGeometry(0.06, 0.3, 6, 14), robe); a.position.y = -0.2; g.add(a);
      const h = mesh(sph(0.065, 20), skin); h.position.y = -0.42; g.add(h);
      this.upper.add(g); return g;
    });
    const neck = mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.12, 16), skin); neck.position.y = 1.24 - HIP; this.upper.add(neck);
    this.head.position.y = 1.24 - HIP; this.upper.add(this.head);
    const HR = 0.28;
    const skull = mesh(lumpy(sph(HR, 48), 0.006, 3), skin); skull.position.y = 0.2; skull.scale.set(1, 1.04, 0.96); this.head.add(skull);
    const face = new THREE.Group(); face.position.y = 0.2; this.head.add(face);
    const n = 110;
    for (let i = 0; i < n; i++) {
      const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (y > 0.38 || (z < 0.05 && y > -0.35)) { const b = mesh(sph(0.055, 12), hairM); b.position.set(x * HR * 1.02, y * HR * 1.05, z * HR * 0.98); face.add(b); }
    }
    [-1, 1].forEach((sx) => { const e = mesh(sph(0.06, 16), skin); e.scale.set(0.6, 1, 0.9); e.position.set(sx * 0.275, 0, 0); face.add(e); });
    const nose = mesh(sph(0.045, 16), skin); nose.position.set(0, -0.03, 0.275); nose.scale.set(1, 0.85, 1); face.add(nose);
    this.eyes = [-1, 1].map((sx) => {
      const g = new THREE.Group(); g.position.set(sx * 0.1, 0.04, 0.23);
      g.add(mesh(sph(0.07, 24), white, false));
      const p = mesh(sph(0.036, 16), dark, false); p.position.set(0, 0, 0.062); g.add(p);
      const hl = mesh(sph(0.01, 8), white, false); hl.position.set(0.012, 0.014, 0.1); p.add(hl);
      face.add(g); return { g, p };
    });
    this.brows = [-1, 1].map((sx) => {
      const b = mesh(new THREE.CapsuleGeometry(0.018, 0.075, 4, 10), dark, false);
      b.rotation.z = Math.PI / 2; b.position.set(sx * 0.105, 0.15, 0.245); face.add(b); return b;
    });
    this.smile = mesh(new THREE.TorusGeometry(0.065, 0.016, 8, 20, Math.PI), lip, false);
    this.smile.rotation.z = Math.PI; this.smile.position.set(0, -0.1, 0.255); face.add(this.smile);
    this.frown = mesh(new THREE.TorusGeometry(0.055, 0.015, 8, 20, Math.PI), lip, false);
    this.frown.position.set(0, -0.14, 0.25); face.add(this.frown);
    this.mouth = mesh(sph(0.05, 16), clay('#3a120c'), false);
    this.mouth.position.set(0, -0.12, 0.245); face.add(this.mouth);
  }

  private clipPose(c: { name: string; time: number } | null): Pose {
    if (!c) return STAND_IN_CLIPS.idle(0);
    const f = STAND_IN_CLIPS[c.name];
    if (!f) {
      if (!this.missing.has(c.name)) { this.missing.add(c.name); console.warn(`[shekla] stand-in has no clip "${c.name}"; showing idle`); }
      return STAND_IN_CLIPS.idle(c.time);
    }
    return f(c.time);
  }

  apply(s: ActorState) {
    const p = mixPose(this.clipPose(s.prev), this.clipPose(s.cur), s.prev ? s.w : 1);
    this.root.position.set(s.x, p.y, s.z);
    this.root.rotation.y = s.facing;
    this.upper.rotation.x = p.lean;
    this.upper.rotation.z = p.sway;
    this.legs.forEach((g, i) => (g.rotation.x = p.legX[i]));
    this.arms.forEach((g, i) => { g.rotation.x = p.armX[i]; g.rotation.z = (i ? 1 : -1) * p.armOut[i]; });
    const [side, up] = s.look;
    this.head.rotation.x = -up * 0.45 + p.head;
    this.head.rotation.y = side * 0.5;
    this.head.rotation.z = Math.sin(s.t * 1.3) * 0.03;
    this.eyes.forEach((e) => e.p.position.set(side * 0.02, up * 0.024, 0.062));
    const f = s.face;
    const autoBlink = (s.t % 3.4 < 0.12) || (s.t % 5.1 > 4.98) ? 1 : 0;
    const closed = Math.max(autoBlink, f.blink ?? 0, f.eyes_closed_peace ?? 0);
    const wide = 1 + (f.surprise ?? 0) * 0.25;
    this.eyes.forEach((e, i) => { const own = i ? f.blink_L ?? 0 : f.blink_R ?? 0; e.g.scale.set(wide, Math.max(0.1, (1 - Math.max(closed, own)) * wide), wide); });
    const happy = Math.max(f.smile ?? 0, f.smile_open ?? 0), sad = f.sad ?? 0;
    const browY = (f.brow_up ?? 0) - (f.brow_down ?? 0) + (f.surprise ?? 0) * 0.8;
    this.brows.forEach((b, i) => {
      const sgn = i ? 1 : -1;
      b.position.y = 0.15 + browY * 0.025;
      b.rotation.z = Math.PI / 2 + sgn * sad * 0.35 - sgn * (f.brow_down ?? 0) * 0.1;
    });
    this.smile.scale.setScalar(Math.max(0.001, happy * (1 - sad)));
    this.frown.scale.setScalar(Math.max(0.001, sad));
    const open = Math.max(f.mouth_open ?? 0, f.smile_open ?? 0, (f.surprise ?? 0) * 0.6);
    this.mouth.scale.set(1, Math.max(0.001, open) * 0.9, 0.6);
  }

  focusY() { return this.root.position.y + 1.4; }
}

/* ------------------------------------------------------------------ */
/* The caterpillar: a small creature rig driven by one "height" param   */
/* ------------------------------------------------------------------ */

export class Caterpillar implements Actor {
  root = new THREE.Group();
  real = false;
  private segs: THREE.Mesh[] = [];
  private h = 0;
  private tmp = new THREE.Vector3();
  private prevH = 0;
  constructor(def: CharacterDef, private set: BuiltSet) {
    const m = clay(def.standIn?.body ?? '#d8322a');
    for (let i = 0; i < 7; i++) { const s = mesh(lumpy(sph(i ? 0.055 : 0.065), 0.006, i), m); this.root.add(s); this.segs.push(s); }
    const h = this.segs[0], ew = clay('#ffffff'), ep = clay('#111111');
    [-1, 1].forEach((sx) => {
      const e = mesh(sph(0.022, 16), ew, false); e.position.set(sx * 0.028, 0.03, 0.045); h.add(e);
      const p = mesh(sph(0.011, 12), ep, false); p.position.set(sx * 0.03, 0.032, 0.064); h.add(p);
      const an = mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.07), ep, false); an.position.set(sx * 0.02, 0.085, 0); an.rotation.z = -sx * 0.3; h.add(an);
    });
  }
  apply(s: ActorState) {
    const tree = this.set.anchors.tree;
    const h = s.params.height ?? 0.45;
    const dh = s.params.height_rate ?? (h - this.prevH);
    this.prevH = h;
    const moving = Math.min(1, Math.abs(dh) * 6), falling = dh < -0.05;
    const ang = s.params.angle ?? -0.55, t = s.t;
    this.segs.forEach((seg, i) => {
      const hh = Math.max(0.05, h - i * 0.105 * (falling ? 1.3 : 1));
      const r = tree.r * (1.25 - (0.4 * hh) / tree.h) + 0.06;
      const bulge = Math.max(0, Math.sin(t * 12 - i * 0.9)) * 0.05 * moving * (falling ? 0 : 1);
      const a = ang + Math.sin(i * 0.9 + t * 3) * 0.1 * (1 - moving * 0.5) + (falling ? Math.sin(i + t * 20) * 0.25 : 0);
      seg.position.set(tree.x + Math.sin(a) * (r + bulge), hh, tree.z + Math.cos(a) * (r + bulge));
    });
    this.segs[0].lookAt(this.tmp.set(tree.x + Math.sin(ang) * 3, h + 0.4, tree.z + Math.cos(ang) * 3));
    this.h = h;
  }
  focusY() { return this.h - 0.15; }
}

/* ------------------------------------------------------------------ */
/* The artist's model (.glb from Blender, per the character guide)     */
/* ------------------------------------------------------------------ */

export class GltfHuman implements Actor {
  root = new THREE.Group();
  real = true;
  private mixer: THREE.AnimationMixer;
  private actions = new Map<string, THREE.AnimationAction>();
  private morphs: THREE.Mesh[] = [];
  private headBone: THREE.Object3D | null = null;
  private baseHead = new THREE.Quaternion();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();

  private constructor(scene: THREE.Object3D, clips: THREE.AnimationClip[]) {
    this.root.add(scene);
    claymatte(scene);
    this.mixer = new THREE.AnimationMixer(scene);
    for (const clip of clips) {
      const a = this.mixer.clipAction(clip);
      if (!LOOPING.has(clip.name)) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
      this.actions.set(clip.name, a);
    }
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && m.morphTargetDictionary) this.morphs.push(m);
      if (!this.headBone && /(^|:)Head$/.test(o.name)) this.headBone = o;
    });
    if (this.headBone) this.baseHead.copy(this.headBone.quaternion);
  }

  static async load(url: string): Promise<GltfHuman> {
    const gltf = await new GLTFLoader().loadAsync(url);
    return new GltfHuman(gltf.scene, gltf.animations);
  }

  apply(s: ActorState) {
    this.root.position.set(s.x, 0, s.z);
    this.root.rotation.y = s.facing;
    for (const a of this.actions.values()) { a.enabled = false; a.setEffectiveWeight(0); }
    const use = (c: { name: string; time: number } | null, w: number) => {
      if (!c || w <= 0) return;
      const a = this.actions.get(c.name);
      if (!a) return;
      const d = a.getClip().duration || 1;
      a.enabled = true; a.play(); a.paused = false;
      a.setEffectiveWeight(w);
      a.time = LOOPING.has(c.name) ? c.time % d : Math.min(c.time, d - 1e-3);
    };
    if (s.prev) { use(s.prev, 1 - s.w); use(s.cur, s.w); } else use(s.cur, 1);
    this.mixer.update(0);
    // look direction on top of the body animation
    if (this.headBone) {
      this.e.set(-s.look[1] * 0.4, s.look[0] * 0.5, 0);
      this.headBone.quaternion.multiply(this.q.setFromEuler(this.e));
    }
    for (const m of this.morphs) {
      const dict = m.morphTargetDictionary!, inf = m.morphTargetInfluences!;
      for (const [name, i] of Object.entries(dict)) inf[i] = s.face[name] ?? 0;
    }
  }

  focusY() { return 1.4; }
}

export async function makeActor(def: CharacterDef, set: BuiltSet, base: string): Promise<Actor> {
  if (def.rig === 'caterpillar') return new Caterpillar(def, set);
  if (def.model) {
    try { return await GltfHuman.load(base + def.model); }
    catch (e) { console.warn(`[shekla] could not load ${def.model}; using the clay stand-in`, e); }
  }
  return new ClayHuman(def);
}
