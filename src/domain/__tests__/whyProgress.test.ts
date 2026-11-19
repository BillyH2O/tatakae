import { PRODUCT } from '../../config/product';
import {
  averageProgress,
  domainProgress,
  normalizeWhyLabel,
  objectiveProgress,
  objectiveStatus,
  resolveWhyColor,
  treeStepTotals,
} from '../whyProgress';

describe('objectiveProgress', () => {
  it('stays unmeasured until there is a step', () => {
    expect(objectiveProgress([])).toEqual({ done: 0, total: 0, ratio: null, percent: null });
  });

  it('rounds the checked share to the nearest percent', () => {
    expect(objectiveProgress([{ done: true }, { done: false }, { done: false }])).toMatchObject({
      done: 1,
      total: 3,
      percent: 33,
    });
    expect(objectiveProgress([{ done: true }, { done: true }, { done: false }]).percent).toBe(67);
    expect(objectiveProgress([{ done: false }, { done: false }])).toMatchObject({ done: 0, total: 2, ratio: 0, percent: 0 });
    expect(objectiveProgress([{ done: true }, { done: true }])).toMatchObject({ done: 2, total: 2, ratio: 1, percent: 100 });
  });
});

describe('objectiveStatus', () => {
  it('follows checklist coverage only', () => {
    expect(objectiveStatus([])).toBe('toPlan');
    expect(objectiveStatus([{ done: false }])).toBe('inProgress');
    expect(objectiveStatus([{ done: true }, { done: false }])).toBe('inProgress');
    expect(objectiveStatus([{ done: true }])).toBe('complete');
  });
});

describe('domainProgress', () => {
  it('averages objectives and ignores ones that have no steps', () => {
    const progress = domainProgress([
      { steps: [{ done: true }] },
      { steps: [{ done: false }, { done: false }] },
      { steps: [] },
    ]);
    expect(progress).toEqual({ counted: 2, ratio: 0.5, percent: 50 });
  });

  it('is unmeasured when no objective has a step', () => {
    expect(domainProgress([{ steps: [] }, { steps: [] }])).toEqual({ counted: 0, ratio: null, percent: null });
    expect(domainProgress([])).toEqual({ counted: 0, ratio: null, percent: null });
  });
});

describe('averageProgress', () => {
  it('gives each measured group the same weight', () => {
    const health = domainProgress([{ steps: [{ done: true }] }]);
    const craft = domainProgress([{ steps: [{ done: false }] }]);
    const empty = domainProgress([{ steps: [] }]);
    expect(averageProgress([health, craft, empty])).toEqual({ counted: 2, ratio: 0.5, percent: 50 });
  });
});

describe('why labels and colors', () => {
  it('rejects a blank or oversized label', () => {
    expect(normalizeWhyLabel('  Health  ', 30)).toBe('Health');
    expect(normalizeWhyLabel('   ', 30)).toBeNull();
    expect(normalizeWhyLabel('a'.repeat(31), 30)).toBeNull();
  });

  it('keeps a palette color and falls back otherwise', () => {
    const first = PRODUCT.categories.colorPalette[0] ?? PRODUCT.habits.defaultColor;
    const second = PRODUCT.categories.colorPalette[1] ?? first;
    expect(resolveWhyColor(second)).toBe(second);
    expect(resolveWhyColor('not-a-color')).toBe(first);
    expect(resolveWhyColor(null)).toBe(first);
  });
});

describe('treeStepTotals', () => {
  it('counts every step of every tree, objectives with no step included', () => {
    const domains = [
      { objectives: [{ steps: [{ done: true }, { done: false }] }, { steps: [] }] },
      { objectives: [{ steps: [{ done: true }, { done: true }, { done: false }] }] },
    ];
    expect(treeStepTotals(domains)).toMatchObject({ done: 3, total: 5, percent: 60 });
  });

  it('stays unmeasured without any step', () => {
    expect(treeStepTotals([{ objectives: [] }])).toEqual({ done: 0, total: 0, ratio: null, percent: null });
  });
});
