# Sequences

A sequence is a named, ordered run of a list's figures that someone wants to keep and practise as
a whole: a Standard or Latin routine, a West Coast Swing Rallye routine, a combination learned in
a workshop ([#136](https://github.com/OliverHenrichs/dpm/issues/136)). It lives on its list, so
it travels with export and publishing.

## What the user can do

- The List tab's segments are **Figures · Modifiers · Sequences**, each with a count.
- The **overview** has one row per sequence: name, number of steps and total counts, and a
  video badge when it has a video. Its toolbar sorts and filters them like the figures
  ([the List tab](list-tab.md)). **+** adds one. With none yet, it says what a sequence is: "Figures in the order you dance them: a
  routine, a Rallye, a workshop combination."
- **Opening** a sequence shows its name, totals, description and its steps as a numbered list:
  each with the figure's name and type colour, the variant and the counts, and the step's detail.
  **Edit** opens the form in the same sheet; Cancel goes back to the sequence. A new sequence
  opens straight in the form, and Cancel then keeps nothing.
- The form has a **name** (required: Save says so), an optional **description** and the steps.
  Save and Cancel stay pinned below while it scrolls.
- **Add step** opens a picker: a _Free step_ first, then the list's figures grouped by type in
  its colour, by name within a type, with a fuzzy search. Picking one adds it at the end.
  **Often next** comes first, while nothing is searched: the figures that came right after the
  last figure step in the list's other sequences (free steps in between don't count), most often
  first; then the figures that figure's notes lead into, marked "from a note"
  ([figure-notes.md](figure-notes.md)); at most five in all. The Map's links are prerequisites,
  not "can follow", so they suggest nothing here.
- A **figure step** can be danced as a **variant**: a modifier attached to that figure or a
  universal one, picked from the same pill strip as in the figure's details. A figure with
  variants opens its strip under the new step. No pill picked means the plain figure. The step
  shows the variant's counts: its own where it has them, else the figure's. Changing a figure's
  (or variant's) counts changes every sequence's totals.
- Beside its variant, a figure step can **pick** one variant of each modifier group
  ([figure-notes.md](figure-notes.md)): a row per group under the variant strip ("Anchor · pick
  one", its variants, _None_), and the strip leaves grouped modifiers out. The step reads "with
  Inside Turn · Anchor: …" in the list and the player. A pick changes no counts.
- A **free step** is text with optional counts, for what isn't a figure on the list ("pose",
  "4 counts improvised", "wait for the vocal"). Save waits for its text.
- Tapping a step opens its variant strip (or free text and counts) and its **detail** (stored as
  `note`; called _Detail_ on screen since 2026-12 so it isn't read as a figure's notes); folded, the
  detail shows under the step. Each step has a **grip** to drag it into a new order (screen readers
  move it one place with _Move up_ / _Move down_), **duplicate** (also a long press: routines
  repeat figures) and **remove**.
- The **totals** are steps and counts. For a salsa or bachata list they also show the length in
  eights ("32 counts · 4 × 8"), only when every step with counts fills whole eights.
- **Deleting a figure** a sequence uses asks first and names those sequences; confirming turns
  its steps into free steps with the figure's name (and variant), counts and detail, so each
  sequence keeps its shape. **Deleting a modifier** turns the steps danced with it into the
  plain figure.
- Each row on the overview edits or deletes its sequence; deleting asks first and leaves the
  figures on the list.
- At most **50 sequences** per list and **200 steps** per sequence; + and Add step say so at the
  limit.
- **Read-only lists** (followed, read-only imports) show their sequences, without +, Edit or
  delete. Their videos play, seek and loop the same; nothing can be marked.
- Sequences come along in every **export** (also read-only ones) and in the **published** list.
  Their video follows a figure's rules: a video file only in an export with videos, its
  transcript only when chosen on the export sheet, only links in a published list. Where the
  video stays behind, the marks do too.

### On the Map and in a figure's details

- **Show sequence** in the Map's filter sheet picks one of the list's sequences (or _None_) and
  lays it over either view: its figures stay bright, each with a pill of its step numbers
  ("2", "1 · 4", more than three end in "…"), the other figures and the prerequisite edges dim,
  and dashed arrows run from each figure to the next in dancing order. Numbers count free steps,
  as in the list, so a free step shows as a gap; a figure danced twice in a row gets both
  numbers and no arrow, and a pair danced twice the same way one arrow.
- It lays over what the filter leaves: an arrow runs on past a hidden figure to the next one
  shown, and the line above the Map says so ("Sequence: Rallye 2026 · 2 of 3 figures shown").
  Tapping that line opens the sequence; its × hides it. It isn't kept when leaving the list.
- A figure's **details** (on the List tab and on the Map) name the sequences it is in: "In:
  Rallye 2026, Workshop combo", each opening that sequence. A figure in none shows nothing. On
  the Map the details step aside while the sequence is open and come back when it closes.
- Read-only lists show sequences on the Map and in the details the same.

### Video

- A sequence has **one video**, added in the form from the same sheet as a figure's (from the
  library, or a link, with its start time and its warning for a link DPM can't play), and
  removed with its bin. With a video, it sits above the steps, in the form and when opened.
  Removing it and saving drops the marks.
- **Mark steps** (in the form) plays the video from the beginning, and a big **Mark** button
  names the next unmarked step ("Mark 3. Sugar Push"). Each tap stores where the video is as
  that step's start and moves to the next. **Back** takes the last mark off, **Done** stops. With
  some steps marked already it goes on with the unmarked ones, from the last mark before them;
  with all marked, it marks them all again.
- Each step's row in the form shows its start as m:ss with tenths ("1:02.5") or _Not marked_.
  Its **clock** marks it alone where the video is (pause where it starts, tap); **−** and **+**
  nudge it by half a second; tapping its time plays from there. A duplicated step is unmarked.
- **Opened**, each marked step shows its start, and tapping it plays from there. While the
  video plays, the step playing (the latest start passed) is highlighted and kept in view,
  unless the user scrolled a moment ago. **Loop step** repeats the step playing (or the one
  tapped next) from its start to the next later start, or to the end.
- Files, direct links, Dropbox and YouTube can be marked. **Vimeo** videos play, but the steps
  can't be marked or seek, and the sheet says so where Mark steps (or Loop step) would be. So
  does YouTube on the web version.
- **The figures' video tools**, under the video in the form (Android), in one row of buttons:
  **Edit video** (Shorten, Anonymize, Speech), **Transcript** (read, corrected, transcribed
  again, copied into the description), and **Put online** for a video on the phone. An online
  video's Edit video is greyed out, and a hint under it says only videos on the phone can be
  edited. The video, Mark steps and these tools sit in one card above the form's fields, the
  video centred across its width. Opened, a transcribed video has **Show transcript**,
  read-only. Jobs run in the background and report in the form and the jobs banner, whose line
  opens the sequence.
- **A cut moves the marks.** Replacing the video with its shortened or anonymized cut moves each
  mark inside the kept part back by the cut's start, and drops the marks outside it (that moment
  is gone). The review offers no _Keep both_: a sequence holds one video. A transcript or a link
  leaves the marks as they are.

## Rules that must always hold

| Rule                                                                        | Guarded by                                                          |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| A step's counts are its variant's own or its figure's, live                 | `__tests__/unit/sequences.test.ts`, `sequences.test.tsx`            |
| Deleting a figure leaves free steps with its name in its place, never a gap | `__tests__/components/usePatternCrud.test.ts`, `sequences.test.tsx` |
| A step's variant is one its figure has, or none                             | `__tests__/unit/sequences.test.ts`, `ExportImportRoundTrip.test.ts` |
| A step has at most one pick per group, and picks change no counts           | `__tests__/unit/modifierGroups.test.ts`, `sequences.test.tsx`       |
| Import and shared lists drop a step whose figure is missing, and say so     | `__tests__/unit/ExportImportRoundTrip.test.ts`, `sequences.test.ts` |
| At most 50 sequences and 200 steps, on save and on import                   | `__tests__/components/usePatternCrud.test.ts`, `sequences.test.ts`  |
| A list without sequences has no `sequences` key                             | `__tests__/unit/sequences.test.ts`, `usePatternCrud.test.ts`        |
| Sequence changes are refused on a read-only list                            | `__tests__/components/usePatternCrud.test.ts`, `sequences.test.tsx` |
| A published list with sequences is accepted by the security rules           | `__tests__/rules/firestore.rules.test.ts`                           |
| A step's mark exists only with its sequence's video, and goes with it       | `__tests__/unit/sequences.test.ts`, `sequenceVideo.test.tsx`        |
| A sequence video travels as a figure's: files, transcripts, publishing      | `ExportImportRoundTrip.test.ts`, `publishedContent.test.ts`         |
| A shared list keeps only a web link as a sequence's video                   | `__tests__/unit/validateSharedList.test.ts`                         |
| Marking, nudging, seeking and looping act on the video's time               | `__tests__/components/sequenceVideo.test.tsx`                       |
| A cut replaces a sequence's video with its marks moved, in storage and form | `replaceVideo.test.ts`, `sequenceVideoTools.test.tsx`               |
| A published list with a sequence video and marks is accepted by the rules   | `__tests__/rules/firestore.rules.test.ts`                           |
| On the Map a sequence's steps keep their list numbers, arrows skip the rest | `__tests__/unit/sequenceOverlay.test.ts`, `sequencesOnMap.test.tsx` |
| _Often next_: other sequences, then notes' leads, never the figure itself   | `__tests__/unit/sequences.test.ts`, `sequencesOnMap.test.tsx`       |

## Not built yet

- Vimeo videos (and YouTube on the web version) can't be marked: their players don't tell DPM
  the time. Following along, marking and seeking need a device check per player.
- While a figure is dragged in the network view, its sequence arrows and pill wait for the
  drop. Arrows are single curves: one between figures in one column or row bends out past its
  side, but a diagonal one may still cross a box on its way.
- _Often next_ suggests figures, not variants.
- The size limits are kept by the app; the security rules do not enforce them.
- Subscribers cannot suggest sequences, and a sequence cannot span several lists.
- Moving a step by drag does not scroll the form at its edges yet.

## Code

`src/pattern/sequences/AGENTS.md`, `src/pattern/list/AGENTS.md` (`usePatternCrud`),
`src/pattern/data/AGENTS.md` (export format 3.14, import repairs), `src/pattern/graph/AGENTS.md`
(the Map's sequence layer).

## Decisions

No decision record yet. Designed with Oliver on 2026-10-31
([design doc](https://claude.ai/artifact/1VuucTXjpKdtnR3Rgiffcg)), who decided:

- The name on screen is "Sequences"; German uses "Folgen".
- Free steps, as proposed.
- One video per sequence.
- Bars next to counts for 8-count dances ("4 × 8").
- The Map highlight comes last (phase 3), after the List side works.

Left out of the first version: suggestions on sequences from subscribers, sequences spanning
several lists, music sync by beat detection, and sequences in Reels.
