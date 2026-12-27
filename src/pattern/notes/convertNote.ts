import {
  IFigureNote,
  IModifier,
  IPattern,
  IPatternModifierRef,
  ModifierPosition,
  NewPattern,
} from "@/src/pattern/types/IPatternList";
import { MAX_VIDEOS } from "@/src/anonymize/jobs/replaceVideo";
import { MAX_VARIANT_DESCRIPTION } from "@/src/pattern/types/VariantOverrides";
import { appendToDescription } from "@/src/transcribe/excerpt";

/**
 * _Make it a modifier_ (#186): which modifier the note becomes a variant of. An attached
 * modifier the list has (on this figure already, or not yet), or a new one.
 */
export type NoteModifierTarget =
  { modifierId: string } | { name: string; position: ModifierPosition };

/**
 * Whether the note fits the figure's variant of [modifier]: an attached (not universal)
 * modifier whose variant on this figure would keep at most `MAX_VIDEOS` videos.
 */
export function noteFitsVariant(
  pattern: Pick<IPattern, "modifierRefs">,
  note: Pick<IFigureNote, "videoRefs">,
  modifier: Pick<IModifier, "id" | "universal">,
): boolean {
  if (modifier.universal) return false;
  const ref = pattern.modifierRefs.find((r) => r.modifierId === modifier.id);
  return (ref?.videoRefs.length ?? 0) + note.videoRefs.length <= MAX_VIDEOS;
}

/**
 * The figure's variants with the note moved into the one of [modifierId]: its videos after the
 * variant's, its text after the variant's own description (or as it, when it has none). The
 * variant is added when the figure lacks it. Undefined when the videos would not fit.
 */
export function refsWithNote(
  pattern: Pick<IPattern, "modifierRefs">,
  note: IFigureNote,
  modifierId: string,
): IPatternModifierRef[] | undefined {
  const existing = pattern.modifierRefs.find(
    (r) => r.modifierId === modifierId,
  );
  const ref: IPatternModifierRef = existing ?? { modifierId, videoRefs: [] };
  if (ref.videoRefs.length + note.videoRefs.length > MAX_VIDEOS)
    return undefined;
  const description = note.text
    ? appendToDescription(ref.overrides?.description ?? "", note.text).slice(
        0,
        MAX_VARIANT_DESCRIPTION,
      )
    : ref.overrides?.description;
  const moved: IPatternModifierRef = {
    ...ref,
    videoRefs: [...ref.videoRefs, ...note.videoRefs],
    ...((ref.overrides || description) && {
      overrides: {
        ...ref.overrides,
        ...(description && { description }),
      },
    }),
  };
  return existing
    ? pattern.modifierRefs.map((r) => (r === existing ? moved : r))
    : [...pattern.modifierRefs, moved];
}

/**
 * _Make it a figure_ (#186): what the new-figure form opens on. The note's videos, its text as
 * the description and its tags, the list's first type, and the note's figure as prerequisite.
 */
export function figureFromNote(
  pattern: Pick<IPattern, "id">,
  note: IFigureNote,
  firstTypeId: string,
): NewPattern {
  return {
    name: "",
    typeId: firstTypeId,
    counts: 6,
    prerequisites: [pattern.id],
    description: note.text ?? "",
    tags: [...(note.tags ?? [])],
    videoRefs: [...note.videoRefs],
    modifierRefs: [],
  };
}

/** The figure without the note; the key goes with the last one. */
export function withoutNote<T extends Pick<IPattern, "notes">>(
  pattern: T,
  noteId: string,
): T {
  const remaining = (pattern.notes ?? []).filter((n) => n.id !== noteId);
  const { notes: _notes, ...rest } = pattern;
  return (remaining.length > 0 ? { ...rest, notes: remaining } : rest) as T;
}
