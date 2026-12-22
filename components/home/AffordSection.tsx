import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Affordability } from '@/lib/monthPlan';
import { Palette, font, type } from '@/theme/quidd';

interface Props {
  p: Palette;
  amounts: number[];
  selected: number | null;
  onSelect: (amount: number | null) => void;
  result: Affordability | null;
}

/** "Can I afford it?": quick amounts, and the answer for the picked one. Tap again to clear. */
export function AffordSection({ p, amounts, selected, onSelect, result }: Props) {
  return (
    <View style={styles.wrap}>
      <Text style={[type.title, { color: p.text }]}>Can I afford it?</Text>
      <View style={styles.chips}>
        {amounts.map((a) => {
          const on = a === selected;
          return (
            <Pressable
              key={a}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              onPress={() => onSelect(on ? null : a)}
              style={[styles.chip, { backgroundColor: on ? p.ink : p.soft }]}
            >
              <Text style={[styles.chipText, { color: on ? p.onInk : p.ink }]}>
                ₹{a.toLocaleString('en-IN')}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {result ? (
        <View style={styles.answer}>
          <Text style={[type.title, { color: p.accent }]}>{result.verdict}</Text>
          <Text style={[type.body, { color: p.body }]}>{result.consequence}</Text>
        </View>
      ) : (
        <Text style={[type.secondary, { color: p.muted }]}>Pick an amount to see what it does to the rest of your month.</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12, paddingHorizontal: 2 },
  chips: { flexDirection: 'row', gap: 8 },
  chip: { flex: 1, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  chipText: { fontSize: 14, fontFamily: font.semibold },
  answer: { gap: 2 },
});
