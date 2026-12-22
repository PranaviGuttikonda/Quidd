import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { Palette, font } from '@/theme/quidd';
import { cardShadow } from './shadow';

interface Props {
  p: Palette;
  value: string;
  onChange: (v: string) => void;
  canSave: boolean;
  saving: boolean;
  onSave: () => void;
}

/** The input pill: type "swiggy 250", then Save. */
export function Composer({ p, value, onChange, canSave, saving, onSave }: Props) {
  return (
    <View style={[styles.pill, { backgroundColor: p.composer }, cardShadow(p)]}>
      {!canSave && <Feather name="plus" size={20} color={p.ink} />}
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder="swiggy 250, auto 80…"
        placeholderTextColor={p.muted}
        accessibilityLabel="Log an expense"
        returnKeyType="done"
        onSubmitEditing={() => canSave && onSave()}
        style={[styles.input, { color: p.text }]}
      />
      {canSave && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Save expense"
          onPress={onSave}
          disabled={saving}
          style={[styles.save, { backgroundColor: p.ink }]}
        >
          {saving ? (
            <ActivityIndicator color={p.onInk} />
          ) : (
            <>
              <Feather name="check" size={16} color={p.onInk} />
              <Text style={[styles.saveText, { color: p.onInk }]}>Save</Text>
            </>
          )}
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    height: 60,
    borderRadius: 30,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: 20,
    paddingRight: 8,
  },
  input: { flex: 1, fontSize: 16, fontFamily: font.medium, height: '100%' },
  save: {
    height: 44,
    paddingHorizontal: 18,
    borderRadius: 22,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  saveText: { fontSize: 14, fontFamily: font.semibold },
});
