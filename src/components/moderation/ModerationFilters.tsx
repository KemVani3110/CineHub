"use client";

import { useState, type ReactNode } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export default function ModerationFilters({ cases }: {
  cases: { id: string; kind: string; category: string; searchable: string; content: ReactNode }[];
}) {
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState("");
  const [category, setCategory] = useState("");
  const categories = [...new Set(cases.map((item) => item.category))].sort();
  const visible = cases.filter((item) => (!kind || item.kind === kind) && (!category || item.category === category) &&
    item.searchable.toLowerCase().includes(search.trim().toLowerCase()));
  const filtersActive = Boolean(search || kind || category);
  const control = "h-10 min-w-0 rounded-lg border border-slate-700/80 bg-slate-950 px-2 text-sm text-slate-200 [color-scheme:dark]";

  return (
    <div className="space-y-3">
      <div className="space-y-2 rounded-2xl border border-slate-800 bg-slate-900/50 p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
          <span role="status">{visible.length} of {cases.length} reports on this page</span>
          {filtersActive && <Button variant="ghost" size="sm" className="h-7 px-2" onClick={() => { setSearch(""); setKind(""); setCategory(""); }}>Clear filters</Button>}
        </div>
        <div role="search" className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_8rem_minmax(8rem,auto)]">
          <div className="relative">
            <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <Input type="search" value={search} onChange={(event) => setSearch(event.target.value)} aria-label="Search reports on this page" placeholder="Search this page…" className="h-10 bg-slate-950 pl-9" />
          </div>
          <select value={kind} onChange={(event) => setKind(event.target.value)} aria-label="Media type" className={control}>
            <option value="">All media</option><option value="movie">Movies</option><option value="tv">TV series</option>
          </select>
          <select value={category} onChange={(event) => setCategory(event.target.value)} aria-label="Report reason" className={control}>
            <option value="">All reasons</option>{categories.map((value) => <option key={value}>{value}</option>)}
          </select>
        </div>
      </div>
      {visible.length ? <ul className="space-y-3">{visible.map((item) => <li key={item.id}>{item.content}</li>)}</ul> :
        <p className="rounded-xl border border-dashed border-slate-800 px-4 py-8 text-center text-sm text-slate-300">No reports match these filters.</p>}
    </div>
  );
}
