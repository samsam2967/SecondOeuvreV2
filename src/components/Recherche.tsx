import { useState } from "react";
import { useStore } from "../store";
import { GLOSSARY } from "../data/glossary";
import { NORMS } from "../data/norms";
import type { PageId } from "../types";

type Hit = { type: string; title: string; detail: string; page: PageId; find?: string };
const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function Recherche({ pages }: { pages: { id: PageId; label: string }[] }) {
  const { project, calc, setPage } = useStore();
  const [q, setQ] = useState("");
  const index: Hit[] = [
    ...pages.map((p) => ({ type: "Page", title: p.label, detail: "", page: p.id })),
    ...project.floors.flatMap((f) => [
      ...f.rooms.map((r) => ({ type: "Pièce", title: r.name, detail: f.name, page: "recap" as PageId })),
      ...(f.elecNotes ?? []).map((n) => ({ type: "Annotation", title: n.text, detail: f.name, page: "planelec" as PageId })),
    ]),
    ...calc.items.map((i) => ({ type: "Matériel", title: i.name, detail: `${i.category} · ${i.quantity} ${i.unit}`, page: "courses" as PageId, find: i.name })),
    ...NORMS.map((n) => ({ type: "Norme", title: n.title, detail: n.code, page: "normes" as PageId, find: n.title })),
    ...GLOSSARY.map((g) => ({ type: "Définition", title: g.term, detail: g.def, page: "recherche" as PageId })),
  ];
  const words = plain(q).split(/\s+/).filter(Boolean);
  const hits = words.length ? index.filter((h) => words.every((w) => plain(`${h.title} ${h.detail}`).includes(w))).slice(0, 60) : [];

  const open = (h: Hit) => {
    if (h.page === "recherche") return;
    setPage(h.page);
    const find = h.find;
    if (!find) return;
    // Ouvre le bloc qui contient le résultat et s'y rend.
    setTimeout(() => {
      const el = [...document.querySelectorAll<HTMLElement>("main td, main div, main h2, main h3")].find((x) => x.children.length < 4 && x.textContent?.includes(find));
      el?.closest("[data-fold]")?.removeAttribute("data-closed");
      el?.scrollIntoView({ block: "center" });
      el?.animate([{ background: "#fde68a" }, { background: "transparent" }], 2500);
    }, 400);
  };

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="font-display mb-3 text-3xl font-bold">Recherche</h1>
      <input autoFocus type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Une pièce, un matériau, une norme, un mot…" className="w-full rounded-xl border border-rule bg-paper px-4 py-3 text-base" />
      {words.length > 0 && !hits.length && <p className="mt-3 text-sm text-stone-500">Aucun résultat.</p>}
      <ul className="mt-3 space-y-2">
        {hits.map((h, i) => (
          <li key={i}>
            <button onClick={() => open(h)} className="paper-card w-full rounded-xl p-3 text-left">
              <span className="text-[10px] font-semibold uppercase text-terra">{h.type}</span>
              <div className="text-sm font-semibold">{h.title}</div>
              {h.detail && <div className="text-xs text-stone-500">{h.detail}</div>}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
