import useAuthStore from '../stores/authStore';
import useSubscriptionStore from '../stores/subscriptionStore';
import { PLAN_LIMITS } from '../constants/subscription';

function resolveTier(dbTier, rcEntitled) {
  if (dbTier === 'business' || dbTier === 'hobbyist') return dbTier;
  // RC unlocks before webhook; live products are still unlimited → business
  if (rcEntitled) return 'business';
  return 'free';
}

export function useSubscription() {
  const profile = useAuthStore((s) => s.profile);
  const rcEntitled = useSubscriptionStore((s) => s.rcEntitled);
  const rcExpirationDate = useSubscriptionStore((s) => s.rcExpirationDate);
  const rcIsCancelled = useSubscriptionStore((s) => s.rcIsCancelled);
  const rcWillRenew = useSubscriptionStore((s) => s.rcWillRenew);
  const billingPeriod = useSubscriptionStore((s) => s.rcBillingPeriod);

  const dbTier = profile?.subscription_tier ?? 'free';
  const tier = resolveTier(dbTier, rcEntitled);
  const isFree = tier === 'free';
  const isHobbyist = tier === 'hobbyist';
  const isBusiness = tier === 'business';
  const isPaid = isHobbyist || isBusiness;

  const limits = PLAN_LIMITS[tier] ?? PLAN_LIMITS.free;

  // Prefer live RC expiry when entitled via RC; fall back to webhook-synced profile field
  const expiresAt = rcExpirationDate ?? profile?.subscription_expires_at ?? null;
  const isCancelled = isPaid && (rcIsCancelled || (!rcWillRenew && !!expiresAt));

  const canCreateRecipe = (currentCount) => currentCount < limits.recipes;
  const canAddIngredient = (currentCount) => currentCount < limits.ingredients;

  const canViewPriceHistory = isPaid;
  const canExport = isPaid;
  /** @deprecated use canExport — kept for older call sites */
  const canExportPDF = canExport;

  return {
    tier,
    dbTier,
    isFree,
    isHobbyist,
    isBusiness,
    isPaid,
    rcEntitled,
    expiresAt,
    isCancelled,
    billingPeriod,
    recipeLimit: limits.recipes,
    ingredientLimit: limits.ingredients,
    canCreateRecipe,
    canAddIngredient,
    canViewPriceHistory,
    canExport,
    canExportPDF,
  };
}
