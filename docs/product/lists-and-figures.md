# Lists and figures

A list is one dancer's or one course's collection of figures. Each figure names the figures it
builds on, and carries its counts, rhythm, level, tags, videos and modifiers. Everything here
works offline and stays on the phone unless the user shares it.

## What the user can do

### Lists

- The **Lists** screen (the drawer's first entry, and the home button) shows every list on the
  phone. The drawer lists them too, so the user can switch lists from anywhere.
- With no lists yet, the screen offers **Explore an example** and **Start my own list**. The
  example is a West Coast Swing list of eight figures from two beginner courses and a festival,
  with prerequisites, modifiers and tags. It opens on the Map. It has no videos.
- **Creating a list** starts from a template or from _Blank_. Templates: West Coast Swing, Salsa,
  Bachata, Brazilian Zouk, Argentine Tango, Lindy Hop, Standard and Latin. A template brings its
  figure types, a few starter figures (the user can untick any) and the dance. The West Coast
  Swing template also brings six modifiers: with Inside Turn, with Outside Turn, with Free Spin,
  with Duck, Hesitation and with Hand Change.
- **Standard and Latin** are one template each, as dance schools teach them, with one type per
  dance (Waltz, Tango, Viennese Waltz, Slow Foxtrot, Quickstep; Samba, Cha Cha Cha, Rumba, Paso
  Doble, Jive). Their starter figures are ISTD Bronze figures with the syllabus's own timing:
  slows and quicks for Tango, Slow Foxtrot and Quickstep. Cha Cha Cha and Rumba figures have no
  rhythm, since they start on 2. The same figure name can appear under two dances (a Natural Turn
  in Waltz and Viennese Waltz); the type tells them apart.
- The name field is not focused on its own, so the keyboard doesn't hide the setup.
- A list's **dance** picks the basic rhythms the form suggests and the dance terms transcription
  listens for. It can be _None_.
- **Editing a list** (from the Lists screen or the List tab) changes its name, dance, types,
  levels and tags. Dance, Figure Types, Levels, Tags and Starting Figures fold: open for a new
  list, closed with a one-line summary when editing one (a folded section with a problem shows
  the problem). Save and Cancel stay pinned below. Each type in use says how many figures use
  it. Removing a type in use asks which type its figures move to. The only type cannot be
  removed while figures use it.
- A list has its own **levels**, easiest first, up to 12. A new list has Beginner, Intermediate
  and Advanced. The presets _Beginner / Intermediate / Advanced_, _Numbers_ (1, 2, 3 …) and _Own
  names_ rename the levels in place by position, so figures keep their step. Levels can be
  renamed (non-empty, unique ignoring case), moved up or down, added and removed. Removing a level
  in use asks where its figures go: another level or _No level_. The last level cannot go. An
  untouched list keeps the built-in names in the app's language.
- A list's **tags** are listed in its settings (editing only), by name, each with how many
  figures carry it (a note's tags count for its figure); folded, the section says how many tags there are. Tags are one tag whatever
  their case ("Basic" and "basic"). A tag can be **renamed**; renaming it to another tag's name
  asks first, then **merges** the two, and a figure that had both keeps the tag once. Changing
  only the case renames without asking. **Deleting** a tag asks first, naming how many figures
  lose it. Like moving types and levels, nothing changes on the figures until Save, and each
  figure keeps its tags in their order. The filter sheet's Tags section on the List tab has a
  _Manage_ link that opens the list settings on the Tags section. A read-only list has neither.
- A type's **colour** comes from a fixed palette, picked in the list settings or from the Map's
  legend.
- **Deleting a list** asks first. A read-only list cannot be edited or deleted, only unsubscribed
  (see [sharing](sharing.md)).
- The list that was open stays open after a restart.

### Figures (the List tab)

- The List tab's toolbars, the followers' band and sorting are in [list-tab.md](list-tab.md).
- **+** offers _New figure_, _From a video_ (picked from the gallery) and _Record a video_ (the
  system camera). A video seeds the new figure, and after saving the app offers to edit the video
  ([video tools](video-tools.md)).
- A figure has a **name** (required: Save stays grey until there is one), other names it is
  **also called** and **notes** ([figure-notes.md](figure-notes.md)), a **type**, optional
  **level** (one of the list's levels; tapping the chosen level again clears it),
  **counts**, an optional **rhythm**, a **description**, **tags**, **prerequisites**, up to 10
  **videos** and **modifiers**.
- The form can add a **new type** from its type picker.
- **Tags and prerequisites** are picked the same way: what the figure has comes first, then the
  rest by how often the list uses them, with a fuzzy search. A typed tag nobody has yet is offered
  as _Create "…"_. Figures that would close a prerequisite loop are greyed out and cannot be
  picked.
- Save and Cancel stay pinned below the form while it scrolls.
- **Videos** are local files (copied into the app's storage, so the system cannot clear them) or
  links with an optional start time. A YouTube link can also have an end time, so it plays only
  one figure inside a long class video ([#145](https://github.com/OliverHenrichs/dpm/issues/145)).
  The end must come after the start. Thumbnails show in the form and in the details.
- A row shows the figure's type, level and number of videos. Tapping it expands the details:
  description, videos, notes, prerequisites, what it builds into, tags and modifiers.
- **Compact list** (a setting) puts each figure on one line, its type a coloured dot. Modifiers,
  sequences and the _Lists_ screen go to one line too: a modifier's badges and a sequence's
  totals sit beside the name.
- **Deleting a figure** asks first (saying how many notes go with it) and removes it from every other figure's prerequisites. If
  sequences use it, the question names them, and its steps there become free steps.
- The List tab's other segments are **Modifiers** (below) and **Sequences**, named runs of the
  list's figures in dancing order ([sequences](sequences.md)).

### Rhythm and counts

- A rhythm is written the way dancers count: `1 2 3&4 5&6`. After any beat, `&` (the half) and
  `a` (the late offbeat) may follow before the next beat, `&` first and each once: `3&4` is a
  triple, `3a4` a swung triple, `3&a4` a quick step on both, `3&4&5` a rolling count. Only the
  last step may end on one (`1 2 3&`); elsewhere it joins the next beat (`3&4`, not `3& 4`).
  Any single beat or subdivision in parentheses is held, with no weight change: `(4)`, `3(&)4`,
  `3&(4)`. Counts are the whole beats: `1 2 3&` is 3. There is no `e`. A rhythm may start on a
  pickup before beat 1 (`&a1 2`), which adds no count.
- A rhythm can also be written in **slows and quicks**: `S Q Q`, `S S Q Q S`. The app tells the
  two apart from what is typed; there is no setting. Counts are in quicks (S = 2, Q = 1), so
  `S Q Q` is 4 counts. Lower case is accepted and saved in capitals. Numbers and S/Q in one
  rhythm, and `&` or `a` between slows and quicks, are explained and not saved.
- **A rhythm always matches its counts.** Typing a valid rhythm sets the counts. Changing the
  counts drops a rhythm that no longer fits. Text that isn't a rhythm yet is explained and not
  saved.
- While the rhythm is empty, the form offers the dance's basic rhythms for those counts. Bubbles
  add one element at a time, so a rhythm can be built without the keyboard: the next beat (+1 on
  an empty field, then +5 after 4), and + & and + a where they may follow (on an empty field too,
  for a pickup). The pause toggle, a pause sign pinned to the right of the bubbles, adds the next
  element tapped held, then turns itself off. _Undo_, a backspace sign pinned beside it, takes off exactly the last element
  (`3&a4` → `3&a` → `3&` → `3`). While the field is empty there are also S and Q bubbles, which
  start a rhythm in slows and quicks; after an S or Q only S and Q are offered, after a number
  only numbers. There are no S/Q basic rhythms. The rhythm section is folded by default.

### Modifiers

- A modifier changes how a figure is danced ("with inside turn", "hesitation"). It belongs to the
  list. Its position is _Entry_, _During_ or _Exit_, and it has an optional one-sentence
  description.
- A **universal** modifier applies to every figure and carries its own videos, managed in the
  Modifiers tab.
- A **non-universal** modifier is attached to single figures. Each attachment is a _variant_ with
  its own videos of that figure danced with that modifier.
- A variant of an attached modifier can have its **own counts, rhythm, level and description**
  (a whip with a Telemark may be danced to another rhythm than the plain whip). In the figure
  form, picking the variant in the variant strip switches those fields to it. Each shows the
  figure's value until it is changed; a changed field is marked _Own value_ with a _Reset_ that
  brings back the figure's. Counts and rhythm are one: they follow the same matching rule as the
  figure's, and a reset of either brings back both. A field changed back to the figure's value
  follows the figure again. Picking _Base_ edits the figure.
- Name, type, prerequisites and tags are the same for every variant: while a variant is picked
  they show the figure's, read-only, marked _Same for every variant_. Universal modifiers have
  no values of their own, and picking one leaves the form on the figure. A figure with more than
  one timing (such as a Slingshot) keeps each timing as a variant.
- In the details, picking a variant shows its videos, and its counts, rhythm, level and
  description: its own where it has them, else the figure's. A modifier's own details
  list every figure it's attached to. Deleting a modifier detaches it everywhere.
- A variation of a figure is a modifier on it, not a new figure.

## Rules that must always hold

| Rule                                                                      | Guarded by                                                                    |
| ------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Figure ids are never reused, even after a delete                          | `__tests__/unit/patternIds.test.ts`, `usePatternCrud.test.ts`                 |
| Deleting a figure leaves no dangling prerequisite anywhere                | `__tests__/unit/PrerequisiteIntegrity.test.ts`, `PatternListManager.test.tsx` |
| Prerequisites can never form a loop through the editor                    | `__tests__/components/EditPatternForm.test.tsx`                               |
| A stored rhythm always matches its counts                                 | `__tests__/unit/rhythm.test.ts`                                               |
| Every rhythm has one spelling; old ones keep theirs and their counts      | `__tests__/unit/rhythm.test.ts`                                               |
| Import and shared lists read `&`, `a` and holds                           | `__tests__/unit/validateExportData.test.ts`, `validateSharedList.test.ts`     |
| Suggestions and variants read `&`, `a` and holds                          | `__tests__/unit/suggestions.test.ts`, `variantOverrides.test.ts`              |
| Pause applies to one tap; Undo takes off exactly one element              | `__tests__/components/EditPatternForm.test.tsx`, `VariantOverrides.test.tsx`  |
| A variant keeps only the values that differ from its figure's             | `__tests__/unit/variantOverrides.test.ts`, `VariantOverrides.test.tsx`        |
| A variant's rhythm matches its own counts; no counts means the figure's   | `__tests__/unit/variantOverrides.test.ts`, `VariantOverrides.test.tsx`        |
| Import and suggestions keep a variant's values only when they are valid   | `__tests__/unit/ExportImportRoundTrip.test.ts`, `suggestions.test.ts`         |
| S/Q counts in quicks, never mixes with numbers, takes no `&`              | `__tests__/unit/rhythm.test.ts`, `VariantOverrides.test.tsx`                  |
| A link's end time comes after its start; import drops one that doesn't    | `__tests__/unit/videoClip.test.ts`, `validateExportData.test.ts`              |
| Every mutation is refused on a read-only list                             | `__tests__/components/usePatternCrud.test.ts`                                 |
| A refused save keeps the form as the user left it                         | `__tests__/components/PatternListManager.test.tsx`                            |
| Removing a type moves its figures first                                   | `__tests__/unit/typeMoves.test.ts`                                            |
| Removing a level moves its figures first, to a level or to none           | `__tests__/unit/typeMoves.test.ts`, `PatternListTemplateModal.test.tsx`       |
| A list has at most 12 levels, with non-empty unique names                 | `__tests__/unit/patternLevels.test.ts`                                        |
| A renamed or merged tag is on a figure once, in the figure's order        | `__tests__/unit/tagEdits.test.ts`                                             |
| Renaming onto another tag (ignoring case) merges only after a confirm     | `__tests__/components/TagEditor.test.tsx`                                     |
| Deleting a tag asks first and removes it from every figure on Save        | `__tests__/components/TagEditor.test.tsx`, `usePatternCrud.test.ts`           |
| Presets rename levels in place, so no figure changes level                | `__tests__/unit/patternLevels.test.ts`                                        |
| A level id a list doesn't have shows as no level                          | `__tests__/unit/patternLevels.test.ts`                                        |
| A figure and each of its variants hold at most 10 videos                  | `__tests__/unit/replaceVideo.test.ts`                                         |
| The example list's and templates' prerequisites and modifiers all resolve | `__tests__/unit/exampleList.test.ts`                                          |

## Not built yet

- S and Q bubbles by the list's dance: no ballroom dance can be picked yet, so the composer
  offers them to every list while the field is empty.
- Argentine tango has no basic rhythm on purpose.
- No `e` subdivision (`1e&a`), and no locked pause for several taps.

## Code

`src/pattern/list/AGENTS.md`, `src/pattern/rhythm/AGENTS.md`, `src/pattern/sequences/AGENTS.md`, `src/pattern/data/AGENTS.md`
(storage, ids, templates, the example list), `src/pattern/types/` and the root `AGENTS.md` (data
model).

## Decisions

- [0005](../decisions/0005-figure-ids-are-never-reused.md) Figure ids are never reused
- [0009](../decisions/0009-variations-are-modifiers.md) Variations are modifiers
- [0011](../decisions/0011-rhythm-subdivisions-and-single-step-composer.md) Rhythm subdivisions
  and the one-element composer
