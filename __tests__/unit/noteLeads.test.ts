import {
  cleanLeadsOf,
  cleanOptions,
  MAX_NOTE_OPTIONS,
  MAX_OPTION_TARGETS,
  MAX_OPTION_TEXT,
  notesLeadingInto,
  targetCheckFor,
} from "@/src/pattern/notes/leads";
import { cleanNote, textMatch } from "@/src/pattern/notes/notes";
import { noteStepHints } from "@/src/pattern/sequences/sequences";
import { normalizeList } from "@/src/pattern/data/validation/normalizeList";
import { validateSharedList } from "@/src/pattern/data/validation/validateSharedList";
import { ImportMessage } from "@/src/pattern/data/validation/importMessages";
import {
  IFigureNote,
  IModifier,
  INoteOption,
  IPattern,
} from "@/src/pattern/types/IPatternList";
import {
  createTestPattern,
  createTestPatternList,
  createTestPatternType,
} from "@/utils/testFactories";

const TYPE = createTestPatternType({ slug: "push" });
const attached: IModifier = {
  id: "attached",
  name: "with a Ride",
  position: "postfix",
  universal: false,
  videoRefs: [],
};
const universal: IModifier = { ...attached, id: "universal", universal: true };
const modifiers = [attached, universal];

const option = (
  targets: INoteOption["targets"],
  extra: Partial<INoteOption> = {},
): INoteOption => ({ id: `o${targets.length}`, targets, ...extra });

const note = (leadsInto?: INoteOption[]): IFigureNote => ({
  id: "n",
  text: "Leader lets the left hand go.",
  videoRefs: [],
  ...(leadsInto && { leadsInto }),
});

const figures = (): IPattern[] => [
  createTestPattern(TYPE.id, { id: 1, name: "Slingshot" }),
  createTestPattern(TYPE.id, {
    id: 2,
    name: "Ride A",
    modifierRefs: [{ modifierId: "attached", videoRefs: [] }],
  }),
  createTestPattern(TYPE.id, { id: 3, name: "One-Foot Spin" }),
];

describe("cleanOptions", () => {
  it("keeps each target once, trims the line and drops an empty option", () => {
    expect(
      cleanOptions([
        option([{ patternId: 2 }, { patternId: 2 }, { patternId: 3 }], {
          text: "  leans back  ",
        }),
        option([]),
      ]),
    ).toEqual([
      {
        id: "o3",
        targets: [{ patternId: 2 }, { patternId: 3 }],
        text: "leans back",
      },
    ]);
    expect(cleanOptions([option([])])).toBeUndefined();
    expect(cleanOptions(undefined)).toBeUndefined();
  });

  it("caps options, figures per option and the line, and renews a repeated id", () => {
    const many = Array.from({ length: MAX_OPTION_TARGETS + 3 }, (_, i) => ({
      patternId: i + 1,
    }));
    const cleaned = cleanOptions(
      Array.from({ length: MAX_NOTE_OPTIONS + 2 }, () => ({
        id: "same",
        targets: many,
        text: "x".repeat(MAX_OPTION_TEXT + 5),
      })),
    )!;
    expect(cleaned).toHaveLength(MAX_NOTE_OPTIONS);
    expect(cleaned[0].targets).toHaveLength(MAX_OPTION_TARGETS);
    expect(cleaned[0].text).toHaveLength(MAX_OPTION_TEXT);
    expect(new Set(cleaned.map((o) => o.id)).size).toBe(MAX_NOTE_OPTIONS);
  });

  it("keeps a variant the figure can be danced as, else the plain figure, and drops a missing figure", () => {
    const check = targetCheckFor(figures(), modifiers);
    expect(
      cleanOptions(
        [
          option([
            { patternId: 2, modifierId: "attached" },
            { patternId: 3, modifierId: "universal" },
            { patternId: 3, modifierId: "attached" },
            { patternId: 1, modifierId: "gone" },
            { patternId: 99 },
          ]),
        ],
        check,
      )![0].targets,
    ).toEqual([
      { patternId: 2, modifierId: "attached" },
      { patternId: 3, modifierId: "universal" },
      { patternId: 3 },
      { patternId: 1 },
    ]);
  });
});

describe("cleanNote", () => {
  it("keeps options and Carries on, and a note needs text or a video all the same", () => {
    const leads = [option([{ patternId: 2 }])];
    expect(cleanNote({ ...note(leads), carriesOn: true })).toMatchObject({
      leadsInto: leads,
      carriesOn: true,
    });
    expect(
      cleanNote({ id: "n", videoRefs: [], leadsInto: leads }),
    ).toBeUndefined();
  });
});

describe("cleanLeadsOf (deleting figures and modifiers)", () => {
  it("drops a deleted figure from every option, and an option left empty", () => {
    const source = createTestPattern(TYPE.id, {
      id: 1,
      notes: [
        note([
          option([{ patternId: 2 }, { patternId: 3 }]),
          option([{ patternId: 3 }], { id: "spin" }),
        ]),
      ],
    });
    const remaining = [source, figures()[1]];
    const [cleaned] = cleanLeadsOf(
      remaining,
      targetCheckFor(remaining, modifiers),
    );
    expect(cleaned.notes![0].leadsInto).toEqual([
      { id: "o2", targets: [{ patternId: 2 }] },
    ]);
  });

  it("turns a deleted variant into the plain figure", () => {
    const source = createTestPattern(TYPE.id, {
      id: 1,
      notes: [note([option([{ patternId: 2, modifierId: "attached" }])])],
    });
    const all = [source, ...figures().slice(1)];
    const [cleaned] = cleanLeadsOf(all, targetCheckFor(all, [universal]));
    expect(cleaned.notes![0].leadsInto![0].targets).toEqual([{ patternId: 2 }]);
  });

  it("drops the key when no option is left, and changes nothing that needs no change", () => {
    const source = createTestPattern(TYPE.id, {
      id: 1,
      notes: [note([option([{ patternId: 9 }])])],
    });
    const [cleaned] = cleanLeadsOf([source], targetCheckFor([source], []));
    expect("leadsInto" in cleaned.notes![0]).toBe(false);

    const fine = [
      createTestPattern(TYPE.id, {
        id: 1,
        notes: [note([option([{ patternId: 1 }])])],
      }),
    ];
    expect(cleanLeadsOf(fine, targetCheckFor(fine, []))).toBe(fine);
  });
});

describe("notesLeadingInto", () => {
  it("counts the notes, on any figure, that lead into the figure", () => {
    const list = [
      createTestPattern(TYPE.id, {
        id: 1,
        notes: [
          note([option([{ patternId: 3 }]), option([{ patternId: 3 }])]),
          { ...note([option([{ patternId: 2 }])]), id: "m" },
        ],
      }),
      createTestPattern(TYPE.id, {
        id: 2,
        notes: [note([option([{ patternId: 3, modifierId: "universal" }])])],
      }),
    ];
    expect(notesLeadingInto(list, 3)).toBe(2);
    expect(notesLeadingInto(list, 1)).toBe(0);
  });
});

describe("import and shared lists (3.16)", () => {
  const raw = (patterns: unknown) => ({
    ...createTestPatternList({ patternTypes: [TYPE], modifiers }),
    patterns,
  });
  const leadingFigures = (leadsInto: unknown, carriesOn?: unknown) => [
    {
      ...figures()[0],
      notes: [
        { ...note(), leadsInto, ...(carriesOn !== undefined && { carriesOn }) },
      ],
    },
    ...figures().slice(1),
  ];

  it("keeps well-formed options and Carries on as they are", () => {
    const leads = [
      option([{ patternId: 2 }, { patternId: 2, modifierId: "attached" }], {
        text: "leans back",
      }),
      { id: "spin", targets: [{ patternId: 3 }] },
    ];
    const errors: ImportMessage[] = [];
    const list = normalizeList(raw(leadingFigures(leads, true)), 0, errors, []);
    expect(errors).toEqual([]);
    expect(list!.patterns[0].notes![0]).toMatchObject({
      leadsInto: leads,
      carriesOn: true,
    });
  });

  it("repairs what a hand-edited file or a forged list could hold", () => {
    const list = normalizeList(
      raw(
        leadingFigures(
          [
            "nope",
            { targets: [{ patternId: "2" }, { patternId: 42 }] },
            {
              id: 7,
              targets: [
                { patternId: 3, modifierId: "attached" },
                { patternId: 2, modifierId: 5 },
              ],
              text: 12,
            },
          ],
          "yes",
        ),
      ),
      0,
      [],
      [],
    )!;
    const [cleaned] = list.patterns[0].notes!;
    expect(cleaned.carriesOn).toBeUndefined();
    expect(cleaned.leadsInto).toHaveLength(1);
    expect(cleaned.leadsInto![0].id).toEqual(expect.any(String));
    expect(cleaned.leadsInto![0].targets).toEqual([
      { patternId: 3 },
      { patternId: 2 },
    ]);
    expect(cleaned.leadsInto![0].text).toBeUndefined();
  });

  it("checks a followed list's options the same way", () => {
    const { patterns, ...rest } = raw(
      leadingFigures([option([{ patternId: 42 }])]),
    );
    const shared = validateSharedList(rest, patterns, "CODE")!;
    expect(shared.patterns[0].notes![0].leadsInto).toBeUndefined();
  });
});

describe("noteStepHints", () => {
  const from = createTestPattern("push", {
    id: 1,
    name: "Slingshot",
    notes: [
      {
        id: "n",
        videoRefs: [],
        text: "x",
        leadsInto: [
          { id: "a", targets: [{ patternId: 3 }, { patternId: 1 }] },
          { id: "b", targets: [{ patternId: 2, modifierId: "m" }] },
        ],
      },
    ],
  });
  const two = createTestPattern("push", { id: 2, name: "B" });
  const three = createTestPattern("push", { id: 3, name: "C" });
  const all = [from, two, three];

  it("offers the notes' targets in order, without the figure itself", () => {
    expect(noteStepHints(1, all).map((p) => p.id)).toEqual([3, 2]);
  });

  it("leaves out figures other sequences offer, and stays within five", () => {
    expect(noteStepHints(1, all, [three]).map((p) => p.id)).toEqual([2]);
    const five = [1, 2, 3, 4, 5].map((id) => createTestPattern("push", { id }));
    expect(noteStepHints(1, all, five)).toEqual([]);
    expect(noteStepHints(undefined, all)).toEqual([]);
  });
});

describe("textMatch over options' lines", () => {
  it("finds a figure by an option's line", () => {
    const pattern = createTestPattern("push", {
      name: "Slingshot",
      notes: [
        {
          id: "n",
          videoRefs: [],
          text: "Rotate on the spot",
          leadsInto: [
            { id: "o", targets: [{ patternId: 2 }], text: "leader takes over" },
          ],
        },
      ],
    });
    expect(textMatch(pattern, "takes over")).toEqual({
      kind: "note",
      noteId: "n",
      excerpt: "leader takes over",
    });
  });
});
