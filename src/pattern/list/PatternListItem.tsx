import React, { useState } from "react";
import { Text, View } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import { Icon, IconButton, ListRow } from "@/src/common/ui";
import { StyleSheet, useUnistyles } from "react-native-unistyles";
import {
  IModifier,
  IPattern,
  ISequence,
} from "@/src/pattern/types/IPatternList";
import { sequencesUsing } from "@/src/pattern/sequences/sequences";
import { PatternType } from "@/src/pattern/types/PatternType";
import PatternDetails from "@/src/pattern/graph/PatternDetails";
import AppDialog from "@/src/common/components/AppDialog";
import { useTranslation } from "react-i18next";
import { useActiveListLevels } from "@/src/pattern/data/components/ActivePatternListContext";
import { levelName } from "@/src/pattern/types/PatternLevel";
import { prefersDarkText } from "@/src/common/theme/contrast";
import { textMatch } from "@/src/pattern/notes/notes";
import type { OpenNoteRequest } from "@/src/pattern/notes/FigureNotes";
import { notesLeadingInto } from "@/src/pattern/notes/leads";

interface PatternListItemProps {
  pattern: IPattern;
  allPatterns: IPattern[];
  patternTypes?: PatternType[];
  modifiers?: IModifier[];
  isReadonly?: boolean;
  isSelected: boolean;
  /** Compact mode: one line, the type as a bare dot, no level. */
  compact?: boolean;
  onSelect: (pattern: IPattern | undefined) => void;
  onEdit: (pattern: IPattern) => void;
  /**
   * Suggesting a change to the list owner, offered in Edit's place on a subscribed list that
   * takes them (`src/pattern/suggestions/figureEdits.ts`).
   */
  onSuggestEdit?: (pattern: IPattern) => void;
  onDelete: (id?: number) => void;
  /** The list's sequences: deleting a figure some of them use names them first. */
  sequences?: ISequence[];
  /** Opens a sequence from the figure's "In: …". */
  onOpenSequence?: (id: string) => void;
  /** Opens another figure, and maybe one of its notes (`PatternDetails`). */
  onOpenPattern?: (patternId: number, noteId?: string) => void;
  openNote?: OpenNoteRequest;
  /**
   * The name filter's text. A row it matches only through another name or a note says which,
   * on a line of its own.
   */
  textQuery?: string;
}

const PatternListItem: React.FC<PatternListItemProps> = ({
  pattern,
  allPatterns,
  patternTypes,
  modifiers,
  isReadonly,
  isSelected,
  compact = false,
  onSelect,
  onEdit,
  onSuggestEdit,
  onDelete,
  sequences,
  onOpenSequence,
  onOpenPattern,
  openNote,
  textQuery,
}) => {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  // Notes elsewhere that lead into it: they stop leading here when it goes.
  const leadingIn = notesLeadingInto(
    allPatterns.filter((p) => p.id !== pattern.id),
    pattern.id,
  );
  const [showConfirmDelete, setShowConfirmDelete] = useState(false);
  const usedIn = sequencesUsing(sequences, pattern.id);

  const handleToggleSelect = () => {
    if (isSelected) {
      onSelect(undefined);
    } else {
      onSelect(pattern);
    }
  };

  const match = textQuery ? textMatch(pattern, textQuery) : undefined;
  const matchLine =
    match?.kind === "alsoCalled"
      ? t("alsoCalledMatch", { name: match.name })
      : match?.kind === "note"
        ? t("noteMatch", { excerpt: match.excerpt })
        : undefined;

  const type = patternTypes?.find((pt) => pt.id === pattern.typeId);
  // Every video of the pattern, its own and those of it with a modifier.
  const videoCount =
    pattern.videoRefs.length +
    (pattern.modifierRefs ?? []).reduce(
      (sum, ref) => sum + ref.videoRefs.length,
      0,
    );
  // The overview names what a pattern is; counts and the rest wait in the opened row.
  const levels = useActiveListLevels();
  const level = levelName(levels, pattern.level, t);

  const videoBadge = videoCount > 0 && (
    <View
      style={styles.videoCount}
      accessible
      accessibilityLabel={t("videosCountA11y", { n: videoCount })}
    >
      <Icon
        name="play-circle-outline"
        size={theme.iconSize.sm}
        color={theme.colors.textMuted}
      />
      <Text style={styles.metaText}>{videoCount}</Text>
    </View>
  );
  const actions = isReadonly ? (
    onSuggestEdit && (
      <IconButton
        icon="pencil-plus-outline"
        size={theme.iconSize.md}
        onPress={() => onSuggestEdit(pattern)}
        accessibilityLabel={t("suggestEdit")}
      />
    )
  ) : (
    <>
      <IconButton
        icon="pencil"
        size={theme.iconSize.md}
        onPress={() => onEdit(pattern)}
        accessibilityLabel={t("editPattern")}
      />
      <IconButton
        icon="trash-can-outline"
        size={theme.iconSize.md}
        color="danger"
        onPress={() => setShowConfirmDelete(true)}
        accessibilityLabel={t("deletePattern")}
      />
    </>
  );

  return (
    <View
      style={[
        styles.patternItem(compact),
        isSelected && styles.patternItemSelected,
      ]}
    >
      <ListRow
        title={pattern.name}
        strong
        dense={compact}
        // In compact mode the type is a bare dot, so the row names it for screen readers.
        accessibilityLabel={
          compact && type ? `${pattern.name}, ${type.slug}` : undefined
        }
        leading={
          compact && type ? (
            <View
              testID="pattern-type-dot"
              style={styles.leadingDot(type.color)}
            />
          ) : undefined
        }
        subtitle={
          compact ? (
            matchLine && (
              <Text style={styles.matchLine} numberOfLines={1}>
                {matchLine}
              </Text>
            )
          ) : (
            <>
              <View style={styles.metaLine}>
                {type && <TypeLabel slug={type.slug} color={type.color} />}
                {!!level && (
                  <Text style={styles.metaText} numberOfLines={1}>
                    {type ? `· ${level}` : level}
                  </Text>
                )}
                {videoBadge}
              </View>
              {matchLine && (
                <Text style={styles.matchLine} numberOfLines={1}>
                  {matchLine}
                </Text>
              )}
            </>
          )
        }
        trailing={
          compact ? (
            <>
              {videoBadge}
              {actions}
            </>
          ) : (
            actions
          )
        }
        expanded={isSelected}
        onPress={handleToggleSelect}
        accessibilityHint={t("selectPattern")}
      />
      {isSelected && (
        <Animated.View
          style={styles.details}
          entering={FadeIn.duration(theme.motion.duration.normal)}
          exiting={FadeOut.duration(theme.motion.duration.fast)}
        >
          <PatternDetails
            selectedPattern={pattern}
            patterns={allPatterns}
            patternTypes={patternTypes}
            modifiers={modifiers}
            sequences={sequences}
            onOpenSequence={onOpenSequence}
            onOpenPattern={onOpenPattern}
            openNote={openNote}
          />
        </Animated.View>
      )}
      <AppDialog
        visible={showConfirmDelete}
        title={t("deletePattern")}
        message={
          (usedIn.length > 0
            ? t("deletePatternInSequences", {
                name: pattern.name,
                sequences: usedIn.map((s) => s.name).join(", "),
              })
            : t("deletePatternConfirm", { name: pattern.name })) +
          (pattern.notes?.length
            ? " " + t("deletePatternNotes", { count: pattern.notes.length })
            : "") +
          (leadingIn > 0
            ? " " + t("deletePatternLeads", { count: leadingIn })
            : "")
        }
        closeLabel={t("cancel")}
        onClose={() => setShowConfirmDelete(false)}
        confirmLabel={t("delete")}
        confirmDestructive
        onConfirm={() => {
          setShowConfirmDelete(false);
          onDelete(pattern.id);
        }}
      />
    </View>
  );
};

/**
 * The pattern's type, named and in its colour: a dot before the name in After Hours, a filled
 * tag in Clipboard (`theme.list.typeLabel`). The colour is the user's, so the tag's text picks
 * black or white.
 */
const TypeLabel: React.FC<{ slug: string; color: string }> = ({
  slug,
  color,
}) => {
  const { theme } = useUnistyles();
  if (theme.list.typeLabel === "dot") {
    return (
      <View style={styles.typeDotLabel}>
        <View style={styles.dot(color)} />
        <Text style={styles.metaText} numberOfLines={1}>
          {slug}
        </Text>
      </View>
    );
  }
  return (
    <View style={styles.tag(color)}>
      <Text
        style={styles.tagText(
          prefersDarkText(color) ? theme.media.black : theme.media.onScrim,
        )}
        numberOfLines={1}
      >
        {slug}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create((theme) => ({
  patternItem: (compact: boolean) => ({
    overflow: "hidden",
    borderRadius: compact ? theme.radius.md : theme.radius.lg,
    borderWidth: 1,
    marginBottom: compact ? theme.space.xxs : theme.list.rowGap,
    borderColor: theme.colors.surface,
    backgroundColor: theme.colors.surface,
  }),
  metaLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.space.sm,
  },
  metaText: {
    ...theme.typography.caption,
    flexShrink: 1,
    color: theme.colors.textMuted,
  },
  matchLine: {
    ...theme.typography.caption,
    fontStyle: "italic",
    color: theme.colors.textMuted,
  },
  videoCount: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.space.xxs,
  },
  typeDotLabel: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.space.xs,
    flexShrink: 1,
  },
  dot: (color: string) => ({
    width: theme.space.sm,
    height: theme.space.sm,
    borderRadius: theme.radius.pill,
    backgroundColor: color,
  }),
  leadingDot: (color: string) => ({
    width: theme.space.md,
    height: theme.space.md,
    borderRadius: theme.radius.pill,
    backgroundColor: color,
  }),
  tag: (color: string) => ({
    flexShrink: 1,
    paddingHorizontal: theme.space.xs,
    paddingVertical: theme.space.xxs,
    borderRadius: theme.radius.xs,
    backgroundColor: color,
  }),
  tagText: (color: string) => ({
    ...theme.typography.badge,
    color,
  }),
  patternItemSelected: {
    borderColor: theme.colors.primary,
  },
  details: {
    paddingHorizontal: theme.space.md,
    paddingBottom: theme.space.md,
  },
}));

export default PatternListItem;
