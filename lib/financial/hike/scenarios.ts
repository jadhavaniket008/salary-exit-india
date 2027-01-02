/** Predefined, fictional hike scenarios that can be opened by id (?scenario=). */

export type HikeFormValues = {
  currentAmount: string;
  revisedAmount: string;
  currentVariable: string;
  revisedVariable: string;
  payout: string;
  rentChange: string;
  travelChange: string;
  inflation: string;
};

export type HikeScenario = {
  id: string;
  title: string;
  values: HikeFormValues;
};

export const HIKE_SCENARIOS: readonly HikeScenario[] = [
  {
    id: "hike-12l-20pct",
    title: "Illustrative: ₹12 LPA to ₹14.4 LPA, all fixed",
    values: {
      currentAmount: "1200000",
      revisedAmount: "1440000",
      currentVariable: "0",
      revisedVariable: "0",
      payout: "100",
      rentChange: "0",
      travelChange: "0",
      inflation: "5",
    },
  },
  {
    id: "hike-15l-variable",
    title: "Illustrative: ₹15 LPA to ₹19.5 LPA with more variable pay",
    values: {
      currentAmount: "1500000",
      revisedAmount: "1950000",
      currentVariable: "150000",
      revisedVariable: "450000",
      payout: "70",
      rentChange: "0",
      travelChange: "0",
      inflation: "5",
    },
  },
  {
    id: "hike-18l-relocation",
    title: "Illustrative: ₹18 LPA to ₹22 LPA with higher rent",
    values: {
      currentAmount: "1800000",
      revisedAmount: "2200000",
      currentVariable: "180000",
      revisedVariable: "220000",
      payout: "90",
      rentChange: "12000",
      travelChange: "2000",
      inflation: "5",
    },
  },
];

export function getHikeScenario(id: string): HikeScenario | undefined {
  return HIKE_SCENARIOS.find((s) => s.id === id);
}
