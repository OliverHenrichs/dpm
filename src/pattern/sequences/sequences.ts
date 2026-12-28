import type { Dance } from "@/src/pattern/types/Dance";
import {
  IModifier,
  IPattern,
  IPatternList,
  ISequence,
  ISequenceFigureStep,
  ISequenceFreeStep,
  ISequenceStep,
  IVideoReference,
} from "@/src/pattern/types/IPatternList";
import { generateUUID, PatternType } from "@/src/pattern/types/PatternType";
import { effectiveVariant } from "@/src/pattern/types/VariantOverrides";
import { fuzzyFilter } from "@/src/common/utils/fuzzyMatch";
import { formatTime } from "@/src/common/utils/TImeUtils";
import { fitStep } from "@/src/pattern/list/modifierGroups";

/*
 * Sequences (#136): named runs of a list's figures in dancing order. Pure logic, shared by the
 * List tab, `usePatternCrud` and the import repairs (`normalizeList`).
 */

/** At most this many sequences on a list: keeps a published list far under Firestore's 1 MiB. */
export const MAX_SEQUENCES = 50;
/** At most this many steps in one sequence. */
export const MAX_SEQUENCE_STEPS = 200;
/** As a list's name in the security rules. */
export const MAX_SEQUENCE_NAME = 200;
export const MAX_SEQUENCE_DESCRIPTION = 2000;
/** A free step's text, and a step's note. */
export const MAX_STEP_TEXT = 200;
export const MAX_STEP_NOTE = 500;

/**
 * The dances counted in eights, whose sequences also show their length in eights. Salsa and
 * bachata: three steps and a pause or tap on 4 and 8 (`src/pattern/rhythm/rhythm.ts`).
 */
export const EIGHT_COUNT_DANCES: readonly Dance[] = ["salsa", "bachata"];

export const newSequenceId = generateUUID;

export function figureStep(
  patternId: number,
  modifierId?: string,
): ISequenceFigureStep {
  return {
    kind: "figure",
    id: generateUUID(),
    patternId,
    ...(modifierId && { modifierId }),
  };
}

export function freeStep(text = "", counts?: number): ISequenceFreeStep {
  return {
    kind: "free",
    id: generateUUID(),
    text,
    ...(counts !== undefined && { counts }),
  };
}

/**
 * The variants a figure can be danced as in a step: the modifiers attached to it, then the
 * universal ones, as `ModifierPillStrip` orders them.
 */
export function stepVariants(
  pattern: IPattern,
  modifiers: IModifier[],
): IModifier[] {
  const attached = modifiers.filter(
    (m) =>
      !m.universal &&
      (pattern.modifierRefs ?? []).some((ref) => ref.modifierId === m.id),
  );
  return [...attached, ...modifiers.filter((m) => m.universal)];
}

/** The step's variant when it is still one its figure has, else undefined (the plain figure). */
export function stepVariant(
  step: ISequenceFigureStep,
  pattern: IPattern | undefined,
  modifiers: IModifier[],
): IModifier | undefined {
  if (!step.modifierId || !pattern) return undefined;
  return stepVariants(pattern, modifiers).find((m) => m.id === step.modifierId);
}

/**
 * How many counts a step takes: its figure's, or its variant's when that has its own
 * (`effectiveVariant`); a free step's own. Undefined when unknown (a free step without counts,
 * a figure no longer on the list).
 */
export function stepCounts(
  step: ISequenceStep,
  patterns: IPattern[],
  modifiers: IModifier[],
): number | undefined {
  if (step.kind === "free") return step.counts;
  const pattern = patterns.find((p) => p.id === step.patternId);
  if (!pattern) return undefined;
  const variant = stepVariant(step, pattern, modifiers);
  const ref = variant
    ? (pattern.modifierRefs ?? []).find((r) => r.modifierId === variant.id)
    : undefined;
  const counts = effectiveVariant(pattern, ref).counts;
  return counts > 0 ? counts : undefined;
}

export interface SequenceTotals {
  steps: number;
  counts: number;
  /**
   * The length in eights, for a dance counted in eights, when every step that has counts fills
   * whole eights; otherwise undefined and only the counts show.
   */
  eights?: number;
}

export function sequenceTotals(
  steps: ISequenceStep[],
  patterns: IPattern[],
  modifiers: IModifier[],
  dance?: Dance,
): SequenceTotals {
  const counts = steps.map((step) => stepCounts(step, patterns, modifiers));
  const total = counts.reduce<number>((sum, c) => sum + (c ?? 0), 0);
  const inEights =
    !!dance &&
    EIGHT_COUNT_DANCES.includes(dance) &&
    total > 0 &&
    counts.every((c) => c === undefined || c % 8 === 0);
  return {
    steps: steps.length,
    counts: total,
    ...(inEights && { eights: total / 8 }),
  };
}

/** The sequences with a step of this figure, in the list's order. */
export function sequencesUsing(
  sequences: ISequence[] | undefined,
  patternId: number,
): ISequence[] {
  return (sequences ?? []).filter((sequence) =>
    sequence.steps.some(
      (step) => step.kind === "figure" && step.patternId === patternId,
    ),
  );
}

/**
 * The sequences once `pattern` is deleted: each of its steps becomes a free step with the
 * figure's name (and variant), its counts and note, so the sequence keeps its shape. The same
 * array when no sequence uses it.
 */
export function freeStepsOf(
  sequences: ISequence[] | undefined,
  pattern: IPattern,
  modifiers: IModifier[],
): ISequence[] | undefined {
  if (!sequences || sequencesUsing(sequences, pattern.id).length === 0) {
    return sequences;
  }
  return sequences.map((sequence) => {
    if (!sequencesUsing([sequence], pattern.id).length) return sequence;
    return {
      ...sequence,
      steps: sequence.steps.map((step): ISequenceStep => {
        if (step.kind !== "figure" || step.patternId !== pattern.id) {
          return step;
        }
        const variant = stepVariant(step, pattern, modifiers);
        const counts = stepCounts(step, [pattern], modifiers);
        const text = variant
          ? `${pattern.name} (${variant.name})`
          : pattern.name;
        return {
          kind: "free",
          id: step.id,
          text: text.slice(0, MAX_STEP_TEXT),
          ...(counts !== undefined && { counts }),
          ...(step.note && { note: step.note }),
          ...(step.at !== undefined && { at: step.at }),
        };
      }),
    };
  });
}

/** The sequences once a modifier is deleted: steps danced with it become the plain figure. */
export function withoutVariant(
  sequences: ISequence[] | undefined,
  modifierId: string,
): ISequence[] | undefined {
  if (!sequences) return sequences;
  return sequences.map((sequence) => ({
    ...sequence,
    steps: sequence.steps.map((step) => {
      if (step.kind !== "figure" || step.modifierId !== modifierId) {
        return step;
      }
      const { modifierId: _gone, ...rest } = step;
      return rest;
    }),
  }));
}

/**
 * A sequence as it is saved: name and texts trimmed and cut to their limits, optional fields
 * absent rather than empty (Firestore refuses `undefined`), a variant its figure no longer has
 * dropped, and at most `MAX_SEQUENCE_STEPS` steps.
 */
export function cleanSequence(
  sequence: ISequence,
  patterns: IPattern[],
  modifiers: IModifier[],
): ISequence {
  const description = sequence.description
    ?.trim()
    .slice(0, MAX_SEQUENCE_DESCRIPTION);
  // A mark is a place in the video: without one, it means nothing.
  const video = sequence.video;
  const steps = sequence.steps
    .slice(0, MAX_SEQUENCE_STEPS)
    .map((step): ISequenceStep => {
      const note = step.note?.trim().slice(0, MAX_STEP_NOTE);
      const at = video && isMark(step.at) ? { at: roundMark(step.at) } : {};
      if (step.kind === "free") {
        return {
          kind: "free",
          id: step.id,
          text: step.text.trim().slice(0, MAX_STEP_TEXT),
          ...(isCount(step.counts) && { counts: step.counts }),
          ...(note && { note }),
          ...at,
        };
      }
      const pattern = patterns.find((p) => p.id === step.patternId);
      const variant = stepVariant(step, pattern, modifiers);
      // Its variant and picks as the list's groups allow (`fitStep`).
      return fitStep(
        {
          kind: "figure",
          id: step.id,
          patternId: step.patternId,
          ...(variant && { modifierId: variant.id }),
          ...(step.picks?.length && { picks: step.picks }),
          ...(note && { note }),
          ...at,
        },
        modifiers,
      );
    });
  return {
    id: sequence.id,
    name: sequence.name.trim().slice(0, MAX_SEQUENCE_NAME),
    ...(description && { description }),
    ...(video && { video }),
    steps,
    createdAt: sequence.createdAt,
  };
}

/** A positive whole number of counts. */
export const isCount = (v: unknown): v is number =>
  typeof v === "number" && Number.isInteger(v) && v > 0;

/** A step whose free text is blank says nothing: Save asks for text first. */
export const blankFreeStep = (step: ISequenceStep) =>
  step.kind === "free" && !step.text.trim();

/** `list` with `sequences`, or without the key when there are none (absent rather than empty). */
export function withSequences<T extends IPatternList>(
  list: T,
  sequences: ISequence[] | undefined,
): T {
  const { sequences: _old, ...rest } = list;
  return (sequences?.length ? { ...rest, sequences } : rest) as T;
}

/** `steps` with the one at `from` moved to `to`. */
export function moveStep<T>(steps: readonly T[], from: number, to: number) {
  const moved = [...steps];
  if (from < 0 || from >= steps.length || to < 0 || to >= steps.length) {
    return moved;
  }
  const [step] = moved.splice(from, 1);
  moved.splice(to, 0, step);
  return moved;
}

/** `steps` with a copy of the one at `index` right after it, under a new id. */
export function duplicateStep(
  steps: readonly ISequenceStep[],
  index: number,
): ISequenceStep[] {
  const step = steps[index];
  if (!step || steps.length >= MAX_SEQUENCE_STEPS) return [...steps];
  // The copy is danced later than the original, so it does not start where it does.
  return [
    ...steps.slice(0, index + 1),
    withMark({ ...step, id: generateUUID() }, undefined),
    ...steps.slice(index + 1),
  ];
}

/** One type's figures in the step picker. */
export interface StepPickerGroup {
  type: PatternType | undefined;
  patterns: IPattern[];
}

/**
 * The step picker's figures: grouped by type in the list's order of types (a figure whose type
 * the list lacks last), by name within a type, narrowed fuzzily by `query` (best match first).
 */
export function stepPickerGroups(
  patterns: IPattern[],
  patternTypes: PatternType[],
  query: string,
): StepPickerGroup[] {
  const trimmed = query.trim();
  const byName = [...patterns].sort((a, b) => a.name.localeCompare(b.name));
  const shown = trimmed ? fuzzyFilter(byName, trimmed, (p) => p.name) : byName;
  const known = new Set(patternTypes.map((type) => type.id));
  const groups: StepPickerGroup[] = patternTypes.map((type) => ({
    type,
    patterns: shown.filter((p) => p.typeId === type.id),
  }));
  groups.push({
    type: undefined,
    patterns: shown.filter((p) => !known.has(p.typeId)),
  });
  return groups.filter((group) => group.patterns.length > 0);
}

/** At most this many figures in the step picker's _Often next_ group. */
export const MAX_NEXT_HINTS = 5;

/**
 * The figures `after`'s notes lead into (#186, phase 2), for _Often next_ after the ones from
 * other sequences (Oliver, 2026-12-27): in note and option order, each once, leaving out the
 * figure itself and those in [shown], so that both together stay within `MAX_NEXT_HINTS`.
 */
export function noteStepHints(
  after: number | undefined,
  patterns: readonly IPattern[],
  shown: readonly IPattern[] = [],
): IPattern[] {
  if (after === undefined) return [];
  const room = MAX_NEXT_HINTS - shown.length;
  if (room <= 0) return [];
  const from = patterns.find((p) => p.id === after);
  const seen = new Set([after, ...shown.map((p) => p.id)]);
  const hints: IPattern[] = [];
  for (const note of from?.notes ?? []) {
    for (const target of (note.leadsInto ?? []).flatMap((o) => o.targets)) {
      if (seen.has(target.patternId)) continue;
      seen.add(target.patternId);
      const pattern = patterns.find((p) => p.id === target.patternId);
      if (pattern) hints.push(pattern);
    }
  }
  return hints.slice(0, room);
}

/**
 * The figures that followed `after` in the list's other sequences, most often first (ties by
 * name): the step picker offers them first (#136, phase 3). The Map's links are prerequisites,
 * not "can follow", so they can't suggest a next step; the user's own sequences can. Free steps
 * in between are skipped, and the figure itself is left out (a repeat is the duplicate button's
 * job). `exceptId` is the sequence being edited, which mustn't suggest to itself.
 */
export function nextStepHints(
  sequences: readonly ISequence[] | undefined,
  after: number | undefined,
  patterns: readonly IPattern[],
  exceptId?: string,
): IPattern[] {
  if (after === undefined) return [];
  const tally = new Map<number, number>();
  for (const sequence of sequences ?? []) {
    if (sequence.id === exceptId) continue;
    const figures = sequence.steps.filter(
      (step): step is ISequenceFigureStep => step.kind === "figure",
    );
    for (let i = 0; i < figures.length - 1; i++) {
      const next = figures[i + 1].patternId;
      if (figures[i].patternId !== after || next === after) continue;
      tally.set(next, (tally.get(next) ?? 0) + 1);
    }
  }
  const byId = new Map(patterns.map((pattern) => [pattern.id, pattern]));
  return [...tally]
    .flatMap(([id, n]) => {
      const pattern = byId.get(id);
      return pattern ? [{ pattern, n }] : [];
    })
    .sort((a, b) => b.n - a.n || a.pattern.name.localeCompare(b.pattern.name))
    .slice(0, MAX_NEXT_HINTS)
    .map((hint) => hint.pattern);
}

/** The figure of the last figure step, which the picker's hints follow on from. */
export function lastFigureId(
  steps: readonly ISequenceStep[],
): number | undefined {
  for (let i = steps.length - 1; i >= 0; i--) {
    const step = steps[i];
    if (step.kind === "figure") return step.patternId;
  }
  return undefined;
}

/*
 * Video mapping (#136, phase 2): each step's `at` is where it starts in the sequence's video.
 */

/** How far one tap on a step's − or + moves its mark, in seconds. */
export const MARK_NUDGE = 0.5;
/** No video DPM plays is a day long; anything past that is not a mark. */
export const MAX_MARK = 24 * 60 * 60;
/**
 * How far before a mark playback counts as at it: a seek lands on a frame near the time asked
 * for, sometimes just before it, and the step sought to should light up all the same.
 */
export const MARK_TOLERANCE = 0.1;

/** A place in a video, in seconds: finite, not negative, under `MAX_MARK`. */
export const isMark = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= MAX_MARK;

/** A mark as it is stored: within [0, `MAX_MARK`], to the hundredth of a second. */
export const roundMark = (seconds: number): number =>
  Math.round(Math.min(MAX_MARK, Math.max(0, seconds)) * 100) / 100;

/** The step marked at `at` (rounded), or unmarked with `undefined`: the key is then absent. */
export function withMark<T extends ISequenceStep>(
  step: T,
  at: number | undefined,
): T {
  const { at: _old, ...rest } = step;
  return (at === undefined ? rest : { ...rest, at: roundMark(at) }) as T;
}

/**
 * The sequence with `video` as its video, or without one (the key absent) and then without its
 * marks too: a mark is a place in that video. For what may travel (publishing, a shared list,
 * an export without videos).
 */
export function withSequenceVideo(
  sequence: ISequence,
  video: IVideoReference | undefined,
): ISequence {
  const { video: _old, ...rest } = sequence;
  if (video) return { ...rest, video };
  if (!sequence.steps.some((step) => step.at !== undefined)) return rest;
  return {
    ...rest,
    steps: sequence.steps.map((step) => withMark(step, undefined)),
  };
}

/**
 * The steps' marks once the video is cut to `start`..`end` (seconds of the original): a mark in
 * the kept part moves back by `start`, one outside it goes, since that moment is no longer in
 * the video. The same array when no step is marked.
 */
export function marksAfterCut<T extends ISequenceStep>(
  steps: T[],
  start: number,
  end: number,
): T[] {
  if (!steps.some((step) => step.at !== undefined)) return steps;
  return steps.map((step) =>
    step.at === undefined
      ? step
      : withMark(
          step,
          step.at >= start - MARK_TOLERANCE && step.at <= end
            ? Math.max(0, step.at - start)
            : undefined,
        ),
  );
}

/** The step playing at `seconds`: the one whose mark is the latest passed, or -1. */
export function stepAtTime(
  steps: readonly ISequenceStep[],
  seconds: number,
): number {
  let found = -1;
  steps.forEach((step, index) => {
    if (step.at === undefined || step.at > seconds + MARK_TOLERANCE) return;
    if (found < 0 || step.at >= (steps[found].at ?? 0)) found = index;
  });
  return found;
}

/**
 * Where _Loop step_ repeats the step at `index`: from its mark to the next later mark, or to
 * the end of the video (`end` undefined) when none is later. Null for an unmarked step.
 */
export function loopWindow(
  steps: readonly ISequenceStep[],
  index: number,
): { start: number; end?: number } | null {
  const start = steps[index]?.at;
  if (start === undefined) return null;
  const later = steps
    .map((step) => step.at)
    .filter((at): at is number => at !== undefined && at > start);
  return later.length ? { start, end: Math.min(...later) } : { start };
}

/**
 * The steps _Mark steps_ goes through, by id, in order: those not marked yet, or all of them
 * again when every step is.
 */
export function markQueue(steps: readonly ISequenceStep[]): string[] {
  const unmarked = steps.filter((step) => step.at === undefined);
  return (unmarked.length ? unmarked : steps).map((step) => step.id);
}

/**
 * Where _Mark steps_ starts the video: from the beginning, or, when it carries on after steps
 * already marked, from the last mark before the first step it marks, so the user need not sit
 * through what is marked.
 */
export function markStart(
  steps: readonly ISequenceStep[],
  queue: readonly string[],
): number {
  const first = steps.findIndex((step) => step.id === queue[0]);
  const before = steps
    .slice(0, Math.max(0, first))
    .map((step) => step.at)
    .filter((at): at is number => at !== undefined);
  return before.length ? Math.max(...before) : 0;
}

/** A mark as a row shows it: m:ss with tenths, since a nudge moves it by half a second. */
export function formatMark(seconds: number): string {
  const tenths = Math.round(seconds * 10);
  return `${formatTime(Math.floor(tenths / 10))}.${tenths % 10}`;
}

/** What a step is called on screen: its figure's name or its free text; undefined when neither. */
export function stepName(
  step: ISequenceStep,
  patterns: IPattern[],
): string | undefined {
  if (step.kind === "free") return step.text.trim() || undefined;
  return patterns.find((p) => p.id === step.patternId)?.name;
}
