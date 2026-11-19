import { Image, type ImageSource } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { CLOUD } from '../../config/cloud';
import { useTheme } from '../theme/ThemeProvider';

const APP_LOGO = require('../../../assets/icon.webp') as ImageSource;

/** Crests for the fictional demo players (`demo:<n>`, `DEMO_AVATAR_COUNT` of them), from the app's own icon art. */
const DEMO_CRESTS: readonly ImageSource[] = [
  require('../../../assets/icons/onboarding/sword.webp') as ImageSource,
  require('../../../assets/icons/onboarding/shield.webp') as ImageSource,
  require('../../../assets/icons/onboarding/flame.webp') as ImageSource,
  require('../../../assets/icons/onboarding/moon.webp') as ImageSource,
  require('../../../assets/icons/onboarding/oak.webp') as ImageSource,
  require('../../../assets/icons/onboarding/compass.webp') as ImageSource,
  require('../../../assets/icons/onboarding/lightning.webp') as ImageSource,
  require('../../../assets/icons/onboarding/spellbook.webp') as ImageSource,
];

type Resolved = { kind: 'photo'; source: ImageSource } | { kind: 'crest'; source: ImageSource } | { kind: 'logo' };

function resolve(url: string | null): Resolved {
  if (!url) return { kind: 'logo' };
  const demo = /^demo:(\d+)$/.exec(url);
  if (demo) {
    const crest = DEMO_CRESTS[Number(demo[1]) % DEMO_CRESTS.length];
    return crest ? { kind: 'crest', source: crest } : { kind: 'logo' };
  }
  // Server photos come as a path on the cloud API.
  return { kind: 'photo', source: { uri: url.startsWith('/') ? `${CLOUD.syncApiUrl}${url}` : url } };
}

/** A player's photo, a demo crest, or the app logo when they have none. Round, `size` wide. */
export function LeaderboardAvatar({ url, size }: { url: string | null; size: number }) {
  const { colors } = useTheme();
  const resolved = resolve(url);
  return (
    <View style={[styles.frame, { width: size, height: size, borderRadius: size / 2, backgroundColor: colors.abyss }]}>
      {resolved.kind === 'crest' ? (
        <Image
          source={resolved.source}
          style={{ width: size * 0.72, height: size * 0.72 }}
          contentFit="contain"
          accessible={false}
        />
      ) : (
        <Image
          source={resolved.kind === 'logo' ? APP_LOGO : resolved.source}
          placeholder={APP_LOGO}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={160}
          accessible={false}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
});
