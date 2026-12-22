import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { Aura } from '@/components/home/Aura';
import { MonthCard } from '@/components/home/MonthCard';
import { AffordSection } from '@/components/home/AffordSection';
import { DraftCard } from '@/components/home/DraftCard';
import { Composer } from '@/components/home/Composer';
import { SetupCard } from '@/components/home/SetupCard';
import { HomeMenu } from '@/components/home/HomeMenu';
import { useIsDark } from '@/hooks/useTheme';
import { useMonthPlan } from '@/hooks/useMonthPlan';
import { useAuthStore } from '@/store/useAuthStore';
import { useExpenseStore } from '@/store/useExpenseStore';
import { updateMonthPlan } from '@/lib/supabase';
import { parseExpense } from '@/lib/parseExpense';
import { canAfford, monthBars, restingMood, snapshot } from '@/lib/monthPlan';
import { fromMinor, daysInMonth, parseDay } from '@/lib/spendable';
import { Category } from '@/types';
import { font, palette, type } from '@/theme/quidd';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const AMOUNTS = [500, 1200, 3000, 15000];
const inr = (v: number) => (v < 0 ? '−₹' : '₹') + Math.abs(Math.round(v)).toLocaleString('en-IN');

export default function Home() {
  const dark = useIsDark();
  const insets = useSafeAreaInsets();
  const { userId, input, hasPlan, profileLoaded, loading, error, refresh } = useMonthPlan();
  const profile = useAuthStore((s) => s.profile);
  const setProfile = useAuthStore((s) => s.setProfile);
  const addExpense = useExpenseStore((s) => s.addExpense);

  const [menuOpen, setMenuOpen] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);
  const [text, setText] = useState('');
  const [categoryOverride, setCategoryOverride] = useState<Category | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const draft = useMemo(() => parseExpense(text), [text]);
  const category = categoryOverride ?? draft?.category ?? 'other';
  const now = useMemo(() => snapshot(input), [input]);
  const considering = draft?.amount ?? picked ?? 0;
  const afford = useMemo(() => (considering > 0 ? canAfford(input, considering) : null), [input, considering]);
  const chart = useMemo(() => monthBars(input, considering), [input, considering]);

  const mood = afford?.mood ?? restingMood(now);
  const p = palette(mood, dark);

  const { year, month, day } = parseDay(input.today);
  const daysLeft = daysInMonth(year, month) - day + 1;
  const leftToday = fromMinor(now.leftToday);
  const hero = draft && afford ? afford.leftTodayAfter : leftToday;

  const onText = (v: string) => {
    setText(v);
    setCategoryOverride(null);
    setSaveError(null);
    if (v) setPicked(null);
  };

  const save = async () => {
    if (!draft || !userId) return;
    setSaving(true);
    setSaveError(null);
    try {
      await addExpense({
        user_id: userId,
        amount: draft.amount,
        category,
        description: draft.description,
        note: null,
        date: input.today,
        mood: null,
        recurring: false,
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setText('');
      setCategoryOverride(null);
    } catch (e: any) {
      setSaveError(e?.message ?? 'Could not save. Try again.');
    } finally {
      setSaving(false);
    }
  };

  const saveMonthPlan = async (income: number, savings: number) => {
    if (!userId) return;
    const updated = await updateMonthPlan(userId, { monthly_income: income, savings_goal: savings });
    setProfile(updated);
  };

  const initial = (profile?.name?.trim()?.[0] ?? 'Q').toUpperCase();

  return (
    <View style={[styles.screen, { backgroundColor: p.bg }]}>
      <Aura p={p} />

      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 8, paddingBottom: 240 }]}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={loading} onRefresh={refresh} tintColor={p.muted} />}
      >
        <View style={styles.header}>
          <Pressable accessibilityRole="button" accessibilityLabel="Menu" onPress={() => setMenuOpen(true)} style={[styles.round, { backgroundColor: p.pill }]}>
            <Feather name="menu" size={18} color={p.ink} />
          </Pressable>
          <View style={[styles.monthPill, { backgroundColor: p.pill }]}>
            <Text style={[styles.monthText, { color: p.ink }]}>{MONTHS[month - 1]}</Text>
            <Text style={[type.secondary, { color: p.muted }]}> · {daysLeft} {daysLeft === 1 ? 'day' : 'days'} left</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Settings" onPress={() => router.push('/settings')} style={[styles.round, { backgroundColor: p.pill }]}>
            <Text style={[styles.monthText, { color: p.ink }]}>{initial}</Text>
          </Pressable>
        </View>

        {!profileLoaded ? (
          <ActivityIndicator color={p.muted} style={{ marginTop: 80 }} />
        ) : !hasPlan ? (
          <SetupCard p={p} onSave={saveMonthPlan} />
        ) : (
          <>
            <View style={styles.hero}>
              <Text style={[type.body, { color: p.body }]}>
                {hero < 0 ? 'Over today by' : 'You can spend today'}
              </Text>
              <View style={styles.heroRow}>
                <Text style={[type.display, { color: p.hero }]}>{inr(Math.abs(hero))}</Text>
                {draft && <Text style={[styles.struck, { color: p.muted }]}>{inr(leftToday)}</Text>}
              </View>
              <Text style={[type.secondary, { color: p.body }]}>
                {draft
                  ? `after ${draft.description} · ${inr(draft.amount)}`
                  : `of ${inr(fromMinor(now.dailyAllowance))} · ${inr(fromMinor(now.remaining))} left this month`}
              </Text>
            </View>

            <MonthCard
              p={p}
              bars={chart.bars}
              aheadBefore={chart.aheadBefore}
              aheadAfter={chart.aheadAfter}
              todayDraft={chart.todayDraft}
              considering={considering > 0}
              todayLabel={draft ? `Today +${inr(draft.amount)}` : 'Today'}
            />

            {!draft && (
              <AffordSection
                p={p}
                amounts={AMOUNTS}
                selected={picked}
                onSelect={setPicked}
                result={picked ? afford : null}
              />
            )}
            {draft && afford && (
              <View style={{ gap: 2, paddingHorizontal: 2 }}>
                <Text style={[type.title, { color: p.accent }]}>{afford.verdict}</Text>
                <Text style={[type.body, { color: p.body }]}>{afford.consequence}</Text>
              </View>
            )}
            {error && <Text style={[type.secondary, { color: p.accent }]}>{error}</Text>}
          </>
        )}
      </ScrollView>

      {hasPlan && (
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={[styles.bottom, { paddingBottom: Math.max(insets.bottom, 12) + 8 }]}
          pointerEvents="box-none"
        >
          {draft && (
            <DraftCard
              p={p}
              description={draft.description}
              amount={draft.amount}
              category={category}
              suggested={draft.confident && !categoryOverride}
              onCategory={setCategoryOverride}
            />
          )}
          {saveError && <Text style={[type.secondary, { color: p.accent, paddingHorizontal: 8 }]}>{saveError}</Text>}
          <Composer p={p} value={text} onChange={onText} canSave={!!draft} saving={saving} onSave={save} />
        </KeyboardAvoidingView>
      )}

      <HomeMenu p={p} open={menuOpen} onClose={() => setMenuOpen(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: 18, gap: 24 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  round: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  monthPill: { height: 40, paddingHorizontal: 16, borderRadius: 20, flexDirection: 'row', alignItems: 'center' },
  monthText: { fontSize: 14, fontFamily: font.semibold },
  hero: { gap: 4, paddingHorizontal: 4, paddingTop: 8 },
  heroRow: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  struck: { fontSize: 18, lineHeight: 24, fontFamily: font.medium, textDecorationLine: 'line-through' },
  bottom: { position: 'absolute', left: 16, right: 16, bottom: 0, gap: 10 },
});
