import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  subscribeToSharedList,
  syncPublishedList,
} from "@/src/firebase/FirebaseListService";
import { usePatternCrud } from "@/src/pattern/list/hooks/usePatternCrud";
import {
  IModifier,
  IPattern,
  IPatternList,
  ISequence,
} from "@/src/pattern/types/IPatternList";
import { generateUUID } from "@/src/pattern/types/PatternType";
import { MAX_SEQUENCES } from "@/src/pattern/sequences/sequences";
import {
  createTestPattern,
  createTestPatternList,
} from "@/utils/testFactories";
import {
  act,
  renderHookWithProviders,
  waitFor,
} from "@/utils/renderWithProviders";

// `subscribeToSharedList` is mocked too: setting a shareCode activates the
// provider's live-subscription hook, and a missing export there surfaces as an
// unhelpful "window.dispatchEvent is not a function" from React's error
// reporting rather than as the TypeError it really is.
jest.mock("@/src/firebase/FirebaseListService", () => ({
  syncPublishedList: jest.fn(),
  subscribeToSharedList: jest.fn(),
}));

const mockedSync = syncPublishedList as jest.MockedFunction<
  typeof syncPublishedList
>;

// `clearMocks` wipes the factory's implementation as well as its call log, and
// the production code calls `.catch()` on what this returns — so the resolved
// value has to be re-established per test, not just declared in the factory.
beforeEach(() => {
  mockedSync.mockResolvedValue(undefined);
  (subscribeToSharedList as jest.Mock).mockReturnValue(() => {});
});

const TYPE_ID = "type-1";

const pattern = (id: number, overrides: Partial<IPattern> = {}) =>
  createTestPattern(TYPE_ID, { id, name: `P${id}`, ...overrides });

const modifier = (name = "with a spin"): IModifier => ({
  id: generateUUID(),
  name,
  position: "postfix",
  universal: false,
  videoRefs: [],
});

/**
 * Mounts the hook against a seeded active list and waits for the provider's
 * initial storage load to land, so tests act on real state rather than on the
 * empty first render.
 */
async function mountCrud(
  patterns: IPattern[] = [],
  listOverrides: Partial<IPatternList> = {},
) {
  const list = createTestPatternList(listOverrides);
  const view = renderHookWithProviders(() => usePatternCrud(), {
    lists: [list],
    patterns: { [list.id]: patterns },
  });
  // Wait for `activeList`, not for the pattern count: an empty expected count
  // is already satisfied by the first render, before the provider has loaded
  // anything, and every mutation no-ops while `activeList` is null.
  await waitFor(() => expect(view.result.current.activeList).not.toBeNull());
  await waitFor(() =>
    expect(view.result.current.patterns).toHaveLength(patterns.length),
  );
  return { ...view, list };
}

/** Patterns as they exist in storage, which is what actually persisted. */
const storedPatterns = async (listId: string): Promise<IPattern[]> =>
  JSON.parse((await AsyncStorage.getItem(`@patterns_${listId}`)) ?? "[]");

const storedList = async (listId: string): Promise<IPatternList> => {
  const lists: IPatternList[] = JSON.parse(
    (await AsyncStorage.getItem("@patternLists")) ?? "[]",
  );
  return lists.find((l) => l.id === listId)!;
};

describe("usePatternCrud", () => {
  describe("addPattern", () => {
    it("persists the pattern and reports success", async () => {
      const { result, list } = await mountCrud([]);

      let ok: boolean | undefined;
      await act(async () => {
        ok = await result.current.addPattern(pattern(0, { name: "Whip" }));
      });

      expect(ok).toBe(true);
      const stored = await storedPatterns(list.id);
      expect(stored.map((p) => p.name)).toEqual(["Whip"]);
    });

    it("numbers the first pattern 1", async () => {
      const { result, list } = await mountCrud([]);

      await act(async () => {
        await result.current.addPattern(pattern(0, { name: "Whip" }));
      });

      expect((await storedPatterns(list.id))[0].id).toBe(1);
    });

    it("takes the next id after the highest in use", async () => {
      const { result, list } = await mountCrud([pattern(1), pattern(7)]);

      await act(async () => {
        await result.current.addPattern(pattern(0, { name: "New" }));
      });

      const stored = await storedPatterns(list.id);
      expect(stored.find((p) => p.name === "New")!.id).toBe(8);
    });

    it("records the next id on the list, not just in memory", async () => {
      const { result, list } = await mountCrud([pattern(1), pattern(7)]);

      await act(async () => {
        await result.current.addPattern(pattern(0, { name: "New" }));
      });

      expect((await storedList(list.id)).nextPatternId).toBe(9);
    });

    /**
     * The defect this guards (B14): ids were `max(id) + 1` over the patterns
     * present, so deleting the highest-numbered pattern handed its id to the
     * next one created. Anything keyed by pattern id and outliving a single
     * pattern — the manual graph layout — then attached to the wrong one.
     */
    it("does not reuse the id of a deleted pattern", async () => {
      // Consecutive ids on purpose: deleting the *highest* is what made
      // `max(id) + 1` hand the same number straight back out.
      const { result, list } = await mountCrud([
        pattern(1),
        pattern(2),
        pattern(3),
      ]);

      await act(async () => {
        await result.current.deletePattern(3);
      });
      await act(async () => {
        await result.current.addPattern(pattern(0, { name: "New" }));
      });

      const stored = await storedPatterns(list.id);
      expect(stored.find((p) => p.name === "New")!.id).toBe(4);
    });

    it("keeps handing out fresh ids across repeated add-and-delete", async () => {
      const { result, list } = await mountCrud([]);
      const ids: number[] = [];

      for (let round = 0; round < 4; round++) {
        await act(async () => {
          await result.current.addPattern(pattern(0, { name: `P${round}` }));
        });
        const stored = await storedPatterns(list.id);
        const added = stored.find((p) => p.name === `P${round}`)!;
        ids.push(added.id);
        await act(async () => {
          await result.current.deletePattern(added.id);
        });
      }

      expect(new Set(ids).size).toBe(ids.length);
    });

    it("starts past the highest id when a list has no mark yet", async () => {
      // Lists written before the field existed keep working, and gain a mark
      // the first time a pattern is added to them.
      const { result, list } = await mountCrud([pattern(4)], {
        nextPatternId: undefined,
      });

      await act(async () => {
        await result.current.addPattern(pattern(0, { name: "New" }));
      });

      const stored = await storedPatterns(list.id);
      expect(stored.find((p) => p.name === "New")!.id).toBe(5);
      expect((await storedList(list.id)).nextPatternId).toBe(6);
    });

    it("refuses a blank name and leaves storage alone", async () => {
      const { result, list } = await mountCrud([]);

      let ok: boolean | undefined;
      await act(async () => {
        ok = await result.current.addPattern(pattern(0, { name: "   " }));
      });

      expect(ok).toBe(false);
      expect(await storedPatterns(list.id)).toEqual([]);
    });

    it("refuses on a read-only list", async () => {
      const { result, list } = await mountCrud([], { readonly: true });

      let ok: boolean | undefined;
      await act(async () => {
        ok = await result.current.addPattern(pattern(0, { name: "Whip" }));
      });

      expect(ok).toBe(false);
      expect(await storedPatterns(list.id)).toEqual([]);
    });
  });

  describe("editPattern", () => {
    it("replaces the pattern in place", async () => {
      const { result, list } = await mountCrud([pattern(1), pattern(2)]);

      await act(async () => {
        await result.current.editPattern({ ...pattern(1), name: "Renamed" });
      });

      const stored = await storedPatterns(list.id);
      expect(stored).toHaveLength(2);
      expect(stored.find((p) => p.id === 1)!.name).toBe("Renamed");
      expect(stored.find((p) => p.id === 2)!.name).toBe("P2");
    });

    it("refuses a blank name", async () => {
      const { result, list } = await mountCrud([pattern(1)]);

      let ok: boolean | undefined;
      await act(async () => {
        ok = await result.current.editPattern({ ...pattern(1), name: "" });
      });

      expect(ok).toBe(false);
      expect((await storedPatterns(list.id))[0].name).toBe("P1");
    });

    it("refuses a pattern with no id", async () => {
      const { result } = await mountCrud([pattern(1)]);
      const { id: _id, ...withoutId } = pattern(1, { name: "Nameless" });

      let ok: boolean | undefined;
      await act(async () => {
        ok = await result.current.editPattern(withoutId);
      });

      expect(ok).toBe(false);
    });

    it("refuses on a read-only list", async () => {
      const { result, list } = await mountCrud([pattern(1)], {
        readonly: true,
      });

      await act(async () => {
        await result.current.editPattern({ ...pattern(1), name: "Renamed" });
      });

      expect((await storedPatterns(list.id))[0].name).toBe("P1");
    });
  });

  describe("deletePattern", () => {
    it("removes the pattern", async () => {
      const { result, list } = await mountCrud([pattern(1), pattern(2)]);

      await act(async () => {
        await result.current.deletePattern(1);
      });

      expect((await storedPatterns(list.id)).map((p) => p.id)).toEqual([2]);
    });

    it("scrubs the deleted id from every prerequisite list", async () => {
      // The whole point of docs/history/AGENT_TASKS.md B1: a left-behind id makes the
      // dependent vanish from the network graph.
      const { result, list } = await mountCrud([
        pattern(1),
        pattern(2, { prerequisites: [1] }),
        pattern(3, { prerequisites: [1, 2] }),
      ]);

      await act(async () => {
        await result.current.deletePattern(1);
      });

      const stored = await storedPatterns(list.id);
      expect(stored.map((p) => p.prerequisites)).toEqual([[], [2]]);
    });

    it("refuses an undefined id rather than deleting nothing quietly", async () => {
      const { result } = await mountCrud([pattern(1)]);

      let ok: boolean | undefined;
      await act(async () => {
        ok = await result.current.deletePattern(undefined);
      });

      expect(ok).toBe(false);
    });

    it("refuses on a read-only list", async () => {
      const { result, list } = await mountCrud([pattern(1)], {
        readonly: true,
      });

      await act(async () => {
        await result.current.deletePattern(1);
      });

      expect(await storedPatterns(list.id)).toHaveLength(1);
    });
  });

  describe("addPatternType", () => {
    it("adds a type with a colour no type has yet", async () => {
      const { result, list } = await mountCrud([]);

      let added: Awaited<ReturnType<typeof result.current.addPatternType>>;
      await act(async () => {
        added = await result.current.addPatternType("Side Pass");
      });

      expect(added!).toMatchObject({ slug: "side-pass" });
      const stored = await storedList(list.id);
      expect(stored.patternTypes.at(-1)).toEqual(added!);
      const colors = list.patternTypes.map((type) => type.color);
      expect(colors).not.toContain(added!.color);
    });

    it("refuses a name already used, and on a read-only list", async () => {
      const { result, list } = await mountCrud([]);
      const taken = list.patternTypes[0].slug;

      let added: unknown = "unset";
      await act(async () => {
        added = await result.current.addPatternType(taken.toUpperCase());
      });
      expect(added).toBeNull();

      const readonly = await mountCrud([], { readonly: true });
      await act(async () => {
        added = await readonly.result.current.addPatternType("new");
      });
      expect(added).toBeNull();
    });
  });

  describe("saveList", () => {
    it("saves the active list's own settings", async () => {
      const { result, list } = await mountCrud([]);

      let ok: boolean | undefined;
      await act(async () => {
        ok = await result.current.saveList({ ...list, name: "Renamed" });
      });

      expect(ok).toBe(true);
      expect((await storedList(list.id)).name).toBe("Renamed");
    });

    it("moves the figures of a removed type to the type chosen, and pushes them together", async () => {
      const { result, list } = await mountCrud(
        [pattern(1), pattern(2, { typeId: "keep" })],
        { shareCode: "ABCD1234" },
      );
      const kept = { id: "keep", slug: "pass", color: "#4ECDC4" };

      await act(async () => {
        await result.current.saveList(
          { ...list, patternTypes: [kept] },
          { [TYPE_ID]: "keep" },
        );
      });

      expect((await storedPatterns(list.id)).map((p) => p.typeId)).toEqual([
        "keep",
        "keep",
      ]);
      expect((await storedList(list.id)).patternTypes).toEqual([kept]);
      expect(result.current.patterns.map((p) => p.typeId)).toEqual([
        "keep",
        "keep",
      ]);
      expect(mockedSync).toHaveBeenLastCalledWith(
        expect.objectContaining({ patternTypes: [kept] }),
        [
          expect.objectContaining({ id: 1, typeId: "keep" }),
          expect.objectContaining({ id: 2, typeId: "keep" }),
        ],
      );
    });

    it("moves the figures of a removed level to the one chosen, or to none", async () => {
      const { result, list } = await mountCrud([
        pattern(1, { level: "c1" }),
        pattern(2, { level: "c2" }),
        pattern(3, { level: "c3" }),
      ]);
      const levels = [{ id: "c3", name: "3" }];

      await act(async () => {
        await result.current.saveList(
          { ...list, levels },
          {},
          {
            c1: "c3",
            c2: "",
          },
        );
      });

      const stored = await storedPatterns(list.id);
      expect(stored.map((p) => p.level)).toEqual(["c3", undefined, "c3"]);
      expect(stored[1]).not.toHaveProperty("level");
      expect((await storedList(list.id)).levels).toEqual(levels);
    });

    it("renames, merges and deletes tags on every figure, keeping their order", async () => {
      const { result, list } = await mountCrud(
        [
          pattern(1, { tags: ["Spin", "Dip", "Basic"] }),
          pattern(2, { tags: ["Dip"] }),
          pattern(3, { tags: ["Other"] }),
        ],
        { shareCode: "ABCD1234" },
      );
      const edits = new Map<string, string | null>([
        ["spin", "Basic"],
        ["dip", null],
      ]);

      await act(async () => {
        await result.current.saveList(list, {}, {}, edits);
      });

      const tags = (await storedPatterns(list.id)).map((p) => p.tags);
      expect(tags).toEqual([["Basic"], [], ["Other"]]);
      expect(result.current.patterns.map((p) => p.tags)).toEqual(tags);
      expect(mockedSync).toHaveBeenLastCalledWith(
        expect.anything(),
        expect.arrayContaining([
          expect.objectContaining({ id: 1, tags: ["Basic"] }),
        ]),
      );
    });

    it("recolours one type, and refuses an unknown type or a read-only list", async () => {
      const { result, list } = await mountCrud([]);
      const [push, pass] = list.patternTypes;
      let ok: unknown;

      await act(async () => {
        ok = await result.current.setPatternTypeColor(push.id, "#123456");
      });
      expect(ok).toBe(true);
      expect((await storedList(list.id)).patternTypes).toEqual([
        { ...push, color: "#123456" },
        pass,
      ]);

      await act(async () => {
        ok = await result.current.setPatternTypeColor("gone", "#123456");
      });
      expect(ok).toBe(false);

      const readonly = await mountCrud([], { readonly: true });
      await act(async () => {
        ok = await readonly.result.current.setPatternTypeColor(
          readonly.list.patternTypes[0].id,
          "#123456",
        );
      });
      expect(ok).toBe(false);
    });

    it("saves a manual lane order, and removes the key to go back to automatic", async () => {
      const { result, list } = await mountCrud([]);
      const ids = list.patternTypes.map((type) => type.id).reverse();
      let ok: unknown;

      await act(async () => {
        ok = await result.current.setLaneOrder(ids);
      });
      expect(ok).toBe(true);
      expect((await storedList(list.id)).laneOrder).toEqual(ids);

      await act(async () => {
        ok = await result.current.setLaneOrder(undefined);
      });
      expect(ok).toBe(true);
      // Absent, not `undefined`: the list is published as it is, and Firestore refuses that.
      expect(await storedList(list.id)).not.toHaveProperty("laneOrder");
      expect(Object.keys(result.current.activeList!)).not.toContain(
        "laneOrder",
      );

      const readonly = await mountCrud([], { readonly: true });
      await act(async () => {
        ok = await readonly.result.current.setLaneOrder(ids);
      });
      expect(ok).toBe(false);
    });

    it("refuses another list, a read-only one, and a blank type name", async () => {
      const { result, list } = await mountCrud([]);
      let ok: unknown;
      await act(async () => {
        ok = await result.current.saveList({ ...list, id: "other" });
      });
      expect(ok).toBe(false);
      await act(async () => {
        ok = await result.current.addPatternType("   ");
      });
      expect(ok).toBeNull();

      const readonly = await mountCrud([], { readonly: true });
      await act(async () => {
        ok = await readonly.result.current.saveList(readonly.list);
      });
      expect(ok).toBe(false);
    });
  });

  describe("modifiers", () => {
    it("adds a modifier with a generated id", async () => {
      const { result, list } = await mountCrud([]);

      await act(async () => {
        await result.current.addModifier({
          name: "slow",
          position: "prefix",
          universal: true,
          videoRefs: [],
        });
      });

      const stored = await storedList(list.id);
      expect(stored.modifiers).toHaveLength(1);
      expect(stored.modifiers[0].name).toBe("slow");
      expect(stored.modifiers[0].id).toEqual(expect.any(String));
    });

    it("refuses a blank modifier name", async () => {
      const { result, list } = await mountCrud([]);

      let ok: boolean | undefined;
      await act(async () => {
        ok = await result.current.addModifier({
          name: "  ",
          position: "prefix",
          universal: true,
          videoRefs: [],
        });
      });

      expect(ok).toBe(false);
      expect((await storedList(list.id)).modifiers).toEqual([]);
    });

    it("edits a modifier in place", async () => {
      const existing = modifier();
      const { result, list } = await mountCrud([], { modifiers: [existing] });

      await act(async () => {
        await result.current.editModifier({ ...existing, name: "renamed" });
      });

      expect((await storedList(list.id)).modifiers[0].name).toBe("renamed");
    });

    it("deletes a modifier and detaches it from every pattern", async () => {
      const attached = modifier();
      const other = modifier("slow");
      const { result, list } = await mountCrud(
        [
          pattern(1, {
            modifierRefs: [
              { modifierId: attached.id, videoRefs: [] },
              { modifierId: other.id, videoRefs: [] },
            ],
          }),
          pattern(2, {
            modifierRefs: [{ modifierId: attached.id, videoRefs: [] }],
          }),
        ],
        { modifiers: [attached, other] },
      );

      await act(async () => {
        await result.current.deleteModifier(attached.id);
      });

      expect((await storedList(list.id)).modifiers.map((m) => m.id)).toEqual([
        other.id,
      ]);
      const stored = await storedPatterns(list.id);
      expect(stored[0].modifierRefs.map((r) => r.modifierId)).toEqual([
        other.id,
      ]);
      expect(stored[1].modifierRefs).toEqual([]);
    });

    it("refuses modifier changes on a read-only list", async () => {
      const existing = modifier();
      const { result, list } = await mountCrud([], {
        modifiers: [existing],
        readonly: true,
      });

      await act(async () => {
        await result.current.deleteModifier(existing.id);
      });

      expect((await storedList(list.id)).modifiers).toHaveLength(1);
    });
  });

  describe("sequences", () => {
    const routine = (
      steps: ISequence["steps"],
      overrides: Partial<ISequence> = {},
    ): ISequence => ({
      id: generateUUID(),
      name: "Rallye 2026",
      steps,
      createdAt: 1,
      ...overrides,
    });

    it("adds a sequence, then saves edits over it", async () => {
      const { result, list } = await mountCrud([pattern(1)]);
      const added = routine([{ kind: "figure", id: "a", patternId: 1 }]);

      let accepted = false;
      await act(async () => {
        accepted = await result.current.saveSequence(added);
      });
      expect(accepted).toBe(true);
      expect((await storedList(list.id)).sequences).toEqual([added]);

      await act(async () => {
        await result.current.saveSequence({ ...added, name: "  Heat 1 " });
      });
      expect((await storedList(list.id)).sequences).toEqual([
        { ...added, name: "Heat 1" },
      ]);
    });

    it("refuses a blank name, a free step without text, and a new one past the cap", async () => {
      const full = Array.from({ length: MAX_SEQUENCES }, (_, i) =>
        routine([], { id: `s${i}` }),
      );
      const { result } = await mountCrud([], { sequences: full });

      for (const refused of [
        routine([], { name: " " }),
        routine([{ kind: "free", id: "f", text: " " }]),
        routine([]),
      ]) {
        let accepted = true;
        await act(async () => {
          accepted = await result.current.saveSequence(refused);
        });
        expect(accepted).toBe(false);
      }
      // An existing one can still be edited at the cap.
      let accepted = false;
      await act(async () => {
        accepted = await result.current.saveSequence({
          ...full[0],
          name: "Edited",
        });
      });
      expect(accepted).toBe(true);
    });

    it("refuses sequence changes on a read-only list", async () => {
      const existing = routine([]);
      const { result, list } = await mountCrud([], {
        sequences: [existing],
        readonly: true,
      });

      let accepted = true;
      await act(async () => {
        accepted = await result.current.saveSequence(routine([]));
      });
      expect(accepted).toBe(false);
      await act(async () => {
        await result.current.deleteSequence(existing.id);
      });
      expect((await storedList(list.id)).sequences).toEqual([existing]);
    });

    it("deletes a sequence, and the key with the last one", async () => {
      const only = routine([]);
      const { result, list } = await mountCrud([], { sequences: [only] });

      await act(async () => {
        await result.current.deleteSequence(only.id);
      });

      expect(await storedList(list.id)).not.toHaveProperty("sequences");
    });

    it("turns the steps of a deleted figure into free steps with its name", async () => {
      const used = routine([
        { kind: "figure", id: "a", patternId: 1, note: "slow" },
        { kind: "figure", id: "b", patternId: 2 },
      ]);
      const { result, list } = await mountCrud(
        [pattern(1, { name: "Sugar Push", counts: 6 }), pattern(2)],
        { sequences: [used], nextPatternId: 3 },
      );

      await act(async () => {
        await result.current.deletePattern(1);
      });

      const stored = await storedList(list.id);
      expect(stored.sequences![0].steps).toEqual([
        { kind: "free", id: "a", text: "Sugar Push", counts: 6, note: "slow" },
        { kind: "figure", id: "b", patternId: 2 },
      ]);
      expect(stored.nextPatternId).toBe(3);
      expect((await storedPatterns(list.id)).map((p) => p.id)).toEqual([2]);
    });

    it("makes a step danced with a deleted modifier the plain figure", async () => {
      const spin = modifier();
      const used = routine([
        { kind: "figure", id: "a", patternId: 1, modifierId: spin.id },
      ]);
      const { result, list } = await mountCrud(
        [
          pattern(1, {
            modifierRefs: [{ modifierId: spin.id, videoRefs: [] }],
          }),
        ],
        { modifiers: [spin], sequences: [used] },
      );

      await act(async () => {
        await result.current.deleteModifier(spin.id);
      });

      expect((await storedList(list.id)).sequences![0].steps).toEqual([
        { kind: "figure", id: "a", patternId: 1 },
      ]);
    });

    it("pushes a published list with its sequences", async () => {
      const { result } = await mountCrud([pattern(1)], {
        shareCode: "ABCD1234",
      });
      const added = routine([{ kind: "figure", id: "a", patternId: 1 }]);

      await act(async () => {
        await result.current.saveSequence(added);
      });

      expect(mockedSync).toHaveBeenLastCalledWith(
        expect.objectContaining({ sequences: [added] }),
        expect.any(Array),
      );
    });
  });

  describe("cloud sync", () => {
    it("pushes to Firestore after a pattern change when the list is published", async () => {
      const { result } = await mountCrud([], { shareCode: "ABCD1234" });

      await act(async () => {
        await result.current.addPattern(pattern(0, { name: "Whip" }));
      });

      expect(mockedSync).toHaveBeenCalledWith(
        expect.objectContaining({ shareCode: "ABCD1234" }),
        expect.arrayContaining([expect.objectContaining({ name: "Whip" })]),
      );
    });

    /**
     * The defect this guards: after an add, the high-water mark moved and a
     * second push went out with the patterns from *before* the add — the
     * provider's closure had not seen the new state yet. It overwrote the good
     * push, and the live subscription then wrote that stale copy back over
     * local storage: the new pattern vanished. Edits never moved the mark, so
     * only adds were lost, and only on published lists.
     */
    it("ends with a push that carries the new pattern", async () => {
      const { result } = await mountCrud([pattern(1)], {
        shareCode: "ABCD1234",
      });

      await act(async () => {
        await result.current.addPattern(pattern(0, { name: "Whip" }));
      });

      const lastPush = mockedSync.mock.lastCall![1];
      expect(lastPush.map((p) => p.name)).toEqual(["P1", "Whip"]);
    });

    it("keeps a publisher's new pattern when a stale copy comes back from the cloud", async () => {
      const { result, list } = await mountCrud([pattern(1)], {
        shareCode: "ABCD1234",
      });
      const onRemote = (subscribeToSharedList as jest.Mock).mock.lastCall![1];

      await act(async () => {
        await result.current.addPattern(pattern(0, { name: "Whip" }));
      });
      // What the cloud held before the add, arriving late.
      await act(async () => {
        await onRemote({ ...list, patterns: [pattern(1)] });
      });

      expect((await storedPatterns(list.id)).map((p) => p.name)).toEqual([
        "P1",
        "Whip",
      ]);
    });

    it("still takes the publisher's updates into a subscribed, read-only list", async () => {
      const { list } = await mountCrud([pattern(1)], {
        shareCode: "ABCD1234",
        readonly: true,
      });
      const onRemote = (subscribeToSharedList as jest.Mock).mock.lastCall![1];

      await act(async () => {
        await onRemote({
          ...list,
          patterns: [pattern(1), pattern(2, { name: "From the publisher" })],
        });
      });

      expect((await storedPatterns(list.id)).map((p) => p.name)).toEqual([
        "P1",
        "From the publisher",
      ]);
    });

    it("stays local when the list is not published", async () => {
      const { result } = await mountCrud([]);

      await act(async () => {
        await result.current.addPattern(pattern(0, { name: "Whip" }));
      });

      expect(mockedSync).not.toHaveBeenCalled();
    });

    it("keeps the local edit when the push fails", async () => {
      // The sync is opportunistic: the local write has already happened, and a
      // network failure must not surface as a failed edit.
      mockedSync.mockRejectedValueOnce(new Error("offline"));
      const { result, list } = await mountCrud([], { shareCode: "ABCD1234" });

      let ok: boolean | undefined;
      await act(async () => {
        ok = await result.current.addPattern(pattern(0, { name: "Whip" }));
      });

      expect(ok).toBe(true);
      expect(await storedPatterns(list.id)).toHaveLength(1);
    });
  });

  describe("derived state", () => {
    it("exposes the active list's types and modifiers", async () => {
      const existing = modifier();
      const { result, list } = await mountCrud([], { modifiers: [existing] });

      expect(result.current.patternTypes).toEqual(list.patternTypes);
      expect(result.current.modifiers).toEqual([existing]);
      expect(result.current.isReadonly).toBe(false);
    });

    it("reports a read-only list as such", async () => {
      const { result } = await mountCrud([], { readonly: true });

      expect(result.current.isReadonly).toBe(true);
    });

    it("copes with no active list at all", async () => {
      const { result } = renderHookWithProviders(() => usePatternCrud());

      await waitFor(() => expect(result.current.activeList).toBeNull());
      expect(result.current.patterns).toEqual([]);
      expect(result.current.patternTypes).toEqual([]);
      expect(result.current.modifiers).toEqual([]);

      let ok: boolean | undefined;
      await act(async () => {
        ok = await result.current.addModifier({
          name: "slow",
          position: "prefix",
          universal: true,
          videoRefs: [],
        });
      });
      expect(ok).toBe(false);
    });
  });

  describe("figure notes", () => {
    const note = (id: string, text?: string) => ({
      id,
      ...(text !== undefined && { text }),
      videoRefs: [],
    });

    it("adds a cleaned note with a date, and keeps that date on an edit", async () => {
      const { result, list } = await mountCrud([pattern(1)]);

      let ok: boolean | undefined;
      await act(async () => {
        ok = await result.current.saveNote(1, {
          ...note("n1", "  Lean back  "),
          tags: [" Course 3 ", "course 3"],
        });
      });
      expect(ok).toBe(true);
      let [stored] = await storedPatterns(list.id);
      expect(stored.notes).toHaveLength(1);
      expect(stored.notes![0]).toMatchObject({
        id: "n1",
        text: "Lean back",
        tags: ["Course 3"],
      });
      const createdAt = stored.notes![0].createdAt;
      expect(typeof createdAt).toBe("number");

      await act(async () => {
        ok = await result.current.saveNote(1, {
          ...note("n1", "Lean back into a ride"),
          createdAt: 1,
        });
      });
      expect(ok).toBe(true);
      [stored] = await storedPatterns(list.id);
      expect(stored.notes).toHaveLength(1);
      expect(stored.notes![0].text).toBe("Lean back into a ride");
      expect(stored.notes![0].createdAt).toBe(createdAt);
    });

    it("refuses an empty note, an unknown figure and a read-only list", async () => {
      const { result } = await mountCrud([pattern(1)]);
      let ok: boolean | undefined;
      await act(async () => {
        ok = await result.current.saveNote(1, note("n1", "   "));
      });
      expect(ok).toBe(false);
      await act(async () => {
        ok = await result.current.saveNote(99, note("n1", "Text"));
      });
      expect(ok).toBe(false);

      const readonly = await mountCrud([pattern(1)], { readonly: true });
      await act(async () => {
        ok = await readonly.result.current.saveNote(1, note("n1", "Text"));
      });
      expect(ok).toBe(false);
    });

    it("deletes a note, and the key with the last one", async () => {
      const { result, list } = await mountCrud([
        pattern(1, { notes: [note("a", "A"), note("b", "B")] }),
      ]);

      await act(async () => {
        await result.current.deleteNote(1, "a");
      });
      let [stored] = await storedPatterns(list.id);
      expect(stored.notes!.map((n) => n.id)).toEqual(["b"]);

      let ok: boolean | undefined;
      await act(async () => {
        ok = await result.current.deleteNote(1, "missing");
      });
      expect(ok).toBe(false);

      await act(async () => {
        await result.current.deleteNote(1, "b");
      });
      [stored] = await storedPatterns(list.id);
      expect("notes" in stored).toBe(false);
    });
  });

  describe("turning a note into a modifier or a figure", () => {
    const ride = {
      id: "n",
      text: "Lean back into a ride",
      videoRefs: [{ type: "url" as const, value: "https://youtu.be/a" }],
    };

    it("makes a new attached modifier with the note as this figure's variant", async () => {
      const { result, list } = await mountCrud([pattern(1, { notes: [ride] })]);

      let ok: boolean | undefined;
      await act(async () => {
        ok = await result.current.noteToModifier(1, "n", {
          name: " with a Ride ",
          position: "amends",
        });
      });

      expect(ok).toBe(true);
      const [modifierDef] = (await storedList(list.id)).modifiers;
      expect(modifierDef).toMatchObject({
        name: "with a Ride",
        position: "amends",
        universal: false,
      });
      const [stored] = await storedPatterns(list.id);
      expect("notes" in stored).toBe(false);
      expect(stored.modifierRefs).toEqual([
        {
          modifierId: modifierDef.id,
          videoRefs: ride.videoRefs,
          overrides: { description: "Lean back into a ride" },
        },
      ]);
    });

    it("uses the list's attached modifier of that name, and refuses a universal one", async () => {
      const existing = modifier("with a Ride");
      const universal = { ...modifier("with Hesitation"), universal: true };
      const { result, list } = await mountCrud(
        [pattern(1, { notes: [ride, { ...ride, id: "m" }] })],
        { modifiers: [existing, universal] },
      );

      let ok: boolean | undefined;
      await act(async () => {
        ok = await result.current.noteToModifier(1, "m", {
          modifierId: universal.id,
        });
      });
      expect(ok).toBe(false);

      await act(async () => {
        ok = await result.current.noteToModifier(1, "n", {
          name: "WITH A RIDE",
          position: "prefix",
        });
      });
      expect(ok).toBe(true);
      expect((await storedList(list.id)).modifiers).toHaveLength(2);
      const [stored] = await storedPatterns(list.id);
      expect(stored.modifierRefs.map((r) => r.modifierId)).toEqual([
        existing.id,
      ]);
      expect(stored.notes!.map((n) => n.id)).toEqual(["m"]);
    });

    it("keeps the note when the variant would pass the video limit", async () => {
      const existing = modifier();
      const full = Array.from({ length: 10 }, (_, i) => ({
        type: "url" as const,
        value: `https://youtu.be/${i}`,
      }));
      const { result, list } = await mountCrud(
        [
          pattern(1, {
            notes: [ride],
            modifierRefs: [{ modifierId: existing.id, videoRefs: full }],
          }),
        ],
        { modifiers: [existing] },
      );

      let ok: boolean | undefined;
      await act(async () => {
        ok = await result.current.noteToModifier(1, "n", {
          modifierId: existing.id,
        });
      });
      expect(ok).toBe(false);
      const [stored] = await storedPatterns(list.id);
      expect(stored.notes).toHaveLength(1);
      expect(stored.modifierRefs[0].videoRefs).toHaveLength(10);
    });

    it("adds the new figure and removes the note in one save", async () => {
      const { result, list } = await mountCrud([pattern(1, { notes: [ride] })]);

      let ok: boolean | undefined;
      await act(async () => {
        ok = await result.current.noteToFigure(1, "n", {
          ...pattern(0, { name: "   " }),
          prerequisites: [1],
        });
      });
      expect(ok).toBe(false);
      expect((await storedPatterns(list.id))[0].notes).toHaveLength(1);

      await act(async () => {
        ok = await result.current.noteToFigure(1, "n", {
          ...pattern(0, { name: "Ride" }),
          prerequisites: [1],
        });
      });
      expect(ok).toBe(true);
      const stored = await storedPatterns(list.id);
      expect(stored.map((p) => p.name)).toEqual(["P1", "Ride"]);
      expect("notes" in stored[0]).toBe(false);
      expect(stored[1]).toMatchObject({ id: 2, prerequisites: [1] });
    });
  });

  describe("where notes lead", () => {
    const leading = (
      targets: { patternId: number; modifierId?: string }[],
    ) => ({
      id: "n",
      text: "Leader lets the left hand go.",
      videoRefs: [],
      leadsInto: [{ id: "o", targets }],
    });

    it("saves only figures the list has, and variants they can be danced as", async () => {
      const { result, list } = await mountCrud([pattern(1), pattern(2)]);
      await act(async () => {
        await result.current.saveNote(
          1,
          leading([
            { patternId: 2, modifierId: "not-attached" },
            { patternId: 9 },
          ]),
        );
      });
      const [stored] = await storedPatterns(list.id);
      expect(stored.notes![0].leadsInto).toEqual([
        { id: "o", targets: [{ patternId: 2 }] },
      ]);
    });

    it("drops a deleted figure from the options, and an option left empty", async () => {
      const { result, list } = await mountCrud([
        pattern(1, { notes: [leading([{ patternId: 2 }])] }),
        pattern(2),
      ]);
      await act(async () => {
        await result.current.deletePattern(2);
      });
      const [stored] = await storedPatterns(list.id);
      expect(stored.notes![0]).not.toHaveProperty("leadsInto");
    });

    it("leads into the plain figure once its variant is deleted or taken off", async () => {
      const ride = modifier("with a Ride");
      const withRide = {
        modifierRefs: [{ modifierId: ride.id, videoRefs: [] }],
      };
      const { result, list } = await mountCrud(
        [
          pattern(1, {
            notes: [leading([{ patternId: 2, modifierId: ride.id }])],
          }),
          pattern(2, withRide),
          pattern(3, {
            ...withRide,
            notes: [leading([{ patternId: 3, modifierId: ride.id }])],
          }),
        ],
        { modifiers: [ride] },
      );

      const [, two] = await storedPatterns(list.id);
      await act(async () => {
        await result.current.editPattern({ ...two, modifierRefs: [] });
      });
      let stored = await storedPatterns(list.id);
      expect(stored[0].notes![0].leadsInto![0].targets).toEqual([
        { patternId: 2 },
      ]);
      expect(stored[2].notes![0].leadsInto![0].targets).toEqual([
        { patternId: 3, modifierId: ride.id },
      ]);

      await act(async () => {
        await result.current.deleteModifier(ride.id);
      });
      stored = await storedPatterns(list.id);
      expect(stored[2].notes![0].leadsInto![0].targets).toEqual([
        { patternId: 3 },
      ]);
    });
  });

  describe("modifier groups", () => {
    const universal = (name: string, extra: Partial<IModifier> = {}) => ({
      ...modifier(name),
      universal: true,
      position: "amends" as const,
      ...extra,
    });
    const group = { id: "g", name: "Anchor", position: "postfix" as const };
    const withStep = (step: Record<string, unknown>) => ({
      sequences: [
        {
          id: "q",
          name: "Combo",
          createdAt: 1,
          steps: [{ kind: "figure" as const, id: "s", patternId: 1, ...step }],
        },
      ],
    });

    it("saves a group as cleanGroup makes it, and its variants take its position", async () => {
      const a = universal("a", { groupId: "g" });
      const { result, list } = await mountCrud([pattern(1)], {
        modifiers: [a],
        modifierGroups: [group],
      });
      let ok: boolean | undefined;
      await act(async () => {
        ok = await result.current.saveModifierGroup({
          ...group,
          name: " Anchor ",
          position: "prefix",
        });
      });
      expect(ok).toBe(true);
      const stored = await storedList(list.id);
      expect(stored.modifierGroups).toEqual([{ ...group, position: "prefix" }]);
      expect(stored.modifiers[0].position).toBe("prefix");
    });

    it("refuses a blank name and a group past the limit", async () => {
      const many = Array.from({ length: 20 }, (_, i) => ({
        ...group,
        id: `g${i}`,
      }));
      const { result } = await mountCrud([], { modifierGroups: many });
      let blank: boolean | undefined;
      let tooMany: boolean | undefined;
      await act(async () => {
        blank = await result.current.saveModifierGroup({ ...group, name: " " });
        tooMany = await result.current.saveModifierGroup(group);
      });
      expect(blank).toBe(false);
      expect(tooMany).toBe(false);
    });

    it("moves a step's variant to a pick when its modifier joins a group", async () => {
      const a = universal("a");
      const { result, list } = await mountCrud([pattern(1)], {
        modifiers: [a],
        modifierGroups: [group],
        ...withStep({ modifierId: a.id }),
      });
      await act(async () => {
        await result.current.editModifier({ ...a, groupId: "g" });
      });
      const stored = await storedList(list.id);
      expect(stored.modifiers[0].position).toBe("postfix");
      expect(stored.sequences![0].steps[0]).toEqual({
        kind: "figure",
        id: "s",
        patternId: 1,
        picks: [a.id],
      });
    });

    it("deleting a group keeps its variants, and a pick becomes the variant", async () => {
      const a = universal("a", { groupId: "g", position: "postfix" });
      const { result, list } = await mountCrud([pattern(1)], {
        modifiers: [a],
        modifierGroups: [
          { ...group, notes: [{ id: "n", text: "x", videoRefs: [] }] },
        ],
        ...withStep({ picks: [a.id] }),
      });
      await act(async () => {
        await result.current.deleteModifierGroup("g");
      });
      const stored = await storedList(list.id);
      expect(stored).not.toHaveProperty("modifierGroups");
      expect(stored.modifiers[0]).not.toHaveProperty("groupId");
      expect(stored.sequences![0].steps[0]).toMatchObject({ modifierId: a.id });
      expect(stored.sequences![0].steps[0]).not.toHaveProperty("picks");
    });

    it("deleting a modifier drops it as a pick", async () => {
      const a = universal("a", { groupId: "g", position: "postfix" });
      const { result, list } = await mountCrud([pattern(1)], {
        modifiers: [a],
        modifierGroups: [group],
        ...withStep({ picks: [a.id] }),
      });
      await act(async () => {
        await result.current.deleteModifier(a.id);
      });
      const stored = await storedList(list.id);
      expect(stored.sequences![0].steps[0]).not.toHaveProperty("picks");
    });

    it("changes nothing on a read-only list", async () => {
      const { result } = await mountCrud([], {
        readonly: true,
        modifierGroups: [group],
      });
      let saved: boolean | undefined;
      let deleted: boolean | undefined;
      await act(async () => {
        saved = await result.current.saveModifierGroup(group);
        deleted = await result.current.deleteModifierGroup("g");
      });
      expect(saved).toBe(false);
      expect(deleted).toBe(false);
    });

    describe("group notes", () => {
      const note = { id: "n", text: "Hold the tension", videoRefs: [] };

      it("adds a note without position or leads, dated, and edits it in place", async () => {
        const { result, list } = await mountCrud([pattern(1)], {
          modifierGroups: [group],
        });
        await act(async () => {
          await result.current.saveGroupNote("g", {
            ...note,
            position: "prefix",
            carriesOn: true,
          });
        });
        let stored = await storedList(list.id);
        const [saved] = stored.modifierGroups![0].notes!;
        expect(saved).toEqual({
          ...note,
          createdAt: expect.any(Number),
        });
        await act(async () => {
          await result.current.saveGroupNote("g", { ...saved, text: "Again" });
        });
        stored = await storedList(list.id);
        expect(stored.modifierGroups![0].notes).toEqual([
          { ...saved, text: "Again" },
        ]);
      });

      it("refuses an unknown group and an empty note", async () => {
        const { result } = await mountCrud([], { modifierGroups: [group] });
        let unknown: boolean | undefined;
        let empty: boolean | undefined;
        await act(async () => {
          unknown = await result.current.saveGroupNote("x", note);
          empty = await result.current.saveGroupNote("g", {
            id: "e",
            text: " ",
            videoRefs: [],
          });
        });
        expect(unknown).toBe(false);
        expect(empty).toBe(false);
      });

      it("deletes a note, the key going with the last one", async () => {
        const { result, list } = await mountCrud([], {
          modifierGroups: [{ ...group, notes: [note] }],
        });
        await act(async () => {
          await result.current.deleteGroupNote("g", "n");
        });
        const stored = await storedList(list.id);
        expect(stored.modifierGroups).toEqual([group]);
      });

      it("makes a note a new universal modifier in the group", async () => {
        const video = { type: "url" as const, value: "https://youtu.be/x" };
        const { result, list } = await mountCrud([], {
          modifierGroups: [
            { ...group, notes: [{ ...note, videoRefs: [video] }] },
          ],
        });
        let blank: boolean | undefined;
        let ok: boolean | undefined;
        await act(async () => {
          blank = await result.current.groupNoteToModifier("g", "n", " ");
          ok = await result.current.groupNoteToModifier(
            "g",
            "n",
            " Low anchor ",
          );
        });
        expect(blank).toBe(false);
        expect(ok).toBe(true);
        const stored = await storedList(list.id);
        expect(stored.modifierGroups).toEqual([group]);
        expect(stored.modifiers).toEqual([
          {
            id: expect.any(String),
            name: "Low anchor",
            position: "postfix",
            universal: true,
            groupId: "g",
            videoRefs: [video],
            description: "Hold the tension",
          },
        ]);
      });

      it("changes nothing on a read-only list", async () => {
        const { result } = await mountCrud([], {
          readonly: true,
          modifierGroups: [{ ...group, notes: [note] }],
        });
        const results: boolean[] = [];
        await act(async () => {
          results.push(await result.current.saveGroupNote("g", note));
          results.push(await result.current.deleteGroupNote("g", "n"));
          results.push(await result.current.groupNoteToModifier("g", "n", "a"));
        });
        expect(results).toEqual([false, false, false]);
      });
    });
  });
});
