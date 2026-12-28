import React, { useState } from "react";
import { Text, View } from "react-native";
import { StyleSheet, useUnistyles } from "react-native-unistyles";
import { useTranslation } from "react-i18next";
import { Button, Chip } from "@/src/common/ui";
import { RevealTextInput } from "@/src/common/components/reveal";
import RevealScrollView from "@/src/common/components/RevealScrollView";
import {
  getCommonBorder,
  getCommonInput,
  getCommonLabel,
  getCommonRow,
} from "@/src/common/utils/CommonStyles";
import {
  IModifierGroup,
  ModifierPosition,
} from "@/src/pattern/types/IPatternList";
import { generateUUID } from "@/src/pattern/types/PatternType";
import {
  MAX_GROUP_DESCRIPTION,
  MAX_GROUP_NAME,
} from "@/src/pattern/list/modifierGroups";
import {
  MODIFIER_POSITIONS,
  modifierPositionKey,
} from "@/src/pattern/list/modifierView";

interface ModifierGroupFormProps {
  /** The group being edited; absent for a new one. Its notes are kept as they are. */
  existing?: IModifierGroup;
  /** Resolves to whether it was saved; a refusal keeps the form open. */
  onSave: (group: IModifierGroup) => Promise<boolean>;
  onCancel: () => void;
}

/**
 * The modifier group form (#186, phase 3): a name, a position its variants all take, and a
 * description, the principle they share.
 */
const ModifierGroupForm: React.FC<ModifierGroupFormProps> = ({
  existing,
  onSave,
  onCancel,
}) => {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const [group, setGroup] = useState<IModifierGroup>(
    () => existing ?? { id: generateUUID(), name: "", position: "postfix" },
  );
  const canSave = !!group.name.trim();

  return (
    <View style={styles.form}>
      <RevealScrollView keyboardShouldPersistTaps="handled">
        <View style={styles.container}>
          <Text style={styles.title}>
            {t(existing ? "modifierGroupEdit" : "modifierGroupAdd")}
          </Text>
          <Text style={styles.label}>{t("modifierGroupName")}</Text>
          <RevealTextInput
            placeholder={t("modifierGroupName")}
            accessibilityLabel={t("modifierGroupName")}
            value={group.name}
            onChangeText={(name) => setGroup((g) => ({ ...g, name }))}
            maxLength={MAX_GROUP_NAME}
            style={styles.input}
            placeholderTextColor={theme.colors.textMuted}
          />
          <Text style={styles.label}>{t("modifierPosition")}</Text>
          <View style={styles.chips}>
            {MODIFIER_POSITIONS.map((position) => (
              <Chip
                key={position}
                label={t(modifierPositionKey(position))}
                selected={group.position === position}
                onPress={() =>
                  setGroup((g) => ({
                    ...g,
                    position: position as ModifierPosition,
                  }))
                }
              />
            ))}
          </View>
          <Text style={styles.hint}>{t("modifierGroupPositionHint")}</Text>
          <Text style={styles.label}>{t("modifierDescription")}</Text>
          <RevealTextInput
            placeholder={t("modifierGroupDescriptionPlaceholder")}
            accessibilityLabel={t("modifierDescription")}
            value={group.description ?? ""}
            onChangeText={(description) =>
              setGroup((g) => ({ ...g, description }))
            }
            multiline
            maxLength={MAX_GROUP_DESCRIPTION}
            style={[styles.input, styles.textarea]}
            placeholderTextColor={theme.colors.textMuted}
          />
        </View>
      </RevealScrollView>
      <View style={styles.buttonRow}>
        <Button
          title={t("cancel")}
          variant="secondary"
          onPress={onCancel}
          style={styles.footerButton}
        />
        <Button
          title={t("saveModifier")}
          onPress={() => onSave(group)}
          disabled={!canSave}
          style={styles.footerButton}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create((theme) => ({
  form: { flexShrink: 1 },
  container: {
    ...getCommonBorder(theme),
    padding: theme.space.sm,
    backgroundColor: theme.colors.surface,
  },
  title: {
    ...theme.typography.title,
    color: theme.colors.text,
    marginBottom: theme.space.sm,
  },
  label: getCommonLabel(theme),
  input: { ...getCommonInput(theme), marginBottom: theme.space.sm },
  textarea: { minHeight: 96, textAlignVertical: "top" },
  chips: { ...getCommonRow(), gap: theme.space.xs, flexWrap: "wrap" },
  hint: {
    ...theme.typography.caption,
    color: theme.colors.textMuted,
    marginVertical: theme.space.xs,
  },
  buttonRow: {
    ...getCommonRow(),
    gap: theme.space.sm,
    marginTop: theme.space.sm,
  },
  footerButton: { flex: 1 },
}));

export default ModifierGroupForm;
