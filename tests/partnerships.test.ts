import { describe, expect, it } from "vitest";
import {
  partnerHref,
  PARTNERS,
  selectPartner,
  validatePartner,
  type PartnerRecord,
} from "@/lib/partnerships";

/** Fictional test fixture; not a real partner. */
const record: PartnerRecord = {
  id: "test-partner",
  displayName: "Illustrative Partner",
  category: "tax-filing",
  description: "Fictional description.",
  approvedUrl: "https://partner.example/offer",
  calculators: ["taxRegime"],
  disclosure: "SalaryExit may be paid.",
  eligibility: "Fictional eligibility.",
  active: true,
  reviewDate: "2026-12-01",
  campaignId: "test-campaign",
};

const select = (patch: Partial<PartnerRecord> = {}, enabled = true, today = "2026-12-31") =>
  selectPartner("taxRegime", today, { enabled, records: [{ ...record, ...patch }] });

describe("partnerships", () => {
  it("ships with no partners, so nothing is selected", () => {
    expect(PARTNERS).toHaveLength(0);
    expect(selectPartner("taxRegime", "2026-12-31", { enabled: true })).toBeNull();
  });

  it("requires the flag, which is off by default", () => {
    expect(select({}, false)).toBeNull();
    expect(selectPartner("taxRegime", "2026-12-31", { records: [record] })).toBeNull();
    expect(select()?.id).toBe("test-partner");
  });

  it("requires an active record for the placement", () => {
    expect(select({ active: false })).toBeNull();
    expect(select({ calculators: ["hra"] })).toBeNull();
  });

  it("requires a current review (0 to 180 days old)", () => {
    // 2026-07-04 is 180 days before 2026-12-31: 27 + 31 + 30 + 31 + 30 + 31.
    expect(select({ reviewDate: "2026-07-04" })).not.toBeNull();
    expect(select({ reviewDate: "2026-07-03" })).toBeNull();
    expect(select({ reviewDate: "2027-01-01" })).toBeNull();
    expect(select({ reviewDate: "2026-02-30" })).toBeNull();
    expect(select({ reviewDate: "" })).toBeNull();
  });

  it("rejects malformed records", () => {
    expect(validatePartner(record)).toEqual([]);
    const bad: Partial<PartnerRecord>[] = [
      { approvedUrl: "http://partner.example" },
      { approvedUrl: "javascript:alert(1)" },
      { approvedUrl: "https://user:pass@partner.example" },
      { approvedUrl: "not a url" },
      { id: "has space" },
      { campaignId: "2026" },
      { disclosure: " " },
      { calculators: [] },
      { calculators: ["unknown" as never] },
    ];
    for (const patch of bad) {
      expect(validatePartner({ ...record, ...patch }).length, JSON.stringify(patch)).toBeGreaterThan(0);
      expect(select(patch)).toBeNull();
    }
  });

  it("adds only fixed campaign attribution to the approved URL", () => {
    expect(partnerHref(record)).toBe("https://partner.example/offer?utm_source=salaryexit&utm_campaign=test-campaign");
  });
});
