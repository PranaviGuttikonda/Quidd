import { StyleSheet, Text, View } from 'react-native';
import { DayBar } from '@/lib/monthPlan';
import { Palette, type } from '@/theme/quidd';
import { cardShadow } from './shadow';

const LIMIT_PX = 60;
const CHART_PX = 96;

interface Props {
  p: Palette;
  bars: DayBar[];
  aheadBefore: number;
  aheadAfter: number;
  todayDraft: number;
  considering: boolean;
  todayLabel: string;
}

const h = (ratio: number) => Math.max(3, Math.round(Math.min(ratio, 1.5) * LIMIT_PX));

/**
 * Given: one ratio per day (spent / planned daily limit).
 * Approach: thin bars against a dashed limit line. Over-limit days get an
 * outline instead of a fill. Today shows its limit as an outline, what is
 * spent as a fill, and any amount being considered as a lighter cap. Days ahead
 * shrink while an amount is considered, with the old height as a dashed ghost.
 */
export function MonthCard({ p, bars, aheadBefore, aheadAfter, todayDraft, considering, todayLabel }: Props) {
  return (
    <View style={[styles.card, { backgroundColor: p.card }, cardShadow(p)]}>
      <View style={styles.head}>
        <Text style={[type.title, { color: p.text }]}>Your month</Text>
        <Text style={[type.caption, { color: p.muted }]}>Each day vs your limit</Text>
      </View>

      <View style={styles.chart}>
        <View style={[styles.limit, { borderColor: p.dash }]} />
        <View style={styles.row}>
          {bars.map((b) => {
            if (b.kind === 'past') {
              const over = b.ratio > 1;
              return (
                <View key={b.day} style={styles.slot}>
                  <View
                    style={[
                      styles.bar,
                      { height: h(b.ratio) },
                      over
                        ? { borderWidth: 1.5, borderColor: p.bar, backgroundColor: 'transparent' }
                        : { backgroundColor: p.bar },
                    ]}
                  />
                </View>
              );
            }
            if (b.kind === 'today') {
              return (
                <View key={b.day} style={styles.slot}>
                  <View style={[styles.bar, { height: LIMIT_PX, borderWidth: 1.5, borderColor: p.accent }]} />
                  {considering && (
                    <View style={[styles.bar, { height: h(todayDraft), backgroundColor: p.accent, opacity: 0.35 }]} />
                  )}
                  <View style={[styles.bar, { height: h(b.ratio), backgroundColor: p.accent }]} />
                </View>
              );
            }
            return (
              <View key={b.day} style={styles.slot}>
                {considering && (
                  <View
                    style={[styles.bar, { height: h(aheadBefore), borderWidth: 1, borderStyle: 'dashed', borderColor: p.dash }]}
                  />
                )}
                <View style={[styles.bar, { height: h(aheadAfter), backgroundColor: p.ahead }]} />
              </View>
            );
          })}
        </View>
      </View>

      <View style={styles.foot}>
        <Text style={[type.caption, { color: p.muted }]}>1st</Text>
        <Text style={[type.caption, { color: p.accent, fontFamily: 'Onest_600SemiBold' }]}>{todayLabel}</Text>
        <Text style={[type.caption, { color: p.muted }]}>{bars.length}th</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 26, paddingTop: 18, paddingHorizontal: 16, paddingBottom: 14, gap: 12 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  chart: { height: CHART_PX, position: 'relative' },
  limit: { position: 'absolute', left: 0, right: 0, bottom: LIMIT_PX, borderTopWidth: 1, borderStyle: 'dashed' },
  row: { ...StyleSheet.absoluteFillObject, flexDirection: 'row', alignItems: 'flex-end', gap: 3 },
  slot: { flex: 1, height: '100%' },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, borderRadius: 3 },
  foot: { flexDirection: 'row', justifyContent: 'space-between' },
});
