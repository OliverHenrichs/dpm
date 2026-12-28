import React, { useState } from "react";
import { Text, View } from "react-native";
import { StyleSheet, useUnistyles } from "react-native-unistyles";
import { useTranslation } from "react-i18next";
import { IconButton, Tappable } from "@/src/common/ui";
import AppDialog from "@/src/common/components/AppDialog";
import { getCommonLabel, getCommonRow } from "@/src/common/utils/CommonStyles";
import {
  IModifier,
  IModifierGroup,
  IPattern,
} from "@/src/pattern/types/IPatternList";
import { PatternType } from "@/src/pattern/types/PatternType";
import { modifierPositionKey } from "@/src/pattern/list/modifierView";
import ModifierListItem from "@/src/pattern/list/ModifierListItem";
import GroupNotes from "@/src/pattern/notes/GroupNotes";

interface ModifierGroupCardProps {
  group: IModifierGroup;
  /** Its variants as the tab shows them: filtered and sorted. */
  variants: IModifier[];
  patterns: IPattern[];
  patternTypes?: PatternType[];
  isReadonly?: boolean;
  selectedModifierId?: string;
  onSelectModifier: (modifier: IModifier | undefined) => void;
  onEditModifier: (modifier: IModifier) => void;
  onDeleteModifier: (id: string) => void;
  onAddVariant: (groupId: string) => void;
  onEdit: (group: IModifierGroup) => void;
  onDelete: (groupId: string) => void;
}

/**
 * A modifier group at the top of the Modifiers tab (#186, phase 3): its name, "Group · Exit ·
 * universal", its description, its variants (as the tab's rows) and its notes, then _+ Variant_.
 */
const ModifierGroupCard: React.FC<ModifierGroupCardProps> = ({
  group,
  variants,
  patterns,
  patternTypes,
  isReadonly,
  selectedModifierId,
  onSelectModifier,
  onEditModifier,
  onDeleteModifier,
  onAddVariant,
  onEdit,
  onDelete,
}) => {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const noteCount = group.notes?.length ?? 0;

  return (
    <View style={styles.card} testID={`modifier-group-${group.id}`}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={styles.name}>{group.name}</Text>
          <Text style={styles.meta}>
            {t("modifierGroupMeta", {
              position: t(modifierPositionKey(group.position)),
            })}
          </Text>
        </View>
        {!isReadonly && (
          <View style={styles.actions}>
            <IconButton
              icon="pencil"
              size={theme.iconSize.md}
              onPress={() => onEdit(group)}
              accessibilityLabel={t("modifierGroupEdit")}
            />
            <IconButton
              icon="trash-can-outline"
              size={theme.iconSize.md}
              color="danger"
              onPress={() => setConfirmDelete(true)}
              accessibilityLabel={t("modifierGroupDelete")}
            />
          </View>
        )}
      </View>
      {!!group.description && (
        <Text style={styles.description}>{group.description}</Text>
      )}

      <View style={styles.sectionHeader}>
        <Text style={styles.label}>
          {t("modifierGroupVariants", { count: variants.length })}
        </Text>
        {!isReadonly && (
          <Tappable
            onPress={() => onAddVariant(group.id)}
            accessibilityRole="button"
            accessibilityLabel={t("modifierGroupAddVariantA11y", {
              name: group.name,
            })}
            hitSlop={8}
          >
            <Text style={styles.link}>{t("modifierGroupAddVariant")}</Text>
          </Tappable>
        )}
      </View>
      {variants.length === 0 && (
        <Text style={styles.hint}>{t("modifierGroupNoVariants")}</Text>
      )}
      {variants.map((modifier) => (
        <ModifierListItem
          key={modifier.id}
          modifier={modifier}
          patterns={patterns}
          patternTypes={patternTypes}
          isSelected={selectedModifierId === modifier.id}
          onSelect={onSelectModifier}
          isReadonly={isReadonly}
          onEdit={onEditModifier}
          onDelete={onDeleteModifier}
        />
      ))}

      <GroupNotes group={group} />

      <AppDialog
        visible={confirmDelete}
        title={t("modifierGroupDelete")}
        message={[
          t("modifierGroupDeleteMessage"),
          noteCount > 0 && t("modifierGroupDeleteNotes", { count: noteCount }),
        ]
          .filter(Boolean)
          .join(" ")}
        closeLabel={t("cancel")}
        onClose={() => setConfirmDelete(false)}
        confirmLabel={t("delete")}
        confirmDestructive
        onConfirm={() => {
          setConfirmDelete(false);
          onDelete(group.id);
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create((theme) => ({
  card: {
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surfaceVariant,
    padding: theme.space.sm,
    marginBottom: theme.space.sm,
    gap: theme.space.xs,
  },
  header: { ...getCommonRow(), alignItems: "center" },
  headerText: { flex: 1 },
  name: { ...theme.typography.title, color: theme.colors.text },
  meta: { ...theme.typography.caption, color: theme.colors.textMuted },
  actions: { flexDirection: "row", alignItems: "center" },
  description: { ...theme.typography.bodySmall, color: theme.colors.text },
  sectionHeader: {
    ...getCommonRow(),
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: theme.space.xs,
  },
  label: getCommonLabel(theme),
  link: { ...theme.typography.label, color: theme.colors.primary },
  hint: { ...theme.typography.bodySmall, color: theme.colors.textMuted },
}));

export default ModifierGroupCard;
