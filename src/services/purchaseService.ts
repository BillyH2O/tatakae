import { PRODUCT } from '../config/product';
import type { PremiumPlan, PremiumPlanId } from '../domain/premium';

export type PurchaseResult = { status: 'purchased' } | { status: 'cancelled' } | { status: 'unavailable' };

export function premiumPlans(): readonly PremiumPlan[] {
  return PRODUCT.premium.plans;
}

/** False until a store SDK is wired: the offer must not show prices or a buy button before that. */
export function isStoreOpen(): boolean {
  return PRODUCT.premium.storeOpen;
}

/**
 * Store purchase of a Legend Pass plan.
 * No store SDK is wired in this version: it never reports a purchase it did not make.
 */
export async function purchasePlan(_planId: PremiumPlanId): Promise<PurchaseResult> {
  return { status: 'unavailable' };
}

/** Restores earlier store purchases. Same limit as `purchasePlan`. */
export async function restorePurchases(): Promise<PurchaseResult> {
  return { status: 'unavailable' };
}
