import jsPDF from "jspdf";
import { deviceMap, resolvePts, NET_INFO } from "./plumbing";
import type { Floor, Project, Room } from "../types";
import { pointsForRoom } from "./geometry";
import { kindInfo, roomAt } from "./elecPlan";
import { ledInfo, ledPts } from "./elecExtra";

/** Une page A4 : la pièce avec son schéma électrique, ses sanitaires et les annotations. */
export function exportRoomPdf(project: Project, floor: Floor, room: Room, mode: "both" | "elec" | "plumb") {
  const elec = mode !== "plumb", plumb = mode !== "elec";
  const pts = pointsForRoom(room, floor.planScale || 40);
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  const minX = Math.min(...xs), minY = Math.min(...ys);
  const k = Math.min(180 / (Math.max(...xs) - minX || 1), 170 / (Math.max(...ys) - minY || 1));
  const X = (x: number) => 15 + (x - minX) * k, Y = (y: number) => 30 + (y - minY) * k;
  const here = (p: { x: number; y: number }) => roomAt(floor, p)?.id === room.id;
  const doc = new jsPDF();
  doc.setFontSize(14).text(`${room.name} — ${floor.name}`, 15, 18);
  doc.setLineWidth(1);
  pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; doc.line(X(p.x), Y(p.y), X(q.x), Y(q.y)); });
  doc.setFontSize(7).setLineWidth(1.5).setDrawColor(245, 158, 11);
  (elec ? floor.ledStrips ?? [] : []).filter((s) => ledInfo(floor, s).room?.id === room.id).forEach((s) => {
    const q = ledPts(s);
    q.slice(1).forEach((b, i) => doc.line(X(q[i].x), Y(q[i].y), X(b.x), Y(b.y)));
    doc.text(`LED ${ledInfo(floor, s).m.toFixed(2)} m`, X((q[0].x + q[1].x) / 2), Y((q[0].y + q[1].y) / 2) - 2);
  });
  doc.setLineWidth(0.2).setDrawColor(0);
  const legend = new Map<string, string>();
  const dot = (x: number, y: number, short: string, color: string) => {
    doc.setFillColor(color).circle(X(x), Y(y), 3, "F");
    doc.setTextColor(255).text(short, X(x), Y(y) + 1, { align: "center" }).setTextColor(0);
  };
  (elec ? floor.elecDevices ?? [] : []).filter(here).forEach((d) => {
    const i = kindInfo(d.kind);
    dot(d.x, d.y, i.short, i.color);
    legend.set(i.short, i.label);
  });
  const map = deviceMap(project.floors);
  (plumb ? project.plumbPlan?.runs ?? [] : []).forEach((r) => {
    const a = map.get(r.fromId), b = map.get(r.toId);
    if (!a || !b) return;
    const q = resolvePts(r, a, b);
    q.slice(1).forEach((p2, i) => {
      const p1 = q[i];
      if (p1.floorId !== floor.id || p2.floorId !== floor.id || !(here(p1) || here(p2) || here({ x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 }))) return;
      doc.setDrawColor(NET_INFO[r.net].color).setLineWidth(0.6).line(X(p1.x), Y(p1.y), X(p2.x), Y(p2.y));
      legend.set(NET_INFO[r.net].short, `tuyau ${NET_INFO[r.net].label} (couleur du tracé)`);
    });
  });
  doc.setDrawColor(0);
  (plumb ? floor.plumbDevices ?? [] : []).filter(here).forEach((d) => {
    const name = d.label || String(d.kind).replace(/_/g, " ");
    dot(d.x, d.y, name.slice(0, 2).toUpperCase(), "#0284c7");
    legend.set(name.slice(0, 2).toUpperCase(), name);
  });
  const lines = [...legend].map(([s, l]) => `${s} : ${l}`);
  (floor.elecNotes ?? []).filter(here).forEach((n, i) => {
    dot(n.x, n.y, `${i + 1}`, "#dc2626");
    lines.push(`Note ${i + 1} : ${n.text}`);
  });
  doc.setFontSize(9).text(doc.splitTextToSize(lines.join("\n"), 180), 15, 212);
  doc.save(`${room.name}.pdf`);
}
