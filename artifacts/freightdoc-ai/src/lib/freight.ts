import { useQueryClient } from "@tanstack/react-query";
import {
  getGetShipmentsSummaryQueryKey,
  getListShipmentsQueryKey,
  getGetShipmentQueryKey,
  getGetGovernanceStateQueryKey,
  getListAuditLogsQueryKey,
} from "@workspace/api-client-react";

export const DOC_LABELS: Record<string, string> = {
  bill_of_lading: "Bill of Lading",
  commercial_invoice: "Commercial Invoice",
  packing_list: "Packing List",
  arrival_notice: "Arrival Notice",
};
export const DOC_CODES: Record<string, string> = {
  bill_of_lading: "B/L",
  commercial_invoice: "CI",
  packing_list: "PL",
  arrival_notice: "AN",
};

export const STATUS_META: Record<string, { label: string; cls: string; dot: string }> = {
  verified: { label: "Verified", cls: "bg-[hsl(172_52%_34%/.12)] text-[hsl(172_60%_24%)] border-[hsl(172_52%_34%/.35)]", dot: "bg-[hsl(172_52%_34%)]" },
  needs_review: { label: "Needs review", cls: "bg-[hsl(42_90%_50%/.15)] text-[hsl(32_80%_30%)] border-[hsl(42_90%_45%/.45)]", dot: "bg-[hsl(42_90%_48%)]" },
  critical_mismatch: { label: "Critical mismatch", cls: "bg-[hsl(356_72%_46%/.1)] text-[hsl(356_72%_38%)] border-[hsl(356_72%_46%/.35)]", dot: "bg-[hsl(356_72%_46%)]" },
};

export const SEVERITY_META: Record<string, { label: string; cls: string; bar: string }> = {
  critical: { label: "Critical", cls: "text-[hsl(356_72%_40%)]", bar: "bg-[hsl(356_72%_46%)]" },
  warning: { label: "Warning", cls: "text-[hsl(32_80%_32%)]", bar: "bg-[hsl(42_90%_48%)]" },
  info: { label: "Info", cls: "text-[hsl(205_60%_35%)]", bar: "bg-[hsl(205_60%_45%)]" },
};

export const fmtUsd = (n: number | null | undefined) =>
  n == null ? "—" : n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 });
export const fmtNum = (n: number | null | undefined, d = 0) =>
  n == null ? "—" : n.toLocaleString("en-US", { maximumFractionDigits: d });
export const fmtDate = (s: string | null | undefined) => {
  if (!s) return "—";
  const d = new Date(s);
  return isNaN(d.getTime()) ? s : d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
};
export const pct = (n: number) => (n <= 1 ? Math.round(n * 1000) / 10 : Math.round(n * 10) / 10);

export function useInvalidateFreight() {
  const qc = useQueryClient();
  return (id?: number) => {
    qc.invalidateQueries({ queryKey: getGetShipmentsSummaryQueryKey() });
    qc.invalidateQueries({ queryKey: getListShipmentsQueryKey() });
    qc.invalidateQueries({ queryKey: getGetGovernanceStateQueryKey() });
    qc.invalidateQueries({ queryKey: getListAuditLogsQueryKey() });
    if (id != null) qc.invalidateQueries({ queryKey: getGetShipmentQueryKey(id) });
  };
}

export function download(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}
