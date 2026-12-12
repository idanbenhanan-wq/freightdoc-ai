import {
  pgTable,
  serial,
  text,
  integer,
  doublePrecision,
  timestamp,
  jsonb,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const shipmentsTable = pgTable("shipments", {
  id: serial("id").primaryKey(),
  referenceNumber: text("reference_number").notNull(),
  title: text("title").notNull(),
  blNumber: text("bl_number"),
  containerNumber: text("container_number"),
  vesselVoyage: text("vessel_voyage"),
  shipper: text("shipper").notNull(),
  consignee: text("consignee").notNull(),
  originPort: text("origin_port").notNull(),
  destinationPort: text("destination_port").notNull(),
  incoterms: text("incoterms"),
  grossWeightKg: doublePrecision("gross_weight_kg"),
  packageCount: integer("package_count"),
  totalValueUsd: doublePrecision("total_value_usd"),
  hsCodes: text("hs_codes").array().notNull().default([]),
  eta: text("eta"),
  status: text("status").notNull().default("needs_review"),
  confidenceScore: doublePrecision("confidence_score").notNull().default(0.95),
  minutesSaved: integer("minutes_saved").notNull().default(22),
  aiSummary: text("ai_summary").notNull(),
  correctionEmailDraft: text("correction_email_draft"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const shipmentDocumentsTable = pgTable("shipment_documents", {
  id: serial("id").primaryKey(),
  shipmentId: integer("shipment_id")
    .notNull()
    .references(() => shipmentsTable.id, { onDelete: "cascade" }),
  docType: text("doc_type").notNull(),
  fileName: text("file_name").notNull(),
  rawText: text("raw_text").notNull(),
  extractedFields: jsonb("extracted_fields")
    .$type<Record<string, string | number | null>>()
    .notNull()
    .default({}),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const discrepanciesTable = pgTable("discrepancies", {
  id: serial("id").primaryKey(),
  shipmentId: integer("shipment_id")
    .notNull()
    .references(() => shipmentsTable.id, { onDelete: "cascade" }),
  fieldName: text("field_name").notNull(),
  severity: text("severity").notNull().default("warning"),
  docALabel: text("doc_a_label").notNull(),
  docAValue: text("doc_a_value").notNull(),
  docBLabel: text("doc_b_label").notNull(),
  docBValue: text("doc_b_value").notNull(),
  explanation: text("explanation").notNull(),
  recommendedAction: text("recommended_action").notNull(),
  status: text("status").notNull().default("open"),
  resolutionNote: text("resolution_note"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const insertShipmentSchema = createInsertSchema(shipmentsTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertShipment = z.infer<typeof insertShipmentSchema>;
export type ShipmentRow = typeof shipmentsTable.$inferSelect;

export const insertShipmentDocumentSchema = createInsertSchema(
  shipmentDocumentsTable,
).omit({
  id: true,
  createdAt: true,
});
export type InsertShipmentDocument = z.infer<
  typeof insertShipmentDocumentSchema
>;
export type ShipmentDocumentRow = typeof shipmentDocumentsTable.$inferSelect;

export const insertDiscrepancySchema = createInsertSchema(
  discrepanciesTable,
).omit({
  id: true,
  createdAt: true,
});
export type InsertDiscrepancy = z.infer<typeof insertDiscrepancySchema>;
export type DiscrepancyRow = typeof discrepanciesTable.$inferSelect;
