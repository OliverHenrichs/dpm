import React from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import FigureNotes from "@/src/pattern/notes/FigureNotes";
import WaysIn from "@/src/pattern/notes/WaysIn";
import StepPicker from "@/src/pattern/sequences/StepPicker";
import { usePatternCrud } from "@/src/pattern/list/hooks/usePatternCrud";
import { IFigureNote, IPattern } from "@/src/pattern/types/IPatternList";
import {
  createTestPattern,
  createTestPatternList,
} from "@/utils/testFactories";
import {
  fireEvent,
  render,
  renderWithProviders,
  screen,
  within,
} from "@/utils/renderWithProviders";

jest.mock("@/src/firebase/FirebaseListService", () => ({
  syncPublishedList: jest.fn(() => Promise.resolve()),
  subscribeToSharedList: jest.fn(() => () => {}),
}));

const onOpenPattern = jest.fn();

/** Figure 1's notes as the list holds them now, as the details show them. */
const Live: React.FC = () => {
  const { patterns } = usePatternCrud();
  const pattern = patterns.find((p) => p.id === 1);
  return pattern ? (
    <FigureNotes pattern={pattern} onOpenPattern={onOpenPattern} />
  ) : null;
};

const stored = async (listId: string): Promise<IPattern[]> =>
  JSON.parse((await AsyncStorage.getItem(`@patterns_${listId}`)) ?? "[]");

const leading: IFigureNote = {
  id: "n",
  text: "Rotate on the spot",
  videoRefs: [],
  position: "amends",
  leadsInto: [
    { id: "o", targets: [{ patternId: 2 }], text: "leader takes over" },
  ],
  carriesOn: true,
};

function renderNotes(notes?: IFigureNote[]) {
  const list = createTestPatternList();
  const patterns = [
    createTestPattern("push", { id: 1, name: "Slingshot", notes }),
    createTestPattern("push", { id: 2, name: "One-Foot Spin" }),
  ];
  renderWithProviders(<Live />, {
    lists: [list],
    patterns: { [list.id]: patterns },
  });
  return list;
}

beforeEach(() => onOpenPattern.mockClear());

describe("Leads into", () => {
  it("picks a figure and Carries on in the form, and saves them", async () => {
    const list = renderNotes();
    fireEvent.press(await screen.findByText("Add a note"));
    fireEvent.changeText(
      await screen.findByLabelText("Text"),
      "Rotate on the spot",
    );
    fireEvent.press(screen.getByText("Figure"));
    fireEvent.press(await screen.findByText("One-Foot Spin"));
    expect(await screen.findByText("Picked (1/10)")).toBeTruthy();
    fireEvent.press(screen.getByText("Done"));
    fireEvent.changeText(
      screen.getByLabelText("Line for option 1"),
      "leader takes over",
    );
    fireEvent.press(screen.getByText("Carries on"));
    fireEvent.press(screen.getByText("Save note"));

    expect(
      await screen.findByText(/^→ One-Foot Spin · carries on/),
    ).toBeTruthy();
    const [figure] = await stored(list.id);
    expect(figure.notes?.[0]).toEqual(
      expect.objectContaining({
        leadsInto: [
          {
            id: expect.any(String),
            targets: [{ patternId: 2 }],
            text: "leader takes over",
          },
        ],
        carriesOn: true,
      }),
    );
  });

  it("shows where the open note leads, each figure opening it", async () => {
    renderNotes([leading]);
    expect(
      await screen.findByText(/During → One-Foot Spin · carries on/),
    ).toBeTruthy();
    fireEvent.press(screen.getByText("Rotate on the spot"));
    expect(await screen.findByText("leader takes over")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("One-Foot Spin"));
    expect(onOpenPattern).toHaveBeenCalledWith(2);
  });

  it("warns before converting a note that leads somewhere", async () => {
    renderNotes([leading]);
    fireEvent.press(await screen.findByText("Rotate on the spot"));
    fireEvent.press(await screen.findByText("Make it a modifier"));
    expect(
      await screen.findByText(/Where this note leads doesn't come along/),
    ).toBeTruthy();
    fireEvent.press(screen.getByText("Go on"));
    expect(await screen.findByLabelText("New modifier")).toBeTruthy();
  });
});

describe("Opening a note from Ways in", () => {
  it("opens the note a request names", async () => {
    const list = createTestPatternList();
    const pattern = createTestPattern("push", {
      id: 1,
      name: "Slingshot",
      notes: [leading],
    });
    renderWithProviders(
      <FigureNotes pattern={pattern} openNote={{ noteId: "n", at: 1 }} />,
      { lists: [list], patterns: { [list.id]: [pattern] } },
    );
    expect(await screen.findByText("On Slingshot")).toBeTruthy();
  });
});

describe("Ways in", () => {
  const from = createTestPattern("push", {
    id: 1,
    name: "Slingshot",
    notes: [leading],
  });
  const target = createTestPattern("push", { id: 2, name: "One-Foot Spin" });

  it("lists the notes that lead into the figure, each opening its note", () => {
    const onOpenNote = jest.fn();
    render(
      <WaysIn
        pattern={target}
        patterns={[from, target]}
        modifiers={[]}
        onOpenNote={onOpenNote}
      />,
    );
    expect(screen.getByText("Ways in · 1")).toBeTruthy();
    fireEvent.press(screen.getByText("From Slingshot · During"));
    expect(onOpenNote).toHaveBeenCalledWith(1, "n");
  });

  it("shows nothing on a figure no note leads into", () => {
    render(<WaysIn pattern={from} patterns={[from, target]} modifiers={[]} />);
    expect(screen.queryByTestId("ways-in")).toBeNull();
  });
});

describe("Often next from notes", () => {
  it("offers a note's figures after the sequences' ones, marked as from a note", () => {
    const a = createTestPattern("push", { id: 2, name: "One-Foot Spin" });
    const b = createTestPattern("push", { id: 3, name: "Sugar Push" });
    render(
      <StepPicker
        visible
        patterns={[a, b]}
        patternTypes={[]}
        hints={[b]}
        noteHints={[a]}
        onPickFigure={jest.fn()}
        onPickFree={jest.fn()}
        onClose={jest.fn()}
      />,
    );
    const hints = within(screen.getByTestId("step-picker-hints"));
    expect(
      hints
        .getAllByText(/One-Foot Spin|Sugar Push/)
        .map((n) => n.props.children),
    ).toEqual(["Sugar Push", "One-Foot Spin"]);
    expect(hints.getByText("from a note")).toBeTruthy();
  });
});
