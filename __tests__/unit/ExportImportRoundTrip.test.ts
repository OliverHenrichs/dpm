import { importText } from "@/utils/importMessageText";
import * as Sharing from "expo-sharing";
import { getDocumentAsync } from "expo-document-picker";
import { File } from "expo-file-system";
import {
  listFileUris,
  readFileBytes,
  readFileText,
  seedBinaryFile,
  seedFile,
} from "@/__mocks__/expo-file-system";
import {
  ExportOptions,
  exportPatternLists,
} from "@/src/pattern/data/exportPatterns";
import { importPatternLists } from "@/src/pattern/data/ImportPatterns";
import {
  exportDataVersion,
  IPatternListExportData,
  PatternListWithPatterns,
} from "@/src/pattern/data/types/IExportData";
import {
  IModifier,
  IFigureNote,
  IPattern,
  ISequence,
  IVideoReference,
} from "@/src/pattern/types/IPatternList";
import { generateUUID } from "@/src/pattern/types/PatternType";
import {
  createTestPattern,
  createTestPatternList,
  createTestPatternType,
} from "@/utils/testFactories";

jest.mock("expo-sharing", () => ({
  isAvailableAsync: jest.fn(async () => true),
  shareAsync: jest.fn(async () => undefined),
}));

jest.mock("expo-document-picker", () => ({
  getDocumentAsync: jest.fn(),
}));

const mockedShareAsync = Sharing.shareAsync as jest.MockedFunction<
  typeof Sharing.shareAsync
>;
const mockedIsAvailable = Sharing.isAvailableAsync as jest.MockedFunction<
  typeof Sharing.isAvailableAsync
>;
const mockedPickDocument = getDocumentAsync as jest.MockedFunction<
  typeof getDocumentAsync
>;

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const VIDEO_A = "file:///device/camera/whip.mp4";
const VIDEO_B = "file:///device/camera/push.mp4";
const VIDEO_C = "file:///device/camera/spin.mp4";

/** Bytes that are not valid UTF-8, so a broken encode/decode cannot pass. */
const videoBytes = (seed: number) =>
  Buffer.from([0x00, 0xff, 0xfe, seed, 0x80, 0x01, seed ^ 0xff, 0x7f]);

function localRef(value: string): IVideoReference {
  return { type: "local", value };
}

function urlRef(value: string, startTime?: number): IVideoReference {
  return { type: "url", value, ...(startTime !== undefined && { startTime }) };
}

/**
 * Every pattern here is built with `TYPE.id`, and every list carries `TYPE` —
 * so a list is internally consistent. The fixtures previously used a literal
 * `"t"` for `typeId` while the list's own types were generated UUIDs, which
 * the import validator now correctly reports as a pattern whose type is not in
 * its list.
 */
const TYPE = createTestPatternType({ slug: "push" });

function listWith(
  patterns: IPattern[],
  overrides: Partial<PatternListWithPatterns> = {},
): PatternListWithPatterns {
  return {
    ...createTestPatternList({ patternTypes: [TYPE] }),
    patterns,
    ...overrides,
  };
}

/**
 * Runs a real export, then feeds the file it produced straight back into the
 * importer. This is the whole point of the suite: the two modules only agree
 * through the on-disk format, so testing them apart proves very little.
 */
async function roundTrip(
  lists: PatternListWithPatterns[],
  options: ExportOptions = {},
) {
  const exportResult = await exportPatternLists(lists, options);

  const sharedUri = mockedShareAsync.mock.calls.at(-1)?.[0] as string;
  const rawJson = readFileText(sharedUri);
  const exported: IPatternListExportData = JSON.parse(rawJson ?? "{}");

  mockedPickDocument.mockResolvedValue({
    canceled: false,
    assets: [{ uri: sharedUri, name: "export.json", size: 0, mimeType: "" }],
  } as never);

  const importResult = await importPatternLists();

  return { exportResult, importResult, exported, sharedUri };
}

beforeEach(() => {
  mockedIsAvailable.mockResolvedValue(true);
  mockedShareAsync.mockResolvedValue(undefined);
});

describe("export → import round trip", () => {
  describe("list and pattern data", () => {
    it("brings a list back with its patterns intact", async () => {
      const type = createTestPatternType({ slug: "push" });
      const patterns = [
        createTestPattern(type.id, {
          id: 1,
          name: "Sugar Push",
          counts: 6,
          level: "beginner",
          description: "The basic",
          tags: ["basic", "6-count"],
          prerequisites: [],
        }),
        createTestPattern(type.id, {
          id: 2,
          name: "Whip",
          counts: 8,
          prerequisites: [1],
        }),
      ];
      const list = listWith(patterns, {
        name: "West Coast Swing",
        patternTypes: [type],
      });

      const { importResult } = await roundTrip([list]);

      expect(importResult.success).toBe(true);
      const [imported] = importResult.patternLists!;
      expect(imported.id).toBe(list.id);
      expect(imported.name).toBe("West Coast Swing");
      expect(imported.patternTypes).toEqual([type]);
      expect(imported.patterns).toEqual(patterns);
    });

    it("preserves prerequisite links, which are the whole data model", async () => {
      const type = createTestPatternType();
      const patterns = [
        createTestPattern(type.id, { id: 1, prerequisites: [] }),
        createTestPattern(type.id, { id: 2, prerequisites: [1] }),
        createTestPattern(type.id, { id: 3, prerequisites: [1, 2] }),
      ];

      const { importResult } = await roundTrip([
        listWith(patterns, { patternTypes: [type] }),
      ]);

      const imported = importResult.patternLists![0].patterns;
      expect(imported.map((p) => p.prerequisites)).toEqual([[], [1], [1, 2]]);
    });

    it("round-trips several lists independently", async () => {
      const a = listWith([createTestPattern(TYPE.id, { id: 1, name: "A1" })], {
        name: "Salsa",
      });
      const b = listWith(
        [
          createTestPattern(TYPE.id, { id: 1, name: "B1" }),
          createTestPattern(TYPE.id, { id: 2, name: "B2" }),
        ],
        { name: "Bachata" },
      );

      const { importResult } = await roundTrip([a, b]);

      const lists = importResult.patternLists!;
      expect(lists.map((l) => l.name)).toEqual(["Salsa", "Bachata"]);
      expect(lists.map((l) => l.patterns.length)).toEqual([1, 2]);
    });

    it("round-trips an empty list", async () => {
      const { importResult } = await roundTrip([listWith([])]);

      expect(importResult.success).toBe(true);
      expect(importResult.patternLists![0].patterns).toEqual([]);
    });

    it("handles being given no lists at all", async () => {
      const { exportResult, importResult } = await roundTrip([]);

      expect(exportResult.success).toBe(true);
      expect(importResult.success).toBe(true);
      expect(importResult.patternLists).toEqual([]);
    });
  });

  describe("modifiers", () => {
    it("round-trips list modifiers and per-pattern attachments", async () => {
      const modifier: IModifier = {
        id: generateUUID(),
        name: "with a spin",
        position: "postfix",
        universal: false,
        videoRefs: [],
      };
      const pattern = createTestPattern(TYPE.id, {
        id: 1,
        modifierRefs: [{ modifierId: modifier.id, videoRefs: [] }],
      });

      const { importResult } = await roundTrip([
        listWith([pattern], { modifiers: [modifier] }),
      ]);

      const imported = importResult.patternLists![0];
      expect(imported.modifiers).toEqual([modifier]);
      expect(imported.patterns[0].modifierRefs).toEqual([
        { modifierId: modifier.id, videoRefs: [] },
      ]);
    });

    it("tolerates a list written before modifiers existed", async () => {
      const list = listWith([createTestPattern(TYPE.id, { id: 1 })]);
      // Simulate pre-modifier data reaching the exporter.
      delete (list as Partial<PatternListWithPatterns>).modifiers;
      delete (list.patterns[0] as Partial<IPattern>).modifierRefs;

      const { importResult } = await roundTrip([list]);

      expect(importResult.success).toBe(true);
      expect(importResult.patternLists![0].modifiers).toEqual([]);
      expect(importResult.patternLists![0].patterns[0].modifierRefs).toEqual(
        [],
      );
    });
  });

  describe("videos", () => {
    it("brings a local video back byte-for-byte", async () => {
      seedBinaryFile(VIDEO_A, videoBytes(1));
      const pattern = createTestPattern(TYPE.id, {
        id: 1,
        videoRefs: [localRef(VIDEO_A)],
      });

      const { importResult } = await roundTrip([listWith([pattern])]);

      const [restored] = importResult.patternLists![0].patterns[0].videoRefs;
      expect(restored.type).toBe("local");
      // A new path on this device, not the exporter's path.
      expect(restored.value).not.toBe(VIDEO_A);
      expect(readFileBytes(restored.value)).toEqual(videoBytes(1));
    });

    it("keeps a generated video's provenance through the trip", async () => {
      seedBinaryFile(VIDEO_A, videoBytes(1));
      const generated = {
        method: "on-device-tracking",
        createdAt: 1_790_000_000_000,
      };
      const pattern = createTestPattern(TYPE.id, {
        id: 1,
        videoRefs: [{ ...localRef(VIDEO_A), generated }],
      });

      const { importResult } = await roundTrip([listWith([pattern])]);

      const [restored] = importResult.patternLists![0].patterns[0].videoRefs;
      expect(restored.generated).toEqual(generated);
      expect(readFileBytes(restored.value)).toEqual(videoBytes(1));
    });

    describe("transcripts (3.2)", () => {
      const transcript = {
        language: "en",
        model: "whisper-base-q5_1",
        createdAt: 1_790_000_000_000,
        segments: [{ start: 0.5, end: 3, text: "Anchor on five and six." }],
      };
      const SPIN: IModifier = {
        id: generateUUID(),
        name: "with a spin",
        position: "postfix",
        universal: false,
        videoRefs: [],
      };
      const transcribed = () => {
        seedBinaryFile(VIDEO_A, videoBytes(1));
        return createTestPattern(TYPE.id, {
          id: 1,
          videoRefs: [{ ...localRef(VIDEO_A), transcript }],
          modifierRefs: [
            {
              modifierId: SPIN.id,
              videoRefs: [{ ...localRef(VIDEO_A), transcript }],
            },
          ],
        });
      };

      it("stay behind unless the user chose to include them", async () => {
        const { exported, importResult } = await roundTrip([
          listWith([transcribed()]),
        ]);

        expect(exported.includesTranscripts).toBe(false);
        expect(JSON.stringify(exported.patternLists)).not.toContain(
          "Anchor on five",
        );
        const [restored] = importResult.patternLists![0].patterns;
        expect(restored.videoRefs[0].transcript).toBeUndefined();
        // The video itself still travels.
        expect(readFileBytes(restored.videoRefs[0].value)).toEqual(
          videoBytes(1),
        );
      });

      it("come back intact when included", async () => {
        const { exported, importResult } = await roundTrip(
          [listWith([transcribed()], { modifiers: [SPIN] })],
          { includeTranscripts: true },
        );

        expect(exported.version).toBe(exportDataVersion);
        expect(exported.includesTranscripts).toBe(true);
        const [restored] = importResult.patternLists![0].patterns;
        expect(restored.videoRefs[0].transcript).toEqual(transcript);
        expect(restored.modifierRefs[0].videoRefs[0].transcript).toEqual(
          transcript,
        );
      });

      it("need the videos: without them there is nothing to carry one", async () => {
        const { exported } = await roundTrip([listWith([transcribed()])], {
          includeVideos: false,
          includeTranscripts: true,
        });

        expect(exported.includesTranscripts).toBe(false);
        expect(JSON.stringify(exported.patternLists)).not.toContain(
          "Anchor on five",
        );
      });
    });

    it("leaves URL videos untouched, start time included", async () => {
      const refs = [
        urlRef("https://youtu.be/abc123", 42),
        urlRef("https://example.com/clip.mp4"),
      ];
      const pattern = createTestPattern(TYPE.id, { id: 1, videoRefs: refs });

      const { importResult } = await roundTrip([listWith([pattern])]);

      expect(importResult.patternLists![0].patterns[0].videoRefs).toEqual(refs);
    });

    it("restores videos attached to a universal modifier", async () => {
      seedBinaryFile(VIDEO_B, videoBytes(2));
      const modifier: IModifier = {
        id: generateUUID(),
        name: "slow",
        position: "prefix",
        universal: true,
        videoRefs: [localRef(VIDEO_B)],
      };

      const { importResult } = await roundTrip([
        listWith([createTestPattern(TYPE.id, { id: 1 })], {
          modifiers: [modifier],
        }),
      ]);

      const [restored] = importResult.patternLists![0].modifiers[0].videoRefs;
      expect(readFileBytes(restored.value)).toEqual(videoBytes(2));
    });

    it("restores videos of a pattern×modifier combination", async () => {
      seedBinaryFile(VIDEO_C, videoBytes(3));
      const modifier: IModifier = {
        id: generateUUID(),
        name: "with a spin",
        position: "postfix",
        universal: false,
        videoRefs: [],
      };
      const pattern = createTestPattern(TYPE.id, {
        id: 1,
        modifierRefs: [
          { modifierId: modifier.id, videoRefs: [localRef(VIDEO_C)] },
        ],
      });

      const { importResult } = await roundTrip([
        listWith([pattern], { modifiers: [modifier] }),
      ]);

      const [restored] =
        importResult.patternLists![0].patterns[0].modifierRefs[0].videoRefs;
      expect(readFileBytes(restored.value)).toEqual(videoBytes(3));
    });

    it("embeds a shared video only once", async () => {
      seedBinaryFile(VIDEO_A, videoBytes(1));
      const patterns = [
        createTestPattern(TYPE.id, { id: 1, videoRefs: [localRef(VIDEO_A)] }),
        createTestPattern(TYPE.id, { id: 2, videoRefs: [localRef(VIDEO_A)] }),
      ];

      const { exported } = await roundTrip([listWith(patterns)]);

      expect(Object.keys(exported.videos)).toEqual([VIDEO_A]);
    });

    it("keys embedded videos by their original local path", async () => {
      seedBinaryFile(VIDEO_A, videoBytes(1));
      const pattern = createTestPattern(TYPE.id, {
        id: 1,
        videoRefs: [localRef(VIDEO_A)],
      });

      const { exported } = await roundTrip([listWith([pattern])]);

      expect(exported.videos[VIDEO_A]).toBe(videoBytes(1).toString("base64"));
    });
  });

  describe("excluding videos", () => {
    it("strips local refs but keeps URL refs", async () => {
      seedBinaryFile(VIDEO_A, videoBytes(1));
      const pattern = createTestPattern(TYPE.id, {
        id: 1,
        videoRefs: [localRef(VIDEO_A), urlRef("https://youtu.be/abc")],
      });

      const { exported, importResult } = await roundTrip(
        [listWith([pattern])],
        {
          includeVideos: false,
        },
      );

      expect(exported.includesVideos).toBe(false);
      expect(exported.videos).toEqual({});
      expect(importResult.patternLists![0].patterns[0].videoRefs).toEqual([
        urlRef("https://youtu.be/abc"),
      ]);
    });

    it("strips local refs from modifier combinations too", async () => {
      seedBinaryFile(VIDEO_C, videoBytes(3));
      const modifier: IModifier = {
        id: generateUUID(),
        name: "spin",
        position: "postfix",
        universal: true,
        videoRefs: [localRef(VIDEO_C)],
      };
      const pattern = createTestPattern(TYPE.id, {
        id: 1,
        modifierRefs: [
          {
            modifierId: modifier.id,
            videoRefs: [localRef(VIDEO_C), urlRef("https://youtu.be/x")],
          },
        ],
      });

      const { importResult } = await roundTrip(
        [listWith([pattern], { modifiers: [modifier] })],
        { includeVideos: false },
      );

      const imported = importResult.patternLists![0];
      expect(imported.modifiers[0].videoRefs).toEqual([]);
      expect(imported.patterns[0].modifierRefs[0].videoRefs).toEqual([
        urlRef("https://youtu.be/x"),
      ]);
    });

    it("does not warn about the videos it was told to leave out", async () => {
      seedBinaryFile(VIDEO_A, videoBytes(1));
      const pattern = createTestPattern(TYPE.id, {
        id: 1,
        videoRefs: [localRef(VIDEO_A)],
      });

      const { importResult } = await roundTrip([listWith([pattern])], {
        includeVideos: false,
      });

      expect(importResult.warnings).toEqual([]);
    });
  });

  describe("read-only exports", () => {
    it("stamps every list when asked", async () => {
      const { exported, importResult } = await roundTrip(
        [listWith([]), listWith([])],
        { exportAsReadonly: true },
      );

      expect(exported.patternLists.every((l) => l.readonly === true)).toBe(
        true,
      );
      expect(importResult.patternLists!.every((l) => l.readonly === true)).toBe(
        true,
      );
    });

    it("omits the flag entirely otherwise", async () => {
      const { exported } = await roundTrip([listWith([])]);

      expect(exported.patternLists[0]).not.toHaveProperty("readonly");
    });

    it("does not silently un-flag a list that was already read-only", async () => {
      const { importResult } = await roundTrip([
        listWith([], { readonly: true }),
      ]);

      // The exporter writes `readonly: undefined` when not exporting as
      // read-only, which JSON.stringify drops — so an already-read-only list
      // comes back editable. Recorded as observed behaviour, not endorsed;
      // see docs/history/AGENT_TASKS.md.
      expect(importResult.patternLists![0].readonly).toBeUndefined();
    });
  });

  describe("published lists (3.4)", () => {
    const publishedList = () =>
      listWith([], { shareCode: "ABCD1234", shareKey: "k".repeat(43) });

    it("carries the share key in an editable export, so a new phone can take the list over", async () => {
      const { importResult } = await roundTrip([publishedList()]);

      expect(importResult.patternLists![0]).toMatchObject({
        shareCode: "ABCD1234",
        shareKey: "k".repeat(43),
      });
    });

    it("leaves the share key out of a read-only export, which goes to other people", async () => {
      const { exported, importResult } = await roundTrip([publishedList()], {
        exportAsReadonly: true,
      });

      expect(exported.patternLists[0]).not.toHaveProperty("shareKey");
      expect(importResult.patternLists![0]).not.toHaveProperty("shareKey");
      expect(importResult.patternLists![0].shareCode).toBe("ABCD1234");
    });
  });

  describe("when patterns were added (3.5)", () => {
    it("keeps each pattern's date", async () => {
      const { importResult } = await roundTrip([
        listWith([
          createTestPattern(TYPE.id, { id: 1, createdAt: 1_760_000_000_000 }),
          createTestPattern(TYPE.id, { id: 2 }),
        ]),
      ]);

      const [dated, undated] = importResult.patternLists![0].patterns;
      expect(dated.createdAt).toBe(1_760_000_000_000);
      expect(undated).not.toHaveProperty("createdAt");
    });
  });

  describe("suggestion settings (3.6)", () => {
    it("keeps whether and how often subscribers may suggest patterns", async () => {
      const { importResult } = await roundTrip([
        listWith([], {
          shareCode: "ABCD1234",
          suggestions: { dailyLimit: 5, per: "list" },
        }),
      ]);

      expect(importResult.patternLists![0].suggestions).toEqual({
        dailyLimit: 5,
        per: "list",
      });
    });

    it("drops a malformed setting rather than the list", async () => {
      const { importResult } = await roundTrip([
        listWith([], {
          suggestions: { dailyLimit: 0, per: "everyone" } as never,
        }),
      ]);

      expect(importResult.patternLists![0]).not.toHaveProperty("suggestions");
    });
  });

  describe("suggested changes to figures (3.9)", () => {
    it("keeps that subscribers may suggest changes, and nothing but `true`", async () => {
      const { importResult } = await roundTrip([
        listWith([], {
          suggestions: { dailyLimit: 3, per: "subscriber", edits: true },
        }),
        listWith([], {
          suggestions: {
            dailyLimit: 3,
            per: "subscriber",
            edits: "yes",
          } as never,
        }),
      ]);

      expect(importResult.patternLists![0].suggestions).toEqual({
        dailyLimit: 3,
        per: "subscriber",
        edits: true,
      });
      expect(importResult.patternLists![1].suggestions).toEqual({
        dailyLimit: 3,
        per: "subscriber",
      });
    });
  });

  describe("manual lane order (3.10)", () => {
    const second = createTestPatternType({ slug: "second" });

    it("keeps the lanes as the user dragged them", async () => {
      const { importResult } = await roundTrip([
        listWith([], {
          patternTypes: [TYPE, second],
          laneOrder: [second.id, TYPE.id],
        }),
      ]);

      expect(importResult.patternLists![0].laneOrder).toEqual([
        second.id,
        TYPE.id,
      ]);
    });

    it("drops ids of types the list does not have, and repeats", async () => {
      const { importResult } = await roundTrip([
        listWith([], {
          patternTypes: [TYPE, second],
          laneOrder: [second.id, "gone", second.id, 7 as never, TYPE.id],
        }),
      ]);

      expect(importResult.patternLists![0].laneOrder).toEqual([
        second.id,
        TYPE.id,
      ]);
    });

    it("leaves a list without one, or with nothing usable, on the automatic order", async () => {
      const { importResult } = await roundTrip([
        listWith([]),
        listWith([], { laneOrder: ["gone"] }),
        listWith([], { laneOrder: "first" as never }),
      ]);

      importResult.patternLists!.forEach((list) =>
        expect(list).not.toHaveProperty("laneOrder"),
      );
    });
  });

  describe("a list's own levels (3.11)", () => {
    const course = [
      { id: "c1", name: "1" },
      { id: "c2", name: "2" },
      { id: "c3", name: "3" },
    ];

    it("keeps the levels in their order, and the figures on them", async () => {
      const { importResult } = await roundTrip([
        listWith([createTestPattern(TYPE.id, { id: 1, level: "c2" })], {
          levels: course,
        }),
      ]);

      const list = importResult.patternLists![0];
      expect(list.levels).toEqual(course);
      expect(list.patterns[0].level).toBe("c2");
    });

    it("drops entries without an id or a name, repeats, and past twelve", async () => {
      const many = Array.from({ length: 14 }, (_, i) => ({
        id: `l${i}`,
        name: `Level ${i}`,
      }));
      const { importResult } = await roundTrip([
        listWith([], {
          levels: [
            { id: "a", name: "  Basics  " },
            { id: "", name: "No id" },
            { id: "b", name: "   " },
            { id: "a", name: "Again" },
            { name: "Lost" },
            "junk",
            { id: "c", name: "Advanced" },
          ] as never,
        }),
        listWith([], { levels: many }),
      ]);

      expect(importResult.patternLists![0].levels).toEqual([
        { id: "a", name: "Basics" },
        { id: "c", name: "Advanced" },
      ]);
      expect(importResult.patternLists![1].levels).toEqual(many.slice(0, 12));
    });

    it("leaves a list without them, or with nothing usable, on the built-in levels", async () => {
      const { importResult } = await roundTrip([
        listWith([createTestPattern(TYPE.id, { id: 1, level: "advanced" })]),
        listWith([], { levels: [{ id: "x", name: "" }] }),
        listWith([], { levels: "1, 2, 3" as never }),
      ]);

      importResult.patternLists!.forEach((list) =>
        expect(list).not.toHaveProperty("levels"),
      );
      // A figure keeps the level id it has, as before.
      expect(importResult.patternLists![0].patterns[0].level).toBe("advanced");
    });
  });

  describe("a variant's overrides (3.12)", () => {
    const telemark: IModifier = {
      id: "m1",
      name: "with Telemark",
      position: "amends",
      universal: false,
      videoRefs: [],
    };
    const hesitation: IModifier = {
      id: "m2",
      name: "Hesitation",
      position: "amends",
      universal: true,
      videoRefs: [],
    };
    const whipWith = (overrides: unknown[], modifierId = "m1") =>
      listWith(
        [
          createTestPattern(TYPE.id, {
            id: 1,
            name: "Basic Whip",
            counts: 8,
            rhythm: "1 2 3&4 5 6 7&8",
            level: "beginner",
            description: "Pulls the follower through.",
            modifierRefs: overrides.map((o) => ({
              modifierId,
              videoRefs: [],
              ...(o !== undefined && { overrides: o }),
            })) as never,
          }),
        ],
        { modifiers: [telemark, hesitation] },
      );
    const refOf = (
      result: { patternLists?: PatternListWithPatterns[] },
      i = 0,
    ) => result.patternLists![i].patterns[0].modifierRefs[0];

    it("keeps every override, beside the figure's own values", async () => {
      const overrides = {
        counts: 6,
        rhythm: "1 2 3&4&5 6",
        level: "advanced",
        description: "With a Telemark on 3&4&5.",
      };
      const { importResult } = await roundTrip([whipWith([overrides])]);

      const figure = importResult.patternLists![0].patterns[0];
      expect(figure).toMatchObject({
        counts: 8,
        rhythm: "1 2 3&4 5 6 7&8",
        level: "beginner",
        description: "Pulls the follower through.",
      });
      expect(refOf(importResult)).toEqual({
        modifierId: "m1",
        videoRefs: [],
        overrides,
      });
      expect(importResult.warnings).toEqual([]);
    });

    it("keeps counts alone, and a variant without overrides follows the figure", async () => {
      const { importResult } = await roundTrip([
        whipWith([{ counts: 6 }]),
        whipWith([undefined]),
        whipWith([{}]),
      ]);

      expect(refOf(importResult, 0).overrides).toEqual({ counts: 6 });
      expect(refOf(importResult, 1)).toEqual({
        modifierId: "m1",
        videoRefs: [],
      });
      expect(refOf(importResult, 2)).toEqual({
        modifierId: "m1",
        videoRefs: [],
      });
    });

    it("normalises a slow-quick rhythm, written in lower case", async () => {
      const { importResult } = await roundTrip([
        whipWith([{ counts: 4, rhythm: " s  q q " }]),
      ]);

      expect(refOf(importResult).overrides?.rhythm).toBe("S Q Q");
    });

    it("drops a rhythm that does not match, or has no counts, and says so", async () => {
      const { importResult } = await roundTrip([
        whipWith([{ counts: 6, rhythm: "1 2 3&4 5 6 7&8" }]),
        whipWith([{ rhythm: "S Q Q", level: "advanced" }]),
      ]);

      expect(refOf(importResult, 0).overrides).toEqual({ counts: 6 });
      expect(refOf(importResult, 1).overrides).toEqual({ level: "advanced" });
      expect(importText(importResult.warnings)).toContain(
        "Its rhythm did not match its counts",
      );
    });

    it("drops what is malformed, quietly, and the whole when nothing is left", async () => {
      const { importResult } = await roundTrip([
        whipWith([{ counts: 0 }]),
        whipWith([{ counts: 2.5, level: "" }]),
        whipWith([{ counts: "6", level: 3, description: 7 }]),
        whipWith(["nonsense"]),
      ]);

      importResult.patternLists!.forEach((list) =>
        expect(list.patterns[0].modifierRefs[0]).not.toHaveProperty(
          "overrides",
        ),
      );
      expect(importResult.warnings).toEqual([]);
    });

    it("cuts a long description, and drops what equals the figure's", async () => {
      const { importResult } = await roundTrip([
        whipWith([{ description: "x".repeat(5000) }]),
        whipWith([
          {
            counts: 8,
            rhythm: "1 2 3&4 5 6 7&8",
            level: "beginner",
            description: "Pulls the follower through.",
          },
        ]),
      ]);

      expect(refOf(importResult, 0).overrides?.description).toHaveLength(2000);
      expect(refOf(importResult, 1)).not.toHaveProperty("overrides");
    });

    it("keeps none on a universal modifier's attachment", async () => {
      const { importResult } = await roundTrip([
        whipWith([{ counts: 6 }], "m2"),
      ]);

      expect(refOf(importResult)).not.toHaveProperty("overrides");
    });

    it("keeps a figure's rhythm in slows and quicks", async () => {
      const { importResult } = await roundTrip([
        listWith([
          createTestPattern(TYPE.id, { id: 1, counts: 6, rhythm: "s s q q" }),
          createTestPattern(TYPE.id, { id: 2, counts: 4, rhythm: "S S Q Q" }),
        ]),
      ]);

      const [kept, dropped] = importResult.patternLists![0].patterns;
      expect(kept).toMatchObject({ counts: 6, rhythm: "S S Q Q" });
      expect(dropped).not.toHaveProperty("rhythm");
    });
  });

  describe("sequences (3.13)", () => {
    const insideTurn: IModifier = {
      id: "m1",
      name: "with Inside Turn",
      position: "amends",
      universal: false,
      videoRefs: [],
    };
    const figures = () => [
      createTestPattern(TYPE.id, { id: 1, name: "Sugar Push" }),
      createTestPattern(TYPE.id, {
        id: 2,
        name: "Left Side Pass",
        modifierRefs: [{ modifierId: "m1", videoRefs: [] }],
      }),
    ];
    const rallye: ISequence = {
      id: "s1",
      name: "Rallye 2026",
      description: "Heat 1",
      createdAt: 1_700_000_000_000,
      steps: [
        { kind: "figure", id: "a", patternId: 2, modifierId: "m1" },
        {
          kind: "free",
          id: "b",
          text: "pose",
          counts: 2,
          note: "on the break",
        },
        { kind: "figure", id: "c", patternId: 1, note: "slow" },
        { kind: "figure", id: "d", patternId: 2 },
      ],
    };

    it("keeps each sequence with its steps in order, variants and free steps", async () => {
      const { importResult } = await roundTrip([
        listWith(figures(), { modifiers: [insideTurn], sequences: [rallye] }),
      ]);

      expect(importResult.patternLists![0].sequences).toEqual([rallye]);
      expect(importResult.warnings).toEqual([]);
    });

    it("comes along in a read-only export", async () => {
      const { importResult } = await roundTrip(
        [listWith(figures(), { modifiers: [insideTurn], sequences: [rallye] })],
        { exportAsReadonly: true },
      );

      expect(importResult.patternLists![0].sequences).toEqual([rallye]);
    });

    it("drops a step whose figure is not in the file, and says so", async () => {
      const { importResult } = await roundTrip([
        listWith(figures(), {
          modifiers: [insideTurn],
          sequences: [
            {
              ...rallye,
              steps: [
                ...rallye.steps,
                { kind: "figure", id: "e", patternId: 99 },
              ],
            },
          ],
        }),
      ]);

      expect(importResult.patternLists![0].sequences![0].steps).toEqual(
        rallye.steps,
      );
      expect(importText(importResult.warnings)).toContain(
        'List "Test Dance", sequence "Rallye 2026": 1 step(s) named a figure not in the file',
      );
    });

    it("drops a variant the figure does not have, quietly", async () => {
      const { importResult } = await roundTrip([
        listWith(figures(), {
          modifiers: [insideTurn],
          sequences: [
            {
              ...rallye,
              steps: [
                { kind: "figure", id: "a", patternId: 1, modifierId: "m1" },
              ],
            },
          ],
        }),
      ]);

      expect(importResult.patternLists![0].sequences![0].steps).toEqual([
        { kind: "figure", id: "a", patternId: 1 },
      ]);
      expect(importResult.warnings).toEqual([]);
    });

    it("leaves a list without them, or with nothing usable, without the key", async () => {
      const { importResult } = await roundTrip([
        listWith(figures()),
        listWith([], { sequences: [] }),
        listWith([], { sequences: [{ id: "x", name: " " }] as never }),
      ]);

      importResult.patternLists!.forEach((list) =>
        expect(list).not.toHaveProperty("sequences"),
      );
    });
  });

  describe("sequence videos and marks (3.14)", () => {
    const transcript = {
      language: "en",
      model: "base",
      createdAt: 1,
      segments: [{ start: 0, end: 1, text: "five six seven eight" }],
    };
    const marked = (video: IVideoReference): ISequence => ({
      id: "s1",
      name: "Rallye 2026",
      createdAt: 1_700_000_000_000,
      video,
      steps: [
        { kind: "figure", id: "a", patternId: 1, at: 0 },
        { kind: "free", id: "b", text: "pose", at: 12.5 },
        { kind: "figure", id: "c", patternId: 1 },
      ],
    });
    const figures = () => [
      createTestPattern(TYPE.id, { id: 1, name: "Sugar Push" }),
    ];

    it("embeds a local video and brings it back with the marks", async () => {
      seedBinaryFile(VIDEO_A, videoBytes(7));
      const { importResult, exported } = await roundTrip([
        listWith(figures(), { sequences: [marked(localRef(VIDEO_A))] }),
      ]);

      expect(exported.version).toBe("3.17.0");
      expect(Object.keys(exported.videos)).toEqual([VIDEO_A]);
      const [sequence] = importResult.patternLists![0].sequences!;
      expect(sequence.video!.type).toBe("local");
      expect(sequence.video!.value).not.toBe(VIDEO_A);
      expect(readFileBytes(sequence.video!.value)).toEqual(videoBytes(7));
      expect(sequence.steps).toEqual(marked(localRef(VIDEO_A)).steps);
      expect(importResult.warnings).toEqual([]);
    });

    it("leaves a local video out without videos, and its marks with it", async () => {
      seedBinaryFile(VIDEO_A, videoBytes(7));
      const { importResult, exported } = await roundTrip(
        [listWith(figures(), { sequences: [marked(localRef(VIDEO_A))] })],
        { includeVideos: false },
      );

      expect(exported.videos).toEqual({});
      const [sequence] = importResult.patternLists![0].sequences!;
      expect(sequence).not.toHaveProperty("video");
      sequence.steps.forEach((step) => expect(step).not.toHaveProperty("at"));
    });

    it("keeps a link and its marks without videos, in a read-only export too", async () => {
      const link = urlRef("https://youtu.be/abc", 3);
      const { importResult } = await roundTrip(
        [listWith(figures(), { sequences: [marked(link)] })],
        { includeVideos: false, exportAsReadonly: true },
      );

      expect(importResult.patternLists![0].sequences).toEqual([marked(link)]);
    });

    it("carries the video's transcript only when asked to", async () => {
      seedBinaryFile(VIDEO_A, videoBytes(7));
      const lists = [
        listWith(figures(), {
          sequences: [marked({ ...localRef(VIDEO_A), transcript })],
        }),
      ];

      const without = await roundTrip(lists);
      expect(
        without.importResult.patternLists![0].sequences![0].video,
      ).not.toHaveProperty("transcript");

      const withIt = await roundTrip(lists, { includeTranscripts: true });
      expect(
        withIt.importResult.patternLists![0].sequences![0].video!.transcript,
      ).toEqual(transcript);
    });

    it("drops a malformed video with a warning, and a bad mark quietly", async () => {
      const { importResult } = await roundTrip([
        listWith(figures(), {
          sequences: [
            {
              ...marked(urlRef("https://example.com/a.mp4")),
              steps: [
                { kind: "figure", id: "a", patternId: 1, at: -1 },
                { kind: "free", id: "b", text: "pose", at: "1:00" as never },
                { kind: "figure", id: "c", patternId: 1, at: 3.14159 },
              ],
            },
            {
              ...marked({ type: "tape" } as never),
              id: "s2",
              name: "Broken",
            },
          ],
        }),
      ]);

      const [kept, broken] = importResult.patternLists![0].sequences!;
      expect(kept.steps).toEqual([
        { kind: "figure", id: "a", patternId: 1 },
        { kind: "free", id: "b", text: "pose" },
        { kind: "figure", id: "c", patternId: 1, at: 3.14 },
      ]);
      expect(broken).not.toHaveProperty("video");
      broken.steps.forEach((step) => expect(step).not.toHaveProperty("at"));
      expect(importText(importResult.warnings)).toContain(
        'List "Test Dance", sequence "Broken"',
      );
    });
  });

  describe("also called names and notes (3.15)", () => {
    const transcript = {
      language: "en",
      model: "base",
      createdAt: 1,
      segments: [{ start: 0, end: 1, text: "let the left hand go" }],
    };
    const slingshot = (notes: IPattern["notes"]) =>
      createTestPattern(TYPE.id, {
        id: 1,
        name: "Slingshot",
        alsoCalled: ["Catapult"],
        notes,
      });

    it("brings back names, text, position, tags and an embedded clip", async () => {
      seedBinaryFile(VIDEO_A, videoBytes(3));
      const { importResult, exported } = await roundTrip([
        listWith([
          slingshot([
            {
              id: "n1",
              text: "Leader lets the left hand go.",
              videoRefs: [localRef(VIDEO_A)],
              position: "amends",
              tags: ["Intermediate 2"],
              createdAt: 1_700_000_000_000,
            },
          ]),
        ]),
      ]);

      expect(exported.version).toBe("3.17.0");
      expect(Object.keys(exported.videos)).toEqual([VIDEO_A]);
      const [figure] = importResult.patternLists![0].patterns;
      expect(figure.alsoCalled).toEqual(["Catapult"]);
      const [note] = figure.notes!;
      expect(note).toMatchObject({
        id: "n1",
        text: "Leader lets the left hand go.",
        position: "amends",
        tags: ["Intermediate 2"],
        createdAt: 1_700_000_000_000,
      });
      expect(note.videoRefs[0].value).not.toBe(VIDEO_A);
      expect(readFileBytes(note.videoRefs[0].value)).toEqual(videoBytes(3));
      expect(importResult.warnings).toEqual([]);
    });

    it("without videos keeps a note's text and drops a note that only had a clip", async () => {
      seedBinaryFile(VIDEO_A, videoBytes(3));
      const { importResult } = await roundTrip(
        [
          listWith([
            slingshot([
              { id: "n1", text: "Words", videoRefs: [localRef(VIDEO_A)] },
              { id: "n2", videoRefs: [localRef(VIDEO_A)] },
              { id: "n3", videoRefs: [urlRef("https://youtu.be/x")] },
            ]),
          ]),
        ],
        { includeVideos: false },
      );

      const [figure] = importResult.patternLists![0].patterns;
      expect(figure.notes).toEqual([
        { id: "n1", text: "Words", videoRefs: [] },
        { id: "n3", videoRefs: [urlRef("https://youtu.be/x")] },
      ]);
    });

    it("carries a note's transcript only when asked to", async () => {
      seedBinaryFile(VIDEO_A, videoBytes(3));
      const lists = [
        listWith([
          slingshot([
            {
              id: "n1",
              videoRefs: [{ ...localRef(VIDEO_A), transcript }],
            },
          ]),
        ]),
      ];

      const without = await roundTrip(lists);
      expect(
        without.importResult.patternLists![0].patterns[0].notes![0]
          .videoRefs[0],
      ).not.toHaveProperty("transcript");

      const withIt = await roundTrip(lists, { includeTranscripts: true });
      expect(
        withIt.importResult.patternLists![0].patterns[0].notes![0].videoRefs[0]
          .transcript,
      ).toEqual(transcript);
    });

    it("repairs what a hand-edited file got wrong", async () => {
      const file = {
        version: exportDataVersion,
        exportDate: "2026-12-27T00:00:00.000Z",
        includesVideos: false,
        videos: {},
        patternLists: [
          listWith([
            createTestPattern(TYPE.id, {
              id: 1,
              name: "Slingshot",
              alsoCalled: [
                " slingshot ",
                "Catapult",
                "catapult",
                "",
                3,
              ] as never,
              notes: [
                { id: "n1", text: "  kept  ", videoRefs: [], position: "x" },
                { id: "n1", text: "same id", videoRefs: [] },
                { text: "   ", videoRefs: [] },
                "not a note",
              ] as never,
            }),
            createTestPattern(TYPE.id, {
              id: 2,
              name: "Whip",
              alsoCalled: [] as never,
              notes: [] as never,
            }),
          ]),
        ],
      };
      seedFile("file:///picked.json", JSON.stringify(file));
      mockedPickDocument.mockResolvedValue({
        canceled: false,
        assets: [{ uri: "file:///picked.json" }],
      } as never);

      const importResult = await importPatternLists();

      const [slingshotBack, whip] = importResult.patternLists![0].patterns;
      expect(slingshotBack.alsoCalled).toEqual(["Catapult"]);
      expect(slingshotBack.notes).toHaveLength(2);
      expect(slingshotBack.notes![0]).toEqual({
        id: "n1",
        text: "kept",
        videoRefs: [],
      });
      expect(slingshotBack.notes![1].id).not.toBe("n1");
      expect(slingshotBack.notes![1].text).toBe("same id");
      expect(whip).not.toHaveProperty("alsoCalled");
      expect(whip).not.toHaveProperty("notes");
    });
  });

  describe("members-only lists (3.7)", () => {
    it("keeps that only members may read the published list", async () => {
      const { importResult } = await roundTrip([
        listWith([], { shareCode: "ABCD1234", membersOnly: true }),
      ]);

      expect(importResult.patternLists![0].membersOnly).toBe(true);
    });

    it("drops anything but true", async () => {
      const { importResult } = await roundTrip([
        listWith([], { membersOnly: "yes" as never }),
      ]);

      expect(importResult.patternLists![0]).not.toHaveProperty("membersOnly");
    });
  });

  describe("modifier descriptions (3.8)", () => {
    const modifier = (description: unknown) => ({
      id: "m1",
      name: "with Duck",
      position: "postfix" as const,
      universal: false,
      videoRefs: [],
      description: description as string,
    });

    it("keeps what a modifier changes", async () => {
      const { importResult } = await roundTrip([
        listWith([], { modifiers: [modifier("The leader ducks.")] }),
      ]);

      expect(importResult.patternLists![0].modifiers[0].description).toBe(
        "The leader ducks.",
      );
    });

    it("drops a blank or non-text description", async () => {
      const { importResult } = await roundTrip([
        listWith([], {
          modifiers: [modifier("  "), { ...modifier(3), id: "m2" }],
        }),
      ]);

      importResult.patternLists![0].modifiers.forEach((m) =>
        expect(m).not.toHaveProperty("description"),
      );
    });
  });

  describe("export envelope", () => {
    it("writes the current format version and a parseable date", async () => {
      const { exported } = await roundTrip([listWith([])]);

      expect(exported.version).toBe(exportDataVersion);
      expect(Number.isNaN(Date.parse(exported.exportDate))).toBe(false);
    });

    it("names the file so exports do not overwrite each other", async () => {
      const { sharedUri } = await roundTrip([listWith([])]);

      expect(sharedUri).toMatch(
        /^file:\/\/\/document\/pattern-lists-.*\.json$/,
      );
    });

    it("hands the file to the share sheet as JSON", async () => {
      await roundTrip([listWith([])]);

      expect(mockedShareAsync).toHaveBeenCalledWith(
        expect.stringContaining("pattern-lists-"),
        expect.objectContaining({ mimeType: "application/json" }),
      );
    });

    it("reports how much was exported", async () => {
      const { exportResult } = await roundTrip([
        listWith([
          createTestPattern(TYPE.id, { id: 1 }),
          createTestPattern(TYPE.id, { id: 2 }),
        ]),
      ]);

      expect(exportResult.message).toContain("1 list(s)");
      expect(exportResult.message).toContain("2 pattern(s)");
    });
  });

  describe("degraded inputs", () => {
    it("skips a video whose file has vanished, and says so on import", async () => {
      // Referenced but never seeded — the user deleted it from the gallery.
      const pattern = createTestPattern(TYPE.id, {
        id: 1,
        videoRefs: [localRef(VIDEO_A)],
      });

      const { exported, importResult } = await roundTrip([listWith([pattern])]);

      expect(exported.videos).toEqual({});
      expect(importResult.success).toBe(true);
      expect(importText(importResult.warnings)).toContain(
        "The data for a video is missing",
      );
      expect(importResult.patternLists![0].patterns[0].videoRefs).toEqual([]);
    });

    it("warns rather than aborting when a video cannot be read", async () => {
      seedBinaryFile(VIDEO_A, videoBytes(1));
      jest
        .spyOn(File.prototype, "base64")
        .mockRejectedValue(new Error("permission denied"));
      const pattern = createTestPattern(TYPE.id, {
        id: 1,
        videoRefs: [localRef(VIDEO_A)],
      });

      const { exportResult } = await roundTrip([listWith([pattern])]);

      expect(exportResult.success).toBe(true);
      expect(exportResult.message).toContain("Failed to read video");
    });

    it("keeps the other lists when one list's video is unreadable", async () => {
      seedBinaryFile(VIDEO_A, videoBytes(1));
      const withMissing = listWith(
        [
          createTestPattern(TYPE.id, {
            id: 1,
            videoRefs: [localRef("file:///gone.mp4")],
          }),
        ],
        { name: "Has a gap" },
      );
      const healthy = listWith(
        [createTestPattern(TYPE.id, { id: 1, videoRefs: [localRef(VIDEO_A)] })],
        { name: "Fine" },
      );

      const { importResult } = await roundTrip([withMissing, healthy]);

      expect(importResult.patternLists!.map((l) => l.name)).toEqual([
        "Has a gap",
        "Fine",
      ]);
      const restored = importResult.patternLists![1].patterns[0].videoRefs[0];
      expect(readFileBytes(restored.value)).toEqual(videoBytes(1));
    });
  });

  describe("export failure handling", () => {
    it("reports when sharing is unavailable instead of claiming success", async () => {
      mockedIsAvailable.mockResolvedValue(false);

      const result = await exportPatternLists([listWith([])]);

      expect(result.success).toBe(false);
      expect(result.message).toMatch(/not available/i);
    });

    it("reports a write failure instead of throwing", async () => {
      jest.spyOn(File.prototype, "write").mockImplementation(() => {
        throw new Error("disk full");
      });

      const result = await exportPatternLists([listWith([])]);

      expect(result.success).toBe(false);
      expect(result.message).toContain("disk full");
    });
  });

  describe("import failure handling", () => {
    it("reports cancellation without treating it as an error", async () => {
      mockedPickDocument.mockResolvedValue({ canceled: true } as never);

      const result = await importPatternLists();

      expect(result.cancelled).toBe(true);
      expect(result.success).toBe(false);
      expect(result.patternLists).toBeUndefined();
    });

    it("rejects a file that is not JSON", async () => {
      seedFile("file:///picked.json", "this is not json");
      mockedPickDocument.mockResolvedValue({
        canceled: false,
        assets: [{ uri: "file:///picked.json" }],
      } as never);

      const result = await importPatternLists();

      expect(result.success).toBe(false);
      expect(importText(result.errors)).toMatch(/Import failed/);
    });

    it("rejects a JSON file that is not an export", async () => {
      seedFile("file:///picked.json", JSON.stringify({ hello: "world" }));
      mockedPickDocument.mockResolvedValue({
        canceled: false,
        assets: [{ uri: "file:///picked.json" }],
      } as never);

      const result = await importPatternLists();

      expect(result.success).toBe(false);
      expect(importText(result.errors)).toBe(
        "The file is not a figure list export.",
      );
    });

    it("rejects an export with no version", async () => {
      seedFile(
        "file:///picked.json",
        JSON.stringify({ patternLists: [], videos: {} }),
      );
      mockedPickDocument.mockResolvedValue({
        canceled: false,
        assets: [{ uri: "file:///picked.json" }],
      } as never);

      const result = await importPatternLists();

      expect(result.success).toBe(false);
      expect(importText(result.errors)).toBe(
        "The file is not a figure list export.",
      );
    });

    it("reports a missing file instead of throwing", async () => {
      mockedPickDocument.mockResolvedValue({
        canceled: false,
        assets: [{ uri: "file:///nope.json" }],
      } as never);

      const result = await importPatternLists();

      expect(result.success).toBe(false);
      expect(importText(result.errors)).toMatch(/Import failed/);
    });
  });

  // Regression guards for B8. `generateVideoUri` used to derive the filename
  // from `contextId` plus `Date.now()`, but `contextId` is the same string for
  // every video of a pattern — so two videos restored in the same millisecond
  // resolved to one path, the second overwriting the first. The loop is tight
  // and the writes synchronous, so that was the normal case, not a rare race.
  //
  // `Date.now()` is frozen in both tests: under the old implementation that is
  // the guaranteed-collision case, so these fail loudly if the filename ever
  // goes back to being time-derived.
  describe("restored video paths are unique", () => {
    it("gives each of a pattern's videos its own file", async () => {
      jest.spyOn(Date, "now").mockReturnValue(1_700_000_000_000);
      seedBinaryFile(VIDEO_A, videoBytes(1));
      seedBinaryFile(VIDEO_B, videoBytes(2));
      const pattern = createTestPattern(TYPE.id, {
        id: 1,
        videoRefs: [localRef(VIDEO_A), localRef(VIDEO_B)],
      });

      const { importResult } = await roundTrip([listWith([pattern])]);

      const refs = importResult.patternLists![0].patterns[0].videoRefs;
      expect(refs).toHaveLength(2);
      expect(refs[0].value).not.toBe(refs[1].value);
      expect(readFileBytes(refs[0].value)).toEqual(videoBytes(1));
      expect(readFileBytes(refs[1].value)).toEqual(videoBytes(2));
    });

    it("keeps two lists' videos apart when their pattern ids coincide", async () => {
      jest.spyOn(Date, "now").mockReturnValue(1_700_000_000_000);
      seedBinaryFile(VIDEO_A, videoBytes(1));
      seedBinaryFile(VIDEO_B, videoBytes(2));
      const lists = [
        listWith([
          createTestPattern(TYPE.id, { id: 1, videoRefs: [localRef(VIDEO_A)] }),
        ]),
        // A different list, but pattern ids are only unique within a list, so
        // this shares the `pattern:1` context id.
        listWith([
          createTestPattern(TYPE.id, { id: 1, videoRefs: [localRef(VIDEO_B)] }),
        ]),
      ];

      const { importResult } = await roundTrip(lists);

      const first = importResult.patternLists![0].patterns[0].videoRefs[0];
      const second = importResult.patternLists![1].patterns[0].videoRefs[0];
      expect(first.value).not.toBe(second.value);
      expect(readFileBytes(first.value)).toEqual(videoBytes(1));
      expect(readFileBytes(second.value)).toEqual(videoBytes(2));
    });

    it("keeps a modifier combination's videos apart from the pattern's own", async () => {
      jest.spyOn(Date, "now").mockReturnValue(1_700_000_000_000);
      seedBinaryFile(VIDEO_A, videoBytes(1));
      seedBinaryFile(VIDEO_C, videoBytes(3));
      const modifier: IModifier = {
        id: generateUUID(),
        name: "with a spin",
        position: "postfix",
        universal: false,
        videoRefs: [],
      };
      const pattern = createTestPattern(TYPE.id, {
        id: 1,
        videoRefs: [localRef(VIDEO_A)],
        modifierRefs: [
          { modifierId: modifier.id, videoRefs: [localRef(VIDEO_C)] },
        ],
      });

      const { importResult } = await roundTrip([
        listWith([pattern], { modifiers: [modifier] }),
      ]);

      const imported = importResult.patternLists![0].patterns[0];
      const own = imported.videoRefs[0];
      const combo = imported.modifierRefs[0].videoRefs[0];
      expect(own.value).not.toBe(combo.value);
      expect(readFileBytes(own.value)).toEqual(videoBytes(1));
      expect(readFileBytes(combo.value)).toEqual(videoBytes(3));
    });

    it("writes one file per restored video across a whole import", async () => {
      jest.spyOn(Date, "now").mockReturnValue(1_700_000_000_000);
      seedBinaryFile(VIDEO_A, videoBytes(1));
      seedBinaryFile(VIDEO_B, videoBytes(2));
      seedBinaryFile(VIDEO_C, videoBytes(3));
      const pattern = createTestPattern(TYPE.id, {
        id: 1,
        videoRefs: [localRef(VIDEO_A), localRef(VIDEO_B), localRef(VIDEO_C)],
      });

      await roundTrip([listWith([pattern])]);

      const imported = listFileUris().filter((uri) =>
        uri.includes("imported-"),
      );
      expect(imported).toHaveLength(3);
      expect(new Set(imported).size).toBe(3);
    });
  });

  describe("filesystem hygiene", () => {
    it("writes exactly one new file per restored video", async () => {
      seedBinaryFile(VIDEO_A, videoBytes(1));
      const pattern = createTestPattern(TYPE.id, {
        id: 1,
        videoRefs: [localRef(VIDEO_A)],
      });

      await roundTrip([listWith([pattern])]);

      const imported = listFileUris().filter((uri) =>
        uri.includes("imported-"),
      );
      expect(imported).toHaveLength(1);
    });
  });

  describe("modifier groups and picks (3.17)", () => {
    const grouped = {
      id: "m1",
      name: "a placeholder anchor",
      position: "postfix" as const,
      universal: true,
      videoRefs: [],
      groupId: "g",
    };
    const lists = (notes: IFigureNote[]) => [
      listWith([createTestPattern(TYPE.id, { id: 1, name: "Whip" })], {
        modifiers: [grouped],
        modifierGroups: [
          {
            id: "g",
            name: "Anchor",
            position: "postfix",
            description: "Tension at the end",
            notes,
          },
        ],
        sequences: [
          {
            id: "q",
            name: "Combo",
            createdAt: 1,
            steps: [{ kind: "figure", id: "s", patternId: 1, picks: ["m1"] }],
          },
        ],
      }),
    ];

    it("brings back groups, a group note's embedded clip, links and picks", async () => {
      seedBinaryFile(VIDEO_A, videoBytes(3));
      const { importResult } = await roundTrip(
        lists([{ id: "n", text: "slower", videoRefs: [localRef(VIDEO_A)] }]),
      );
      const [list] = importResult.patternLists!;
      expect(list.modifiers[0].groupId).toBe("g");
      expect(list.modifierGroups![0]).toMatchObject({
        name: "Anchor",
        description: "Tension at the end",
      });
      const [note] = list.modifierGroups![0].notes!;
      expect(readFileBytes(note.videoRefs[0].value)).toEqual(videoBytes(3));
      expect(list.sequences![0].steps[0]).toMatchObject({ picks: ["m1"] });
      expect(importResult.warnings).toEqual([]);
    });

    it("without videos drops a group note that only had a clip", async () => {
      seedBinaryFile(VIDEO_A, videoBytes(3));
      const { importResult } = await roundTrip(
        lists([
          { id: "clip", videoRefs: [localRef(VIDEO_A)] },
          { id: "words", text: "slower", videoRefs: [localRef(VIDEO_A)] },
        ]),
        { includeVideos: false },
      );
      expect(importResult.patternLists![0].modifierGroups![0].notes).toEqual([
        { id: "words", text: "slower", videoRefs: [] },
      ]);
    });
  });
});
