import { Router, type IRouter } from "express";
import { desc, eq } from "drizzle-orm";
import {
  db,
  shipmentsTable,
  shipmentDocumentsTable,
  discrepanciesTable,
  type ShipmentRow,
  type ShipmentDocumentRow,
  type DiscrepancyRow,
} from "@workspace/db";
import {
  GetShipmentsSummaryResponse,
  ListShipmentsQueryParams,
  ListShipmentsResponse,
  AnalyzeShipmentBody,
  AnalyzeShipmentResponse,
  GetShipmentParams,
  GetShipmentResponse,
  UpdateShipmentParams,
  UpdateShipmentBody,
  UpdateShipmentResponse,
  DeleteShipmentParams,
  DeleteShipmentResponse,
  UpdateDiscrepancyParams,
  UpdateDiscrepancyBody,
  UpdateDiscrepancyResponse,
  ListSamplesResponse,
} from "@workspace/api-zod";
import { analyzeShippingDocuments } from "../lib/analyzer";
import { SAMPLE_PACKETS } from "../lib/samples";
import {
  getGovernanceSnapshot,
  recordAuditEvent,
} from "../lib/governance";

const router: IRouter = Router();

// Guardrail & Zero Trust limits for AI analysis endpoint
const MAX_DOCS_PER_PACKET = 6;
const MAX_DOC_TEXT_CHARS = 30_000;
const MAX_IMAGE_DATA_URL_CHARS = 8_000_000; // ~6MB binary image
const ALLOWED_IMAGE_MIME_RE = /^data:image\/(png|jpeg|jpg|webp|gif);base64,/i;
const RATE_WINDOW_MS = 60_000;
const MAX_ANALYZE_PER_MINUTE = 12;
const analyzeRateBuckets = new Map<string, number[]>();

function checkAnalyzeRateLimit(clientKey: string): boolean {
  const now = Date.now();
  const recent = (analyzeRateBuckets.get(clientKey) ?? []).filter(
    (ts) => now - ts < RATE_WINDOW_MS,
  );
  if (recent.length >= MAX_ANALYZE_PER_MINUTE) {
    analyzeRateBuckets.set(clientKey, recent);
    return false;
  }
  recent.push(now);
  analyzeRateBuckets.set(clientKey, recent);
  return true;
}

function formatDoc(doc: ShipmentDocumentRow) {
  return {
    id: doc.id,
    shipmentId: doc.shipmentId,
    docType: doc.docType as
      | "bill_of_lading"
      | "commercial_invoice"
      | "packing_list"
      | "arrival_notice",
    fileName: doc.fileName,
    rawText: doc.rawText,
    extractedFields: doc.extractedFields ?? {},
    createdAt: doc.createdAt.toISOString(),
  };
}

function formatDiscrepancy(d: DiscrepancyRow) {
  return {
    id: d.id,
    shipmentId: d.shipmentId,
    fieldName: d.fieldName,
    severity: d.severity as "critical" | "warning" | "info",
    docALabel: d.docALabel,
    docAValue: d.docAValue,
    docBLabel: d.docBLabel,
    docBValue: d.docBValue,
    explanation: d.explanation,
    recommendedAction: d.recommendedAction,
    status: d.status as "open" | "resolved" | "dismissed",
    resolutionNote: d.resolutionNote ?? null,
  };
}

function formatShipmentDetail(
  s: ShipmentRow,
  docs: ShipmentDocumentRow[],
  discs: DiscrepancyRow[],
) {
  return {
    id: s.id,
    referenceNumber: s.referenceNumber,
    title: s.title,
    blNumber: s.blNumber ?? null,
    containerNumber: s.containerNumber ?? null,
    vesselVoyage: s.vesselVoyage ?? null,
    shipper: s.shipper,
    consignee: s.consignee,
    originPort: s.originPort,
    destinationPort: s.destinationPort,
    incoterms: s.incoterms ?? null,
    grossWeightKg: s.grossWeightKg ?? null,
    packageCount: s.packageCount ?? null,
    totalValueUsd: s.totalValueUsd ?? null,
    hsCodes: s.hsCodes ?? [],
    eta: s.eta ?? null,
    status: s.status as "verified" | "needs_review" | "critical_mismatch",
    confidenceScore: s.confidenceScore,
    minutesSaved: s.minutesSaved,
    aiSummary: s.aiSummary,
    correctionEmailDraft: s.correctionEmailDraft ?? null,
    documents: docs.map(formatDoc),
    discrepancies: discs.map(formatDiscrepancy),
    createdAt: s.createdAt.toISOString(),
  };
}

router.get("/samples", (_req, res): void => {
  res.json(ListSamplesResponse.parse(SAMPLE_PACKETS));
});

router.get("/shipments/summary", async (_req, res): Promise<void> => {
  const [shipments, discrepancies] = await Promise.all([
    db.select().from(shipmentsTable),
    db.select().from(discrepanciesTable),
  ]);

  const totalShipments = shipments.length;
  const verifiedCount = shipments.filter((s) => s.status === "verified").length;
  const needsReviewCount = shipments.filter(
    (s) => s.status === "needs_review",
  ).length;
  const criticalMismatchCount = shipments.filter(
    (s) => s.status === "critical_mismatch",
  ).length;

  const totalDiscrepanciesCaught = discrepancies.length;
  const openDiscrepancies = discrepancies.filter(
    (d) => d.status === "open",
  ).length;

  const avgConfidenceScore =
    totalShipments > 0
      ? Number(
          (
            shipments.reduce((acc, s) => acc + s.confidenceScore, 0) /
            totalShipments
          ).toFixed(3),
        )
      : 0;

  const totalMinutesSaved = shipments.reduce(
    (acc, s) => acc + s.minutesSaved,
    0,
  );
  const totalHoursSaved = Number((totalMinutesSaved / 60).toFixed(1));
  // Realistic freight desk ROI projection: avg minutes saved/packet * 250 packets/month @ $48/hr blended ops cost
  const avgMins =
    totalShipments > 0 ? totalMinutesSaved / totalShipments : 24;
  const estimatedMonthlySavingsUsd = Math.round((avgMins / 60) * 250 * 48);

  res.json(
    GetShipmentsSummaryResponse.parse({
      totalShipments,
      verifiedCount,
      needsReviewCount,
      criticalMismatchCount,
      totalDiscrepanciesCaught,
      openDiscrepancies,
      avgConfidenceScore,
      totalHoursSaved,
      estimatedMonthlySavingsUsd,
    }),
  );
});

router.get("/shipments", async (req, res): Promise<void> => {
  const query = ListShipmentsQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }

  const [shipments, docs, discs] = await Promise.all([
    db.select().from(shipmentsTable).orderBy(desc(shipmentsTable.createdAt)),
    db.select().from(shipmentDocumentsTable),
    db.select().from(discrepanciesTable),
  ]);

  const docsByShipment = new Map<number, number>();
  for (const d of docs) {
    docsByShipment.set(
      d.shipmentId,
      (docsByShipment.get(d.shipmentId) ?? 0) + 1,
    );
  }

  const discsByShipment = new Map<number, { total: number; open: number }>();
  for (const disc of discs) {
    const cur = discsByShipment.get(disc.shipmentId) ?? { total: 0, open: 0 };
    cur.total += 1;
    if (disc.status === "open") cur.open += 1;
    discsByShipment.set(disc.shipmentId, cur);
  }

  let items = shipments.map((s) => {
    const counts = discsByShipment.get(s.id) ?? { total: 0, open: 0 };
    return {
      id: s.id,
      referenceNumber: s.referenceNumber,
      title: s.title,
      shipper: s.shipper,
      consignee: s.consignee,
      originPort: s.originPort,
      destinationPort: s.destinationPort,
      containerNumber: s.containerNumber ?? null,
      vesselVoyage: s.vesselVoyage ?? null,
      eta: s.eta ?? null,
      status: s.status as "verified" | "needs_review" | "critical_mismatch",
      confidenceScore: s.confidenceScore,
      openDiscrepancyCount: counts.open,
      totalDiscrepancyCount: counts.total,
      documentCount: docsByShipment.get(s.id) ?? 0,
      minutesSaved: s.minutesSaved,
      createdAt: s.createdAt.toISOString(),
    };
  });

  if (query.data.status && query.data.status !== "all") {
    items = items.filter((item) => item.status === query.data.status);
  }

  if (query.data.search && query.data.search.trim().length > 0) {
    const q = query.data.search.trim().toLowerCase();
    items = items.filter(
      (item) =>
        item.referenceNumber.toLowerCase().includes(q) ||
        item.title.toLowerCase().includes(q) ||
        item.shipper.toLowerCase().includes(q) ||
        item.consignee.toLowerCase().includes(q) ||
        item.originPort.toLowerCase().includes(q) ||
        item.destinationPort.toLowerCase().includes(q) ||
        (item.containerNumber?.toLowerCase().includes(q) ?? false),
    );
  }

  res.json(ListShipmentsResponse.parse(items));
});

router.post("/shipments/analyze", async (req, res): Promise<void> => {
  const governance = await getGovernanceSnapshot();
  if (governance.killSwitchActive) {
    await recordAuditEvent({
      action: "ANALYZE_BLOCKED_KILL_SWITCH",
      outcome: "blocked",
      actor: "Ops Desk",
      resourceType: "ai_engine",
      summary:
        "Blocked document analysis request because the AI Kill Switch is currently engaged.",
    });
    res.status(503).json({
      error:
        "AI extraction engine is paused by the Kill Switch. Release it in Governance & Ops to resume analysis.",
    });
    return;
  }

  if (governance.todayAnalysesCount >= governance.maxDailyAnalyses) {
    await recordAuditEvent({
      action: "ANALYZE_BLOCKED_DAILY_CAP",
      outcome: "blocked",
      actor: "Ops Desk",
      resourceType: "ai_engine",
      summary: `Blocked analysis request: daily AI call cap (${governance.maxDailyAnalyses}/day) reached.`,
      metadata: {
        todayAnalysesCount: governance.todayAnalysesCount,
        maxDailyAnalyses: governance.maxDailyAnalyses,
      },
    });
    res.status(429).json({
      error: `Daily AI analysis cap (${governance.maxDailyAnalyses}/day) reached. Adjust the budget limit in Governance & Ops.`,
    });
    return;
  }

  const clientKey = req.ip || "unknown";
  if (!checkAnalyzeRateLimit(clientKey)) {
    req.log.warn({ audit: true, action: "ANALYZE_RATE_LIMITED" }, "Rate limit exceeded");
    await recordAuditEvent({
      action: "ANALYZE_RATE_LIMITED",
      outcome: "blocked",
      actor: "Ops Desk",
      resourceType: "ai_engine",
      summary: "Blocked burst analysis request exceeding per-minute rate limit.",
    });
    res.status(429).json({
      error: "Too many analysis requests. Please wait a minute and try again.",
    });
    return;
  }

  const parsed = AnalyzeShipmentBody.safeParse(req.body);
  if (!parsed.success) {
    req.log.warn({ audit: true, action: "ANALYZE_INVALID_INPUT" }, "Invalid analyze payload");
    res.status(400).json({ error: "Invalid shipment document payload." });
    return;
  }

  const { documents, referenceTitle } = parsed.data;

  if (documents.length > MAX_DOCS_PER_PACKET) {
    await recordAuditEvent({
      action: "ANALYZE_BLOCKED_INPUT",
      outcome: "blocked",
      actor: "Ops Desk",
      resourceType: "guardrail",
      summary: `Blocked packet with ${documents.length} documents (limit ${MAX_DOCS_PER_PACKET}).`,
    });
    res.status(400).json({
      error: `Maximum ${MAX_DOCS_PER_PACKET} documents allowed per packet.`,
    });
    return;
  }

  if (referenceTitle && referenceTitle.length > 200) {
    res.status(400).json({
      error: "Reference title must be 200 characters or fewer.",
    });
    return;
  }

  for (const doc of documents) {
    if (doc.content.length > MAX_DOC_TEXT_CHARS) {
      await recordAuditEvent({
        action: "ANALYZE_BLOCKED_INPUT",
        outcome: "blocked",
        actor: "Ops Desk",
        resourceType: "guardrail",
        summary: `Blocked oversized document (${doc.content.length} chars > ${MAX_DOC_TEXT_CHARS} limit).`,
      });
      res.status(400).json({
        error: `Document "${doc.fileName}" exceeds maximum length of ${MAX_DOC_TEXT_CHARS} characters.`,
      });
      return;
    }
    if (doc.imageDataUrl) {
      if (!ALLOWED_IMAGE_MIME_RE.test(doc.imageDataUrl)) {
        await recordAuditEvent({
          action: "ANALYZE_BLOCKED_INPUT",
          outcome: "blocked",
          actor: "Ops Desk",
          resourceType: "guardrail",
          summary: `Blocked disallowed image MIME type on upload "${doc.fileName}".`,
        });
        res.status(400).json({
          error: `Unsupported image format for "${doc.fileName}". Allowed: PNG, JPEG, WEBP, GIF.`,
        });
        return;
      }
      if (doc.imageDataUrl.length > MAX_IMAGE_DATA_URL_CHARS) {
        res.status(400).json({
          error: `Image "${doc.fileName}" exceeds the maximum allowed size.`,
        });
        return;
      }
    }
  }

  try {
    const analysis = await analyzeShippingDocuments(documents, referenceTitle);

    const hasCritical = analysis.discrepancies.some(
      (d) => d.severity === "critical",
    );
    const computedStatus = hasCritical
      ? "critical_mismatch"
      : analysis.discrepancies.length > 0
        ? "needs_review"
        : "verified";

    const [createdShipment] = await db
      .insert(shipmentsTable)
      .values({
        referenceNumber: analysis.referenceNumber,
        title: referenceTitle?.trim() || analysis.title,
        blNumber: analysis.blNumber,
        containerNumber: analysis.containerNumber,
        vesselVoyage: analysis.vesselVoyage,
        shipper: analysis.shipper,
        consignee: analysis.consignee,
        originPort: analysis.originPort,
        destinationPort: analysis.destinationPort,
        incoterms: analysis.incoterms,
        grossWeightKg: analysis.grossWeightKg,
        packageCount: analysis.packageCount,
        totalValueUsd: analysis.totalValueUsd,
        hsCodes: analysis.hsCodes,
        eta: analysis.eta,
        status: computedStatus,
        confidenceScore: analysis.confidenceScore,
        minutesSaved: analysis.minutesSaved,
        aiSummary: analysis.aiSummary,
        correctionEmailDraft: analysis.correctionEmailDraft,
      })
      .returning();

    const extractionMap = new Map(
      analysis.documentExtractions.map((e) => [
        e.fileName,
        e.extractedFields,
      ]),
    );

    const createdDocs = await db
      .insert(shipmentDocumentsTable)
      .values(
        documents.map((doc) => ({
          shipmentId: createdShipment.id,
          docType: doc.docType,
          fileName: doc.fileName,
          rawText: doc.content,
          extractedFields: extractionMap.get(doc.fileName) ?? {},
        })),
      )
      .returning();

    const createdDiscs =
      analysis.discrepancies.length > 0
        ? await db
            .insert(discrepanciesTable)
            .values(
              analysis.discrepancies.map((d) => ({
                shipmentId: createdShipment.id,
                fieldName: d.fieldName,
                severity: d.severity,
                docALabel: d.docALabel,
                docAValue: d.docAValue,
                docBLabel: d.docBLabel,
                docBValue: d.docBValue,
                explanation: d.explanation,
                recommendedAction: d.recommendedAction,
                status: "open",
              })),
            )
            .returning()
        : [];

    req.log.info(
      {
        audit: true,
        action: "ANALYZE_PACKET",
        shipmentId: createdShipment.id,
        referenceNumber: createdShipment.referenceNumber,
        documentCount: createdDocs.length,
        discrepancyCount: createdDiscs.length,
        status: createdShipment.status,
      },
      "Shipment packet analyzed and persisted",
    );

    await recordAuditEvent({
      action: "ANALYZE_PACKET",
      outcome: "allowed",
      actor: "Ops Desk",
      resourceType: "shipment",
      resourceId: createdShipment.referenceNumber,
      summary: `Analyzed ${createdDocs.length} doc(s) for ${createdShipment.title}; flagged ${createdDiscs.length} discrepancies (${createdShipment.status}).`,
      metadata: {
        shipmentId: createdShipment.id,
        docCount: createdDocs.length,
        discrepancyCount: createdDiscs.length,
        confidenceScore: createdShipment.confidenceScore,
      },
    });

    res
      .status(201)
      .json(
        AnalyzeShipmentResponse.parse(
          formatShipmentDetail(createdShipment, createdDocs, createdDiscs),
        ),
      );
  } catch (err) {
    req.log.error(
      { audit: true, action: "ANALYZE_PACKET_FAILED", err },
      "Failed to analyze shipping documents",
    );
    await recordAuditEvent({
      action: "ANALYZE_PACKET_FAILED",
      outcome: "error",
      actor: "Ops Desk",
      resourceType: "ai_engine",
      summary: "AI extraction failed while processing a shipment packet.",
    });
    res.status(500).json({
      error: "Unable to analyze the shipping documents right now. Please try again.",
    });
  }
});

router.get("/shipments/:id", async (req, res): Promise<void> => {
  const params = GetShipmentParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [shipment] = await db
    .select()
    .from(shipmentsTable)
    .where(eq(shipmentsTable.id, params.data.id));

  if (!shipment) {
    res.status(404).json({ error: "Shipment not found" });
    return;
  }

  const [docs, discs] = await Promise.all([
    db
      .select()
      .from(shipmentDocumentsTable)
      .where(eq(shipmentDocumentsTable.shipmentId, shipment.id)),
    db
      .select()
      .from(discrepanciesTable)
      .where(eq(discrepanciesTable.shipmentId, shipment.id)),
  ]);

  res.json(
    GetShipmentResponse.parse(formatShipmentDetail(shipment, docs, discs)),
  );
});

router.patch("/shipments/:id", async (req, res): Promise<void> => {
  const params = UpdateShipmentParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateShipmentBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  // Deterministic HITL Approval Gate: block verification if open critical discrepancies remain
  if (parsed.data.status === "verified") {
    const governance = await getGovernanceSnapshot();
    if (governance.requireZeroCriticalToApprove) {
      const existingDiscs = await db
        .select()
        .from(discrepanciesTable)
        .where(eq(discrepanciesTable.shipmentId, params.data.id));
      const openCritical = existingDiscs.filter(
        (d) => d.status === "open" && d.severity === "critical",
      );
      if (openCritical.length > 0) {
        await recordAuditEvent({
          action: "APPROVAL_BLOCKED_HITL",
          outcome: "blocked",
          actor: "Human Reviewer",
          resourceType: "shipment",
          resourceId: String(params.data.id),
          summary: `Blocked premature approval of shipment #${params.data.id}: ${openCritical.length} open critical discrepancy(ies) unresolved.`,
          metadata: {
            openCriticalCount: openCritical.length,
          },
        });
        res.status(400).json({
          error: `HITL Gate: Resolve or dismiss ${openCritical.length} open critical discrepancy(ies) before approving this shipment.`,
        });
        return;
      }
    }
  }

  const [updated] = await db
    .update(shipmentsTable)
    .set(parsed.data)
    .where(eq(shipmentsTable.id, params.data.id))
    .returning();

  if (!updated) {
    res.status(404).json({ error: "Shipment not found" });
    return;
  }

  const [docs, discs] = await Promise.all([
    db
      .select()
      .from(shipmentDocumentsTable)
      .where(eq(shipmentDocumentsTable.shipmentId, updated.id)),
    db
      .select()
      .from(discrepanciesTable)
      .where(eq(discrepanciesTable.shipmentId, updated.id)),
  ]);

  await recordAuditEvent({
    action:
      parsed.data.status === "verified"
        ? "APPROVE_SHIPMENT"
        : "UPDATE_SHIPMENT",
    outcome: "allowed",
    actor: "Human Reviewer",
    resourceType: "shipment",
    resourceId: updated.referenceNumber,
    summary:
      parsed.data.status === "verified"
        ? `Approved shipment ${updated.referenceNumber} for ERP export.`
        : `Updated fields on ${updated.referenceNumber} (${Object.keys(parsed.data).join(", ")}).`,
    metadata: {
      shipmentId: updated.id,
      status: updated.status,
    },
  });

  req.log.info(
    {
      audit: true,
      action: "UPDATE_SHIPMENT",
      shipmentId: updated.id,
      status: updated.status,
      updatedFields: Object.keys(parsed.data),
    },
    "Shipment record updated",
  );

  res.json(
    UpdateShipmentResponse.parse(formatShipmentDetail(updated, docs, discs)),
  );
});

router.delete("/shipments/:id", async (req, res): Promise<void> => {
  const params = DeleteShipmentParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [deleted] = await db
    .delete(shipmentsTable)
    .where(eq(shipmentsTable.id, params.data.id))
    .returning();

  if (!deleted) {
    res.status(404).json({ error: "Shipment not found" });
    return;
  }

  req.log.info(
    {
      audit: true,
      action: "DELETE_SHIPMENT",
      shipmentId: deleted.id,
      referenceNumber: deleted.referenceNumber,
    },
    "Shipment packet deleted",
  );

  await recordAuditEvent({
    action: "DELETE_SHIPMENT",
    outcome: "allowed",
    actor: "Ops Desk",
    resourceType: "shipment",
    resourceId: deleted.referenceNumber,
    summary: `Deleted shipment packet ${deleted.referenceNumber} (${deleted.title}).`,
    metadata: { shipmentId: deleted.id },
  });

  res.json(DeleteShipmentResponse.parse({ deleted: true, id: deleted.id }));
});

router.patch("/discrepancies/:id", async (req, res): Promise<void> => {
  const params = UpdateDiscrepancyParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateDiscrepancyBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [updated] = await db
    .update(discrepanciesTable)
    .set({
      status: parsed.data.status,
      resolutionNote: parsed.data.resolutionNote ?? null,
    })
    .where(eq(discrepanciesTable.id, params.data.id))
    .returning();

  if (!updated) {
    res.status(404).json({ error: "Discrepancy not found" });
    return;
  }

  // Automatically recalculate parent shipment status when discrepancies are resolved/reopened
  const siblingDiscs = await db
    .select()
    .from(discrepanciesTable)
    .where(eq(discrepanciesTable.shipmentId, updated.shipmentId));

  const openDiscs = siblingDiscs.filter((d) => d.status === "open");
  const nextStatus =
    openDiscs.length === 0
      ? "verified"
      : openDiscs.some((d) => d.severity === "critical")
        ? "critical_mismatch"
        : "needs_review";

  await db
    .update(shipmentsTable)
    .set({ status: nextStatus })
    .where(eq(shipmentsTable.id, updated.shipmentId));

  req.log.info(
    {
      audit: true,
      action: "UPDATE_DISCREPANCY",
      discrepancyId: updated.id,
      shipmentId: updated.shipmentId,
      discrepancyStatus: updated.status,
      recalculatedShipmentStatus: nextStatus,
    },
    "Discrepancy status updated",
  );

  await recordAuditEvent({
    action: "UPDATE_DISCREPANCY",
    outcome: "allowed",
    actor: "Human Reviewer",
    resourceType: "discrepancy",
    resourceId: String(updated.id),
    summary: `Marked "${updated.fieldName}" discrepancy as ${updated.status} (shipment status -> ${nextStatus}).`,
    metadata: {
      shipmentId: updated.shipmentId,
      discrepancyStatus: updated.status,
      recalculatedShipmentStatus: nextStatus,
    },
  });

  res.json(UpdateDiscrepancyResponse.parse(formatDiscrepancy(updated)));
});

export default router;
