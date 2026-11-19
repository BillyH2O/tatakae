import { PanResponder, type GestureResponderEvent, type NativeTouchEvent } from 'react-native';

import { clampOffset, clampZoom, type Offset, type Size } from '../../domain/imageCrop';

export type CropView = { zoom: number; offset: Offset };

type Geometry = { image: Size | null; frame: Size | null; view: CropView };

function touchDistance(touches: readonly NativeTouchEvent[]): number {
  const [a, b] = touches;
  if (!a || !b) return 0;
  return Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY);
}

/**
 * Drag with one finger, pinch (and drag) with two. Lives outside React so the responder is created
 * once: the screen pushes its latest geometry with `sync` and receives each new view in `onChange`.
 */
export function createCropGesture({
  maxZoom,
  onChange,
  onActive,
}: {
  maxZoom: number;
  onChange: (view: CropView) => void;
  onActive: (active: boolean) => void;
}) {
  let geometry: Geometry = { image: null, frame: null, view: { zoom: 1, offset: { x: 0, y: 0 } } };
  let start = { touches: 0, view: geometry.view, distance: 0, dx: 0, dy: 0 };

  // Restarts from the current view whenever a finger is added or lifted.
  const rebase = (event: GestureResponderEvent, dx: number, dy: number) => {
    const touches = event.nativeEvent.touches ?? [];
    start = { touches: touches.length, view: geometry.view, distance: touchDistance(touches), dx, dy };
  };

  const responder = PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (event, state) => {
      rebase(event, state.dx, state.dy);
      onActive(true);
    },
    onPanResponderMove: (event, state) => {
      const { image, frame } = geometry;
      if (!image || !frame) return;
      const touches = event.nativeEvent.touches ?? [];
      if (touches.length !== start.touches) rebase(event, state.dx, state.dy);
      const zoom =
        touches.length >= 2 && start.distance > 0
          ? clampZoom((start.view.zoom * touchDistance(touches)) / start.distance, maxZoom)
          : start.view.zoom;
      const ratio = zoom / start.view.zoom;
      const offset = clampOffset(
        {
          x: start.view.offset.x * ratio + state.dx - start.dx,
          y: start.view.offset.y * ratio + state.dy - start.dy,
        },
        image,
        frame,
        zoom,
      );
      onChange({ zoom, offset });
    },
    onPanResponderRelease: () => onActive(false),
    onPanResponderTerminate: () => onActive(false),
  });

  return {
    panHandlers: responder.panHandlers,
    sync: (next: Geometry) => {
      geometry = next;
    },
  };
}
