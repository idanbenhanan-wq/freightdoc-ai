import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { ArrowLeft, ArrowRight, Check, Sparkles, X } from "lucide-react";

const STORAGE_KEY = "freightdoc_onboarding_seen_v1";

interface TourStep {
  targetTestId: string;
  route: string;
  eyebrow: string;
  title: string;
  body: string;
}

const STEPS: TourStep[] = [
  {
    targetTestId: "link-nav-home",
    route: "/",
    eyebrow: "Step 1 of 4 · Operations",
    title: "Live shipment queue & KPIs",
    body: "Track every freight packet, caught customs discrepancies, and average AI confidence in one view. Click any row to inspect fields, source documents, and ERP export.",
  },
  {
    targetTestId: "link-nav-analyze",
    route: "/analyze",
    eyebrow: "Step 2 of 4 · Live AI Extraction",
    title: "Analyze real or sample packets",
    body: "Upload B/Ls, commercial invoices, packing lists, or scanned images — or launch a one-click sample packet to see live cross-document reconciliation and auto-drafted fix emails.",
  },
  {
    targetTestId: "link-nav-governance",
    route: "/governance",
    eyebrow: "Step 3 of 4 · Zero Trust & HITL",
    title: "Kill Switch, HITL Gate & Audit Log",
    body: "Pause the AI engine instantly with the Kill Switch (HTTP 503), enforce the deterministic HITL approval gate, manage daily AI caps, and inspect the immutable PostgreSQL audit log.",
  },
  {
    targetTestId: "link-nav-roi",
    route: "/roi",
    eyebrow: "Step 4 of 4 · Business Case",
    title: "Interactive ROI simulator",
    body: "Model annual labor savings, avoided customs demurrage, and payback period by adjusting monthly packet volume and desk hourly cost — then copy the summary in one click.",
  },
];

export function OnboardingTour({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [stepIdx, setStepIdx] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [, nav] = useLocation();

  const step = STEPS[stepIdx];

  useEffect(() => {
    if (!open) return;
    setStepIdx(0);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const updatePosition = () => {
      const el = document.querySelector(
        `[data-testid="${step.targetTestId}"]`,
      ) as HTMLElement | null;
      if (el) {
        setRect(el.getBoundingClientRect());
      } else {
        setRect(null);
      }
    };

    updatePosition();
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, stepIdx, step.targetTestId]);

  const finish = () => {
    try {
      localStorage.setItem(STORAGE_KEY, "1");
    } catch {
      // ignore storage errors in restricted contexts
    }
    onClose();
  };

  const goTo = (nextIdx: number) => {
    setStepIdx(nextIdx);
    nav(STEPS[nextIdx].route);
  };

  if (!open) return null;

  const bubbleWidth = 340;
  const rawLeft = rect ? rect.left + rect.width / 2 - bubbleWidth / 2 : 24;
  const clampedLeft = Math.max(
    16,
    Math.min(
      typeof window !== "undefined" ? window.innerWidth - bubbleWidth - 16 : 24,
      rawLeft,
    ),
  );
  const top = rect ? rect.bottom + 14 : 76;
  const arrowLeft = rect
    ? Math.max(24, Math.min(bubbleWidth - 28, rect.left + rect.width / 2 - clampedLeft))
    : 40;

  return (
    <div className="fixed inset-0 z-50 pointer-events-none" data-testid="onboarding-tour">
      {/* Soft backdrop */}
      <div
        className="fixed inset-0 bg-sidebar/45 backdrop-blur-[1px] pointer-events-auto"
        onClick={finish}
      />

      {/* Spotlight ring over the highlighted nav item */}
      {rect && (
        <div
          className="fixed rounded-md ring-2 ring-accent shadow-[0_0_0_4px_rgba(232,85,37,0.28)] pointer-events-none transition-all duration-200"
          style={{
            top: rect.top - 4,
            left: rect.left - 4,
            width: rect.width + 8,
            height: rect.height + 8,
          }}
        />
      )}

      {/* Callout balloon */}
      <div
        role="dialog"
        aria-label={step.title}
        data-testid="onboarding-balloon"
        className="fixed pointer-events-auto rounded-xl border border-sidebar-border bg-card text-card-foreground shadow-2xl transition-all duration-200"
        style={{
          top,
          left: clampedLeft,
          width: bubbleWidth,
        }}
      >
        {/* Pointer arrow */}
        <div
          className="absolute -top-2 h-4 w-4 rotate-45 border-l border-t border-sidebar-border bg-card"
          style={{ left: arrowLeft - 8 }}
        />

        <div className="relative p-5">
          <div className="flex items-start justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-widest text-accent">
              <Sparkles className="h-3 w-3" />
              {step.eyebrow}
            </span>
            <button
              type="button"
              onClick={finish}
              data-testid="button-tour-close"
              className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
              aria-label="Close tour"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <h3 className="font-display mt-2 text-lg font-bold leading-snug">
            {step.title}
          </h3>
          <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
            {step.body}
          </p>

          <div className="mt-4 flex items-center justify-between gap-2 border-t pt-3">
            <div className="flex items-center gap-1.5">
              {STEPS.map((s, i) => (
                <span
                  key={s.targetTestId}
                  className={`h-1.5 rounded-full transition-all ${
                    i === stepIdx ? "w-5 bg-accent" : "w-1.5 bg-muted-foreground/30"
                  }`}
                />
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              {stepIdx > 0 ? (
                <button
                  type="button"
                  data-testid="button-tour-prev"
                  onClick={() => goTo(stepIdx - 1)}
                  className="inline-flex items-center gap-1 rounded border px-2.5 py-1 text-xs font-medium hover:bg-muted"
                >
                  <ArrowLeft className="h-3 w-3" />
                  Back
                </button>
              ) : (
                <button
                  type="button"
                  data-testid="button-tour-skip"
                  onClick={finish}
                  className="rounded px-2.5 py-1 text-xs text-muted-foreground hover:text-foreground"
                >
                  Skip
                </button>
              )}

              {stepIdx < STEPS.length - 1 ? (
                <button
                  type="button"
                  data-testid="button-tour-next"
                  onClick={() => goTo(stepIdx + 1)}
                  className="inline-flex items-center gap-1 rounded bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground hover:opacity-90"
                >
                  Next
                  <ArrowRight className="h-3 w-3" />
                </button>
              ) : (
                <button
                  type="button"
                  data-testid="button-tour-finish"
                  onClick={finish}
                  className="inline-flex items-center gap-1 rounded bg-accent px-3 py-1 text-xs font-semibold text-accent-foreground hover:opacity-90"
                >
                  <Check className="h-3 w-3" />
                  Got it
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function shouldShowOnboarding(): boolean {
  try {
    return !localStorage.getItem(STORAGE_KEY);
  } catch {
    return false;
  }
}
