import { validEndTime } from "@/src/common/utils/TImeUtils";
import { isDance } from "@/src/pattern/types/Dance";
import { MAX_SUGGESTIONS_PER_DAY } from "@/src/pattern/suggestions/suggestions";
import {
  normalizeRhythm,
  rhythmMatchesCounts,
} from "@/src/pattern/rhythm/rhythm";
import {
  parseOverrides,
  prunedVariantOverrides,
} from "@/src/pattern/types/VariantOverrides";
import {
  isCount,
  isMark,
  MAX_SEQUENCE_DESCRIPTION,
  MAX_SEQUENCE_NAME,
  MAX_SEQUENCE_STEPS,
  MAX_SEQUENCES,
  MAX_STEP_NOTE,
  MAX_STEP_TEXT,
  roundMark,
  stepVariants,
  withSequenceVideo,
} from "@/src/pattern/sequences/sequences";
import {
  cleanGroupNote,
  fitGroupsOf,
  MAX_GROUP_DESCRIPTION,
  MAX_GROUP_NAME,
  MAX_MODIFIER_GROUPS,
} from "@/src/pattern/list/modifierGroups";
import {
  IModifier,
  IModifierGroup,
  IFigureNote,
  INoteOption,
  IPattern,
  IPatternModifierRef,
  ISequence,
  ISequenceStep,
  ISuggestionPolicy,
  ITranscriptSegment,
  IVideoReference,
  IVideoTranscript,
  IVariantOverrides,
  ModifierPosition,
} from "@/src/pattern/types/IPatternList";
import { generateUUID, PatternType } from "@/src/pattern/types/PatternType";
import {
  cleanLeadsOf,
  cleanOptions,
  targetCheckFor,
} from "@/src/pattern/notes/leads";
import {
  cleanAlsoCalled,
  isKeepableNote,
  MAX_NOTE_TEXT,
  MAX_NOTE_VIDEOS,
  MAX_NOTES,
} from "@/src/pattern/notes/notes";
import { IPatternLevel, MAX_LEVELS } from "@/src/pattern/types/PatternLevel";
import { PatternListWithPatterns } from "@/src/pattern/data/types/IExportData";
import {
  ImportMessage,
  ImportMessageContext,
  importMessage as msg,
} from "@/src/pattern/data/validation/importMessages";

/**
 * The repairs of one list, shared by import files (`validateExportData`) and lists read from the
 * cloud (`validateSharedList`). See `validateExportData.ts` for what counts as fatal and what is
 * repaired. Kept apart from the file-level checks so the cloud path does not pull in the export
 * format's versioning.
 */

export const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

export const isNonEmptyString = (v: unknown): v is string =>
  typeof v === "string" && v.trim().length > 0;

/** Integers only: ids index into arrays and are compared with `===`. */
const isInteger = (v: unknown): v is number =>
  typeof v === "number" && Number.isInteger(v);

/** Epoch milliseconds; anything else is dropped quietly, since only the day headers use it. */
const isTimestamp = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v) && v > 0;

export const asString = (v: unknown, fallback: string): string =>
  typeof v === "string" ? v : fallback;

const asStringArray = (v: unknown): string[] =>
  Array.isArray(v)
    ? v.filter((item): item is string => typeof item === "string")
    : [];

const MODIFIER_POSITIONS: ModifierPosition[] = ["prefix", "postfix", "amends"];

function normalizeVideoRefs(
  raw: unknown,
  where: ImportMessageContext,
  warnings: ImportMessage[],
) {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) {
    warnings.push(msg("importWarnVideosNotList", undefined, where));
    return [];
  }
  const refs: IVideoReference[] = [];
  for (const entry of raw) {
    if (
      !isObject(entry) ||
      (entry.type !== "url" && entry.type !== "local") ||
      !isNonEmptyString(entry.value)
    ) {
      warnings.push(msg("importWarnMalformedVideo", undefined, where));
      continue;
    }
    const ref: IVideoReference = {
      type: entry.type,
      value: entry.value,
    };
    // A non-numeric start time is dropped rather than rejected — the video
    // still plays, just from the beginning.
    if (
      typeof entry.startTime === "number" &&
      Number.isFinite(entry.startTime)
    ) {
      ref.startTime = entry.startTime;
    }
    // Likewise an end time that isn't after the start: the video plays to its end.
    const endTime = validEndTime(ref.startTime, entry.endTime);
    if (endTime !== undefined) ref.endTime = endTime;
    // Provenance is kept only when well-formed; the video itself is fine either way.
    if (entry.generated !== undefined) {
      const g = entry.generated;
      if (
        isObject(g) &&
        isNonEmptyString(g.method) &&
        typeof g.createdAt === "number" &&
        Number.isFinite(g.createdAt)
      ) {
        ref.generated = { method: g.method, createdAt: g.createdAt };
      } else {
        warnings.push(msg("importWarnMalformedProvenance", undefined, where));
      }
    }
    // What was said in it (3.2): kept when it is a transcript at all, minus any line that is
    // not one; the video itself is fine either way.
    if (entry.transcript !== undefined) {
      const transcript = normalizeTranscript(entry.transcript, where, warnings);
      if (transcript) ref.transcript = transcript;
    }
    refs.push(ref);
  }
  return refs;
}

const isFiniteNumber = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v);

function normalizeTranscript(
  raw: unknown,
  where: ImportMessageContext,
  warnings: ImportMessage[],
): IVideoTranscript | undefined {
  if (
    !isObject(raw) ||
    !isNonEmptyString(raw.language) ||
    !isNonEmptyString(raw.model) ||
    !isFiniteNumber(raw.createdAt) ||
    !Array.isArray(raw.segments)
  ) {
    warnings.push(msg("importWarnMalformedTranscript", undefined, where));
    return undefined;
  }
  const segments: ITranscriptSegment[] = [];
  let dropped = 0;
  for (const s of raw.segments) {
    if (
      isObject(s) &&
      isFiniteNumber(s.start) &&
      isFiniteNumber(s.end) &&
      s.start >= 0 &&
      s.end >= s.start &&
      typeof s.text === "string"
    ) {
      segments.push({ start: s.start, end: s.end, text: s.text });
    } else {
      dropped++;
    }
  }
  if (dropped > 0) {
    warnings.push(
      msg("importWarnMalformedTranscriptLines", { count: dropped }, where),
    );
  }
  return {
    language: raw.language,
    model: raw.model,
    createdAt: raw.createdAt,
    ...(isFiniteNumber(raw.editedAt) && { editedAt: raw.editedAt }),
    segments: segments.sort((a, b) => a.start - b.start),
  };
}

function normalizePatternTypes(
  raw: unknown,
  where: ImportMessageContext,
  warnings: ImportMessage[],
): PatternType[] {
  if (!Array.isArray(raw)) {
    warnings.push(msg("importWarnTypesMissing", undefined, where));
    return [];
  }
  const types: PatternType[] = [];
  const seen = new Set<string>();
  for (const entry of raw) {
    if (!isObject(entry) || !isNonEmptyString(entry.id)) {
      warnings.push(msg("importWarnTypeNoId", undefined, where));
      continue;
    }
    if (seen.has(entry.id)) {
      warnings.push(msg("importWarnDuplicateType", undefined, where));
      continue;
    }
    seen.add(entry.id);
    types.push({
      id: entry.id,
      slug: asString(entry.slug, ""),
      color: asString(entry.color, ""),
    });
  }
  return types;
}

function normalizeModifiers(
  raw: unknown,
  where: ImportMessageContext,
  warnings: ImportMessage[],
): IModifier[] {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) {
    warnings.push(msg("importWarnModifiersNotList", undefined, where));
    return [];
  }
  const modifiers: IModifier[] = [];
  const seen = new Set<string>();
  for (const entry of raw) {
    if (!isObject(entry) || !isNonEmptyString(entry.id)) {
      warnings.push(msg("importWarnModifierNoId", undefined, where));
      continue;
    }
    if (seen.has(entry.id)) {
      warnings.push(msg("importWarnDuplicateModifier", undefined, where));
      continue;
    }
    seen.add(entry.id);
    const position = MODIFIER_POSITIONS.includes(
      entry.position as ModifierPosition,
    )
      ? (entry.position as ModifierPosition)
      : "amends";
    // 3.8: optional; anything but non-blank text is dropped quietly.
    const description =
      typeof entry.description === "string" ? entry.description.trim() : "";
    modifiers.push({
      id: entry.id,
      name: asString(entry.name, ""),
      position,
      universal: entry.universal === true,
      videoRefs: normalizeVideoRefs(
        entry.videoRefs,
        { list: where.list, modifier: asString(entry.name, entry.id) },
        warnings,
      ),
      ...(description && { description }),
      // 3.17. Kept when it is a string; `fitGroupsOf` drops it unless its group is there.
      ...(isNonEmptyString(entry.groupId) && { groupId: entry.groupId }),
    });
  }
  return modifiers;
}

/**
 * 3.17. The list's modifier groups: objects with an id not seen before and a name that is not
 * blank, else dropped quietly; a known position (else _During_); description and notes as
 * `cleanGroup` keeps them (notes read as a figure's, then without position or leads). At most
 * `MAX_MODIFIER_GROUPS`. None left drops the key.
 */
function normalizeModifierGroups(
  raw: unknown,
  where: ImportMessageContext,
  warnings: ImportMessage[],
): IModifierGroup[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const groups: IModifierGroup[] = [];
  const seen = new Set<string>();
  for (const entry of raw) {
    if (groups.length === MAX_MODIFIER_GROUPS) break;
    if (!isObject(entry) || !isNonEmptyString(entry.id) || seen.has(entry.id))
      continue;
    const name = trimmedText(entry.name, MAX_GROUP_NAME);
    if (!name) continue;
    seen.add(entry.id);
    const description = trimmedText(entry.description, MAX_GROUP_DESCRIPTION);
    const notes = (normalizeNotes(entry.notes, where, warnings) ?? [])
      .map(cleanGroupNote)
      .filter((n): n is IFigureNote => !!n);
    groups.push({
      id: entry.id,
      name,
      position: MODIFIER_POSITIONS.includes(entry.position as ModifierPosition)
        ? (entry.position as ModifierPosition)
        : "amends",
      ...(description && { description }),
      ...(notes.length > 0 && { notes }),
    });
  }
  return groups.length > 0 ? groups : undefined;
}

/**
 * 3.12. A variant's overrides (`parseOverrides`): counts a positive whole number, a rhythm only
 * alongside counts it matches (else `importWarnRhythmMismatch`), a level id, a description.
 * Anything else is dropped quietly; a universal modifier's attachment keeps none.
 */
function normalizeOverrides(
  entry: Record<string, unknown>,
  universal: boolean,
  where: ImportMessageContext,
  warnings: ImportMessage[],
): { overrides?: IVariantOverrides } {
  if (universal || entry.overrides === undefined) return {};
  const { overrides, rhythmDropped } = parseOverrides(entry.overrides);
  if (rhythmDropped) {
    warnings.push(msg("importWarnRhythmMismatch", undefined, where));
  }
  return overrides ? { overrides } : {};
}

function normalizeModifierRefs(
  raw: unknown,
  knownModifierIds: Set<string>,
  universalIds: Set<string>,
  where: ImportMessageContext,
  warnings: ImportMessage[],
): IPatternModifierRef[] {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) {
    warnings.push(msg("importWarnModifierRefsNotList", undefined, where));
    return [];
  }
  const refs: IPatternModifierRef[] = [];
  const seen = new Set<string>();
  for (const entry of raw) {
    if (!isObject(entry) || !isNonEmptyString(entry.modifierId)) {
      warnings.push(msg("importWarnModifierRefNoId", undefined, where));
      continue;
    }
    if (!knownModifierIds.has(entry.modifierId)) {
      warnings.push(msg("importWarnModifierRefUnknown", undefined, where));
      continue;
    }
    if (seen.has(entry.modifierId)) {
      warnings.push(msg("importWarnDuplicateModifierRef", undefined, where));
      continue;
    }
    seen.add(entry.modifierId);
    refs.push({
      modifierId: entry.modifierId,
      videoRefs: normalizeVideoRefs(entry.videoRefs, where, warnings),
      ...normalizeOverrides(
        entry,
        universalIds.has(entry.modifierId),
        where,
        warnings,
      ),
    });
  }
  return refs;
}

/**
 * Patterns are validated in two passes: the first normalises each one and
 * drops anything unusable, the second resolves prerequisites — which can only
 * be checked once the surviving set is known.
 */
function normalizePatterns(
  raw: unknown,
  types: PatternType[],
  modifiers: IModifier[],
  where: ImportMessageContext,
  errors: ImportMessage[],
  warnings: ImportMessage[],
): IPattern[] {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) {
    errors.push(msg("importErrorPatternsNotList", undefined, where));
    return [];
  }

  const knownTypeIds = new Set(types.map((t) => t.id));
  const knownModifierIds = new Set(modifiers.map((m) => m.id));
  const universalIds = new Set(
    modifiers.filter((m) => m.universal).map((m) => m.id),
  );
  const fallbackTypeId = types[0]?.id ?? "";

  const firstPass: IPattern[] = [];
  const seenIds = new Set<number>();

  for (const entry of raw) {
    if (!isObject(entry) || !isInteger(entry.id)) {
      errors.push(msg("importErrorPatternNoId", undefined, where));
      continue;
    }
    const label: ImportMessageContext = {
      list: where.list,
      pattern: asString(entry.name, String(entry.id)),
    };
    if (seenIds.has(entry.id)) {
      errors.push(
        msg("importErrorDuplicatePatternId", { id: entry.id }, where),
      );
      continue;
    }
    seenIds.add(entry.id);

    let typeId = asString(entry.typeId, "");
    if (!knownTypeIds.has(typeId)) {
      warnings.push(msg("importWarnUnknownType", undefined, label));
      typeId = fallbackTypeId;
    }

    const prerequisites = Array.isArray(entry.prerequisites)
      ? entry.prerequisites.filter(isInteger)
      : [];
    if (
      Array.isArray(entry.prerequisites) &&
      prerequisites.length !== entry.prerequisites.length
    ) {
      warnings.push(msg("importWarnPrerequisiteNotNumber", undefined, label));
    } else if (!Array.isArray(entry.prerequisites)) {
      warnings.push(msg("importWarnPrerequisitesMissing", undefined, label));
    }

    // A rhythm is kept only when it fits the counts beside it; the app never stores one that
    // does not, so anything else was edited by hand.
    const counts = typeof entry.counts === "number" ? entry.counts : 0;
    let rhythm: string | undefined;
    if (entry.rhythm !== undefined) {
      if (
        typeof entry.rhythm === "string" &&
        rhythmMatchesCounts(entry.rhythm, counts)
      ) {
        rhythm = normalizeRhythm(entry.rhythm);
      } else {
        warnings.push(msg("importWarnRhythmMismatch", undefined, label));
      }
    }

    // An override equal to the figure's value is dropped: the variant follows the figure.
    firstPass.push(
      prunedVariantOverrides({
        id: entry.id,
        name: asString(entry.name, ""),
        typeId,
        counts,
        ...(typeof entry.level === "string" && { level: entry.level }),
        ...(rhythm && { rhythm }),
        ...(isTimestamp(entry.createdAt) && { createdAt: entry.createdAt }),
        prerequisites,
        description: asString(entry.description, ""),
        tags: asStringArray(entry.tags),
        videoRefs: normalizeVideoRefs(entry.videoRefs, label, warnings),
        modifierRefs: normalizeModifierRefs(
          entry.modifierRefs,
          knownModifierIds,
          universalIds,
          label,
          warnings,
        ),
        ...optional(
          "alsoCalled",
          cleanAlsoCalled(
            Array.isArray(entry.alsoCalled) ? entry.alsoCalled : undefined,
            asString(entry.name, ""),
          ),
        ),
        ...optional("notes", normalizeNotes(entry.notes, label, warnings)),
      }),
    );
  }

  // Second pass: a prerequisite, and where a note leads, can only be checked against the
  // survivors.
  const survivingIds = new Set(firstPass.map((p) => p.id));
  const repaired = firstPass.map((pattern) => {
    const kept = pattern.prerequisites.filter(
      (id) => survivingIds.has(id) && id !== pattern.id,
    );
    if (kept.length !== pattern.prerequisites.length) {
      warnings.push(
        msg("importWarnPrerequisiteNotInFile", undefined, {
          list: where.list,
          pattern: pattern.name,
        }),
      );
    }
    return kept.length === pattern.prerequisites.length
      ? pattern
      : { ...pattern, prerequisites: kept };
  });
  return cleanLeadsOf(repaired, targetCheckFor(repaired, modifiers));
}

/** `{ [key]: value }` when there is a value, else nothing, so the key is absent. */
const optional = <K extends string, V>(key: K, value: V | undefined) =>
  (value === undefined ? {} : { [key]: value }) as Partial<Record<K, V>>;

/**
 * 3.15. A figure's notes: objects only, each with an id (a missing or repeated one gets a new
 * UUID, so the note is not lost), text trimmed and cut to `MAX_NOTE_TEXT`, videos as a figure's
 * (at most `MAX_NOTE_VIDEOS`), a known position, string tags and a timestamp. A note left with
 * neither text nor a video is dropped quietly. At most `MAX_NOTES`; none left drops the key.
 */
function normalizeNotes(
  raw: unknown,
  where: ImportMessageContext,
  warnings: ImportMessage[],
): IFigureNote[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const notes: IFigureNote[] = [];
  const seen = new Set<string>();
  for (const entry of raw) {
    if (notes.length === MAX_NOTES) break;
    if (!isObject(entry)) continue;
    const id =
      isNonEmptyString(entry.id) && !seen.has(entry.id)
        ? entry.id
        : generateUUID();
    seen.add(id);
    const text = trimmedText(entry.text, MAX_NOTE_TEXT);
    const tags = asStringArray(entry.tags);
    const note: IFigureNote = {
      id,
      ...(text && { text }),
      videoRefs: normalizeVideoRefs(entry.videoRefs, where, warnings).slice(
        0,
        MAX_NOTE_VIDEOS,
      ),
      ...(MODIFIER_POSITIONS.includes(entry.position as ModifierPosition) && {
        position: entry.position as ModifierPosition,
      }),
      ...(tags.length > 0 && { tags }),
      ...(isTimestamp(entry.createdAt) && { createdAt: entry.createdAt }),
    };
    // 3.16. Where it leads: the shape here, the figures and variants once all are read.
    const leadsInto = cleanOptions(normalizeOptions(entry.leadsInto));
    if (leadsInto) note.leadsInto = leadsInto;
    if (entry.carriesOn === true) note.carriesOn = true;
    if (isKeepableNote(note)) notes.push(note);
  }
  return notes.length > 0 ? notes : undefined;
}

/** 3.16. A note's options as written: objects with a list of figure ids, each maybe a variant. */
function normalizeOptions(raw: unknown): INoteOption[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  return raw.filter(isObject).map((option) => ({
    id: isNonEmptyString(option.id) ? option.id : "",
    targets: (Array.isArray(option.targets) ? option.targets : [])
      .filter(isObject)
      .filter((t) => isInteger(t.patternId))
      .map((t) => ({
        patternId: t.patternId as number,
        ...(isNonEmptyString(t.modifierId) && { modifierId: t.modifierId }),
      })),
    ...(typeof option.text === "string" && { text: option.text }),
  }));
}

function isSuggestionPolicy(v: unknown): v is ISuggestionPolicy {
  return (
    isObject(v) &&
    isInteger(v.dailyLimit) &&
    v.dailyLimit >= 1 &&
    v.dailyLimit <= MAX_SUGGESTIONS_PER_DAY &&
    (v.per === "list" || v.per === "subscriber")
  );
}

/**
 * 3.10. The type ids of a manual lane order, kept only for types the list has, each once. Nothing
 * left (or not a list) means the automatic order.
 */
function normalizeLaneOrder(
  raw: unknown,
  patternTypes: PatternType[],
): string[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const known = new Set(patternTypes.map((type) => type.id));
  const order = [
    ...new Set(raw.filter((id): id is string => typeof id === "string")),
  ].filter((id) => known.has(id));
  return order.length > 0 ? order : undefined;
}

/**
 * 3.11. A list's own levels, easiest first: entries with a non-empty string id not seen before
 * and a name that is not blank (trimmed), at most `MAX_LEVELS`. Anything else is dropped
 * quietly; nothing left (or not a list) drops the key, which means the built-in three.
 */
function normalizeLevels(raw: unknown): IPatternLevel[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const seen = new Set<string>();
  const levels: IPatternLevel[] = [];
  for (const entry of raw) {
    if (levels.length >= MAX_LEVELS) break;
    if (!isObject(entry) || !isNonEmptyString(entry.id)) continue;
    if (typeof entry.name !== "string" || !entry.name.trim()) continue;
    if (seen.has(entry.id)) continue;
    seen.add(entry.id);
    levels.push({ id: entry.id, name: entry.name.trim() });
  }
  return levels.length > 0 ? levels : undefined;
}

/** Trimmed and cut to `max`, or undefined when not text or blank. */
function trimmedText(v: unknown, max: number): string | undefined {
  if (typeof v !== "string") return undefined;
  const text = v.trim().slice(0, max);
  return text || undefined;
}

/**
 * 3.13. One sequence's steps, against the figures that survived. A figure step whose figure is
 * not in the file is dropped and counted (as a prerequisite would be); a malformed step (no id,
 * one seen before, an unknown kind, a free step without text) is dropped and counted apart. A
 * variant its figure does not have, counts that are not a positive whole number and blank notes
 * are dropped quietly. At most `MAX_SEQUENCE_STEPS`.
 */
function normalizeSteps(
  raw: unknown,
  patterns: Map<number, IPattern>,
  modifiers: IModifier[],
  where: ImportMessageContext,
  warnings: ImportMessage[],
): ISequenceStep[] {
  if (!Array.isArray(raw)) return [];
  const steps: ISequenceStep[] = [];
  const seen = new Set<string>();
  let missing = 0;
  let malformed = 0;
  for (const entry of raw) {
    if (!isObject(entry) || !isNonEmptyString(entry.id) || seen.has(entry.id)) {
      malformed++;
      continue;
    }
    const note = trimmedText(entry.note, MAX_STEP_NOTE);
    // 3.14. A mark that is not a place in a video is dropped quietly: the step just won't seek.
    const at = isMark(entry.at) ? { at: roundMark(entry.at) } : {};
    if (entry.kind === "figure" && isInteger(entry.patternId)) {
      const pattern = patterns.get(entry.patternId);
      if (!pattern) {
        missing++;
        continue;
      }
      seen.add(entry.id);
      const variant = stepVariants(pattern, modifiers).find(
        (m) => m.id === entry.modifierId,
      );
      // 3.17. Which of them are picks the list's groups decide afterwards (`fitGroupsOf`).
      const picks = asStringArray(entry.picks);
      steps.push({
        kind: "figure",
        id: entry.id,
        patternId: pattern.id,
        ...(variant && { modifierId: variant.id }),
        ...(picks.length > 0 && { picks }),
        ...(note && { note }),
        ...at,
      });
    } else if (entry.kind === "free") {
      const text = trimmedText(entry.text, MAX_STEP_TEXT);
      if (!text) {
        malformed++;
        continue;
      }
      seen.add(entry.id);
      steps.push({
        kind: "free",
        id: entry.id,
        text,
        ...(isCount(entry.counts) && { counts: entry.counts }),
        ...(note && { note }),
        ...at,
      });
    } else {
      malformed++;
    }
  }
  if (missing > 0) {
    warnings.push(
      msg("importWarnSequenceStepsMissingFigure", { count: missing }, where),
    );
  }
  if (malformed > 0) {
    warnings.push(
      msg("importWarnSequenceStepsMalformed", { count: malformed }, where),
    );
  }
  if (steps.length > MAX_SEQUENCE_STEPS) {
    warnings.push(
      msg("importWarnSequenceTooLong", { max: MAX_SEQUENCE_STEPS }, where),
    );
    return steps.slice(0, MAX_SEQUENCE_STEPS);
  }
  return steps;
}

/**
 * 3.13. The list's sequences (3.14: with a video, and marks on their steps): each needs a
 * non-empty id not seen before and a name that is not blank, or it is dropped with a warning; at
 * most `MAX_SEQUENCES`, the rest dropped with one. Nothing left (or not a list) drops the key:
 * absent rather than empty.
 */
function normalizeSequences(
  raw: unknown,
  patterns: IPattern[],
  modifiers: IModifier[],
  where: ImportMessageContext,
  warnings: ImportMessage[],
): ISequence[] | undefined {
  if (raw === undefined) return undefined;
  if (!Array.isArray(raw)) {
    warnings.push(msg("importWarnSequencesNotList", undefined, where));
    return undefined;
  }
  const byId = new Map(patterns.map((p) => [p.id, p]));
  const sequences: ISequence[] = [];
  const seen = new Set<string>();
  for (const entry of raw) {
    const name = isObject(entry)
      ? trimmedText(entry.name, MAX_SEQUENCE_NAME)
      : undefined;
    if (
      !isObject(entry) ||
      !isNonEmptyString(entry.id) ||
      seen.has(entry.id) ||
      !name
    ) {
      warnings.push(msg("importWarnSequenceMalformed", undefined, where));
      continue;
    }
    if (sequences.length >= MAX_SEQUENCES) {
      warnings.push(
        msg("importWarnTooManySequences", { max: MAX_SEQUENCES }, where),
      );
      break;
    }
    seen.add(entry.id);
    const description = trimmedText(
      entry.description,
      MAX_SEQUENCE_DESCRIPTION,
    );
    const here = { list: where.list, sequence: name };
    // 3.14. One video, checked as a figure's are (a malformed one is dropped with a warning);
    // without it the steps' marks go too, since they are places in it.
    const [video] =
      entry.video === undefined
        ? []
        : normalizeVideoRefs([entry.video], here, warnings);
    sequences.push(
      withSequenceVideo(
        {
          id: entry.id,
          name,
          ...(description && { description }),
          steps: normalizeSteps(entry.steps, byId, modifiers, here, warnings),
          createdAt: isTimestamp(entry.createdAt)
            ? entry.createdAt
            : Date.now(),
        },
        video,
      ),
    );
  }
  return sequences.length > 0 ? sequences : undefined;
}

export function normalizeList(
  raw: unknown,
  index: number,
  errors: ImportMessage[],
  warnings: ImportMessage[],
): PatternListWithPatterns | null {
  if (!isObject(raw)) {
    errors.push(msg("importErrorListNotObject", { index: index + 1 }));
    return null;
  }
  if (!isNonEmptyString(raw.id)) {
    errors.push(msg("importErrorListNoId", { index: index + 1 }));
    return null;
  }
  const label: ImportMessageContext = { list: asString(raw.name, raw.id) };

  const patternTypes = normalizePatternTypes(raw.patternTypes, label, warnings);
  const modifiers = normalizeModifiers(raw.modifiers, label, warnings);
  const modifierGroups = normalizeModifierGroups(
    raw.modifierGroups,
    label,
    warnings,
  );
  const patterns = normalizePatterns(
    raw.patterns,
    patternTypes,
    modifiers,
    label,
    errors,
    warnings,
  );

  const laneOrder = normalizeLaneOrder(raw.laneOrder, patternTypes);
  const levels = normalizeLevels(raw.levels);
  const sequences = normalizeSequences(
    raw.sequences,
    patterns,
    modifiers,
    label,
    warnings,
  );
  const now = Date.now();
  // 3.17. Group links and steps' variants and picks, once groups, modifiers and steps are read.
  return fitGroupsOf({
    id: raw.id,
    name: asString(raw.name, ""),
    patternTypes,
    modifiers,
    createdAt: typeof raw.createdAt === "number" ? raw.createdAt : now,
    updatedAt: typeof raw.updatedAt === "number" ? raw.updatedAt : now,
    ...(raw.readonly === true && { readonly: true as const }),
    ...(isNonEmptyString(raw.shareCode) && { shareCode: raw.shareCode }),
    // 3.4. Storage drops it again from a read-only copy.
    ...(isNonEmptyString(raw.shareKey) && { shareKey: raw.shareKey }),
    // A dance this build does not know only loses its suggestions.
    ...(isDance(raw.dance) && { dance: raw.dance }),
    // 3.6. A malformed setting is dropped: the list then takes no suggestions until the
    // publisher sets it again.
    ...(isSuggestionPolicy(raw.suggestions) && {
      suggestions: {
        dailyLimit: raw.suggestions.dailyLimit,
        per: raw.suggestions.per,
        // 3.9. Anything but `true` means new figures only.
        ...(raw.suggestions.edits === true && { edits: true as const }),
      },
    }),
    // 3.7. Anything but `true` means the list is open to anyone with its code.
    ...(raw.membersOnly === true && { membersOnly: true as const }),
    ...(laneOrder && { laneOrder }),
    ...(levels && { levels }),
    ...(sequences && { sequences }),
    // The id high-water mark: exports always carried it, but import used to drop it, so the id
    // of a figure deleted from the end could be handed out again. A bad value is dropped and
    // `nextPatternId()` falls back to the figures present.
    ...(typeof raw.nextPatternId === "number" &&
      Number.isInteger(raw.nextPatternId) &&
      raw.nextPatternId > 0 && { nextPatternId: raw.nextPatternId }),
    ...(modifierGroups && { modifierGroups }),
    patterns,
  });
}
