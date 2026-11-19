import {
  continueButton,
  continueButtonOuterAspect,
  continueButtonRimStrokes,
  layoutContinueButton,
} from '../../../theme/continueButton';
import { ContinuePressController, runContinuePress } from '../ContinuePressController';

describe('layoutContinueButton', () => {
  it('keeps the pill at 5:1 and reserves the halo inside the outer box', () => {
    const layout = layoutContinueButton(360);
    const aspect = continueButtonOuterAspect();

    expect(layout.pillWidth / layout.pillHeight).toBeCloseTo(continueButton.shape.aspect, 5);
    expect(layout.outerWidth / layout.outerHeight).toBeCloseTo(aspect, 5);
    expect(layout.glow).toBeGreaterThan(0);
    expect(layout.outerHeight).toBeCloseTo(layout.pillHeight + layout.glow * 2, 5);
  });

  it('builds the rim light from the outline inward, fading toward the center', () => {
    const layout = layoutContinueButton(360);
    const strokes = continueButtonRimStrokes(layout);
    const last = strokes[strokes.length - 1];

    expect(strokes).toHaveLength(continueButton.rim.steps);
    expect(strokes[0]?.opacity).toBe(continueButton.rim.edgeOpacity);
    expect(last && last.inset + last.width / 2).toBeCloseTo(layout.pillHeight * continueButton.rim.depthRatio, 5);
    strokes.slice(1).forEach((stroke, index) => {
      expect(stroke.opacity).toBeLessThan(strokes[index]?.opacity ?? Infinity);
    });
  });
});

describe('ContinuePressController', () => {
  function clock() {
    let time = 0;
    return {
      now: () => time,
      wait: async (ms: number) => {
        time += ms;
      },
    };
  }

  it('ignores a second press while the first action is still running', async () => {
    const controller = new ContinuePressController();
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const calls: string[] = [];
    const pending: boolean[] = [];

    const first = runContinuePress(
      controller,
      false,
      async () => {
        calls.push('first');
        await gate;
      },
      (value) => pending.push(value),
      { clock: clock() },
    );
    await Promise.resolve();
    const second = runContinuePress(
      controller,
      false,
      async () => {
        calls.push('second');
      },
      (value) => pending.push(value),
      { clock: clock() },
    );

    expect(controller.isPending()).toBe(true);
    release();
    await Promise.all([first, second]);

    expect(calls).toEqual(['first']);
    expect(controller.isPending()).toBe(false);
    expect(pending).toEqual([true, false]);
  });

  it('does not run the action when disabled', async () => {
    const controller = new ContinuePressController();
    let ran = false;

    await runContinuePress(controller, true, async () => {
      ran = true;
    }, () => undefined);

    expect(ran).toBe(false);
    expect(controller.isPending()).toBe(false);
  });

  it('accepts another press after a failure', async () => {
    const controller = new ContinuePressController();
    const pending: boolean[] = [];

    await expect(
      runContinuePress(
        controller,
        false,
        async () => {
          throw new Error('save failed');
        },
        (value) => pending.push(value),
        { clock: clock() },
      ),
    ).rejects.toThrow('save failed');

    expect(controller.isPending()).toBe(false);
    expect(pending).toEqual([true, false]);

    let ran = false;
    await runContinuePress(controller, false, async () => {
      ran = true;
    }, () => undefined);
    expect(ran).toBe(true);
  });

  it('holds a short action long enough to ignore a repeated tap', async () => {
    const controller = new ContinuePressController();
    const timer = clock();
    let releaseWait: () => void = () => undefined;
    const waiting = new Promise<void>((resolve) => {
      releaseWait = resolve;
    });
    const calls: number[] = [];

    const first = runContinuePress(
      controller,
      false,
      () => {
        calls.push(1);
      },
      () => undefined,
      {
        reentryMs: 420,
        clock: {
          now: () => timer.now(),
          wait: async (ms) => {
            await waiting;
            await timer.wait(ms);
          },
        },
      },
    );
    await Promise.resolve();
    expect(controller.isPending()).toBe(true);

    await runContinuePress(controller, false, () => {
      calls.push(2);
    }, () => undefined);

    releaseWait();
    await first;
    expect(calls).toEqual([1]);
    expect(controller.isPending()).toBe(false);
  });
});
