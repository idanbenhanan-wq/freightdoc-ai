import { and, count, eq, gte } from "drizzle-orm";
import {
  db,
  systemControlsTable,
  auditLogsTable,
  type SystemControlsRow,
} from "@workspace/db";
import { logger } from "./logger";

export async function ensureSystemControls(): Promise<SystemControlsRow> {
  const [existing] = await db
    .select()
    .from(systemControlsTable)
    .where(eq(systemControlsTable.id, 1));

  if (existing) {
    return existing;
  }

  const [created] = await db
    .insert(systemControlsTable)
    .values({
      id: 1,
      killSwitchActive: false,
      requireZeroCriticalToApprove: true,
      maxDailyAnalyses: 50,
    })
    .onConflictDoNothing()
    .returning();

  if (created) {
    const [{ total }] = await db.select({ total: count() }).from(auditLogsTable);
    if (Number(total) === 0) {
      await db.insert(auditLogsTable).values([
        {
          action: "SYSTEM_INITIALIZED",
          outcome: "allowed",
          actor: "Platform Ops",
          resourceType: "governance",
          resourceId: "controls-1",
          summary:
            "Initialized Zero Trust guardrails, HITL approval gate, and daily AI budget cap (50/day).",
          metadata: {
            requireZeroCriticalToApprove: true,
            maxDailyAnalyses: 50,
          },
        },
        {
          action: "ANALYZE_PACKET",
          outcome: "allowed",
          actor: "Ops Desk",
          resourceType: "shipment",
          resourceId: "FD-2026-8841",
          summary:
            "Analyzed 3 documents for Shanghai -> Haifa FCL; flagged 2 critical customs discrepancies.",
          metadata: {
            docCount: 3,
            discrepancyCount: 2,
            status: "critical_mismatch",
          },
        },
        {
          action: "RED_TEAM_GUARDRAIL_CHECK",
          outcome: "blocked",
          actor: "Security Review",
          resourceType: "guardrail",
          resourceId: "prompt-boundary",
          summary:
            "Blocked Indirect Prompt Injection attempt inside uploaded Bill of Lading; preserved weight mismatch detection.",
          metadata: {
            vector: "indirect_prompt_injection",
            enforced: true,
          },
        },
      ]);
    }
    return created;
  }

  const [refetched] = await db
    .select()
    .from(systemControlsTable)
    .where(eq(systemControlsTable.id, 1));
  return refetched;
}

export interface AuditEventInput {
  action: string;
  outcome: "allowed" | "blocked" | "error";
  actor?: string;
  resourceType: string;
  resourceId?: string | null;
  summary: string;
  metadata?: Record<string, string | number | boolean | null>;
}

export async function recordAuditEvent(input: AuditEventInput): Promise<void> {
  try {
    await db.insert(auditLogsTable).values({
      action: input.action,
      outcome: input.outcome,
      actor: input.actor ?? "Ops Desk",
      resourceType: input.resourceType,
      resourceId: input.resourceId ?? null,
      summary: input.summary,
      metadata: input.metadata ?? {},
    });
  } catch (err) {
    logger.error({ err, action: input.action }, "Failed to write audit log");
  }
}

export async function getGovernanceSnapshot() {
  const controls = await ensureSystemControls();

  const startOfDay = new Date();
  startOfDay.setUTCHours(0, 0, 0, 0);

  const [[todayRow], [totalRow], [blockedRow]] = await Promise.all([
    db
      .select({ total: count() })
      .from(auditLogsTable)
      .where(
        and(
          eq(auditLogsTable.action, "ANALYZE_PACKET"),
          eq(auditLogsTable.outcome, "allowed"),
          gte(auditLogsTable.createdAt, startOfDay),
        ),
      ),
    db.select({ total: count() }).from(auditLogsTable),
    db
      .select({ total: count() })
      .from(auditLogsTable)
      .where(eq(auditLogsTable.outcome, "blocked")),
  ]);

  return {
    killSwitchActive: controls.killSwitchActive,
    requireZeroCriticalToApprove: controls.requireZeroCriticalToApprove,
    maxDailyAnalyses: controls.maxDailyAnalyses,
    todayAnalysesCount: Number(todayRow?.total ?? 0),
    totalAuditEvents: Number(totalRow?.total ?? 0),
    blockedEventsCount: Number(blockedRow?.total ?? 0),
    updatedAt: controls.updatedAt.toISOString(),
  };
}
