import { ToollessPage } from "@/components/intelligence/IntelligencePage";
import { buildPageMetadata } from "@/lib/seo/metadata";
import { ROUTES } from "@/lib/routes";

export const metadata = buildPageMetadata(
  {
    title: "Salary intelligence",
    description: "SalaryExit publishes no salary percentile or city ranking until an observed cohort is large enough.",
    keywords: ["salary intelligence", "salary survey"],
    noIndex: true,
  },
  { canonicalPath: ROUTES.salaryIntelligence }
);

export default function SalaryIntelligencePage() {
  return <ToollessPage />;
}
