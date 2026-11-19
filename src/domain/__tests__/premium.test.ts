import { monthlyEquivalentCents, savingsPercent, subscriptionPlans, type PremiumPlan } from '../premium';

const monthly: PremiumPlan = { id: 'monthly', priceCents: 499, periodMonths: 1, trialDays: 0 };
const yearly: PremiumPlan = { id: 'yearly', priceCents: 2999, periodMonths: 12, trialDays: 7 };
const lifetime: PremiumPlan = { id: 'lifetime', priceCents: 5999, periodMonths: null, trialDays: 0 };

describe('monthlyEquivalentCents', () => {
  it('spreads a subscription over its months, rounded down', () => {
    expect(monthlyEquivalentCents(yearly)).toBe(249);
    expect(monthlyEquivalentCents(monthly)).toBe(499);
  });

  it('has no monthly price for a one-time purchase', () => {
    expect(monthlyEquivalentCents(lifetime)).toBeNull();
  });
});

describe('subscriptionPlans', () => {
  it('keeps the subscriptions in order and drops the one-time purchase', () => {
    expect(subscriptionPlans([yearly, monthly, lifetime]).map((plan) => plan.id)).toEqual(['yearly', 'monthly']);
    expect(subscriptionPlans([lifetime])).toEqual([]);
  });
});

describe('savingsPercent', () => {
  it('compares a long plan with paying monthly for the same period', () => {
    // 12 × 4.99 = 59.88 against 29.99 → 49.9 % saved.
    expect(savingsPercent(yearly, monthly)).toBe(49);
  });

  it('is null for lifetime, the same plan, or no saving', () => {
    expect(savingsPercent(lifetime, monthly)).toBeNull();
    expect(savingsPercent(monthly, monthly)).toBeNull();
    expect(savingsPercent({ ...yearly, priceCents: 7000 }, monthly)).toBeNull();
  });
});
