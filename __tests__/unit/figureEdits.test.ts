import {
  applyFigureChanges,
  ChangeLine,
  figureChanges,
} from "@/src/pattern/suggestions/figureEdits";
import { suggestedPattern } from "@/src/pattern/suggestions/suggestions";
import {
  IPattern,
  IVariantOverrides,
  IVideoReference,
} from "@/src/pattern/types/IPatternList";
import {
  createTestPattern,
  createTestPatternList,
} from "@/utils/testFactories";

const list = createTestPatternList({
  modifiers: [
    {
      id: "inside-turn",
      name: "with Inside Turn",
      position: "amends",
      universal: false,
      videoRefs: [],
    },
    {
      id: "hesitation",
      name: "with Hesitation",
      position: "amends",
      universal: true,
      videoRefs: [],
    },
  ],
});
const [push, pass] = list.patternTypes.map((t) => t.id) as [string, string];

const video = (value: string, startTime?: number): IVideoReference => ({
  type: "url",
  value,
  ...(startTime !== undefined && { startTime }),
});

const sugarPush = createTestPattern(push, { id: 1, name: "Sugar Push" });
const sugarTuck = createTestPattern(push, {
  id: 2,
  name: "Sugar Tuck",
  counts: 6,
  rhythm: "1 2 3&4 5&6",
  level: "beginner",
  prerequisites: [1],
  description: "A sugar push whose tuck sends the follower into a turn.",
  tags: ["Beginner course 2026"],
  videoRefs: [video("https://youtu.be/tuck", 12)],
});
const whip = createTestPattern(pass, {
  id: 3,
  name: "Whip",
  prerequisites: [2],
});
const patterns = [sugarPush, sugarTuck, whip];

/** The base a subscriber's copy sends: the figure as published. */
const base = suggestedPattern(sugarTuck);

const changes = (
  suggested: Partial<IPattern>,
  current: IPattern = sugarTuck,
  from: unknown = base,
) =>
  figureChanges(
    from,
    suggestedPattern({ ...sugarTuck, ...suggested }),
    current,
    list,
    patterns,
  );

const ids = (lines: ChangeLine[]) => lines.map((l) => l.id);

describe("figureChanges", () => {
  it("finds nothing when nothing was changed", () => {
    expect(changes({})).toEqual([]);
  });

  it("lists each changed field once, and counts with their rhythm", () => {
    const lines = changes({
      name: "Sugar Tuck (traveling)",
      counts: 8,
      rhythm: "1 2 3&4 5 6 7&8",
      description: "Travels down the slot.",
    });
    expect(ids(lines)).toEqual(["name", "counts", "description"]);
    expect(lines[1]).toMatchObject({
      kind: "counts",
      from: { counts: 6, rhythm: "1 2 3&4 5&6" },
      to: { counts: 8, rhythm: "1 2 3&4 5 6 7&8" },
    });
    expect(lines.some((l) => l.changedSince)).toBe(false);
  });

  it("splits list fields into one line per item added or removed", () => {
    const lines = changes({
      tags: ["Festival weekend"],
      prerequisites: [],
      videoRefs: [
        video("https://youtu.be/tuck", 12),
        video("https://vimeo.com/42"),
      ],
    });
    expect(ids(lines)).toEqual([
      "tag:add:Festival weekend",
      "tag:remove:Beginner course 2026",
      "prerequisite:remove:1",
      "video:add:https://vimeo.com/42",
    ]);
  });

  it("removes a video", () => {
    expect(ids(changes({ videoRefs: [] }))).toEqual([
      "video:remove:https://youtu.be/tuck",
    ]);
  });

  it("shows a new start time as a change of the same video", () => {
    const lines = changes({ videoRefs: [video("https://youtu.be/tuck", 40)] });
    expect(lines).toEqual([
      expect.objectContaining({
        kind: "videoStart",
        url: "https://youtu.be/tuck",
        from: 12,
        to: 40,
      }),
    ]);
  });

  it("shows a new end time as its own change of the same video (#145)", () => {
    const lines = changes({
      videoRefs: [{ ...video("https://youtu.be/tuck", 12), endTime: 30 }],
    });
    expect(lines).toEqual([
      expect.objectContaining({
        id: "videoEnd:https://youtu.be/tuck",
        kind: "videoEnd",
        url: "https://youtu.be/tuck",
        to: 30,
      }),
    ]);
    expect(applyFigureChanges(sugarTuck, lines).videoRefs).toEqual([
      {
        type: "url",
        value: "https://youtu.be/tuck",
        startTime: 12,
        endTime: 30,
      },
    ]);
  });

  it("drops an end time that a new start time passes", () => {
    const current: IPattern = {
      ...sugarTuck,
      videoRefs: [{ ...video("https://youtu.be/tuck", 12), endTime: 30 }],
    };
    const lines = changes(
      { videoRefs: [{ ...video("https://youtu.be/tuck", 40), endTime: 30 }] },
      current,
      suggestedPattern(current),
    );
    // The suggestion arrives without the end, which no longer fits.
    expect(ids(lines)).toEqual([
      "videoStart:https://youtu.be/tuck",
      "videoEnd:https://youtu.be/tuck",
    ]);
    expect(applyFigureChanges(current, [lines[0]]).videoRefs).toEqual([
      video("https://youtu.be/tuck", 40),
    ]);
    expect(applyFigureChanges(current, lines).videoRefs).toEqual([
      video("https://youtu.be/tuck", 40),
    ]);
  });

  it("leaves out what the figure already has", () => {
    const current = {
      ...sugarTuck,
      name: "Sugar Tuck (traveling)",
      tags: ["Beginner course 2026", "Festival weekend"],
    };
    expect(
      changes(
        {
          name: "Sugar Tuck (traveling)",
          tags: ["Beginner course 2026", "Festival weekend"],
        },
        current,
      ),
    ).toEqual([]);
  });

  it("marks a change the list owner has overtaken since", () => {
    const current = {
      ...sugarTuck,
      description: "The list owner's own words.",
    };
    expect(changes({ description: "A subscriber's words." }, current)).toEqual([
      expect.objectContaining({
        id: "description",
        changedSince: true,
        now: "The list owner's own words.",
        to: "A subscriber's words.",
      }),
    ]);
  });

  it("drops what the list does not have: a type, a figure, a universal modifier", () => {
    expect(
      changes({
        typeId: "gone",
        prerequisites: [1, 404],
        modifierRefs: [{ modifierId: "hesitation", videoRefs: [] }],
      }),
    ).toEqual([]);
  });

  it("drops a prerequisite that would close a loop", () => {
    // The Whip builds on the Sugar Tuck, so the Sugar Tuck cannot build on the Whip.
    expect(changes({ prerequisites: [1, 3] })).toEqual([]);
  });

  it("adds a variation with its videos, or videos to one the figure has", () => {
    const withTurn = {
      modifierRefs: [
        {
          modifierId: "inside-turn",
          videoRefs: [video("https://youtu.be/turn")],
        },
      ],
    };
    expect(changes(withTurn)).toEqual([
      expect.objectContaining({
        id: "modifier:add:inside-turn",
        videos: [video("https://youtu.be/turn")],
      }),
    ]);
    const current = {
      ...sugarTuck,
      modifierRefs: [{ modifierId: "inside-turn", videoRefs: [] }],
    };
    expect(ids(changes(withTurn, current))).toEqual([
      "video:add:inside-turn:https://youtu.be/turn",
    ]);
  });

  it("reads another phone's snapshots leniently and safely", () => {
    expect(figureChanges(null, base, sugarTuck, list, patterns)).toEqual([]);
    const lines = figureChanges(
      base,
      {
        ...base,
        rhythm: "not a rhythm",
        level: "grandmaster",
        videoRefs: [{ type: "local", value: "file:///x.mp4" }, "junk"],
      },
      sugarTuck,
      list,
      patterns,
    );
    // The rhythm is dropped, so it reads as cleared; a level the list does not have is left
    // out, as a type would be; the videos read as all removed.
    expect(ids(lines)).toEqual([
      "counts",
      "video:remove:https://youtu.be/tuck",
    ]);
  });

  it("suggests a level among the list's own, and leaves out one it does not have", () => {
    const course = {
      ...list,
      levels: [
        { id: "c1", name: "1" },
        { id: "c2", name: "2" },
      ],
    };
    const onCourse = { ...sugarTuck, level: "c1" };
    const baseOnCourse = { ...base, level: "c1" };
    expect(
      figureChanges(
        baseOnCourse,
        { ...baseOnCourse, level: "c2" },
        onCourse,
        course,
        patterns,
      ),
    ).toEqual([{ id: "level", kind: "level", from: "c1", to: "c2" }]);
    expect(
      figureChanges(
        baseOnCourse,
        { ...baseOnCourse, level: "advanced" },
        onCourse,
        course,
        patterns,
      ),
    ).toEqual([]);
    // Clearing the level is always a change the list can take.
    const { level: _level, ...cleared } = baseOnCourse;
    expect(
      ids(figureChanges(baseOnCourse, cleared, onCourse, course, patterns)),
    ).toEqual(["level"]);
  });

  it("keeps the anonymized marker on a suggested video", () => {
    const anonymized = {
      ...video("https://youtu.be/anon"),
      generated: { method: "silhouette", createdAt: 5 },
    };
    const [line] = changes({ videoRefs: [...sugarTuck.videoRefs, anonymized] });
    expect(line).toMatchObject({ kind: "video", video: anonymized });
  });
});

describe("applyFigureChanges", () => {
  it("applies only the chosen lines, to the figure as it is now", () => {
    const current = {
      ...sugarTuck,
      description: "The list owner's own words.",
    };
    const lines = changes(
      {
        name: "Sugar Tuck (traveling)",
        description: "A subscriber's words.",
        tags: ["Beginner course 2026", "Festival weekend"],
      },
      current,
    );
    const chosen = lines.filter((l) => !l.changedSince);
    const applied = applyFigureChanges(current, chosen);
    expect(applied).toMatchObject({
      id: 2,
      name: "Sugar Tuck (traveling)",
      description: "The list owner's own words.",
      tags: ["Beginner course 2026", "Festival weekend"],
    });
  });

  it("keeps the figure's notes and also called names, which suggestions never carry", () => {
    const notes = [{ id: "n", text: "Words", videoRefs: [] }];
    const current: IPattern = { ...sugarTuck, alsoCalled: ["Tuck"], notes };
    const lines = changes({ name: "Sugar Tuck (traveling)" }, current);
    const applied = applyFigureChanges(current, lines);
    expect(applied.notes).toEqual(notes);
    expect(applied.alsoCalled).toEqual(["Tuck"]);
  });

  it("applies every kind of line", () => {
    const current: IPattern = {
      ...sugarTuck,
      videoRefs: [
        { type: "local", value: "file:///mine.mp4" },
        ...sugarTuck.videoRefs,
      ],
    };
    const lines = changes(
      {
        typeId: pass,
        level: undefined,
        counts: 8,
        rhythm: "1 2 3&4 5 6 7&8",
        prerequisites: [],
        videoRefs: [
          video("https://youtu.be/tuck"),
          video("https://vimeo.com/42"),
        ],
        modifierRefs: [{ modifierId: "inside-turn", videoRefs: [] }],
      },
      current,
    );
    const applied = applyFigureChanges(current, lines);
    expect(applied.typeId).toBe(pass);
    expect(applied).not.toHaveProperty("level");
    expect(applied.counts).toBe(8);
    expect(applied.rhythm).toBe("1 2 3&4 5 6 7&8");
    expect(applied.prerequisites).toEqual([]);
    // The list owner's own file stays; the link loses its start time; the new link is added.
    expect(applied.videoRefs).toEqual([
      { type: "local", value: "file:///mine.mp4" },
      video("https://youtu.be/tuck"),
      video("https://vimeo.com/42"),
    ]);
    expect(applied.modifierRefs).toEqual([
      { modifierId: "inside-turn", videoRefs: [] },
    ]);
    // The figure it was given is untouched.
    expect(current.videoRefs).toHaveLength(2);
  });

  it("clears a rhythm along with new counts that have none", () => {
    const lines = changes({ counts: 4, rhythm: undefined });
    const applied = applyFigureChanges(sugarTuck, lines);
    expect(applied.counts).toBe(4);
    expect(applied).not.toHaveProperty("rhythm");
  });
});

describe("a variant's overrides (#134)", () => {
  const attached = (overrides?: IVariantOverrides) => ({
    ...sugarTuck,
    modifierRefs: [
      {
        modifierId: "inside-turn",
        videoRefs: [],
        ...(overrides && { overrides }),
      },
    ],
  });
  const suggest = (current: IPattern, next: IPattern, seen = current) =>
    figureChanges(
      suggestedPattern(seen),
      suggestedPattern(next),
      current,
      list,
      patterns,
    );

  it("suggests a variant's counts and rhythm, and applies them", () => {
    const current = attached();
    const lines = suggest(current, attached({ counts: 4, rhythm: "S Q Q" }));
    expect(lines).toEqual([
      {
        id: "variant:timing:inside-turn",
        kind: "variant",
        field: "timing",
        modifierId: "inside-turn",
        from: {},
        to: { counts: 4, rhythm: "S Q Q" },
      },
    ]);
    expect(applyFigureChanges(current, lines).modifierRefs[0]).toEqual({
      modifierId: "inside-turn",
      videoRefs: [],
      overrides: { counts: 4, rhythm: "S Q Q" },
    });
  });

  it("gives each overridden field a line of its own, applied alone", () => {
    const current = attached({ counts: 4 });
    const lines = suggest(
      current,
      attached({
        counts: 4,
        level: "advanced",
        description: "Turned on 3&4.",
      }),
    );
    expect(ids(lines)).toEqual([
      "variant:level:inside-turn",
      "variant:description:inside-turn",
    ]);
    // Only the level is picked: the variant keeps its counts and gets no description.
    expect(
      applyFigureChanges(current, [lines[0]]).modifierRefs[0].overrides,
    ).toEqual({ counts: 4, level: "advanced" });
  });

  it("leaves out a level the list does not have", () => {
    expect(suggest(attached(), attached({ level: "nope" }))).toEqual([]);
  });

  it("suggests taking them off again, and marks one the list owner changed since", () => {
    const seen = attached({ counts: 4, rhythm: "S Q Q" });
    const back = suggest(seen, attached());
    expect(applyFigureChanges(seen, back).modifierRefs[0]).toEqual({
      modifierId: "inside-turn",
      videoRefs: [],
    });

    const [clash] = suggest(attached({ counts: 8 }), attached(), seen);
    expect(clash).toMatchObject({ changedSince: true, now: { counts: 8 } });
  });

  it("drops an override the figure now matches", () => {
    const current = attached({ level: "advanced" });
    const lines = changes({ level: "advanced" }, current, base);
    expect(
      applyFigureChanges(current, lines).modifierRefs[0],
    ).not.toHaveProperty("overrides");
  });

  it("adds a variation with its own values", () => {
    const overrides = {
      counts: 6,
      rhythm: "1 2 3&4&5 6",
      description: "Turned on 3&4&5.",
    };
    const lines = changes({
      modifierRefs: [{ modifierId: "inside-turn", videoRefs: [], overrides }],
    });
    expect(lines).toEqual([
      expect.objectContaining({ id: "modifier:add:inside-turn", overrides }),
    ]);
    expect(applyFigureChanges(sugarTuck, lines).modifierRefs).toEqual([
      { modifierId: "inside-turn", videoRefs: [], overrides },
    ]);
  });
});
