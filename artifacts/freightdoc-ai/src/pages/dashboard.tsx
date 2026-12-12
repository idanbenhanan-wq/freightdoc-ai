import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { ArrowRight, Search, ScanLine, Ship, AlertTriangle, RotateCw, FileStack, Sparkles } from "lucide-react";
import { useGetShipmentsSummary, useListShipments, useListSamples, useAnalyzeShipment } from "@workspace/api-client-react";
import type { ListShipmentsStatus } from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusPill } from "@/components/shell";
import { fmtDate, fmtNum, fmtUsd, pct, useInvalidateFreight } from "@/lib/freight";
import { useToast } from "@/hooks/use-toast";

const FILTERS: { v: ListShipmentsStatus; l: string }[] = [
  { v: "all", l: "All" },
  { v: "critical_mismatch", l: "Critical" },
  { v: "needs_review", l: "Review" },
  { v: "verified", l: "Verified" },
];

export default function Dashboard() {
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [status, setStatus] = useState<ListShipmentsStatus>("all");
  useEffect(() => { const t = setTimeout(() => setDebounced(search.trim()), 250); return () => clearTimeout(t); }, [search]);

  const summary = useGetShipmentsSummary();
  const list = useListShipments({ status, search: debounced || undefined });
  const samples = useListSamples();
  const analyze = useAnalyzeShipment();
  const invalidate = useInvalidateFreight();
  const [, nav] = useLocation();
  const { toast } = useToast();
  const s = summary.data;

  const loadDemo = () => {
    const p = samples.data?.[0];
    if (!p) return nav("/analyze");
    analyze.mutate({ data: { referenceTitle: p.title, documents: p.documents } }, {
      onSuccess: (d) => { invalidate(d.id); nav(`/shipments/${d.id}`); },
      onError: () => toast({ title: "Demo analysis failed", description: "Try again from the intake workspace." }),
    });
  };

  const total = s?.totalShipments || 0;
  const bars = s ? [
    { k: "verified", n: s.verifiedCount, c: "bg-[hsl(172_52%_34%)]", l: "Verified" },
    { k: "review", n: s.needsReviewCount, c: "bg-[hsl(42_90%_48%)]", l: "Needs review" },
    { k: "critical", n: s.criticalMismatchCount, c: "bg-[hsl(356_72%_46%)]", l: "Critical" },
  ] : [];

  return (
    <div className="space-y-8">
      <section className="rise grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="relative overflow-hidden rounded-lg bg-primary p-7 text-primary-foreground">
          <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full border border-white/10" />
          <div className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full border border-white/10" />
          <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-accent">Port desk / live</p>
          <h1 className="font-display mt-3 max-w-xl text-4xl font-extrabold leading-[1.05] md:text-5xl">
            Every packet, cross-checked before customs sees it.
          </h1>
          <p className="mt-3 max-w-lg text-sm text-primary-foreground/70">B/L, invoice, packing list and arrival notice reconciled field by field. Mismatches surface with the fix already drafted.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/analyze" data-testid="button-analyze-new" className="inline-flex items-center gap-2 rounded bg-accent px-4 py-2.5 text-sm font-semibold text-accent-foreground transition-transform hover:-translate-y-0.5">
              <ScanLine className="h-4 w-4" /> Analyze new packet
            </Link>
            <button data-testid="button-load-demo" onClick={loadDemo} disabled={analyze.isPending}
              className="inline-flex items-center gap-2 rounded border border-white/25 px-4 py-2.5 text-sm font-medium transition-colors hover:bg-white/10 disabled:opacity-60">
              {analyze.isPending ? <RotateCw className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {analyze.isPending ? "Reconciling demo packet..." : "Run demo sample"}
            </button>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {summary.isLoading ? Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-full min-h-28" />) : summary.isError ? (
            <div className="col-span-2 grid place-items-center rounded-lg border bg-card p-6 text-sm">
              Metrics unavailable. <button onClick={() => summary.refetch()} className="mt-2 underline" data-testid="button-retry-summary">Retry</button>
            </div>
          ) : s && [
            { l: "Est. monthly savings", v: fmtUsd(s.estimatedMonthlySavingsUsd), hl: true },
            { l: "Hours saved", v: fmtNum(s.totalHoursSaved, 1) },
            { l: "Discrepancies caught", v: fmtNum(s.totalDiscrepanciesCaught), sub: `${s.openDiscrepancies} open` },
            { l: "Avg. confidence", v: `${pct(s.avgConfidenceScore)}%` },
          ].map((m, i) => (
            <div key={m.l} style={{ animationDelay: `${i * 70}ms` }} className={`rise rounded-lg border p-4 ${m.hl ? "border-accent/40 bg-accent/10" : "bg-card"}`}>
              <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">{m.l}</p>
              <p data-testid={`text-metric-${i}`} className="font-display mt-2 text-2xl font-bold md:text-3xl">{m.v}</p>
              {m.sub && <p className="mt-1 text-xs text-muted-foreground">{m.sub}</p>}
            </div>
          ))}
        </div>
      </section>

      {s && total > 0 && (
        <section className="rise rounded-lg border bg-card p-5" style={{ animationDelay: "120ms" }}>
          <div className="flex items-center justify-between">
            <p className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">Fleet status / {total} packets</p>
          </div>
          <div className="mt-3 flex h-3 overflow-hidden rounded-full bg-muted">
            {bars.map((b) => <div key={b.k} className={`${b.c} transition-all duration-700`} style={{ width: `${(b.n / total) * 100}%` }} />)}
          </div>
          <div className="mt-3 flex flex-wrap gap-5 text-sm">
            {bars.map((b) => <span key={b.k} className="flex items-center gap-2"><span className={`h-2 w-2 rounded-full ${b.c}`} />{b.l}<span className="font-mono font-semibold">{b.n}</span></span>)}
          </div>
        </section>
      )}

      <section className="rise space-y-4" style={{ animationDelay: "180ms" }}>
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <h2 className="font-display text-2xl font-bold">Packet queue</h2>
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input data-testid="input-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Ref, shipper, container..."
                className="h-9 w-full rounded border border-input bg-card pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-ring sm:w-64" />
            </div>
            <div className="flex rounded border border-input bg-card p-0.5">
              {FILTERS.map((f) => (
                <button key={f.v} data-testid={`button-filter-${f.v}`} onClick={() => setStatus(f.v)}
                  className={`rounded-sm px-3 py-1 text-xs font-medium transition-colors ${status === f.v ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}>{f.l}</button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-hidden rounded-lg border bg-card">
          {list.isLoading ? (
            <div className="space-y-2 p-4">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-14" />)}</div>
          ) : list.isError ? (
            <div className="p-10 text-center"><AlertTriangle className="mx-auto h-6 w-6 text-destructive" /><p className="mt-2 text-sm">Queue failed to load.</p>
              <button data-testid="button-retry-list" onClick={() => list.refetch()} className="mt-3 rounded border px-3 py-1.5 text-sm">Retry</button></div>
          ) : !list.data?.length ? (
            <div className="p-14 text-center">
              <FileStack className="mx-auto h-10 w-10 text-muted-foreground/50" strokeWidth={1.25} />
              <p className="font-display mt-3 text-lg font-bold">{debounced || status !== "all" ? "No packets match." : "Quiet waters."}</p>
              <p className="mt-1 text-sm text-muted-foreground">{debounced || status !== "all" ? "Adjust the filter or search." : "Drop in your first document packet or run a demo."}</p>
              <Link href="/analyze" data-testid="link-empty-analyze" className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-accent">Start intake <ArrowRight className="h-4 w-4" /></Link>
            </div>
          ) : (
            <div className="divide-y">
              <div className="hidden grid-cols-[1.6fr_1.4fr_1fr_.8fr_.7fr_.9fr_20px] gap-4 bg-muted/50 px-5 py-2 font-mono text-[10px] uppercase tracking-widest text-muted-foreground md:grid">
                <span>Packet</span><span>Lane</span><span>Container / ETA</span><span>Confidence</span><span>Issues</span><span>Status</span><span />
              </div>
              {list.data.map((r, i) => (
                <Link key={r.id} href={`/shipments/${r.id}`} data-testid={`row-shipment-${r.id}`} style={{ animationDelay: `${i * 35}ms` }}
                  className="rise group grid gap-2 px-5 py-3.5 transition-colors hover:bg-secondary/40 md:grid-cols-[1.6fr_1.4fr_1fr_.8fr_.7fr_.9fr_20px] md:items-center md:gap-4">
                  <div className="min-w-0">
                    <p className="font-mono text-xs text-muted-foreground">{r.referenceNumber}</p>
                    <p className="truncate font-medium">{r.title}</p>
                    <p className="truncate text-xs text-muted-foreground">{r.shipper} → {r.consignee}</p>
                  </div>
                  <div className="flex items-center gap-2 text-sm"><Ship className="h-3.5 w-3.5 shrink-0 text-muted-foreground" /><span className="truncate">{r.originPort} <span className="text-accent">→</span> {r.destinationPort}</span></div>
                  <div className="font-mono text-xs"><p>{r.containerNumber ?? "—"}</p><p className="text-muted-foreground">{fmtDate(r.eta)}</p></div>
                  <div className="flex items-center gap-2"><div className="h-1.5 w-14 overflow-hidden rounded-full bg-muted"><div className="h-full bg-primary" style={{ width: `${pct(r.confidenceScore)}%` }} /></div><span className="font-mono text-xs">{pct(r.confidenceScore)}%</span></div>
                  <span className="font-mono text-sm"><span className={r.openDiscrepancyCount ? "font-semibold text-destructive" : ""}>{r.openDiscrepancyCount}</span><span className="text-muted-foreground"> / {r.totalDiscrepancyCount}</span></span>
                  <StatusPill status={r.status} />
                  <ArrowRight className="hidden h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-1 md:block" />
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
