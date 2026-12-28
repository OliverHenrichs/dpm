import React from "react";
import { Text, View } from "react-native";
import { StyleSheet } from "react-native-unistyles";
import { useTranslation } from "react-i18next";
import { ListRow } from "@/src/common/ui";
import { getCommonLabel } from "@/src/common/utils/CommonStyles";
import { modifierPositionKey } from "@/src/pattern/list/modifierView";
import { IModifier, IPattern } from "@/src/pattern/types/IPatternList";
import { waysInto } from "./leads";

interface WaysInProps {
  pattern: IPattern;
  patterns: IPattern[];
  modifiers: IModifier[];
  /** Opens the note on its figure; without it the lines are not links. */
  onOpenNote?: (patternId: number, noteId: string) => void;
}

/**
 * _Ways in · n_ in a figure's details (#186, phase 2): one line per note that leads into it,
 * "From Slingshot · During", with the variant it leads into, and the note's first line. Nothing
 * when no note leads here, so a list without leads looks as before.
 */
const WaysIn: React.FC<WaysInProps> = ({
  pattern,
  patterns,
  modifiers,
  onOpenNote,
}) => {
  const { t } = useTranslation();
  const ways = waysInto(patterns, pattern.id);
  if (ways.length === 0) return null;
  return (
    <View style={styles.section} testID="ways-in">
      <Text style={styles.label}>{t("noteWaysIn", { n: ways.length })}</Text>
      {ways.map(({ from, note, target }) => {
        const variant =
          target.modifierId !== undefined
            ? modifiers.find((m) => m.id === target.modifierId)
            : undefined;
        const title = [
          t("noteWayInFrom", { name: from.name }),
          note.position && t(modifierPositionKey(note.position)),
          variant && t("noteWayInVariant", { name: variant.name }),
        ]
          .filter(Boolean)
          .join(" · ");
        return (
          <ListRow
            key={`${from.id}:${note.id}`}
            title={title}
            subtitle={note.text?.split("\n")[0] ?? t("noteVideoOnly")}
            subtitleLines={1}
            dense
            onPress={
              onOpenNote ? () => onOpenNote(from.id, note.id) : undefined
            }
            accessibilityHint={onOpenNote ? t("noteOpenHint") : undefined}
          />
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create((theme) => ({
  section: { marginVertical: theme.space.sm, gap: theme.space.xxs },
  label: getCommonLabel(theme),
}));

export default WaysIn;
