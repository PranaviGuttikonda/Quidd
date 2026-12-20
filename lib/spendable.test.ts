import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import {
  Bill,
  SpendEntry,
  SpendableInput,
  computeSpendable,
  daysInMonth,
  parseDay,
  toMinor,
} from './spendable';

// ─── Generators ───────────────────────────────────────────────────────────────

const pad = (n: number) => String(n).padStart(2, '0');

/** Rupee amounts with at most two decimals, so paise conversion is exact. */
const rupees = (maxRupees: number) =>
  fc.integer({ min: 0, max: maxRupees * 100 }).map((p) => p / 100);

const month = fc
  .record({ year: fc.integer({ min: 2020, max: 2032 }), month: fc.integer({ min: 1, max: 12 }) })
  .map(({ year, month }) => ({ year, month, days: daysInMonth(year, month) }));

/** A month, today within it, and expenses spread over that month and its neighbours. */
const scenario = month.chain(({ year, month: m, days }) =>
  fc.record({
    todayDay: fc.integer({ min: 1, max: days }),
    income: rupees(500_000),
    savingsGoal: rupees(100_000),
    bills: fc.array(
      fc.record({
        id: fc.uuid(),
        amount: rupees(50_000),
        dueDay: fc.integer({ min: 1, max: 31 }),
        paid: fc.boolean(),
      }),
      { maxLength: 6 },
    ),
    expenses: fc.array(
      fc.record({
        amount: rupees(20_000),
        // mostly this month, sometimes the month before or after
        offset: fc.constantFrom(0, 0, 0, 0, -1, 1),
        day: fc.integer({ min: 1, max: 28 }),
      }),
      { maxLength: 40 },
    ),
  }).map((s): SpendableInput => {
    const shift = (o: number) => {
      const d = new Date(Date.UTC(year, m - 1 + o, 1));
      return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
    };
    return {
      today: `${year}-${pad(m)}-${pad(s.todayDay)}`,
      income: s.income,
      savingsGoal: s.savingsGoal,
      bills: s.bills,
      expenses: s.expenses.map((e) => ({
        amount: e.amount,
        date: `${shift(e.offset)}-${pad(e.day)}`,
      })),
    };
  }),
);

const RUNS = { numRuns: 2000 };

// ─── Example-based tests ──────────────────────────────────────────────────────

describe('computeSpendable: examples', () => {
  const base: SpendableInput = {
    today: '2026-12-21',
    income: 60_000,
    savingsGoal: 10_000,
    bills: [
      { id: 'rent', amount: 15_000, dueDay: 1, paid: true },
      { id: 'phone', amount: 499, dueDay: 23, paid: false },
    ],
    expenses: [
      { amount: 15_000, date: '2026-12-01' }, // rent, paid
      { amount: 1_200.5, date: '2026-12-10' },
      { amount: 250, date: '2026-12-21' },
      { amount: 900, date: '2026-11-30' }, // last month, ignored
    ],
  };

  it('reserves bills and savings and spreads the rest over the days left', () => {
    const r = computeSpendable(base);
    expect(r.reservedBills).toBe(49_900);
    expect(r.reservedSavings).toBe(1_000_000);
    expect(r.spentThisMonth).toBe(1_645_050);
    expect(r.spentToday).toBe(25_000);
    expect(r.remaining).toBe(6_000_000 - 49_900 - 1_000_000 - 1_645_050);
    expect(r.daysLeft).toBe(11); // 21st to 31st
    expect(r.dailyAllowance).toBe(Math.floor((r.remaining + 25_000) / 11));
    expect(r.leftToday).toBe(r.dailyAllowance - 25_000);
    expect(r.status).toBe('on_track');
  });

  it('lists unpaid bills due within three days', () => {
    const r = computeSpendable(base);
    expect(r.upcomingBills).toEqual([{ id: 'phone', amount: 49_900, dueDate: '2026-12-23' }]);
  });

  it('flags a day spent past its share', () => {
    const r = computeSpendable({
      ...base,
      expenses: [...base.expenses, { amount: 5_000, date: '2026-12-21' }],
    });
    expect(r.leftToday).toBeLessThan(0);
    expect(r.status).toBe('over_today');
  });

  it('flags an overspent month and gives no allowance', () => {
    const r = computeSpendable({ ...base, income: 20_000 });
    expect(r.remaining).toBeLessThan(0);
    expect(r.dailyAllowance).toBe(0);
    expect(r.status).toBe('overspent');
  });

  it('ignores expenses logged for a later day this month', () => {
    const r = computeSpendable({
      ...base,
      expenses: [...base.expenses, { amount: 3_000, date: '2026-12-25' }],
    });
    expect(r.spentThisMonth).toBe(1_645_050);
  });

  it('handles the last day of a leap-year February', () => {
    const r = computeSpendable({ ...base, today: '2028-02-29', bills: [], expenses: [] });
    expect(r.daysLeft).toBe(1);
    expect(r.dailyAllowance).toBe(r.remaining);
  });

  it('clamps a bill due on the 31st to the end of a shorter month', () => {
    const r = computeSpendable({
      ...base,
      today: '2026-11-29',
      bills: [{ id: 'emi', amount: 8_000, dueDay: 31, paid: false }],
      expenses: [],
    });
    expect(r.upcomingBills[0].dueDate).toBe('2026-11-30');
  });

  it('avoids floating-point drift: 0.1 + 0.2 rupees is exactly 30 paise', () => {
    const r = computeSpendable({
      today: '2026-12-01',
      income: 0.3,
      savingsGoal: 0,
      bills: [],
      expenses: [
        { amount: 0.1, date: '2026-12-01' },
        { amount: 0.2, date: '2026-12-01' },
      ],
    });
    expect(r.remaining).toBe(0);
  });

  it('rejects malformed and impossible dates', () => {
    expect(() => parseDay('2026-2-1')).toThrow(RangeError);
    expect(() => parseDay('2026-02-30')).toThrow(RangeError);
    expect(() => computeSpendable({ ...base, today: '2027-13-01' })).toThrow(RangeError);
  });

  it('rejects non-finite amounts', () => {
    expect(() => toMinor(Number.NaN)).toThrow(RangeError);
    expect(() => computeSpendable({ ...base, income: Infinity })).toThrow(RangeError);
  });
});

// ─── Property-based tests ─────────────────────────────────────────────────────

describe('computeSpendable: properties', () => {
  it('accounts for every paisa: remaining + spent + reserved = income', () => {
    fc.assert(
      fc.property(scenario, (input) => {
        const r = computeSpendable(input);
        expect(r.remaining + r.spentThisMonth + r.reservedBills + r.reservedSavings).toBe(r.income);
      }),
      RUNS,
    );
  });

  it('returns only integer paise', () => {
    fc.assert(
      fc.property(scenario, (input) => {
        const r = computeSpendable(input);
        for (const v of [r.remaining, r.dailyAllowance, r.leftToday, r.spentThisMonth, r.reservedBills]) {
          expect(Number.isInteger(v)).toBe(true);
        }
      }),
      RUNS,
    );
  });

  it('never gives a negative allowance', () => {
    fc.assert(
      fc.property(scenario, (input) => {
        expect(computeSpendable(input).dailyAllowance).toBeGreaterThanOrEqual(0);
      }),
      RUNS,
    );
  });

  it('never promises more than is left: allowance × days left fits in the month', () => {
    fc.assert(
      fc.property(scenario, (input) => {
        const r = computeSpendable(input);
        expect(r.dailyAllowance * r.daysLeft).toBeLessThanOrEqual(Math.max(0, r.remaining + r.spentToday));
      }),
      RUNS,
    );
  });

  it('wastes at most one paisa per day to rounding', () => {
    fc.assert(
      fc.property(scenario, (input) => {
        const r = computeSpendable(input);
        const pool = r.remaining + r.spentToday;
        if (pool > 0) expect(pool - r.dailyAllowance * r.daysLeft).toBeLessThan(r.daysLeft);
      }),
      RUNS,
    );
  });

  it('spending more never increases what is left', () => {
    fc.assert(
      fc.property(scenario, rupees(20_000), (input, extra) => {
        const before = computeSpendable(input);
        const after = computeSpendable({
          ...input,
          expenses: [...input.expenses, { amount: extra, date: input.today }],
        });
        expect(after.remaining).toBeLessThanOrEqual(before.remaining);
        expect(after.leftToday).toBeLessThanOrEqual(before.leftToday);
      }),
      RUNS,
    );
  });

  it('paying a bill and logging it leaves remaining unchanged', () => {
    fc.assert(
      fc.property(
        scenario.filter((s) => s.bills.some((b) => !b.paid)),
        (input) => {
          const idx = input.bills.findIndex((b) => !b.paid);
          const bill = input.bills[idx];
          const paidBills: Bill[] = input.bills.map((b, i) => (i === idx ? { ...b, paid: true } : b));
          const payment: SpendEntry = { amount: bill.amount, date: input.today };
          const before = computeSpendable(input);
          const after = computeSpendable({ ...input, bills: paidBills, expenses: [...input.expenses, payment] });
          expect(after.remaining).toBe(before.remaining);
        },
      ),
      RUNS,
    );
  });

  it('ignores expenses from other months', () => {
    fc.assert(
      fc.property(scenario, (input) => {
        const prefix = input.today.slice(0, 8);
        const onlyThisMonth = input.expenses.filter((e) => e.date.startsWith(prefix));
        expect(computeSpendable({ ...input, expenses: onlyThisMonth })).toEqual(computeSpendable(input));
      }),
      RUNS,
    );
  });

  it('does not depend on the order expenses or bills are listed in', () => {
    fc.assert(
      fc.property(scenario, (input) => {
        const reversed = { ...input, expenses: [...input.expenses].reverse(), bills: [...input.bills].reverse() };
        expect(computeSpendable(reversed)).toEqual(computeSpendable(input));
      }),
      RUNS,
    );
  });

  it('status matches the numbers', () => {
    fc.assert(
      fc.property(scenario, (input) => {
        const r = computeSpendable(input);
        if (r.status === 'overspent') expect(r.remaining).toBeLessThan(0);
        if (r.status === 'over_today') expect(r.leftToday).toBeLessThan(0);
        if (r.status === 'on_track' || r.status === 'tight') {
          expect(r.remaining).toBeGreaterThanOrEqual(0);
          expect(r.leftToday).toBeGreaterThanOrEqual(0);
        }
      }),
      RUNS,
    );
  });
});
