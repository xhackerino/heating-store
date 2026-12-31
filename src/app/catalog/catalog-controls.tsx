"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

type CategoryOption = { id: string; name: string; slug: string };
type Filters = { q: string; category: string; min: string; max: string; powerMin: string; powerMax: string; sort: string };
const sortOptions = [
  ["relevance", "Recommended"],
  ["price-asc", "Price: low to high"],
  ["price-desc", "Price: high to low"],
  ["name-asc", "Name: A–Z"],
  ["name-desc", "Name: Z–A"],
];

export function CatalogControls({ categories, values, activeFilters }: { categories: CategoryOption[]; values: Filters; activeFilters: number }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [filters, setFilters] = useState(values);
  const [query, setQuery] = useState(values.q);
  const [searching, setSearching] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const next = {
      q: searchParams.get("q") ?? "",
      category: searchParams.get("category") ?? "",
      min: searchParams.get("min") ?? "",
      max: searchParams.get("max") ?? "",
      powerMin: searchParams.get("powerMin") ?? "",
      powerMax: searchParams.get("powerMax") ?? "",
      sort: searchParams.get("sort") ?? "relevance",
    };
    setFilters((current) => {
      const nonSearchFiltersMatchUrl = current.category === next.category
        && current.min === next.min
        && current.max === next.max
        && current.powerMin === next.powerMin
        && current.powerMax === next.powerMax;
      return nonSearchFiltersMatchUrl ? { ...current, q: next.q, sort: next.sort } : next;
    });
    setQuery(next.q);
    setSearching(false);
  }, [searchParams]);

  useEffect(() => {
    if (query === filters.q) return;
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams(searchParams.toString());
      if (query.trim()) params.set("q", query.trim());
      else params.delete("q");
      const suffix = params.toString();
      router.replace(suffix ? pathname + "?" + suffix : pathname, { scroll: false });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [query, filters.q, pathname, router, searchParams]);

  useEffect(() => {
    if (!mobileOpen) return;
    const panel = document.getElementById("catalog-filter-panel");
    const returnFocus = document.querySelector<HTMLElement>(".filter-toggle");
    const focusable = panel?.querySelectorAll<HTMLElement>('button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled])');
    const first = focusable?.[0];
    const last = focusable?.[focusable.length - 1];
    first?.focus();
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") { setMobileOpen(false); return; }
      if (event.key !== "Tab" || !first || !last) return;
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      returnFocus?.focus();
    };
  }, [mobileOpen]);

  function submitFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = new URLSearchParams(searchParams.toString());
    for (const key of ["category", "min", "max", "powerMin", "powerMax"] as const) {
      const value = filters[key].trim();
      if (value) params.set(key, value);
      else params.delete(key);
    }
    const suffix = params.toString();
    router.push(suffix ? pathname + "?" + suffix : pathname, { scroll: false });
    setMobileOpen(false);
  }

  function setSort(sort: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (sort === "relevance") params.delete("sort");
    else params.set("sort", sort);
    const suffix = params.toString();
    router.push(suffix ? pathname + "?" + suffix : pathname, { scroll: false });
  }

  return <>
    <div className="catalog-toolbar">
      <label className="catalog-search"><span className="catalog-search-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="10.8" cy="10.8" r="6.3"/><path d="m15.5 15.5 5 5"/></svg></span><input aria-label="Product search" type="search" value={query} onChange={(event) => { setQuery(event.target.value); setSearching(true); }} placeholder="Name, model or SKU" aria-busy={searching}/><span className="catalog-search-status" aria-live="polite">{searching ? "Searching…" : null}</span></label>
      <div className="catalog-toolbar-actions">
        <button className="filter-toggle" type="button" aria-controls="catalog-filter-panel" aria-expanded={mobileOpen} onClick={() => setMobileOpen((open) => !open)}><span className="filter-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.6"/><circle cx="8" cy="17" r="2.6"/></svg></span> Filters{activeFilters > 0 && <b>{activeFilters}</b>}</button>
        <label className="sort-control"><span>Sort by</span><select value={filters.sort} onChange={(event) => setSort(event.target.value)}>{sortOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      </div>
    </div>
    <div className={"catalog-filter-backdrop" + (mobileOpen ? " is-open" : "")} onClick={() => setMobileOpen(false)} aria-hidden="true"/>
    <aside id="catalog-filter-panel" className={"filters catalog-sidebar" + (mobileOpen ? " is-open" : "")} aria-label="Catalogue filters" role={mobileOpen ? "dialog" : undefined} aria-modal={mobileOpen ? true : undefined}>
      <div className="catalog-sidebar-head"><div><span className="eyebrow">REFINE</span><h2>Filters</h2></div><button type="button" className="filter-close" aria-label="Close filters" onClick={() => setMobileOpen(false)}>×</button></div>
      <form onSubmit={submitFilters}>
        <label>Category<select value={filters.category} onChange={(event) => setFilters((current) => ({ ...current, category: event.target.value }))}><option value="">All categories</option>{categories.map((category) => <option value={category.slug} key={category.id}>{category.name}</option>)}</select></label>
        <fieldset className="catalog-filter-group"><legend>Power, kW</legend><div className="filter-range"><label><span>from</span><input inputMode="decimal" type="number" min="0" step="1" value={filters.powerMin} onChange={(event) => setFilters((current) => ({ ...current, powerMin: event.target.value }))} placeholder="0"/></label><label><span>to</span><input inputMode="decimal" type="number" min="0" step="1" value={filters.powerMax} onChange={(event) => setFilters((current) => ({ ...current, powerMax: event.target.value }))} placeholder="∞"/></label></div></fieldset>
        <fieldset className="catalog-filter-group"><legend>Price, $</legend><div className="filter-range"><label><span>from</span><input inputMode="numeric" type="number" min="0" step="1000" value={filters.min} onChange={(event) => setFilters((current) => ({ ...current, min: event.target.value }))} placeholder="0"/></label><label><span>to</span><input inputMode="numeric" type="number" min="0" step="1000" value={filters.max} onChange={(event) => setFilters((current) => ({ ...current, max: event.target.value }))} placeholder="∞"/></label></div></fieldset>
        <button className="button filter-submit" type="submit">Show products</button>
        <Link className="clear-filter" href="/catalog" onClick={() => setMobileOpen(false)}>Reset filters{activeFilters > 0 ? " · " + activeFilters : ""}</Link>
      </form>
    </aside>
  </>;
}
