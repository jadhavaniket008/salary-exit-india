/**
 * Illustrative examples for the city tool. Every cost below is made up to show
 * how the tool works. They are not city averages and must be labelled
 * "Illustrative" wherever they appear.
 */

import { EMPTY_COSTS, EMPTY_EXPENSES, EMPTY_SIDE, type CostsForm, type SideForm } from "./form";

export type ComparisonMode = "cities" | "offers" | "remote-office" | "reverse";

export type CityExample = {
  id: string;
  label: string;
  mode: ComparisonMode;
  a: SideForm;
  b: SideForm;
  costs: CostsForm;
};

function side(patch: Omit<Partial<SideForm>, "expenses">, expenses: Partial<SideForm["expenses"]>): SideForm {
  return { ...EMPTY_SIDE, ...patch, expenses: { ...EMPTY_EXPENSES, ...expenses } };
}

export const CITY_EXAMPLES: readonly CityExample[] = [
  {
    id: "pune-to-bengaluru",
    label: "₹15 LPA Pune vs ₹18 LPA Bengaluru",
    mode: "cities",
    a: side(
      { city: "pune", amount: "1500000", work: "hybrid", commutePerDay: "200" },
      { rent: "22000", groceries: "9000", utilities: "4000", transport: "2500", other: "8000" }
    ),
    b: side(
      { city: "bengaluru", amount: "1800000", work: "hybrid", commutePerDay: "300" },
      { rent: "32000", groceries: "10000", utilities: "4500", transport: "3000", other: "9000" }
    ),
    costs: {
      ...EMPTY_COSTS,
      brokerage: "32000",
      moving: "30000",
      temporaryAccommodation: "25000",
      setup: "20000",
      refundableDeposit: "150000",
      employerReimbursement: "40000",
    },
  },
  {
    id: "remote-to-bengaluru",
    label: "₹20 LPA remote vs ₹25 LPA Bengaluru",
    mode: "remote-office",
    a: side(
      { city: "custom", customName: "Home town", amount: "2000000", work: "remote" },
      { rent: "18000", groceries: "10000", utilities: "5000", transport: "3000", other: "10000" }
    ),
    b: side(
      { city: "bengaluru", amount: "2500000", work: "office", commutePerDay: "400" },
      { rent: "38000", groceries: "11000", utilities: "5000", transport: "3000", officeMeals: "4000", other: "10000" }
    ),
    costs: {
      ...EMPTY_COSTS,
      brokerage: "38000",
      moving: "40000",
      temporaryAccommodation: "30000",
      setup: "30000",
      refundableDeposit: "200000",
    },
  },
  {
    id: "mumbai-to-hyderabad",
    label: "₹30 LPA Mumbai vs ₹24 LPA Hyderabad",
    mode: "cities",
    a: side(
      { city: "mumbai", amount: "3000000", work: "hybrid", commutePerDay: "350" },
      { rent: "75000", groceries: "14000", utilities: "6000", transport: "5000", other: "20000" }
    ),
    b: side(
      { city: "hyderabad", amount: "2400000", work: "hybrid", commutePerDay: "300" },
      { rent: "32000", groceries: "12000", utilities: "5000", transport: "4000", other: "16000" }
    ),
    costs: {
      ...EMPTY_COSTS,
      brokerage: "32000",
      moving: "60000",
      temporaryAccommodation: "40000",
      setup: "25000",
      refundableDeposit: "130000",
      employerReimbursement: "75000",
    },
  },
];
