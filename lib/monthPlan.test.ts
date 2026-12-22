import { describe, expect, it } from 'vitest';
import { MonthInput, canAfford, monthBars, restingMood, snapshot } from './monthPlan';

// 60,000 income, 10,000 savings, 15,000 rent paid on the 1st, phone and Netflix still due.
const base: MonthInput = {
  today: '2026-12-21',
  income: 60_000,
  savingsGoal: 10_000,
  bills: [
    { id: 'rent', amount: 15_000, dueDay: 1, paid: true },
    { id: 'phone', amount: 499, dueDay: 23, paid: false },
    { id: 'netflix', amount: 199, dueDay: 24, paid: false },
  ],
  expenses: [
    { amount: 15_000, date: '2026-12-01' },
    { amount: 6_000, date: '2026-12-10' },
    { amount: 410, date: '2026-12-21' },
  ],
};

describe('canAfford', () => {
  const now = snapshot(base);
  const leftToday = now.leftToday / 100;

  it('fits when the amount is within what is left today', () => {
    expect(canAfford(base, leftToday).mood).toBe('fits');
  });

  it('is a small dent just above today, and borrowing for a big amount', () => {
    expect(canAfford(base, leftToday + 100).mood).toBe('dent');
    expect(canAfford(base, leftToday + 5_000).mood).toBe('borrow');
  });

  it('cannot fit more than the month has left', () => {
    expect(canAfford(base, now.remaining / 100 + 1).mood).toBe('over');
  });

  it('never raises the allowance for later days', () => {
    for (const x of [1, 500, 2_000, 9_000]) {
      const a = canAfford(base, x);
      expect(a.perDayAfter).toBeLessThanOrEqual(a.perDayBefore);
    }
  });

  it('handles the last day of the month', () => {
    const last = { ...base, today: '2026-12-31' };
    expect(['fits', 'over']).toContain(canAfford(last, 100).mood);
  });
});

describe('restingMood', () => {
  it('is home when on track and over when the month is overspent', () => {
    expect(restingMood(snapshot(base))).toBe('home');
    expect(restingMood(snapshot({ ...base, income: 20_000 }))).toBe('over');
  });
});

describe('monthBars', () => {
  it('has one bar per day with today marked', () => {
    const { bars } = monthBars(base);
    expect(bars).toHaveLength(31);
    expect(bars[20].kind).toBe('today');
    expect(bars[19].kind).toBe('past');
    expect(bars[21].kind).toBe('ahead');
  });

  it('shrinks the days ahead when an amount is considered', () => {
    const m = monthBars(base, 3_000);
    expect(m.aheadAfter).toBeLessThan(m.aheadBefore);
    expect(m.todayDraft).toBeGreaterThan(monthBars(base).todayDraft);
  });
});
