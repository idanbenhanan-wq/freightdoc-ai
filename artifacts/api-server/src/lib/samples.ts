export interface SampleDoc {
  docType:
    | "bill_of_lading"
    | "commercial_invoice"
    | "packing_list"
    | "arrival_notice";
  fileName: string;
  content: string;
  imageDataUrl: null;
}

export interface SamplePacketData {
  id: string;
  title: string;
  lane: string;
  description: string;
  expectedOutcome: string;
  documents: SampleDoc[];
}

export const SAMPLE_PACKETS: SamplePacketData[] = [
  {
    id: "shanghai-haifa-electronics",
    title: "Shanghai -> Haifa Consumer Electronics FCL",
    lane: "CNSHA -> ILHFA",
    description:
      "40ft HC ocean container with solar inverters and control modules. Contains a 1,240 kg gross weight discrepancy between the Bill of Lading and Packing List plus an HS code mismatch.",
    expectedOutcome: "Critical mismatch (2 discrepancies caught before customs)",
    documents: [
      {
        docType: "bill_of_lading",
        fileName: "BL_ZIMUSHA8841209.txt",
        imageDataUrl: null,
        content: `OCEAN BILL OF LADING - ORIGINAL
Carrier: ZIM Integrated Shipping Services Ltd.
B/L No.: ZIMUSHA8841209
Vessel / Voyage: ZIM MOUNT EVEREST / V.042W
Port of Loading: Shanghai, China (CNSHA)
Port of Discharge: Haifa, Israel (ILHFA)
Estimated Time of Arrival (ETA): 2026-12-28

Shipper:
Shenzhen Helion Power Electronics Co., Ltd.
No. 88 High-Tech Industrial Park, Bao'an District, Shenzhen, China

Consignee:
Levant Energy Distribution Ltd.
14 HaHistadrut Ave, Haifa Bay 26110, Israel

Container No.: ZIMU4920184 (40' High Cube)
Seal No.: ZIM773920
Freight Terms: CIF Haifa
Packages: 420 Cartons on 20 Pallets
Description of Goods: Grid-Tie Solar Inverters & Monitoring Modules
HS Code: 8504.40.95
Gross Weight: 14,820 KG
Measurement: 58.4 CBM`,
      },
      {
        docType: "commercial_invoice",
        fileName: "INV_2026_8841_Helion.txt",
        imageDataUrl: null,
        content: `COMMERCIAL INVOICE
Invoice No.: HEL-2026-8841
Invoice Date: 2026-11-29
Seller / Shipper: Shenzhen Helion Power Electronics Co., Ltd.
Buyer / Consignee: Levant Energy Distribution Ltd., Haifa, Israel
Incoterms: CIF Haifa
Port of Loading: Shanghai, China
Port of Discharge: Haifa, Israel
Reference B/L: ZIMUSHA8841209
Container No.: ZIMU4920184

Line Items:
1. 300 pcs Helion Pro 10kW Solar Inverter | HS Code: 8504.40.30 | Unit Price: $410.00 | Total: $123,000.00
2. 120 pcs Helion Smart Grid Gateway | HS Code: 8517.62.00 | Unit Price: $145.00 | Total: $17,400.00

Total Packages: 420 Cartons
Total Invoice Value: USD 140,400.00
Currency: USD`,
      },
      {
        docType: "packing_list",
        fileName: "PL_2026_8841_Helion.txt",
        imageDataUrl: null,
        content: `PACKING LIST
Document Ref: PL-HEL-8841
Related Invoice: HEL-2026-8841
Shipper: Shenzhen Helion Power Electronics Co., Ltd.
Consignee: Levant Energy Distribution Ltd.
Container No.: ZIMU4920184

Packing Breakdown:
- Pallets 1-16: 300 Cartons Solar Inverters (Net: 10,800 KG, Gross: 11,640 KG)
- Pallets 17-20: 120 Cartons Smart Grid Gateways (Net: 1,680 KG, Gross: 1,940 KG)

Total Pallets: 20 Pallets
Total Cartons: 420 Cartons
Total Net Weight: 12,480 KG
Total Gross Weight: 13,580 KG
Total Volume: 58.4 CBM`,
      },
    ],
  },
  {
    id: "rotterdam-ashdod-pharma",
    title: "Rotterdam -> Ashdod Cold-Chain Diagnostics",
    lane: "NLRTM -> ILASH",
    description:
      "20ft Reefer container carrying temperature-controlled lab reagents. Contains a transposed container number digit and conflicting Incoterms across documents.",
    expectedOutcome: "Critical mismatch (Container ID typo + Incoterms conflict)",
    documents: [
      {
        docType: "bill_of_lading",
        fileName: "BL_MAEU240991732.txt",
        imageDataUrl: null,
        content: `SEA WAYBILL / BILL OF LADING
Carrier: Maersk Line
B/L No.: MAEU240991732
Vessel / Voyage: MAERSK SENTOSA / V.619S
Port of Loading: Rotterdam, Netherlands (NLRTM)
Port of Discharge: Ashdod, Israel (ILASH)
ETA: 2026-12-21

Shipper:
Nordic BioReagents B.V.
Waalhaven Oostzijde 91, 3087 BM Rotterdam, Netherlands

Consignee:
MedCore Diagnostics Israel Ltd.
7 HaMada St, Rehovot Science Park, Israel

Container No.: MSKU8492014 (20' Reefer, Setpoint +4.0C)
Incoterms: CIF Ashdod
Packages: 180 Insulated Thermal Boxes
Description: In-Vitro Clinical Diagnostic Reagents (Non-Hazardous)
HS Code: 3822.19.00
Gross Weight: 6,420 KG`,
      },
      {
        docType: "commercial_invoice",
        fileName: "INV_NBR_2026_310.txt",
        imageDataUrl: null,
        content: `COMMERCIAL INVOICE
Invoice No.: NBR-2026-0310
Date: 2026-12-03
Exporter: Nordic BioReagents B.V., Rotterdam, Netherlands
Importer: MedCore Diagnostics Israel Ltd., Rehovot, Israel
B/L Reference: MAEU240991732
Container No.: MSKU8492041
Incoterms: FOB Rotterdam
Port of Loading: Rotterdam, Netherlands
Port of Discharge: Ashdod, Israel

Goods:
180 Thermal Boxes - Clinical Assay Reagent Kits (HS 3822.19.00)
Total Gross Weight: 6,420 KG
Total Amount: USD 218,500.00`,
      },
    ],
  },
  {
    id: "shenzhen-haifa-machinery",
    title: "Shenzhen -> Haifa CNC Precision Parts FCL",
    lane: "CNSZX -> ILHFA",
    description:
      "Clean, fully aligned 20ft FCL shipment packet where Bill of Lading, Commercial Invoice, and Packing List match across all customs and ERP fields.",
    expectedOutcome: "Verified clean match (Ready for immediate ERP export)",
    documents: [
      {
        docType: "bill_of_lading",
        fileName: "BL_COSU639184520.txt",
        imageDataUrl: null,
        content: `BILL OF LADING
Carrier: COSCO Shipping Lines
B/L No.: COSU639184520
Vessel / Voyage: COSCO SHIPPING PISCES / V.031W
Port of Loading: Shenzhen (Yantian), China (CNSZX)
Port of Discharge: Haifa, Israel (ILHFA)
ETA: 2027-01-04

Shipper:
Guangdong Apex Precision CNC Co., Ltd.
Dongguan Industrial Zone, Guangdong, China

Consignee:
Galil Automation Systems Ltd.
22 Industrial Park North, Karmiel, Israel

Container No.: CSNU1084729 (20' Dry Standard)
Incoterms: FOB Shenzhen
Packages: 64 Wooden Crates
Description: CNC Machined Aluminum Actuator Housings
HS Code: 8483.90.89
Gross Weight: 9,150 KG`,
      },
      {
        docType: "commercial_invoice",
        fileName: "INV_APX_2026_1192.txt",
        imageDataUrl: null,
        content: `COMMERCIAL INVOICE
Invoice No.: APX-2026-1192
Date: 2026-12-06
Shipper: Guangdong Apex Precision CNC Co., Ltd.
Consignee: Galil Automation Systems Ltd., Karmiel, Israel
B/L No.: COSU639184520
Container No.: CSNU1084729
Incoterms: FOB Shenzhen
Port of Loading: Shenzhen, China
Port of Discharge: Haifa, Israel

Goods: 64 Wooden Crates of CNC Machined Aluminum Actuator Housings
HS Code: 8483.90.89
Gross Weight: 9,150 KG
Total Value: USD 86,400.00`,
      },
      {
        docType: "packing_list",
        fileName: "PL_APX_2026_1192.txt",
        imageDataUrl: null,
        content: `PACKING LIST
Ref: PL-APX-1192
Invoice Ref: APX-2026-1192
Container No.: CSNU1084729
Shipper: Guangdong Apex Precision CNC Co., Ltd.
Consignee: Galil Automation Systems Ltd.

64 ISPM-15 Certified Wooden Crates
Net Weight: 8,240 KG
Gross Weight: 9,150 KG
Volume: 24.6 CBM`,
      },
    ],
  },
];
