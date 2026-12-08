import { useEffect, useState } from 'react';
import { StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { SubscriptionLegalNotice } from '../ui/LegalLinks';
import {
  getPaidPackages,
  purchasePackage,
  restorePurchases,
  identifyRevenueCatUser,
  fetchHobbyistEntitlementStatus,
} from '../../lib/revenuecat';
import { refreshSubscriptionState } from '../../lib/subscriptionSync';
import { showAppAlert } from '../../lib/appAlert';
import { track, AnalyticsEvents } from '../../lib/analytics';
import useAuthStore from '../../stores/authStore';
import { useSubscription } from '../../hooks/useSubscription';
import {
  BUSINESS_ANNUAL_SAVINGS_PERCENT,
  BUSINESS_ANNUAL_SAVINGS_USD,
  BUSINESS_ANNUAL_USD,
  BUSINESS_MONTHLY_USD,
  HOBBYIST_ANNUAL_SAVINGS_PERCENT,
  HOBBYIST_ANNUAL_SAVINGS_USD,
  HOBBYIST_ANNUAL_USD,
  HOBBYIST_INGREDIENT_LIMIT,
  HOBBYIST_MONTHLY_USD,
  HOBBYIST_RECIPE_LIMIT,
} from '../../constants/subscription';
import { FOOD_COST_COPY as C } from '../../constants/copy';
import { COLORS, FONT_SIZE, RADIUS, SPACING } from '../../constants/theme';

function formatMoney(amount, currency = 'USD') {
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

const LOADING_PRICES = {
  monthly: '…',
  annual: '…',
  annualPerMonth: '…',
  savingsPercent: null,
  savings: null,
};

function usdPrices(monthlyUsd, annualUsd, savingsPercent, savingsUsd) {
  return {
    monthly: formatMoney(monthlyUsd),
    annual: formatMoney(annualUsd),
    annualPerMonth: formatMoney(annualUsd / 12),
    savingsPercent,
    savings: formatMoney(Math.round(savingsUsd)),
  };
}

const HOBBYIST_USD = usdPrices(
  HOBBYIST_MONTHLY_USD,
  HOBBYIST_ANNUAL_USD,
  HOBBYIST_ANNUAL_SAVINGS_PERCENT,
  HOBBYIST_ANNUAL_SAVINGS_USD,
);

const BUSINESS_USD = usdPrices(
  BUSINESS_MONTHLY_USD,
  BUSINESS_ANNUAL_USD,
  BUSINESS_ANNUAL_SAVINGS_PERCENT,
  BUSINESS_ANNUAL_SAVINGS_USD,
);

function planPrices(periodPackages, loaded, fallback) {
  const monthly = periodPackages?.monthly?.product;
  const annual = periodPackages?.annual?.product;
  if (monthly && annual) {
    const yearAtMonthly = monthly.price * 12;
    const savings = yearAtMonthly - annual.price;
    return {
      monthly: monthly.priceString,
      annual: annual.priceString,
      annualPerMonth: annual.pricePerMonthString ?? formatMoney(annual.price / 12, annual.currencyCode),
      savingsPercent: savings > 0 ? Math.floor((savings / yearAtMonthly) * 100) : null,
      savings: savings > 0 ? formatMoney(Math.round(savings), annual.currencyCode) : null,
    };
  }
  if (monthly || annual) {
    return {
      monthly: monthly?.priceString ?? fallback.monthly,
      annual: annual?.priceString ?? fallback.annual,
      annualPerMonth: annual?.pricePerMonthString
        ?? (annual ? formatMoney(annual.price / 12, annual.currencyCode) : fallback.annualPerMonth),
      savingsPercent: fallback.savingsPercent,
      savings: fallback.savings,
    };
  }
  return loaded ? fallback : LOADING_PRICES;
}

const HOBBYIST_FEATURES = [
  { icon: 'restaurant-outline', text: `Up to ${HOBBYIST_RECIPE_LIMIT} dishes` },
  { icon: 'leaf-outline', text: `Up to ${HOBBYIST_INGREDIENT_LIMIT} library items` },
  { icon: 'trending-up-outline', text: 'Ingredient price history' },
  { icon: 'download-outline', text: 'Download cost sheets & library' },
  { icon: 'cloud-outline', text: 'Cloud sync across devices' },
];

const BUSINESS_FEATURES = [
  { icon: 'infinite-outline', text: 'Unlimited dishes' },
  { icon: 'leaf-outline', text: 'Unlimited library items' },
  { icon: 'trending-up-outline', text: 'Ingredient price history' },
  { icon: 'download-outline', text: 'Download cost sheets & library' },
  { icon: 'cloud-outline', text: 'Cloud sync across devices' },
];

const REASON_TEXT = {
  recipe: C.paywall.recipe,
  ingredient: C.paywall.ingredient,
  priceHistory: C.paywall.priceHistory,
  export: C.paywall.export,
  upgrade: C.paywall.upgrade,
  changePlan: C.paywall.changePlan,
};

export function PaywallModal({ visible, onClose, reason = 'upgrade', mode = 'upgrade' }) {
  const userId = useAuthStore((s) => s.user?.id);
  const { tier } = useSubscription();
  // Hobbyist is the first offer; someone already on Hobbyist is shown the step up to Business
  const defaultPlan = tier === 'hobbyist' ? 'business' : 'hobbyist';

  // Defaults: Hobbyist tab + monthly (lower sticker shock; yearly via switch)
  const [selectedPlan, setSelectedPlan] = useState(defaultPlan);
  const [billing, setBilling] = useState('monthly');
  const [currentBilling, setCurrentBilling] = useState(null);
  const [packages, setPackages] = useState({
    hobbyist: { monthly: null, annual: null },
    business: { monthly: null, annual: null },
  });
  const [packagesLoaded, setPackagesLoaded] = useState(false);
  const [purchasing, setPurchasing] = useState(false);
  const [restoring, setRestoring] = useState(false);

  const isChangePlan = mode === 'changePlan';
  const isAnnual = billing === 'annual';

  const hobbyistAvailable = Boolean(
    packages.hobbyist.monthly || packages.hobbyist.annual,
  );
  const businessAvailable = Boolean(
    packages.business.monthly || packages.business.annual,
  );

  useEffect(() => {
    if (!visible) return;

    track(AnalyticsEvents.PAYWALL_VIEWED, { reason, mode });

    setSelectedPlan(defaultPlan);
    setBilling('monthly');
    setPackagesLoaded(false);

    getPaidPackages().then((result) => {
      setPackages(result);
      setPackagesLoaded(true);
    });

    if (isChangePlan) {
      fetchHobbyistEntitlementStatus().then((status) => {
        if (status.billingPeriod) {
          setCurrentBilling(status.billingPeriod);
          // Offer the other period by default when changing plan
          setBilling(status.billingPeriod === 'monthly' ? 'annual' : 'monthly');
        } else {
          setCurrentBilling(null);
          setBilling('monthly');
        }
      });
    } else {
      setCurrentBilling(null);
    }
  // defaultPlan is read when the paywall opens; a tier change while it is open should not reset it
  }, [visible, isChangePlan, reason, mode]); // eslint-disable-line react-hooks/exhaustive-deps

  const hobbyistPrices = planPrices(packages.hobbyist, packagesLoaded, HOBBYIST_USD);
  const businessPrices = planPrices(packages.business, packagesLoaded, BUSINESS_USD);
  const activePrices = selectedPlan === 'hobbyist' ? hobbyistPrices : businessPrices;
  const features = selectedPlan === 'hobbyist' ? HOBBYIST_FEATURES : BUSINESS_FEATURES;
  const badge = selectedPlan === 'hobbyist' ? 'Best for getting started' : 'Unlimited';
  const planLabel = selectedPlan === 'hobbyist' ? 'Hobbyist' : 'Business';

  const selectedPkg = packages[selectedPlan]?.[isAnnual ? 'annual' : 'monthly'] ?? null;
  const planPeriodAvailable = Boolean(selectedPkg);
  const planHasAnyPackage = selectedPlan === 'hobbyist' ? hobbyistAvailable : businessAvailable;

  const isSamePlan = isChangePlan
    && currentBilling
    && billing === currentBilling
    && selectedPlan === 'business';

  const subscribeLabel = (() => {
    if (purchasing) return 'Processing…';
    if (!planHasAnyPackage) return `${planLabel} coming soon`;
    if (!planPeriodAvailable) {
      return isAnnual ? 'Yearly not available' : 'Monthly not available';
    }
    if (isSamePlan) return 'Already on this plan';
    const price = isAnnual ? `${activePrices.annual}/yr` : `${activePrices.monthly}/mo`;
    if (isChangePlan) return `Switch · ${price}`;
    return `Subscribe · ${price}`;
  })();

  const handleClose = () => {
    track(AnalyticsEvents.PAYWALL_DISMISSED, { reason, mode });
    onClose();
  };

  const handleSubscribe = async () => {
    track(AnalyticsEvents.PAYWALL_SUBSCRIBE_TAPPED, {
      reason,
      mode,
      plan: selectedPlan,
      billing: isAnnual ? 'annual' : 'monthly',
      packages_loaded: Boolean(selectedPkg),
      same_plan: Boolean(isSamePlan),
    });
    if (isSamePlan) return;

    if (!planPeriodAvailable || !selectedPkg) {
      showAppAlert({
        title: 'Not Available Yet',
        message: planHasAnyPackage
          ? `Try the other billing option, or switch tabs.`
          : 'Subscription packages could not be loaded. Please try again.',
        variant: 'warning',
      });
      return;
    }
    if (!userId) {
      showAppAlert({
        title: 'Sign In Required',
        message: 'Please sign in before subscribing.',
        variant: 'warning',
      });
      return;
    }

    setPurchasing(true);
    track(AnalyticsEvents.PAYWALL_PURCHASE_STARTED, {
      reason,
      mode,
      plan: selectedPlan,
      billing: isAnnual ? 'annual' : 'monthly',
    });
    try {
      await identifyRevenueCatUser(userId);
      const result = await purchasePackage(selectedPkg);

      if (result.success) {
        track(AnalyticsEvents.PAYWALL_PURCHASE_COMPLETED, {
          reason,
          mode,
          plan: selectedPlan,
          billing: isAnnual ? 'annual' : 'monthly',
        });
        await refreshSubscriptionState(userId);
        if (isChangePlan) {
          showAppAlert({
            title: 'Plan Updated',
            message: `You're now on the ${isAnnual ? 'annual' : 'monthly'} ${planLabel} plan. Billing changes are handled by the App Store or Play Store.`,
            variant: 'success',
            onPrimary: handleClose,
          });
        } else {
          showAppAlert({
            title: `Welcome to ${planLabel}!`,
            message: selectedPlan === 'business'
              ? 'Unlimited dishes, library items, downloads, and price history are now unlocked.'
              : `You’re set with up to ${HOBBYIST_RECIPE_LIMIT} dishes and ${HOBBYIST_INGREDIENT_LIMIT} library items, plus downloads and price history.`,
            variant: 'success',
            onPrimary: handleClose,
          });
        }
      } else if (result.cancelled) {
        track(AnalyticsEvents.PAYWALL_PURCHASE_CANCELLED, { reason, mode, plan: selectedPlan });
      } else {
        track(AnalyticsEvents.PAYWALL_PURCHASE_FAILED, {
          reason,
          mode,
          plan: selectedPlan,
          message: result.error ?? 'unknown',
        });
        showAppAlert({
          title: 'Purchase Failed',
          message: result.error ?? 'Something went wrong. Please try again.',
          variant: 'error',
        });
      }
    } finally {
      setPurchasing(false);
    }
  };

  const handleRestore = async () => {
    if (!userId) {
      showAppAlert({
        title: 'Sign In Required',
        message: 'Please sign in before restoring purchases.',
        variant: 'warning',
      });
      return;
    }
    setRestoring(true);
    track(AnalyticsEvents.PAYWALL_RESTORE_STARTED, { reason, mode });
    try {
      await identifyRevenueCatUser(userId);
      const result = await restorePurchases();

      if (result.success) {
        track(AnalyticsEvents.PAYWALL_RESTORE_COMPLETED, { reason, mode });
        await refreshSubscriptionState(userId);
        showAppAlert({
          title: 'Restored',
          message: 'Your subscription has been restored.',
          variant: 'success',
          onPrimary: handleClose,
        });
      } else if (result.error) {
        track(AnalyticsEvents.PAYWALL_RESTORE_FAILED, {
          reason,
          mode,
          message: result.error,
        });
        showAppAlert({
          title: 'Restore Failed',
          message: result.error,
          variant: 'error',
        });
      } else {
        track(AnalyticsEvents.PAYWALL_RESTORE_EMPTY, { reason, mode });
        showAppAlert({
          title: 'Nothing to Restore',
          message: 'No active subscription found for this account.',
          variant: 'info',
        });
      }
    } finally {
      setRestoring(false);
    }
  };

  const handleTabChange = (plan) => {
    if (plan === selectedPlan) return;
    track(AnalyticsEvents.PAYWALL_BILLING_TOGGLED, { reason, mode, plan });
    setSelectedPlan(plan);
  };

  const handleYearlyToggle = (yearlyOn) => {
    const next = yearlyOn ? 'annual' : 'monthly';
    if (next === billing) return;
    track(AnalyticsEvents.PAYWALL_BILLING_TOGGLED, {
      reason,
      mode,
      billing: next,
    });
    setBilling(next);
  };

  const modalTitle = isChangePlan ? 'Change Your Plan' : 'Choose a plan';
  const reasonText = REASON_TEXT[reason] ?? REASON_TEXT.upgrade;
  const priceMain = isAnnual ? activePrices.annual : activePrices.monthly;
  const pricePer = isAnnual ? '/yr' : '/mo';
  const showReason = reason !== 'upgrade' && reason !== 'changePlan';

  return (
    <Modal
      visible={visible}
      onClose={handleClose}
      title={modalTitle}
      scrollable={false}
      footer={(
        <>
          <View style={styles.linkRow}>
            <TouchableOpacity onPress={handleClose} hitSlop={8} style={styles.linkBtn}>
              <Text style={styles.linkPrimary}>{isChangePlan ? 'Cancel' : 'Maybe later'}</Text>
            </TouchableOpacity>
            {!isChangePlan ? (
              <>
                <Text style={styles.linkDot}>·</Text>
                <TouchableOpacity onPress={handleRestore} disabled={restoring} hitSlop={8} style={styles.linkBtn}>
                  <Text style={styles.linkSecondary}>{restoring ? 'Restoring…' : 'Restore'}</Text>
                </TouchableOpacity>
              </>
            ) : null}
          </View>
          <SubscriptionLegalNotice compact />
        </>
      )}
    >
      {showReason ? <Text style={styles.reason}>{reasonText}</Text> : null}

      {isChangePlan && currentBilling ? (
        <Text style={styles.currentPlanText}>
          Current: {currentBilling === 'annual' ? 'Annual' : 'Monthly'}
        </Text>
      ) : null}

      <View style={styles.tabWrap}>
        <TouchableOpacity
          style={[styles.tabBtn, selectedPlan === 'hobbyist' && styles.tabBtnActive]}
          onPress={() => handleTabChange('hobbyist')}
          activeOpacity={0.85}
          accessibilityRole="tab"
          accessibilityState={{ selected: selectedPlan === 'hobbyist' }}
        >
          <Text style={[styles.tabText, selectedPlan === 'hobbyist' && styles.tabTextActive]}>
            Hobbyist
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabBtn, selectedPlan === 'business' && styles.tabBtnActive]}
          onPress={() => handleTabChange('business')}
          activeOpacity={0.85}
          accessibilityRole="tab"
          accessibilityState={{ selected: selectedPlan === 'business' }}
        >
          <Text style={[styles.tabText, selectedPlan === 'business' && styles.tabTextActive]}>
            Business
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.yearlyRow}>
        <Text style={styles.yearlyLabel}>
          Pay yearly
          {activePrices.savingsPercent ? (
            <Text style={styles.yearlyHint}>  · Save {activePrices.savingsPercent}%</Text>
          ) : null}
        </Text>
        <Switch
          value={isAnnual}
          onValueChange={handleYearlyToggle}
          trackColor={{ false: COLORS.border, true: COLORS.primaryLight }}
          thumbColor={isAnnual ? COLORS.primary : COLORS.surface}
          ios_backgroundColor={COLORS.border}
          accessibilityLabel="Pay yearly"
        />
      </View>

      {isSamePlan ? (
        <Text style={styles.samePlanHint}>Turn off yearly or switch tabs to change plans.</Text>
      ) : null}

      <View style={[styles.planCard, !planHasAnyPackage && styles.planCardMuted]}>
        <View style={styles.planHeader}>
          <View style={styles.planTitleBlock}>
            <Text style={styles.planName}>{planLabel}</Text>
            <Text style={styles.planBadge}>
              {badge}
              {isAnnual ? ` · ${activePrices.annualPerMonth}/mo` : ''}
            </Text>
          </View>
          <View style={styles.priceWrap}>
            <Text style={styles.planPrice}>{priceMain}</Text>
            <Text style={styles.planPricePer}>{pricePer}</Text>
          </View>
        </View>

        {!planHasAnyPackage ? (
          <Text style={styles.unavailableNote}>Coming soon in the App Store / Play Store</Text>
        ) : !planPeriodAvailable ? (
          <Text style={styles.unavailableNote}>
            {isAnnual ? 'Yearly' : 'Monthly'} isn’t available for this plan yet
          </Text>
        ) : null}

        <View style={styles.divider} />

        {features.map((f) => (
          <View key={f.text} style={styles.featureRow}>
            <Ionicons name={f.icon} size={14} color={COLORS.primary} style={{ marginRight: 6 }} />
            <Text style={styles.featureText}>{f.text}</Text>
          </View>
        ))}

        <Button
          title={subscribeLabel}
          onPress={handleSubscribe}
          loading={purchasing}
          disabled={isSamePlan || !planPeriodAvailable}
          size="md"
          style={styles.subscribeBtn}
        />
      </View>

      {isChangePlan ? (
        <Text style={styles.prorationNote}>
          Plan changes are handled by Apple or Google (proration may apply).
        </Text>
      ) : null}
    </Modal>
  );
}

const styles = StyleSheet.create({
  reason: {
    fontSize: FONT_SIZE.xs,
    color: COLORS.textSecondary,
    marginBottom: SPACING.sm,
    textAlign: 'center',
    lineHeight: 16,
  },
  currentPlanText: {
    fontSize: FONT_SIZE.xs,
    fontWeight: '600',
    color: COLORS.primaryDark,
    textAlign: 'center',
    marginBottom: SPACING.sm,
  },
  tabWrap: {
    flexDirection: 'row',
    backgroundColor: COLORS.surfaceAlt,
    borderRadius: RADIUS.md,
    padding: 3,
    marginBottom: SPACING.sm,
  },
  tabBtn: {
    flex: 1,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADIUS.sm,
    paddingVertical: 8,
  },
  tabBtnActive: {
    backgroundColor: COLORS.surface,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 1.5,
    elevation: 1,
  },
  tabText: {
    fontSize: FONT_SIZE.sm,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  tabTextActive: {
    color: COLORS.primaryDark,
    fontWeight: '800',
  },
  yearlyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 40,
    marginBottom: SPACING.sm,
    paddingHorizontal: 2,
  },
  yearlyLabel: {
    fontSize: FONT_SIZE.sm,
    fontWeight: '700',
    color: COLORS.text,
    flex: 1,
    paddingRight: SPACING.sm,
  },
  yearlyHint: {
    fontSize: FONT_SIZE.xs,
    fontWeight: '600',
    color: COLORS.primary,
  },
  samePlanHint: {
    fontSize: FONT_SIZE.xs,
    color: COLORS.warning,
    textAlign: 'center',
    marginBottom: SPACING.sm,
  },
  planCard: {
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    backgroundColor: '#F0FDF4',
  },
  planCardMuted: {
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceAlt,
  },
  planHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: SPACING.sm,
  },
  planTitleBlock: {
    flex: 1,
    paddingRight: SPACING.sm,
  },
  planName: { fontSize: FONT_SIZE.md, fontWeight: '800', color: COLORS.primaryDark },
  planBadge: { fontSize: FONT_SIZE.xs, color: COLORS.textSecondary, marginTop: 2 },
  unavailableNote: {
    fontSize: FONT_SIZE.xs,
    color: COLORS.warning,
    fontWeight: '600',
    marginTop: SPACING.xs,
  },
  priceWrap: { alignItems: 'flex-end' },
  planPrice: { fontSize: FONT_SIZE.lg, fontWeight: '800', color: COLORS.primary },
  planPricePer: { fontSize: FONT_SIZE.xs, color: COLORS.textSecondary, alignSelf: 'flex-end' },
  divider: { height: 1, backgroundColor: '#BBF7D0', marginVertical: SPACING.sm },
  featureRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 2 },
  featureText: { fontSize: FONT_SIZE.sm, color: COLORS.primaryDark, fontWeight: '500', flex: 1 },
  subscribeBtn: { marginTop: SPACING.md },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 6,
    minHeight: 36,
  },
  linkBtn: { paddingVertical: 6, paddingHorizontal: 4 },
  linkPrimary: { fontSize: FONT_SIZE.sm, fontWeight: '600', color: COLORS.primary },
  linkSecondary: { fontSize: FONT_SIZE.sm, color: COLORS.textTertiary },
  linkDot: { fontSize: FONT_SIZE.sm, color: COLORS.textTertiary },
  prorationNote: {
    fontSize: 11,
    color: COLORS.textTertiary,
    textAlign: 'center',
    lineHeight: 14,
    marginTop: SPACING.sm,
  },
});
