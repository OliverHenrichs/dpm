import React from "react";
import ModifierPillStrip from "@/src/pattern/list/ModifierPillStrip";
import { IModifier } from "@/src/pattern/types/IPatternList";
import { renderWithProviders, screen } from "@/utils/renderWithProviders";

const universal = (name: string, groupId?: string): IModifier => ({
  id: name,
  name,
  position: "postfix",
  universal: true,
  videoRefs: [],
  ...(groupId && { groupId }),
});

describe("ModifierPillStrip with modifier groups", () => {
  it("heads a group's variants with its name, after the other universal ones", () => {
    renderWithProviders(
      <ModifierPillStrip
        modifiers={[universal("Low", "g"), universal("Hesitation")]}
        modifierRefs={[]}
        baseVideoCount={0}
        selectedModifierId={null}
        onSelect={jest.fn()}
        groups={[{ id: "g", name: "Anchor", position: "postfix" }]}
      />,
      { activeListId: null },
    );
    const order = screen
      .getAllByText(/^(Hesitation|Anchor:|Low)$/)
      .map((node) => node.props.children);
    expect(order).toEqual(["Hesitation", "Anchor:", "Low"]);
  });

  it("shows no heading for a group without variants, nor without groups", () => {
    renderWithProviders(
      <ModifierPillStrip
        modifiers={[universal("Low", "gone")]}
        modifierRefs={[]}
        baseVideoCount={0}
        selectedModifierId={null}
        onSelect={jest.fn()}
        groups={[{ id: "g", name: "Anchor", position: "postfix" }]}
      />,
      { activeListId: null },
    );
    expect(screen.queryByText("Anchor:")).toBeNull();
    expect(screen.getByText("Low")).toBeOnTheScreen();
  });
});
