import React, { useMemo, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { ListRow } from "@/src/common/ui";
import BottomSheet from "@/src/common/components/BottomSheet";
import { StyleSheet } from "react-native-unistyles";
import { useTranslation } from "react-i18next";
import ListToolbar from "@/src/pattern/list/ListToolbar";
import type {
  SortConfig,
  SortOption,
} from "@/src/pattern/list/SortBottomSheet";
import ModifierFilterBottomSheet from "@/src/pattern/list/ModifierFilterBottomSheet";
import PatternSectionHeader from "@/src/pattern/list/PatternSectionHeader";
import {
  buildModifierEntries,
  countModifierFilters,
  DEFAULT_MODIFIER_SORT,
  EMPTY_MODIFIER_FILTER,
  ModifierFilter,
  modifierPositionKey,
  ModifierSortField,
  splitByGroup,
} from "@/src/pattern/list/modifierView";
import {
  IModifier,
  IModifierGroup,
  IPattern,
} from "@/src/pattern/types/IPatternList";
import ModifierGroupCard from "@/src/pattern/list/ModifierGroupCard";
import { MAX_MODIFIER_GROUPS } from "@/src/pattern/list/modifierGroups";
import { PatternType } from "@/src/pattern/types/PatternType";
import ModifierListItem from "@/src/pattern/list/ModifierListItem";
import { useThemeContext } from "@/src/common/components/ThemeContext";

type ModifierListProps = {
  modifiers: IModifier[];
  patterns: IPattern[];
  patternTypes?: PatternType[];
  isReadonly?: boolean;
  onAdd: () => void;
  onEdit: (modifier: IModifier) => void;
  onDelete: (id: string) => void;
  /** The list's modifier groups, shown as cards above the other modifiers (#186, phase 3). */
  groups?: IModifierGroup[];
  /** _+ → New group_; absent, '+' adds a modifier straight away. */
  onAddGroup?: () => void;
  onEditGroup?: (group: IModifierGroup) => void;
  onDeleteGroup?: (groupId: string) => void;
  /** _+ Variant_ on a group's card: a new modifier in that group. */
  onAddVariant?: (groupId: string) => void;
  /** Opens the list's settings from the toolbar; absent on a read-only list. */
  onEditList?: () => void;
};

const ModifierList: React.FC<ModifierListProps> = ({
  modifiers,
  patterns,
  patternTypes,
  isReadonly,
  onAdd,
  onEdit,
  onDelete,
  onEditList,
  groups = [],
  onAddGroup,
  onEditGroup,
  onDeleteGroup,
  onAddVariant,
}) => {
  const { t } = useTranslation();
  const { compactList } = useThemeContext();
  const [selectedModifier, setSelectedModifier] = useState<
    IModifier | undefined
  >(undefined);

  const [sort, setSort] = useState<SortConfig<ModifierSortField>>(
    DEFAULT_MODIFIER_SORT,
  );
  const [filter, setFilter] = useState<ModifierFilter>(EMPTY_MODIFIER_FILTER);
  const [isFilterVisible, setIsFilterVisible] = useState(false);
  const [isAddMenuVisible, setIsAddMenuVisible] = useState(false);
  const sortOptions: SortOption<ModifierSortField>[] = [
    { field: "name", label: t("name") },
    { field: "position", label: t("modifierPosition") },
    { field: "added", label: t("dateCreated") },
  ];
  const activeFilters = countModifierFilters(filter);
  const split = useMemo(
    () => splitByGroup(modifiers, groups, filter, sort),
    [modifiers, groups, filter, sort],
  );
  const entries = useMemo(
    () => buildModifierEntries(split.ungrouped, sort.field),
    [split, sort.field],
  );
  const handleDelete = (id: string) => {
    if (selectedModifier?.id === id) setSelectedModifier(undefined);
    onDelete(id);
  };
  const canAddGroup = !!onAddGroup && groups.length < MAX_MODIFIER_GROUPS;

  return (
    <>
      <ListToolbar
        sort={sort}
        sortOptions={sortOptions}
        onSortChange={setSort}
        sortTitle={t("sortModifiers")}
        activeFilters={activeFilters}
        onFilter={() => setIsFilterVisible(true)}
        filterAccessibilityLabel={t("filterModifiers")}
        isReadonly={isReadonly}
        onEditList={onEditList}
        onAdd={canAddGroup ? () => setIsAddMenuVisible(true) : onAdd}
        addAccessibilityLabel={t("addModifier")}
      />
      <ScrollView style={styles.scrollView}>
        {split.groups.map(({ group, variants }) => (
          <ModifierGroupCard
            key={group.id}
            group={group}
            variants={variants}
            patterns={patterns}
            patternTypes={patternTypes}
            isReadonly={isReadonly}
            selectedModifierId={selectedModifier?.id}
            onSelectModifier={setSelectedModifier}
            onEditModifier={onEdit}
            onDeleteModifier={handleDelete}
            onAddVariant={(id) => onAddVariant?.(id)}
            onEdit={(g) => onEditGroup?.(g)}
            onDelete={(id) => onDeleteGroup?.(id)}
          />
        ))}
        {entries.map((entry) =>
          entry.kind === "section" ? (
            <PatternSectionHeader
              key={entry.key}
              title={t(modifierPositionKey(entry.position))}
              count={entry.count}
              compact={compactList}
            />
          ) : (
            <ModifierListItem
              key={entry.key}
              modifier={entry.modifier}
              patterns={patterns}
              patternTypes={patternTypes}
              isSelected={selectedModifier?.id === entry.modifier.id}
              onSelect={(m) => setSelectedModifier(m)}
              isReadonly={isReadonly}
              onEdit={onEdit}
              onDelete={handleDelete}
            />
          ),
        )}
        {modifiers.length + groups.length > 0 &&
          entries.length + split.groups.length === 0 && (
            <View style={styles.emptyState}>
              <Text style={styles.emptyStateText}>
                {t("noMatchingModifiers")}
              </Text>
            </View>
          )}
        {modifiers.length === 0 && groups.length === 0 && (
          <View style={styles.emptyState}>
            <Text style={styles.emptyStateText}>{t("noModifiers")}</Text>
            {!isReadonly && (
              <Text style={styles.emptyStateSubtext}>
                {t("noModifiersHint")}
              </Text>
            )}
          </View>
        )}
      </ScrollView>
      <ModifierFilterBottomSheet
        visible={isFilterVisible}
        onClose={() => setIsFilterVisible(false)}
        onApplyFilter={setFilter}
        currentFilter={filter}
      />
      {canAddGroup && (
        <BottomSheet
          visible={isAddMenuVisible}
          onClose={() => setIsAddMenuVisible(false)}
          title={t("modifierAddMenu")}
          maxHeight="40%"
          minHeight="25%"
        >
          <View style={styles.menu}>
            <ListRow
              title={t("modifierAddNew")}
              icon="plus"
              onPress={() => {
                setIsAddMenuVisible(false);
                onAdd();
              }}
            />
            <ListRow
              title={t("modifierGroupAdd")}
              icon="folder-plus-outline"
              onPress={() => {
                setIsAddMenuVisible(false);
                onAddGroup?.();
              }}
            />
          </View>
        </BottomSheet>
      )}
    </>
  );
};

const styles = StyleSheet.create((theme) => ({
  scrollView: {
    flex: 1,
  },
  menu: { gap: theme.space.sm },
  emptyState: {
    paddingVertical: theme.space.xxxl,
    alignItems: "center",
  },
  emptyStateText: {
    ...theme.typography.bodySmall,
    color: theme.colors.textMuted,
    fontStyle: "italic",
  },
  emptyStateSubtext: {
    ...theme.typography.caption,
    color: theme.colors.textMuted,
    marginTop: theme.space.xs,
  },
}));

export default ModifierList;
