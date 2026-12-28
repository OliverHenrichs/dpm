# 0014: What has no name yet is a note on a figure

- **Status:** accepted
- **Date:** 2026-12-27
- **Decided by:** Oliver
- **Recorded from:** The design [Figures without names](https://claude.ai/artifact/Ptk9h7B8Yd32fVtouU98Ju)
  and its six questions, answered on 2026-12-27 (issue #186)

## Context

Beginners learn figures, and every figure has a name. Later courses teach how figures are danced
and how they combine, and much of that has no name: a lead inside a Slingshot that the follower
may take into a ride or a One-Foot Spin, or an anchor variant. Names also differ by teacher. DPM
needed a name for every figure, modifier and sequence, so this material had nowhere to go.

## Decision

- Named figures stay the anchor. What has no name is a **note** on the figure it belongs to: a
  clip and/or a line, optionally where in the figure (Entry, During, Exit, the modifiers'
  positions, optional), with tags and the date. "Note" is the working name on screen.
- Figures are never cut into smaller parts. A note becomes a modifier or a figure when the user
  decides it deserves a name.
- A figure can be **also called** other names, which search reads.
- Later phases, in this order: a note can **lead into** other figures (with _Carries on_ as an
  option the user adds, never one the app adds), **modifier groups** with at most one pick per
  group beside one attached variant, then connections on the Map.
- Modifier group variants get **no counts or rhythm** for now; the 2026-10-31 rule (counts and
  rhythm only on attached modifiers) stands.
- A sequence step's note is called **Detail** on screen, so the two don't read alike.
- Leads into (phase 2, Oliver, 2026-12-27): an option may hold several figures, so "a ride"
  needn't be one of them; _Make it a modifier_ and _Make it a figure_ **drop** where the note
  led, after a warning, rather than carry it onto a variant or figure; a sequence's _Often next_
  lists note targets **after** what other sequences show, since those are what was danced.
- Modifier groups (phase 3, Oliver, 2026-12-28): only a **sequence step** picks group variants.
  A note gets no "danced as" (a variant plus picks); its text can say it.

## Alternatives considered

- **Optional names on figures, modifiers and sequences**: keeps one place for everything, but
  turns the list into unnamed rows that can only be told apart by their videos.
- **Variants and connections as two kinds of entry**: makes the user decide which one it is right
  after class, which is the decision they can't make yet. One note, with optional structure,
  instead.
- **Any number of attached modifiers at once**: every combination would need its own videos and
  values. Groups cover the common case (a variant plus an anchor).
- **Rhythm on group variants**: Oliver chose not to for now.

## Consequences

- Variations stay modifiers ([0009](0009-variations-are-modifiers.md)); a note is what comes
  before that choice.
- Search, tags, export and publishing must reach inside figures' notes.
- Beginners see one extra button per figure; everything else appears once a list has notes.
