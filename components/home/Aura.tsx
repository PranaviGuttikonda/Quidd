import { StyleSheet, View } from 'react-native';
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import { Palette } from '@/theme/quidd';

/**
 * Given: the current palette.
 * Approach: soft colour blobs drawn as SVG radial gradients that fade to
 * transparent (React Native has no CSS blur), then a vertical fade into the
 * background so the glow melts into the screen. A fainter pair sits at the
 * bottom behind the input pill.
 */
export function Aura({ p }: { p: Palette }) {
  const [a, b, c, d] = p.aura;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height={560} style={[styles.top, { opacity: p.auraOpacity }]}>
        <Defs>
          <RadialGradient id="g1" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={a} stopOpacity={1} />
            <Stop offset="1" stopColor={a} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="g2" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={b} stopOpacity={1} />
            <Stop offset="1" stopColor={b} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="g3" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={c} stopOpacity={1} />
            <Stop offset="1" stopColor={c} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="g4" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={d} stopOpacity={1} />
            <Stop offset="1" stopColor={d} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Ellipse cx="18%" cy="70" rx="62%" ry="230" fill="url(#g1)" />
        <Ellipse cx="85%" cy="20" rx="60%" ry="220" fill="url(#g2)" />
        <Ellipse cx="55%" cy="230" rx="75%" ry="220" fill="url(#g3)" />
        <Ellipse cx="95%" cy="300" rx="45%" ry="170" fill="url(#g4)" />
      </Svg>
      <LinearGradient
        colors={['transparent', p.bg]}
        locations={[0.35, 0.92]}
        style={styles.fade}
      />
      <Svg width="100%" height={260} style={[styles.bottom, { opacity: p.auraOpacity * 0.6 }]}>
        <Ellipse cx="25%" cy="200" rx="55%" ry="140" fill="url(#g3)" />
        <Ellipse cx="80%" cy="210" rx="50%" ry="130" fill="url(#g4)" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { position: 'absolute', top: -60, left: 0, right: 0 },
  fade: { position: 'absolute', top: 0, left: 0, right: 0, height: 520 },
  bottom: { position: 'absolute', bottom: -60, left: 0, right: 0 },
});
