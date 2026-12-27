import React, { useState } from "react";
import { modifierPositionKey } from "@/src/pattern/list/modifierView";
import { Text, View } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import { IconButton, ListRow } from "@/src/common/ui";
import { StyleSheet, useUnistyles } from "react-native-unistyles";
import { alpha } from "@/src/common/theme/tokens";
import { useTranslation } from "react-i18next";
import { IModifier, IPattern } from "@/src/pattern/types/IPatternList";
import { PatternType } from "@/src/pattern/types/PatternType";
import AppDialog from "@/src/common/components/AppDialog";
import ModifierDetails from "@/src/pattern/list/ModifierDetails";
import { useThemeContext } from "@/src/common/components/ThemeContext";

interface ModifierListItemProps {
  modifier: IModifier;
  patterns: IPattern[];
  patternTypes?: PatternType[];
  isSelected: boolean;
  onSelect: (modifier: IModifier | undefined) => void;
  isReadonly?: boolean;
  onEdit: (modifier: IModifier) => void;
  onDelete: (id: string) => void;
}

const ModifierListItem: React.FC<ModifierListItemProps> = ({
  modifier,
  patterns,
  patternTypes,
  isSelected,
  onSelect,
  isReadonly,
  onEdit,
  onDelete,
}) => {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const [showConfirmDelete, setShowConfirmDelete] = useState(false);
  // Compact mode: one line, the badges beside the edit buttons.
  const { compactList: compact } = useThemeContext();

  const positionLabel = t(modifierPositionKey(modifier.position));

  const handleToggleSelect = () => {
    onSelect(isSelected ? undefined : modifier);
  };

  const badges = (
    <View style={styles.badges(compact)}>
      <View style={styles.positionBadge}>
        <Text style={styles.positionBadgeText}>{positionLabel}</Text>
      </View>
      {modifier.universal && (
        <View style={styles.universalBadge}>
          <Text style={styles.universalBadgeText}>
            {t("modifierUniversalBadge")}
          </Text>
        </View>
      )}
    </View>
  );
  const actions = !isReadonly && (
    <View style={styles.actions}>
      <IconButton
        icon="pencil"
        size={theme.iconSize.md}
        onPress={() => onEdit(modifier)}
        accessibilityLabel={t("editModifier")}
      />
      <IconButton
        icon="trash-can-outline"
        size={theme.iconSize.md}
        color="danger"
        onPress={() => setShowConfirmDelete(true)}
        accessibilityLabel={t("deleteModifier")}
      />
    </View>
  );

  return (
    <View style={[styles.item(compact), isSelected && styles.itemSelected]}>
      <ListRow
        title={modifier.name}
        dense={compact}
        expanded={isSelected}
        onPress={handleToggleSelect}
        subtitle={compact ? undefined : badges}
        trailing={
          compact ? (
            <>
              {badges}
              {actions}
            </>
          ) : (
            actions
          )
        }
      />

      {isSelected && (
        <Animated.View
          style={styles.details}
          entering={FadeIn.duration(theme.motion.duration.normal)}
          exiting={FadeOut.duration(theme.motion.duration.fast)}
        >
          <ModifierDetails
            modifier={modifier}
            patterns={patterns}
            patternTypes={patternTypes}
          />
        </Animated.View>
      )}

      <AppDialog
        visible={showConfirmDelete}
        title={t("deleteModifier")}
        message={t("deleteModifierConfirm")}
        closeLabel={t("cancel")}
        onClose={() => setShowConfirmDelete(false)}
        confirmLabel={t("delete")}
        confirmDestructive
        onConfirm={() => {
          setShowConfirmDelete(false);
          onDelete(modifier.id);
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create((theme) => ({
  item: (compact: boolean) => ({
    overflow: "hidden",
    borderRadius: compact ? theme.radius.md : theme.radius.lg,
    borderWidth: 1,
    marginBottom: compact ? theme.space.xxs : theme.space.sm,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  }),
  itemSelected: {
    borderColor: theme.colors.primary,
  },
  badges: (compact: boolean) => ({
    flexDirection: "row",
    gap: theme.space.xs,
    marginTop: compact ? 0 : theme.space.xxs,
  }),
  positionBadge: {
    backgroundColor: theme.colors.surfaceVariant,
    borderRadius: theme.radius.xs,
    paddingHorizontal: theme.space.sm,
    paddingVertical: 1,
  },
  positionBadgeText: {
    ...theme.typography.badge,
    color: theme.colors.onSurfaceVariant,
    textTransform: "uppercase",
  },
  universalBadge: {
    backgroundColor: alpha(theme.colors.success, 0.2),
    borderRadius: theme.radius.xs,
    paddingHorizontal: theme.space.sm,
    paddingVertical: 1,
  },
  universalBadgeText: {
    ...theme.typography.badge,
    color: theme.colors.success,
  },
  details: {
    paddingHorizontal: theme.space.md,
    paddingBottom: theme.space.md,
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
  },
}));

export default ModifierListItem;
