import React from "react";
import { Text } from "react-native";
import { StyleSheet, useUnistyles } from "react-native-unistyles";
import { useTranslation } from "react-i18next";
import { RevealTextInput } from "@/src/common/components/reveal";
import { getCommonInput } from "@/src/common/utils/CommonStyles";

export type ClipTimeText = { start: string; end: string };

type Props = {
  value: ClipTimeText;
  onChange: (value: ClipTimeText) => void;
  /** Shows the end field: only YouTube's player stops at a given time (#145). */
  withEnd: boolean;
  /** A `t()` key from `readClipTimes`, shown under the fields. */
  error?: string;
};

/**
 * The start and end of a link, as typed: "1:30" or "90". Read them with `readClipTimes`. Used
 * by Add video → link and by a link shared into DPM, so both ask the same way.
 */
const ClipTimeFields: React.FC<Props> = ({
  value,
  onChange,
  withEnd,
  error,
}) => {
  const { theme } = useUnistyles();
  const { t } = useTranslation();
  return (
    <>
      <RevealTextInput
        style={styles.input}
        placeholder={t("startTimePlaceholder")}
        placeholderTextColor={theme.colors.textMuted}
        value={value.start}
        onChangeText={(start) => onChange({ ...value, start })}
        keyboardType="numbers-and-punctuation"
      />
      {withEnd && (
        <RevealTextInput
          style={[styles.input, error ? styles.inputError : null]}
          placeholder={t("endTimePlaceholder")}
          placeholderTextColor={theme.colors.textMuted}
          value={value.end}
          onChangeText={(end) => onChange({ ...value, end })}
          keyboardType="numbers-and-punctuation"
        />
      )}
      {!!error && <Text style={styles.errorText}>{t(error)}</Text>}
    </>
  );
};

const styles = StyleSheet.create((theme) => ({
  input: {
    ...getCommonInput(theme),
    marginBottom: theme.space.sm,
  },
  inputError: {
    borderColor: theme.colors.danger,
  },
  errorText: {
    ...theme.typography.caption,
    color: theme.colors.danger,
    marginBottom: theme.space.sm,
  },
}));

export default ClipTimeFields;
