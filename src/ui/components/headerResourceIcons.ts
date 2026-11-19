import type { ImageSource } from 'expo-image';

/** Header HUD resource art (`assets/images/header/`). */
export const headerResourceIcons = {
  focus: require('../../../assets/images/header/sablier.webp') as ImageSource,
  screen: require('../../../assets/images/header/temps-ecran.webp') as ImageSource,
  crystals: require('../../../assets/images/header/cristal-vert.webp') as ImageSource,
} as const;
