import { useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { Check, FileText, ImagePlus, Plus, Radar, ScanLine, Trash2, Upload, AlertTriangle } from "lucide-react";
import { useListSamples, useAnalyzeShipment } from "@workspace/api-client-react";
import type { DocumentInput, DocumentInputDocType } from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { DOC_CODES, DOC_LABELS, useInvalidateFreight } from "@/lib/freight";
import { useToast } from "@/hooks/use-toast";

type Draft = DocumentInput & { key: number };
const TYPES = Object.keys(DOC_LABELS) as DocumentInputDocType[];
const STAGES = ["Reading document text and images", "Extracting B/L, invoice and packing fields", "Cross-referencing weights, counts and values", "Checking HS codes and Incoterms", "Drafting correction email"];

function Progress({ docs }: { docs: DocumentInput[] }) {
  const [stage, setStage] = useState(0);
  useEffect(() => { const t = setInterval(() => setStage((s) => Math.min(s + 1, STAGES.length - 1)), 2600); return () => clearInterval(t); }, []);
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-sidebar/90 p-4 backdrop-blur-sm" data-testid="status-analyzing">
      <div className="rise w-full max-w-lg rounded-lg border border-sidebar-border bg-sidebar p-8 text-sidebar-foreground">
        <div className="relative mx-auto h-36 w-36">
          <div className="absolute inset-0 rounded-full border border-sidebar-primary/30" />
          <div className="absolute inset-6 rounded-full border border-sidebar-primary/20" />
          <div className="absolute inset-12 rounded-full border border-sidebar-primary/20" />
          <div className="sweep absolute inset-0 rounded-full" style={{ background: "conic-gradient(from 0deg, hsl(14 92% 54% / .45), transparent 25%)" }} />
          {docs.slice(0, 4).map((d, i) => (
            <span key={i} className="absolute font-mono text-[10px] text-sidebar-primary" style={{ left: `${[18, 70, 60, 12][i]}%`, top: `${[22, 30, 72, 64][i]}%` }}>{DOC_CODES[d.docType]}</span>
          ))}
          <Radar className="absolute left-1/2 top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 text-sidebar-primary" />
        </div>
        <p className="font-display mt-6 text-center text-xl font-bold">Reconciling {docs.length} document{docs.length > 1 ? "s" : ""}</p>
        <ul className="mt-5 space-y-2.5">
          {STAGES.map((s, i) => (
            <li key={s} className={`flex items-center gap-3 text-sm transition-opacity duration-500 ${i > stage ? "opacity-30" : "opacity-100"}`}>
              <span className={`grid h-5 w-5 place-items-center rounded-full border ${i < stage ? "border-sidebar-primary bg-sidebar-primary" : "border-sidebar-foreground/30"}`}>
                {i < stage ? <Check className="h-3 w-3" /> : i === stage ? <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-sidebar-primary" /> : null}
              </span>
              {s}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export default function Analyze() {
  const samples = useListSamples();
  const analyze = useAnalyzeShipment();
  const invalidate = useInvalidateFreight();
  const [, nav] = useLocation();
  const { toast } = useToast();
  const keyRef = useRef(1);
  const [title, setTitle] = useState("");
  const [docs, setDocs] = useState<Draft[]>([{ key: 0, docType: "bill_of_lading", fileName: "bill-of-lading.txt", content: "", imageDataUrl: null }]);
  const [running, setRunning] = useState<DocumentInput[] | null>(null);

  const run = (documents: DocumentInput[], referenceTitle?: string) => {
    setRunning(documents);
    analyze.mutate({ data: { referenceTitle: referenceTitle || null, documents } }, {
      onSuccess: (d) => { invalidate(d.id); toast({ title: "Packet reconciled", description: `${d.discrepancies.length} discrepancies flagged on ${d.referenceNumber}.` }); nav(`/shipments/${d.id}`); },
      onError: (e) => { setRunning(null); toast({ title: "Analysis failed", description: (e as { data?: { error?: string } })?.data?.error ?? "The extraction engine could not process this packet." }); },
    });
  };

  const patch = (key: number, p: Partial<Draft>) => setDocs((ds) => ds.map((d) => (d.key === key ? { ...d, ...p } : d)));
  const addDoc = () => {
    const used = docs.map((d) => d.docType);
    const t = TYPES.find((x) => !used.includes(x)) ?? "commercial_invoice";
    setDocs((ds) => [...ds, { key: keyRef.current++, docType: t, fileName: `${t.replace(/_/g, "-")}.txt`, content: "", imageDataUrl: null }]);
  };
  const onFile = (key: number, f: File) => {
    const r = new FileReader();
    if (f.type.startsWith("image/")) {
      r.onload = () => patch(key, { fileName: f.name, imageDataUrl: String(r.result), content: `[Image upload: ${f.name}]` });
      r.readAsDataURL(f);
    } else {
      r.onload = () => patch(key, { fileName: f.name, content: String(r.result), imageDataUrl: null });
      r.readAsText(f);
    }
  };
  const valid = docs.filter((d) => d.content.trim() || d.imageDataUrl);

  return (
    <div className="space-y-10">
      {running && <Progress docs={running} />}
      <header className="rise">
        <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-accent">Intake</p>
        <h1 className="font-display mt-2 text-4xl font-extrabold md:text-5xl">Feed the packet. Get the truth.</h1>
      </header>

      <section className="rise" style={{ animationDelay: "80ms" }}>
        <h2 className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">One-click sample packets</h2>
        <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {samples.isLoading ? Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-44" />) : samples.isError ? (
            <div className="rounded-lg border bg-card p-5 text-sm">Samples unavailable. <button className="underline" onClick={() => samples.refetch()} data-testid="button-retry-samples">Retry</button></div>
          ) : samples.data?.map((p, i) => (
            <button key={p.id} data-testid={`button-sample-${p.id}`} disabled={analyze.isPending} onClick={() => run(p.documents, p.title)}
              style={{ animationDelay: `${120 + i * 60}ms` }}
              className="rise group flex flex-col rounded-lg border bg-card p-5 text-left transition-all hover:-translate-y-0.5 hover:border-accent/60 disabled:opacity-60">
              <span className="font-mono text-[11px] text-accent">{p.lane}</span>
              <span className="font-display mt-1 text-lg font-bold leading-tight">{p.title}</span>
              <span className="mt-2 line-clamp-2 text-sm text-muted-foreground">{p.description}</span>
              <span className="mt-3 flex flex-wrap gap-1">{p.documents.map((d, j) => <span key={j} className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[10px]">{DOC_CODES[d.docType]}</span>)}</span>
              <span className="mt-auto flex items-center justify-between border-t pt-3 mt-4 text-xs">
                <span className="text-muted-foreground">{p.expectedOutcome}</span>
                <ScanLine className="h-4 w-4 shrink-0 text-accent transition-transform group-hover:scale-110" />
              </span>
            </button>
          ))}
        </div>
      </section>

      <section className="rise space-y-4" style={{ animationDelay: "160ms" }}>
        <div className="flex items-center justify-between">
          <h2 className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">Or bring your own documents</h2>
        </div>
        <input data-testid="input-reference-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Reference title (optional) — e.g. Busan to Rotterdam, PO 44817"
          className="h-11 w-full rounded border border-input bg-card px-4 text-sm outline-none focus:ring-2 focus:ring-ring" />
        <div className="grid gap-4 lg:grid-cols-2">
          {docs.map((d) => (
            <div key={d.key} className="rise rounded-lg border bg-card" data-testid={`card-doc-${d.key}`}>
              <div className="flex items-center gap-2 border-b px-3 py-2">
                <FileText className="h-4 w-4 text-muted-foreground" />
                <select data-testid={`select-doctype-${d.key}`} value={d.docType} onChange={(e) => patch(d.key, { docType: e.target.value as DocumentInputDocType })}
                  className="rounded bg-transparent text-sm font-medium outline-none">
                  {TYPES.map((t) => <option key={t} value={t}>{DOC_LABELS[t]}</option>)}
                </select>
                <input value={d.fileName} onChange={(e) => patch(d.key, { fileName: e.target.value })} data-testid={`input-filename-${d.key}`}
                  className="min-w-0 flex-1 bg-transparent font-mono text-xs text-muted-foreground outline-none" />
                <label className="cursor-pointer rounded p-1.5 hover:bg-muted" title="Upload .txt/.csv/.json or image">
                  <Upload className="h-4 w-4" />
                  <input type="file" accept=".txt,.csv,.json,image/*" className="hidden" data-testid={`input-file-${d.key}`} onChange={(e) => e.target.files?.[0] && onFile(d.key, e.target.files[0])} />
                </label>
                {docs.length > 1 && <button data-testid={`button-remove-doc-${d.key}`} onClick={() => setDocs((ds) => ds.filter((x) => x.key !== d.key))} className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-destructive"><Trash2 className="h-4 w-4" /></button>}
              </div>
              {d.imageDataUrl ? (
                <div className="relative p-3">
                  <img src={d.imageDataUrl} alt={d.fileName} className="max-h-56 w-full rounded object-contain bg-muted" />
                  <button onClick={() => patch(d.key, { imageDataUrl: null, content: "" })} data-testid={`button-clear-image-${d.key}`} className="absolute right-5 top-5 rounded bg-card px-2 py-1 text-xs shadow">Remove image</button>
                </div>
              ) : (
                <textarea data-testid={`textarea-content-${d.key}`} value={d.content} onChange={(e) => patch(d.key, { content: e.target.value })} rows={9}
                  placeholder={`Paste ${DOC_LABELS[d.docType]} text, or upload a file / scan above.`}
                  className="w-full resize-y bg-transparent p-4 font-mono text-xs leading-relaxed outline-none" />
              )}
            </div>
          ))}
          {docs.length < 6 && (
            <button onClick={addDoc} data-testid="button-add-doc" className="grid min-h-40 place-items-center rounded-lg border-2 border-dashed text-sm text-muted-foreground transition-colors hover:border-accent hover:text-accent">
              <span className="flex flex-col items-center gap-2"><span className="flex gap-1"><Plus className="h-5 w-5" /><ImagePlus className="h-5 w-5" /></span>Add document</span>
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-primary px-5 py-4 text-primary-foreground">
          <span className="text-sm">{valid.length ? <>{valid.length} document{valid.length > 1 ? "s" : ""} ready for reconciliation</> : <span className="flex items-center gap-2 opacity-70"><AlertTriangle className="h-4 w-4" />Add document content to begin</span>}</span>
          <button data-testid="button-run-analysis" disabled={!valid.length || analyze.isPending} onClick={() => run(valid.map(({ key: _k, ...rest }) => rest), title.trim())}
            className="inline-flex items-center gap-2 rounded bg-accent px-5 py-2.5 text-sm font-semibold text-accent-foreground transition-transform hover:-translate-y-0.5 disabled:opacity-40 disabled:hover:translate-y-0">
            <ScanLine className="h-4 w-4" /> Run extraction & verification
          </button>
        </div>
      </section>
    </div>
  );
}
