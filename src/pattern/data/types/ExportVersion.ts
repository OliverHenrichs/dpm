/**
 * Which export files this build can read.
 *
 * `exportDataVersion` is what we *write*; this is what we *accept*. Keeping
 * them apart is the point: a future release that adds a field bumps the minor
 * version and older builds can still refuse it deliberately, with a message,
 * rather than parsing half of it and writing the result to storage.
 */
export const SUPPORTED_MAJOR = 3;

/**
 * Highest minor version this build understands within `SUPPORTED_MAJOR`.
 * 1: video references may carry `generated` (anonymized videos, L3).
 * 2: video references may carry `transcript` (what was said in them, L4).
 * 3: patterns may carry `rhythm`, lists `dance`.
 * 4: lists may carry `shareKey` (control of a published list).
 * 5: patterns may carry `createdAt` (the day headers of the date sort).
 * 6: lists may carry `suggestions` (subscribers may suggest patterns).
 * 7: lists may carry `membersOnly` (only subscribers let in may read the published list).
 * 8: modifiers may carry `description` (what the modifier changes).
 * 9: a list's `suggestions` may carry `edits` (subscribers may suggest changes to figures).
 * 10: lists may carry `laneOrder` (the timeline's lanes as the user dragged them).
 * 11: lists may carry `levels` (their own levels, easiest first).
 * 12: a figure's `modifierRefs` may carry `overrides` (a variant's own counts, rhythm, level and
 *     description); rhythms may be written in slows and quicks (`S Q Q`).
 * 13: lists may carry `sequences` (named runs of their figures in dancing order).
 * 14: a sequence may carry a `video`, its steps `at` (where each starts in it).
 * 15: figures may carry `alsoCalled` (other names) and `notes` (what was learned, unnamed).
 * 16: a note may carry `leadsInto` (options of figures it can lead into) and `carriesOn`.
 * 17: `modifierGroups` on a list, a modifier's `groupId`, a step's `picks`.
 */
export const SUPPORTED_MINOR = 17;

export interface ParsedVersion {
  major: number;
  minor: number;
  patch: number;
}

/** Parse a `major.minor.patch` string. Returns null for anything else. */
export function parseVersion(version: unknown): ParsedVersion | null {
  if (typeof version !== "string") return null;
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(version.trim());
  if (!match) return null;
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
  };
}

export type ImportCompatibility =
  | { supported: true; version: ParsedVersion }
  | { supported: false; reason: "unparseable" | "tooOld" | "tooNew" };

/**
 * Whether a file claiming `version` can be imported.
 *
 * A patch difference is always fine — patches never change the shape. A newer
 * *minor* is refused rather than best-effort parsed: the writer added
 * something this build does not know how to carry, and silently dropping it on
 * the next save would lose the user's data without ever saying so.
 */
export function canImport(version: unknown): ImportCompatibility {
  const parsed = parseVersion(version);
  if (!parsed) return { supported: false, reason: "unparseable" };
  if (parsed.major !== SUPPORTED_MAJOR) {
    return {
      supported: false,
      reason: parsed.major < SUPPORTED_MAJOR ? "tooOld" : "tooNew",
    };
  }
  if (parsed.minor > SUPPORTED_MINOR) {
    return { supported: false, reason: "tooNew" };
  }
  return { supported: true, version: parsed };
}
