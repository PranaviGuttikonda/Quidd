/**
 * Spendable-balance engine.
 *
 * Given: a month's income, recurring bills, a savings goal and the expenses
 * logged so far.
 * Approach: reserve what is already committed (unpaid bills, savings), subtract
 * what has been spent, and spread the rest evenly over the days left in the
 * month. All arithmetic is done in integer minor units (paise) so results never
 * drift from floating-point rounding.
 *
 * The module is pure: no React, no Supabase, no clock. The caller passes today.
 */

/** A recurring monthly bill. */
export interface Bill {
  id: string;
  /** Amount in rupees. */
  amount: number;
  /** Day of the month it is due (1-31). Clamped to the month's last day. */
  dueDay: number;
  /** True once the bill has been paid and logged as an expense this month. */
  paid: boolean;
}

/** The fields of an expense the engine needs. */
export interface SpendEntry {
  /** Amount in rupees. */
  amount: number;
  /** "YYYY-MM-DD". */
  date: string;
}

export interface SpendableInput {
  /** "YYYY-MM-DD". Only expenses in this date's month are counted. */
  today: string;
  /** Monthly income in rupees. */
  income: number;
  bills: Bill[];
  /** Amount to set aside this month, in rupees. */
  savingsGoal: number;
  expenses: SpendEntry[];
}

export type SpendStatus = 'on_track' | 'tight' | 'over_today' | 'overspent';

/** Every amount is in paise (integer minor units). */
export interface SpendableResult {
  income: number;
  /** Unpaid bills still to come this month. */
  reservedBills: number;
  reservedSavings: number;
  /** Spent this month, up to and including today. */
  spentThisMonth: number;
  spentToday: number;
  /** income - reserved - spent. Negative means the month is overspent. */
  remaining: number;
  /** Days left in the month, today included. */
  daysLeft: number;
  /** Even share of the month's remaining money for today. Never negative. */
  dailyAllowance: number;
  /** dailyAllowance - spentToday. Negative when today is over its share. */
  leftToday: number;
  /** Unpaid bills due in the next 3 days, soonest first. */
  upcomingBills: { id: string; amount: number; dueDate: string }[];
  status: SpendStatus;
}

/** Converts rupees to paise, rounding to the nearest paisa. */
export function toMinor(rupees: number): number {
  if (!Number.isFinite(rupees)) {
    throw new RangeError(`amount must be a finite number, got ${rupees}`);
  }
  return Math.round(rupees * 100);
}

/** Converts paise back to rupees for display. */
export function fromMinor(paise: number): number {
  return paise / 100;
}

/** Number of days in a month; month is 1-12. */
export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/**
 * Given: a "YYYY-MM-DD" string.
 * Approach: split and range-check by hand so a bad date fails loudly instead of
 * silently rolling over the way Date() would.
 */
export function parseDay(date: string): { year: number; month: number; day: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) throw new RangeError(`expected YYYY-MM-DD, got "${date}"`);
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) {
    throw new RangeError(`not a real date: "${date}"`);
  }
  return { year, month, day };
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

/** Share of the daily allowance spent today at which the day counts as tight. */
const TIGHT_RATIO = 0.8;
/** How far ahead an unpaid bill counts as upcoming. */
const UPCOMING_DAYS = 3;

/**
 * Given: the month's money and today's date.
 * Approach:
 *   1. Reserve unpaid bills and the savings goal up front.
 *   2. remaining = income - reserved - everything spent this month.
 *   3. The allowance is computed from the start of today (today's spending added
 *      back), so spending today lowers what is left today rather than quietly
 *      shrinking the allowance.
 *   4. Floor division keeps the sum of future allowances within what is left.
 */
export function computeSpendable(input: SpendableInput): SpendableResult {
  const today = parseDay(input.today);
  const monthPrefix = `${today.year}-${pad(today.month)}-`;
  const monthDays = daysInMonth(today.year, today.month);

  const income = toMinor(input.income);
  const reservedSavings = Math.max(0, toMinor(input.savingsGoal));

  let reservedBills = 0;
  const upcomingBills: SpendableResult['upcomingBills'] = [];
  for (const bill of input.bills) {
    if (bill.paid) continue;
    const amount = Math.max(0, toMinor(bill.amount));
    reservedBills += amount;
    const dueDay = Math.min(Math.max(1, Math.trunc(bill.dueDay)), monthDays);
    if (dueDay >= today.day && dueDay - today.day <= UPCOMING_DAYS) {
      upcomingBills.push({ id: bill.id, amount, dueDate: monthPrefix + pad(dueDay) });
    }
  }
  upcomingBills.sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.id.localeCompare(b.id));

  let spentThisMonth = 0;
  let spentToday = 0;
  for (const e of input.expenses) {
    if (!e.date.startsWith(monthPrefix)) continue;
    const day = parseDay(e.date).day;
    if (day > today.day) continue; // logged for a future day: not spent yet
    const amount = toMinor(e.amount);
    spentThisMonth += amount;
    if (day === today.day) spentToday += amount;
  }

  const remaining = income - reservedBills - reservedSavings - spentThisMonth;
  const daysLeft = monthDays - today.day + 1;
  const startOfToday = remaining + spentToday;
  const dailyAllowance = startOfToday > 0 ? Math.floor(startOfToday / daysLeft) : 0;
  const leftToday = dailyAllowance - spentToday;

  let status: SpendStatus;
  if (remaining < 0) status = 'overspent';
  else if (leftToday < 0) status = 'over_today';
  else if (spentToday > dailyAllowance * TIGHT_RATIO) status = 'tight';
  else status = 'on_track';

  return {
    income,
    reservedBills,
    reservedSavings,
    spentThisMonth,
    spentToday,
    remaining,
    daysLeft,
    dailyAllowance,
    leftToday,
    upcomingBills,
    status,
  };
}
