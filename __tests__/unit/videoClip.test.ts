import {
  formatClip,
  parseTime,
  readClipTimes,
  validEndTime,
} from "@/src/common/utils/TImeUtils";
import {
  youTubeClipParams,
  youTubeLinkStart,
} from "@/src/common/utils/YouTubeUtils";

describe("parseTime", () => {
  it.each([
    ["90", 90],
    ["1:30", 90],
    [" 1:02:03 ", 3723],
    ["0:07.5", 7.5],
  ])("reads %p as %p seconds", (text, seconds) => {
    expect(parseTime(text)).toBe(seconds);
  });

  it.each(["", "  ", "soon", "1:-5", "1:2:3:4", "1::"])(
    "reads %p as no time",
    (text) => {
      expect(parseTime(text)).toBeUndefined();
    },
  );
});

describe("validEndTime", () => {
  it("keeps an end after the start", () => {
    expect(validEndTime(90, 130)).toBe(130);
    expect(validEndTime(undefined, 130)).toBe(130);
  });

  it("drops an end at or before the start, or not a number", () => {
    expect(validEndTime(90, 90)).toBeUndefined();
    expect(validEndTime(90, 60)).toBeUndefined();
    expect(validEndTime(undefined, 0)).toBeUndefined();
    expect(validEndTime(undefined, "2:10")).toBeUndefined();
    expect(validEndTime(undefined, Infinity)).toBeUndefined();
  });
});

describe("formatClip", () => {
  it("shows the start alone, or the part from start to end", () => {
    expect(formatClip(90)).toBe("1:30");
    expect(formatClip(90, 130)).toBe("1:30–2:10");
    expect(formatClip(undefined, 130)).toBe("0:00–2:10");
  });
});

describe("youTubeClipParams", () => {
  it("gives the player whole seconds that keep the chosen part", () => {
    expect(youTubeClipParams({ startTime: 90.7, endTime: 130.2 })).toEqual({
      start: 90,
      end: 131,
    });
    expect(youTubeClipParams({ endTime: 130 })).toEqual({ end: 130 });
    expect(youTubeClipParams({ startTime: 12 })).toEqual({ start: 12 });
  });

  it("gives nothing for a video played whole", () => {
    expect(youTubeClipParams({})).toBeUndefined();
  });
});

describe("readClipTimes", () => {
  it("reads the start and end", () => {
    expect(readClipTimes("1:30", "2:10", true)).toEqual({
      startTime: 90,
      endTime: 130,
    });
    expect(readClipTimes("", "", true)).toEqual({});
  });

  it("ignores a start that isn't a time, as before", () => {
    expect(readClipTimes("soon", "", true)).toEqual({});
  });

  it("refuses an end that isn't a time or isn't after the start", () => {
    expect(readClipTimes("", "later", true)).toEqual({
      error: "endTimeInvalid",
    });
    expect(readClipTimes("1:30", "1:00", true)).toEqual({
      error: "endTimeBeforeStart",
    });
  });

  it("ignores the end where none is offered", () => {
    expect(readClipTimes("1:30", "1:00", false)).toEqual({ startTime: 90 });
  });
});

describe("youTubeLinkStart", () => {
  it.each([
    ["https://youtu.be/abc123?si=x&t=90", 90],
    ["https://www.youtube.com/watch?v=abc123&t=1m30s", 90],
    ["https://youtube.com/watch?v=abc123&t=1h2m3s", 3723],
    ["https://youtu.be/abc123?start=42", 42],
  ])("reads the start of %p", (url, seconds) => {
    expect(youTubeLinkStart(url)).toBe(seconds);
  });

  it.each([
    "https://youtu.be/abc123",
    "https://youtu.be/abc123?t=0",
    "https://youtu.be/abc123?t=soon",
    "https://vimeo.com/42?t=90",
  ])("finds no start in %p", (url) => {
    expect(youTubeLinkStart(url)).toBeUndefined();
  });
});
