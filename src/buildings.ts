// Henstead's own buildings, modelled in the KayKit manner: chunky bevelled shapes, flat colours with a soft
// bottom-to-top gradient (KayKit bakes the same into its texture atlases), and few, readable details.
//
// The coop is modular: `w` bays side by side (1-3) and `h` storeys (1-2), so placing a coop beside or on top of
// another one extends it instead of building a second. Static parts are merged per colour into one mesh each, so a
// three-bay, two-storey coop is about a dozen draw calls.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { EGG_GEO } from './pieces';

// ---------- palette (shared with the UI tokens where they overlap) ----------
export const PAL = {
  barn: 0xd0614c, barnDark: 0xa94a3a, trim: 0xfff4e2, roof: 0x5d6673, roofDark: 0x48505b, wood: 0x9a6a45, woodDark: 0x6e4a31,
  stone: 0xb9b2a6, stoneDark: 0x8f887d, glass: 0xa8dbe6, dark: 0x3b2a1f, straw: 0xf0cf6a, strawDark: 0xd3a947, metal: 0xaab4ba, metalDark: 0x7e898f,
  sand: 0xe8d29c, water: 0x7fcde3, leaf: 0x6fae4a, sun: 0xf7c34f, gold: 0xf2b53a,
};

// ---------- helpers ----------
/** Bakes a gentle vertical gradient into the geometry as vertex colours: darker at the foot, lighter on top. */
function shade(g: THREE.BufferGeometry, lo = 0.84, hi = 1.06) {
  g.computeBoundingBox();
  const b = g.boundingBox!, p = g.attributes.position, h = Math.max(1e-4, b.max.y - b.min.y), c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const k = lo + ((p.getY(i) - b.min.y) / h) * (hi - lo); c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = k; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}
const mats = new Map<number, THREE.MeshLambertMaterial>();
const mat = (color: number) => { let m = mats.get(color); if (!m) { m = new THREE.MeshLambertMaterial({ color, vertexColors: true }); mats.set(color, m); } return m; };
function part(geo: THREE.BufferGeometry, color: number, x = 0, y = 0, z = 0, lo = 0.84, hi = 1.06) {
  const m = new THREE.Mesh(shade(geo, lo, hi), mat(color)); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m;
}
/** A bevelled box. Radius is a fraction of the smallest side, like KayKit's soft edges. */
export const bx = (w: number, h: number, d: number, color: number, x = 0, y = 0, z = 0, r = 0.18) => part(new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * r), color, x, y, z);
const cyl = (rt: number, rb: number, h: number, color: number, x = 0, y = 0, z = 0, seg = 12) => part(new THREE.CylinderGeometry(rt, rb, h, seg), color, x, y, z);

/**
 * Merges every static mesh under `root` into one mesh per material, in root space.
 * Anything named, or under a group flagged keep, stays separate (doors, eggs, the weathervane).
 */
function mergeStatic(root: THREE.Group) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), byMat = new Map<THREE.Material, THREE.BufferGeometry[]>(), drop: THREE.Mesh[] = [];
  root.traverse(o => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || m.name) return;
    for (let p: THREE.Object3D | null = m.parent; p && p !== root; p = p.parent) if (p.userData.keep) return;
    let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
    const mt = m.material as THREE.Material; if (!byMat.has(mt)) byMat.set(mt, []); byMat.get(mt)!.push(g); drop.push(m);
  });
  for (const m of drop) m.removeFromParent();
  for (const [mt, gs] of byMat) { const merged = new THREE.Mesh(mergeGeometries(gs), mt); merged.castShadow = merged.receiveShadow = true; root.add(merged); }
}

// ---------- the coop ----------
export const BAY = 2.8, DEPTH = 2.6, FLOOR = 0.5, STOREY = 1.5;
/** Footprint of a coop of w bays, centred on its origin, with the nest box on the +x end. */
export const coopHalf = (w: number) => ({ x: (BAY * w) / 2, z: DEPTH / 2 });

function windowAt(g: THREE.Group, x: number, y: number, z: number, round = false) {
  if (round) {
    const ring = part(new THREE.TorusGeometry(0.26, 0.07, 8, 20), PAL.trim, x, y, z); g.add(ring);
    const glass = part(new THREE.CircleGeometry(0.24, 20), PAL.glass, x, y, z - 0.01, 0.95, 1.1); g.add(glass);
    const bar = bx(0.05, 0.48, 0.04, PAL.trim, x, y, z + 0.01); g.add(bar);
    return;
  }
  g.add(bx(0.66, 0.6, 0.08, PAL.trim, x, y, z));
  g.add(bx(0.5, 0.44, 0.06, PAL.glass, x, y, z + 0.02, 0.1));
  g.add(bx(0.05, 0.44, 0.08, PAL.trim, x, y, z + 0.03)); g.add(bx(0.5, 0.05, 0.08, PAL.trim, x, y, z + 0.03));
  g.add(bx(0.78, 0.08, 0.16, PAL.trim, x, y - 0.33, z + 0.04)); // sill
  for (const s of [-1, 1]) g.add(bx(0.16, 0.6, 0.05, PAL.barnDark, x + s * 0.42, y, z + 0.01)); // shutters
}

/** A hen ramp with slats, from (x0,y0) at the door down to the ground in front. */
function ramp(g: THREE.Group, x0: number, y0: number, z0: number, x1: number, z1: number, width = 0.5) {
  const dx = x1 - x0, dz = z1 - z0, run = Math.hypot(dx, dz), len = Math.hypot(run, y0), r = new THREE.Group();
  r.position.set((x0 + x1) / 2, y0 / 2, (z0 + z1) / 2); r.rotation.y = Math.atan2(dx, dz); g.add(r);
  const plank = bx(width, 0.06, len, PAL.wood); plank.rotation.x = Math.atan2(y0, run); r.add(plank);
  const n = Math.max(3, Math.floor(len / 0.28));
  for (let i = 1; i < n; i++) { const t = i / n - 0.5, s = bx(width * 0.9, 0.05, 0.05, PAL.woodDark, 0, -t * y0 + 0.05, t * run); r.add(s); }
}

/**
 * The modular coop. w: bays (1-3), h: storeys (1-2). Faces +z; the hen door and ramp are front and centre,
 * eggs are laid on a straw nest in front. Returns the eggs (to show and colour) and the door position.
 */
export function makeCoopKit(w = 1, h = 1) {
  const g = new THREE.Group(), W = BAY * w, hx = W / 2, hz = DEPTH / 2;
  const top = FLOOR + STOREY * h;
  // stone footings and legs: the coop stands off the ground, like a real one
  for (let i = 0; i <= w; i++) for (const sz of [-1, 1]) {
    const x = -hx + 0.18 + (i / w) * (W - 0.36);
    g.add(bx(0.34, 0.16, 0.34, PAL.stone, x, 0.08, sz * (hz - 0.18), 0.3));
    g.add(bx(0.18, FLOOR, 0.18, PAL.woodDark, x, FLOOR / 2 + 0.08, sz * (hz - 0.18)));
  }
  g.add(bx(W + 0.12, 0.14, DEPTH + 0.12, PAL.woodDark, 0, FLOOR, 0, 0.3));
  // walls, one block per storey, with plank grooves and white corner trim
  for (let s = 0; s < h; s++) {
    const y0 = FLOOR + 0.07 + s * STOREY, yc = y0 + STOREY / 2;
    g.add(bx(W, STOREY, DEPTH, PAL.barn, 0, yc, 0, 0.06));
    for (let k = 1; k < 4; k++) for (const sz of [-1, 1]) g.add(bx(W - 0.04, 0.035, 0.02, PAL.barnDark, 0, y0 + k * (STOREY / 4), sz * (hz + 0.005), 0.3));
    for (let k = 1; k < 4; k++) for (const sx of [-1, 1]) g.add(bx(0.02, 0.035, DEPTH - 0.04, PAL.barnDark, sx * (hx + 0.005), y0 + k * (STOREY / 4), 0, 0.3));
    for (let i = 0; i <= w; i++) for (const sz of [-1, 1]) {
      const x = -hx + (i / w) * W;
      if (s === 0 && sz === 1 && Math.abs(x) < 0.5) continue; // leave the hen door clear
      g.add(bx(0.16, STOREY, 0.16, PAL.trim, x, yc, sz * hz));
    }
    g.add(bx(W + 0.14, 0.12, DEPTH + 0.14, PAL.trim, 0, y0 + STOREY - 0.02, 0, 0.3)); // band at the top of each storey
    // windows: every bay on the front, except the ground floor's middle (the door) and, upstairs, the ramp's landing
    for (let i = 0; i < w; i++) {
      const x = -hx + BAY * (i + 0.5);
      const doorBay = s === 0 && Math.abs(x) < BAY / 2 - 0.1;
      if (doorBay && w === 1) continue; // a one-bay coop is all door at the front
      if (s === 1 && i === 0) continue; // upstairs door goes here
      windowAt(g, doorBay ? x + 0.9 : x, yc + 0.08, hz + 0.05);
    }
    for (let i = 0; i < w; i++) windowAt(g, -hx + BAY * (i + 0.5), yc + 0.08, -hz - 0.05);
  }
  // hen door (ground floor, centre) and its ramp
  g.add(bx(0.7, 0.82, 0.08, PAL.trim, 0, FLOOR + 0.48, hz + 0.04));
  const hole = bx(0.5, 0.66, 0.06, PAL.dark, 0, FLOOR + 0.42, hz + 0.07, 0.25); g.add(hole);
  ramp(g, 0, FLOOR + 0.1, hz + 0.1, 0, hz + 1.05, 0.52);
  // upstairs: a second door at the left bay and a long ladder-ramp across the front
  if (h > 1) {
    const ux = -hx + 0.75, uy = FLOOR + STOREY + 0.1;
    g.add(bx(0.62, 0.74, 0.08, PAL.trim, ux, uy + 0.36, hz + 0.04));
    g.add(bx(0.44, 0.6, 0.06, PAL.dark, ux, uy + 0.3, hz + 0.07, 0.25));
    g.add(bx(0.7, 0.07, 0.42, PAL.wood, ux, uy, hz + 0.25)); // landing
    // the ramp runs off the left end, so the front stays clear
    g.add(bx(0.12, uy, 0.12, PAL.woodDark, ux - 0.4, uy / 2, hz + 0.42));
    ramp(g, ux - 0.35, uy, hz + 0.3, -hx - 1.7, hz + 0.3, 0.42);
  }
  // roof: a gable along x, slate slabs with shingle rows, a ridge cap and overhangs
  const rise = 1.15, over = 0.28, run = hz + over, slab = Math.hypot(run, rise) + 0.06, ang = Math.atan2(rise, run);
  const gable = new THREE.Shape(); gable.moveTo(-hz, 0); gable.lineTo(hz, 0); gable.lineTo(0, rise); gable.closePath();
  const fill = new THREE.Mesh(shade(new THREE.ExtrudeGeometry(gable, { depth: W, bevelEnabled: false }).translate(0, 0, -W / 2).rotateY(Math.PI / 2)), mat(PAL.barn));
  fill.position.y = top + 0.04; fill.castShadow = fill.receiveShadow = true; g.add(fill);
  for (const s of [-1, 1]) {
    const r = new THREE.Group(); r.position.set(0, top + rise / 2 + 0.1, (s * run) / 2); r.rotation.x = s * ang; g.add(r);
    r.add(bx(W + over * 2, 0.16, slab, PAL.roof, 0, 0, 0, 0.3));
    for (let k = 1; k < 4; k++) r.add(bx(W + over * 2 + 0.02, 0.05, 0.06, PAL.roofDark, 0, 0.08, -slab / 2 + (k * slab) / 4, 0.3));
  }
  g.add(bx(W + over * 2 + 0.1, 0.2, 0.28, PAL.roofDark, 0, top + rise + 0.12, 0, 0.4));
  // round gable windows on both ends
  for (const sx of [-1, 1]) { const rw = new THREE.Group(); rw.position.set(sx * (hx + 0.06), top + 0.42, 0); rw.rotation.y = sx * Math.PI / 2; windowAt(rw, 0, 0, 0, true); g.add(rw); }
  // nest box lean-to on the +x end
  const nb = new THREE.Group(); nb.position.set(hx + 0.32, FLOOR + 0.55, 0); g.add(nb);
  nb.add(bx(0.6, 0.62, DEPTH * 0.62, PAL.barn, 0, 0, 0, 0.1));
  const lid = bx(0.74, 0.08, DEPTH * 0.66, PAL.roof, 0.02, 0.36, 0, 0.3); lid.rotation.z = -0.35; nb.add(lid);
  nb.add(bx(0.62, 0.06, DEPTH * 0.64, PAL.trim, 0, -0.3, 0, 0.3));
  // straw nest in front, where the eggs are laid
  const nest = new THREE.Group(); nest.position.set(0, 0, hz + 0.55); g.add(nest);
  const strawW = Math.min(W - 0.6, 2.4);
  for (const sx of [-1, 1]) {
    nest.add(bx(strawW / 2 - 0.35, 0.1, 0.55, PAL.straw, sx * (strawW / 4 + 0.45), 0.05, 0, 0.4));
    for (let k = 0; k < 5; k++) { const s = bx(0.22, 0.03, 0.04, PAL.strawDark, sx * (0.6 + k * 0.17), 0.11, -0.15 + (k % 3) * 0.12, 0.3); s.rotation.y = k * 0.9; nest.add(s); }
  }
  const eggs: THREE.Mesh[] = [];
  const eggGroup = new THREE.Group(); eggGroup.userData.keep = true; nest.add(eggGroup);
  for (let i = 0; i < 8; i++) {
    const side = i % 2 ? 1 : -1, k = (i >> 1);
    const e = new THREE.Mesh(EGG_GEO, new THREE.MeshLambertMaterial({ color: 0xf6ead2 })); e.name = 'egg';
    e.castShadow = true; e.scale.setScalar(1.15);
    e.position.set(side * (0.62 + k * 0.24 * Math.min(1, strawW / 2)), 0.08, -0.12 + (k % 2) * 0.22); e.rotation.z = side * 0.25; e.visible = false;
    eggGroup.add(e); eggs.push(e);
  }
  // a weathervane rooster on bigger coops: the upgrade shows from across the farm
  let vane: THREE.Group | null = null;
  if (w > 1 || h > 1) {
    vane = new THREE.Group(); vane.userData.keep = true; vane.position.set(0, top + rise + 0.22, 0); g.add(vane);
    const rod = cyl(0.03, 0.03, 0.9, PAL.metalDark, 0, 0.45, 0, 6); rod.name = 'rod'; vane.add(rod);
    const turn = new THREE.Group(); turn.position.y = 0.9; turn.name = 'vane'; vane.add(turn);
    const arrow = bx(0.7, 0.04, 0.04, PAL.metalDark, 0, 0, 0, 0.3); arrow.name = 'arrow'; turn.add(arrow);
    const bird = new THREE.Shape(); // a little rooster silhouette
    bird.moveTo(-0.18, 0); bird.lineTo(0.12, 0); bird.quadraticCurveTo(0.2, 0.12, 0.14, 0.22); bird.lineTo(0.2, 0.3); bird.lineTo(0.1, 0.32);
    bird.quadraticCurveTo(0.04, 0.2, -0.04, 0.16); bird.quadraticCurveTo(-0.22, 0.34, -0.24, 0.12); bird.closePath();
    const b = new THREE.Mesh(new THREE.ExtrudeGeometry(bird, { depth: 0.03, bevelEnabled: false }).translate(0, 0.04, -0.015), new THREE.MeshLambertMaterial({ color: PAL.gold }));
    b.name = 'bird'; b.castShadow = true; turn.add(b);
    for (const [dx, dz] of [[0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]]) { const c = bx(0.06, 0.04, 0.06, PAL.metalDark, dx, 0.62, dz, 0.3); c.name = 'compass'; vane.add(c); }
  }
  mergeStatic(g);
  return { group: g, eggs, vane, door: { x: 0, z: hz + 1.1 } };
}

// ---------- props ----------
/** A galvanised drum feeder on a little stand. Hungry hens nearby feed themselves. */
export function makeFeeder() {
  const g = new THREE.Group();
  g.add(cyl(0.62, 0.66, 0.1, PAL.metalDark, 0, 0.32, 0, 20));
  g.add(cyl(0.58, 0.58, 0.06, PAL.straw, 0, 0.38, 0, 20)); // grain in the tray
  g.add(cyl(0.34, 0.34, 0.9, PAL.metal, 0, 0.82, 0, 18));
  for (let k = 0; k < 3; k++) g.add(cyl(0.355, 0.355, 0.04, PAL.metalDark, 0, 0.5 + k * 0.32, 0, 18));
  g.add(cyl(0.05, 0.4, 0.2, PAL.metalDark, 0, 1.37, 0, 18)); // lid
  g.add(cyl(0.05, 0.05, 0.1, PAL.metalDark, 0, 1.5, 0, 8));
  for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI * 2, leg = bx(0.09, 0.3, 0.09, PAL.woodDark, Math.cos(a) * 0.45, 0.15, Math.sin(a) * 0.45); g.add(leg); }
  for (let k = 0; k < 6; k++) { const a = k * 1.1; g.add(bx(0.05, 0.03, 0.05, PAL.strawDark, Math.cos(a) * 0.8, 0.02, Math.sin(a) * 0.8, 0.3)); }
  mergeStatic(g); return g;
}
/** A sandy dust bath in a low wooden frame. Spooked hens calm down here. */
export function makeDustBath() {
  const g = new THREE.Group(), s = 1.5;
  for (const [x, z, w, d] of [[0, -s / 2, s + 0.16, 0.16], [0, s / 2, s + 0.16, 0.16], [-s / 2, 0, 0.16, s], [s / 2, 0, 0.16, s]] as number[][]) g.add(bx(w, 0.22, d, PAL.wood, x, 0.11, z, 0.25));
  g.add(bx(s - 0.1, 0.12, s - 0.1, PAL.sand, 0, 0.1, 0, 0.3));
  for (let k = 0; k < 7; k++) { const a = k * 2.3, r = 0.2 + (k % 3) * 0.18; const p = part(new THREE.SphereGeometry(0.1 + (k % 2) * 0.05, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), PAL.sand, Math.cos(a) * r, 0.15, Math.sin(a) * r); p.scale.y = 0.5; g.add(p); }
  const sign = bx(0.5, 0.3, 0.05, PAL.trim, s / 2 - 0.1, 0.55, -s / 2 - 0.05); g.add(sign); g.add(bx(0.06, 0.5, 0.06, PAL.woodDark, s / 2 - 0.1, 0.3, -s / 2 - 0.08));
  mergeStatic(g); return g;
}
/** A clump of sunflowers, tall enough to read from the camera. */
export function makeSunflowers() {
  const g = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7, r = i ? 0.35 : 0, x = Math.cos(a) * r, z = Math.sin(a) * r, h = 1.25 + (i % 3) * 0.25;
    g.add(cyl(0.035, 0.05, h, PAL.leaf, x, h / 2, z, 6));
    for (const s of [-1, 1]) { const lf = part(new THREE.SphereGeometry(0.16, 8, 6), PAL.leaf, x + s * 0.12, h * 0.45 + s * 0.08, z); lf.scale.set(1.3, 0.3, 0.7); lf.rotation.z = s * 0.5; g.add(lf); }
    const head = new THREE.Group(); head.position.set(x, h + 0.05, z); head.rotation.x = -0.5; head.rotation.y = i * 0.4; g.add(head);
    for (let k = 0; k < 12; k++) { const pa = (k / 12) * Math.PI * 2, p = part(new THREE.SphereGeometry(0.1, 8, 6), PAL.sun, Math.cos(pa) * 0.2, Math.sin(pa) * 0.2, 0); p.scale.set(1.3, 0.55, 0.3); p.rotation.z = pa; head.add(p); }
    head.add(part(new THREE.CylinderGeometry(0.15, 0.15, 0.08, 14).rotateX(Math.PI / 2), PAL.woodDark, 0, 0, 0.02));
  }
  mergeStatic(g); return g;
}
/** A stone bird bath with water in the bowl. */
export function makeBirdBath() {
  const g = new THREE.Group();
  g.add(cyl(0.34, 0.4, 0.14, PAL.stoneDark, 0, 0.07, 0, 16));
  g.add(cyl(0.16, 0.22, 0.75, PAL.stone, 0, 0.5, 0, 14));
  g.add(cyl(0.58, 0.3, 0.22, PAL.stone, 0, 0.96, 0, 20));
  g.add(cyl(0.5, 0.5, 0.04, PAL.water, 0, 1.06, 0, 20));
  const lip = part(new THREE.TorusGeometry(0.55, 0.06, 6, 24).rotateX(Math.PI / 2), PAL.stoneDark, 0, 1.07, 0); g.add(lip);
  mergeStatic(g); return g;
}
/** A straw skep beehive on a stand. Bees help nearby feed patches. */
export function makeBeehive() {
  const g = new THREE.Group();
  g.add(bx(0.9, 0.1, 0.9, PAL.wood, 0, 0.55, 0, 0.3));
  for (const [x, z] of [[-0.35, -0.35], [0.35, -0.35], [-0.35, 0.35], [0.35, 0.35]]) g.add(bx(0.09, 0.55, 0.09, PAL.woodDark, x, 0.27, z));
  for (let k = 0; k < 6; k++) { const r = 0.42 - k * 0.065, t = part(new THREE.TorusGeometry(r, 0.075, 8, 22).rotateX(Math.PI / 2), k % 2 ? PAL.strawDark : PAL.straw, 0, 0.66 + k * 0.105, 0); g.add(t); }
  g.add(part(new THREE.SphereGeometry(0.12, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), PAL.strawDark, 0, 1.25, 0));
  g.add(bx(0.18, 0.1, 0.06, PAL.dark, 0, 0.67, 0.4, 0.3));
  mergeStatic(g); return g;
}
/** Up to three hay bales, stacked with a little twist so the stack reads as stacked. */
export function makeHayStack(n = 1) {
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) {
    const b = new THREE.Group(); b.position.set(i === 2 ? 0 : (i ? -0.12 : 0.05), i === 2 ? 0.62 * 1 : 0.62 * i, i === 2 ? 0.05 : 0); b.rotation.y = i * 0.45;
    if (i === 2) { b.position.y = 1.24; b.rotation.y = Math.PI / 2 + 0.2; }
    b.add(bx(1.1, 0.62, 0.72, PAL.straw, 0, 0.31, 0, 0.22));
    for (const x of [-0.28, 0.28]) b.add(bx(0.06, 0.66, 0.76, PAL.strawDark, x, 0.31, 0, 0.3));
    for (let k = 0; k < 6; k++) { const s = bx(0.02, 0.02, 0.16, 0xf3d67a, -0.45 + k * 0.17, 0.62, -0.25 + (k % 3) * 0.25, 0.3); s.rotation.set(0.4 * (k % 2 ? 1 : -1), k, 0); b.add(s); }
    g.add(b);
  }
  mergeStatic(g); return g;
}

// ---------- the covered run ----------
export const RUN_D = 3.6, RUN_H = 1.55;
let wireTex: THREE.CanvasTexture | null = null;
/** Chicken wire: a hexagon mesh drawn once into a small repeating texture. */
function wire() {
  if (wireTex) return wireTex;
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!;
  g.strokeStyle = '#ffffff'; g.lineWidth = 2.2;
  const hex = (cx: number, cy: number, r: number) => { g.beginPath(); for (let k = 0; k < 7; k++) { const a = (k / 6) * Math.PI * 2 + Math.PI / 6; g[k ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * r, cy + Math.sin(a) * r); } g.stroke(); };
  for (const [x, y] of [[0, 0], [32, 0], [64, 0], [16, 28], [48, 28], [0, 56], [32, 56], [64, 56]]) hex(x, y, 17);
  wireTex = new THREE.CanvasTexture(c); wireTex.wrapS = wireTex.wrapT = THREE.RepeatWrapping; wireTex.colorSpace = THREE.SRGBColorSpace;
  return wireTex;
}
function wirePanel(w: number, h: number) {
  const t = wire().clone(); t.repeat.set(w * 2.4, h * 2.4); t.needsUpdate = true;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ color: PAL.metal, map: t, alphaMap: t, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, depthWrite: false }));
  m.name = 'wire'; return m;
}
/**
 * A covered run along the front of a coop of w bays: wooden frame, chicken wire on the sides and roof, a gate in
 * the middle of the front. Built in coop space (the coop's front wall is at z = DEPTH/2). `gate` swings open.
 */
export function makeRun(w: number) {
  const g = new THREE.Group(), W = BAY * w, hx = W / 2, z0 = DEPTH / 2, z1 = z0 + RUN_D, zm = (z0 + z1) / 2;
  const frame = new THREE.Group(); g.add(frame);
  // posts at the corners and every 1.4 along the long sides, with a top rail all round and a low kick board
  const posts: [number, number][] = [[-hx, z1], [hx, z1], [-hx, z0 + 0.1], [hx, z0 + 0.1], [-0.72, z1], [0.72, z1]];
  for (let x = -hx + 1.4; x < hx - 0.6; x += 1.4) if (Math.abs(x) > 0.9) posts.push([x, z1]);
  for (let z = z0 + 1.2; z < z1 - 0.4; z += 1.2) posts.push([-hx, z], [hx, z]);
  for (const [x, z] of posts) frame.add(bx(0.14, RUN_H, 0.14, PAL.wood, x, RUN_H / 2, z));
  frame.add(bx(W + 0.14, 0.12, 0.14, PAL.trim, 0, RUN_H, z1));
  for (const sx of [-1, 1]) frame.add(bx(0.14, 0.12, RUN_D, PAL.trim, sx * hx, RUN_H, zm));
  for (const sx of [-1, 1]) frame.add(bx(0.06, 0.24, RUN_D, PAL.woodDark, sx * hx, 0.12, zm, 0.3));
  for (const [a, b] of [[-hx, -0.72], [0.72, hx]]) frame.add(bx(b - a, 0.24, 0.06, PAL.woodDark, (a + b) / 2, 0.12, z1, 0.3));
  // a ridge of roof slats over the run, so it reads as covered from the camera
  for (let x = -hx + 0.35; x < hx; x += 0.7) frame.add(bx(0.12, 0.05, RUN_D + 0.2, PAL.woodDark, x, RUN_H + 0.08, zm, 0.3));
  mergeStatic(frame);
  // wire: two sides, the front either side of the gate, and the roof
  for (const sx of [-1, 1]) { const p = wirePanel(RUN_D, RUN_H - 0.24); p.rotation.y = Math.PI / 2; p.position.set(sx * hx, (RUN_H + 0.24) / 2, zm); g.add(p); }
  for (const [a, b] of [[-hx, -0.72], [0.72, hx]]) { const p = wirePanel(b - a, RUN_H - 0.24); p.position.set((a + b) / 2, (RUN_H + 0.24) / 2, z1); g.add(p); }
  const roof = wirePanel(W, RUN_D); roof.rotation.x = -Math.PI / 2; roof.position.set(0, RUN_H + 0.02, zm); g.add(roof);
  // the gate: a wooden frame with wire, hinged on its left post
  const gate = new THREE.Group(); gate.position.set(-0.72, 0, z1); gate.name = 'runGate'; g.add(gate);
  gate.add(bx(0.1, RUN_H - 0.15, 0.1, PAL.wood, 1.4, (RUN_H - 0.15) / 2, 0));
  for (const y of [0.12, RUN_H - 0.22]) gate.add(bx(1.4, 0.1, 0.08, PAL.wood, 0.7, y, 0));
  const brace = bx(1.5, 0.08, 0.06, PAL.wood, 0.7, (RUN_H - 0.1) / 2, 0); brace.rotation.z = Math.atan2(RUN_H - 0.34, 1.4); gate.add(brace);
  const gp = wirePanel(1.36, RUN_H - 0.34); gp.position.set(0.7, (RUN_H - 0.1) / 2, 0); gate.add(gp);
  gate.add(bx(0.08, 0.14, 0.12, PAL.metalDark, 1.3, RUN_H / 2, 0.05)); // latch
  return { group: g, gate };
}
/** A fence post with a little cap, used at every joint, corner and end of a fence line. */
export function makePostGeo(h: number) {
  const post = new RoundedBoxGeometry(0.2, h, 0.2, 2, 0.04).translate(0, h / 2, 0);
  const cap = new RoundedBoxGeometry(0.28, 0.08, 0.28, 2, 0.03).translate(0, h + 0.04, 0);
  return { post: shade(post), cap: shade(cap), postMat: mat(PAL.woodDark), capMat: mat(PAL.wood) };
}
