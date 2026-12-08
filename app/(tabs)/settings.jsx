import { useRouter, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, FlatList, Linking, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Modal } from '../../components/ui/Modal';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { PaywallModal } from '../../components/paywall/PaywallModal';
import useAuthStore from '../../stores/authStore';
import useSettingsStore from '../../stores/settingsStore';
import useRecipeStore from '../../stores/recipeStore';
import useIngredientStore from '../../stores/ingredientStore';
import { useSubscription } from '../../hooks/useSubscription';
import { identifyRevenueCatUser, openManageSubscriptions, restorePurchases } from '../../lib/revenuecat';
import { refreshSubscriptionState } from '../../lib/subscriptionSync';
import { showAppAlert } from '../../lib/appAlert';
import { DECIMAL_KEYBOARD, foodCostPercentError, formatSubscriptionDate, parseDecimal } from '../../utils/format';
import { searchCurrencies } from '../../constants/currencies';
import { UNIT_SYSTEMS } from '../../constants/units';
import { PRIVACY_POLICY_URL, TERMS_URL } from '../../constants/legal';
import { FOOD_COST_COPY as C } from '../../constants/copy';
import { HOBBYIST_INGREDIENT_LIMIT, HOBBYIST_RECIPE_LIMIT } from '../../constants/subscription';
import { track, AnalyticsEvents } from '../../lib/analytics';
import { openStoreListing } from '../../lib/storeReview';
import { submitAppFeedback } from '../../lib/feedback';
import { checkAppUpdateAvailable } from '../../lib/appVersion';
import { FeedbackFormModal } from '../../components/review/FeedbackFormModal';
import { COLORS, FONT_SIZE, RADIUS, SPACING } from '../../constants/theme';

export default function SettingsScreen() {
  const router = useRouter();
  const { user, signOut, deleteAccount } = useAuthStore();
  const { settings, updateSettings } = useSettingsStore();
  const {
    tier,
    isFree,
    isHobbyist,
    isBusiness,
    isCancelled,
    expiresAt,
    billingPeriod,
    recipeLimit,
    ingredientLimit,
  } = useSubscription();
  const recipes = useRecipeStore((s) => s.recipes);
  const fetchRecipes = useRecipeStore((s) => s.fetchRecipes);
  const ingredients = useIngredientStore((s) => s.ingredients);
  const fetchIngredients = useIngredientStore((s) => s.fetchIngredients);
  const ingredientsHydrated = useIngredientStore((s) => s.hydrated);
  const recipesHydrated = useRecipeStore((s) => s.hydrated);

  const [showCurrencyModal, setShowCurrencyModal] = useState(false);
  const [currencySearch, setCurrencySearch] = useState('');
  const currencyResults = useMemo(() => searchCurrencies(currencySearch), [currencySearch]);

  useEffect(() => {
    if (!showCurrencyModal) setCurrencySearch('');
  }, [showCurrencyModal]);
  const [showUnitSystemModal, setShowUnitSystemModal] = useState(false);
  const [showCurrencyWarning, setShowCurrencyWarning] = useState(false);
  const [pendingCurrency, setPendingCurrency] = useState(null);
  const [showFoodCostModal, setShowFoodCostModal] = useState(false);
  const [showSignOutConfirm, setShowSignOutConfirm] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showPaywall, setShowPaywall] = useState(false);
  const [paywallMode, setPaywallMode] = useState('upgrade');
  const [foodCostInput, setFoodCostInput] = useState(String(settings.default_food_cost_percent));
  const [foodCostError, setFoodCostError] = useState('');
  const [saving, setSaving] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [managing, setManaging] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [feedbackSubmitting, setFeedbackSubmitting] = useState(false);
  const [appUpdate, setAppUpdate] = useState(null);
  const pendingManageRefresh = useRef(false);

  const recipeCount = recipes.length;
  const ingredientCount = ingredients.length;
  const usageReady = recipesHydrated && ingredientsHydrated;

  useEffect(() => {
    if (user?.id) {
      fetchRecipes();
      fetchIngredients();
    }
  }, [user?.id, fetchRecipes, fetchIngredients]);

  useFocusEffect(
    useCallback(() => {
      if (!user?.id) return undefined;
      if (pendingManageRefresh.current) {
        pendingManageRefresh.current = false;
        refreshSubscriptionState(user.id, { showAlerts: true });
      }

      let cancelled = false;
      (async () => {
        const result = await checkAppUpdateAvailable();
        if (!cancelled) setAppUpdate(result);
      })();

      return () => {
        cancelled = true;
      };
    }, [user?.id]),
  );

  const applyCurrency = async (currency) => {
    setShowCurrencyModal(false);
    setShowCurrencyWarning(false);
    setPendingCurrency(null);
    track(AnalyticsEvents.SETTINGS_CURRENCY_CHANGED, {
      from: settings.currency,
      to: currency.code,
    });
    await updateSettings(user.id, { currency: currency.code, currency_symbol: currency.symbol });
  };

  const handleSelectCurrency = (currency) => {
    if (currency.code === settings.currency) {
      setShowCurrencyModal(false);
      return;
    }

    if (recipeCount > 0) {
      setPendingCurrency(currency);
      setShowCurrencyWarning(true);
      return;
    }

    applyCurrency(currency);
  };

  const handleCancelCurrencyWarning = () => {
    setShowCurrencyWarning(false);
    setPendingCurrency(null);
  };

  const handleSelectUnitSystem = async (system) => {
    if (system.value === settings.unit_system) {
      setShowUnitSystemModal(false);
      return;
    }
    setShowUnitSystemModal(false);
    track(AnalyticsEvents.SETTINGS_UNIT_SYSTEM_CHANGED, {
      from: settings.unit_system,
      to: system.value,
    });
    await updateSettings(user.id, { unit_system: system.value });
  };

  const unitSystemLabel = UNIT_SYSTEMS.find((s) => s.value === settings.unit_system)?.label ?? 'Metric';

  const handleSaveFoodCost = async () => {
    const error = foodCostPercentError(foodCostInput);
    if (error) {
      setFoodCostError(error);
      return;
    }
    const val = parseDecimal(foodCostInput);
    setFoodCostError('');
    setSaving(true);
    const previous = settings.default_food_cost_percent;
    await updateSettings(user.id, { default_food_cost_percent: val });
    track(AnalyticsEvents.SETTINGS_FOOD_COST_TARGET_CHANGED, {
      from: previous,
      to: val,
    });
    setSaving(false);
    setShowFoodCostModal(false);
  };

  const billingLabel = billingPeriod === 'annual'
    ? 'Billed annually'
    : billingPeriod === 'monthly'
      ? 'Billed monthly'
      : null;

  const openUpgradePaywall = () => {
    track(AnalyticsEvents.SETTINGS_UPGRADE_TAPPED, { tier });
    setPaywallMode('upgrade');
    setShowPaywall(true);
  };

  const openChangePlanPaywall = () => {
    track(AnalyticsEvents.SETTINGS_SUBSCRIPTION_TAPPED, { tier, billing_period: billingPeriod });
    setPaywallMode('changePlan');
    setShowPaywall(true);
  };

  const handleRestorePurchases = async () => {
    if (!user?.id) return;
    track(AnalyticsEvents.SETTINGS_RESTORE_PURCHASES_TAPPED);
    setRestoring(true);
    try {
      await identifyRevenueCatUser(user.id);
      const result = await restorePurchases();
      if (result.success) {
        await refreshSubscriptionState(user.id);
        showAppAlert({
          title: 'Restored',
          message: 'Your Hobbyist subscription has been restored.',
          variant: 'success',
        });
      } else if (result.error) {
        showAppAlert({
          title: 'Restore Failed',
          message: result.error,
          variant: 'error',
        });
      } else {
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

  const handleManageSubscription = async () => {
    if (!user?.id) return;
    setManaging(true);
    try {
      await identifyRevenueCatUser(user.id);
      const result = await openManageSubscriptions();
      if (result.success) {
        pendingManageRefresh.current = true;
      } else {
        showAppAlert({
          title: 'Manage Subscription',
          message: result.error ?? 'Could not open subscription settings.',
          variant: 'warning',
          primaryLabel: 'OK',
          secondaryLabel: 'Restore Purchases',
          onSecondary: handleRestorePurchases,
        });
      }
    } finally {
      setManaging(false);
    }
  };

  const handleDeleteAccount = async () => {
    setDeleting(true);
    try {
      const { error } = await deleteAccount();
      if (error) {
        setShowDeleteConfirm(false);
      }
    } finally {
      setDeleting(false);
    }
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
      setShowSignOutConfirm(false);
    } finally {
      setSigningOut(false);
    }
  };

  const openLegalLink = async (url) => {
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert('Could not open link', 'Please try again later.');
    }
  };

  const handleRateApp = async () => {
    track(AnalyticsEvents.SETTINGS_RATE_TAPPED);
    const ok = await openStoreListing();
    if (!ok) {
      Alert.alert('Could not open store', 'Please try again later.');
    }
  };

  const handleUpdateApp = async () => {
    track(AnalyticsEvents.SETTINGS_UPDATE_TAPPED, {
      installed: appUpdate?.installedVersion,
      latest: appUpdate?.latestVersion,
    });
    const ok = await openStoreListing();
    if (!ok) {
      Alert.alert('Could not open store', 'Please try again later.');
    }
  };

  const handleOpenFeedback = () => {
    track(AnalyticsEvents.SETTINGS_FEEDBACK_TAPPED);
    setShowFeedbackModal(true);
  };

  const handleSubmitFeedback = async ({ message }) => {
    setFeedbackSubmitting(true);
    try {
      const { error } = await submitAppFeedback({
        userId: user?.id,
        message,
        source: 'settings',
      });
      if (error) {
        showAppAlert({ title: 'Could not send', message: error, variant: 'error' });
        return;
      }
      track(AnalyticsEvents.REVIEW_FEEDBACK_SUBMITTED, { source: 'settings' });
      setShowFeedbackModal(false);
      showAppAlert({
        title: 'Thanks',
        message: 'We got your feedback.',
        variant: 'success',
      });
    } finally {
      setFeedbackSubmitting(false);
    }
  };

  const tierLabel = isBusiness ? 'Business' : isHobbyist ? 'Hobbyist' : 'Free';
  const tierColor = isFree ? COLORS.textSecondary : COLORS.primary;
  const tierBg = isFree ? COLORS.surfaceAlt : '#D1FAE5';
  const paidPlanName = isBusiness ? 'Business Plan' : 'Hobbyist Plan';

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.title}>Settings</Text>

        {appUpdate?.updateAvailable ? (
          <TouchableOpacity
            style={styles.updateBanner}
            onPress={handleUpdateApp}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Update CostMyDish"
          >
            <View style={styles.updateIconWrap}>
              <Ionicons name="arrow-up-circle" size={28} color={COLORS.primary} />
            </View>
            <View style={styles.updateCopy}>
              <Text style={styles.updateTitle}>Update available</Text>
              <Text style={styles.updateBody}>
                {appUpdate.message
                  ?? `You’re on ${appUpdate.installedVersion}. Version ${appUpdate.latestVersion} is ready — tap to update.`}
              </Text>
              <Text style={styles.updateMeta}>
                {appUpdate.installedVersion} → {appUpdate.latestVersion}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={COLORS.primary} />
          </TouchableOpacity>
        ) : null}

        {/* Account */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>ACCOUNT</Text>
          <View style={styles.card}>
            <View style={styles.row}>
              <View style={styles.rowLeft}>
                <Ionicons name="mail-outline" size={18} color={COLORS.textSecondary} />
                <Text style={styles.rowLabel}>Email</Text>
              </View>
              <Text style={styles.rowValue} numberOfLines={1}>{user?.email ?? '—'}</Text>
            </View>
            <View style={[styles.row, styles.rowBorder]}>
              <View style={styles.rowLeft}>
                <Ionicons name="star-outline" size={18} color={COLORS.textSecondary} />
                <Text style={styles.rowLabel}>Plan</Text>
              </View>
              <View style={[styles.tierBadge, { backgroundColor: tierBg }]}>
                <Text style={[styles.tierText, { color: tierColor }]}>{tierLabel}</Text>
              </View>
            </View>
            <TouchableOpacity style={[styles.row, styles.rowBorder]} onPress={() => router.push('/change-password')}>
              <View style={styles.rowLeft}>
                <Ionicons name="lock-closed-outline" size={18} color={COLORS.textSecondary} />
                <Text style={styles.rowLabel}>Change password</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={COLORS.textTertiary} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Subscription */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>SUBSCRIPTION</Text>

          {isFree || isHobbyist ? (
            <View style={styles.subCard}>
              <View style={styles.subCardHeader}>
                <View>
                  <Text style={styles.subPlanName}>{isHobbyist ? 'Hobbyist Plan' : 'Free Plan'}</Text>
                  <Text style={styles.subPlanNote}>
                    {isHobbyist ? (billingLabel ?? 'Capped dishes & library') : 'Limited features'}
                  </Text>
                </View>
                <View style={[styles.tierBadge, { backgroundColor: tierBg }]}>
                  <Text style={[styles.tierText, { color: tierColor }]}>
                    {isHobbyist ? 'Active' : tierLabel}
                  </Text>
                </View>
              </View>

              {isHobbyist && isCancelled && expiresAt ? (
                <View style={styles.cancelBanner}>
                  <Ionicons name="information-circle-outline" size={18} color={COLORS.warning} />
                  <Text style={styles.cancelBannerText}>
                    Cancelled — access until {formatSubscriptionDate(expiresAt)}
                  </Text>
                </View>
              ) : null}

              <View style={styles.usageRow}>
                <View style={styles.usageLabelRow}>
                  <Text style={styles.usageLabel}>{C.settings.usageDishes}</Text>
                  <Text style={styles.usageCount}>
                    {usageReady ? `${recipeCount} / ${recipeLimit}` : '…'}
                  </Text>
                </View>
                <View style={styles.usageBar}>
                  <View style={[
                    styles.usageBarFill,
                    { width: usageReady ? `${Math.min((recipeCount / recipeLimit) * 100, 100)}%` : '0%' },
                    usageReady && recipeCount >= recipeLimit && { backgroundColor: COLORS.error },
                  ]} />
                </View>
              </View>

              <View style={styles.usageRow}>
                <View style={styles.usageLabelRow}>
                  <Text style={styles.usageLabel}>{C.settings.usageLibrary}</Text>
                  <Text style={styles.usageCount}>
                    {usageReady ? `${ingredientCount} / ${ingredientLimit}` : '…'}
                  </Text>
                </View>
                <View style={styles.usageBar}>
                  <View style={[
                    styles.usageBarFill,
                    { width: usageReady ? `${Math.min((ingredientCount / ingredientLimit) * 100, 100)}%` : '0%' },
                    usageReady && ingredientCount >= ingredientLimit && { backgroundColor: COLORS.error },
                  ]} />
                </View>
              </View>

              {isHobbyist ? (
                <>
                  {[
                    `Up to ${HOBBYIST_RECIPE_LIMIT} dishes & ${HOBBYIST_INGREDIENT_LIMIT} library items`,
                    'Ingredient price history',
                    'Download cost sheets & library',
                    'Cloud sync across devices',
                  ].map((f) => (
                    <View key={f} style={styles.featureRow}>
                      <Ionicons name="checkmark-circle" size={16} color={COLORS.primary} style={{ marginRight: SPACING.sm }} />
                      <Text style={styles.featureText}>{f}</Text>
                    </View>
                  ))}

                  <TouchableOpacity style={styles.upgradeBtn} onPress={openUpgradePaywall} activeOpacity={0.85}>
                    <Ionicons name="rocket-outline" size={18} color={COLORS.surface} style={{ marginRight: SPACING.sm }} />
                    <Text style={styles.upgradeBtnText}>Upgrade to Business</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.manageRow}
                    onPress={openChangePlanPaywall}
                    disabled={managing || restoring}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.manageText}>Change plan (monthly / annual)</Text>
                    <Ionicons name="swap-horizontal-outline" size={16} color={COLORS.textTertiary} />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.manageRow}
                    onPress={handleManageSubscription}
                    disabled={managing || restoring}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.manageText}>Manage subscription</Text>
                    {managing ? (
                      <ActivityIndicator size="small" color={COLORS.primary} />
                    ) : (
                      <Ionicons name="chevron-forward" size={16} color={COLORS.textTertiary} />
                    )}
                  </TouchableOpacity>
                </>
              ) : (
                <TouchableOpacity style={styles.upgradeBtn} onPress={openUpgradePaywall} activeOpacity={0.85}>
                  <Ionicons name="rocket-outline" size={18} color={COLORS.surface} style={{ marginRight: SPACING.sm }} />
                  <Text style={styles.upgradeBtnText}>Choose a plan</Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                style={isHobbyist ? styles.restoreRow : styles.restoreRowFree}
                onPress={handleRestorePurchases}
                disabled={restoring || managing}
                activeOpacity={0.7}
              >
                <Text style={styles.manageText}>Restore purchases</Text>
                {restoring ? (
                  <ActivityIndicator size="small" color={COLORS.primary} />
                ) : (
                  <Ionicons name="refresh-outline" size={16} color={COLORS.textTertiary} />
                )}
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.subCard}>
              <View style={styles.subCardHeader}>
                <View>
                  <Text style={styles.subPlanName}>{paidPlanName}</Text>
                  <Text style={styles.subPlanNote}>
                    {billingLabel ?? 'Unlimited dishes & library'}
                  </Text>
                </View>
                <View style={[styles.tierBadge, { backgroundColor: tierBg }]}>
                  <Text style={[styles.tierText, { color: tierColor }]}>Active</Text>
                </View>
              </View>

              {isCancelled && expiresAt ? (
                <View style={styles.cancelBanner}>
                  <Ionicons name="information-circle-outline" size={18} color={COLORS.warning} />
                  <Text style={styles.cancelBannerText}>
                    Cancelled — access until {formatSubscriptionDate(expiresAt)}
                  </Text>
                </View>
              ) : null}

              {[
                'Unlimited dishes & library items',
                'Ingredient price history',
                'Download cost sheets & library',
                'Cloud sync across devices',
              ].map((f) => (
                <View key={f} style={styles.featureRow}>
                  <Ionicons name="checkmark-circle" size={16} color={COLORS.primary} style={{ marginRight: SPACING.sm }} />
                  <Text style={styles.featureText}>{f}</Text>
                </View>
              ))}

              <TouchableOpacity
                style={styles.manageRow}
                onPress={openChangePlanPaywall}
                disabled={managing || restoring}
                activeOpacity={0.7}
              >
                <Text style={styles.manageText}>Change plan (monthly / annual)</Text>
                <Ionicons name="swap-horizontal-outline" size={16} color={COLORS.textTertiary} />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.manageRow}
                onPress={handleManageSubscription}
                disabled={managing || restoring}
                activeOpacity={0.7}
              >
                <Text style={styles.manageText}>Manage subscription</Text>
                {managing ? (
                  <ActivityIndicator size="small" color={COLORS.primary} />
                ) : (
                  <Ionicons name="chevron-forward" size={16} color={COLORS.textTertiary} />
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.restoreRow}
                onPress={handleRestorePurchases}
                disabled={managing || restoring}
                activeOpacity={0.7}
              >
                <Text style={styles.manageText}>Restore purchases</Text>
                {restoring ? (
                  <ActivityIndicator size="small" color={COLORS.primary} />
                ) : (
                  <Ionicons name="refresh-outline" size={16} color={COLORS.textTertiary} />
                )}
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Preferences */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>PREFERENCES</Text>
          <View style={styles.card}>
            <TouchableOpacity style={styles.row} onPress={() => setShowCurrencyModal(true)}>
              <View style={styles.rowLeft}>
                <Ionicons name="cash-outline" size={18} color={COLORS.textSecondary} />
                <Text style={styles.rowLabel}>Currency</Text>
              </View>
              <View style={styles.rowRight}>
                <Text style={styles.rowValue}>{settings.currency} ({settings.currency_symbol})</Text>
                <Ionicons name="chevron-forward" size={16} color={COLORS.textTertiary} />
              </View>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.row, styles.rowBorder]}
              onPress={() => setShowUnitSystemModal(true)}
            >
              <View style={styles.rowLeft}>
                <Ionicons name="scale-outline" size={18} color={COLORS.textSecondary} />
                <Text style={styles.rowLabel}>Unit system</Text>
              </View>
              <View style={styles.rowRight}>
                <Text style={styles.rowValue}>{unitSystemLabel}</Text>
                <Ionicons name="chevron-forward" size={16} color={COLORS.textTertiary} />
              </View>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.row, styles.rowBorder]}
              onPress={() => { setFoodCostInput(String(settings.default_food_cost_percent)); setFoodCostError(''); setShowFoodCostModal(true); }}
            >
              <View style={styles.rowLeft}>
                <Ionicons name="pie-chart-outline" size={18} color={COLORS.textSecondary} />
                <Text style={styles.rowLabel}>Default Food Cost %</Text>
              </View>
              <View style={styles.rowRight}>
                <Text style={styles.rowValue}>{settings.default_food_cost_percent}%</Text>
                <Ionicons name="chevron-forward" size={16} color={COLORS.textTertiary} />
              </View>
            </TouchableOpacity>
          </View>
        </View>

        {/* Help & support */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>HELP & SUPPORT</Text>
          <View style={styles.card}>
            <TouchableOpacity style={styles.supportRow} onPress={handleRateApp} activeOpacity={0.7}>
              <View style={styles.supportIconBadge}>
                <Ionicons name="star-outline" size={20} color={COLORS.primary} />
              </View>
              <View style={styles.supportLabelWrap}>
                <Text style={styles.rowLabel}>Rate CostMyDish</Text>
                <Text style={styles.supportEmail}>Open the App Store or Google Play</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={COLORS.textTertiary} />
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.supportRow, styles.rowBorder]}
              onPress={handleOpenFeedback}
              activeOpacity={0.7}
            >
              <View style={styles.supportIconBadge}>
                <Ionicons name="chatbubble-ellipses-outline" size={20} color={COLORS.primary} />
              </View>
              <View style={styles.supportLabelWrap}>
                <Text style={styles.rowLabel}>Send feedback</Text>
                <Text style={styles.supportEmail}>Questions, bugs, or ideas</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={COLORS.textTertiary} />
            </TouchableOpacity>
          </View>
          <Text style={styles.supportNote}>
            We read every message — thanks for helping us improve.
          </Text>
        </View>

        {/* Danger zone */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>ACCOUNT ACTIONS</Text>
          <View style={styles.card}>
            <TouchableOpacity style={styles.row} onPress={() => setShowSignOutConfirm(true)}>
              <View style={styles.rowLeft}>
                <Ionicons name="log-out-outline" size={18} color={COLORS.text} />
                <Text style={styles.rowLabel}>Sign Out</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={COLORS.textTertiary} />
            </TouchableOpacity>
            <TouchableOpacity style={[styles.row, styles.rowBorder]} onPress={() => setShowDeleteConfirm(true)}>
              <View style={styles.rowLeft}>
                <Ionicons name="trash-outline" size={18} color={COLORS.error} />
                <Text style={[styles.rowLabel, { color: COLORS.error }]}>Delete Account</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={COLORS.error} />
            </TouchableOpacity>
          </View>
          <Text style={styles.dangerNote}>Deleting your account permanently removes all your dishes, library items and data.</Text>
        </View>

        {/* Legal */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>LEGAL</Text>
          <View style={styles.card}>
            <TouchableOpacity style={styles.row} onPress={() => openLegalLink(PRIVACY_POLICY_URL)}>
              <View style={styles.rowLeft}>
                <Ionicons name="shield-checkmark-outline" size={18} color={COLORS.textSecondary} />
                <Text style={styles.rowLabel}>Privacy Policy</Text>
              </View>
              <Ionicons name="open-outline" size={16} color={COLORS.textTertiary} />
            </TouchableOpacity>
            <TouchableOpacity style={[styles.row, styles.rowBorder]} onPress={() => openLegalLink(TERMS_URL)}>
              <View style={styles.rowLeft}>
                <Ionicons name="document-text-outline" size={18} color={COLORS.textSecondary} />
                <Text style={styles.rowLabel}>Terms of Service</Text>
              </View>
              <Ionicons name="open-outline" size={16} color={COLORS.textTertiary} />
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>

      {/* Currency picker */}
      <Modal
        visible={showCurrencyModal}
        onClose={() => setShowCurrencyModal(false)}
        title="Select Currency"
        scrollable={false}
        overlay={showCurrencyWarning ? (
          <ConfirmModal
            inline
            visible
            onClose={handleCancelCurrencyWarning}
            onConfirm={() => pendingCurrency && applyCurrency(pendingCurrency)}
            title="Change Currency?"
            message={"Changing currency won't convert your existing dish prices.\nYou'll need to update them manually."}
            confirmLabel="Change Currency"
            cancelLabel="Cancel"
            variant="danger"
          />
        ) : null}
        onOverlayClose={handleCancelCurrencyWarning}
      >
        <View style={styles.searchBox}>
          <Ionicons name="search" size={16} color={COLORS.textTertiary} />
          <TextInput
            style={styles.searchInput}
            value={currencySearch}
            onChangeText={setCurrencySearch}
            placeholder="Search currency or country"
            placeholderTextColor={COLORS.textTertiary}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
            accessibilityLabel="Search currency or country"
          />
          {currencySearch.length > 0 ? (
            <TouchableOpacity
              onPress={() => setCurrencySearch('')}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityLabel="Clear search"
            >
              <Ionicons name="close-circle" size={18} color={COLORS.textTertiary} />
            </TouchableOpacity>
          ) : null}
        </View>
        <FlatList
          data={currencyResults}
          keyExtractor={(c) => c.code}
          style={styles.currencyList}
          keyboardShouldPersistTaps="always"
          keyboardDismissMode="on-drag"
          renderItem={({ item: c }) => (
            <TouchableOpacity
              style={[styles.currencyRow, settings.currency === c.code && styles.currencySelected]}
              onPress={() => handleSelectCurrency(c)}
            >
              <Text style={styles.currencySymbol}>{c.symbol}</Text>
              <Text style={styles.currencyLabel}>{c.label} ({c.code})</Text>
              {settings.currency === c.code && <Ionicons name="checkmark" size={18} color={COLORS.primary} />}
            </TouchableOpacity>
          )}
          ListEmptyComponent={(
            <Text style={styles.searchEmpty}>No currency matches “{currencySearch.trim()}”</Text>
          )}
        />
      </Modal>

      <Modal
        visible={showUnitSystemModal}
        onClose={() => setShowUnitSystemModal(false)}
        title="Select unit system"
        scrollable={false}
      >
        {UNIT_SYSTEMS.map((system) => (
          <TouchableOpacity
            key={system.value}
            style={[styles.currencyRow, settings.unit_system === system.value && styles.currencySelected]}
            onPress={() => handleSelectUnitSystem(system)}
          >
            <Text style={styles.currencyLabel}>{system.label}</Text>
            {settings.unit_system === system.value && <Ionicons name="checkmark" size={18} color={COLORS.primary} />}
          </TouchableOpacity>
        ))}
      </Modal>

      {/* Food cost % editor */}
      <Modal
        visible={showFoodCostModal}
        onClose={() => setShowFoodCostModal(false)}
        title="Default Food Cost %"
        scrollable={false}
        footer={<Button title="Save" onPress={handleSaveFoodCost} loading={saving} size="lg" />}
      >
        <Input
          label="Target food cost percentage"
          value={foodCostInput}
          onChangeText={(v) => { setFoodCostInput(v); setFoodCostError(''); }}
          keyboardType={DECIMAL_KEYBOARD}
          hint="Typical range: 25–35%"
          error={foodCostError}
        />
      </Modal>

      <PaywallModal
        visible={showPaywall}
        onClose={() => setShowPaywall(false)}
        reason={paywallMode === 'changePlan' ? 'changePlan' : 'upgrade'}
        mode={paywallMode}
      />

      <FeedbackFormModal
        visible={showFeedbackModal}
        variant="settings"
        loading={feedbackSubmitting}
        onClose={() => setShowFeedbackModal(false)}
        onSubmit={handleSubmitFeedback}
      />

      {/* Sign out confirm */}
      <ConfirmModal
        visible={showSignOutConfirm}
        onClose={() => setShowSignOutConfirm(false)}
        onConfirm={handleSignOut}
        title="Sign Out"
        message="You'll need to sign in again to access your dishes and library."
        confirmLabel="Sign Out"
        cancelLabel="Stay Signed In"
        variant="danger"
        loading={signingOut}
      />

      {/* Delete account confirm */}
      <ConfirmModal
        visible={showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(false)}
        onConfirm={handleDeleteAccount}
        title="Delete Account"
        message={`This will permanently delete all your dishes, library items, and account data.\n\nThis cannot be undone.`}
        confirmLabel="Yes, Delete Everything"
        cancelLabel="Keep My Account"
        variant="danger"
        loading={deleting}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  scroll: { padding: SPACING.md, paddingBottom: SPACING.xxl },
  title: { fontSize: FONT_SIZE.xl, fontWeight: '800', color: COLORS.text, marginBottom: SPACING.lg },
  section: { marginBottom: SPACING.lg },
  updateBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    marginBottom: SPACING.lg,
    gap: SPACING.sm,
  },
  updateIconWrap: {
    marginRight: SPACING.xs,
  },
  updateCopy: {
    flex: 1,
  },
  updateTitle: {
    fontSize: FONT_SIZE.base,
    fontWeight: '700',
    color: COLORS.primaryDark,
    marginBottom: 2,
  },
  updateBody: {
    fontSize: FONT_SIZE.sm,
    color: COLORS.textSecondary,
    lineHeight: 18,
  },
  updateMeta: {
    fontSize: FONT_SIZE.xs,
    color: COLORS.primary,
    fontWeight: '600',
    marginTop: SPACING.xs,
  },
  sectionLabel: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textTertiary, letterSpacing: 0.8, marginBottom: SPACING.sm },
  card: { backgroundColor: COLORS.surface, borderRadius: RADIUS.lg, borderWidth: 1, borderColor: COLORS.border, overflow: 'hidden' },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: SPACING.md, paddingVertical: SPACING.md, minHeight: 52 },
  rowBorder: { borderTopWidth: 1, borderTopColor: COLORS.border },
  rowLeft: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  rowLabel: { fontSize: FONT_SIZE.base, color: COLORS.text },
  rowValue: { fontSize: FONT_SIZE.base, color: COLORS.textSecondary, maxWidth: 180 },
  rowRight: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs },
  tierBadge: { paddingHorizontal: SPACING.sm, paddingVertical: 3, borderRadius: RADIUS.full },
  tierText: { fontSize: FONT_SIZE.sm, fontWeight: '700' },
  dangerNote: { fontSize: FONT_SIZE.xs, color: COLORS.textTertiary, marginTop: SPACING.sm, paddingHorizontal: SPACING.xs, lineHeight: 18 },
  supportNote: { fontSize: FONT_SIZE.xs, color: COLORS.textTertiary, marginTop: SPACING.sm, paddingHorizontal: SPACING.xs, lineHeight: 18 },
  supportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.md,
    minHeight: 60,
  },
  supportIconBadge: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#D1FAE5',
    marginRight: SPACING.sm + 2,
  },
  supportLabelWrap: { flex: 1, marginRight: SPACING.sm },
  supportEmail: { fontSize: FONT_SIZE.sm, color: COLORS.textSecondary, marginTop: 2 },
  currencyRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: SPACING.md, borderBottomWidth: 1, borderBottomColor: COLORS.border, gap: SPACING.md },
  currencySelected: { backgroundColor: '#F0FDF4' },
  currencyList: { maxHeight: 420 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    minHeight: 44,
    paddingHorizontal: SPACING.md,
    marginBottom: SPACING.sm,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
  },
  searchInput: { flex: 1, fontSize: FONT_SIZE.base, color: COLORS.text, paddingVertical: SPACING.sm },
  searchEmpty: {
    textAlign: 'center',
    fontSize: FONT_SIZE.sm,
    color: COLORS.textSecondary,
    paddingVertical: SPACING.lg,
  },
  currencySymbol: { minWidth: 36, fontSize: FONT_SIZE.md, fontWeight: '700', color: COLORS.primary, textAlign: 'center' },
  currencyLabel: { flex: 1, fontSize: FONT_SIZE.base, color: COLORS.text },

  // Subscription section
  subCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
  },
  subCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: SPACING.md,
  },
  subPlanName: { fontSize: FONT_SIZE.md, fontWeight: '700', color: COLORS.text },
  subPlanNote: { fontSize: FONT_SIZE.sm, color: COLORS.textSecondary, marginTop: 2 },

  // Usage bars
  usageRow: { marginBottom: SPACING.sm },
  usageLabelRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  usageLabel: { fontSize: FONT_SIZE.sm, color: COLORS.textSecondary },
  usageCount: { fontSize: FONT_SIZE.sm, fontWeight: '600', color: COLORS.text },
  usageBar: {
    height: 6,
    backgroundColor: COLORS.border,
    borderRadius: RADIUS.full,
    overflow: 'hidden',
  },
  usageBarFill: {
    height: '100%',
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.full,
  },

  // Upgrade button
  upgradeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.lg,
    paddingVertical: SPACING.sm + 2,
    marginTop: SPACING.md,
  },
  upgradeBtnText: { fontSize: FONT_SIZE.base, fontWeight: '700', color: COLORS.surface },

  // Hobbyist active features
  featureRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 3 },
  featureText: { fontSize: FONT_SIZE.sm, color: COLORS.text },
  manageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: SPACING.md,
    paddingTop: SPACING.sm,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    minHeight: 44,
  },
  restoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: SPACING.xs,
    minHeight: 44,
  },
  restoreRowFree: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: SPACING.md,
    minHeight: 44,
  },
  cancelBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: '#FEF3C7',
    borderRadius: RADIUS.md,
    padding: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  cancelBannerText: {
    flex: 1,
    fontSize: FONT_SIZE.sm,
    color: '#92400E',
    lineHeight: 18,
  },
  manageText: { fontSize: FONT_SIZE.sm, color: COLORS.textSecondary },
});
