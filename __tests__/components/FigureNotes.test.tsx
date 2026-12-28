import React from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import FigureNotes from "@/src/pattern/notes/FigureNotes";
import { usePatternCrud } from "@/src/pattern/list/hooks/usePatternCrud";
import { IPattern } from "@/src/pattern/types/IPatternList";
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
  syncPublishedList: jest.fn(() => Promise.resolve()),
  subscribeToSharedList: jest.fn(() => () => {}),
}));

/** The notes of the figure as the list holds it now, as the details show them. */
const Live: React.FC = () => {
  const { patterns } = usePatternCrud();
  const pattern = patterns.find((p) => p.id === 1);
  return pattern ? <FigureNotes pattern={pattern} /> : null;
};

const stored = async (listId: string): Promise<IPattern[]> =>
  JSON.parse((await AsyncStorage.getItem(`@patterns_${listId}`)) ?? "[]");

function renderNotes(overrides: Partial<IPattern> = {}, readonly = false) {
  const list = createTestPatternList({ readonly });
  const pattern = createTestPattern("push", {
    id: 1,
    name: "Slingshot",
    tags: ["Course 2"],
    ...overrides,
  });
  renderWithProviders(<Live />, {
    lists: [list],
    patterns: { [list.id]: [pattern] },
  });
  return list;
}

describe("FigureNotes", () => {
  it("adds a text note, with the figure's tags to start with", async () => {
    const list = renderNotes();
    fireEvent.press(await screen.findByText("Add a note"));

    const save = await screen.findByText("Save note");
    expect(screen.getByText("Add Note to Slingshot")).toBeTruthy();
    expect(screen.getByText("Add a video or some text.")).toBeTruthy();
    fireEvent.changeText(
      screen.getByLabelText("Text"),
      "Lean back into a ride",
    );
    fireEvent.press(save);

    expect(await screen.findByText("Notes (1)")).toBeTruthy();
    expect(screen.getByText("Lean back into a ride")).toBeTruthy();
    const [figure] = await stored(list.id);
    expect(figure.notes).toEqual([
      expect.objectContaining({
        text: "Lean back into a ride",
        tags: ["Course 2"],
      }),
    ]);
  });

  it("opens a note and deletes it after asking", async () => {
    const list = renderNotes({
      notes: [{ id: "n", text: "Rotate on the spot", videoRefs: [] }],
    });
    fireEvent.press(await screen.findByText("Rotate on the spot"));
    expect(await screen.findByText("On Slingshot")).toBeTruthy();

    fireEvent.press(screen.getByText("Delete"));
    expect(await screen.findByText("Delete this note?")).toBeTruthy();
    fireEvent.press(screen.getAllByText("Delete").at(-1)!);

    await waitFor(async () =>
      expect("notes" in (await stored(list.id))[0]).toBe(false),
    );
    expect(await screen.findByText("Add a note")).toBeTruthy();
  });

  it("only shows notes on a read-only list", async () => {
    renderNotes(
      { notes: [{ id: "n", text: "Rotate on the spot", videoRefs: [] }] },
      true,
    );
    fireEvent.press(await screen.findByText("Rotate on the spot"));
    expect(await screen.findByText("On Slingshot")).toBeTruthy();
    expect(screen.queryByText("Edit")).toBeNull();
    expect(screen.queryByText("Delete")).toBeNull();
    expect(screen.queryByText("+ Note")).toBeNull();
  });

  it("is absent on a read-only list without notes", async () => {
    renderNotes({}, true);
    await waitFor(() =>
      expect(screen.queryByTestId("figure-notes")).toBeNull(),
    );
    expect(screen.queryByText("Add a note")).toBeNull();
  });

  it("makes a note a new modifier's variant of the figure", async () => {
    const list = renderNotes({
      notes: [{ id: "n", text: "Rotate on the spot", videoRefs: [] }],
    });
    fireEvent.press(await screen.findByText("Rotate on the spot"));
    fireEvent.press(await screen.findByText("Make it a modifier"));

    fireEvent.changeText(
      await screen.findByLabelText("New modifier"),
      "with a Rotation",
    );
    fireEvent.press(screen.getByText("Move to modifier"));

    await waitFor(async () =>
      expect("notes" in (await stored(list.id))[0]).toBe(false),
    );
    const [figure] = await stored(list.id);
    expect(figure.modifierRefs).toEqual([
      expect.objectContaining({
        overrides: { description: "Rotate on the spot" },
      }),
    ]);
  });

  it("makes a note a figure, and keeps it when the form is cancelled", async () => {
    const list = renderNotes({
      notes: [{ id: "n", text: "Rotate on the spot", videoRefs: [] }],
    });
    fireEvent.press(await screen.findByText("Rotate on the spot"));
    fireEvent.press(await screen.findByText("Make it a figure"));
    expect(await screen.findByDisplayValue("Rotate on the spot")).toBeTruthy();
    fireEvent.press(screen.getByText("Cancel"));
    expect(await screen.findByText("Notes (1)")).toBeTruthy();

    fireEvent.press(screen.getByText("Rotate on the spot"));
    fireEvent.press(await screen.findByText("Make it a figure"));
    fireEvent.changeText(
      await screen.findByPlaceholderText("Figure Name"),
      "Spot Turn",
    );
    fireEvent.press(screen.getByText("Save"));

    await waitFor(async () => expect(await stored(list.id)).toHaveLength(2));
    const [source, added] = await stored(list.id);
    expect("notes" in source).toBe(false);
    expect(added).toMatchObject({
      name: "Spot Turn",
      prerequisites: [1],
      description: "Rotate on the spot",
    });
  });
});
