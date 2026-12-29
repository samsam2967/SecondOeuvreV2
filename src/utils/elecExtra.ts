import type { Floor, Project, Room } from "../types";
import { roomAt } from "./elecPlan";

export interface LedStrip { id: string; pts?: { x: number; y: number }[]; x1?: number; y1?: number; x2?: number; y2?: number }
export const ledPts = (s: LedStrip) => s.pts ?? [{ x: s.x1!, y: s.y1! }, { x: s.x2!, y: s.y2! }];
export interface ElecNote { id: string; x: number; y: number; text: string }

export const isHumid = (r?: Room) => !!r && /sdb|bain|douche|wc|buanderie/i.test(`${r.type} ${r.name}`);

export const ledInfo = (f: Floor, s: LedStrip) => {
  const p = ledPts(s);
  const room = roomAt(f, { x: (p[0].x + p[1].x) / 2, y: (p[0].y + p[1].y) / 2 });
  const px = p.slice(1).reduce((t, b, i) => t + Math.hypot(b.x - p[i].x, b.y - p[i].y), 0);
  return { room, m: px / (f.planScale || 40), angles: p.length - 2, humid: isHumid(room) };
};

/** Une lumière est commandée si son câblage rejoint un interrupteur ; sans câble, la pièce doit en avoir un. */
export function lightsWithoutSwitch(project: Project): string[] {
  const devs = new Map(project.floors.flatMap((f) => (f.elecDevices ?? []).map((d) => [d.id, d] as const)));
  const isSwitch = (id: string) => /inter|va_et_vient|poussoir/.test(devs.get(id)?.kind ?? "");
  const nets: Set<string>[] = [];
  for (const r of project.elecRuns ?? []) {
    const ids = new Set(r.points.flatMap((p) => (p.deviceId ? [p.deviceId] : [])));
    for (let i = nets.length - 1; i >= 0; i--)
      if ([...nets[i]].some((x) => ids.has(x))) { nets[i].forEach((x) => ids.add(x)); nets.splice(i, 1); }
    nets.push(ids);
  }
  const out: string[] = [];
  for (const f of project.floors) {
    const switched = new Set((f.elecDevices ?? []).filter((d) => isSwitch(d.id)).map((d) => roomAt(f, d)?.id));
    for (const d of f.elecDevices ?? []) {
      if (d.kind !== "dcl" && d.kind !== "spot") continue;
      const room = roomAt(f, d);
      const net = nets.find((n) => n.has(d.id));
      if (net ? ![...net].some(isSwitch) : !switched.has(room?.id))
        out.push(`${d.kind === "spot" ? "Spot" : "Point lumineux"} — ${room?.name ?? f.name}${net ? " (câblé sans interrupteur)" : ""}`);
    }
    for (const s of f.ledStrips ?? []) {
      const { room, m } = ledInfo(f, s);
      if (!switched.has(room?.id)) out.push(`Réglette LED ${m.toFixed(2)} m — ${room?.name ?? f.name}`);
    }
  }
  return out;
}

/** Si des éléments sont posés sur le schéma dans la pièce, ils remplacent les quantités théoriques. */
export function withPlanElec(room: Room, floors: Floor[]): Room {
  const f = floors.find((x) => x.id === room.floorId);
  const d = (f?.elecDevices ?? []).filter((x) => roomAt(f!, x)?.id === room.id && x.kind !== "tableau");
  if (!d.length) return room;
  const n = (k: string) => d.filter((x) => x.kind === k).length;
  return {
    ...room,
    elec: {
      ...room.elec,
      override: true,
      fromPlan: true,
      prises: n("prise") + 2 * n("prise_double") + 3 * n("prise_triple"),
      prisesDoubles: n("prise_double"),
      prisesTriples: n("prise_triple"),
      interrupteurs: n("inter") + 2 * n("inter_double"),
      intersDoubles: n("inter_double"),
      vaEtVient: n("va_et_vient"),
      poussoirs: n("poussoir"),
      dcl: n("dcl"),
      spots: n("spot"),
      rj45: n("rj45"),
      tv: n("tv"),
      boitesDerivation: n("derivation"),
    },
  };
}
