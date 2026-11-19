import { Fragment } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path, Polygon } from 'react-native-svg';

import { cycleTotals, type PomodoroPlan } from '../../../domain/timer/pomodoroCycle';
import { en, formatDuration } from '../../../i18n/en';
import { withAlpha } from '../../theme/color';
import { useTheme } from '../../theme/ThemeProvider';
import { rpgFont, space } from '../../theme/tokens';
import { chronoLine } from '../running/ChronoParts';

const SEC_PER_MIN = 60;
const GEM = 16;
const STAR = 22;

function Gem({ color, core }: { color: string; core: string }) {
  const m = GEM / 2;
  return (
    <Svg width={GEM} height={GEM}>
      <Polygon points={`${m},0.5 ${GEM - 3},${m} ${m},${GEM - 0.5} 3,${m}`} fill={color} />
      <Polygon points={`${m},${m * 0.55} ${m + 2.2},${m} ${m},${m * 1.45} ${m - 2.2},${m}`} fill={core} opacity={0.85} />
    </Svg>
  );
}

function Star({ color }: { color: string }) {
  const m = STAR / 2;
  return (
    <Svg width={STAR} height={STAR}>
      <Path d={`M ${m} 0 Q ${m} ${m} ${STAR} ${m} Q ${m} ${m} ${m} ${STAR} Q ${m} ${m} 0 ${m} Q ${m} ${m} ${m} 0 Z`} fill={color} />
    </Svg>
  );
}

/**
 * The cycle as a path: a gem per focus session, a small light for each break between them, a
 * star for the long break that closes the cycle. The focus time of the whole cycle sits under it.
 */
export function CyclePreview({ plan }: { plan: PomodoroPlan }) {
  const { palette, colors: theme } = useTheme();
  const line = chronoLine(palette);
  const totals = cycleTotals(plan);
  const total = formatDuration(totals.totalMin * SEC_PER_MIN);
  const rail = { backgroundColor: withAlpha(line, 0.35) };

  return (
    <View
      style={styles.root}
      accessible
      accessibilityLabel={en.focus.setup.cyclePreviewA11y(plan.rounds, plan.focusMin, plan.shortBreakMin, plan.longBreakMin, total)}
    >
      <View style={styles.path}>
        {Array.from({ length: plan.rounds }, (_, index) => (
          <Fragment key={index}>
            <View style={{ boxShadow: `0 0 10px ${withAlpha(palette.primaryBright, 0.55)}`, borderRadius: GEM / 2 }}>
              <Gem color={palette.primaryBright} core={theme.text} />
            </View>
            <View style={[styles.rail, rail]} />
            {index < plan.rounds - 1 ? (
              <>
                <View style={[styles.pause, { backgroundColor: line }]} />
                <View style={[styles.rail, rail]} />
              </>
            ) : null}
          </Fragment>
        ))}
        <View style={{ boxShadow: `0 0 12px ${withAlpha(line, 0.6)}`, borderRadius: STAR / 2 }}>
          <Star color={line} />
        </View>
      </View>

      <View style={styles.figures}>
        <Text style={[styles.figure, { color: theme.figure }]}>{formatDuration(totals.focusMin * SEC_PER_MIN)}</Text>
        <Text style={[styles.caption, { color: theme.textMuted }]}>{en.focus.setup.cycleFocusTotal(total)}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: 'center', gap: space.sm, paddingTop: space.lg, paddingBottom: space.md, paddingHorizontal: space.md },
  path: { flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch' },
  rail: { flex: 1, height: 1, minWidth: 2 },
  pause: { width: 5, height: 5, borderRadius: 3 },
  figures: { alignItems: 'center', gap: 2 },
  figure: { fontFamily: rpgFont.button, fontSize: 24, lineHeight: 30 },
  caption: { fontFamily: rpgFont.hud, fontSize: 12, letterSpacing: 0.8, textTransform: 'uppercase' },
});
