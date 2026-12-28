import {
  withoutTranscript,
  withoutTranscripts,
} from "@/src/pattern/data/transcripts";
import { withSequenceVideo } from "@/src/pattern/sequences/sequences";
import { mapNoteVideos } from "@/src/pattern/notes/notes";
import {
  IModifier,
  IModifierGroup,
  IPattern,
  ISequence,
  IVideoReference,
} from "@/src/pattern/types/IPatternList";

/**
 * Only URL videos reach a published list. A local video is a file on the
 * publisher's phone: subscribers cannot play it, and its path is not something
 * the privacy policy lets leave the device.
 */
function onlineVideos(refs: IVideoReference[] | undefined): IVideoReference[] {
  return (refs ?? []).filter((ref) => ref.type === "url");
}

/**
 * A pattern as it is published: no local videos, no transcripts (L4), and not when it or its
 * notes were added, which says when the publisher was busy with the list and nothing a
 * subscriber needs. A note whose only videos were on the phone keeps its text, or goes.
 */
export function publishedPattern({
  createdAt: _createdAt,
  ...pattern
}: IPattern): IPattern {
  const notes = pattern.notes?.map(
    ({ createdAt: _noteCreatedAt, ...note }) => note,
  );
  return withoutTranscripts(
    mapNoteVideos(
      {
        ...pattern,
        videoRefs: onlineVideos(pattern.videoRefs),
        modifierRefs: (pattern.modifierRefs ?? []).map((m) => ({
          ...m,
          videoRefs: onlineVideos(m.videoRefs),
        })),
        ...(notes && { notes }),
      },
      onlineVideos,
    ),
  );
}

/** The list's modifiers as they are published: a universal one keeps only its URL videos. */
export function publishedModifiers(modifiers: IModifier[]): IModifier[] {
  return modifiers.map((m) => ({
    ...m,
    videoRefs: onlineVideos(m.videoRefs).map(
      ({ transcript: _t, ...ref }) => ref,
    ),
  }));
}

/**
 * The list's modifier groups as they are published: their notes as a figure's (only URL videos,
 * no transcripts, not when they were added; a note left with nothing goes).
 */
export function publishedGroups(groups: IModifierGroup[]): IModifierGroup[] {
  return groups.map((group) =>
    mapNoteVideos(
      {
        ...group,
        ...(group.notes && {
          notes: group.notes.map(({ createdAt: _c, ...note }) => note),
        }),
      },
      (refs) => onlineVideos(refs).map(withoutTranscript),
    ),
  );
}

/**
 * The list's sequences as they are published: a video only when it is a link, without its
 * transcript; a local one stays behind, and the steps' marks with it.
 */
export function publishedSequences(sequences: ISequence[]): ISequence[] {
  return sequences.map((sequence) => {
    const [video] = onlineVideos(sequence.video ? [sequence.video] : []);
    return withSequenceVideo(sequence, video && withoutTranscript(video));
  });
}
