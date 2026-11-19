import {
  adjustTracking,
  contributeTracking,
  decodeChecklistProgress,
  defaultTrackingTarget,
  encodeChecklistProgress,
  resolveTracking,
  stepTracking,
} from '../tracking';

describe('resolveTracking', () => {
  it('keeps a valid counter goal and its unit', () => {
    expect(resolveTracking({ method: 'counter', target: 12, unit: 'pages' })).toEqual({
      method: 'counter',
      target: 12,
      unit: 'pages',
      items: [],
    });
  });

  it('falls back to yes/no when the method is unknown', () => {
    expect(resolveTracking({ method: 'steps', target: 4 })).toEqual({ method: 'yes_no', target: 1, unit: '', items: [] });
  });

  it('uses the method default when the target is out of range', () => {
    expect(resolveTracking({ method: 'duration', target: 0 }).target).toBe(defaultTrackingTarget('duration'));
    expect(resolveTracking({ method: 'levels', target: 1.5 }).target).toBe(defaultTrackingTarget('levels'));
  });

  it('keeps an optional unit on a counter, drops it elsewhere', () => {
    expect(resolveTracking({ method: 'counter', target: 30, unit: ' min ' }).unit).toBe('min');
    expect(resolveTracking({ method: 'counter', target: 30 }).unit).toBe('');
    expect(resolveTracking({ method: 'levels', target: 3, unit: 'min' }).unit).toBe('');
  });

  it('keeps a trimmed custom unit', () => {
    expect(resolveTracking({ method: 'custom', target: 20, unit: '  pages  ' })).toEqual({
      method: 'custom',
      target: 20,
      unit: 'pages',
      items: [],
    });
  });

  it('stores checklist labels and caps a level ladder', () => {
    expect(resolveTracking({ method: 'checklist', unit: '["Read","Notes"]' })).toMatchObject({
      method: 'checklist',
      target: 2,
      items: ['Read', 'Notes'],
    });
    expect(resolveTracking({ method: 'levels', target: 40 }).target).toBe(12);
  });
});

describe('stepTracking', () => {
  it('advances a counter by one and reopens a finished goal', () => {
    expect(stepTracking('counter', 0, 3)).toEqual({ progress: 1, done: false });
    expect(stepTracking('counter', 2, 3)).toEqual({ progress: 3, done: true });
    expect(stepTracking('counter', 3, 3)).toEqual({ progress: 0, done: false });
  });

  it('toggles yes/no between 0 and 1', () => {
    expect(stepTracking('yes_no', 0, 1)).toEqual({ progress: 1, done: true });
    expect(stepTracking('yes_no', 1, 1)).toEqual({ progress: 0, done: false });
  });

  it('leaves a duration goal unchanged, including when it is already finished', () => {
    expect(stepTracking('duration', 10, 25)).toEqual({ progress: 10, done: false });
    expect(stepTracking('duration', 25, 25)).toEqual({ progress: 25, done: true });
  });

  it('checks the next checklist task and clears them all when reopening', () => {
    const items = ['Read', 'Notes', 'Review'];
    const once = stepTracking('checklist', 0, 3, items);
    expect(decodeChecklistProgress(once.progress, 3)).toEqual([true, false, false]);
    expect(once.done).toBe(false);
    const done = stepTracking('checklist', encodeChecklistProgress([true, true, false]), 3, items);
    expect(done.done).toBe(true);
    const reopened = stepTracking('checklist', 3, 3, items);
    expect(decodeChecklistProgress(reopened.progress, 3)).toEqual([false, false, false]);
    expect(reopened.done).toBe(false);
  });
});

describe('adjustTracking', () => {
  it('clamps a direct edit to the goal', () => {
    expect(adjustTracking(2, 10, 3)).toEqual({ progress: 5, done: false });
    expect(adjustTracking(0, 4, 9)).toEqual({ progress: 4, done: true });
    expect(adjustTracking(3, 10, -8)).toEqual({ progress: 0, done: false });
  });
});

describe('contributeTracking', () => {
  it('adds one step for a counter and ignores a finished goal', () => {
    expect(decodeChecklistProgress(contributeTracking('checklist', 1, 3, 40)?.progress ?? 0, 3)).toEqual([
      true,
      true,
      false,
    ]);
    expect(contributeTracking('levels', 5, 5, 10)).toBeNull();
  });

  it('adds whole minutes for a duration goal', () => {
    expect(contributeTracking('duration', 10, 25, 25)).toEqual({ progress: 25, done: true });
    expect(contributeTracking('duration', 0, 25, 0)).toBeNull();
  });
});
