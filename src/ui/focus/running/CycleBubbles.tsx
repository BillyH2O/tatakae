import { StyleSheet, Text, View } from 'react-native';

import { en } from '../../../i18n/en';
import { withAlpha } from '../../theme/color';
import { useTheme } from '../../theme/ThemeProvider';
import { rpgFont } from '../../theme/tokens';
import { chronoGlow, chronoLine, type ChronoTone } from './ChronoParts';

const SIZE = 18;

interface Props {
  rounds: number;
  /** Rounds already done in the set. */
  done: number;
  /** Share of the round in progress (0..1), filling its bubble; null when no round is running. */
  current: number | null;
  label: string;
  tone?: ChronoTone;
}

/** One bubble per focus round of the set: full when done, filling up while it runs. */
export function CycleBubbles({ rounds, done, current, label, tone = 'focus' }: Props) {
  const { palette, colors } = useTheme();
  const line = chronoLine(palette);
  const glow = chronoGlow(palette, tone);
  return (
    <View style={styles.wrap} accessible accessibilityLabel={`${label}. ${en.focus.cycle.bubblesA11y(done, rounds)}`}>
      <View style={styles.row}>
        {Array.from({ length: rounds }, (_, index) => {
          const full = index < done;
          const running = current !== null && index === done;
          return (
            <View
              key={index}
              style={[
                styles.bubble,
                {
                  borderColor: full || running ? glow : withAlpha(line, 0.45),
                  backgroundColor: withAlpha(palette.abyss, 0.5),
                  boxShadow: full || running ? `0 0 10px ${withAlpha(glow, running ? 0.8 : 0.5)}` : undefined,
                },
              ]}
            >
              {full ? <View style={[StyleSheet.absoluteFill, { backgroundColor: glow }]} /> : null}
              {running ? (
                <View
                  style={[
                    styles.fill,
                    { height: `${Math.round(Math.min(1, Math.max(0, current)) * 100)}%`, backgroundColor: withAlpha(glow, 0.75) },
                  ]}
                />
              ) : null}
              {full ? <View style={[styles.shine, { backgroundColor: withAlpha(colors.text, 0.55) }]} /> : null}
            </View>
          );
        })}
      </View>
      <Text style={[styles.label, { color: colors.textMuted }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 6 },
  row: { flexDirection: 'row', gap: 12 },
  bubble: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    borderWidth: 1.5,
    overflow: 'hidden',
  },
  fill: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  shine: { position: 'absolute', top: 3, left: 4, width: 5, height: 4, borderRadius: 3 },
  label: { fontFamily: rpgFont.button, fontSize: 12, letterSpacing: 1.5, textTransform: 'uppercase' },
});
