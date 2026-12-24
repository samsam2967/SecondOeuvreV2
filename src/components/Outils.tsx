import { Download, ExternalLink, Link2, Plus, Trash2 } from "lucide-react";
import { Fragment, useMemo, useState } from "react";
import { TOOL_LEVELS, TOOL_POSTS, TOOLS, defaultMode, type CustomTool, type ToolDef, type ToolEntry, type ToolLevel, type ToolMode, type ToolPost, type ToolsSettings } from "../data/tools";
import { useStore } from "../store";
import { fmtE } from "../utils/format";
import { uid } from "../utils/id";
import { CatalogTabs } from "./CatalogTabs";
import { Btn, Card, H, Input, Select, Stat, TableWrap, Td, Th } from "./ui";

const MODES: { id: ToolMode; label: string; short: string }[] = [
  { id: "buy", label: "Acheter", short: "Acheter" },
  { id: "rent", label: "Louer", short: "Louer" },
  { id: "have", label: "Déjà chez moi", short: "Je l'ai" },
  { id: "skip", label: "Pas besoin", short: "Non" },
];
const LEVELS = Object.keys(TOOL_LEVELS) as ToolLevel[];
const EMPTY: ToolsSettings = { entries: {}, custom: [] };

interface Row extends ToolDef {
  custom: boolean;
}

export function Outils() {
  const { project, setSettings } = useStore();
  const S = project.settings;
  const T: ToolsSettings = S.tools ?? EMPTY;
  const [post, setPost] = useState<ToolPost | "all">("all");
  const [levels, setLevels] = useState<Set<ToolLevel>>(new Set(LEVELS));
  const [q, setQ] = useState("");
  const [onlyPlanned, setOnlyPlanned] = useState(false);
  const [draft, setDraft] = useState<{ name: string; post: ToolPost; level: ToolLevel; price: number; rent: number }>({ name: "", post: "commun", level: "utile", price: 0, rent: 0 });

  const rows: Row[] = useMemo(
    () => [...TOOLS.map((t) => ({ ...t, custom: false })), ...T.custom.map((c) => ({ ...c, use: c.use ?? "Outil ajouté par toi.", custom: true }))],
    [T.custom],
  );

  /** Valeurs effectives d'un outil : choix de l'utilisateur, sinon catalogue. */
  const eff = (d: Row) => {
    const e: ToolEntry = T.entries[d.id] ?? {};
    const price = e.price ?? d.price;
    const rent = e.rent ?? d.rent ?? 0;
    const rentOnly = d.price === 0 && (d.rent ?? 0) > 0;
    const mode: ToolMode = e.mode ?? (rentOnly && d.level !== "confort" ? "rent" : defaultMode(d.level));
    const qty = e.qty ?? d.qty ?? 1;
    const days = e.days ?? 2;
    const cost = mode === "buy" ? price * qty : mode === "rent" ? rent * days : 0;
    return { e, price, rent, mode, qty, days, cost, rentOnly };
  };

  const write = (next: ToolsSettings) => setSettings({ ...S, tools: next });
  const setEntry = (id: string, patch: Partial<ToolEntry>) => write({ ...T, entries: { ...T.entries, [id]: { ...T.entries[id], ...patch } } });
  const setLink = (id: string, url: string) => {
    const next = { ...S.productLinks };
    if (url.trim()) next[`tool:${id}`] = url.trim();
    else delete next[`tool:${id}`];
    setSettings({ ...S, productLinks: next });
  };

  const visible = rows.filter((r) => {
    if (post !== "all" && r.post !== post) return false;
    if (!levels.has(r.level)) return false;
    if (q && !`${r.name} ${r.use}`.toLowerCase().includes(q.toLowerCase())) return false;
    if (onlyPlanned) {
      const m = eff(r).mode;
      if (m !== "buy" && m !== "rent") return false;
    }
    return true;
  });

  /** Totaux d'une liste. Avec `dedupe`, un même outil prévu dans plusieurs postes n'est compté qu'une fois (le plus cher des choix). */
  const totals = (list: Row[], dedupe = false) => {
    let buy = 0;
    let rent = 0;
    let nb = 0;
    let nr = 0;
    let nh = 0;
    let saved = 0;
    const seen = new Map<string, number>();
    for (const r of list) {
      const x = eff(r);
      if (x.mode !== "buy" && x.mode !== "rent") {
        if (x.mode === "have") nh++;
        continue;
      }
      if (dedupe && r.same) {
        const prev = seen.get(r.same);
        if (prev !== undefined) {
          saved += Math.min(prev, x.cost);
          seen.set(r.same, Math.max(prev, x.cost));
          if (x.cost > prev) {
            // le choix le plus cher remplace le précédent
            if (x.mode === "buy") buy += x.cost - prev;
            else rent += x.cost - prev;
          }
          continue;
        }
        seen.set(r.same, x.cost);
      }
      if (x.mode === "buy") ((buy += x.cost), nb++);
      else ((rent += x.cost), nr++);
    }
    return { buy, rent, nb, nr, nh, total: buy + rent, saved };
  };
  const all = totals(rows, true);
  const shown = totals(visible);

  const groups = TOOL_POSTS.filter((p) => visible.some((r) => r.post === p.id));

  const exportCsv = () => {
    const qt = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const out = [["Poste", "Outil", "Niveau", "Mode", "Quantité", "Prix unitaire (€)", "Location par jour (€)", "Jours", "Coût (€)", "Lien", "Note"]];
    for (const r of rows) {
      const x = eff(r);
      if (x.mode !== "buy" && x.mode !== "rent") continue;
      out.push([TOOL_POSTS.find((p) => p.id === r.post)?.label ?? r.post, r.name, TOOL_LEVELS[r.level].label, x.mode === "buy" ? "Achat" : "Location", String(x.qty), String(x.price), String(x.rent), x.mode === "rent" ? String(x.days) : "", x.cost.toFixed(2), S.productLinks?.[`tool:${r.id}`] ?? "", x.e.note ?? ""]);
    }
    const blob = new Blob(["\ufeff" + out.map((l) => l.map(qt).join(";")).join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "liste-outils.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const addCustom = () => {
    if (!draft.name.trim()) return;
    const c: CustomTool = { id: `custom:${uid()}`, post: draft.post, level: draft.level, name: draft.name.trim(), price: Math.max(0, draft.price), rent: draft.rent > 0 ? draft.rent : undefined };
    write({ ...T, custom: [...T.custom, c] });
    setDraft({ ...draft, name: "", price: 0, rent: 0 });
  };

  const num = (v: string) => Math.max(0, Number(v.replace(",", ".")) || 0);

  return (
    <div>
      <CatalogTabs current="outils" />
      <H
        kicker="Catalogue"
        title="Outils — tout ce qu'il faut, poste par poste"
        sub="Chaque poste a sa liste d'outils : indispensables, utiles, de confort et de sécurité. Règle le prix, ajoute un lien d'achat, choisis d'acheter, de louer ou de ne pas prendre : le total se met à jour."
      />

      <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="À acheter" value={fmtE(all.buy)} hint={`${all.nb} outil(s)`} accent="terra" />
        <Stat label="À louer" value={fmtE(all.rent)} hint={`${all.nr} outil(s)`} accent="navy" />
        <Stat label="Déjà chez moi" value={String(all.nh)} hint="non comptés" accent="forest" />
        <Stat label="Total outillage" value={fmtE(all.total)} hint={all.saved > 0 ? `dont ${fmtE(all.saved)} de doublons retirés (outils communs à plusieurs postes)` : `achat + location · ${rows.length} outils au catalogue`} accent="gold" />
      </div>

      <Card className="mb-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {[{ id: "all" as const, label: "Tous" }, ...TOOL_POSTS].map((p) => {
            const n = rows.filter((r) => p.id === "all" || r.post === p.id).length;
            return (
              <button key={p.id} onClick={() => setPost(p.id)} className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${post === p.id ? "border-ink bg-ink text-paper" : "border-rule bg-white hover:bg-black/5"}`}>
                {p.label} <span className="opacity-60">{n}</span>
              </button>
            );
          })}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
          <div className="w-56"><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher un outil…" /></div>
          {LEVELS.map((l) => (
            <label key={l} className="flex items-center gap-1.5" title={TOOL_LEVELS[l].hint}>
              <input type="checkbox" checked={levels.has(l)} onChange={() => setLevels((s) => { const n = new Set(s); if (n.has(l)) n.delete(l); else n.add(l); return n; })} />
              <span className="font-semibold" style={{ color: TOOL_LEVELS[l].color }}>{TOOL_LEVELS[l].label}</span>
            </label>
          ))}
          <label className="flex items-center gap-1.5"><input type="checkbox" checked={onlyPlanned} onChange={(e) => setOnlyPlanned(e.target.checked)} /> Seulement ceux que je prévois</label>
          <span className="ml-auto flex flex-wrap gap-2">
            <Btn variant="ghost" onClick={() => write({ ...T, entries: Object.fromEntries(Object.entries(T.entries).filter(([id]) => !TOOLS.some((t) => t.id === id && t.level === "confort"))) })} title="Remet les outils de confort sur « Pas besoin »">Décocher le confort</Btn>
            <Btn variant="ghost" onClick={() => { const e = { ...T.entries }; for (const r of rows) if (r.level === "confort" && eff(r).mode === "skip") e[r.id] = { ...e[r.id], mode: "buy" }; write({ ...T, entries: e }); }}>Prendre aussi le confort</Btn>
            <Btn variant="ghost" onClick={exportCsv}><Download size={14} /> Export CSV</Btn>
          </span>
        </div>
        {(post !== "all" || q || !levels.size || levels.size < 4 || onlyPlanned) && (
          <div className="mt-2 text-xs text-stone-500">Affichage filtré : {visible.length} outil(s) · achat {fmtE(shown.buy)} · location {fmtE(shown.rent)}</div>
        )}
      </Card>

      <Card className="mb-4">
        <TableWrap>
          <thead>
            <tr>
              <Th>Outil</Th>
              <Th>Je…</Th>
              <Th className="text-right">Qté</Th>
              <Th className="text-right">Prix (€)</Th>
              <Th className="text-right">Location (€/jour × jours)</Th>
              <Th>Lien d'achat</Th>
              <Th className="text-right">Coût</Th>
            </tr>
          </thead>
          <tbody>
            {groups.map((g) => {
              const list = visible.filter((r) => r.post === g.id);
              const t = totals(list);
              return (
                <Fragment key={g.id}>
                  <tr className="bg-black/[0.04]">
                    <Td colSpan={7} className="py-1 text-xs font-semibold uppercase tracking-wider text-stone-600">
                      {g.label}
                      <span className="ml-3 font-mono font-normal normal-case text-stone-500">
                        {list.length} outil(s) · achat {fmtE(t.buy)}{t.rent > 0 ? ` · location ${fmtE(t.rent)}` : ""}
                      </span>
                    </Td>
                  </tr>
                  {list.map((r) => {
                    const x = eff(r);
                    const link = S.productLinks?.[`tool:${r.id}`] ?? "";
                    const off = x.mode === "skip" || x.mode === "have";
                    return (
                      <tr key={r.id} id={`tool-${r.id}`} className={off ? "opacity-60" : ""}>
                        <Td className="min-w-[260px]">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold">{r.name}</span>
                            <span className="rounded px-1.5 py-0.5 text-[10px] font-semibold" style={{ color: TOOL_LEVELS[r.level].color, background: `${TOOL_LEVELS[r.level].color}18` }} title={TOOL_LEVELS[r.level].hint}>{TOOL_LEVELS[r.level].label}</span>
                            {r.custom && (
                              <button title="Supprimer cet outil" onClick={() => { if (confirm(`Supprimer « ${r.name} » ?`)) write({ ...T, custom: T.custom.filter((c) => c.id !== r.id) }); }}>
                                <Trash2 size={12} className="text-stone-400 hover:text-red-700" />
                              </button>
                            )}
                          </div>
                          <div className="text-[11px] text-stone-500">{r.use}</div>
                          <input
                            value={x.e.note ?? ""}
                            onChange={(e) => setEntry(r.id, { note: e.target.value })}
                            placeholder="Note (marque, modèle, où l'emprunter…)"
                            className="mt-1 w-full rounded border border-transparent bg-transparent px-1 py-0.5 text-[11px] text-stone-600 placeholder:text-stone-300 hover:border-rule focus:border-rule focus:bg-white focus:outline-none"
                          />
                        </Td>
                        <Td className="min-w-[150px]">
                          <Select value={x.mode} onChange={(e) => setEntry(r.id, { mode: e.target.value as ToolMode })}>
                            {MODES.filter((m) => m.id !== "rent" || x.rent > 0 || (r.rent ?? 0) > 0 || x.mode === "rent").map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
                          </Select>
                        </Td>
                        <Td className="w-20">
                          <Input type="number" min={1} step={1} className="text-right" value={x.qty} disabled={x.mode !== "buy"} onChange={(e) => setEntry(r.id, { qty: Math.max(1, Math.round(num(e.target.value))) })} />
                        </Td>
                        <Td className="w-28">
                          <Input type="number" min={0} step={1} className="text-right" value={x.price} onChange={(e) => setEntry(r.id, { price: num(e.target.value) })} />
                          {x.e.price !== undefined && x.e.price !== r.price && (
                            <button className="mt-0.5 text-[10px] text-stone-400 hover:text-ink" onClick={() => setEntry(r.id, { price: undefined })}>↺ {fmtE(r.price)}</button>
                          )}
                        </Td>
                        <Td className="min-w-[160px]">
                          <div className="flex items-center gap-1">
                            <div className="w-20"><Input type="number" min={0} step={1} className="text-right" value={x.rent || ""} placeholder="—" onChange={(e) => setEntry(r.id, { rent: num(e.target.value) })} /></div>
                            <span className="text-[11px] text-stone-400">×</span>
                            <div className="w-14"><Input type="number" min={1} step={1} className="text-right" value={x.days} disabled={x.mode !== "rent"} onChange={(e) => setEntry(r.id, { days: Math.max(1, Math.round(num(e.target.value))) })} /></div>
                            <span className="text-[11px] text-stone-400">j</span>
                          </div>
                        </Td>
                        <Td className="min-w-[200px]">
                          <div className="flex items-center gap-1">
                            <Link2 size={12} className={link ? "shrink-0 text-forest" : "shrink-0 text-stone-300"} />
                            <input
                              value={link}
                              onChange={(e) => setLink(r.id, e.target.value)}
                              onBlur={(e) => {
                                const url = e.target.value.trim();
                                if (url && !/^https?:\/\//i.test(url)) setLink(r.id, `https://${url}`);
                              }}
                              placeholder="Lien d'achat (https://…)"
                              className="w-full rounded border border-transparent bg-transparent px-1 py-0.5 font-mono text-[10px] text-stone-500 placeholder:text-stone-300 hover:border-rule focus:border-rule focus:bg-white focus:outline-none"
                            />
                            {link && (
                              <a href={link} target="_blank" rel="noreferrer" title={link} className="shrink-0 rounded-lg bg-emerald-50 p-1.5 text-forest hover:bg-emerald-100">
                                <ExternalLink size={12} />
                              </a>
                            )}
                          </div>
                        </Td>
                        <Td className="whitespace-nowrap text-right font-mono">{x.mode === "buy" || x.mode === "rent" ? fmtE(x.cost) : <span className="text-stone-400">—</span>}</Td>
                      </tr>
                    );
                  })}
                </Fragment>
              );
            })}
            {visible.length === 0 && (
              <tr>
                <Td colSpan={7} className="text-stone-400">Aucun outil ne correspond à ces filtres.</Td>
              </tr>
            )}
          </tbody>
        </TableWrap>
        <p className="mt-3 text-xs text-stone-500">
          Les prix sont des repères d'achat neuf (gamme bricolage / pro légère, TTC) : remplace-les par tes devis ou tes prix en magasin. « Louer » n'apparaît que si un prix de location est connu : renseigne-le pour louer un outil.
          Certains outils (carrelage, isolation) figurent déjà dans le budget du poste correspondant sous « Outils » ; ce total-ci reste séparé pour que tu puisses planifier l'outillage seul.
        </p>
      </Card>

      <Card>
        <h2 className="font-display mb-1 text-lg font-bold">Ajouter un outil</h2>
        <p className="mb-3 text-xs text-stone-500">Un outil qui manque au catalogue : il s'ajoute au poste choisi, avec son prix et son lien comme les autres.</p>
        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-[220px] flex-1"><Input value={draft.name} placeholder="Nom de l'outil" onChange={(e) => setDraft({ ...draft, name: e.target.value })} onKeyDown={(e) => e.key === "Enter" && addCustom()} /></div>
          <div className="w-56">
            <Select value={draft.post} onChange={(e) => setDraft({ ...draft, post: e.target.value as ToolPost })}>
              {TOOL_POSTS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            </Select>
          </div>
          <div className="w-36">
            <Select value={draft.level} onChange={(e) => setDraft({ ...draft, level: e.target.value as ToolLevel })}>
              {LEVELS.map((l) => <option key={l} value={l}>{TOOL_LEVELS[l].label}</option>)}
            </Select>
          </div>
          <div className="w-28"><Input type="number" min={0} className="text-right" value={draft.price} onChange={(e) => setDraft({ ...draft, price: num(e.target.value) })} placeholder="Prix €" /></div>
          <div className="w-28"><Input type="number" min={0} className="text-right" value={draft.rent || ""} onChange={(e) => setDraft({ ...draft, rent: num(e.target.value) })} placeholder="Loc. €/j" /></div>
          <Btn onClick={addCustom} disabled={!draft.name.trim()}><Plus size={14} /> Ajouter</Btn>
        </div>
      </Card>
    </div>
  );
}
