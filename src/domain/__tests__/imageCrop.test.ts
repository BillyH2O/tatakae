import { clampOffset, clampZoom, coverScale, cropRect, fitFrame, zoomOffset } from '../imageCrop';

const LANDSCAPE = { width: 4000, height: 3000 };
const SQUARE_FRAME = { width: 300, height: 300 };

describe('fitFrame', () => {
  it('is limited by width for a wide frame and by height for a tall one', () => {
    expect(fitFrame(2, { width: 300, height: 400 })).toEqual({ width: 300, height: 150 });
    expect(fitFrame(0.5, { width: 300, height: 400 })).toEqual({ width: 200, height: 400 });
  });
});

describe('coverScale', () => {
  it('fills the frame on the short side', () => {
    expect(coverScale(LANDSCAPE, SQUARE_FRAME)).toBeCloseTo(0.1);
  });
});

describe('clampZoom', () => {
  it('stays between 1 and the max', () => {
    expect(clampZoom(0.4, 4)).toBe(1);
    expect(clampZoom(2.5, 4)).toBe(2.5);
    expect(clampZoom(9, 4)).toBe(4);
  });
});

describe('clampOffset', () => {
  it('only lets the image slide along its overflow', () => {
    // At zoom 1 the image is 400×300 behind a 300×300 frame: 50 points of play left and right.
    expect(clampOffset({ x: 200, y: 80 }, LANDSCAPE, SQUARE_FRAME, 1)).toEqual({ x: 50, y: 0 });
    // At zoom 2 it is 800×600: 250 points of play sideways, 150 up and down.
    expect(clampOffset({ x: -400, y: -80 }, LANDSCAPE, SQUARE_FRAME, 2)).toEqual({ x: -250, y: -80 });
  });
});

describe('zoomOffset', () => {
  it('keeps the centred point fixed, then clamps', () => {
    expect(zoomOffset({ x: 40, y: 0 }, 1, 2, LANDSCAPE, SQUARE_FRAME)).toEqual({ x: 80, y: 0 });
    expect(zoomOffset({ x: 200, y: 75 }, 2, 1, LANDSCAPE, SQUARE_FRAME)).toEqual({ x: 50, y: 0 });
  });
});

describe('cropRect', () => {
  it('takes the centred square at zoom 1', () => {
    expect(cropRect(LANDSCAPE, SQUARE_FRAME, 1, { x: 0, y: 0 })).toEqual({
      originX: 500,
      originY: 0,
      width: 3000,
      height: 3000,
    });
  });

  it('moves the crop the opposite way of the image', () => {
    // Image pushed fully right: the frame shows its left edge.
    expect(cropRect(LANDSCAPE, SQUARE_FRAME, 1, { x: 50, y: 0 }).originX).toBe(0);
    expect(cropRect(LANDSCAPE, SQUARE_FRAME, 1, { x: -50, y: 0 }).originX).toBe(1000);
  });

  it('shrinks the crop when zoomed in', () => {
    expect(cropRect(LANDSCAPE, SQUARE_FRAME, 2, { x: 0, y: 0 })).toEqual({
      originX: 1250,
      originY: 750,
      width: 1500,
      height: 1500,
    });
  });

  it('keeps a wide frame inside a tall image', () => {
    const rect = cropRect({ width: 1080, height: 1920 }, { width: 320, height: 160 }, 1, { x: 0, y: -999 });
    expect(rect.originY + rect.height).toBeLessThanOrEqual(1920);
    expect(rect).toMatchObject({ originX: 0, width: 1080, height: 540, originY: 1380 });
  });
});
