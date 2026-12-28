import React, { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { StyleSheet } from "react-native-unistyles";
import {
  IModifier,
  IPattern,
  ISequence,
  IVideoReference,
} from "@/src/pattern/types/IPatternList";
import { sequencesUsing } from "@/src/pattern/sequences/sequences";
import { PatternType } from "@/src/pattern/types/PatternType";
import { useTranslation } from "react-i18next";
import { useActiveListLevels } from "@/src/pattern/data/components/ActivePatternListContext";
import { levelName } from "@/src/pattern/types/PatternLevel";
import {
  getCommon2ndOrderLabel,
  getCommonLabel,
  getCommonPrereqContainer,
  getCommonPrereqItem,
  getCommonRow,
  getCommonTagItem,
  getCommonTagText,
} from "@/src/common/utils/CommonStyles";
import VideoCarousel from "@/src/common/components/VideoCarousel";
import ModifierPillStrip from "@/src/pattern/list/ModifierPillStrip";
import TranscriptSheet from "@/src/transcribe/components/TranscriptSheet";
import FigureNotes, { OpenNoteRequest } from "@/src/pattern/notes/FigureNotes";
import WaysIn from "@/src/pattern/notes/WaysIn";
import { effectiveVariant } from "@/src/pattern/types/VariantOverrides";

type PatternDetailsProps = {
  selectedPattern: IPattern;
  patterns: IPattern[];
  patternTypes?: PatternType[]; // Optional for type name lookup
  modifiers?: IModifier[];
  /**
   * Rule above the content, separating it from whatever sits on top.
   *
   * Earns its keep in `PatternListItem`, where the details expand directly
   * under the row. In the details modal the header already has a rule, and
   * two stacked separators is one too many — so that passes `false`.
   */
  showTopSeparator?: boolean;
  /** The list's sequences: those this figure is danced in show as "In: …". */
  sequences?: ISequence[];
  /** Opens one of them; without it they are named but not links. */
  onOpenSequence?: (id: string) => void;
  /**
   * Opens another figure's details (one a note leads into), and there one of its notes (a
   * _Ways in_ line); without it those are named but not links.
   */
  onOpenPattern?: (patternId: number, noteId?: string) => void;
  /** A note of this figure to open, from `onOpenPattern`'s `noteId`. */
  openNote?: OpenNoteRequest;
};

const PatternDetails: React.FC<PatternDetailsProps> = ({
  selectedPattern,
  patterns,
  patternTypes,
  modifiers = [],
  showTopSeparator = true,
  sequences,
  onOpenSequence,
  onOpenPattern,
  openNote,
}) => {
  const { t } = useTranslation();
  const levels = useActiveListLevels();
  const [selectedModifierId, setSelectedModifierId] = useState<string | null>(
    null,
  );
  // A transcribed video's transcript (L4), to follow along and jump to a moment. Read only:
  // copying lines and suggestions belong to the edit form.
  const [transcriptOf, setTranscriptOf] = useState<IVideoReference | null>(
    null,
  );

  // Get type display name
  const getTypeName = () => {
    // Look up type name from patternTypes
    const type = patternTypes?.find((pt) => pt.id === selectedPattern.typeId);
    return type ? type.slug : selectedPattern.typeId;
  };

  // Resolve which videoRefs to show based on the selected pill
  const activeVideoRefs = (() => {
    if (selectedModifierId === null) {
      return selectedPattern.videoRefs ?? [];
    }
    const mod = modifiers.find((m) => m.id === selectedModifierId);
    if (!mod) return [];
    if (mod.universal) return mod.videoRefs ?? [];
    const ref = (selectedPattern.modifierRefs ?? []).find(
      (r) => r.modifierId === selectedModifierId,
    );
    return ref?.videoRefs ?? [];
  })();

  // The picked variant's own counts, rhythm, level and description where it has them (#134),
  // else the figure's. Only an attached modifier's variant has its own.
  const selectedModifier = modifiers.find((m) => m.id === selectedModifierId);
  const shown = effectiveVariant(
    selectedPattern,
    selectedModifier && !selectedModifier.universal
      ? (selectedPattern.modifierRefs ?? []).find(
          (r) => r.modifierId === selectedModifierId,
        )
      : undefined,
  );
  // A level the list does not have shows as none.
  const selectedLevel = levelName(levels, shown.level, t);

  // When any variant has videos, the video slot keeps its height for one without: the content
  // below no longer jumps up and back as the variant changes. A pattern with no videos at all
  // spends no room on it.
  const universalModifiers = modifiers.filter((m) => m.universal);
  const attachedRefs = (selectedPattern.modifierRefs ?? []).filter((ref) =>
    modifiers.some((m) => !m.universal && m.id === ref.modifierId),
  );
  const videoSets = [
    selectedPattern.videoRefs ?? [],
    ...universalModifiers.map((m) => m.videoRefs ?? []),
    ...attachedRefs.map((ref) => ref.videoRefs),
  ];
  const anyVariantHasVideos = videoSets.some((set) => set.length > 0);
  // Likewise the row under the player, when any variant fills it (a page count, a transcript).
  const anyVariantHasFooter = videoSets.some(
    (set) => set.length > 1 || set.some((video) => !!video.transcript),
  );

  return (
    <View
      style={[styles.detailsContainer, !showTopSeparator && styles.unseparated]}
    >
      {!!selectedPattern.alsoCalled?.length && (
        <Text style={styles.alsoCalled}>
          {t("alsoCalledLine", {
            names: selectedPattern.alsoCalled.join(", "),
          })}
        </Text>
      )}
      {!!shown.description && (
        <Text style={styles.patternDetailsDesc}>{shown.description}</Text>
      )}
      {/* Modifier pill strip + contextual video carousel */}
      <ModifierPillStrip
        modifiers={modifiers}
        modifierRefs={selectedPattern.modifierRefs ?? []}
        baseVideoCount={selectedPattern.videoRefs?.length ?? 0}
        selectedModifierId={selectedModifierId}
        onSelect={setSelectedModifierId}
        isEditMode={false}
      />
      {/* Mounted for every variant once any has videos: remounting it re-measured its width
          and flickered on the way back from a variant without them. */}
      {anyVariantHasVideos && (
        <VideoCarousel
          videoRefs={activeVideoRefs}
          generatedLabel={t("videoBadgeSilhouette")}
          onOpenTranscript={setTranscriptOf}
          transcriptLabel={t("transcriptShow")}
          paused={transcriptOf !== null}
          emptyLabel={t("variantNoVideos")}
          reserveFooter={anyVariantHasFooter}
        />
      )}
      <TranscriptSheet
        target={
          transcriptOf?.transcript
            ? {
                patternName: selectedPattern.name,
                sourceUri: transcriptOf.value,
                transcript: transcriptOf.transcript,
                hasSound: !transcriptOf.generated,
              }
            : null
        }
        onClose={() => setTranscriptOf(null)}
      />
      <WaysIn
        pattern={selectedPattern}
        patterns={patterns}
        modifiers={modifiers}
        onOpenNote={onOpenPattern}
      />
      <FigureNotes
        pattern={selectedPattern}
        onOpenPattern={onOpenPattern}
        openNote={openNote}
      />
      <View style={styles.patternDetailsRow}>
        <View style={styles.patternDetailsCol}>
          <Text style={styles.label}>{t("counts")}:</Text>
          <Text style={styles.patternDetailsValue}>{shown.counts}</Text>
        </View>
        <View style={styles.patternDetailsCol}>
          <Text style={styles.label}>{t("type")}:</Text>
          <Text style={styles.patternDetailsValue}>{getTypeName()}</Text>
        </View>
        {/* Level is optional (it matters for courses); unset, it takes no room. */}
        {!!selectedLevel && (
          <View style={styles.patternDetailsCol}>
            <Text style={styles.label}>{t("level")}:</Text>
            <Text style={styles.patternDetailsValue}>{selectedLevel}</Text>
          </View>
        )}
      </View>
      {/* A row of its own: a long rhythm wraps, and would push the labels beside it out of line. */}
      {!!shown.rhythm && (
        <View style={styles.patternDetailsRow}>
          <View style={styles.patternDetailsCol}>
            <Text style={styles.label}>{t("rhythm")}:</Text>
            <Text style={styles.patternDetailsValue}>{shown.rhythm}</Text>
          </View>
        </View>
      )}
      {getPrerequisiteView(selectedPattern, patterns, t, styles)}
      {getBuildsIntoView(selectedPattern, patterns, t, styles)}
      <SequencesUsing
        sequences={sequencesUsing(sequences, selectedPattern.id)}
        onOpen={onOpenSequence}
      />
      {getTagView(selectedPattern, t, styles)}
    </View>
  );
};

function getPrerequisiteView(
  selectedPattern: IPattern,
  patterns: IPattern[],
  t: any,
  styles: Styles,
) {
  return (
    <View style={styles.multiSelectContainer}>
      <Text style={styles.label}>{t("prerequisites")}:</Text>
      {selectedPattern.prerequisites.length === 0 ? (
        <Text style={styles.patternDetailsDesc}>
          {t("patternDetailsNoPrerequisites")}
        </Text>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {getPrerequisites(selectedPattern, patterns, styles)}
        </ScrollView>
      )}
    </View>
  );
}

function getPrerequisites(
  selectedPattern: IPattern,
  patterns: IPattern[],
  styles: Styles,
) {
  return (
    <>
      {selectedPattern.prerequisites.map((preRequisiteId: number) => {
        const prerequisite = patterns.find((p) => p.id === preRequisiteId);
        return prerequisite ? (
          <View key={preRequisiteId} style={styles.prereqItem}>
            <Text style={styles.otherLabel}>{prerequisite.name}</Text>
          </View>
        ) : null;
      })}
    </>
  );
}

/**
 * "In: Rallye 2026, Workshop combo": the sequences this figure is danced in, each opening it.
 * Nothing at all when there are none, like tags: most figures are in no sequence, and saying so
 * on each would be noise.
 */
const SequencesUsing: React.FC<{
  sequences: ISequence[];
  onOpen?: (id: string) => void;
}> = ({ sequences, onOpen }) => {
  const { t } = useTranslation();
  if (sequences.length === 0) return null;
  return (
    <View style={styles.multiSelectContainer} testID="details-in-sequences">
      <Text style={styles.label}>{t("inSequences")}:</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        {sequences.map((sequence) =>
          onOpen ? (
            <Pressable
              key={sequence.id}
              style={styles.prereqItem}
              onPress={() => onOpen(sequence.id)}
              accessibilityRole="link"
              accessibilityLabel={t("sequenceOpenNamed", {
                name: sequence.name,
              })}
            >
              <Text style={[styles.otherLabel, styles.link]}>
                {sequence.name}
              </Text>
            </Pressable>
          ) : (
            <View key={sequence.id} style={styles.prereqItem}>
              <Text style={styles.otherLabel}>{sequence.name}</Text>
            </View>
          ),
        )}
      </ScrollView>
    </View>
  );
};

/**
 * Tags, or nothing at all when there are none.
 *
 * Unlike prerequisites and "builds into" — which say so explicitly, because
 * "nothing comes before this" answers a question someone opened a *graph*
 * detail view to ask — an absent tag list carries no information. A bare
 * "Tags:" with a blank after it is just height.
 */
function getTagView(selectedPattern: IPattern, t: any, styles: Styles) {
  if (selectedPattern.tags.length === 0) return null;

  return (
    <View style={styles.tagsRow}>
      <Text style={styles.label}>{t("tags")}: </Text>
      <View style={styles.tagsRow}>
        {selectedPattern.tags.map((tag, idx) => (
          <View key={idx} style={styles.tagItem}>
            <Text key={idx} style={styles.tagText}>
              {tag}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function getBuildsIntoView(
  selectedPattern: IPattern,
  patterns: IPattern[],
  t: any,
  styles: Styles,
) {
  const dependents = patterns.filter((pattern) =>
    pattern.prerequisites.includes(selectedPattern.id),
  );
  if (dependents.length === 0) {
    return (
      <View style={styles.multiSelectContainer}>
        <Text style={styles.label}>{t("buildsInto")}:</Text>
        <Text style={styles.patternDetailsDesc}>
          {t("noDependentPatterns")}
        </Text>
      </View>
    );
  }
  return (
    <View style={styles.multiSelectContainer}>
      <Text style={styles.label}>{t("buildsInto")}:</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        {dependents.map((dep) => (
          <View key={dep.id} style={styles.prereqItem}>
            <Text style={styles.otherLabel}>{dep.name}</Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create((theme) => {
  return {
    sectionTitle: {
      ...theme.typography.title,
      color: theme.colors.text,
      marginBottom: theme.space.sm,
    },
    otherLabel: getCommon2ndOrderLabel(theme),
    link: { color: theme.colors.primary },
    label: getCommonLabel(theme),
    multiSelectContainer: {
      ...getCommonPrereqContainer(theme),
      marginTop: theme.space.none,
    },
    prereqItem: getCommonPrereqItem(theme),
    tagsRow: {
      ...getCommonRow(),
      flexWrap: "wrap",
    },
    tagItem: getCommonTagItem(theme),
    tagText: getCommonTagText(theme),
    detailsContainer: {
      borderTopWidth: 1,
      borderTopColor: theme.colors.border,
      paddingTop: theme.space.sm,
      marginTop: theme.space.sm,
    },
    unseparated: {
      borderTopWidth: 0,
      paddingTop: theme.space.none,
      marginTop: theme.space.none,
    },
    patternName: {
      ...theme.typography.headline,
      marginBottom: theme.space.xs,
      color: theme.colors.text,
    },
    alsoCalled: {
      ...theme.typography.bodySmall,
      color: theme.colors.textMuted,
      marginBottom: theme.space.xs,
    },
    patternDetailsDesc: {
      ...theme.typography.bodySmall,
      fontStyle: "italic",
      color: theme.colors.textMuted,
      marginBottom: theme.space.sm,
    },
    patternDetailsRow: {
      ...getCommonRow(),
      // Labels line up across the row even when a value wraps.
      alignItems: "flex-start",
      marginBottom: theme.space.sm,
    },
    patternDetailsCol: { flex: 1 },
    patternDetailsValue: {
      ...theme.typography.button,
      fontWeight: "bold",
      color: theme.colors.textMuted,
    },
  };
});

export default PatternDetails;

type Styles = typeof styles;
