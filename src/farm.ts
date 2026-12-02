import * as THREE from 'three';
import { makeHawk, mat, setSoftStyle } from './models';
import { makeDog, makeChicken, makeFarmer, makeCoop, makePatch, makeDecor, makeFence, makeGateItem, treeModel, bushModel, modelWidth, ROCKS, PEBBLES, GRASS } from './kitmodels';
import * as kit from './kit';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { sfx, initAudio, setMuted, isMuted, useSamples, setMusic, isMusicOn, setAmbience, suspendAudio } from './audio';
import { made, makeBoard, makeParcel, makeMushrooms, sized, egg as eggPiece, EGG_GEO, sparkle, rbox, ball, type Anim } from './pieces';
import { icon } from './icons';
import { makeCoopKit, makeFeeder, makeDustBath, makeHayStack, makeSunflowers, makeBirdBath, makeBeehive, makeRun, makePostGeo, BAY, DEPTH, RUN_D, coopHalf } from './buildings';
import {
  EGGS, EGG_KINDS, BREEDS, BREED_IDS, TRAITS, TRAIT_IDS, FINDS, RARITY_WEIGHT, FIND_CHANCE, FIND_PITY, VISITORS, NEIGHBOURS, GIFTS,
  levelFor, xpFor, UNLOCKS, XP, breedOfColor, type EggKind, type BreedId, type TraitId, type Rarity,
} from './content';

setSoftStyle();
useSamples('audio/');
const $ = (id: string) => document.getElementById(id)!;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const dist = (ax: number, az: number, bx: number, bz: number) => Math.hypot(ax - bx, az - bz);
const R = Math.random;
const turn = (g: THREE.Object3D, face: number, k: number) => { let d = face - g.rotation.y; while (d > Math.PI) d -= 6.283; while (d < -Math.PI) d += 6.283; g.rotation.y += d * Math.min(1, k); };

// ---------- save ----------
const SAVE_KEY = 'henstead-save-v1';
let saved: any = null;
try { const s = localStorage.getItem(SAVE_KEY); if (s) saved = JSON.parse(s); } catch { saved = null; }
const SEED: number = saved?.seed ?? ((Math.random() * 1e9) | 0);

function mulberry(a: number) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const wrand = mulberry(SEED);
function hash2(x: number, z: number) { const s = Math.sin(x * 127.1 + z * 311.7 + SEED * 0.001) * 43758.5453; return s - Math.floor(s); }
function vnoise(x: number, z: number) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  return lerp(lerp(hash2(xi, zi), hash2(xi + 1, zi), u), lerp(hash2(xi, zi + 1), hash2(xi + 1, zi + 1), u), v);
}

// ---------- tunables ----------
const DAY = 150, DUSK = 40, NIGHT = 15, CYCLE = DAY + DUSK + NIGHT;
const WORLD_R = 32, COOP_CAP = 4;
const NAMES = ['Mabel', 'Dot', 'Clementine', 'Peggy', 'Hazel', 'Bunty', 'Nora', 'Pip', 'Marigold', 'Olive', 'Betty', 'Juniper', 'Flossie', 'Wren', 'Dolly', 'Maple', 'Tilly', 'Ginger', 'Poppy', 'Ethel', 'Honey', 'Myrtle', 'Fern', 'Bramble'];
// solid: blocks walking. 'hay' is the log pile (kept as the saved id).
type Def = { name: string; cost: number; rad: number; decor?: boolean; solid?: boolean; level?: number; bagOnly?: boolean; fixed?: boolean };
const DEFS: Record<string, Def> = {
  fence: { name: 'Fence', cost: 0, rad: 0 }, gate: { name: 'Gate', cost: 1, rad: 0 },
  patch: { name: 'Feed patch', cost: 2, rad: 1.3 }, coop: { name: 'Coop', cost: 12, rad: 2.2 },
  flowers: { name: 'Flowers', cost: 1, rad: 0.35, decor: true }, hay: { name: 'Log pile', cost: 1, rad: 0.75, decor: true, solid: true },
  lantern: { name: 'Lantern', cost: 2, rad: 0.3, decor: true }, scarecrow: { name: 'Scarecrow', cost: 4, rad: 0.4, decor: true, solid: true },
  bench: { name: 'Bench', cost: 2, rad: 0.8, decor: true, solid: true }, barrel: { name: 'Barrel', cost: 1, rad: 0.45, decor: true, solid: true },
  pumpkins: { name: 'Pumpkins', cost: 1, rad: 0.5, decor: true }, crate: { name: 'Veg crate', cost: 2, rad: 0.6, decor: true, solid: true },
  wheelbarrow: { name: 'Wheelbarrow', cost: 3, rad: 0.7, decor: true, solid: true }, well: { name: 'Well', cost: 6, rad: 1.0, decor: true, solid: true },
  nestbox: { name: 'Nest box', cost: 3, rad: 0.6, solid: true, level: 2 }, run: { name: 'Covered run', cost: 6, rad: 1, level: 2 }, haybale: { name: 'Hay bale', cost: 2, rad: 0.65, decor: true, solid: true, level: 3 },
  feeder: { name: 'Feeder', cost: 4, rad: 0.7, solid: true, level: 3 }, dustbath: { name: 'Dust bath', cost: 4, rad: 0.85, level: 5 },
  sunflowers: { name: 'Sunflowers', cost: 2, rad: 0.45, decor: true, level: 9 }, birdbath: { name: 'Bird bath', cost: 5, rad: 0.6, decor: true, solid: true, level: 10 },
  beehive: { name: 'Beehive', cost: 6, rad: 0.6, decor: true, solid: true, level: 11 },
  pond: { name: 'Pond', cost: 8, rad: 1.8, decor: true, solid: true, level: 4 }, windmill: { name: 'Windmill', cost: 15, rad: 1.5, solid: true, level: 6 },
  tent: { name: 'Picnic tent', cost: 6, rad: 1.2, decor: true, solid: true, level: 7 }, market: { name: 'Market stall', cost: 12, rad: 1.4, solid: true, level: 8 },
  board: { name: 'Noticeboard', cost: 0, rad: 0.9, solid: true, fixed: true },
  fairy: { name: 'Fairy ring', cost: 0, rad: 1.2, fixed: true }, mushrooms: { name: 'Mushrooms', cost: 0, rad: 0.4, fixed: true }, parcel: { name: 'Parcel', cost: 0, rad: 0.4, fixed: true },
};
for (const f of FINDS) DEFS['find:' + f.id] = { name: f.name, cost: 0, rad: 0.4, decor: true, bagOnly: true };
const HEN_COST = 5, ROO_COST = 8;

// ---------- renderer / scene ----------
const canvas = $('c') as HTMLCanvasElement;
// Anti-aliasing costs a lot on high-density screens (iPad) and shows little there.
const renderer = new THREE.WebGLRenderer({ canvas, antialias: window.devicePixelRatio < 2 });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
// ACES keeps the bright sun from clipping the soft gradients baked into the KayKit atlases.
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xcfe6e4);
scene.fog = new THREE.Fog(0xcfe6e4, 70, 120);
const camera = new THREE.PerspectiveCamera(28, 1, 1, 220);
const camTarget = new THREE.Vector3(0, 0, -1);
const CAM_OFF = new THREE.Vector3(0, 25, 27);
let zoom = 0.85;
const hemi = new THREE.HemisphereLight(0xd3ebff, 0x8a8f52, 1.35);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffd9a3, 3.1);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 130 });
sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.04; sun.shadow.radius = 4;
scene.add(sun, sun.target);
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  const base = Math.tan((14 * Math.PI) / 180);
  camera.fov = clamp((2 * Math.atan(base * clamp(1.1 / camera.aspect, 1, 1.9)) * 180) / Math.PI, 28, 62);
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

// ---------- landscape ----------
type Obstacle = { id: number; x: number; z: number; r: number; alive: boolean; bush: boolean; rock: boolean; im: THREE.InstancedMesh; i: number; k: number; rot: number; shake: number; spark?: THREE.Group };
const obstacles: Obstacle[] = [];
const grid = new Map<number, Obstacle[]>();
const gkey = (x: number, z: number) => Math.floor((x + 64) / 4) * 64 + Math.floor((z + 64) / 4);
function addObstacle(o: Obstacle) { o.id = obstacles.length; obstacles.push(o); const k = gkey(o.x, o.z); if (!grid.has(k)) grid.set(k, []); grid.get(k)!.push(o); }
function nearObstacles(x: number, z: number, fn: (o: Obstacle) => void) {
  for (let dx = -4; dx <= 4; dx += 4) for (let dz = -4; dz <= 4; dz += 4) { const l = grid.get(gkey(x + dx, z + dz)); if (l) for (const o of l) if (o.alive) fn(o); }
}
const edgeDist = (x: number, z: number) => Math.hypot(x, z * 1.05) + (vnoise(x * 0.09 + 50, z * 0.09 + 50) - 0.5) * 9;
{
  const g = new THREE.PlaneGeometry(160, 160, 80, 80).rotateX(-Math.PI / 2);
  const p = g.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color(), c2 = new THREE.Color(0x7dab62);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    c.setHex(0xaad27a).lerp(c2, clamp((edgeDist(x, z) - 13) / 9, 0, 1));
    c.offsetHSL(0, 0, (vnoise(x * 0.2, z * 0.2) - 0.5) * 0.06);
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const ground = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true }));
  ground.receiveShadow = true; scene.add(ground);
}
const tm4 = new THREE.Matrix4(), tq = new THREE.Quaternion(), tv = new THREE.Vector3(), ts = new THREE.Vector3();
// Trees that hide the farmer, the dog or a hen dither out (see fadeTrees). They never change size.
// h and r are the tree's height and crown radius in world units; f is its current opacity.
type Standing = { im: THREE.InstancedMesh; i: number; x: number; z: number; k: number; rot: number; f: number; h: number; r: number; o?: Obstacle };
const WHITE = new THREE.Color(1, 1, 1);
const fadeMats = new Map<THREE.Material, THREE.Material>();
/** The pack material, but reading instanceColor.r as an opacity and dithering away pixels below it. */
function fadeMaterial(base: THREE.Material) {
  let m = fadeMats.get(base);
  if (m) return m;
  m = base.clone();
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vFade;')
      .replace('#include <color_vertex>', 'vFade = 1.0;\n' + THREE.ShaderChunk.color_vertex.replace('vColor.xyz *= instanceColor.xyz;', 'vFade = instanceColor.r;'));
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFade;')
      .replace('void main() {', 'void main() {\n  if (vFade < 0.999 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) > vFade) discard;');
  };
  fadeMats.set(base, m);
  return m;
}
const standing: Standing[] = [];
// The random calls below keep the same order as earlier versions, so saved farms clear the same trees and bushes.
(() => {
  type Place = { x: number; z: number; s: number; round?: boolean; model?: string };
  const trees: Place[] = [], bushes: Place[] = [];
  for (let gx = -56; gx <= 56; gx += 2.3) for (let gz = -56; gz <= 56; gz += 2.3) {
    const x = gx + (wrand() - 0.5) * 1.7, z = gz + (wrand() - 0.5) * 1.7, d = edgeDist(x, z), r = wrand();
    if (d < 14) continue;
    if (d < 23) { if (r < 0.5) bushes.push({ x, z, s: 0.8 + wrand() * 0.5 }); else if (r < 0.57) trees.push({ x, z, s: 0.8 + wrand() * 0.4, round: wrand() < 0.5 }); }
    else if (r < 0.72) trees.push({ x, z, s: 0.85 + wrand() * 0.6, round: wrand() < 0.3 });
    else if (r < 0.84) bushes.push({ x, z, s: 0.8 + wrand() * 0.6 });
  }
  const rots = trees.map(t => { const rot = wrand() * 6.28; t.model = treeModel(wrand(), edgeDist(t.x, t.z) < 26); return rot; });
  const brot = bushes.map(b => { b.model = bushModel(wrand()); return wrand() * 6.28; });
  const rrand = mulberry(SEED ^ 0x5eed), rocks: Place[] = [];
  for (let n = 0; n < 400 && rocks.length < 26; n++) {
    const a = rrand() * 6.283, rr = 14 + rrand() * 16, x = Math.cos(a) * rr, z = Math.sin(a) * rr * 0.95;
    if (edgeDist(x, z) < 15.5 || bushes.some(b => dist(b.x, b.z, x, z) < 2.4) || trees.some(t => dist(t.x, t.z, x, z) < 2) || rocks.some(q => dist(q.x, q.z, x, z) < 3)) continue;
    rocks.push({ x, z, s: 0.8 + rrand() * 0.5, model: ROCKS[(rrand() * ROCKS.length) | 0] });
  }
  // One instanced mesh per model per map tile, so tiles off screen are not drawn at all.
  const TILE = 22, key = (p: Place) => p.model + '|' + Math.floor(p.x / TILE) + ',' + Math.floor(p.z / TILE);
  const groups = new Map<string, Place[]>();
  for (const p of [...trees, ...bushes, ...rocks]) { const k = key(p); if (!groups.has(k)) groups.set(k, []); groups.get(k)!.push(p); }
  const imOf = new Map<Place, THREE.InstancedMesh>(), slot = new Map<Place, number>(), all: THREE.InstancedMesh[] = [];
  for (const [k, list] of groups) {
    const im = kit.instanced(k.split('|')[0], list.length); scene.add(im); all.push(im);
    list.forEach((p, i) => { slot.set(p, i); imOf.set(p, im); im.setColorAt(i, WHITE); });
    im.material = fadeMaterial(im.material as THREE.Material);
  }
  const put = (p: Place, k: number, rot: number) => { tq.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, rot); tm4.compose(tv.set(p.x, 0, p.z), tq, ts.setScalar(k)); imOf.get(p)!.setMatrixAt(slot.get(p)!, tm4); };
  trees.forEach((t, i) => {
    const k = t.s * 0.82;
    put(t, k, rots[i]);
    const b = kit.box(t.model!);
    const st: Standing = { im: imOf.get(t)!, i: slot.get(t)!, x: t.x, z: t.z, k, rot: rots[i], f: 1, h: b[4] * k, r: (Math.max(b[3] - b[0], b[5] - b[2]) / 2) * k };
    standing.push(st);
    if (Math.hypot(t.x, t.z) < 37) { const o: Obstacle = { id: 0, x: t.x, z: t.z, r: 0.55 * t.s, alive: true, bush: false, rock: false, im: st.im, i: st.i, k, rot: rots[i], shake: 0 }; addObstacle(o); st.o = o; }
  });
  bushes.forEach((b, i) => {
    const r = 0.85 * b.s, k = (2 * r * 1.1) / modelWidth(b.model!);
    put(b, k, brot[i]);
    if (Math.hypot(b.x, b.z) < 37) addObstacle({ id: 0, x: b.x, z: b.z, r, alive: true, bush: true, rock: false, im: imOf.get(b)!, i: slot.get(b)!, k, rot: brot[i], shake: 0 });
  });
  rocks.forEach(q => {
    const rot = rrand() * 6.28, k = q.s * 1.2;
    put(q, k, rot);
    addObstacle({ id: 0, x: q.x, z: q.z, r: 0.5 * k, alive: true, bush: false, rock: true, im: imOf.get(q)!, i: slot.get(q)!, k, rot, shake: 0 });
  });
  for (const im of all) { im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); }
})();
{ // grass tufts, pebbles and wild flowers give the lawn some texture
  const per = 240, tufts = GRASS.map(g => { const m = kit.instanced(g, per); m.castShadow = false; scene.add(m); return m; });
  const pebbles = PEBBLES.map(g => { const m = kit.instanced(g, 14); scene.add(m); return m; });
  const bloom = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.08, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), 160);
  const c = new THREE.Color();
  for (let i = 0; i < per * GRASS.length; i++) {
    const a = wrand() * 6.283, r = Math.sqrt(wrand()) * 34, x = Math.cos(a) * r, z = Math.sin(a) * r;
    tq.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, a); tm4.compose(tv.set(x, 0, z), tq, ts.setScalar(0.45 + wrand() * 0.45));
    tufts[i % GRASS.length].setMatrixAt((i / GRASS.length) | 0, tm4);
    if (i < 160) { tm4.compose(tv.set(x + 0.4, 0.1, z + 0.3), tq, ts.setScalar(0.8 + wrand() * 0.6)); bloom.setMatrixAt(i, tm4); bloom.setColorAt(i, c.setHex([0xfff6e0, 0xf7d66a, 0xf2a0b0, 0xc9b2f0][(wrand() * 4) | 0])); }
    if (i < 42) { tm4.compose(tv.set(x - 0.6, 0, z - 0.5), tq, ts.setScalar(0.5 + wrand() * 0.6)); pebbles[i % 3].setMatrixAt((i / 3) | 0, tm4); }
  }
  scene.add(bloom);
}
const subjects: Body[] = [], tc = new THREE.Color(), pv = new THREE.Vector3();
const subjPts: number[] = []; // x, y (screen space, -1..1) and distance to the camera, per point
/**
 * Fades a tree when it covers the farmer, the dog or a hen on screen: each tree is a box in screen space
 * (trunk base to crown top, crown width), and only trees nearer the camera than the subject count.
 */
function fadeTrees(dt: number) {
  subjects.length = 0; subjects.push(farmer, dog); for (const h of hens) subjects.push(h);
  subjPts.length = 0;
  for (const s of subjects) for (const sy of [0.3, 1.3]) {
    pv.set(s.x, sy, s.z); const d = pv.distanceTo(camera.position); pv.project(camera);
    if (Math.abs(pv.x) < 1.2 && Math.abs(pv.y) < 1.2) subjPts.push(pv.x, pv.y, d);
  }
  for (const t of standing) {
    let want = 1;
    if (subjPts.length && t.z > camTarget.z - 6 && t.z < camera.position.z - 2 && Math.abs(t.x - camTarget.x) < 30 && !(t.o && !t.o.alive)) {
      const d = Math.hypot(t.x - camera.position.x, t.h * 0.6 - camera.position.y, t.z - camera.position.z) + t.r * 0.5;
      pv.set(t.x, 0, t.z).project(camera); const x0 = pv.x, y0 = pv.y;
      pv.set(t.x, t.h, t.z).project(camera); const y1 = pv.y;
      pv.set(t.x + t.r, t.h * 0.6, t.z).project(camera); const rx = Math.abs(pv.x - x0) * 1.05;
      for (let i = 0; i < subjPts.length; i += 3) {
        if (subjPts[i + 2] < d) continue; // the subject is in front of this tree
        if (Math.abs(subjPts[i] - x0) < rx && subjPts[i + 1] > y0 && subjPts[i + 1] < y1) { want = 0.2; break; }
      }
    }
    if (Math.abs(want - t.f) < 0.005) continue;
    t.f += (want - t.f) * Math.min(1, dt * 6);
    if (Math.abs(want - t.f) < 0.005) t.f = want;
    t.im.setColorAt(t.i, tc.setRGB(t.f, 1, 1)); t.im.instanceColor!.needsUpdate = true;
  }
}
/** k: size factor (1 = full), lean: tilt while being chopped. */
function setObs(o: Obstacle, k: number, lean = 0) {
  const wob = o.shake > 0 && !o.alive ? 0 : o.shake > 0 ? Math.sin(o.shake * 40) * 0.06 : 0;
  tq.setFromAxisAngle(tv.set(0, 0, 1), lean); const q2 = new THREE.Quaternion().setFromAxisAngle(THREE.Object3D.DEFAULT_UP, o.rot); tq.multiply(q2);
  tm4.compose(tv.set(o.x + wob, 0, o.z), tq, ts.setScalar(o.k * k));
  o.im.setMatrixAt(o.i, tm4); o.im.instanceMatrix.needsUpdate = true;
}
function clearObstacle(o: Obstacle, quiet = false) {
  o.alive = false; navDirty();
  setObs(o, 0);
  const patch = new THREE.Mesh(new THREE.CircleGeometry(o.r + 0.6, 7).rotateX(-Math.PI / 2), mat(0xa9c474));
  patch.position.set(o.x, 0.02, o.z); patch.rotation.y = o.id; patch.receiveShadow = true; scene.add(patch);
  if (o.spark) { scene.remove(o.spark); sparks.splice(sparks.indexOf(o.spark), 1); o.spark = undefined; }
  if (!quiet) {
    G.cleared++; G.today.cleared++; sfx.pop(); puff(o.x, 0.6, o.z, o.rock ? 0x9aa3a8 : o.bush ? 0x7fbf4a : 0x6fae4a, o.bush ? 12 : 20, 4);
    addXP(o.rock ? XP.rock : o.bush ? XP.bush : XP.tree);
    if (hidesFind(o) || G.sinceFind >= FIND_PITY - 1) { G.sinceFind = 0; giveFind(rollFind(o.rock ? 'rock' : o.bush ? 'bush' : 'tree'), o.x, o.z); }
    else G.sinceFind++;
  }
}

// ---------- finds ----------
/** Whether an obstacle hides something: fixed per farm (its own hash, so the vegetation RNG is untouched). */
const hidesFind = (o: Obstacle) => { const v = Math.sin(o.id * 91.7 + SEED * 0.0137) * 15731.7; return v - Math.floor(v) < FIND_CHANCE; };
function rollFind(under: 'rock' | 'bush' | 'tree' | 'any', only?: Rarity): string {
  const pick = () => {
    const pool = FINDS.filter(f => (!f.under || f.under === under || under === 'any') && (!only || f.rarity === only));
    let tot = 0; for (const f of pool) tot += RARITY_WEIGHT[f.rarity];
    let r = R() * tot; for (const f of pool) { r -= RARITY_WEIGHT[f.rarity]; if (r <= 0) return f.id; }
    return pool[0].id;
  };
  let id = pick();
  if (G.journal.finds[id] && R() < 0.6) id = pick(); // lean towards things not found yet, so the journal fills
  return id;
}
/** A find pops out of the ground, arcs to the farmer, then gets a reveal card (first time) or a toast. */
const flyers: { m: THREE.Object3D; t: number; x: number; z: number }[] = [];
function giveFind(id: string, x: number, z: number) {
  const f = FINDS.find(f => f.id === id)!, first = !G.journal.finds[id];
  G.journal.finds[id] = (G.journal.finds[id] || 0) + 1; G.stats.finds++; G.today.finds++;
  bagAdd('find:' + id);
  addXP(first ? XP.newFind : XP.find);
  const m = sized(id, 0.55); m.position.set(x, 0.3, z); scene.add(m); flyers.push({ m, t: 0, x, z });
  sfx.find(); ring(x, z, 2.2, 0xfff1a8);
  if (first) { G.today.best = G.today.best || f.name; setTimeout(() => queueSheet(() => revealHtml(f.rarity, f.name, f.blurb + ' It\'s in your bag: place it from the build menu.', 'find:' + id, 'Add to journal')), 700); }
  else toast(`Found another ${f.name.toLowerCase()}. It's in your bag.`, 2800, 'find:' + id);
}
function updateFlyers(dt: number) {
  for (let i = flyers.length - 1; i >= 0; i--) {
    const f = flyers[i]; f.t += dt / 0.9;
    const k = Math.min(1, f.t), tx = farmer.x, tz = farmer.z;
    f.m.position.set(lerp(f.x, tx, k * k), 0.3 + Math.sin(k * Math.PI) * 2.6 + k * 1.2, lerp(f.z, tz, k * k));
    f.m.rotation.y += dt * 8; f.m.scale.setScalar(k < 0.8 ? 1 + Math.sin(k * 6) * 0.1 : (1 - k) * 5);
    if (k >= 1) { scene.remove(f.m); flyers.splice(i, 1); puff(tx, 1.4, tz, 0xfff1a8, 6, 2); }
  }
}
// Sniffing: the dog notices a hidden find near it and marks it with sparkles.
const sparks: THREE.Group[] = [];
let sniffT = 2, sniffedOnce = false;
function sparkGroup() { const g = new THREE.Group(); for (let i = 0; i < 4; i++) { const s = sparkle(0.09 - i * 0.012); s.position.set(Math.cos(i * 1.7) * 0.35, i * 0.15, Math.sin(i * 1.7) * 0.35); g.add(s); } return g; }
function updateSniff(dt: number) {
  sniffT -= dt;
  if (sniffT <= 0 && G.started) {
    sniffT = 1.2;
    let best: Obstacle | null = null, bd = 6.5;
    nearObstacles(dog.x, dog.z, o => { if (!o.spark && hidesFind(o)) { const d = dist(o.x, o.z, dog.x, dog.z) - o.r; if (d < bd) { bd = d; best = o; } } });
    if (best) {
      const o = best as Obstacle, g = sparkGroup(); g.position.set(o.x, o.rock ? 0.9 : o.bush ? 1.3 : 0.7, o.z); scene.add(g); sparks.push(g); o.spark = g;
      dogEmote.visible = true; dogEmoteT = 1.6; sfx.steady();
      if (!sniffedOnce) { sniffedOnce = true; toast(`${DOG_NAME} has sniffed something out. Clear the sparkly ${o.rock ? 'rock' : o.bush ? 'bush' : 'tree'}.`, 4200, 'dog'); }
    }
  }
  const t = performance.now() * 0.001;
  for (const g of sparks) g.children.forEach((c, i) => { c.position.y = ((t * 0.6 + i * 0.25) % 1) * 0.9; c.rotation.y = t * 3 + i; c.scale.setScalar(Math.sin(((t * 0.6 + i * 0.25) % 1) * Math.PI) + 0.15); });
  if (dogEmoteT > 0) { dogEmoteT -= dt; if (dogEmoteT <= 0) dogEmote.visible = false; dogEmote.position.y = 1.55 + Math.abs(Math.sin(t * 8)) * 0.12; }
}

// ---------- placed items ----------
// kinds: the colour of each egg waiting in a coop. bag: came from the bag, so removing it returns it there.
// w, h: a coop's bays and storeys (or a hay stack's height). spent: eggs put into extensions, refunded on removal.
// run: a coop with a covered run along its front (its gate is the coop's `open`).
type Item = { t: string; x: number; z: number; r: number; mesh: THREE.Group; open: boolean; eggs: number; brood: number; grow: number; servings: number; extra?: any; pop?: number; kinds: EggKind[]; bag?: boolean; anims?: Anim[]; w: number; h: number; spent: number; run?: boolean };
const items: Item[] = [];
const coops = () => items.filter(i => i.t === 'coop');
const segOf = (i: Item) => (i.r ? [i.x, i.z - 1, i.x, i.z + 1] : [i.x - 1, i.z, i.x + 1, i.z]);
const door = (c: Item) => ({ x: c.x, z: c.z + DEPTH / 2 + 1.15 });
/** A coop's footprint as a rectangle (walls, nest box on +x, the ramp in front left walkable). */
const coopRect = (c: { x: number; z: number; w: number }) => { const h = coopHalf(c.w); return { x0: c.x - h.x - 0.1, x1: c.x + h.x + 0.65, z0: c.z - h.z - 0.1, z1: c.z + h.z + 0.15 }; };
const inRect = (x: number, z: number, r: { x0: number; x1: number; z0: number; z1: number }, pad = 0) => x > r.x0 - pad && x < r.x1 + pad && z > r.z0 - pad && z < r.z1 + pad;

function buildMesh(t: string, r: number, w = 1, h = 1, run = false): { mesh: THREE.Group; extra?: any } {
  if (t === 'fence') { const m = makeFence(); m.rotation.y = r ? Math.PI / 2 : 0; return { mesh: m }; }
  if (t === 'gate') { const g = makeGateItem(); g.group.rotation.y = r ? Math.PI / 2 : 0; return { mesh: g.group, extra: { leaf: g.leaf } }; }
  if (t === 'coop') {
    const k = makeCoopKit(w, h), vane = k.vane?.getObjectByName('vane');
    const rn = run ? makeRun(w) : null; if (rn) k.group.add(rn.group);
    return { mesh: k.group, extra: { eggs: k.eggs, runGate: rn?.gate, anims: vane ? [(tt: number) => { vane.rotation.y = Math.sin(tt * 0.31) * 0.9 + Math.sin(tt * 1.7) * 0.08; }] : undefined } };
  }
  if (t === 'patch') { const p = makePatch(); return { mesh: p.group, extra: p }; }
  if (t === 'board') { const b = makeBoard(); return { mesh: b.group, extra: b }; }
  const wrap = (o: THREE.Object3D, anims?: Anim[]) => { const g = new THREE.Group(); g.add(o); g.rotation.y = r * Math.PI / 2; o.traverse(m => { if ((m as THREE.Mesh).isMesh) { m.castShadow = true; m.receiveShadow = true; } }); return { mesh: g, extra: { anims } }; };
  if (t.startsWith('find:')) return wrap(sized(t.slice(5), 0.6));
  if (t === 'scarecrow') { const s = made.scarecrow(); s.obj.scale.setScalar(0.95); return wrap(s.obj, s.anims); }
  if (t === 'nestbox') { const n = made.nest(); n.obj.scale.setScalar(1.1); return wrap(n.obj); }
  if (t === 'haybale') return wrap(makeHayStack(h));
  if (t === 'feeder') return wrap(makeFeeder());
  if (t === 'run') { const rn = makeRun(1).group; rn.position.z = -DEPTH / 2 - RUN_D / 2; return wrap(rn); }
  if (t === 'dustbath') return wrap(makeDustBath());
  if (t === 'sunflowers') return wrap(makeSunflowers());
  if (t === 'birdbath') return wrap(makeBirdBath());
  if (t === 'beehive') return wrap(makeBeehive());
  if (t === 'pond') { const n = made.pond(); n.obj.scale.setScalar(1.25); return wrap(n.obj, n.anims); }
  if (t === 'windmill') return wrap(sized('building_windmill_red', 4.2, 'y'));
  if (t === 'tent') return wrap(sized('tent', 2.0));
  if (t === 'market') return wrap(sized('building_market_red', 3.0));
  if (t === 'fairy') { const f = made.fairy(); f.obj.scale.setScalar(1.5); return wrap(f.obj, f.anims); }
  if (t === 'mushrooms') return wrap(makeMushrooms());
  if (t === 'parcel') return wrap(makeParcel());
  const m = makeDecor(t); m.rotation.y = r * Math.PI / 2;
  return { mesh: m };
}
function addItem(t: string, x: number, z: number, r: number, state: Partial<Item> = {}) {
  const b = buildMesh(t, r, state.w || 1, state.h || 1, !!state.run);
  const it: Item = { t, x, z, r, mesh: b.mesh, extra: b.extra, open: false, eggs: 0, brood: 0, grow: -1, servings: 0, kinds: [], w: 1, h: 1, spent: 0, ...state };
  if (it.t === 'coop') { while (it.kinds.length < it.eggs) it.kinds.push('cream'); it.kinds.length = it.eggs; }
  it.anims = b.extra?.anims;
  it.mesh.position.set(x, 0, z);
  scene.add(it.mesh); items.push(it); navDirty();
  if (state.eggs === undefined && G.started) it.pop = 0;
  refreshItem(it);
  return it;
}
/** Swaps an item's mesh after it grows (a coop extension, a taller hay stack), keeping its state. */
function rebuildItem(it: Item) {
  scene.remove(it.mesh);
  const b = buildMesh(it.t, it.r, it.w, it.h, !!it.run);
  it.mesh = b.mesh; it.extra = b.extra; it.anims = b.extra?.anims;
  it.mesh.position.set(it.x, 0, it.z); scene.add(it.mesh); it.pop = 0;
  navDirty(); refreshItem(it);
}
function refreshItem(it: Item) {
  if (it.t === 'coop') it.extra.eggs.forEach((e: THREE.Mesh, i: number) => { e.visible = i < it.eggs; if (e.visible) (e.material as THREE.MeshLambertMaterial).color.setHex(EGGS[it.kinds[i] || 'cream'].color); });
  if (it.t === 'board') it.extra.papers.forEach((p: THREE.Mesh, i: number) => (p.visible = i < G.orders.length));
  if (it.t === 'patch') it.extra.set(it.grow, it.servings);
}
function snap(t: string, r: number, x: number, z: number) {
  const odd = (v: number) => 2 * Math.round((v - 1) / 2) + 1, even = (v: number) => 2 * Math.round(v / 2);
  if (t === 'fence' || t === 'gate') return r ? { x: even(x), z: odd(z) } : { x: odd(x), z: even(z) };
  if (t === 'coop' || t === 'patch') return { x: Math.round(x), z: Math.round(z) };
  return { x: Math.round(x * 2) / 2, z: Math.round(z * 2) / 2 };
}
/** Whether t fits at (x,z). Coops are rectangles (w bays wide); everything else is a circle. `ignore` skips one item (the coop being extended). */
function canPlace(t: string, r: number, x: number, z: number, w = 1, ignore: Item | null = null) {
  if (Math.hypot(x, z) > WORLD_R - 2) return false;
  const d = DEFS[t], line = t === 'fence' || t === 'gate', isCoop = t === 'coop';
  const me = isCoop ? coopRect({ x, z, w }) : null;
  if (me && (Math.hypot(me.x0, z) > WORLD_R - 1.5 || Math.hypot(me.x1, z) > WORLD_R - 1.5)) return false;
  let ok = true;
  nearObstacles(x, z, o => { if (me ? inRect(o.x, o.z, me, o.r * 0.8) : dist(x, z, o.x, o.z) < o.r * 0.8 + (line ? 0.3 : d.rad)) ok = false; });
  if (me) for (let ox = me.x0; ox <= me.x1 + 4; ox += 4) nearObstacles(ox, z, o => { if (inRect(o.x, o.z, me, o.r * 0.8)) ok = false; });
  for (const i of items) {
    if (i === ignore) continue;
    const il = i.t === 'fence' || i.t === 'gate', ir = i.t === 'coop' ? coopRect(i) : null;
    if (me && ir) { if (me.x0 < ir.x1 + 0.3 && me.x1 > ir.x0 - 0.3 && me.z0 < ir.z1 + 1.4 && me.z1 + 1.4 > ir.z0) ok = false; }
    else if (me) { if (inRect(i.x, i.z, me, il ? 0.2 : DEFS[i.t].rad * 0.85)) ok = false; }
    else if (ir) { if (inRect(x, z, ir, line ? 0.2 : d.rad * 0.85) || (dist(x, z, door(i).x, door(i).z) < (line ? 0.9 : d.rad + 0.4))) ok = false; }
    else if (line && il) { if (i.x === x && i.z === z && i.r === r) ok = false; }
    else if (line || il) { const rad = line ? DEFS[i.t].rad : d.rad; if (dist(x, z, i.x, i.z) < rad * 0.75) ok = false; }
    else if (t === 'patch' && i.t === 'patch') { if (dist(x, z, i.x, i.z) < 2) ok = false; } // patches may touch: that's a field
    else if (dist(x, z, i.x, i.z) < (d.rad + DEFS[i.t].rad) * 0.85) ok = false;
  }
  if (isCoop && dist(x, z + DEPTH / 2 + 1.15, farmer.x, farmer.z) < 0.6) ok = false;
  return ok;
}
function removeItem(it: Item) {
  scene.remove(it.mesh); items.splice(items.indexOf(it), 1); navDirty();
  for (const h of hens) if (h.coop === it) { h.coop = null; if (h.state === 'housed') releaseHen(h, it); }
}

// ---------- navigation ----------
const NAV_N = 34, NAV_W = 68;
let navBlock: Uint8Array | null = null, navH = new Uint8Array(0), navV = new Uint8Array(0);
const navCache = new Map<number, Uint16Array>();
function navDirty() { navBlock = null; navCache.clear(); }
const ensureNav = () => { if (!navBlock) navBuild(); };
// Walls: every fence, closed gate and covered-run side as a segment. Built with the nav grid and used for
// collision, line-of-sight (can a hen walk straight there?), the hop animation and the fence posts.
let walls: number[][] = [];
/** The run around a coop's front: left, right, and the front either side of the gate (the gate too, when shut). */
function runWalls(c: Item) {
  const hx = coopHalf(c.w).x, z0 = c.z + DEPTH / 2, z1 = z0 + RUN_D, x0 = c.x - hx, x1 = c.x + hx;
  const w = [[x0, z0, x0, z1], [x1, z0, x1, z1], [x0, z1, c.x - 0.72, z1], [c.x + 0.72, z1, x1, z1]];
  if (!c.open) w.push([c.x - 0.72, z1, c.x + 0.72, z1]);
  return w;
}
const runRect = (c: Item) => { const hx = coopHalf(c.w).x, z0 = c.z + DEPTH / 2; return { x0: c.x - hx, x1: c.x + hx, z0, z1: z0 + RUN_D }; };
function navBuild() {
  const B = (navBlock = new Uint8Array(NAV_W * NAV_W)); navH = new Uint8Array(NAV_W * NAV_W); navV = new Uint8Array(NAV_W * NAV_W);
  const fill = (x: number, z: number, test: (cx: number, cz: number) => boolean, rad: number) => {
    for (let j = Math.floor(z - rad) + NAV_N; j <= Math.floor(z + rad) + NAV_N; j++) for (let i = Math.floor(x - rad) + NAV_N; i <= Math.floor(x + rad) + NAV_N; i++)
      if (i >= 0 && j >= 0 && i < NAV_W && j < NAV_W && test(i - NAV_N + 0.5, j - NAV_N + 0.5)) B[j * NAV_W + i] = 1;
  };
  for (let j = 0; j < NAV_W; j++) for (let i = 0; i < NAV_W; i++) if (Math.hypot(i - NAV_N + 0.5, j - NAV_N + 0.5) > WORLD_R) B[j * NAV_W + i] = 1;
  for (const o of obstacles) if (o.alive) fill(o.x, o.z, (cx, cz) => dist(cx, cz, o.x, o.z) < o.r + 0.25, o.r + 1);
  walls = [];
  for (const i of items) {
    if (i.t === 'coop') { const rc = coopRect(i); fill(i.x, i.z, (cx, cz) => inRect(cx, cz, rc, 0.35), coopHalf(i.w).x + 2); if (i.run) walls.push(...runWalls(i)); }
    else if (DEFS[i.t].solid) fill(i.x, i.z, (cx, cz) => dist(cx, cz, i.x, i.z) < DEFS[i.t].rad * 0.8, 2);
    else if (i.t === 'fence' || (i.t === 'gate' && !i.open)) walls.push(segOf(i));
  }
  // walls become blocked edges between grid cells: a wall along z = k blocks moving between rows k-1 and k
  for (const [ax, az, bx, bz] of walls) {
    if (Math.abs(az - bz) < 0.01) { const j = Math.round(az) + NAV_N; for (let x = Math.min(ax, bx); x < Math.max(ax, bx) - 0.25; x += 0.5) { const i = Math.floor(x + 0.25) + NAV_N; if (i >= 0 && i < NAV_W && j >= 0 && j < NAV_W) navH[j * NAV_W + i] = 1; } }
    else { const i = Math.round(ax) + NAV_N; for (let z = Math.min(az, bz); z < Math.max(az, bz) - 0.25; z += 0.5) { const j = Math.floor(z + 0.25) + NAV_N; if (i >= 0 && i < NAV_W && j >= 0 && j < NAV_W) navV[j * NAV_W + i] = 1; } }
  }
  buildRegions(); buildPosts(); buildPenFloors();
}
function navCan(i: number, j: number, di: number, dj: number) {
  const ni = i + di, nj = j + dj;
  if (ni < 0 || nj < 0 || ni >= NAV_W || nj >= NAV_W || navBlock![nj * NAV_W + ni]) return false;
  if (di && dj) return navCan(i, j, di, 0) && navCan(i, j, 0, dj) && navCan(i + di, j, 0, dj) && navCan(i, j + dj, di, 0);
  if (di > 0) return !navV[j * NAV_W + i + 1]; if (di < 0) return !navV[j * NAV_W + i];
  return dj > 0 ? !navH[(j + 1) * NAV_W + i] : !navH[j * NAV_W + i];
}
function navField(tx: number, tz: number) {
  if (!navBlock) navBuild();
  const ti = clamp(Math.floor(tx) + NAV_N, 0, NAV_W - 1), tj = clamp(Math.floor(tz) + NAV_N, 0, NAV_W - 1), key = tj * NAV_W + ti;
  let f = navCache.get(key);
  if (f) return f;
  f = new Uint16Array(NAV_W * NAV_W).fill(65535); f[key] = 0;
  const q = [key];
  for (let h = 0; h < q.length; h++) {
    const k = q[h], i = k % NAV_W, j = (k / NAV_W) | 0;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = (j + dj) * NAV_W + i + di;
      if (navCan(i + di, j + dj, -di, -dj) || (k === key && i + di >= 0 && j + dj >= 0 && i + di < NAV_W && j + dj < NAV_W && !navBlock![n] && navCan(i, j, di, dj))) if (f[n] === 65535) { f[n] = f[k] + 1; q.push(n); }
    }
  }
  if (navCache.size > 300) navCache.clear();
  navCache.set(key, f);
  return f;
}
/** Next point to walk to on the way to (tx,tz), or null when fences leave no way through. */
function navStep(x: number, z: number, tx: number, tz: number): Body | null {
  const f = navField(tx, tz), i = clamp(Math.floor(x) + NAV_N, 0, NAV_W - 1), j = clamp(Math.floor(z) + NAV_N, 0, NAV_W - 1), d0 = f[j * NAV_W + i];
  if (d0 <= 1) return { x: tx, z: tz };
  let best = d0, bi = 0, bj = 0;
  for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
    if ((!di && !dj) || !navCan(i, j, di, dj)) continue;
    const d = f[(j + dj) * NAV_W + i + di];
    if (d < best) { best = d; bi = di; bj = dj; }
  }
  return best < d0 ? { x: i + bi - NAV_N + 0.5, z: j + bj - NAV_N + 0.5 } : null;
}
function nearFence(x: number, z: number) {
  ensureNav();
  for (const w of walls) {
    if (Math.min(w[0], w[2]) - 1 > x || Math.max(w[0], w[2]) + 1 < x || Math.min(w[1], w[3]) - 1 > z || Math.max(w[1], w[3]) + 1 < z) continue;
    const p = { x, z }; pushSeg(p, 0.45, w); if (p.x !== x || p.z !== z) return true;
  }
  return false;
}

// ---------- regions and pens ----------
// Cells joined by walkable moves share a region. The biggest is the farm; any other region bounded by a wall is a
// pen (closed, because a gate is shut). Hens only choose places in their own region, and the fox can't reach a pen.
let region = new Int32Array(0), regionSize: number[] = [], regionWalled: boolean[] = [], mainRegion = 0, penCount = 0, penSeen = -1;
const cellOf = (x: number, z: number) => clamp(Math.floor(z) + NAV_N, 0, NAV_W - 1) * NAV_W + clamp(Math.floor(x) + NAV_N, 0, NAV_W - 1);
function buildRegions() {
  region = new Int32Array(NAV_W * NAV_W).fill(-1); regionSize = []; regionWalled = [];
  const q: number[] = [];
  for (let start = 0; start < region.length; start++) {
    if (navBlock![start] || region[start] >= 0) continue;
    const id = regionSize.length; let n = 0, walled = false;
    region[start] = id; q.length = 0; q.push(start);
    for (let h = 0; h < q.length; h++) {
      const k = q[h], i = k % NAV_W, j = (k / NAV_W) | 0; n++;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ni = i + di, nj = j + dj; if (ni < 0 || nj < 0 || ni >= NAV_W || nj >= NAV_W) continue;
        const nk = nj * NAV_W + ni;
        if (navBlock![nk]) continue;
        if (!navCan(i, j, di, dj)) { walled = true; continue; }
        if (region[nk] < 0) { region[nk] = id; q.push(nk); }
      }
    }
    regionSize.push(n); regionWalled.push(walled);
  }
  mainRegion = regionSize.indexOf(Math.max(0, ...regionSize));
  penCount = regionSize.filter((n, id) => isPen(id)).length;
}
const isPen = (id: number) => id >= 0 && id !== mainRegion && regionWalled[id] && regionSize[id] >= 2 && regionSize[id] <= 700;
const regionAt = (x: number, z: number) => { ensureNav(); return region[cellOf(x, z)]; };
/** Whether a hen at (x,z) is shut in a pen or a closed run: the fox can't get to her. */
const penned = (x: number, z: number) => isPen(regionAt(x, z));
const inRun = (x: number, z: number) => coops().some(c => c.run && inRect(x, z, runRect(c)));
/** Whether the straight line between two points crosses a wall. */
function wallBetween(ax: number, az: number, bx: number, bz: number) {
  ensureNav();
  for (const w of walls) {
    const d1 = (w[2] - w[0]) * (az - w[1]) - (w[3] - w[1]) * (ax - w[0]), d2 = (w[2] - w[0]) * (bz - w[1]) - (w[3] - w[1]) * (bx - w[0]);
    const d3 = (bx - ax) * (w[1] - az) - (bz - az) * (w[0] - ax), d4 = (bx - ax) * (w[3] - az) - (bz - az) * (w[2] - ax);
    if (d1 * d2 < 0 && d3 * d4 <= 0) return true; // touching a wall's end counts: fence joints are not gaps
  }
  return false;
}
// Fence posts at every joint, corner and end, so runs read as one fence.
const postGeo = (() => { const b = kit.box('fence_wood_straight'), s = 2 / 1.155; return makePostGeo((b[4] - b[1]) * s + 0.1); })();
const postIM = new THREE.InstancedMesh(postGeo.post, postGeo.postMat, 600), capIM = new THREE.InstancedMesh(postGeo.cap, postGeo.capMat, 600);
for (const m of [postIM, capIM]) { m.castShadow = true; m.receiveShadow = true; m.count = 0; m.frustumCulled = false; scene.add(m); }
function buildPosts() {
  const pts = new Map<string, [number, number]>();
  for (const i of items) if (i.t === 'fence' || i.t === 'gate') { const sg = segOf(i); pts.set(sg[0] + ',' + sg[1], [sg[0], sg[1]]); pts.set(sg[2] + ',' + sg[3], [sg[2], sg[3]]); }
  let n = 0;
  for (const [x, z] of pts.values()) { if (n >= 600) break; tm4.makeTranslation(x, 0, z); postIM.setMatrixAt(n, tm4); capIM.setMatrixAt(n, tm4); n++; }
  postIM.count = capIM.count = n; postIM.instanceMatrix.needsUpdate = capIM.instanceMatrix.needsUpdate = true;
}
// A soft straw-coloured floor inside closed pens, so you can see a pen has formed.
const penFloor = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0xe7d58e, transparent: true, opacity: 0.32, depthWrite: false }));
penFloor.position.y = 0.025; penFloor.renderOrder = -1; scene.add(penFloor);
function buildPenFloors() {
  const v: number[] = [];
  for (let k = 0; k < region.length; k++) if (isPen(region[k])) {
    const x = (k % NAV_W) - NAV_N, z = ((k / NAV_W) | 0) - NAV_N;
    v.push(x, 0, z, x, 0, z + 1, x + 1, 0, z, x + 1, 0, z, x, 0, z + 1, x + 1, 0, z + 1);
  }
  penFloor.geometry.dispose(); penFloor.geometry = new THREE.BufferGeometry(); penFloor.geometry.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  if (penSeen >= 0 && penCount > penSeen && G.started) setTimeout(() => toast('A pen! With its gate shut, hens inside are safe from the fox.', 4200, 'item:gate'), 300);
  penSeen = penCount;
}

// ---------- collision ----------
type Body = { x: number; z: number };
function pushSeg(p: Body, r: number, s: number[]) {
  const dx = s[2] - s[0], dz = s[3] - s[1];
  const t = clamp(((p.x - s[0]) * dx + (p.z - s[1]) * dz) / (dx * dx + dz * dz), 0, 1);
  const cx = s[0] + dx * t, cz = s[1] + dz * t, d = Math.hypot(p.x - cx, p.z - cz);
  if (d < r && d > 1e-5) { const k = (r - d) / d; p.x += (p.x - cx) * k; p.z += (p.z - cz) * k; }
}
function collide(p: Body, r: number, fences: boolean) {
  nearObstacles(p.x, p.z, o => {
    const d = dist(p.x, p.z, o.x, o.z), min = o.r + r;
    if (d < min && d > 1e-5) { const k = (min - d) / d; p.x += (p.x - o.x) * k; p.z += (p.z - o.z) * k; }
  });
  for (const i of items) {
    if (i.t === 'coop') {
      const rc = coopRect(i), cx = (rc.x0 + rc.x1) / 2, cz = (rc.z0 + rc.z1) / 2, hx = (rc.x1 - rc.x0) / 2 + r, hz = (rc.z1 - rc.z0) / 2 + r, dx = p.x - cx, dz = p.z - cz;
      if (Math.abs(dx) < hx && Math.abs(dz) < hz) { if (hx - Math.abs(dx) < hz - Math.abs(dz)) p.x = cx + Math.sign(dx || 1) * hx; else p.z = cz + Math.sign(dz || 1) * hz; }
    } else if (DEFS[i.t].solid) {
      const d = dist(p.x, p.z, i.x, i.z), min = DEFS[i.t].rad * 0.8 + r;
      if (d < min && d > 1e-5) { const k = (min - d) / d; p.x += (p.x - i.x) * k; p.z += (p.z - i.z) * k; }
    }
  }
  if (fences) { ensureNav(); for (const w of walls) if (p.x > Math.min(w[0], w[2]) - 1 && p.x < Math.max(w[0], w[2]) + 1 && p.z > Math.min(w[1], w[3]) - 1 && p.z < Math.max(w[1], w[3]) + 1) pushSeg(p, r + 0.1, w); }
  const d = Math.hypot(p.x, p.z);
  if (d > WORLD_R) { p.x *= WORLD_R / d; p.z *= WORLD_R / d; }
}
function isOpen(x: number, z: number, margin: number) {
  if (Math.hypot(x, z) > WORLD_R - 2) return false;
  let ok = true;
  nearObstacles(x, z, o => { if (dist(x, z, o.x, o.z) < o.r + margin) ok = false; });
  for (const i of items) if (i.t === 'coop' && inRect(x, z, coopRect(i), 0.6)) ok = false;
  return ok;
}

// ---------- effects ----------
const particles: { m: THREE.Mesh; vx: number; vy: number; vz: number; life: number }[] = [];
const pGeo = new THREE.BoxGeometry(0.14, 0.05, 0.14);
function puff(x: number, y: number, z: number, color: number, n: number, speed = 3) {
  for (let i = 0; i < n; i++) {
    let p = particles.find(q => q.life <= 0);
    if (!p) { if (particles.length > 90) return; p = { m: new THREE.Mesh(pGeo, mat(color)), vx: 0, vy: 0, vz: 0, life: 0 }; scene.add(p.m); particles.push(p); }
    p.m.material = mat(color); p.m.visible = true; p.m.position.set(x, y, z);
    const a = R() * 6.283;
    p.vx = Math.cos(a) * speed * R(); p.vz = Math.sin(a) * speed * R(); p.vy = 2 + R() * 3; p.life = 0.7 + R() * 0.5;
  }
}
const rings: { m: THREE.Mesh; t: number; max: number; dur: number }[] = [];
function ring(x: number, z: number, max: number, color: number, dur = 0.6) {
  let r = rings.find(q => q.t >= q.dur);
  if (!r) { const m = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false })); r = { m, t: 0, max, dur }; rings.push(r); scene.add(m); }
  (r.m.material as THREE.MeshBasicMaterial).color.setHex(color);
  r.m.position.set(x, 0.06, z); r.m.visible = true; r.t = 0; r.max = max; r.dur = dur;
}
const marker = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.4, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfff3c4, transparent: true, opacity: 0.8, depthWrite: false }));
marker.visible = false; scene.add(marker);

// ---------- state ----------
type Order = { id: number; who: string; line: string; want: Partial<Record<EggKind, number>>; xp: number; gift: string };
type Today = { eggs: number; laid: number; finds: number; xp: number; hearts: number; orders: number; cleared: number; best: string };
const newToday = (): Today => ({ eggs: 0, laid: 0, finds: 0, xp: 0, hearts: 0, orders: 0, cleared: 0, best: '' });
const G = {
  started: false, day: 1, clock: 0, eggs: 10, cleared: 0, goal: 0, sky: 0,
  stats: { collected: 0, planted: 0, brought: 0, hatched: 0, bought: 0, finds: 0, orders: 0, pets: 0 },
  /** eggs in the basket by colour; G.eggs is always their sum */
  basket: { cream: 10 } as Partial<Record<EggKind, number>>,
  /** gifts and finds waiting to be placed, by build id */
  bag: {} as Record<string, number>,
  xp: 0, level: 1,
  journal: { finds: {} as Record<string, number>, breeds: {} as Record<string, boolean>, eggs: {} as Record<string, number>, visitors: {} as Record<string, boolean> },
  orders: [] as Order[], orderSeq: 0,
  sinceFind: 0, weather: 'clear' as 'clear' | 'rain' | 'sunny', event: '' as string,
  today: newToday(), summaryShown: false,
};
const DOG_NAME = 'Biscuit';
// ---------- eggs, rosettes and the bag ----------
const basketTotal = () => EGG_KINDS.reduce((s, k) => s + (G.basket[k] || 0), 0);
function addEggs(kind: EggKind, n = 1) { G.basket[kind] = (G.basket[kind] || 0) + n; G.eggs = basketTotal(); }
/** Spends n eggs, commonest colour first and golden last, so rare eggs are kept for orders. */
function spendEggs(n: number) {
  for (let i = 0; i < n; i++) {
    const k = EGG_KINDS.filter(k => (G.basket[k] || 0) > 0).sort((a, b) => (a === 'golden' ? 1 : 0) - (b === 'golden' ? 1 : 0) || (G.basket[b] || 0) - (G.basket[a] || 0))[0];
    if (!k) break; G.basket[k]!--;
  }
  G.eggs = basketTotal();
}
let levelQueue: number[] = [];
function addXP(n: number) {
  if (n <= 0) return;
  G.xp += n; G.today.xp += n;
  const l = levelFor(G.xp);
  while (G.level < l) { G.level++; levelQueue.push(G.level); }
}
const bagAdd = (t: string, n = 1) => { G.bag[t] = (G.bag[t] || 0) + n; };
const unlockedBreeds = () => BREED_IDS.filter(b => BREEDS[b].cost > 0 && BREEDS[b].level <= G.level);
const phase = () => (G.clock < DAY ? 'day' : G.clock < DAY + DUSK ? 'dusk' : 'night');
const keys = new Set<string>();
/** A short message with an optional picture (an icon key, see iconFor). */
function toast(msg: string, ms = 3200, ic = '') {
  const t = $('toast'); $('toastT').textContent = msg; t.classList.add('show');
  t.classList.toggle('noic', !ic); if (ic) ($('toastIc') as HTMLImageElement).src = iconFor(ic);
  clearTimeout((toast as any).h); (toast as any).h = setTimeout(() => t.classList.remove('show'), ms);
}

// ---------- icons: every picture in the UI is rendered from the game's models ----------
function rosetteModel() {
  const g = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.1, 18), new THREE.MeshLambertMaterial({ color: 0xa98bd8 })); disc.rotation.x = Math.PI / 2; disc.position.y = 0.9; g.add(disc);
  const mid = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.14, 16), new THREE.MeshLambertMaterial({ color: 0xf7c34f })); mid.rotation.x = Math.PI / 2; mid.position.set(0, 0.9, 0.03); g.add(mid);
  for (const sx of [-1, 1]) { const tail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.65, 0.05), new THREE.MeshLambertMaterial({ color: 0x7f62b3 })); tail.position.set(sx * 0.16, 0.35, -0.03); tail.rotation.z = sx * 0.25; g.add(tail); }
  return g;
}
const henModel = (b: BreedId, chick = false) => makeChicken(BREEDS[b].look, chick).group;
function iconFor(key: string, sil = false): string {
  const [kind, arg] = key.includes(':') ? [key.slice(0, key.indexOf(':')), key.slice(key.indexOf(':') + 1)] : [key, ''];
  const mk: Record<string, () => THREE.Object3D> = {
    egg: () => eggPiece(EGGS[(arg || 'cream') as EggKind].color, EGGS[(arg || 'cream') as EggKind].speckle, arg === 'golden'),
    hen: () => henModel('leghorn'), breed: () => henModel(arg as BreedId), rooster: () => makeChicken(0xf1ece0, false, true).group, chick: () => henModel('leghorn', true),
    dog: () => makeDog().group, farmer: () => { const c = SkeletonUtils.clone(kit.farmerGltf!.scene); c.scale.setScalar(0.8); return c; },
    fox: () => made.fox().obj, hawk: () => makeHawk().group, snake: () => made.snake().obj, fairy: () => made.fairy().obj, mushroom: () => makeMushrooms(),
    stray: () => henModel('orpington'), butterfly: () => made.butterfly().obj, parcel: () => makeParcel(),
    lumber: () => sized('resource_lumber', 1), journal: () => sized('journal_open', 1), board: () => makeBoard().group, rosette: rosetteModel,
    sack: () => sized('sack', 1), bucket: () => sized('bucket_water', 1), coop: () => makeCoopKit(1, 1).group, flower: () => sized('flax_flower_A', 1), heart: () => { const h = ball(0.4, 0xe2584b); return h; },
    find: () => sized(arg, 1), item: () => { const m = buildMesh(arg, 0).mesh; const gl = m.getObjectByName('glow'); if (gl) gl.removeFromParent(); return m; },
  };
  const make = mk[kind] || mk.egg;
  const elev = kind === 'journal' ? 40 : kind === 'item' && (arg === 'fence' || arg === 'gate') ? 25 : kind === 'egg' ? 10 : 18;
  return icon(key, make, { sil, elev, angle: kind === 'board' || kind === 'coop' || kind === 'item' ? -0.4 : -0.55 });
}
function fillIcons(root: ParentNode = document) { root.querySelectorAll<HTMLImageElement>('img[data-icon]').forEach(img => { const k = img.dataset.icon!; if (img.dataset.done !== k) { img.src = iconFor(k); img.dataset.done = k; } }); }
const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
function seeVisitor(id: string) {
  if (G.journal.visitors[id]) return;
  G.journal.visitors[id] = true;
  const v = VISITORS.find(v => v.id === id); if (v) setTimeout(() => toast(`New in the journal: ${v.name}.`, 3200, id), 2600);
}

// ---------- farmer ----------
const farmerModel = makeFarmer();
scene.add(farmerModel.group);
type Interact = { kind: 'coop' | 'patch' | 'gate' | 'obst' | 'hen' | 'pet' | 'board' | 'pick'; ref: any; label: string; x: number; z: number; reach: number };
const farmer = { x: 0, z: 0, vx: 0, vz: 0, face: 0, anim: 0, hop: 0, target: null as Body | null, pending: null as Interact | null, act: null as { o: Obstacle; t: number } | null };

// ---------- dog ----------
const dogModel = makeDog();
scene.add(dogModel.group);
const dog = { x: 1.5, z: 1, vx: 0, vz: 0, face: 0, anim: 0, hop: 0, mode: 'heel' as 'heel' | 'gather' | 'bring' | 'chase', steady: false, t: 0, swept: 0, last: NaN, prey: null as any };
const dogWorking = () => dog.mode === 'gather' || dog.mode === 'bring';

// ---------- emotes: small icons over a hen that needs something ----------
const emoteTex: Record<string, THREE.CanvasTexture> = {};
function emoteTexture(kind: string) {
  if (emoteTex[kind]) return emoteTex[kind];
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#f6f1e4'; g.beginPath(); g.arc(32, 30, 26, 0, 6.3); g.fill(); g.beginPath(); g.moveTo(22, 50); g.lineTo(32, 63); g.lineTo(42, 50); g.fill();
  if (kind === 'hungry') { g.fillStyle = '#d9a23a'; for (const [x, y] of [[23, 26], [41, 26], [32, 38]]) { g.beginPath(); g.ellipse(x, y, 6, 9, 0.4, 0, 6.3); g.fill(); } }
  else { g.fillStyle = kind === 'spooked' || kind === 'eat' || kind === 'love' || kind === 'sniff' ? '#d8553f' : '#3b2a1f'; g.font = `800 ${kind === 'love' ? 46 : 40}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(kind === 'spooked' || kind === 'sniff' ? '!' : kind === 'lost' ? '?' : kind === 'eat' || kind === 'love' ? '\u2665' : 'z', 32, 33); }
  return (emoteTex[kind] = new THREE.CanvasTexture(cv));
}
function makeEmote(parent: THREE.Object3D) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false }));
  s.position.y = 1.45; s.scale.setScalar(0.75); s.visible = false; parent.add(s);
  return s;
}
const dogEmote = makeEmote(dogModel.group); dogEmote.material.map = emoteTexture('sniff');
let dogEmoteT = 0;

// ---------- hens ----------
type Hen = {
  name: string; color: number; chick: boolean; rooster: boolean; cock: boolean; x: number; z: number; vx: number; vz: number;
  fear: number; panic: number; bold: number; wx: number; wz: number; idle: number; jit: number; jitT: number; face: number; anim: number;
  model: ReturnType<typeof makeChicken>; state: 'out' | 'housed'; coop: Item | null; fed: number; spooked: boolean; rough: boolean; laid: boolean;
  eatT: number; patch: Item | null; seekT: number; lost: boolean; emote: THREE.Sprite; emoteKind: string;
  breed: BreedId; trait: TraitId; hearts: number; petted: boolean; loveT: number; doubled: boolean; egg: EggKind | ''; bathT: number; stuckT: number; lx: number; lz: number;
};
const hens: Hen[] = [];
function addHen(o: Partial<Hen> & { x: number; z: number }) {
  const chick = !!o.chick, rooster = !!o.rooster;
  const breed: BreedId = o.breed || (o.color && o.color !== 0xf2d35a && o.color !== 0x9c3a22 ? breedOfColor(o.color) : (['leghorn', 'rir', 'orpington'] as BreedId[])[(R() * 3) | 0]);
  const color = chick ? 0xf2d35a : rooster ? 0x9c3a22 : BREEDS[breed].look;
  const used = new Set(hens.map(h => h.name));
  const name = o.name || (rooster && !chick ? 'Rooster' : NAMES.filter(n => !used.has(n))[(R() * (NAMES.length - used.size)) | 0] || 'Hen ' + (hens.length + 1));
  const model = makeChicken(chick || rooster ? color : BREEDS[breed].look, chick, rooster && !chick);
  if (chick) model.group.traverse(m => { const mm = m as THREE.Mesh; if (mm.isMesh && !mm.userData.tinted) { mm.material = (mm.material as THREE.MeshLambertMaterial).clone(); (mm.material as THREE.MeshLambertMaterial).color.lerp(new THREE.Color(BREEDS[breed].look), 0.35); mm.userData.tinted = true; } });
  scene.add(model.group);
  const h: Hen = {
    vx: 0, vz: 0, fear: 0, panic: 0, bold: R(), wx: o.x, wz: o.z, idle: R() * 3, jit: 0, jitT: 0, face: R() * 6.28, anim: R() * 10,
    state: 'out', coop: null, fed: 0.3, spooked: false, rough: false, laid: false, eatT: 0, patch: null, seekT: R() * 4, lost: false, emote: makeEmote(model.group), emoteKind: '', cock: chick && R() < 0.2,
    trait: TRAIT_IDS[(R() * TRAIT_IDS.length) | 0], hearts: 0, petted: false, loveT: 0, doubled: false, egg: '', bathT: 0, stuckT: 0, lx: 0, lz: 0,
    ...o, name, color, chick, rooster, model, breed,
  };
  hens.push(h);
  if (!rooster && !chick) G.journal.breeds[breed] = true;
  return h;
}
function removeHen(h: Hen) { scene.remove(h.model.group); hens.splice(hens.indexOf(h), 1); }
const theRooster = () => hens.find(h => h.rooster && !h.chick) || null;
const outHens = () => hens.filter(h => h.state === 'out');
const coopCount = (c: Item) => hens.filter(h => h.coop === c).length;
const birds = () => hens.length + coops().reduce((s, c) => s + c.brood, 0);
/** Nest boxes within 5 of a coop each add two places, up to two boxes per coop. */
const nestBoxes = (c: Item) => Math.min(2 * c.w, items.filter(i => i.t === 'nestbox' && inRect(i.x, i.z, coopRect(c), 2.6)).length);
const capOf = (c: Item) => COOP_CAP * c.w * c.h + nestBoxes(c) * 2;
const capacity = () => coops().reduce((s, c) => s + capOf(c), 0);
function releaseHen(h: Hen, c: Item) {
  const d = door(c);
  Object.assign(h, { state: 'out', x: d.x + (R() - 0.5) * 1.5, z: d.z + R() * 0.8, vx: 0, vz: 0.8, wx: d.x + (R() - 0.5) * 6, wz: d.z + 2 + R() * 4, idle: 0, fear: 0, panic: 0 });
  h.model.group.visible = true;
}

// ---------- predators (gentle: they spook hens and steal eggs, nothing dies) ----------
const hawkModel = makeHawk(); hawkModel.group.visible = false; scene.add(hawkModel.group);
const hawkShadow = new THREE.Mesh(new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x1a1a22, transparent: true, opacity: 0.25, depthWrite: false }));
hawkShadow.visible = false; scene.add(hawkShadow);
const hawk = { state: 'none' as 'none' | 'circle' | 'dive' | 'leave', t: 0, a: 0, x: 0, y: 12, z: 0, target: null as Hen | null, timer: 45 };
// The rounded fox and coiled snake from pieces.ts (the library shows the same models).
const foxM = made.fox(), snakeM = made.snake();
foxM.obj.scale.setScalar(1.15); snakeM.obj.scale.setScalar(0.8);
const foxGroup = new THREE.Group(), snakeGroup = new THREE.Group(); foxGroup.add(foxM.obj); snakeGroup.add(snakeM.obj);
type Pred = { kind: 'fox' | 'snake'; state: 'none' | 'hunt' | 'flee'; x: number; z: number; t: number; timer: number; steal: number; anim: number; group: THREE.Group };
const fox: Pred = { kind: 'fox', state: 'none', x: 0, z: 0, t: 0, timer: 6, steal: 0, anim: 0, group: foxGroup };
const snake: Pred = { kind: 'snake', state: 'none', x: 0, z: 0, t: 0, timer: 50, steal: 0, anim: 0, group: snakeGroup };
for (const p of [fox, snake]) { p.group.visible = false; scene.add(p.group); }

// ---------- interaction ----------
let panelFor: { kind: string; ref: any } | null = null;
function findInteract(x: number, z: number, rad: number, click: boolean): Interact | null {
  let best: Interact | null = null, bs = 1e9;
  const consider = (i: Interact, size: number, bias = 0) => { const d = dist(x, z, i.x, i.z) - size; if (d < rad && d + bias < bs) { bs = d + bias; best = i; } };
  for (const i of items) {
    if (i.t === 'coop') { const d = door(i), lab = i.eggs ? `Collect ${i.eggs} egg${i.eggs > 1 ? 's' : ''}` : 'Look in the coop'; consider({ kind: 'coop', ref: i, label: lab, x: d.x, z: d.z - 0.3, reach: 1.9 }, click ? 1.6 : 1.0, -0.5); }
    else if (i.t === 'patch' && i.grow < 0) consider({ kind: 'patch', ref: i, label: 'Sow feed', x: i.x, z: i.z, reach: 2.1 }, 1.1);
    else if (i.t === 'gate') consider({ kind: 'gate', ref: i, label: i.open ? 'Close gate' : 'Open gate', x: i.x, z: i.z, reach: 2 }, 0.9, -0.3);
    if (i.t === 'coop' && i.run) consider({ kind: 'gate', ref: i, label: i.open ? 'Shut the run' : 'Open the run', x: i.x, z: i.z + DEPTH / 2 + RUN_D + 0.2, reach: 2 }, 0.9, -0.3);
    else if (i.t === 'board') consider({ kind: 'board', ref: i, label: G.orders.length ? `Orders (${G.orders.length})` : 'Noticeboard', x: i.x, z: i.z + 0.6, reach: 1.9 }, 0.9, -0.2);
    else if (i.t === 'fairy' || i.t === 'mushrooms' || i.t === 'parcel') consider({ kind: 'pick', ref: i, label: i.t === 'fairy' ? 'Look inside the ring' : i.t === 'parcel' ? 'Open the parcel' : 'Pick mushrooms', x: i.x, z: i.z, reach: i.t === 'fairy' ? 2.2 : 1.5 }, i.t === 'fairy' ? 1.2 : 0.5, -0.4);
  }
  if (!click && phase() !== 'night') for (const h of hens) if (h.state === 'out' && !h.petted && !h.chick) consider({ kind: 'pet', ref: h, label: `Pet ${h.name}`, x: h.x, z: h.z, reach: 1.4 }, 0.4, 0.1);
  nearObstacles(x, z, o => consider({ kind: 'obst', ref: o, label: o.rock ? 'Break rock' : o.bush ? 'Clear bush' : 'Chop tree', x: o.x, z: o.z, reach: o.r + 1.1 }, o.r, 0.3));
  if (click) for (const h of hens) if (h.state === 'out') consider({ kind: 'hen', ref: h, label: h.name, x: h.x, z: h.z, reach: 30 }, 0.5, -0.2);
  return best;
}
function doInteract(i: Interact) {
  if (i.kind === 'coop') {
    const c: Item = i.ref;
    if (c.eggs) {
      const n = c.eggs, fresh = c.kinds.filter((k, i) => !G.journal.eggs[k] && c.kinds.indexOf(k) === i);
      for (const k of c.kinds) { addEggs(k); G.journal.eggs[k] = (G.journal.eggs[k] || 0) + 1; }
      G.stats.collected += n; G.today.eggs += n; addXP(n * XP.egg);
      const rare = c.kinds.filter(k => k !== 'cream' && k !== 'brown');
      toast(`Collected ${n} egg${n > 1 ? 's' : ''}${rare.length ? `, including ${rare.length > 1 ? rare.length + ' special ones' : 'a ' + EGGS[rare[0]].name.toLowerCase()}` : ''}.`, 3000, 'egg:' + (rare[0] || c.kinds[0] || 'cream'));
      puff(c.x, 0.5, c.z + 1.6, 0xf6ead2, 6, 2); c.eggs = 0; c.kinds = []; sfx.home(); refreshItem(c);
      for (const k of fresh) if (k !== 'cream' && k !== 'brown') queueSheet(() => revealHtml(k === 'golden' ? 'rare' : 'egg', EGGS[k].name, EGGS[k].blurb, 'egg:' + k, 'Into the basket'));
      const special = fresh.filter(k => k !== 'cream' && k !== 'brown');
      if (special.length) G.today.best = G.today.best || EGGS[special[special.length - 1]].name;
    } else showPanel('coop', c);
  } else if (i.kind === 'patch') { i.ref.grow = 0; G.stats.planted++; refreshItem(i.ref); sfx.dig(); puff(i.x, 0.3, i.z, 0x8a6444, 6, 2); toast('Feed sown. It ripens in about a minute.'); }
  else if (i.kind === 'gate') { i.ref.open = !i.ref.open; navDirty(); sfx.dig(); }
  else if (i.kind === 'obst') farmer.act = { o: i.ref, t: 0 };
  else if (i.kind === 'hen') showPanel('hen', i.ref);
  else if (i.kind === 'pet') pet(i.ref);
  else if (i.kind === 'board') openOrders();
  else if (i.kind === 'pick') pickUp(i.ref);
  queueSave();
}
/** Fairy rings, rain mushrooms and parcels: one-off things that turn up in the morning. */
function pickUp(it: Item) {
  removeItem(it); sfx.pop(); puff(it.x, 0.5, it.z, it.t === 'fairy' ? 0xfff1a8 : 0xe2584b, 12, 3);
  if (it.t === 'fairy') { seeVisitor('fairy'); addXP(XP.fairy); giveFind(rollFind('any', R() < 0.5 ? 'rare' : 'uncommon'), it.x, it.z); }
  else if (it.t === 'mushrooms') { seeVisitor('mushroom'); addXP(XP.mushroom); for (const h of hens) if (dist(h.x, h.z, it.x, it.z) < 6) h.fed = Math.min(1, h.fed + 0.25); toast('Mushrooms! The hens nearby gobble the crumbs.', 2800, 'mushroom'); }
  else { const g = it.extra?.gift || GIFTS[(R() * GIFTS.length) | 0], who = it.extra?.who || 'a neighbour'; bagAdd(g); queueSheet(() => revealHtml('gift', `A ${DEFS[g].name.toLowerCase()}`, `Left on the doorstep by ${who}, with a note: "For the hens." It's in your bag.`, 'item:' + g, 'Thank you')); }
}
/** Petting: once per hen per day, one heart (two, sometimes, for a Sunny hen), up to five. */
function pet(h: Hen) {
  if (h.petted) return toast(`${h.name} has had her fuss for today.`, 2400, 'breed:' + h.breed);
  h.petted = true; h.loveT = 1.6; G.stats.pets++; G.today.hearts++;
  const before = h.hearts;
  h.hearts = Math.min(5, h.hearts + (h.trait === 'sunny' && R() < 0.35 ? 2 : 1));
  addXP(XP.heart);
  puff(h.x, 0.9, h.z, 0xf2a0b0, 6, 1.6); sfx.heart();
  h.face = Math.atan2(farmer.x - h.x, farmer.z - h.z);
  if (h.hearts > before && h.hearts === 5) toast(`${h.name} adores you. Five hearts: she might lay a golden egg.`, 4200, 'egg:golden');
  else if (h.hearts > before && h.hearts === 3) toast(`${h.name} is fond of you now. She'll lay doubles more often.`, 3600, 'breed:' + h.breed);
  else toast(`${h.name} ${['clucks happily', 'fluffs up', 'leans in', 'does a little hop', 'closes her eyes'][(R() * 5) | 0]}. ${'\u2665'.repeat(h.hearts)}`, 2400, 'breed:' + h.breed);
  if (panelFor && panelFor.ref === h) renderPanel(true);
}
function showPanel(kind: string, ref: any) { panelFor = { kind, ref }; renderPanel(); $('panel').hidden = false; }
function hidePanel() { panelFor = null; $('panel').hidden = true; }
let panelHtml = '';
const heartsHtml = (n: number) => `<span class="hearts" aria-label="${n} of 5 hearts">${'\u2665'.repeat(n)}<i>${'\u2665'.repeat(5 - n)}</i></span>`;
const meter = (k: number, color = 'var(--leaf)') => `<div class="meter"><i style="width:${Math.round(clamp(k, 0, 1) * 100)}%;background:${color}"></i></div>`;
function renderPanel(force = false) {
  if (!panelFor) return;
  let html = '';
  if (panelFor.kind === 'hen') {
    const h: Hen = panelFor.ref;
    if (!hens.includes(h)) return hidePanel();
    const kind = h.chick ? 'Chick' : h.rooster ? 'Rooster' : BREEDS[h.breed].name;
    const lay = h.chick ? 'Grows up tomorrow morning.' : h.rooster ? 'Keeps the hens together and lets eggs hatch.' : h.laid ? `Laid ${h.doubled ? 'two eggs' : 'an egg'} this morning.` : 'No egg this morning.';
    const portrait = h.chick ? 'chick' : h.rooster ? 'rooster' : 'breed:' + h.breed;
    html = `<div class="hen"><div class="portrait"><img data-icon="${portrait}" alt=""></div><div><h2>${esc(h.name)}</h2><span class="tag">${kind}</span>${h.chick ? '' : `<span class="tag plum" title="${TRAITS[h.trait].blurb}">${TRAITS[h.trait].name}</span>`}<div>${h.chick ? '' : heartsHtml(h.hearts)}</div></div></div>
      <div class="needs">
        <div class="need"><img data-icon="sack" alt="Fed">${meter(h.fed / 0.6)}<span>${h.fed >= 0.6 ? 'Fed' : h.fed > 0.3 ? 'Peckish' : 'Hungry'}</span></div>
        <div class="need"><img data-icon="coop" alt="Slept">${meter(h.rough ? 0.15 : 1, 'var(--wheat)')}<span>${h.rough ? 'Slept out' : 'Slept in'}</span></div>
        <div class="need"><img data-icon="flower" alt="Calm">${meter(h.spooked ? 0.15 : 1, 'var(--sky)')}<span>${h.spooked ? 'Spooked' : 'Calm'}</span></div>
      </div>
      <p class="sub">${lay} ${h.chick || h.rooster ? '' : `Lays ${EGGS[BREEDS[h.breed].egg].name.toLowerCase()}s. ${TRAITS[h.trait].blurb}`}</p>
      ${h.chick ? '' : `<div class="btns"><button type="button" class="btn ${h.petted ? '' : 'leaf'}" data-p="pet" ${h.petted || phase() === 'night' ? 'disabled' : ''}>${h.petted ? 'Petted today' : 'Pet her'}</button></div>`}`;
  } else {
    const c: Item = panelFor.ref;
    if (!items.includes(c)) return hidePanel();
    const n = birds(), roo = theRooster();
    const why = !roo ? 'Needs a rooster' : n >= capacity() ? 'The coops are full. Build another, or a nest box.' : G.eggs < 1 ? 'No eggs in the basket' : '';
    const boxes = nestBoxes(c);
    html = `<h2>Coop</h2><p class="sub">Home for ${capOf(c)}${boxes ? ` (${boxes} nest box${boxes > 1 ? 'es' : ''})` : ''}. ${n} birds on the farm, room for ${capacity()}${c.brood ? `. ${c.brood} egg${c.brood > 1 ? 's' : ''} hatching` : ''}.</p>
      <p>A hen lays each morning if she was fed, slept inside and stayed calm.</p>
      <div class="btns"><button type="button" class="btn wheat" data-p="hatch" ${why ? 'disabled' : ''}><img data-icon="chick" alt="">Leave an egg to hatch</button></div><p class="sub">${why || 'Uses 1 egg. The chick takes after one of the hens, and arrives at dawn.'}</p>`;
  }
  if (html !== panelHtml || force) { panelHtml = html; $('panelBody').innerHTML = html; fillIcons($('panelBody')); }
}
$('panelBody').addEventListener('click', e => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-p]');
  if (!b || !panelFor) return;
  if (b.dataset.p === 'pet') { pet(panelFor.ref); return; }
  const c: Item = panelFor.ref;
  if (theRooster() && birds() < capacity() && G.eggs >= 1) { spendEggs(1); c.brood++; sfx.buy(); queueSave(); renderPanel(true); }
});
$('panelClose').addEventListener('click', hidePanel);

// ---------- sheets: reveal cards, journal, orders, level ups, the day's end ----------
// While a sheet is open the farm holds still. Several can queue (a find, then a level up).
const sheetQ: (() => string)[] = [];
let sheetOpen = false, sheetKind = '';
function queueSheet(make: () => string, kind = 'card') { sheetQ.push(() => { sheetKind = kind; return make(); }); if (!sheetOpen) nextSheet(); }
function nextSheet() {
  const make = sheetQ.shift();
  if (!make) { closeSheet(); return; }
  sheetOpen = true; hidePanel();
  const el = $('sheet'); el.innerHTML = make(); el.hidden = false; fillIcons(el);
  (el.querySelector<HTMLElement>('[data-s="ok"], .btn') || el).focus?.();
}
function closeSheet() { sheetOpen = false; sheetKind = ''; $('sheet').hidden = true; $('sheet').innerHTML = ''; }
const RARITY_TEXT: Record<string, string> = { common: 'Common find', uncommon: 'Uncommon find', rare: 'Rare find', egg: 'New egg', breed: 'New breed', gift: 'A gift', level: 'Level up' };
function revealHtml(rarity: string, title: string, text: string, ic: string, ok = 'Lovely') {
  return `<div class="card reveal"><div class="rays"></div><span class="rarity ${rarity}">${RARITY_TEXT[rarity] || rarity}</span><img class="big" data-icon="${ic}" alt=""><h2>${esc(title)}</h2><p>${esc(text)}</p><div class="btns"><button type="button" class="btn leaf" data-s="ok">${ok}</button></div></div>`;
}
function levelHtml(l: number) {
  const u = UNLOCKS[l] || {};
  const rows = [...(u.items || []).map(t => `<div class="unlock"><img data-icon="item:${t}" alt=""><div><b>${DEFS[t].name}</b><div class="sub">Now in the build menu, ${DEFS[t].cost} eggs.</div></div></div>`),
    ...(u.breeds || []).map(b => `<div class="unlock"><img data-icon="breed:${b}" alt=""><div><b>${BREEDS[b].name} hens</b><div class="sub">${BREEDS[b].blurb}</div></div></div>`)].join('');
  return `<div class="card reveal"><div class="rays"></div><span class="rarity">Level up</span><img class="big" data-icon="rosette" alt=""><h2>Henstead is level ${l}</h2><p>${esc(u.note || 'The farm is growing. Every rosette counts.')}</p><div style="width:100%;text-align:left">${rows}</div><div class="btns"><button type="button" class="btn leaf" data-s="ok">Wonderful</button></div></div>`;
}
$('sheet').addEventListener('click', e => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-s]');
  if (!b) { if (e.target === $('sheet') && sheetKind !== 'summary') nextSheet(); return; }
  const k = b.dataset.s!;
  if (k === 'ok' || k === 'close') nextSheet();
  else if (k === 'sleep') { nextSheet(); G.clock = CYCLE - 0.01; }
  else if (k.startsWith('tab:')) { journalTab = k.slice(4); journalSel = ''; refreshSheet(journalHtml); }
  else if (k.startsWith('sel:')) { journalSel = k.slice(4); refreshSheet(journalHtml); }
  else if (k.startsWith('give:')) { fillOrder(+k.slice(5)); refreshSheet(ordersHtml); }
  else if (k === 'build') { nextSheet(); toggleBuild(true); }
});
function refreshSheet(make: () => string) { const el = $('sheet'); el.innerHTML = make(); fillIcons(el); el.querySelector('.card')?.setAttribute('style', 'animation:none'); }

// Field journal
let journalTab = 'finds', journalSel = '';
function openJournal() { if (sheetOpen) return nextSheet(); queueSheet(journalHtml, 'journal'); }
function journalHtml() {
  const J = G.journal;
  type E = { key: string; name: string; have: boolean; ic: string; blurb: string; count?: number };
  const lists: Record<string, E[]> = {
    finds: FINDS.map(f => ({ key: f.id, name: f.name, have: !!J.finds[f.id], ic: 'find:' + f.id, blurb: f.blurb + ` (${f.rarity})`, count: J.finds[f.id] })),
    hens: BREED_IDS.map(b => ({ key: b, name: BREEDS[b].name, have: !!J.breeds[b], ic: 'breed:' + b, blurb: `${BREEDS[b].blurb} Lays ${EGGS[BREEDS[b].egg].name.toLowerCase()}s.${BREEDS[b].cost ? ` Unlocks at level ${BREEDS[b].level}.` : ''}` })),
    eggs: EGG_KINDS.map(k => ({ key: k, name: EGGS[k].name, have: !!J.eggs[k], ic: 'egg:' + k, blurb: EGGS[k].blurb, count: J.eggs[k] })),
    visitors: VISITORS.map(v => ({ key: v.id, name: v.name, have: !!J.visitors[v.id], ic: v.id, blurb: v.blurb })),
  };
  const all = Object.values(lists).flat(), got = all.filter(e => e.have).length;
  const list = lists[journalTab], sel = list.find(e => e.key === journalSel && e.have);
  const tabs = [['finds', 'Finds'], ['hens', 'Breeds'], ['eggs', 'Eggs'], ['visitors', 'Visitors']].map(([k, n]) => `<button type="button" data-s="tab:${k}" class="${journalTab === k ? 'on' : ''}">${n} ${lists[k].filter(e => e.have).length}/${lists[k].length}</button>`).join('');
  const detail = sel ? `<div class="detail"><img data-icon="${sel.ic}" alt=""><div><h2 style="font-size:22px">${esc(sel.name)}</h2><p class="sub" style="margin:4px 0 0">${esc(sel.blurb)}${sel.count ? ` You've found ${sel.count}.` : ''}</p></div></div>` : '';
  const pages = list.map((e, i) => e.have ? `<button type="button" class="entry" data-s="sel:${e.key}"><img data-icon="${e.ic}" alt=""><span class="no">No. ${String(i + 1).padStart(2, '0')}</span>${esc(e.name)}</button>` : `<div class="entry unknown"><img src="${iconFor(e.ic, true)}" alt=""><span class="no">No. ${String(i + 1).padStart(2, '0')}</span>???</div>`).join('');
  return `<div class="card wide journal"><div class="rings">${'<i></i>'.repeat(8)}</div><button class="x" type="button" data-s="close" aria-label="Close">✕</button><h2>Field journal</h2><p class="sub" style="margin:2px 0 0">${got} of ${all.length} pages filled. Silhouettes are things still out there.</p><div class="tabs">${tabs}</div>${detail}<div class="pages">${pages}</div></div>`;
}

// Orders on the noticeboard
const orderSlots = () => (G.level >= 5 ? 3 : 2);
function layableKinds(): EggKind[] {
  const ks = new Set<EggKind>(['cream']);
  for (const h of hens) if (!h.rooster && !h.chick) ks.add(BREEDS[h.breed].egg);
  return [...ks];
}
function makeOrder(): Order {
  const kinds = layableKinds(), who = NEIGHBOURS[(R() * NEIGHBOURS.length) | 0];
  const want: Partial<Record<EggKind, number>> = {};
  const nk = kinds.length > 1 && R() < 0.5 ? 2 : 1, total = 2 + ((R() * (2 + Math.min(4, G.level))) | 0);
  const pick = [...kinds].sort(() => R() - 0.5).slice(0, nk);
  // rarer colours are asked for in smaller numbers
  pick.forEach((k, i) => { want[k] = Math.max(1, Math.round((total / nk) * (k === 'cream' || k === 'brown' ? 1 : 0.6))) + (i === 0 && nk === 1 ? 0 : 0); });
  if (hens.some(h => h.hearts >= 5) && R() < 0.15) want.golden = 1;
  let n = 0, xp = 0; for (const [k, c] of Object.entries(want)) { n += c!; xp += c! * (k === 'golden' ? 30 : k === 'cream' || k === 'brown' ? XP.orderEgg : XP.orderEgg + 3); }
  return { id: ++G.orderSeq, who: who.name, line: who.line, want, xp, gift: GIFTS[(R() * GIFTS.length) | 0] };
}
const canFill = (o: Order) => Object.entries(o.want).every(([k, n]) => (G.basket[k as EggKind] || 0) >= n!);
function fillOrder(id: number) {
  const o = G.orders.find(o => o.id === id); if (!o || !canFill(o)) return;
  for (const [k, n] of Object.entries(o.want)) G.basket[k as EggKind]! -= n!;
  G.eggs = basketTotal();
  G.orders.splice(G.orders.indexOf(o), 1); G.stats.orders++; G.today.orders++;
  addXP(o.xp); bagAdd(o.gift);
  const extra = items.some(i => i.t === 'market') ? GIFTS[(R() * GIFTS.length) | 0] : '';
  if (extra) bagAdd(extra);
  sfx.win(); puff(farmer.x, 1.2, farmer.z, 0xa98bd8, 12, 3);
  toast(`${o.who} is delighted. +${o.xp} rosettes and a ${DEFS[o.gift].name.toLowerCase()}${extra ? ` and a ${DEFS[extra].name.toLowerCase()}` : ''} for your bag.`, 4200, 'item:' + o.gift);
  for (const b of items) if (b.t === 'board') refreshItem(b);
  queueSave();
}
function openOrders() { if (sheetOpen && sheetKind === 'orders') return nextSheet(); hidePanel(); queueSheet(ordersHtml, 'orders'); }
function ordersHtml() {
  const rows = G.orders.map((o, i) => {
    const want = Object.entries(o.want).map(([k, n]) => `<span class="${(G.basket[k as EggKind] || 0) >= n! ? '' : 'short'}"><img data-icon="egg:${k}" alt="">${n}<span class="sub" style="font-size:11px">&nbsp;${(G.basket[k as EggKind] || 0)} in basket</span></span>`).join('');
    return `<div class="order" style="--rot:${[-0.8, 0.6, -0.4][i % 3]}deg"><div><b>${esc(o.who)}</b><span class="sub">wants eggs ${esc(o.line)}.</span><div class="want">${want}</div><span class="pay">Pays ${o.xp} rosettes and a ${DEFS[o.gift].name.toLowerCase()}</span></div><button type="button" class="btn ${canFill(o) ? 'leaf' : ''}" data-s="give:${o.id}" ${canFill(o) ? '' : 'disabled'}>Give</button></div>`;
  }).join('') || `<p class="sub">No orders pinned up just now. A new one goes up every morning.</p>`;
  return `<div class="card wide"><button class="x" type="button" data-s="close" aria-label="Close">✕</button><h2>Noticeboard</h2><p class="sub" style="margin:2px 0 12px">Neighbours pin a new order every morning, up to ${orderSlots()}. Orders never run out of time.</p><div class="orders">${rows}</div></div>`;
}

// The day's end: the ending of each day, on purpose.
function summaryHtml() {
  const T = G.today, l = G.level, a = xpFor(l), b = xpFor(l + 1), k = clamp((G.xp - a) / (b - a), 0, 1);
  const stat = (ic: string, n: number | string, label: string) => `<div class="stat"><img data-icon="${ic}" alt=""><div><b>${n}</b><span>${label}</span></div></div>`;
  const lines = [T.best ? `Best moment: finding the ${T.best.toLowerCase()}.` : '', T.hearts >= hens.filter(h => !h.chick).length && T.hearts > 0 ? 'Every hen got her fuss today.' : ''].filter(Boolean).join(' ');
  return `<div class="card night"><h2>Day ${G.day} at Henstead</h2><p class="sub" style="margin:2px 0 0">The hens are tucked in. ${esc(lines)}</p>
    <div class="stats">${stat('egg', T.eggs, 'eggs collected')}${stat('heart', T.hearts, 'hens petted')}${stat('find:Gold_Nugget_Small', T.finds, 'things found')}${stat('board', T.orders, 'orders filled')}${stat('lumber', T.cleared, 'cleared')}${stat('rosette', '+' + T.xp, 'rosettes')}</div>
    <div class="sub">Level ${l}: ${G.xp - a} of ${b - a} rosettes to level ${l + 1}</div><div class="lvlbar"><i style="width:${Math.round(k * 100)}%"></i></div>
    <div class="btns" style="margin-top:10px"><button type="button" class="btn wheat" data-s="sleep">Sleep till morning</button><button type="button" class="btn" data-s="ok">Stay up a while</button></div></div>`;
}

// ---------- build mode ----------
// bag: the selected item comes free from the bag (a gift or a find) instead of costing eggs.
const build = { open: false, sel: null as string | null, rot: 0, ghost: null as THREE.Group | null, x: 0, z: 0, ok: false, has: false, bag: false };
const costOf = (t: string) => (build.bag ? 0 : DEFS[t].cost);
const ghostOk = new THREE.MeshBasicMaterial({ color: 0xbfe89a, transparent: true, opacity: 0.6, depthWrite: false });
const ghostBad = new THREE.MeshBasicMaterial({ color: 0xe87a6a, transparent: true, opacity: 0.6, depthWrite: false });
function setGhost() {
  if (build.ghost) scene.remove(build.ghost);
  build.ghost = null;
  if (!build.sel || build.sel === 'remove') return;
  ghostKey = ''; // updateGhost builds the right one (a coop may preview as an extension)
}
function selectBuild(sel: string | null, fromBag = false) {
  if (sel && sel !== 'remove' && !DEFS[sel]) return;
  if (sel && DEFS[sel] && !fromBag && (DEFS[sel].bagOnly || (DEFS[sel].level || 1) > G.level)) return;
  build.sel = build.sel === sel && build.bag === fromBag ? null : sel; build.has = false; build.bag = !!build.sel && fromBag;
  if (build.sel && build.sel !== 'remove' && touchMode) { build.x = camTarget.x; build.z = camTarget.z + 1; build.has = true; }
  if (!DEFS[build.sel || ''] ) build.rot = 0;
  setGhost(); renderPalette();
}
function toggleBuild(on?: boolean) {
  build.open = on ?? !build.open;
  if (build.open) hidePanel();
  if (!build.open) { build.sel = null; setGhost(); }
  $('palette').hidden = !build.open; renderPalette();
}
function rooAllowed() { const n = hens.filter(h => !h.rooster).length, r = hens.filter(h => h.rooster).length; return r < Math.max(1, Math.floor(n / 8)); }
let paletteHtml = '';
function renderPalette() {
  if (!build.open) return;
  const full = birds() >= capacity(), gl = GOALS[G.goal], want = gl && gl.pal && !build.sel ? gl.pal() : '';
  const egg = `<img data-icon="egg" alt="eggs">`;
  const b = (key: string, ic: string, name: string, price: string, dis: boolean, cls = '', extra = '') =>
    `<button type="button" class="item ${cls} ${want === key && !dis ? 'pulse' : ''}" data-b="${key}" ${dis ? 'disabled' : ''}><img data-icon="${ic}" alt="">${name}<span class="price">${price}</span>${extra}</button>`;
  let html = '';
  const bag = Object.entries(G.bag).filter(([, n]) => n > 0);
  if (bag.length) html += `<span class="lbl">Bag</span>` + bag.map(([k, n]) => b('bag:' + k, k.startsWith('find:') ? 'find:' + k.slice(5) : 'item:' + k, DEFS[k].name, 'Free', false, build.sel === k && build.bag ? 'on' : '', `<span class="count">${n}</span>`)).join('') + `<span class="sep"></span>`;
  html += `<span class="lbl">Build</span>` + Object.entries(DEFS).filter(([, d]) => !d.bagOnly && !d.fixed).map(([k, d]) => {
    const locked = (d.level || 1) > G.level;
    return b(k, 'item:' + k, d.name, locked ? `Level ${d.level}` : d.cost ? `${egg}${d.cost}` : 'Free', locked || G.eggs < d.cost, (locked ? 'locked ' : '') + (build.sel === k && !build.bag ? 'on' : ''));
  }).join('');
  html += `<span class="sep"></span><span class="lbl">Birds</span>` + BREED_IDS.filter(id => BREEDS[id].cost).map(id => {
    const br = BREEDS[id], locked = br.level > G.level;
    return b('hen:' + id, 'breed:' + id, br.name.replace('Rhode Island Red', 'R.I. Red').replace('Buff ', ''), locked ? `Level ${br.level}` : full ? 'Coops full' : `${egg}${br.cost}`, locked || full || G.eggs < br.cost, locked ? 'locked' : '');
  }).join('') + b('rooster', 'rooster', 'Rooster', !rooAllowed() ? 'One per 8' : full ? 'Coops full' : `${egg}${ROO_COST}`, G.eggs < ROO_COST || full || !rooAllowed());
  html += `<span class="sep"></span>` + b('rotate', 'item:fence', 'Rotate', 'R', false) + b('remove', 'lumber', 'Remove', 'Refunds', false, build.sel === 'remove' ? 'on' : '');
  if (html !== paletteHtml) { paletteHtml = html; $('palette').innerHTML = html; fillIcons($('palette')); }
}
$('palette').addEventListener('click', e => {
  const k = (e.target as HTMLElement).closest<HTMLElement>('[data-b]')?.dataset.b;
  if (!k) return;
  initAudio();
  if (k === 'rotate') { build.rot = (build.rot + 1) % 2; setGhost(); }
  else if (k.startsWith('hen:')) buyBird(false, k.slice(4) as BreedId);
  else if (k === 'rooster') buyBird(true);
  else if (k.startsWith('bag:')) selectBuild(k.slice(4), true);
  else selectBuild(k);
});
function buyBird(rooster: boolean, breed: BreedId = 'leghorn') {
  const cost = rooster ? ROO_COST : BREEDS[breed].cost, c = coops()[0];
  if (G.eggs < cost || !c || birds() >= capacity() || (rooster && !rooAllowed()) || (!rooster && BREEDS[breed].level > G.level)) return;
  spendEggs(cost); G.stats.bought++;
  const d = door(c), isNew = !rooster && !G.journal.breeds[breed], h = addHen({ x: d.x + (R() - 0.5) * 2, z: d.z + 1 + R(), rooster, fed: 0.6, breed });
  puff(h.x, 0.6, h.z, 0xfff3c4, 10, 3); sfx.buy(); if (rooster) sfx.crow();
  toast(rooster ? 'A rooster joins the flock. Eggs can hatch now.' : `${h.name} the ${BREEDS[breed].name} joins the flock. She's ${TRAITS[h.trait].name.toLowerCase()}.`, 3600, rooster ? 'rooster' : 'breed:' + breed);
  if (isNew && breed !== 'leghorn' && breed !== 'rir' && breed !== 'orpington') queueSheet(() => revealHtml('breed', BREEDS[breed].name, BREEDS[breed].blurb + ` ${h.name} lays ${EGGS[BREEDS[breed].egg].name.toLowerCase()}s.`, 'breed:' + breed, 'Welcome'));
  queueSave();
}
// ---------- smart placement: extensions, stacking and what's nearby ----------
const EXT = { side: 8, up: 10, upLevel: 4, maxW: 3, maxH: 2 };
type Plan = { mode: 'new' | 'side' | 'up' | 'stack' | 'no' | 'swap' | 'attach'; it?: Item; x: number; z: number; w: number; h: number; cost: number; why: string; r: number };
/** What placing build.sel at (x,z) would do: a new item, or grow one that's already there. */
function planAt(t: string, x: number, z: number): Plan {
  // Fences and gates turn to the nearest grid edge under the pointer, so drawing a pen needs no rotating.
  let rot = build.rot;
  if (t === 'fence' || t === 'gate') { const a = snap(t, 0, x, z), b = snap(t, 1, x, z); rot = dist(a.x, a.z, x, z) <= dist(b.x, b.z, x, z) ? 0 : 1; }
  const s = snap(t, rot, x, z), base: Plan = { mode: 'new', x: s.x, z: s.z, w: 1, h: 1, cost: costOf(t), why: '', r: rot };
  if (t === 'gate') { const f = items.find(i => i.t === 'fence' && i.x === s.x && i.z === s.z && i.r === rot); if (f) return { ...base, mode: 'swap', it: f, why: 'Swaps this fence for a gate.' }; }
  if (t === 'run') {
    const c = coops().find(c => { const rr = runRect(c); return inRect(x, z, { ...rr, z0: rr.z0 - 1 }, 0.4); });
    if (!c) return { ...base, mode: 'no', why: 'A run goes along the front of a coop. Move it in front of one.' };
    if (c.run) return { ...base, mode: 'no', it: c, x: c.x, z: c.z, w: c.w, h: c.h, why: 'This coop already has a run.' };
    const rr = runRect(c); let clear = true;
    for (let ox = rr.x0; ox <= rr.x1 + 4; ox += 4) nearObstacles(ox, (rr.z0 + rr.z1) / 2, o => { if (inRect(o.x, o.z, rr, o.r * 0.7)) clear = false; });
    for (const i of items) if (i !== c && (i.t === 'coop' ? coopRect(i).x0 < rr.x1 && coopRect(i).x1 > rr.x0 && coopRect(i).z0 < rr.z1 && coopRect(i).z1 > rr.z0 : (i.t === 'fence' || i.t === 'gate' || DEFS[i.t].solid) && inRect(i.x, i.z, rr, 0.2))) clear = false;
    if (!clear) return { ...base, mode: 'no', it: c, x: c.x, z: c.z, w: c.w, h: c.h, why: 'Clear the ground in front of the coop first.' };
    return { ...base, mode: 'attach', it: c, x: c.x, z: c.z, w: c.w, h: c.h, cost: costOf(t), why: `A covered run along the coop's front: hawks can't reach hens inside, and with its gate shut, nor can the fox.` };
  }
  if (t === 'coop' && !build.bag) {
    for (const c of coops()) {
      const rc = coopRect(c);
      if (inRect(x, z, rc, 0.2)) {
        if (c.h >= EXT.maxH) return { ...base, mode: 'no', it: c, x: c.x, z: c.z, w: c.w, h: c.h, why: 'This coop already has an upstairs.' };
        if (G.level < EXT.upLevel) return { ...base, mode: 'no', it: c, x: c.x, z: c.z, w: c.w, h: c.h, why: `Building upstairs unlocks at level ${EXT.upLevel}.` };
        return { mode: 'up', it: c, x: c.x, z: c.z, w: c.w, h: c.h + 1, cost: EXT.up, why: `Adds an upstairs: room for ${COOP_CAP * c.w} more hens.` };
      }
      for (const dir of [1, -1]) {
        const edge = dir > 0 ? rc.x1 - 0.5 : rc.x0 + 0.1, far = edge + dir * (BAY + 0.6);
        if (Math.abs(z - c.z) < 1.7 && (dir > 0 ? x > edge && x < far : x < edge && x > far)) {
          if (c.w >= EXT.maxW) return { ...base, mode: 'no', it: c, x: c.x, z: c.z, w: c.w, h: c.h, why: 'Three bays is as long as a coop gets.' };
          const nx = c.x + (dir * BAY) / 2;
          if (!canPlace('coop', 0, nx, c.z, c.w + 1, c)) return { ...base, mode: 'no', it: c, x: nx, z: c.z, w: c.w + 1, h: c.h, why: 'Something is in the way of the extension.' };
          return { mode: 'side', it: c, x: nx, z: c.z, w: c.w + 1, h: c.h, cost: EXT.side, why: `Extends the coop sideways: room for ${COOP_CAP * c.h} more hens.` };
        }
      }
    }
  }
  if (t === 'haybale') {
    const b = items.find(i => i.t === 'haybale' && dist(i.x, i.z, x, z) < 0.7);
    if (b) return b.h >= 3 ? { ...base, mode: 'no', it: b, x: b.x, z: b.z, h: 3, why: 'Three bales is a tall enough stack.' } : { ...base, mode: 'stack', it: b, x: b.x, z: b.z, h: b.h + 1, why: 'Stacks on the bale below.' };
  }
  return base;
}
const RANGES: Record<string, number> = { well: 6, beehive: 8, windmill: 12, feeder: 4.5, dustbath: 5, lantern: 12, scarecrow: 9 };
/** Proximity bonuses for t at (x,z), in plain words, plus the items they touch (for the preview). */
function nearby(t: string, x: number, z: number, skip: Item | null = null) {
  const lines: string[] = [], touch: Item[] = [];
  const near = (k: string, r: number) => items.filter(i => i !== skip && i.t === k && dist(i.x, i.z, x, z) <= r);
  if (t === 'patch') {
    const well = near('well', RANGES.well)[0], adj = near('patch', 2.5).length, bee = near('beehive', RANGES.beehive)[0], mill = near('windmill', RANGES.windmill)[0];
    if (well) { lines.push('watered by the well, +50% growth'); touch.push(well); }
    if (adj) { lines.push(`a field of ${adj + 1} patches, +${Math.min(4, adj) * 15}%`); touch.push(...near('patch', 2.5)); }
    if (bee) { lines.push('bees, +20%'); touch.push(bee); }
    if (mill) { lines.push('the windmill sows it each morning'); touch.push(mill); }
  } else if (t === 'well' || t === 'beehive' || t === 'windmill') {
    const ps = near('patch', RANGES[t]); touch.push(...ps);
    lines.push(ps.length ? `${t === 'well' ? 'waters' : t === 'beehive' ? 'pollinates' : 'sows'} ${ps.length} feed patch${ps.length > 1 ? 'es' : ''}` : `${t === 'well' ? 'waters' : t === 'beehive' ? 'helps' : 'sows'} feed patches within ${RANGES[t]}`);
  } else if (t === 'nestbox') {
    const c = coops().find(c => inRect(x, z, coopRect(c), 2.6));
    if (c) { touch.push(c); lines.push(nestBoxes(c) < 2 * c.w ? '+2 room in this coop' : 'this coop has all the nest boxes it can use'); } else lines.push('place it beside a coop to add room');
  } else if (t === 'feeder') lines.push('hungry hens within 4.5 feed themselves');
  else if (t === 'dustbath') lines.push('spooked hens calm down here, and can still lay');
  else if (t === 'lantern') lines.push('hens nearby find their way home faster at dusk');
  else if (t === 'scarecrow') lines.push('keeps hawks off hens within 9');
  else if (t === 'flowers' || t === 'pond' || t === 'sunflowers' || t === 'birdbath') lines.push('butterflies visit');
  else if (t === 'market') lines.push('every order pays an extra gift');
  return { lines, touch, range: RANGES[t] || 0 };
}
/** Feed patch growth: wells, neighbouring patches and bees all help; rain doubles it. */
function patchGrowth(p: Item) {
  const n = nearby('patch', p.x, p.z, p);
  let k = 1;
  if (items.some(i => i.t === 'well' && dist(i.x, i.z, p.x, p.z) <= RANGES.well)) k += 0.5;
  k += Math.min(4, items.filter(i => i !== p && i.t === 'patch' && dist(i.x, i.z, p.x, p.z) <= 2.5).length) * 0.15;
  if (items.some(i => i.t === 'beehive' && dist(i.x, i.z, p.x, p.z) <= RANGES.beehive)) k += 0.2;
  void n;
  return k * (G.weather === 'rain' ? 2 : 1);
}
const rangeRing = new THREE.Mesh(new THREE.RingGeometry(0.96, 1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfff3c4, transparent: true, opacity: 0.7, depthWrite: false }));
rangeRing.visible = false; scene.add(rangeRing);
let ghostKey = '', plan: Plan | null = null, touchT = 0;
function updateGhost(dt: number) {
  if (!build.sel || build.sel === 'remove') { rangeRing.visible = false; plan = null; return; }
  const t = build.sel;
  plan = planAt(t, build.x, build.z);
  const key = `${t}|${plan.mode}|${plan.w}|${plan.h}|${plan.r}`;
  if (key !== ghostKey) {
    ghostKey = key;
    if (build.ghost) scene.remove(build.ghost);
    build.ghost = t === 'run' ? (plan.it ? makeRun(plan.w).group : new THREE.Group()) : buildMesh(t, plan.r, plan.w, plan.h).mesh;
    build.ghost.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.material = ghostOk; m.castShadow = false; } });
    scene.add(build.ghost); build.ok = true;
  }
  const g = build.ghost!;
  g.visible = build.has; g.position.set(plan.x, plan.mode === 'up' ? 0.06 : 0.03, plan.z);
  if (plan.mode === 'up' || plan.mode === 'side' || plan.mode === 'stack') g.scale.setScalar(1.015); else g.scale.setScalar(1);
  const ok = plan.mode !== 'no' && (plan.mode !== 'new' || canPlace(t, plan.r, plan.x, plan.z)) && G.eggs >= plan.cost;
  if (ok !== build.ok) { build.ok = ok; g.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) m.material = ok ? ghostOk : ghostBad; }); }
  const nb = nearby(t, plan.x, plan.z, plan.it || null);
  rangeRing.visible = build.has && nb.range > 0;
  if (rangeRing.visible) { rangeRing.position.set(plan.x, 0.05, plan.z); rangeRing.scale.setScalar(nb.range); }
  touchT -= dt;
  if (build.has && touchT <= 0) { touchT = 0.9; for (const i of nb.touch) ring(i.x, i.z, 1.8, 0xfff3c4, 0.8); if (plan.it && plan.mode !== 'new') ring(plan.it.x, plan.it.z, 3, 0xf7c34f, 0.8); }
}
/** The line under the build tray: what this placement does, and what it's near. */
function planText() {
  if (!plan || !build.sel || build.sel === 'remove') return '';
  const t = build.sel, name = DEFS[t].name, nb = nearby(t, plan.x, plan.z, plan.it || null);
  const head = plan.mode === 'no' ? plan.why : plan.mode !== 'new' ? `${plan.why}${plan.cost ? ` ${plan.cost} eggs.` : ''}` : `${name}${plan.cost ? `, ${plan.cost} eggs` : ''}${build.bag ? ' (from your bag)' : ''}.`;
  const tail = plan.mode === 'no' ? '' : nb.lines.length ? ` ${nb.lines.map(l => l[0].toUpperCase() + l.slice(1)).join('. ')}.` : '';
  const how = t === 'fence' ? ' Press and drag to draw a fence line.' : touchMode ? ' Drag, then tap Place.' : ' Click to place.' + (t === 'gate' ? ' Put it on a fence to swap it in.' : ' R rotates.');
  return head + tail + (plan.mode === 'no' ? '' : how);
}
function placeAt(x: number, z: number) {
  if (build.sel === 'remove') {
    let best: Item | null = null, bd = 1.6;
    for (const i of items) { const d = dist(x, z, i.x, i.z) - (DEFS[i.t].rad || 0.6) * 0.6; if (d < bd) { bd = d; best = i; } }
    if (!best) return;
    const it = best as Item;
    if (DEFS[it.t].fixed || it.t === 'fairy' || it.t === 'mushrooms' || it.t === 'parcel') return toast('That stays where it is.');
    if (it.t === 'coop' && coops().length === 1) return toast('The farm needs at least one coop.');
    if (it.bag) bagAdd(it.t); else addEggs('cream', DEFS[it.t].cost + it.spent);
    for (const k of it.kinds) addEggs(k);
    addEggs('cream', it.brood); removeItem(it); sfx.pop(); puff(it.x, 0.5, it.z, 0xd9c7a0, 8, 3); queueSave();
    return;
  }
  if (!build.sel) return;
  const t = build.sel, pl = planAt(t, x, z);
  if (pl.mode === 'no') return toast(pl.why, 2600);
  if (pl.mode === 'swap') {
    if (G.eggs < pl.cost) return toast('Not enough eggs in the basket.');
    const f = pl.it!; removeItem(f); spendEggs(pl.cost); addItem('gate', f.x, f.z, f.r); sfx.dig(); puff(f.x, 0.4, f.z, 0xd9c7a0, 5, 2); queueSave(); return;
  }
  if (pl.mode === 'attach') {
    if (G.eggs < pl.cost) return toast('Not enough eggs in the basket.');
    const c = pl.it!; spendEggs(pl.cost); c.spent += pl.cost; c.run = true; c.open = true; rebuildItem(c); addXP(XP.build * 2);
    sfx.buy(); puff(c.x, 1.2, c.z + DEPTH / 2 + RUN_D / 2, 0xfff3c4, 14, 3);
    toast('The run is up. Shut its gate at dusk and the whole flock is safe.', 4200, 'item:run'); queueSave(); return;
  }
  if (pl.mode !== 'new') {
    const it = pl.it!;
    if (G.eggs < pl.cost) return toast('Not enough eggs in the basket.');
    spendEggs(pl.cost); it.spent += pl.cost;
    if (pl.mode === 'side') { it.x = pl.x; it.w = pl.w; } else it.h = pl.h;
    rebuildItem(it); addXP(XP.build * 2);
    sfx.buy(); puff(it.x, pl.mode === 'up' ? 3 : 1, it.z, 0xfff3c4, 14, 3);
    if (pl.mode === 'stack' && build.bag) { G.bag[t]--; if (G.bag[t] <= 0) { delete G.bag[t]; selectBuild(null); } }
    if (pl.mode !== 'stack') { toast(pl.mode === 'up' ? `Upstairs added. The coop sleeps ${capOf(it)} now.` : `The coop is ${it.w} bays long and sleeps ${capOf(it)}.`, 3600, 'item:coop'); if (it.w * it.h === 2) setTimeout(() => toast('A weathervane went up on the roof.', 3000, 'item:coop'), 3800); }
    queueSave();
    return;
  }
  const s = { x: pl.x, z: pl.z }, cost = pl.cost, rot = pl.r;
  if (!canPlace(t, rot, s.x, s.z)) return;
  if (G.eggs < cost) return toast('Not enough eggs in the basket.');
  spendEggs(cost);
  const fromBag = build.bag;
  if (fromBag) { G.bag[t]--; if (G.bag[t] <= 0) { delete G.bag[t]; selectBuild(null); } }
  const it = addItem(t, s.x, s.z, rot, fromBag ? { bag: true } : {});
  if (fromBag) it.pop = 0;
  if (!fromBag) addXP(XP.build);
  sfx.dig(); puff(s.x, 0.3, s.z, 0xd9c7a0, 5, 2);
  queueSave();
}

// ---------- whistles ----------
function flockFor() {
  const fl = outHens().filter(h => dist(h.x, h.z, farmer.x, farmer.z) < 40);
  if (!fl.length) return null;
  let x = 0, z = 0; for (const h of fl) { x += h.x; z += h.z; } x /= fl.length; z /= fl.length;
  let rad = 0; for (const h of fl) rad = Math.max(rad, dist(h.x, h.z, x, z));
  return { x, z, rad, fl };
}
function whistle(cmd: string) {
  if (!G.started) return;
  initAudio();
  if (cmd === 'gather') { if (!flockFor()) return toast('No hens out to gather.'); dog.mode = 'gather'; dog.t = 0; dog.swept = 0; dog.last = NaN; sfx.gather(); }
  else if (cmd === 'bring') { if (!flockFor()) return toast('No hens out to bring.'); dog.mode = 'bring'; dog.t = 0; sfx.steady(); }
  else if (cmd === 'heel') { dog.mode = 'heel'; sfx.lie(); }
  else if (cmd === 'away') {
    const p = fox.state === 'hunt' ? fox : snake.state === 'hunt' ? snake : hawk.state === 'circle' || hawk.state === 'dive' ? hawk : null;
    if (!p) return toast('Nothing to chase off.');
    dog.mode = 'chase'; dog.prey = p; dog.t = 0; sfx.bark();
  }
  ring(farmer.x, farmer.z, 3, 0xfff3c4);
}

// ---------- input ----------
window.addEventListener('keydown', e => {
  if (e.repeat) return;
  const k = e.key.toLowerCase();
  keys.add(k);
  if (k === 'enter' && !$('overlay').hidden) return start(false);
  if (!G.started) return;
  if (paused) { if (k === 'escape' || k === 'p') setPaused(false); return; }
  if (sheetOpen) { if (k === 'escape' || k === 'enter' || (k === 'j' && sheetKind === 'journal') || (k === 'o' && sheetKind === 'orders')) { e.preventDefault(); if (sheetKind === 'summary' && k !== 'escape') { nextSheet(); G.clock = CYCLE - 0.01; } else nextSheet(); } return; }
  if (k === 'j') { openJournal(); return; }
  if (k === 'o') { openOrders(); return; }
  if (k === 'p') { setPaused(true); return; }
  if (k === 'q') whistle('gather');
  else if (k === 'f') whistle('bring');
  else if (k === ' ') { e.preventDefault(); whistle('heel'); }
  else if (k === 'r') { if (build.open && build.sel && build.sel !== 'remove') { build.rot = (build.rot + 1) % 2; setGhost(); } else whistle('away'); }
  else if (k === 'b') toggleBuild();
  else if (k === 'escape') { if (build.sel) selectBuild(build.sel); else if (build.open) toggleBuild(false); else if (panelFor) hidePanel(); else setPaused(true); }
  else if (k === 'e') { const i = findInteract(farmer.x, farmer.z, 1.5, false); if (i) { farmer.target = null; farmer.pending = null; doInteract(i); } }
  else if (k === 'm') toggleMute();
});
window.addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
window.addEventListener('blur', () => keys.clear());
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
let pointerDown = false;
function groundAt(e: { clientX: number; clientY: number }) {
  ndc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  return !!ray.ray.intersectPlane(groundPlane, hit);
}
// Touch has no hover, so on a touchscreen building is drag-to-position then Place, and two fingers zoom.
let touchMode = window.matchMedia('(pointer: coarse)').matches;
const setTouch = (on: boolean) => { if (on !== touchMode || !document.body.dataset.input) { touchMode = on; document.body.dataset.input = on ? 'touch' : 'mouse'; document.body.classList.toggle('touch', on); } };
setTouch(touchMode);
const pointers = new Map<number, { x: number; y: number }>();
let pinch: { d: number; zoom: number } | null = null;
const pinchDist = () => { const [a, b] = [...pointers.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; };
canvas.addEventListener('pointerdown', e => {
  initAudio(); setTouch(e.pointerType !== 'mouse');
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 2) { pinch = { d: pinchDist(), zoom }; pointerDown = false; farmer.target = null; farmer.pending = null; marker.visible = false; return; }
  if (!G.started || pinch || !groundAt(e)) return;
  if (build.sel) {
    build.x = hit.x; build.z = hit.z; build.has = true;
    // fences are drawn: press and drag to lay a line, on touch as well as with a mouse
    if (build.sel === 'fence') { painting = true; pointerDown = true; paintKey = ''; paintAt(hit.x, hit.z); return; }
    if (!touchMode || build.sel === 'remove') placeAt(hit.x, hit.z); else pointerDown = true;
    return;
  }
  pointerDown = true; farmer.act = null;
  const i = findInteract(hit.x, hit.z, touchMode ? 1.1 : 0.7, true);
  if (i && i.kind === 'hen') { doInteract(i); return; }
  farmer.pending = i;
  farmer.target = i ? { x: i.x, z: i.z } : { x: hit.x, z: hit.z };
  marker.position.set(farmer.target.x, 0.05, farmer.target.z); marker.visible = true;
});
canvas.addEventListener('pointermove', e => {
  if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinch && pointers.size === 2) { zoom = clamp(pinch.zoom * pinch.d / pinchDist(), 0.5, 1.5); return; }
  if (!G.started || !groundAt(e)) return;
  if (build.sel) { if (!touchMode || pointerDown) { build.x = hit.x; build.z = hit.z; build.has = true; if (painting) paintAt(hit.x, hit.z); } }
  else if (pointerDown && !farmer.pending) { farmer.target = { x: hit.x, z: hit.z }; marker.position.set(hit.x, 0.05, hit.z); }
});
const pointerEnd = (e: PointerEvent) => { pointers.delete(e.pointerId); if (pointers.size < 2) pinch = null; pointerDown = false; painting = false; };
let painting = false, paintKey = '';
/** Lays a fence on the grid edge under the pointer, once per edge, while dragging. Gaps you can't build on are skipped quietly. */
function paintAt(x: number, z: number) {
  const pl = planAt('fence', x, z), key = `${pl.x},${pl.z},${pl.r}`;
  if (key === paintKey) return; paintKey = key;
  if (pl.mode !== 'new' || !canPlace('fence', pl.r, pl.x, pl.z)) return;
  addItem('fence', pl.x, pl.z, pl.r); sfx.dig(); puff(pl.x, 0.3, pl.z, 0xd9c7a0, 3, 1.5); queueSave();
}
window.addEventListener('pointerup', pointerEnd);
window.addEventListener('pointercancel', pointerEnd);
for (const ev of ['gesturestart', 'gesturechange', 'contextmenu']) document.addEventListener(ev, e => e.preventDefault());
$('bubble').addEventListener('click', () => { const i = findInteract(farmer.x, farmer.z, 1.5, false); if (i) { farmer.target = null; farmer.pending = null; doInteract(i); } });
document.querySelectorAll<HTMLButtonElement>('[data-place]').forEach(b => b.addEventListener('click', () => {
  const k = b.dataset.place!;
  if (k === 'place') { if (build.sel && build.has) placeAt(build.x, build.z); }
  else if (k === 'rotate') { build.rot = (build.rot + 1) % 2; setGhost(); }
  else if (build.sel) selectBuild(build.sel);
}));
canvas.addEventListener('wheel', e => { zoom = clamp(zoom * (e.deltaY > 0 ? 1.08 : 0.93), 0.5, 1.5); e.preventDefault(); }, { passive: false });
document.querySelectorAll<HTMLButtonElement>('[data-cmd]').forEach(b => b.addEventListener('click', () => { initAudio(); const c = b.dataset.cmd!; if (c === 'build') toggleBuild(); else if (c === 'journal') openJournal(); else whistle(c); b.blur(); }));
$('ordersBtn').addEventListener('click', () => { initAudio(); openOrders(); });
function toggleMute() { setMuted(!isMuted()); $('mute').textContent = isMuted() ? 'Sound off' : 'Sound on'; }
$('mute').addEventListener('click', () => { initAudio(); toggleMute(); });
$('music').addEventListener('click', () => { initAudio(); setMusic(!isMusicOn()); $('music').textContent = isMusicOn() ? 'Music on' : 'Music off'; });

// ---------- simulation ----------
function updateFarmer(dt: number) {
  let ix = 0, iz = 0;
  if (G.started) {
    if (keys.has('w') || keys.has('arrowup')) iz -= 1;
    if (keys.has('s') || keys.has('arrowdown')) iz += 1;
    if (keys.has('a') || keys.has('arrowleft')) ix -= 1;
    if (keys.has('d') || keys.has('arrowright')) ix += 1;
  }
  const f = farmer, SPEED = 5.6;
  let dvx = 0, dvz = 0;
  if (ix || iz) { const l = Math.hypot(ix, iz); dvx = (ix / l) * SPEED; dvz = (iz / l) * SPEED; f.target = null; f.pending = null; f.act = null; marker.visible = false; }
  else if (f.act) {
    const o = f.act.o, need = o.bush ? 1.1 : o.rock ? 1.8 : 2.8;
    f.face = Math.atan2(o.x - f.x, o.z - f.z);
    f.act.t += dt; o.shake += dt;
    if (((f.act.t * 4) | 0) !== (((f.act.t - dt) * 4) | 0)) { sfx.dig(); puff(o.x, 0.8, o.z, o.rock ? 0x9aa3a8 : o.bush ? 0x7fbf4a : 0xb0623a, 2, 2); }
    if (o.bush || o.rock) setObs(o, 1 - (f.act.t / need) * 0.3); else setObs(o, 1, Math.sin(f.act.t * 16) * 0.04 + (f.act.t / need) * 0.12);
    if (f.act.t >= need) { clearObstacle(o); f.act = null; queueSave(); }
  } else if (f.target) {
    const p = f.pending, dx = f.target.x - f.x, dz = f.target.z - f.z, l = Math.hypot(dx, dz);
    if (p && dist(f.x, f.z, p.x, p.z) < p.reach) { f.target = null; f.pending = null; marker.visible = false; doInteract(p); }
    else if (l < 0.25) { f.target = null; f.pending = null; marker.visible = false; }
    else { const s = Math.min(SPEED, l * 6); dvx = (dx / l) * s; dvz = (dz / l) * s; }
  }
  const k = Math.min(1, dt * 12);
  f.vx += (dvx - f.vx) * k; f.vz += (dvz - f.vz) * k;
  f.x += f.vx * dt; f.z += f.vz * dt;
  collide(f, 0.4, false);
  const sp = Math.hypot(f.vx, f.vz);
  if (sp > 0.4) f.face = Math.atan2(f.vx, f.vz);
  const m = farmerModel;
  f.hop = lerp(f.hop, sp > 0.5 && nearFence(f.x, f.z) ? 0.55 : 0, Math.min(1, dt * 12));
  m.group.position.set(f.x, f.hop, f.z);
  turn(m.group, f.face, dt * 14);
  m.update(dt, sp, !!f.act);
}

function updateDog(dt: number) {
  const d = dog;
  let tx = d.x, tz = d.z, speed = 0;
  d.steady = false; d.t += dt;
  if (d.mode === 'heel') {
    if (hawk.state === 'circle' && hawk.target && dist(d.x, d.z, hawk.target.x, hawk.target.z) < 10) { d.mode = 'chase'; d.prey = hawk; d.t = 0; sfx.bark(); }
    for (const p of [fox, snake]) if (p.state === 'hunt' && dist(d.x, d.z, p.x, p.z) < 10) { d.mode = 'chase'; d.prey = p; d.t = 0; sfx.bark(); }
    tx = farmer.x - Math.sin(farmer.face) * 1.4 + Math.cos(farmer.face) * 0.9; tz = farmer.z - Math.cos(farmer.face) * 1.4 - Math.sin(farmer.face) * 0.9;
    const l = dist(d.x, d.z, tx, tz); speed = l < 0.5 ? 0 : Math.min(8.5, l * 3.5);
  } else if (d.mode === 'chase') {
    const p = d.prey, active = p === hawk ? (hawk.state === 'circle' || hawk.state === 'dive') && hawk.target : p.state === 'hunt';
    if (!active || d.t > 12) d.mode = 'heel';
    else { const q = p === hawk ? hawk.target! : p; tx = q.x; tz = q.z; speed = 9.5; }
  } else {
    const f = flockFor();
    if (!f) d.mode = 'heel';
    else if (d.mode === 'gather') {
      const rad = Math.min(f.rad, 9) + 3.2, a = Math.atan2(d.z - f.z, d.x - f.x);
      if (!isNaN(d.last)) { let da = a - d.last; if (da > Math.PI) da -= 6.283; if (da < -Math.PI) da += 6.283; d.swept += da; }
      d.last = a; tx = f.x + Math.cos(a + 0.55) * rad; tz = f.z + Math.sin(a + 0.55) * rad; speed = 8.5;
      if (Math.abs(d.swept) > 6.283 * 1.1 || d.t > 9) d.mode = 'heel';
    } else { // bring: get behind the flock and walk it to the farmer
      let worst = 0, far = f.fl[0]; // work the hen furthest from the farmer, from behind
      for (const h of f.fl) { const dd = dist(h.x, h.z, farmer.x, farmer.z); if (dd > worst) { worst = dd; far = h; } }
      tx = far.x + ((far.x - farmer.x) / worst) * 2.2; tz = far.z + ((far.z - farmer.z) / worst) * 2.2;
      const gap = dist(d.x, d.z, far.x, far.z);
      d.steady = gap < 3.4; speed = d.steady ? Math.min(3.6, dist(d.x, d.z, tx, tz) * 3) : 8.5;
      if (worst < 5.5 || d.t > 40) { d.mode = 'heel'; if (worst < 5.5) { G.stats.brought++; sfx.home(); } }
    }
  }
  const dx = tx - d.x, dz = tz - d.z, l = Math.hypot(dx, dz) || 1, k = Math.min(1, dt * 12);
  d.vx += ((dx / l) * speed - d.vx) * k; d.vz += ((dz / l) * speed - d.vz) * k;
  d.x += d.vx * dt; d.z += d.vz * dt;
  collide(d, 0.45, false);
  const sp = Math.hypot(d.vx, d.vz);
  if (sp > 0.4) d.face = Math.atan2(d.vx, d.vz);
  const rest = d.mode === 'heel' && sp < 0.3 && phase() === 'night';
  d.anim += dt * (4 + sp * 2.2);
  const m = dogModel, swing = Math.min(1, sp / 4) * 0.8;
  d.hop = lerp(d.hop, sp > 0.5 && nearFence(d.x, d.z) ? 0.5 : 0, Math.min(1, dt * 12));
  m.group.position.set(d.x, d.hop, d.z);
  turn(m.group, d.face, dt * 14);
  m.legs.forEach((leg, i) => { leg.rotation.x = Math.sin(d.anim + (i % 3 === 0 ? 0 : Math.PI)) * swing; leg.scale.y = lerp(leg.scale.y, rest ? 0.35 : 1, dt * 8); });
  m.inner.position.y = lerp(m.inner.position.y, rest ? -0.3 : Math.abs(Math.sin(d.anim)) * 0.05 * swing, dt * 8);
  m.inner.rotation.x = lerp(m.inner.rotation.x, d.steady ? 0.12 : 0, dt * 10);
  m.tail.rotation.y = Math.sin(d.anim * 1.5) * (sp > 1 ? 0.25 : 0.6);
}

function spook(x: number, z: number, rad: number) {
  for (const h of hens) if (h.state === 'out' && h.trait !== 'brave' && dist(h.x, h.z, x, z) < rad * (h.trait === 'shy' ? 1.3 : 1) && !wallBetween(x, z, h.x, h.z)) { h.spooked = true; h.panic = 1; h.patch = null; h.eatT = 0; }
  sfx.cluck(1);
}
function updateHens(dt: number) {
  const ph = phase(), working = dogWorking(), pressure = !working ? 0 : dog.steady ? 4.5 : 7, fleeMax = dog.steady ? 3.3 : 5.6;
  const dogSpeed = Math.hypot(dog.vx, dog.vz), roo = theRooster(), n = Math.max(1, hens.length);
  const forage = (0.6 / 110) * Math.min(1, (3 + G.cleared * 0.5) / n);
  for (const h of hens) {
    if (h.state !== 'out') continue;
    const dx = h.x - dog.x, dz = h.z - dog.z, d = Math.hypot(dx, dz) || 0.01;
    const settled = dog.mode === 'bring' && dist(h.x, h.z, farmer.x, farmer.z) < 5; // delivered hens stay put by the farmer
    if (settled && dist(h.wx, h.wz, farmer.x, farmer.z) > 3.5) { const a = R() * 6.283; h.wx = farmer.x + Math.cos(a) * 2.2; h.wz = farmer.z + Math.sin(a) * 2.2; h.idle = 5; }
    const pr = settled ? 0 : pressure * (1 - 0.3 * h.bold) * (h.chick ? 1.2 : 1);
    const strength = d < pr ? 1 - d / pr : 0;
    h.fear += (strength - h.fear) * Math.min(1, dt * (strength > h.fear ? 10 : 1.1));
    if (working && d < 2.2 && dogSpeed > 4) h.panic = Math.min(1, h.panic + dt * 2.5);
    h.panic = Math.max(0, h.panic - dt * 0.45);
    let ax = 0, az = 0;
    if (strength > 0) {
      const s = fleeMax * Math.pow(strength, 0.6); ax += (dx / d) * s; az += (dz / d) * s;
      if (dog.mode === 'bring') { // driven hens head for the farmer, through a gate if there's a fence between
        let gx = farmer.x, gz = farmer.z; if (wallBetween(h.x, h.z, gx, gz)) { const wp = navStep(h.x, h.z, gx, gz); if (wp) { gx = wp.x; gz = wp.z; } }
        const fd = dist(h.x, h.z, gx, gz) || 1; ax += ((gx - h.x) / fd) * 2.5; az += ((gz - h.z) / fd) * 2.5;
      }
    }
    if (fox.state === 'hunt' && !wallBetween(h.x, h.z, fox.x, fox.z)) {
      const fx = h.x - fox.x, fz = h.z - fox.z, fd = Math.hypot(fx, fz) || 0.01;
      if (fd < 5) { const s = 1 - fd / 5; ax += (fx / fd) * 5 * s; az += (fz / fd) * 5 * s; h.fear = Math.max(h.fear, s); }
    }
    let nx = 0, nz = 0, nvx = 0, nvz = 0, cnt = 0;
    for (const o of hens) {
      if (o === h || o.state !== 'out') continue;
      const ox = h.x - o.x, oz = h.z - o.z, od = Math.hypot(ox, oz) || 0.01;
      if (od < 0.85) { ax += (ox / od) * (0.85 - od) * 7; az += (oz / od) * (0.85 - od) * 7; }
      if (od < 5.5 && !wallBetween(h.x, h.z, o.x, o.z)) { nx += o.x; nz += o.z; nvx += o.vx; nvz += o.vz; cnt++; }
    }
    if (cnt && h.fear > 0.08) {
      const w = 1.7 * h.fear * (1 - h.panic * 0.8);
      ax += (nx / cnt - h.x) * w * 0.5; az += (nz / cnt - h.z) * w * 0.5; ax += (nvx / cnt) * 0.5 * h.fear; az += (nvz / cnt) * 0.5 * h.fear;
    }
    if (h.panic > 0.05) {
      h.jitT -= dt; if (h.jitT <= 0) { h.jit = R() * 6.283; h.jitT = 0.25 + R() * 0.3; if (R() < 0.4) sfx.cluck(h.panic); }
      ax += Math.cos(h.jit) * h.panic * 4.5; az += Math.sin(h.jit) * h.panic * 4.5;
    }
    const calm = h.fear < 0.08 && h.panic < 0.05;
    let walk = 1.1, sleeping = false;
    if (ph === 'day') h.lost = false;
    const bedtime = ph !== 'day' || (h.trait === 'sleepy' && G.clock > DAY * 0.88); // Sleepy hens go up early
    if (bedtime) { // evening: head for a coop with room
      if (!h.coop || !items.includes(h.coop)) {
        h.coop = null; let bd = 20;
        for (const c of coops()) { const dr0 = door(c), dd = dist(h.x, h.z, dr0.x, dr0.z); if (dd < bd && coopCount(c) < capOf(c)) { bd = dd; h.coop = c; } }
      }
      if (h.coop) {
        const dr = door(h.coop), dd = dist(h.x, h.z, dr.x, dr.z);
        if (dd < 0.75) { h.state = 'housed'; h.model.group.visible = false; puff(h.x, 0.5, h.z, 0xfff3c4, 3, 1.5); sfx.home(); continue; }
        // a lantern nearby lights the way: hens walk home faster
        h.wx = dr.x; h.wz = dr.z; walk = (h.trait === 'sleepy' ? 2.5 : 2.0) * (items.some(i => i.t === 'lantern' && dist(i.x, i.z, h.x, h.z) < RANGES.lantern) ? 1.35 : 1); h.idle = 0;
        const wp = navStep(h.x, h.z, dr.x, dr.z); h.lost = !wp;
        if (wp) { h.wx = wp.x; h.wz = wp.z; }
        if (!calm && dd < 6) { ax += ((dr.x - h.x) / dd) * 2.4; az += ((dr.z - h.z) / dd) * 2.4; }
      } else { h.lost = true; if (ph === 'night') sleeping = true; }
      h.patch = null; h.eatT = 0;
    } else if (calm) {
      h.fed = Math.min(1, h.fed + forage * dt * (h.trait === 'greedy' ? 0.8 : 1));
      const feeder = items.find(i => i.t === 'feeder' && dist(i.x, i.z, h.x, h.z) < 22);
      if (feeder && dist(feeder.x, feeder.z, h.x, h.z) < RANGES.feeder) h.fed = Math.min(1, h.fed + 0.02 * dt);
      // a spooked hen heads for a dust bath; five seconds in the sand and she's calm again
      const bath = h.spooked ? items.find(i => i.t === 'dustbath' && dist(i.x, i.z, h.x, h.z) < 22) : null;
      if (bath && h.eatT <= 0) {
        const bd = dist(bath.x, bath.z, h.x, h.z);
        if (bd < 1.1) {
          h.bathT += dt; h.wx = h.x; h.wz = h.z;
          if (((h.bathT * 3) | 0) !== (((h.bathT - dt) * 3) | 0)) puff(h.x, 0.2, h.z, 0xe8d29c, 2, 1.2);
          if (h.bathT > 5) { h.spooked = false; h.bathT = 0; toast(`${h.name} had a dust bath and feels much better. She can still lay tonight.`, 3200, 'item:dustbath'); }
        } else { const wp = navStep(h.x, h.z, bath.x, bath.z); if (wp) { h.wx = wp.x; h.wz = wp.z; h.idle = 0; walk = 1.6; } }
      } else
      if (h.eatT > 0) {
        h.eatT -= dt; h.wx = h.x; h.wz = h.z;
        if (h.eatT <= 0 && h.patch && h.patch.grow >= 1) { h.fed = Math.min(1, h.fed + (h.trait === 'bossy' ? 0.9 : 0.7)); if (--h.patch.servings <= 0) h.patch.grow = -1; refreshItem(h.patch); h.patch = null; }
      } else if (h.patch) {
        if (h.patch.grow < 1 || !items.includes(h.patch)) h.patch = null;
        else if (dist(h.x, h.z, h.patch.x, h.patch.z) < 1.0) h.eatT = 2.5;
        else { const wp = navStep(h.x, h.z, h.patch.x, h.patch.z); if (wp) { h.wx = wp.x; h.wz = wp.z; h.idle = 0; walk = 1.5; } else h.patch = null; }
      } else if (h.fed < 0.6) {
        h.seekT -= dt;
        if (h.seekT <= 0) {
          h.seekT = 4; let bd = 24; for (const i of items) if (i.t === 'patch' && i.grow >= 1) { const dd = dist(h.x, h.z, i.x, i.z); if (dd < bd && navField(i.x, i.z)[(clamp(Math.floor(h.z) + NAV_N, 0, NAV_W - 1)) * NAV_W + clamp(Math.floor(h.x) + NAV_N, 0, NAV_W - 1)] < 65535) { bd = dd; h.patch = i; } }
          if (!h.patch && feeder && dist(feeder.x, feeder.z, h.x, h.z) > 2.5) { const a = R() * 6.283; h.wx = feeder.x + Math.cos(a) * 1.4; h.wz = feeder.z + Math.sin(a) * 1.4; h.idle = 4; }
        }
      }
    }
    if (calm && !sleeping) {
      // Walk to the target, around fences: if a wall is in the way, follow the grid path (through a gate) instead.
      let tx = h.wx, tz = h.wz;
      const far = Math.hypot(tx - h.x, tz - h.z) > 0.3;
      if (far && wallBetween(h.x, h.z, tx, tz)) { const wp = navStep(h.x, h.z, tx, tz); if (wp) { tx = wp.x; tz = wp.z; } else { h.wx = h.x; h.wz = h.z; h.idle = 0; tx = h.x; tz = h.z; } }
      // and if she hasn't got anywhere for two seconds, she picks somewhere else
      const moved = Math.hypot(h.x - h.lx, h.z - h.lz) / Math.max(dt, 1e-3); h.lx = h.x; h.lz = h.z;
      if (far && moved < 0.15) { h.stuckT += dt; if (h.stuckT > 2) { h.stuckT = 0; h.wx = h.x; h.wz = h.z; h.idle = 0; if (h.patch) { h.patch = null; h.seekT = 3; } } } else h.stuckT = 0;
      const wx = tx - h.x, wz = tz - h.z, wl = Math.hypot(wx, wz);
      if (wl > 0.3) { ax += (wx / wl) * walk; az += (wz / wl) * walk; }
      else if (ph === 'day' && h.eatT <= 0) {
        h.idle -= dt;
        if (h.idle <= 0) {
          h.idle = 1 + R() * 3.5;
          for (let i = 0; i < 6; i++) {
            // Nosy hens trail the dog; everyone else drifts near the rooster. Shy hens don't stray far.
            const near: Body | null = h.trait === 'nosy' && R() < 0.7 ? dog : roo && roo !== h && roo.state === 'out' && R() < 0.75 ? roo : null;
            const a = R() * 6.283, r = (near ? 1 + R() * 3.5 : 2 + R() * 6) * (h.trait === 'shy' ? 0.55 : 1), x = (near || h).x + Math.cos(a) * r, z = (near || h).z + Math.sin(a) * r;
            if (isOpen(x, z, 1) && regionAt(x, z) === regionAt(h.x, h.z)) { h.wx = x; h.wz = z; break; } // only somewhere she can actually reach
          }
        }
      }
    } else if (!calm) { if (ph === 'day') { h.wx = h.x; h.wz = h.z; } h.eatT = 0; }
    const maxS = (1.3 + h.fear * 4.4 + h.panic * 1.6 + (walk - 1.1)) * (h.chick ? 1.1 : 1);
    const al = Math.hypot(ax, az);
    if (al > maxS) { ax *= maxS / al; az *= maxS / al; }
    const k = Math.min(1, dt * 7);
    h.vx += (ax - h.vx) * k; h.vz += (az - h.vz) * k;
    h.x += h.vx * dt; h.z += h.vz * dt;
    collide(h, 0.3, true);
    const sp = Math.hypot(h.vx, h.vz);
    if (sp > 0.25) h.face = Math.atan2(h.vx, h.vz);
    h.anim += dt * (3 + sp * 5);
    const g = h.model.group;
    g.position.set(h.x, h.panic > 0.4 ? Math.abs(Math.sin(h.anim * 1.3)) * 0.25 : sleeping ? -0.12 : 0, h.z);
    turn(g, h.face, dt * 10);
    h.model.inner.rotation.z = Math.sin(h.anim) * Math.min(0.2, sp * 0.06);
    h.model.inner.position.y = Math.abs(Math.sin(h.anim)) * Math.min(0.06, sp * 0.03);
    // idle life: a gentle squash-and-bob when standing, a happy bounce after a fuss
    const still = Math.max(0, 1 - sp * 2), b = Math.sin(performance.now() * 0.005 + h.bold * 20);
    if (h.loveT > 0) h.loveT -= dt;
    const hop = h.loveT > 0 ? Math.abs(Math.sin(h.loveT * 9)) * 0.18 * Math.min(1, h.loveT) : 0;
    h.model.inner.scale.set(1 - b * 0.02 * still, 1 + b * 0.04 * still, 1 - b * 0.02 * still);
    h.model.inner.position.y += hop;
    const em = h.loveT > 0 ? 'love' : h.spooked && h.panic < 0.3 && ph === 'day' ? 'spooked' : h.lost && ph !== 'day' && !sleeping ? 'lost' : sleeping ? 'sleep' : h.eatT > 0 ? 'eat' : ph === 'day' && h.fed < 0.35 && G.clock > DAY * 0.45 && !h.rooster ? 'hungry' : '';
    if (em !== h.emoteKind) { h.emoteKind = em; h.emote.visible = !!em; if (em) { h.emote.material.map = emoteTexture(em); h.emote.material.needsUpdate = true; } }
    if (em) h.emote.position.y = (1.45 + Math.sin(h.anim * 0.6) * 0.06) / g.scale.y;
    h.model.head.rotation.x = 0.4 * (sleeping ? 0.4 : h.eatT > 0 ? 0.6 + Math.sin(h.anim * 3) * 0.5 : sp < 0.2 && calm ? Math.max(0, Math.sin(h.anim * 0.9)) * 1.1 : Math.sin(h.anim) * 0.12);
  }
}

function updateHawk(dt: number) {
  const h = hawk;
  if (h.state === 'none') {
    if (phase() !== 'day' || G.day < 2 || !G.started) return;
    h.timer -= dt;
    if (h.timer > 0) return;
    h.timer = 55 + R() * 40;
    const crows = items.filter(i => i.t === 'scarecrow');
    const prey = outHens().filter(c => c.trait !== 'brave' && !inRun(c.x, c.z) && !crows.some(s => dist(c.x, c.z, s.x, s.z) < 9));
    if (!prey.length) return;
    h.target = prey[(R() * prey.length) | 0]; h.state = 'circle'; h.t = 0; h.a = R() * 6.28; h.y = 11;
    sfx.hawk(); if (theRooster()) sfx.crow();
    toast('A hawk is circling. Stand by the hen, or whistle Away (R).', 3600, 'hawk'); seeVisitor('hawk');
  }
  h.t += dt;
  const tgt = h.target && h.target.state === 'out' && hens.includes(h.target) ? h.target : null, px = h.x, pz = h.z;
  if (h.state === 'circle' || h.state === 'dive') {
    if (!tgt) { h.state = 'leave'; h.t = 0; }
    else if (dist(tgt.x, tgt.z, farmer.x, farmer.z) < 3 || dist(tgt.x, tgt.z, dog.x, dog.z) < 3) { h.state = 'leave'; h.t = 0; h.target = null; toast('The hawk gave up.'); }
    else if (h.state === 'circle') {
      h.a += dt * 1.9; h.x = tgt.x + Math.cos(h.a) * 3.2; h.z = tgt.z + Math.sin(h.a) * 3.2; h.y = 11;
      if (h.t > 6) { h.state = 'dive'; h.t = 0; sfx.hawk(); }
    } else {
      const k = Math.min(1, h.t / 1.1);
      h.x = lerp(h.x, tgt.x, k * k); h.z = lerp(h.z, tgt.z, k * k); h.y = lerp(11, 1.2, k * k);
      if (k >= 1) { puff(tgt.x, 0.6, tgt.z, tgt.color, 10, 4); spook(tgt.x, tgt.z, 4.5); toast(`The hawk spooked ${tgt.name}. No egg from a spooked hen.`); h.state = 'leave'; h.t = 0; h.target = null; }
    }
  } else if (h.state === 'leave') {
    h.x += Math.cos(h.a) * 14 * dt; h.z += Math.sin(h.a) * 14 * dt - 6 * dt; h.y += 9 * dt;
    if (h.t > 2.2) { h.state = 'none'; hawkModel.group.visible = hawkShadow.visible = false; return; }
  }
  hawkModel.group.visible = hawkShadow.visible = true;
  hawkModel.group.position.set(h.x, h.y, h.z);
  if (dist(h.x, h.z, px, pz) > 0.001) hawkModel.group.rotation.y = Math.atan2(h.x - px, h.z - pz);
  const flap = Math.sin(performance.now() * 0.012) * (h.state === 'circle' ? 0.25 : 0.7);
  hawkModel.wings[0].rotation.z = flap; hawkModel.wings[1].rotation.z = -flap;
  const low = 1 - clamp(h.y / 11, 0, 1);
  hawkShadow.position.set(h.x, 0.05, h.z); hawkShadow.scale.setScalar(lerp(2.0, 0.8, low));
  (hawkShadow.material as THREE.MeshBasicMaterial).opacity = lerp(0.22, 0.5, low);
}

function updatePred(p: Pred, dt: number) {
  const isFox = p.kind === 'fox', ph = phase();
  if (p.state === 'none') {
    if (!G.started || (isFox ? ph === 'day' || G.day < 3 : ph !== 'day' || G.day < 4 || G.clock < 20)) return;
    p.timer -= dt;
    if (p.timer > 0) return;
    const hasEggs = coops().some(c => c.eggs > 0 && !(c.run && !c.open));
    if (isFox ? !outHens().length && !hasEggs : !hasEggs) { p.timer = 8; return; }
    let best = -1;
    for (let i = 0; i < 8; i++) { const a = R() * 6.283, rr = WORLD_R - 3, x = Math.cos(a) * rr, z = Math.sin(a) * rr, d = dist(x, z, farmer.x, farmer.z); if (d > best) { best = d; p.x = x; p.z = z; } }
    p.state = 'hunt'; p.t = 0; p.steal = 0; p.group.visible = true;
    if (isFox) sfx.fox();
    if (theRooster()) sfx.crow();
    toast(isFox ? 'A fox is about. Hens indoors are safe.' : 'A snake is after the eggs in the coop.', 3600, p.kind);
    seeVisitor(p.kind);
  }
  let dx = 0, dz = 0, speed = 0;
  p.t += dt;
  if (p.state === 'hunt') {
    let tx = 0, tz = 0, td = 1e9, hen: Hen | null = null, coop: Item | null = null;
    if (isFox) for (const h of outHens()) { if (penned(h.x, h.z)) continue; const d = dist(h.x, h.z, p.x, p.z); if (d < td) { td = d; hen = h; tx = h.x; tz = h.z; } }
    // eggs behind a shut run are safe
    if (!hen) for (const c of coops()) if (c.eggs > 0 && !(c.run && !c.open)) { const dr = door(c), d = dist(dr.x, dr.z, p.x, p.z); if (d < td) { td = d; coop = c; tx = dr.x; tz = dr.z - 0.3; } }
    if (dist(p.x, p.z, farmer.x, farmer.z) < 3 || dist(p.x, p.z, dog.x, dog.z) < 3) { p.state = 'flee'; toast(isFox ? 'The fox ran off.' : 'The snake slid away.'); }
    else if ((!hen && !coop) || p.t > (isFox ? 26 : 40)) p.state = 'flee';
    else if (hen && td < 0.9) { spook(tx, tz, 5); toast('The fox scattered the hens left outside.'); p.state = 'flee'; }
    else if (coop && td < 1) { p.steal += dt; if (p.steal > 2.5) { coop.eggs--; coop.kinds.sort((a, b) => (a === 'cream' ? -1 : 0) - (b === 'cream' ? -1 : 0)).shift(); refreshItem(coop); toast(isFox ? 'The fox stole an egg.' : 'The snake took an egg.', 3000, p.kind); sfx.pop(); p.state = 'flee'; } }
    else { dx = tx - p.x; dz = tz - p.z; speed = isFox ? (hen && td < 5 ? 6.2 : 2.4) : 1.7; }
  }
  if (p.state === 'flee') {
    dx = p.x; dz = p.z; speed = isFox ? 9.5 : 5;
    if (Math.hypot(p.x, p.z) > WORLD_R + 2) { p.state = 'none'; p.timer = isFox ? 14 + R() * 8 : 60 + R() * 40; p.group.visible = false; return; }
  }
  const l = Math.hypot(dx, dz) || 1;
  p.x += (dx / l) * speed * dt; p.z += (dz / l) * speed * dt;
  if (isFox && p.state === 'hunt') { const b = { x: p.x, z: p.z }; collide(b, 0.3, true); p.x = b.x; p.z = b.z; }
  p.anim += dt * (2 + speed * 2.2);
  p.group.position.set(p.x, 0, p.z);
  if (speed > 0.1) turn(p.group, Math.atan2(dx, dz), dt * 10);
  if (isFox) { foxM.legs.forEach((leg: THREE.Mesh, i: number) => { leg.position.y = 0.13 + Math.max(0, Math.sin(p.anim + (i % 3 === 0 ? 0 : Math.PI))) * 0.1; }); foxM.tail.rotation.y = Math.sin(p.anim * 0.5) * 0.4; }
  else { snakeM.anims![0](p.anim, dt, 1); snakeM.obj.rotation.y = Math.sin(p.anim * 0.3) * 0.4; }
}

// ---------- day cycle ----------
function dawn() {
  G.day++;
  let laid = 0; const why: string[] = [], specials: EggKind[] = [];
  const sunny = G.weather === 'sunny';
  for (const h of [...hens]) {
    h.rough = h.state !== 'housed';
    h.laid = false; h.doubled = false; h.egg = ''; h.petted = false;
    const c = h.coop;
    if (h.chick) { // chicks from an earlier dawn grow up, keeping their breed
      const grown = addHen({ x: h.x, z: h.z, name: h.cock ? undefined : h.name, rooster: h.cock, fed: 0.3, breed: h.breed, trait: h.trait, hearts: h.hearts });
      removeHen(h);
      if (h.state === 'housed' && c) releaseHen(grown, c);
      continue;
    }
    if (!h.rooster) {
      if (h.fed >= 0.6 && !h.rough && !h.spooked && c) {
        // hearts raise the chance of a double, and at five hearts, of a golden egg
        let kind: EggKind = BREEDS[h.breed].egg;
        if (h.hearts >= 5 && R() < 0.06 + (h.trait === 'greedy' ? 0.04 : 0)) kind = 'golden';
        const dbl = (h.hearts >= 3 ? 0.12 + (h.hearts - 3) * 0.06 : 0.03) + (h.trait === 'greedy' ? 0.15 : 0) + (sunny ? 0.12 : 0);
        const n = R() < dbl ? 2 : 1;
        for (let i = 0; i < n; i++) { c.eggs++; c.kinds.push(i ? BREEDS[h.breed].egg : kind); }
        laid += n; h.laid = true; h.doubled = n > 1; h.egg = kind;
        if (kind !== 'cream' && kind !== 'brown') specials.push(kind);
      } else why.push(h.rough ? `${h.name} slept outside` : h.spooked ? `${h.name} was spooked` : `${h.name} went hungry`);
    }
    h.fed *= 0.15; h.spooked = false; h.patch = null; h.eatT = 0;
    if (h.state === 'housed' && c) releaseHen(h, c);
    h.coop = null;
  }
  for (const c of coops()) while (c.brood > 0) {
    c.brood--; const d = door(c);
    const mums = hens.filter(h => !h.rooster && !h.chick), mum = mums[(R() * mums.length) | 0];
    let breed: BreedId = mum ? mum.breed : 'leghorn';
    if (mums.some(h => h.breed === 'araucana') && mums.some(h => ['rir', 'australorp', 'marans'].includes(h.breed)) && R() < 0.25) breed = 'olive';
    const isNew = !G.journal.breeds[breed];
    const ch = addHen({ x: d.x + (R() - 0.5), z: d.z + 0.6, chick: true, fed: 0.6, breed });
    G.stats.hatched++; addXP(XP.hatch); puff(d.x, 0.4, d.z, 0xf2d35a, 6, 2);
    if (isNew) { G.journal.breeds[breed] = true; queueSheet(() => revealHtml('breed', `A ${BREEDS[breed].name} chick`, `${ch.name} hatched overnight. ${BREEDS[breed].blurb}`, 'breed:' + breed, 'Welcome, ' + ch.name)); }
  }
  const roos = hens.filter(h => h.rooster && !h.chick);
  let traded = 0;
  while (roos.length > Math.max(1, Math.floor(hens.filter(h => !h.rooster).length / 8))) { removeHen(roos.pop()!); addEggs('cream', 4); traded++; }
  // windmills sow every empty feed patch near them
  for (const w of items.filter(i => i.t === 'windmill')) for (const p of items) if (p.t === 'patch' && p.grow < 0 && dist(p.x, p.z, w.x, w.z) < 12) { p.grow = 0; G.stats.planted++; }
  for (const c of coops()) refreshItem(c);
  // yesterday's one-off things go, a new order goes up, then the morning's event
  for (const it of items.filter(i => i.t === 'fairy' || i.t === 'mushrooms')) removeItem(it);
  if (G.orders.length < orderSlots()) G.orders.push(makeOrder());
  for (const b of items) if (b.t === 'board') refreshItem(b);
  G.today = newToday(); G.today.laid = laid; G.summaryShown = false;
  const ev = morningEvent();
  if (theRooster()) sfx.crow(); else sfx.win();
  if (laid) setTimeout(() => sfx.cackle(), 1800);
  const sp = specials.length ? ` Something special in the nest: ${specials.length > 1 ? specials.length + ' rare eggs' : 'a ' + EGGS[specials[0]].name.toLowerCase()}.` : '';
  toast(`Day ${G.day}. ${laid} egg${laid === 1 ? '' : 's'} laid.${sp}` + (why.length && !sp ? ` ${why[0]}${why.length > 1 ? ` and ${why.length - 1} more had a bad day` : ''}.` : '') + (traded ? ' A spare cockerel went to the neighbours for 4 eggs.' : ''), 6000, specials[0] ? 'egg:' + specials[0] : 'egg');
  if (ev) setTimeout(() => toast(ev.text, 5200, ev.ic), 6400);
  save();
}
/** One small change each morning: the content varies, the structure never does. */
function morningEvent(): { text: string; ic: string } | null {
  G.weather = 'clear'; G.event = '';
  if (G.day < 2) return null;
  const roll = R(), room = birds() < capacity();
  const spot = (minR: number, maxR: number) => { for (let i = 0; i < 40; i++) { const a = R() * 6.283, r = minR + R() * (maxR - minR), x = Math.cos(a) * r, z = Math.sin(a) * r; if (isOpen(x, z, 1.6) && !items.some(it => dist(it.x, it.z, x, z) < 3)) return { x, z }; } return null; };
  if (roll < 0.2) {
    G.weather = 'rain'; G.event = 'rain';
    const gone = obstacles.filter(o => !o.alive && Math.hypot(o.x, o.z) < WORLD_R - 3).sort(() => R() - 0.5).slice(0, 3);
    for (const o of gone) if (!items.some(it => dist(it.x, it.z, o.x, o.z) < 1.5)) addItem('mushrooms', o.x, o.z, 0, { eggs: 0 });
    return { text: 'Rain today. Feed grows twice as fast, and mushrooms are up where you cleared.', ic: 'mushroom' };
  }
  if (roll < 0.35) { G.weather = 'sunny'; G.event = 'sunny'; return { text: 'A golden morning. Happy hens lay more doubles tonight.', ic: 'egg' }; }
  if (roll < 0.5 && G.day > 2) { const p = spot(15, 24); if (p) { addItem('fairy', p.x, p.z, 0, { eggs: 0 }); G.event = 'fairy'; return { text: 'A fairy ring appeared overnight near the trees. Go and look inside.', ic: 'fairy' }; } }
  if (roll < 0.65) {
    const b = items.find(i => i.t === 'board'), p = b ? { x: b.x + 1.4, z: b.z + 1.2 } : spot(3, 8);
    if (p) { const it = addItem('parcel', p.x, p.z, 0, { eggs: 0 }); it.extra.gift = GIFTS[(R() * GIFTS.length) | 0]; it.extra.who = NEIGHBOURS[(R() * NEIGHBOURS.length) | 0].name; G.event = 'parcel'; return { text: 'There\'s a parcel by the noticeboard.', ic: 'parcel' }; }
  }
  if (roll < 0.75 && room && coops().length) {
    const pool = unlockedBreeds(), breed = pool[(R() * pool.length) | 0], a = R() * 6.283;
    const h = addHen({ x: Math.cos(a) * (WORLD_R - 3), z: Math.sin(a) * (WORLD_R - 3), breed, fed: 0.5 });
    h.wx = 0; h.wz = 0; seeVisitor('stray'); G.event = 'stray';
    return { text: `A stray ${BREEDS[breed].name} wandered in. Her name is ${h.name}, apparently.`, ic: 'breed:' + breed };
  }
  return null;
}
// ---------- rain and butterflies ----------
const RAIN_N = 700;
const rainGeo = new THREE.BufferGeometry(); rainGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(RAIN_N * 6), 3));
const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: 0xcfe0f0, transparent: true, opacity: 0, depthWrite: false }));
rain.frustumCulled = false; scene.add(rain);
const drops = Array.from({ length: RAIN_N }, () => ({ x: (R() - 0.5) * 50, y: R() * 18, z: (R() - 0.5) * 40, v: 16 + R() * 6 }));
let rainK = 0;
function updateRain(dt: number) {
  const want = G.weather === 'rain' && phase() !== 'night' ? 1 : 0;
  rainK += (want - rainK) * Math.min(1, dt * 0.8);
  rain.visible = rainK > 0.02; if (!rain.visible) return;
  (rain.material as THREE.LineBasicMaterial).opacity = 0.75 * rainK;
  const a = rainGeo.attributes.position as THREE.BufferAttribute, p = a.array as Float32Array;
  drops.forEach((d, i) => {
    d.y -= d.v * dt; if (d.y < 0) { d.y = 14 + R() * 6; d.x = (R() - 0.5) * 50; d.z = (R() - 0.5) * 40; if (R() < 0.04) puff(camTarget.x + d.x, 0.05, camTarget.z + d.z, 0xcfe0f0, 1, 0.5); }
    const x = camTarget.x + d.x, z = camTarget.z + d.z;
    p.set([x, d.y, z, x - 0.08, d.y + 0.7, z - 0.05], i * 6);
  });
  a.needsUpdate = true;
}
type Fly = { o: THREE.Object3D; anim: Anim; home: Item; a: number; r: number; sp: number; h: number };
const flies: Fly[] = [];
function updateButterflies(dt: number) {
  const homes = items.filter(i => i.t === 'flowers' || i.t === 'pond' || i.t === 'sunflowers' || i.t === 'birdbath');
  const want = phase() === 'night' || G.weather === 'rain' ? 0 : Math.min(7, homes.length + homes.filter(i => i.t === 'pond').length);
  while (flies.length < want) {
    const home = homes[(R() * homes.length) | 0], b = made.butterfly();
    b.obj.scale.setScalar(0.7); scene.add(b.obj);
    flies.push({ o: b.obj, anim: b.anims![0], home, a: R() * 6.283, r: 0.8 + R() * 1.6, sp: (R() < 0.5 ? -1 : 1) * (0.5 + R() * 0.6), h: 0.4 + R() * 0.8 });
    seeVisitor('butterfly');
  }
  while (flies.length > want) scene.remove(flies.pop()!.o);
  const t = performance.now() * 0.001;
  for (const f of flies) {
    if (!items.includes(f.home)) { f.home = homes[(R() * homes.length) | 0] || f.home; }
    f.a += f.sp * dt;
    const r = f.r + Math.sin(t * 0.7 + f.h * 9) * 0.5;
    f.o.position.set(f.home.x + Math.cos(f.a) * r, f.h + Math.sin(t * 1.3 + f.r) * 0.2, f.home.z + Math.sin(f.a) * r);
    f.o.rotation.y = -f.a + (f.sp > 0 ? 0 : Math.PI);
    f.anim(t, dt, 1);
  }
}
const cA = new THREE.Color(), cB = new THREE.Color();
function tri(out: THREE.Color, a: number, b: number, c: number, k: number) {
  if (k < 0.6) out.setHex(a).lerp(cB.setHex(b), k / 0.6); else out.setHex(b).lerp(cB.setHex(c), (k - 0.6) / 0.4);
  return out;
}
function updateSky(dt: number) {
  const ph = phase(), want = ph === 'dusk' ? ((G.clock - DAY) / DUSK) * 0.85 : ph === 'night' ? 1 : 0;
  G.sky += (want - G.sky) * Math.min(1, dt * (want < G.sky ? 0.5 : 2));
  const k = G.sky;
  setAmbience(1 - clamp((k - 0.4) / 0.5, 0, 1));
  // A warm, low sun (long soft shadows) by day; the same dusk and night colours as before.
  // Night is lifted compared with the untoned version: ACES crushes low light, and night should stay cosy.
  tri(sun.color, 0xffd9a3, 0xffb07a, 0x8090d0, k);
  sun.intensity = k < 0.6 ? lerp(3.1, 2.7, k / 0.6) : lerp(2.7, 1.3, (k - 0.6) / 0.4);
  tri(hemi.color, 0xd3ebff, 0xffe4cf, 0x5a6aa8, k); hemi.intensity = lerp(1.35, 1.15, k);
  tri(cA, 0xcfe6e4, 0xf0b890, 0x1f2a48, k);
  if (rainK > 0.01) { cA.lerp(cB.setHex(0x9aa9b4), rainK * 0.55); sun.intensity *= 1 - rainK * 0.55; hemi.color.lerp(cB.setHex(0xb9c6d2), rainK * 0.5); }
  (scene.background as THREE.Color).copy(cA); scene.fog!.color.copy(cA);
  sun.target.position.copy(camTarget);
  sun.position.set(camTarget.x + lerp(-22, -34, k), lerp(24, 13, k), camTarget.z + lerp(13, 8, k));
  for (const i of items) if (i.t === 'lantern') { const g = i.mesh.getObjectByName('glow') as THREE.Mesh; (g.material as THREE.MeshBasicMaterial).opacity = clamp((k - 0.3) * 0.5, 0, 0.3); }
}

// ---------- goals ----------
const decorCount = () => items.filter(i => DEFS[i.t].decor).length;
const coopDoor = () => { const c = coops()[0]; return c ? door(c) : null; };
let nearBush: Body | null = null;
const GOALS: { text: string; done: () => boolean; reward: number; at?: () => Body | null; ui?: string; pal?: () => string }[] = [
  { text: 'Collect the eggs from the coop', done: () => G.stats.collected > 0, reward: 2, at: coopDoor },
  { text: 'Build a feed patch, then sow it', done: () => G.stats.planted > 0, reward: 2, ui: 'build', pal: () => 'patch', at: () => items.find(i => i.t === 'patch' && i.grow < 0) || null },
  { text: 'Clear 3 bushes to open up more forage', done: () => G.cleared >= 3, reward: 3, at: () => nearBush },
  { text: 'Whistle Bring so the dog fetches the hens to you', done: () => G.stats.brought > 0, reward: 2, ui: 'bring' },
  { text: 'Fence a run: 6 fences and a gate', done: () => items.filter(i => i.t === 'fence').length >= 6 && items.some(i => i.t === 'gate'), reward: 3, ui: 'build', pal: () => (items.filter(i => i.t === 'fence').length >= 6 ? 'gate' : 'fence') },
  { text: 'Buy another hen', done: () => hens.filter(h => !h.rooster).length >= 4, reward: 2, ui: 'build', pal: () => 'hen' },
  { text: 'Get a rooster so eggs can hatch', done: () => !!theRooster(), reward: 3, ui: 'build', pal: () => 'rooster' },
  { text: 'Leave an egg to hatch at the coop', done: () => G.stats.hatched > 0 || coops().some(c => c.brood > 0), reward: 3, at: coopDoor },
  { text: 'Make room for 8 birds: build a second coop, or one beside the first', done: () => coops().length >= 2 || coops().some(c => c.w * c.h >= 2), reward: 5, ui: 'build', pal: () => 'coop' },
  { text: 'Place 5 decorations', done: () => decorCount() >= 5, reward: 3, ui: 'build', pal: () => 'flowers' },
  { text: 'Grow the flock to 8 birds', done: () => hens.length >= 8, reward: 6 },
  { text: 'Fill an order on the noticeboard', done: () => G.stats.orders > 0, reward: 3, at: () => items.find(i => i.t === 'board') || null },
  { text: 'Pet a hen until she has 3 hearts', done: () => hens.some(h => h.hearts >= 3), reward: 3 },
  { text: 'Find 5 things in the woods', done: () => G.stats.finds >= 5, reward: 4 },
  { text: 'Fill 8 pages of the field journal', done: () => journalCount() >= 8, reward: 4, ui: 'journal' },
  { text: 'Reach farm level 4', done: () => G.level >= 4, reward: 5 },
  { text: 'Get a hen to 5 hearts', done: () => hens.some(h => h.hearts >= 5), reward: 5 },
  { text: 'Fill 10 orders', done: () => G.stats.orders >= 10, reward: 8 },
  { text: 'Collect a golden egg', done: () => !!G.journal.eggs.golden, reward: 10 },
  { text: 'Fill every page of the journal', done: () => journalCount() >= FINDS.length + BREED_IDS.length + EGG_KINDS.length + VISITORS.length, reward: 20, ui: 'journal' },
];
const journalCount = () => Object.keys(G.journal.finds).length + Object.keys(G.journal.breeds).length + Object.keys(G.journal.eggs).length + Object.keys(G.journal.visitors).length;
const goalArrow = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.8, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: 0xf2c14e }));
goalArrow.visible = false; scene.add(goalArrow);
const focusRing = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfff3c4, transparent: true, opacity: 0.75, depthWrite: false }));
focusRing.visible = false; scene.add(focusRing);
let goalT = 0;
function updateGoals(dt: number) {
  const cur = GOALS[G.goal], at = G.started && cur && cur.at ? cur.at() : null;
  goalArrow.visible = !!at && !build.sel;
  if (at) { goalArrow.position.set(at.x, 4 + Math.sin(performance.now() * 0.005) * 0.25, at.z); goalArrow.rotation.y += dt * 2; }
  goalT -= dt; if (goalT > 0 || !G.started) return; goalT = 0.5;
  if (G.goal === 2) { let bd = 1e9; nearBush = null; for (const o of obstacles) if (o.alive && o.bush) { const d = dist(o.x, o.z, farmer.x, farmer.z); if (d < bd) { bd = d; nearBush = o; } } }
  const g = GOALS[G.goal];
  if (g && g.done()) { addEggs('cream', g.reward); addXP(5); G.goal++; sfx.win(); toast(G.goal === 3 ? `Done. +${g.reward} eggs. ${DOG_NAME} knows four whistles: try them.` : `Done: ${g.text.toLowerCase()}. +${g.reward} eggs.`, 3600, 'rosette'); queueSave(); }
}

// ---------- hud ----------
const cache: Record<string, string> = {};
function setText(id: string, s: string) { if (cache[id] !== s) { cache[id] = s; $(id).textContent = s; } }
function updateHud() {
  const ph = phase();
  setText('day', `Day ${G.day}`);
  setText('phase', (G.weather === 'rain' && ph === 'day' ? 'Rainy ' : G.weather === 'sunny' && ph === 'day' ? 'Golden ' : '') + (ph === 'day' ? (G.clock < DAY * 0.4 ? 'morning' : G.clock < DAY * 0.75 ? 'afternoon' : 'late afternoon') : ph === 'dusk' ? 'dusk: hens head home' : 'night').replace(/^./, c => c.toUpperCase()));
  const sunEl = $('sun'); sunEl.style.setProperty('--p', `${Math.round((G.clock / CYCLE) * 100)}%`);
  sunEl.classList.toggle('dusk', ph === 'dusk'); sunEl.classList.toggle('night', ph === 'night'); sunEl.classList.toggle('rain', G.weather === 'rain' && ph === 'day');
  setText('eggs', String(G.eggs));
  const la = xpFor(G.level), lb = xpFor(G.level + 1);
  setText('lvl', `Level ${G.level}`); ($('lvlFill') as HTMLElement).style.width = `${Math.round(clamp((G.xp - la) / (lb - la), 0, 1) * 100)}%`;
  setText('ordersN', String(G.orders.length));
  $('ordersBtn').classList.toggle('ready', G.orders.some(canFill));
  setText('flock', `${hens.length}/${capacity()}`);
  setText('goal', GOALS[G.goal] ? GOALS[G.goal].text : 'The farm is yours. Keep building.');
  setText('goalN', GOALS[G.goal] ? `To do ${G.goal + 1}/${GOALS.length}` : 'All done');
  const i = G.started && !build.sel && !farmer.act ? findInteract(farmer.x, farmer.z, 1.5, false) : null;
  const pr = build.sel === 'remove' ? (touchMode ? 'Tap an item to remove it' : 'Click an item to remove it') : build.sel ? (build.has ? planText() : (touchMode ? `Drag the ${DEFS[build.sel].name.toLowerCase()} into position, then tap Place` : `Move over the farm to place the ${DEFS[build.sel].name.toLowerCase()}.`)) : '';
  const pb = $('placeBar'), showPb = touchMode && !!build.sel; if (pb.hidden === showPb) pb.hidden = !showPb;
  ($('placeBtn') as HTMLButtonElement).disabled = !build.ok || build.sel === 'remove';
  setText('prompt', pr); $('prompt').classList.toggle('show', !!pr);
  const bub = $('bubble');
  focusRing.visible = !!i;
  if (i) {
    setText('bubbleT', i.label);
    tv.set(i.x, i.kind === 'coop' ? 1.9 : i.kind === 'obst' ? 2.2 : i.kind === 'board' ? 2.4 : 1.4, i.z).project(camera);
    bub.style.transform = `translate(-50%, -100%) translate(${((tv.x + 1) / 2) * window.innerWidth}px, ${((1 - tv.y) / 2) * window.innerHeight}px)`;
    focusRing.position.set(i.x, 0.07, i.z); focusRing.scale.setScalar(i.kind === 'obst' ? i.ref.r + 0.5 : i.kind === 'coop' ? 1.3 : 1.2);
  }
  bub.classList.toggle('show', !!i);
  const gl = GOALS[G.goal];
  document.querySelectorAll<HTMLElement>('[data-cmd]').forEach(b => {
    const c = b.dataset.cmd!;
    b.classList.toggle('on', c === dog.mode || (c === 'away' && dog.mode === 'chase') || (c === 'build' && build.open) || (c === 'journal' && sheetKind === 'journal'));
    b.classList.toggle('pulse', G.started && !!gl && gl.ui === c && !(c === 'build' && build.open) && !(gl.at && gl.at()));
    if (c !== 'build' && c !== 'journal') b.hidden = G.goal < 3;
  });
  renderPalette(); renderPanel();
}

// ---------- save / load ----------
let saveT = 0;
function queueSave() { saveT = 1.5; }
function save() {
  if (!G.started) return;
  // v2 adds the basket, bag, rosettes, journal, orders, weather and each hen's breed, trait and hearts. v1 saves still load.
  const data = {
    v: 2, seed: SEED, day: G.day, clock: G.clock, eggs: G.eggs, cleared: G.cleared, goal: G.goal, stats: G.stats,
    basket: G.basket, bag: G.bag, xp: G.xp, journal: G.journal, orders: G.orders, orderSeq: G.orderSeq, sinceFind: G.sinceFind,
    weather: G.weather, today: G.today, summaryShown: G.summaryShown,
    gone: obstacles.filter(o => !o.alive).map(o => o.id),
    items: items.map(i => ({ t: i.t, x: i.x, z: i.z, r: i.r, open: i.open, eggs: i.eggs, brood: i.brood, grow: i.grow, servings: i.servings, kinds: i.kinds, bag: i.bag, gift: i.extra?.gift, who: i.extra?.who, w: i.w, h: i.h, spent: i.spent, run: i.run })),
    hens: hens.map(h => ({ name: h.name, color: h.color, chick: h.chick, rooster: h.rooster, cock: h.cock, x: h.x, z: h.z, fed: h.fed, spooked: h.spooked, rough: h.rough, laid: h.laid, housed: h.state === 'housed' ? items.indexOf(h.coop!) : -1, breed: h.breed, trait: h.trait, hearts: h.hearts, petted: h.petted })),
    farmer: { x: farmer.x, z: farmer.z },
  };
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(data)); } catch { /* storage unavailable: the farm lasts for this visit only */ }
}
function newFarm() {
  addItem('coop', 0, -5, 0, { eggs: 2, kinds: ['cream', 'brown'] });
  addItem('board', 6.5, -1.5, 0); // clear of the coop's sides, so it can be extended either way
  (['leghorn', 'rir', 'orpington'] as BreedId[]).forEach((b, i) => addHen({ x: -3 + i * 3 + R(), z: 1 + R() * 3, fed: 0.5, breed: b }));
  G.orders.push(makeOrder());
  for (const b of items) if (b.t === 'board') refreshItem(b);
}
/** Older farms have no noticeboard: put one beside the first coop. */
function ensureBoard() {
  if (items.some(i => i.t === 'board')) return;
  const c = coops()[0], base = c ? { x: c.x, z: c.z } : { x: 0, z: -5 };
  for (const [dx, dz] of [[6.5, 3.5], [-6.5, 3.5], [4.5, 6], [-4.5, 6], [0, 7.5], [8, 2]]) {
    const x = Math.round(base.x + dx), z = Math.round(base.z + dz);
    if (canPlace('board', 0, x, z) && dist(x, z, farmer.x, farmer.z) > 1.2) { addItem('board', x, z, 0); return; }
  }
  addItem('board', Math.round(base.x + 4.5), Math.round(base.z + 0.8), 0);
}
function loadFarm(s: any) {
  Object.assign(G, { day: s.day, clock: s.clock, eggs: s.eggs, cleared: s.cleared, goal: s.goal }); Object.assign(G.stats, s.stats);
  if (s.v >= 2) {
    Object.assign(G, { basket: s.basket || { cream: s.eggs }, bag: s.bag || {}, xp: s.xp || 0, orders: s.orders || [], orderSeq: s.orderSeq || 0, sinceFind: s.sinceFind || 0, weather: s.weather || 'clear', summaryShown: !!s.summaryShown });
    Object.assign(G.journal, s.journal || {}); Object.assign(G.today, s.today || {});
  } else G.basket = { cream: s.eggs }; // a v1 farm: every egg so far was cream
  G.eggs = basketTotal(); G.level = levelFor(G.xp);
  for (const id of s.gone) if (obstacles[id]) clearObstacle(obstacles[id], true);
  for (const i of s.items) { if (!DEFS[i.t]) continue; const it = addItem(i.t, i.x, i.z, i.r, { open: i.open, eggs: i.eggs, brood: i.brood, grow: i.grow, servings: i.servings, kinds: i.kinds || [], bag: i.bag, w: i.w || 1, h: i.h || 1, spent: i.spent || 0, run: !!i.run }); if (i.gift) Object.assign(it.extra, { gift: i.gift, who: i.who }); }
  for (const h of s.hens) {
    const n = addHen({ name: h.name, color: h.color, chick: h.chick, rooster: h.rooster, x: h.x, z: h.z, fed: h.fed, spooked: h.spooked, rough: h.rough, laid: h.laid, breed: h.breed, trait: h.trait, hearts: h.hearts || 0, petted: !!h.petted });
    n.cock = h.cock;
    if (h.housed >= 0 && items[h.housed]) { n.coop = items[h.housed]; n.state = 'housed'; n.model.group.visible = false; }
  }
  farmer.x = s.farmer.x; farmer.z = s.farmer.z; dog.x = farmer.x + 1.5; dog.z = farmer.z + 1;
  G.sky = phase() === 'night' ? 1 : 0;
  ensureBoard();
  if (!G.orders.length) G.orders.push(makeOrder());
  for (const b of items) if (b.t === 'board') refreshItem(b);
}
function start(fresh: boolean) {
  initAudio();
  if (fresh && saved) { try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ } location.reload(); return; }
  G.started = true; $('overlay').hidden = true;
  toast(saved ? `Welcome back. Day ${G.day}.` : 'Morning on the farm. The coop has eggs waiting.', 4500);
}
$('ovBtn').addEventListener('click', () => start(false));
$('ovNew').addEventListener('click', () => start(true));
document.addEventListener('visibilitychange', () => { if (document.hidden) { save(); setPaused(true); } });

// ---------- pause menu ----------
let paused = false, eraseArmed = 0;
const PHASE_NAME: Record<string, string> = { day: 'daytime', dusk: 'dusk', night: 'night' };
function setPaused(on: boolean) {
  if (!G.started || on === paused) return;
  paused = on; keys.clear(); pointerDown = false; farmer.target = null; marker.visible = false;
  suspendAudio(on);
  $('pause').hidden = !on;
  if (on) {
    save();
    setText('pauseInfo', `Day ${G.day}, ${PHASE_NAME[phase()]}. ${G.eggs} egg${G.eggs === 1 ? '' : 's'} in the basket, ${hens.length} bird${hens.length === 1 ? '' : 's'} on the farm.`);
    $('help').hidden = true; resetErase();
    ($('resume') as HTMLButtonElement).focus();
  }
}
function resetErase() { eraseArmed = 0; $('newFarm').textContent = 'Start a new farm'; $('newFarm').classList.remove('armed'); }
$('menuBtn').addEventListener('click', () => { initAudio(); setPaused(true); });
$('resume').addEventListener('click', () => setPaused(false));
$('helpBtn').addEventListener('click', () => { $('help').hidden = !$('help').hidden; });
$('newFarm').addEventListener('click', () => {
  const now = performance.now();
  if (!eraseArmed || now - eraseArmed > 5000) { eraseArmed = now; $('newFarm').textContent = 'Erase this farm? Tap again'; $('newFarm').classList.add('armed'); return; }
  G.started = false; // stops the save that would otherwise run as the page unloads
  try { localStorage.removeItem(SAVE_KEY); } catch { /* storage unavailable */ }
  location.reload();
});

// ---------- loop ----------
function step(dt: number) {
  if (G.started) {
    G.clock += dt;
    if (G.clock >= CYCLE) { G.clock -= CYCLE; dawn(); }
    if (saveT > 0) { saveT -= dt; if (saveT <= 0) save(); }
    for (const i of items) {
      if (i.t === 'patch' && i.grow >= 0 && i.grow < 1) { const b = i.grow; i.grow += (dt / 70) * patchGrowth(i); if (i.grow >= 1) { i.grow = 1; i.servings = 8; } if (((b * 6) | 0) !== ((i.grow * 6) | 0) || i.grow >= 1) refreshItem(i); }
      if (i.pop !== undefined && i.pop < 1) { i.pop = Math.min(1, i.pop + dt * 3.5); i.mesh.scale.setScalar(1 + Math.sin(i.pop * Math.PI) * 0.22); }
      if (i.t === 'gate') i.extra.leaf.rotation.y = lerp(i.extra.leaf.rotation.y, i.open ? 1.45 : 0, Math.min(1, dt * 6));
      if (i.extra?.runGate) i.extra.runGate.rotation.y = lerp(i.extra.runGate.rotation.y, i.open ? -1.6 : 0, Math.min(1, dt * 6));
      if (i.anims) for (const a of i.anims) a(G.clock, dt, 1);
      if (i.t === 'parcel' || i.t === 'fairy' || i.t === 'mushrooms') i.mesh.position.y = Math.abs(Math.sin(G.clock * 2.4)) * (i.t === 'parcel' ? 0.15 : 0.03);
    }
    // the day's end: once the night starts, the card that closes the day
    if (phase() === 'night' && !G.summaryShown) { G.summaryShown = true; sfx.dusk(); queueSheet(summaryHtml, 'summary'); }
    while (levelQueue.length) { const l = levelQueue.shift()!; sfx.level(); puff(farmer.x, 1.5, farmer.z, 0xa98bd8, 16, 4); queueSheet(() => levelHtml(l)); }
  }
  updateFlyers(dt); updateSniff(dt); updateRain(dt); updateButterflies(dt);
  updateFarmer(dt); updateDog(dt); updateHens(dt); updateHawk(dt); updatePred(fox, dt); updatePred(snake, dt); updateGoals(dt);
  updateGhost(dt);
  for (const p of particles) if (p.life > 0) {
    p.life -= dt; p.vy -= 9 * dt;
    p.m.position.x += p.vx * dt; p.m.position.y = Math.max(0.03, p.m.position.y + p.vy * dt); p.m.position.z += p.vz * dt;
    p.m.rotation.x += dt * 6; p.m.rotation.z += dt * 4;
    if (p.life <= 0) p.m.visible = false;
  }
  for (const r of rings) if (r.t < r.dur) { r.t += dt; const k = r.t / r.dur; r.m.scale.setScalar(lerp(0.5, r.max, k)); (r.m.material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.7; if (r.t >= r.dur) r.m.visible = false; }
  const ck = Math.min(1, dt * 3.5);
  camTarget.x += (farmer.x - camTarget.x) * ck; camTarget.z += (farmer.z - 1 - camTarget.z) * ck;
  camera.position.copy(camTarget).addScaledVector(CAM_OFF, zoom);
  camera.lookAt(camTarget);
  fadeTrees(dt); updateSky(dt); updateHud();
}
let last = performance.now();
function frame(now: number) {
  const dt = Math.min(0.033, (now - last) / 1000); last = now;
  if (!paused && !sheetOpen) step(dt); else updateHud();
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
if (saved && (saved.v === 1 || saved.v === 2)) { try { loadFarm(saved); } catch (e) { console.error(e); saved = null; newFarm(); } } else { saved = null; newFarm(); }
fillIcons();
$('ovBtn').textContent = saved ? `Continue, day ${G.day}` : 'Start the farm';
($('ovBtn') as HTMLButtonElement).disabled = false;
$('ovNew').hidden = !saved;
(window as any).__hs = { build, navStep, wallBetween, regionAt, ensureNav, getWalls: () => walls, renderer, scene, screen: (x: number, y: number, z: number) => { const v = new THREE.Vector3(x, y, z).project(camera); return [((v.x + 1) / 2) * window.innerWidth, ((1 - v.y) / 2) * window.innerHeight]; }, G, farmer, dog, hawk, fox, snake, hens, items, obstacles, standing, step, giveFind, addXP, addEggs, dawn, openJournal, openOrders, fillOrder, pet, makeOrder, whistle, addItem, buyBird, doInteract, findInteract, toggleBuild, selectBuild, placeAt, save, DAY, DUSK, CYCLE };
requestAnimationFrame(frame);
