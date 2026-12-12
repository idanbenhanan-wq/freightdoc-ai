import { Router, type IRouter } from "express";
import { desc, eq } from "drizzle-orm";
import { db, systemControlsTable, auditLogsTable } from "@workspace/db";
import {
  GetGovernanceStateResponse,
  UpdateGovernanceControlsBody,
  UpdateGovernanceControlsResponse,
  ListAuditLogsQueryParams,
  ListAuditLogsResponse,
} from "@workspace/api-zod";
import {
  ensureSystemControls,
  getGovernanceSnapshot,
  recordAuditEvent,
} from "../lib/governance";

const router: IRouter = Router();

router.get("/governance/state", async (_req, res): Promise<void> => {
  const snapshot = await getGovernanceSnapshot();
  res.json(GetGovernanceStateResponse.parse(snapshot));
});

router.patch("/governance/controls", async (req, res): Promise<void> => {
  const parsed = UpdateGovernanceControlsBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid governance control update." });
    return;
  }

  const current = await ensureSystemControls();

  const nextValues: Partial<typeof systemControlsTable.$inferInsert> = {};
  if (parsed.data.killSwitchActive !== undefined) {
    nextValues.killSwitchActive = parsed.data.killSwitchActive;
  }
  if (parsed.data.requireZeroCriticalToApprove !== undefined) {
    nextValues.requireZeroCriticalToApprove =
      parsed.data.requireZeroCriticalToApprove;
  }
  if (parsed.data.maxDailyAnalyses !== undefined) {
    nextValues.maxDailyAnalyses = parsed.data.maxDailyAnalyses;
  }

  if (Object.keys(nextValues).length > 0) {
    await db
      .update(systemControlsTable)
      .set(nextValues)
      .where(eq(systemControlsTable.id, 1));

    const changes: string[] = [];
    if (
      parsed.data.killSwitchActive !== undefined &&
      parsed.data.killSwitchActive !== current.killSwitchActive
    ) {
      changes.push(
        parsed.data.killSwitchActive
          ? "Kill Switch ENGAGED (AI engine paused)"
          : "Kill Switch RELEASED (AI engine active)",
      );
    }
    if (
      parsed.data.requireZeroCriticalToApprove !== undefined &&
      parsed.data.requireZeroCriticalToApprove !==
        current.requireZeroCriticalToApprove
    ) {
      changes.push(
        `HITL strict critical gate ${parsed.data.requireZeroCriticalToApprove ? "ENABLED" : "DISABLED"}`,
      );
    }
    if (
      parsed.data.maxDailyAnalyses !== undefined &&
      parsed.data.maxDailyAnalyses !== current.maxDailyAnalyses
    ) {
      changes.push(
        `Daily AI call cap changed ${current.maxDailyAnalyses} -> ${parsed.data.maxDailyAnalyses}`,
      );
    }

    await recordAuditEvent({
      action:
        parsed.data.killSwitchActive !== undefined &&
        parsed.data.killSwitchActive !== current.killSwitchActive
          ? parsed.data.killSwitchActive
            ? "KILL_SWITCH_ENGAGED"
            : "KILL_SWITCH_RELEASED"
          : "GOVERNANCE_POLICY_UPDATED",
      outcome: "allowed",
      actor: "Security Owner",
      resourceType: "governance",
      resourceId: "controls-1",
      summary: changes.join("; ") || "Governance controls updated.",
      metadata: {
        killSwitchActive:
          parsed.data.killSwitchActive ?? current.killSwitchActive,
        requireZeroCriticalToApprove:
          parsed.data.requireZeroCriticalToApprove ??
          current.requireZeroCriticalToApprove,
        maxDailyAnalyses:
          parsed.data.maxDailyAnalyses ?? current.maxDailyAnalyses,
      },
    });
  }

  const snapshot = await getGovernanceSnapshot();
  res.json(UpdateGovernanceControlsResponse.parse(snapshot));
});

router.get("/governance/audit-logs", async (req, res): Promise<void> => {
  const query = ListAuditLogsQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: "Invalid audit log query." });
    return;
  }

  const limit = query.data.limit ?? 50;
  const rows =
    query.data.outcome && query.data.outcome !== "all"
      ? await db
          .select()
          .from(auditLogsTable)
          .where(eq(auditLogsTable.outcome, query.data.outcome))
          .orderBy(desc(auditLogsTable.createdAt))
          .limit(limit)
      : await db
          .select()
          .from(auditLogsTable)
          .orderBy(desc(auditLogsTable.createdAt))
          .limit(limit);

  const formatted = rows.map((row) => ({
    id: row.id,
    action: row.action,
    outcome: row.outcome as "allowed" | "blocked" | "error",
    actor: row.actor,
    resourceType: row.resourceType,
    resourceId: row.resourceId ?? null,
    summary: row.summary,
    metadata: row.metadata ?? {},
    createdAt: row.createdAt.toISOString(),
  }));

  res.json(ListAuditLogsResponse.parse(formatted));
});

export default router;
