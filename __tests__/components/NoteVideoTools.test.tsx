import React from "react";
import * as ImagePicker from "expo-image-picker";
import { seedBinaryFile } from "@/__mocks__/expo-file-system";
import NoteForm from "@/src/pattern/notes/NoteForm";
import { jobStore } from "@/src/anonymize/jobs/jobStore";
import { clearReplacements } from "@/src/anonymize/jobs/replaceVideo";
import { AnonymizeProvider } from "@/src/anonymize/providers/AnonymizeProvider";
import { IFigureNote } from "@/src/pattern/types/IPatternList";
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

const OUTPUT = "file:///cache/anonymized-out.mp4";

const mockProvider: AnonymizeProvider = {
  id: "fake",
  labelKey: "anonymizeProviderTracking",
  minSeconds: 1,
  maxSeconds: 30,
  sendsFootageOffDevice: false,
  promptCount: 0,
  isAvailable: () => true,
  run: async () => ({ uri: OUTPUT }),
};

// The native pipeline is absent under jest; stand in an available provider.
jest.mock("@/src/anonymize/providers/allProviders", () => ({
  get ALL_PROVIDERS() {
    return [mockProvider];
  },
}));

// The native module is absent under jest; stand in for the cut.
jest.mock("@/src/anonymize/shortenVideo", () => ({
  canShortenVideos: () => true,
  shortenVideo: jest.fn(async () => "file:///cache/anonymized-out.mp4"),
}));

// The real panel needs expo-video; this one shows which video it was opened on and offers
// the two hand-overs as plain buttons.
jest.mock("@/src/anonymize/components/VideoEditPanel", () => ({
  __esModule: true,
  default: ({
    sourceUri,
    providers,
    onShorten,
    onAnonymize,
    cutOptions,
  }: {
    sourceUri: string;
    providers: unknown[];
    onShorten: (r: object) => void;
    onAnonymize: (p: unknown, r: object) => void;
    cutOptions?: (cut: "shorten" | "anonymize") => React.ReactNode;
  }) => {
    const { Text: MockText } = jest.requireActual("react-native");
    const window = { sourceUri, startSeconds: 1, endSeconds: 4 };
    return (
      <>
        <MockText>{`trim ${sourceUri}`}</MockText>
        {cutOptions?.("shorten")}
        <MockText onPress={() => onShorten(window)}>mock shorten</MockText>
        {providers.length > 0 && (
          <MockText onPress={() => onAnonymize(providers[0], window)}>
            mock anonymize
          </MockText>
        )}
      </>
    );
  },
}));

const mockedPicker = ImagePicker.launchImageLibraryAsync as jest.MockedFunction<
  typeof ImagePicker.launchImageLibraryAsync
>;

const SOURCE = "file:///document/video-a.mp4";

beforeEach(() => {
  mockedPicker.mockResolvedValue({ canceled: true } as never);
  seedBinaryFile(OUTPUT, Buffer.from([1]));
});

afterEach(async () => {
  await jobStore.reset();
  clearReplacements();
});

function renderNoteForm(note: IFigureNote) {
  const list = createTestPatternList();
  const pattern = createTestPattern("push", {
    id: 1,
    name: "Slingshot",
    notes: [note],
  });
  const onSave = jest.fn(async (_: IFigureNote) => true);
  renderWithProviders(
    <NoteForm
      subject={{ kind: "figure", pattern }}
      patterns={[pattern]}
      patternTypes={[]}
      modifiers={[]}
      note={note}
      onSave={onSave}
      onCancel={jest.fn()}
    />,
    { lists: [list], patterns: { [list.id]: [pattern] } },
  );
  return { saved: () => onSave.mock.calls.at(-1)![0] };
}

describe("a note's video tools", () => {
  it("shortens a note's video as a job that replaces it in the draft", async () => {
    const { saved } = renderNoteForm({
      id: "n",
      text: "Lean back",
      videoRefs: [{ type: "local", value: SOURCE }],
    });

    fireEvent.press(await screen.findByLabelText("Edit video 1"));
    fireEvent.press(await screen.findByText("mock shorten"));
    fireEvent.press(await screen.findByText("Review"));
    fireEvent.press(await screen.findByText("Replace the original"));
    await waitFor(() => expect(jobStore.getJobs()[0]?.status).toBe("done"));

    fireEvent.press(screen.getByText("Save note"));
    await waitFor(() =>
      expect(saved().videoRefs[0].value).toMatch(
        /^file:\/\/\/document\/shortened-/,
      ),
    );
  });

  it("opens a note's transcript, and offers no edit for an online video", async () => {
    renderNoteForm({
      id: "n",
      videoRefs: [
        {
          type: "url",
          value: "https://youtu.be/a",
          transcript: {
            language: "en",
            model: "whisper-base-q5_1",
            createdAt: 1,
            segments: [{ start: 0, end: 1, text: "Let the left hand go." }],
          },
        },
      ],
    });

    expect(screen.queryByLabelText("Edit video 1")).toBeNull();
    fireEvent.press(
      await screen.findByLabelText("Open the transcript of video 1"),
    );
    expect(await screen.findByText(/Let the left hand go\./)).toBeTruthy();
  });
});
