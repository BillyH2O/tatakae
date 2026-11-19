import { PRODUCT } from '../../config/product';
import { maskFromWeekdays } from '../habits';
import { starterQuestDrafts } from '../onboardingPlan';

describe('starterQuestDrafts', () => {
  const titleFor = (id: string) => `quest:${id}`;

  it('creates one daily quest per fight, in the order picked, on every training day', () => {
    const drafts = starterQuestDrafts(['mind', 'health'], [7], titleFor);
    expect(drafts).toEqual([
      { categoryId: 'mind', title: 'quest:mind', weekdaysMask: maskFromWeekdays([1, 2, 3, 4, 5, 6]) },
      { categoryId: 'health', title: 'quest:health', weekdaysMask: maskFromWeekdays([1, 2, 3, 4, 5, 6]) },
    ]);
  });

  it('falls back to one quest in the default domain when no fight was picked', () => {
    const drafts = starterQuestDrafts([], [], titleFor);
    expect(drafts).toHaveLength(1);
    expect(drafts[0]?.categoryId).toBe('learning');
    expect(drafts[0]?.weekdaysMask).toBe(maskFromWeekdays([1, 2, 3, 4, 5, 6, 7]));
  });

  it('keeps the first fight long enough to be won right away', () => {
    expect(PRODUCT.onboarding.v2.firstFightMin).toBeGreaterThanOrEqual(PRODUCT.timer.minFocusMin);
  });
});
