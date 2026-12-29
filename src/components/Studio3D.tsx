import { Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import * as THREE from "three";
import { Canvas, type ThreeEvent } from "@react-three/fiber";
import { ContactShadows, Environment, OrbitControls } from "@react-three/drei";
import { Bloom, EffectComposer, N8AO, ToneMapping } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import { useStore } from "../store";
import { pointsForRoom } from "../utils/geometry";
import { stairBoxPoly, stairBoxes } from "../utils/stairs";
import { floorElevations } from "../utils/elecPlan";
import { CATALOG } from "../utils/catalogue3d";
import { asset, floorMaterial, furniture, wallMaterial } from "../utils/decor3d";
import { uid } from "../utils/id";
import type { Floor, Room } from "../types";

export interface StudioItem { id: string; model: string; floorId: string; x: number; z: number; rot: number; l: number; p: number; h: number }
const PRESETS: Record<string, { match: RegExp; items: string[] }> = {
  Salon: { match: /salon|séjour|sejour/i, items: ["meuble_tv", "table", "tv", "canape", "tapis", "table_ronde", "fauteuil", "lounge", "bibliotheque", "plante", "tableau", "suspension"] },
  Repas: { match: /salle.manger|salle_manger|repas|séjour|sejour/i, items: ["table", "suspension", "tableau", "plante"] },
  Cuisine: { match: /cuisine/i, items: ["cuisine", "colonne", "ilot", "suspension", "vase"] },
  Chambre: { match: /chambre/i, items: ["lit", "armoire", "chevet", "chevet", "commode", "tapis", "tableau", "miroir", "plante", "suspension"] },
  Bureau: { match: /bureau/i, items: ["bureau", "chaise", "bibliotheque", "tableau", "plante", "suspension"] },
  "Salle d’eau": { match: /sdb|sde|bain|douche/i, items: ["douche", "vasque", "baignoire", "seche", "suspension"] },
  WC: { match: /\bwc\b|toilette/i, items: ["wc", "tableau", "suspension"] },
  Buanderie: { match: /cellier|buanderie|garage/i, items: ["lavelinge", "rangement", "rangement", "suspension"] },
  Entrée: { match: /entrée|entree|couloir|dégagement|degagement|palier/i, items: ["console", "miroir", "banc", "patere", "plante", "suspension"] },
};
const GENERIC = ["console", "tableau", "plante", "suspension"];

const metres = (f: Floor, r: Room) => {
  const s = f.planScale || 40;
  return pointsForRoom(r, s).map((p) => ({ x: p.x / s + (f.offsetX ?? 0), z: p.y / s + (f.offsetY ?? 0) }));
};
type P = { x: number; z: number };
const inside = (p: P, poly: P[]) => poly.reduce((c, a, i) => { const b = poly[(i + 1) % poly.length]; return (a.z > p.z) !== (b.z > p.z) && p.x < ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z) + a.x ? !c : c; }, false);
const box = (i: StudioItem) => {
  const a = (i.rot * Math.PI) / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
  return { x: (c * i.l + s * i.p) / 200, z: (s * i.l + c * i.p) / 200 };
};

/** Parois d'une pièce, percées par ses ouvertures. */
function Walls({ f, r, mat, tile }: { f: Floor; r: Room; mat: THREE.Material; tile: THREE.Material }) {
  const pts = metres(f, r), H = r.height || f.height || 2.5;
  const area = pts.reduce((s, a, i) => { const b = pts[(i + 1) % pts.length]; return s + a.x * b.z - b.x * a.z; }, 0);
  const inward = area > 0 ? 0.02 : -0.02;
  const th = r.tileWalls ? Math.min(H, r.tileWallHeight > 10 ? r.tileWallHeight / 100 : r.tileWallHeight || H) : 0;
  const uv = (w: number, h: number, y: number) => (g: THREE.BoxGeometry) => {
    const a = g.attributes.uv, pos = g.attributes.position;
    for (let k = 0; k < a.count; k++) a.setXY(k, pos.getX(k) + w / 2, pos.getY(k) + y + h / 2);
    a.needsUpdate = true;
  };
  return (<>{pts.map((a, i) => {
    const b = pts[(i + 1) % pts.length], len = Math.hypot(b.x - a.x, b.z - a.z);
    const holes = r.openings.filter((o) => o.wall !== "plafond").map((o, n) => ({ ...o, edge: o.edge ?? n % pts.length })).filter((o) => o.edge === i).map((o) => {
      const sill = o.sill ?? (o.type === "fenetre" ? 1 : 0), c = (o.t ?? 0.5) * len;
      return { u0: Math.max(0, c - o.width / 2), u1: Math.min(len, c + o.width / 2), y0: sill, y1: Math.min(H, sill + o.height), glass: o.type !== "porte" };
    }).sort((x, y) => x.u0 - y.u0);
    const slab = (u0: number, u1: number, y0: number, y1: number, key: string, glass: boolean, m: THREE.Material) => u1 - u0 > 0.01 && y1 - y0 > 0.01 && (
      <mesh key={key} castShadow={!glass} receiveShadow position={[(u0 + u1) / 2, (y0 + y1) / 2, 0]}>
        <boxGeometry key={`${u1 - u0}-${y1 - y0}`} args={[u1 - u0, y1 - y0, glass ? 0.012 : 0.038]} onUpdate={uv(u1 - u0, y1 - y0, y0)} />
        {glass ? <meshPhysicalMaterial color="#bfe3f0" transparent opacity={0.25} roughness={0.05} /> : <primitive object={m} attach="material" />}
      </mesh>
    );
    const part = (u0: number, u1: number, y0: number, y1: number, key: string, glass = false) =>
      glass ? slab(u0, u1, y0, y1, key, true, mat) : [slab(u0, u1, y0, Math.min(y1, th), `${key}a`, false, tile), slab(u0, u1, Math.max(y0, th), y1, `${key}b`, false, mat)];
    let u = 0;
    const out: ReactNode[] = [];
    holes.forEach((h, k) => { out.push(part(u, h.u0, 0, H, `w${k}`), part(h.u0, h.u1, 0, h.y0, `b${k}`), part(h.u0, h.u1, h.y1, H, `t${k}`), h.glass && part(h.u0, h.u1, h.y0, h.y1, `g${k}`, true)); u = h.u1; });
    out.push(part(u, len, 0, H, "end"));
    return <group key={i} position={[a.x, 0, a.z]} rotation={[0, -Math.atan2(b.z - a.z, b.x - a.x), 0]}><group position-z={inward}>{out}</group></group>;
  })}</>);
}
function Piece({ i }: { i: StudioItem }) {
  const object = useMemo(() => furniture(i.model, i.l / 100, i.h / 100, i.p / 100, () => {}), [i.model, i.l, i.h, i.p]);
  return <primitive object={object} />;
}
export function Studio3D() {
  const { project, setSettings, updateRoom } = useStore();
  const floors = [...project.floors].sort((a, b) => a.level - b.level);
  const [level, setLevel] = useState(floors[0]?.id ?? "both");
  const [gap, setGap] = useState(0);
  const [ceil, setCeil] = useState(0);
  const [hour, setHour] = useState(14);
  const [nice, setNice] = useState(() => window.innerWidth >= 1024);
  const [sel, setSel] = useState<string | null>(null);
  const [drag, setDrag] = useState<StudioItem | null>(null);
  const [roomId, setRoomId] = useState("");
  const gl = useRef<{ gl: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.Camera } | null>(null);
  const items: StudioItem[] = project.settings.studio ?? [];
  const shown = items.map((i) => (drag?.id === i.id ? drag : i));
  const save = (next: StudioItem[]) => setSettings((st) => ({ ...st, studio: next }));
  const patch = (p: Partial<StudioItem>) => save(items.map((i) => (i.id === sel ? { ...i, ...p } : i)));
  const active = floors.find((f) => f.id === level) ?? floors[0];
  const elev = floorElevations(project.floors, project.settings.elec.slabM ?? 0.3);
  const yOf = (f: Floor) => (level === "both" ? (elev.get(f.id) ?? 0) + floors.indexOf(f) * gap : 0);
  const visible = level === "both" ? floors : floors.filter((f) => f.id === level);
  const current = items.find((i) => i.id === sel);
  const locked = () => document.documentElement.classList.contains("plan-locked");
  const all = active ? active.rooms.flatMap((r) => metres(active, r)) : [];
  const cx = all.length ? (Math.min(...all.map((p) => p.x)) + Math.max(...all.map((p) => p.x))) / 2 : 0;
  const cz = all.length ? (Math.min(...all.map((p) => p.z)) + Math.max(...all.map((p) => p.z))) / 2 : 0;

  const kindOf = (i: StudioItem) => CATALOG.find((c) => c.id === i.model)?.kind ?? "f";
  const tucked = (a: StudioItem, b: StudioItem) => [a.model, b.model].some((m) => /chaise|tabouret/.test(m)) && [a.model, b.model].some((m) => /^table$|bureau|ilot/.test(m));
  const clash = (i: StudioItem) => {
    const f = floors.find((x) => x.id === i.floorId), a = box(i);
    const fits = f?.rooms.some((r) => { const poly = metres(f, r); return [-1, 1].every((x) => [-1, 1].every((z) => inside({ x: i.x + x * (a.x - 0.02), z: i.z + z * (a.z - 0.02) }, poly))); });
    const k = kindOf(i);
    if (k === "r" || k === "p" || k === "m") return false;
    return !fits || shown.some((o) => o.id !== i.id && o.floorId === i.floorId && !"rpm".includes(kindOf(o)) && !tucked(i, o) && Math.abs(o.x - i.x) < a.x + box(o).x - 0.02 && Math.abs(o.z - i.z) < a.z + box(o).z - 0.02);
  };
  const create = (model: string, f: Floor, x: number, z: number, rot = 0): StudioItem => { const m = CATALOG.find((c) => c.id === model)!; return { id: uid(), model, floorId: f.id, x, z, rot, l: m.l, p: m.p, h: m.h }; };
  const add = (model: string) => { if (!active) return; const it = create(model, active, cx, cz); if (level === "both") setLevel(active.id); save([...items, it]); setSel(it.id); };
  const fill = (f: Floor, r: Room, list: string[]) => {
    const poly = metres(f, r), xs = poly.map((p) => p.x), zs = poly.map((p) => p.z);
    const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
    const doors = r.openings.filter((o) => o.wall !== "plafond" && o.type !== "fenetre").map((o, n) => {
      const e = o.edge ?? n % poly.length, a = poly[e % poly.length], b = poly[(e + 1) % poly.length], t = o.t ?? 0.5;
      return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, r: o.width / 2 + 0.25 };
    });
    const placed: StudioItem[] = [];
    const free = (i: StudioItem) => {
      const a = box(i), k = kindOf(i);
      if (![-1, 1].every((x) => [-1, 1].every((z) => inside({ x: i.x + x * a.x, z: i.z + z * a.z }, poly)))) return false;
      if (k === "r" || k === "p") return true;
      if (doors.some((d) => Math.abs(d.x - i.x) < a.x + d.r && Math.abs(d.z - i.z) < a.z + d.r)) return false;
      return placed.every((o) => (kindOf(o) === "m") !== (k === "m") || "rp".includes(kindOf(o)) || Math.abs(o.x - i.x) >= a.x + box(o).x || Math.abs(o.z - i.z) >= a.z + box(o).z);
    };
    const mid = { x: (x0 + x1) / 2, z: (z0 + z1) / 2 };
    list.forEach((id) => {
      const m = CATALOG.find((c) => c.id === id)!;
      const tv = id === "tv" ? placed.find((o) => o.model === "meuble_tv") : undefined;
      if (tv) return void placed.push({ ...create(id, f, tv.x, tv.z, tv.rot), x: tv.x - (tv.rot === 90 ? -0.2 : tv.rot === 270 ? 0.2 : 0), z: tv.z - (tv.rot === 0 ? 0.2 : tv.rot === 180 ? -0.2 : 0) });
      for (const rot of [0, 90, 180, 270]) {
        const probe = create(id, f, 0, 0, rot), a = box(probe);
        if (m.kind === "p") probe.h = Math.round((r.height || f.height || 2.5) * 100);
        const X = [x0 + a.x + 0.05, x1 - a.x - 0.05], Z = [z0 + a.z + 0.05, z1 - a.z - 0.05];
        if (X[0] > X[1] || Z[0] > Z[1]) continue;
        const spots = [];
        if ("crp".includes(m.kind)) for (let dx = 0; dx <= 10; dx++) for (let dz = 0; dz <= 10; dz++) spots.push({ x: X[0] + ((X[1] - X[0]) * dx) / 10, z: Z[0] + ((Z[1] - Z[0]) * dz) / 10 });
        else for (let k = 0; k <= 20; k++) {
          const along = (v: number[]) => v[0] + ((v[1] - v[0]) * ((k + 10) % 21)) / 20;
          spots.push(rot === 0 ? { x: along(X), z: Z[0] } : rot === 180 ? { x: along(X), z: Z[1] } : rot === 90 ? { x: X[1], z: along(Z) } : { x: X[0], z: along(Z) });
        }
        if ("crp".includes(m.kind)) spots.sort((p, q) => Math.hypot(p.x - mid.x, p.z - mid.z) - Math.hypot(q.x - mid.x, q.z - mid.z));
        // la table se met vers un bout de la pièce, avec la place des chaises autour
        const screen = placed.find((o) => o.model === "meuble_tv");
        const far = (p: { x: number; z: number }) => (screen ? Math.hypot(p.x - screen.x, p.z - screen.z) : p.x + p.z);
        if (id === "table") spots.sort((p, q) => far(q) - far(p));
        const spot = spots.find((pos) => free(id === "table" ? { ...probe, ...pos, l: probe.l + 20, p: probe.p + 90 } : { ...probe, ...pos }));
        if (!spot) continue;
        const it = { ...probe, ...spot };
        placed.push(it);
        if (id === "table") [[-0.45, -0.55, 0], [0.45, -0.55, 0], [-0.45, 0.55, 180], [0.45, 0.55, 180]].forEach(([dx, dz, turn]) => {
          const c = create("chaise", f, 0, 0, (rot + turn) % 360), t = (rot * Math.PI) / 180;
          const chair = { ...c, x: it.x + Math.cos(t) * dx - Math.sin(t) * dz, z: it.z + Math.sin(t) * dx + Math.cos(t) * dz };
          if (inside(chair, poly)) placed.push(chair);
        });
        return;
      }
    });
    return placed;
  };
  const furnish = (name: string) => {
    const f = active, preset = PRESETS[name];
    const r = f?.rooms.find((x) => x.id === roomId) ?? f?.rooms.find((x) => preset.match.test(`${x.type} ${x.name}`));
    if (!f || !r) return window.alert("Choisissez d’abord une pièce.");
    save([...items.filter((i) => i.floorId !== f.id || !inside(i, metres(f, r))), ...fill(f, r, preset.items)]);
  };
  const furnishAll = () => {
    if (items.length && !window.confirm("Remplacer tous les meubles de la maison ?")) return;
    save(floors.flatMap((f) => f.rooms.flatMap((r) => fill(f, r, (() => { const hasDining = floors.some((x) => x.rooms.some((y) => /salle.manger|repas/i.test(`${y.type} ${y.name}`))); const found = Object.values(PRESETS).filter((p) => p.match.test(`${r.type} ${r.name}`)).flatMap((p) => p.items).filter((x) => !(x === "table" && hasDining && !/manger|repas/i.test(`${r.type} ${r.name}`))); return found.length ? [...new Set(found.filter((x) => !/chevet|rangement/.test(x))), ...found.filter((x) => /chevet|rangement/.test(x))] : GENERIC; })()))));
  };

  /** Sol et peinture : enregistrés sur les pièces, donc repris par les calculs et les autres vues. */
  const targets = active ? active.rooms.filter((r) => !roomId || r.id === roomId) : [];
  const update = (patch: Partial<Room>) => active && targets.forEach((r) => updateRoom(active.id, r.id, patch));
  const chooseFloor = (v: string) => update(v === "parquet" || v === "resine" ? { tileFloor: false, solType: v } : { tileFloor: true, solType: "carrelage", tileSolId: v });
  const room = active?.rooms.find((r) => r.id === roomId);
  const floorNow = !room ? "" : room.tileFloor ? (room.tileSolId ?? "") : room.solType;
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!sel || locked() || (e.target as Element)?.closest?.("input,select")) return;
      if (e.key === "Delete" || e.key === "Backspace") { save(items.filter((i) => i.id !== sel)); setSel(null); }
      if (e.key === "Escape") setSel(null);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  const move = (e: ThreeEvent<PointerEvent>) => {
    if (!drag) return;
    const t = e.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -yOf(floors.find((f) => f.id === drag.floorId)!)), new THREE.Vector3());
    if (t) setDrag({ ...drag, x: Math.round(t.x * 20) / 20, z: Math.round(t.z * 20) / 20 });
  };
  const drop = () => { if (drag) save(items.map((i) => (i.id === drag.id ? drag : i))); setDrag(null); };
  const capture = () => {
    const s = gl.current;
    if (!s) return;
    const ratio = s.gl.getPixelRatio();
    s.gl.setPixelRatio(3); s.gl.render(s.scene, s.camera);
    const a = document.createElement("a");
    a.href = s.gl.domElement.toDataURL("image/png"); a.download = "studio-3d.png"; a.click();
    s.gl.setPixelRatio(ratio);
  };
  const exportJson = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(items, null, 2)], { type: "application/json" })); a.download = "amenagement.json"; a.click(); };

  const btn = "rounded-full border border-rule px-3 py-1.5 text-sm font-semibold", inp = "rounded-lg border border-rule px-2 py-1 text-sm";
  const sun = ((hour - 6) / 14) * Math.PI;
  return (
    <div>
      <h1 className="font-display mb-3 text-3xl font-bold">Studio 3D</h1>
      <div data-toolbar className="mb-2 flex flex-wrap items-center gap-2">
        {[...floors.map((f) => [f.id, f.name]), ["both", "Les deux"]].map(([id, n]) => (<button key={id} className={`${btn} ${level === id ? "bg-ink text-paper" : ""}`} onClick={() => { setLevel(id); setSel(null); }}>{n}</button>))}
        {level === "both" && <label className="text-xs">Éclaté <input type="range" min={0} max={5} step={0.1} value={gap} onChange={(e) => setGap(+e.target.value)} /></label>}
        <label className="text-xs">Plafond <input type="range" min={0} max={1} step={0.1} value={ceil} onChange={(e) => setCeil(+e.target.value)} /></label>
        <label className="text-xs">Heure {hour} h <input type="range" min={7} max={19} value={hour} onChange={(e) => setHour(+e.target.value)} /></label>
        <select className={inp} aria-label="Sol" value={floorNow} onChange={(e) => chooseFloor(e.target.value)}>
          <option value="">Sol : d’après chaque pièce</option>
          <option value="parquet">Parquet</option><option value="resine">Béton / résine</option>
          {(project.settings.carrelage.tiles ?? []).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
        <select className={inp} aria-label="Peinture" value={room?.paintWallId ?? ""} onChange={(e) => update({ paintWallId: e.target.value, paintWalls: true })}>
          <option value="">Peinture : d’après chaque pièce</option>
          {(project.settings.peinture.paints ?? []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <button className={btn} onClick={() => setNice(!nice)}>Qualité : {nice ? "Réaliste" : "Rapide"}</button>
        <button className={btn} onClick={capture}>Capture HD</button>
        <button className={btn} onClick={exportJson}>Exporter JSON</button>
        <select className={inp} value="" onChange={(e) => add(e.target.value)}><option value="">+ Ajouter un meuble</option>{CATALOG.map((m) => <option key={m.id} value={m.id}>{m.cat} — {m.name}</option>)}</select>
        <select className={inp} aria-label="Pièce à meubler" value={roomId} onChange={(e) => setRoomId(e.target.value)}><option value="">Pièce : toutes (sol et peinture)</option>{active?.rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select>
        <select className={inp} value="" onChange={(e) => furnish(e.target.value)}><option value="">✨ Idées déco (remplace les meubles de la pièce)</option>{Object.keys(PRESETS).map((k) => <option key={k}>{k}</option>)}</select>
        <button className={btn} onClick={furnishAll}>Meubler toute la maison</button>
      </div>
      {current && (
        <div data-toolbar className="paper-card mb-2 flex flex-wrap items-center gap-2 rounded-xl p-2 text-xs">
          <strong>{CATALOG.find((m) => m.id === current.model)?.name}</strong>
          {(["l", "p", "h"] as const).map((k) => (<label key={k}>{k.toUpperCase()} <input type="number" min={5} className={`${inp} w-20`} value={current[k]} onChange={(e) => patch({ [k]: Math.max(5, +e.target.value) })} /></label>))}
          <button className={btn} onClick={() => patch({ rot: (current.rot + 45) % 360 })}>⟳ Pivoter</button>
          <button className={btn} onClick={() => { save(items.filter((i) => i.id !== sel)); setSel(null); }}>Supprimer</button>
          <span>Dégagement conseillé : {CATALOG.find((m) => m.id === current.model)?.clear} cm</span>
        </div>
      )}
      <div className="h-[70vh] overflow-hidden rounded-2xl border border-rule bg-[#e9e6de]">
        <Canvas key={`${level}-${nice}`} shadows dpr={nice ? [1, 2] : 1} gl={{ preserveDrawingBuffer: true }} camera={{ position: [cx + 7, 10, cz + 9], fov: 45 }} onCreated={(s) => { gl.current = s; }} onPointerUp={drop}>
          <color attach="background" args={["#e9e6de"]} />
          <ambientLight intensity={0.1} />
          <directionalLight castShadow position={[cx + Math.cos(sun) * 12, 3 + Math.sin(sun) * 12, cz + 6]} intensity={1.8} color={hour < 9 || hour > 17 ? "#ffb77a" : "#fff6e8"} shadow-mapSize={nice ? [2048, 2048] : [1024, 1024]} shadow-camera-left={-15} shadow-camera-right={15} shadow-camera-top={15} shadow-camera-bottom={-15} shadow-bias={-0.0004} />
          <Suspense fallback={null}><Environment files={asset("textures/ambiance.hdr")} environmentIntensity={hour > 17 || hour < 9 ? 0.35 : 0.55} /></Suspense>
          {visible.map((f) => (
            <group key={f.id} position-y={yOf(f)}>
              {f.rooms.map((r) => {
                const poly = metres(f, r), shape = new THREE.Shape(poly.map((p) => new THREE.Vector2(p.x, p.z)));
                return (
                  <group key={r.id}>
                    <mesh receiveShadow rotation-x={Math.PI / 2} onPointerMove={move} onClick={() => setSel(null)}><shapeGeometry args={[shape]} /><primitive object={floorMaterial(project, r)} attach="material" /></mesh>
                    {ceil > 0 && <mesh rotation-x={Math.PI / 2} position-y={r.height || f.height} raycast={() => null}><shapeGeometry args={[shape]} /><meshStandardMaterial color="#ffffff" transparent opacity={ceil} side={THREE.DoubleSide} /></mesh>}
                    <Walls f={f} r={r} mat={wallMaterial(project.settings, r)} tile={floorMaterial(project, r, "mur")} />
                  </group>
                );
              })}
              {(f.stairs ?? []).flatMap((s) => stairBoxes(s).map((b, k) => {
                const sc = f.planScale || 40;
                const shape = new THREE.Shape(stairBoxPoly(s, sc, b).map((p) => new THREE.Vector2(p.x / sc + (f.offsetX ?? 0), p.y / sc + (f.offsetY ?? 0))));
                return <mesh key={`${s.id}${k}`} castShadow receiveShadow rotation-x={Math.PI / 2} position-y={b.z + s.rise / s.steps}><extrudeGeometry args={[shape, { depth: 0.05, bevelEnabled: false }]} /><meshStandardMaterial color={s.color} side={THREE.DoubleSide} /></mesh>;
              }))}
              {shown.filter((i) => i.floorId === f.id).map((i) => {
                const m = CATALOG.find((c) => c.id === i.model);
                if (!m) return null;
                const a = box(i), bad = clash(i), editable = level !== "both";
                return (
                  <group key={i.id}>
                    <group position={[i.x, 0, i.z]} rotation-y={(-i.rot * Math.PI) / 180} onClick={(e) => { e.stopPropagation(); if (!locked() && editable) setSel(i.id); }} onPointerDown={(e) => { if (locked() || !editable) return; e.stopPropagation(); setSel(i.id); setDrag(i); }} onPointerMove={move}>
                      <Piece i={i} />
                    </group>
                    {(bad || sel === i.id) && <mesh position={[i.x, 0.012, i.z]} rotation-x={-Math.PI / 2} raycast={() => null}><planeGeometry args={[a.x * 2 + 0.12, a.z * 2 + 0.12]} /><meshBasicMaterial color={bad ? "#dc2626" : "#f59e0b"} transparent opacity={0.45} /></mesh>}
                  </group>
                );
              })}
            </group>
          ))}
          {nice && <ContactShadows position={[cx, 0.006, cz]} opacity={0.35} scale={30} blur={2.2} far={3} />}
          <OrbitControls makeDefault enabled={!drag} target={[cx, level === "both" ? 2 : 0.5, cz]} />
          {nice && <EffectComposer><N8AO aoRadius={0.6} intensity={2} /><Bloom mipmapBlur intensity={0.35} luminanceThreshold={1} /><ToneMapping mode={ToneMappingMode.ACES_FILMIC} /></EffectComposer>}
        </Canvas>
      </div>
      <p data-legend className="mt-2 text-xs text-stone-500">Rouge = chevauchement ou hors pièce · orange = sélection. En mode Édition : toucher un meuble puis le glisser (grille de 5 cm). Les meubles se modifient niveau par niveau.</p>
    </div>
  );
}
