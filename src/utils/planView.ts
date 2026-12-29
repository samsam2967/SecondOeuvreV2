/** Pan, zoom et plein écran communs à tous les plans 2D. En lecture, le plan ne reçoit aucun geste. */
type V = { x: number; y: number; k: number };
const views = new Map<string, V>();
const SEL = "main svg.touch-none";

export function bindPlans(page: string, read: boolean) {
  const view = (i: number) => views.get(`${page}:${i}`) ?? { x: 0, y: 0, k: 1 };
  const list = () => [...document.querySelectorAll<SVGSVGElement>(SEL)];
  const apply = (s: SVGSVGElement, v: V) => {
    views.set(`${page}:${list().indexOf(s)}`, v);
    s.style.transformOrigin = "0 0";
    s.style.transform = `translate(${v.x}px,${v.y}px) scale(${v.k})`;
    s.parentElement!.style.overflow = "hidden";
  };
  const zoom = (s: SVGSVGElement, cx: number, cy: number, f: number) => {
    const v = view(list().indexOf(s)), r = s.getBoundingClientRect();
    const k = Math.min(8, Math.max(0.5, v.k * f)), g = k / v.k;
    apply(s, { k, x: v.x + (cx - r.left) * (1 - g), y: v.y + (cy - r.top) * (1 - g) });
  };
  const pts = new Map<number, PointerEvent>();
  const native = !["vmcplan", "chauffage", "calepinage"].includes(page);
  const handle = (e: Event) => {
    const s = (e.target as Element).closest?.<SVGSVGElement>(SEL);
    if (!s) return;
    if (e.type === "wheel") {
      if (!read && native) return;
      const w = e as WheelEvent;
      w.preventDefault(); w.stopPropagation();
      return zoom(s, w.clientX, w.clientY, w.deltaY < 0 ? 1.15 : 1 / 1.15);
    }
    if (!read) return;
    e.stopPropagation();
    const p = e as PointerEvent;
    if (e.type === "pointerdown") { pts.set(p.pointerId, p); s.setPointerCapture(p.pointerId); }
    else if (e.type === "pointerup" || e.type === "pointercancel") pts.delete(p.pointerId);
    else if (e.type === "pointermove" && pts.has(p.pointerId)) {
      const old = pts.get(p.pointerId)!;
      const other = [...pts.values()].find((x) => x.pointerId !== p.pointerId);
      pts.set(p.pointerId, p);
      if (other) {
        const d = (a: PointerEvent) => Math.hypot(a.clientX - other.clientX, a.clientY - other.clientY) || 1;
        zoom(s, (p.clientX + other.clientX) / 2, (p.clientY + other.clientY) / 2, d(p) / d(old));
      } else {
        const v = view(list().indexOf(s));
        apply(s, { ...v, x: v.x + p.clientX - old.clientX, y: v.y + p.clientY - old.clientY });
      }
    }
  };
  const keys = (e: KeyboardEvent) => {
    if (read && list().length && /Delete|Backspace/.test(e.key) && !(e.target as Element).closest("input,textarea,select")) e.stopPropagation();
  };
  const types = ["pointerdown", "pointermove", "pointerup", "pointercancel", "click", "dblclick", "contextmenu", "wheel"];
  types.forEach((t) => window.addEventListener(t, handle, { capture: true, passive: false }));
  window.addEventListener("keydown", keys, true);
  list().forEach((s, i) => { if (views.has(`${page}:${i}`)) apply(s, view(i)); });
  return {
    reset: () => list().forEach((s) => apply(s, { x: 0, y: 0, k: 1 })),
    off: () => {
      types.forEach((t) => window.removeEventListener(t, handle, true));
      window.removeEventListener("keydown", keys, true);
    },
  };
}
