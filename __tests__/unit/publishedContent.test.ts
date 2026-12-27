import {
  publishedModifiers,
  publishedPattern,
  publishedSequences,
} from "@/src/firebase/publishedContent";
import { ISequence, IVideoReference } from "@/src/pattern/types/IPatternList";
import { createTestPattern } from "@/utils/testFactories";

const transcript = {
  language: "en",
  model: "whisper-base-q5_1",
  createdAt: 0,
  segments: [],
};
const local: IVideoReference = {
  type: "local",
  value: "file:///data/user/0/app/files/imported-1.mp4",
  transcript,
};
const online: IVideoReference = {
  type: "url",
  value: "https://youtu.be/abc",
  startTime: 12,
};

describe("publishedPattern", () => {
  it("keeps URL videos and drops local ones, also on modifier attachments", () => {
    const pattern = createTestPattern("t", {
      videoRefs: [local, online],
      modifierRefs: [{ modifierId: "m", videoRefs: [online, local] }],
    });

    const published = publishedPattern(pattern);

    expect(published.videoRefs).toEqual([online]);
    expect(published.modifierRefs).toEqual([
      { modifierId: "m", videoRefs: [online] },
    ]);
    expect(pattern.videoRefs).toEqual([local, online]);
  });

  it("drops transcripts from URL videos", () => {
    const pattern = createTestPattern("t", {
      videoRefs: [{ ...online, transcript }],
    });

    expect(publishedPattern(pattern).videoRefs).toEqual([online]);
  });

  it("publishes notes with links only, keeps text, and leaves out when they were added", () => {
    const pattern = createTestPattern("t", {
      alsoCalled: ["Catapult"],
      notes: [
        { id: "a", text: "Words", videoRefs: [local], createdAt: 5 },
        { id: "b", videoRefs: [local] },
        { id: "c", videoRefs: [{ ...online, transcript }], position: "amends" },
      ],
    });

    const published = publishedPattern(pattern);

    expect(published.alsoCalled).toEqual(["Catapult"]);
    expect(published.notes).toEqual([
      { id: "a", text: "Words", videoRefs: [] },
      { id: "c", videoRefs: [online], position: "amends" },
    ]);
  });

  it("leaves out when the pattern was added", () => {
    const pattern = createTestPattern("t", { createdAt: 1_760_000_000_000 });

    expect(publishedPattern(pattern)).not.toHaveProperty("createdAt");
  });
});

describe("publishedModifiers", () => {
  it("keeps only a universal modifier's URL videos, without transcripts", () => {
    const published = publishedModifiers([
      {
        id: "m",
        name: "hesitation",
        position: "prefix",
        universal: true,
        videoRefs: [local, { ...online, transcript }],
      },
    ]);

    expect(published[0].videoRefs).toEqual([online]);
  });
});

describe("publishedSequences", () => {
  const marked = (video: IVideoReference): ISequence => ({
    id: "s",
    name: "Rallye",
    createdAt: 1,
    video,
    steps: [{ kind: "free", id: "a", text: "pose", at: 4 }],
  });

  it("keeps a link and its marks, without the transcript", () => {
    const [published] = publishedSequences([marked({ ...online, transcript })]);
    expect(published).toEqual(marked(online));
  });

  it("leaves a local video on the phone, and the marks with it", () => {
    const [published] = publishedSequences([marked(local)]);
    expect(published).toEqual({
      id: "s",
      name: "Rallye",
      createdAt: 1,
      steps: [{ kind: "free", id: "a", text: "pose" }],
    });
  });
});
