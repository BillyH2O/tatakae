/**
 * Geometry of the photo cropper: an image is shown behind a fixed frame, the user pans and zooms it,
 * and the part under the frame becomes the crop rectangle in the source pixels.
 *
 * Zoom 1 is "cover": the image just fills the frame. The offset is the image centre's shift from
 * the frame centre, in screen points, and is always clamped so the image never leaves a gap.
 */

export type Size = { width: number; height: number };
export type Offset = { x: number; y: number };
export type CropRect = { originX: number; originY: number; width: number; height: number };

/** Largest frame of the given aspect (width / height) that fits in `area`. */
export function fitFrame(aspect: number, area: Size): Size {
  const width = Math.min(area.width, area.height * aspect);
  return { width, height: width / aspect };
}

/** Points per source pixel at zoom 1, so the image covers the frame. */
export function coverScale(image: Size, frame: Size): number {
  return Math.max(frame.width / image.width, frame.height / image.height);
}

export function clampZoom(zoom: number, maxZoom: number): number {
  return Math.min(maxZoom, Math.max(1, zoom));
}

/** Keeps the frame inside the image at this zoom. */
export function clampOffset(offset: Offset, image: Size, frame: Size, zoom: number): Offset {
  const scale = coverScale(image, frame) * zoom;
  const maxX = Math.max(0, (image.width * scale - frame.width) / 2);
  const maxY = Math.max(0, (image.height * scale - frame.height) / 2);
  return {
    x: Math.min(maxX, Math.max(-maxX, offset.x)),
    y: Math.min(maxY, Math.max(-maxY, offset.y)),
  };
}

/** Offset after a zoom change, keeping the point at the frame centre in place. */
export function zoomOffset(
  offset: Offset,
  fromZoom: number,
  toZoom: number,
  image: Size,
  frame: Size,
): Offset {
  const ratio = toZoom / fromZoom;
  return clampOffset({ x: offset.x * ratio, y: offset.y * ratio }, image, frame, toZoom);
}

/** The source-pixel rectangle under the frame, rounded and kept inside the image. */
export function cropRect(image: Size, frame: Size, zoom: number, offset: Offset): CropRect {
  const scale = coverScale(image, frame) * zoom;
  const { x, y } = clampOffset(offset, image, frame, zoom);
  const width = Math.min(image.width, Math.round(frame.width / scale));
  const height = Math.min(image.height, Math.round(frame.height / scale));
  const left = (image.width * scale) / 2 - frame.width / 2 - x;
  const top = (image.height * scale) / 2 - frame.height / 2 - y;
  return {
    originX: Math.min(image.width - width, Math.max(0, Math.round(left / scale))),
    originY: Math.min(image.height - height, Math.max(0, Math.round(top / scale))),
    width,
    height,
  };
}
