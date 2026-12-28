import React from "react";
import { ScrollView, Text, View } from "react-native";
import { Chip } from "@/src/common/ui";
import { StyleSheet } from "react-native-unistyles";
import { useTranslation } from "react-i18next";
import { useActiveListGroups } from "@/src/pattern/data/components/ActivePatternListContext";
import {
  IModifier,
  IModifierGroup,
  IPatternModifierRef,
} from "@/src/pattern/types/IPatternList";

export type ModifierPillStripProps = {
  /** All modifiers defined on the list */
  modifiers: IModifier[];
  /** The pattern's currently attached non-universal modifier refs */
  modifierRefs: IPatternModifierRef[];
  /** The pattern's own videos; with them, the Base pill is marked as having videos. */
  baseVideoCount: number;
  /** null = "Base" selected */
  selectedModifierId: string | null;
  onSelect: (modifierId: string | null) => void;
  /** When true the strip renders detach (×) buttons and an attach (+) pill */
  isEditMode?: boolean;
  onDetachModifier?: (modifierId: string) => void;
  /** Called when the user taps the attach (+) pill */
  onShowAttachPicker?: () => void;
  /** Leaves out what a variant is, under the Base pill (a sequence's step, beside the others). */
  hideHint?: boolean;
  /**
   * The list's modifier groups: their variants follow the other universal modifiers, each
   * group's under its name ("Anchor:"), so they read as alternatives (#186, phase 3). Absent:
   * the active list's.
   */
  groups?: IModifierGroup[];
};

const ModifierPillStrip: React.FC<ModifierPillStripProps> = ({
  modifiers,
  modifierRefs,
  baseVideoCount,
  selectedModifierId,
  onSelect,
  isEditMode = false,
  onDetachModifier,
  onShowAttachPicker,
  hideHint = false,
  groups: groupsProp,
}) => {
  const { t } = useTranslation();
  const listGroups = useActiveListGroups();
  const groups = groupsProp ?? listGroups;

  const universalModifiers = modifiers.filter((m) => m.universal);
  const grouped = groups
    .map((group) => ({
      group,
      variants: universalModifiers.filter((m) => m.groupId === group.id),
    }))
    .filter(({ variants }) => variants.length > 0);
  const inShownGroup = new Set(
    grouped.flatMap(({ variants }) => variants.map((m) => m.id)),
  );
  const attachedNonUniversal = modifiers.filter(
    (m) => !m.universal && modifierRefs.some((ref) => ref.modifierId === m.id),
  );

  // A pill whose variant has videos carries a camera, so switching to one without them is no
  // surprise: the video section shows an empty frame for it.
  const videoMark = (count: number) =>
    count > 0
      ? {
          trailingIcon: "video-outline" as const,
          accessibilityHint: t("variantHasVideos"),
        }
      : {};
  const attachedVideoCount = (modifierId: string) =>
    modifierRefs
      .filter((ref) => ref.modifierId === modifierId)
      .reduce((count, ref) => count + ref.videoRefs.length, 0);

  const selectedModifier = modifiers.find((m) => m.id === selectedModifierId);

  const hasAnyAttachedModifier =
    universalModifiers.length > 0 || attachedNonUniversal.length > 0;

  // Don't render the strip at all if there's nothing to show (view mode with no modifiers)
  if (!isEditMode && !hasAnyAttachedModifier) {
    return null;
  }

  const positionLabel = (modifier: IModifier) =>
    modifier.position === "prefix"
      ? t("modifierPositionPrefix")
      : modifier.position === "postfix"
        ? t("modifierPositionPostfix")
        : t("modifierPositionAmends");

  const universalChip = (mod: IModifier) => (
    <Chip
      key={mod.id}
      label={mod.name}
      badge={positionLabel(mod)}
      icon="all-inclusive"
      selected={selectedModifierId === mod.id}
      onPress={() => onSelect(mod.id)}
      {...videoMark(mod.videoRefs.length)}
    />
  );

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{t("variant")}</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.strip}
      >
        <Chip
          label={t("basePattern")}
          selected={selectedModifierId === null}
          onPress={() => onSelect(null)}
          {...videoMark(baseVideoCount)}
        />

        {/* Non-universal attached modifiers — before the universal ones */}
        {attachedNonUniversal.map((mod) => (
          <Chip
            key={mod.id}
            label={mod.name}
            badge={positionLabel(mod)}
            selected={selectedModifierId === mod.id}
            onPress={() => onSelect(mod.id)}
            {...videoMark(attachedVideoCount(mod.id))}
            {...(isEditMode &&
              onDetachModifier && {
                onRemove: () => onDetachModifier(mod.id),
                // Names the modifier, so the control is distinguishable both
                // from the other pills' detach buttons and from the one that
                // removes a video.
                removeLabel: `${t("detachModifier")}: ${mod.name}`,
              })}
          />
        ))}

        {isEditMode && onShowAttachPicker && (
          <Chip
            label={t("attachModifier")}
            icon="plus"
            onPress={onShowAttachPicker}
          />
        )}

        {/* Universal modifiers — always last, marked by an icon rather than
            by colour alone */}
        {universalModifiers
          .filter((mod) => !inShownGroup.has(mod.id))
          .map(universalChip)}

        {grouped.map(({ group, variants }) => (
          <React.Fragment key={group.id}>
            <Text style={styles.groupHeading}>
              {t("modifierGroupHeading", { name: group.name })}
            </Text>
            {variants.map(universalChip)}
          </React.Fragment>
        ))}
      </ScrollView>
      {/* What the chosen variant changes; with none chosen, what a variant is. Someone who
          opens a pattern from the Map has not seen the Modifiers tab (tester review 1). */}
      {selectedModifier?.description ? (
        <Text style={styles.note}>{selectedModifier.description}</Text>
      ) : !isEditMode && !hideHint && selectedModifierId === null ? (
        <Text style={styles.note}>{t("variantHint")}</Text>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create((theme) => ({
  container: {
    marginVertical: theme.space.xs,
  },
  title: {
    ...theme.typography.caption,
    fontWeight: "600",
    color: theme.colors.textMuted,
    textTransform: "uppercase",
    letterSpacing: 0.8,
    marginBottom: theme.space.xs,
  },
  groupHeading: {
    ...theme.typography.caption,
    fontWeight: "600",
    color: theme.colors.textMuted,
  },
  note: {
    ...theme.typography.caption,
    color: theme.colors.textMuted,
    marginTop: theme.space.xxs,
  },
  strip: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: theme.space.xs,
    gap: theme.space.sm,
  },
}));

export default ModifierPillStrip;
