import { Bill, SpendEntry, SpendableResult, computeSpendable, daysInMonth, fromMinor, parseDay, toMinor } from './spendable';
import type { Mood } from '@/theme/quidd';

/**
 * Screen-level money logic for Home, built on the spendable engine.
 *
 * Given: the month's plan (income, savings goal, bills) and this month's expenses.
 * Approach: run the engine for today, then answer "what if I spend X now" by
 * running it again with X added. All results are in rupees for display.
 */

export interface MonthInput {
  today: string;
  income: number;
  savingsGoal: number;
  bills: Bill[];
  expenses: SpendEntry[];
}

export interface Affordability {
  mood: Exclude<Mood, 'home'>;
  verdict: string;
  consequence: string;
  /** Allowance per remaining day (after today) before and after spending X. */
  perDayBefore: number;
  perDayAfter: number;
  /** What would be left to spend today after X (can be negative). */
  leftTodayAfter: number;
}

export interface DayBar {
  day: number;
  /** Spent that day divided by the planned daily limit. */
  ratio: number;
  kind: 'past' | 'today' | 'ahead';
}

const inr = (v: number) => '₹' + Math.round(v).toLocaleString('en-IN');

export function snapshot(input: MonthInput): SpendableResult {
  return computeSpendable(input);
}

/** Home's resting mood, from the engine's status for today. */
export function restingMood(r: SpendableResult): Mood {
  if (r.status === 'overspent') return 'over';
  if (r.status === 'over_today') return 'borrow';
  return 'home';
}

/**
 * Given: the month and an amount the user is thinking of spending today.
 * Approach: compare the per-day allowance for the days after today with and
 * without the amount. Under 15% drop is a small dent; more is borrowing.
 */
export function canAfford(input: MonthInput, amount: number): Affordability {
  const now = computeSpendable(input);
  const after = computeSpendable({ ...input, expenses: [...input.expenses, { amount, date: input.today }] });
  const daysAfterToday = now.daysLeft - 1;

  const remaining = fromMinor(now.remaining);
  const perDayBefore = daysAfterToday > 0 ? Math.floor(remaining / daysAfterToday) : 0;
  const perDayAfter = daysAfterToday > 0 ? Math.max(0, Math.floor((remaining - amount) / daysAfterToday)) : 0;
  const leftTodayAfter = fromMinor(after.leftToday);
  const fitsToday = toMinor(amount) <= now.leftToday;
  const monthLeft = remaining - amount;

  if (fitsToday) {
    return {
      mood: 'fits', perDayBefore, perDayAfter, leftTodayAfter,
      verdict: 'Yes. It fits in today.',
      consequence: daysAfterToday > 0
        ? `The rest of the month stays at about ${inr(perDayAfter)} a day.`
        : 'And it is the last day of the month.',
    };
  }
  if (monthLeft < 0 || (daysAfterToday > 0 && perDayAfter <= 0)) {
    return {
      mood: 'over', perDayBefore, perDayAfter, leftTodayAfter,
      verdict: 'Not this month.',
      consequence: `It is more than the ${inr(Math.max(0, remaining))} left until the month ends.`,
    };
  }
  const drop = perDayBefore > 0 ? (perDayBefore - perDayAfter) / perDayBefore : 1;
  if (drop < 0.15) {
    return {
      mood: 'dent', perDayBefore, perDayAfter, leftTodayAfter,
      verdict: 'Yes, with a small dent.',
      consequence: `Each remaining day drops from ${inr(perDayBefore)} to ${inr(perDayAfter)}.`,
    };
  }
  return {
    mood: 'borrow', perDayBefore, perDayAfter, leftTodayAfter,
    verdict: 'Yes, but it borrows from later.',
    consequence: `Each remaining day drops from ${inr(perDayBefore)} to ${inr(perDayAfter)}.`,
  };
}

/**
 * Given: the month and an optional amount being considered.
 * Approach: past days are measured against the month's planned daily limit
 * (spendable money spread over every day of the month). Days ahead show the
 * allowance they would get, before and after the amount.
 */
export function monthBars(input: MonthInput, consider = 0): {
  bars: DayBar[];
  aheadBefore: number;
  aheadAfter: number;
  todayDraft: number;
} {
  const { year, month, day: today } = parseDay(input.today);
  const days = daysInMonth(year, month);
  const billsTotal = input.bills.reduce((s, b) => s + b.amount, 0);
  const planned = Math.max(1, (input.income - input.savingsGoal - billsTotal) / days);
  const prefix = input.today.slice(0, 8);

  const perDay = new Array(days + 1).fill(0);
  for (const e of input.expenses) {
    if (!e.date.startsWith(prefix)) continue;
    const d = parseDay(e.date).day;
    if (d <= today) perDay[d] += e.amount;
  }

  const a = canAfford(input, Math.max(0, consider));
  const bars: DayBar[] = [];
  for (let d = 1; d <= days; d++) {
    bars.push({
      day: d,
      ratio: d <= today ? perDay[d] / planned : 0,
      kind: d < today ? 'past' : d === today ? 'today' : 'ahead',
    });
  }
  return {
    bars,
    aheadBefore: a.perDayBefore / planned,
    aheadAfter: (consider > 0 ? a.perDayAfter : a.perDayBefore) / planned,
    todayDraft: (perDay[today] + Math.max(0, consider)) / planned,
  };
}
