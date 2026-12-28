import React from "react";
import { LayoutChangeEvent, View } from "react-native";
import { GestureDetector } from "react-native-gesture-handler";
import Animated, {
  useAnimatedStyle,
  withTiming,
} from "react-native-reanimated";
import { StyleSheet, useUnistyles } from "react-native-unistyles";
import { useTranslation } from "react-i18next";
import {
  AppText,
  Chip,
  Icon,
  IconButton,
  ListRow,
  Tappable,
} from "@/src/common/ui";
import { RevealTextInput } from "@/src/common/components/reveal";
import { getCommonInput } from "@/src/common/utils/CommonStyles";
import {
  IModifier,
  IModifierGroup,
  IPattern,
  ISequenceFigureStep,
  ISequenceStep,
} from "@/src/pattern/types/IPatternList";
import { groupVariants, stepPicks } from "@/src/pattern/list/modifierGroups";
import { PatternType } from "@/src/pattern/types/PatternType";
import ModifierPillStrip from "@/src/pattern/list/ModifierPillStrip";
import {
  formatMark,
  MARK_NUDGE,
  MAX_STEP_NOTE,
  MAX_STEP_TEXT,
  stepCounts,
  stepName,
  stepVariant,
} from "@/src/pattern/sequences/sequences";
import { StepDrag } from "@/src/pattern/sequences/useStepDrag";

/** How long a passed row takes to make way. */
const MAKE_WAY_MS = 120;
/** Picked up, so slightly larger: the cue that does not need hardware. */
const LIFT_SCALE = 1.02;

interface SequenceStepRowProps {
  step: ISequenceStep;
  index: number;
  patterns: IPattern[];
  patternTypes: PatternType[];
  modifiers: IModifier[];
  /** The list's modifier groups: a figure step's picks, one per group (#186, phase 3). */
  groups?: IModifierGroup[];
  /** The step playing in the sequence's video: highlighted. */
  current?: boolean;
  /** The row's place in its box, for keeping the step playing in view. */
  onLayout?: (e: LayoutChangeEvent) => void;
  /**
   * Viewing, with a video that seeks: the step's mark shown, and a tap plays from it (only a
   * marked step takes one).
   */
  onPlay?: () => void;
  /** Editing: with a grip, the step's own fields when expanded, duplicate and remove. */
  edit?: {
    expanded: boolean;
    count: number;
    drag: StepDrag;
    onToggle: () => void;
    onChange: (step: ISequenceStep) => void;
    onDuplicate: () => void;
    onRemove: () => void;
    onMoveBy: (step: -1 | 1) => void;
    /**
     * With a video that seeks: the mark line, where the clock marks the step at the video's
     * time, − and + nudge it and tapping its time plays from there.
     */
    mark?: {
      onMarkHere: () => void;
      onNudge: (by: number) => void;
      onSeek: () => void;
    };
  };
}

/**
 * One step of a sequence: its number, the figure in its type's colour (or the free step's
 * text), the variant and the counts. In the editor it also has a grip to drag it by, and
 * expanded, the variant strip, the free step's text and counts, and the note.
 */
const SequenceStepRow: React.FC<SequenceStepRowProps> = ({
  step,
  index,
  patterns,
  patternTypes,
  modifiers,
  groups = [],
  current = false,
  onLayout,
  onPlay,
  edit,
}) => {
  const { t } = useTranslation();
  const { theme } = useUnistyles();

  const pattern =
    step.kind === "figure"
      ? patterns.find((p) => p.id === step.patternId)
      : undefined;
  const type = pattern
    ? patternTypes.find((pt) => pt.id === pattern.typeId)
    : undefined;
  const variant =
    step.kind === "figure" ? stepVariant(step, pattern, modifiers) : undefined;
  const counts = stepCounts(step, patterns, modifiers);
  // "Anchor: a variant", one per group; a pick changes no counts.
  const picks =
    step.kind === "figure" && pattern ? stepPicks(step, modifiers, groups) : [];

  const title =
    stepName(step, patterns) ??
    t(step.kind === "free" ? "sequenceFreeStep" : "sequenceFigureMissing");
  const details = [
    step.kind === "free" ? t("sequenceFreeStep") : variant?.name,
    ...picks.map(({ group, modifier }) =>
      t("sequenceStepPick", { group: group.name, variant: modifier.name }),
    ),
    counts !== undefined ? t("countsSection", { n: counts }) : undefined,
  ].filter((part): part is string => !!part);
  const subtitle = [details.join(" · "), edit?.expanded ? "" : step.note]
    .filter((line) => !!line)
    .join("\n");

  // Plain data for the worklet: no function is called inside it (React Compiler trap,
  // src/pattern/graph/AGENTS.md).
  const drag = edit?.drag;
  const active = drag?.active;
  const target = drag?.target;
  const offset = drag?.offset;
  const room = drag?.room;
  const moving = useAnimatedStyle(() => {
    if (!active || !target || !offset || !room) return {};
    const from = active.get();
    const to = target.get();
    if (from < 0) return { transform: [{ translateY: 0 }, { scale: 1 }] };
    if (from === index) {
      return {
        transform: [{ translateY: offset.get() }, { scale: LIFT_SCALE }],
        zIndex: 1,
      };
    }
    let shift = 0;
    if (from < to && index > from && index <= to) shift = -room.get();
    if (to < from && index >= to && index < from) shift = room.get();
    return {
      transform: [
        { translateY: withTiming(shift, { duration: MAKE_WAY_MS }) },
        { scale: 1 },
      ],
      zIndex: 0,
    };
  });

  const leading = (
    <View style={styles.leading}>
      <AppText variant="label" color="textMuted" style={styles.number}>
        {index + 1}
      </AppText>
      {step.kind === "figure" ? (
        <View style={styles.dot(type?.color ?? theme.colors.border)} />
      ) : (
        <Icon
          name="text-short"
          size={theme.iconSize.sm}
          color={theme.colors.textMuted}
        />
      )}
    </View>
  );

  const at = step.at !== undefined ? formatMark(step.at) : undefined;

  if (!edit) {
    const playable = !!onPlay && at !== undefined;
    return (
      <View style={styles.row} onLayout={onLayout}>
        <ListRow
          title={title}
          leading={leading}
          subtitle={subtitle || undefined}
          subtitleLines={0}
          meta={onPlay ? at : undefined}
          selected={current}
          onPress={playable ? onPlay : undefined}
          accessibilityLabel={
            playable
              ? t("sequencePlayStep", { n: index + 1, name: title, time: at })
              : undefined
          }
        />
      </View>
    );
  }
  const mark = edit.mark;

  const set = (fields: Partial<ISequenceStep>) =>
    edit.onChange({ ...step, ...fields } as ISequenceStep);

  return (
    <Animated.View
      style={[styles.row, styles.editRow, current && styles.current, moving]}
      onLayout={(e) => {
        edit.drag.onRowLayout(index, {
          y: e.nativeEvent.layout.y,
          height: e.nativeEvent.layout.height,
        });
        onLayout?.(e);
      }}
      testID={`sequence-step-${index}`}
    >
      <View style={styles.header}>
        <GestureDetector gesture={edit.drag.gripGesture(index)}>
          <View
            style={styles.grip}
            accessible
            accessibilityRole="adjustable"
            accessibilityLabel={t("sequenceStepGrip", {
              n: index + 1,
              name: title,
            })}
            accessibilityHint={t("sequenceStepGripHint")}
            accessibilityActions={[
              ...(index > 0
                ? [{ name: "moveUp", label: t("laneMoveUp") }]
                : []),
              ...(index < edit.count - 1
                ? [{ name: "moveDown", label: t("laneMoveDown") }]
                : []),
            ]}
            onAccessibilityAction={(event) => {
              const action = event.nativeEvent.actionName;
              if ((action === "moveUp" || action === "decrement") && index > 0)
                edit.onMoveBy(-1);
              if (
                (action === "moveDown" || action === "increment") &&
                index < edit.count - 1
              )
                edit.onMoveBy(1);
            }}
            testID={`sequence-step-grip-${index}`}
          >
            <Icon
              name="drag-vertical"
              size={theme.iconSize.md}
              color={theme.colors.textMuted}
            />
          </View>
        </GestureDetector>
        <ListRow
          title={title}
          leading={leading}
          subtitle={subtitle || undefined}
          subtitleLines={0}
          expanded={edit.expanded}
          onPress={edit.onToggle}
          // A shortcut only: the copy button does the same.
          onLongPress={edit.onDuplicate}
          accessibilityLabel={t("sequenceStepLabel", {
            n: index + 1,
            name: title,
          })}
          style={styles.rowBody}
          trailing={
            <View style={styles.actions}>
              <IconButton
                icon="content-copy"
                size={theme.iconSize.md}
                onPress={edit.onDuplicate}
                accessibilityLabel={t("sequenceDuplicateStep", {
                  n: index + 1,
                })}
              />
              <IconButton
                icon="close"
                size={theme.iconSize.md}
                color="danger"
                onPress={edit.onRemove}
                accessibilityLabel={t("sequenceRemoveStep", { n: index + 1 })}
              />
            </View>
          }
        />
      </View>

      {mark && (
        <View style={styles.markLine}>
          <IconButton
            icon="clock-outline"
            size={theme.iconSize.md}
            color="primary"
            onPress={mark.onMarkHere}
            accessibilityLabel={t("sequenceMarkHere", { n: index + 1 })}
            testID={`sequence-mark-here-${index}`}
          />
          {at !== undefined ? (
            <>
              <Tappable
                onPress={mark.onSeek}
                accessibilityLabel={t("sequencePlayStep", {
                  n: index + 1,
                  name: title,
                  time: at,
                })}
                style={styles.markTime}
              >
                <AppText variant="label">{at}</AppText>
              </Tappable>
              <IconButton
                icon="minus"
                size={theme.iconSize.md}
                onPress={() => mark.onNudge(-MARK_NUDGE)}
                accessibilityLabel={t("sequenceNudgeEarlier", {
                  n: index + 1,
                })}
              />
              <IconButton
                icon="plus"
                size={theme.iconSize.md}
                onPress={() => mark.onNudge(MARK_NUDGE)}
                accessibilityLabel={t("sequenceNudgeLater", { n: index + 1 })}
              />
            </>
          ) : (
            <AppText variant="caption" color="textMuted">
              {t("sequenceStepNotMarked")}
            </AppText>
          )}
        </View>
      )}

      {edit.expanded && (
        <View style={styles.body}>
          {step.kind === "figure" && pattern && (
            <ModifierPillStrip
              // A grouped modifier is a pick, in its group's row below, never the variant.
              modifiers={modifiers.filter((m) => !m.groupId)}
              modifierRefs={pattern.modifierRefs ?? []}
              baseVideoCount={0}
              selectedModifierId={variant?.id ?? null}
              onSelect={(modifierId) => {
                const { modifierId: _old, ...rest } = step;
                edit.onChange(modifierId ? { ...rest, modifierId } : rest);
              }}
              hideHint
            />
          )}
          {step.kind === "figure" &&
            pattern &&
            groups.map((group) => (
              <GroupPickRow
                key={group.id}
                group={group}
                modifiers={modifiers}
                step={step}
                onChange={edit.onChange}
              />
            ))}
          {step.kind === "free" && (
            <View style={styles.freeFields}>
              <RevealTextInput
                value={step.text}
                onChangeText={(text) => set({ text })}
                placeholder={t("sequenceFreeStepPlaceholder")}
                accessibilityLabel={t("sequenceFreeStepText")}
                maxLength={MAX_STEP_TEXT}
                autoFocus={!step.text}
                style={[styles.input, styles.freeText]}
                placeholderTextColor={theme.colors.textMuted}
              />
              <RevealTextInput
                value={step.counts !== undefined ? String(step.counts) : ""}
                onChangeText={(text) => {
                  const n = parseInt(text.replace(/\D/g, ""), 10);
                  if (n > 0) {
                    set({ counts: n });
                  } else {
                    const { counts: _gone, ...rest } = step;
                    edit.onChange(rest);
                  }
                }}
                placeholder={t("counts")}
                accessibilityLabel={t("counts")}
                keyboardType="numeric"
                maxLength={3}
                style={[styles.input, styles.freeCounts]}
                placeholderTextColor={theme.colors.textMuted}
              />
            </View>
          )}
          <RevealTextInput
            value={step.note ?? ""}
            onChangeText={(note) => set({ note })}
            placeholder={t("sequenceStepNotePlaceholder")}
            accessibilityLabel={t("sequenceStepNote")}
            maxLength={MAX_STEP_NOTE}
            multiline
            style={styles.input}
            placeholderTextColor={theme.colors.textMuted}
          />
        </View>
      )}
    </Animated.View>
  );
};

/**
 * One group's row under a figure step's variant strip: "Anchor · pick one", its variants and
 * _None_. Choosing one replaces the step's pick in that group.
 */
const GroupPickRow: React.FC<{
  group: IModifierGroup;
  modifiers: IModifier[];
  step: ISequenceFigureStep;
  onChange: (step: ISequenceStep) => void;
}> = ({ group, modifiers, step, onChange }) => {
  const { t } = useTranslation();
  const variants = groupVariants(group, modifiers);
  if (variants.length === 0) return null;
  const ids = new Set(variants.map((m) => m.id));
  const others = (step.picks ?? []).filter((id) => !ids.has(id));
  const picked = (step.picks ?? []).find((id) => ids.has(id));
  const pick = (id?: string) => {
    const { picks: _old, ...rest } = step;
    const picks = id ? [...others, id] : others;
    onChange(picks.length > 0 ? { ...rest, picks } : rest);
  };
  return (
    <View style={styles.pickRow} testID={`step-group-${group.id}`}>
      <AppText variant="caption" color="textMuted">
        {t("sequenceGroupPickOne", { name: group.name })}
      </AppText>
      <View style={styles.pickChips}>
        <Chip
          label={t("modifierGroupNone")}
          selected={!picked}
          onPress={() => pick(undefined)}
        />
        {variants.map((m) => (
          <Chip
            key={m.id}
            label={m.name}
            selected={picked === m.id}
            onPress={() => pick(m.id)}
          />
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create((theme) => ({
  pickRow: { gap: theme.space.xs, marginTop: theme.space.xs },
  pickChips: { flexDirection: "row", flexWrap: "wrap", gap: theme.space.xs },
  row: {
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surface,
    marginBottom: theme.space.xs,
  },
  editRow: {
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  current: {
    borderColor: theme.colors.primary,
    backgroundColor: theme.colors.surfaceVariant,
  },
  markLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.space.xs,
    paddingLeft: theme.touchTarget,
    paddingRight: theme.space.sm,
    paddingBottom: theme.space.xs,
  },
  markTime: {
    paddingHorizontal: theme.space.xs,
    paddingVertical: theme.space.xxs,
    borderRadius: theme.radius.sm,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
  },
  grip: {
    alignSelf: "stretch",
    justifyContent: "center",
    paddingHorizontal: theme.space.xs,
    minWidth: theme.touchTarget,
    alignItems: "center",
  },
  rowBody: {
    flex: 1,
    paddingLeft: 0,
  },
  leading: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.space.xs,
  },
  number: {
    minWidth: theme.space.xl,
    textAlign: "right",
  },
  dot: (color: string) => ({
    width: theme.space.md,
    height: theme.space.md,
    borderRadius: theme.radius.pill,
    backgroundColor: color,
  }),
  actions: {
    flexDirection: "row",
    alignItems: "center",
  },
  body: {
    paddingHorizontal: theme.space.md,
    paddingBottom: theme.space.sm,
    gap: theme.space.xs,
  },
  freeFields: {
    flexDirection: "row",
    gap: theme.space.sm,
  },
  input: getCommonInput(theme),
  freeText: { flex: 1 },
  freeCounts: { width: 80 },
}));

export default SequenceStepRow;
