import {
  cleanAlsoCalled,
  mapNoteVideos,
  MAX_ALSO_CALLED,
  textMatch,
} from "@/src/pattern/notes/notes";
import { IFigureNote, IVideoReference } from "@/src/pattern/types/IPatternList";

const local: IVideoReference = { type: "local", value: "file:///a.mp4" };
const online: IVideoReference = { type: "url", value: "https://youtu.be/a" };

describe("cleanAlsoCalled", () => {
  it("trims, keeps each name once ignoring case, and never the figure's own", () => {
    expect(
      cleanAlsoCalled(
        [" Catapult ", "catapult", "", "  ", "SLINGSHOT", "Sling", 3],
        "Slingshot",
      ),
    ).toEqual(["Catapult", "Sling"]);
  });

  it("is absent when nothing is left", () => {
    expect(cleanAlsoCalled([" ", "slingshot"], "Slingshot")).toBeUndefined();
    expect(cleanAlsoCalled(undefined, "Slingshot")).toBeUndefined();
  });

  it("keeps at most the limit, and cuts a long name", () => {
    const names = Array.from({ length: 15 }, (_, i) => `Name ${i}`);
    expect(cleanAlsoCalled(names, "X")).toHaveLength(MAX_ALSO_CALLED);
    expect(cleanAlsoCalled(["a".repeat(150)], "X")![0]).toHaveLength(100);
  });
});

describe("textMatch", () => {
  const notes: IFigureNote[] = [
    { id: "old", text: "Leader lets the left hand go.", videoRefs: [] },
    {
      id: "new",
      text: "A long line before the words. Then the LEFT HAND lets go, and the follower lowers and leans back into counterbalance.",
      videoRefs: [],
    },
  ];
  const slingshot = { name: "Slingshot", alsoCalled: ["Catapult"], notes };

  it("matches the name first, ignoring case", () => {
    expect(textMatch(slingshot, "sling")).toEqual({ kind: "name" });
    expect(textMatch(slingshot, "")).toEqual({ kind: "name" });
  });

  it("then another name", () => {
    expect(textMatch(slingshot, "CATA")).toEqual({
      kind: "alsoCalled",
      name: "Catapult",
    });
  });

  it("then the newest note's text, as a one-line excerpt", () => {
    const match = textMatch(slingshot, "left hand");
    expect(match).toMatchObject({ kind: "note", noteId: "new" });
    expect(match).toHaveProperty("excerpt");
    const { excerpt } = match as { excerpt: string };
    expect(excerpt).toContain("LEFT HAND");
    expect(excerpt.startsWith("…")).toBe(true);
    expect(excerpt.endsWith("…")).toBe(true);
  });

  it("does not match what is nowhere", () => {
    expect(textMatch(slingshot, "whip")).toBeUndefined();
    expect(textMatch({ name: "Whip" }, "hand")).toBeUndefined();
  });
});

describe("mapNoteVideos", () => {
  it("maps each note's videos and drops a note left empty", () => {
    const figure = {
      notes: [
        { id: "a", videoRefs: [local] },
        { id: "b", text: "Words", videoRefs: [local] },
        { id: "c", videoRefs: [local, online] },
      ],
    };
    const keepOnline = (refs: IVideoReference[]) =>
      refs.filter((r) => r.type === "url");
    expect(mapNoteVideos(figure, keepOnline).notes).toEqual([
      { id: "b", text: "Words", videoRefs: [] },
      { id: "c", videoRefs: [online] },
    ]);
  });

  it("drops the key when no note is left, and leaves a figure without notes alone", () => {
    const none = (_refs: IVideoReference[]) => [];
    expect(
      mapNoteVideos({ notes: [{ id: "a", videoRefs: [local] }] }, none),
    ).not.toHaveProperty("notes");
    const plain: { name: string; notes?: IFigureNote[] } = { name: "Whip" };
    expect(mapNoteVideos(plain, none)).toBe(plain);
  });
});
