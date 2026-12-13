import * as THREE from 'three';

/**
 * The Shekla clay look for anything drawn in code (sets and stand-ins).
 * Artists' .glb models bring their own baked normal maps; we only make sure
 * their materials stay matte (see claymatte()).
 */

let bumpTex: THREE.Texture | null = null;

/** Grain plus thumbprint arcs, as a tiling bump map. */
export function clayBump(): THREE.Texture {
  if (bumpTex) return bumpTex;
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d')!;
  g.fillStyle = '#808080';
  g.fillRect(0, 0, 512, 512);
  let s = 7;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 4000; i++) {
    const v = (110 + r() * 40) | 0;
    g.fillStyle = `rgb(${v},${v},${v})`;
    g.globalAlpha = 0.35;
    g.beginPath();
    g.arc(r() * 512, r() * 512, 1 + r() * 3, 0, 7);
    g.fill();
  }
  g.globalAlpha = 0.22;
  g.lineWidth = 2;
  for (let k = 0; k < 9; k++) {
    const x = r() * 512, y = r() * 512, a = r() * 6;
    for (let j = 4; j < 40; j += 5) {
      g.strokeStyle = j % 10 ? '#5a5a5a' : '#a8a8a8';
      g.beginPath();
      g.ellipse(x, y, j, j * 0.75, a, 0.3, 2.6);
      g.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2, 2);
  bumpTex = t;
  return t;
}

const cache = new Map<string, THREE.MeshStandardMaterial>();
export function clay(color: THREE.ColorRepresentation): THREE.MeshStandardMaterial {
  const key = new THREE.Color(color).getHexString();
  let m = cache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: 0.88, metalness: 0, bumpMap: clayBump(), bumpScale: 4 });
    cache.set(key, m);
  }
  return m;
}

/** Pushes vertices in and out a little so shapes look pressed by hand. */
export function lumpy<T extends THREE.BufferGeometry>(geo: T, amt = 0.02, seed = 1): T {
  const p = geo.attributes.position, n = geo.attributes.normal, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = Math.sin(v.x * 7.1 + seed) * Math.sin(v.y * 8.3 + seed * 2) * Math.sin(v.z * 6.7 + seed * 3);
    p.setXYZ(i, v.x + n.getX(i) * k * amt, v.y + n.getY(i) * k * amt, v.z + n.getZ(i) * k * amt);
  }
  geo.computeVertexNormals();
  return geo;
}

export function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, cast = true): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast;
  m.receiveShadow = true;
  return m;
}

export const sph = (r: number, seg = 32) => new THREE.SphereGeometry(r, seg, Math.round(seg * 0.75));

/** Keeps an artist's model matte and clay-like even if exported a bit shiny. */
export function claymatte(root: THREE.Object3D) {
  root.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
    if (o instanceof THREE.Mesh) { o.castShadow = true; o.receiveShadow = true; }
    if (m && 'roughness' in m) { m.roughness = Math.max(m.roughness, 0.75); m.metalness = 0; }
  });
}
