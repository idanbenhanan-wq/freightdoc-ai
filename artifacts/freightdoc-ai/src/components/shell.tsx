import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { Anchor, Calculator, HelpCircle, LayoutGrid, ScanLine, ShieldCheck } from "lucide-react";
import { useGetGovernanceState } from "@workspace/api-client-react";
import { STATUS_META } from "@/lib/freight";
import { OnboardingTour, shouldShowOnboarding } from "@/components/onboarding-tour";

export function StatusPill({ status }: { status: string }) {
  const m = STATUS_META[status] ?? STATUS_META.needs_review;
  return (
    <span data-testid={`status-${status}`} className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-wide ${m.cls}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${m.dot}`} />
      {m.label}
    </span>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const [loc] = useLocation();
  const gov = useGetGovernanceState();
  const paused = Boolean(gov.data?.killSwitchActive);
  const [tourOpen, setTourOpen] = useState(false);

  useEffect(() => {
    if (!shouldShowOnboarding()) return;
    const t = setTimeout(() => setTourOpen(true), 450);
    return () => clearTimeout(t);
  }, []);

  const nav = [
    { href: "/", label: "Operations", icon: LayoutGrid, active: loc === "/" },
    { href: "/analyze", label: "Analyze packet", icon: ScanLine, active: loc.startsWith("/analyze") },
    { href: "/governance", label: "Governance", icon: ShieldCheck, active: loc.startsWith("/governance") },
    { href: "/roi", label: "ROI", icon: Calculator, active: loc.startsWith("/roi") },
  ];
  return (
    <div className="min-h-[100dvh]">
      <header className="sticky top-0 z-40 bg-sidebar text-sidebar-foreground border-b border-sidebar-border">
        <div className="mx-auto flex h-14 max-w-[1400px] items-center gap-6 px-4 md:px-8">
          <Link href="/" data-testid="link-home" className="flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded bg-sidebar-primary text-sidebar-primary-foreground">
              <Anchor className="h-4 w-4" strokeWidth={2.5} />
            </span>
            <span className="font-display text-lg font-bold">FreightDoc<span className="text-sidebar-primary"> AI</span></span>
          </Link>
          <nav className="flex items-center gap-1">
            {nav.map((n) => (
              <Link key={n.href} href={n.href} data-testid={`link-nav-${n.href.replace("/", "") || "home"}`}
                className={`flex items-center gap-2 rounded px-3 py-1.5 text-sm transition-colors ${n.active ? "bg-sidebar-accent text-white" : "text-sidebar-foreground/70 hover:text-white"}`}>
                <n.icon className="h-4 w-4" /><span className="hidden sm:inline">{n.label}</span>
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <button
              type="button"
              data-testid="button-start-tour"
              onClick={() => setTourOpen(true)}
              className="inline-flex items-center gap-1.5 rounded border border-sidebar-border px-2.5 py-1 text-xs text-sidebar-foreground/75 transition-colors hover:border-sidebar-primary hover:text-white"
              title="Guided walkthrough"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Tour</span>
            </button>
            <Link
              href="/governance"
              data-testid="link-engine-status"
              className={`hidden items-center gap-2 font-mono text-[11px] uppercase tracking-widest md:flex ${
                paused ? "text-[hsl(356_85%_68%)]" : "text-sidebar-foreground/60 hover:text-white"
              }`}
            >
              <span className="relative flex h-2 w-2">
                {!paused && <span className="blip absolute inset-0 rounded-full bg-sidebar-primary" />}
                <span className={`relative h-2 w-2 rounded-full ${paused ? "bg-destructive" : "bg-sidebar-primary"}`} />
              </span>
              {paused ? "Engine paused — kill switch" : "Extraction engine online"}
            </Link>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[1400px] px-4 py-8 md:px-8">{children}</main>
      <footer className="mx-auto max-w-[1400px] border-t px-4 py-6 text-xs text-muted-foreground md:px-8 flex flex-wrap items-center justify-between gap-2">
        <span>© 2026 Idan Ben Hanan · FreightDoc AI · All Rights Reserved.</span>
        <span className="font-mono text-[10px] uppercase tracking-widest">
          Portfolio &amp; Evaluation Build
        </span>
      </footer>
      <OnboardingTour open={tourOpen} onClose={() => setTourOpen(false)} />
    </div>
  );
}
