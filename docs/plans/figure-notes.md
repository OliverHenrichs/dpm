# Figure notes (phase 1 of #186)

Issue [#186](https://github.com/OliverHenrichs/dpm/issues/186). Design with mockups, all
questions answered by Oliver on 2026-12-27:
[Figures without names](https://claude.ai/artifact/Ptk9h7B8Yd32fVtouU98Ju). Why:
[0014](../decisions/0014-nameless-learning-is-a-note-on-a-figure.md).

What a dancer learns in later courses often has no name: a variant of a figure they know, a lead
that opens a choice in the middle of one, a styling. Phase 1 lets them save it on the figure it
belongs to, as a **note**, without naming it, and find it again by its words, its course or its
figure. Phases 2 to 4 (leads into, modifier groups, connections on the Map) build on the note and
get their own plans.

## What the user can do

### Notes

- A figure's details get a **Notes** section, after the videos. On a figure without notes it is a
  hint ("Something you learned about this figure, with or without a name.") and **+ Add a note**.
  With notes it shows how many, newest first, each with its first clip as a thumbnail, its text
  (three lines, then folded), where in the figure, its date and its tags.
- The note form (a sheet, Save and Cancel pinned below):
  - **Videos**: up to 10, from the same sheet as a figure's (gallery, camera, link with a start
    time).
  - **Text**: one field, up to 2,000 characters, not focused on its own.
  - **Where in the figure**: _Entry_, _During_ or _Exit_, the modifiers' positions; optional
    (tapping the chosen one again clears it).
  - **Tags**: the list's tags, picked as on a figure, with _Create "…"_. A new note starts with
    the figure's tags, which the user can remove.
  - Save needs a video or text; with neither it stays grey. There is no name field.
- The date added is kept and shown ("14 Dec"). Editing a note doesn't change it.
- Tapping a note opens it: its videos (playing as a figure's do), the whole text, position, tags,
  and **Edit**, **Delete** (asks first) and the menu below.
- **Make it a modifier**: asks for a modifier name (and position, prefilled from the note's),
  creates an attached modifier on this figure, and moves the note's videos to that variant (at most 10) and its text to the variant's description. The note goes. Picking an existing attached or
  universal modifier instead of a new name is offered first.
- **Make it a figure**: opens the new-figure form with the note's videos, its text as the
  description, its tags, the list's first type, and this figure as its prerequisite. The note goes
  when the new figure is saved, and stays if the form is cancelled.
- **Deleting a figure** deletes its notes; the question says how many ("and its 2 notes").
- At most **50 notes** per figure; + says so at the limit.
- **Read-only lists** show notes, without + Add, Edit, Delete or the menu.

### Also called

- A figure gets **Also called**: other names for it, up to 10, each up to 100 characters, picked
  like tags (chips, a field to add one). In the form under the name; in the details under the
  heading ("Also called: …"). Not unique across the list, and never the figure's own name
  (ignoring case).
- Not shown on the Map, in Reels or in sequences: there the figure keeps its one name.

### Finding a note

- The List tab's **name filter** becomes **Name or text**: it matches a figure's name, its also
  called names and its notes' text (ignoring case, as today). The filter chip and the sheet say
  _Name or text_.
- A row that matches only through a note shows one line under it: "Note: …" with the matching
  words marked. A row that matches through an also called name shows "Also called …".
- The **tag filter** also matches a figure whose notes carry the tag; the row's line says which
  note.
- The Map uses the same filter, so it finds them too.

### Tags

- Tag counts in the list settings count figures and notes ("Intermediate 2 · 5 figures,
  3 notes"). Renaming, merging and deleting a tag apply to notes in the same Save.

### Sequences

- A step's **Note** is called **Detail** on screen, in all nine languages (De _Detail_), so it
  isn't mistaken for a figure's notes. The stored key stays `note`; nothing migrates.

### Sharing, export, suggestions

- Notes and also called names come along in **exports** (videos as a figure's: files only in an
  export with videos, transcripts only when chosen) and in **published** lists (only links;
  notes whose only videos were on the phone keep their text).
- Older apps reading a newer export or published list drop notes and also called names without an
  error (the importer builds figures field by field).
- **Suggestions** carry neither: the suggest form leaves them out (the rules' `hasOnly` would
  refuse them), and accepting a suggested change keeps the figure's notes and also called names.
  Suggesting notes is for later.
- Reels show no notes.

### Video tools

- A note's video on the phone gets the figures' **Edit video** (Shorten, Anonymize, Speech) and
  **Transcript**, if the job queue can address a note's video the way it addresses a variant's.
  If that turns out to be more than a small change, notes ship with play-only videos and the
  tools follow in their own PR.

## Data

```ts
interface IPattern {
  // …as today
  /** Other names for the figure, searchable. Absent rather than empty. At most 10. */
  alsoCalled?: string[];
  /** What was learned about this figure, newest last. Absent rather than empty. At most 50. */
  notes?: IFigureNote[];
}

interface IFigureNote {
  id: string; // UUID
  /** Up to 2,000 characters. Absent rather than empty; a note has text or a video. */
  text?: string;
  videoRefs: IVideoReference[]; // at most 10
  /** Where in the figure, as a modifier's position. Absent = not said. */
  position?: ModifierPosition;
  tags?: string[];
  createdAt: number;
}
```

- Export format **3.15.0**. `normalizeList` keeps a note only with text or a video, drops empty
  `alsoCalled` entries and the figure's own name, and caps both lists.
- The published document's rules don't check inside figures, so **no rules deploy** is needed.
  The suggestion rules stay as they are.

## Rules that must hold (each with a test)

- A saved note has text or a video.
- Deleting a figure deletes its notes; deleting a tag removes it from notes too.
- Renaming or merging a tag leaves it on a note once, in the note's order.
- _Make it a modifier_ never leaves a variant with more than 10 videos; the note goes only once the
  variant is saved.
- _Make it a figure_ removes the note only when the new figure is saved.
- Notes, their transcripts and also called names round-trip through export and import, and a
  published list keeps only web videos on notes.
- A suggestion never carries notes or also called names, and accepting one keeps them.
- Every note change is refused on a read-only list.
- The name filter matches name, also called names and note text; the tag filter matches notes'
  tags.

## Order of work (one PR each)

1. Data model, normalizing, export 3.15.0, sharing, suggestions; Also called in the form, details
   and filter. Sequence step _Note_ → _Detail_. **Built** (spec: `docs/product/figure-notes.md`).
   The filter already reads notes' text and shows the "Note: …" line. Published notes carry no
   date, as published figures don't.
2. Notes: section, form, details, tags, filter lines, delete. **Built**.
3. _Make it a modifier_ and _Make it a figure_. **Built**. Universal modifiers aren't offered
   (their videos are every figure's).
4. Video tools on a note's videos (if not already in 2).

Each PR updates `docs/product/lists-and-figures.md` (and `list-tab.md`, `sequences.md`,
`sharing.md` where they change) and the glossary (_note_, _also called_, _detail_). The last one
deletes this plan. DPM (Dev) needs no rebuild: no native code changes.

## Left out of phase 1

Leads into and _Ways in_ (phase 2), modifier groups (phase 3, no rhythm on their variants for
now), connections on the Map (phase 4), notes that belong to no figure, subscribers suggesting
notes, notes in Reels, and a note badge on the Map's boxes.
