import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { Palette, type } from '@/theme/quidd';

const ITEMS: { label: string; href: '/transactions' | '/budgets' | '/insights' | '/settings'; icon: React.ComponentProps<typeof Feather>['name'] }[] = [
  { label: 'Activity', href: '/transactions', icon: 'list' },
  { label: 'Budgets', href: '/budgets', icon: 'pie-chart' },
  { label: 'Insights', href: '/insights', icon: 'bar-chart-2' },
  { label: 'Settings', href: '/settings', icon: 'settings' },
];

/** Menu behind the top-left button; Home has no tab bar. */
export function HomeMenu({ p, open, onClose }: { p: Palette; open: boolean; onClose: () => void }) {
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose} accessibilityLabel="Close menu">
        <View style={[styles.sheet, { backgroundColor: p.composer }]}>
          {ITEMS.map((item) => (
            <Pressable
              key={item.href}
              accessibilityRole="button"
              style={styles.row}
              onPress={() => {
                onClose();
                router.push(item.href);
              }}
            >
              <Feather name={item.icon} size={18} color={p.ink} />
              <Text style={[type.body, { color: p.text }]}>{item.label}</Text>
            </Pressable>
          ))}
        </View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.25)', paddingTop: 108, paddingHorizontal: 18 },
  sheet: { borderRadius: 22, paddingVertical: 8, width: 220 },
  row: { height: 48, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18 },
});
