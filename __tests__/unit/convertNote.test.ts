import {
  figureFromNote,
  noteFitsVariant,
  refsWithNote,
  withoutNote,
} from "@/src/pattern/notes/convertNote";
import { MAX_VIDEOS } from "@/src/anonymize/jobs/replaceVideo";
import { MAX_VARIANT_DESCRIPTION } from "@/src/pattern/types/VariantOverrides";
import { IFigureNote, IVideoReference } from "@/src/pattern/types/IPatternList";

const video = (n: number): IVideoReference => ({
  type: "url",
  value: `https://youtu.be/v${n}`,
});
const videos = (n: number, from = 0) =>
  Array.from({ length: n }, (_, i) => video(from + i));

const note: IFigureNote = {
  id: "n",
  text: "Lean back into a ride",
  videoRefs: [video(100)],
  position: "amends",
  tags: ["Course 2"],
};

describe("refsWithNote", () => {
  it("adds the variant with the note's videos and text as its description", () => {
    expect(refsWithNote({ modifierRefs: [] }, note, "m")).toEqual([
      {
        modifierId: "m",
        videoRefs: [video(100)],
        overrides: { description: "Lean back into a ride" },
      },
    ]);
  });

  it("puts videos and text after a variant's own, keeping its other values", () => {
    const refs = refsWithNote(
      {
        modifierRefs: [
          { modifierId: "other", videoRefs: [] },
          {
            modifierId: "m",
            videoRefs: [video(1)],
            overrides: { counts: 8, description: "Own words" },
          },
        ],
      },
      note,
      "m",
    )!;
    expect(refs[0]).toEqual({ modifierId: "other", videoRefs: [] });
    expect(refs[1]).toEqual({
      modifierId: "m",
      videoRefs: [video(1), video(100)],
      overrides: {
        counts: 8,
        description: "Own words\n\nLean back into a ride",
      },
    });
  });

  it("leaves the description alone for a note with only videos", () => {
    const [ref] = refsWithNote(
      { modifierRefs: [] },
      { id: "n", videoRefs: [video(1)] },
      "m",
    )!;
    expect(ref).toEqual({ modifierId: "m", videoRefs: [video(1)] });
  });

  it("cuts the description at the variant's limit", () => {
    const [ref] = refsWithNote(
      { modifierRefs: [] },
      { id: "n", text: "x".repeat(MAX_VARIANT_DESCRIPTION + 5), videoRefs: [] },
      "m",
    )!;
    expect(ref.overrides!.description).toHaveLength(MAX_VARIANT_DESCRIPTION);
  });

  it("refuses a variant that would pass the video limit", () => {
    const pattern = {
      modifierRefs: [{ modifierId: "m", videoRefs: videos(MAX_VIDEOS) }],
    };
    expect(refsWithNote(pattern, note, "m")).toBeUndefined();
    expect(noteFitsVariant(pattern, note, { id: "m", universal: false })).toBe(
      false,
    );
    expect(
      noteFitsVariant({ modifierRefs: [] }, note, {
        id: "m",
        universal: false,
      }),
    ).toBe(true);
    expect(
      noteFitsVariant({ modifierRefs: [] }, note, { id: "u", universal: true }),
    ).toBe(false);
  });
});

describe("figureFromNote", () => {
  it("opens on the note's videos, text and tags, the first type, and the figure before it", () => {
    expect(figureFromNote({ id: 7 }, note, "type-1")).toEqual({
      name: "",
      typeId: "type-1",
      counts: 6,
      prerequisites: [7],
      description: "Lean back into a ride",
      tags: ["Course 2"],
      videoRefs: [video(100)],
      modifierRefs: [],
    });
  });
});

describe("withoutNote", () => {
  it("drops the note, and the key with the last one", () => {
    const two = { notes: [note, { ...note, id: "b" }] };
    expect(withoutNote(two, "n").notes!.map((n) => n.id)).toEqual(["b"]);
    expect("notes" in withoutNote({ notes: [note] }, "n")).toBe(false);
  });
});
