"use client";

import { useState } from "react";
import { SelectField } from "@/components/tools/fields";
import {
  SURVEY_INDUSTRIES,
  SURVEY_REGIONS,
  SURVEY_ROLES,
  SURVEY_WORK_ARRANGEMENTS,
} from "@/lib/financial/benchmarking/survey";

const label = (value: string) => value.replace(/-/g, " ");

/** Peer-group labels stay in the browser. They do not unlock a percentile. */
export function PeerContextCard() {
  const [years, setYears] = useState("");
  const [industry, setIndustry] = useState<(typeof SURVEY_INDUSTRIES)[number]>("it-software");
  const [role, setRole] = useState<(typeof SURVEY_ROLES)[number]>("engineering");
  const [region, setRegion] = useState<(typeof SURVEY_REGIONS)[number]>("south");
  const [work, setWork] = useState<(typeof SURVEY_WORK_ARRANGEMENTS)[number]>("hybrid");

  return (
    <section aria-labelledby="peer-heading" className="space-y-3 rounded-xl border border-border bg-surface p-5">
      <h2 id="peer-heading" className="text-lg font-semibold text-foreground">
        Describe the peer group you have in mind
      </h2>
      <p className="text-sm leading-relaxed text-foreground-secondary">
        These labels stay in this browser. They do not produce a percentile, because SalaryExit has no suitable dataset for
        that group.
      </p>
      <label className="block text-sm text-foreground" htmlFor="peer-years">
        Years of experience
        <input
          id="peer-years"
          inputMode="decimal"
          className="mt-1 min-h-11 w-full rounded-lg border border-border-strong bg-surface px-3"
          value={years}
          onChange={(event) => setYears(event.target.value)}
        />
      </label>
      <SelectField id="peer-industry" label="Industry" value={industry} onChange={setIndustry} options={SURVEY_INDUSTRIES.map((value) => ({ value, label: label(value) }))} />
      <SelectField id="peer-role" label="Role family" value={role} onChange={setRole} options={SURVEY_ROLES.map((value) => ({ value, label: label(value) }))} />
      <SelectField id="peer-region" label="Region" value={region} onChange={setRegion} options={SURVEY_REGIONS.map((value) => ({ value, label: label(value) }))} />
      <SelectField id="peer-work" label="Work arrangement" value={work} onChange={setWork} options={SURVEY_WORK_ARRANGEMENTS.map((value) => ({ value, label: label(value) }))} />
      {years.trim() !== "" ? (
        <p className="text-sm text-foreground-secondary">
          Peer group noted: {label(role)}, {label(industry)}, {label(region)}, {label(work)}, {years} years. No ranking is shown.
        </p>
      ) : null}
    </section>
  );
}
