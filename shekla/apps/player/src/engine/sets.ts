import * as THREE from 'three';
import { clay, lumpy, mesh, sph } from './clay';

/**
 * A set is a place where stories happen. It exposes named pieces (so the
 * episode can animate them, e.g. "fruit.scale") and anchors (so rigs like the
 * caterpillar know where the tree trunk is). Later, sets are .glb files from
 * the artist with the same names; this one is built in code for the prototype.
 */
export interface BuiltSet {
  root: THREE.Group;
  pieces: Record<string, THREE.Object3D>;
  anchors: Record<string, { x: number; z: number; r: number; h: number }>;
  /** Small idle motion (leaves breathing in the wind). */
  update(t: number): void;
}

function skyTexture(top: string, mid: string, low: string) {
  const c = document.createElement('canvas');
  c.width = 4; c.height = 256;
  const g = c.getContext('2d')!;
  const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, top); gr.addColorStop(0.55, mid); gr.addColorStop(1, low);
  g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function meadowChurch(scene: THREE.Scene): BuiltSet {
  const root = new THREE.Group();
  scene.add(root);
  scene.background = skyTexture('#f6b766', '#ffe2a8', '#fff1d2');
  scene.fog = new THREE.Fog(0xffe2b0, 9, 30);

  root.add(new THREE.HemisphereLight(0xfff0d8, 0x6f8a3a, 1.1));
  const sun = new THREE.DirectionalLight(0xffd29a, 2.6);
  sun.position.set(4, 6, 5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 6, bottom: -3, near: 1, far: 25 });
  sun.shadow.bias = -0.0006;
  root.add(sun);
  const rim = new THREE.DirectionalLight(0xffb070, 0.8);
  rim.position.set(-4, 3, -4);
  root.add(rim);

  root.add(mesh(lumpy(new THREE.CircleGeometry(30, 96).rotateX(-Math.PI / 2), 0.04, 3), clay(0x86a94a), false));
  ([[-6, -9, 7, 0x7fa34a], [3, -12, 9, 0x95b55a], [9, -8, 6, 0x86a94a], [-12, -14, 10, 0x9cba62]] as const).forEach(([x, z, r, c], i) => {
    const h = mesh(lumpy(sph(r, 48), 0.25, i + 2), clay(c), false);
    h.scale.y = 0.35; h.position.set(x, -r * 0.1, z); root.add(h);
  });

  // round church on the hill: walls, thatched roof, gold cross
  const church = new THREE.Group();
  church.add(mesh(lumpy(new THREE.CylinderGeometry(0.8, 0.85, 1, 28), 0.02, 5), clay(0xd9b98c)));
  const roof = mesh(lumpy(new THREE.ConeGeometry(1.05, 0.8, 28), 0.02, 6), clay(0x7a4a2a));
  roof.position.y = 0.9; church.add(roof);
  const gold = clay(0xe0b03a);
  const c1 = mesh(new THREE.BoxGeometry(0.06, 0.45, 0.06), gold); c1.position.y = 1.5;
  const c2 = mesh(new THREE.BoxGeometry(0.26, 0.06, 0.06), gold); c2.position.y = 1.58;
  const door = mesh(new THREE.BoxGeometry(0.28, 0.5, 0.05), clay(0x5a3418)); door.position.set(0, -0.2, 0.83);
  church.add(c1, c2, door);
  church.position.set(-5.2, 1.9, -9.5); church.scale.setScalar(1.3);
  root.add(church);

  [[-2.6, -1.5], [2.4, -2.2], [-3.6, 1.2], [3.2, 1.4], [1.6, -4], [-1.2, -3.4]].forEach(([x, z], i) => {
    const b = mesh(lumpy(sph(0.35 + 0.1 * (i % 3)), 0.05, i), clay(i % 2 ? 0x5f8f3a : 0x6fa24a));
    b.position.set(x, 0.2, z); b.scale.y = 0.8; root.add(b);
  });

  // the tree
  const TX = 0.8, TZ = 0, TR = 0.28, TH = 3.2;
  const tree = new THREE.Group();
  tree.add(mesh(lumpy(new THREE.CylinderGeometry(TR * 0.85, TR * 1.25, TH, 24, 12), 0.03, 8).translate(0, TH / 2, 0), clay(0x7a4a26)));
  const canopy = new THREE.Group();
  canopy.position.set(0, TH + 0.95, 0);
  tree.add(canopy);
  ([[0, 0, 0, 1.15, 0x4f8a3a], [-0.9, -0.2, 0.2, 0.85, 0x5e9a44], [0.9, -0.15, -0.1, 0.9, 0x46803a], [0.2, 0.55, -0.2, 0.85, 0x67a64c], [-0.3, -0.35, 0.7, 0.7, 0x5a9442], [0.6, -0.4, 0.6, 0.65, 0x6aa64e]] as const).forEach(([x, y, z, r, c], i) => {
    const b = mesh(lumpy(sph(r, 40), 0.08, i + 11), clay(c));
    b.position.set(x, y, z); canopy.add(b);
  });
  tree.position.set(TX, 0, TZ);
  root.add(tree);

  const fruit = mesh(lumpy(sph(0.09), 0.01, 4), clay(0xf2b52a));
  fruit.position.set(TX + Math.sin(-0.55) * (TR * 0.95 + 0.12), 2.74, TZ + Math.cos(-0.55) * (TR * 0.95 + 0.12));
  const stem = mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.12), clay(0x4a3018));
  stem.position.y = 0.1; fruit.add(stem);
  root.add(fruit);

  return {
    root,
    pieces: { tree, canopy, fruit, church },
    anchors: { tree: { x: TX, z: TZ, r: TR, h: TH } },
    update(t) { canopy.rotation.z = Math.sin(t * 0.9) * 0.02; canopy.rotation.x = Math.sin(t * 0.7) * 0.015; },
  };
}

const SETS: Record<string, (s: THREE.Scene) => BuiltSet> = { 'meadow-church': meadowChurch };

export function buildSet(id: string, scene: THREE.Scene): BuiltSet {
  const make = SETS[id];
  if (!make) throw new Error(`Set "${id}" is not built yet. Known sets: ${Object.keys(SETS).join(', ')}`);
  return make(scene);
}
