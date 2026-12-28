# Modifier groups (phase 3 of #186)

Issue [#186](https://github.com/OliverHenrichs/dpm/issues/186). Design with mockups:
[Figures without names](https://claude.ai/artifact/Ptk9h7B8Yd32fVtouU98Ju), section _Anchor
variants_. Why: [0014](../decisions/0014-nameless-learning-is-a-note-on-a-figure.md). Phases 1
(notes) and 2 (leads into) are built ([figure-notes.md](../product/figure-notes.md)).

Oliver's example: an anchor variant is a universal modifier at _Exit_, and DPM can hold one
today. What it can't hold is the principle behind a family of them ("at the end, enough tension
in the connection to negotiate in the couple when the next figure starts"), written once, nor the
rule that a figure is danced with at most one anchor at a time, beside its one attached variant
(a Whip with an Inside Turn _and_ a particular anchor). A **modifier group** adds both, and gives
an anchor variant without a name a home, as a note in the group.

## What the user can do

### Groups in the Modifiers tab

- **+ → New group**: a name, a position (_Entry_, _During_, _Exit_) and a description, the
  principle. At most 20 groups per list.
- A group shows as a card at the top of the Modifiers tab: its name, "Group · Exit · universal",
  its description, then its **variants** (the universal modifiers in it, each with its video
  count) and its **notes**, then _+ Variant_ and _+ Note_. Modifiers outside groups list below as
  today; sorting and the filter apply within each.
- **+ Variant** opens the modifier form with the group set. In the modifier form, a universal
  modifier gets **Group (optional)**; picking one sets its position to the group's and locks it
  there. An attached (non-universal) modifier can't be in a group: it only makes sense on its
  figures, which the group's "one pick per figure" doesn't fit.
- A group's **notes** are as a figure's (videos, text, tags, date; no _Where in the figure_,
  since the group has one, and no _Leads into_). _Make it a modifier_ on a group's note makes a
  new universal modifier in the group: the note's videos become its videos, its text its
  description.
- **Editing a group** changes its name, position (its variants follow) and description.
  **Deleting a group** asks first: its variants stay, as universal modifiers outside a group,
  and its notes go ("Its notes (n) are deleted too").

### Picks on sequence steps

- A figure step's expanded body keeps the variant strip (_Base_, attached modifiers, universal
  modifiers **outside** groups) and adds one row per group: "Anchor · pick one", its variants
  and _none_. The step then reads "Whip · with Inside Turn · Anchor: _variant_" in the list,
  the player and the Map's shown sequence.
- A step's counts don't change with a pick: group variants have no counts or rhythm (Oliver,
  2026-12-27; the 2026-10-31 rule stands).

### Picks on notes

- The note form gets **Danced as (optional)** after _Where in the figure_: the same variant strip
  and group rows as a step, for a note about the figure danced a certain way. The row and the
  open note say so ("with Inside Turn · Anchor: _variant_"). _(Question 1 below.)_

### Figure details and the rest

- The figure's variant strip in its details and its form stays as it is: a grouped variant is
  still a universal modifier, with its pill and its videos. A group heads its pills
  ("Anchor:"), so they read as alternatives.
- **Reels** and the **Map** are unchanged (a group variant's videos play as a universal
  modifier's do).
- **Search** in the Modifiers tab also matches a group's name, description and notes' text.
- **Read-only lists** show groups, picks and group notes, without editing.

### Changing and deleting

- **Moving a modifier into a group**: a step or note that had it as its one variant gets it as
  that group's pick instead, unless it already has a pick there (then the variant goes).
- **Taking a modifier out of a group** (or deleting the group): a pick of it becomes the step's
  or note's variant when that is free, else it goes.
- **Deleting a modifier** removes its picks everywhere, as it removes it as a variant today.

## Data

```ts
interface IPatternList {
  // …
  /** Families of universal modifiers (#186, phase 3). Absent rather than empty. At most 20. */
  modifierGroups?: IModifierGroup[];
}

interface IModifierGroup {
  id: string; // UUID
  name: string; // up to 200
  position: ModifierPosition; // its variants' position
  description?: string; // up to 2000, the principle
  notes?: IFigureNote[]; // as a figure's, without position or leadsInto; at most MAX_NOTES
}

interface IModifier {
  // …
  /** The group it is a variant of. Only on a universal modifier; its position is the group's. */
  groupId?: string;
}

interface ISequenceFigureStep {
  // …
  /** At most one grouped modifier per group, beside `modifierId`. Absent rather than empty. */
  picks?: string[];
}

interface IFigureNote {
  // …
  /** Question 1: the figure danced as a variant and group picks, as a step. */
  modifierId?: string;
  picks?: string[];
}
```

- `modifierId` on a step or note never names a grouped modifier; `picks` names only grouped ones,
  one per group.
- Export format **3.17.0**. `normalizeList` drops a `groupId` to a missing group or on an
  attached modifier, forces a grouped modifier's position to its group's, and repairs picks
  (unknown or ungrouped ids, two of one group: first wins) and variants naming a grouped modifier
  (moved to picks). Group notes are cleaned as figure notes are.
- Published lists carry groups with their notes as figure notes are published (only web videos,
  no transcripts, no dates); `validateSharedList` repairs as the importer does. The rules check
  only the list's top-level keys that `isSharedList` names, so **no rules deploy** (to be
  confirmed in PR 1 against `firestore.rules`).
- Suggestions still carry no notes and no picks.

## Rules that must hold (each with a test)

- A grouped modifier is universal and has its group's position.
- A step or note has at most one pick per group, every pick a grouped modifier, and its variant
  is never a grouped modifier.
- Moving a modifier into or out of a group, deleting a group and deleting a modifier keep that
  rule, moving the choice between variant and pick rather than dropping it where it fits.
- A step's counts are the same with or without picks.
- Groups and their notes, and picks, round-trip through export and import; a damaged file can't
  leave a dangling id.
- Every change is refused on a read-only list.

## Order of work (one PR each)

1. Data model, normalizing, export 3.17.0, sharing; the moves between variant and pick in
   `usePatternCrud` (group add/edit/delete, a modifier's group, deleting a modifier).
2. Groups in the Modifiers tab: the group card, the group form, _Group_ in the modifier form,
   _+ Variant_, deleting a group; group notes with _Make it a modifier_; search.
3. Picks on sequence steps (row, player, Map overlay label) and, with question 1, on notes; the
   "Anchor:" heading in the figure's variant strip; the website and the specs. The last PR
   deletes this plan.

DPM (Dev) needs no rebuild: no native code changes.

## Questions

1. **Notes "danced as"**: the design lets a note carry a variant and group picks, like a step. Is
   that worth it now, or should notes wait (a note's text can say "with an Inside Turn")?

## Left out of phase 3

Counts or rhythm on group variants (Oliver, 2026-12-27), attached modifiers in groups, picks on
_Leads into_ targets, groups across lists, and the Map's connections (phase 4).
