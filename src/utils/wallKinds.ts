import type { Room } from "../types";
import { roomEdges } from "./surfaces";

/**
 * Les 4 types de mur du plan — un seul choix par paroi, quel que soit le détail des réglages internes :
 *  - exterieur : mur en brique doublé de l'intérieur (placo, rails/montants + appuis, isolant) ;
 *  - brique    : brique seule, non doublée (garage, local brut) : rien n'est compté, mais le mur existe ;
 *  - cloison   : mur intérieur, une cloison complète (ossature, isolant de cloison, placo des 2 faces) ;
 *  - doublage  : doublage isolant seul, sans brique (isolant, rails, montants, placo des 2 côtés) ;
 *  - aucun     : mur fictif / passage, rien n'est compté (repère visuel).
 */
export type WallKind = "exterieur" | "brique" | "cloison" | "doublage" | "aucun";

export const WALL_KINDS: { id: WallKind; label: string; short: string; color: string; hint: string }[] = [
  { id: "exterieur", label: "Mur extérieur", short: "Extérieur", color: "#b4553a", hint: "Brique doublée de l'intérieur : placo, rails, montants, appuis (type Optima) et isolant." },
  { id: "brique", label: "Brique seule", short: "Brique", color: "#78350f", hint: "Mur extérieur en brique brute, sans doublage : ni placo, ni isolant, ni rails, ni appuis. Le mur existe sur le plan." },
  { id: "cloison", label: "Mur intérieur (cloison)", short: "Cloison", color: "#2563eb", hint: "Cloison complète : rails, montants, isolant acoustique et placo des deux faces. Entre deux pièces qui se touchent, elle n'est comptée qu'une fois." },
  { id: "doublage", label: "Doublage isolant seul", short: "Doublage", color: "#16a34a", hint: "Mur extérieur sans brique : isolant, rails, montants et placo des deux côtés." },
  { id: "aucun", label: "Mur fictif / passage", short: "Fictif", color: "#dc2626", hint: "Aucun matériau : repère visuel ou passage ouvert." },
];

/** Type de mur d'une paroi, déduit des réglages stockés (ancien « brique brute » inclus : rien n'est compté). */
export function wallKindOf(room: Room, edge: number, scale: number): WallKind {
  const k = String(edge);
  if (room.wallTypes?.[k] === "none") return "aucun";
  if (room.wallStruct?.[k] === "nu") return "brique";
  const info = roomEdges(room, scale)[edge];
  if (info?.exterior) return room.wallStruct?.[k] === "ossature" ? "doublage" : "exterieur";
  return "cloison";
}

/**
 * Modification de la pièce pour donner un type de mur à une paroi. Tout est écrit en un seul bloc (parois
 * extérieures, structure, passage) : plus d'état à moitié appliqué qui se fait écraser au rendu suivant.
 */
export function wallKindPatch(room: Room, edge: number, kind: WallKind, scale: number): Partial<Room> {
  const info = roomEdges(room, scale);
  // on fige d'abord l'état affiché (si rien n'était réglé, l'app devinait les murs extérieurs)
  const ext = new Set(info.filter((e) => e.exterior).map((e) => e.index));
  const types = { ...(room.wallTypes ?? {}) };
  const struct = { ...(room.wallStruct ?? {}) };
  const k = String(edge);
  if (kind === "aucun") {
    types[k] = "none";
    delete struct[k];
  } else {
    if (types[k] === "none") delete types[k];
    if (kind === "exterieur") {
      ext.add(edge);
      delete struct[k];
    } else if (kind === "brique") {
      ext.add(edge);
      struct[k] = "nu";
    } else if (kind === "doublage") {
      ext.add(edge);
      struct[k] = "ossature";
    } else {
      ext.delete(edge);
      delete struct[k];
    }
  }
  const exteriorEdges = [...ext].sort((a, b) => a - b);
  const total = info.filter((e) => ext.has(e.index)).reduce((s, e) => s + e.lengthM, 0);
  return {
    exteriorEdges,
    exteriorWallLength: Math.round(total * 10) / 10,
    extLocked: true,
    extAuto: false,
    wallTypes: types,
    wallStruct: struct,
  };
}
