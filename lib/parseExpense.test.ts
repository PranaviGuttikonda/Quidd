import { describe, expect, it } from 'vitest';
import { parseExpense } from './parseExpense';

describe('parseExpense', () => {
  it.each([
    ['swiggy 250', 250, 'Swiggy', 'food'],
    ['auto 80', 80, 'Auto', 'travel'],
    ['rapido 120', 120, 'Rapido', 'travel'],
    ['₹1,200 dinner', 1200, 'Dinner', 'food'],
    ['netflix 199', 199, 'Netflix', 'entertainment'],
    ['rent 15,000', 15000, 'Rent', 'bills'],
    ['Amazon headphones 2499', 2499, 'Amazon headphones', 'shopping'],
    ['chai 12.50', 12.5, 'Chai', 'food'],
    ['Rs. 300 pharmacy', 300, 'Pharmacy', 'health'],
  ])('%s', (input, amount, description, category) => {
    expect(parseExpense(input)).toMatchObject({ amount, description, category, confident: true });
  });

  it('uses the last number as the amount', () => {
    expect(parseExpense('2 coffees 360')?.amount).toBe(360);
  });

  it('falls back to Other when no keyword matches', () => {
    expect(parseExpense('gave ravi 500')).toMatchObject({ category: 'other', confident: false });
  });

  it('names an amount-only entry "Expense"', () => {
    expect(parseExpense('450')).toMatchObject({ amount: 450, description: 'Expense' });
  });

  it('returns null when there is no amount', () => {
    expect(parseExpense('swiggy')).toBeNull();
    expect(parseExpense('   ')).toBeNull();
    expect(parseExpense('free 0')).toBeNull();
  });
});
