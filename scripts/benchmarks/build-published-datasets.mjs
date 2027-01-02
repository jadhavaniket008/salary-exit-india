/**
 * Builds versioned Category A / openly licensed aggregate files from official
 * published tables. Does not download or ingest PLFS unit-level microdata.
 *
 *   node scripts/benchmarks/build-published-datasets.mjs
 */
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import { inflateRawSync } from "node:zlib";

const ROOT = process.cwd();
const SOURCE = path.join(ROOT, "data", "benchmarks", "_source");
const REVIEWED = "2027-01-01";

function unzip(buf) {
  const files = new Map();
  let offset = 0;
  while (offset + 30 <= buf.length) {
    const sig = buf.readUInt32LE(offset);
    if (sig !== 0x04034b50) break;
    const method = buf.readUInt16LE(offset + 8);
    const compressed = buf.readUInt32LE(offset + 18);
    const nameLen = buf.readUInt16LE(offset + 26);
    const extraLen = buf.readUInt16LE(offset + 28);
    const name = buf.subarray(offset + 30, offset + 30 + nameLen).toString("utf8");
    const dataStart = offset + 30 + nameLen + extraLen;
    const data = buf.subarray(dataStart, dataStart + compressed);
    files.set(name, method === 0 ? Buffer.from(data) : inflateRawSync(data));
    offset = dataStart + compressed;
  }
  return files;
}

function sharedStrings(xml) {
  const items = [];
  const re = /<si\b[\s\S]*?<\/si>/g;
  let m;
  while ((m = re.exec(xml))) {
    items.push(
      [...m[0].matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)]
        .map((t) => t[1].replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">"))
        .join("")
    );
  }
  return items;
}

function colIndex(ref) {
  const letters = ref.replace(/\d+/g, "");
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

function sheetRows(xml, strings) {
  const rows = [];
  const rowRe = /<row\b[^>]*>([\s\S]*?)<\/row>/g;
  let rm;
  while ((rm = rowRe.exec(xml))) {
    const cells = [];
    const cellRe = /<c\b([^>]*)>([\s\S]*?)<\/c>/g;
    let cm;
    while ((cm = cellRe.exec(rm[1]))) {
      const attrs = cm[1];
      const ref = /r="([A-Z]+\d+)"/.exec(attrs)?.[1];
      if (!ref) continue;
      const t = /t="([^"]+)"/.exec(attrs)?.[1];
      const v = /<v>([\s\S]*?)<\/v>/.exec(cm[2])?.[1];
      let value = "";
      if (t === "s" && v !== undefined) value = strings[Number(v)] ?? "";
      else if (v !== undefined) value = v;
      cells[colIndex(ref)] = value;
    }
    rows.push(cells);
  }
  return rows;
}

function readSheet(file) {
  const zip = unzip(readFileSync(file));
  const stringsXml = zip.get("xl/sharedStrings.xml")?.toString("utf8") ?? "";
  const strings = stringsXml ? sharedStrings(stringsXml) : [];
  const sheetName = [...zip.keys()].find((k) => k.startsWith("xl/worksheets/sheet"));
  return sheetRows(zip.get(sheetName).toString("utf8"), strings);
}

const round2 = (n) => Math.round(Number(n) * 100) / 100;
const slug = (value) =>
  value
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const PLFS_LIMITATIONS = [
  "Average of reported wage or salary earnings in the preceding calendar month for regular wage or salaried employees in current weekly status.",
  "Not take-home pay, not annual CTC, and not a median or percentile.",
  "Covers regular wage or salaried employees only, not the whole Indian population.",
  "PLFS 2025 used a revised sampling design; 2025 figures may not be strictly comparable with 2022–2024.",
  "SalaryExit republishes the published aggregate and does not present it as an official MoSPI product.",
];

function record(partial) {
  return {
    currency: "INR",
    statisticType: "mean",
    weightingMethodology: "Published PLFS survey-weighted estimate; SalaryExit does not reweight.",
    licenceStatus: "permitted-category-a",
    verificationStatus: "verified",
    lastReviewedDate: REVIEWED,
    reviewStatus: "approved",
    ...partial,
  };
}

function buildTable38() {
  const rows = readSheet(path.join(SOURCE, "plfs-2025-table-38.xlsx"));
  const records = [];
  const sampleRow = rows.find((row) => String(row[0] ?? "").trim().startsWith("sample"));
  const sample = sampleRow
    ? {
        ruralMale: Number(sampleRow[1]),
        ruralFemale: Number(sampleRow[2]),
        ruralPerson: Number(sampleRow[3]),
        urbanMale: Number(sampleRow[4]),
        urbanFemale: Number(sampleRow[5]),
        urbanPerson: Number(sampleRow[6]),
        allMale: Number(sampleRow[7]),
        allFemale: Number(sampleRow[8]),
        allPerson: Number(sampleRow[9]),
      }
    : null;
  const sectors = [
    { sector: "rural", male: 1, female: 2, person: 3 },
    { sector: "urban", male: 4, female: 5, person: 6 },
    { sector: "rural-urban", male: 7, female: 8, person: 9 },
  ];
  for (const row of rows) {
    const name = String(row[0] ?? "").trim();
    if (!name || name.startsWith("Table") || name.startsWith("State") || name === "2" || name === "(1)" || name.startsWith("Note") || name.startsWith("1.") || name.startsWith("2.") || name.startsWith("sample")) {
      continue;
    }
    const geography = name === "all India" ? "all-india" : slug(name);
    for (const sector of sectors) {
      for (const sex of ["male", "female", "person"]) {
        const raw = row[sector[sex]];
        if (raw === undefined || raw === "") continue;
        const value = round2(raw);
        if (!Number.isFinite(value) || value <= 0) continue;
        const sampleSize =
          geography === "all-india" && sample
            ? sector.sector === "rural"
              ? sex === "male"
                ? sample.ruralMale
                : sex === "female"
                  ? sample.ruralFemale
                  : sample.ruralPerson
              : sector.sector === "urban"
                ? sex === "male"
                  ? sample.urbanMale
                  : sex === "female"
                    ? sample.urbanFemale
                    : sample.urbanPerson
                : sex === "male"
                  ? sample.allMale
                  : sex === "female"
                    ? sample.allFemale
                    : sample.allPerson
            : null;
        records.push(
          record({
            id: `mospi-plfs-2025-t38-${geography}-${sector.sector}-${sex}`,
            source: "MoSPI PLFS Annual Report Calendar Year 2025, Appendix A Table 38",
            sourceUrl: "https://www.mospi.gov.in/uploads/documents/publicationsReports/APPENDIX-A/Table__38.xlsx",
            sourceTable: "Table 38",
            referenceYear: 2025,
            measurementPeriod: "preceding-calendar-month",
            population: "Regular wage/salaried employees in current weekly status",
            earningsDefinition: "monthly-reported-earnings",
            value,
            geography,
            geographyLabel: name === "all India" ? "All India" : name,
            sector: sector.sector,
            sex,
            sampleSize,
            effectiveSampleSize: null,
            limitations: PLFS_LIMITATIONS,
          })
        );
      }
    }
  }
  return { records, sample };
}

const OCCUPATIONS = [
  { code: "1", label: "Managers" },
  { code: "2", label: "Professionals" },
  { code: "3", label: "Technicians and associate professionals" },
  { code: "4", label: "Clerks / clerical support workers" },
  { code: "5", label: "Service and sales workers" },
  { code: "6", label: "Skilled agricultural, forestry and fishery workers" },
  { code: "7", label: "Craft and related trades workers" },
  { code: "8", label: "Plant and machine operators and assemblers" },
  { code: "9", label: "Elementary occupations" },
  { code: "all", label: "All occupations" },
];

function buildTable51() {
  const rows = readSheet(path.join(SOURCE, "plfs-2025-table-51.xlsx"));
  const records = [];
  let current = null;
  for (const row of rows) {
    const label = String(row[0] ?? "").replace(/\s+/g, " ").trim().toLowerCase();
    if (label.includes("rural+urban") && label.includes("male") && !label.includes("female") && !label.includes("person")) {
      current = { sector: "rural-urban", sex: "male" };
    } else if (label.includes("rural+urban") && label.includes("female")) {
      current = { sector: "rural-urban", sex: "female" };
    } else if (label.includes("rural+urban") && label.includes("person")) {
      current = { sector: "rural-urban", sex: "person" };
    } else if (label.startsWith("rural") && label.includes("male") && !label.includes("female") && !label.includes("person") && !label.includes("urban")) {
      current = { sector: "rural", sex: "male" };
    } else if (label.startsWith("rural") && label.includes("female") && !label.includes("urban")) {
      current = { sector: "rural", sex: "female" };
    } else if (label.startsWith("rural") && label.includes("person") && !label.includes("urban")) {
      current = { sector: "rural", sex: "person" };
    } else if (label.startsWith("urban") && label.includes("male") && !label.includes("female") && !label.includes("person")) {
      current = { sector: "urban", sex: "male" };
    } else if (label.startsWith("urban") && label.includes("female")) {
      current = { sector: "urban", sex: "female" };
    } else if (label.startsWith("urban") && label.includes("person")) {
      current = { sector: "urban", sex: "person" };
    } else if (label.startsWith("average wage") && current) {
      current.values = row.slice(1, 11).map((v) => (v === "" || v === undefined ? null : round2(v)));
    } else if (label.startsWith("sample") && current?.values) {
      current.samples = row.slice(1, 11).map((v) => (v === "" || v === undefined ? null : Number(v)));
      OCCUPATIONS.forEach((occupation, index) => {
        const value = current.values[index];
        const sampleSize = current.samples[index];
        if (value === null || !Number.isFinite(value) || value <= 0) return;
        records.push(
          record({
            id: `mospi-plfs-2025-t51-${occupation.code}-${current.sector}-${current.sex}`,
            source: "MoSPI PLFS Annual Report Calendar Year 2025, Appendix A Table 51",
            sourceUrl: "https://www.mospi.gov.in/uploads/documents/publicationsReports/APPENDIX-A/Table__51.xlsx",
            sourceTable: "Table 51",
            referenceYear: 2025,
            measurementPeriod: "preceding-calendar-month",
            population: "Regular wage/salaried employees in current weekly status",
            earningsDefinition: "monthly-reported-earnings",
            value,
            geography: "all-india",
            geographyLabel: "All India",
            sector: current.sector,
            sex: current.sex,
            occupation: occupation.code,
            occupationLabel: occupation.label,
            sampleSize: Number.isFinite(sampleSize) ? sampleSize : null,
            effectiveSampleSize: null,
            limitations: [
              ...PLFS_LIMITATIONS,
              "Occupation estimates may be subject to high sampling fluctuations.",
            ],
          })
        );
      });
      current = null;
    }
  }
  return records;
}

function historical() {
  const years = {
    2025: { rural: [19300, 13208, 17841], urban: [27973, 21653, 26247], all: [24217, 18353, 22699] },
    2024: { rural: [18444, 12343, 17077], urban: [26432, 20131, 24744], all: [22891, 17126, 21455] },
    2023: { rural: [17488, 12201, 16262], urban: [25183, 19421, 23672], all: [21717, 16456, 20408] },
    2022: { rural: [16415, 10489, 15152], urban: [23848, 18615, 22529], all: [20517, 15406, 19316] },
  };
  const records = [];
  for (const [year, sectors] of Object.entries(years)) {
    for (const [sector, values] of Object.entries(sectors)) {
      ["male", "female", "person"].forEach((sex, index) => {
        records.push(
          record({
            id: `mospi-plfs-${year}-stmt11-${sector}-${sex}`,
            source: "MoSPI PLFS Annual Report Calendar Year 2025, Statement 11",
            sourceUrl:
              "https://mospi.gov.in/uploads/publications_reports/publications_reports1780040415321_0624fb13-fb47-40bc-b470-7c7e9635c3ef_PLFS_2025_F_REV_29052026.pdf",
            sourceTable: "Statement 11",
            referenceYear: Number(year),
            measurementPeriod: "preceding-calendar-month",
            population: "Regular wage/salaried employees in current weekly status",
            earningsDefinition: "monthly-reported-earnings",
            value: values[index],
            geography: "all-india",
            geographyLabel: "All India",
            sector: sector === "all" ? "rural-urban" : sector,
            sex,
            sampleSize: null,
            effectiveSampleSize: null,
            limitations: [
              ...PLFS_LIMITATIONS,
              "Statement 11 publishes rounded rupee integers. Use Table 38 for two-decimal 2025 state and all-India figures.",
            ],
          })
        );
      });
    }
  }
  return records;
}

function incomeTaxBands() {
  const bands = [
    ["= 0", 0, 0, 37496482, null, null],
    [">0 and <=1,50,000", 0, 150000, 2312578, 20982.66, 0.91],
    [">150,000 and <= 2,00,000", 150000, 200000, 1438185, 25827.58, 1.8],
    [">2,00,000 and <=2,50,000", 200000, 250000, 1612830, 37176.67, 2.31],
    [">2,50,000 and <= 3,50,000", 250000, 350000, 3036380, 92043.47, 3.03],
    [">3,50,000 and <= 4,00,000", 350000, 400000, 1663733, 62501.63, 3.76],
    [">4,00,000 and <= 4,50,000", 400000, 450000, 1876799, 80061.05, 4.27],
    [">4,50,000 and <= 5,00,000", 450000, 500000, 1784919, 85067.98, 4.77],
    [">5,00,000 and <= 5,50,000", 500000, 550000, 1712549, 90227.17, 5.27],
    [">5,50,000 and <= 9,50,000", 550000, 950000, 11979721, 867311.76, 7.24],
    [">9,50,000 and <= 10,00,000", 950000, 1000000, 827163, 80619.21, 9.75],
    [">10,00,000 and <=15,00,000", 1000000, 1500000, 5049668, 608260.79, 12.05],
    [">15,00,000 and <= 20,00,000", 1500000, 2000000, 1912314, 328180.29, 17.16],
    [">20,00,000 and <= 25,00,000", 2000000, 2500000, 924555, 205771.92, 22.26],
    [">25,00,000 and <= 50,00,000", 2500000, 5000000, 1381282, 463930.78, 33.59],
    [">50,00,000 and <= 1,00,00,000", 5000000, 10000000, 334110, 223993.48, 67.04],
    [">1,00,00,000 and <=5,00,00,000", 10000000, 50000000, 112685, 191708.07, 170.13],
    [">5,00,00,000 and <=10,00,00,000", 50000000, 100000000, 3756, 25418.26, 676.74],
    [">10,00,00,000 and <=25,00,00,000", 100000000, 250000000, 1260, 18330.07, 1454.77],
    [">25,00,00,000 and <=50,00,00,000", 250000000, 500000000, 230, 7868.45, 3421.07],
    [">50,00,00,000 and <=100,00,00,000", 500000000, 1000000000, 68, 4562.6, 6709.71],
    [">100,00,00,000 and <=500,00,00,000", 1000000000, 5000000000, 19, 3372.61, 17750.58],
  ];
  return bands.map(([label, low, high, returns, sumCrore, avgLakh], index) =>
    record({
      id: `itd-ay-2023-24-t22-${index}`,
      source: "Income Tax Department, Income Tax Return Statistics AY 2023-24, Table 2.2",
      sourceUrl: "https://www.incometaxindia.gov.in/documents/d/guest/approved-version-income-tax-return-statistics-for-the-ay-2023-24-pdf",
      sourceTable: "Table 2.2 Individual — Range of Salary Income",
      referenceYear: "AY 2023-24",
      measurementPeriod: "assessment-year",
      population: "Individual income-tax returns selected after consistency rules; not the whole Indian population",
      earningsDefinition: "tax-return-salary-income",
      statisticType: "band",
      value: returns,
      bandLabel: label,
      bandLowExclusive: low,
      bandHighInclusive: high,
      sumSalaryIncomeCrore: sumCrore,
      withinBandAverageLakh: avgLakh,
      geography: "all-india",
      geographyLabel: "All India (filers)",
      sampleSize: returns,
      effectiveSampleSize: null,
      weightingMethodology: "Census of selected e-filed and paper returns, not a sample survey.",
      licenceStatus: "permitted-attribution",
      limitations: [
        "These are salary-income bands from individual tax returns, not earnings of the whole Indian population.",
        "Zero-salary returns are included in the published total of 75,461,286 individual returns.",
        "Within-band averages are official within that band only. They must not be averaged into a headline national salary.",
        "A band count is not a percentile of India.",
      ],
    })
  );
}

function ilostat() {
  const rows = [
    [2025, "person", 22219.99],
    [2025, "male", 23964.154],
    [2025, "female", 17437.61],
    [2024, "person", 20811.6],
    [2024, "male", 22628.323],
    [2024, "female", 15747.887],
    [2023, "person", 19783.492],
    [2023, "male", 21513.812],
    [2023, "female", 15058.111],
    [2022, "person", 18799.404],
    [2022, "male", 20268.842],
    [2022, "female", 14360.507],
  ];
  return rows.map(([year, sex, value]) =>
    record({
      id: `ilostat-ear-emta-${year}-${sex}`,
      source: "ILOSTAT EAR_EMTA_SEX_CUR_NB, India, local currency",
      sourceUrl: "https://rplumber.ilo.org/data/indicator/?format=.csv&id=EAR_EMTA_SEX_CUR_NB_A&ref_area=IND",
      sourceTable: "EAR_EMTA_SEX_CUR_NB",
      referenceYear: year,
      measurementPeriod: "monthly",
      population: "Employees; ILO processing of PLFS. Not identical to MoSPI regular wage/salaried Table 38.",
      earningsDefinition: "monthly-employee-earnings-ilostat",
      value,
      geography: "all-india",
      geographyLabel: "India",
      sector: "all",
      sex,
      sampleSize: null,
      effectiveSampleSize: null,
      weightingMethodology: "ILOSTAT published observation; SalaryExit does not recompute from microdata.",
      licenceStatus: "permitted-cc-by-4.0",
      limitations: [
        "ILOSTAT employee average monthly earnings are a different measure from MoSPI PLFS regular wage/salaried earnings.",
        "Do not compare this figure with take-home pay or tax-return salary income without an explicit incompatibility notice.",
        "This is an adaptation of ILO data and is not an official ILO figure.",
      ],
    })
  );
}

function writeJson(rel, data) {
  const file = path.join(ROOT, rel);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
}

const table38 = buildTable38();
const table51 = buildTable51();
const hist = historical();
const tax = incomeTaxBands();
const ilo = ilostat();

const allIndiaPerson = table38.records.find((r) => r.id === "mospi-plfs-2025-t38-all-india-rural-urban-person");
if (!allIndiaPerson || allIndiaPerson.value !== 22698.65 || allIndiaPerson.sampleSize !== 123782) {
  throw new Error(`Table 38 all-India person check failed: ${JSON.stringify(allIndiaPerson)}`);
}
const managers = table51.find((r) => r.id === "mospi-plfs-2025-t51-1-rural-urban-person");
if (!managers || managers.value !== 50408.21 || managers.sampleSize !== 5273) {
  throw new Error(`Table 51 managers check failed: ${JSON.stringify(managers)}`);
}

writeJson("data/benchmarks/mospi/plfs-2025-table-38.json", {
  datasetId: "mospi-plfs-2025-table-38",
  version: "2025.1",
  records: table38.records,
});
writeJson("data/benchmarks/mospi/plfs-2025-table-51.json", {
  datasetId: "mospi-plfs-2025-table-51",
  version: "2025.1",
  records: table51,
});
writeJson("data/benchmarks/mospi/plfs-statement-11-historical.json", {
  datasetId: "mospi-plfs-statement-11",
  version: "2025.1",
  records: hist,
});
writeJson("data/benchmarks/income-tax/ay-2023-24-table-2-2.json", {
  datasetId: "itd-ay-2023-24-table-2-2",
  version: "2024.1",
  totals: { individualReturns: 75461286, salaryIncomeCrore: 3523216.5, zeroSalaryReturns: 37496482 },
  records: tax,
});
writeJson("data/benchmarks/ilostat/india-employee-earnings.json", {
  datasetId: "ilostat-ear-emta-india",
  version: "2025.1",
  records: ilo,
});
writeJson("data/benchmarks/technology/excluded.json", {
  datasetId: "technology-excluded",
  version: "2027.1",
  records: [],
  exclusions: [
    {
      source: "Stack Overflow Developer Survey",
      reason:
        "Public data are ODbL 1.0 with share-alike. Unit-level results were not ingested. No verified India aggregate was computed from the official file.",
    },
    {
      source: "Private compensation websites",
      reason: "Not scraped. Public readability is not commercial reuse permission.",
    },
  ],
});
writeJson("data/benchmarks/methodology/unavailable.json", {
  ageCohorts: {
    status: "unavailable",
    reason: "PLFS 2025 published earnings tables reviewed for this release do not include a regular-salaried earnings-by-age table.",
  },
  regularSalariedIndustryEarnings: {
    status: "unavailable",
    reason: "Table 52 publishes casual-labour daily wages by industry, not regular wage/salaried monthly earnings.",
  },
});
writeJson("data/benchmarks/manifest.json", {
  reviewedOn: REVIEWED,
  publicationRule: "Only verified records with permitted reuse and reviewStatus approved are published.",
  datasets: [
    { id: "mospi-plfs-2025-table-38", path: "mospi/plfs-2025-table-38.json", records: table38.records.length, publish: true },
    { id: "mospi-plfs-2025-table-51", path: "mospi/plfs-2025-table-51.json", records: table51.length, publish: true },
    { id: "mospi-plfs-statement-11", path: "mospi/plfs-statement-11-historical.json", records: hist.length, publish: true },
    { id: "itd-ay-2023-24-table-2-2", path: "income-tax/ay-2023-24-table-2-2.json", records: tax.length, publish: true },
    { id: "ilostat-ear-emta-india", path: "ilostat/india-employee-earnings.json", records: ilo.length, publish: true },
    { id: "technology-excluded", path: "technology/excluded.json", records: 0, publish: false },
  ],
});

console.log(
  JSON.stringify(
    {
      table38: table38.records.length,
      table51: table51.length,
      historical: hist.length,
      tax: tax.length,
      ilostat: ilo.length,
      allIndia: allIndiaPerson.value,
      chandigarhRuralFemale: table38.records.find((r) => r.id.includes("chandigarh-rural-female")) ?? null,
    },
    null,
    2
  )
);
if (!existsSync(path.join(SOURCE, "plfs-2025-table-38.xlsx"))) {
  throw new Error("source xlsx missing");
}
