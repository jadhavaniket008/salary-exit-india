import type { ReactNode } from "react";
import { ToolPageShell } from "@/components/tools/ToolPageShell";
import {
  API_MAX_BODY_BYTES,
  API_RATE_LIMIT,
  API_RATE_WINDOW_MS,
  buildBreakdownResponse,
  type ApiRequestBody,
} from "@/lib/business/api";
import { MAX_BASIC_SHARE_PERCENT, MIN_BASIC_SHARE_PERCENT, MIN_FIXED_CTC } from "@/lib/business/offer";
import { MAX_AMOUNT } from "@/lib/financial/money";
import { absoluteUrl } from "@/lib/seo/metadata";
import { toolMetadata } from "@/lib/tools/metadata";

export const metadata = toolMetadata("apiDocs");

const EXAMPLE_REQUEST: ApiRequestBody = {
  fixedCtc: 1_800_000,
  variablePay: 180_000,
  joiningBonus: 100_000,
  basicSharePercent: 40,
  regime: "new",
};

const CURL = `curl -X POST ${absoluteUrl("/api/v1/salary-breakdown")} \\
  -H "Authorization: Bearer $SALARYEXIT_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '${JSON.stringify(EXAMPLE_REQUEST)}'`;

const HASH_COMMAND = `node -e "const c=require('node:crypto');const k=c.randomBytes(32).toString('base64url');console.log('key ',k);console.log('hash',c.createHash('sha256').update(k).digest('hex'))"`;

const FIELDS: [string, string][] = [
  ["fixedCtc", `Required number, ${MIN_FIXED_CTC} to ${MAX_AMOUNT}. Annual, without variable pay or joining bonus.`],
  ["regime", "Required string: \"new\" or \"old\"."],
  ["variablePay", "Optional number, 0 or more. Annual target. Default 0."],
  ["joiningBonus", "Optional number, 0 or more. One time. Default 0."],
  ["basicSharePercent", `Optional number, ${MIN_BASIC_SHARE_PERCENT} to ${MAX_BASIC_SHARE_PERCENT}. Default 40.`],
];

const ERRORS: [string, string][] = [
  ["400 invalid_json", "The body is not valid JSON."],
  ["400 invalid_request", "A field is missing, unknown, of the wrong type or out of range. See error.details."],
  ["401 unauthorized", "The API key is missing, wrong or revoked."],
  ["413 payload_too_large", `The body is larger than ${API_MAX_BODY_BYTES} bytes.`],
  ["415 unsupported_media_type", "Content-Type is not application/json."],
  ["429 rate_limited", "Wait for the number of seconds in Retry-After."],
  ["503 api_disabled", "The pilot is not switched on for this deployment."],
  ["405", "Only POST is supported (the response has no JSON body)."],
];

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="space-y-3">
      <h2 id={id} className="text-lg font-semibold text-foreground">{title}</h2>
      <div className="space-y-3 text-sm leading-relaxed text-foreground-secondary">{children}</div>
    </section>
  );
}

function Code({ label, children }: { label: string; children: string }) {
  return (
    <pre tabIndex={0} role="group" aria-label={label} className="max-h-96 overflow-auto rounded-xl border border-border bg-surface-subtle p-3 text-xs text-foreground">
      <code>{children}</code>
    </pre>
  );
}

function Definitions({ items }: { items: [string, string][] }) {
  return (
    <dl className="divide-y divide-border rounded-xl border border-border">
      {items.map(([term, text]) => (
        <div key={term} className="px-3 py-2">
          <dt className="break-words font-mono text-xs font-semibold text-foreground">{term}</dt>
          <dd>{text}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function ApiDocsPage() {
  return (
    <ToolPageShell
      toolId="apiDocs"
      ruleLabel="Tax Year 2026–27 rules"
      content={
        <>
          <Section id="access-heading" title="Access">
            <p>
              The pilot is off by default. There is no self-service sign-up or key dashboard. Keys are issued manually.
              Call the API from your server only: never put a key in a browser or mobile app. The endpoint sends no CORS
              headers.
            </p>
          </Section>

          <Section id="request-heading" title="Request">
            <p>
              <code className="break-all font-mono text-foreground">POST /api/v1/salary-breakdown</code> with
              Authorization: Bearer and a JSON object. Unknown fields are rejected. Numbers must be JSON numbers, not
              strings.
            </p>
            <Definitions items={FIELDS} />
            <Code label="Example request">{CURL}</Code>
          </Section>

          <Section id="response-heading" title="Response (illustrative)">
            <p>
              Status 200. Amounts are estimates in whole rupees. incomeTax is the annual tax on fixed pay, full variable
              pay and the joining bonus together.
            </p>
            <Code label="Example response">{JSON.stringify(buildBreakdownResponse(EXAMPLE_REQUEST), null, 2)}</Code>
          </Section>

          <Section id="errors-heading" title="Errors">
            <p>
              JSON errors have the shape {`{ "error": { "code", "message", "details"? } }`}.
            </p>
            <Definitions items={ERRORS} />
          </Section>

          <Section id="limits-heading" title="Limits and data handling">
            <ul className="list-inside list-disc space-y-1">
              <li>
                {API_RATE_LIMIT} authenticated requests per {API_RATE_WINDOW_MS / 1000} seconds for each key, including
                requests that fail validation.
              </li>
              <li>
                The limit is held in memory. It applies per server instance and is not durable: restarts, redeploys and
                extra instances start new counts. It is not a quota or billing control. Unauthenticated traffic is not
                limited by this code.
              </li>
              <li>Request body limit: {API_MAX_BODY_BYTES} bytes.</li>
              <li>Responses use Cache-Control: no-store.</li>
              <li>
                The application does not log or store salary values. The hosting provider may record request metadata
                such as time, IP address and status.
              </li>
              <li>No uptime or support commitment is made for the pilot.</li>
            </ul>
          </Section>

          <Section id="keys-heading" title="Keys, rotation and revocation">
            <p>
              The server stores only SHA-256 hashes, comma-separated, in the SALARY_API_KEYS environment variable. The
              pilot also needs NEXT_PUBLIC_ENABLE_RECRUITER_PILOT set to true. Generate a random key and its hash with:
            </p>
            <Code label="Key generation command">{HASH_COMMAND}</Code>
            <ul className="list-inside list-disc space-y-1">
              <li>Share the key once through a secure channel. Put only the hash in the environment.</li>
              <li>To rotate: add the new hash, redeploy, move the client to the new key, remove the old hash and redeploy.</li>
              <li>To revoke: remove the hash and redeploy. With no valid hash left, the API returns 503.</li>
            </ul>
          </Section>

          <Section id="not-available-heading" title="Not available">
            <p>
              Organisation accounts, multiple users, roles and permissions, usage dashboards and audit logs are not
              available. They are blocked until SalaryExit has an authentication system and a database. A key identifies
              no organisation or person.
            </p>
          </Section>
        </>
      }
    />
  );
}
