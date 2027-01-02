/**
 * Transparent Salary Reality Check metrics. No composite score is produced.
 */

export type RealityMetricsInput = {
  monthlyTakeHome: number;
  monthlyExpenses: number;
  monthlyFixedCommitments?: number;
  liquidSavings?: number;
};

export type RealityMetrics = {
  monthlySurplus: number;
  savingsRate: number | null;
  annualSurplus: number;
  liquidSavingsRunwayMonths: number | null;
  fixedCommitmentRatio: number | null;
};

export function realityMetrics(input: RealityMetricsInput): RealityMetrics | { error: string } {
  const { monthlyTakeHome, monthlyExpenses } = input;
  const commitments = input.monthlyFixedCommitments ?? 0;
  if (![monthlyTakeHome, monthlyExpenses, commitments].every((n) => Number.isFinite(n) && n >= 0)) {
    return { error: "Amounts cannot be negative." };
  }
  if (input.liquidSavings !== undefined && (!Number.isFinite(input.liquidSavings) || input.liquidSavings < 0)) {
    return { error: "Liquid savings cannot be negative." };
  }
  const monthlySurplus = monthlyTakeHome - monthlyExpenses;
  const runwayBase = monthlyExpenses > 0 ? monthlyExpenses : null;
  return {
    monthlySurplus,
    savingsRate: monthlyTakeHome > 0 ? monthlySurplus / monthlyTakeHome : null,
    annualSurplus: monthlySurplus * 12,
    liquidSavingsRunwayMonths:
      input.liquidSavings !== undefined && runwayBase !== null ? input.liquidSavings / runwayBase : null,
    fixedCommitmentRatio: monthlyTakeHome > 0 ? commitments / monthlyTakeHome : null,
  };
}

export function expenseAdjustedScenario(monthlyTakeHome: number, monthlyExpenses: number, changePercent: number) {
  const expenses = monthlyExpenses * (1 + changePercent / 100);
  return realityMetrics({ monthlyTakeHome, monthlyExpenses: expenses });
}

export function salaryGrowthScenario(monthlyTakeHome: number, monthlyExpenses: number, growthPercent: number) {
  const takeHome = monthlyTakeHome * (1 + growthPercent / 100);
  return realityMetrics({ monthlyTakeHome: takeHome, monthlyExpenses });
}
