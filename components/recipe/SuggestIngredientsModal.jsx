import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { FOOD_COST_COPY as C } from '../../constants/copy';
import { COLORS, FONT_SIZE, SPACING } from '../../constants/theme';

/**
 * Checklist of AI-suggested ingredient names.
 * Parent loads names; this sheet only selects and confirms.
 *
 * States: loading | error (retryable) | exhausted (nothing new) | checklist
 */
export function SuggestIngredientsModal({
  visible,
  onClose,
  loading = false,
  error = null,
  exhausted = false,
  mode = 'fill',
  names = [],
  onConfirm,
  onRetry,
}) {
  const [selected, setSelected] = useState(() => new Set());
  const isMore = mode === 'more';
  const title = isMore ? C.wizard.suggestMoreTitle : C.wizard.suggestTitle;

  useEffect(() => {
    if (!visible) return;
    setSelected(new Set(names));
  }, [visible, names]);

  const selectedCount = selected.size;
  const allSelected = names.length > 0 && selectedCount === names.length;

  const toggle = (name) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  };

  const toggleAll = () => {
    setSelected(allSelected ? new Set() : new Set(names));
  };

  const footer = useMemo(() => {
    if (loading) return null;
    if (exhausted) {
      return (
        <Button title={C.wizard.suggestDone} onPress={onClose} size="lg" />
      );
    }
    if (error) {
      return (
        <>
          <Button title={C.wizard.suggestRetry} onPress={onRetry} size="lg" />
          <Button title={C.action.cancel} onPress={onClose} variant="ghost" size="md" />
        </>
      );
    }
    if (names.length === 0) return null;
    return (
      <>
        <Button
          title={C.wizard.suggestAddSelected(selectedCount)}
          onPress={() => onConfirm([...selected])}
          size="lg"
          disabled={selectedCount === 0}
        />
        <Button title={C.wizard.suggestSkip} onPress={onClose} variant="ghost" size="md" />
      </>
    );
  }, [
    loading,
    exhausted,
    error,
    names.length,
    selectedCount,
    selected,
    onConfirm,
    onClose,
    onRetry,
  ]);

  return (
    <Modal
      visible={visible}
      onClose={onClose}
      title={title}
      scrollable={!loading && !exhausted && !error}
      footer={footer}
    >
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>
            {isMore ? C.wizard.suggestMoreLoading : C.wizard.suggestLoading}
          </Text>
        </View>
      ) : exhausted ? (
        <View style={styles.center}>
          <Ionicons name="checkmark-circle-outline" size={36} color={COLORS.primary} />
          <Text style={styles.exhaustedTitle}>{C.wizard.suggestExhaustedTitle}</Text>
          <Text style={styles.exhaustedBody}>{C.wizard.suggestExhaustedBody}</Text>
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Ionicons name="alert-circle-outline" size={28} color={COLORS.error} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : (
        <>
          <Text style={styles.hint}>
            {isMore ? C.wizard.suggestMoreHint : C.wizard.suggestHint}
          </Text>
          <TouchableOpacity
            style={styles.selectAllRow}
            onPress={toggleAll}
            activeOpacity={0.7}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: allSelected }}
          >
            <Ionicons
              name={allSelected ? 'checkbox' : 'square-outline'}
              size={22}
              color={COLORS.primary}
            />
            <Text style={styles.selectAllText}>
              {allSelected ? C.wizard.suggestDeselectAll : C.wizard.suggestSelectAll}
            </Text>
          </TouchableOpacity>

          {names.map((name) => {
            const checked = selected.has(name);
            return (
              <TouchableOpacity
                key={name}
                style={styles.row}
                onPress={() => toggle(name)}
                activeOpacity={0.7}
                accessibilityRole="checkbox"
                accessibilityState={{ checked }}
              >
                <Ionicons
                  name={checked ? 'checkbox' : 'square-outline'}
                  size={22}
                  color={checked ? COLORS.primary : COLORS.textTertiary}
                />
                <Text style={styles.rowText} numberOfLines={2}>{name}</Text>
              </TouchableOpacity>
            );
          })}
        </>
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
  center: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SPACING.xl,
    gap: SPACING.md,
  },
  loadingText: {
    fontSize: FONT_SIZE.base,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  exhaustedTitle: {
    fontSize: FONT_SIZE.md,
    fontWeight: '700',
    color: COLORS.text,
    textAlign: 'center',
  },
  exhaustedBody: {
    fontSize: FONT_SIZE.base,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    paddingHorizontal: SPACING.sm,
  },
  errorText: {
    fontSize: FONT_SIZE.base,
    color: COLORS.text,
    textAlign: 'center',
    lineHeight: 22,
    paddingHorizontal: SPACING.sm,
  },
  hint: {
    fontSize: FONT_SIZE.sm,
    color: COLORS.textSecondary,
    lineHeight: 20,
    marginBottom: SPACING.md,
    textAlign: 'center',
  },
  selectAllRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingVertical: SPACING.sm,
    marginBottom: SPACING.xs,
    minHeight: 44,
  },
  selectAllText: {
    fontSize: FONT_SIZE.sm,
    fontWeight: '700',
    color: COLORS.primary,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingVertical: SPACING.sm + 2,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    minHeight: 44,
  },
  rowText: {
    flex: 1,
    fontSize: FONT_SIZE.base,
    color: COLORS.text,
    fontWeight: '500',
  },
});
