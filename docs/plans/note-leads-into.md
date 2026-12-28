# Leads into (phase 2 of #186)

Issue [#186](https://github.com/OliverHenrichs/dpm/issues/186). Design with mockups:
[Figures without names](https://claude.ai/artifact/Ptk9h7B8Yd32fVtouU98Ju) (Oliver's answers of
2026-12-27). Why: [0014](../decisions/0014-nameless-learning-is-a-note-on-a-figure.md). Phase 1
(notes on figures) is built: [`docs/product/figure-notes.md`](../product/figure-notes.md).

A note often records a choice inside a figure: in Oliver's Slingshot, the leader lets the left
hand go, and the follower may lower and lean back into a ride, or rotate on the spot for the
leader to take over into a One-Foot Spin; if the follower doesn't take it, the Slingshot carries
on. Phase 2 lets a note say **where it can lead**, shows that on the figures it leads into as
**Ways in**, and lets sequences' **Often next** learn from it. The Map's connections are phase 4.

## What the user can do

### Leads into, on a note

- The note form gets **Leads into (optional)** after _Where in the figure_: the options so far
  and **+ Figure**.
- **+ Figure** opens a sheet: the list's figures with a fuzzy search (as the sequence step
  picker), the picked ones at the top. Each **option** is one or more figures with an optional
  line (up to 200 characters), such as "lowers and leans back into counterbalance". Figures in
  one option are one choice that can end in any of them ("a ride": Ride A, Ride B), so the user
  doesn't have to pick one. **+ Another option** starts the next one. Options are alternatives;
  who chooses goes in the text.
- A figure in an option can be picked **as a variant** (one of its attached modifiers or a
  universal one), from the same pill strip as a sequence step.
- **Carries on** is a choice of its own: the figure goes on as usual. It is offered, never
  assumed (Oliver, 2026-12-27).
- At most 5 options per note and 10 figures per option. The note's own figure can be picked
  (a Slingshot that leads into another Slingshot).
- The note's row in _Notes_ says where it leads after where it sits: "During → Ride A, Ride B ·
  One-Foot Spin", with "· carries on" when chosen. The open note lists the options with their
  lines; tapping a figure there opens it.

### Ways in, on the target

- Every figure a note leads into gets **Ways in · n** in its details, before _Notes_: one line
  per note, "From Slingshot, during" and the note's first line. Tapping it opens that note on its
  figure. Only shown when there is one, so a list without leads looks as today.
- A variant target shows the variant: "From Slingshot, during, into _with a Ride_".

### Often next in sequences

- After a figure step, **Often next** also offers the figures its notes lead into, after the ones
  from other sequences (Oliver, 2026-12-27), still at most five. The ones from notes say so ("from a note").

### Search

- The name filter also reads the options' lines, as it reads a note's text.

### Changing and deleting

- **Deleting a figure** removes it from every option; an option left with no figures goes. The
  delete question says how many notes lead into it ("2 notes lead into it").
- **Deleting a modifier** turns a variant target into the plain figure.
- **Make it a modifier** and **Make it a figure** drop where the note led, and their sheets say
  so first (Oliver, 2026-12-27).
- **Read-only lists** show Leads into and Ways in, without editing.

## Data

```ts
interface IFigureNote {
  // …as in phase 1
  /** Where it can lead: alternatives. Absent rather than empty. At most 5. */
  leadsInto?: INoteOption[];
  /** "Carries on": the figure goes on as usual. Absent = not said. */
  carriesOn?: true;
}

interface INoteOption {
  id: string; // UUID
  /** One or more figures, any of which the option ends in. 1 to 10. */
  targets: INoteTarget[];
  /** Up to 200 characters. Absent rather than empty. */
  text?: string;
}

interface INoteTarget {
  patternId: number;
  /** Danced as this variant: one attached to that figure, or a universal one. */
  modifierId?: string;
}
```

- Export format **3.16.0**. `normalizeList` drops targets to figures or modifiers the list
  doesn't have, an option left empty, duplicate targets, and caps the counts.
- Published and followed lists carry the options as they are (they hold only ids and text);
  `validateSharedList` checks the ids as the importer does. **No rules deploy**: the rules don't
  look inside figures.
- A suggestion still carries no notes.

## Rules that must hold (each with a test)

- An option has 1 to 10 figures, all in the list; a note has at most 5 options.
- Deleting a figure removes it from every option, and an empty option goes.
- Deleting a modifier turns its variant targets into the plain figure.
- Ways in lists every note that leads into the figure, and nothing else.
- Often next puts sequence history first, then note targets, at most five, each figure once.
- Options round-trip through export and import, and a damaged file can't leave a dangling id.
- Every change is refused on a read-only list.

## Order of work (one PR each)

1. Data model, normalizing, export 3.16.0, sharing; deleting figures and modifiers. **Built**
   (`src/pattern/notes/leads.ts`); a figure's variant taken off it also turns a target into the
   plain figure.
2. Leads into in the note form (picker sheet, options, Carries on), on the note's row and in the
   open note; Ways in on the target. **Built**: the convert warning is a question before the
   sheet opens; tapping a figure or a _Ways in_ line opens it in place (List tab: selected and
   scrolled to; Map: the details switch); the delete question counts the notes leading in.
3. Often next from notes, search over option lines, the website's notes section, and the specs
   (`figure-notes.md`, `sequences.md`, glossary). The last PR deletes this plan.

DPM (Dev) needs no rebuild: no native code changes.

## Left out of phase 2

Modifier groups (phase 3), connections on the Map (phase 4), leads from a figure without a note,
and counts or rhythm on a lead.
