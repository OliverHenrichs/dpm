import {
  formatClip,
  parseTime,
  validEndTime,
} from "@/src/common/utils/TImeUtils";
import { youTubeClipParams } from "@/src/common/utils/YouTubeUtils";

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
