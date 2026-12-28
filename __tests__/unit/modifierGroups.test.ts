import {
  cleanGroup,
  cleanGroupNote,
  fitGroupsOf,
  fitModifiers,
  fitSequences,
  fitStep,
  stepPicks,
} from "@/src/pattern/list/modifierGroups";
import { cleanSequence } from "@/src/pattern/sequences/sequences";
import { normalizeList } from "@/src/pattern/data/validation/normalizeList";
import { validateSharedList } from "@/src/pattern/data/validation/validateSharedList";
import { publishedGroups } from "@/src/firebase/publishedContent";
import {
  IModifier,
  IModifierGroup,
  ISequence,
  ISequenceFigureStep,
} from "@/src/pattern/types/IPatternList";
import {
  createTestPattern,
  createTestPatternList,
  createTestPatternType,
} from "@/utils/testFactories";

const TYPE = createTestPatternType({ slug: "push" });

const modifier = (id: string, extra: Partial<IModifier> = {}): IModifier => ({
  id,
  name: id,
  position: "amends",
  universal: true,
  videoRefs: [],
  ...extra,
});

// Two groups of universal modifiers (placeholders, not real anchor names), one free universal
// and one attached modifier.
const anchor: IModifierGroup = {
  id: "anchor",
  name: "Anchor",
  position: "postfix",
};
const styling: IModifierGroup = {
  id: "style",
  name: "Styling",
  position: "amends",
};
const groups = [anchor, styling];
const modifiers: IModifier[] = [
  modifier("a1", { groupId: "anchor", position: "postfix" }),
  modifier("a2", { groupId: "anchor", position: "postfix" }),
  modifier("s1", { groupId: "style" }),
  modifier("free"),
  modifier("attached", { universal: false }),
];

const step = (
  extra: Partial<ISequenceFigureStep> = {},
): ISequenceFigureStep => ({
  kind: "figure",
  id: "s",
  patternId: 1,
  ...extra,
});

describe("fitModifiers", () => {
  it("drops a link to a missing group or on an attached modifier, and sets the position", () => {
    const fitted = fitModifiers(
      [
        modifier("lost", { groupId: "gone" }),
        modifier("att", { universal: false, groupId: "anchor" }),
        modifier("moved", { groupId: "anchor", position: "prefix" }),
      ],
      groups,
    );
    expect(fitted[0].groupId).toBeUndefined();
    expect(fitted[1].groupId).toBeUndefined();
    expect(fitted[2]).toMatchObject({ groupId: "anchor", position: "postfix" });
  });

  it("returns the same array when everything holds", () => {
    expect(fitModifiers(modifiers, groups)).toBe(modifiers);
  });
});

describe("fitStep", () => {
  it("keeps one pick per group, the first", () => {
    expect(fitStep(step({ picks: ["a1", "a2", "s1"] }), modifiers)).toEqual(
      step({ picks: ["a1", "s1"] }),
    );
  });

  it("moves a grouped variant to its group's pick, unless one is there", () => {
    expect(fitStep(step({ modifierId: "a1" }), modifiers)).toEqual(
      step({ picks: ["a1"] }),
    );
    expect(
      fitStep(step({ modifierId: "a1", picks: ["a2"] }), modifiers),
    ).toEqual(step({ picks: ["a2"] }));
  });

  it("makes a pick no longer grouped the variant when it is free, else drops it", () => {
    expect(fitStep(step({ picks: ["free"] }), modifiers)).toEqual(
      step({ modifierId: "free" }),
    );
    expect(
      fitStep(step({ modifierId: "attached", picks: ["free"] }), modifiers),
    ).toEqual(step({ modifierId: "attached" }));
  });

  it("drops a pick of a modifier the list lacks, and keeps a step that holds", () => {
    expect(fitStep(step({ picks: ["nope"] }), modifiers)).toEqual(step());
    const fine = step({ modifierId: "attached", picks: ["a1"] });
    expect(fitStep(fine, modifiers)).toBe(fine);
  });
});

describe("fitSequences and fitGroupsOf", () => {
  const sequence: ISequence = {
    id: "q",
    name: "Combo",
    createdAt: 1,
    steps: [
      step({ modifierId: "a1" }),
      { kind: "free", id: "f", text: "Pose" },
    ],
  };

  it("returns the same sequences when every step holds", () => {
    const held = [{ ...sequence, steps: [step({ picks: ["a1"] })] }];
    expect(fitSequences(held, modifiers)).toBe(held);
  });

  it("fits modifiers first, then steps", () => {
    // Taking the group away makes a1 a free universal modifier: the pick becomes the variant.
    const list = fitGroupsOf({
      modifiers,
      modifierGroups: [styling],
      sequences: [{ ...sequence, steps: [step({ picks: ["a1", "s1"] })] }],
    });
    expect(list.modifiers[0].groupId).toBeUndefined();
    expect(list.sequences![0].steps[0]).toEqual(
      step({ modifierId: "a1", picks: ["s1"] }),
    );
  });

  it("leaves a list that holds as it is", () => {
    const list = { modifiers, modifierGroups: groups };
    expect(fitGroupsOf(list)).toBe(list);
  });
});

describe("cleanGroup", () => {
  it("trims, drops empty keys, and keeps notes without position or leads", () => {
    expect(
      cleanGroup({
        id: "g",
        name: "  Anchor ",
        position: "postfix",
        description: "  ",
        notes: [
          {
            id: "n",
            text: " slower ",
            videoRefs: [],
            position: "prefix",
            leadsInto: [{ id: "o", targets: [{ patternId: 1 }] }],
            carriesOn: true,
          },
          { id: "empty", videoRefs: [] },
        ],
      }),
    ).toEqual({
      id: "g",
      name: "Anchor",
      position: "postfix",
      notes: [{ id: "n", text: "slower", videoRefs: [] }],
    });
  });

  it("refuses a blank name", () => {
    expect(cleanGroup({ ...anchor, name: " " })).toBeUndefined();
    expect(cleanGroupNote({ id: "n", videoRefs: [] })).toBeUndefined();
  });
});

describe("stepPicks", () => {
  it("names each pick with its group, in the list's group order", () => {
    expect(
      stepPicks(step({ picks: ["s1", "a2"] }), modifiers, groups).map(
        (p) => `${p.group.name}: ${p.modifier.name}`,
      ),
    ).toEqual(["Anchor: a2", "Styling: s1"]);
  });
});

describe("saving a sequence", () => {
  it("keeps picks and fits them to the groups", () => {
    const pattern = createTestPattern(TYPE.id, { id: 1 });
    const saved = cleanSequence(
      {
        id: "q",
        name: "Combo",
        createdAt: 1,
        steps: [step({ modifierId: "a1", picks: ["s1"] })],
      },
      [pattern],
      modifiers,
    );
    expect(saved.steps[0]).toEqual(step({ picks: ["s1", "a1"] }));
  });
});

describe("importing and following groups", () => {
  const raw = (extra: Record<string, unknown>) => ({
    ...createTestPatternList({ patternTypes: [TYPE] }),
    patterns: [createTestPattern(TYPE.id, { id: 1, name: "Whip" })],
    ...extra,
  });

  it("keeps well-formed groups, links and picks", () => {
    const list = normalizeList(
      raw({
        modifiers,
        modifierGroups: groups,
        sequences: [
          {
            id: "q",
            name: "Combo",
            createdAt: 1,
            steps: [step({ modifierId: "attached", picks: ["a1"] })],
          },
        ],
      }),
      0,
      [],
      [],
    )!;
    expect(list.modifierGroups).toEqual(groups);
    expect(list.modifiers.map((m) => m.groupId)).toEqual([
      "anchor",
      "anchor",
      "style",
      undefined,
      undefined,
    ]);
    // The attached modifier isn't one Whip has, so only the pick stays.
    expect(list.sequences![0].steps[0]).toEqual(step({ picks: ["a1"] }));
  });

  it("repairs what a hand-edited file or a forged list could hold", () => {
    const list = normalizeList(
      raw({
        modifiers: [
          modifier("a1", { groupId: "anchor", position: "prefix" }),
          modifier("lost", { groupId: "gone" }),
        ],
        modifierGroups: [
          { ...anchor, position: "sideways", notes: [{ id: "n", text: "x" }] },
          { ...anchor, name: "Twice" },
          { id: "blank", name: "  " },
          "nope",
        ],
        sequences: [
          {
            id: "q",
            name: "Combo",
            createdAt: 1,
            steps: [
              { ...step({ modifierId: "a1" }), picks: ["lost", 5, "nope"] },
            ],
          },
        ],
      }),
      0,
      [],
      [],
    )!;
    expect(list.modifierGroups).toEqual([
      {
        id: "anchor",
        name: "Anchor",
        position: "amends",
        notes: [{ id: "n", text: "x", videoRefs: [] }],
      },
    ]);
    expect(list.modifiers[0]).toMatchObject({ position: "amends" });
    expect(list.modifiers[1].groupId).toBeUndefined();
    // "lost" is a free universal one now: the variant moved to a pick, so it takes the variant.
    expect(list.sequences![0].steps[0]).toEqual(
      step({ modifierId: "lost", picks: ["a1"] }),
    );
  });

  it("drops a key with no groups left", () => {
    const list = normalizeList(raw({ modifierGroups: [] }), 0, [], [])!;
    expect("modifierGroups" in list).toBe(false);
  });

  it("keeps only web videos and no dates in a published or followed group's notes", () => {
    const group: IModifierGroup = {
      ...anchor,
      notes: [
        {
          id: "web",
          videoRefs: [
            { type: "url", value: "https://example.com/v" },
            { type: "local", value: "file:///v.mp4" },
          ],
          createdAt: 5,
        },
        { id: "local", videoRefs: [{ type: "local", value: "file:///w.mp4" }] },
      ],
    };
    const [published] = publishedGroups([group]);
    expect(published.notes).toEqual([
      {
        id: "web",
        videoRefs: [{ type: "url", value: "https://example.com/v" }],
      },
    ]);
    const { patterns, ...rest } = raw({ modifierGroups: [group] });
    const shared = validateSharedList(rest, patterns, "CODE")!;
    expect(shared.modifierGroups![0].notes!.map((n) => n.id)).toEqual(["web"]);
  });
});
