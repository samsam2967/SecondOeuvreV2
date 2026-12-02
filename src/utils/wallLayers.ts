import type { Floor, Pt, Room } from "../types";
import { pointsForRoom } from "./geometry";
import { roomEdges } from "./surfaces";

/** Épaisseur d'une plaque de plâtre BA13 (m). */
export const PLACO_T = 0.013;

/**
 * Géométrie des couches d'un mur, en pixels du plan : chaque couche est une bande décalée de d vers l'extérieur
 * de la paroi de la pièce, jointe en onglet aux murs extérieurs voisins. Le même calcul sert au dessin du plan
 * et au chiffrage, pour que ce qui est dessiné soit exactement ce qui est compté.
 */
function inPoly(p: Pt, poly: Pt[]) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) c = !c;
  }
  return c;
}

export function wallGeometry(room: Room, scale: number, others: Room[] = []) {
  const pts = pointsForRoom(room, scale);
  const n = pts.length;
  const info = roomEdges(room, scale);
  const sgn = pts.reduce((a, p, i) => a + p.x * pts[(i + 1) % n].y - pts[(i + 1) % n].x * p.y, 0) >= 0 ? 1 : -1;
  const U = pts.map((a, i) => {
    const b = pts[(i + 1) % n];
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const ux = (b.x - a.x) / l;
    const uy = (b.y - a.y) / l;
    return { ux, uy, nx: sgn > 0 ? uy : -uy, ny: sgn > 0 ? -ux : ux, len: l };
  });
  const layered = (i: number) => !!info[i]?.exterior && U[i].len > 1e-6;
  /**
   * Mur extérieur d'une AUTRE pièce qui arrive exactement sur ce sommet (maison faite de plusieurs pièces) :
   * ses couches doivent se rejoindre en onglet avec les nôtres, sinon le coin reste ouvert.
   */
  const otherAt = (v: Pt) => {
    for (const r2 of others) {
      if (r2.id === room.id) continue;
      const p2 = pointsForRoom(r2, scale);
      const n2 = p2.length;
      if (n2 < 3) continue;
      const info2 = roomEdges(r2, scale);
      const sg2 = p2.reduce((a, p, i) => a + p.x * p2[(i + 1) % n2].y - p2[(i + 1) % n2].x * p.y, 0) >= 0 ? 1 : -1;
      for (let k = 0; k < n2; k++) {
        if (!info2[k]?.exterior) continue;
        const a2 = p2[k];
        const b2 = p2[(k + 1) % n2];
        if (Math.hypot(a2.x - v.x, a2.y - v.y) > 1.5 && Math.hypot(b2.x - v.x, b2.y - v.y) > 1.5) continue;
        const l2 = Math.hypot(b2.x - a2.x, b2.y - a2.y);
        if (l2 < 1e-6) continue;
        const ux = (b2.x - a2.x) / l2;
        const uy = (b2.y - a2.y) / l2;
        const nx = sg2 > 0 ? uy : -uy;
        const ny = sg2 > 0 ? -ux : ux;
        // paroi en réalité mitoyenne à ce sommet (une pièce voisine est juste derrière) : ce n'est pas un coin de façade
        const away = Math.hypot(a2.x - v.x, a2.y - v.y) <= 1.5 ? 1 : -1;
        const probe = { x: v.x + away * ux * 6 - nx * -2, y: v.y + away * uy * 6 - ny * -2 };
        const covered = [room, ...others].some((r3) => r3.id !== r2.id && inPoly(probe, pointsForRoom(r3, scale)));
        if (covered) continue;
        return { ux, uy, nx, ny };
      }
    }
    return null;
  };
  /** Coin décalé de d vers l'extérieur, au début (atEnd = false) ou à la fin de la paroi i. */
  const corner = (i: number, atEnd: boolean, d: number): Pt => {
    const v = atEnd ? pts[(i + 1) % n] : pts[i];
    const cur = U[i];
    const base = { x: v.x + cur.nx * d, y: v.y + cur.ny * d };
    const j = atEnd ? (i + 1) % n : (i + n - 1) % n;
    if (d <= 0) return base;
    const o = layered(j) ? U[j] : otherAt(v);
    if (!o) return base;
    const det = cur.ux * o.uy - cur.uy * o.ux;
    if (Math.abs(det) < 1e-6) return base;
    const q = { x: v.x + o.nx * d, y: v.y + o.ny * d };
    const t = ((q.x - base.x) * o.uy - (q.y - base.y) * o.ux) / det;
    const m = { x: base.x + cur.ux * t, y: base.y + cur.uy * t };
    return Math.hypot(m.x - base.x, m.y - base.y) > Math.max(d, 1) * 4 ? base : m;
  };
  /** Longueur (m) de la couche située à la distance d de la face intérieure, pour la paroi i. */
  const lenM = (i: number, d: number) => {
    const a = corner(i, false, d * scale);
    const b = corner(i, true, d * scale);
    return Math.hypot(b.x - a.x, b.y - a.y) / scale;
  };
  return { pts, info, U, layered, corner, lenM };
}

export interface RoomLayerAreas {
  /** Isolant des murs extérieurs (m²), mesuré au milieu de l'épaisseur, ouvertures déduites. */
  isoM2: number;
  /** Pare-vapeur (m²), posé côté chaud de l'isolant. */
  vaporM2: number;
  /** Plaque côté extérieur des murs sans brique (m²). */
  outerM2: number;
  /** Longueur des murs extérieurs isolés à la face intérieure (m). */
  extFaceLen: number;
}

/** Surfaces couche par couche des murs extérieurs d'une pièce, avec les angles traités comme sur le plan. */
/** Pièces du même étage : leurs façades se rejoignent en onglet avec celles de cette pièce. */
export const siblingRooms = (floors: Floor[], room: Room): Room[] => floors.find((f) => f.id === room.floorId)?.rooms ?? [];

export function roomLayerAreas(room: Room, scale: number, tIsoM: number, others: Room[] = []): RoomLayerAreas {
  const g = wallGeometry(room, scale, others);
  let isoLen = 0;
  let vaporLen = 0;
  let outerLen = 0;
  let outerLenAreaFix = 0;
  void outerLenAreaFix;
  let extFaceLen = 0;
  let outerOpen = 0;
  const extOpenAll = room.openings.filter((o) => o.wall === "exterieur").reduce((a, o) => a + o.width * o.height, 0);
  g.info.forEach((e, i) => {
    if (!e.exterior || e.passage) return;
    extFaceLen += e.lengthM;
    const d0 = PLACO_T;
    const d1 = d0 + tIsoM;
    const h = e.heightM || room.height || 2.5; // plus bas sous une pente de toit
    isoLen += ((g.lenM(i, d0) + g.lenM(i, d1)) / 2) * h;
    vaporLen += g.lenM(i, d0) * h;
    if (room.wallStruct?.[String(i)] === "ossature") {
      outerLen += ((g.lenM(i, d1) + g.lenM(i, d1 + PLACO_T)) / 2) * h;
      outerOpen += room.openings.filter((o) => o.edge === i && o.wall === "exterieur").reduce((a, o) => a + o.width * o.height, 0);
    }
  });
  return {
    isoM2: Math.max(0, isoLen - extOpenAll),
    vaporM2: Math.max(0, vaporLen - extOpenAll),
    outerM2: Math.max(0, outerLen - outerOpen),
    extFaceLen,
  };
}
