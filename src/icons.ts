// UI icons rendered from the game's own 3D models, so the interface and the world look like one thing.
// One small offscreen renderer, results cached as data URLs by key.
import * as THREE from 'three';

let renderer: THREE.WebGLRenderer | null = null;
const cache = new Map<string, string>();
const silMat = new THREE.MeshBasicMaterial({ color: 0x9b8571 });

function ensure() {
  if (renderer) return renderer;
  const c = document.createElement('canvas');
  renderer = new THREE.WebGLRenderer({ canvas: c, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(160, 160, false); renderer.setClearColor(0, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
  return renderer;
}

export type IconOpts = { sil?: boolean; angle?: number; elev?: number; size?: number };
/** Renders `make()` into a transparent square image. `sil` draws it as a flat silhouette (for things not found yet). */
export function icon(key: string, make: () => THREE.Object3D, o: IconOpts = {}) {
  const k = key + (o.sil ? ':sil' : '');
  const hit = cache.get(k);
  if (hit) return hit;
  const r = ensure(), px = o.size ?? 160;
  r.setSize(px, px, false);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xd3ebff, 0x8a8f52, 1.35));
  const sun = new THREE.DirectionalLight(0xffd9a3, 3.1); sun.position.set(-1.3, 1.5, 0.9); scene.add(sun);
  const holder = new THREE.Group(), obj = make(); holder.add(obj); holder.rotation.y = o.angle ?? -0.55; scene.add(holder);
  // fit into a 1.6 unit box, resting on the ground
  holder.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(holder), s = b.getSize(new THREE.Vector3());
  const kk = 1.6 / Math.max(s.y, Math.max(s.x, s.z) * 0.92, 0.001); holder.scale.multiplyScalar(kk); holder.updateMatrixWorld(true);
  const b2 = new THREE.Box3().setFromObject(holder), c = b2.getCenter(new THREE.Vector3()), size = b2.getSize(new THREE.Vector3());
  holder.position.set(-c.x, -b2.min.y, -c.z);
  const cam = new THREE.PerspectiveCamera(24, 1, 0.05, 50), rad = Math.max(size.x, size.y, size.z) * 0.6 + 0.08, d = rad / Math.sin((12 * Math.PI) / 180), e = ((o.elev ?? 18) * Math.PI) / 180;
  cam.position.set(0, size.y * 0.5 + Math.sin(e) * d, Math.cos(e) * d); cam.lookAt(0, size.y * 0.5, 0);
  scene.overrideMaterial = o.sil ? silMat : null;
  r.render(scene, cam);
  const url = r.domElement.toDataURL('image/png');
  cache.set(k, url);
  return url;
}
