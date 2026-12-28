import {
  IFigureNote,
  IPattern,
  IVideoReference,
} from "@/src/pattern/types/IPatternList";
import { cleanOptions } from "./leads";

/** At most this many notes on one figure. */
export const MAX_NOTES = 50;
/** At most this many videos on one note, as on a figure. */
export const MAX_NOTE_VIDEOS = 10;
/** A note's text is cut to this many characters. */
export const MAX_NOTE_TEXT = 2000;
/** At most this many other names on one figure. */
export const MAX_ALSO_CALLED = 10;
/** An other name is cut to this many characters, as a figure's name. */
export const MAX_ALSO_CALLED_NAME = 100;

/** Whether a note may be kept: it has text or a video. */
export function isKeepableNote(note: Pick<IFigureNote, "text" | "videoRefs">) {
  return !!note.text?.trim() || note.videoRefs.length > 0;
}

/**
 * A figure's other names as they are stored: trimmed, cut to `MAX_ALSO_CALLED_NAME`, blank ones
 * and the figure's own name dropped, each once (ignoring case, the first spelling kept), at most
 * `MAX_ALSO_CALLED`. Undefined when none are left, so the key is absent rather than empty.
 */
export function cleanAlsoCalled(
  names: readonly unknown[] | undefined,
  figureName: string,
): string[] | undefined {
  if (!names) return undefined;
  const seen = new Set([figureName.trim().toLowerCase()]);
  const kept: string[] = [];
  for (const raw of names) {
    if (typeof raw !== "string") continue;
    const name = raw.trim().slice(0, MAX_ALSO_CALLED_NAME).trim();
    const key = name.toLowerCase();
    if (!name || seen.has(key)) continue;
    seen.add(key);
    kept.push(name);
    if (kept.length === MAX_ALSO_CALLED) break;
  }
  return kept.length > 0 ? kept : undefined;
}

/** The first of the figure's other names that contains [query] (ignoring case), if any. */
export function matchingAlsoCalled(
  pattern: Pick<IPattern, "alsoCalled">,
  query: string,
): string | undefined {
  const needle = query.trim().toLowerCase();
  if (!needle) return undefined;
  return pattern.alsoCalled?.find((name) =>
    name.toLowerCase().includes(needle),
  );
}

/**
 * The figure with each note's videos replaced by [map]'s, dropping a note left with neither text
 * nor a video (one whose only videos were on the phone, when they cannot come along). Notes, and
 * the key, are absent rather than empty.
 */
export function mapNoteVideos<T extends Pick<IPattern, "notes">>(
  pattern: T,
  map: (refs: IVideoReference[]) => IVideoReference[],
): T {
  if (!pattern.notes) return pattern;
  const notes = pattern.notes
    .map((note) => ({ ...note, videoRefs: map(note.videoRefs) }))
    .filter(isKeepableNote);
  const { notes: _notes, ...rest } = pattern;
  return (notes.length > 0 ? { ...rest, notes } : rest) as T;
}

/** Where a figure matches the name filter's text: its name, another name, or a note. */
export type TextMatch =
  | { kind: "name" }
  | { kind: "alsoCalled"; name: string }
  | { kind: "note"; noteId: string; excerpt: string };

/** How much of a note's text a row shows around the match. */
const EXCERPT_CONTEXT = 24;

/** The note's text around [index], on one line, with an ellipsis where it was cut. */
function excerptAround(text: string, index: number, length: number): string {
  const flat = text.replace(/\s+/g, " ");
  const start = Math.max(0, index - EXCERPT_CONTEXT);
  const end = Math.min(flat.length, index + length + EXCERPT_CONTEXT * 2);
  return `${start > 0 ? "…" : ""}${flat.slice(start, end).trim()}${end < flat.length ? "…" : ""}`;
}

/**
 * Whether the figure matches the name filter's [query] (ignoring case), and where: its name
 * first, then its other names, then its notes' text and their options' lines, newest note first. Undefined when it does
 * not match; an empty query matches every figure by name.
 */
export function textMatch(
  pattern: Pick<IPattern, "name" | "alsoCalled" | "notes">,
  query: string,
): TextMatch | undefined {
  const needle = query.trim().toLowerCase();
  if (!needle || pattern.name.toLowerCase().includes(needle)) {
    return { kind: "name" };
  }
  const name = matchingAlsoCalled(pattern, needle);
  if (name) return { kind: "alsoCalled", name };
  for (const note of [...(pattern.notes ?? [])].reverse()) {
    // Its text, then the lines of where it leads.
    const texts = [note.text, ...(note.leadsInto ?? []).map((o) => o.text)];
    for (const text of texts) {
      const flat = (text ?? "").replace(/\s+/g, " ");
      const index = flat.toLowerCase().indexOf(needle);
      if (index >= 0) {
        return {
          kind: "note",
          noteId: note.id,
          excerpt: excerptAround(flat, index, needle.length),
        };
      }
    }
  }
  return undefined;
}

/**
 * A note as it is saved: text trimmed and cut to `MAX_NOTE_TEXT`, its options as `cleanOptions`
 * makes them (which figures they may name is the caller's: `targetCheckFor`), at most `MAX_NOTE_VIDEOS`
 * videos, tags trimmed and each once (ignoring case), and every empty key left out. Undefined
 * when it has neither text nor a video, so it cannot be saved.
 */
export function cleanNote(note: IFigureNote): IFigureNote | undefined {
  const text = note.text?.trim().slice(0, MAX_NOTE_TEXT).trim();
  const seen = new Set<string>();
  const tags = (note.tags ?? [])
    .map((tag) => tag.trim())
    .filter((tag) => {
      const key = tag.toLowerCase();
      if (!tag || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  const cleaned: IFigureNote = {
    id: note.id,
    ...(text && { text }),
    videoRefs: note.videoRefs.slice(0, MAX_NOTE_VIDEOS),
    ...(note.position && { position: note.position }),
    ...(tags.length > 0 && { tags }),
    ...(note.createdAt && { createdAt: note.createdAt }),
  };
  const leadsInto = cleanOptions(note.leadsInto);
  if (leadsInto) cleaned.leadsInto = leadsInto;
  if (note.carriesOn) cleaned.carriesOn = true;
  return isKeepableNote(cleaned) ? cleaned : undefined;
}

/**
 * Every tag the figure carries, its own first and then its notes', each once (ignoring case, the
 * first spelling kept). What the tag filter, the tag pickers and the tag counts read, so a
 * figure counts for a tag one of its notes has.
 */
export function allTagsOf(pattern: Pick<IPattern, "tags" | "notes">): string[] {
  const seen = new Set<string>();
  const tags: string[] = [];
  for (const tag of [
    ...(pattern.tags ?? []),
    ...(pattern.notes ?? []).flatMap((note) => note.tags ?? []),
  ]) {
    const key = tag.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    tags.push(tag);
  }
  return tags;
}
