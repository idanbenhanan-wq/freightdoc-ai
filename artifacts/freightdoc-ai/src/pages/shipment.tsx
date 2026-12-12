import { useState } from "react";
import { Link, useLocation, useParams } from "wouter";
import { ArrowLeft, Check, CheckCircle2, Copy, Download, Mail, Pencil, RotateCcw, Trash2, X, AlertTriangle, FileJson, FileSpreadsheet } from "lucide-react";
import { useGetShipment, getGetShipmentQueryKey, useUpdateShipment, useDeleteShipment, useUpdateDiscrepancy } from "@workspace/api-client-react";
import type { Discrepancy, ShipmentDetail, ShipmentUpdate, ShipmentUpdateStatus } from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusPill } from "@/components/shell";
import { DOC_CODES, DOC_LABELS, SEVERITY_META, download, fmtDate, fmtNum, fmtUsd, pct, useInvalidateFreight } from "@/lib/freight";
import { useToast } from "@/hooks/use-toast";

type FieldDef = { k: keyof ShipmentUpdate; l: string; num?: boolean; fmt?: (s: ShipmentDetail) => string };
const FIELDS: FieldDef[] = [
  { k: "blNumber", l: "B/L number" }, { k: "containerNumber", l: "Container" }, { k: "vesselVoyage", l: "Vessel / voyage" },
  { k: "shipper", l: "Shipper" }, { k: "consignee", l: "Consignee" }, { k: "originPort", l: "Port of loading" },
  { k: "destinationPort", l: "Port of discharge" }, { k: "incoterms", l: "Incoterms" }, { k: "eta", l: "ETA", fmt: (s) => fmtDate(s.eta) },
  { k: "grossWeightKg", l: "Gross weight (kg)", num: true, fmt: (s) => fmtNum(s.grossWeightKg, 2) },
  { k: "packageCount", l: "Packages", num: true }, { k: "totalValueUsd", l: "Invoice value", num: true, fmt: (s) => fmtUsd(s.totalValueUsd) },
];

function erpRecord(s: ShipmentDetail) {
  return {
    referenceNumber: s.referenceNumber, status: s.status, blNumber: s.blNumber, containerNumber: s.containerNumber, vesselVoyage: s.vesselVoyage,
    shipper: s.shipper, consignee: s.consignee, originPort: s.originPort, destinationPort: s.destinationPort, incoterms: s.incoterms,
    grossWeightKg: s.grossWeightKg, packageCount: s.packageCount, totalValueUsd: s.totalValueUsd, hsCodes: s.hsCodes, eta: s.eta,
    confidenceScore: s.confidenceScore, openDiscrepancies: s.discrepancies.filter((d) => d.status === "open").length,
  };
}
function toCsv(o: Record<string, unknown>) {
  const esc = (v: unknown) => { const t = Array.isArray(v) ? v.join(";") : v == null ? "" : String(v); return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
  return Object.keys(o).join(",") + "\n" + Object.values(o).map(esc).join(",");
}

function DiscrepancyCard({ d, i, onUpdate, busy }: { d: Discrepancy; i: number; onUpdate: (id: number, status: Discrepancy["status"], note?: string) => void; busy: boolean }) {
  const [note, setNote] = useState(d.resolutionNote ?? "");
  const sev = SEVERITY_META[d.severity] ?? SEVERITY_META.info;
  const closed = d.status !== "open";
  return (
    <div data-testid={`card-discrepancy-${d.id}`} style={{ animationDelay: `${i * 50}ms` }}
      className={`rise relative overflow-hidden rounded-lg border bg-card transition-opacity ${closed ? "opacity-70" : ""}`}>
      <span className={`absolute inset-y-0 left-0 w-1 ${closed ? "bg-muted-foreground/30" : sev.bar}`} />
      <div className="p-4 pl-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`font-mono text-[10px] font-semibold uppercase tracking-widest ${sev.cls}`}>{sev.label}</span>
          <span className="font-semibold">{d.fieldName}</span>
          {closed && <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-[11px] font-medium capitalize"><CheckCircle2 className="h-3 w-3" />{d.status}</span>}
        </div>
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {[[d.docALabel, d.docAValue], [d.docBLabel, d.docBValue]].map(([l, v], j) => (
            <div key={j} className="rounded border bg-muted/40 px-3 py-2">
              <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{l}</p>
              <p className={`font-mono text-sm ${closed ? "" : "font-semibold"}`}>{v}</p>
            </div>
          ))}
        </div>
        <p className="mt-3 text-sm">{d.explanation}</p>
        <p className="mt-1 text-sm text-muted-foreground"><span className="font-medium text-foreground">Action:</span> {d.recommendedAction}</p>
        {closed ? (
          <div className="mt-3 flex items-center justify-between gap-3 border-t pt-3">
            <p className="text-xs text-muted-foreground">{d.resolutionNote ? `Note: ${d.resolutionNote}` : "No note recorded."}</p>
            <button disabled={busy} data-testid={`button-reopen-${d.id}`} onClick={() => onUpdate(d.id, "open")} className="inline-flex shrink-0 items-center gap-1 text-xs font-medium hover:text-accent"><RotateCcw className="h-3.5 w-3.5" />Reopen</button>
          </div>
        ) : (
          <div className="mt-3 flex flex-col gap-2 border-t pt-3 sm:flex-row">
            <input data-testid={`input-note-${d.id}`} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Resolution note (optional)"
              className="h-8 flex-1 rounded border border-input bg-background px-3 text-xs outline-none focus:ring-2 focus:ring-ring" />
            <div className="flex gap-2">
              <button disabled={busy} data-testid={`button-resolve-${d.id}`} onClick={() => onUpdate(d.id, "resolved", note)} className="inline-flex items-center gap-1 rounded bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground disabled:opacity-50"><Check className="h-3.5 w-3.5" />Resolve</button>
              <button disabled={busy} data-testid={`button-dismiss-${d.id}`} onClick={() => onUpdate(d.id, "dismissed", note)} className="inline-flex items-center gap-1 rounded border px-3 py-1.5 text-xs font-medium disabled:opacity-50"><X className="h-3.5 w-3.5" />Dismiss</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function ShipmentPage() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const q = useGetShipment(id, { query: { enabled: !!id, queryKey: getGetShipmentQueryKey(id) } });
  const upd = useUpdateShipment();
  const del = useDeleteShipment();
  const updDisc = useUpdateDiscrepancy();
  const invalidate = useInvalidateFreight();
  const { toast } = useToast();
  const [, nav] = useLocation();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<Record<string, string>>({});
  const [docIdx, setDocIdx] = useState(0);
  const [confirmDel, setConfirmDel] = useState(false);
  const [filter, setFilter] = useState<"open" | "all">("open");

  if (q.isLoading) return <div className="space-y-4"><Skeleton className="h-28" /><div className="grid gap-4 lg:grid-cols-2"><Skeleton className="h-96" /><Skeleton className="h-96" /></div></div>;
  if (q.isError || !q.data) return (
    <div className="mx-auto max-w-md py-20 text-center">
      <AlertTriangle className="mx-auto h-8 w-8 text-destructive" />
      <p className="font-display mt-3 text-2xl font-bold">Packet not found</p>
      <p className="mt-1 text-sm text-muted-foreground">It may have been deleted or the link is wrong.</p>
      <div className="mt-4 flex justify-center gap-3"><button onClick={() => q.refetch()} data-testid="button-retry" className="rounded border px-3 py-1.5 text-sm">Retry</button><Link href="/" data-testid="link-back" className="rounded bg-primary px-3 py-1.5 text-sm text-primary-foreground">Back to queue</Link></div>
    </div>
  );
  const s = q.data;
  const open = s.discrepancies.filter((d) => d.status === "open");
  const shown = filter === "open" ? open : s.discrepancies;
  const doc = s.documents[docIdx] ?? s.documents[0];

  const startEdit = () => { setForm(Object.fromEntries(FIELDS.map((f) => [f.k, s[f.k as keyof ShipmentDetail] == null ? "" : String(s[f.k as keyof ShipmentDetail])]))); setEditing(true); };
  const save = () => {
    const data: ShipmentUpdate = {};
    FIELDS.forEach((f) => {
      const v = (form[f.k] ?? "").trim();
      (data as Record<string, unknown>)[f.k] = f.num ? (v === "" ? null : Number(v)) : (v === "" && ["shipper", "consignee", "originPort", "destinationPort"].includes(f.k) ? undefined : v || null);
    });
    upd.mutate({ id, data }, { onSuccess: () => { invalidate(id); setEditing(false); toast({ title: "Fields saved" }); }, onError: () => toast({ title: "Save failed" }) });
  };
  const setStatus = (st: ShipmentUpdateStatus) =>
    upd.mutate(
      { id, data: { status: st } },
      {
        onSuccess: () => {
          invalidate(id);
          toast({ title: st === "verified" ? "Shipment approved" : "Status updated" });
        },
        onError: (e) => {
          const msg =
            (e as { data?: { error?: string } })?.data?.error ??
            "Could not update shipment status.";
          toast({ title: "Approval blocked", description: msg });
        },
      },
    );
  const onDisc = (did: number, status: Discrepancy["status"], note?: string) =>
    updDisc.mutate({ id: did, data: { status, resolutionNote: note?.trim() || null } }, { onSuccess: () => { invalidate(id); toast({ title: status === "open" ? "Discrepancy reopened" : `Discrepancy ${status}` }); }, onError: () => toast({ title: "Update failed" }) });
  const copy = (t: string, label: string) => navigator.clipboard.writeText(t).then(() => toast({ title: `${label} copied` }));
  const rec = erpRecord(s);

  return (
    <div className="space-y-6">
      <div className="rise flex flex-col gap-4 rounded-lg bg-primary p-6 text-primary-foreground md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <Link href="/" data-testid="link-back-queue" className="inline-flex items-center gap-1 text-xs text-primary-foreground/60 hover:text-primary-foreground"><ArrowLeft className="h-3 w-3" />Queue</Link>
          <p className="mt-2 font-mono text-xs text-accent" data-testid="text-reference">{s.referenceNumber}</p>
          <h1 className="font-display text-3xl font-extrabold leading-tight md:text-4xl">{s.title}</h1>
          <p className="mt-1 text-sm text-primary-foreground/70">{s.originPort} → {s.destinationPort} · {s.documents.length} docs · confidence {pct(s.confidenceScore)}% · {s.minutesSaved} min saved</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded bg-white/90 p-0.5"><StatusPill status={s.status} /></span>
          {s.status !== "verified" ? (
            <button disabled={upd.isPending} data-testid="button-approve" onClick={() => setStatus("verified")} className="inline-flex items-center gap-1.5 rounded bg-accent px-3.5 py-2 text-sm font-semibold text-accent-foreground disabled:opacity-50"><CheckCircle2 className="h-4 w-4" />Approve</button>
          ) : (
            <button disabled={upd.isPending} data-testid="button-unapprove" onClick={() => setStatus("needs_review")} className="inline-flex items-center gap-1.5 rounded border border-white/25 px-3.5 py-2 text-sm"><RotateCcw className="h-4 w-4" />Return to review</button>
          )}
          {confirmDel ? (
            <span className="flex items-center gap-1 rounded border border-white/25 p-1 text-sm">
              <span className="px-2">Delete?</span>
              <button data-testid="button-confirm-delete" disabled={del.isPending} onClick={() => del.mutate({ id }, { onSuccess: () => { invalidate(); toast({ title: "Packet deleted" }); nav("/"); } })} className="rounded bg-destructive px-2 py-1 text-xs font-semibold">Delete</button>
              <button data-testid="button-cancel-delete" onClick={() => setConfirmDel(false)} className="rounded px-2 py-1 text-xs">Cancel</button>
            </span>
          ) : (
            <button data-testid="button-delete" onClick={() => setConfirmDel(true)} className="rounded border border-white/25 p-2 hover:bg-white/10"><Trash2 className="h-4 w-4" /></button>
          )}
        </div>
      </div>

      <p className="rise rounded-lg border-l-4 border-accent bg-card px-5 py-4 text-sm leading-relaxed" data-testid="text-ai-summary">{s.aiSummary}</p>

      <div className="grid gap-6 xl:grid-cols-[1.05fr_1fr]">
        <div className="space-y-6">
          <section className="rise rounded-lg border bg-card">
            <div className="flex items-center justify-between border-b px-5 py-3">
              <h2 className="font-display text-lg font-bold">Shipment record</h2>
              {editing ? (
                <div className="flex gap-2">
                  <button data-testid="button-cancel-edit" onClick={() => setEditing(false)} className="rounded border px-3 py-1 text-xs">Cancel</button>
                  <button data-testid="button-save-fields" disabled={upd.isPending} onClick={save} className="rounded bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground">{upd.isPending ? "Saving..." : "Save"}</button>
                </div>
              ) : <button data-testid="button-edit-fields" onClick={startEdit} className="inline-flex items-center gap-1 text-xs font-medium hover:text-accent"><Pencil className="h-3.5 w-3.5" />Edit</button>}
            </div>
            <dl className="grid grid-cols-1 sm:grid-cols-2">
              {FIELDS.map((f) => (
                <div key={f.k} className="border-b px-5 py-2.5 sm:odd:border-r">
                  <dt className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">{f.l}</dt>
                  {editing ? (
                    <input data-testid={`input-field-${f.k}`} type={f.num ? "number" : "text"} value={form[f.k] ?? ""} onChange={(e) => setForm((p) => ({ ...p, [f.k]: e.target.value }))}
                      className="mt-0.5 h-7 w-full rounded border border-input bg-background px-2 font-mono text-sm outline-none focus:ring-2 focus:ring-ring" />
                  ) : (
                    <dd data-testid={`text-field-${f.k}`} className="mt-0.5 truncate font-mono text-sm">{f.fmt ? f.fmt(s) : (s[f.k as keyof ShipmentDetail] as string | number | null) ?? "—"}</dd>
                  )}
                </div>
              ))}
              <div className="px-5 py-2.5 sm:col-span-2">
                <dt className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">HS codes</dt>
                <dd className="mt-1 flex flex-wrap gap-1">{s.hsCodes.length ? s.hsCodes.map((h) => <span key={h} className="rounded bg-secondary px-2 py-0.5 font-mono text-xs">{h}</span>) : "—"}</dd>
              </div>
            </dl>
          </section>

          <section className="rise rounded-lg border bg-card">
            <div className="flex flex-wrap gap-1 border-b p-2">
              {s.documents.map((d, i) => (
                <button key={d.id} data-testid={`tab-doc-${d.id}`} onClick={() => setDocIdx(i)} className={`rounded px-3 py-1.5 text-xs font-medium transition-colors ${i === docIdx ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"}`}>
                  <span className="font-mono">{DOC_CODES[d.docType]}</span> <span className="hidden sm:inline">{DOC_LABELS[d.docType]}</span>
                </button>
              ))}
            </div>
            {doc ? (
              <div className="grid md:grid-cols-2">
                <pre className="max-h-96 overflow-auto whitespace-pre-wrap border-b bg-muted/40 p-4 font-mono text-[11px] leading-relaxed md:border-b-0 md:border-r" data-testid="text-raw-doc">{doc.rawText}</pre>
                <div className="max-h-96 overflow-auto p-4">
                  <p className="mb-2 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">{doc.fileName}</p>
                  <dl className="space-y-1.5">
                    {Object.entries(doc.extractedFields).map(([k, v]) => (
                      <div key={k} className="flex justify-between gap-3 border-b border-dashed pb-1 text-xs"><dt className="text-muted-foreground">{k}</dt><dd className="text-right font-mono">{v ?? "—"}</dd></div>
                    ))}
                  </dl>
                </div>
              </div>
            ) : <p className="p-6 text-sm text-muted-foreground">No source documents stored.</p>}
          </section>
        </div>

        <div className="space-y-6">
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">Discrepancies <span className="font-mono text-sm text-muted-foreground">{open.length} open / {s.discrepancies.length}</span></h2>
              <div className="flex rounded border bg-card p-0.5 text-xs">
                {(["open", "all"] as const).map((f) => <button key={f} data-testid={`button-disc-filter-${f}`} onClick={() => setFilter(f)} className={`rounded-sm px-2.5 py-1 capitalize ${filter === f ? "bg-primary text-primary-foreground" : ""}`}>{f}</button>)}
              </div>
            </div>
            {shown.length ? shown.map((d, i) => <DiscrepancyCard key={d.id} d={d} i={i} onUpdate={onDisc} busy={updDisc.isPending} />) : (
              <div className="rise rounded-lg border bg-card p-10 text-center">
                <CheckCircle2 className="mx-auto h-10 w-10 text-[hsl(172_52%_34%)]" strokeWidth={1.5} />
                <p className="font-display mt-2 text-lg font-bold">Documents agree.</p>
                <p className="text-sm text-muted-foreground">{s.discrepancies.length ? "Every flag has been resolved or dismissed." : "No cross-document mismatches found."}</p>
              </div>
            )}
          </section>

          {s.correctionEmailDraft && (
            <section className="rise rounded-lg border bg-card">
              <div className="flex items-center justify-between border-b px-5 py-3">
                <h2 className="flex items-center gap-2 font-display text-lg font-bold"><Mail className="h-4 w-4 text-accent" />Correction email</h2>
                <button data-testid="button-copy-email" onClick={() => copy(s.correctionEmailDraft ?? "", "Email")} className="inline-flex items-center gap-1 text-xs font-medium hover:text-accent"><Copy className="h-3.5 w-3.5" />Copy</button>
              </div>
              <pre className="max-h-72 overflow-auto whitespace-pre-wrap p-5 font-sans text-sm leading-relaxed" data-testid="text-email-draft">{s.correctionEmailDraft}</pre>
            </section>
          )}

          <section className="rise rounded-lg border-2 border-primary bg-card p-5">
            <h2 className="font-display text-lg font-bold">ERP export</h2>
            <p className="text-xs text-muted-foreground">Normalized record, ready for CargoWise, Magaya or any ingest endpoint.</p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button data-testid="button-download-json" onClick={() => download(`${s.referenceNumber}.json`, JSON.stringify(rec, null, 2), "application/json")} className="inline-flex items-center justify-center gap-2 rounded bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground"><FileJson className="h-4 w-4" />JSON<Download className="h-3.5 w-3.5 opacity-60" /></button>
              <button data-testid="button-download-csv" onClick={() => download(`${s.referenceNumber}.csv`, toCsv(rec), "text/csv")} className="inline-flex items-center justify-center gap-2 rounded bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground"><FileSpreadsheet className="h-4 w-4" />CSV<Download className="h-3.5 w-3.5 opacity-60" /></button>
              <button data-testid="button-copy-json" onClick={() => copy(JSON.stringify(rec, null, 2), "JSON")} className="inline-flex items-center justify-center gap-1.5 rounded border px-3 py-2 text-xs"><Copy className="h-3.5 w-3.5" />Copy JSON</button>
              <button data-testid="button-copy-csv" onClick={() => copy(toCsv(rec), "CSV")} className="inline-flex items-center justify-center gap-1.5 rounded border px-3 py-2 text-xs"><Copy className="h-3.5 w-3.5" />Copy CSV</button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
