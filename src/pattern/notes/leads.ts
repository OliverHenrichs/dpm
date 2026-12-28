import {
  IFigureNote,
  IModifier,
  INoteOption,
  INoteTarget,
  IPattern,
} from "@/src/pattern/types/IPatternList";
import { generateUUID } from "@/src/pattern/types/PatternType";

/** At most this many options (alternatives) on one note. */
export const MAX_NOTE_OPTIONS = 5;
/** At most this many figures in one option. */
export const MAX_OPTION_TARGETS = 10;
/** An option's line is cut to this many characters. */
export const MAX_OPTION_TEXT = 200;

/**
 * [target] as the list can hold it: undefined when its figure isn't in the list, the plain
 * figure when its variant isn't one that figure can be danced as (a modifier attached to it, or a
 * universal one), else as it is.
 */
export type TargetCheck = (target: INoteTarget) => INoteTarget | undefined;

/** The `TargetCheck` for a list's figures and modifiers as they are. */
export function targetCheckFor(
  patterns: Pick<IPattern, "id" | "modifierRefs">[],
  modifiers: Pick<IModifier, "id" | "universal">[],
): TargetCheck {
  const byId = new Map(patterns.map((p) => [p.id, p]));
  const universal = new Set(
    modifiers.filter((m) => m.universal).map((m) => m.id),
  );
  const known = new Set(modifiers.map((m) => m.id));
  return ({ patternId, modifierId }) => {
    const pattern = byId.get(patternId);
    if (!pattern) return undefined;
    const fits =
      modifierId !== undefined &&
      known.has(modifierId) &&
      (universal.has(modifierId) ||
        pattern.modifierRefs.some((r) => r.modifierId === modifierId));
    return fits ? { patternId, modifierId } : { patternId };
  };
}

const targetKey = (t: INoteTarget) => `${t.patternId}:${t.modifierId ?? ""}`;

/**
 * A note's options as they are stored: each target as [check] repairs it (all as they are when
 * none is given) and once, at most `MAX_OPTION_TARGETS`; the line trimmed and cut to `MAX_OPTION_TEXT`; an option
 * left without figures dropped, a missing or repeated id renewed; at most `MAX_NOTE_OPTIONS`.
 * Undefined when none are left, so the key is absent rather than empty.
 */
export function cleanOptions(
  options: readonly INoteOption[] | undefined,
  check?: TargetCheck,
): INoteOption[] | undefined {
  if (!options) return undefined;
  const kept: INoteOption[] = [];
  const ids = new Set<string>();
  for (const option of options) {
    if (kept.length === MAX_NOTE_OPTIONS) break;
    const seen = new Set<string>();
    const targets: INoteTarget[] = [];
    for (const raw of option.targets) {
      const target = check ? check(raw) : raw;
      if (!target) continue;
      const key = targetKey(target);
      if (seen.has(key)) continue;
      seen.add(key);
      targets.push({
        patternId: target.patternId,
        ...(target.modifierId !== undefined && {
          modifierId: target.modifierId,
        }),
      });
      if (targets.length === MAX_OPTION_TARGETS) break;
    }
    if (targets.length === 0) continue;
    const id = option.id && !ids.has(option.id) ? option.id : generateUUID();
    ids.add(id);
    const text = option.text?.trim().slice(0, MAX_OPTION_TEXT).trim();
    kept.push({ id, targets, ...(text && { text }) });
  }
  return kept.length > 0 ? kept : undefined;
}

/** The note with [options] in place of its own; the key goes when none are left. */
export function withOptions(
  note: IFigureNote,
  options: INoteOption[] | undefined,
): IFigureNote {
  const { leadsInto: _leads, ...rest } = note;
  return options ? { ...rest, leadsInto: options } : rest;
}

/**
 * Every figure's notes with their options cleaned by [check]: what deleting a figure, a modifier
 * or a figure's variant leaves (a target to a figure that is gone goes, an option left empty
 * goes, a variant that is gone becomes the plain figure). The same array, and the same figures,
 * where nothing changed.
 */
export function cleanLeadsOf<T extends Pick<IPattern, "notes">>(
  patterns: T[],
  check: TargetCheck,
): T[] {
  let anyChanged = false;
  const next = patterns.map((pattern) => {
    if (!pattern.notes?.some((n) => n.leadsInto)) return pattern;
    let changed = false;
    const notes = pattern.notes.map((note) => {
      if (!note.leadsInto) return note;
      const options = cleanOptions(note.leadsInto, check);
      if (sameOptions(options, note.leadsInto)) return note;
      changed = true;
      return withOptions(note, options);
    });
    if (!changed) return pattern;
    anyChanged = true;
    return { ...pattern, notes };
  });
  return anyChanged ? next : patterns;
}

const sameOptions = (
  a: INoteOption[] | undefined,
  b: INoteOption[] | undefined,
) => JSON.stringify(a) === JSON.stringify(b);

/** How many notes (on any figure) lead into [patternId]. */
export function notesLeadingInto(
  patterns: Pick<IPattern, "notes">[],
  patternId: number,
): number {
  return patterns.reduce(
    (count, p) =>
      count +
      (p.notes ?? []).filter((n) =>
        n.leadsInto?.some((o) =>
          o.targets.some((t) => t.patternId === patternId),
        ),
      ).length,
    0,
  );
}

/** A note that leads into a figure, for that figure's _Ways in_. */
export interface WayIn {
  /** The figure the note is on. */
  from: IPattern;
  note: IFigureNote;
  /** The note's target on the figure: its first, so a variant shows when that is the one. */
  target: INoteTarget;
}

/**
 * Every note that leads into [patternId], in list order (the figure's own notes too, for a
 * Slingshot into a Slingshot). One entry per note, however many of its options end there.
 */
export function waysInto(patterns: IPattern[], patternId: number): WayIn[] {
  const ways: WayIn[] = [];
  for (const from of patterns) {
    for (const note of from.notes ?? []) {
      const target = note.leadsInto
        ?.flatMap((o) => o.targets)
        .find((t) => t.patternId === patternId);
      if (target) ways.push({ from, note, target });
    }
  }
  return ways;
}

/**
 * A target as the user reads it: the figure's name, and its variant's in brackets ("Ride A
 * (with Hesitation)"). Undefined when the figure isn't in the list.
 */
export function targetLabel(
  target: INoteTarget,
  patterns: Pick<IPattern, "id" | "name">[],
  modifiers: Pick<IModifier, "id" | "name">[],
): string | undefined {
  const pattern = patterns.find((p) => p.id === target.patternId);
  if (!pattern) return undefined;
  const variant =
    target.modifierId !== undefined
      ? modifiers.find((m) => m.id === target.modifierId)
      : undefined;
  return variant ? `${pattern.name} (${variant.name})` : pattern.name;
}

/** One option as a line: its figures, comma separated. */
export function optionLabel(
  option: INoteOption,
  patterns: Pick<IPattern, "id" | "name">[],
  modifiers: Pick<IModifier, "id" | "name">[],
): string {
  return option.targets
    .map((t) => targetLabel(t, patterns, modifiers))
    .filter((label): label is string => !!label)
    .join(", ");
}

/** Whether the note says where it leads: an option, or _Carries on_. */
export const hasLeads = (note: Pick<IFigureNote, "leadsInto" | "carriesOn">) =>
  !!note.leadsInto?.length || !!note.carriesOn;

/** The note without where it leads, for _Make it a modifier_ and _Make it a figure_. */
export function withoutLeads(note: IFigureNote): IFigureNote {
  const { leadsInto: _l, carriesOn: _c, ...rest } = note;
  return rest;
}
