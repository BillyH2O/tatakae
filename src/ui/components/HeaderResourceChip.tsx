import { Image, type ImageSource } from 'expo-image';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { headerMaxFontScale, profileStripUi, rpgFont } from '../theme/tokens';

export interface HeaderResourceChipProps {
  primary: string;
  secondary?: string | null;
  iconImage?: ImageSource;
  iconNode?: ReactNode;
  tint: string;
  accessibilityLabel: string | undefined;
  onPress?: () => void;
}

/** Header HUD metric: icon + value. */
export function HeaderResourceChip({
  primary,
  secondary,
  iconImage,
  iconNode,
  tint,
  accessibilityLabel,
  onPress,
}: HeaderResourceChipProps) {
  const { colors } = useTheme();
  const value = secondary ? `${primary} ${secondary}` : primary;

  const content = (
    <View style={styles.row}>
      <View style={styles.iconSlot}>
        {iconNode ?? (iconImage ? <HeaderResourceIconImage source={iconImage} /> : null)}
      </View>
      <View style={styles.valueSlot}>
        <Text
          style={[
            styles.value,
            {
              color: tint,
              textShadowColor: withAlpha(colors.abyss, 0.75),
            },
          ]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.65}
          maxFontSizeMultiplier={headerMaxFontScale}
        >
          {value}
        </Text>
      </View>
    </View>
  );

  const body = <View style={styles.wrap}>{content}</View>;

  const cellStyle = styles.cell;

  if (!onPress) {
    return (
      <View style={cellStyle} accessible accessibilityRole="text" accessibilityLabel={accessibilityLabel}>
        {body}
      </View>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [cellStyle, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
    >
      {body}
    </Pressable>
  );
}

export function HeaderResourceIconImage({ source }: { source: ImageSource }) {
  const size = profileStripUi.resourceRing;
  return <Image source={source} style={{ width: size, height: size }} contentFit="contain" />;
}

const styles = StyleSheet.create({
  cell: { alignSelf: 'flex-start', flexShrink: 0 },
  pressed: { opacity: 0.86 },
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: profileStripUi.resourceGap,
    paddingHorizontal: profileStripUi.resourcePaddingH,
    minHeight: profileStripUi.resourceMinHeight,
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    minHeight: profileStripUi.resourceRing,
  },
  iconSlot: {
    width: profileStripUi.resourceRing,
    height: profileStripUi.resourceRing,
    marginRight: -profileStripUi.resourceIconTextInset,
    alignItems: 'center',
    justifyContent: 'center',
  },
  valueSlot: {
    flexShrink: 1,
    minWidth: 0,
    height: profileStripUi.resourceRing,
    justifyContent: 'center',
  },
  value: {
    fontSize: 12,
    lineHeight: 14,
    fontWeight: '400',
    fontFamily: rpgFont.hud,
    fontVariant: ['tabular-nums'],
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
});
