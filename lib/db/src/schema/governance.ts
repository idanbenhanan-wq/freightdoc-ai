import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const systemControlsTable = pgTable("system_controls", {
  id: integer("id").primaryKey(),
  killSwitchActive: boolean("kill_switch_active").notNull().default(false),
  requireZeroCriticalToApprove: boolean("require_zero_critical_to_approve")
    .notNull()
    .default(true),
  maxDailyAnalyses: integer("max_daily_analyses").notNull().default(50),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const auditLogsTable = pgTable("audit_logs", {
  id: serial("id").primaryKey(),
  action: text("action").notNull(),
  outcome: text("outcome").notNull().default("allowed"),
  actor: text("actor").notNull().default("Ops Desk"),
  resourceType: text("resource_type").notNull(),
  resourceId: text("resource_id"),
  summary: text("summary").notNull(),
  metadata: jsonb("metadata")
    .$type<Record<string, string | number | boolean | null>>()
    .notNull()
    .default({}),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const insertAuditLogSchema = createInsertSchema(auditLogsTable).omit({
  id: true,
  createdAt: true,
});
export type InsertAuditLog = z.infer<typeof insertAuditLogSchema>;
export type AuditLogRow = typeof auditLogsTable.$inferSelect;
export type SystemControlsRow = typeof systemControlsTable.$inferSelect;
