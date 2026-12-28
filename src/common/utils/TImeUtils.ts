/** Converts seconds to MM:SS or H:MM:SS display string */
export function formatTime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (h > 0)
    return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${m}:${String(s).padStart(2, "0")}`;
}

/**
 * Reads a time the user typed: seconds ("90"), "M:SS" or "H:MM:SS". Undefined when empty or
 * not a time.
 */
export function parseTime(text: string): number | undefined {
  const trimmed = text.trim();
  if (!trimmed) return undefined;
  const texts = trimmed.split(":").map((part) => part.trim());
  if (texts.some((part) => !part)) return undefined;
  const parts = texts.map(Number);
  if (parts.some((n) => !Number.isFinite(n) || n < 0)) return undefined;
  if (parts.length === 1) return parts[0];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return undefined;
}

/**
 * The end time a video keeps (#145): a finite number after its start (or after 0). Anything
 * else is dropped, and the video plays to its end.
 */
export function validEndTime(
  startTime: number | undefined,
  endTime: unknown,
): number | undefined {
  return typeof endTime === "number" &&
    Number.isFinite(endTime) &&
    endTime > (startTime ?? 0)
    ? endTime
    : undefined;
}

/** A video's part as shown on its tile: "1:30", "1:30–2:10" or "0:00–2:10". */
export function formatClip(startTime?: number, endTime?: number): string {
  const start = formatTime(startTime ?? 0);
  return endTime != null ? `${start}–${formatTime(endTime)}` : start;
}

/** The part of a video the user typed, or why it can't be used (a `t()` key). */
export type ClipTimes =
  | { startTime?: number; endTime?: number; error?: undefined }
  | { error: "endTimeInvalid" | "endTimeBeforeStart" };

/**
 * Reads the start and end fields of a link (#145). A start that isn't a time is ignored, as it
 * always was: the video plays from the beginning. An end is checked, since it would cut the
 * video short. `withEnd` false ignores the end field.
 */
export function readClipTimes(
  startText: string,
  endText: string,
  withEnd: boolean,
): ClipTimes {
  const startTime = parseTime(startText);
  const endTime = withEnd ? parseTime(endText) : undefined;
  if (withEnd && endText.trim() && endTime === undefined)
    return { error: "endTimeInvalid" };
  if (endTime !== undefined && endTime <= (startTime ?? 0))
    return { error: "endTimeBeforeStart" };
  return {
    ...(startTime !== undefined && { startTime }),
    ...(endTime !== undefined && { endTime }),
  };
}
