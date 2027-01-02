/**
 * Maintenance workflow for published aggregates and survey moderation.
 * Dataset commands do not need a database. Survey commands need DATABASE_URL.
 *
 *   npx tsx scripts/benchmarks/admin.ts import
 *   npx tsx scripts/benchmarks/admin.ts validate
 *   npx tsx scripts/benchmarks/admin.ts approve-version
 *   npx tsx scripts/benchmarks/admin.ts stale
 *   npx tsx scripts/benchmarks/admin.ts rollback
 *   npx tsx scripts/benchmarks/admin.ts pending
 *   npx tsx scripts/benchmarks/admin.ts outliers
 *   npx tsx scripts/benchmarks/admin.ts approve sv_...
 *   npx tsx scripts/benchmarks/admin.ts reject sv_...
 *   npx tsx scripts/benchmarks/admin.ts withdraw-id sv_...
 *   npx tsx scripts/benchmarks/admin.ts recompute
 *   npx tsx scripts/benchmarks/admin.ts suppress
 */

import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { isPublishableRecord, isStaleRecord, todayIsoDate, validateAggregateRecord, type DatasetFile } from "../../lib/financial/benchmarking/aggregates";
import { cohortPublicationLevel, protectAgainstDifferencing } from "../../lib/financial/benchmarking/safeguards";
import { summariseSurvey } from "../../lib/financial/benchmarking/survey";
import { postgresClient } from "../../lib/payments/sql";
import { approvedRecords, pendingReview, quarantinedReview, setReviewState, withdrawById } from "../../lib/survey/store";

const ROOT = process.cwd();
const BENCH = path.join(ROOT, "data/benchmarks");
const ROLLBACK = path.join(BENCH, "_rollback");
const SNAPSHOT_FILES = [
  "manifest.json",
  "mospi/plfs-2025-table-38.json",
  "mospi/plfs-2025-table-51.json",
  "mospi/plfs-statement-11-historical.json",
  "income-tax/ay-2023-24-table-2-2.json",
  "ilostat/india-employee-earnings.json",
  "technology/excluded.json",
  "methodology/unavailable.json",
  "methodology/measures.json",
];

function loadManifest() {
  return JSON.parse(readFileSync(path.join(BENCH, "manifest.json"), "utf8")) as {
    reviewedOn?: string;
    datasets: { id: string; path: string; publish: boolean }[];
  };
}

function loadDataset(rel: string): DatasetFile {
  return JSON.parse(readFileSync(path.join(BENCH, rel), "utf8")) as DatasetFile;
}

function snapshotPublishedFiles(): void {
  mkdirSync(ROLLBACK, { recursive: true });
  for (const rel of SNAPSHOT_FILES) {
    const from = path.join(BENCH, rel);
    if (!existsSync(from)) continue;
    const to = path.join(ROLLBACK, rel);
    mkdirSync(path.dirname(to), { recursive: true });
    cpSync(from, to);
  }
}

async function withDb<T>(work: (db: ReturnType<typeof postgresClient>) => Promise<T>): Promise<T> {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) throw new Error("DATABASE_URL is not set.");
  const db = postgresClient(url, { max: 1 });
  try {
    return await work(db);
  } finally {
    await db.close();
  }
}

function validatePublished(): number {
  const manifest = loadManifest();
  let problems = 0;
  for (const dataset of manifest.datasets) {
    const file = loadDataset(dataset.path);
    for (const record of file.records) {
      const errors = validateAggregateRecord(record);
      if (errors.length) {
        problems += 1;
        console.error(record.id, errors.join(" "));
      }
      if (dataset.publish && !isPublishableRecord(record)) {
        problems += 1;
        console.error(record.id, "is not publishable");
      }
    }
  }
  console.log(problems === 0 ? "All published records passed validation." : `${problems} problems.`);
  return problems === 0 ? 0 : 1;
}

async function main(): Promise<number> {
  const [command, arg] = process.argv.slice(2);
  if (command === "import") {
    snapshotPublishedFiles();
    const result = spawnSync(process.execPath, [path.join(ROOT, "scripts/benchmarks/build-published-datasets.mjs")], {
      cwd: ROOT,
      stdio: "inherit",
    });
    return result.status ?? 1;
  }
  if (command === "validate") return validatePublished();
  if (command === "approve-version") {
    const problems = validatePublished();
    if (problems !== 0) return problems;
    const manifest = loadManifest();
    manifest.reviewedOn = todayIsoDate();
    writeFileSync(path.join(BENCH, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
    console.log(`Manifest marked reviewed on ${manifest.reviewedOn}.`);
    return 0;
  }
  if (command === "stale") {
    const manifest = loadManifest();
    const asOf = todayIsoDate();
    const stale = manifest.datasets.flatMap((dataset) =>
      loadDataset(dataset.path).records.filter((record) => isStaleRecord(record, asOf)).map((record) => record.id)
    );
    console.log(stale.length ? stale.join("\n") : "No stale published records.");
    return 0;
  }
  if (command === "rollback") {
    if (!existsSync(path.join(ROLLBACK, "manifest.json"))) {
      console.error("No rollback snapshot is available. Run import first.");
      return 1;
    }
    for (const rel of SNAPSHOT_FILES) {
      const from = path.join(ROLLBACK, rel);
      if (!existsSync(from)) continue;
      const to = path.join(BENCH, rel);
      mkdirSync(path.dirname(to), { recursive: true });
      cpSync(from, to);
    }
    console.log("Restored the last import snapshot.");
    return 0;
  }
  if (command === "pending") {
    const rows = await withDb((db) => pendingReview(db, new Date()));
    console.log(JSON.stringify(rows, null, 2));
    return 0;
  }
  if (command === "outliers") {
    const rows = await withDb((db) => quarantinedReview(db, new Date()));
    console.log(JSON.stringify(rows, null, 2));
    return 0;
  }
  if ((command === "approve" || command === "reject") && arg) {
    const ok = await withDb((db) => setReviewState(db, arg, command === "approve" ? "approved" : "rejected"));
    console.log(ok ? "Updated." : "No matching contribution.");
    return ok ? 0 : 1;
  }
  if (command === "withdraw-id" && arg) {
    const ok = await withDb((db) => withdrawById(db, arg));
    console.log(ok ? "Withdrawn." : "No matching contribution.");
    return ok ? 0 : 1;
  }
  if (command === "recompute" || command === "suppress") {
    const records = await withDb((db) => approvedRecords(db, new Date()));
    const summary = summariseSurvey(records, ["salaryBand"]);
    const publication = cohortPublicationLevel(records.length);
    const protectedSlices = protectAgainstDifferencing(
      summary.groups.map((group) => ({ filters: { salaryBand: String(group.key.salaryBand ?? "") }, count: group.count }))
    );
    if (command === "suppress") {
      console.log(
        JSON.stringify(
          {
            approved: records.length,
            publication,
            withheld: protectedSlices.withheld.length,
            publishedGroups: protectedSlices.published.length,
            hasSuppressedGroups: summary.hasSuppressedGroups,
          },
          null,
          2
        )
      );
      return 0;
    }
    console.log(
      JSON.stringify(
        {
          label: "Based on voluntary SalaryExit contributions.",
          representative: false,
          approved: records.length,
          publication,
          groups: protectedSlices.published,
        },
        null,
        2
      )
    );
    return 0;
  }
  console.error(
    "Usage: import | validate | approve-version | stale | rollback | pending | outliers | approve <id> | reject <id> | withdraw-id <id> | recompute | suppress"
  );
  return 1;
}

main().then((code) => process.exit(code)).catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
