import type { ReactNode } from 'react';
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';

import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { border, panelAlpha, radius, space } from '../theme/tokens';

interface Props {
  children: ReactNode;
  alpha?: number;
  /** `card`: dark outlined card over the landscape. `cell`: quiet inner block of a card (never nest a card). */
  variant?: 'card' | 'cell';
  style?: StyleProp<ViewStyle>;
}

/** The only container: a rounded, softly glowing card, or a flat cell inside one. */
export function Panel({ children, alpha = panelAlpha.home, variant = 'card', style }: Props) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        variant === 'card' ? styles.card : styles.cell,
        variant === 'card'
          ? {
              backgroundColor: withAlpha(colors.nightRaised, alpha),
              borderColor: colors.border,
              boxShadow: `0 0 14px ${withAlpha(colors.borderStrong, 0.28)}`,
            }
          : { borderColor: colors.cellBorder, backgroundColor: colors.cell },
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: border.thin,
    borderRadius: radius.lg,
    padding: space.md,
  },
  cell: {
    borderWidth: border.thin,
    borderRadius: radius.md,
    padding: space.md,
  },
});
