import React from "react";
import { Text, View } from "react-native";
import { useUnistyles } from "react-native-unistyles";
import { useTranslation } from "react-i18next";
import { filterStyles as styles } from "../FilterCommonStyles";
import { RevealTextInput } from "@/src/common/components/reveal";

interface NameFilterProps {
  value: string;
  onChange: (value: string) => void;
  /** Replaces "Name", for a filter that reads more than names. */
  label?: string;
  /** Replaces "Search by name...". */
  placeholder?: string;
}

const NameFilter: React.FC<NameFilterProps> = ({
  value,
  onChange,
  label,
  placeholder,
}) => {
  const { theme } = useUnistyles();
  const { t } = useTranslation();

  return (
    <View style={styles.filterSection}>
      <Text style={styles.label}>{label ?? t("name")}</Text>
      <RevealTextInput
        placeholder={placeholder ?? t("searchByName")}
        value={value}
        onChangeText={onChange}
        style={styles.input}
        placeholderTextColor={theme.colors.textMuted}
      />
    </View>
  );
};

export default NameFilter;
