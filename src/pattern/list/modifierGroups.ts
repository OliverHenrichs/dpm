import {
  IFigureNote,
  IModifier,
  IModifierGroup,
  ISequence,
  ISequenceFigureStep,
} from "@/src/pattern/types/IPatternList";
import { cleanNote, MAX_NOTES } from "@/src/pattern/notes/notes";

/**
 * Modifier groups (#186, phase 3): families of universal modifiers, such as anchor variants. A
 * grouped modifier is universal and has its group's position; a sequence step is danced with at
 * most one variant (`modifierId`, never a grouped modifier) and at most one pick per group
 * (`picks`). `fitGroupsOf` keeps that true after any change to modifiers or groups.
 */

/** At most this many groups per list. */
export const MAX_MODIFIER_GROUPS = 20;
export const MAX_GROUP_NAME = 200;
export const MAX_GROUP_DESCRIPTION = 2000;

/**
 * A note as a group keeps it: as a figure's (`cleanNote`), without a position (the group has
 * one) or where it leads. Undefined when it has neither text nor a video.
 */
export function cleanGroupNote(note: IFigureNote): IFigureNote | undefined {
  const cleaned = cleanNote(note);
  if (!cleaned) return undefined;
  const { position: _p, leadsInto: _l, carriesOn: _c, ...rest } = cleaned;
  return rest;
}

/**
 * A group as it is saved: name trimmed and cut (undefined when blank, so it can't be saved),
 * description trimmed and cut, absent when empty; notes as `cleanGroupNote` makes them, at most
 * `MAX_NOTES`, absent when none.
 */
export function cleanGroup(group: IModifierGroup): IModifierGroup | undefined {
  const name = group.name.trim().slice(0, MAX_GROUP_NAME).trim();
  if (!name) return undefined;
  const description = group.description
    ?.trim()
    .slice(0, MAX_GROUP_DESCRIPTION)
    .trim();
  const notes = (group.notes ?? [])
    .map(cleanGroupNote)
    .filter((n): n is IFigureNote => !!n)
    .slice(0, MAX_NOTES);
  return {
    id: group.id,
    name,
    position: group.position,
    ...(description && { description }),
    ...(notes.length > 0 && { notes }),
  };
}

/**
 * The modifiers with every group link made to hold: a `groupId` to a group the list lacks, or
 * on an attached modifier, goes; a grouped modifier takes its group's position. The same array
 * when nothing changed.
 */
export function fitModifiers(
  modifiers: IModifier[],
  groups: IModifierGroup[] | undefined,
): IModifier[] {
  const byId = new Map((groups ?? []).map((g) => [g.id, g]));
  let changed = false;
  const fitted = modifiers.map((m) => {
    if (m.groupId === undefined) return m;
    const group = m.universal ? byId.get(m.groupId) : undefined;
    if (!group) {
      changed = true;
      const { groupId: _g, ...rest } = m;
      return rest;
    }
    if (m.position === group.position) return m;
    changed = true;
    return { ...m, position: group.position };
  });
  return changed ? fitted : modifiers;
}

/**
 * A figure step with its variant and picks made to hold, for modifiers whose groups are already
 * fitted (`fitModifiers`): picks of grouped modifiers stay, the first per group; a variant that
 * is now grouped becomes that group's pick unless the step has one there (then it goes); a pick
 * that is no longer grouped becomes the variant when the step has none, else it goes; a pick of
 * a modifier the list lacks goes. The same step when nothing changed.
 */
export function fitStep(
  step: ISequenceFigureStep,
  modifiers: Pick<IModifier, "id" | "universal" | "groupId">[],
): ISequenceFigureStep {
  if (!step.picks && step.modifierId === undefined) return step;
  const byId = new Map(modifiers.map((m) => [m.id, m]));
  const groupOf = (id: string) => byId.get(id)?.groupId;
  const variantGroup =
    step.modifierId !== undefined ? groupOf(step.modifierId) : undefined;
  let variant = variantGroup === undefined ? step.modifierId : undefined;
  const picks: string[] = [];
  const taken = new Set<string>();
  for (const id of step.picks ?? []) {
    const modifier = byId.get(id);
    if (!modifier) continue;
    const group = modifier.groupId;
    if (group !== undefined) {
      if (taken.has(group)) continue;
      taken.add(group);
      picks.push(id);
    } else if (variant === undefined && modifier.universal) {
      variant = id;
    }
  }
  if (variantGroup !== undefined && !taken.has(variantGroup)) {
    picks.push(step.modifierId!);
  }
  const same =
    variant === step.modifierId &&
    picks.length === (step.picks?.length ?? 0) &&
    picks.every((id, i) => step.picks?.[i] === id);
  if (same) return step;
  const { modifierId: _m, picks: _p, ...rest } = step;
  return {
    ...rest,
    ...(variant !== undefined && { modifierId: variant }),
    ...(picks.length > 0 && { picks }),
  };
}

/** `fitStep` over every figure step; the same array (and sequence) where nothing changed. */
export function fitSequences(
  sequences: ISequence[] | undefined,
  modifiers: Pick<IModifier, "id" | "universal" | "groupId">[],
): ISequence[] | undefined {
  if (!sequences) return sequences;
  let changed = false;
  const fitted = sequences.map((sequence) => {
    let stepChanged = false;
    const steps = sequence.steps.map((step) => {
      if (step.kind !== "figure") return step;
      const fit = fitStep(step, modifiers);
      if (fit !== step) stepChanged = true;
      return fit;
    });
    if (!stepChanged) return sequence;
    changed = true;
    return { ...sequence, steps };
  });
  return changed ? fitted : sequences;
}

/**
 * A list with its group links and its steps' variants and picks made to hold, after any change to
 * its modifiers or groups (or an import). Keys are left as they were when nothing changed.
 */
export function fitGroupsOf<
  T extends {
    modifiers: IModifier[];
    modifierGroups?: IModifierGroup[];
    sequences?: ISequence[];
  },
>(list: T): T {
  const modifiers = fitModifiers(list.modifiers, list.modifierGroups);
  const sequences = fitSequences(list.sequences, modifiers);
  if (modifiers === list.modifiers && sequences === list.sequences) return list;
  return { ...list, modifiers, ...(sequences && { sequences }) };
}

/** The group's variants: the list's modifiers in it, in list order. */
export function groupVariants(
  group: Pick<IModifierGroup, "id">,
  modifiers: IModifier[],
): IModifier[] {
  return modifiers.filter((m) => m.groupId === group.id);
}

/**
 * The step's picks as group and variant, in the list's group order: "Anchor: _variant_". A pick
 * whose group or modifier the list lacks is left out.
 */
export function stepPicks(
  step: Pick<ISequenceFigureStep, "picks">,
  modifiers: IModifier[],
  groups: IModifierGroup[] | undefined,
): { group: IModifierGroup; modifier: IModifier }[] {
  const picked = (step.picks ?? [])
    .map((id) => modifiers.find((m) => m.id === id))
    .filter((m): m is IModifier => !!m);
  return (groups ?? []).flatMap((group) => {
    const modifier = picked.find((m) => m.groupId === group.id);
    return modifier ? [{ group, modifier }] : [];
  });
}
