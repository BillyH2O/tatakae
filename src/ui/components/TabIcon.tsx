import { Image, type ImageSource } from 'expo-image';
import { StyleSheet, View } from 'react-native';

/** White-on-transparent masks in `assets/icons/tab/`, tinted at render time. */
const SOURCES = {
  accueil: require('../../../assets/icons/tab/accueil.webp') as ImageSource,
  aventure: require('../../../assets/icons/tab/aventure.webp') as ImageSource,
  profil: require('../../../assets/icons/tab/profil.webp') as ImageSource,
  classement: require('../../../assets/icons/tab/classement.webp') as ImageSource,
  reglages: require('../../../assets/icons/tab/reglages.webp') as ImageSource,
};

/** Pre-blurred halos, drawn on a canvas twice the icon size so the blur is not clipped. */
const GLOWS: Record<keyof typeof SOURCES, ImageSource> = {
  accueil: require('../../../assets/icons/tab/accueil-glow.webp') as ImageSource,
  aventure: require('../../../assets/icons/tab/aventure-glow.webp') as ImageSource,
  profil: require('../../../assets/icons/tab/profil-glow.webp') as ImageSource,
  classement: require('../../../assets/icons/tab/classement-glow.webp') as ImageSource,
  reglages: require('../../../assets/icons/tab/reglages-glow.webp') as ImageSource,
};

export type TabIconName = keyof typeof SOURCES;

type Props = {
  name: TabIconName;
  size: number;
  color: string;
  /** Halo colour behind the glyph; omitted means no glow. */
  glow?: string;
};

export function TabIcon({ name, size, color, glow }: Props) {
  return (
    <View style={[styles.box, { width: size, height: size }]}>
      {glow ? (
        <Image
          source={GLOWS[name]}
          tintColor={glow}
          contentFit="contain"
          style={{ position: 'absolute', width: size * 2, height: size * 2, left: -size / 2, top: -size / 2 }}
          accessible={false}
        />
      ) : null}
      <Image
        source={SOURCES[name]}
        tintColor={color}
        contentFit="contain"
        style={{ width: size, height: size }}
        accessible={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    overflow: 'visible',
  },
});
