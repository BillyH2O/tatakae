import { type ReactNode, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { en } from "../../i18n/en";
import { ActionDock } from "../components/ActionDock";
import { AttentionMotion, type AttentionMotionKind } from "../components/AttentionMotion";
import { Button, type ButtonFinish } from "../components/Button";
import { Chip } from "../components/Chip";
import { ContinueButton, PalettePillButton } from "../components/continueButton";
import { HeaderChip } from "../components/FeatureScreenHeader";
import { FilterChips } from "../components/FilterChips";
import { HolographicGameButton } from "../components/HolographicGameButton";
import { HOLO_SCHEMES, type HoloScheme } from "../components/holoSchemes";
import { RoundIconButton } from "../components/RoundIconButton";
import { SegmentedControl } from "../components/SegmentedControl";
import { useTheme } from "../theme/ThemeProvider";
import { playgroundUi, questUi, rpgFont, space } from "../theme/tokens";
import { usePlaygroundFrost } from "./PlaygroundFrost";
import { PlaygroundGrid, type PlaygroundLayout } from "./PlaygroundGrid";

type Range = "week" | "month";

const HOME_MOTIONS: readonly AttentionMotionKind[] = ["breathe", "float", "heartbeat", "shimmer", "aura", "nudge"];

/** Light effects on the home button, each on the color scheme it suits best. */
const HOME_LIGHTS: readonly { label: string; scheme: HoloScheme; motion: AttentionMotionKind; edge?: boolean }[] = [
  { label: "edge light", scheme: "jade", motion: "none", edge: true },
  { label: "glint", scheme: "gilded", motion: "glint" },
  { label: "scan", scheme: "deep", motion: "scan" },
  { label: "sparkles", scheme: "core", motion: "sparkles" },
  { label: "flare", scheme: "jade", motion: "flare" },
  { label: "shimmer", scheme: "aurora", motion: "shimmer" },
  { label: "edge + glint", scheme: "gilded", motion: "glint", edge: true },
  { label: "edge + aura", scheme: "deep", motion: "aura", edge: true },
];

const BUTTON_FINISHES: readonly ButtonFinish[] = [
  "flat",
  "gem",
  "bevel",
  "rune",
  "neon",
  "glass",
  "tonal",
  "duo",
  "notched",
];
type Usage = "used" | "unused";
type UsageFilter = "all" | Usage;

/**
 * Button lab: every button component with its variants, all tappable. Sections are tagged with
 * whether a screen of the app uses them, so unused variants stay testable without cluttering.
 * Shown in the Playground; on a wide screen the sections wrap into columns.
 */
export function ButtonLab({ place }: { place: PlaygroundLayout }) {
  const { colors } = useTheme();
  const copy = en.buttonGallery;
  const [last, setLast] = useState("—");
  const [usage, setUsage] = useState<UsageFilter>("used");
  const [toggle, setToggle] = useState(true);
  const [compact, setCompact] = useState("a");
  const [range, setRange] = useState<Range>("week");
  const [filter, setFilter] = useState("all");
  const press = (name: string) => () => setLast(name);
  const shows = (tag: Usage) => usage === "all" || usage === tag;
  const frost = usePlaygroundFrost();

  return place(
    <>
      <Text style={[styles.body, styles.intro, { color: colors.textMuted }]}>{copy.intro}</Text>
      <FilterChips<UsageFilter>
        accessibilityLabel={copy.filterLabel}
        options={[
          { value: "used", label: copy.filter.used, icon: "check-circle-outline" },
          { value: "unused", label: copy.filter.unused, icon: "flask-outline" },
          { value: "all", label: copy.filter.all },
        ]}
        value={usage}
        onChange={setUsage}
      />
      <Text style={[styles.body, { color: colors.text }]}>{copy.pressed(last)}</Text>

    </>,
    <View style={styles.content}>
      {shows("used") ? (
        <PlaygroundGrid>
          <Section name="Button">
            <Button label="Primary" frost={frost} onPress={press("Button primary")} />
            <Button label="Primary + icon" icon="play" frost={frost} onPress={press("Button primary icon")} />
            <Button label="Large" large frost={frost} onPress={press("Button large")} />
            <Button label="Ghost" variant="ghost" frost={frost} onPress={press("Button ghost")} />
            <Button label="Danger" variant="danger" icon="delete-outline" frost={frost} onPress={press("Button danger")} />
            <Button label="Saving…" loading frost={frost} onPress={press("Button loading")} />
            <Button label="Deleting…" variant="danger" loading frost={frost} onPress={press("Button danger loading")} />
            <Button label="Disabled" disabled frost={frost} onPress={press("Button disabled")} />
            <Button label="Ghost disabled" variant="ghost" disabled frost={frost} onPress={press("Button ghost disabled")} />
          </Section>

          <Section name="HolographicGameButton">
            <AttentionMotion kind="glint">
              <HolographicGameButton
                label="Home start"
                fullWidth
                tone="active"
                scheme="gilded"
                edgeLight
                onPress={press("Holo home start")}
              />
            </AttentionMotion>
            <HolographicGameButton label="Background" fullWidth onPress={press("Holo background")} />
            <HolographicGameButton label="Active" fullWidth tone="active" onPress={press("Holo active")} />
            <HolographicGameButton label="Danger" fullWidth tone="danger" onPress={press("Holo danger")} />
            <HolographicGameButton label="Disabled" fullWidth disabled onPress={press("Holo disabled")} />
          </Section>

          <Section name="ActionDock">
            <ActionDock label="Start" onPress={press("ActionDock")} />
          </Section>

          <Section name="RoundIconButton">
            <View style={styles.row}>
              <RoundIconButton icon="music-note" label="Default" onPress={press("Round default")} />
              <RoundIconButton icon="pause" label="Large" size="large" onPress={press("Round large")} />
              <RoundIconButton icon="volume-off" label="Disabled" disabled onPress={press("Round disabled")} />
            </View>
          </Section>

          <Section name="HeaderChip">
            <View style={styles.row}>
              <HeaderChip icon="plus" label="Add" onPress={press("HeaderChip add")} accessibilityLabel="Add" />
              <HeaderChip
                icon="check"
                label="Save"
                effect="confirm"
                onPress={press("HeaderChip confirm")}
                accessibilityLabel="Save"
              />
              <HeaderChip
                icon="close"
                label="Cancel"
                effect="cancel"
                onPress={press("HeaderChip cancel")}
                accessibilityLabel="Cancel"
              />
              <HeaderChip icon="check" effect="confirm" onPress={press("HeaderChip confirm")} accessibilityLabel="Confirm" />
              <HeaderChip icon="close" effect="cancel" onPress={press("HeaderChip cancel")} accessibilityLabel="Cancel" />
              <HeaderChip icon="pencil" disabled onPress={press("HeaderChip disabled")} accessibilityLabel="Disabled" />
            </View>
          </Section>

          <Section name="Chip">
            <View style={styles.row}>
              <Chip label="Toggle" frost={frost} selected={toggle} onPress={() => setToggle((v) => !v)} />
              <Chip label="With icon" icon="star" frost={frost} selected={toggle} onPress={() => setToggle((v) => !v)} />
            </View>
            <View style={styles.row}>
              <Chip label="Compact A" size="compact" frost={frost} selected={compact === "a"} onPress={() => setCompact("a")} />
              <Chip label="Compact B" size="compact" frost={frost} selected={compact === "b"} onPress={() => setCompact("b")} />
            </View>
          </Section>

          <Section name="FilterChips">
            <FilterChips
              options={[
                { value: "all", label: "All" },
                { value: "habits", label: "Habits", icon: "repeat" },
                { value: "tasks", label: "Tasks", icon: "checkbox-marked-outline" },
              ]}
              value={filter}
              onChange={setFilter}
              frost={frost}
            />
          </Section>

          <Section name="SegmentedControl">
            <SegmentedControl<Range>
              options={[
                { value: "week", label: "Week" },
                { value: "month", label: "Month" },
              ]}
              value={range}
              onChange={setRange}
            />
            <SegmentedControl<Range>
              solid
              options={[
                { value: "week", label: "Week", icon: "calendar-week" },
                { value: "month", label: "Month", icon: "calendar-month" },
              ]}
              value={range}
              onChange={setRange}
            />
            <View style={styles.row}>
              <SegmentedControl<Range>
                compact
                options={[
                  { value: "week", label: "Week", icon: "calendar-week" },
                  { value: "month", label: "Month", icon: "calendar-month" },
                ]}
                value={range}
                onChange={setRange}
              />
            </View>
          </Section>
        </PlaygroundGrid>
      ) : null}

      {shows("unused") ? (
        <PlaygroundGrid>
          <Section name="Button · finishes" unused>
            {BUTTON_FINISHES.map((finish) => (
              <Button
                key={finish}
                label={finish}
                finish={finish}
                icon="play"
                onPress={press(`Button ${finish}`)}
              />
            ))}
            <Button label="gem large" finish="gem" large onPress={press("Button gem large")} />
          </Section>

          <Section name="HolographicGameButton · vivid / pulse" unused>
            <HolographicGameButton label="Vivid" fullWidth tone="active" finish="vivid" onPress={press("Holo vivid")} />
            <HolographicGameButton label="Pulse" fullWidth tone="active" finish="pulse" onPress={press("Holo pulse")} />
            <HolographicGameButton label="Vivid" fullWidth finish="vivid" onPress={press("Holo vivid background")} />
            <HolographicGameButton label="Vivid danger" fullWidth tone="danger" finish="vivid" onPress={press("Holo vivid danger")} />
          </Section>

          <Section name="ActionDock · pulse" unused>
            <ActionDock label="Start" finish="pulse" onPress={press("ActionDock pulse")} />
          </Section>

          <Section name="ContinueButton" unused>
            <ContinueButton label="Continue" onPress={press("ContinueButton")} />
          </Section>

          <Section name="PalettePillButton" unused>
            <PalettePillButton label="Continue" onPress={press("Pill secondary")} />
            <PalettePillButton label="Continue" large onPress={press("Pill secondary large")} />
            <PalettePillButton label="Continue" accent="primary" onPress={press("Pill primary")} />
            <PalettePillButton label="Continue" disabled onPress={press("Pill disabled")} />
            <PalettePillButton label="Tint fill" fill="tint" onPress={press("Pill tint")} />
            <PalettePillButton label="Tint fill" fill="tint" accent="primary" onPress={press("Pill tint primary")} />
            <PalettePillButton label="Solid fill" fill="solid" onPress={press("Pill solid")} />
            <PalettePillButton label="Solid fill" fill="solid" accent="primary" onPress={press("Pill solid primary")} />
          </Section>

          <Section name="Home button · idle motion" unused>
            {HOME_MOTIONS.map((motion) => (
              <AttentionMotion key={motion} kind={motion}>
                <HolographicGameButton label={motion} fullWidth tone="active" onPress={press(`Home ${motion}`)} />
              </AttentionMotion>
            ))}
            <AttentionMotion kind="shimmer" inset={12}>
              <PalettePillButton label="shimmer on pill" fill="tint" onPress={press("Pill shimmer")} />
            </AttentionMotion>
          </Section>

          <Section name="Home button · colors" unused>
            {HOLO_SCHEMES.map((scheme) => (
              <HolographicGameButton
                key={scheme}
                label={scheme}
                fullWidth
                tone="active"
                scheme={scheme}
                onPress={press(`Home scheme ${scheme}`)}
              />
            ))}
          </Section>

          <Section name="Home button · light effects" unused>
            {HOME_LIGHTS.map((light) => (
              <AttentionMotion key={light.label} kind={light.motion}>
                <HolographicGameButton
                  label={light.label}
                  fullWidth
                  tone="active"
                  scheme={light.scheme}
                  edgeLight={light.edge}
                  onPress={press(`Home ${light.label}`)}
                />
              </AttentionMotion>
            ))}
          </Section>

          <Section name="HolographicGameButton · wide / play icon" unused>
            <HolographicGameButton label="Home" variant="home" showPlayIcon onPress={press("Holo play icon")} />
            <HolographicGameButton label="Wide" variant="wide" fullWidth onPress={press("Holo wide")} />
          </Section>

          <Section name="Chip · icon only" unused>
            <View style={styles.row}>
              <Chip label="Favourite" icon="heart" iconOnly selected={toggle} onPress={() => setToggle((v) => !v)} />
              <Chip label="Star" icon="star" iconOnly size="compact" selected={!toggle} onPress={() => setToggle((v) => !v)} />
            </View>
          </Section>

          <Section name="SegmentedControl · quiet / icon only" unused>
            <SegmentedControl<Range>
              quiet
              options={[
                { value: "week", label: "Week" },
                { value: "month", label: "Month" },
              ]}
              value={range}
              onChange={setRange}
            />
            <View style={styles.row}>
              <SegmentedControl<Range>
                compact
                iconOnly
                options={[
                  { value: "week", label: "Week", icon: "calendar-week" },
                  { value: "month", label: "Month", icon: "calendar-month" },
                ]}
                value={range}
                onChange={setRange}
              />
            </View>
          </Section>
        </PlaygroundGrid>
      ) : null}
    </View>
  );
}

function Section({ name, unused, children }: { name: string; unused?: boolean; children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={styles.section}>
      <View style={styles.titleRow}>
        <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">
          {name}
        </Text>
        {unused ? (
          <Text style={[styles.tag, { color: colors.textMuted, borderColor: colors.border }]}>
            {en.buttonGallery.unusedTag}
          </Text>
        ) : null}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: space.lg },
  intro: { maxWidth: playgroundUi.menuMaxWidth },
  body: { fontFamily: rpgFont.hud, fontSize: questUi.font.rowMeta + 1, lineHeight: 18 },
  section: { gap: space.sm },
  titleRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: space.sm },
  title: { fontFamily: rpgFont.display, fontSize: questUi.font.section },
  tag: {
    fontFamily: rpgFont.hud,
    fontSize: questUi.font.rowMeta,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: space.sm,
    paddingVertical: 1,
  },
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: space.sm },
});
