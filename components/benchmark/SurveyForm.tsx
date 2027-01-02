"use client";

import { useState } from "react";
import { Button } from "@/components/ui";
import { CheckboxField, MoneyField, SelectField } from "@/components/tools/fields";
import { trackEvent } from "@/lib/analytics/events";
import {
  SURVEY_AGE_BANDS,
  SURVEY_CITIES,
  SURVEY_INDUSTRIES,
  SURVEY_REGIONS,
  SURVEY_ROLES,
  SURVEY_WORK_ARRANGEMENTS,
} from "@/lib/financial/benchmarking/survey";

const label = (value: string) => value.replace(/-/g, " ");

export function SurveyForm() {
  const [consent, setConsent] = useState(false);
  const [fixed, setFixed] = useState("");
  const [variable, setVariable] = useState("0");
  const [years, setYears] = useState("");
  const [industry, setIndustry] = useState<(typeof SURVEY_INDUSTRIES)[number]>("it-software");
  const [role, setRole] = useState<(typeof SURVEY_ROLES)[number]>("engineering");
  const [region, setRegion] = useState<(typeof SURVEY_REGIONS)[number]>("south");
  const [work, setWork] = useState<(typeof SURVEY_WORK_ARRANGEMENTS)[number]>("hybrid");
  const [hike, setHike] = useState("");
  const [switchHike, setSwitchHike] = useState("");
  const [city, setCity] = useState<(typeof SURVEY_CITIES)[number]>("not-reported");
  const [ageBand, setAgeBand] = useState<(typeof SURVEY_AGE_BANDS)[number]>("not-reported");
  const [website, setWebsite] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    setMessage(null);
    trackEvent("anonymous_survey_consent", { tool: "salary-benchmark", choice: consent ? "yes" : "no" });
    try {
      const response = await fetch("/api/survey", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          consent,
          annualFixedPay: Number(fixed),
          annualVariablePay: Number(variable || "0"),
          yearsExperience: Number(years),
          industry,
          role,
          region,
          workArrangement: work,
          lastHikePercent: hike.trim() === "" ? null : Number(hike),
          jobSwitchHikePercent: switchHike.trim() === "" ? null : Number(switchHike),
          city,
          ageBand,
          submissionNonce: crypto.randomUUID().replace(/-/g, ""),
          companyWebsite: website,
        }),
      });
      if (response.status === 204) {
        setMessage("Thank you.");
        return;
      }
      const body = (await response.json()) as { error?: string; withdrawalToken?: string };
      if (!response.ok || !body.withdrawalToken) {
        setMessage(body.error ?? "The contribution was not saved.");
        return;
      }
      setToken(body.withdrawalToken);
      setMessage("Saved as bands only. Keep the withdrawal code if you may want this removed.");
      trackEvent("anonymous_survey_complete", { tool: "salary-benchmark" });
    } catch {
      setMessage("The contribution was not saved.");
    } finally {
      setBusy(false);
    }
  }

  async function withdraw() {
    if (!token) return;
    setBusy(true);
    try {
      const response = await fetch("/api/survey/withdraw", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ withdrawalToken: token }),
      });
      setMessage(response.ok ? "The contribution was removed." : "That withdrawal code did not match a stored contribution.");
      if (response.ok) setToken(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="survey-form-heading" className="space-y-4 rounded-xl border border-border-strong bg-surface p-5">
      <h2 id="survey-form-heading" className="text-lg font-semibold text-foreground">
        Optional anonymous contribution
      </h2>
      <p className="text-sm leading-relaxed text-foreground-secondary">
        If you opt in, SalaryExit stores pay bands and broad categories only. Exact amounts are converted on the server and
        discarded. Names, employers, PAN, Aadhaar and date of birth are not asked for. Individual submissions are not sold.
      </p>
      <MoneyField id="survey-fixed" label="Annual fixed pay" value={fixed} onChange={setFixed} />
      <MoneyField id="survey-variable" label="Annual variable pay" value={variable} onChange={setVariable} />
      <label className="block text-sm text-foreground" htmlFor="survey-years">
        Years of experience
        <input
          id="survey-years"
          inputMode="decimal"
          className="mt-1 min-h-11 w-full rounded-lg border border-border-strong bg-surface px-3"
          value={years}
          onChange={(event) => setYears(event.target.value)}
        />
      </label>
      <SelectField id="survey-industry" label="Industry" value={industry} onChange={setIndustry} options={SURVEY_INDUSTRIES.map((value) => ({ value, label: label(value) }))} />
      <SelectField id="survey-role" label="Role family" value={role} onChange={setRole} options={SURVEY_ROLES.map((value) => ({ value, label: label(value) }))} />
      <SelectField id="survey-region" label="Region" value={region} onChange={setRegion} options={SURVEY_REGIONS.map((value) => ({ value, label: label(value) }))} />
      <SelectField id="survey-city" label="City or region, optional" value={city} onChange={setCity} options={SURVEY_CITIES.map((value) => ({ value, label: label(value) }))} />
      <SelectField id="survey-age" label="Age band, optional" value={ageBand} onChange={setAgeBand} options={SURVEY_AGE_BANDS.map((value) => ({ value, label: label(value) }))} />
      <SelectField id="survey-work" label="Work arrangement" value={work} onChange={setWork} options={SURVEY_WORK_ARRANGEMENTS.map((value) => ({ value, label: label(value) }))} />
      <label className="block text-sm text-foreground" htmlFor="survey-hike">
        Last hike percent, if you want to include it
        <input
          id="survey-hike"
          inputMode="decimal"
          className="mt-1 min-h-11 w-full rounded-lg border border-border-strong bg-surface px-3"
          value={hike}
          onChange={(event) => setHike(event.target.value)}
        />
      </label>
      <label className="block text-sm text-foreground" htmlFor="survey-switch-hike">
        Job-switch hike percent, optional
        <input
          id="survey-switch-hike"
          inputMode="decimal"
          className="mt-1 min-h-11 w-full rounded-lg border border-border-strong bg-surface px-3"
          value={switchHike}
          onChange={(event) => setSwitchHike(event.target.value)}
        />
      </label>
      <div className="hidden" aria-hidden="true">
        <label htmlFor="survey-website">Company website</label>
        <input id="survey-website" tabIndex={-1} autoComplete="off" value={website} onChange={(event) => setWebsite(event.target.value)} />
      </div>
      <CheckboxField
        id="survey-consent"
        checked={consent}
        onChange={setConsent}
        label="I consent to an anonymous banded contribution. I can withdraw it with the code shown afterwards."
      />
      <Button className="min-h-11" disabled={!consent || busy} onClick={submit}>
        Submit anonymous bands
      </Button>
      {token ? (
        <p className="break-all text-sm text-foreground">
          Withdrawal code: <span className="font-mono">{token}</span>
        </p>
      ) : null}
      {token ? (
        <Button className="min-h-11" variant="secondary" disabled={busy} onClick={withdraw}>
          Withdraw this contribution
        </Button>
      ) : null}
      {message ? <p className="text-sm text-foreground">{message}</p> : null}
    </section>
  );
}
