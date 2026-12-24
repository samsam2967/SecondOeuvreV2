import { Boxes, Wrench } from "lucide-react";
import { useStore } from "../store";

/** Onglets « Matériaux | Outils » : les deux catalogues de prix côte à côte. */
export function CatalogTabs({ current }: { current: "materiaux" | "outils" }) {
  const { setPage } = useStore();
  const tabs = [
    { id: "materiaux" as const, label: "Matériaux", Icon: Boxes },
    { id: "outils" as const, label: "Outils", Icon: Wrench },
  ];
  return (
    <div className="mb-5 inline-flex gap-1 rounded-xl border border-rule bg-white/70 p-1 text-sm font-semibold">
      {tabs.map(({ id, label, Icon }) => (
        <button key={id} onClick={() => current !== id && setPage(id)} className={`flex items-center gap-2 rounded-lg px-4 py-2 ${current === id ? "bg-ink text-paper" : "text-stone-600 hover:bg-black/5"}`}>
          <Icon size={15} /> {label}
        </button>
      ))}
    </div>
  );
}
