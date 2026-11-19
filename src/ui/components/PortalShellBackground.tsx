import { LinearGradient } from 'expo-linear-gradient';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '../theme/ThemeProvider';
import { buildPortalShell } from '../theme/tokens';

/** Solid night under the header; a quiet holographic lift starts only lower on the screen. */
export function PortalShellBackground() {
  const { colors } = useTheme();
  const portalShell = useMemo(() => buildPortalShell(colors), [colors]);

  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.bg }]} pointerEvents="none">
      <LinearGradient
        colors={portalShell.base}
        locations={portalShell.baseLocations}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        colors={portalShell.sheen}
        locations={portalShell.sheenLocations}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}
