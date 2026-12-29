import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import type { PageId } from "../types";

/** Étage et cadrage conservés pendant la session : on les retrouve en revenant sur une page. */
const kept = new Map<string, unknown>();
export function useKept<T>(key: string, initial: T): [T, Dispatch<SetStateAction<T>>] {
  const [v, setV] = useState<T>(() => (kept.has(key) ? (kept.get(key) as T) : initial));
  useEffect(() => { kept.set(key, v); }, [key, v]);
  return [v, setV];
}

const closedTitles = () => [...document.querySelectorAll("main [data-fold][data-closed] > :first-child")].map((e) => e.textContent);

/** Pages reliées à l'historique du navigateur, avec restauration du défilement et des blocs ouverts. */
export function usePageHistory(onChange: () => void) {
  const [page, setState] = useState<PageId>(() => (history.state?.page as PageId) ?? "dashboard");
  const current = useRef(page);
  const remember = () => history.replaceState({ page: current.current, y: window.scrollY, closed: closedTitles() }, "");
  const setPage = useCallback((next: PageId) => {
    if (next === current.current) return;
    remember();
    history.pushState({ page: next }, "");
    current.current = next;
    onChange();
    setState(next);
    window.scrollTo(0, 0);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    history.scrollRestoration = "manual";
    let t = 0;
    const onScroll = () => { clearTimeout(t); t = window.setTimeout(remember, 150); };
    const onPop = (e: PopStateEvent) => {
      clearTimeout(t);
      const s = e.state ?? { page: "dashboard" };
      current.current = s.page;
      onChange();
      setState(s.page);
      setTimeout(() => {
        if (s.closed) document.querySelectorAll("main [data-fold]").forEach((el) => el.toggleAttribute("data-closed", s.closed.includes(el.firstElementChild?.textContent)));
        window.scrollTo(0, s.y ?? 0);
      }, 250);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("popstate", onPop);
    return () => { window.removeEventListener("scroll", onScroll); window.removeEventListener("popstate", onPop); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return [page, setPage] as const;
}
