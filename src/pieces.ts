// Pieces made for Henstead in the KayKit style: rounded primitives plus KayKit parts.
// Shared by the game (farm.ts) and the design library (library.ts), so the library shows exactly what the game uses.
// Each builder returns { obj, anims }: anims are called every frame with (time, dt, amplitude 0..1).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import * as kit from './kit';
import { makeChicken } from './kitmodels';
import { HEN_COLORS } from './models';

export const lam = (color: number) => new THREE.MeshLambertMaterial({ color });
export const rbox = (w: number, h: number, d: number, color: number, r = 0.3) => { const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(w, h, d) * r), lam(color)); m.castShadow = true; m.receiveShadow = true; return m; };
export const ball = (r: number, color: number, w = 16, h = 12) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, w, h), lam(color)); m.castShadow = true; return m; };


/** A KayKit model scaled so its largest side (or height) is `size`, centred on x/z and sitting on y = 0. */
export function sized(name: string, size: number, by: 'max' | 'y' = 'max', tint?: number) {
  const m = kit.mesh(name, tint !== undefined ? { tint } : {}); const b = kit.box(name);
  const dims = [b[3] - b[0], b[4] - b[1], b[5] - b[2]];
  const s = size / (by === 'y' ? dims[1] : Math.max(...dims));
  m.scale.setScalar(s); m.position.set((-(b[0] + b[3]) / 2) * s, -b[1] * s, (-(b[2] + b[5]) / 2) * s);
  const g = new THREE.Group(); g.add(m); return g;
}


// ---------- animation ----------
export type Anim = (t: number, dt: number, amp: number) => void;
/** Idle squash-and-bob for an animal, with an occasional peck when `head` is given. */
export function idle(group: THREE.Object3D, head?: THREE.Object3D, seed = Math.random() * 10): Anim {
  const by = group.position.y, sy = group.scale.y, sx = group.scale.x;
  return (t, _dt, a) => {
    const b = Math.sin(t * 5 + seed);
    group.position.y = by + Math.max(0, b) * 0.04 * a * sy;
    group.scale.y = sy * (1 + b * 0.035 * a); group.scale.x = group.scale.z = sx * (1 - b * 0.018 * a);
    if (head) { const p = Math.max(0, Math.sin(t * 1.3 + seed * 3)); head.rotation.x = Math.pow(p, 8) * 0.55 * a; }
  };
}
export const sway = (o: THREE.Object3D, k = 0.03, seed = Math.random() * 10): Anim => { const z = o.rotation.z, x = o.rotation.x; return (t, _d, a) => { o.rotation.z = z + Math.sin(t * 1.1 + seed) * k * a; o.rotation.x = x + Math.sin(t * 0.8 + seed * 2) * k * 0.6 * a; }; };


// ---------- models made for Henstead ----------
export const EGG_GEO = (() => {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 18; i++) { const t = (i / 18) * Math.PI; pts.push(new THREE.Vector2(Math.max(0.0001, Math.sin(t) * 0.1 * (1 + 0.16 * Math.cos(t))), (1 - Math.cos(t)) * 0.13)); }
  return new THREE.LatheGeometry(pts, 22);
})();
export function egg(color: number, speckle = 0, gold = false) {
  const g = new THREE.Group();
  const m = new THREE.Mesh(EGG_GEO, gold ? new THREE.MeshLambertMaterial({ color: 0xf7c34f, emissive: 0x6a4500, emissiveIntensity: 0.35 }) : lam(color)); m.castShadow = true; g.add(m);
  for (let i = 0; i < speckle; i++) {
    const a = i * 2.4, y = 0.04 + ((i * 37) % 17) / 17 * 0.17, t = Math.acos(1 - y / 0.13), r = Math.sin(t) * 0.1 * (1 + 0.16 * Math.cos(t));
    const d = new THREE.Mesh(new THREE.CircleGeometry(0.012 + (i % 3) * 0.004, 6), lam(0x7a5a3c)); d.position.set(Math.cos(a) * r * 1.01, y, Math.sin(a) * r * 1.01); d.lookAt(d.position.x * 3, y, d.position.z * 3); g.add(d);
  }
  if (gold) for (let i = 0; i < 3; i++) { const s = sparkle(0.04); s.position.set(Math.cos(i * 2.1) * 0.17, 0.12 + i * 0.07, Math.sin(i * 2.1) * 0.17); g.add(s); }
  return g;
}
export const EGGS: [string, number, number, boolean][] = [['Cream', 0xf6ead2, 0, false], ['Brown', 0xc98b5a, 0, false], ['Sky blue', 0xa9d8dc, 0, false], ['Olive', 0x9fa86a, 0, false], ['Speckled', 0xe8cfa6, 14, false], ['Golden', 0, 0, true]];
export function sparkle(r = 0.06) { const m = new THREE.Mesh(new THREE.OctahedronGeometry(r, 0), new THREE.MeshBasicMaterial({ color: 0xfff1a8 })); m.userData.noOutline = true; m.name = 'sparkle'; return m; }

export function mushroom(h = 0.24, cap = 0xe2584b) {
  const g = new THREE.Group();
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, h, 10), lam(0xf6ead2)); stem.position.y = h / 2; stem.castShadow = true; g.add(stem);
  const c = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), lam(cap)); c.scale.y = 0.75; c.position.y = h - 0.02; c.castShadow = true; g.add(c);
  for (let i = 0; i < 6; i++) { const p = 0.35 + (i % 3) * 0.3, a = i * 1.9; const d = ball(0.022, 0xfff8ea, 8, 6); d.scale.y = 0.5; d.position.set(Math.sin(p) * Math.cos(a) * 0.15, h - 0.02 + Math.cos(p) * 0.15 * 0.75, Math.sin(p) * Math.sin(a) * 0.15); g.add(d); }
  return g;
}

export const made: Record<string, () => { obj: THREE.Object3D; anims?: Anim[]; [k: string]: any }> = {
  fox() {
    const g = new THREE.Group(), O = 0xe8803a, W = 0xfff4e4, D = 0x3b2a1f;
    const body = rbox(0.42, 0.38, 0.8, O, 0.45); body.position.set(0, 0.42, 0); g.add(body);
    const chest = rbox(0.3, 0.3, 0.2, W, 0.45); chest.position.set(0, 0.42, 0.34); g.add(chest);
    const head = new THREE.Group(); head.position.set(0, 0.72, 0.42); g.add(head);
    head.add(rbox(0.5, 0.42, 0.42, O, 0.45));
    const snout = rbox(0.26, 0.18, 0.24, W, 0.45); snout.position.set(0, -0.08, 0.26); head.add(snout);
    const nose = ball(0.045, D); nose.position.set(0, -0.04, 0.39); head.add(nose);
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.26, 4), lam(O)); ear.position.set(s * 0.15, 0.3, -0.02); ear.rotation.y = Math.PI / 4; ear.castShadow = true; head.add(ear);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.1, 4), lam(D)); tip.position.set(s * 0.15, 0.4, -0.02); tip.rotation.y = Math.PI / 4; head.add(tip);
      const eye = ball(0.04, D); eye.position.set(s * 0.12, 0.05, 0.21); head.add(eye);
      const hi = ball(0.014, 0xffffff, 6, 4); hi.position.set(s * 0.12 + 0.012, 0.065, 0.245); hi.userData.noOutline = true; head.add(hi);
    }
    const legs: THREE.Mesh[] = [];
    for (const [x, z] of [[-0.13, 0.25], [0.13, 0.25], [-0.13, -0.25], [0.13, -0.25]]) { const l = rbox(0.11, 0.26, 0.12, D, 0.4); l.position.set(x, 0.13, z); g.add(l); legs.push(l); }
    const tail = new THREE.Group(); tail.position.set(0, 0.5, -0.38); g.add(tail);
    const tb = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.42, 6, 12), lam(O)); tb.rotation.x = -1.0; tb.position.set(0, 0.15, -0.22); tb.castShadow = true; tail.add(tb);
    const tt = ball(0.13, W); tt.position.set(0, 0.36, -0.42); tail.add(tt);
    return { obj: g, legs, tail, head, anims: [(t, _d, a) => { tail.rotation.y = Math.sin(t * 3) * 0.35 * a; head.rotation.z = Math.sin(t * 0.9) * 0.12 * a; }, idle(g)] };
  },
  snake() {
    const g = new THREE.Group(), pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 40; i++) { const t = i / 40, a = t * Math.PI * 3.1, r = 0.42 - t * 0.2; pts.push(new THREE.Vector3(Math.cos(a) * r, 0.08 + t * t * 0.32, Math.sin(a) * r)); }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 80, 0.085, 10), lam(0x76b84e)); tube.castShadow = true; g.add(tube);
    for (let i = 1; i < 9; i++) { const p = curve.getPoint(i / 10); const s = ball(0.05, 0xf3d26a, 8, 6); s.position.copy(p); s.position.y += 0.06; s.scale.y = 0.5; g.add(s); }
    const end = curve.getPoint(1), head = new THREE.Group(); head.position.copy(end); head.position.y += 0.08; g.add(head);
    const hd = ball(0.14, 0x76b84e); hd.scale.set(1.1, 0.85, 1.3); head.add(hd);
    for (const s of [-1, 1]) { const e = ball(0.045, 0xffffff, 10, 8); e.position.set(s * 0.08, 0.07, 0.08); head.add(e); const p = ball(0.022, 0x3b2a1f, 8, 6); p.position.set(s * 0.085, 0.075, 0.12); head.add(p); }
    const tongue = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.01, 0.12), lam(0xe2584b)); tongue.position.set(0, -0.03, 0.2); head.add(tongue);
    head.rotation.y = 0.6;
    return { obj: g, anims: [(t, _d, a) => { head.position.y = end.y + 0.08 + Math.sin(t * 2) * 0.03 * a; tongue.scale.z = 0.4 + Math.max(0, Math.sin(t * 7)) * 0.8 * a + (1 - a) * 0.6; }] };
  },
  eggs() {
    const g = new THREE.Group();
    EGGS.forEach(([, c, sp, gold], i) => { const e = egg(c, sp, gold); e.position.set(((i % 3) - 1) * 0.25 + (i >= 3 ? 0.1 : 0), 0, i >= 3 ? 0.22 : -0.04); e.rotation.z = (i % 2 ? -1 : 1) * 0.12; g.add(e); });
    const spk = g.getObjectsByProperty('name', 'sparkle');
    return { obj: g, anims: [(t, _d, a) => spk.forEach((s, i) => { s.rotation.y = t * 2 + i; s.scale.setScalar(0.6 + 0.4 * Math.abs(Math.sin(t * 2.5 + i * 1.7)) * a + (1 - a) * 0.4); })] };
  },
  nest() {
    const g = new THREE.Group();
    g.add(sized('crate_open', 1.0));
    const p = sized('pillow_A', 0.6); p.position.y = 0.2; p.rotation.y = 0.2; g.add(p);
    const eggs = [egg(0xf6ead2), egg(0xc98b5a), egg(0xe8cfa6, 10)];
    eggs.forEach((e, i) => { e.position.set((i - 1) * 0.17, 0.34, (i % 2) * 0.08 - 0.04); e.rotation.z = (i - 1) * 0.3; g.add(e); });
    return { obj: g };
  },
  dig() {
    const g = new THREE.Group();
    const mound = new THREE.Mesh(new THREE.SphereGeometry(0.5, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), lam(0x8a6444)); mound.scale.y = 0.38; mound.castShadow = true; mound.receiveShadow = true; g.add(mound);
    for (let i = 0; i < 9; i++) { const c = ball(0.05 + (i % 3) * 0.02, i % 2 ? 0x9b7350 : 0x74533a, 8, 6); const a = i * 0.8, r = 0.5 + (i % 3) * 0.1; c.position.set(Math.cos(a) * r, 0.02, Math.sin(a) * r); g.add(c); }
    for (let i = 0; i < 4; i++) { const tuft = sized(i % 2 ? 'Grass_1_B_Color1' : 'Grass_2_B_Color1', 0.32); const a = i * 1.6 + 0.4; tuft.position.set(Math.cos(a) * 0.72, 0, Math.sin(a) * 0.72); g.add(tuft); }
    const spk: THREE.Mesh[] = [];
    for (let i = 0; i < 4; i++) { const s = sparkle(0.07 - i * 0.008); g.add(s); spk.push(s); }
    return { obj: g, anims: [(t, _d, a) => spk.forEach((s, i) => { const ph = t * 1.4 + i * 1.57; s.position.set(Math.cos(i * 1.7) * 0.22, 0.32 + ((ph % 2) / 2) * 0.5 * a + (1 - a) * i * 0.1, Math.sin(i * 1.7) * 0.22); s.rotation.y = t * 3; s.scale.setScalar(a > 0 ? Math.sin(((ph % 2) / 2) * Math.PI) + 0.2 : 1); })] };
  },
  fairy() {
    const g = new THREE.Group(), list: THREE.Group[] = [];
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, m = mushroom(0.18 + (i % 3) * 0.06, i % 4 === 3 ? 0xf7c34f : 0xe2584b); m.position.set(Math.cos(a) * 0.7, 0, Math.sin(a) * 0.7); m.rotation.y = a; g.add(m); list.push(m); }
    const c = mushroom(0.34, 0xa98bd8); c.scale.setScalar(1.3); g.add(c); list.push(c);
    const glow = new THREE.Mesh(new THREE.CircleGeometry(0.85, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfff1a8, transparent: true, opacity: 0.35, depthWrite: false })); glow.position.y = 0.01; g.add(glow);
    return { obj: g, anims: [(t, _d, a) => list.forEach((m, i) => { m.scale.y = (i === 8 ? 1.3 : 1) * (1 + Math.sin(t * 3 + i) * 0.06 * a); }), (t, _d, a) => { (glow.material as THREE.MeshBasicMaterial).opacity = 0.25 + Math.sin(t * 1.5) * 0.12 * a; }] };
  },
  pond() {
    const g = new THREE.Group();
    const water = new THREE.Mesh(new THREE.CircleGeometry(1.25, 28).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x7fcde3, emissive: 0x1d5f78, emissiveIntensity: 0.25 })); water.position.y = 0.03; water.receiveShadow = true; g.add(water);
    const edge = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.42, 28).rotateX(-Math.PI / 2), lam(0x9b7a52)); edge.position.y = 0.02; g.add(edge);
    for (let i = 0; i < 10; i++) { const r = sized(['Rock_1_A_Color1', 'Rock_1_B_Color1', 'Rock_1_C_Color1'][i % 3], 0.32 + (i % 3) * 0.08); const a = i * 0.63 + 0.2; r.position.set(Math.cos(a) * 1.38, 0, Math.sin(a) * 1.38); r.rotation.y = i; g.add(r); }
    const lily = sized('waterlily_A', 0.55); lily.position.set(0.3, 0.03, 0.2); g.add(lily);
    const lily2 = sized('waterlily_A', 0.4); lily2.position.set(-0.45, 0.03, -0.3); lily2.rotation.y = 2; g.add(lily2);
    const reed = sized('waterplant_B', 0.7, 'y'); reed.position.set(-0.95, 0, 0.6); g.add(reed);
    return { obj: g, anims: [(t, _d, a) => { lily.position.y = 0.03 + Math.sin(t * 1.3) * 0.015 * a; lily.rotation.y = Math.sin(t * 0.4) * 0.3 * a; }] };
  },
  butterfly() {
    const g = new THREE.Group(), body = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.22, 4, 8), lam(0x3b2a1f)); body.rotation.x = Math.PI / 2; g.add(body);
    const wingShape = new THREE.Shape(); wingShape.absellipse(0.16, 0.06, 0.17, 0.12, 0, Math.PI * 2, false, 0.3);
    const lower = new THREE.Shape(); lower.absellipse(0.11, -0.1, 0.1, 0.08, 0, Math.PI * 2, false, -0.4);
    const wings: THREE.Group[] = [];
    for (const s of [-1, 1]) {
      const w = new THREE.Group(); w.scale.x = s;
      const a = new THREE.Mesh(new THREE.ShapeGeometry(wingShape, 10).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xa98bd8, side: THREE.DoubleSide }));
      const b = new THREE.Mesh(new THREE.ShapeGeometry(lower, 10).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xf7c34f, side: THREE.DoubleSide }));
      a.castShadow = b.castShadow = true; w.add(a, b); g.add(w); wings.push(w);
    }
    const holder = new THREE.Group(); g.position.y = 0.6; holder.add(g);
    return { obj: holder, anims: [(t, _d, a) => { const f = Math.sin(t * 16) * 0.9 * a + (1 - a) * 0.35; wings[0].rotation.z = f; wings[1].rotation.z = -f; g.position.y = 0.6 + Math.sin(t * 2) * 0.12 * a; }] };
  },
  henPhones() {
    const h = makeChicken(HEN_COLORS[0], false); const g = new THREE.Group(); g.add(h.group);
    const p = sized('cat_headphones_A', 0.62); p.position.set(0, 0.62, 0.02); h.head.add(p);
    return { obj: g, anims: [idle(h.group, h.head)] };
  },
  henCrown() { const r = crownHen(HEN_COLORS[3]); return { obj: r.g, anims: [idle(r.h.group, r.h.head)] }; },
  hay() {
    const g = new THREE.Group();
    const b = rbox(1.1, 0.62, 0.72, 0xe9c35e, 0.22); b.position.y = 0.31; g.add(b);
    for (const x of [-0.28, 0.28]) { const band = rbox(0.06, 0.66, 0.76, 0xb3823a, 0.3); band.position.set(x, 0.31, 0); g.add(band); }
    for (let i = 0; i < 9; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.16), lam(0xf3d67a)); s.position.set(-0.5 + i * 0.12, 0.6 + (i % 2) * 0.03, -0.3 + (i % 3) * 0.28); s.rotation.set(0.4 * (i % 2 ? 1 : -1), i, 0); g.add(s); }
    return { obj: g };
  },
  scarecrow() {
    const g = new THREE.Group(), wood = 0x8a6444;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.9, 8), lam(wood)); post.position.y = 0.95; post.castShadow = true; g.add(post);
    const arms = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.4, 8), lam(wood)); arms.rotation.z = Math.PI / 2; arms.position.y = 1.32; arms.castShadow = true; g.add(arms);
    const shirt = rbox(0.56, 0.6, 0.3, 0x5a8fc0, 0.3); shirt.position.y = 1.15; g.add(shirt);
    for (const s of [-1, 1]) { const sl = rbox(0.34, 0.2, 0.22, 0x5a8fc0, 0.3); sl.position.set(s * 0.42, 1.3, 0); g.add(sl); const straw = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.2, 6), lam(0xf3d67a)); straw.rotation.z = s * Math.PI / 2; straw.position.set(s * 0.66, 1.3, 0); g.add(straw); }
    const patch = rbox(0.14, 0.14, 0.04, 0xe2584b, 0.3); patch.position.set(0.12, 1.05, 0.16); g.add(patch);
    const head = sized('sack', 0.42); head.position.y = 1.48; g.add(head);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.42, 0.04, 16), lam(0xe9c35e)); brim.position.y = 1.86; brim.castShadow = true; g.add(brim);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.22, 0.2, 16), lam(0xe9c35e)); crown.position.y = 1.97; g.add(crown);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.225, 0.225, 0.05, 16), lam(0xe2584b)); band.position.y = 1.92; g.add(band);
    for (const s of [-1, 1]) { const e = ball(0.035, 0x3b2a1f); e.position.set(s * 0.09, 1.66, 0.19); g.add(e); }
    return { obj: g, anims: [sway(g, 0.025)] };
  },
};
export function crownHen(color: number) {
  const h = makeChicken(color, false); const g = new THREE.Group(); g.add(h.group);
  const crown = new THREE.Group(); crown.position.set(0, 0.8, -0.3); h.head.add(crown);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; const f = sized(i % 2 ? 'flax_flower_A' : 'flax_flower_B', 0.16); f.position.set(Math.cos(a) * 0.15, 0, Math.sin(a) * 0.15); crown.add(f); }
  return { g, h };
}

/** The noticeboard where neighbours pin their orders. Faces +z. `papers` are shown one per open order. */
export function makeBoard() {
  const g = new THREE.Group(), wood = 0x8a6444;
  for (const x of [-0.75, 0.75]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 1.9, 8), lam(wood)); p.position.set(x, 0.95, 0); p.castShadow = true; g.add(p); }
  const board = rbox(1.8, 1.0, 0.12, 0xb98a5a, 0.15); board.position.set(0, 1.35, 0); g.add(board);
  const roof = rbox(2.1, 0.12, 0.4, 0xe2584b, 0.3); roof.position.set(0, 1.98, 0.02); roof.rotation.x = -0.15; g.add(roof);
  const papers: THREE.Mesh[] = [];
  const cols = [0xfff8ea, 0xfdf0c8, 0xe9f4ff];
  for (let i = 0; i < 3; i++) {
    const pp = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.52, 0.02), lam(cols[i])); pp.position.set(-0.55 + i * 0.55, 1.35, 0.075); pp.rotation.z = (i - 1) * 0.07; g.add(pp); papers.push(pp);
    const pin = ball(0.03, 0xe2584b, 8, 6); pin.position.set(0, 0.2, 0.02); pp.add(pin);
  }
  return { group: g, papers };
}
/** A small present: parcels on the doorstep and gift reveals. */
export function makeParcel() { return sized('present_A_red', 0.7); }
/** A cluster of rain mushrooms you can pick. */
export function makeMushrooms() {
  const g = new THREE.Group();
  for (let i = 0; i < 3; i++) { const m = mushroom(0.16 + i * 0.05, i === 1 ? 0xf7c34f : 0xe2584b); m.position.set(Math.cos(i * 2.1) * 0.18, 0, Math.sin(i * 2.1) * 0.18); g.add(m); }
  return g;
}
