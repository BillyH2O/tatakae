/** Legend Pass offer maths. Prices are integer cents; no rounding drift from floats. */

export type PremiumPlanId = 'yearly' | 'monthly' | 'lifetime';

export interface PremiumPlan {
  id: PremiumPlanId;
  priceCents: number;
  /** `null` for a one-time purchase. */
  periodMonths: number | null;
  trialDays: number;
}

/** The plans a trial offer shows: subscriptions only (no one-time purchase), in the order given. */
export function subscriptionPlans(plans: readonly PremiumPlan[]): PremiumPlan[] {
  return plans.filter((plan) => plan.periodMonths !== null && plan.periodMonths > 0);
}

/** Price per month of a subscription, rounded down to the cent. `null` for lifetime. */
export function monthlyEquivalentCents(plan: PremiumPlan): number | null {
  if (plan.periodMonths === null || plan.periodMonths <= 0) return null;
  return Math.floor(plan.priceCents / plan.periodMonths);
}

/**
 * Whole-percent saving of `plan` against paying `reference` every month for the same period.
 * `null` when either side is not a subscription or there is no saving.
 */
export function savingsPercent(plan: PremiumPlan, reference: PremiumPlan): number | null {
  if (plan.periodMonths === null || reference.periodMonths === null) return null;
  if (reference.periodMonths <= 0 || plan.periodMonths <= reference.periodMonths) return null;
  const full = (reference.priceCents / reference.periodMonths) * plan.periodMonths;
  if (full <= plan.priceCents) return null;
  return Math.floor(((full - plan.priceCents) / full) * 100);
}
