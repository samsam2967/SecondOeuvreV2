import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

/** f : sol contre un mur · c : centre · m : mural · r : tapis · p : plafond */
export type Kind = "f" | "c" | "m" | "r" | "p";
export type Model = { id: string; name: string; cat: string; l: number; p: number; h: number; kind: Kind; clear: number; glb?: boolean; parts: string };

/** Pièces : forme(b boîte, c cylindre, s sphère) matière largeur,hauteur,profondeur,x,base,z — en fractions des dimensions. */
const M = (id: string, name: string, cat: string, l: number, p: number, h: number, kind: Kind, parts: string, clear = 60): Model => ({ id, name, cat, l, p, h, kind, parts, clear, glb: parts === "glb" });

export const CATALOG: Model[] = [
  M("canape", "Canapé velours", "Salon", 219, 79, 102, "f", "glb"),
  M("canape2", "Canapé cuir et bois", "Salon", 210, 95, 85, "f", "glb"),
  M("fauteuil", "Fauteuil design", "Salon", 80, 90, 90, "f", "glb"),
  M("lounge", "Fauteuil pivotant cuir", "Salon", 101, 117, 119, "f", "glb"),
  M("fauteuil2", "Fauteuil tissu", "Salon", 70, 75, 100, "f", "glb"),
  M("table_basse", "Table basse bois", "Salon", 60, 115, 40, "c", "glb", 40),
  M("table_ronde", "Table basse ronde", "Salon", 95, 95, 38, "c", "glb"),
  M("meuble_tv", "Meuble TV", "Salon", 200, 45, 55, "f", "glb"),
  M("tv", "Télévision murale", "Salon", 145, 6, 165, "m", "bN 1,.5,1,0,.5,0;bI .97,.47,.2,0,.515,.45"),
  M("bibliotheque", "Étagère acier et chêne", "Salon", 110, 50, 210, "f", "glb"),
  M("table", "Table à manger", "Repas", 160, 90, 76, "c", "glb"),
  M("chaise", "Chaise capitonnée", "Repas", 45, 58, 97, "f", "glb"),
  M("suspension", "Suspension", "Lumière", 43, 43, 95, "p", "glb"),
  M("tapis", "Tapis", "Déco", 240, 170, 2, "r", "bA 1,.8,1,0,0,0;bW .88,.2,.82,0,.8,0", 0),
  M("tableau", "Grand tableau", "Déco", 100, 4, 180, "m", "bN 1,.38,.6,0,.55,0;bW .95,.355,.8,0,.562,.15;sA .38,.2,.3,-.15,.63,.5;bD .3,.15,.3,.2,.6,.5", 0),
  M("miroir", "Miroir rond", "Déco", 80, 4, 185, "m", "sN 1,.43,.6,0,.52,0;sI .95,.41,.8,0,.53,.15", 0),
  M("plante", "Plante verte", "Déco", 60, 60, 110, "f", "glb", 0),
  M("vase", "Vase fleuri", "Déco", 25, 25, 45, "f", "glb", 0),
  M("lit", "Lit 160", "Chambre", 175, 215, 110, "f", "bD 1,.2,1,0,.05,0;bW .93,.2,.9,0,.25,.04;bT 1,.95,.07,0,.05,-.47;bA .96,.06,.5,0,.44,.22;bW .36,.12,.18,-.22,.45,-.3;bW .36,.12,.18,.22,.45,-.3"),
  M("chevet", "Chevet chêne", "Chambre", 55, 55, 55, "f", "glb"),
  M("armoire", "Dressing", "Chambre", 180, 60, 220, "f", "bW 1,1,.96,0,0,0;bN .006,.96,.01,-.17,.02,.49;bN .006,.96,.01,.17,.02,.49;bN .012,.2,.02,-.14,.4,.5;bN .012,.2,.02,.2,.4,.5", 90),
  M("commode", "Meuble à tiroirs", "Chambre", 114, 49, 188, "f", "glb"),
  M("bureau", "Bureau métal", "Bureau", 160, 76, 78, "f", "glb"),
  M("cuisine", "Linéaire cuisine", "Cuisine", 240, 62, 210, "f", "bD 1,.4,.96,0,.02,0;bM 1,.02,1,0,.42,0;bW 1,.3,.55,0,.7,-.22;bN .2,.006,.6,-.22,.44,.02;bI .2,.006,.6,.22,.44,.02;cN .012,.1,.04,.22,.44,-.3", 100),
  M("colonne", "Colonne frigo / four", "Cuisine", 120, 62, 210, "f", "bD 1,1,.96,0,0,0;bI .46,.98,.02,-.24,.01,.48;bN .44,.2,.03,.25,.42,.48;bN .44,.15,.03,.25,.65,.48", 100),
  M("ilot", "Îlot central", "Cuisine", 160, 80, 90, "c", "bD .94,.94,.8,0,0,0;bM 1,.06,1,0,.94,0", 90),
  M("vasque", "Meuble vasque", "Salle d’eau", 100, 48, 185, "f", "bB 1,.22,1,0,.25,0;bM 1,.02,1,0,.47,0;sC .45,.08,.7,0,.49,.02;cN .015,.1,.04,0,.49,-.3;bI .85,.36,.04,0,.6,-.46"),
  M("douche", "Douche italienne", "Salle d’eau", 90, 90, 210, "f", "bM 1,.02,1,0,0,0;bV .015,.95,1,.49,.02,0;cN .02,.9,.02,-.2,.05,-.45;cN .28,.01,.28,-.2,.93,-.3"),
  M("baignoire", "Baignoire îlot", "Salle d’eau", 170, 75, 58, "f", "bC 1,.95,1,0,0,0;bV .9,.02,.8,0,.94,0"),
  M("wc", "WC suspendu", "Salle d’eau", 37, 55, 115, "f", "bW 1,1,.2,0,0,-.4;sC 1,.28,.75,0,.18,.08;bW .92,.03,.65,0,.38,.12;bN .5,.1,.03,0,.82,-.29"),
  M("seche", "Sèche-serviettes", "Salle d’eau", 50, 8, 160, "m", "cN .05,.55,.6,-.47,.4,0;cN .05,.55,.6,.47,.4,0;bN 1,.02,.6,0,.45,0;bN 1,.02,.6,0,.6,0;bN 1,.02,.6,0,.75,0;bA .7,.2,.9,0,.6,.3", 0),
  M("lavelinge", "Lave-linge", "Buanderie", 60, 60, 85, "f", "bW 1,1,1,0,0,0;sI .65,.5,.12,0,.22,.47;bN .9,.1,.02,0,.85,.5"),
  M("rangement", "Casier chêne", "Buanderie", 108, 37, 156, "f", "glb"),
  M("console", "Meuble étagère", "Entrée", 150, 50, 160, "f", "glb"),
  M("banc", "Pouf cuir", "Entrée", 88, 62, 55, "f", "glb"),
  M("patere", "Patères", "Entrée", 90, 10, 175, "m", "bB 1,.04,.4,0,.92,-.2;cN .06,.04,1,-.35,.9,0;cN .06,.04,1,0,.9,0;cN .06,.04,1,.35,.9,0;bA .3,.4,.8,-.18,.5,0", 0),
];

const std = (color: string, roughness = 0.6, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
const photo = (file: string, color: string, roughness: number) => {
  const map = new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}textures/${file}`);
  map.colorSpace = THREE.SRGBColorSpace;
  return std(color, roughness, { map });
};
const grain = new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}textures/enduit_nor_gl.jpg`);
const MATS: Record<string, THREE.MeshStandardMaterial> = {
  T: std("#cfc6b8", 0.95, { normalMap: grain }), A: std("#b4785a", 0.9, { normalMap: grain }), B: photo("frene.jpg", "#ffffff", 0.45), D: photo("noyer.jpg", "#ffffff", 0.4), W: std("#f4f3ef", 0.3), N: std("#1d1e1f", 0.35, { metalness: 0.6 }),
  M: std("#e9e6e1", 0.12, { metalness: 0.1 }), C: std("#fbfbfa", 0.08), I: std("#2b3036", 0.04, { metalness: 1 }), V: std("#cfe8f0", 0.05, { transparent: true, opacity: 0.25 }),
  L: std("#fff1d0", 0.4, { emissive: "#ffd89a", emissiveIntensity: 1.8 }),
};

export function procedural(m: Model, l: number, h: number, p: number) {
  const g = new THREE.Group();
  for (const part of m.parts.split(";")) {
    const [code, nums] = part.split(" ");
    const [w, y, d, x, base, z] = nums.split(",").map(Number);
    const W = w * l, H = y * h, P = d * p;
    const geo = code[0] === "b" ? new RoundedBoxGeometry(W, H, P, 2, Math.min(W, H, P) * (code[1] === "T" || code[1] === "C" ? 0.3 : 0.06))
      : code[0] === "c" ? new THREE.CylinderGeometry(0.5, 0.5, 1, 32).scale(W, H, P) : new THREE.SphereGeometry(0.5, 32, 20).scale(W, H, P);
    const mesh = new THREE.Mesh(geo, MATS[code[1]]);
    mesh.position.set(x * l, base * h + H / 2, z * p);
    mesh.castShadow = mesh.receiveShadow = true;
    g.add(mesh);
  }
  return g;
}
