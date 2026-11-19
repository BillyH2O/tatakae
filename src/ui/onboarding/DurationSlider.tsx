import Slider from '@react-native-community/slider';
import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { formatDurationCompact } from '../../i18n/en';
import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { rpgFont, space, type } from '../theme/tokens';

const minutesLabel = (minutes: number) => formatDurationCompact(minutes * 60);

/** Height of the touch strip; the gauge is drawn in its middle. */
const STRIP = 48;
const TRACK = 10;
const GEM = 26;
/** Where the app slider's own thumb centre stops at each end: the gem follows it exactly. */
const THUMB_INSET = 10;
/** A long tick every hour, a short one every half hour. */
const MAJOR_TICK_MIN = 60;
const MINOR_TICK_MIN = 30;

/**
 * A length of time picked by dragging, drawn as a game gauge: a ruler of hour ticks, a glowing
 * charge in the realm's colour and a gem riding on it, the value large above. The app's slider
 * sits invisible on top and does the dragging, the snapping on `stepMin` and the screen reader.
 */
export function DurationSlider({
  value,
  onChange,
  minMin,
  maxMin,
  stepMin,
  label,
}: {
  /** Minutes. */
  value: number;
  onChange: (minutes: number) => void;
  minMin: number;
  maxMin: number;
  stepMin: number;
  /** Names the value for screen readers ("Daily focus"…). */
  label: string;
}) {
  const { colors, palette } = useTheme();
  const [width, setWidth] = useState(0);
  const accent = palette.secondary;
  const span = Math.max(1, maxMin - minMin);
  const ratio = Math.min(1, Math.max(0, (value - minMin) / span));
  /** The gem's centre travels where the slider's thumb does. */
  const travel = Math.max(0, width - THUMB_INSET * 2);
  const gemX = THUMB_INSET + ratio * travel;
  const snap = (next: number) => onChange(Math.min(maxMin, Math.max(minMin, Math.round(next / stepMin) * stepMin)));
  const firstTick = Math.ceil(minMin / MINOR_TICK_MIN) * MINOR_TICK_MIN;
  const ticks: number[] = [];
  for (let minutes = firstTick; minutes <= maxMin; minutes += MINOR_TICK_MIN) ticks.push(minutes);

  return (
    <View style={styles.root}>
      <Text
        style={[styles.value, { color: colors.figure, textShadowColor: withAlpha(accent, 0.7) }]}
        accessibilityElementsHidden
        importantForAccessibility="no"
      >
        {minutesLabel(value)}
      </Text>
      <View style={styles.strip} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
        {width > 0 ? (
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            {/* The ruler: hour ticks above the track, half hours shorter. */}
            {ticks.map((minutes) => {
              const major = minutes % MAJOR_TICK_MIN === 0;
              const x = THUMB_INSET + ((minutes - minMin) / span) * travel;
              const lit = minutes <= value;
              return (
                <View
                  key={minutes}
                  style={[
                    styles.tick,
                    major ? styles.tickMajor : styles.tickMinor,
                    { left: x - 1, backgroundColor: lit ? withAlpha(accent, major ? 0.95 : 0.6) : withAlpha(colors.text, major ? 0.32 : 0.18) },
                  ]}
                />
              );
            })}
            <View
              style={[
                styles.track,
                { left: THUMB_INSET, right: THUMB_INSET, backgroundColor: withAlpha(colors.abyss, 0.75), borderColor: withAlpha(accent, 0.35) },
              ]}
            />
            <LinearGradient
              colors={[withAlpha(accent, 0.35), accent]}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 1, y: 0.5 }}
              style={[
                styles.charge,
                { left: THUMB_INSET, width: Math.max(0, gemX - THUMB_INSET), boxShadow: `0 0 12px ${withAlpha(accent, 0.75)}` },
              ]}
            />
            {/* The gem: a diamond with a lit core, haloed in the realm's colour. */}
            <View
              style={[
                styles.gem,
                {
                  left: gemX - GEM / 2,
                  backgroundColor: colors.abyss,
                  borderColor: accent,
                  boxShadow: `0 0 16px 2px ${withAlpha(accent, 0.8)}`,
                },
              ]}
            >
              <View style={[styles.gemCore, { backgroundColor: accent }]} />
            </View>
          </View>
        ) : null}
        <Slider
          style={styles.slider}
          minimumValue={minMin}
          maximumValue={maxMin}
          step={stepMin}
          value={value}
          onValueChange={snap}
          // The last move can be dropped on release: the final value is applied here too.
          onSlidingComplete={snap}
          minimumTrackTintColor="transparent"
          maximumTrackTintColor="transparent"
          thumbTintColor="transparent"
          accessibilityLabel={label}
          accessibilityValue={{ text: minutesLabel(value) }}
        />
      </View>
      <View style={styles.bounds} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Text style={[styles.bound, { color: colors.textMuted }]}>{minutesLabel(minMin)}</Text>
        <Text style={[styles.bound, { color: colors.textMuted }]}>{minutesLabel(maxMin)}</Text>
      </View>
    </View>
  );
}

const TRACK_TOP = (STRIP - TRACK) / 2;

const styles = StyleSheet.create({
  root: { gap: space.xs },
  value: {
    fontFamily: rpgFont.button,
    fontSize: 44,
    lineHeight: 52,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 18,
  },
  strip: { height: STRIP, justifyContent: 'center' },
  slider: { position: 'absolute', left: 0, right: 0, top: 0, height: STRIP },
  tick: { position: 'absolute', width: 2, borderRadius: 1 },
  tickMajor: { top: TRACK_TOP - 12, height: 9 },
  tickMinor: { top: TRACK_TOP - 7, height: 5 },
  track: { position: 'absolute', top: TRACK_TOP, height: TRACK, borderRadius: TRACK / 2, borderWidth: 1 },
  charge: { position: 'absolute', top: TRACK_TOP + 1, height: TRACK - 2, borderRadius: (TRACK - 2) / 2 },
  gem: {
    position: 'absolute',
    top: (STRIP - GEM) / 2,
    width: GEM,
    height: GEM,
    borderWidth: 2,
    borderRadius: 5,
    transform: [{ rotate: '45deg' }],
    alignItems: 'center',
    justifyContent: 'center',
  },
  gemCore: { width: 8, height: 8, borderRadius: 2 },
  bounds: { flexDirection: 'row', justifyContent: 'space-between' },
  bound: { ...type.caption, fontFamily: rpgFont.hudMedium },
});
