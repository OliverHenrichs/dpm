import React from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import { subscribeToSharedList } from "@/src/firebase/FirebaseListService";
import { removeSubscription } from "@/src/firebase/SubscriptionService";
import PatternListSelector from "@/src/pattern/list/PatternListSelector";
import { IPatternList } from "@/src/pattern/types/IPatternList";
import { seedAsyncStorage } from "@/__mocks__/@react-native-async-storage/async-storage";
import {
  createTestPattern,
  createTestPatternList,
} from "@/utils/testFactories";
import {
  fireEvent,
  renderWithProviders,
  screen,
  waitFor,
} from "@/utils/renderWithProviders";

jest.mock("@/src/firebase/FirebaseListService", () => ({
  syncPublishedList: jest.fn(),
  subscribeToSharedList: jest.fn(),
  publishList: jest.fn(),
  unpublishList: jest.fn(),
  fetchSharedList: jest.fn(),
}));

jest.mock("@/src/firebase/SubscriptionService", () => ({
  refreshSubscription: jest.fn(async () => undefined),
  removeSubscription: jest.fn(async () => undefined),
}));

beforeEach(() => {
  (subscribeToSharedList as jest.Mock).mockReturnValue(() => {});
});

const storedLists = async (): Promise<IPatternList[]> =>
  JSON.parse((await AsyncStorage.getItem("@patternLists")) ?? "[]");

/**
 * Rendered with no active list: the header shows the active list's name, so an
 * active list would make every `getByText(name)` ambiguous with the card.
 * The active-list highlight has its own test below.
 *
 * Waits on something the stored lists produce, not on the header — the header
 * renders synchronously, so waiting for it says nothing about whether the read
 * from storage has landed. Under load that gap is wide enough to lose a row.
 */
async function renderSelector(lists: IPatternList[] = []) {
  renderWithProviders(<PatternListSelector />, { lists, activeListId: null });
  await screen.findByText(
    lists.length > 0 ? lists[0].name : "No figure lists yet",
  );
}

describe("PatternListSelector", () => {
  it("puts each list on one line in compact mode", async () => {
    seedAsyncStorage({ "@compactList": "true" });
    await renderSelector([createTestPatternList({ name: "Salsa" })]);

    await waitFor(() =>
      expect(screen.getByText("Salsa")).toHaveProp("numberOfLines", 1),
    );
  });

  describe("empty state", () => {
    it("invites the user to create their first list", async () => {
      await renderSelector([]);

      expect(screen.getByText("No figure lists yet")).toBeOnTheScreen();
      expect(
        screen.getByText(/what each one builds on, its variations/),
      ).toBeOnTheScreen();
    });

    it("opens the example list on the map", async () => {
      await renderSelector([]);

      fireEvent.press(screen.getByText("Explore an example"));

      await waitFor(() =>
        expect(router.navigate).toHaveBeenCalledWith("/graph"),
      );
      const [example] = await storedLists();
      expect(example.name).toBe("Example: West Coast Swing");
      expect(await AsyncStorage.getItem("@activeListId")).toBe(example.id);
      const patterns = JSON.parse(
        (await AsyncStorage.getItem(`@patterns_${example.id}`)) ?? "[]",
      );
      expect(patterns.length).toBeGreaterThan(0);
    });

    it("offers to start a list of one's own", async () => {
      await renderSelector([]);

      fireEvent.press(screen.getByText("Start my own list"));

      expect(await screen.findByText("West Coast Swing")).toBeOnTheScreen();
    });

    it("still offers the create button", async () => {
      await renderSelector([]);

      expect(screen.getByLabelText("Create Figure List")).toBeOnTheScreen();
    });
  });

  describe("listing", () => {
    it("shows every stored list", async () => {
      await renderSelector([
        createTestPatternList({ name: "West Coast Swing" }),
        createTestPatternList({ name: "Salsa" }),
      ]);

      expect(screen.getByText("West Coast Swing")).toBeOnTheScreen();
      expect(screen.getByText("Salsa")).toBeOnTheScreen();
    });

    it("marks a published list", async () => {
      await renderSelector([
        createTestPatternList({ name: "Shared", shareCode: "ABCD1234" }),
      ]);

      expect(screen.getByLabelText("Share to Cloud")).toBeOnTheScreen();
    });

    it("marks a read-only list", async () => {
      await renderSelector([
        createTestPatternList({ name: "Subscribed", readonly: true }),
      ]);

      expect(screen.getByLabelText("Read-only list")).toBeOnTheScreen();
    });
  });

  describe("selecting a list", () => {
    it("makes it active and moves to the patterns screen", async () => {
      const list = createTestPatternList({ name: "Salsa" });
      seedAsyncStorage({
        [`@patterns_${list.id}`]: JSON.stringify([
          createTestPattern("t", { id: 1 }),
        ]),
      });
      await renderSelector([list]);

      fireEvent.press(screen.getByText("Salsa"));

      await waitFor(async () =>
        expect(await AsyncStorage.getItem("@activeListId")).toBe(list.id),
      );
      expect(router.navigate).toHaveBeenCalledWith("/patterns");
    });
  });

  describe("the active list", () => {
    it("is marked with a tick", async () => {
      const active = createTestPatternList({ name: "Salsa" });
      const other = createTestPatternList({ name: "Bachata" });
      renderWithProviders(<PatternListSelector />, {
        lists: [active, other],
        activeListId: active.id,
      });

      const salsa = await screen.findByRole("radio", { name: "Salsa" });
      // Exactly one, so the tick tracks the active list rather than every row.
      expect(salsa.props.accessibilityState).toMatchObject({ checked: true });
      expect(
        screen.getByRole("radio", { name: "Bachata" }).props.accessibilityState,
      ).toMatchObject({ checked: false });
    });
  });

  describe("the long-press action sheet", () => {
    it("offers edit, share and delete for an ordinary list", async () => {
      await renderSelector([createTestPatternList({ name: "Salsa" })]);

      fireEvent(screen.getByText("Salsa"), "longPress");

      expect(screen.getByText("Edit Figure List")).toBeOnTheScreen();
      expect(screen.getByText("Delete Figure List")).toBeOnTheScreen();
    });

    it("offers none of them for a read-only list", async () => {
      await renderSelector([
        createTestPatternList({ name: "Subscribed", readonly: true }),
      ]);

      fireEvent(screen.getByText("Subscribed"), "longPress");

      expect(screen.queryByText("Edit Figure List")).toBeNull();
      expect(screen.queryByText("Delete Figure List")).toBeNull();
      expect(
        screen.getByText(
          "This list is read-only and cannot be edited or deleted.",
        ),
      ).toBeOnTheScreen();
    });
  });

  describe("unsubscribing", () => {
    const subscribed = () =>
      createTestPatternList({
        name: "Thursday Group",
        readonly: true,
        shareCode: "ABCD1234",
      });

    it("is offered for a subscribed list, not edit or delete", async () => {
      await renderSelector([subscribed()]);

      fireEvent(screen.getByText("Thursday Group"), "longPress");

      expect(screen.getByText("Unsubscribe from List")).toBeOnTheScreen();
      expect(screen.queryByText("Delete Figure List")).toBeNull();
      expect(
        screen.getByText(
          "You follow this list. Only the list owner can change it.",
        ),
      ).toBeOnTheScreen();
    });

    it("is not offered for a read-only import", async () => {
      await renderSelector([
        createTestPatternList({ name: "Imported", readonly: true }),
      ]);

      fireEvent(screen.getByText("Imported"), "longPress");

      expect(screen.queryByText("Unsubscribe from List")).toBeNull();
    });

    it("asks first, then removes the list and stops counting this phone", async () => {
      const list = subscribed();
      await renderSelector([list]);

      fireEvent(screen.getByText("Thursday Group"), "longPress");
      fireEvent.press(screen.getByText("Unsubscribe from List"));
      expect(
        screen.getByText(
          "Remove 'Thursday Group' from this phone? You can subscribe again with its share code.",
        ),
      ).toBeOnTheScreen();
      fireEvent.press(screen.getByText("Unsubscribe"));

      await waitFor(async () => expect(await storedLists()).toEqual([]));
      expect(removeSubscription).toHaveBeenCalledWith("ABCD1234");
    });

    it("still removes the list when the phone is offline", async () => {
      (removeSubscription as jest.Mock).mockRejectedValueOnce(
        new Error("offline"),
      );
      await renderSelector([subscribed()]);

      fireEvent(screen.getByText("Thursday Group"), "longPress");
      fireEvent.press(screen.getByText("Unsubscribe from List"));
      fireEvent.press(screen.getByText("Unsubscribe"));

      await waitFor(async () => expect(await storedLists()).toEqual([]));
    });
  });

  describe("deleting a list", () => {
    it("asks first, naming the list", async () => {
      await renderSelector([createTestPatternList({ name: "Salsa" })]);

      fireEvent(screen.getByText("Salsa"), "longPress");
      fireEvent.press(screen.getByText("Delete Figure List"));

      expect(screen.getByText("Delete figure list 'Salsa'?")).toBeOnTheScreen();
    });

    it("removes it once confirmed", async () => {
      const list = createTestPatternList({ name: "Salsa" });
      await renderSelector([list]);

      fireEvent(screen.getByText("Salsa"), "longPress");
      fireEvent.press(screen.getByText("Delete Figure List"));
      fireEvent.press(screen.getByText("Delete"));

      await waitFor(async () => expect(await storedLists()).toEqual([]));
    });

    it("keeps it when the dialog is cancelled", async () => {
      await renderSelector([createTestPatternList({ name: "Salsa" })]);

      fireEvent(screen.getByText("Salsa"), "longPress");
      fireEvent.press(screen.getByText("Delete Figure List"));
      fireEvent.press(screen.getByText("Cancel"));

      expect(await storedLists()).toHaveLength(1);
      expect(screen.getByText("Salsa")).toBeOnTheScreen();
    });

    it("also drops the list's patterns", async () => {
      const list = createTestPatternList({ name: "Salsa" });
      seedAsyncStorage({
        [`@patterns_${list.id}`]: JSON.stringify([
          createTestPattern("t", { id: 1 }),
        ]),
      });
      await renderSelector([list]);

      fireEvent(screen.getByText("Salsa"), "longPress");
      fireEvent.press(screen.getByText("Delete Figure List"));
      fireEvent.press(screen.getByText("Delete"));

      await waitFor(async () =>
        expect(await AsyncStorage.getItem(`@patterns_${list.id}`)).toBeNull(),
      );
    });
  });

  describe("editing a list's levels", () => {
    it("moves the figures of a removed level to the one chosen", async () => {
      const list = createTestPatternList({ name: "Salsa" });
      const type = list.patternTypes[0].id;
      seedAsyncStorage({
        [`@patterns_${list.id}`]: JSON.stringify([
          createTestPattern(type, { id: 1, level: "beginner" }),
          createTestPattern(type, { id: 2, level: "advanced" }),
        ]),
      });
      await renderSelector([list]);

      fireEvent(screen.getByText("Salsa"), "longPress");
      fireEvent.press(screen.getByText("Edit Figure List"));
      fireEvent.press(await screen.findByText("Levels"));
      await screen.findAllByText("Used by 1 figure");
      fireEvent.press(screen.getByText("Numbers 1, 2, 3 …"));
      fireEvent.press(screen.getByLabelText("Remove level: 1"));
      fireEvent.press(screen.getByRole("radio", { name: "3" }));
      fireEvent.press(screen.getByText("Move and remove"));
      fireEvent.press(screen.getByText("Save"));

      await waitFor(async () =>
        expect((await storedLists())[0].levels).toEqual([
          { id: "intermediate", name: "2" },
          { id: "advanced", name: "3" },
        ]),
      );
      const stored = JSON.parse(
        (await AsyncStorage.getItem(`@patterns_${list.id}`)) ?? "[]",
      );
      expect(stored.map((p: { level?: string }) => p.level)).toEqual([
        "advanced",
        "advanced",
      ]);
    });
  });

  describe("editing a list's tags", () => {
    it("renames, merges and deletes them on every figure when saved", async () => {
      const list = createTestPatternList({ name: "Salsa" });
      const type = list.patternTypes[0].id;
      seedAsyncStorage({
        [`@patterns_${list.id}`]: JSON.stringify([
          createTestPattern(type, { id: 1, tags: ["Spin", "Basic"] }),
          createTestPattern(type, { id: 2, tags: ["Dip", "basic"] }),
        ]),
      });
      await renderSelector([list]);

      fireEvent(screen.getByText("Salsa"), "longPress");
      fireEvent.press(screen.getByText("Edit Figure List"));
      fireEvent.press(await screen.findByText("Tags"));
      // Spin into Basic, then Dip away.
      fireEvent.press(await screen.findByLabelText("Rename Spin"));
      fireEvent.changeText(screen.getByLabelText("Tag name"), "BASIC");
      fireEvent.press(screen.getByText("Rename"));
      fireEvent.press(screen.getByText("Merge"));
      fireEvent.press(screen.getByLabelText("Delete Dip"));
      fireEvent.press(screen.getByText("Delete"));
      fireEvent.press(screen.getByText("Save"));

      await waitFor(async () => {
        const stored = JSON.parse(
          (await AsyncStorage.getItem(`@patterns_${list.id}`)) ?? "[]",
        );
        expect(stored.map((p: { tags: string[] }) => p.tags)).toEqual([
          ["Basic"],
          ["basic"],
        ]);
      });
    });
  });

  describe("editing a list's types", () => {
    it("moves the figures of a removed type to the one chosen", async () => {
      const list = createTestPatternList({ name: "Salsa" });
      const [push, pass] = list.patternTypes;
      seedAsyncStorage({
        [`@patterns_${list.id}`]: JSON.stringify([
          createTestPattern(push.id, { id: 1 }),
          createTestPattern(pass.id, { id: 2 }),
        ]),
      });
      await renderSelector([list]);

      fireEvent(screen.getByText("Salsa"), "longPress");
      fireEvent.press(screen.getByText("Edit Figure List"));
      fireEvent.press(await screen.findByText("Figure Types"));
      await screen.findAllByText("Used by 1 figure");
      fireEvent.press(screen.getByLabelText("Remove type: push"));
      fireEvent.press(screen.getByText("Move and remove"));
      fireEvent.press(screen.getByText("Save"));

      await waitFor(async () =>
        expect((await storedLists())[0].patternTypes).toEqual([pass]),
      );
      const stored = JSON.parse(
        (await AsyncStorage.getItem(`@patterns_${list.id}`)) ?? "[]",
      );
      expect(stored.map((p: { typeId: string }) => p.typeId)).toEqual([
        pass.id,
        pass.id,
      ]);
    });
  });
});
