import type { ImageSource } from "expo-image";

import { DEFAULT_THEME_ID, type ThemeId } from "./palettes";

/** Crystal kingdom art: the Home video source and a competence card backdrop. */
const CRYSTAL_WALLPAPER =
  require("../../../assets/images/wallpaper/Royaume cristallin au cœur des montagnes.webp") as ImageSource;

/** Looping Home launcher video (header keeps a static wallpaper; previews stay still images). */
const HOME_VIDEO = require("../../../assets/images/animation/boomerang.mp4");

export type ThemeWallpaperVideoSource = typeof HOME_VIDEO;

/** Home illustration for themes without their own. */
const BASE_HOME =
  require("../../../assets/images/launcher/home-default.webp") as ImageSource;

/**
 * Header art per theme: one theme sets the colors and this art together.
 * Filenames use U+2019 apostrophes.
 */
export const themeWallpaper: Record<ThemeId, ImageSource> = {
  kingdom: require("../../../assets/images/wallpaper/colors/kingdom.webp"),
  azure: require("../../../assets/images/wallpaper/colors/azure.webp"),
  frost: require("../../../assets/images/wallpaper/colors/frost.webp"),
  emerald: require("../../../assets/images/wallpaper/colors/emerald.webp"),
  crimson: require("../../../assets/images/wallpaper/colors/crimson.webp"),
  ocean: require("../../../assets/images/wallpaper/colors/ocean.webp"),
  nebula: require("../../../assets/images/wallpaper/colors/nebula.webp"),
  obsidianJade: require("../../../assets/images/wallpaper/colors/obsidianJade.webp"),
  ancientForest: require("../../../assets/images/wallpaper/colors/ancientForest.webp"),
  mana: require("../../../assets/images/wallpaper/colors/mana.webp"),
  sakura: require("../../../assets/images/wallpaper/colors/sakura.webp"),
  onyx: require("../../../assets/images/wallpaper/colors/onyx.webp"),
  blackhole: require("../../../assets/images/wallpaper/colors/blackhole.webp"),
  desert: require("../../../assets/images/wallpaper/colors/desert.webp"),
  // shortcut: reuses the Kingdom art until gildedTide gets its own wallpaper.
  gildedTide: require("../../../assets/images/wallpaper/colors/kingdom.webp"),
  // shortcut: reuses the Kingdom art until runeSteel gets its own wallpaper.
  runeSteel: require("../../../assets/images/wallpaper/colors/kingdom.webp"),
  // shortcut: reuses the Nebula art until hologram gets its own wallpaper.
  hologram: require("../../../assets/images/wallpaper/colors/nebula.webp"),
};

export const themeWallpaperVideo: Partial<
  Record<ThemeId, ThemeWallpaperVideoSource>
> = {
  kingdom: HOME_VIDEO,
};

/** Home illustration per theme; others fall back to `home-default.webp`. */
export const themeLauncher: Partial<Record<ThemeId, ImageSource>> = {
  kingdom: BASE_HOME,
};

export function wallpaperForTheme(themeId: ThemeId): ImageSource {
  return themeWallpaper[themeId];
}

export function wallpaperVideoForTheme(
  themeId: ThemeId,
): ThemeWallpaperVideoSource | null {
  return themeWallpaperVideo[themeId] ?? null;
}

/**
 * Home launcher art: always the default theme's video, whatever the theme,
 * so Home looks the same in every mode. Only a personal Home image (set in Settings) replaces it.
 */
export function homeLauncherThemeId(): ThemeId {
  return DEFAULT_THEME_ID;
}

export function launcherVideoForTheme(
  themeId: ThemeId,
): ThemeWallpaperVideoSource | null {
  return wallpaperVideoForTheme(themeId);
}

export function launcherForTheme(themeId: ThemeId): ImageSource | null {
  return themeLauncher[themeId] ?? BASE_HOME;
}

/** Backdrops for the competence card mode: every wallpaper, so neighbouring cards rarely match. */
export const SKILL_CARD_WALLPAPERS: readonly [ImageSource, ...ImageSource[]] = [
  require("../../../assets/images/wallpaper/Vallée d’émeraude aux arches anciennes-1.webp"),
  require("../../../assets/images/wallpaper/Vallée cramoisie au monolithe rubis-2.webp"),
  require("../../../assets/images/wallpaper/Aube magique sur la vallée flottante-3.webp"),
  require("../../../assets/images/wallpaper/Paysage cosmique aux arches d’améthyste-4.webp"),
  require("../../../assets/images/wallpaper/Paysage d’obsidienne et de jade-5.webp"),
  require("../../../assets/images/wallpaper/Forêt primordiale aux arches oubliées-6.webp"),
  require("../../../assets/images/wallpaper/Ruines impériales sous les rayons dorés-7.webp"),
  require("../../../assets/images/wallpaper/Brumes nacrées sur montagnes d’ivoire-8.webp"),
  CRYSTAL_WALLPAPER,
];

/** Prefix of an app library image key stored on an objective (`lib:01`). */
const LIBRARY_PREFIX = "lib:";
/** Art bundled for the library, in slot order (`lib:01` is the first). */
const LIBRARY_SOURCES: readonly [ImageSource, ...ImageSource[]] = [
  require("../../../assets/images/bank/bank-01.webp"),
  require("../../../assets/images/bank/bank-02.webp"),
  require("../../../assets/images/bank/bank-03.webp"),
  require("../../../assets/images/bank/bank-04.webp"),
  require("../../../assets/images/bank/bank-05.webp"),
  require("../../../assets/images/bank/bank-06.webp"),
  require("../../../assets/images/bank/bank-07.webp"),
  require("../../../assets/images/bank/bank-08.webp"),
  require("../../../assets/images/bank/bank-09.webp"),
  require("../../../assets/images/bank/bank-10.webp"),
  require("../../../assets/images/bank/bank-11.webp"),
  require("../../../assets/images/bank/bank-12.webp"),
  require("../../../assets/images/bank/bank-13.webp"),
  require("../../../assets/images/bank/bank-14.webp"),
  require("../../../assets/images/bank/bank-15.webp"),
  require("../../../assets/images/bank/bank-16.webp"),
  require("../../../assets/images/bank/bank-17.webp"),
  require("../../../assets/images/bank/bank-18.webp"),
  require("../../../assets/images/bank/bank-19.webp"),
  require("../../../assets/images/bank/bank-20.webp"),
  require("../../../assets/images/bank/bank-21.webp"),
  require("../../../assets/images/bank/bank-22.webp"),
  require("../../../assets/images/bank/bank-23.webp"),
  require("../../../assets/images/bank/bank-24.webp"),
  require("../../../assets/images/bank/bank-25.webp"),
  require("../../../assets/images/bank/bank-26.webp"),
  require("../../../assets/images/bank/bank-27.webp"),
  require("../../../assets/images/bank/bank-28.webp"),
];

/** Images the app offers for objectives, by stored key. */
export const IMAGE_LIBRARY: readonly { key: string; source: ImageSource }[] =
  LIBRARY_SOURCES.map((source, index) => ({
    key: `${LIBRARY_PREFIX}${String(index + 1).padStart(2, "0")}`,
    source,
  }));

/** Stored image (library key or copied photo uri) as an image source; null when none is set. */
export function storedImageSource(image: string | null): ImageSource | null {
  if (!image) return null;
  if (image.startsWith(LIBRARY_PREFIX))
    return (
      IMAGE_LIBRARY.find((item) => item.key === image)?.source ??
      LIBRARY_SOURCES[0]
    );
  return { uri: image };
}

/** Wallpaper for one objective card, stable for a given id across filters and launches. */
export function skillCardWallpaper(id: string): ImageSource {
  let hash = 0;
  for (let index = 0; index < id.length; index += 1)
    hash = (hash * 31 + id.charCodeAt(index)) | 0;
  return (
    SKILL_CARD_WALLPAPERS[Math.abs(hash) % SKILL_CARD_WALLPAPERS.length] ??
    SKILL_CARD_WALLPAPERS[0]
  );
}
