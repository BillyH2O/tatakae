import { Image, type ImageSource } from 'expo-image';
import { Fragment } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { HOME_METRIC_ICON } from '../onboarding/onboardingIcons';
import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { border, homeStage, rpgFont, space } from '../theme/tokens';
export type MetricIcon = 'cellphone' | 'chart-bar' | 'fire' | 'monitor' | 'flame-outline' | 'quests';

export interface MetricItem {
  icon: MetricIcon;
  label: string;
  /** Used in the narrow horizontal row. */
  shortLabel?: string;
  value: string;
  a11y?: string;
  onPress?: () => void;
}

export function HomeMetricsVertical({
  items,
  iconColor,
  centered,
}: {
  items: readonly MetricItem[];
  iconColor: string;
  centered?: boolean;
}) {
  return (
    <View style={[styles.vertical, centered && styles.verticalCentered]}>
      {items.map((item) => (
        <MetricRow key={item.label} {...item} iconColor={iconColor} centered={centered} />
      ))}
    </View>
  );
}

export function HomeMetricsHorizontal({
  items,
  iconColor,
  variant = 'stack',
}: {
  items: readonly MetricItem[];
  iconColor: string;
  /** `dock`: icon + label on one line, large figure below. */
  variant?: 'stack' | 'plain' | 'dock' | 'footer';
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.horizontal}>
      {items.map((item, index) => (
        <Fragment key={item.label}>
          {variant === 'footer' && index > 0 ? (
            <View
              style={[styles.footerDivider, { backgroundColor: withAlpha(colors.text, homeStage.stats.dividerAlpha) }]}
            />
          ) : null}
          <MetricColumn {...item} iconColor={iconColor} variant={variant} />
        </Fragment>
      ))}
    </View>
  );
}

const GLYPH: Record<MetricIcon, ImageSource> = {
  cellphone: HOME_METRIC_ICON.screen,
  monitor: HOME_METRIC_ICON.screen,
  'chart-bar': HOME_METRIC_ICON.focus,
  fire: HOME_METRIC_ICON.streak,
  'flame-outline': HOME_METRIC_ICON.streak,
  quests: HOME_METRIC_ICON.quests,
};

/** Painted onboarding object for a stat; a touch larger than a line icon so its detail reads. */
function MetricGlyph({ name, size }: { name: MetricIcon; size: number; color?: string }) {
  const side = Math.round(size * 1.25);
  return <Image source={GLYPH[name]} style={{ width: side, height: side }} contentFit="contain" />;
}

function MetricRow({
  icon,
  label,
  value,
  iconColor,
  a11y,
  onPress,
  centered,
}: MetricItem & { iconColor: string; centered?: boolean }) {
  const { colors } = useTheme();
  const body = (
    <>
      <View style={styles.metricIcon}>
        <MetricGlyph name={icon} size={24} color={iconColor} />
      </View>
      <View style={styles.metricCopy}>
        <Text style={[styles.metricLabel, { color: colors.text }]} numberOfLines={1}>
          {label}
        </Text>
        <Text style={[styles.metricValue, { color: colors.text }]} numberOfLines={1}>
          {value}
        </Text>
      </View>
    </>
  );
  const accessibilityLabel = a11y ?? `${label}: ${value}`;
  if (!onPress) {
    return (
      <View style={[styles.metric, centered && styles.metricCentered]} accessible accessibilityLabel={accessibilityLabel}>
        {body}
      </View>
    );
  }
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.metric, centered && styles.metricCentered, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
    >
      {body}
    </Pressable>
  );
}

function MetricColumn({
  icon,
  label,
  shortLabel,
  value,
  iconColor,
  a11y,
  onPress,
  variant = 'stack',
}: MetricItem & { iconColor: string; variant?: 'stack' | 'plain' | 'dock' | 'footer' }) {
  const { colors } = useTheme();
  const caption = shortLabel ?? label;
  const content =
    variant === 'footer' ? (
      <View style={styles.footerCol}>
        <View style={styles.footerHead}>
          <MetricGlyph name={icon} size={homeStage.stats.icon} color={iconColor} />
          <Text style={[styles.footerLabel, { color: colors.textMuted }]} numberOfLines={1}>
            {caption}
          </Text>
        </View>
        <Text style={[styles.footerValue, { color: colors.text }]} numberOfLines={1}>
          {value}
        </Text>
      </View>
    ) : variant === 'dock' ? (
      <View style={styles.dockCol}>
        <View style={styles.dockHead}>
          <MetricGlyph name={icon} size={16} color={iconColor} />
          <Text style={[styles.dockLabel, { color: colors.textMuted }]} numberOfLines={1}>
            {caption}
          </Text>
        </View>
        <Text style={[styles.dockValue, { color: colors.text }]} numberOfLines={1}>
          {value}
        </Text>
      </View>
    ) : (
      <View style={styles.column}>
        {variant === 'plain' ? null : <MetricGlyph name={icon} size={22} color={iconColor} />}
        <Text
          style={[
            styles.columnLabel,
            variant === 'plain' && styles.columnLabelPlain,
            { color: variant === 'plain' ? colors.textMuted : colors.text },
          ]}
          numberOfLines={1}
        >
          {caption}
        </Text>
        <Text
          style={[styles.columnValue, variant === 'plain' && styles.columnValuePlain, { color: colors.text }]}
          numberOfLines={1}
        >
          {value}
        </Text>
      </View>
    );
  const accessibilityLabel = a11y ?? `${label}: ${value}`;
  if (!onPress) {
    return (
      <View style={styles.columnCell} accessible accessibilityLabel={accessibilityLabel}>
        {content}
      </View>
    );
  }
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.columnCell, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  vertical: { gap: 12 },
  verticalCentered: { alignItems: 'center' },
  metricCentered: { alignSelf: 'center' },
  horizontal: { flexDirection: 'row', alignItems: 'stretch' },
  columnWrap: { flex: 1, flexDirection: 'row', minWidth: 0 },
  columnDivider: { width: 1, marginVertical: 2, opacity: 0.6 },
  metric: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  metricIcon: { width: 26, alignItems: 'center' },
  metricCopy: { flex: 1, minWidth: 0 },
  metricLabel: {
    fontSize: homeStage.stats.labelSize,
    lineHeight: homeStage.stats.labelLine,
    fontFamily: rpgFont.hud,
    fontWeight: homeStage.stats.labelWeight,
  },
  metricValue: {
    fontSize: homeStage.stats.valueSize,
    lineHeight: homeStage.stats.valueLine,
    fontFamily: rpgFont.hud,
    fontWeight: homeStage.stats.valueWeight,
  },
  columnCell: { flex: 1, minWidth: 0 },
  column: { alignItems: 'center', gap: 4 },
  columnLabel: { fontSize: 11, lineHeight: 13, fontFamily: rpgFont.hud, textAlign: 'center' },
  columnValue: { fontSize: 14, lineHeight: 16, fontFamily: rpgFont.hud, fontWeight: '400', textAlign: 'center' },
  columnLabelPlain: { fontSize: 12, lineHeight: 15 },
  columnValuePlain: { fontSize: 22, lineHeight: 26 },
  dockCol: { flexGrow: 1, alignItems: 'center', gap: 2 },
  dockHead: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  dockLabel: { fontSize: 11, lineHeight: 14, fontFamily: rpgFont.hud },
  dockValue: { fontSize: 20, lineHeight: 24, fontFamily: rpgFont.hud, fontWeight: '400' },
  /** `flexGrow`, not `flex: 1`: on native a zero basis in an auto-height cell collapses the column. */
  footerCol: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: homeStage.stats.padY,
    paddingHorizontal: space.xs,
  },
  footerHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    maxWidth: '100%',
  },
  footerDivider: { width: border.hairline, alignSelf: 'stretch', marginVertical: space.sm },
  footerLabel: {
    fontSize: homeStage.stats.labelSize,
    lineHeight: homeStage.stats.labelLine,
    fontFamily: rpgFont.hud,
    fontWeight: homeStage.stats.labelWeight,
  },
  footerValue: {
    fontSize: homeStage.stats.valueSize,
    lineHeight: homeStage.stats.valueLine,
    fontFamily: rpgFont.hud,
    fontWeight: homeStage.stats.valueWeight,
  },
  pressed: { opacity: 0.86 },
});
