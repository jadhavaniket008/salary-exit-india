/**
 * Writes the synthetic payslip fixtures used by the unit and browser tests.
 * Every company, person, identifier and amount is fictional and illustrative.
 *
 *   node scripts/generate-payslip-fixtures.mjs
 *
 * The scanned fixture is drawn in headless Chromium (Playwright) and embedded as
 * a picture, so it has no text layer. pdf-lib cannot encrypt, so the protected
 * fixture applies the PDF standard security handler (AES-128, revision 4) here.
 */

import { createCipheriv, createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import fontkit from "@pdf-lib/fontkit";
import { chromium } from "@playwright/test";
import { PDFArray, PDFDict, PDFDocument, PDFHexString, PDFName, PDFNumber, PDFRawStream, PDFString, StandardFonts, degrees, rgb } from "pdf-lib";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(root, "e2e", "fixtures", "payslips");
const FIXED_DATE = new Date("2026-01-01T00:00:00Z");
export const PASSWORD = "Demo-2026-pass";

const font = (name, weight) =>
  readFileSync(path.join(root, "node_modules/@expo-google-fonts/noto-sans", weight, name));

async function newDocument(embedNoto = false) {
  const pdf = await PDFDocument.create();
  pdf.setCreationDate(FIXED_DATE);
  pdf.setModificationDate(FIXED_DATE);
  if (!embedNoto) {
    return { pdf, regular: await pdf.embedFont(StandardFonts.Helvetica), bold: await pdf.embedFont(StandardFonts.HelveticaBold) };
  }
  pdf.registerFontkit(fontkit);
  return {
    pdf,
    regular: await pdf.embedFont(font("NotoSans_400Regular.ttf", "400Regular"), { subset: true }),
    bold: await pdf.embedFont(font("NotoSans_700Bold.ttf", "700Bold"), { subset: true }),
  };
}

/** A page addressed from the top left, with right-aligned text for amount columns. */
function pageOf(doc, size = [595, 842]) {
  const page = doc.pdf.addPage(size);
  const height = size[1];
  const text = (value, x, top, { size: points = 10, bold = false, right = false, color } = {}) => {
    const face = bold ? doc.bold : doc.regular;
    const left = right ? x - face.widthOfTextAtSize(value, points) : x;
    page.drawText(value, { x: left, y: height - top, size: points, font: face, color });
  };
  const line = (top, from = 40, to = size[0] - 40) =>
    page.drawLine({ start: { x: from, y: height - top }, end: { x: to, y: height - top }, thickness: 0.5 });
  return { page, text, line };
}

const IDENTITY = [
  "Employee Name: Asha Illustrative",
  "Employee ID: EW-0042",
  "PAN: ABCDE1234F",
  "UAN: 100000000000",
  "Bank A/c No: 000000000000",
  "Paid Days: 31",
];

async function twoColumn() {
  const doc = await newDocument();
  const { page, text, line } = pageOf(doc);
  text("Example Widgets Pvt Ltd (fictional)", 40, 50, { size: 14, bold: true });
  text("Salary Slip for December 2026", 40, 70);
  IDENTITY.forEach((value, i) => text(value, i % 2 ? 310 : 40, 96 + Math.floor(i / 2) * 16));
  line(150);
  text("Earnings", 40, 166, { bold: true });
  text("Amount", 280, 166, { bold: true, right: true });
  text("Deductions", 310, 166, { bold: true });
  text("Amount", 555, 166, { bold: true, right: true });
  line(174);
  const left = [
    ["Basic Salary", "50,000.00"],
    ["House Rent Allowance", "20,000.00"],
    ["Special Allowance", "18,500.00"],
    ["Conveyance Allowance", "1,600.00"],
    ["Medical Allowance", "1,250.00"],
  ];
  const right = [
    ["Provident Fund", "3,000.00"],
    ["Professional Tax", "200.00"],
    ["Income Tax (TDS)", "4,350.00"],
  ];
  left.forEach(([label, amount], i) => {
    text(label, 40, 192 + i * 18);
    text(amount, 280, 192 + i * 18, { right: true });
  });
  right.forEach(([label, amount], i) => {
    text(label, 310, 192 + i * 18);
    text(amount, 555, 192 + i * 18, { right: true });
  });
  line(280);
  text("Gross Earnings", 40, 296, { bold: true });
  text("91,350.00", 280, 296, { bold: true, right: true });
  text("Total Deductions", 310, 296, { bold: true });
  text("7,550.00", 555, 296, { bold: true, right: true });
  text("Net Pay: 83,800.00", 40, 326, { size: 12, bold: true });
  text("Employer contribution to PF", 40, 348);
  text("3,000.00", 280, 348, { right: true });
  text("Amount in words: Rupees Eighty Three Thousand Eight Hundred Only", 40, 370, { size: 9 });
  page.drawText("ILLUSTRATIVE", { x: 120, y: 260, size: 60, font: doc.bold, color: rgb(0.9, 0.9, 0.9), rotate: degrees(35) });
  return doc.pdf.save();
}

async function singleTable() {
  const doc = await newDocument(true);
  const { text, line } = pageOf(doc);
  text("Sample Textiles LLP (fictional)", 60, 60, { size: 15, bold: true });
  text("Payslip — November 2026", 60, 80);
  text("Employee Code: ST-17", 60, 98);
  text("Particulars", 60, 130, { bold: true });
  text("Amount (₹)", 480, 130, { bold: true, right: true });
  line(138, 60, 490);
  const rows = [
    ["Earnings", null, true],
    ["Basic Pay", "₹32,000"],
    ["Dearness Allowance", "₹4,000"],
    ["HRA", "₹12,800"],
    ["Conveyance Allowance", "₹1,600"],
    ["Special Allowance", "₹9,600"],
    ["Gross Pay", "₹60,000", true],
    ["Deductions", null, true],
    ["Provident Fund @ 12%", "₹3,000"],
    ["Professional Tax", "₹200"],
    ["TDS", "₹1,150"],
    ["Loan Recovery", "₹2,000"],
    ["Total Deductions", "₹6,350", true],
    ["Net Salary Payable", "₹53,650", true],
  ];
  rows.forEach(([label, amount, bold], i) => {
    text(label, 60, 156 + i * 19, { bold });
    if (amount) text(amount, 480, 156 + i * 19, { bold, right: true });
  });
  return doc.pdf.save();
}

async function ytdColumns() {
  const doc = await newDocument(true);
  const { text, line } = pageOf(doc, [842, 595]);
  const small = { size: 8 };
  const amount = { size: 8, right: true };
  text("Illustrative Logistics Ltd (fictional) — Pay Slip, December 2026", 30, 40, { size: 12, bold: true });
  text("Employee Name: Ravi Illustrative    PAN: ABCDE1234F    Paid Days: 31", 30, 58, small);
  const heads = [
    ["Earnings", 30, false],
    ["Rate", 210, true],
    ["Current", 290, true],
    ["YTD", 390, true],
    ["Deductions", 430, false],
    ["Current", 690, true],
    ["YTD", 790, true],
  ];
  heads.forEach(([label, x, right]) => text(label, x, 90, { size: 8, bold: true, right }));
  line(96, 30, 800);
  const earnings = [
    ["Basic", "70,000", "70,000", "5,60,000"],
    ["House Rent Allowance", "28,000", "28,000", "2,24,000"],
    ["Special Allowance", "32,000", "32,000", "2,56,000"],
    ["Arrears", "", "6,000", "6,000"],
    ["Performance Bonus", "", "", "50,000"],
  ];
  const deductions = [
    ["Provident Fund", "3,000", "24,000"],
    ["Professional Tax", "200", "1,600"],
    ["Income Tax", "12,500", "98,000"],
    ["Voluntary PF", "2,000", "16,000"],
  ];
  earnings.forEach(([label, rate, current, ytd], i) => {
    const top = 112 + i * 15;
    text(label, 30, top, small);
    if (rate) text(rate, 210, top, amount);
    if (current) text(current, 290, top, amount);
    text(ytd, 390, top, amount);
  });
  deductions.forEach(([label, current, ytd], i) => {
    const top = 112 + i * 15;
    text(label, 430, top, small);
    text(current, 690, top, amount);
    text(ytd, 790, top, amount);
  });
  line(190, 30, 800);
  text("Gross Earnings", 30, 205, { size: 8, bold: true });
  text("1,30,000", 210, 205, amount);
  text("1,36,000", 290, 205, amount);
  text("10,96,000", 390, 205, amount);
  text("Total Deductions", 430, 205, { size: 8, bold: true });
  text("17,700", 690, 205, amount);
  text("1,39,600", 790, 205, amount);
  text("Net Pay", 30, 232, { size: 10, bold: true });
  text("1,18,300", 290, 232, { size: 10, bold: true, right: true });
  return doc.pdf.save();
}

async function multiPage() {
  const doc = await newDocument();
  const table = (page, top, rows) =>
    rows.forEach(([label, value], i) => {
      page.text(label, 50, top + i * 20);
      page.text(value, 450, top + i * 20, { right: true });
    });

  const first = pageOf(doc);
  first.text("Illustrative Systems Ltd (fictional)", 50, 55, { size: 14, bold: true });
  first.text("Salary Slip - October 2026 (page 1 of 3)", 50, 75);
  first.text("Earnings", 50, 115, { bold: true });
  first.text("Amount", 450, 115, { bold: true, right: true });
  table(first, 140, [
    ["Basic", "90,000"],
    ["House Rent Allowance", "45,000"],
    ["Special Allowance", "60,000"],
    ["Performance Incentive", "15,000"],
    ["Fuel Reimbursement", "5,000"],
    ["Total Earnings", "2,15,000"],
  ]);

  const second = pageOf(doc);
  second.text("Salary Slip - October 2026 (page 2 of 3)", 50, 60);
  second.text("Deductions", 50, 100, { bold: true });
  second.text("Amount", 450, 100, { bold: true, right: true });
  table(second, 125, [
    ["Employee PF", "10,800"],
    ["Professional Tax", "200"],
    ["Income Tax", "32,500"],
    ["Insurance Premium", "650"],
    ["Total Deductions", "44,150"],
    ["Net Pay", "1,70,850"],
    ["Amount credited to bank", "1,70,850"],
  ]);

  const third = pageOf(doc);
  third.text("Income Tax Computation (FY 2026-27)", 50, 60, { size: 12, bold: true });
  third.text("Particulars", 50, 100, { bold: true });
  third.text("Annual Amount", 450, 100, { bold: true, right: true });
  table(third, 125, [
    ["Basic", "10,80,000"],
    ["House Rent Allowance", "5,40,000"],
    ["Special Allowance", "7,20,000"],
    ["Gross Salary", "23,40,000"],
    ["Professional Tax", "2,400"],
    ["Income Tax", "3,50,000"],
    ["TDS deducted till date", "2,27,500"],
  ]);
  return doc.pdf.save();
}

/** Label and amount drawn as one string, two pairs to a line. */
async function keyValue() {
  const doc = await newDocument();
  const { text } = pageOf(doc);
  text("Demo Retail India (fictional)", 40, 50, { size: 13, bold: true });
  text("Payslip for September 2026", 40, 70);
  const rows = [
    ["Basic Salary : 45,000", "Provident Fund : 3,000"],
    ["House Rent Allowance : 18,000", "Professional Tax : 200"],
    ["Special Allowance : 12,000", ""],
    ["Gross Salary : 75,000", "Net Salary : 71,800"],
  ];
  rows.forEach(([left, right], i) => {
    text(left, 40, 110 + i * 22);
    if (right) text(right, 320, 110 + i * 22);
  });
  return doc.pdf.save();
}

const SCAN_HTML = `<!doctype html><meta charset="utf-8"><style>
  body { margin: 0; width: 1240px; height: 1754px; background: #f4f2ee; color: #1d1d1d; font-family: Arial, Helvetica, sans-serif; }
  .sheet { padding: 90px 80px; transform: rotate(0.4deg); filter: blur(0.35px); }
  h1 { font-size: 34px; margin: 0 0 8px; } p { font-size: 24px; margin: 0 0 40px; }
  table { width: 100%; border-collapse: collapse; font-size: 25px; }
  th, td { padding: 14px 10px; text-align: left; border-bottom: 2px solid #777; }
  td:nth-child(2), td:nth-child(4), th:nth-child(2), th:nth-child(4) { text-align: right; padding-right: 36px; }
  .net { font-size: 32px; font-weight: bold; margin-top: 40px; }
</style><div class="sheet">
  <h1>Scanned Sample Foods (fictional)</h1><p>Salary slip for August 2026</p>
  <table>
    <tr><th>Earnings</th><th>Amount</th><th>Deductions</th><th>Amount</th></tr>
    <tr><td>Basic</td><td>40,000</td><td>Provident Fund</td><td>3,000</td></tr>
    <tr><td>House Rent Allowance</td><td>16,000</td><td>Professional Tax</td><td>200</td></tr>
    <tr><td>Special Allowance</td><td>14,000</td><td>Income Tax</td><td>1,500</td></tr>
    <tr><td>Gross Earnings</td><td>70,000</td><td>Total Deductions</td><td>4,700</td></tr>
  </table>
  <div class="net">Net Pay 65,300</div>
</div>`;

async function scanned() {
  const browser = await chromium.launch();
  let picture;
  try {
    const page = await browser.newPage({ viewport: { width: 1240, height: 1754 }, deviceScaleFactor: 1.5 });
    await page.setContent(SCAN_HTML);
    picture = await page.screenshot({ type: "jpeg", quality: 72 });
  } finally {
    await browser.close();
  }
  const doc = await newDocument();
  const page = doc.pdf.addPage([595, 842]);
  page.drawImage(await doc.pdf.embedJpg(picture), { x: 0, y: 0, width: 595, height: 842 });
  return doc.pdf.save();
}

async function notPayslip() {
  const doc = await newDocument();
  const { text } = pageOf(doc);
  text("Fictional Cafe - Tax Invoice", 50, 60, { size: 14, bold: true });
  [
    ["Masala Dosa x 2", "240"],
    ["Filter Coffee x 2", "120"],
    ["Lunch Meal", "200"],
    ["GST 5%", "28"],
    ["Net Amount", "588"],
  ].forEach(([label, value], i) => {
    text(label, 50, 110 + i * 20);
    text(value, 300, 110 + i * 20, { right: true });
  });
  text("Thank you. This is a fictional invoice for testing.", 50, 240);
  return doc.pdf.save();
}

async function tooManyPages() {
  const doc = await newDocument();
  for (let i = 1; i <= 8; i++) pageOf(doc).text(`Fictional appendix page ${i} of 8: Basic 1,000`, 50, 60);
  return doc.pdf.save();
}

// --- Harder layouts, added after the extractor was written, to measure what it misses ----

/** Abbreviated labels, "Standard / Actual" columns and totals in a side box. */
async function abbreviated() {
  const doc = await newDocument();
  const { text, line } = pageOf(doc);
  text("Harder Layout Traders (fictional) - Salary Statement", 40, 50, { size: 12, bold: true });
  text("Pay Head", 40, 90, { bold: true });
  text("Standard", 300, 90, { bold: true, right: true });
  text("Actual", 400, 90, { bold: true, right: true });
  line(96);
  [
    ["Basic & DA", "55,000", "55,000"],
    ["H.R.A.", "22,000", "22,000"],
    ["Conv. Allow.", "1,600", "1,600"],
    ["Spl. Allow.", "11,400", "11,400"],
    ["Perf. Pay", "8,000", "7,500"],
    ["Prov. Fund", "", "3,000"],
    ["Prof. Tax", "", "200"],
    ["Income-tax", "", "6,200"],
    ["Mediclaim", "", "450"],
  ].forEach(([label, standard, actual], i) => {
    text(label, 40, 114 + i * 17);
    if (standard) text(standard, 300, 114 + i * 17, { right: true });
    text(actual, 400, 114 + i * 17, { right: true });
  });
  line(268);
  text("Total Pay", 40, 286);
  text("97,500", 400, 286, { right: true });
  text("Take-Home", 440, 114, { bold: true });
  text("87,650", 440, 132, { size: 14, bold: true });
  return doc.pdf.save();
}

/** Labels across the top and amounts in the row below. */
async function horizontal() {
  const doc = await newDocument();
  const { text, line } = pageOf(doc, [842, 595]);
  text("Sideways Services (fictional) - Pay Advice", 30, 40, { size: 12, bold: true });
  const columns = [
    ["Basic", "40,000"],
    ["HRA", "16,000"],
    ["Special Allow.", "9,000"],
    ["Gross", "65,000"],
    ["PF", "3,000"],
    ["PT", "200"],
    ["TDS", "900"],
    ["Net Pay", "60,900"],
  ];
  columns.forEach(([label, value], i) => {
    text(label, 30 + i * 98, 90, { bold: true });
    text(value, 30 + i * 98, 110);
  });
  line(96, 30, 810);
  return doc.pdf.save();
}

/** A PDF header followed by bytes that are not a PDF. */
function malformed() {
  const noise = Array.from({ length: 64 }, (_, i) => createHash("sha256").update(`noise-${i}`).digest());
  return Buffer.concat([Buffer.from("%PDF-1.7\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R\n"), ...noise]);
}

// --- PDF standard security handler, AES-128 (V4, R4) --------------------------------

const PAD = Buffer.from(
  "28bf4e5e4e758a4164004e56fffa01082e2e00b6d0683e802f0ca9fe6453697a",
  "hex"
);
const md5 = (...parts) => createHash("md5").update(Buffer.concat(parts)).digest();
const padded = (password) => Buffer.concat([Buffer.from(password, "latin1"), PAD]).subarray(0, 32);

function rc4(key, data) {
  const s = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 0, j = 0; i < 256; i++) {
    j = (j + s[i] + key[i % key.length]) & 255;
    [s[i], s[j]] = [s[j], s[i]];
  }
  const result = Buffer.alloc(data.length);
  for (let n = 0, i = 0, j = 0; n < data.length; n++) {
    i = (i + 1) & 255;
    j = (j + s[i]) & 255;
    [s[i], s[j]] = [s[j], s[i]];
    result[n] = data[n] ^ s[(s[i] + s[j]) & 255];
  }
  return result;
}

function rc4Rounds(key, data) {
  let value = data;
  for (let round = 0; round < 20; round++) value = rc4(Buffer.from(key.map((byte) => byte ^ round)), value);
  return value;
}

async function protect(bytes, userPassword, ownerPassword = "fixture-owner") {
  const pdf = await PDFDocument.load(bytes, { updateMetadata: false });
  const id = md5(Buffer.from("salaryexit-fixture-id"));
  const permissions = Buffer.alloc(4);
  permissions.writeInt32LE(-4);

  let ownerKey = md5(padded(ownerPassword));
  for (let i = 0; i < 50; i++) ownerKey = md5(ownerKey);
  const ownerValue = rc4Rounds(ownerKey, padded(userPassword));

  let fileKey = md5(padded(userPassword), ownerValue, permissions, id);
  for (let i = 0; i < 50; i++) fileKey = md5(fileKey);
  const userValue = Buffer.concat([rc4Rounds(fileKey, md5(PAD, id)), Buffer.alloc(16)]);

  let counter = 0;
  const encrypt = (data, ref) => {
    const tail = Buffer.alloc(5);
    tail.writeUIntLE(ref.objectNumber, 0, 3);
    tail.writeUIntLE(ref.generationNumber, 3, 2);
    const key = md5(fileKey, tail, Buffer.from("sAlT", "latin1"));
    const iv = md5(Buffer.from(`iv-${counter++}`));
    const cipher = createCipheriv("aes-128-cbc", key, iv);
    return Buffer.concat([iv, cipher.update(data), cipher.final()]);
  };
  const hex = (data) => PDFHexString.of(data.toString("hex"));
  const walk = (value, ref) => {
    if (value instanceof PDFString || value instanceof PDFHexString) return hex(encrypt(Buffer.from(value.asBytes()), ref));
    if (value instanceof PDFDict) for (const [key, child] of value.entries()) value.set(key, walk(child, ref));
    if (value instanceof PDFArray) for (let i = 0; i < value.size(); i++) value.set(i, walk(value.get(i), ref));
    return value;
  };

  for (const [ref, object] of pdf.context.enumerateIndirectObjects()) {
    if (object instanceof PDFRawStream) {
      walk(object.dict, ref);
      const data = encrypt(Buffer.from(object.contents), ref);
      object.dict.set(PDFName.of("Length"), PDFNumber.of(data.length));
      pdf.context.assign(ref, PDFRawStream.of(object.dict, data));
    } else {
      pdf.context.assign(ref, walk(object, ref));
    }
  }

  const encryption = pdf.context.obj({
    Filter: "Standard",
    V: 4,
    R: 4,
    Length: 128,
    P: -4,
    CF: { StdCF: { CFM: "AESV2", AuthEvent: "DocOpen", Length: 16 } },
    StmF: "StdCF",
    StrF: "StdCF",
  });
  encryption.set(PDFName.of("O"), hex(ownerValue));
  encryption.set(PDFName.of("U"), hex(userValue));
  pdf.context.trailerInfo.Encrypt = pdf.context.register(encryption);
  pdf.context.trailerInfo.ID = pdf.context.obj([hex(id), hex(id)]);
  return pdf.save({ useObjectStreams: false });
}

mkdirSync(out, { recursive: true });
const files = {
  "two-column.pdf": await twoColumn(),
  "single-table.pdf": await singleTable(),
  "ytd-columns.pdf": await ytdColumns(),
  "multi-page.pdf": await multiPage(),
  "password-protected.pdf": await protect(await keyValue(), PASSWORD),
  "scanned-image-only.pdf": await scanned(),
  "hard-abbreviated.pdf": await abbreviated(),
  "hard-horizontal.pdf": await horizontal(),
  "not-a-payslip.pdf": await notPayslip(),
  "too-many-pages.pdf": await tooManyPages(),
  "malformed.pdf": malformed(),
};
for (const [name, bytes] of Object.entries(files)) {
  writeFileSync(path.join(out, name), bytes);
  console.log(`${name}  ${bytes.length} bytes`);
}
