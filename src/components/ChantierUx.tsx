import { useEffect, useRef, useState } from "react";
import { bindPlans } from "../utils/planView";
import { useStore } from "../store";
import { lightsWithoutSwitch } from "../utils/elecExtra";

/** Confort de lecture (sections repliables) et barre Retour / Verrou des plans, pour toutes les pages. */
export function ChantierUx({ page }: { page: string }) {
  const { undo, canUndo } = useStore();
  const [locked, setLocked] = useState(true);
  const [full, setFull] = useState(false);
  const [legend, setLegend] = useState(() => window.innerWidth >= 1024);
  const [tools, setTools] = useState(false);
  useEffect(() => setTools(false), [page]);
  useEffect(() => {
    document.documentElement.classList.toggle("show-tools", tools && !locked);
  }, [tools, locked]);
  const press = (key: string) => window.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
  const view = useRef<ReturnType<typeof bindPlans> | null>(null);
  useEffect(() => setLocked(true), [page]);
  const [hasPlan, setHasPlan] = useState(false);
  const [titles, setTitles] = useState<{ t: string; el: HTMLElement }[]>([]);

  useEffect(() => {
    document.documentElement.classList.toggle("plan-locked", locked);
    const t = window.setTimeout(() => { view.current = bindPlans(page, locked); }, 50);
    return () => { clearTimeout(t); view.current?.off(); };
  }, [locked, page]);
  useEffect(() => {
    document.documentElement.classList.toggle("hide-legend", !legend);
  }, [legend]);
  useEffect(() => {
    const plan = document.querySelector("main svg.touch-none, main canvas")?.parentElement;
    plan?.classList.toggle("plan-full", full);
    return () => plan?.classList.remove("plan-full");
  }, [full, page]);
  useEffect(() => setFull(false), [page]);

  useEffect(() => {
    const main = document.querySelector("main");
    if (!main) return;
    let last = "";
    const scan = () => {
      setHasPlan(!!main.querySelector("svg.touch-none, canvas"));
      const found: { t: string; el: HTMLElement }[] = [];
      main.querySelectorAll<HTMLElement>(".paper-card").forEach((el) => {
        const head = el.firstElementChild as HTMLElement | null;
        if (!head || el.children.length < 2 || el.querySelector("svg.touch-none") || el.parentElement?.closest(".paper-card")) return;
        const title = head.matches(".font-display,h2,h3") ? head : head.querySelector<HTMLElement>(".font-display,h2,h3");
        const t = title?.textContent?.trim();
        if (!t || t.length > 60) return;
        if (!el.dataset.fold) { el.dataset.fold = "1"; if (found.length > 1) el.dataset.closed = "1"; }
        found.push({ t, el });
      });
      const sig = found.map((f) => f.t).join("|");
      if (sig !== last) { last = sig; setTitles(found); }
    };
    const toggle = (e: MouseEvent) => {
      const target = e.target as Element;
      if (target.closest("button,input,select,textarea,label,a")) return;
      const card = target.closest<HTMLElement>("[data-fold]");
      if (card?.firstElementChild?.contains(target)) card.toggleAttribute("data-closed");
    };
    scan();
    const obs = new MutationObserver(scan);
    obs.observe(main, { childList: true, subtree: true });
    main.addEventListener("click", toggle);
    return () => { obs.disconnect(); main.removeEventListener("click", toggle); };
  }, [page]);

  const all = (open: boolean) => titles.forEach((x) => x.el.toggleAttribute("data-closed", !open));
  const btn = "rounded-full border border-rule bg-paper px-2 py-1.5 text-xs font-semibold shadow-md disabled:opacity-40";
  return (
    <div className="no-print fixed bottom-2 left-2 right-2 lg:left-[270px] z-[60] flex flex-wrap items-center justify-end gap-1.5 whitespace-nowrap" style={{ marginBottom: "env(safe-area-inset-bottom)" }}>
      {titles.length > 2 && (
        <select value="" className={`${btn} max-w-[45vw]`} onChange={(e) => {
          if (e.target.value === "open" || e.target.value === "close") return all(e.target.value === "open");
          const el = titles[Number(e.target.value)]?.el;
          el?.removeAttribute("data-closed");
          el?.scrollIntoView({ behavior: "smooth", block: "start" });
        }}>
          <option value="">☰ Sections</option>
          {titles.map((x, i) => (<option key={i} value={i}>{x.t}</option>))}
          <option value="open">Tout ouvrir</option>
          <option value="close">Tout replier</option>
        </select>
      )}
      {hasPlan && (<>
        <button className={btn} onClick={() => history.back()} aria-label="Page précédente">← Page</button>
        <button className={`${btn} !border-ink !text-sm`} disabled={!canUndo} onClick={undo} aria-label="Annuler la dernière modification">↶ Annuler</button>
        <button className={`${btn} ${locked ? "" : "!bg-terra text-white"}`} onClick={() => setLocked(!locked)}>{locked ? "👁 Lecture" : "✏️ Édition"}</button>
        {!locked && (<>
          <button className={`${btn} lg:hidden ${tools ? "!bg-ink !text-paper" : ""}`} onClick={() => setTools(!tools)}>🧰 Outils</button>
          <button className={btn} onClick={() => press("Delete")}>🗑 Supprimer</button>
          <button className={btn} onClick={() => press("Enter")}>✓ Valider</button>
          <button className={btn} onClick={() => press("Escape")}>✕ Abandonner</button>
        </>)}
        <button className={btn} onClick={() => view.current?.reset()}>⟲ Recentrer</button>
        <button className={btn} onClick={() => setLegend(!legend)}>{legend ? "Cacher" : "Voir"} légende</button>
        <button className={btn} onClick={() => setFull(!full)}>{full ? "✕ Quitter" : "⛶ Plein écran"}</button>
      </>)}
    </div>
  );
}

export function SwitchAlert() {
  const { project } = useStore();
  const list = lightsWithoutSwitch(project);
  if (!list.length) return null;
  return (
    <div role="alert" className="mb-3 rounded-xl border border-amber-400 bg-amber-50 p-3 text-sm text-amber-900">
      <strong>Lumières sans interrupteur :</strong>
      <ul className="list-disc pl-5">{list.map((l) => (<li key={l}>{l}</li>))}</ul>
    </div>
  );
}
