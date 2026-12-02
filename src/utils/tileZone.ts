import type { Floor, Project, Pt, Room, TileLayoutData } from "../types";
import { sharedWalls } from "./adjacency";
import { pointsForRoom } from "./geometry";
import { computeLayout, tileKeys, type LayoutStats } from "./tileLayout";

export const roomPtsM = (floor: Floor, room: Room): Pt[] => {
  const sc = floor.planScale || 40;
  return pointsForRoom(room, sc).map((p) => ({ x: p.x / sc, y: p.y / sc }));
};

/** Pièces voisines reliées à celle-ci par un passage ou une porte : la pose peut y être prolongée sans couper de carreaux. */
export function linkCandidates(floor: Floor, room: Room): { id: string; name: string; via: string }[] {
  const out = new Map<string, { id: string; name: string; via: string }>();
  for (const w of sharedWalls(floor)) {
    const mine = w.roomAId === room.id ? "A" : w.roomBId === room.id ? "B" : null;
    if (!mine) continue;
    const other = floor.rooms.find((r) => r.id === (mine === "A" ? w.roomBId : w.roomAId));
    if (!other) continue;
    const doorOn = (r: Room, edge: number) =>
      r.openings.some((o) => o.wall === "cloison" && ["porte", "arche", "passage", "baie"].includes(o.type) && (o.edge === undefined || o.edge === edge));
    const hasDoor = doorOn(room, mine === "A" ? w.edgeA : w.edgeB) || doorOn(other, mine === "A" ? w.edgeB : w.edgeA);
    if (w.passage || hasDoor) out.set(other.id, { id: other.id, name: other.name, via: w.passage ? "passage" : "porte" });
  }
  return [...out.values()];
}

/** Pièce « de référence » dont on suit la pose (en remontant la chaîne, sans boucle). */
export function layoutRoot(layouts: Record<string, TileLayoutData> | undefined, roomId: string): string {
  let id = roomId;
  const seen = new Set<string>([id]);
  for (let i = 0; i < 8; i++) {
    const next = layouts?.[id]?.linkedTo;
    if (!next || seen.has(next) || !layouts?.[next]) break;
    id = next;
    seen.add(id);
  }
  return id;
}

export interface ResolvedLayout {
  data: TileLayoutData;
  /** Contour de la pièce de référence (la grille s'y cale) — absent si la pose est indépendante. */
  anchor?: Pt[];
  rootId: string;
}

/** Réglages réellement appliqués à une pièce : les siens, ou ceux de la pièce dont elle prolonge la pose. */
export function resolveLayout(project: Project, roomId: string): ResolvedLayout | null {
  const own = project.tileLayouts?.[roomId];
  if (!own) return null;
  const rootId = layoutRoot(project.tileLayouts, roomId);
  if (rootId === roomId) return { data: own, rootId };
  const rootData = project.tileLayouts![rootId];
  let anchor: Pt[] | undefined;
  let mine: Pt[] | undefined;
  for (const f of project.floors)
    for (const r of f.rooms) {
      if (r.id === rootId) anchor = roomPtsM(f, r);
      if (r.id === roomId) mine = roomPtsM(f, r);
    }
  if (!anchor || anchor.length < 3) return { data: own, rootId: roomId };
  return { data: { ...rootData, points: mine ?? own.points, linkedTo: own.linkedTo }, anchor, rootId };
}

/** Pièces dont la pose suit (directement ou non) celle de `rootId`. */
export function linkedMembers(layouts: Record<string, TileLayoutData> | undefined, rootId: string): string[] {
  return Object.keys(layouts ?? {}).filter((id) => id !== rootId && layoutRoot(layouts, id) === rootId);
}

/**
 * Tronçons (en m) où l'on passe d'une pièce à l'autre : tout le mur partagé pour un passage, la largeur de la porte
 * pour une porte (au milieu du mur partagé si sa position n'est pas fixée).
 */
export function doorBands(floor: Floor): Pt[][] {
  const sc = floor.planScale || 40;
  const bands: Pt[][] = [];
  for (const w of sharedWalls(floor)) {
    const p0 = { x: w.p0.x / sc, y: w.p0.y / sc };
    const p1 = { x: w.p1.x / sc, y: w.p1.y / sc };
    if (w.passage) {
      bands.push([p0, p1]);
      continue;
    }
    const len = Math.hypot(p1.x - p0.x, p1.y - p0.y) || 1;
    const u = { x: (p1.x - p0.x) / len, y: (p1.y - p0.y) / len };
    for (const [rid, edge] of [[w.roomAId, w.edgeA], [w.roomBId, w.edgeB]] as const) {
      const r = floor.rooms.find((x) => x.id === rid);
      if (!r) continue;
      const pts = roomPtsM(floor, r);
      for (const o of r.openings) {
        if (o.wall !== "cloison" || !["porte", "arche", "passage", "baie"].includes(o.type)) continue;
        if (o.edge !== undefined && o.edge !== edge) continue;
        let c: Pt;
        if (o.edge !== undefined && o.t !== undefined && pts.length > edge) {
          const P = pts[edge];
          const Q = pts[(edge + 1) % pts.length];
          c = { x: P.x + (Q.x - P.x) * o.t, y: P.y + (Q.y - P.y) * o.t };
        } else c = { x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2 };
        bands.push([{ x: c.x - (u.x * o.width) / 2, y: c.y - (u.y * o.width) / 2 }, { x: c.x + (u.x * o.width) / 2, y: c.y + (u.y * o.width) / 2 }]);
      }
    }
  }
  return bands;
}

/**
 * Carreaux de cette pièce déjà comptés dans une autre pièce liée : un carreau commun aux deux pièces (posé des deux
 * côtés d'une porte, ou coupé à la cloison dont la chute sert de l'autre côté) ne s'achète qu'une fois.
 */
export function sharedTileCount(
  project: Project,
  tile: { tileL: number; tileW: number },
  roomId: string,
  stats?: LayoutStats,
): number {
  const rd = resolveLayout(project, roomId);
  if (!rd) return 0;
  const rootId = rd.rootId;
  const members = [rootId, ...linkedMembers(project.tileLayouts, rootId)];
  if (members.length < 2 || !members.includes(roomId)) return 0;
  const idx = members.indexOf(roomId);
  const floorOf = (id: string) => project.floors.find((f) => f.rooms.some((r) => r.id === id));
  const cellsOf = (id: string) => {
    if (id === roomId && stats) return stats.cells;
    const r = resolveLayout(project, id);
    const f = floorOf(id);
    const room = f?.rooms.find((x) => x.id === id);
    return r && f && room ? computeLayout(roomPtsM(f, room), tile, r.data, true, r.anchor).cells : [];
  };
  const owned = new Set<string>();
  for (let i = 0; i < idx; i++) for (const k of tileKeys(cellsOf(members[i]))) owned.add(k);
  let dup = 0;
  for (const c of cellsOf(roomId)) if (c.o && owned.has(`${Math.round(c.o.x * 500)},${Math.round(c.o.y * 500)}`)) dup++;
  return dup;
}
