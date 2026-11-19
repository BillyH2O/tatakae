import { PRODUCT } from '../../../config/product';

export type FocusMapId = (typeof PRODUCT.environments.maps)[number]['id'];

export const FOCUS_MAPS = PRODUCT.environments.maps;

export const DEFAULT_FOCUS_MAP_ID = PRODUCT.environments.defaultMapId as FocusMapId;

/** Drawn in the active palette (`ChronoBackdrop`) rather than a picture. */
export const TIME_RIFT_MAP_ID: FocusMapId = 'time_rift';

/** The photo the user uploaded (see `focusCustomUri` in `sessionChrome`). */
export const CUSTOM_MAP_ID: FocusMapId = 'custom';
