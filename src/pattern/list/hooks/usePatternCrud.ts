import {
  applyRefReplacements,
  MAX_VIDEOS,
  applyReplacements,
  applySequenceReplacements,
} from "@/src/anonymize/jobs/replaceVideo";
import { useCallback, useMemo } from "react";
import {
  IFigureNote,
  IModifier,
  IModifierGroup,
  IPattern,
  IPatternList,
  ISequence,
  NewModifier,
  NewPattern,
} from "@/src/pattern/types/IPatternList";
import {
  blankFreeStep,
  cleanSequence,
  freeStepsOf,
  MAX_SEQUENCES,
  withoutVariant,
  withSequences,
} from "@/src/pattern/sequences/sequences";
import {
  generateUUID,
  isSlugUnique,
  normalizeSlug,
  PATTERN_TYPE_COLORS,
  PatternType,
} from "@/src/pattern/types/PatternType";
import { useActivePatternList } from "@/src/pattern/data/components/ActivePatternListContext";
import { syncPublishedList } from "@/src/firebase/FirebaseListService";
import { repairDanglingPrerequisites } from "@/src/pattern/graph/utils/GenericGraphUtils";
import { nextPatternId } from "@/src/pattern/data/patternIds";
import {
  applyLevelMoves,
  applyTypeMoves,
  LevelMoves,
  TypeMoves,
} from "@/src/pattern/list/typeMoves";
import { cleanNote, MAX_NOTES } from "@/src/pattern/notes/notes";
import {
  cleanGroup,
  cleanGroupNote,
  fitGroupsOf,
  MAX_MODIFIER_GROUPS,
} from "@/src/pattern/list/modifierGroups";
import {
  cleanLeadsOf,
  cleanOptions,
  targetCheckFor,
  withOptions,
} from "@/src/pattern/notes/leads";
import {
  NoteModifierTarget,
  refsWithNote,
  withoutNote,
} from "@/src/pattern/notes/convertNote";
import {
  applyTagEdits,
  NO_TAG_EDITS,
  TagEdits,
} from "@/src/pattern/list/tagEdits";

/**
 * Every mutation returns whether it was applied, so callers can keep a form
 * open on rejection instead of guessing. A `false` is an ordinary refusal — a
 * read-only list, a blank name — not an error; genuine failures surface as a
 * rejected promise from the storage layer.
 */
export interface PatternCrud {
  activeList: IPatternList | null;
  patterns: IPattern[];
  patternTypes: PatternType[];
  modifiers: IModifier[];
  sequences: ISequence[];
  isReadonly: boolean;
  addPattern: (pattern: NewPattern) => Promise<boolean>;
  editPattern: (pattern: NewPattern | IPattern) => Promise<boolean>;
  deletePattern: (id?: number) => Promise<boolean>;
  addModifier: (modifier: NewModifier | IModifier) => Promise<boolean>;
  editModifier: (modifier: NewModifier | IModifier) => Promise<boolean>;
  deleteModifier: (modifierId: string) => Promise<boolean>;
  /** The list's modifier groups (#186, phase 3). */
  modifierGroups: IModifierGroup[];
  /**
   * Adds the group, or replaces the one with its id, as `cleanGroup` makes it; its variants take
   * its position. False for a read-only list, a blank name, or a new one past
   * `MAX_MODIFIER_GROUPS`.
   */
  saveModifierGroup: (group: IModifierGroup) => Promise<boolean>;
  /**
   * Removes the group and its notes; its variants stay as universal modifiers outside a group,
   * and a step's pick of one becomes its variant when it has none (`fitGroupsOf`).
   */
  deleteModifierGroup: (groupId: string) => Promise<boolean>;
  /**
   * Adds the note to the group, or replaces the one with its id (keeping when it was added), as
   * `cleanGroupNote` makes it. False for a read-only list, an unknown group, a note with neither
   * text nor a video, or a new one past `MAX_NOTES`.
   */
  saveGroupNote: (groupId: string, note: IFigureNote) => Promise<boolean>;
  /** Removes the note from the group; the key goes with the last one. */
  deleteGroupNote: (groupId: string, noteId: string) => Promise<boolean>;
  /**
   * _Make it a modifier_ on a group's note: a new universal modifier in the group, named [name],
   * with the note's videos and its text as description; the note goes. False for a read-only
   * list, an unknown group or note, or a blank name.
   */
  groupNoteToModifier: (
    groupId: string,
    noteId: string,
    name: string,
  ) => Promise<boolean>;
  /**
   * Adds the sequence, or replaces the one with its id, as `cleanSequence` makes it. False for a
   * read-only list, a blank name, a free step without text, or a new one past `MAX_SEQUENCES`.
   */
  saveSequence: (sequence: ISequence) => Promise<boolean>;
  deleteSequence: (sequenceId: string) => Promise<boolean>;
  /**
   * Adds the note to the figure, or replaces the one with its id (keeping when it was added), as
   * `cleanNote` makes it. False for a read-only list, an unknown figure, a note with neither text
   * nor a video, or a new one past `MAX_NOTES`.
   */
  saveNote: (patternId: number, note: IFigureNote) => Promise<boolean>;
  /** Removes the note from the figure; the key goes with the last one. */
  deleteNote: (patternId: number, noteId: string) => Promise<boolean>;
  /**
   * _Make it a modifier_: moves the note into the figure's variant of an attached modifier (a
   * new one, or the list's of that name), its videos after the variant's and its text after
   * its description, and removes the note. False for a read-only list, an unknown figure, note
   * or modifier, a universal modifier, a blank name, or a variant that would pass `MAX_VIDEOS`.
   */
  noteToModifier: (
    patternId: number,
    noteId: string,
    target: NoteModifierTarget,
  ) => Promise<boolean>;
  /**
   * _Make it a figure_: adds [figure] (as `addPattern` does) and removes the note, in one save.
   * False as `addPattern`, or for an unknown figure or note.
   */
  noteToFigure: (
    patternId: number,
    noteId: string,
    figure: NewPattern,
  ) => Promise<boolean>;
  /** The new type, or null for a read-only list, a blank name or one already used. */
  addPatternType: (name: string) => Promise<PatternType | null>;
  /** Recolours one type (the Map's legend); false for a read-only list or an unknown type. */
  setPatternTypeColor: (typeId: string, color: string) => Promise<boolean>;
  /**
   * Saves the timeline's lanes as the user dragged them (type ids, top to bottom), or with
   * `undefined` goes back to the automatic order. False for a read-only list.
   */
  setLaneOrder: (order: string[] | undefined) => Promise<boolean>;
  /**
   * Saves the list's own settings (name, types, dance, levels), edited where its patterns are.
   * `typeMoves` reassigns the figures of each removed type to the type that takes them, and
   * `levelMoves` those of each removed level to another level or none; `tagEdits` renames,
   * merges and deletes tags on every figure.
   */
  saveList: (
    list: IPatternList,
    typeMoves?: TypeMoves,
    levelMoves?: LevelMoves,
    tagEdits?: TagEdits,
  ) => Promise<boolean>;
}

/**
 * Pattern and modifier mutations for the active list.
 *
 * Pulled out of `PatternListManager`, which held seven of these inline next to
 * seven pieces of modal state. Three of them repeated the same
 * "and push to Firestore if this list is published" block, and the read-only
 * guard was restated in each one. Here both live in exactly one place, and the
 * logic is testable without rendering a screen.
 */
export function usePatternCrud(): PatternCrud {
  const { activeList, patterns, updatePatterns, updateActiveList } =
    useActivePatternList();

  // `?? []` would hand back a fresh array on every render, which would change
  // the identity of every callback below and undo the memoisation.
  const patternTypes = useMemo(
    () => activeList?.patternTypes ?? [],
    [activeList],
  );
  const modifiers = useMemo(() => activeList?.modifiers ?? [], [activeList]);
  const sequences = useMemo(() => activeList?.sequences ?? [], [activeList]);
  const modifierGroups = useMemo(
    () => activeList?.modifierGroups ?? [],
    [activeList],
  );
  const isReadonly = !!activeList?.readonly;

  /**
   * Published lists are kept in step opportunistically: fire the write, don't
   * await it, and never let a sync failure fail the local edit. The local
   * write has already happened by this point.
   */
  const syncIfPublished = useCallback(
    (updatedPatterns: IPattern[]) => {
      if (activeList?.shareCode) {
        syncPublishedList(activeList, updatedPatterns).catch(() => {});
      }
    },
    [activeList],
  );

  const commitPatterns = useCallback(
    async (updatedPatterns: IPattern[]) => {
      await updatePatterns(updatedPatterns);
      syncIfPublished(updatedPatterns);

      // Keep the high-water mark ahead of every id this list has ever used.
      // Measured over the patterns *before* the change as well as after, or a
      // delete would lower it and hand the departed pattern's id straight back
      // out. Written second, and only when it actually moves: losing the mark
      // is recoverable — `nextPatternId` falls back to the patterns present —
      // whereas losing the patterns is not.
      if (!activeList) return;
      const mark = Math.max(
        nextPatternId(activeList, patterns),
        nextPatternId(activeList, updatedPatterns),
      );
      if (mark !== activeList.nextPatternId) {
        // Hand over the new patterns: for a published list this also pushes,
        // and without them it pushed the provider's pre-change snapshot —
        // overwriting the push above, so an added pattern was lost.
        await updateActiveList(
          { ...activeList, nextPatternId: mark },
          updatedPatterns,
        );
      }
    },
    [updatePatterns, syncIfPublished, activeList, patterns, updateActiveList],
  );

  const addPattern = useCallback(
    async (pattern: NewPattern) => {
      if (isReadonly || !pattern.name.trim()) return false;
      const newPattern: IPattern = {
        ...applyReplacements(pattern),
        id: nextPatternId(activeList, patterns),
        createdAt: Date.now(),
      };
      await commitPatterns([...patterns, newPattern]);
      return true;
    },
    [isReadonly, patterns, commitPatterns, activeList],
  );

  const editPattern = useCallback(
    async (pattern: NewPattern | IPattern) => {
      if (isReadonly || !pattern.name.trim()) return false;
      if (!("id" in pattern)) {
        console.error("Cannot edit pattern without id");
        return false;
      }
      // A draft opened before an anonymization job finished still holds the original
      // video; saving it must not put the original back.
      const updated = applyReplacements(pattern as IPattern);
      const edited = patterns.map((p) => (p.id === updated.id ? updated : p));
      // A variant taken off the figure leaves notes leading into the plain figure.
      await commitPatterns(
        cleanLeadsOf(edited, targetCheckFor(edited, modifiers)),
      );
      return true;
    },
    [isReadonly, patterns, modifiers, commitPatterns],
  );

  const deletePattern = useCallback(
    async (id?: number) => {
      if (isReadonly || id === undefined) return false;
      // Drop the pattern *and* every reference to it, the way deleteModifier
      // scrubs modifierRefs. A left-behind prerequisite id is not cosmetic:
      // the network layout cannot place a node whose prerequisites are not all
      // positioned, so the dependent — and its whole subtree — would vanish
      // from the graph with no error. See src/pattern/graph/AGENTS.md, "Prerequisite integrity".
      const repaired = repairDanglingPrerequisites(
        patterns.filter((p) => p.id !== id),
      );
      // Notes that led into it lead there no more; an option left empty goes.
      const remaining = cleanLeadsOf(
        repaired,
        targetCheckFor(repaired, modifiers),
      );
      // Steps of the figure in a sequence become free steps with its name, so the sequence
      // keeps its shape. The list goes first: should the patterns' write fail, the figure is
      // still there beside free steps of its name, rather than steps pointing at nothing.
      const pattern = patterns.find((p) => p.id === id);
      const freed =
        activeList && pattern
          ? freeStepsOf(activeList.sequences, pattern, modifiers)
          : activeList?.sequences;
      if (activeList && freed !== activeList.sequences) {
        const mark = Math.max(
          nextPatternId(activeList, patterns),
          nextPatternId(activeList, remaining),
        );
        await updateActiveList(
          {
            ...withSequences(activeList, freed),
            nextPatternId: mark,
            updatedAt: Date.now(),
          },
          remaining,
        );
        await updatePatterns(remaining);
        return true;
      }
      await commitPatterns(remaining);
      return true;
    },
    [
      isReadonly,
      patterns,
      commitPatterns,
      activeList,
      modifiers,
      updateActiveList,
      updatePatterns,
    ],
  );

  const addModifier = useCallback(
    async (modifier: NewModifier | IModifier) => {
      if (!activeList || isReadonly || !modifier.name.trim()) return false;
      const newModifier: IModifier = { ...modifier, id: generateUUID() };
      // A grouped one takes its group's position.
      await updateActiveList(
        fitGroupsOf({
          ...activeList,
          modifiers: [...modifiers, newModifier],
        }),
      );
      return true;
    },
    [activeList, isReadonly, modifiers, updateActiveList],
  );

  const editModifier = useCallback(
    async (modifier: NewModifier | IModifier) => {
      if (!activeList || isReadonly || !("id" in modifier)) return false;
      if (!modifier.name.trim()) return false;
      // Into or out of a group, the steps' variants and picks move with it (`fitStep`).
      await updateActiveList(
        fitGroupsOf({
          ...activeList,
          modifiers: modifiers.map((m) =>
            m.id === modifier.id ? (modifier as IModifier) : m,
          ),
        }),
      );
      return true;
    },
    [activeList, isReadonly, modifiers, updateActiveList],
  );

  const deleteModifier = useCallback(
    async (modifierId: string) => {
      if (!activeList || isReadonly) return false;
      // Steps danced with it become the plain figure, and lose it as a pick.
      const updatedList = fitGroupsOf(
        withSequences(
          {
            ...activeList,
            modifiers: modifiers.filter((m) => m.id !== modifierId),
          },
          withoutVariant(activeList.sequences, modifierId),
        ),
      );
      // Scrub the modifier from every pattern that attached it.
      const scrubbed = patterns.map((p) => ({
        ...p,
        modifierRefs: (p.modifierRefs ?? []).filter(
          (ref) => ref.modifierId !== modifierId,
        ),
      }));
      // Notes leading into its variants lead into the plain figures.
      const updatedPatterns = cleanLeadsOf(
        scrubbed,
        targetCheckFor(scrubbed, updatedList.modifiers),
      );
      await updateActiveList(updatedList, updatedPatterns);
      await updatePatterns(updatedPatterns);
      return true;
    },
    [
      activeList,
      isReadonly,
      modifiers,
      patterns,
      updateActiveList,
      updatePatterns,
    ],
  );

  const saveModifierGroup = useCallback(
    async (group: IModifierGroup) => {
      if (!activeList || isReadonly) return false;
      const cleaned = cleanGroup(group);
      if (!cleaned) return false;
      const exists = modifierGroups.some((g) => g.id === cleaned.id);
      if (!exists && modifierGroups.length >= MAX_MODIFIER_GROUPS) return false;
      const groups = exists
        ? modifierGroups.map((g) => (g.id === cleaned.id ? cleaned : g))
        : [...modifierGroups, cleaned];
      await updateActiveList(
        fitGroupsOf({ ...activeList, modifierGroups: groups }),
      );
      return true;
    },
    [activeList, isReadonly, modifierGroups, updateActiveList],
  );

  const deleteModifierGroup = useCallback(
    async (groupId: string) => {
      if (!activeList || isReadonly) return false;
      if (!modifierGroups.some((g) => g.id === groupId)) return false;
      const { modifierGroups: _g, ...rest } = activeList;
      const groups = modifierGroups.filter((g) => g.id !== groupId);
      await updateActiveList(
        fitGroupsOf({
          ...rest,
          ...(groups.length > 0 && { modifierGroups: groups }),
        }),
      );
      return true;
    },
    [activeList, isReadonly, modifierGroups, updateActiveList],
  );

  // The group's notes replaced by [notes] (the key goes with the last one), or null when the
  // group is unknown.
  const withGroupNotes = useCallback(
    (groupId: string, notes: (current: IFigureNote[]) => IFigureNote[]) => {
      const group = modifierGroups.find((g) => g.id === groupId);
      if (!group) return null;
      const { notes: _n, ...rest } = group;
      const next = notes(group.notes ?? []);
      const updated: IModifierGroup = {
        ...rest,
        ...(next.length > 0 && { notes: next }),
      };
      return modifierGroups.map((g) => (g.id === groupId ? updated : g));
    },
    [modifierGroups],
  );

  const saveGroupNote = useCallback(
    async (groupId: string, note: IFigureNote) => {
      if (!activeList || isReadonly) return false;
      const cleaned = cleanGroupNote(note);
      const group = modifierGroups.find((g) => g.id === groupId);
      if (!cleaned || !group) return false;
      const notes = group.notes ?? [];
      const existing = notes.find((n) => n.id === cleaned.id);
      if (!existing && notes.length >= MAX_NOTES) return false;
      const saved: IFigureNote = {
        ...cleaned,
        videoRefs: applyRefReplacements(cleaned.videoRefs),
        createdAt: existing?.createdAt ?? cleaned.createdAt ?? Date.now(),
      };
      const groups = withGroupNotes(groupId, (current) =>
        existing
          ? current.map((n) => (n.id === saved.id ? saved : n))
          : [...current, saved],
      );
      if (!groups) return false;
      await updateActiveList({ ...activeList, modifierGroups: groups });
      return true;
    },
    [activeList, isReadonly, modifierGroups, withGroupNotes, updateActiveList],
  );

  const deleteGroupNote = useCallback(
    async (groupId: string, noteId: string) => {
      if (!activeList || isReadonly) return false;
      const group = modifierGroups.find((g) => g.id === groupId);
      if (!group?.notes?.some((n) => n.id === noteId)) return false;
      const groups = withGroupNotes(groupId, (current) =>
        current.filter((n) => n.id !== noteId),
      );
      if (!groups) return false;
      await updateActiveList({ ...activeList, modifierGroups: groups });
      return true;
    },
    [activeList, isReadonly, modifierGroups, withGroupNotes, updateActiveList],
  );

  const groupNoteToModifier = useCallback(
    async (groupId: string, noteId: string, name: string) => {
      if (!activeList || isReadonly) return false;
      const trimmed = name.trim();
      const group = modifierGroups.find((g) => g.id === groupId);
      const note = group?.notes?.find((n) => n.id === noteId);
      if (!trimmed || !group || !note) return false;
      const modifier: IModifier = {
        id: generateUUID(),
        name: trimmed,
        position: group.position,
        universal: true,
        groupId,
        videoRefs: applyRefReplacements(note.videoRefs).slice(0, MAX_VIDEOS),
        ...(note.text && { description: note.text }),
      };
      const groups = withGroupNotes(groupId, (current) =>
        current.filter((n) => n.id !== noteId),
      );
      if (!groups) return false;
      await updateActiveList(
        fitGroupsOf({
          ...activeList,
          modifiers: [...modifiers, modifier],
          modifierGroups: groups,
        }),
      );
      return true;
    },
    [
      activeList,
      isReadonly,
      modifierGroups,
      modifiers,
      withGroupNotes,
      updateActiveList,
    ],
  );

  const saveSequence = useCallback(
    async (sequence: ISequence) => {
      if (!activeList || isReadonly || !sequence.name.trim()) return false;
      if (sequence.steps.some(blankFreeStep)) return false;
      const exists = sequences.some((s) => s.id === sequence.id);
      if (!exists && sequences.length >= MAX_SEQUENCES) return false;
      // A draft opened before a job on its video finished still holds the original video (and
      // its marks before the cut); saving it must not put them back. The others too: this
      // callback may hold the list from before the job's swap.
      const cleaned = cleanSequence(
        applySequenceReplacements(sequence),
        patterns,
        modifiers,
      );
      await updateActiveList({
        ...withSequences(
          activeList,
          exists
            ? sequences.map((s) =>
                s.id === cleaned.id ? cleaned : applySequenceReplacements(s),
              )
            : [...sequences.map(applySequenceReplacements), cleaned],
        ),
        updatedAt: Date.now(),
      });
      return true;
    },
    [activeList, isReadonly, sequences, patterns, modifiers, updateActiveList],
  );

  const deleteSequence = useCallback(
    async (sequenceId: string) => {
      if (!activeList || isReadonly) return false;
      if (!sequences.some((s) => s.id === sequenceId)) return false;
      await updateActiveList({
        ...withSequences(
          activeList,
          sequences.filter((s) => s.id !== sequenceId),
        ),
        updatedAt: Date.now(),
      });
      return true;
    },
    [activeList, isReadonly, sequences, updateActiveList],
  );

  const saveNote = useCallback(
    async (patternId: number, note: IFigureNote) => {
      if (isReadonly) return false;
      const pattern = patterns.find((p) => p.id === patternId);
      const shaped = cleanNote(note);
      if (!pattern || !shaped) return false;
      // Where it leads, as the list can hold it: figures it has, variants they can be danced as.
      const cleaned = withOptions(
        shaped,
        cleanOptions(shaped.leadsInto, targetCheckFor(patterns, modifiers)),
      );
      const notes = pattern.notes ?? [];
      const existing = notes.find((n) => n.id === cleaned.id);
      if (!existing && notes.length >= MAX_NOTES) return false;
      const saved: IFigureNote = {
        ...cleaned,
        // A form opened before a job on its video finished still holds the original.
        videoRefs: applyRefReplacements(cleaned.videoRefs),
        createdAt: existing?.createdAt ?? cleaned.createdAt ?? Date.now(),
      };
      const nextNotes = existing
        ? notes.map((n) => (n.id === saved.id ? saved : n))
        : [...notes, saved];
      await commitPatterns(
        patterns.map((p) =>
          p.id === patternId ? { ...p, notes: nextNotes } : p,
        ),
      );
      return true;
    },
    [isReadonly, patterns, modifiers, commitPatterns],
  );

  const noteToModifier = useCallback(
    async (patternId: number, noteId: string, target: NoteModifierTarget) => {
      if (!activeList || isReadonly) return false;
      const pattern = patterns.find((p) => p.id === patternId);
      const note = pattern?.notes?.find((n) => n.id === noteId);
      if (!pattern || !note) return false;
      let modifier: IModifier | undefined;
      let nextModifiers = modifiers;
      if ("modifierId" in target) {
        modifier = modifiers.find((m) => m.id === target.modifierId);
      } else {
        const name = target.name.trim();
        if (!name) return false;
        // A name the list's attached modifiers already have is that modifier.
        modifier = modifiers.find(
          (m) => !m.universal && m.name.toLowerCase() === name.toLowerCase(),
        );
        if (!modifier) {
          modifier = {
            id: generateUUID(),
            name,
            position: target.position,
            universal: false,
            videoRefs: [],
          };
          nextModifiers = [...modifiers, modifier];
        }
      }
      if (!modifier || modifier.universal) return false;
      const refs = refsWithNote(pattern, note, modifier.id);
      if (!refs) return false;
      const updatedPatterns = patterns.map((p) =>
        p.id === patternId
          ? { ...withoutNote(p, noteId), modifierRefs: refs }
          : p,
      );
      if (nextModifiers !== modifiers) {
        // The list first: should the patterns' write fail, an unused modifier is left, never a
        // variant of one that isn't there.
        await updateActiveList(
          { ...activeList, modifiers: nextModifiers },
          updatedPatterns,
        );
        await updatePatterns(updatedPatterns);
        return true;
      }
      await commitPatterns(updatedPatterns);
      return true;
    },
    [
      activeList,
      isReadonly,
      patterns,
      modifiers,
      updateActiveList,
      updatePatterns,
      commitPatterns,
    ],
  );

  const noteToFigure = useCallback(
    async (patternId: number, noteId: string, figure: NewPattern) => {
      if (isReadonly || !figure.name.trim()) return false;
      const source = patterns.find((p) => p.id === patternId);
      if (!source?.notes?.some((n) => n.id === noteId)) return false;
      const newPattern: IPattern = {
        ...applyReplacements(figure),
        id: nextPatternId(activeList, patterns),
        createdAt: Date.now(),
      };
      await commitPatterns([
        ...patterns.map((p) =>
          p.id === patternId ? withoutNote(p, noteId) : p,
        ),
        newPattern,
      ]);
      return true;
    },
    [isReadonly, patterns, commitPatterns, activeList],
  );

  const deleteNote = useCallback(
    async (patternId: number, noteId: string) => {
      if (isReadonly) return false;
      const pattern = patterns.find((p) => p.id === patternId);
      if (!pattern?.notes?.some((n) => n.id === noteId)) return false;
      const { notes: _notes, ...rest } = pattern;
      const remaining = pattern.notes.filter((n) => n.id !== noteId);
      await commitPatterns(
        patterns.map((p) =>
          p.id === patternId
            ? remaining.length > 0
              ? { ...rest, notes: remaining }
              : rest
            : p,
        ),
      );
      return true;
    },
    [isReadonly, patterns, commitPatterns],
  );

  const addPatternType = useCallback(
    async (name: string) => {
      const slug = normalizeSlug(name);
      if (!activeList || isReadonly || !slug) return null;
      if (!isSlugUnique(slug, patternTypes)) return null;
      // The first palette colour no type has yet, as the list editor picks it.
      const palette = Object.values(PATTERN_TYPE_COLORS) as string[];
      const used = new Set(patternTypes.map((type) => type.color));
      const type: PatternType = {
        id: generateUUID(),
        slug,
        color: palette.find((c) => !used.has(c)) ?? palette[0],
      };
      await updateActiveList({
        ...activeList,
        patternTypes: [...patternTypes, type],
      });
      return type;
    },
    [activeList, isReadonly, patternTypes, updateActiveList],
  );

  const setPatternTypeColor = useCallback(
    async (typeId: string, color: string) => {
      if (!activeList || isReadonly) return false;
      if (!patternTypes.some((type) => type.id === typeId)) return false;
      await updateActiveList({
        ...activeList,
        patternTypes: patternTypes.map((type) =>
          type.id === typeId ? { ...type, color } : type,
        ),
        updatedAt: Date.now(),
      });
      return true;
    },
    [activeList, isReadonly, patternTypes, updateActiveList],
  );

  const setLaneOrder = useCallback(
    async (order: string[] | undefined) => {
      if (!activeList || isReadonly) return false;
      // Back to automatic removes the key rather than setting it to `undefined`: the list is
      // published as it is, and Firestore refuses `undefined`.
      const { laneOrder: _previous, ...rest } = activeList;
      await updateActiveList({
        ...rest,
        ...(order?.length && { laneOrder: order }),
        updatedAt: Date.now(),
      });
      return true;
    },
    [activeList, isReadonly, updateActiveList],
  );

  const saveList = useCallback(
    async (
      list: IPatternList,
      typeMoves: TypeMoves = {},
      levelMoves: LevelMoves = {},
      tagEdits: TagEdits = NO_TAG_EDITS,
    ) => {
      if (!activeList || isReadonly || list.id !== activeList.id) return false;
      // Figures first, so none is left on a removed type or level if the list write is what
      // fails; the list's push to Firestore then carries the moved figures with it.
      const moved = applyTagEdits(
        applyLevelMoves(applyTypeMoves(patterns, typeMoves), levelMoves),
        tagEdits,
      );
      if (moved !== patterns) await updatePatterns(moved);
      await updateActiveList(list, moved);
      return true;
    },
    [activeList, isReadonly, patterns, updatePatterns, updateActiveList],
  );

  return {
    activeList,
    patterns,
    patternTypes,
    modifiers,
    sequences,
    isReadonly,
    addPattern,
    editPattern,
    deletePattern,
    addModifier,
    editModifier,
    deleteModifier,
    modifierGroups,
    saveModifierGroup,
    deleteModifierGroup,
    saveGroupNote,
    deleteGroupNote,
    groupNoteToModifier,
    saveSequence,
    deleteSequence,
    saveNote,
    deleteNote,
    noteToModifier,
    noteToFigure,
    addPatternType,
    setPatternTypeColor,
    setLaneOrder,
    saveList,
  };
}
