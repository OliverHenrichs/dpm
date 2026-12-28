import React, { useRef, useState } from "react";
import { ScrollView, View } from "react-native";
import { StyleSheet, useUnistyles } from "react-native-unistyles";
import { useTranslation } from "react-i18next";
import BottomSheet from "@/src/common/components/BottomSheet";
import { RevealTextInput } from "@/src/common/components/reveal";
import { getCommonInput } from "@/src/common/utils/CommonStyles";
import { AppText, Button, ListRow } from "@/src/common/ui";
import { IPattern } from "@/src/pattern/types/IPatternList";
import { PatternType } from "@/src/pattern/types/PatternType";
import { stepPickerGroups } from "@/src/pattern/sequences/sequences";
import { MAX_OPTION_TARGETS } from "./leads";

interface LeadPickerProps {
  visible: boolean;
  patterns: IPattern[];
  patternTypes: PatternType[];
  /** The figures the option has so far. */
  picked: number[];
  onToggle: (patternId: number) => void;
  onClose: () => void;
}

/**
 * _+ Figure_ on a note's option (#186, phase 2): the list's figures grouped by type, narrowed
 * fuzzily by name as in _Add step_, the picked ones on top. Each tap adds or takes away one;
 * an option holds at most `MAX_OPTION_TARGETS`. The note's own figure is offered too.
 */
const LeadPicker: React.FC<LeadPickerProps> = ({
  visible,
  patterns,
  patternTypes,
  picked,
  onToggle,
  onClose,
}) => {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const [query, setQuery] = useState("");
  const searchRef = useRef<View>(null);
  const full = picked.length >= MAX_OPTION_TARGETS;
  const pickedSet = new Set(picked);
  const groups = stepPickerGroups(
    patterns.filter((p) => !pickedSet.has(p.id)),
    patternTypes,
    query,
  );
  const pickedPatterns = picked
    .map((id) => patterns.find((p) => p.id === id))
    .filter((p): p is IPattern => !!p);

  const close = () => {
    setQuery("");
    onClose();
  };

  const row = (pattern: IPattern, selected: boolean) => (
    <ListRow
      key={pattern.id}
      title={pattern.name}
      selection="multiple"
      selected={selected}
      disabled={!selected && full}
      onPress={() => onToggle(pattern.id)}
    />
  );

  return (
    <BottomSheet
      visible={visible}
      onClose={close}
      title={t("noteLeadsPick")}
      minHeight="60%"
      maxHeight="85%"
    >
      <View ref={searchRef}>
        <RevealTextInput
          placeholder={t("searchByName")}
          value={query}
          onChangeText={setQuery}
          revealRef={searchRef}
          accessibilityLabel={t("searchByName")}
          style={styles.search}
          placeholderTextColor={theme.colors.textMuted}
        />
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" style={styles.scroll}>
        {pickedPatterns.length > 0 && (
          <View testID="lead-picker-picked">
            <AppText variant="label" color="textMuted" style={styles.header}>
              {t("noteLeadsPicked", {
                n: pickedPatterns.length,
                max: MAX_OPTION_TARGETS,
              })}
            </AppText>
            {pickedPatterns.map((pattern) => row(pattern, true))}
          </View>
        )}
        {groups.map((group) => (
          <View key={group.type?.id ?? "other"}>
            <View style={styles.groupHeader}>
              <View
                style={styles.dot(group.type?.color ?? theme.colors.border)}
              />
              <AppText variant="label" color="textMuted">
                {group.type?.slug ?? t("sequenceOtherFigures")}
              </AppText>
            </View>
            {group.patterns.map((pattern) => row(pattern, false))}
          </View>
        ))}
        {query.trim() !== "" && groups.length === 0 && (
          <AppText color="textMuted" style={styles.empty}>
            {t("sequenceNoFigureMatches")}
          </AppText>
        )}
      </ScrollView>
      <Button title={t("done")} onPress={close} style={styles.done} />
    </BottomSheet>
  );
};

const styles = StyleSheet.create((theme) => ({
  search: {
    ...getCommonInput(theme),
    marginBottom: theme.space.sm,
  },
  scroll: { flexShrink: 1 },
  header: { paddingTop: theme.space.sm, paddingBottom: theme.space.xxs },
  groupHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.space.xs,
    paddingTop: theme.space.md,
    paddingBottom: theme.space.xxs,
  },
  dot: (color: string) => ({
    width: theme.space.sm,
    height: theme.space.sm,
    borderRadius: theme.radius.pill,
    backgroundColor: color,
  }),
  empty: {
    textAlign: "center",
    paddingVertical: theme.space.lg,
  },
  done: { marginTop: theme.space.sm },
}));

export default LeadPicker;
