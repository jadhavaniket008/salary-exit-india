import { WrappedYearPage } from "@/components/wrapped/WrappedYearPage";
import { toolMetadata } from "@/lib/tools/metadata";

export const metadata = toolMetadata("salaryWrapped2026");

export default function SalaryWrapped2026Page() {
  return <WrappedYearPage year={2026} />;
}
