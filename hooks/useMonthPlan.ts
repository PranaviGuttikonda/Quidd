import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuthStore } from '@/store/useAuthStore';
import { useExpenseStore } from '@/store/useExpenseStore';
import { BillRow } from '@/types';
import { fetchBills, currentMonth } from '@/lib/supabase';
import { MonthInput } from '@/lib/monthPlan';

function todayString(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Given: the signed-in user.
 * Approach: load this month's expenses (shared store) and active bills, and
 * shape them into the engine's input. A bill counts as paid when its
 * last_paid_month is this month.
 */
export function useMonthPlan() {
  const session = useAuthStore((s) => s.session);
  const profile = useAuthStore((s) => s.profile);
  const userId = session?.user.id;
  const { expenses, fetchForMonth, loading } = useExpenseStore();
  const [bills, setBills] = useState<BillRow[]>([]);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!userId) return;
    setError(null);
    try {
      await fetchForMonth(userId, currentMonth());
      setBills(await fetchBills(userId));
    } catch (e: any) {
      setError(e?.message ?? 'Could not load your month.');
    }
  }, [userId, fetchForMonth]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const today = todayString();
  const month = today.slice(0, 7);

  const input: MonthInput = useMemo(
    () => ({
      today,
      income: Number(profile?.monthly_income ?? 0),
      savingsGoal: Number(profile?.savings_goal ?? 0),
      bills: bills.map((b) => ({
        id: b.id,
        amount: Number(b.amount),
        dueDay: b.due_day,
        paid: b.last_paid_month === month,
      })),
      expenses: expenses.map((e) => ({ amount: Number(e.amount), date: e.date })),
    }),
    [today, month, profile, bills, expenses],
  );

  return {
    userId,
    input,
    hasPlan: Number(profile?.monthly_income ?? 0) > 0,
    profileLoaded: profile !== null,
    loading,
    error,
    refresh,
  };
}
