# Figure notes and other names

Later courses teach material that has no name of its own: a variant of a figure the dancer
knows, a lead that opens a choice in the middle of one, a styling. Names also differ by teacher.
A figure can therefore be **also called** other names, and carry **notes**: what was learned
about it, saved without a name ([#186](https://github.com/OliverHenrichs/dpm/issues/186)).

## What the user can do

### Also called

- The figure form has **Also called** under the name: other names for the figure, each typed and
  added with the keyboard's done key (or by leaving the field), each a chip that a tap removes.
  Up to 10, each up to 100 characters. A name the figure already has, or its own name, ignoring
  case, is not added. While a variant is picked the field is hidden, as other names belong to
  the figure.
- The details (List tab and Map) say "Also called: …" above the description.
- Not shown on the Map's boxes, in Reels or in sequences: there the figure keeps its one name.
- A subscriber's **suggestion** form doesn't offer it, and a suggestion never carries other names.

### Finding a figure by its words

- The List tab's and the Map's name filter is **Name or text** ("Search names and notes..."): it
  matches a figure's name, its other names and its notes' text, ignoring case.
- A row that matches only through another name says so on a line under it ("Also called
  Catapult"); one that matches only through a note shows the note's words around the match
  ("Note: …let the left hand go…"), from the newest note that matches. The line shows in compact
  mode too.

### Notes

- A note belongs to one figure: text and/or up to 10 videos, optionally where in the figure
  (_Entry_, _During_, _Exit_), the list's tags and the date it was added. A note with neither text
  nor a video is never kept. At most 50 per figure.
- The details (List tab and Map) have a **Notes** section after the videos. Without notes it
  explains what notes are for and offers _Add a note_; with notes its heading counts them, has
  _+ Note_, and lists them newest first: the first video's still, up to three lines of text, then
  where, when and how many videos.
- **Tapping a note** opens it ("On Slingshot"): its videos, its text, where, when and its tags,
  with _Edit_, _Delete_ (asks first) and _Close_.
- The **note form** has videos (as the figure form's), text (up to 2000 characters), where in the
  figure and tags. A new note starts with the figure's tags. _Save note_ waits until the note has
  text or a video, and says so. Editing keeps the date the note was added.
- A note's videos get the figure form's **video tools** in the note form: _Edit video_ (Shorten,
  Anonymize, Speech) on a video on the phone, its transcript, and _Put online_. The jobs find a
  note's video like any other, a finished one replaces it in the stored note and in an open form,
  and text from a transcript or a suggestion goes after the note's text.
- **Tags** on notes count as the figure's: the tag filter finds a figure by a note's tag, the tag
  pickers offer them, and the list settings count, rename and delete them on notes too (a note
  left with no tags loses the key).
- **Make it a modifier** (in a note's view): pick one of the list's attached modifiers, the
  figure's own first, or name a new one with a position (the note's, else _During_). A name an
  attached modifier already has, ignoring case, is that modifier. The note's videos go after the
  figure's variant's videos, and its text after the variant's own description (or becomes it);
  the variant is attached when the figure lacks it. The note goes. A modifier whose variant would
  pass 10 videos can't be picked. Universal modifiers aren't offered: their videos are every
  figure's, and their variants have no description of their own.
- **Make it a figure**: opens the new-figure form with the note's videos, its text as the
  description, its tags, the list's first type and this figure as its prerequisite. Saving adds
  the figure and removes the note in one save; cancelling keeps the note.
- **Deleting a figure** deletes its notes; the question says how many.
- A **read-only** list shows notes, without _Add_, _Edit_ or _Delete_, and hides the section
  when the figure has none.
- **Leads into (optional)** in the note form (phase 2 of #186): up to 5 options, each 1 to 10
  figures (any of which it can end in, each maybe as a variant) and a line; and **Carries on**,
  only when chosen. The note's row reads "During → Ride A, Ride B · One-Foot Spin · carries on";
  the open note lists the options, and tapping a figure there opens it. _+ Figure_ opens a
  picker (fuzzy search, picked ones on top, the note's own figure too); tapping a figure in an
  option shows its variant strip. Options are alternatives; who chooses goes in the line.
- **Ways in · n** in a figure's details, before _Notes_: one line per note leading into it
  ("From Slingshot · During"), opening that note on its figure. Absent when there is none.
- Deleting a figure takes it out of every note's options (its delete question counts the notes
  leading in), and a deleted variant leaves the plain figure. _Make it a modifier_ and _Make it a
  figure_ ask first when the note leads somewhere, since that is dropped.
- A sequence's **Often next** also offers the figures the last step's notes lead into, after
  those from other sequences ([sequences.md](sequences.md)), and the name filter reads the
  options' lines as it reads a note's text.
- Notes (with where they lead, export 3.16) and other names come along in **exports** (a note's videos as a figure's: files only in
  an export with videos, transcripts only when chosen; a note left with nothing is dropped) and
  in **published** lists (only links, no transcripts, and not when a note was added; a note whose
  only videos were on the phone keeps its text, or goes).

### Modifier groups

A **modifier group** (phase 3 of #186) is a family of universal modifiers, such as anchor
variants, with the principle they share written once. A figure is danced with at most one
variant of each group, beside its one attached variant.

- **+ → New group** in the Modifiers tab: a name, a position (_Entry_, _During_, _Exit_) that
  its variants all take, and a description. At most 20 per list. Each group is a card above the
  other modifiers: its name, "Group · Exit · universal", its description, its **variants** (the
  universal modifiers in it, as the tab's rows), _+ Variant_, and its **notes**. Sorting and the
  filter apply within each; a search also matches a group's name, description and notes.
- The modifier form gives a universal modifier **Group (optional)**: picking one sets its
  position to the group's and locks it. An attached modifier can't be in a group. _+ Variant_
  opens the form with the group set.
- A group's **notes** are as a figure's, without _Where in the figure_ or _Leads into_. _Make it
  a modifier_ on one asks for a name and makes a new universal modifier in the group, with the
  note's videos and its text as description; the note goes.
- **Editing a group** moves its variants to its new position. **Deleting a group** asks first:
  its variants stay as universal modifiers outside a group, its notes are deleted.
- A **sequence step** picks at most one variant per group, in a row per group under its variant
  strip ("Anchor · pick one", _None_), and reads "with Inside Turn · Anchor: …"; the variant
  strip leaves grouped modifiers out. A pick changes no counts ([sequences.md](sequences.md)).
- In a figure's details and form, a group's variants follow the other universal modifiers under
  its name ("Anchor:"). Reels and the Map treat them as universal modifiers.
- Moving a modifier into a group makes a step's variant of it that group's pick (unless the step
  already has one there); taking it out, or deleting the group, makes a pick the step's variant
  when that is free. Deleting a modifier removes its picks.
- Groups, their notes and picks come along in exports (3.17) and published lists, cleaned as
  figure notes are. A read-only list shows them without editing.

## Rules that must always hold

| Rule                                                                                      | Guarded by                                                                  |
| ----------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Other names are trimmed, each once ignoring case, never the figure's own, at most 10      | `__tests__/unit/figureNotes.test.ts`, `EditPatternForm.test.tsx`            |
| A figure without other names or notes has neither key                                     | `__tests__/unit/ExportImportRoundTrip.test.ts`, `EditPatternForm.test.tsx`  |
| A stored note has text or a video; import repairs ids, text, position and limits          | `__tests__/unit/ExportImportRoundTrip.test.ts`, `figureNotes.test.ts`       |
| Notes, their transcripts and other names round-trip through export and import             | `__tests__/unit/ExportImportRoundTrip.test.ts`                              |
| A published or followed list keeps only web videos on notes, and no note dates            | `__tests__/unit/publishedContent.test.ts`, `validateSharedList.test.ts`     |
| A suggestion never carries notes or other names, and accepting one keeps the figure's     | `__tests__/unit/suggestions.test.ts`, `figureEdits.test.ts`                 |
| The name filter matches name, other names and note text, and the row says which           | `__tests__/components/patternFilterAndSort.test.ts`, `PatternList.test.tsx` |
| A saved note is cleaned, keeps its date when edited, and goes with its last key           | `__tests__/components/usePatternCrud.test.ts`, `figureNotes.test.ts`        |
| A note's tags count for its figure, and tag edits reach them                              | `patternFilterAndSort.test.ts`, `tagEdits.test.ts`, `figureNotes.test.ts`   |
| _Make it a modifier_ keeps a variant at 10 videos at most, and the note goes only with it | `__tests__/unit/convertNote.test.ts`, `usePatternCrud.test.ts`              |
| _Make it a figure_ removes the note only when the new figure is saved                     | `usePatternCrud.test.ts`, `__tests__/components/FigureNotes.test.tsx`       |
| A finished video job replaces a note's video, in storage and in an open note form         | `__tests__/unit/replaceVideo.test.ts`, `NoteVideoTools.test.tsx`            |
| A read-only list shows notes without changing them                                        | `__tests__/components/FigureNotes.test.tsx`                                 |
| An option has 1 to 10 figures, all in the list; a note at most 5 options                  | `__tests__/unit/noteLeads.test.ts`, `usePatternCrud.test.ts`                |
| Deleting a figure drops it from every option; a deleted variant leaves the plain figure   | `__tests__/unit/noteLeads.test.ts`, `usePatternCrud.test.ts`                |
| Options round-trip, and a damaged file or followed list can't leave a dangling id         | `__tests__/unit/noteLeads.test.ts`, `ExportImportRoundTrip.test.ts`         |
| Ways in lists every note leading into the figure, and nothing else                        | `__tests__/components/NoteLeadsUI.test.tsx`                                 |
| Often next: sequences first, then notes' targets, at most five, each once                 | `__tests__/unit/noteLeads.test.ts`, `NoteLeadsUI.test.tsx`                  |
| Converting a note that leads somewhere asks first                                         | `__tests__/components/NoteLeadsUI.test.tsx`                                 |
| A grouped modifier is universal and has its group's position                              | `__tests__/unit/modifierGroups.test.ts`, `usePatternCrud.test.ts`           |
| A step has at most one pick per group, and its variant is never a grouped modifier        | `__tests__/unit/modifierGroups.test.ts`, `sequences.test.tsx`               |
| Group changes move a choice between variant and pick rather than drop it where it fits    | `__tests__/components/usePatternCrud.test.ts`                               |
| Groups, their notes and picks round-trip; a damaged file can't leave a dangling id        | `__tests__/unit/ExportImportRoundTrip.test.ts`, `modifierGroups.test.ts`    |
| A read-only list shows groups and their notes without changing them                       | `__tests__/components/modifierGroupsTab.test.tsx`                           |

## Not built yet

The last phase of #186: connections on the Map. Counts or rhythm on group variants, attached
modifiers in groups, picks on notes or on _Leads into_ targets, and groups across lists are left
out. Leads from a figure without a note, and counts or rhythm on a lead, are left out. Left out on purpose: notes that belong to no figure, subscribers
suggesting notes, notes in Reels, a note badge on the Map's boxes, and universal modifiers as a
target of _Make it a modifier_.

## Code

`src/pattern/notes/` (`notes.ts`: limits, cleaning, matching; `AlsoCalledInput.tsx`; `FigureNotes.tsx`, the details' section; `NoteForm.tsx`; `convertNote.ts` and `NoteToModifier.tsx`, _Make it a modifier_ and _Make it a figure_; `useNoteVideoTools.tsx`; `leads.ts`, `NoteLeadsInput.tsx`, `LeadPicker.tsx` and `WaysIn.tsx`, where a note leads), notes' videos in `replaceVideoInPattern` and `applyRefReplacements`, `saveNote`, `deleteNote`, `noteToModifier` and `noteToFigure` in `usePatternCrud`; groups in `src/pattern/list/modifierGroups.ts`, `ModifierGroupCard.tsx`, `ModifierGroupForm.tsx` and `src/pattern/notes/GroupNotes.tsx`, with `saveModifierGroup`, `deleteModifierGroup`, `saveGroupNote`, `deleteGroupNote` and `groupNoteToModifier`; the
importer's repairs in `src/pattern/data/validation/normalizeList.ts`.

## Decisions

- [0014](../decisions/0014-nameless-learning-is-a-note-on-a-figure.md) What has no name yet is a
  note on a figure
