import { Image } from 'expo-image';

import { en } from '../../i18n/en';

/** Tatakae emblem (sword and wings), transparent background. */
export function BrandLogo({ size }: { size: number }) {
  return (
    <Image
      source={require('../../../assets/logo.webp')}
      style={{ width: size, height: size }}
      contentFit="contain"
      accessibilityLabel={en.app.name}
    />
  );
}
