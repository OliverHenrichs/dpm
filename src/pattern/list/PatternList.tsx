import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { FlatList, ListRenderItemInfo, Text, View } from "react-native";
import { ListRow, type IconName } from "@/src/common/ui";
import { StyleSheet } from "react-native-unistyles";
import BottomSheet from "@/src/common/components/BottomSheet";
import {
  IModifier,
  IPattern,
  ISequence,
} from "@/src/pattern/types/IPatternList";
import { PatternType } from "@/src/pattern/types/PatternType";
import { useTranslation } from "react-i18next";
import PatternFilterBottomSheet, {
  PatternFilter,
} from "../filter/components/PatternFilterBottomSheet";
import {
  patternSortOptions,
  SortConfig,
} from "@/src/pattern/list/SortBottomSheet";
import ListToolbar from "./ListToolbar";
import PatternListItem from "./PatternListItem";
import { usePatternFilter } from "@/src/pattern/filter/hooks/usePatternFilter";
import { usePatternSort } from "./hooks/usePatternSort";
import { buildListEntries, PatternListEntry } from "./hooks/patternSections";
import { useActiveListLevels } from "@/src/pattern/data/components/ActivePatternListContext";
import { levelName } from "@/src/pattern/types/PatternLevel";
import PatternSectionHeader from "./PatternSectionHeader";
import { useThemeContext } from "@/src/common/components/ThemeContext";
import type { OpenNoteRequest } from "@/src/pattern/notes/FigureNotes";

/** Where "a pattern from a video" takes its video from. */
export type VideoSource = "library" | "camera";

/** How long a reveal waits for the list to relayout before scrolling anyway. */
const REVEAL_FALLBACK_MS = 300;

type PatternListProps = {
  patterns: IPattern[];
  patternTypes?: PatternType[];
  modifiers?: IModifier[];
  selectedPattern?: IPattern;
  isReadonly?: boolean;
  onSelect: (pattern: IPattern | undefined) => void;
  onDelete: (id?: number) => void;
  onAdd: () => void;
  /**
   * Creating a pattern from a video. When given, '+' opens a menu offering it next to a plain
   * new pattern; without it, '+' adds a pattern directly.
   */
  onAddFromVideo?: (source: VideoSource) => void;
  /** Scrolls this pattern into view whenever the value changes. */
  reveal?: { id: number; at: number };
  onEdit: (pattern: IPattern) => void;
  /** Suggesting a change to a figure of a subscribed list (`PatternListItem`). */
  onSuggestEdit?: (pattern: IPattern) => void;
  /** Opens the list's settings from the toolbar; absent on a read-only list. */
  onEditList?: () => void;
  /** The filter sheet's _Manage_ link for tags: list settings on the Tags section. */
  onManageTags?: () => void;
  /** The list's sequences, so deleting a figure can name those that use it. */
  sequences?: ISequence[];
  /** Opens a sequence from a figure's "In: …". */
  onOpenSequence?: (id: string) => void;
  /** Opens another figure, and maybe one of its notes, from a figure's notes or _Ways in_. */
  onOpenPattern?: (patternId: number, noteId?: string) => void;
  /** A note of the selected figure to open. */
  openNote?: OpenNoteRequest;
};

const PatternList: React.FC<PatternListProps> = (props) => {
  const { t, i18n } = useTranslation();
  const isReadonly = props.isReadonly ?? false;
  const { compactList } = useThemeContext();

  const [isFilterVisible, setIsFilterVisible] = useState(false);
  const [filter, setFilter] = useState<PatternFilter>({
    name: "",
    types: [],
    levels: [],
    counts: undefined,
    tags: [],
  });

  const [isAddMenuVisible, setIsAddMenuVisible] = useState(false);
  const [sortConfig, setSortConfig] = useState<SortConfig>({
    field: "name",
    order: "asc",
  });

  const { filteredPatterns, hasActiveFilter, activeFilters } = usePatternFilter(
    props.patterns,
    filter,
  );
  // The active list's levels, in its order: they rank the level sort and name its sections.
  const levels = useActiveListLevels();
  const levelIds = useMemo(() => levels.map((level) => level.id), [levels]);
  const { sortedPatterns } = usePatternSort(
    filteredPatterns,
    sortConfig,
    props.patternTypes,
    levelIds,
  );
  const entries = useMemo(
    () =>
      buildListEntries(
        sortedPatterns,
        sortConfig.field,
        props.patternTypes ?? [],
        {
          level: (id) => levelName(levels, id, t),
          counts: (n) => t("countsSection", { n }),
          day: (timestamp) =>
            new Date(timestamp).toLocaleDateString(i18n.language, {
              weekday: "short",
              day: "numeric",
              month: "short",
              year: "numeric",
            }),
          noLevel: t("noLevel"),
          noType: t("noType"),
          noDate: t("noDateSection"),
        },
      ),
    [
      sortedPatterns,
      sortConfig.field,
      props.patternTypes,
      levels,
      t,
      i18n.language,
    ],
  );
  // Section headers stay at the top while their patterns scroll under them.
  const stickyHeaderIndices = useMemo(
    () => entries.flatMap((entry, i) => (entry.kind === "section" ? [i] : [])),
    [entries],
  );

  const listRef = useRef<FlatList<PatternListEntry>>(null);
  const revealIndex = props.reveal
    ? entries.findIndex(
        (e) => e.kind === "pattern" && e.pattern.id === props.reveal!.id,
      )
    : -1;
  // Revealing also selects the row, which collapses whichever row was open before. The list
  // learns the new row heights only from the next layout, so scrolling at once used the old
  // offsets and overshot when the collapsed row was above. Wait for the relayout (the content
  // size changes), with a timer for when it does not.
  const pendingReveal = useRef<number | null>(null);
  const flushReveal = () => {
    const index = pendingReveal.current;
    if (index === null) return;
    pendingReveal.current = null;
    listRef.current?.scrollToIndex({ index, viewPosition: 0 });
  };
  useEffect(() => {
    if (revealIndex < 0) return;
    pendingReveal.current = revealIndex;
    const fallback = setTimeout(flushReveal, REVEAL_FALLBACK_MS);
    return () => clearTimeout(fallback);
    // Only a new reveal scrolls, not every re-sort while one is set.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.reveal]);

  const keyExtractor = useCallback((entry: PatternListEntry) => entry.key, []);

  // Rebuilt whenever the row's inputs change; PatternListItem is memoised, so
  // only the rows whose props actually differ re-render.
  const renderItem = useCallback(
    ({ item }: ListRenderItemInfo<PatternListEntry>) =>
      item.kind === "section" ? (
        <PatternSectionHeader
          title={item.title}
          count={item.count}
          color={item.color}
          compact={compactList}
        />
      ) : (
        <PatternListItem
          pattern={item.pattern}
          allPatterns={props.patterns}
          patternTypes={props.patternTypes}
          modifiers={props.modifiers}
          isReadonly={isReadonly}
          isSelected={props.selectedPattern?.id === item.pattern.id}
          compact={compactList}
          onSelect={props.onSelect}
          onEdit={props.onEdit}
          onSuggestEdit={props.onSuggestEdit}
          onDelete={props.onDelete}
          sequences={props.sequences}
          onOpenSequence={props.onOpenSequence}
          onOpenPattern={props.onOpenPattern}
          openNote={
            props.selectedPattern?.id === item.pattern.id
              ? props.openNote
              : undefined
          }
          textQuery={filter.name}
        />
      ),
    [
      props.patterns,
      props.patternTypes,
      props.modifiers,
      props.selectedPattern?.id,
      props.onSelect,
      props.onEdit,
      props.onSuggestEdit,
      props.onDelete,
      props.sequences,
      props.onOpenSequence,
      props.onOpenPattern,
      props.openNote,
      isReadonly,
      compactList,
      filter.name,
    ],
  );

  return (
    <>
      <ListToolbar
        sort={sortConfig}
        sortOptions={patternSortOptions(t)}
        onSortChange={setSortConfig}
        sortTitle={t("sortPatterns")}
        activeFilters={activeFilters}
        onFilter={() => setIsFilterVisible(true)}
        filterAccessibilityLabel={t("filterPatterns")}
        isReadonly={isReadonly}
        onEditList={props.onEditList}
        onAdd={
          props.onAddFromVideo ? () => setIsAddMenuVisible(true) : props.onAdd
        }
        addAccessibilityLabel={t("addPattern")}
      />

      <FlatList
        // Android drew blank headers when a list without sections gained them (a sort by name
        // switched to one by type, say): their space was kept, their text never painted. A new
        // list for that change avoids it.
        key={stickyHeaderIndices.length > 0 ? "sections" : "rows"}
        ref={listRef}
        // A frame later: the cells' own layouts, which the offsets come from, land around the
        // same time as the content size.
        onContentSizeChange={() => requestAnimationFrame(flushReveal)}
        // Rows are not laid out ahead, so a far one first needs an estimated jump.
        onScrollToIndexFailed={({ index, averageItemLength }) =>
          listRef.current?.scrollToOffset({
            offset: index * averageItemLength,
          })
        }
        style={styles.scrollView}
        data={entries}
        stickyHeaderIndices={stickyHeaderIndices}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Text style={styles.emptyStateText}>
              {hasActiveFilter ? t("noMatchingPatterns") : t("noPatterns")}
            </Text>
            {!hasActiveFilter && !isReadonly && (
              <Text style={styles.emptyStateHint}>{t("noPatternsHint")}</Text>
            )}
          </View>
        }
      />

      <PatternFilterBottomSheet
        visible={isFilterVisible}
        onClose={() => setIsFilterVisible(false)}
        onApplyFilter={setFilter}
        currentFilter={filter}
        allPatterns={props.patterns}
        patternTypes={props.patternTypes}
        onManageTags={props.onManageTags}
      />

      {props.onAddFromVideo && (
        <BottomSheet
          visible={isAddMenuVisible}
          onClose={() => setIsAddMenuVisible(false)}
          title={t("addPattern")}
          maxHeight="40%"
          minHeight="25%"
        >
          <View style={styles.menu}>
            {(
              [
                {
                  key: "new",
                  label: t("addPatternNew"),
                  icon: "plus",
                  action: props.onAdd,
                },
                {
                  key: "video",
                  label: t("addPatternFromVideo"),
                  icon: "video-plus-outline",
                  action: () => props.onAddFromVideo?.("library"),
                },
                {
                  key: "camera",
                  label: t("addPatternRecordVideo"),
                  icon: "video-outline",
                  action: () => props.onAddFromVideo?.("camera"),
                },
              ] as {
                key: string;
                label: string;
                icon: IconName;
                action: () => void;
              }[]
            ).map(({ key, label, icon, action }) => (
              <ListRow
                key={key}
                title={label}
                icon={icon}
                onPress={() => {
                  setIsAddMenuVisible(false);
                  action();
                }}
              />
            ))}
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
  emptyStateHint: {
    ...theme.typography.bodySmall,
    color: theme.colors.textMuted,
    textAlign: "center",
    marginTop: theme.space.sm,
    paddingHorizontal: theme.space.xl,
  },
}));

export default PatternList;
