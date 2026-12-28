import React, { useRef, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { StyleSheet, useUnistyles } from "react-native-unistyles";
import { useTranslation } from "react-i18next";
import { Chip } from "@/src/common/ui";
import { RevealTextInput } from "@/src/common/components/reveal";
import {
  getCommonInput,
  getCommonLabel,
} from "@/src/common/utils/CommonStyles";
import {
  cleanAlsoCalled,
  MAX_ALSO_CALLED,
  MAX_ALSO_CALLED_NAME,
} from "./notes";

interface AlsoCalledInputProps {
  names: string[];
  setNames: (names: string[]) => void;
  /** The figure's own name, which is never one of its other names. */
  figureName: string;
}

/**
 * The figure form's _Also called_: other names for the figure (#186), typed and added with the
 * keyboard's done key, each a chip that a tap removes. A name the figure already has (ignoring
 * case) is not added twice.
 */
const AlsoCalledInput: React.FC<AlsoCalledInputProps> = ({
  names,
  setNames,
  figureName,
}) => {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const [draft, setDraft] = useState("");
  const containerRef = useRef<View>(null);
  const full = names.length >= MAX_ALSO_CALLED;

  const add = () => {
    if (!draft.trim()) return;
    setNames(cleanAlsoCalled([...names, draft], figureName) ?? names);
    setDraft("");
  };

  return (
    <View ref={containerRef} style={styles.container}>
      <Text style={styles.label}>{t("alsoCalled")}</Text>
      {!full && (
        <RevealTextInput
          placeholder={t("alsoCalledAdd")}
          accessibilityLabel={t("alsoCalledAdd")}
          value={draft}
          onChangeText={setDraft}
          revealRef={containerRef}
          onSubmitEditing={add}
          onBlur={add}
          submitBehavior="submit"
          returnKeyType="done"
          maxLength={MAX_ALSO_CALLED_NAME}
          style={styles.input}
          placeholderTextColor={theme.colors.textMuted}
        />
      )}
      {names.length > 0 && (
        <ScrollView
          horizontal
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.chips}
        >
          {names.map((name) => (
            <Chip
              key={name}
              label={name}
              selected
              onPress={() => setNames(names.filter((other) => other !== name))}
            />
          ))}
        </ScrollView>
      )}
    </View>
  );
};

const styles = StyleSheet.create((theme) => ({
  container: { marginBottom: theme.space.md },
  label: getCommonLabel(theme),
  input: { ...getCommonInput(theme), height: 40, marginBottom: theme.space.sm },
  chips: { gap: theme.space.xs },
}));

export default AlsoCalledInput;
