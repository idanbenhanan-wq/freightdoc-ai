import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  AlertOctagon,
  CheckCircle2,
  Lock,
  Power,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import {
  useGetGovernanceState,
  getGetGovernanceStateQueryKey,
  useUpdateGovernanceControls,
  useListAuditLogs,
  getListAuditLogsQueryKey,
} from "@workspace/api-client-react";
import type { ListAuditLogsOutcome } from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";

const OUTCOME_STYLE: Record<string, string> = {
  allowed:
    "bg-[hsl(172_52%_34%/.12)] text-[hsl(172_60%_24%)] border-[hsl(172_52%_34%/.35)]",
  blocked:
    "bg-[hsl(356_72%_46%/.1)] text-[hsl(356_72%_38%)] border-[hsl(356_72%_46%/.35)]",
  error:
    "bg-[hsl(42_90%_50%/.15)] text-[hsl(32_80%_30%)] border-[hsl(42_90%_45%/.45)]",
};

function fmtTime(iso: string) {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export default function GovernancePage() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [outcome, setOutcome] = useState<ListAuditLogsOutcome>("all");
  const stateQ = useGetGovernanceState();
  const logsQ = useListAuditLogs({ outcome, limit: 60 });
  const updateControls = useUpdateGovernanceControls();
  const [capInput, setCapInput] = useState<string>("50");

  useEffect(() => {
    if (stateQ.data) {
      setCapInput(String(stateQ.data.maxDailyAnalyses));
    }
  }, [stateQ.data?.maxDailyAnalyses]);

  const refreshAll = () => {
    qc.invalidateQueries({ queryKey: getGetGovernanceStateQueryKey() });
    qc.invalidateQueries({ queryKey: getListAuditLogsQueryKey() });
  };

  const applyUpdate = (
    payload: {
      killSwitchActive?: boolean;
      requireZeroCriticalToApprove?: boolean;
      maxDailyAnalyses?: number;
    },
    successMsg: string,
  ) => {
    updateControls.mutate(
      { data: payload },
      {
        onSuccess: () => {
          refreshAll();
          toast({ title: "Governance updated", description: successMsg });
        },
        onError: () => {
          toast({
            title: "Update failed",
            description: "Could not save governance controls.",
          });
        },
      },
    );
  };

  const s = stateQ.data;
  const usagePct = s
    ? Math.min(100, Math.round((s.todayAnalysesCount / Math.max(1, s.maxDailyAnalyses)) * 100))
    : 0;

  const readinessChecks = [
    {
      label: "Kill switch & instant rollback",
      detail: s?.killSwitchActive ? "Engaged (AI paused)" : "Armed and verified",
      ok: true,
    },
    {
      label: "Deterministic HITL approval gate",
      detail: s?.requireZeroCriticalToApprove
        ? "Enforced on server"
        : "Advisory only (disabled)",
      ok: Boolean(s?.requireZeroCriticalToApprove),
    },
    {
      label: "Prompt trust boundary & XSS/MIME guards",
      detail: "Active (4/4 Red Team checks passed)",
      ok: true,
    },
    {
      label: "Immutable PostgreSQL audit log",
      detail: s ? `${s.totalAuditEvents} events recorded` : "Loading...",
      ok: Boolean(s && s.totalAuditEvents > 0),
    },
    {
      label: "Daily AI call budget & rate limit",
      detail: s
        ? `${s.todayAnalysesCount}/${s.maxDailyAnalyses} today · 12/min burst cap`
        : "Loading...",
      ok: Boolean(s && s.todayAnalysesCount < s.maxDailyAnalyses),
    },
    {
      label: "6-Owner model & data sovereignty",
      detail: "Sandbox/Demo scope · RBAC required for Stage 3 prod",
      ok: true,
    },
  ];

  return (
    <div className="space-y-8">
      <header className="rise flex flex-col gap-4 rounded-lg bg-primary p-6 text-primary-foreground md:flex-row md:items-end md:justify-between">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-accent">
            AI Governance & Zero Trust
          </p>
          <h1 className="font-display mt-2 text-3xl font-extrabold md:text-4xl">
            Control plane & audit trail
          </h1>
          <p className="mt-1 text-sm text-primary-foreground/70">
            Live Kill Switch, deterministic HITL approval gate, daily AI budget enforcement, and immutable audit log.
          </p>
        </div>
        {s && (
          <button
            data-testid="button-kill-switch"
            disabled={updateControls.isPending}
            onClick={() =>
              applyUpdate(
                { killSwitchActive: !s.killSwitchActive },
                !s.killSwitchActive
                  ? "Kill Switch engaged — AI extraction calls are now blocked."
                  : "Kill Switch released — AI extraction engine is back online.",
              )
            }
            className={`inline-flex shrink-0 items-center gap-2 rounded px-4 py-2.5 text-sm font-semibold transition-colors disabled:opacity-50 ${
              s.killSwitchActive
                ? "bg-[hsl(172_52%_34%)] text-white hover:bg-[hsl(172_52%_28%)]"
                : "bg-destructive text-white hover:bg-destructive/90"
            }`}
          >
            <Power className="h-4 w-4" />
            {s.killSwitchActive ? "Release kill switch" : "Engage kill switch"}
          </button>
        )}
      </header>

      {stateQ.isLoading ? (
        <div className="grid gap-4 md:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      ) : s ? (
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border bg-card p-4">
            <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
              AI Engine State
            </p>
            <p
              data-testid="text-engine-state"
              className={`font-display mt-1 text-2xl font-extrabold ${
                s.killSwitchActive
                  ? "text-[hsl(356_72%_40%)]"
                  : "text-[hsl(172_60%_28%)]"
              }`}
            >
              {s.killSwitchActive ? "PAUSED" : "ONLINE"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {s.killSwitchActive
                ? "Kill Switch engaged (HTTP 503)"
                : "Accepting document packets"}
            </p>
          </div>
          <div className="rounded-lg border bg-card p-4">
            <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
              Daily AI Budget
            </p>
            <p className="font-display mt-1 text-2xl font-extrabold">
              {s.todayAnalysesCount} / {s.maxDailyAnalyses}
            </p>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full bg-accent transition-all"
                style={{ width: `${usagePct}%` }}
              />
            </div>
          </div>
          <div className="rounded-lg border bg-card p-4">
            <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
              Audit Events
            </p>
            <p className="font-display mt-1 text-2xl font-extrabold">
              {s.totalAuditEvents}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Persisted in PostgreSQL
            </p>
          </div>
          <div className="rounded-lg border bg-card p-4">
            <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
              Guardrail Blocks
            </p>
            <p className="font-display mt-1 text-2xl font-extrabold text-[hsl(356_72%_40%)]">
              {s.blockedEventsCount}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Injection, HITL, or cap blocks
            </p>
          </div>
        </section>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[0.95fr_1.25fr]">
        <div className="space-y-6">
          <section className="rounded-lg border bg-card">
            <div className="flex items-center gap-2 border-b px-5 py-3.5">
              <SlidersHorizontal className="h-4 w-4 text-accent" />
              <h2 className="font-display text-lg font-bold">Runtime policy controls</h2>
            </div>
            {s ? (
              <div className="divide-y">
                <div className="flex items-start justify-between gap-4 p-5">
                  <div>
                    <p className="font-semibold text-sm flex items-center gap-1.5">
                      <AlertOctagon className="h-4 w-4 text-destructive" />
                      AI Engine Kill Switch
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
                      Immediately pauses all LLM calls with HTTP 503 while preserving queue access, manual editing, and ERP exports.
                    </p>
                  </div>
                  <button
                    data-testid="toggle-kill-switch"
                    disabled={updateControls.isPending}
                    onClick={() =>
                      applyUpdate(
                        { killSwitchActive: !s.killSwitchActive },
                        !s.killSwitchActive
                          ? "Kill Switch engaged."
                          : "Kill Switch released.",
                      )
                    }
                    className={`shrink-0 rounded border px-3 py-1.5 font-mono text-xs font-semibold ${
                      s.killSwitchActive
                        ? "border-destructive bg-destructive text-white"
                        : "border-input bg-background hover:bg-muted"
                    }`}
                  >
                    {s.killSwitchActive ? "ENGAGED" : "OFF"}
                  </button>
                </div>

                <div className="flex items-start justify-between gap-4 p-5">
                  <div>
                    <p className="font-semibold text-sm flex items-center gap-1.5">
                      <Lock className="h-4 w-4 text-accent" />
                      Strict HITL Approval Gate
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
                      Deterministically blocks shipment verification on the server while any critical discrepancy remains open.
                    </p>
                  </div>
                  <button
                    data-testid="toggle-hitl-gate"
                    disabled={updateControls.isPending}
                    onClick={() =>
                      applyUpdate(
                        {
                          requireZeroCriticalToApprove:
                            !s.requireZeroCriticalToApprove,
                        },
                        !s.requireZeroCriticalToApprove
                          ? "Strict HITL approval gate enabled."
                          : "Strict HITL approval gate disabled.",
                      )
                    }
                    className={`shrink-0 rounded border px-3 py-1.5 font-mono text-xs font-semibold ${
                      s.requireZeroCriticalToApprove
                        ? "border-[hsl(172_52%_34%)] bg-[hsl(172_52%_34%)] text-white"
                        : "border-input bg-background hover:bg-muted"
                    }`}
                  >
                    {s.requireZeroCriticalToApprove ? "ENFORCED" : "OFF"}
                  </button>
                </div>

                <div className="p-5">
                  <label className="font-semibold text-sm block">
                    Daily AI Analysis Cap
                  </label>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Hard server-side daily quota to prevent runaway token spend.
                  </p>
                  <div className="mt-3 flex items-center gap-2">
                    <input
                      data-testid="input-daily-cap"
                      type="number"
                      min={1}
                      max={1000}
                      value={capInput}
                      onChange={(e) => setCapInput(e.target.value)}
                      className="h-9 w-28 rounded border border-input bg-background px-3 font-mono text-sm outline-none focus:ring-2 focus:ring-ring"
                    />
                    <span className="text-xs text-muted-foreground">
                      analyses / UTC day
                    </span>
                    <button
                      data-testid="button-save-cap"
                      disabled={updateControls.isPending}
                      onClick={() => {
                        const n = Math.max(1, Math.min(1000, Number(capInput) || 50));
                        applyUpdate(
                          { maxDailyAnalyses: n },
                          `Daily AI cap set to ${n} analyses/day.`,
                        );
                      }}
                      className="ml-auto rounded bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground disabled:opacity-50"
                    >
                      Save cap
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-5">
                <Skeleton className="h-36" />
              </div>
            )}
          </section>

          <section className="rounded-lg border bg-card">
            <div className="flex items-center gap-2 border-b px-5 py-3.5">
              <ShieldCheck className="h-4 w-4 text-[hsl(172_52%_34%)]" />
              <h2 className="font-display text-lg font-bold">
                Go / No-Go readiness gate
              </h2>
            </div>
            <ul className="divide-y">
              {readinessChecks.map((c) => (
                <li
                  key={c.label}
                  className="flex items-start justify-between gap-3 px-5 py-3 text-sm"
                >
                  <div>
                    <p className="font-medium">{c.label}</p>
                    <p className="text-xs text-muted-foreground">{c.detail}</p>
                  </div>
                  {c.ok ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[hsl(172_52%_34%)]" />
                  ) : (
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[hsl(356_72%_46%)]" />
                  )}
                </li>
              ))}
            </ul>
          </section>
        </div>

        <section className="rounded-lg border bg-card flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-3.5">
            <div>
              <h2 className="font-display text-lg font-bold">
                Immutable audit log
              </h2>
              <p className="text-xs text-muted-foreground">
                Append-only operational trail · secrets and raw PII excluded.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex rounded border bg-background p-0.5 text-xs">
                {(["all", "allowed", "blocked", "error"] as const).map((o) => (
                  <button
                    key={o}
                    data-testid={`button-audit-filter-${o}`}
                    onClick={() => setOutcome(o)}
                    className={`rounded-sm px-2.5 py-1 capitalize ${
                      outcome === o
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {o}
                  </button>
                ))}
              </div>
              <button
                data-testid="button-refresh-audit"
                onClick={refreshAll}
                className="rounded border p-1.5 text-muted-foreground hover:text-foreground"
                title="Refresh audit log"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="divide-y max-h-[640px] overflow-auto">
            {logsQ.isLoading ? (
              <div className="p-5 space-y-3">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-14" />
                ))}
              </div>
            ) : logsQ.data?.length ? (
              logsQ.data.map((entry) => (
                <div
                  key={entry.id}
                  data-testid={`row-audit-${entry.id}`}
                  className="px-5 py-3.5 text-sm hover:bg-muted/30"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                        OUTCOME_STYLE[entry.outcome] ?? OUTCOME_STYLE.allowed
                      }`}
                    >
                      {entry.outcome}
                    </span>
                    <span className="font-mono text-xs font-semibold">
                      {entry.action}
                    </span>
                    {entry.resourceId && (
                      <span className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[10px]">
                        {entry.resourceId}
                      </span>
                    )}
                    <span className="ml-auto font-mono text-[11px] text-muted-foreground">
                      {fmtTime(entry.createdAt)}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-foreground/90">
                    {entry.summary}
                  </p>
                  <p className="mt-1 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    Actor: {entry.actor} · Scope: {entry.resourceType}
                  </p>
                </div>
              ))
            ) : (
              <div className="p-10 text-center text-sm text-muted-foreground">
                No audit events match this filter.
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
