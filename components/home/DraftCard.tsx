import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { CATEGORIES, CATEGORY_LABELS, Category } from '@/types';
import { Palette, font, type } from '@/theme/quidd';
import { cardShadow } from './shadow';

const ICONS: Record<Category, React.ComponentProps<typeof Feather>['name']> = {
  food: 'coffee',
  travel: 'navigation',
  shopping: 'shopping-bag',
  health: 'heart',
  entertainment: 'film',
  bills: 'file-text',
  savings: 'trending-up',
  other: 'more-horizontal',
};

interface Props {
  p: Palette;
  description: string;
  amount: number;
  category: Category;
  suggested: boolean;
  onCategory: (c: Category) => void;
}

/** What Quidd understood from the input pill, with the category to confirm or change. */
export function DraftCard({ p, description, amount, category, suggested, onCategory }: Props) {
  return (
    <View style={[styles.card, { backgroundColor: p.card }, cardShadow(p)]}>
      <View style={styles.top}>
        <View style={[styles.icon, { backgroundColor: p.soft }]}>
          <Feather name={ICONS[category]} size={18} color={p.ink} />
        </View>
        <View style={styles.text}>
          <Text style={[type.body, { color: p.text, fontFamily: font.semibold }]} numberOfLines={1}>
            {description}
          </Text>
          <Text style={[type.secondary, { color: p.muted }]}>
            Today · {CATEGORY_LABELS[category]}
            {suggested ? ' · suggested' : ''}
          </Text>
        </View>
        <Text style={[type.title, { color: p.text }]}>₹{amount.toLocaleString('en-IN')}</Text>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} keyboardShouldPersistTaps="handled">
        {CATEGORIES.map((c) => {
          const on = c === category;
          return (
            <Pressable
              key={c}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              onPress={() => onCategory(c)}
              style={[styles.chip, { backgroundColor: on ? p.ink : p.soft }]}
            >
              <Text style={[styles.chipText, { color: on ? p.onInk : p.ink }]}>{CATEGORY_LABELS[c]}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 24, padding: 16, gap: 14 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1 },
  chips: { gap: 8 },
  chip: { height: 40, paddingHorizontal: 16, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  chipText: { fontSize: 14, fontFamily: font.semibold },
});
