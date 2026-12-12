import { useState } from "react";
import {
  ArrowDownRight,
  Calculator,
  Clock,
  Copy,
  DollarSign,
  ShieldAlert,
  TrendingUp,
} from "lucide-react";
import { useGetShipmentsSummary } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";

interface Preset {
  id: string;
  label: string;
  packetsPerMonth: number;
  minutesPerPacket: number;
  hourlyCostUsd: number;
  criticalErrorRatePct: number;
  avgDemurrageCostUsd: number;
  platformMonthlyUsd: number;
}

const PRESETS: Preset[] = [
  {
    id: "boutique",
    label: "Boutique Forwarder (150/mo)",
    packetsPerMonth: 150,
    minutesPerPacket: 22,
    hourlyCostUsd: 42,
    criticalErrorRatePct: 4,
    avgDemurrageCostUsd: 450,
    platformMonthlyUsd: 650,
  },
  {
    id: "midsize",
    label: "Mid-Size Desk (600/mo)",
    packetsPerMonth: 600,
    minutesPerPacket: 24,
    hourlyCostUsd: 48,
    criticalErrorRatePct: 5,
    avgDemurrageCostUsd: 550,
    platformMonthlyUsd: 1500,
  },
  {
    id: "enterprise",
    label: "Enterprise 3PL (2,500/mo)",
    packetsPerMonth: 2500,
    minutesPerPacket: 25,
    hourlyCostUsd: 55,
    criticalErrorRatePct: 5,
    avgDemurrageCostUsd: 650,
    platformMonthlyUsd: 4200,
  },
];

function fmtMoney(n: number) {
  return n.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  });
}

function fmtMoney2(n: number) {
  return n.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function RoiPage() {
  const { toast } = useToast();
  const summaryQ = useGetShipmentsSummary();

  const [activePreset, setActivePreset] = useState<string>("midsize");
  const [packetsPerMonth, setPacketsPerMonth] = useState(600);
  const [minutesPerPacket, setMinutesPerPacket] = useState(24);
  const [hourlyCostUsd, setHourlyCostUsd] = useState(48);
  const [automationCoveragePct, setAutomationCoveragePct] = useState(85);
  const [criticalErrorRatePct, setCriticalErrorRatePct] = useState(5);
  const [avgDemurrageCostUsd, setAvgDemurrageCostUsd] = useState(550);
  const [platformMonthlyUsd, setPlatformMonthlyUsd] = useState(1500);

  const applyPreset = (p: Preset) => {
    setActivePreset(p.id);
    setPacketsPerMonth(p.packetsPerMonth);
    setMinutesPerPacket(p.minutesPerPacket);
    setHourlyCostUsd(p.hourlyCostUsd);
    setCriticalErrorRatePct(p.criticalErrorRatePct);
    setAvgDemurrageCostUsd(p.avgDemurrageCostUsd);
    setPlatformMonthlyUsd(p.platformMonthlyUsd);
  };

  // Core financial model
  const annualPackets = packetsPerMonth * 12;
  const coverage = automationCoveragePct / 100;
  const manualAnnualHours = (annualPackets * minutesPerPacket) / 60;
  const hoursSavedPerYear = manualAnnualHours * coverage;
  const fteEquivalent = hoursSavedPerYear / 2000;

  const manualAnnualLaborCost = manualAnnualHours * hourlyCostUsd;
  const annualLaborSavings = hoursSavedPerYear * hourlyCostUsd;

  // Avoided customs holds, demurrage & amendment fees (assume 75% of critical errors caught pre-arrival)
  const criticalIncidentsPerYear =
    annualPackets * (criticalErrorRatePct / 100);
  const avoidedDemurrageSavings =
    criticalIncidentsPerYear * 0.75 * avgDemurrageCostUsd;

  const grossAnnualBenefit = annualLaborSavings + avoidedDemurrageSavings;
  const annualPlatformCost = platformMonthlyUsd * 12;
  const netAnnualSavings = grossAnnualBenefit - annualPlatformCost;
  const roiMultiple =
    annualPlatformCost > 0 ? grossAnnualBenefit / annualPlatformCost : 0;
  const paybackWeeks =
    grossAnnualBenefit > 0 ? (annualPlatformCost / grossAnnualBenefit) * 52 : 0;

  const manualCostPerPacket = (minutesPerPacket / 60) * hourlyCostUsd;
  const aiRemainingLaborPerPacket = manualCostPerPacket * (1 - coverage);
  const aiPlatformPerPacket =
    packetsPerMonth > 0 ? platformMonthlyUsd / packetsPerMonth : 0;
  const totalAiCostPerPacket = aiRemainingLaborPerPacket + aiPlatformPerPacket;
  const unitCostReductionPct =
    manualCostPerPacket > 0
      ? Math.max(
          0,
          Math.round(
            ((manualCostPerPacket - totalAiCostPerPacket) /
              manualCostPerPacket) *
              100,
          ),
        )
      : 0;

  const manualBarWidth = 100;
  const aiBarWidth =
    manualAnnualLaborCost > 0
      ? Math.min(
          100,
          Math.max(
            8,
            Math.round(
              ((manualAnnualLaborCost - annualLaborSavings + annualPlatformCost) /
                manualAnnualLaborCost) *
                100,
            ),
          ),
        )
      : 30;

  const copyBusinessCase = () => {
    const text = [
      `FreightDoc AI — Illustrative ROI Simulation (Adjustable Model)`,
      `Assumed Volume: ${packetsPerMonth.toLocaleString()} shipment packets/month (${annualPackets.toLocaleString()}/year) · ${minutesPerPacket} min/packet @ $${hourlyCostUsd}/hr`,
      `Modeled Net Annual Savings: ${fmtMoney(netAnnualSavings)} (${roiMultiple.toFixed(1)}x ROI, ${paybackWeeks.toFixed(1)} weeks payback)`,
      `Modeled Labor Reclaimed: ${Math.round(hoursSavedPerYear).toLocaleString()} hrs/yr (${fteEquivalent.toFixed(1)} FTE) = ${fmtMoney(annualLaborSavings)}/yr`,
      `Modeled Avoided Demurrage & Rework: ${fmtMoney(avoidedDemurrageSavings)}/yr`,
      `Modeled Cost per Packet: ${fmtMoney2(manualCostPerPacket)} manual -> ${fmtMoney2(totalAiCostPerPacket)} with FreightDoc AI (${unitCostReductionPct}% reduction)`,
    ].join("\n");
    navigator.clipboard.writeText(text).then(() => {
      toast({
        title: "ROI simulation copied",
        description: "Ready to paste into an email, slide, or proposal.",
      });
    });
  };

  return (
    <div className="space-y-8">
      <header className="rise flex flex-col gap-4 rounded-lg bg-primary p-6 text-primary-foreground md:flex-row md:items-end md:justify-between">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-accent">
            Interactive ROI Simulation
          </p>
          <h1 className="font-display mt-2 text-3xl font-extrabold md:text-4xl">
            Freight desk ROI calculator
          </h1>
          <p className="mt-1 text-sm text-primary-foreground/70">
            Interactive model — adjust assumptions below to simulate annual labor savings, avoided customs demurrage, and payback period for your desk.
          </p>
        </div>
        <button
          data-testid="button-copy-roi"
          onClick={copyBusinessCase}
          className="inline-flex shrink-0 items-center gap-2 rounded bg-accent px-4 py-2.5 text-sm font-semibold text-accent-foreground transition-transform hover:-translate-y-0.5"
        >
          <Copy className="h-4 w-4" />
          Copy executive summary
        </button>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground mr-2">
          Desk profile:
        </span>
        {PRESETS.map((p) => (
          <button
            key={p.id}
            data-testid={`button-preset-${p.id}`}
            onClick={() => applyPreset(p)}
            className={`rounded border px-3 py-1.5 text-xs font-medium transition-colors ${
              activePreset === p.id
                ? "border-primary bg-primary text-primary-foreground"
                : "bg-card text-foreground hover:border-accent"
            }`}
          >
            {p.label}
          </button>
        ))}
        {summaryQ.data && summaryQ.data.totalShipments > 0 && (
          <span className="ml-auto font-mono text-[11px] text-muted-foreground">
            Live queue avg:{" "}
            {Math.round(
              (summaryQ.data.totalHoursSaved * 60) /
                summaryQ.data.totalShipments,
            )}{" "}
            min saved/packet
          </span>
        )}
      </div>

      <div className="grid gap-6 xl:grid-cols-[0.95fr_1.15fr]">
        <section className="rounded-lg border bg-card p-6 space-y-5">
          <div className="flex items-center gap-2 border-b pb-3">
            <Calculator className="h-4 w-4 text-accent" />
            <h2 className="font-display text-lg font-bold">
              Operational assumptions
            </h2>
          </div>

          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-sm">
                <label className="font-medium">
                  Shipment packets per month
                </label>
                <span
                  data-testid="val-packets"
                  className="font-mono font-semibold text-accent"
                >
                  {packetsPerMonth.toLocaleString()}
                </span>
              </div>
              <input
                data-testid="slider-packets"
                type="range"
                min={50}
                max={5000}
                step={50}
                value={packetsPerMonth}
                onChange={(e) => {
                  setActivePreset("custom");
                  setPacketsPerMonth(Number(e.target.value));
                }}
                className="mt-2 w-full accent-[hsl(14_92%_54%)]"
              />
              <div className="flex justify-between font-mono text-[10px] text-muted-foreground">
                <span>50</span>
                <span>2,500</span>
                <span>5,000</span>
              </div>
            </div>

            <div>
              <div className="flex justify-between text-sm">
                <label className="font-medium">
                  Manual review time per packet
                </label>
                <span className="font-mono font-semibold">
                  {minutesPerPacket} min
                </span>
              </div>
              <input
                data-testid="slider-minutes"
                type="range"
                min={10}
                max={45}
                step={1}
                value={minutesPerPacket}
                onChange={(e) => {
                  setActivePreset("custom");
                  setMinutesPerPacket(Number(e.target.value));
                }}
                className="mt-2 w-full accent-[hsl(14_92%_54%)]"
              />
            </div>

            <div>
              <div className="flex justify-between text-sm">
                <label className="font-medium">
                  Blended ops analyst hourly cost
                </label>
                <span className="font-mono font-semibold">
                  ${hourlyCostUsd}/hr
                </span>
              </div>
              <input
                data-testid="slider-hourly"
                type="range"
                min={25}
                max={95}
                step={1}
                value={hourlyCostUsd}
                onChange={(e) => {
                  setActivePreset("custom");
                  setHourlyCostUsd(Number(e.target.value));
                }}
                className="mt-2 w-full accent-[hsl(14_92%_54%)]"
              />
            </div>

            <div>
              <div className="flex justify-between text-sm">
                <label className="font-medium">
                  AI time reduction (with HITL review)
                </label>
                <span className="font-mono font-semibold">
                  {automationCoveragePct}%
                </span>
              </div>
              <input
                data-testid="slider-coverage"
                type="range"
                min={60}
                max={95}
                step={5}
                value={automationCoveragePct}
                onChange={(e) =>
                  setAutomationCoveragePct(Number(e.target.value))
                }
                className="mt-2 w-full accent-[hsl(14_92%_54%)]"
              />
            </div>

            <div className="grid gap-4 pt-2 border-t sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-muted-foreground">
                  Critical discrepancy rate (%)
                </label>
                <input
                  data-testid="input-error-rate"
                  type="number"
                  min={0}
                  max={25}
                  value={criticalErrorRatePct}
                  onChange={(e) =>
                    setCriticalErrorRatePct(
                      Math.max(0, Math.min(25, Number(e.target.value) || 0)),
                    )
                  }
                  className="mt-1 h-9 w-full rounded border border-input bg-background px-3 font-mono text-sm outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-muted-foreground">
                  Avg demurrage / amendment cost ($)
                </label>
                <input
                  data-testid="input-demurrage"
                  type="number"
                  min={0}
                  max={5000}
                  step={50}
                  value={avgDemurrageCostUsd}
                  onChange={(e) =>
                    setAvgDemurrageCostUsd(
                      Math.max(0, Number(e.target.value) || 0),
                    )
                  }
                  className="mt-1 h-9 w-full rounded border border-input bg-background px-3 font-mono text-sm outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-sm">
                <label className="font-medium">
                  Estimated monthly platform + AI cost
                </label>
                <span className="font-mono font-semibold">
                  {fmtMoney(platformMonthlyUsd)}/mo
                </span>
              </div>
              <input
                data-testid="slider-platform"
                type="range"
                min={300}
                max={8000}
                step={100}
                value={platformMonthlyUsd}
                onChange={(e) => {
                  setActivePreset("custom");
                  setPlatformMonthlyUsd(Number(e.target.value));
                }}
                className="mt-2 w-full accent-[hsl(14_92%_54%)]"
              />
            </div>
          </div>
        </section>

        <div className="space-y-6">
          <section className="rounded-lg bg-primary p-6 text-primary-foreground">
            <p className="font-mono text-[11px] uppercase tracking-widest text-accent">
              Illustrative Net Annual Impact (Modeled Simulation)
            </p>
            <div className="mt-2 flex flex-wrap items-baseline justify-between gap-4">
              <p
                data-testid="text-net-annual-savings"
                className="font-display text-4xl font-extrabold md:text-5xl"
              >
                {fmtMoney(netAnnualSavings)}
              </p>
              <div className="flex gap-6">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-wider text-primary-foreground/60">
                    Modeled ROI
                  </p>
                  <p
                    data-testid="text-roi-multiple"
                    className="font-display text-2xl font-bold text-accent"
                  >
                    {roiMultiple.toFixed(1)}x
                  </p>
                </div>
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-wider text-primary-foreground/60">
                    Est. Payback
                  </p>
                  <p
                    data-testid="text-payback"
                    className="font-display text-2xl font-bold"
                  >
                    {paybackWeeks < 1
                      ? "< 1 wk"
                      : `${paybackWeeks.toFixed(1)} wks`}
                  </p>
                </div>
              </div>
            </div>
            <p className="mt-3 text-xs text-primary-foreground/70">
              Illustrative model based on your sliders ({annualPackets.toLocaleString()} packets/yr, deducting {fmtMoney(annualPlatformCost)}/yr estimated platform &amp; AI cost).
            </p>
          </section>

          <section className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-lg border bg-card p-4">
              <div className="flex items-center gap-1.5 text-muted-foreground">
                <Clock className="h-3.5 w-3.5 text-accent" />
                <span className="font-mono text-[10px] uppercase tracking-widest">
                  Labor savings
                </span>
              </div>
              <p className="font-display mt-2 text-2xl font-extrabold">
                {fmtMoney(annualLaborSavings)}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {Math.round(hoursSavedPerYear).toLocaleString()} hrs/yr ({fteEquivalent.toFixed(1)} FTE)
              </p>
            </div>

            <div className="rounded-lg border bg-card p-4">
              <div className="flex items-center gap-1.5 text-muted-foreground">
                <ShieldAlert className="h-3.5 w-3.5 text-[hsl(172_52%_34%)]" />
                <span className="font-mono text-[10px] uppercase tracking-widest">
                  Avoided demurrage
                </span>
              </div>
              <p className="font-display mt-2 text-2xl font-extrabold text-[hsl(172_60%_28%)]">
                {fmtMoney(avoidedDemurrageSavings)}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                ~{Math.round(criticalIncidentsPerYear * 0.75)} holds prevented/yr
              </p>
            </div>

            <div className="rounded-lg border bg-card p-4">
              <div className="flex items-center gap-1.5 text-muted-foreground">
                <DollarSign className="h-3.5 w-3.5 text-accent" />
                <span className="font-mono text-[10px] uppercase tracking-widest">
                  Cost per packet
                </span>
              </div>
              <p className="font-display mt-2 text-2xl font-extrabold">
                {fmtMoney2(totalAiCostPerPacket)}
              </p>
              <p className="mt-1 inline-flex items-center gap-1 text-xs text-[hsl(172_60%_28%)] font-medium">
                <ArrowDownRight className="h-3.5 w-3.5" />
                {unitCostReductionPct}% vs {fmtMoney2(manualCostPerPacket)} manual
              </p>
            </div>
          </section>

          <section className="rounded-lg border bg-card p-5 space-y-4">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-accent" />
              <h3 className="font-display text-base font-bold">
                Annual reconciliation cost comparison
              </h3>
            </div>
            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-medium">Current manual desk</span>
                  <span className="font-mono font-semibold">
                    {fmtMoney(manualAnnualLaborCost)}/yr
                  </span>
                </div>
                <div className="h-3 w-full rounded bg-muted overflow-hidden">
                  <div
                    className="h-full bg-primary/80 transition-all"
                    style={{ width: `${manualBarWidth}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-medium">
                    With FreightDoc AI (platform + exception review)
                  </span>
                  <span className="font-mono font-semibold text-[hsl(172_60%_28%)]">
                    {fmtMoney(
                      manualAnnualLaborCost -
                        annualLaborSavings +
                        annualPlatformCost,
                    )}
                    /yr
                  </span>
                </div>
                <div className="h-3 w-full rounded bg-muted overflow-hidden">
                  <div
                    className="h-full bg-[hsl(172_52%_34%)] transition-all"
                    style={{ width: `${aiBarWidth}%` }}
                  />
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
