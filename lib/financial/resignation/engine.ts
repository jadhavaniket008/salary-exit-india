/**
 * Resignation runway: a month-by-month cash-flow simulation.
 *
 * Month 1 is the start month. Money received in a month can pay that month’s
 * expenses, and uncertain money is added only in its receipt month, never
 * earlier. Restricted savings are never part of any balance. Balances are cash
 * above the emergency reserve, so a negative balance means the reserve is being
 * used or money is short.
 *
 * No tax is computed: every amount is used as entered.
 */

export const HORIZON_MONTHS = 120;

/** Absorbs floating-point noise so an exactly covered month is not a shortfall. */
const SHORTFALL_TOLERANCE = 0.005;

export type ResignationInput = {
  liquidSavings: number;
  /** PF, locked-in deposits and similar. Displayed only; never simulated. */
  restrictedSavings: number;
  emergencyReserve: number;
  /** Certain money, available in month 1. */
  confirmedReceivables: number;

  /** The four uncertain amounts below all arrive in `settlementMonth`. */
  expectedFinalSettlement: number;
  outstandingSalary: number;
  leaveEncashment: number;
  gratuity: number;
  settlementMonth: number;

  /** The four exit costs below are all paid in month 1. */
  noticeBuyout: number;
  retentionRepayment: number;
  joiningBonusClawback: number;
  oneTimeExpenses: number;

  rent: number;
  emi: number;
  childcare: number;
  insurance: number;
  household: number;
  medical: number;
  otherMonthly: number;

  breakIncome: number;
  breakIncomeStartMonth: number;
  /** Null when no new job is planned. */
  newJobStartMonth: number | null;
  /** Replaces break income from `newJobStartMonth`. */
  newJobTakeHome: number;

  breakMonths: number;
  stressDelayMonths: number;
  stressExpenseIncreasePercent: number;
};

export type ScenarioId =
  | "conservative"
  | "expected"
  | "stress"
  | "noJob"
  | "delayed"
  | "expensesUp10"
  | "expensesUp20"
  | "expensesDown10"
  | "expensesDown20";

export const SCENARIO_IDS: readonly ScenarioId[] = [
  "conservative",
  "expected",
  "stress",
  "noJob",
  "delayed",
  "expensesUp10",
  "expensesUp20",
  "expensesDown10",
  "expensesDown20",
];

export type ScenarioSettings = {
  includeSettlement: boolean;
  settlementDelayMonths: number;
  /** +10 means expenses are 10% higher. */
  expenseChangePercent: number;
  includeBreakIncome: boolean;
  includeNewJob: boolean;
};

export type MonthRow = {
  /** 1-based; 1 is the start month. */
  month: number;
  opening: number;
  confirmedIn: number;
  settlementIn: number;
  income: number;
  exitCosts: number;
  expenses: number;
  closing: number;
};

export type Runway =
  /** `months` full months are covered; money runs short in month `months + 1`. */
  | { kind: "exhausted"; months: number; exhaustionMonth: number }
  | { kind: "beyondHorizon" }
  /** Not exhausted, and income covers expenses once all income changes have happened. */
  | { kind: "indefinite" };

export type ScenarioResult = {
  id: ScenarioId;
  settings: ScenarioSettings;
  rows: MonthRow[];
  runway: Runway;
};

export type ResignationPlan = {
  /** Liquid savings − reserve + confirmed receivables. Negative when the reserve exceeds them. */
  confirmedCash: number;
  /** Uncertain money: settlement, outstanding salary, leave encashment and gratuity. */
  estimatedSettlement: number;
  initialCosts: number;
  cashAfterInitialCosts: number;
  monthlyExpenses: number;
  /** Expected case, month 1: expenses − income. Negative means a surplus. */
  netBurnAtStart: number;
  /** Expected case, first month in which the net burn differs from month 1. */
  netBurnChange: { month: number; netBurn: number } | null;
  scenarios: Record<ScenarioId, ScenarioResult>;
  /** Liquid savings (including the reserve) needed to get through `breakMonths`. */
  requiredSavingsExpected: number;
  requiredSavingsConservative: number;
};

const nonNegative = (value: number) => (Number.isFinite(value) && value > 0 ? value : 0);
const monthNumber = (value: number) => Math.max(1, Math.floor(nonNegative(value)));

export function totalMonthlyExpenses(input: ResignationInput): number {
  return (
    nonNegative(input.rent) +
    nonNegative(input.emi) +
    nonNegative(input.childcare) +
    nonNegative(input.insurance) +
    nonNegative(input.household) +
    nonNegative(input.medical) +
    nonNegative(input.otherMonthly)
  );
}

export function totalUncertain(input: ResignationInput): number {
  return (
    nonNegative(input.expectedFinalSettlement) +
    nonNegative(input.outstandingSalary) +
    nonNegative(input.leaveEncashment) +
    nonNegative(input.gratuity)
  );
}

export function totalInitialCosts(input: ResignationInput): number {
  return (
    nonNegative(input.noticeBuyout) +
    nonNegative(input.retentionRepayment) +
    nonNegative(input.joiningBonusClawback) +
    nonNegative(input.oneTimeExpenses)
  );
}

export function scenarioSettings(id: ScenarioId, input: ResignationInput): ScenarioSettings {
  const expected: ScenarioSettings = {
    includeSettlement: true,
    settlementDelayMonths: 0,
    expenseChangePercent: 0,
    includeBreakIncome: true,
    includeNewJob: true,
  };
  const delay = Math.floor(nonNegative(input.stressDelayMonths));
  switch (id) {
    case "conservative":
      return { ...expected, includeSettlement: false, includeBreakIncome: false, includeNewJob: false };
    case "expected":
      return expected;
    case "stress":
      return {
        ...expected,
        settlementDelayMonths: delay,
        expenseChangePercent: nonNegative(input.stressExpenseIncreasePercent),
      };
    case "noJob":
      return { ...expected, includeNewJob: false };
    case "delayed":
      return { ...expected, settlementDelayMonths: delay };
    case "expensesUp10":
      return { ...expected, expenseChangePercent: 10 };
    case "expensesUp20":
      return { ...expected, expenseChangePercent: 20 };
    case "expensesDown10":
      return { ...expected, expenseChangePercent: -10 };
    case "expensesDown20":
      return { ...expected, expenseChangePercent: -20 };
  }
}

export function simulateMonths(
  input: ResignationInput,
  settings: ScenarioSettings,
  horizon: number = HORIZON_MONTHS
): MonthRow[] {
  const expenses = (totalMonthlyExpenses(input) * (100 + settings.expenseChangePercent)) / 100;
  const settlementMonth = monthNumber(input.settlementMonth) + settings.settlementDelayMonths;
  const breakIncomeStart = monthNumber(input.breakIncomeStartMonth);
  const jobStart =
    settings.includeNewJob && input.newJobStartMonth !== null ? monthNumber(input.newJobStartMonth) : null;

  const rows: MonthRow[] = [];
  let balance = nonNegative(input.liquidSavings) - nonNegative(input.emergencyReserve);

  for (let month = 1; month <= horizon; month += 1) {
    const confirmedIn = month === 1 ? nonNegative(input.confirmedReceivables) : 0;
    const settlementIn = settings.includeSettlement && month === settlementMonth ? totalUncertain(input) : 0;
    let income = 0;
    if (jobStart !== null && month >= jobStart) {
      income = nonNegative(input.newJobTakeHome);
    } else if (settings.includeBreakIncome && month >= breakIncomeStart) {
      income = nonNegative(input.breakIncome);
    }
    const exitCosts = month === 1 ? totalInitialCosts(input) : 0;
    const closing = balance + confirmedIn + settlementIn + income - exitCosts - expenses;
    rows.push({ month, opening: balance, confirmedIn, settlementIn, income, exitCosts, expenses, closing });
    balance = closing;
  }
  return rows;
}

/** The first month that cannot be paid for decides the runway; later receipts do not undo it. */
export function runwayFromRows(rows: MonthRow[]): Runway {
  const short = rows.find((row) => row.closing < -SHORTFALL_TOLERANCE);
  if (short) return { kind: "exhausted", months: short.month - 1, exhaustionMonth: short.month };
  const last = rows[rows.length - 1];
  if (last && last.income + SHORTFALL_TOLERANCE >= last.expenses) return { kind: "indefinite" };
  return { kind: "beyondHorizon" };
}

/**
 * Smallest liquid savings, reserve included, that never dips into the reserve
 * during the first `months` months.
 */
export function requiredLiquidSavings(input: ResignationInput, settings: ScenarioSettings, months: number): number {
  const fromZero = simulateMonths(
    { ...input, liquidSavings: 0, emergencyReserve: 0 },
    settings,
    Math.min(HORIZON_MONTHS, monthNumber(months))
  );
  const deepest = fromZero.reduce((worst, row) => Math.max(worst, -row.closing), 0);
  return nonNegative(input.emergencyReserve) + deepest;
}

function runScenario(id: ScenarioId, input: ResignationInput): ScenarioResult {
  const settings = scenarioSettings(id, input);
  const rows = simulateMonths(input, settings);
  return { id, settings, rows, runway: runwayFromRows(rows) };
}

export function runResignationPlan(input: ResignationInput): ResignationPlan {
  const scenarios = Object.fromEntries(SCENARIO_IDS.map((id) => [id, runScenario(id, input)])) as Record<
    ScenarioId,
    ScenarioResult
  >;
  const confirmedCash =
    nonNegative(input.liquidSavings) - nonNegative(input.emergencyReserve) + nonNegative(input.confirmedReceivables);
  const initialCosts = totalInitialCosts(input);
  const expectedRows = scenarios.expected.rows;
  const netBurnAtStart = expectedRows[0].expenses - expectedRows[0].income;
  const changed = expectedRows.find((row) => row.income !== expectedRows[0].income);

  return {
    confirmedCash,
    estimatedSettlement: totalUncertain(input),
    initialCosts,
    cashAfterInitialCosts: confirmedCash - initialCosts,
    monthlyExpenses: totalMonthlyExpenses(input),
    netBurnAtStart,
    netBurnChange: changed ? { month: changed.month, netBurn: changed.expenses - changed.income } : null,
    scenarios,
    requiredSavingsExpected: requiredLiquidSavings(input, scenarios.expected.settings, input.breakMonths),
    requiredSavingsConservative: requiredLiquidSavings(input, scenarios.conservative.settings, input.breakMonths),
  };
}

export function formatRunway(runway: Runway): string {
  switch (runway.kind) {
    case "exhausted":
      return runway.months === 1 ? "1 month" : `${runway.months} months`;
    case "beyondHorizon":
      return "Not exhausted within 10 years";
    case "indefinite":
      return "Indefinite while income ≥ expenses";
  }
}
