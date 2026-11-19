import type { ImageSource } from 'expo-image';

import { playUiEffect } from '../audio/playUiEffect';
import { useTheme } from '../theme/ThemeProvider';
import type { TrainingIconName } from '../training/catalog';
import type { BannerStyle } from '../why/bannerStyle';
import { SkillWallpaperCard } from '../why/SkillWallpaperCard';

export interface TrainingFeatureBannerProps {
  title: string;
  subtitle: string;
  image: ImageSource;
  icon: TrainingIconName;
  featured?: boolean;
  disabled?: boolean;
  onPress: () => void;
  accessibilityLabel: string;
}

/** Training row: a wallpaper banner in the theme color, styled from the header style button. */
export function TrainingFeatureBanner({
  title,
  subtitle,
  image,
  icon,
  disabled,
  onPress,
  accessibilityLabel,
  look,
}: TrainingFeatureBannerProps & { look: BannerStyle }) {
  const { colors } = useTheme();
  return (
    <SkillWallpaperCard
      title={title}
      domain={title}
      color={colors.secondary}
      image={image}
      done={0}
      total={0}
      ratio={0}
      band={look.band}
      tone={look.tone}
      shade={look.shade}
      textPlace={look.textPlace}
      height={look.height}
      frame={look.frame}
      glowEffect={look.glowEffect}
      icon={icon}
      iconStyle={look.iconStyle}
      iconSize={look.iconSize}
      iconBg={look.iconBg}
      caption={look.caption}
      subtitle={look.subtitle ? subtitle : undefined}
      meter={null}
      edgeProgress={look.edge}
      chevron={look.chevron}
      fill
      onPress={
        disabled
          ? undefined
          : () => {
              playUiEffect('confirm');
              onPress();
            }
      }
      accessibilityLabel={accessibilityLabel}
    />
  );
}
