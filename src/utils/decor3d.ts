import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { resolvePaint, resolveTile } from "./calc";
import { CATALOG, procedural } from "./catalogue3d";
import type { Project, Room } from "../types";

/** Sol, peinture et meubles partagés par toutes les vues 3D. */
export const asset = (path: string) => `${import.meta.env.BASE_URL}${path}`;
const loader = new THREE.TextureLoader();
const textures = new Map<string, THREE.Texture>();
function tex(url: string, rx: number, ry: number, color = false) {
  const key = `${url}|${rx}|${ry}`;
  let t = textures.get(key);
  if (!t) {
    t = loader.load(url);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx, ry);
    if (color) t.colorSpace = THREE.SRGBColorSpace;
    textures.set(key, t);
  }
  return t;
}
const materials = new Map<string, THREE.MeshStandardMaterial>();
function cached(key: string, make: () => THREE.MeshStandardMaterialParameters) {
  let m = materials.get(key);
  if (!m) materials.set(key, (m = new THREE.MeshStandardMaterial(make())));
  return m;
}
const COLOR_SOL: Record<string, string> = { souple: "#b9b4aa", aucun: "#a9a69e" };
/** Sol tel que renseigné sur la pièce : calepinage, carrelage, parquet, résine, peinture de sol ou chape nue. */
export function floorMaterial(project: Project, room: Room, kind: "sol" | "mur" = "sol") {
  const S = project.settings;
  const tiled = kind === "mur" || room.tileFloor;
  if (!tiled && room.solType !== "parquet" && room.solType !== "carrelage" && room.solType !== "resine") {
    const paint = room.paintFloor ? "#8e918c" : (COLOR_SOL[room.solType] ?? "#a9a69e");
    return cached(`nu|${paint}`, () => ({ color: paint, roughness: 0.7, side: THREE.DoubleSide }));
  }
  const layoutId = kind === "sol" && tiled ? project.tileLayouts?.[room.id]?.tileId : undefined;
  const t = resolveTile(S, layoutId ? { ...room, tileSolId: layoutId } : room, kind);
  const color = S.carrelage.tiles?.find((x) => x.id === t.id)?.color;
  const set = !tiled && room.solType === "parquet" ? "parquet" : !tiled && room.solType === "resine" ? "beton" : /parquet|bois|ch[eê]ne|stratifi/i.test(t.name) ? "parquet" : /b[eé]ton|cir[eé]/i.test(t.name) ? "beton" : null;
  return cached(`${kind}|${tiled}|${set}|${t.id}|${color}|${t.tileL}|${t.tileW}|${t.photo?.length}`, () => {
    const map = (k: string) => tex(asset(`textures/${set}_${k}.jpg`), 0.5, 0.5, k === "diff");
    const photo = tiled && t.photo ? tex(t.photo, 1 / t.tileL, 1 / t.tileW, true) : null;
    if (set) return { map: photo ?? map("diff"), normalMap: map("nor_gl"), roughnessMap: map("arm"), color: photo ? "#ffffff" : (color ?? "#ffffff"), side: THREE.DoubleSide };
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d")!;
    g.fillStyle = color ?? "#d6d3cb"; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = "#8d8980"; g.lineWidth = 3; g.strokeRect(0, 0, 256, 256);
    const joints = new THREE.CanvasTexture(c);
    joints.wrapS = joints.wrapT = THREE.RepeatWrapping; joints.repeat.set(1 / t.tileL, 1 / t.tileW); joints.colorSpace = THREE.SRGBColorSpace;
    return { map: photo ?? joints, bumpMap: joints, bumpScale: 0.6, roughness: 0.3, side: THREE.DoubleSide };
  });
}
export function wallMaterial(S: Project["settings"], room: Room) {
  const p = resolvePaint(S, room, "mur");
  const color = !room.paintWalls ? "#e2dfd8" : (S.peinture.paints?.find((x) => x.id === p.id)?.color ?? "#f2efe8");
  return cached(`mur|${color}`, () => ({ color, normalMap: tex(asset("textures/enduit_nor_gl.jpg"), 1, 1), normalScale: new THREE.Vector2(0.25, 0.25), roughness: 0.92 }));
}

const gltf = new GLTFLoader();
const models = new Map<string, Promise<THREE.Object3D>>();
/** Meuble aux dimensions demandées (m) : fichier .glb ou modèle contemporain construit par le code. */
export function furniture(model: string, l: number, h: number, p: number, ready: () => void) {
  const group = new THREE.Group();
  const m = CATALOG.find((c) => c.id === model);
  if (!m) return group;
  if (m.id === "suspension") {
    const light = new THREE.PointLight("#ffd9a0", 2.5, 6);
    light.position.y = h * 0.7;
    group.add(light);
  }
  if (!m.glb) {
    group.add(procedural(m, l, h, p));
    queueMicrotask(ready);
    return group;
  }
  if (!models.has(model)) models.set(model, gltf.loadAsync(asset(`models/${model}.glb`)).then((g) => g.scene));
  models.get(model)!.then((scene) => {
    const o = scene.clone(true), b = new THREE.Box3().setFromObject(o), d = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
    const wrap = new THREE.Group();
    wrap.add(o);
    o.position.set(-c.x, -b.min.y, -c.z);
    o.traverse((x) => { x.castShadow = x.receiveShadow = true; });
    wrap.scale.set(l / d.x, h / d.y, p / d.z);
    if (m.kind === "p") {
      // suspension : taille réelle, accrochée au plafond (h = hauteur de la pièce)
      wrap.scale.setScalar(l / d.x);
      wrap.position.y = h - (d.y * l) / d.x;
    }
    group.add(wrap);
    ready();
  }).catch((e) => console.warn(model, e));
  return group;
}
