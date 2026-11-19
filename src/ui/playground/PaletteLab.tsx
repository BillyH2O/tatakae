import { createElement, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { en } from '../../i18n/en';
import { AppTextInput } from '../components/AppTextInput';
import { HolographicGameButton } from '../components/HolographicGameButton';
import { isHexColor, PALETTE_KEYS, paletteCode, type PaletteKey } from '../theme/adminPalette';
import { contrastRatio, parseHex } from '../theme/contrast';
import { PALETTES, THEME_IDS, type ThemeId } from '../theme/palettes';
import { useTheme } from '../theme/ThemeProvider';
import { playgroundUi, questUi, radius, rpgFont, space } from '../theme/tokens';
import { ChoiceRow } from './ChoiceRow';
import type { PlaygroundLayout } from './PlaygroundGrid';

/** Danger falls back to this red when a palette has none (same as the contrast test). */
const DEFAULT_DANGER = '#FF7A7A';

type AdminMode = 'off' | 'on';

/**
 * Admin palette editor: every color of the active theme, editable live across the app. Edits sit
 * on top of the shipped palette, per theme, and are saved on this device only. "Copy as code"
 * gives the `palettes.ts` entry to ship once a look is settled.
 */
export function PaletteLab({ place }: { place: PlaygroundLayout }) {
  const { colors, palette, themeId, setThemeId, admin } = useTheme();
  const copy = en.paletteLab;
  const names = en.profile.themes;
  const edits = admin.state.overrides[themeId] ?? {};
  const editedCount = Object.keys(edits).length;
  const [showCode, setShowCode] = useState(false);

  const setColor = (key: PaletteKey, value: string | null) => {
    admin.setColor(themeId, key, value);
    if (value !== null && !admin.state.enabled) admin.setEnabled(true);
  };

  const filters = (
    <View style={styles.menu}>
      <Text style={[styles.body, { color: colors.textMuted }]}>{copy.intro}</Text>
      <ChoiceRow<AdminMode>
        label={copy.mode}
        options={[
          { value: 'off', label: copy.off },
          { value: 'on', label: copy.on },
        ]}
        value={admin.state.enabled ? 'on' : 'off'}
        onChange={(next) => admin.setEnabled(next === 'on')}
      />
      <ChoiceRow<ThemeId>
        label={copy.theme}
        options={THEME_IDS.map((id) => ({
          value: id,
          label: admin.state.overrides[id] ? `${names[id]} •` : names[id],
        }))}
        value={themeId}
        onChange={setThemeId}
      />
      <Text style={[styles.body, { color: colors.textFaint }]}>{copy.edited(editedCount)}</Text>
      <View style={styles.actions}>
        <HolographicGameButton
          label={copy.reset}
          onPress={() => admin.resetTheme(themeId)}
          fullWidth
          tone={editedCount > 0 ? 'danger' : 'background'}
          scheme="deep"
        />
        <HolographicGameButton
          label={showCode ? copy.hideCode : copy.showCode}
          onPress={() => setShowCode((prev) => !prev)}
          fullWidth
          scheme="deep"
        />
      </View>
      {showCode ? (
        <Text
          selectable
          style={[styles.code, { color: colors.text, backgroundColor: colors.abyss, borderColor: colors.border }]}
        >
          {paletteCode(palette)}
        </Text>
      ) : null}
    </View>
  );

  const samples = (
    <View style={styles.samples}>
      <Preview />
      <Contrast />
      <View style={[styles.list, { borderColor: colors.border, backgroundColor: colors.night }]}>
        {PALETTE_KEYS.map((key, index) => (
          <ColorRow
            key={`${themeId}-${key}`}
            field={key}
            value={palette[key] ?? DEFAULT_DANGER}
            shipped={PALETTES[themeId][key] ?? DEFAULT_DANGER}
            edited={edits[key] !== undefined}
            separated={index > 0}
            onChange={(value) => setColor(key, value)}
            onReset={() => setColor(key, null)}
          />
        ))}
      </View>
    </View>
  );

  return place(filters, samples);
}

/** One palette field: swatch (a color picker on the web), hex field, and a way back to the shipped color. */
function ColorRow({
  field,
  value,
  shipped,
  edited,
  separated,
  onChange,
  onReset,
}: {
  field: PaletteKey;
  value: string;
  shipped: string;
  edited: boolean;
  separated: boolean;
  onChange: (value: string) => void;
  onReset: () => void;
}) {
  const { colors } = useTheme();
  const copy = en.paletteLab;
  const [draft, setDraft] = useState(value);
  // The color changed elsewhere (picker, reset, theme switch): show it in the field.
  const [seen, setSeen] = useState(value);
  if (seen !== value) {
    setSeen(value);
    setDraft(value);
  }

  const commit = (text: string) => {
    const next = text.startsWith('#') ? text : `#${text}`;
    setDraft(next);
    if (isHexColor(next)) onChange(next.toUpperCase());
  };

  return (
    <View style={[styles.row, separated && { borderTopColor: colors.border, borderTopWidth: StyleSheet.hairlineWidth }]}>
      <View style={[styles.swatch, { backgroundColor: value, borderColor: colors.borderStrong }]}>
        {Platform.OS === 'web'
          ? createElement('input', {
              type: 'color',
              value: value.toLowerCase(),
              onChange: (event: { target: { value: string } }) => onChange(event.target.value.toUpperCase()),
              'aria-label': copy.fields[field],
              style: { opacity: 0, width: '100%', height: '100%', cursor: 'pointer', border: 'none', padding: 0 },
            })
          : null}
      </View>
      <View style={styles.rowText}>
        <Text style={[styles.rowLabel, { color: colors.text }]}>{copy.fields[field]}</Text>
        <Text style={[styles.rowHint, { color: colors.textFaint }]} numberOfLines={1}>
          {edited ? copy.shipped(shipped) : copy.roles[field]}
        </Text>
      </View>
      <AppTextInput
        value={draft}
        onChangeText={commit}
        autoCapitalize="characters"
        autoCorrect={false}
        maxLength={7}
        accessibilityLabel={copy.fields[field]}
        style={[
          styles.hex,
          {
            color: colors.text,
            borderColor: isHexColor(draft) ? colors.border : colors.danger,
            backgroundColor: colors.abyss,
          },
        ]}
      />
      <Pressable
        onPress={onReset}
        disabled={!edited}
        accessibilityRole="button"
        accessibilityLabel={copy.resetField(copy.fields[field])}
        style={[styles.undo, { opacity: edited ? 1 : 0.25 }]}
      >
        <Text style={[styles.undoText, { color: colors.textMuted }]}>↺</Text>
      </Pressable>
    </View>
  );
}

/** A few surfaces painted straight from the palette, so each edit shows at once. */
function Preview() {
  const { palette } = useTheme();
  const copy = en.paletteLab.preview;
  return (
    <View style={[styles.preview, { backgroundColor: palette.bg, borderColor: palette.border }]}>
      <View style={[styles.card, { backgroundColor: palette.night, borderColor: palette.border }]}>
        <Text style={[styles.figure, { color: palette.figure }]}>42 min</Text>
        <Text style={[styles.cardText, { color: palette.text }]}>{copy.title}</Text>
        <Text style={[styles.cardText, { color: palette.textMuted }]}>{copy.muted}</Text>
        <Text style={[styles.cardText, { color: palette.textFaint }]}>{copy.faint}</Text>
        <View style={styles.chips}>
          <View style={[styles.chip, { backgroundColor: palette.selected, borderColor: palette.primary }]}>
            <Text style={[styles.chipText, { color: palette.primaryBright }]}>{copy.selected}</Text>
          </View>
          <View style={[styles.chip, { borderColor: palette.border }]}>
            <Text style={[styles.chipText, { color: palette.textMuted }]}>{copy.idle}</Text>
          </View>
          <Text style={[styles.chipText, { color: palette.crystal }]}>◆ 120</Text>
          <Text style={[styles.chipText, { color: palette.detail }]}>✦ XP</Text>
        </View>
        <View style={[styles.bar, { backgroundColor: palette.nightRaised }]}>
          <View style={[styles.barFill, { backgroundColor: palette.primary }]} />
        </View>
      </View>
      <View style={styles.buttons}>
        <View style={[styles.button, { backgroundColor: palette.secondary }]}>
          <Text style={[styles.buttonText, { color: palette.bg }]}>{copy.action}</Text>
        </View>
        <View style={[styles.button, { backgroundColor: palette.primary }]}>
          <Text style={[styles.buttonText, { color: palette.bg }]}>{copy.primary}</Text>
        </View>
        <View style={[styles.button, { borderWidth: 1, borderColor: palette.danger ?? DEFAULT_DANGER }]}>
          <Text style={[styles.buttonText, { color: palette.danger ?? DEFAULT_DANGER }]}>{copy.danger}</Text>
        </View>
      </View>
    </View>
  );
}

/** The same pairs the palette test checks, so a look that fails AA shows before it ships. */
function Contrast() {
  const { colors, palette } = useTheme();
  const copy = en.paletteLab.contrast;
  const danger = palette.danger ?? DEFAULT_DANGER;
  const checks: { label: string; ratio: number; min: number }[] = [
    { label: copy.text, ratio: ratio(palette.text, palette.night), min: 4.5 },
    { label: copy.muted, ratio: ratio(palette.textMuted, palette.night), min: 4.5 },
    { label: copy.onSelected, ratio: ratio(palette.text, palette.selected), min: 4.5 },
    { label: copy.onAction, ratio: ratio(palette.bg, palette.secondary), min: 4.5 },
    { label: copy.action, ratio: ratio(palette.secondary, palette.night), min: 3 },
    { label: copy.selection, ratio: ratio(palette.primaryBright, palette.selected), min: 3 },
    { label: copy.danger, ratio: ratio(danger, palette.night), min: 3 },
  ];
  return (
    <View style={[styles.list, { borderColor: colors.border, backgroundColor: colors.night }]}>
      <Text style={[styles.rowLabel, styles.contrastTitle, { color: colors.text }]}>{copy.title}</Text>
      {checks.map((check) => {
        const pass = check.ratio >= check.min;
        return (
          <View key={check.label} style={styles.contrastRow}>
            <Text style={[styles.rowHint, styles.contrastLabel, { color: colors.textMuted }]}>{check.label}</Text>
            <Text style={[styles.rowHint, { color: pass ? colors.textMuted : colors.danger }]}>
              {`${check.ratio.toFixed(1)} / ${check.min}  ${pass ? '✓' : '✗'}`}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

function ratio(a: string, b: string): number {
  return contrastRatio(parseHex(a), parseHex(b));
}

const styles = StyleSheet.create({
  menu: { gap: space.md, maxWidth: playgroundUi.menuMaxWidth },
  body: { fontFamily: rpgFont.hud, fontSize: questUi.font.rowMeta + 1, lineHeight: 18 },
  actions: { gap: space.sm },
  code: {
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    fontSize: 11,
    lineHeight: 16,
    padding: space.sm,
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
  },
  samples: { gap: space.md, maxWidth: playgroundUi.menuMaxWidth },
  list: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.sm, paddingVertical: 8 },
  swatch: { width: 32, height: 32, borderRadius: 8, borderWidth: 1, overflow: 'hidden' },
  rowText: { flex: 1, minWidth: 0 },
  rowLabel: { fontFamily: rpgFont.hud, fontSize: 13 },
  rowHint: { fontFamily: rpgFont.hud, fontSize: 11, lineHeight: 15 },
  hex: {
    width: 86,
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: 8,
    paddingVertical: 6,
    fontSize: 13,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  undo: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  undoText: { fontSize: 18 },
  preview: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, padding: space.md, gap: space.md },
  card: { borderWidth: 1, borderRadius: 12, padding: space.md, gap: 4 },
  figure: { fontFamily: rpgFont.display, fontSize: 28 },
  cardText: { fontFamily: rpgFont.hud, fontSize: 13 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm, marginTop: space.sm },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  chipText: { fontFamily: rpgFont.hud, fontSize: 12 },
  bar: { height: 6, borderRadius: 3, marginTop: space.sm, overflow: 'hidden' },
  barFill: { width: '62%', height: '100%' },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  button: { borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  buttonText: { fontFamily: rpgFont.hud, fontSize: 13 },
  contrastTitle: { paddingHorizontal: space.sm, paddingTop: space.sm },
  contrastRow: { flexDirection: 'row', paddingHorizontal: space.sm, paddingVertical: 3 },
  contrastLabel: { flex: 1 },
});
