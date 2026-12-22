import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Palette, font, type } from '@/theme/quidd';
import { cardShadow } from './shadow';

interface Props {
  p: Palette;
  onSave: (income: number, savings: number) => Promise<void>;
}

const toNumber = (s: string) => Number(s.replace(/[^0-9.]/g, '')) || 0;

/**
 * First-run card shown until the user has a monthly income.
 * Bills come later from the Plan screen; income and savings are enough to start.
 */
export function SetupCard({ p, onSave }: Props) {
  const [income, setIncome] = useState('');
  const [savings, setSavings] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ready = toNumber(income) > 0;

  const submit = async () => {
    setSaving(true);
    setError(null);
    try {
      await onSave(toNumber(income), toNumber(savings));
    } catch (e: any) {
      setError(e?.message ?? 'Could not save. Try again.');
    } finally {
      setSaving(false);
    }
  };

  const field = (label: string, value: string, set: (v: string) => void) => (
    <View style={styles.field}>
      <Text style={[type.secondary, { color: p.body, fontFamily: font.medium }]}>{label}</Text>
      <View style={[styles.inputWrap, { backgroundColor: p.soft }]}>
        <Text style={[type.body, { color: p.muted }]}>₹</Text>
        <TextInput
          value={value}
          onChangeText={set}
          keyboardType="numeric"
          placeholder="0"
          placeholderTextColor={p.muted}
          accessibilityLabel={label}
          style={[styles.input, { color: p.text }]}
        />
      </View>
    </View>
  );

  return (
    <View style={[styles.card, { backgroundColor: p.card }, cardShadow(p)]}>
      <View style={{ gap: 4 }}>
        <Text style={[type.title, { color: p.text }]}>Set up your month</Text>
        <Text style={[type.secondary, { color: p.body }]}>
          Quidd sets your savings aside first, then shows what is safe to spend each day.
        </Text>
      </View>
      {field('Monthly income', income, setIncome)}
      {field('Save each month', savings, setSavings)}
      {error && <Text style={[type.secondary, { color: p.accent }]}>{error}</Text>}
      <Pressable
        accessibilityRole="button"
        disabled={!ready || saving}
        onPress={submit}
        style={[styles.button, { backgroundColor: p.ink, opacity: ready ? 1 : 0.4 }]}
      >
        {saving ? <ActivityIndicator color={p.onInk} /> : <Text style={[styles.buttonText, { color: p.onInk }]}>Start</Text>}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 26, padding: 18, gap: 14 },
  field: { gap: 6 },
  inputWrap: { height: 52, borderRadius: 14, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14 },
  input: { flex: 1, fontSize: 17, fontFamily: font.semibold, height: '100%' },
  button: { height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontSize: 16, fontFamily: font.semibold },
});
