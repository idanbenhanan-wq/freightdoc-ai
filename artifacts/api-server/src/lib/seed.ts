import { count } from "drizzle-orm";
import {
  db,
  shipmentsTable,
  shipmentDocumentsTable,
  discrepanciesTable,
} from "@workspace/db";
import { logger } from "./logger";
import { SAMPLE_PACKETS } from "./samples";

export async function seedInitialShipments(): Promise<void> {
  const [{ total }] = await db.select({ total: count() }).from(shipmentsTable);
  if (Number(total) > 0) {
    return;
  }

  logger.info("Seeding initial realistic freight shipments");

  const sample1 = SAMPLE_PACKETS[0];
  const [s1] = await db
    .insert(shipmentsTable)
    .values({
      referenceNumber: "FD-2026-8841",
      title: "Shanghai -> Haifa Solar Inverters FCL",
      blNumber: "ZIMUSHA8841209",
      containerNumber: "ZIMU4920184",
      vesselVoyage: "ZIM MOUNT EVEREST / V.042W",
      shipper: "Shenzhen Helion Power Electronics Co., Ltd.",
      consignee: "Levant Energy Distribution Ltd.",
      originPort: "Shanghai, China (CNSHA)",
      destinationPort: "Haifa, Israel (ILHFA)",
      incoterms: "CIF Haifa",
      grossWeightKg: 14820,
      packageCount: 420,
      totalValueUsd: 140400,
      hsCodes: ["8504.40.95", "8504.40.30", "8517.62.00"],
      eta: "2026-12-28",
      status: "critical_mismatch",
      confidenceScore: 0.97,
      minutesSaved: 28,
      aiSummary:
        "Extracted 3 shipping documents for container ZIMU4920184. Detected 2 customs-critical discrepancies: a 1,240 kg gross weight variance between the Bill of Lading and Packing List, and a sub-heading HS code conflict on the solar inverters. Hold ERP customs filing until amended documents are confirmed.",
      correctionEmailDraft: `Subject: Urgent Document Amendment Required - B/L ZIMUSHA8841209 (ZIMU4920184)

Dear Shenzhen Helion Export Team,

During pre-arrival verification for shipment B/L ZIMUSHA8841209 (Container ZIMU4920184, ETA Haifa 2026-12-28), our system identified two discrepancies that could delay Israeli customs clearance:

1. Gross Weight Mismatch:
   - Bill of Lading states: 14,820 KG
   - Packing List states: 13,580 KG (difference of 1,240 KG)

2. HS Code Discrepancy (Solar Inverters):
   - Bill of Lading states: 8504.40.95
   - Commercial Invoice states: 8504.40.30

Please confirm the verified scale gross weight and correct 8-digit HS classification, and issue the amended document prior to manifest lock.

Best regards,
Freight Operations Desk`,
    })
    .returning();

  await db.insert(shipmentDocumentsTable).values([
    {
      shipmentId: s1.id,
      docType: sample1.documents[0].docType,
      fileName: sample1.documents[0].fileName,
      rawText: sample1.documents[0].content,
      extractedFields: {
        blNumber: "ZIMUSHA8841209",
        containerNumber: "ZIMU4920184",
        vesselVoyage: "ZIM MOUNT EVEREST / V.042W",
        grossWeightKg: 14820,
        packageCount: 420,
        incoterms: "CIF Haifa",
        hsCode: "8504.40.95",
        eta: "2026-12-28",
      },
    },
    {
      shipmentId: s1.id,
      docType: sample1.documents[1].docType,
      fileName: sample1.documents[1].fileName,
      rawText: sample1.documents[1].content,
      extractedFields: {
        invoiceNo: "HEL-2026-8841",
        containerNumber: "ZIMU4920184",
        packageCount: 420,
        totalValueUsd: 140400,
        incoterms: "CIF Haifa",
        hsCode: "8504.40.30",
      },
    },
    {
      shipmentId: s1.id,
      docType: sample1.documents[2].docType,
      fileName: sample1.documents[2].fileName,
      rawText: sample1.documents[2].content,
      extractedFields: {
        containerNumber: "ZIMU4920184",
        packageCount: 420,
        netWeightKg: 12480,
        grossWeightKg: 13580,
        volumeCbm: 58.4,
      },
    },
  ]);

  await db.insert(discrepanciesTable).values([
    {
      shipmentId: s1.id,
      fieldName: "Gross Weight",
      severity: "critical",
      docALabel: "Bill of Lading",
      docAValue: "14,820 KG",
      docBLabel: "Packing List",
      docBValue: "13,580 KG",
      explanation:
        "Gross weight differs by 1,240 KG (9.1% variance). Exceeds customs tolerance and risks VGM/manifest hold at Haifa Port.",
      recommendedAction:
        "Verify VGM scale ticket with origin warehouse and issue B/L or Packing List amendment before manifest submission.",
      status: "open",
    },
    {
      shipmentId: s1.id,
      fieldName: "HS Code (Solar Inverters)",
      severity: "critical",
      docALabel: "Bill of Lading",
      docAValue: "8504.40.95",
      docBLabel: "Commercial Invoice",
      docBValue: "8504.40.30",
      explanation:
        "Sub-heading mismatch between B/L and Commercial Invoice can trigger customs duty reassessment or inspection.",
      recommendedAction:
        "Confirm applicable tariff classification with customs broker and align both documents.",
      status: "open",
    },
  ]);

  const sample2 = SAMPLE_PACKETS[1];
  const [s2] = await db
    .insert(shipmentsTable)
    .values({
      referenceNumber: "FD-2026-0310",
      title: "Rotterdam -> Ashdod Cold-Chain Reagents",
      blNumber: "MAEU240991732",
      containerNumber: "MSKU8492014",
      vesselVoyage: "MAERSK SENTOSA / V.619S",
      shipper: "Nordic BioReagents B.V.",
      consignee: "MedCore Diagnostics Israel Ltd.",
      originPort: "Rotterdam, Netherlands (NLRTM)",
      destinationPort: "Ashdod, Israel (ILASH)",
      incoterms: "CIF Ashdod",
      grossWeightKg: 6420,
      packageCount: 180,
      totalValueUsd: 218500,
      hsCodes: ["3822.19.00"],
      eta: "2026-12-21",
      status: "needs_review",
      confidenceScore: 0.95,
      minutesSaved: 21,
      aiSummary:
        "Cold-chain reefer shipment extracted across 2 documents. Detected a transposed container number digit on the Commercial Invoice (MSKU8492041 vs MSKU8492014) and an Incoterms conflict (CIF Ashdod vs FOB Rotterdam). Immediate review recommended due to temperature-sensitive cargo.",
      correctionEmailDraft: `Subject: Amendment Needed - Cold-Chain Shipment MAEU240991732

Hello Nordic BioReagents Export Desk,

To prevent any port release delay for our temperature-controlled shipment (ETA Ashdod 2026-12-21), please amend Commercial Invoice NBR-2026-0310 for the following mismatches against Maersk B/L MAEU240991732:

1. Container Number: Invoice shows MSKU8492041, whereas the Sea Waybill shows MSKU8492014.
2. Incoterms: Invoice shows FOB Rotterdam, whereas the Sea Waybill shows CIF Ashdod.

Please send the revised invoice at your earliest convenience.

Best regards,
Freight Operations Desk`,
    })
    .returning();

  await db.insert(shipmentDocumentsTable).values([
    {
      shipmentId: s2.id,
      docType: sample2.documents[0].docType,
      fileName: sample2.documents[0].fileName,
      rawText: sample2.documents[0].content,
      extractedFields: {
        blNumber: "MAEU240991732",
        containerNumber: "MSKU8492014",
        incoterms: "CIF Ashdod",
        grossWeightKg: 6420,
        packageCount: 180,
        hsCode: "3822.19.00",
        eta: "2026-12-21",
      },
    },
    {
      shipmentId: s2.id,
      docType: sample2.documents[1].docType,
      fileName: sample2.documents[1].fileName,
      rawText: sample2.documents[1].content,
      extractedFields: {
        invoiceNo: "NBR-2026-0310",
        containerNumber: "MSKU8492041",
        incoterms: "FOB Rotterdam",
        grossWeightKg: 6420,
        totalValueUsd: 218500,
        hsCode: "3822.19.00",
      },
    },
  ]);

  await db.insert(discrepanciesTable).values([
    {
      shipmentId: s2.id,
      fieldName: "Container Number",
      severity: "critical",
      docALabel: "Bill of Lading",
      docAValue: "MSKU8492014",
      docBLabel: "Commercial Invoice",
      docBValue: "MSKU8492041",
      explanation:
        "Last two digits are transposed (14 vs 41). Automated port gate release and customs validation will reject mismatched container IDs.",
      recommendedAction:
        "Request corrected Commercial Invoice matching carrier B/L container MSKU8492014.",
      status: "open",
    },
    {
      shipmentId: s2.id,
      fieldName: "Incoterms",
      severity: "warning",
      docALabel: "Bill of Lading",
      docAValue: "CIF Ashdod",
      docBLabel: "Commercial Invoice",
      docBValue: "FOB Rotterdam",
      explanation:
        "Conflicting freight/insurance responsibility terms affect customs valuation base.",
      recommendedAction:
        "Confirm agreed sales contract Incoterms with importer and align invoice.",
      status: "open",
    },
  ]);

  const sample3 = SAMPLE_PACKETS[2];
  const [s3] = await db
    .insert(shipmentsTable)
    .values({
      referenceNumber: "FD-2026-1192",
      title: "Shenzhen -> Haifa CNC Actuator Housings",
      blNumber: "COSU639184520",
      containerNumber: "CSNU1084729",
      vesselVoyage: "COSCO SHIPPING PISCES / V.031W",
      shipper: "Guangdong Apex Precision CNC Co., Ltd.",
      consignee: "Galil Automation Systems Ltd.",
      originPort: "Shenzhen (Yantian), China (CNSZX)",
      destinationPort: "Haifa, Israel (ILHFA)",
      incoterms: "FOB Shenzhen",
      grossWeightKg: 9150,
      packageCount: 64,
      totalValueUsd: 86400,
      hsCodes: ["8483.90.89"],
      eta: "2027-01-04",
      status: "verified",
      confidenceScore: 0.99,
      minutesSaved: 24,
      aiSummary:
        "All 3 shipping documents (Bill of Lading, Commercial Invoice, Packing List) reconciled with zero discrepancies. Container ID, 9,150 KG gross weight, 64 wooden crates, HS 8483.90.89, and FOB Shenzhen terms match across every document. Cleared for direct ERP/TMS import.",
      correctionEmailDraft: null,
    })
    .returning();

  await db.insert(shipmentDocumentsTable).values([
    {
      shipmentId: s3.id,
      docType: sample3.documents[0].docType,
      fileName: sample3.documents[0].fileName,
      rawText: sample3.documents[0].content,
      extractedFields: {
        blNumber: "COSU639184520",
        containerNumber: "CSNU1084729",
        incoterms: "FOB Shenzhen",
        grossWeightKg: 9150,
        packageCount: 64,
        hsCode: "8483.90.89",
        eta: "2027-01-04",
      },
    },
    {
      shipmentId: s3.id,
      docType: sample3.documents[1].docType,
      fileName: sample3.documents[1].fileName,
      rawText: sample3.documents[1].content,
      extractedFields: {
        invoiceNo: "APX-2026-1192",
        containerNumber: "CSNU1084729",
        incoterms: "FOB Shenzhen",
        grossWeightKg: 9150,
        totalValueUsd: 86400,
        hsCode: "8483.90.89",
      },
    },
    {
      shipmentId: s3.id,
      docType: sample3.documents[2].docType,
      fileName: sample3.documents[2].fileName,
      rawText: sample3.documents[2].content,
      extractedFields: {
        containerNumber: "CSNU1084729",
        packageCount: 64,
        netWeightKg: 8240,
        grossWeightKg: 9150,
        volumeCbm: 24.6,
      },
    },
  ]);

  logger.info("Seeded 3 initial freight shipments");
}
