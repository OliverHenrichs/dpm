import React from "react";
import { Modal } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import PatternListManager from "@/src/pattern/list/PatternListManager";
import {
  IModifier,
  IModifierGroup,
  IPatternList,
} from "@/src/pattern/types/IPatternList";
import {
  createTestPatternList,
  createTestPatternType,
} from "@/utils/testFactories";
import {
  fireEvent,
  renderWithProviders,
  screen,
  waitFor,
  within,
} from "@/utils/renderWithProviders";

jest.mock("@/src/firebase/FirebaseListService", () => ({
  syncPublishedList: jest.fn(() => Promise.resolve()),
  subscribeToSharedList: jest.fn(() => () => {}),
}));

const TYPE = createTestPatternType({ slug: "push" });

const group: IModifierGroup = {
  id: "g",
  name: "Anchor",
  position: "postfix",
  description: "a placeholder principle",
};

const universal = (
  name: string,
  extra: Partial<IModifier> = {},
): IModifier => ({
  id: name,
  name,
  position: "amends",
  universal: true,
  videoRefs: [],
  ...extra,
});

const storedList = async (listId: string): Promise<IPatternList> => {
  const lists: IPatternList[] = JSON.parse(
    (await AsyncStorage.getItem("@patternLists")) ?? "[]",
  );
  return lists.find((l) => l.id === listId)!;
};

async function renderTab(overrides: Partial<IPatternList> = {}) {
  const list = createTestPatternList({ patternTypes: [TYPE], ...overrides });
  renderWithProviders(<PatternListManager />, {
    lists: [list],
    patterns: { [list.id]: [] },
  });
  await waitFor(() =>
    expect(screen.getByLabelText("Sort Figures")).toBeOnTheScreen(),
  );
  fireEvent.press(screen.getByText(/Modifiers/));
  return list;
}

describe("modifier groups in the Modifiers tab", () => {
  it("adds a group from the + menu", async () => {
    const list = await renderTab();
    fireEvent.press(screen.getByLabelText("Add Modifier"));
    fireEvent.press(screen.getByText("New group"));
    fireEvent.changeText(screen.getByLabelText("Group name"), "Anchor");
    fireEvent.press(screen.getByText("Exit"));
    fireEvent.changeText(
      screen.getByLabelText("Description"),
      "a placeholder principle",
    );
    fireEvent.press(screen.getByText("Save"));

    expect(await screen.findByText("Group · Exit · universal")).toBeTruthy();
    expect(screen.getByText("a placeholder principle")).toBeTruthy();
    const stored = await storedList(list.id);
    expect(stored.modifierGroups).toEqual([
      {
        id: expect.any(String),
        name: "Anchor",
        position: "postfix",
        description: "a placeholder principle",
      },
    ]);
  });

  it("edits a group, and closes the form and the menu without saving", async () => {
    const list = await renderTab({ modifierGroups: [group] });
    fireEvent.press(await screen.findByLabelText("Edit group"));
    fireEvent.changeText(screen.getByLabelText("Group name"), "Anchors");
    fireEvent.press(screen.getByText("Save"));
    expect(await screen.findByText("Anchors")).toBeTruthy();
    expect((await storedList(list.id)).modifierGroups![0].name).toBe("Anchors");

    fireEvent.press(screen.getByLabelText("Edit group"));
    fireEvent.press(screen.getByText("Cancel"));
    expect(screen.queryByLabelText("Group name")).toBeNull();
    fireEvent.press(screen.getByLabelText("Edit group"));
    const open = () =>
      screen.UNSAFE_getAllByType(Modal).find((m) => m.props.visible)!;
    fireEvent(open(), "requestClose");
    expect(screen.queryByLabelText("Group name")).toBeNull();

    fireEvent.press(screen.getByLabelText("Add Modifier"));
    fireEvent.press(screen.getByLabelText("Close"));
    expect(screen.queryByText("New group")).toBeNull();
  });

  it("lists a group's variants in its card and the rest below", async () => {
    await renderTab({
      modifierGroups: [group],
      modifiers: [
        universal("Low", { groupId: "g", position: "postfix" }),
        universal("Hesitation"),
      ],
    });
    const card = await screen.findByTestId("modifier-group-g");
    expect(within(card).getByText("Variants (1)")).toBeTruthy();
    expect(within(card).getByText("Low")).toBeTruthy();
    expect(within(card).queryByText("Hesitation")).toBeNull();
    expect(screen.getByText("Hesitation")).toBeTruthy();
  });

  it("adds a variant from the card, in the group with its position locked", async () => {
    const list = await renderTab({ modifierGroups: [group] });
    fireEvent.press(await screen.findByLabelText("Add a variant to Anchor"));
    expect(
      screen.getByText("A grouped modifier has its group's position."),
    ).toBeTruthy();
    fireEvent.changeText(screen.getByPlaceholderText("Modifier Name"), "Low");
    fireEvent.press(screen.getByText("Save"));

    await waitFor(async () =>
      expect((await storedList(list.id)).modifiers).toEqual([
        expect.objectContaining({
          name: "Low",
          universal: true,
          groupId: "g",
          position: "postfix",
        }),
      ]),
    );
  });

  it("puts a universal modifier into a group from its form", async () => {
    const list = await renderTab({
      modifierGroups: [group],
      modifiers: [universal("Low")],
    });
    fireEvent.press(await screen.findByLabelText("Edit Modifier"));
    expect(screen.getByText("Group (optional)")).toBeTruthy();
    // The form's sheet comes before the card in the tree.
    fireEvent.press(screen.getAllByText("Anchor")[0]);
    fireEvent.press(screen.getByText("Save"));

    await waitFor(async () =>
      expect((await storedList(list.id)).modifiers[0]).toEqual(
        expect.objectContaining({ groupId: "g", position: "postfix" }),
      ),
    );
  });

  it("deletes a group after asking, keeping its variants and naming its notes", async () => {
    const list = await renderTab({
      modifierGroups: [
        { ...group, notes: [{ id: "n", text: "a note", videoRefs: [] }] },
      ],
      modifiers: [universal("Low", { groupId: "g", position: "postfix" })],
    });
    fireEvent.press(await screen.findByLabelText("Delete group"));
    expect(
      screen.getByText(
        "Its variants stay, as universal modifiers outside a group. Its notes (1) are deleted too.",
      ),
    ).toBeTruthy();
    fireEvent.press(screen.getByText("Delete"));

    await waitFor(async () => {
      const stored = await storedList(list.id);
      expect(stored.modifierGroups).toBeUndefined();
      expect(stored.modifiers).toEqual([
        expect.not.objectContaining({ groupId: expect.anything() }),
      ]);
    });
    expect(screen.queryByTestId("modifier-group-g")).toBeNull();
    expect(screen.getByText("Low")).toBeTruthy();
  });

  it("adds a note to a group, without position or leads", async () => {
    const list = await renderTab({ modifierGroups: [group] });
    fireEvent.press(await screen.findByLabelText("Add a note"));
    expect(screen.getByText("Add Note to Anchor")).toBeTruthy();
    expect(screen.queryByText("Where in the figure (optional)")).toBeNull();
    fireEvent.changeText(screen.getByLabelText("Text"), "a placeholder anchor");
    fireEvent.press(screen.getByText("Save note"));

    expect(await screen.findByText("Notes (1)")).toBeTruthy();
    const stored = await storedList(list.id);
    expect(stored.modifierGroups![0].notes).toEqual([
      expect.objectContaining({ text: "a placeholder anchor" }),
    ]);
  });

  it("makes a group's note a variant of the group", async () => {
    const list = await renderTab({
      modifierGroups: [
        { ...group, notes: [{ id: "n", text: "a note", videoRefs: [] }] },
      ],
    });
    fireEvent.press(await screen.findByText("a note"));
    fireEvent.press(screen.getByText("Make it a modifier"));
    fireEvent.changeText(screen.getByLabelText("Modifier Name"), "Low");
    fireEvent.press(screen.getByText("Make it a variant"));

    await waitFor(async () => {
      const stored = await storedList(list.id);
      expect(stored.modifierGroups).toEqual([group]);
      expect(stored.modifiers).toEqual([
        expect.objectContaining({
          name: "Low",
          groupId: "g",
          description: "a note",
        }),
      ]);
    });
  });

  it("finds a group by its description", async () => {
    await renderTab({
      modifierGroups: [group, { id: "h", name: "Other", position: "prefix" }],
      modifiers: [universal("Hesitation")],
    });
    fireEvent.press(await screen.findByLabelText("Filter Modifiers"));
    fireEvent.changeText(
      screen.getByPlaceholderText("Search by name..."),
      "placeholder principle",
    );
    fireEvent.press(screen.getByText("Apply"));

    expect(await screen.findByTestId("modifier-group-g")).toBeTruthy();
    expect(screen.queryByTestId("modifier-group-h")).toBeNull();
    expect(screen.queryByText("Hesitation")).toBeNull();
  });

  it("shows groups on a read-only list without editing", async () => {
    await renderTab({
      readonly: true,
      modifierGroups: [
        { ...group, notes: [{ id: "n", text: "a note", videoRefs: [] }] },
      ],
    });
    expect(await screen.findByTestId("modifier-group-g")).toBeTruthy();
    expect(screen.getByText("a note")).toBeTruthy();
    expect(screen.queryByLabelText("Delete group")).toBeNull();
    expect(screen.queryByLabelText("Add a variant to Anchor")).toBeNull();
    expect(screen.queryByText("+ Note")).toBeNull();
  });
});
