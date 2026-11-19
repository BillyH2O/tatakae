/** In-memory choices for the running session screen. Not persisted: a new app launch starts fresh. */

import { DEFAULT_AMBIENCE_ID, type AmbienceId } from './prepare/ambiences';
import { DEFAULT_FOCUS_MAP_ID, type FocusMapId } from './prepare/maps';

let musicOn = true;
let sessionAmbience: AmbienceId = DEFAULT_AMBIENCE_ID;
let prepareMusicOn = true;
let prepareAmbience: AmbienceId = DEFAULT_AMBIENCE_ID;
let mapId: FocusMapId = DEFAULT_FOCUS_MAP_ID;
const mapListeners = new Set<() => void>();
const musicListeners = new Set<() => void>();
const prepareAmbientListeners = new Set<() => void>();

export function sessionMusicOn(): boolean {
  return musicOn;
}

export function setSessionMusicOn(on: boolean): void {
  if (musicOn === on) return;
  musicOn = on;
  for (const listener of musicListeners) listener();
}

export function sessionAmbienceId(): AmbienceId {
  return sessionAmbience;
}

export function setSessionAmbienceId(id: AmbienceId): void {
  if (sessionAmbience === id) return;
  sessionAmbience = id;
  for (const listener of musicListeners) listener();
}

export function subscribeSessionMusic(listener: () => void): () => void {
  musicListeners.add(listener);
  return () => {
    musicListeners.delete(listener);
  };
}

export function prepareAmbientState(): { musicOn: boolean; ambienceId: AmbienceId } {
  return { musicOn: prepareMusicOn, ambienceId: prepareAmbience };
}

export function setPrepareAmbientState(musicOn: boolean, ambienceId: AmbienceId): void {
  if (prepareMusicOn === musicOn && prepareAmbience === ambienceId) return;
  prepareMusicOn = musicOn;
  prepareAmbience = ambienceId;
  for (const listener of prepareAmbientListeners) listener();
}

export function subscribePrepareAmbient(listener: () => void): () => void {
  prepareAmbientListeners.add(listener);
  return () => {
    prepareAmbientListeners.delete(listener);
  };
}

export function focusMapId(): FocusMapId {
  return mapId;
}

export function setFocusMapId(id: FocusMapId): void {
  if (mapId === id) return;
  mapId = id;
  for (const listener of mapListeners) listener();
}

export function subscribeFocusMap(listener: () => void): () => void {
  mapListeners.add(listener);
  return () => {
    mapListeners.delete(listener);
  };
}

let customUri: string | null = null;
const customUriListeners = new Set<() => void>();

/** The user's own backdrop photo (mirrors `app_state`), null until one is chosen. */
export function focusCustomUri(): string | null {
  return customUri;
}

export function setFocusCustomUri(uri: string | null): void {
  if (customUri === uri) return;
  customUri = uri;
  for (const listener of customUriListeners) listener();
}

export function subscribeFocusCustomUri(listener: () => void): () => void {
  customUriListeners.add(listener);
  return () => {
    customUriListeners.delete(listener);
  };
}

let prepareBackdrop = false;
const prepareBackdropListeners = new Set<() => void>();

/** True on the session setup screen, which uses the shared header art instead of the full pomodoro image. */
export function focusPrepareBackdrop(): boolean {
  return prepareBackdrop;
}

export function setFocusPrepareBackdrop(on: boolean): void {
  if (prepareBackdrop === on) return;
  prepareBackdrop = on;
  for (const listener of prepareBackdropListeners) listener();
}

export function subscribeFocusPrepareBackdrop(listener: () => void): () => void {
  prepareBackdropListeners.add(listener);
  return () => {
    prepareBackdropListeners.delete(listener);
  };
}

let pauseDim = false;
const pauseDimListeners = new Set<() => void>();

/** True while a running focus session is paused (dims the shared pomodoro background). */
export function focusPauseDim(): boolean {
  return pauseDim;
}

export function setFocusPauseDim(on: boolean): void {
  if (pauseDim === on) return;
  pauseDim = on;
  for (const listener of pauseDimListeners) listener();
}

export function subscribeFocusPauseDim(listener: () => void): () => void {
  pauseDimListeners.add(listener);
  return () => {
    pauseDimListeners.delete(listener);
  };
}

let breakTone = false;
const breakToneListeners = new Set<() => void>();

/** True while a break is on screen: the focus backdrop takes the palette's secondary hue. */
export function focusBreakTone(): boolean {
  return breakTone;
}

export function setFocusBreakTone(on: boolean): void {
  if (breakTone === on) return;
  breakTone = on;
  for (const listener of breakToneListeners) listener();
}

export function subscribeFocusBreakTone(listener: () => void): () => void {
  breakToneListeners.add(listener);
  return () => {
    breakToneListeners.delete(listener);
  };
}
