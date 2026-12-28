# Settings, import and export

The Settings screen (the drawer's second entry) holds the app's look, its language, moving lists
between phones, the on-device models, what's new and the legal pages. Settings live outside any
list, so deleting every list keeps them.

## What the user can do

### Look

- **Theme**: Light, Dark or System default.
- **Style**: _After Hours_ (the default; warm and roomy, for practising and socials) or
  _Clipboard_ (dense and structured, for running a course). Each has a light and a dark theme
  and its own typefaces.
- **Compact list**: every row on one line, with less space between rows, in each list: figures,
  modifiers, sequences and the _Lists_ screen. A figure's type becomes a coloured dot.
- **App icon**: indigo (the default), amber or coral, independent of the style. Changing it
  closes the app. Offered only where the phone supports alternate icons.

### Language

- Nine languages: English, 中文, हिन्दी, Español, Français, العربية, বাংলা, Português, Deutsch. Each
  row shows the language's own name and its English name.
- A fresh install follows the phone's language (a regional variant falls back to its base
  language), else English. Once the user picks one, that choice is kept, even if the phone's
  language changes later.
- On screen the app says _figure_ (de _Figur_, es and pt _figura_) and _list owner_. Dance terms
  in templates and the example list stay in English.

### Export and import

These are for **backups and moving to a new phone**. Sharing a list with others is done by
publishing it ([sharing](sharing.md)), not by sending files.

- **Export** picks lists, then options: _Include Videos_ (phone videos are embedded in the file;
  links always survive), _Export as Read-only_ and _Include transcripts_ (offered only when a
  selected list has one, off each time, and only with videos). The file goes to the phone's
  share menu.
- An editable export carries a published list's share key, so the owner keeps control on the new
  phone. A read-only export does not.
- **Import** validates the whole file before writing anything.
  - Damage that can be repaired (a dangling prerequisite, an unknown type, a malformed video, a
    rhythm that doesn't match its counts, a sequence step whose figure is missing) is fixed and
    listed as a warning.
  - Damage that can't (not an export, no lists, a list without an id, duplicate ids, a file from
    a newer app version) refuses the whole import, with the reason.
- A list that is already on the phone can be **skipped** (the default), **replaced**, or imported
  as a **copy** under a new name. A new list whose name is taken shows its name field, so two lists
  never share a name unseen.
- A summary says how many lists were imported and skipped.

### On-device models

Lists the speech and suggestion models with their size, and downloads or deletes each
([video tools](video-tools.md)). Android only.

### What's new

- After an update, the app shows the notes of every version the user has not seen yet, once.
  Nothing shows on a fresh install.
- _What's new_ lists every version's notes, bundled with the app, in all nine languages.
- _Show what's new after an update_ turns the note off.

### Updates

- On Android, when Google Play has a newer version, the app shows Play's own update dialog at
  launch. If the user agrees, the update downloads in the background while they keep working.
- If they say no, the dialog comes back after a week for that version, or at once for a newer one.
- Once it has downloaded, a sheet offers to restart into the new version (_Restart_) or wait
  (_Later_, asked again at the next launch). It waits while a video job is queued, running or
  waiting for review, because the restart would lose it.
- Works only for an install from Google Play; Play's own auto-update still applies on top. Not on
  iOS yet.

### Legal

Links to the terms of use and the privacy policy on the website.

## Rules that must always hold

| Rule                                                                                 | Guarded by                                        |
| ------------------------------------------------------------------------------------ | ------------------------------------------------- |
| Every user-facing string exists in all nine languages, with matching placeholders    | `__tests__/unit/i18n.test.ts`                     |
| A picked language outranks the phone's, permanently                                  | `__tests__/unit/languagePersistence.test.ts`      |
| An export round-trips every field, for every supported format version                | `__tests__/unit/ExportImportRoundTrip.test.ts`    |
| A file from a newer version is refused, never half-imported                          | `__tests__/unit/validateExportData.test.ts`       |
| Conflicting lists default to skip, and nothing is replaced without the user's choice | `__tests__/components/useImportDecisions.test.ts` |
| A copy import gets a new id and no share code                                        | `__tests__/unit/importCopy.test.ts`               |
| Each release's notes exist in all nine languages and the newest is the app's version | `__tests__/unit/changelog.test.ts`                |
| Stored data is migrated once, forwards only, before anything reads it                | `__tests__/unit/migrations.test.ts`               |
| Play's update dialog shows at most once a week per version, never during a download  | `__tests__/unit/appUpdate.test.ts`                |
| The restart into an update never shows while a video job could be lost               | `__tests__/components/UpdatePrompt.test.tsx`      |

## Not built yet

- Arabic text reads correctly but the layout is not mirrored right to left ([#138](https://github.com/OliverHenrichs/dpm/issues/138)).

## Code

`src/settings/AGENTS.md`, `src/common/theme/AGENTS.md`, `src/changelog/AGENTS.md`,
`src/pattern/data/AGENTS.md` (export format, validation, migrations), `src/legal/AGENTS.md`.

## Decisions

- [0008](../decisions/0008-export-files-are-for-backups.md) Export files are for backups and moving phones
- [0013](../decisions/0013-flexible-in-app-updates.md) Updates through Play's flexible in-app flow
