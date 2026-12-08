import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator, Alert,
  ScrollView, StyleSheet, Text, TouchableOpacity, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { RecipeCostSummary } from '../../components/recipe/RecipeCostSummary';
import { IngredientRow } from '../../components/recipe/IngredientRow';
import { SellingFormatSheet } from '../../components/recipe/SellingFormatSheet';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
import { useRecipeCost } from '../../hooks/useRecipeCost';
import { calculateDishSummary, calculateSellingFormatMetrics, roundPriceUp } from '../../lib/calculations';
import { ReviewPromptController } from '../../components/review/ReviewPromptController';
import { track, AnalyticsEvents } from '../../lib/analytics';
import { setDishEntrySource } from '../../lib/foodCostAnalytics';
import { PaywallModal } from '../../components/paywall/PaywallModal';
import { useSubscription } from '../../hooks/useSubscription';
import useRecipeStore from '../../stores/recipeStore';
import useSettingsStore from '../../stores/settingsStore';
import { FOOD_COST_COPY as C } from '../../constants/copy';
import { COLORS, FONT_SIZE, SPACING, RADIUS } from '../../constants/theme';
import {
  capitalize, formatCategory, formatCurrency, formatFoodCostPercent, formatQuantity, marginStatusLabel,
} from '../../utils/format';
import { DownloadCancelledError } from '../../utils/downloadFile';
import { downloadDishPdf } from '../../utils/exportDish';
import { formatSellingFormatName, labelPerSellingUnit, pluralizeUnitWord, yieldUnitText } from '../../utils/sellingFormat';
import { formatUnitLabel, getDefaultSellingUnitForCategory, getUniqueSellingUnitOptions } from '../../constants/units';
import { Skeleton } from '../../components/ui/Skeleton';

/**
 * sampleRecipe: a read-only showcase dish (never stored) rendered exactly like a real result,
 * with edit, delete and selling-format actions hidden.
 */
export default function RecipeDetailScreen({ sampleRecipe = null, sampleCurrencySymbol = null } = {}) {
  const isSample = sampleRecipe != null;
  const { id, justSaved: justSavedParam } = useLocalSearchParams();
  const justSaved = justSavedParam === '1'
    || justSavedParam === 1
    || (Array.isArray(justSavedParam) && justSavedParam.includes('1'));
  const router = useRouter();
  const {
    fetchRecipeWithIngredients, deleteRecipe, getRecipeById, waitForDishSave,
    fetchSellingUnits, saveSellingFormat, deleteSellingFormat,
  } = useRecipeStore();
  const allRecipes = useRecipeStore((s) => s.recipes);
  const sellingUnits = useRecipeStore((s) => s.sellingUnits);
  const getCurrencySymbol = useSettingsStore((s) => s.getCurrencySymbol);
  const symbol = isSample ? sampleCurrencySymbol : getCurrencySymbol();
  const { canExport } = useSubscription();

  // Seed immediately from the cached store list so the screen is never blank
  const cachedRecipe = isSample ? sampleRecipe : getRecipeById(id);
  const [recipe, setRecipe] = useState(cachedRecipe ?? null);
  const [ingredientsLoading, setIngredientsLoading] = useState(!isSample);
  const [error, setError] = useState(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);
  // null when closed, else { mode: 'add' | 'edit', format }
  const [formatSheet, setFormatSheet] = useState(null);
  const [formatSaving, setFormatSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [showPaywall, setShowPaywall] = useState(false);

  useEffect(() => {
    if (sellingUnits.length === 0) fetchSellingUnits();
  }, []);

  const sellingUnitOptions = useMemo(() => {
    const opts = getUniqueSellingUnitOptions(sellingUnits);
    if (opts.length > 0) return opts;
    return [
      { value: 'piece', label: 'Piece' },
      { value: 'serving', label: 'Serving' },
      { value: 'plate', label: 'Plate' },
      { value: 'slice', label: 'Slice' },
      { value: 'cup', label: 'Cup' },
    ];
  }, [sellingUnits]);

  // Reload on every focus: the editor autosaves, so returning from it may bring changes
  useFocusEffect(
    useCallback(() => {
      if (!isSample) loadRecipe();
    }, [id, isSample]),
  );

  // Once the full dish is on screen, later reloads refresh it quietly instead of
  // flashing the skeleton or replacing it with an error
  const hasDetailRef = useRef(false);

  const loadRecipe = async () => {
    if (!hasDetailRef.current) setIngredientsLoading(true);
    await waitForDishSave();
    const { data, error: err } = await fetchRecipeWithIngredients(id);
    if (data) {
      if (!hasDetailRef.current) {
        track(AnalyticsEvents.DISH_DETAIL_VIEWED, {
          just_saved: justSaved,
          ingredient_count: data.recipe_ingredients?.length ?? 0,
          selling_format_count: data.selling_formats?.length ?? 0,
        });
      }
      hasDetailRef.current = true;
      setRecipe(data);
      setError(null);
    } else if (!hasDetailRef.current) {
      setError(err);
    }
    setIngredientsLoading(false);
  };

  const { totalCost, ingredientCosts } = useRecipeCost({
    recipeIngredients: recipe?.recipe_ingredients ?? [],
  });

  const defaultFormat = (recipe?.selling_formats ?? []).find((f) => f.is_default)
    ?? recipe?.selling_formats?.[0]
    ?? null;
  const dish = useMemo(() => calculateDishSummary({
    recipeIngredients: recipe?.recipe_ingredients ?? [],
    defaultFormat,
    targetFoodCostPercent: recipe?.target_food_cost_percent,
  }), [recipe?.recipe_ingredients, defaultFormat, recipe?.target_food_cost_percent]);
  const defaultUnitWord = yieldUnitText(
    defaultFormat?.selling_unit_name,
    defaultFormat?.selling_unit_label ?? (defaultFormat ? formatUnitLabel(defaultFormat.selling_unit_name) : null),
  );

  const formatMetrics = (recipe?.selling_formats ?? [])
    .filter((f) => parseFloat(f.selling_price) > 0)
    .map((f) => {
      const price = parseFloat(f.selling_price);
      const metrics = calculateSellingFormatMetrics({
        totalRecipeCost: totalCost,
        unitQuantity: f.unit_quantity,
        sellingPrice: f.selling_price,
        targetFoodCostPercent: recipe?.target_food_cost_percent,
      });
      return {
        ...f,
        price,
        costPerUnit: metrics.costPerUnit,
        fcp: metrics.foodCostPercent,
        profitPerFormat: metrics.profit,
        batchProfit: metrics.batchProfit,
        quantityMade: metrics.quantityMade,
        recommendedPrice: metrics.recommendedPrice,
        marginStatus: metrics.marginStatus,
      };
    });

  const defaultFormatMetrics = formatMetrics.find((f) => f.is_default) ?? formatMetrics[0] ?? null;
  const worstFormatMetrics = formatMetrics.reduce(
    (worst, fm) => ((fm.fcp ?? 0) > (worst?.fcp ?? -Infinity) ? fm : worst),
    null,
  );
  const foodCostPercents = formatMetrics.map((fm) => fm.fcp).filter((v) => v != null);

  const nonSampleCount = allRecipes.filter((r) => !r.is_sample).length;
  const countIncludesCurrent = recipe && !recipe.is_sample
    && allRecipes.some((r) => r.id === recipe.id);
  const effectiveNonSampleCount = recipe && !recipe.is_sample && !countIncludesCurrent
    ? nonSampleCount + 1
    : nonSampleCount;
  const hasOnTargetMargin = formatMetrics.some((fm) => fm.marginStatus === 'good');
  const reviewPromptReady =
    justSaved
    && !ingredientsLoading
    && !recipe?.is_sample;

  const openEdit = () => {
    track(AnalyticsEvents.DISH_EDIT_TAPPED);
    setDishEntrySource('dish_detail');
    router.push({ pathname: '/recipe/edit/[id]', params: { id } });
  };

  const openFormatSheet = (format) => {
    if (!format) {
      setFormatSheet({
        mode: 'add',
        format: { selling_unit_name: getDefaultSellingUnitForCategory(recipe?.category, sellingUnitOptions) },
      });
    } else {
      setFormatSheet({ mode: 'edit', format });
    }
  };

  const closeFormatSheet = () => {
    if (!formatSaving) setFormatSheet(null);
  };

  const handleFormatSubmit = async (values) => {
    setFormatSaving(true);
    const { error: saveError } = await saveSellingFormat({
      recipeId: id,
      formatId: formatSheet?.format?.id ?? null,
      dishName: recipe?.name,
      format: values,
    });
    setFormatSaving(false);
    if (saveError) {
      Alert.alert(saveError);
      return;
    }
    if (formatSheet?.mode === 'add') {
      track(AnalyticsEvents.DISH_SELLING_FORMAT_ADDED, {
        format_count_after: (recipe?.selling_formats?.length ?? 0) + 1,
        unit: values.selling_unit_name,
        source: 'dish_detail',
      });
    }
    setFormatSheet(null);
    loadRecipe();
  };

  const handleFormatDelete = async () => {
    const formatId = formatSheet?.format?.id;
    if (!formatId) return;
    setFormatSaving(true);
    const { error: deleteError } = await deleteSellingFormat({ recipeId: id, formatId });
    setFormatSaving(false);
    if (deleteError) {
      Alert.alert(deleteError);
      return;
    }
    track(AnalyticsEvents.DISH_SELLING_FORMAT_REMOVED, { source: 'dish_detail' });
    setFormatSheet(null);
    loadRecipe();
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await deleteRecipe(id);
      track(AnalyticsEvents.DISH_DELETED, { ingredient_count: recipe?.recipe_ingredients?.length ?? 0 });
      setShowDeleteConfirm(false);
      router.back();
    } finally {
      setDeleting(false);
    }
  };

  const buildExportPayload = () => ({
    recipe,
    ingredientCosts,
    recipeIngredients: recipe?.recipe_ingredients ?? [],
    formatMetrics,
    dish: {
      ...dish,
      defaultUnitWord,
      totalCost,
    },
    currencySymbol: symbol,
  });

  const handleDownloadPress = async () => {
    track(AnalyticsEvents.DISH_EXPORT_TAPPED, {
      can_export: canExport,
      ingredient_count: recipe?.recipe_ingredients?.length ?? 0,
    });
    if (!canExport) {
      track(AnalyticsEvents.PAYWALL_TRIGGERED, { reason: 'export', source: 'dish_detail' });
      setShowPaywall(true);
      return;
    }

    setExporting(true);
    try {
      const result = await downloadDishPdf(buildExportPayload());
      track(AnalyticsEvents.DISH_EXPORT_COMPLETED, {
        format: 'pdf',
        method: result?.method ?? 'unknown',
        ingredient_count: recipe?.recipe_ingredients?.length ?? 0,
        format_count: formatMetrics.length,
      });
      if (result?.method === 'saf') {
        Alert.alert(C.export.savedTitle, C.export.savedMessage);
      }
    } catch (e) {
      if (e instanceof DownloadCancelledError) return;
      track(AnalyticsEvents.DISH_EXPORT_FAILED, {
        format: 'pdf',
        message: e?.message ?? 'unknown',
      });
      Alert.alert(C.export.failedTitle, C.export.failedMessage);
    } finally {
      setExporting(false);
    }
  };

  if (error && !recipe) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Ionicons name="arrow-back" size={24} color={COLORS.text} />
          </TouchableOpacity>
        </View>
        <Text style={styles.errorText}>{error}</Text>
      </SafeAreaView>
    );
  }

  // No cached data AND no fetch result yet (e.g. deep link, cold open)
  if (!recipe) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Ionicons name="arrow-back" size={24} color={COLORS.text} />
          </TouchableOpacity>
        </View>
        <ActivityIndicator color={COLORS.primary} style={{ marginTop: SPACING.xxl }} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Ionicons name="arrow-back" size={24} color={COLORS.text} />
        </TouchableOpacity>
        {isSample ? null : (
          <View style={styles.headerActions}>
            <TouchableOpacity onPress={openEdit} style={styles.headerBtn} accessibilityRole="button" accessibilityLabel="Edit dish">
              <Ionicons name="create-outline" size={22} color={COLORS.text} />
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setShowDeleteConfirm(true)} style={styles.headerBtn}>
              <Ionicons name="trash-outline" size={22} color={COLORS.error} />
            </TouchableOpacity>
          </View>
        )}
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {isSample ? (
          <View style={styles.sampleNote}>
            <Ionicons name="information-circle-outline" size={18} color={COLORS.primary} />
            <Text style={styles.sampleNoteText}>{C.sample.note}</Text>
          </View>
        ) : null}
        <View style={styles.titleSection}>
          <Text style={styles.resultEyebrow}>
            {isSample ? C.sample.eyebrow : justSaved ? C.result.justSaved : C.result.default}
          </Text>
          <Text style={styles.name}>{recipe.name}</Text>
          <View style={styles.metaRow}>
            {recipe.category && <Badge label={formatCategory(recipe.category)} variant="neutral" />}
          </View>
          <Text style={styles.batchInfo}>
            {dish.yieldQuantity != null
              ? `Makes ${formatQuantity(dish.yieldQuantity)} ${pluralizeUnitWord(defaultUnitWord, dish.yieldQuantity)} · `
              : ''}
            Target: {recipe.target_food_cost_percent}% food cost
          </Text>
        </View>

        <Text style={styles.sectionTitle}>{C.result.summary}</Text>

        {ingredientsLoading ? (
          <View style={styles.costSkeletonCard}>
            {[1, 2, 3].map((n) => (
              <View key={n} style={styles.costSkeletonRow}>
                <Skeleton height={13} width={110} />
                <Skeleton height={17} width={80} />
              </View>
            ))}
            <View style={[styles.costSkeletonRow, { marginTop: SPACING.xs, paddingTop: SPACING.sm, borderTopWidth: 1, borderTopColor: COLORS.border }]}>
              <Skeleton height={13} width={140} />
              <Skeleton height={22} width={100} style={{ borderRadius: RADIUS.md }} />
            </View>
          </View>
        ) : (
          /* Base metrics: total cost, batch profit range, food cost % */
          <RecipeCostSummary
            totalCost={totalCost}
            foodCostPercents={foodCostPercents}
            marginStatus={worstFormatMetrics?.marginStatus ?? defaultFormatMetrics?.marginStatus ?? null}
            currencySymbol={symbol}
            formatProfits={formatMetrics.length > 0 ? formatMetrics.map((fm) => fm.batchProfit) : null}
            allFormatsOnTarget={
              formatMetrics.length > 0 &&
              formatMetrics.every((fm) => fm.marginStatus === 'good' && fm.profitPerFormat >= 0)
            }
          />
        )}

        {/* Per-format selling analysis */}
        {!ingredientsLoading && (formatMetrics.length > 0 || defaultFormat) && (
          <Text style={styles.sectionTitle}>Selling analysis</Text>
        )}

        {!ingredientsLoading && formatMetrics.length > 0 && (
          <>
            {formatMetrics.map((fm) => {
              const unitLabel = fm.selling_unit_label ?? formatUnitLabel(fm.selling_unit_name ?? 'piece');
              const qty = (fm.quantityMade ?? parseFloat(fm.unit_quantity)) || 1;
              const profitColor = fm.profitPerFormat < 0
                ? COLORS.error
                : fm.marginStatus === 'danger'
                  ? COLORS.textSecondary
                  : COLORS.success;
              const fcpColor = fm.marginStatus === 'good' ? COLORS.success
                : fm.marginStatus === 'warning' ? COLORS.warning
                : COLORS.error;

              const sourceFormat = recipe.selling_formats.find((f) => f.id === fm.id);

              return (
                <TouchableOpacity
                  key={fm.id}
                  style={styles.formatCard}
                  onPress={() => openFormatSheet(sourceFormat)}
                  disabled={isSample}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityLabel={C.action.editSellingPrice}
                >
                  <View style={styles.formatCardHeader}>
                    <Text style={styles.formatCardName}>
                      {formatSellingFormatName(unitLabel, fm.unit_quantity, recipe?.name)}
                    </Text>
                    <View style={styles.formatCardPriceBlock}>
                      <Text style={styles.formatCardPriceLabel}>{labelPerSellingUnit('Selling price per', unitLabel)}</Text>
                      <Text style={styles.formatCardPrice}>{formatCurrency(fm.price, symbol)}</Text>
                    </View>
                  </View>

                  <View style={styles.formatMetricsRow}>
                    <View style={styles.formatMetric}>
                      <Text style={styles.formatMetricLabel}>{capitalize(labelPerSellingUnit('Cost per', unitLabel))}</Text>
                      <Text style={styles.formatMetricValue}>{formatCurrency(fm.costPerUnit, symbol)}</Text>
                    </View>
                    <View style={styles.formatMetricDivider} />
                    <View style={styles.formatMetric}>
                      <Text style={styles.formatMetricLabel}>Food cost</Text>
                      <Text style={[styles.formatMetricValue, { color: fcpColor }]}>
                        {formatFoodCostPercent(fm.fcp)}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.formatDetailBlock}>
                    <View style={styles.formatDetailRow}>
                      <Text style={styles.formatDetailLabel}>{`${labelPerSellingUnit('Profit per', unitLabel)}:`}</Text>
                      <Text style={[styles.formatDetailValue, { color: profitColor }]}>
                        {formatCurrency(fm.profitPerFormat, symbol)}
                      </Text>
                    </View>
                    <View style={styles.formatDetailRow}>
                      <Text style={styles.formatDetailLabel}>Total dish profit:</Text>
                      <Text style={styles.formatDetailValue}>
                        {formatCurrency(fm.batchProfit, symbol)}
                        <Text style={styles.formatDetailHint}>
                          {` (${qty} × ${formatCurrency(fm.profitPerFormat, symbol)})`}
                        </Text>
                      </Text>
                    </View>
                    {fm.recommendedPrice != null && (
                      <View style={styles.formatDetailRow}>
                        <Text style={styles.formatDetailLabel}>Suggested min price:</Text>
                        <Text style={styles.formatDetailValuePrimary}>
                          {formatCurrency(roundPriceUp(fm.recommendedPrice), symbol)}
                        </Text>
                      </View>
                    )}
                  </View>

                  <View style={styles.formatCardFooter}>
                    {fm.marginStatus ? (
                      <Badge label={marginStatusLabel(fm.marginStatus, fm.profitPerFormat)} variant={fm.marginStatus} />
                    ) : <View />}
                    {isSample ? null : <Text style={styles.sectionEdit}>Edit</Text>}
                  </View>
                </TouchableOpacity>
              );
            })}
          </>
        )}

        {!ingredientsLoading && !dish.hasSellingPrice && (
          <View style={styles.formatCard}>
            <View style={styles.formatCardHeader}>
              <Text style={styles.formatCardName}>{capitalize(labelPerSellingUnit('Price per', defaultUnitWord))}</Text>
              <Badge label={C.result.noSellingPriceBadge} variant="neutral" />
            </View>
            <View style={styles.formatMetricsRow}>
              <View style={styles.formatMetric}>
                <Text style={styles.formatMetricLabel}>{labelPerSellingUnit('Cost per', defaultUnitWord)}</Text>
                <Text style={styles.formatMetricValue}>
                  {dish.hasAnyCost ? formatCurrency(dish.costPerUnit, symbol) : '—'}
                </Text>
              </View>
              <View style={styles.formatMetricDivider} />
              <View style={styles.formatMetric}>
                <Text style={styles.formatMetricLabel}>
                  Suggested
                </Text>
                <Text style={[styles.formatMetricValue, { color: COLORS.primary }]}>
                  {dish.hasAnyCost ? formatCurrency(dish.suggestedPrice, symbol) : '—'}
                </Text>
              </View>
            </View>
            <Text style={styles.noFormatsText}>{C.result.noSellingPrice}</Text>
            <TouchableOpacity
              onPress={() => (defaultFormat ? openFormatSheet(defaultFormat) : openEdit())}
              style={styles.noFormatsEditBtn}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
            >
              <Text style={styles.sectionEdit}>{C.action.setMyPrice}</Text>
            </TouchableOpacity>
          </View>
        )}

        {!isSample && !ingredientsLoading && defaultFormat && (
          <TouchableOpacity
            style={styles.addFormatBtn}
            onPress={() => openFormatSheet(null)}
            activeOpacity={0.7}
            accessibilityRole="button"
          >
            <View style={styles.addFormatRow}>
              <Ionicons name="add-circle-outline" size={20} color={COLORS.primary} />
              <Text style={styles.addFormatText}>{C.result.addAnotherWay}</Text>
            </View>
            <Text style={styles.addFormatHint}>{C.result.addAnotherWayHint}</Text>
          </TouchableOpacity>
        )}

        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, styles.sectionTitleInline]}>
            {ingredientsLoading
              ? 'Ingredients'
              : `Ingredients · ${recipe.recipe_ingredients?.length ?? 0}`}
          </Text>
          {isSample ? null : (
            <TouchableOpacity
              onPress={openEdit}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel="Edit ingredients"
            >
              <Text style={styles.sectionEdit}>Edit</Text>
            </TouchableOpacity>
          )}
        </View>
        {ingredientsLoading ? (
          <>
            {[1, 2, 3].map((n) => (
              <View key={n} style={styles.skeletonRow}>
                <View style={styles.skeletonLeft}>
                  <View style={[styles.skeletonLine, { width: '60%', marginBottom: 6 }]} />
                  <View style={[styles.skeletonLine, { width: '35%', height: 10 }]} />
                </View>
                <View style={[styles.skeletonLine, { width: 52, height: 18, borderRadius: RADIUS.sm }]} />
              </View>
            ))}
          </>
        ) : (
          recipe.recipe_ingredients?.map((ri) => {
            const costItem = ingredientCosts.find((c) => c.ingredientId === ri.ingredient_id);
            return (
              <IngredientRow
                key={ri.id}
                item={ri}
                cost={costItem?.cost ?? 0}
                error={costItem?.error}
                currencySymbol={symbol}
              />
            );
          })
        )}

        {!isSample && !ingredientsLoading && (
          <Button
            title={exporting
              ? C.export.downloading
              : (canExport ? C.export.buttonHobbyist : C.export.buttonLocked)}
            variant="secondary"
            onPress={handleDownloadPress}
            loading={exporting}
            disabled={exporting || !(recipe?.recipe_ingredients?.length > 0)}
            style={styles.exportBtn}
          />
        )}

        {isSample ? (
          <Button
            title={C.sample.cta}
            onPress={() => router.back()}
            size="lg"
            style={styles.exportBtn}
          />
        ) : null}
      </ScrollView>

      <ConfirmModal
        visible={showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(false)}
        onConfirm={handleDelete}
        title={C.result.deleteTitle}
        message={C.result.deleteMessage}
        confirmLabel={C.result.deleteConfirm}
        cancelLabel={C.result.deleteCancel}
        variant="danger"
        loading={deleting}
      />

      <SellingFormatSheet
        visible={formatSheet != null}
        mode={formatSheet?.mode ?? 'add'}
        initialFormat={formatSheet?.format ?? null}
        unitOptions={sellingUnitOptions}
        totalRecipeCost={totalCost}
        hasAnyCost={dish.hasAnyCost}
        targetFoodCostPercent={recipe.target_food_cost_percent}
        dishName={recipe.name}
        currencySymbol={symbol}
        saving={formatSaving}
        onSubmit={handleFormatSubmit}
        onDelete={formatSheet?.format?.is_default ? undefined : handleFormatDelete}
        onClose={closeFormatSheet}
      />

      <ReviewPromptController
        justSaved={justSaved}
        nonSampleCount={effectiveNonSampleCount}
        hasOnTargetMargin={hasOnTargetMargin}
        ready={reviewPromptReady}
      />

      <PaywallModal
        visible={showPaywall}
        onClose={() => setShowPaywall(false)}
        reason="export"
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: SPACING.md, paddingVertical: SPACING.md, borderBottomWidth: 1, borderBottomColor: COLORS.border, backgroundColor: COLORS.surface },
  headerActions: { flexDirection: 'row', gap: SPACING.sm },
  headerBtn: { padding: 4 },
  scroll: { padding: SPACING.md, paddingBottom: SPACING.xxl },
  titleSection: { marginBottom: SPACING.lg },
  resultEyebrow: {
    fontSize: FONT_SIZE.xs,
    fontWeight: '700',
    color: COLORS.primary,
    letterSpacing: 0.6,
    marginBottom: SPACING.xs,
  },
  name: { fontSize: FONT_SIZE.xl, fontWeight: '800', color: COLORS.text, marginBottom: SPACING.sm },
  metaRow: { flexDirection: 'row', alignItems: 'center', marginBottom: SPACING.sm },
  batchInfo: { fontSize: FONT_SIZE.sm, color: COLORS.textSecondary },
  sectionTitle: { fontSize: FONT_SIZE.md, fontWeight: '700', color: COLORS.text, marginTop: SPACING.lg, marginBottom: SPACING.sm },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: SPACING.lg,
    marginBottom: SPACING.sm,
    minHeight: 44,
  },
  sectionTitleInline: { marginTop: 0, marginBottom: 0, flex: 1, paddingRight: SPACING.sm },
  sectionEdit: {
    fontSize: FONT_SIZE.sm,
    fontWeight: '700',
    color: COLORS.primary,
  },
  noFormatsEditBtn: {
    marginTop: SPACING.sm,
    alignSelf: 'flex-start',
    minHeight: 44,
    justifyContent: 'center',
  },
  sampleNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    padding: SPACING.sm,
    marginBottom: SPACING.md,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceAlt,
  },
  sampleNoteText: { flex: 1, fontSize: FONT_SIZE.sm, color: COLORS.textSecondary, lineHeight: 18 },
  addFormatBtn: {
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SPACING.sm + 2,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.md,
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    backgroundColor: 'rgba(45, 106, 79, 0.06)',
    marginBottom: SPACING.sm,
  },
  addFormatRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs },
  addFormatText: { fontSize: FONT_SIZE.base, fontWeight: '700', color: COLORS.primary },
  addFormatHint: { fontSize: FONT_SIZE.xs, color: COLORS.textSecondary, marginTop: 2, textAlign: 'center' },
  errorText: { textAlign: 'center', color: COLORS.error, padding: SPACING.xl },
  exportBtn: { marginTop: SPACING.xl },

  // Per-format selling analysis cards
  formatCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    marginBottom: SPACING.sm,
  },
  formatCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  formatCardName: { fontSize: FONT_SIZE.base, fontWeight: '700', color: COLORS.text, flex: 1 },
  formatCardPriceBlock: { alignItems: 'flex-end' },
  formatCardPriceLabel: { fontSize: FONT_SIZE.xs, color: COLORS.textSecondary, marginBottom: 2 },
  formatCardPrice: { fontSize: FONT_SIZE.md, fontWeight: '800', color: COLORS.primary },
  formatMetricsRow: {
    flexDirection: 'row',
    backgroundColor: COLORS.surfaceAlt,
    borderRadius: RADIUS.md,
    paddingVertical: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  formatMetric: { flex: 1, alignItems: 'center' },
  formatMetricLabel: { fontSize: FONT_SIZE.xs, color: COLORS.textSecondary, marginBottom: 2 },
  formatMetricValue: { fontSize: FONT_SIZE.sm, fontWeight: '700', color: COLORS.text },
  formatMetricDivider: { width: 1, backgroundColor: COLORS.border, marginVertical: SPACING.xs },
  formatDetailBlock: {
    gap: SPACING.sm,
    marginBottom: SPACING.sm,
    paddingTop: SPACING.xs,
  },
  formatDetailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: SPACING.sm,
  },
  formatDetailLabel: {
    flex: 1,
    fontSize: FONT_SIZE.sm,
    color: COLORS.textSecondary,
  },
  formatDetailValue: {
    flexShrink: 1,
    fontSize: FONT_SIZE.sm,
    fontWeight: '700',
    color: COLORS.text,
    textAlign: 'right',
  },
  formatDetailHint: {
    fontSize: FONT_SIZE.xs,
    fontWeight: '500',
    color: COLORS.textTertiary,
  },
  formatDetailValuePrimary: {
    fontSize: FONT_SIZE.sm,
    fontWeight: '800',
    color: COLORS.primary,
    textAlign: 'right',
  },
  formatCardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: SPACING.xs,
  },
  formatBatchLine: { fontSize: FONT_SIZE.xs, color: COLORS.textSecondary },
  noFormatsText: { fontSize: FONT_SIZE.sm, color: COLORS.textSecondary },

  // Cost summary skeleton
  costSkeletonCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    marginBottom: SPACING.sm,
    gap: SPACING.sm,
  },
  costSkeletonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  // Ingredient skeleton loader
  skeletonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.md,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    marginBottom: SPACING.xs,
    borderWidth: 1,
    borderColor: COLORS.border,
    minHeight: 56,
  },
  skeletonLeft: { flex: 1, marginRight: SPACING.sm },
  skeletonLine: {
    height: 13,
    backgroundColor: COLORS.border,
    borderRadius: RADIUS.sm,
    opacity: 0.6,
  },
});
