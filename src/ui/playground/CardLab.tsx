import { type ReactNode, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { en } from "../../i18n/en";
import { Chip } from "../components/Chip";
import {
  QuestCard,
  type QuestCardColorMode,
  type QuestGlowEffect,
  type QuestIconEffect,
  type QuestIconTone,
} from "../components/QuestCard";
import {
  QUEST_GLOW_EFFECT_ICONS,
  QUEST_GLOW_EFFECTS,
} from "../components/QuestCardGlow";
import { QUEST_ICON_EFFECTS } from "../components/QuestIconGlyph";
import { SegmentedControl } from "../components/SegmentedControl";
import { useTheme } from "../theme/ThemeProvider";
import { playgroundUi, questCard, questUi, rpgFont, space } from "../theme/tokens";
import { usePlaygroundFrost } from "./PlaygroundFrost";
import { PlaygroundGrid, type PlaygroundLayout } from "./PlaygroundGrid";

/** Sample habit colors to try the glow with; gold first, like the reference mockup. */
const HABIT_COLORS = [
  "#E8B84A",
  "#7C6CFF",
  "#4CC38A",
  "#3FA7FF",
  "#FF5C6C",
  "#FF7AC6",
] as const;
const SAMPLE_ICON = "book-open-page-variant";
const SWATCH = 28;

type GalleryView = "all" | "menu";

/** Sample rows per effect. `tone` pins the icon color; otherwise the menu's icon color applies. */
const COLOR_MODES: {
  key: string;
  mode: QuestCardColorMode;
  label: string;
  tone?: QuestIconTone;
}[] = [
  { key: "full", mode: "full", label: en.cardGallery.fullColor },
  {
    key: "fullWhite",
    mode: "full",
    label: en.cardGallery.fullColorWhiteIcon,
    tone: "white",
  },
  { key: "icon", mode: "icon", label: en.cardGallery.iconOnly },
];

interface SampleStyle {
  color: string;
  iconEffect: QuestIconEffect;
  iconTone: QuestIconTone;
}

/**
 * Quest card glow lab. `All` lists every card animation at once; `Menu` shows the one picked.
 * Habit color, icon color and icon animation apply to every sample in both views.
 */
export function CardLab({ place }: { place: PlaygroundLayout }) {
  const { colors } = useTheme();
  const copy = en.cardGallery;
  const [view, setView] = useState<GalleryView>("all");
  const [picked, setPicked] = useState<QuestGlowEffect>("orbit");
  const [habitColor, setHabitColor] = useState<string>(HABIT_COLORS[0]);
  const [iconTone, setIconTone] = useState<QuestIconTone>("habit");
  const [iconEffect, setIconEffect] = useState<QuestIconEffect>("none");
  const sample: SampleStyle = { color: habitColor, iconEffect, iconTone };
  const shown = view === "all" ? QUEST_GLOW_EFFECTS : [picked];

  return place(
    <>
      <Text style={[styles.body, { color: colors.textMuted }]}>
        {copy.intro}
      </Text>

      <SegmentedControl<GalleryView>
        options={[
          { value: "all", label: copy.views.all, icon: "view-list" },
          { value: "menu", label: copy.views.menu, icon: "menu" },
        ]}
        value={view}
        onChange={setView}
        accessibilityLabel={copy.views.a11y}
      />

      <View style={styles.menu}>
        {view === "menu" ? (
          <MenuRow label={copy.menu.cardEffect}>
            {QUEST_GLOW_EFFECTS.map((effect) => (
              <Chip
                key={effect}
                size="compact"
                icon={QUEST_GLOW_EFFECT_ICONS[effect]}
                label={copy.effects[effect].title}
                selected={picked === effect}
                onPress={() => setPicked(effect)}
              />
            ))}
          </MenuRow>
        ) : null}
        <MenuRow label={copy.menu.habitColor}>
          {HABIT_COLORS.map((swatch) => (
            <Pressable
              key={swatch}
              onPress={() => setHabitColor(swatch)}
              accessibilityRole="radio"
              aria-checked={habitColor === swatch}
              accessibilityLabel={copy.menu.swatchA11y(swatch)}
              hitSlop={6}
              style={[
                styles.swatch,
                {
                  backgroundColor: swatch,
                  borderColor:
                    habitColor === swatch ? colors.text : "transparent",
                },
              ]}
            />
          ))}
        </MenuRow>
        <MenuRow label={copy.menu.iconColor}>
          {(["habit", "white"] as const).map((tone) => (
            <Chip
              key={tone}
              size="compact"
              label={copy.iconTones[tone]}
              selected={iconTone === tone}
              onPress={() => setIconTone(tone)}
            />
          ))}
        </MenuRow>
        <MenuRow label={copy.menu.iconEffect}>
          {QUEST_ICON_EFFECTS.map((effect) => (
            <Chip
              key={effect}
              size="compact"
              label={copy.iconEffects[effect]}
              selected={iconEffect === effect}
              onPress={() => setIconEffect(effect)}
            />
          ))}
        </MenuRow>
      </View>

    </>,
    <View style={styles.content}>
      <PlaygroundGrid>
      {shown.map((effect) => (
        <View key={effect} style={styles.effect}>
          <Text
            style={[styles.effectTitle, { color: colors.text }]}
            accessibilityRole="header"
          >
            {copy.effects[effect].title}
          </Text>
          <Text style={[styles.body, { color: colors.textMuted }]}>
            {copy.effects[effect].body}
          </Text>
          {COLOR_MODES.map(({ key, mode, label, tone }) => {
            const rowSample = tone ? { ...sample, iconTone: tone } : sample;
            return (
              <View key={key} style={styles.group}>
                <Text style={[styles.groupLabel, { color: colors.textMuted }]}>
                  {label}
                </Text>
                <SampleCard
                  effect={effect}
                  colorMode={mode}
                  sample={rowSample}
                  initiallyDone={false}
                />
                <SampleCard
                  effect={effect}
                  colorMode={mode}
                  sample={rowSample}
                  initiallyDone
                />
              </View>
            );
          })}
        </View>
      ))}
      </PlaygroundGrid>
    </View>
  );
}

/** Labelled row of choices in the menu. */
function MenuRow({ label, children }: { label: string; children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={styles.menuRow}>
      <Text style={[styles.groupLabel, { color: colors.textMuted }]}>
        {label}
      </Text>
      <View style={styles.choices}>{children}</View>
    </View>
  );
}

/** One sample card; its check flips it so the transition can be watched. */
function SampleCard({
  effect,
  colorMode,
  sample,
  initiallyDone,
}: {
  effect: QuestGlowEffect;
  colorMode: QuestCardColorMode;
  sample: SampleStyle;
  initiallyDone: boolean;
}) {
  const [done, setDone] = useState(initiallyDone);
  const frost = usePlaygroundFrost();
  const copy = en.cardGallery;
  const count = done ? 1 : 0;
  return (
    <QuestCard
      title={copy.sampleTitle}
      color={sample.color}
      icon={SAMPLE_ICON}
      done={count}
      total={1}
      meter={done ? copy.done : copy.open}
      colorMode={colorMode}
      chrome="glow"
      frost={frost}
      glowEffect={effect}
      iconEffect={sample.iconEffect}
      iconTone={sample.iconTone}
      onToggle={() => setDone((value) => !value)}
      openLabel={en.quests.cardA11y(
        copy.sampleTitle,
        count,
        1,
        copy.sampleCategory,
      )}
      toggleLabel={en.quests.completeA11y(copy.sampleTitle, done)}
    />
  );
}

const styles = StyleSheet.create({
  content: { gap: space.lg },
  body: {
    fontFamily: rpgFont.hud,
    fontSize: questUi.font.rowMeta + 1,
    lineHeight: 18,
  },
  menu: { gap: space.md, maxWidth: playgroundUi.menuMaxWidth },
  menuRow: { gap: space.xs },
  choices: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: space.sm,
  },
  swatch: {
    width: SWATCH,
    height: SWATCH,
    borderRadius: SWATCH / 2,
    borderWidth: 2,
  },
  effect: { gap: space.sm },
  effectTitle: {
    fontFamily: rpgFont.display,
    fontSize: questUi.font.section,
  },
  group: { gap: questCard.shared.listGap },
  groupLabel: {
    fontFamily: rpgFont.hudMedium,
    fontSize: questUi.font.rowMeta,
    marginTop: space.xs,
  },
});
