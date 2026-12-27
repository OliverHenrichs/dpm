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
  nor a video is never kept. At most 50 per figure. Deleting a figure deletes its notes.
- Notes and other names come along in **exports** (a note's videos as a figure's: files only in
  an export with videos, transcripts only when chosen; a note left with nothing is dropped) and
  in **published** lists (only links, no transcripts, and not when a note was added; a note whose
  only videos were on the phone keeps its text, or goes).

## Rules that must always hold

| Rule                                                                                  | Guarded by                                                                  |
| ------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Other names are trimmed, each once ignoring case, never the figure's own, at most 10  | `__tests__/unit/figureNotes.test.ts`, `EditPatternForm.test.tsx`            |
| A figure without other names or notes has neither key                                 | `__tests__/unit/ExportImportRoundTrip.test.ts`, `EditPatternForm.test.tsx`  |
| A stored note has text or a video; import repairs ids, text, position and limits      | `__tests__/unit/ExportImportRoundTrip.test.ts`, `figureNotes.test.ts`       |
| Notes, their transcripts and other names round-trip through export and import         | `__tests__/unit/ExportImportRoundTrip.test.ts`                              |
| A published or followed list keeps only web videos on notes, and no note dates        | `__tests__/unit/publishedContent.test.ts`, `validateSharedList.test.ts`     |
| A suggestion never carries notes or other names, and accepting one keeps the figure's | `__tests__/unit/suggestions.test.ts`, `figureEdits.test.ts`                 |
| The name filter matches name, other names and note text, and the row says which       | `__tests__/components/patternFilterAndSort.test.ts`, `PatternList.test.tsx` |

## Not built yet

Planned in [`docs/plans/figure-notes.md`](../plans/figure-notes.md): adding, opening, editing and
deleting notes (the details' _Notes_ section and the note form), tags on notes in the tag filter
and the list settings, _Make it a modifier_ and _Make it a figure_, and the video tools on a
note's videos. Until then notes only arrive through an import. Later phases of #186: _Leads
into_, modifier groups, connections on the Map.

## Code

`src/pattern/notes/` (`notes.ts`: limits, cleaning, matching; `AlsoCalledInput.tsx`), the
importer's repairs in `src/pattern/data/validation/normalizeList.ts`.

## Decisions

- [0014](../decisions/0014-nameless-learning-is-a-note-on-a-figure.md) What has no name yet is a
  note on a figure
